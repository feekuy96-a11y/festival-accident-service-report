// ซิงก์ข้อมูลกับ Google Sheets / Drive
// หลักการ: บันทึกลงเบราว์เซอร์ก่อนเสมอ -> เข้าคิว -> ส่งขึ้นเซิร์ฟเวอร์ (ออฟไลน์ก็ไม่หาย)
const QUEUE_KEY = "pattani_doh_pending_queue_v1";
let _syncTimer = null;
let _syncInFlight = false;
const _remoteRevisions = new Map(), _knownCampaigns = new Set(), _scopeStatusV2=new Map(), _scopeHiddenV2=new WeakMap();
function expectedRevision(key,action,data){
  if(action==="logExport")return "";
  if(_remoteRevisions.has(key))return _remoteRevisions.get(key);
  return (action==="upsertDay"||action==="saveConfig")&&_knownCampaigns.has(data.campaignId)?"":null;
}
function rememberRemote(id,state){
  const c=state.campaigns[id]; if(!c)return;
  if(!Array.isArray(c.heldRecords)||typeof c.heldUnassigned!=="boolean")throw Error("invalid_scope");
  _scopeStatusV2.set(id,{verified:true,held:[...new Set(c.heldRecords)],unassigned:c.heldUnassigned});
  for(const k of [..._remoteRevisions.keys()])if(k==="config:"+id||k.startsWith("day:"+id+":"))_remoteRevisions.delete(k);
  _knownCampaigns.add(id);_remoteRevisions.set("config:"+id,c.config?.revision||"");
  Object.entries(c.records||{}).forEach(([date,r])=>_remoteRevisions.set("day:"+id+":"+date,r.revision||""));
  for(const date of c.heldRecords||[])_remoteRevisions.set("day:"+id+":"+date,null);
  _remoteRevisions.set("brand",state.brand?.revision||"");_remoteRevisions.set("logo",state.logo?.revision||"");
}

function campaignScopeV2(){
 if(!isApiEnabled())return {blocked:false,message:""};
 const id=campaignKey(store.activeFestival,store.activeYearBE),state=_scopeStatusV2.get(id);
 if(!state?.verified)return {blocked:true,message:"ยังไม่ยืนยันข้อมูลรอบนี้จาก Google Sheets"};
 if(state.held.length||state.unassigned)return {blocked:true,message:"มีข้อมูลรอตรวจสอบ "+state.held.length+" วัน"+(state.unassigned?" / มีรายการที่ยังไม่ระบุวัน":"")+". ไม่ถือว่าเป็นศูนย์; รายงานและส่งออกถูกระงับ"};
 return {blocked:false,message:""};
}
function renderRemoteHoldV2(){
 const state=campaignScopeV2();
 for(const name of ["dashboard","export","entry"]){const page=document.getElementById("page-"+name);if(!page)continue;
 let alert=document.getElementById("v2-scope-alert-"+name);
 if(!alert){alert=document.createElement("div");alert.id="v2-scope-alert-"+name;alert.className="p-3 rounded-xl border border-amber-400 bg-amber-50 text-amber-900 font-semibold";alert.setAttribute("role","status");page.prepend(alert);}
 alert.textContent=state.message;alert.hidden=!state.blocked;alert.style.display=state.blocked?"":"none";
 if(name!=="entry"){for(const el of [...page.children]){if(el===alert)continue;
 if(state.blocked){if(!_scopeHiddenV2.has(el))_scopeHiddenV2.set(el,el.style.display);el.style.display="none";}
 else if(_scopeHiddenV2.has(el)){el.style.display=_scopeHiddenV2.get(el);_scopeHiddenV2.delete(el);}}}
 }
 for(const id of ["btnExportExcel","btnExportPdf","btnExportJpg"]){const el=document.getElementById(id);if(el&&el.dataset.busy!=="1")el.disabled=state.blocked;}
}
function readQueue() {
  try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || "{}"); } catch (e) { return {}; }
}
function writeQueue(q) {
  try { localStorage.setItem(QUEUE_KEY, JSON.stringify(q)); }
  catch (e) { showToast("พื้นที่เบราว์เซอร์เต็ม ข้อมูลอาจยังไม่ถูกส่ง"); }
}

function enqueue(key, action, data) {
  if (!isApiEnabled()) return;
  const q = readQueue();
  const previous=q[key];
  const observed=expectedRevision(key,action,data);
  const expected=previous?.origin==="explicit-edit-v2"&&typeof previous.expectedRevision==="string"&&!previous.held?previous.expectedRevision:observed;
  q[key] = { action, data, stamp: `${Date.now()}_${Math.random()}`, expectedRevision:expected, origin:"explicit-edit-v2", ...(typeof expected!=="string"?{held:"revision_unknown"}:{}) };
  writeQueue(q);
  if (_syncTimer) clearTimeout(_syncTimer);
  _syncTimer = setTimeout(flushSyncQueue, 1200);
}

function enqueueDaySync(campaignId, iso, rec) {
  if (!rec.updatedAt) rec.updatedAt = new Date().toISOString();
  saveStore();
  enqueue(`day:${campaignId}:${iso}`, "upsertDay",
    { campaignId, reportDate: iso, units: UNITS, record: {confirmedEmpty:rec.confirmedEmpty,svc:rec.svc,acc:rec.acc,updatedAt:rec.updatedAt} });
}

function campaignMeta(campaignId) {
  const cut = campaignId.lastIndexOf("_");
  return { campaignId, festival: campaignId.slice(0, cut), yearBE: Number(campaignId.slice(cut + 1)) };
}

function enqueueConfigSync(campaignId) {
  const id = campaignId || campaignKey(store.activeFestival, store.activeYearBE);
  const c = store.campaigns[id];
  if (!c) return;
  if (!campaignId) c.configUpdatedAt = new Date().toISOString();
  saveStore();
  enqueue(`config:${id}`, "saveConfig", {
    ...campaignMeta(id), startDate: c.startDate, endDate: c.endDate, base: c.base,
    updatedAt: c.configUpdatedAt
  });
}

// ล้างข้อมูลทั้งรอบ: ลบคิวรายวันที่ค้างอยู่ แล้วแจ้งเซิร์ฟเวอร์
function enqueueCampaignReset(campaignId) {
  if(isApiEnabled()){showToast("พักการล้างข้อมูลออนไลน์ไว้จนกว่าจะมีขั้นตอนตรวจสอบรายการ");return;}
  const c = store.campaigns[campaignId];
  c.resetAt = new Date().toISOString();
  saveStore();
  const q = readQueue();
  Object.keys(q).forEach(k => {
    if (k.startsWith(`day:${campaignId}:`) || k === `reset:${campaignId}`) delete q[k];
  });
  writeQueue(q);
  enqueue(`reset:${campaignId}`, "resetCampaign", { campaignId, resetAt: c.resetAt });
}

function enqueueBrandSync() {
  const { logoDataUri, logoUpdatedAt, logoRevision, revision, syncSourceUpdatedAt, logoSyncSource, ...settings } = brand;
  enqueue("brand", "saveBrand", settings);
}
function enqueueLogoSync(fileName) {
  brand.logoUpdatedAt = new Date().toISOString();
  saveBrand();
  enqueue("logo", "saveLogo",
    { dataUri: brand.logoDataUri, fileName: fileName || "", updatedAt: brand.logoUpdatedAt });
}

function markSyncedV2(key,item,revision){
 const d=item.data,c=store.campaigns[d.campaignId];
 if(item.action==="upsertDay"&&c?.records[d.reportDate]?.updatedAt===d.record.updatedAt){Object.assign(c.records[d.reportDate],{revision,syncSourceUpdatedAt:d.record.updatedAt});saveStore();}
 if(item.action==="saveConfig"&&c?.configUpdatedAt===d.updatedAt){c.configRevision=revision;c.configSyncSource=d.updatedAt;saveStore();}
 if(item.action==="saveBrand"&&brand.updatedAt===d.updatedAt){brand.revision=revision;brand.syncSourceUpdatedAt=d.updatedAt;try{localStorage.setItem(BRAND_KEY,JSON.stringify(brand))}catch(e){}}
 if(item.action==="saveLogo"&&brand.logoUpdatedAt===d.updatedAt){brand.logoRevision=revision;brand.logoSyncSource=d.updatedAt;try{localStorage.setItem(BRAND_KEY,JSON.stringify(brand))}catch(e){}}
}
async function flushSyncQueue() {
  if (_syncInFlight || !isApiEnabled()) return;
  _syncInFlight = true;
  try {
    for (;;) {
      const q=readQueue(),key=Object.keys(q).find(k=>!q[k].held&&q[k].origin==="explicit-edit-v2"&&q[k].action!=="resetCampaign"&&typeof q[k].expectedRevision==="string");
      if(!key){
        let changed=false;
        Object.keys(q).forEach(k=>{if(!q[k].held&&(q[k].action==="resetCampaign"||q[k].origin!=="explicit-edit-v2")){q[k].held=q[k].action==="resetCampaign"?"reset_requires_review":"legacy_queue_review";changed=true;}});
        if(changed)writeQueue(q);break;
      }
      const item=q[key];
      try{
        const result=await apiCall(item.action,{...item.data,requestId:item.stamp,...(item.action==="logExport"?{}:{expectedRevision:item.expectedRevision})});
        if(!result||!["saved","duplicate"].includes(result.status)||typeof result.revision!=="string")throw Error("invalid_receipt");
        _remoteRevisions.set(key,result.revision);
        const cur=readQueue();
        if(cur[key]?.stamp===item.stamp){markSyncedV2(key,item,result.revision);delete cur[key];}
        else if(cur[key]&&!cur[key].held&&cur[key].expectedRevision===item.expectedRevision)cur[key].expectedRevision=result.revision;
        writeQueue(cur);
      }catch(e){
        if(["conflict","REVISION_CONFLICT","REQUEST_PAYLOAD_CONFLICT","UNCOMMITTED_IDENTITY_HELD","reset_requires_review","invalid_request","CONFIG_RANGE_EXCLUDES_REPORT","CONFIG_PENDING_REPORT_HELD","REPORT_SCOPE_HELD"].includes(e.message)){
          const cur=readQueue();if(cur[key]?.stamp===item.stamp){cur[key].held=e.message;writeQueue(cur);}
          showToast("เก็บรายการที่ยังไม่ยืนยันไว้ในคิว เนื่องจากข้อมูลออนไลน์เปลี่ยนหรือรายการต้องตรวจสอบ");
          continue;
        }
        throw e;
      }
    }
  }catch(e){console.warn("sync failed",e)}finally{_syncInFlight=false}
}

// ส่งรายงานเป็นไฟล์เก็บใน Drive และบันทึกประวัติการส่งออก
function logExport(format, fileName, dataUri) {
  if (!isApiEnabled()||campaignScopeV2().blocked) return;
  enqueue("export:"+Date.now()+"_"+Math.random(),"logExport", {
    format, fileName, dataUri: dataUri || "",
    campaignId: campaignKey(store.activeFestival, store.activeYearBE)
  });
}

// หลังกู้คืน JSON: ให้ข้อมูลที่กู้คืนแทนที่ข้อมูลบนเซิร์ฟเวอร์
function pushWholeStore() { if(isApiEnabled())showToast("ยังไม่เปิดกู้คืนทับข้อมูลออนไลน์"); }

// รวมข้อมูลจากเซิร์ฟเวอร์ (ค่าที่ใหม่กว่าชนะ, ค่าที่ยังรอส่งไม่ถูกเขียนทับ)
function mergeRemoteCampaign(id, remote) {
  const meta = campaignMeta(id);
  if (!store.campaigns[id]) store.campaigns[id] = createEmptyCampaign(meta.festival, meta.yearBE);
  const c = store.campaigns[id];
  const q = readQueue();
  const cfg = remote.config;

  if (cfg && cfg.updatedAt && !q[`config:${id}`] && (!c.configUpdatedAt||c.configUpdatedAt===c.configSyncSource||c.configUpdatedAt===cfg.updatedAt)) {
    c.startDate = cfg.startDate;
    c.endDate = cfg.endDate;
    c.base = cfg.base;
    c.configUpdatedAt = cfg.updatedAt;
    c.configRevision = cfg.revision;
    c.configSyncSource = cfg.updatedAt;
  }
  if (remote.resetAt && remote.resetAt > (c.resetAt || "")) {
    // Keep local drafts; a prior reset marker never triggers a destructive local clear.
    c.resetAt = remote.resetAt;
  }
  Object.entries(remote.records).forEach(([iso, r]) => {
    const local = c.records[iso];
    if (q[`day:${id}:${iso}`]) return;
    if(local&&local.updatedAt&&local.updatedAt!==local.syncSourceUpdatedAt&&local.updatedAt!==r.updatedAt)return;
    c.records[iso] = {...r,syncSourceUpdatedAt:r.updatedAt};
  });
}

// ส่งข้อมูลที่มีเฉพาะในเครื่องนี้ (หรือใหม่กว่า) ขึ้นเซิร์ฟเวอร์
function pushLocalChanges() { /* Existing offline drafts are never promoted without an explicit edit. */ }

async function mergeRemoteBrand(state) {
  const q = readQueue();
  let changed = false;
  if (state.brand && !q.brand && (!brand.updatedAt||brand.updatedAt===brand.syncSourceUpdatedAt||brand.updatedAt===state.brand.updatedAt)) {
    brand = { ...brand, ...state.brand, syncSourceUpdatedAt:state.brand.updatedAt };
    changed = true;
  }
  const logo = state.logo;
  if (logo && !q.logo && (!brand.logoUpdatedAt||brand.logoUpdatedAt===brand.logoSyncSource||brand.logoUpdatedAt===logo.updatedAt)) {
    brand.logoDataUri = logo.hasFile ? await apiCall("getLogo") : "";
    brand.logoUpdatedAt = logo.updatedAt;
    brand.logoRevision = logo.revision;
    brand.logoSyncSource = logo.updatedAt;
    changed = true;
  }
  if (changed) {
    try { localStorage.setItem(BRAND_KEY, JSON.stringify(brand)); } catch (e) {}
    applyBrandUI();
  }
}

let _pulling = false, _pullAgain = false;
async function pullRemoteState() {
  if(!isApiEnabled())return;
  if(_pulling){_pullAgain=true;return;}
  _pulling=true;
  const id=campaignKey(store.activeFestival,store.activeYearBE);
  try{
    const state=await apiCall("getState",{campaignId:id});
    if(!state||!state.campaigns||Object.keys(state.campaigns).length!==1||!state.campaigns[id])throw Error("invalid_scope");
    rememberRemote(id,state);renderRemoteHoldV2();
    const q=readQueue();let changed=false;
    Object.entries(q).forEach(([key,item])=>{if(!item.held&&item.origin!=="explicit-edit-v2"){item.held="legacy_queue_review";changed=true;}else if(!item.held&&typeof item.expectedRevision!=="string"){item.held="revision_unknown";changed=true;}});
    if(changed)writeQueue(q);
    const before=JSON.stringify(store.campaigns);
    mergeRemoteCampaign(id,state.campaigns[id]);
    getActiveCampaign();saveStore();await mergeRemoteBrand(state);await flushSyncQueue();
    const pending=Object.values(readQueue()),held=pending.filter(v=>v.held||typeof v.expectedRevision!=="string").length;
    document.getElementById("connModeBadge").textContent=held?"Google Sheets Connected / รอตรวจสอบคิว "+held:"Google Sheets Connected";
    if(JSON.stringify(store.campaigns)!==before)refreshWhenIdle();
  }catch(e){_scopeStatusV2.set(id,{verified:false});renderRemoteHoldV2();console.warn("pull failed",e)}finally{_pulling=false;if(_pullAgain){_pullAgain=false;setTimeout(pullRemoteState,0)}}
}

// ไม่วาดหน้าจอใหม่ขณะผู้ใช้กำลังพิมพ์
function refreshWhenIdle() {
  const el = document.activeElement;
  if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) {
    el.addEventListener("blur", () => setTimeout(refreshWhenIdle, 100), { once: true });
    return;
  }
  syncAllUI();
}

function startSync() {
  if (!isApiEnabled()) return;
  renderRemoteHoldV2();pullRemoteState();
  window.addEventListener("online", pullRemoteState);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) pullRemoteState(); });
  setInterval(() => { if (!document.hidden) pullRemoteState(); }, 60000);
}
