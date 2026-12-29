// ซิงก์ข้อมูลกับ Google Sheets / Drive
// หลักการ: บันทึกลงเบราว์เซอร์ก่อนเสมอ -> เข้าคิว -> ส่งขึ้นเซิร์ฟเวอร์ (ออฟไลน์ก็ไม่หาย)
const QUEUE_KEY = "pattani_doh_pending_queue_v1";
const REMOTE_CACHE_KEY_V3="pattani_doh_verified_scope_cache_v3";
let _syncTimer = null;
let _syncInFlight = false;
const _remoteRevisions = new Map(), _knownCampaigns = new Set(), _scopeStatusV2=new Map(), _scopeHiddenV2=new WeakMap(),_remoteConfigV3=new Map(),_syncErrorsV3=new Map(),_scopeMutationEpochV3=new Map();
function expectedRevision(key,action,data){
  if(action==="logExport")return "";
  if(_remoteRevisions.has(key))return _remoteRevisions.get(key);
  return (action==="upsertDay"||action==="saveConfig")&&_knownCampaigns.has(data.campaignId)?"":null;
}
let _globalMutationEpochV3=0;
function rememberRemote(id,state,cached=false,globalFresh=true){
  const c=state.campaigns[id]; if(!c)return;
  if(!Array.isArray(c.heldRecords)||typeof c.heldUnassigned!=="boolean")throw Error("invalid_scope");
  _scopeStatusV2.set(id,{verified:true,cached,held:[...new Set(c.heldRecords)],unassigned:c.heldUnassigned,hasConfig:!!c.config});
  _remoteConfigV3.set(id,c.config?{startDate:c.config.startDate,endDate:c.config.endDate,base:{...c.config.base},revision:c.config.revision,updatedAt:c.config.updatedAt}:null);
  for(const k of [..._remoteRevisions.keys()])if(k==="config:"+id||k.startsWith("day:"+id+":"))_remoteRevisions.delete(k);
  _knownCampaigns.add(id);_remoteRevisions.set("config:"+id,c.config?.revision||"");
  Object.entries(c.records||{}).forEach(([date,r])=>_remoteRevisions.set("day:"+id+":"+date,r.revision||""));
  for(const date of c.heldRecords||[])_remoteRevisions.set("day:"+id+":"+date,null);
  if(!cached&&globalFresh){_remoteRevisions.set("brand",state.brand?.revision||"");_remoteRevisions.set("logo",state.logo?.revision||"");}
}

function campaignScopeV2(){
 if(!isApiEnabled())return {blocked:false,message:""};
 const id=campaignKey(store.activeFestival,store.activeYearBE),state=_scopeStatusV2.get(id);
 if(!state?.verified)return {blocked:true,message:"กำลังยืนยันข้อมูลรอบนี้"};
 if(state.held.length||state.unassigned)return {blocked:true,message:"มีข้อมูลรอตรวจสอบ "+state.held.length+" วัน"+(state.unassigned?" / มีรายการที่ยังไม่ระบุวัน":"")+". ไม่ถือว่าเป็นศูนย์; รายงานและส่งออกถูกระงับ"};
 if(state.cached)return {blocked:true,cached:true,message:state.offline?"แสดงข้อมูลที่ยืนยันครั้งล่าสุด (ยังเชื่อมต่อไม่ได้)":"แสดงข้อมูลที่ยืนยันครั้งล่าสุด กำลังอัปเดต"};
 if(!state.hasConfig)return {blocked:true,message:"ยังไม่มีการตั้งค่ารอบนี้ กรุณาระบุช่วงวันและข้อมูลพื้นฐานก่อนบันทึก"};
 return {blocked:false,message:""};
}
function committedCampaignV3(){const c=getActiveCampaign();if(!isApiEnabled())return c;if(!_scopeStatusV2.get(activeCampaignIdV3())?.verified||!c.committedConfig)return null;const currentDay=c.selectedDateV3||getDayList(c)[c.selectedDay]?.iso;const committed={...c,...configFieldsV3(c.committedConfig),records:c.committedRecords||{}};const days=getDayList(committed);const index=days.findIndex(x=>x.iso===currentDay);committed.selectedDay=index>=0?index:Math.min(Math.max(0,c.selectedDay),Math.max(0,days.length-1));return committed;}
function reportReadyV3(){const c=committedCampaignV3(),day=c&&getDayList(c)[c.selectedDay],q=readQueue(),id=activeCampaignIdV3();return !campaignScopeV2().blocked&&!!day&&Object.values(c.base).every(knownMetricV3)&&getDayList(c).every((d,i)=>i<=c.selectedDay||c.records[d.iso]?reportDayKnownV3(c,d):true)&&!Object.keys(q).some(k=>k==="config:"+id||k.startsWith("day:"+id+":"));}
function reportSignatureV3(){const c=committedCampaignV3();return c?JSON.stringify([activeCampaignIdV3(),c.startDate,c.endDate,c.base,c.committedConfig?.revision,c.selectedDay,c.records]):null;}
function renderRemoteHoldV2(){
 const state=campaignScopeV2(),reportReady=reportReadyV3();
 for(const name of ["dashboard","export","entry"]){const page=document.getElementById("page-"+name);if(!page)continue;
 let alert=document.getElementById("v2-scope-alert-"+name);
 if(!alert){alert=document.createElement("div");alert.id="v2-scope-alert-"+name;alert.className="p-3 rounded-xl border border-amber-400 bg-amber-50 text-amber-900 font-semibold";alert.setAttribute("role","status");page.prepend(alert);}
 const exportHeld=name==="export"&&!reportReady;const blocked=state.blocked||exportHeld;
 alert.textContent=state.blocked?state.message:exportHeld?"ยังไม่มีข้อมูลประจำวันที่บันทึกแล้ว หรือมีร่างรอบันทึก":"";alert.hidden=!blocked;alert.style.display=blocked?"":"none";
 if(name!=="entry"){for(const el of [...page.children]){if(el===alert)continue;
 if(blocked&&!(state.cached&&name==="dashboard"&&_scopeStatusV2.get(activeCampaignIdV3())?.hasConfig&&committedCampaignV3())){if(!_scopeHiddenV2.has(el))_scopeHiddenV2.set(el,el.style.display);el.style.display="none";}
 else if(_scopeHiddenV2.has(el)){el.style.display=_scopeHiddenV2.get(el);_scopeHiddenV2.delete(el);}}}
 }
 for(const id of ["btnExportExcel","btnExportPdf","btnExportJpg"]){const el=document.getElementById(id);if(el&&el.dataset.busy!=="1")el.disabled=!reportReady;}
 renderSyncStatusV3();
}

function activeCampaignIdV3(){return campaignKey(store.activeFestival,store.activeYearBE);}
function validatedScopeV3(id,state){const c=state?.campaigns?.[id];return !!c&&Object.keys(state.campaigns).length===1&&Array.isArray(c.heldRecords)&&typeof c.heldUnassigned==="boolean"&&c.records&&typeof c.records==="object"&&(!c.config||typeof c.config.revision==="string");}
function saveScopeCacheV3(id,state){
 if(!validatedScopeV3(id,state))return;
 try{const all=JSON.parse(localStorage.getItem(REMOTE_CACHE_KEY_V3)||"{}");all[id]={savedAt:new Date().toISOString(),state:{campaigns:{[id]:state.campaigns[id]},brand:null,logo:null}};
 const keys=Object.keys(all).sort((a,b)=>String(all[b].savedAt).localeCompare(String(all[a].savedAt)));for(const key of keys.slice(14))delete all[key];localStorage.setItem(REMOTE_CACHE_KEY_V3,JSON.stringify(all));}catch(e){}
}
function hydrateCachedScopeV3(id=activeCampaignIdV3()){
 if(!isApiEnabled()||_scopeStatusV2.get(id)?.verified)return false;
 try{const c=JSON.parse(localStorage.getItem(REMOTE_CACHE_KEY_V3)||"{}")[id];if(!c||!validatedScopeV3(id,c.state))return false;
 const local=store.campaigns[id],remote=c.state.campaigns[id];if(local?.committedConfig?.revision&&local.committedConfig.revision!==remote.config?.revision)return false;for(const [day,r] of Object.entries(local?.committedRecords||{}))if(r.revision&&r.revision!==remote.records[day]?.revision)return false;
 rememberRemote(id,c.state,true);mergeRemoteCampaign(id,c.state.campaigns[id]);saveStore();return true;}catch(e){return false;}
}
function renderSyncStatusV3(){
 const id=activeCampaignIdV3(),q=readQueue(),item=q["config:"+id],scope=_scopeStatusV2.get(id),review=Object.keys(q).some(k=>k.startsWith("review:config:"+id+":"));
 const all=Object.values(q),held=all.filter(x=>x.held).length,pending=all.filter(x=>!x.held).length,badge=document.getElementById("connModeBadge");
 if(badge)badge.textContent=!isApiEnabled()?"เฉพาะเครื่องนี้":held?"รอตรวจสอบ "+held:pending?"รอบันทึก "+pending:scope?.verified&&!scope.cached?"เชื่อมต่อแล้ว":"กำลังเชื่อมต่อ";
 const page=document.getElementById("page-settings");if(!page)return;let bar=document.getElementById("config-save-status-v3");
 if(!bar){bar=document.createElement("div");bar.id="config-save-status-v3";bar.className="p-3 rounded-xl border border-obsidian-900/10 bg-white/75 text-slate-700 text-sm font-semibold";bar.setAttribute("role","status");bar.setAttribute("aria-live","polite");page.prepend(bar);}
 let message;if(!isApiEnabled())message="บันทึกเฉพาะเครื่องนี้";
 else if(item?.held||review)message="มีร่างที่ต้องตรวจสอบก่อนส่ง ข้อมูลเดิมยังไม่ถูกเขียนทับ";
 else if(_syncErrorsV3.has("config:"+id))message="ยังบันทึกออนไลน์ไม่สำเร็จ เก็บร่างไว้และจะส่งซ้ำ";
 else if(item?.awaitingFields)message="กรอกช่วงวันและข้อมูลพื้นฐานให้ครบเพื่อบันทึก";
 else if(item?.sent)message="กำลังบันทึก";
 else if(item)message=typeof item.expectedRevision==="string"?"รอบันทึก":"เก็บร่างแล้ว รอยืนยันข้อมูลรอบนี้";
 else if(scope?.updating)message="แสดงข้อมูลที่ยืนยันครั้งล่าสุด กำลังอัปเดต";
 else if(scope?.verified&&!scope.cached)message=scope.hasConfig?"ข้อมูลการตั้งค่าตรงกับระบบแล้ว":"ยังไม่มีการตั้งค่ารอบนี้";
 else if(scope?.cached)message="แสดงข้อมูลที่ยืนยันครั้งล่าสุด กำลังอัปเดต";
 else message="กำลังโหลดข้อมูลการตั้งค่าจริง";
 bar.textContent=message;
}
function invalidateScopeCacheV3(id){if(!id)return;try{const all=JSON.parse(localStorage.getItem(REMOTE_CACHE_KEY_V3)||"{}");delete all[id];localStorage.setItem(REMOTE_CACHE_KEY_V3,JSON.stringify(all));}catch(e){} _scopeMutationEpochV3.set(id,(_scopeMutationEpochV3.get(id)||0)+1);}
function scheduleQueueV3(delay=400){if(_syncTimer)clearTimeout(_syncTimer);_syncTimer=setTimeout(flushSyncQueue,delay);}
function configFieldsV3(c){return {startDate:c.startDate,endDate:c.endDate,base:{staff:c.base.staff,center:c.base.center,toilet:c.base.toilet,truck:c.base.truck}};}
function configSameV3(a,b){return !!a&&!!b&&a.startDate===b.startDate&&a.endDate===b.endDate&&["staff","center","toilet","truck"].every(k=>String(a.base?.[k])===String(b.base?.[k]));}
function configPatchV3(fields,c){const patch={};for(const k of fields){if(k==="startDate"||k==="endDate")patch[k]=c[k];else if(["staff","center","toilet","truck"].includes(k))patch[k]=c.base[k];}return patch;}
function configPayloadV3(id,job,base,rev){
 const defaults=createEmptyCampaign(campaignMeta(id).festival,campaignMeta(id).yearBE),cfg=configFieldsV3(base||defaults);job.proofBase=configFieldsV3(base||defaults);
 for(const [key,value] of Object.entries(job.patch)){if(key==="startDate"||key==="endDate")cfg[key]=value;else cfg.base[key]=value;}
 const start=Date.parse(cfg.startDate+"T00:00:00Z"),end=Date.parse(cfg.endDate+"T00:00:00Z");
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<start||end-start>=(MAX_DAYS*86400000)||!Object.values(cfg.base).every(v=>v!==""&&v!==null&&Number.isSafeInteger(Number(v))&&Number(v)>=0&&Number(v)<=999999999)){job.awaitingFields=true;job.expectedRevision=rev;job.data=null;return job;}
 job.expectedRevision=rev;job.data={...campaignMeta(id),...cfg,updatedAt:job.updatedAt};delete job.awaitingFields;delete job.held;return job;
}
function composeConfigLocalV3(id,job){const c=store.campaigns[id];if(!c||!job?.data)return;c.startDate=job.data.startDate;c.endDate=job.data.endDate;c.base={...job.data.base};c.configUpdatedAt=job.updatedAt;saveStore();}
function resolvePendingConfigV3(id,remote){
 const key="config:"+id,q=readQueue(),item=q[key],cfg=remote.config;
 let reviewChanged=false;for(const [k,r] of Object.entries(q))if(k.startsWith("review:config:"+id+":")&&cfg&&configSameV3(r.data,cfg)){delete q[k];reviewChanged=true;}if(reviewChanged)writeQueue(q);
 if(item?.origin==="explicit-config-v3"&&!item.sent&&!item.held&&typeof item.expectedRevision!=="string"){
  configPayloadV3(id,item,cfg,cfg?.revision||"");q[key]=item;writeQueue(q);composeConfigLocalV3(id,item);renderSyncStatusV3();return;
 }
 if(item&&item.origin!=="explicit-config-v3"&&item.held==="revision_unknown"&&cfg&&configSameV3(item.data,cfg)){delete q[key];writeQueue(q);const c=store.campaigns[id];if(c){Object.assign(c,configFieldsV3(cfg),{configUpdatedAt:cfg.updatedAt,configSyncSource:cfg.updatedAt,configRevision:cfg.revision});saveStore();}}
}
function readQueue() {
  try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || "{}"); } catch (e) { return {}; }
}
function writeQueue(q) {
  try { localStorage.setItem(QUEUE_KEY, JSON.stringify(q));return true; }
  catch (e) { showToast("พื้นที่เบราว์เซอร์เต็ม ข้อมูลอาจยังไม่ถูกส่ง");return false; }
}

function enqueue(key, action, data) {
 if(!isApiEnabled())return;const q=readQueue(),previous=q[key],observed=expectedRevision(key,action,data);
 const expected=previous&&!previous.held&&typeof previous.expectedRevision==="string"?previous.expectedRevision:observed;
 const draft={action,data,stamp:previous?.origin==="explicit-edit-v3"&&!previous.sent&&!previous.held?previous.stamp:Date.now()+"_"+Math.random(),expectedRevision:expected,origin:"explicit-edit-v3",...(typeof expected!=="string"?{awaitingProof:true}:{})};
 if(previous?.sent||previous&&!previous.held&&previous.origin==="explicit-edit-v2"){const next={...draft,stamp:previous.next?.stamp||draft.stamp};q[key]={...previous,next};}
 else if(previous?.held){q["review:"+key+":"+previous.stamp]={...previous,held:previous.held};q[key]=draft;}else q[key]=draft;
 if(!writeQueue(q))_syncErrorsV3.set(key,"local_storage_failed");renderSyncStatusV3();scheduleQueueV3();if(typeof q[key].expectedRevision!=="string"&&!q[key].held)pullRemoteState(data.campaignId||activeCampaignIdV3());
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

function enqueueConfigSync(campaignId,fields=["startDate","endDate","staff","center","toilet","truck"]) {
 const id=campaignId||activeCampaignIdV3(),c=store.campaigns[id];if(!c)return;
 c.configUpdatedAt=new Date().toISOString();saveStore();if(!isApiEnabled())return;
 const key="config:"+id,q=readQueue(),previous=q[key],freshPatch=configPatchV3(fields,c);if(!Object.keys(freshPatch).length)return;
 let prior=previous;
 if(prior?.held){q["review:"+key+":"+prior.stamp]={...prior,held:prior.held};delete q[key];prior=null;}
 const priorDraft=prior?.sent?prior.next:prior;
 const job={action:"saveConfig",origin:"explicit-config-v3",stamp:priorDraft?.origin==="explicit-config-v3"?priorDraft.stamp:Date.now()+"_"+Math.random(),patch:{...(priorDraft?.origin==="explicit-config-v3"?priorDraft.patch:{}),...freshPatch},updatedAt:c.configUpdatedAt,expectedRevision:null,data:null};
 if(prior?.sent||prior&&prior.origin!=="explicit-config-v3")q[key]={...prior,next:job};
 else{const remote=_remoteConfigV3.get(id);if(priorDraft?.origin==="explicit-config-v3"&&typeof priorDraft.expectedRevision==="string")configPayloadV3(id,job,priorDraft.proofBase||priorDraft.data,priorDraft.expectedRevision);else if(_remoteConfigV3.has(id))configPayloadV3(id,job,remote,remote?.revision||"");q[key]=job;composeConfigLocalV3(id,job);}
 if(!writeQueue(q)){_syncErrorsV3.set(key,"local_storage_failed");renderSyncStatusV3();return;}
 _syncErrorsV3.delete(key);renderSyncStatusV3();scheduleQueueV3();
 if(typeof q[key].expectedRevision!=="string"&&!q[key].held)pullRemoteState(id);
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
 if(item.action==="upsertDay"&&c&&d.campaignId===activeCampaignIdV3()&&currentPage==="entry")renderDayPills("entryDayPills",c,getDayList(c));
 if(item.action==="saveConfig"&&c?.configUpdatedAt===d.updatedAt){c.configRevision=revision;c.configSyncSource=d.updatedAt;saveStore();}
 if(item.action==="saveBrand"&&brand.updatedAt===d.updatedAt){brand.revision=revision;brand.syncSourceUpdatedAt=d.updatedAt;try{localStorage.setItem(BRAND_KEY,JSON.stringify(brand))}catch(e){}}
 if(item.action==="saveLogo"&&brand.logoUpdatedAt===d.updatedAt){brand.logoRevision=revision;brand.logoSyncSource=d.updatedAt;try{localStorage.setItem(BRAND_KEY,JSON.stringify(brand))}catch(e){}}
}
async function flushSyncQueue(){
 if(_syncInFlight||!isApiEnabled())return;_syncInFlight=true;
 try{for(;;){
  const q=readQueue(),key=Object.keys(q).find(k=>!q[k].held&&["explicit-edit-v2","explicit-edit-v3","explicit-config-v3"].includes(q[k].origin)&&q[k].action!=="resetCampaign"&&typeof q[k].expectedRevision==="string"&&q[k].data);
  if(!key){let changed=false;for(const k of Object.keys(q)){if(!q[k].held&&!["explicit-edit-v2","explicit-edit-v3","explicit-config-v3"].includes(q[k].origin)){q[k].held="legacy_queue_review";changed=true;}}if(changed)writeQueue(q);break;}
  const item=q[key];item.sent=true;if(!writeQueue(q)){_syncErrorsV3.set(key,"local_storage_failed");break;}renderSyncStatusV3();
  try{
   const result=await apiCall(item.action,{...item.data,requestId:item.stamp,...(item.action==="logExport"?{}:{expectedRevision:item.expectedRevision})});
   if(!result||!["saved","duplicate"].includes(result.status)||typeof result.revision!=="string")throw Error("invalid_receipt");
   _remoteRevisions.set(key,result.revision);if(key==="brand"||key==="logo")_globalMutationEpochV3++;if(item.data.campaignId)invalidateScopeCacheV3(item.data.campaignId);
   if(item.action==="saveConfig"){const confirmed={...configFieldsV3(item.data),revision:result.revision,updatedAt:item.data.updatedAt};_remoteConfigV3.set(item.data.campaignId,confirmed);const c=store.campaigns[item.data.campaignId];if(c){c.committedConfig=confirmed;saveStore();}const sc=_scopeStatusV2.get(item.data.campaignId);if(sc?.verified)sc.hasConfig=true;}
   if(item.action==="upsertDay"){const c=store.campaigns[item.data.campaignId];if(c){c.committedRecords=c.committedRecords||{};c.committedRecords[item.data.reportDate]={...item.data.record,revision:result.revision};saveStore();}}
   const cur=readQueue(),active=cur[key];if(active?.stamp===item.stamp){markSyncedV2(key,item,result.revision);
    if(active.next){const next=active.next;if(next.origin==="explicit-config-v3"){configPayloadV3(item.data.campaignId,next,item.data,result.revision);composeConfigLocalV3(item.data.campaignId,next);}else{next.expectedRevision=result.revision;delete next.awaitingProof;if(next.held==="revision_unknown")delete next.held;}cur[key]=next;}
    else delete cur[key];}
   if(!writeQueue(cur)){_syncErrorsV3.set(key,"local_storage_failed");break;}_syncErrorsV3.delete(key);renderSyncStatusV3();
  }catch(e){
   const permanent=["conflict","REVISION_CONFLICT","REQUEST_PAYLOAD_CONFLICT","UNCOMMITTED_IDENTITY_HELD","reset_requires_review","invalid_request","CONFIG_RANGE_EXCLUDES_REPORT","CONFIG_PENDING_REPORT_HELD","REPORT_SCOPE_HELD"].includes(e.message);
   const cur=readQueue();if(permanent&&cur[key]?.stamp===item.stamp){cur[key].held=e.message;writeQueue(cur);showToast("เก็บร่างไว้เพื่อตรวจสอบก่อนบันทึก ข้อมูลจริงไม่ถูกเขียนทับ");renderSyncStatusV3();if(item.data.campaignId)pullRemoteState(item.data.campaignId);continue;}
   _syncErrorsV3.set(key,e.message||"network_error");renderSyncStatusV3();break;
  }
 }}finally{_syncInFlight=false;renderRemoteHoldV2();if(currentPage==="dashboard"||currentPage==="export")refreshWhenIdle();}
}
// ส่งรายงานเป็นไฟล์เก็บใน Drive และบันทึกประวัติการส่งออก
function logExport(format, fileName, dataUri, campaignId=activeCampaignIdV3()) {
  if (!isApiEnabled()) return;
  enqueue("export:"+Date.now()+"_"+Math.random(),"logExport", {
    format, fileName, dataUri: dataUri || "",
    campaignId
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
  c.committedConfig=cfg?{...configFieldsV3(cfg),revision:cfg.revision,updatedAt:cfg.updatedAt}:null;c.committedRecords=JSON.parse(JSON.stringify(remote.records||{}));
  for(const [iso,local] of Object.entries(c.records)){if(Object.prototype.hasOwnProperty.call(remote.records,iso)||q["day:"+id+":"+iso])continue;if(local?.updatedAt&&local.updatedAt!==local.syncSourceUpdatedAt)continue;delete c.records[iso];}
  if(!cfg&&!q["config:"+id]&&isGeneratedMockConfigV3(c,id)){const empty=createEmptyCampaign(meta.festival,meta.yearBE);c.startDate=empty.startDate;c.endDate=empty.endDate;c.base=empty.base;c.selectedDay=0;}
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

async function mergeRemoteBrand(state,epoch=_globalMutationEpochV3) {
  if(epoch!==_globalMutationEpochV3)return;
  const q = readQueue();
  let changed = false;
  if (state.brand && state.brand.revision!==brand.revision && !q.brand && (!brand.updatedAt||brand.updatedAt===brand.syncSourceUpdatedAt||brand.updatedAt===state.brand.updatedAt)) {
    brand = { ...brand, ...state.brand, syncSourceUpdatedAt:state.brand.updatedAt };
    changed = true;
  }
  const logo = state.logo;
  if (logo && (logo.revision!==brand.logoRevision||logo.hasFile!==Boolean(brand.logoDataUri)) && !q.logo && (!brand.logoUpdatedAt||brand.logoUpdatedAt===brand.logoSyncSource||brand.logoUpdatedAt===logo.updatedAt)) {
    const localLogoStamp=brand.logoUpdatedAt,localLogoRevision=brand.logoRevision;
    const dataUri=logo.hasFile?await apiCall("getLogo"):"";
    if(epoch!==_globalMutationEpochV3||readQueue().logo||brand.logoUpdatedAt!==localLogoStamp||brand.logoRevision!==localLogoRevision||_remoteRevisions.get("logo")!==(logo.revision||""))return;
    brand.logoDataUri=dataUri;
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

function resolveFreshGenericV3(id){const q=readQueue();let changed=false;for(const [key,item] of Object.entries(q)){if(item.origin!=="explicit-edit-v3"||item.sent||item.held||!item.awaitingProof)continue;if(item.data.campaignId&&item.data.campaignId!==id)continue;const expected=expectedRevision(key,item.action,item.data);if(expected===""){item.expectedRevision="";delete item.awaitingProof;changed=true;}else if(typeof expected==="string"){item.held="revision_unknown";changed=true;}}if(changed)writeQueue(q);}
function resumePendingScopesV3(){for(const [key,item] of Object.entries(readQueue()))if(!item.held&&typeof item.expectedRevision!=="string"&&["explicit-config-v3","explicit-edit-v3"].includes(item.origin)){const id=item.data?.campaignId||(key.startsWith("config:")?key.slice(7):activeCampaignIdV3());if(id)pullRemoteState(id);}}
let _pullingIdV3=null;const _pullRequestedV3=new Set();
async function pullRemoteState(target){
 if(!isApiEnabled())return;const id=typeof target==="string"?target:activeCampaignIdV3();
 if(_pullingIdV3===id)return;if(_pullingIdV3){_pullRequestedV3.add(id);return;}
 _pullingIdV3=id;_pullRequestedV3.delete(id);const oldScope=_scopeStatusV2.get(id);if(oldScope?.verified)oldScope.updating=true;const mutationEpoch=_scopeMutationEpochV3.get(id)||0,globalEpoch=_globalMutationEpochV3;renderSyncStatusV3();
 try{
  const state=await apiCall("getState",{campaignId:id});if(!validatedScopeV3(id,state))throw Error("invalid_scope");
  if((_scopeMutationEpochV3.get(id)||0)!==mutationEpoch){_pullRequestedV3.add(id);return;}
  const before=JSON.stringify(store.campaigns);rememberRemote(id,state,false,globalEpoch===_globalMutationEpochV3);saveScopeCacheV3(id,state);
  resolvePendingConfigV3(id,state.campaigns[id]);resolveFreshGenericV3(id);mergeRemoteCampaign(id,state.campaigns[id]);getActiveCampaign();saveStore();
  if(id===activeCampaignIdV3()){renderRemoteHoldV2();if(JSON.stringify(store.campaigns)!==before)refreshWhenIdle();}
  if(id===activeCampaignIdV3()&&globalEpoch===_globalMutationEpochV3)mergeRemoteBrand(state,globalEpoch).catch(()=>{});flushSyncQueue();renderSyncStatusV3();
 }catch(e){const existing=_scopeStatusV2.get(id);_scopeStatusV2.set(id,existing?.verified?{...existing,cached:true,offline:true}:{verified:false});if(id===activeCampaignIdV3())renderRemoteHoldV2();console.warn("pull failed",e);}
 finally{_pullingIdV3=null;const next=_pullRequestedV3.values().next().value;if(next)setTimeout(()=>pullRemoteState(next),0);}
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
  hydrateCachedScopeV3();renderRemoteHoldV2();refreshWhenIdle();pullRemoteState();resumePendingScopesV3();flushSyncQueue();
  window.addEventListener("online", ()=>{pullRemoteState();resumePendingScopesV3();flushSyncQueue();});
  document.addEventListener("visibilitychange", () => { if (!document.hidden) pullRemoteState(); });
  setInterval(() => { if (!document.hidden) {pullRemoteState();resumePendingScopesV3();flushSyncQueue();} }, 60000);
}
