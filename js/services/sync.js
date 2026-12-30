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
let _reportBrandV11=null;
function rememberReportBrandV11(value,revision,absent=false){
 if(typeof revision!=="string"||(!absent&&!revision)||(!absent&&typeof value!=="string")){_reportBrandV11=null;return;}
 const name=(value||"").trim()||"แขวงทางหลวงปัตตานี";
 _reportBrandV11={name,revision};
}
function reportAgencyV11(){const q=readQueue();return _reportBrandV11&&_remoteRevisions.get("brand")===_reportBrandV11.revision&&!q.brand?_reportBrandV11:null;}
function rememberRemote(id,state,cached=false,globalFresh=true){
  const c=state.campaigns[id]; if(!c)return;
  if(!Array.isArray(c.heldRecords)||typeof c.heldUnassigned!=="boolean")throw Error("invalid_scope");
  _scopeStatusV2.set(id,{verified:true,cached,verifiedAt:cached?null:Date.now(),held:[...new Set(c.heldRecords)],unassigned:c.heldUnassigned,hasConfig:!!c.config});
  _remoteConfigV3.set(id,c.config?{startDate:c.config.startDate,endDate:c.config.endDate,base:{...c.config.base},revision:c.config.revision,updatedAt:c.config.updatedAt}:null);
  for(const k of [..._remoteRevisions.keys()])if(k==="config:"+id||k.startsWith("day:"+id+":"))_remoteRevisions.delete(k);
  _knownCampaigns.add(id);_remoteRevisions.set("config:"+id,c.config?.revision||"");
  Object.entries(c.records||{}).forEach(([date,r])=>_remoteRevisions.set("day:"+id+":"+date,r.revision||""));
  for(const date of c.heldRecords||[])_remoteRevisions.set("day:"+id+":"+date,null);
  if(!cached&&globalFresh){_remoteRevisions.set("brand",state.brand?.revision||"");_remoteRevisions.set("logo",state.logo?.revision||"");if(Object.hasOwn(state,"brand"))rememberReportBrandV11(state.brand?.agencyName,state.brand?.revision||"",state.brand===null);else _reportBrandV11=null;}
}

function campaignScopeV2(){
 if(!isApiEnabled())return {blocked:false,message:""};
 const id=campaignKey(store.activeFestival,store.activeYearBE),state=_scopeStatusV2.get(id);
 if(!state?.verified)return {blocked:true,message:"กำลังยืนยันข้อมูลรอบนี้"};
 if(state.held.length||state.unassigned)return {blocked:true,message:"ข้อมูลบางส่วนไม่พร้อมใช้งาน"};
 if(navigator.onLine===false)return {blocked:true,cached:true,message:"ออฟไลน์"};
 if(state.cached)return {blocked:true,cached:true,message:state.offline?"แสดงข้อมูลที่ยืนยันครั้งล่าสุด (ยังเชื่อมต่อไม่ได้)":"แสดงข้อมูลที่ยืนยันครั้งล่าสุด กำลังอัปเดต"};
 if(!state.hasConfig)return {blocked:true,message:"ยังไม่มีการตั้งค่ารอบนี้ กรุณาระบุช่วงวันและข้อมูลพื้นฐานก่อนบันทึก"};
 return {blocked:false,message:""};
}
function committedCampaignV3(){const c=getActiveCampaign();if(!isApiEnabled())return c;if(!_scopeStatusV2.get(activeCampaignIdV3())?.verified||!c.committedConfig)return null;const currentDay=c.selectedDateV3||getDayList(c)[c.selectedDay]?.iso;const committed={...c,...configFieldsV3(c.committedConfig),records:c.committedRecords||{}};const days=getDayList(committed);const index=days.findIndex(x=>x.iso===currentDay);committed.selectedDay=index>=0?index:Math.min(Math.max(0,c.selectedDay),Math.max(0,days.length-1));return committed;}
function reportReadyV3(){
 const c=committedCampaignV3(),days=c?getDayList(c):[],day=days[c?.selectedDay],q=readQueue(),id=activeCampaignIdV3();
 if(!isApiEnabled()||campaignScopeV2().blocked||!reportAgencyV11()||!day||Object.keys(q).some(k=>k==="config:"+id||k.startsWith("review:config:"+id+":")))return false;
 // A confirmed server record is the report source, including explicitly saved blank numeric fields.
 const confirmed=(key,r)=>typeof r?.revision==="string"&&r.revision.length>0&&_remoteRevisions.get(key)===r.revision;
 return confirmed("config:"+id,c.committedConfig)&&days.every((d,i)=>{const r=c.records[d.iso];return i<=c.selectedDay?confirmed("day:"+id+":"+d.iso,r)&&hasDayData(c,d.iso):!Object.hasOwn(c.records,d.iso)||confirmed("day:"+id+":"+d.iso,r);});
}
function reportSignatureV3(){const c=committedCampaignV3();return c?JSON.stringify([activeCampaignIdV3(),c.startDate,c.endDate,c.base,c.committedConfig?.revision,c.selectedDay,c.records,reportAgencyV11()]):null;}
function renderRemoteHoldV2(){
 const state=campaignScopeV2(),reportReady=reportReadyV3();
 for(const name of ["dashboard","export","entry"]){const page=document.getElementById("page-"+name);if(!page)continue;
 let alert=document.getElementById("v2-scope-alert-"+name);
 if(!alert){alert=document.createElement("div");alert.id="v2-scope-alert-"+name;alert.className="p-3 rounded-xl border border-amber-400 bg-amber-50 text-amber-900 font-semibold";alert.setAttribute("role","status");page.prepend(alert);}
 const exportHeld=name==="export"&&!reportReady;const blocked=state.blocked||exportHeld;
 alert.textContent=state.blocked?state.message:exportHeld?(!reportAgencyV11()?"กรุณายืนยันชื่อหน่วยงาน":"เลือกวันที่ยืนยันแล้ว"):"";alert.hidden=!blocked;alert.style.display=blocked?"":"none";
 if(name!=="entry"){for(const el of [...page.children]){if(el===alert||name==="export"&&el.id==="exportControlsV5")continue;
 if(blocked&&!(name==="export"&&el.id==="exportPreviewPanelV5"&&!state.blocked&&committedCampaignV3())&&!(state.cached&&name==="dashboard"&&_scopeStatusV2.get(activeCampaignIdV3())?.hasConfig&&committedCampaignV3())){if(!_scopeHiddenV2.has(el))_scopeHiddenV2.set(el,el.style.display);el.style.display="none";}
 else if(_scopeHiddenV2.has(el)){el.style.display=_scopeHiddenV2.get(el);_scopeHiddenV2.delete(el);}}}
 }
 if(currentPage==="export"&&typeof refreshExportPreviewV5==="function")refreshExportPreviewV5();
 if(currentPage==="history"&&typeof renderHistoryV20==="function")renderHistoryV20();
 if(typeof closeStaleArchiveModalV23==="function")closeStaleArchiveModalV23();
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

const RECOVERY_REASONS_V3=new Set(["conflict","REVISION_CONFLICT","revision_unknown"]);
const RECOVERY_CFG_FIELDS_V3=["startDate","endDate","staff","center","toilet","truck"];
const RECOVERY_SVC_FIELDS_V3=["centerUser","restCount","restUser","allCount","allUser","toiletUser","truckHelp","note"];
function recoveryKeyV3(id,day=null){return day?"day:"+id+":"+day:"config:"+id;}
function heldForKeyV3(key,q=readQueue()){return Object.entries(q).filter(([k,v])=>!!v?.held&&(k===key||k.startsWith("review:"+key+":")));}
function recoveryBlockedV3(id,day=null,q=readQueue()){return heldForKeyV3(recoveryKeyV3(id,day),q).length>0;}
function recoveryStampV3(q=readQueue()){let stamp;do{stamp=Date.now()+"_"+Math.random().toString(36).slice(2)+"_"+Math.random().toString(36).slice(2);}while(Object.values(q).some(x=>x.stamp===stamp||x.next?.stamp===stamp));return stamp;}
function recoveryArchiveV3(q,key,item){if(!item||typeof item.stamp!=="string"||!/^[A-Za-z0-9_.-]{1,80}$/.test(item.stamp))return false;const k="review:"+key+":"+item.stamp;if(Object.hasOwn(q,k))return false;q[k]={...item,held:item.held||"revision_unknown"};return true;}
function recoveryVersionsV3(key,q=readQueue()){
 return heldForKeyV3(key,q).flatMap(([queueKey,parent])=>[{queueKey,slot:"root",parent,version:parent},...(parent.next?[{queueKey,slot:"next",parent,version:parent.next}]:[])]);
}
function recoveryExactV3(v,keys){return !!v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));}
function recoveryNumberV3(v,blank=true){return blank&&v===""||(typeof v==="number"||typeof v==="string"&&/^\d+$/.test(v))&&Number.isSafeInteger(Number(v))&&Number(v)>=0&&Number(v)<=999999999;}
function recoveryDayV3(v){return typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+"T00:00:00Z"))&&new Date(v+"T00:00:00Z").toISOString().slice(0,10)===v;}
function recoveryDayDataV3(data,id,day){
 const r=data?.record;
 return recoveryExactV3(data,["campaignId","reportDate","units","record"])&&data.campaignId===id&&data.reportDate===day&&Array.isArray(data.units)&&data.units.length===UNITS.length&&data.units.every((v,i)=>v===UNITS[i])&&recoveryExactV3(r,["confirmedEmpty","svc","acc","updatedAt"])&&typeof r.confirmedEmpty==="boolean"&&recoveryExactV3(r.svc,RECOVERY_SVC_FIELDS_V3)&&RECOVERY_SVC_FIELDS_V3.every(k=>k==="note"?typeof r.svc[k]==="string"&&r.svc[k].length<=2000&&!/[\u0000-\u0008\u000B\u000C\u000E-\u001F<>]/.test(r.svc[k]):recoveryNumberV3(r.svc[k]))&&Array.isArray(r.acc)&&r.acc.length===UNITS.length&&r.acc.every(a=>recoveryExactV3(a,["event","dead","hurt"])&&["event","dead","hurt"].every(k=>recoveryNumberV3(a[k])))&&(!r.confirmedEmpty||[...RECOVERY_SVC_FIELDS_V3.filter(k=>k!=="note").map(k=>r.svc[k]),...r.acc.flatMap(a=>[a.event,a.dead,a.hurt])].every(v=>Number(v)===0));
}
function recoveryLatestV3(id,day){
 const s=_scopeStatusV2.get(id),c=store.campaigns[id],key=recoveryKeyV3(id,day);
 if(!s?.verified||s.cached||s.updating||!Number.isFinite(s.verifiedAt)||s.held.length||s.unassigned||!c||typeof usableFreshProofV4!=="function"||!usableFreshProofV4(id,FRESH_EXPORT_MAX_AGE_V4,day?"export":"config-recovery"))return null;
 if(day&&(!recoveryDayV3(day)||!c.committedConfig||day<c.committedConfig.startDate||day>c.committedConfig.endDate))return null;
 const latest=day?(c.committedRecords?.[day]||null):(c.committedConfig||null),revision=expectedRevision(key,day?"upsertDay":"saveConfig",{campaignId:id});
 if(typeof revision!=="string"||(revision!==""&&!/^CP-[A-Z0-9]{3}\|\d{4}-\d{2}-\d{2}\|RQ-[A-Z0-9]{3}$/.test(revision))||(latest?latest.revision!==revision:revision!=="")||(!day&&!!latest!==s.hasConfig))return null;
 return {revision,latest:latest?JSON.parse(JSON.stringify(latest)):null,epoch:_scopeMutationEpochV3.get(id)||0};
}
function recoveryTargetV3(){const id=activeCampaignIdV3(),c=store.campaigns[id];if(currentPage==="settings")return {id,day:null,key:recoveryKeyV3(id)};if(currentPage==="entry"&&c){const day=getDayList(c)[c.selectedDay]?.iso;if(day)return {id,day,key:recoveryKeyV3(id,day)}}return null;}
function recoverySnapshotV3(target,descriptor,q=readQueue()){
 const {id,day,key}=target,latest=recoveryLatestV3(id,day),p=descriptor?.parent,v=descriptor?.version;
 if(!latest||!p?.held||p.next?.next||!v||typeof v.stamp!=="string"||!/^[A-Za-z0-9_.-]{1,80}$/.test(v.stamp)||!["root","next"].includes(descriptor.slot)||q[descriptor.queueKey]!==p)return null;
 const action=day?"upsertDay":"saveConfig";if(v.action!==action||p.action!==action||descriptor.queueKey!==key&&descriptor.queueKey!=="review:"+key+":"+p.stamp)return null;
 if(v.data&&v.data.campaignId!==id||day&&v.data?.reportDate!==day)return null;
 if(day&&(!v.data||v.data.campaignId!==id||v.data.reportDate!==day)||!day&&v.data&&v.data.campaignId!==id)return null;
 if(!day&&!v.data&&v.origin!=="explicit-config-v3")return null;
 // A selected version may be discarded only after its sibling has a stable archive identity.
 if(p.next&&[p.stamp,p.next.stamp].some(x=>typeof x!=="string"||!/^[A-Za-z0-9_.-]{1,80}$/.test(x))||p.next&&p.stamp===p.next.stamp)return null;
 let draft=null,job=null;
 const rev=latest.revision,eligible=RECOVERY_REASONS_V3.has(p.held)&&!(_syncInFlight)&&(!q[key]||descriptor.queueKey===key&&!!q[key].held);
 if(day){draft=v.data?.record||null;if(eligible&&["explicit-edit-v2","explicit-edit-v3"].includes(v.origin)&&recoveryDayDataV3(v.data,id,day)){const data=JSON.parse(JSON.stringify(v.data));data.record.updatedAt=new Date().toISOString();job={action,origin:"explicit-edit-v3",data,expectedRevision:rev};}}
 else{
  draft=v.data?.base&&recoveryExactV3(v.data.base,["staff","center","toilet","truck"])?configFieldsV3(v.data):null;
  if(eligible&&v.origin==="explicit-config-v3"&&v.patch&&typeof v.patch==="object"&&!Array.isArray(v.patch)&&Object.keys(v.patch).length&&Object.keys(v.patch).every(k=>RECOVERY_CFG_FIELDS_V3.includes(k))){
   const candidate={action,origin:"explicit-config-v3",patch:JSON.parse(JSON.stringify(v.patch)),updatedAt:new Date().toISOString(),expectedRevision:rev,data:null};
   configPayloadV3(id,candidate,latest.latest,rev);
   if(candidate.data&&recoveryDayV3(candidate.data.startDate)&&recoveryDayV3(candidate.data.endDate)&&!Object.keys(store.campaigns[id].committedRecords||{}).some(d=>d<candidate.data.startDate||d>candidate.data.endDate)){job=candidate;draft=configFieldsV3(candidate.data);}
  }
 }
 const token=JSON.stringify([id,day,key,descriptor.queueKey,descriptor.slot,p,latest.revision,latest.latest,latest.epoch]);
 return {target,queueKey:descriptor.queueKey,slot:descriptor.slot,stamp:v.stamp,token,latest:latest.latest,revision:rev,draft,job,canDiscard:!_syncInFlight,canReapply:!!job};
}
function persistRecoveryV3(q,nextStore,queueBefore,storeBefore){
 const nextQueue=JSON.stringify(q),nextRaw=JSON.stringify(nextStore);
 try{
  if(localStorage.getItem(QUEUE_KEY)!==queueBefore||localStorage.getItem(STORAGE_KEY)!==storeBefore)return false;
  localStorage.setItem(STORAGE_KEY,nextRaw);if(localStorage.getItem(STORAGE_KEY)!==nextRaw)throw Error("storage");
  try{if(localStorage.getItem(QUEUE_KEY)!==queueBefore)throw Error("queue changed");localStorage.setItem(QUEUE_KEY,nextQueue);if(localStorage.getItem(QUEUE_KEY)!==nextQueue)throw Error("queue changed");}
  catch(e){if(localStorage.getItem(STORAGE_KEY)===nextRaw)localStorage.setItem(STORAGE_KEY,storeBefore);return false;}
  store=nextStore;return true;
 }catch(e){return false;}
}
function applyRecoveryV3(snapshot,mode){
 if(!snapshot||!["discard","reapply"].includes(mode)||activeCampaignIdV3()!==snapshot.target.id)return false;
 const target=recoveryTargetV3();if(!target||target.key!==snapshot.target.key)return false;
 try{
  const qRaw=localStorage.getItem(QUEUE_KEY),sRaw=localStorage.getItem(STORAGE_KEY);
  if(qRaw===null||sRaw===null||JSON.stringify(JSON.parse(sRaw))!==JSON.stringify(store))return false;
  const q=JSON.parse(qRaw),desc=recoveryVersionsV3(target.key,q).find(x=>x.queueKey===snapshot.queueKey&&x.slot===snapshot.slot&&x.version.stamp===snapshot.stamp),fresh=recoverySnapshotV3(target,desc,q);
  if(!fresh||fresh.token!==snapshot.token||mode==="discard"&&!fresh.canDiscard||mode==="reapply"&&!fresh.canReapply)return false;
  const p=desc.parent,k=target.key,active=desc.queueKey===k,originalVersions=recoveryVersionsV3(k,q),other=desc.slot==="root"?p.next:(()=>{const x={...p};delete x.next;return x;})();
  delete q[desc.queueKey];if(other&&!recoveryArchiveV3(q,k,{...other,held:other.held||"revision_unknown"}))return false;
  const ns=JSON.parse(JSON.stringify(store)),c=ns.campaigns[target.id],latest=fresh.latest,currentLocal=target.day?c.records[target.day]?.updatedAt:c.configUpdatedAt,selectedLocal=target.day?desc.version.data?.record?.updatedAt:desc.version.updatedAt||desc.version.data?.updatedAt,versionTimes=originalVersions.map(v=>target.day?v.version.data?.record?.updatedAt:v.version.updatedAt||v.version.data?.updatedAt).filter(Boolean);
  if(currentLocal&&currentLocal!==latest?.updatedAt&&!versionTimes.includes(currentLocal)&&(mode==="reapply"||active||!Object.hasOwn(q,k)))return false;
  if(mode==="reapply"){
   if(Object.hasOwn(q,k))return false;const job={...fresh.job,stamp:recoveryStampV3(q),...(target.day?{dailyConfirmV4:true}:{})};q[k]=job;
   if(target.day)c.records[target.day]={...job.data.record};else{Object.assign(c,configFieldsV3(job.data));c.configUpdatedAt=job.updatedAt;}
  }else if((active||!Object.hasOwn(q,k))&&(!currentLocal||currentLocal===selectedLocal||currentLocal===latest?.updatedAt)){
   if(target.day){if(latest)c.records[target.day]={...latest,syncSourceUpdatedAt:latest.updatedAt};else delete c.records[target.day];}
   else{const base=latest||createEmptyCampaign(campaignMeta(target.id).festival,campaignMeta(target.id).yearBE);Object.assign(c,configFieldsV3(base));c.configUpdatedAt=latest?.updatedAt||"";c.configSyncSource=latest?.updatedAt||"";c.configRevision=latest?.revision||"";}
  }
  if(!persistRecoveryV3(q,ns,qRaw,sRaw))return false;
  _syncErrorsV3.delete(k);_recoveryExpandedV3=null;
  if(mode==="reapply"){scheduleQueueV3(0);showToast("เก็บร่างนี้ไว้รอบันทึกแล้ว");}else showToast("ยกเลิกร่างที่เลือกแล้ว");
  syncAllUI();return true;
 }catch(e){return false;}
}
let _recoveryExpandedV3=null;
function recoveryCompareRowsV3(snap){
 const rows=[],add=(label,a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))rows.push([label,a,b]);};
 const a=snap.draft,b=snap.latest;
 if(snap.target.day){
  add("ยืนยันไม่มีเหตุ",a?.confirmedEmpty,b?.confirmedEmpty);
  const labels=["ผู้ใช้จุดบริการ","ครั้งพักรถ","ผู้ใช้จุดพักรถ","ครั้งใช้บริการรวม","ผู้ใช้บริการรวม","ผู้ใช้ห้องน้ำ","ช่วยเหลือรถ","หมายเหตุ"];
  RECOVERY_SVC_FIELDS_V3.forEach((k,i)=>add(labels[i],a?.svc?.[k],b?.svc?.[k]));
  UNITS.forEach((u,i)=>["event","dead","hurt"].forEach((k,j)=>add(u+" / "+["เกิดเหตุ","เสียชีวิต","บาดเจ็บ"][j],a?.acc?.[i]?.[k],b?.acc?.[i]?.[k])));
 }else{add("วันเริ่มต้น",a?.startDate,b?.startDate);add("วันสิ้นสุด",a?.endDate,b?.endDate);["staff","center","toilet","truck"].forEach((k,i)=>add(["เจ้าหน้าที่","จุดบริการ","ห้องน้ำ","จุดช่วยรถ"][i],a?.base?.[k],b?.base?.[k]));}
 return rows;
}
function recoveryValueV3(v){return v===null||v===undefined||v===""?"—":typeof v==="boolean"?(v?"ใช่":"ไม่ใช่"):String(v);}
function renderConflictRecoveryV3(){
 const target=recoveryTargetV3();
 for(const page of ["settings","entry"]){const el=document.getElementById("conflict-recovery-"+page);if(el&&currentPage!==page)el.hidden=true;}
 if(!target||!isApiEnabled()){const e=document.getElementById("conflict-recovery-"+currentPage);if(e){e.hidden=true;e.style.display="none";}return;}
 const page=document.getElementById("page-"+currentPage);if(!page)return;let box=document.getElementById("conflict-recovery-"+currentPage);
 if(!box){box=document.createElement("section");box.id="conflict-recovery-"+currentPage;box.className="p-3 rounded-xl border border-amber-400 bg-amber-50 text-amber-900 space-y-3";page.prepend(box);}
 const q=readQueue(),versions=recoveryVersionsV3(target.key,q);box.hidden=!versions.length;box.style.display=versions.length?"":"none";if(!versions.length){_recoveryExpandedV3=null;return;}
 // Freeze immediately when a background receipt enters held, without disabling unrelated day navigation.
 if(target.day){for(const e of document.querySelectorAll("#page-entry input,#page-entry textarea"))e.disabled=true;for(const id of ["btnConfirmEmptyDay","btnClearDay"])if(document.getElementById(id))document.getElementById(id).disabled=true;}
 else for(const id of ["startDateInput","endDateInput","baseStaff","baseCenter","baseToilet","baseTruck","btnApplyDefaultDates"]){const e=document.getElementById(id);if(e)e.disabled=true;}
 const signature=JSON.stringify([target.key,versions.map(v=>[v.queueKey,v.slot,v.parent]),recoveryLatestV3(target.id,target.day),_recoveryExpandedV3,_syncInFlight]);if(box.dataset.signature===signature)return;box.dataset.signature=signature;box.replaceChildren();
 const add=(tag,value,parent=box,cls="")=>{const e=document.createElement(tag);e.textContent=value;if(cls)e.className=cls;parent.append(e);return e;};
 const button=(label,fn,parent=box,disabled=false)=>{const b=add("button",label,parent,"min-h-[40px] px-3 py-2 rounded-xl border border-obsidian-900/10 bg-white text-obsidian-900 font-semibold text-sm");b.type="button";b.disabled=disabled;b.addEventListener("click",fn);return b;};
 const open=_recoveryExpandedV3?.key===target.key;
 add("strong","มีร่างที่ต้องตรวจสอบ "+versions.length+" รายการ");
 button(open?"ปิดรายการ":"ตรวจสอบร่าง",async()=>{_recoveryExpandedV3=open?null:{key:target.key,queueKey:versions[0].queueKey,slot:versions[0].slot};renderConflictRecoveryV3();if(!open){const ok=typeof ensureFreshCampaignV4==="function"&&await ensureFreshCampaignV4(target.id,target.day?undefined:{purpose:"config-recovery"});if(recoveryTargetV3()?.key===target.key){if(!ok)showToast("ยังยืนยันข้อมูลล่าสุดไม่ได้ กรุณาลองใหม่");renderConflictRecoveryV3();}}});
 if(!open)return;
 const meta=campaignMeta(target.id);add("p",meta.festival+" ปี "+meta.yearBE+(target.day?" · "+fmtThaiFull(parseIsoDate(target.day)):""),box,"text-sm font-semibold");
 const latest=recoveryLatestV3(target.id,target.day);
 if(!latest){add("p","รอข้อมูลล่าสุดที่ยืนยันได้ก่อนจัดการร่าง");button("ตรวจข้อมูลล่าสุด",async()=>{const ok=typeof ensureFreshCampaignV4==="function"&&await ensureFreshCampaignV4(target.id,target.day?undefined:{purpose:"config-recovery"});if(recoveryTargetV3()?.key===target.key){if(!ok)showToast("ยังยืนยันข้อมูลล่าสุดไม่ได้ กรุณาลองใหม่");renderConflictRecoveryV3();}});return;}
 const selected=versions.find(x=>x.queueKey===_recoveryExpandedV3.queueKey&&x.slot===_recoveryExpandedV3.slot)||versions[0];
 if(versions.length>1){const list=document.createElement("div");list.className="flex flex-wrap gap-2";box.append(list);versions.forEach((v,i)=>button("ร่างที่ "+(i+1),()=>{_recoveryExpandedV3={key:target.key,queueKey:v.queueKey,slot:v.slot};renderConflictRecoveryV3();},list));}
 const snap=recoverySnapshotV3(target,selected,q);
 if(!snap){add("p","ยังไม่สามารถยืนยันร่างนี้ได้ กรุณาเก็บไว้เพื่อตรวจสอบ");return;}
 const table=document.createElement("table");table.className="w-full text-sm";table.style.tableLayout="fixed";table.style.overflowWrap="anywhere";const head=document.createElement("tr");for(const l of ["รายการ","ร่างที่เลือก","ล่าสุดที่บันทึกแล้ว"])add("th",l,head,"text-left p-2");table.append(head);const diff=recoveryCompareRowsV3(snap);
 for(const row of diff){const tr=document.createElement("tr");row.forEach((v,i)=>add("td",i?recoveryValueV3(v):v,tr,"p-2 break-words border-t border-obsidian-900/10"));table.append(tr);}
 box.append(table);if(!diff.length)add("p","ข้อมูลในร่างนี้ตรงกับข้อมูลที่บันทึกแล้ว");
 const actions=document.createElement("div");actions.className="flex flex-wrap gap-2";box.append(actions);
 const confirm=mode=>openConfirmModal(mode==="discard"?"ใช้ข้อมูลล่าสุด":"บันทึกร่างที่เลือก",mode==="discard"?"ทิ้งร่างที่เลือกในเครื่องนี้เท่านั้น ข้อมูลที่บันทึกแล้วและร่างอื่นจะไม่ถูกเปลี่ยน":"ส่งเฉพาะร่างที่เลือก โดยตรวจว่าข้อมูลล่าสุดยังเป็นรุ่นเดิมก่อนบันทึก หากเปลี่ยนแล้วจะเก็บร่างไว้",mode==="discard"?"ยืนยันการทิ้งร่าง":"ยืนยันการบันทึก",async()=>{const ok=typeof ensureFreshCampaignV4==="function"&&await ensureFreshCampaignV4(target.id,target.day?undefined:{purpose:"config-recovery"});if(!ok||!applyRecoveryV3(snap,mode)){showToast("ข้อมูลหรือร่างเปลี่ยนไป กรุณาตรวจสอบใหม่");renderConflictRecoveryV3();}});
 button("ใช้ข้อมูลล่าสุดและทิ้งร่าง",()=>confirm("discard"),actions,!snap.canDiscard);button("บันทึกร่างนี้อีกครั้ง",()=>confirm("reapply"),actions,!snap.canReapply);
 if(!snap.canReapply)add("p","ยังส่งร่างนี้ไม่ได้จนกว่าข้อมูลและขอบเขตจะยืนยันครบ",box,"text-sm");
}

function renderSyncStatusV3(){
 const id=activeCampaignIdV3(),q=readQueue(),item=q["config:"+id],scope=_scopeStatusV2.get(id),review=Object.keys(q).some(k=>k.startsWith("review:config:"+id+":"));
 const all=Object.values(q),held=all.filter(x=>x.held).length,pending=all.filter(x=>!x.held).length,badge=document.getElementById("connModeBadge");
 if(badge)badge.textContent=!isApiEnabled()?"เฉพาะเครื่องนี้":held?"รอตรวจสอบ "+held:pending?"รอบันทึก "+pending:scope?.verified&&!scope.cached?"เชื่อมต่อแล้ว":"กำลังเชื่อมต่อ";
 const page=document.getElementById("page-settings");if(!page)return;let bar=document.getElementById("config-save-status-v3");
 if(!bar){bar=document.createElement("div");bar.id="config-save-status-v3";bar.className="p-3 rounded-xl border border-obsidian-900/10 bg-white/75 text-slate-700 text-sm font-semibold";bar.setAttribute("role","status");bar.setAttribute("aria-live","polite");page.prepend(bar);}
 let message,normalSuccess=false;if(!isApiEnabled())message="บันทึกเฉพาะเครื่องนี้";
 else if(item?.held||review)message="มีร่างที่ต้องตรวจสอบก่อนส่ง ข้อมูลเดิมยังไม่ถูกเขียนทับ";
 else if(_syncErrorsV3.has("config:"+id))message="ยังบันทึกออนไลน์ไม่สำเร็จ เก็บร่างไว้และจะส่งซ้ำ";
 else if(item?.awaitingFields)message="กรอกช่วงวันและข้อมูลพื้นฐานให้ครบเพื่อบันทึก";
 else if(item?.sent)message="กำลังบันทึก";
 else if(item)message=typeof item.expectedRevision==="string"?"รอบันทึก":"เก็บร่างแล้ว รอยืนยันข้อมูลรอบนี้";
 else if(scope?.updating)message="แสดงข้อมูลที่ยืนยันครั้งล่าสุด กำลังอัปเดต";
 else if(scope?.verified&&!scope.cached){normalSuccess=scope.hasConfig===true;message=scope.hasConfig?"ข้อมูลการตั้งค่าตรงกับระบบแล้ว":"ยังไม่มีการตั้งค่ารอบนี้";}
 else if(scope?.cached)message="แสดงข้อมูลที่ยืนยันครั้งล่าสุด กำลังอัปเดต";
 else message="กำลังโหลดข้อมูลการตั้งค่าจริง";
 if(scope?.verified&&!scope.cached&&!scope.updating&&Number.isFinite(scope.verifiedAt))message+=" · ตรวจล่าสุด "+new Intl.DateTimeFormat("th-TH",{timeZone:"Asia/Bangkok",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date(scope.verifiedAt))+" น.";
 bar.hidden=normalSuccess;bar.textContent=normalSuccess?"":message;renderConflictRecoveryV3();refreshDailyConfirmV4();syncDailySaveProgressV12();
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
 // Held review copies remain until an explicit selected recovery.
 if(item?.origin==="explicit-config-v3"&&!item.sent&&!item.held&&typeof item.expectedRevision!=="string"){
  configPayloadV3(id,item,cfg,cfg?.revision||"");q[key]=item;writeQueue(q);composeConfigLocalV3(id,item);renderSyncStatusV3();return;
 }
 // An identical held draft is still user-owned; do not silently remove it or its next version.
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
 if(action==="upsertDay"&&heldForKeyV3(key,q).length){const draft={action,data,stamp:recoveryStampV3(q),expectedRevision:null,origin:"explicit-edit-v3",held:"revision_unknown"};if(!recoveryArchiveV3(q,key,draft)||!writeQueue(q))_syncErrorsV3.set(key,"local_storage_failed");renderSyncStatusV3();return;}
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
function dailyQueueDataV4(id,iso,rec){return {campaignId:id,reportDate:iso,units:UNITS,record:JSON.parse(JSON.stringify({confirmedEmpty:rec.confirmedEmpty,svc:rec.svc,acc:rec.acc,updatedAt:rec.updatedAt}))};}
function submitDailyDraftV4(id,iso,rec){
 if(isApiEnabled()&&navigator.onLine===false)return false;
 if(id!==activeCampaignIdV3()||getDayList(getActiveCampaign())[getActiveCampaign().selectedDay]?.iso!==iso)return false;
 const key='day:'+id+':'+iso,meta=beginDailyDraftV4(id,iso,rec);if(!touchDailyDraftV4(rec))return false;
 if(!isApiEnabled()){rec.syncSourceUpdatedAt=rec.updatedAt;delete rec._dailyDraftV4;persistDailyDraftV4();refreshDailyConfirmV4();renderDayPills('entryDayPills',getActiveCampaign(),getDayList(getActiveCampaign()));return true;}
 const q=readQueue();if(q[key]||heldForKeyV3(key,q).length)return false;
 const current=expectedRevision(key,'upsertDay',{campaignId:id}),revision=meta.baseRevision;
 const job={action:'upsertDay',data:dailyQueueDataV4(id,iso,rec),stamp:recoveryStampV3(q),expectedRevision:revision,origin:'explicit-edit-v3',dailyConfirmV4:true,draftToken:meta.token};
 if(typeof revision!=='string'||typeof current!=='string'||revision!==current)job.held='revision_unknown';
 q[key]=job;if(!writeQueue(q)){_syncErrorsV3.set(key,'local_storage_failed');renderSyncStatusV3();return false;}
 rec._dailyDraftV4={...meta,dirty:false,submittedStamp:job.stamp};persistDailyDraftV4();_syncErrorsV3.delete(key);renderSyncStatusV3();
 if(job.held){pullRemoteState(id);return true;}scheduleQueueV3(0);return true;
}
function retryConfirmedDailyV15(id,iso){
 if(!isApiEnabled()||navigator.onLine===false||_syncInFlight||id!==activeCampaignIdV3()||getDayList(getActiveCampaign())[getActiveCampaign().selectedDay]?.iso!==iso)return false;
 const key="day:"+id+":"+iso,q=readQueue(),job=q[key];
 if(!job||job.action!=="upsertDay"||job.dailyConfirmV4!==true||job.held||heldForKeyV3(key,q).length||!_syncErrorsV3.has(key))return false;
 startDailySaveProgressV12(id,iso);_syncErrorsV3.delete(key);renderSyncStatusV3();scheduleQueueV3(0);return true;
}
function archiveUnsubmittedDailyAfterConflictV4(q,key,item){if(item.action!=='upsertDay')return;const d=item.data,r=store.campaigns[d.campaignId]?.records[d.reportDate],m=r?._dailyDraftV4;if(!m?.dirty||m.baseStamp!==item.stamp)return;const newer={action:'upsertDay',data:dailyQueueDataV4(d.campaignId,d.reportDate,r),stamp:recoveryStampV3(q),expectedRevision:null,origin:'explicit-edit-v3',held:'revision_unknown',dailyConfirmV4:true,draftToken:m.token};recoveryArchiveV3(q,key,newer);}

function campaignMeta(campaignId) {
  const cut = campaignId.lastIndexOf("_");
  return { campaignId, festival: campaignId.slice(0, cut), yearBE: Number(campaignId.slice(cut + 1)) };
}

function enqueueConfigSync(campaignId,fields=["startDate","endDate","staff","center","toilet","truck"]) {
 const id=campaignId||activeCampaignIdV3(),c=store.campaigns[id];if(!c)return;
 c.configUpdatedAt=new Date().toISOString();saveStore();if(!isApiEnabled())return;
 const key="config:"+id,q=readQueue(),previous=q[key],freshPatch=configPatchV3(fields,c);if(!Object.keys(freshPatch).length)return;
 if(heldForKeyV3(key,q).length){const draft={action:"saveConfig",origin:"explicit-config-v3",stamp:recoveryStampV3(q),patch:freshPatch,updatedAt:c.configUpdatedAt,expectedRevision:null,data:{...campaignMeta(id),...configFieldsV3(c),updatedAt:c.configUpdatedAt},held:"revision_unknown"};if(!recoveryArchiveV3(q,key,draft)||!writeQueue(q))_syncErrorsV3.set(key,"local_storage_failed");renderSyncStatusV3();return;}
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
 if(item.action==="upsertDay"&&c){const r=c.records[d.reportDate],m=r?._dailyDraftV4;if(r?.updatedAt===d.record.updatedAt){Object.assign(r,{revision,syncSourceUpdatedAt:d.record.updatedAt});if(!m?.dirty||m.submittedStamp===item.stamp)delete r._dailyDraftV4;saveStore();}else if(m?.dirty&&m.baseStamp===item.stamp){m.baseRevision=revision;m.baseStamp=null;r.revision=revision;saveStore();}}
 if(item.action==='upsertDay'&&item.dailyConfirmV4===true)finishDailySaveProgressV12(d.campaignId,d.reportDate,item.stamp);
 if(item.action==='upsertDay'&&item.dailyConfirmV4===true&&(d.record.confirmedEmpty===true||dailyNumericPresentV4(d.record))&&c?.records[d.reportDate]?.updatedAt===d.record.updatedAt&&!dailyDraftDirtyV4(c.records[d.reportDate])&&d.campaignId===activeCampaignIdV3()&&currentPage==='entry'&&getDayList(getActiveCampaign())[getActiveCampaign().selectedDay]?.iso===d.reportDate&&typeof showDailySaveSuccessV4==='function'){showDailySaveSuccessV4({campaignId:d.campaignId,reportDate:d.reportDate,requestId:item.stamp});scheduleDailyAutoExportV14(d.campaignId,d.reportDate,item.stamp,d.record.updatedAt);}
 if(item.action==="upsertDay"&&c&&d.campaignId===activeCampaignIdV3()&&currentPage==="entry")renderDayPills("entryDayPills",c,getDayList(c));
 if(item.action==="saveConfig"&&c?.configUpdatedAt===d.updatedAt){c.configRevision=revision;c.configSyncSource=d.updatedAt;saveStore();}
 if(item.action==="saveBrand"&&brand.updatedAt===d.updatedAt){brand.revision=revision;brand.syncSourceUpdatedAt=d.updatedAt;try{localStorage.setItem(BRAND_KEY,JSON.stringify(brand))}catch(e){}}
 if(item.action==="saveLogo"&&brand.logoUpdatedAt===d.updatedAt){brand.logoRevision=revision;brand.logoSyncSource=d.updatedAt;try{localStorage.setItem(BRAND_KEY,JSON.stringify(brand))}catch(e){}}
}
async function flushSyncQueue(){
 if(_syncInFlight||!isApiEnabled()||navigator.onLine===false)return;_syncInFlight=true;
 try{for(;;){
  const q=readQueue(),key=Object.keys(q).find(k=>!q[k].held&&["explicit-edit-v2","explicit-edit-v3","explicit-config-v3"].includes(q[k].origin)&&q[k].action!=="resetCampaign"&&typeof q[k].expectedRevision==="string"&&q[k].data);
  if(!key){let changed=false;for(const k of Object.keys(q)){if(!q[k].held&&!["explicit-edit-v2","explicit-edit-v3","explicit-config-v3"].includes(q[k].origin)){q[k].held="legacy_queue_review";changed=true;}}if(changed)writeQueue(q);break;}
  const item=q[key];item.sent=true;if(!writeQueue(q)){_syncErrorsV3.set(key,"local_storage_failed");break;}renderSyncStatusV3();
  try{
   const result=await apiCall(item.action,{...item.data,requestId:item.stamp,...(item.action==="logExport"?{}:{expectedRevision:item.expectedRevision})});
   if(!result||!["saved","duplicate"].includes(result.status)||typeof result.revision!=="string")throw Error("invalid_receipt");
   _remoteRevisions.set(key,result.revision);if(item.action==="saveBrand")rememberReportBrandV11(item.data.agencyName,result.revision);if(key==="brand"||key==="logo")_globalMutationEpochV3++;if(item.data.campaignId)invalidateScopeCacheV3(item.data.campaignId);
   if(item.action==="saveConfig"){const confirmed={...configFieldsV3(item.data),revision:result.revision,updatedAt:item.data.updatedAt};_remoteConfigV3.set(item.data.campaignId,confirmed);const c=store.campaigns[item.data.campaignId];if(c){c.committedConfig=confirmed;saveStore();}const sc=_scopeStatusV2.get(item.data.campaignId);if(sc?.verified)sc.hasConfig=true;}
   if(item.action==="upsertDay"){const c=store.campaigns[item.data.campaignId];if(c){c.committedRecords=c.committedRecords||{};c.committedRecords[item.data.reportDate]={...item.data.record,revision:result.revision};saveStore();}}
   const cur=readQueue(),active=cur[key];if(active?.stamp===item.stamp){markSyncedV2(key,item,result.revision);
    if(active.next){const next=active.next;if(next.origin==="explicit-config-v3"){configPayloadV3(item.data.campaignId,next,item.data,result.revision);composeConfigLocalV3(item.data.campaignId,next);}else{next.expectedRevision=result.revision;delete next.awaitingProof;if(next.held==="revision_unknown")delete next.held;}cur[key]=next;}
    else delete cur[key];}
   // Persist archive metadata before removing the acknowledged mutation; duplicate receipts are idempotent.
   if(typeof queueReportArchiveReceiptV23==="function")queueReportArchiveReceiptV23(item,result);
   if(!writeQueue(cur)){_syncErrorsV3.set(key,"local_storage_failed");break;}_syncErrorsV3.delete(key);renderSyncStatusV3();
  }catch(e){
   const permanent=["conflict","REVISION_CONFLICT","REQUEST_PAYLOAD_CONFLICT","UNCOMMITTED_IDENTITY_HELD","reset_requires_review","invalid_request","CONFIG_RANGE_EXCLUDES_REPORT","CONFIG_PENDING_REPORT_HELD","REPORT_SCOPE_HELD"].includes(e.message);
   const cur=readQueue();if(permanent&&cur[key]?.stamp===item.stamp){cur[key].held=e.message;archiveUnsubmittedDailyAfterConflictV4(cur,key,item);writeQueue(cur);showToast("เก็บร่างไว้เพื่อตรวจสอบก่อนบันทึก ข้อมูลจริงไม่ถูกเขียนทับ");renderSyncStatusV3();if(item.data.campaignId)pullRemoteState(item.data.campaignId);continue;}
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
  for(const [iso,local] of Object.entries(c.records)){if(Object.prototype.hasOwnProperty.call(remote.records,iso)||q["day:"+id+":"+iso])continue;if(dailyDraftDirtyV4(local))continue;delete c.records[iso];}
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
    if(local&&dailyDraftDirtyV4(local))return;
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
 if(!isApiEnabled()||navigator.onLine===false)return;const id=typeof target==="string"?target:activeCampaignIdV3();
 if(_pullingIdV3===id)return;if(_pullingIdV3){_pullRequestedV3.add(id);return;}
 _pullingIdV3=id;_pullRequestedV3.delete(id);const oldScope=_scopeStatusV2.get(id);if(oldScope?.verified)oldScope.updating=true;const mutationEpoch=_scopeMutationEpochV3.get(id)||0,globalEpoch=_globalMutationEpochV3;renderSyncStatusV3();
 try{
  const state=await apiCall("getState",{campaignId:id});if(!validatedScopeV3(id,state))throw Error("invalid_scope");
  if((_scopeMutationEpochV3.get(id)||0)!==mutationEpoch){_pullRequestedV3.add(id);return;}
  const before=JSON.stringify(store.campaigns);rememberRemote(id,state,false,globalEpoch===_globalMutationEpochV3);saveScopeCacheV3(id,state);
  resolvePendingConfigV3(id,state.campaigns[id]);resolveFreshGenericV3(id);mergeRemoteCampaign(id,state.campaigns[id]);getActiveCampaign();saveStore();
  if(id===activeCampaignIdV3()){renderRemoteHoldV2();if(JSON.stringify(store.campaigns)!==before||!oldScope?.verified||oldScope.cached||oldScope.offline)refreshWhenIdle();if(typeof reconcileArchiveScopeV23==="function")void reconcileArchiveScopeV23(id,state.campaigns[id]);}
  if(id===activeCampaignIdV3()&&globalEpoch===_globalMutationEpochV3)mergeRemoteBrand(state,globalEpoch).catch(()=>{});flushSyncQueue();renderSyncStatusV3();
 }catch(e){const existing=_scopeStatusV2.get(id);_scopeStatusV2.set(id,existing?.verified?{...existing,cached:true,offline:true}:{verified:false});if(id===activeCampaignIdV3())renderRemoteHoldV2();console.warn("pull failed",e);}
 finally{_pullingIdV3=null;if(typeof notifyCampaignPullDoneV4==="function")notifyCampaignPullDoneV4(id,mutationEpoch,globalEpoch);const next=_pullRequestedV3.values().next().value;if(next)setTimeout(()=>pullRemoteState(next),0);}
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

const FRESH_EXPORT_MAX_AGE_V4=10000,POLL_ACTIVE_V4=60000,POLL_IDLE_V4=180000,POLL_VISIBILITY_V4=15000;
const _freshProofV4=new Map(),_freshWaitersV4=new Map(),_pollAttemptV4=new Map();
let _syncStartedV4=false,_lastInteractionV4=Date.now();
function usableFreshProofV4(id,maxAge=FRESH_EXPORT_MAX_AGE_V4,purpose="export"){
 const scope=_scopeStatusV2.get(id),proof=_freshProofV4.get(id);
 if(!["export","config-recovery"].includes(purpose)||!scope?.verified||scope.cached||scope.updating||!scope.hasConfig&&purpose!=="config-recovery"||!Array.isArray(scope.held)||scope.held.length||scope.unassigned||!proof)return false;
 const age=Date.now()-scope.verifiedAt;
 return Number.isFinite(scope.verifiedAt)&&scope.verifiedAt===proof.verifiedAt&&age>=0&&age<=maxAge&&proof.mutationEpoch===(_scopeMutationEpochV3.get(id)||0)&&proof.globalEpoch===_globalMutationEpochV3;
}
// Called once by the exact pull finally hook after successful/failed completion, never by cache hydration.
function notifyCampaignPullDoneV4(id,mutationEpoch,globalEpoch){
 const scope=_scopeStatusV2.get(id);
 if(scope?.verified&&!scope.cached&&!scope.updating&&Number.isFinite(scope.verifiedAt)&&mutationEpoch===(_scopeMutationEpochV3.get(id)||0)&&globalEpoch===_globalMutationEpochV3)
   _freshProofV4.set(id,{verifiedAt:scope.verifiedAt,mutationEpoch,globalEpoch});
 else _freshProofV4.delete(id);
 const waiter=_freshWaitersV4.get(id);
 if(waiter){_freshWaitersV4.delete(id);clearTimeout(waiter.timer);waiter.resolve(usableFreshProofV4(id,FRESH_EXPORT_MAX_AGE_V4,"config-recovery"));}
}
function waitCampaignPullV4(id){
 const old=_freshWaitersV4.get(id);if(old)return old.promise;
 let resolve;const promise=new Promise(r=>{resolve=r;});
 const entry={promise,resolve,timer:null};
 entry.timer=setTimeout(()=>{if(_freshWaitersV4.get(id)===entry){_freshWaitersV4.delete(id);resolve(false);}},25000);
 _freshWaitersV4.set(id,entry);return promise;
}
async function ensureFreshCampaignV4(id,options={}){
 const purpose=options?.purpose??"export";
 if(!["export","config-recovery"].includes(purpose)||!isApiEnabled()||typeof id!=="string"||id!==activeCampaignIdV3())return false;
 if(usableFreshProofV4(id,FRESH_EXPORT_MAX_AGE_V4,purpose))return true;
 const pending=waitCampaignPullV4(id);
 // Existing pullRemoteState already deduplicates same id and queues a different id. Join it without another fetch.
 if(_pullingIdV3!==id)void pullRemoteState(id);
 const verified=await pending;
 return verified&&id===activeCampaignIdV3()&&usableFreshProofV4(id,FRESH_EXPORT_MAX_AGE_V4,purpose);
}
function noteSyncActivityV4(event){if(event?.isTrusted!==false)_lastInteractionV4=Date.now();}
function scheduledPollV4(mode="timer"){
 if(!isApiEnabled()||navigator.onLine===false||(mode!=="reconnect"&&document.hidden))return;
 const id=activeCampaignIdV3(),now=Date.now(),scope=_scopeStatusV2.get(id);
 if(_pullingIdV3===id)return;
 const pending=_syncInFlight||Object.values(readQueue()).some(q=>!q.held);
 const needsAttention=!scope?.verified||scope.cached||scope.updating||!scope.hasConfig||scope.held?.length||scope.unassigned;
 const recentInteraction=now-_lastInteractionV4>=0&&now-_lastInteractionV4<120000;
 const interval=mode==="visibility"?POLL_VISIBILITY_V4:(pending||needsAttention||recentInteraction?POLL_ACTIVE_V4:POLL_IDLE_V4);
 const age=now-(scope?.verifiedAt??-Infinity),attemptAge=now-(_pollAttemptV4.get(id)??-Infinity);
 if(mode!=="reconnect"){
   if(!needsAttention&&Number.isFinite(scope?.verifiedAt)&&age>=0&&age<interval)return;
   if(attemptAge>=0&&attemptAge<(mode==="visibility"?POLL_VISIBILITY_V4:POLL_ACTIVE_V4))return;
 }
 _pollAttemptV4.set(id,now);void pullRemoteState(id);
}
function startSync({initialUIReady=false}={}) {
  if (!isApiEnabled()||_syncStartedV4) return;
  _syncStartedV4=true;_lastInteractionV4=Date.now();
  if(!initialUIReady){hydrateCachedScopeV3();renderRemoteHoldV2();refreshWhenIdle();}scheduledPollV4("reconnect");resumePendingScopesV3();flushSyncQueue();
  document.addEventListener("pointerdown",noteSyncActivityV4,{passive:true});
  document.addEventListener("keydown",noteSyncActivityV4);
  document.addEventListener("input",noteSyncActivityV4);
  window.addEventListener("offline",()=>{const id=activeCampaignIdV3(),scope=_scopeStatusV2.get(id);if(scope?.verified)_scopeStatusV2.set(id,{...scope,cached:true,offline:true,updating:false});_freshProofV4.delete(id);renderRemoteHoldV2();});
  window.addEventListener("online", ()=>{renderRemoteHoldV2();scheduledPollV4("reconnect");resumePendingScopesV3();flushSyncQueue();});
  document.addEventListener("visibilitychange", () => { if (!document.hidden) scheduledPollV4("visibility"); });
  // Local scheduling check is cheap; only due full reads hit the API. Queue maintenance retains its original 60s cadence.
  setInterval(() => scheduledPollV4("timer"),15000);
  setInterval(() => { if (!document.hidden) {resumePendingScopesV3();flushSyncQueue();} },60000);
}
