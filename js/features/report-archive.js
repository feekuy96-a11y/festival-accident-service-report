// Candidate transport contract: enable only after backend archive receipt/CAS is verified.
const ARCHIVE_JOB_PREFIX_V23="festival-report-archive:v1:";
const ARCHIVE_MAX_URI_V23=14*1024*1024;
let archiveDrainBusyV23=false,archiveDrainTimerV23=null,archiveModalTokenV23=0;
const archiveRetryV23=new Map(),archiveReconcileAttemptV23=new Map();
function archiveEnabledV23(){return APP_CONFIG.ARCHIVE_API_V1===true&&isApiEnabled();}
function validArchiveJobV23(job){return job&&typeof job.campaignId==="string"&&job.campaignId.length<200&&Number.isFinite(parseIsoDate(job.reportDate).getTime())&&typeof job.revision==="string"&&job.revision.length>0&&job.revision.length<512&&typeof job.requestId==="string"&&job.requestId.length>0&&job.requestId.length<512;}
function archiveJobKeyV23(job){return ARCHIVE_JOB_PREFIX_V23+encodeURIComponent(JSON.stringify([job.campaignId,job.reportDate,job.revision]));}
function archiveMatchesV23(value,job){return value&&value.campaignId===job.campaignId&&value.reportDate===job.reportDate&&value.revision===job.revision;}
// Distinct idempotency namespace for archive PUT; original receipt requestId is provenance for PREPARE only.
async function archivePutRequestIdV23(job,ticket){
 if(!globalThis.crypto?.subtle||typeof ticket!=="string"||!ticket)throw Error("archive_hash_unavailable");
 const bytes=new TextEncoder().encode(JSON.stringify([job.campaignId,job.reportDate,job.revision,ticket]));
 const hash=await crypto.subtle.digest("SHA-256",bytes);
 return "AR-"+Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,"0")).join("");
}

function archiveDataUriV23(value){return typeof value==="string"&&value.length<=ARCHIVE_MAX_URI_V23&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value);}
function queueReportArchiveReceiptV23(item,result){
 if(!archiveEnabledV23()||item?.action!=="upsertDay"||item.dailyConfirmV4!==true||!["saved","duplicate"].includes(result?.status))return false;
 const d=item.data;if(!d?.record||(d.record.confirmedEmpty!==true&&!dailyNumericPresentV4(d.record)))return false;
 const job={campaignId:d.campaignId,reportDate:d.reportDate,revision:result.revision,requestId:item.stamp};if(!validArchiveJobV23(job))return false;
 if(!persistArchiveJobV23(job)){showToast("บันทึกข้อมูลแล้ว แต่ยังไม่สามารถเก็บคิวรายงานได้");return false;}
 scheduleArchiveDrainV23(0);return true;
}
function persistArchiveJobV23(job){if(!validArchiveJobV23(job))return false;try{const key=archiveJobKeyV23(job);if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(job));return true;}catch(e){return false;}}
function pendingArchiveJobsV23(){
 const jobs=[];try{for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(!key?.startsWith(ARCHIVE_JOB_PREFIX_V23))continue;try{const job=JSON.parse(localStorage.getItem(key));if(validArchiveJobV23(job)&&key===archiveJobKeyV23(job))jobs.push({key,job});}catch(e){}}}catch(e){}return jobs;
}
function scheduleArchiveDrainV23(delay=0){if(!archiveEnabledV23()||navigator.onLine===false||archiveDrainBusyV23||archiveDrainTimerV23!==null)return;archiveDrainTimerV23=setTimeout(()=>{archiveDrainTimerV23=null;void drainReportArchiveV23();},delay);}
function reportArchiveSnapshotV23(value,job){
 if(!archiveMatchesV23(value,job)||value.status!=="ready"||typeof value.ticket!=="string"||! /^[a-fA-F0-9]{64}$/.test(value.ticket))return null;
 const snapshot=value.snapshot,c=snapshot?.campaign,meta=campaignMeta(job.campaignId);
 if(!c||typeof snapshot.agency!=="string"||!snapshot.agency.trim()||snapshot.festival!==meta.festival||snapshot.yearBE!==meta.yearBE||!c.base||!c.records||typeof c.records!=="object"||Array.isArray(c.records)||c.records[job.reportDate]?.revision!==job.revision)return null;
 const dates=getDayList(c),selectedDay=dates.findIndex(d=>d.iso===job.reportDate);if(selectedDay<0)return null;
 return {campaign:{...c,selectedDay},agency:snapshot.agency,festival:snapshot.festival,yearBE:snapshot.yearBE};
}
async function archiveCanvasJpgV23(context){
 await preloadAssetsAndFont();const canvas=document.createElement("canvas");if(!renderReportCanvasForSnapshotV23(context,canvas))throw Error("archive_render_failed");
 const uri=canvas.toDataURL("image/jpeg",0.96);if(!archiveDataUriV23(uri))throw Error("archive_image_invalid");return uri;
}
async function drainReportArchiveV23(){
 if(!archiveEnabledV23()||navigator.onLine===false||archiveDrainBusyV23)return;archiveDrainBusyV23=true;
 try{for(const {key,job} of pendingArchiveJobsV23()){
  if(navigator.onLine===false)break;if((archiveRetryV23.get(key)||0)>Date.now())continue;
  try{
   const prepared=await apiCall("archivePrepare",job);if(!archiveMatchesV23(prepared,job))throw Error("archive_prepare_mismatch");
   if(!["saved","duplicate","superseded"].includes(prepared.status)){
    const context=reportArchiveSnapshotV23(prepared,job);if(!context)throw Error("archive_snapshot_invalid");
    const dataUri=await archiveCanvasJpgV23(context);
    const archiveRequestId=await archivePutRequestIdV23(job,prepared.ticket);
    let result;try{
     result=await apiCall("archivePut",{campaignId:job.campaignId,reportDate:job.reportDate,revision:job.revision,requestId:archiveRequestId,ticket:prepared.ticket,dataUri});
    }catch(e){
     if(e?.message!=="REQUEST_PAYLOAD_CONFLICT")throw e;
     // Different render clients may have produced different JPEG bytes. Only an exact saved
     // authoritative tuple reconciles this conflict; unrelated or pending status cannot acknowledge it.
     const status=await apiCall("archiveStatus",{campaignId:job.campaignId,reportDate:job.reportDate,revision:job.revision});
     if(!archiveMatchesV23(status,job)||status.status!=="saved")throw e;result=status;
    }
    if(!archiveMatchesV23(result,job)||!["saved","duplicate","superseded"].includes(result.status))throw Error("archive_put_invalid");
   }
   localStorage.removeItem(key);archiveRetryV23.delete(key);
  }catch(e){archiveRetryV23.set(key,Date.now()+60000);}
 }}finally{archiveDrainBusyV23=false;}
}
// Scope-level status contract is metadata only, sourced from explicit confirmed receipt journal.
async function reconcileArchiveScopeV23(id,scopeState){
 if(!archiveEnabledV23()||id!==activeCampaignIdV3()||navigator.onLine===false||campaignScopeV2().blocked)return;
 const now=Date.now();if(now-(archiveReconcileAttemptV23.get(id)||0)<300000)return;archiveReconcileAttemptV23.set(id,now);
 try{
  const info=Array.isArray(scopeState?.archivePending)?{campaignId:id,pending:scopeState.archivePending}:await apiCall("archiveStatus",{campaignId:id});
  if(id!==activeCampaignIdV3()||campaignScopeV2().blocked||info?.campaignId!==id||!Array.isArray(info.pending)||info.pending.length>MAX_DAYS)return;
  const c=store.campaigns[id],scope=_scopeStatusV2.get(id);if(!scope?.verified||scope.cached||scope.unassigned||scope.held?.length||!c?.committedRecords)return;
  let count=0;for(const job of info.pending){if(!validArchiveJobV23(job)||job.campaignId!==id||count>=MAX_DAYS)continue;const r=c.committedRecords[job.reportDate];if(r?.revision!==job.revision||_remoteRevisions.get("day:"+id+":"+job.reportDate)!==job.revision||!(r.confirmedEmpty===true||dailyNumericPresentV4(r)))continue;count++;persistArchiveJobV23(job);}
  if(count)scheduleArchiveDrainV23();
 }catch(e){}
}
function setupReportArchiveV23(){
 if(!archiveEnabledV23())return;
 window.addEventListener("online",()=>scheduleArchiveDrainV23());document.addEventListener("visibilitychange",()=>{if(!document.hidden)scheduleArchiveDrainV23();});setInterval(()=>{if(!document.hidden)scheduleArchiveDrainV23();},60000);scheduleArchiveDrainV23();
}
function reportArchiveModalV23(){
 let dialog=document.getElementById("reportArchiveModalV23");if(dialog)return dialog;
 dialog=document.createElement("dialog");dialog.id="reportArchiveModalV23";dialog.className="report-archive-modal-v23";dialog.setAttribute("aria-labelledby","reportArchiveTitleV23");
 if(typeof dialog.showModal!=="function")return null;
 dialog.innerHTML='<div class="report-archive-header-v23"><h2 id="reportArchiveTitleV23">รายงานที่บันทึกไว้</h2><button type="button" data-close aria-label="ปิดรายงาน">✕</button></div><p data-status role="status" aria-live="polite"></p><img data-report alt="รายงานอุบัติเหตุและการให้บริการประจำวันที่เลือก" hidden><div class="report-archive-actions-v23"><button type="button" class="btn-gold min-h-[44px] rounded-xl px-3 text-xs font-semibold" data-download disabled>ดาวน์โหลด JPG</button><button type="button" class="input-field min-h-[44px] rounded-xl px-3 text-xs font-semibold" data-share disabled>แชร์ JPG</button></div>';
 dialog.querySelector("[data-download]").addEventListener("click",()=>{if(archiveModalCurrentV23(dialog)&&dialog._archiveFileV23)saveReportShareFileV25(dialog._archiveFileV23);});
 dialog.querySelector("[data-share]").addEventListener("click",()=>void shareSavedArchiveV23(dialog));
 ensureFestivalButtonEmojiV18(dialog.querySelector("[data-download]"),"export","archive-download-v23");
 ensureFestivalButtonEmojiV18(dialog.querySelector("[data-share]"),"share","archive-share-v23");
 dialog.querySelector("[data-close]").addEventListener("click",()=>dialog.close());dialog.addEventListener("close",()=>{archiveModalTokenV23++;const image=dialog.querySelector("img");image.removeAttribute("src");image.hidden=true;const button=dialog._archiveOpenerV23;dialog._archiveOpenerV23=null;dialog._archiveIdentityV23=null;dialog._archiveFileV23=null;dialog.querySelectorAll("[data-download],[data-share]").forEach(b=>b.disabled=true);if(button?.isConnected&&!button.disabled)button.focus({preventScroll:true});});
 document.body.append(dialog);return dialog;
}
function archiveModalCurrentV23(dialog){
 const job=dialog?._archiveIdentityV23;return !!(archiveEnabledV23()&&dialog?.open&&job&&job.campaignId===activeCampaignIdV3()&&currentPage==="history"&&!campaignScopeV2().blocked&&_remoteRevisions.get("day:"+job.campaignId+":"+job.reportDate)===job.revision);
}
function closeStaleArchiveModalV23(){
 if(!archiveEnabledV23())return;const dialog=document.getElementById("reportArchiveModalV23");if(dialog?.open&&!archiveModalCurrentV23(dialog))dialog.close();
}
async function shareSavedArchiveV23(dialog){
 if(!archiveModalCurrentV23(dialog)||!dialog._archiveFileV23)return;const file=dialog._archiveFileV23,data={files:[file],title:file.name};
 try{
  if(typeof navigator.share!=="function"||typeof navigator.canShare!=="function"||!navigator.canShare({files:data.files})){saveReportShareFileV25(file);return;}
  await navigator.share(data);
 }catch(e){if(e?.name!=="AbortError"&&archiveModalCurrentV23(dialog))showToast("แชร์ไฟล์ไม่ได้ กรุณาใช้ดาวน์โหลด");}
}
async function openSavedReportV23(id,iso,revision,opener){
 if(!archiveEnabledV23()||!revision||id!==activeCampaignIdV3()||currentPage!=="history"||campaignScopeV2().blocked||_remoteRevisions.get("day:"+id+":"+iso)!==revision)return;
 const dialog=reportArchiveModalV23();if(!dialog){showToast("เบราว์เซอร์ไม่รองรับการเปิดรายงาน");return;}
 const token=++archiveModalTokenV23,job={campaignId:id,reportDate:iso,revision},status=dialog.querySelector("[data-status]"),image=dialog.querySelector("img");
 const valid=()=>token===archiveModalTokenV23&&dialog.open&&id===activeCampaignIdV3()&&currentPage==="history"&&!campaignScopeV2().blocked&&_remoteRevisions.get("day:"+id+":"+iso)===revision;
 dialog._archiveOpenerV23=opener;dialog._archiveIdentityV23=job;dialog._archiveFileV23=null;dialog.querySelectorAll("[data-download],[data-share]").forEach(b=>b.disabled=true);dialog.querySelector("h2").textContent="รายงานที่บันทึกไว้ • "+fmtThaiFull(parseIsoDate(iso));image.hidden=true;image.removeAttribute("src");status.textContent="กำลังโหลดรายงาน…";if(!dialog.open)dialog.showModal();dialog.querySelector("[data-close]").focus();
 try{
  const info=await apiCall("archiveStatus",job);if(!valid())return;if(!archiveMatchesV23(info,job))throw Error("archive_status_mismatch");
  if(info.status!=="saved"){status.textContent=info.status==="pending"?"กำลังจัดเก็บรายงาน กรุณาลองใหม่อีกครั้ง":"ยังไม่มีรายงานที่บันทึกไว้สำหรับข้อมูลรุ่นนี้";return;}
  const result=await apiCall("archiveGet",job);if(!valid())return;if(!archiveMatchesV23(result,job)||result.status!=="saved"||!archiveDataUriV23(result.dataUri))throw Error("archive_get_invalid");
  const file=fileFromReportUriV25(result.dataUri,getBaseFileName({short:fmtThaiShort(parseIsoDate(iso))})+".jpg");
  image.onload=()=>{if(valid()){status.textContent="";image.hidden=false;dialog._archiveFileV23=file;dialog.querySelectorAll("[data-download],[data-share]").forEach(b=>b.disabled=false);}};image.onerror=()=>{if(valid())status.textContent="เปิดภาพรายงานไม่สำเร็จ กรุณาลองใหม่";};image.src=result.dataUri;
 }catch(e){if(valid())status.textContent="ยังเปิดรายงานไม่ได้ กรุณาลองใหม่";}
}
