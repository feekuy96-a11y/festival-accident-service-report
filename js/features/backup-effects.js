// Export Busy Lock helper (prevents accidental double-taps on mobile)
async function runWithExportLock(btnId, fn, options={}) {
  const btn=document.getElementById(btnId);
  if(!btn||btn.dataset.busy==="1")return;
  const hold=campaignScopeV2();
  const ready=()=>options.preview===true?exportContextV5().previewReady:reportReadyV3();
  if(!ready()&&!hold.cached){renderRemoteHoldV2();return;}
  const campaignId=activeCampaignIdV3(),report=committedCampaignV3(),day=report&&getDayList(report)[report.selectedDay]?.iso,signature=reportSignatureV3();
  if(!day||!signature){renderRemoteHoldV2();return;}
  const guard=()=>currentPage==="export"&&(!options.isCurrent||options.isCurrent());
  const stillSame=()=>{
    const current=committedCampaignV3();
    return guard()&&activeCampaignIdV3()===campaignId&&!!current&&getDayList(current)[current.selectedDay]?.iso===day&&ready()&&reportSignatureV3()===signature;
  };
  const fresh=async()=>{
    if(!isApiEnabled())return true;
    if(typeof ensureFreshCampaignV4!=="function")return false;
    try{return await ensureFreshCampaignV4(campaignId)===true;}catch(e){return false;}
  };
  const requireFresh=async()=>{
    if(!guard()||activeCampaignIdV3()!==campaignId){showToast("รอบหรือวันรายงานเปลี่ยน กรุณาเลือกส่งออกอีกครั้ง");return false;}
    if(!await fresh()){showToast("ยังยืนยันข้อมูลล่าสุดไม่ได้ กรุณาลองใหม่");return false;}
    if(!stillSame()){showToast("ข้อมูลหรือวันรายงานเปลี่ยน กรุณาเลือกส่งออกอีกครั้ง");return false;}
    return true;
  };
  btn.dataset.busy="1";btn.disabled=true;if(btnId==="exportPreviewJobV25")btn.hidden=false;
  const origHtml=btn.innerHTML;
  btn.innerHTML='<span class="btn-spinner"></span><span>กำลังสร้าง...</span>';
  try{
    if(!await requireFresh())return;
    await preloadAssetsAndFont();
    if(options.format==="xlsx"&&!options.preview)await ensureFeatureLibraryV3("excel");else if(options.format==="pdf"&&!options.preview)await ensureFeatureLibraryV3("pdf");
    if(!stillSame()){showToast("ข้อมูลหรือวันรายงานเปลี่ยน กรุณาเลือกส่งออกอีกครั้ง");return;}
    if(!await requireFresh())return;
    await fn({campaignId,day,signature,isCurrent:stillSame});
  }catch(e){showToast("ยังโหลดเครื่องมือรายงานไม่ได้ กรุณาลองใหม่");}
  finally{
    btn.innerHTML=origHtml;btn.disabled=false;btn.dataset.busy="0";if(btnId==="exportPreviewJobV25")btn.hidden=true;
    if(typeof renderRemoteHoldV2==="function")renderRemoteHoldV2();
  }
}

let exportPreviewV5=null,exportPreviewContextV5=null,exportPreviewSerialV5=0,autoPreviewAttemptV11=null;
const exportFormatsV5=Object.freeze({pdf:"PDF",jpg:"JPG",xlsx:"Excel"});
function currentExportFormatV5(){const f=document.getElementById("exportFormatV5")?.value;return Object.hasOwn(exportFormatsV5,f)?f:null;}
function exportContextV5(){
 const c=committedCampaignV3(),days=c?getDayList(c):[],day=days[c?.selectedDay]?.iso??null,format=currentExportFormatV5(),signature=reportSignatureV3();
 return {campaignId:activeCampaignIdV3(),days,day,format,signature,previewReady:!!day&&!!format&&!!signature&&!!reportAgencyV11()&&!campaignScopeV2().blocked,ready:!!day&&!!format&&reportReadyV3()};
}
function refreshExportPreviewV5(){
 if(currentPage!=="export")return;
 const x=exportContextV5(),key=JSON.stringify([x.campaignId,x.day,x.format,x.signature,x.previewReady,x.ready]),sel=document.getElementById("exportDayV5");
 if(key!==exportPreviewContextV5){exportPreviewContextV5=key;exportPreviewV5=null;exportPreviewSerialV5++;autoPreviewAttemptV11=null;}
 const optionsKey=JSON.stringify(x.days.map(d=>[d.iso,d.full]));
 if(sel.dataset.daysKey!==optionsKey){sel.replaceChildren(...x.days.map(d=>new Option(d.full,d.iso)));sel.dataset.daysKey=optionsKey;}
 sel.disabled=!x.days.length;sel.value=x.day??"";
 const info=x.days.find(d=>d.iso===x.day);document.getElementById("exportFilenamePreview").textContent=info&&x.format?getBaseFileName(info)+"."+x.format:"—";
 const preview=document.getElementById("exportPreviewJobV25"),download=document.getElementById("btnDownloadReportV5"),panel=document.getElementById("exportPreviewPanelV5");
 const matching=!!exportPreviewV5&&exportPreviewV5.context===key&&exportPreviewV5.serial===exportPreviewSerialV5&&x.previewReady;
 panel.classList.toggle("hidden",!matching);
 if(download.dataset.busy!=="1")download.disabled=!matching||!x.ready||preview.dataset.busy==="1";
 const share=document.getElementById("btnShareReportV25");if(share)share.disabled=!matching||!x.ready||preview.dataset.busy==="1"||download.dataset.busy==="1";
 if(typeof invalidateReportShareV25==="function")invalidateReportShareV25();
 if(x.ready&&!matching&&preview.dataset.busy!=="1"&&download.dataset.busy!=="1"&&autoPreviewAttemptV11!==key){
  autoPreviewAttemptV11=key;const scheduledSerial=exportPreviewSerialV5;setTimeout(()=>{if(scheduledSerial!==exportPreviewSerialV5)return;if(currentPage==="export"&&exportPreviewContextV5===key&&!exportPreviewV5&&preview.dataset.busy!=="1"&&download.dataset.busy!=="1"&&exportContextV5().ready)void openExportPreviewV5();else if(autoPreviewAttemptV11===key&&currentPage!=="export")autoPreviewAttemptV11=null;},0);
 }
 if(matching)document.getElementById("exportPreviewLabelV5").textContent=x.format==="xlsx"?"Excel • ตัวอย่างวันที่เลือก ("+(x.days.findIndex(d=>d.iso===x.day)+1)+" แผ่นงาน)":exportFormatsV5[x.format]+" • "+info.full;
}
function selectExportDayV5(iso){
 const x=exportContextV5(),c=getActiveCampaign(),index=getDayList(c).findIndex(d=>d.iso===iso);
 if(!x.days.some(d=>d.iso===iso)||index<0){showToast("ไม่พบวันที่เลือกในรอบปัจจุบัน");refreshExportPreviewV5();return;}
 c.selectedDateV3=iso;c.selectedDay=index;saveStore();syncAllUI();
}
async function openExportPreviewV5(){
 refreshExportPreviewV5();const x=exportContextV5();if(!x.previewReady||document.getElementById("exportPreviewJobV25").dataset.busy==="1")return;autoPreviewAttemptV11=exportPreviewContextV5;
 exportPreviewV5=null;const serial=++exportPreviewSerialV5,key=exportPreviewContextV5;
 const valid=()=>serial===exportPreviewSerialV5&&key===exportPreviewContextV5&&currentExportFormatV5()===x.format;
 refreshExportPreviewV5();
 await runWithExportLock("exportPreviewJobV25",()=>{if(!valid()||!renderReportCanvas())return;exportPreviewV5={serial,context:key};refreshExportPreviewV5();},{format:x.format,preview:true,isCurrent:valid});
}
async function downloadExportPreviewV5(){
 refreshExportPreviewV5();const x=exportContextV5(),receipt=exportPreviewV5;if(!receipt||!x.ready)return;
 const valid=()=>exportPreviewV5===receipt&&receipt.serial===exportPreviewSerialV5&&receipt.context===exportPreviewContextV5&&currentExportFormatV5()===x.format;
 const fn={pdf:exportPdf,jpg:exportJpg,xlsx:exportExcel}[x.format];if(!fn)return;
 await runWithExportLock("btnDownloadReportV5",fn,{format:x.format,isCurrent:valid});
}

// JSON Backup & Restore
function backupJsonFile() {
  const blob = new Blob([JSON.stringify(store, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `doh_pattani_backup_${thaiNowParts().isoDate}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  showToast("สำรองไฟล์ JSON เรียบร้อย");
}
function restoreJsonFile(file) {
  if(isApiEnabled()){showToast("ยังไม่เปิดกู้คืนทับข้อมูลออนไลน์ กรุณารอตรวจสอบรายการ");return;}
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      if (!parsed || !parsed.campaigns || !parsed.activeFestival || !parsed.activeYearBE) {
        showToast("รูปแบบไฟล์ JSON ไม่ถูกต้อง");
        return;
      }
      const apply = () => {
        store = parsed;
        saveStore();
        if (isApiEnabled()) pushWholeStore();
        syncAllUI();
        showToast("กู้คืนข้อมูลจาก JSON เรียบร้อย");
      };
      if (isApiEnabled()) {
        openConfirmModal("กู้คืนข้อมูล", "ข้อมูลรอบเทศกาลในไฟล์นี้จะเขียนทับข้อมูลใน Google Sheets ของทุกเครื่อง ต้องการดำเนินการต่อหรือไม่?", "กู้คืน", apply);
      } else apply();
    } catch (e) {
      showToast("ไม่สามารถอ่านไฟล์ JSON ได้");
    }
  };
  reader.readAsText(file, "utf-8");
}

// Smooth KPI Count-Up Animation
const _counterRaf = {};
function animateCount(id, target) {
  const el = document.getElementById(id);
  if (!el) return;
  const startVal = Number(String(el.textContent).replace(/,/g, "")) || 0;
  const endVal = Number(target) || 0;
  if (_counterRaf[id]) cancelAnimationFrame(_counterRaf[id]);
  if (startVal === endVal || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    el.textContent = endVal.toLocaleString("en-US");
    return;
  }
  const dur = 420;
  const t0 = performance.now();
  const tick = (now) => {
    const p = Math.min(1, (now - t0) / dur);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = Math.round(startVal + (endVal - startVal) * eased).toLocaleString("en-US");
    if (p < 1) _counterRaf[id] = requestAnimationFrame(tick);
  };
  _counterRaf[id] = requestAnimationFrame(tick);
}

// Global Tactile Ripple Feedback on cards & buttons
document.addEventListener("pointerdown", (e) => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const target = e.target.closest(".ripple-host, .btn-gold, .btn-obsidian, .nav-item, .bottom-nav-item, .tl-btn");
  if (!target) return;
  if (getComputedStyle(target).position === "static") target.style.position = "relative";
  if (getComputedStyle(target).overflow === "visible") target.style.overflow = "hidden";
  const rect = target.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height) * 0.55;
  const dot = document.createElement("span");
  dot.className = "ripple-dot";
  dot.style.width = dot.style.height = `${size}px`;
  dot.style.left = `${e.clientX - rect.left - size / 2}px`;
  dot.style.top = `${e.clientY - rect.top - size / 2}px`;
  target.appendChild(dot);
  setTimeout(() => dot.remove(), 600);
}, { passive: true });

// Festival cursor emoji rain: lightweight, event-driven and entirely decorative.
(function setupFestivalCursorRainV31(){
 const palette={newyear:["🎉","🎊","🎁","✨","🎇"],songkran:["💦","💧","🌸","🌼","🫧"]};
 const motion=window.matchMedia("(prefers-reduced-motion: reduce)"),max=20;
 let layer=null,lastTime=0,lastX=null,lastY=null,touch=null,mode="";
 const currentMode=()=>document.body?.dataset.festival==="songkran"?"songkran":"newyear";
 const protectedTarget=e=>!(e.target instanceof Element)||!!e.target.closest("input,textarea,select,[contenteditable=true],[role=dialog],dialog");
 const enabled=()=>!motion.matches&&!document.hidden;
 const clear=()=>{layer?.replaceChildren();lastTime=0;lastX=null;lastY=null;};
 function host(){
  if(!layer){layer=document.createElement("div");layer.id="festivalCursorRainV31";layer.setAttribute("aria-hidden","true");document.body.append(layer);}
  return layer;
 }
 function rain(x,y,n){
  if(!enabled()||!Number.isFinite(x)||!Number.isFinite(y)||!document.body)return;
  const next=currentMode();if(mode!==next){clear();mode=next;}
  const el=host(),glyphs=palette[mode],random=(a,b)=>a+Math.random()*(b-a);
  for(let i=0;i<n&&el.childElementCount<max;i++){
   const drop=document.createElement("span");drop.className="festival-cursor-drop-v31";drop.textContent=glyphs[Math.floor(Math.random()*glyphs.length)];
   drop.style.left=x+random(-10,10)+"px";drop.style.top=y+random(-9,5)+"px";
   drop.style.setProperty("--cursor-drift-v31",random(-23,23)+"px");drop.style.setProperty("--cursor-fall-v31",random(48,90)+"px");
   drop.style.setProperty("--cursor-spin-v31",random(-35,35)+"deg");drop.style.setProperty("--cursor-size-v31",random(15,21)+"px");
   const duration=Math.round(random(680,950));drop.style.setProperty("--cursor-life-v31",duration+"ms");
   let timer;const remove=()=>{clearTimeout(timer);drop.remove();};drop.addEventListener("animationend",remove,{once:true});el.append(drop);timer=setTimeout(remove,duration+100);
  }
 }
 document.addEventListener("pointermove",e=>{
  if(!enabled()||protectedTarget(e)||e.buttons!==0||(e.pointerType!=="mouse"&&e.pointerType!=="pen"))return;
  const now=performance.now();if(lastX!==null&&(now-lastTime<65||Math.hypot(e.clientX-lastX,e.clientY-lastY)<12))return;
  rain(e.clientX,e.clientY,1);lastX=e.clientX;lastY=e.clientY;lastTime=now;
 },{passive:true});
 document.addEventListener("pointerdown",e=>{
  if(!enabled()||protectedTarget(e)||!e.isPrimary)return;
  if(e.pointerType==="touch"){touch={id:e.pointerId,x:e.clientX,y:e.clientY,time:performance.now()};return;}
  if(e.button===0&&(e.pointerType==="mouse"||e.pointerType==="pen"))rain(e.clientX,e.clientY,3);
 },{passive:true});
 document.addEventListener("pointerup",e=>{
  if(e.pointerType!=="touch"||!touch||touch.id!==e.pointerId)return;
  const start=touch;touch=null;if(enabled()&&!protectedTarget(e)&&performance.now()-start.time<500&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<12)rain(e.clientX,e.clientY,2);
 },{passive:true});
 document.addEventListener("pointercancel",e=>{if(touch?.id===e.pointerId)touch=null;},{passive:true});
 document.addEventListener("visibilitychange",()=>{if(document.hidden){touch=null;clear();}});
 if(typeof motion.addEventListener==="function")motion.addEventListener("change",()=>{if(motion.matches){touch=null;clear();}});
 if(typeof MutationObserver==="function"&&document.body)new MutationObserver(()=>{if(mode&&mode!==currentMode()){clear();mode=currentMode();}}).observe(document.body,{attributes:true,attributeFilter:["data-festival"]});
})();

// Daily save success: only called by the confirmed matching receipt hook.
const _dailySuccessSeenV4=new Set();
let _dailySuccessHideV4=null,_dailySuccessShowV4=null;
function dailySuccessSelectedDayV4(campaignId,reportDate){
 if(typeof campaignId!=="string"||campaignId!==activeCampaignIdV3()||typeof reportDate!=="string")return null;
 const c=store.campaigns?.[campaignId];if(!c)return null;
 const days=getDayList(c),selected=typeof c.selectedDateV3==="string"?days.find(d=>d.iso===c.selectedDateV3):days[c.selectedDay];
 return selected?.iso===reportDate?selected:null;
}
function dailySuccessHostV4(){
 let host=document.getElementById("dailySaveSuccessV4");
 if(!host){
  host=document.createElement("div");host.id="dailySaveSuccessV4";host.className="daily-save-success-v4";host.hidden=true;host.setAttribute("aria-hidden","true");
  const mark=document.createElement("span");mark.className="daily-save-success-v4__mark";
  const check=document.createElement("span");check.className="daily-save-success-v4__check";mark.appendChild(check);
  for(const part of ["a","b"]){const spark=document.createElement("span");spark.className="daily-save-success-v4__spark daily-save-success-v4__spark--"+part;mark.appendChild(spark);}
  const copy=document.createElement("div");copy.className="daily-save-success-v4__copy";
  const title=document.createElement("strong");title.textContent="บันทึกสำเร็จ";
  const detail=document.createElement("span");detail.className="daily-save-success-v4__detail";copy.append(title,detail);
  host.append(mark,copy);document.body.appendChild(host);
 }
 let live=document.getElementById("dailySaveSuccessLiveV4");
 if(!live){live=document.createElement("div");live.id="dailySaveSuccessLiveV4";live.className="daily-save-success-v4-live";live.setAttribute("role","status");live.setAttribute("aria-live","polite");live.setAttribute("aria-atomic","true");document.body.appendChild(live);}
 return {host,live,detail:host.querySelector(".daily-save-success-v4__detail")};
}
function showDailySaveSuccessV4({campaignId,reportDate,requestId}={}){
 const day=dailySuccessSelectedDayV4(campaignId,reportDate);
 if(!day||typeof requestId!=="string"||!/^[A-Za-z0-9_.-]{1,80}$/.test(requestId))return false;
 const key=JSON.stringify([campaignId,reportDate,requestId]);if(_dailySuccessSeenV4.has(key))return false;
 _dailySuccessSeenV4.add(key);if(_dailySuccessSeenV4.size>128)_dailySuccessSeenV4.delete(_dailySuccessSeenV4.values().next().value);
 clearTimeout(_dailySuccessHideV4);clearTimeout(_dailySuccessShowV4);
 const {host,live,detail}=dailySuccessHostV4();host.classList.remove("is-visible");host.hidden=true;live.textContent="";
 const selectedFestival=document.body.dataset.festival;
 host.dataset.festival=selectedFestival==="newyear"||selectedFestival==="songkran"?selectedFestival:"neutral";
 const label=typeof day.short==="string"&&day.short.trim()?day.short:"";
 const message=label?"ข้อมูลวันที่ "+label+" ได้รับการยืนยันแล้ว":"ข้อมูลรายวันได้รับการยืนยันแล้ว";
 detail.textContent=message;
 _dailySuccessShowV4=setTimeout(()=>{
  if(!dailySuccessSelectedDayV4(campaignId,reportDate))return;
  host.hidden=false;host.classList.add("is-visible");live.textContent="บันทึกสำเร็จ "+message;
  _dailySuccessHideV4=setTimeout(()=>{host.classList.remove("is-visible");host.hidden=true;},1800);
 },0);
 return true;
}


/* A confirmation-progress notification follows the exact existing queue receipt. */
let dailySaveProgressV12=null,dailySaveAutoExportV14=null;
function dailySaveProgressHostV12(){
 let host=document.getElementById("dailySaveProgressV12");
 if(!host){
  host=document.createElement("aside");host.id="dailySaveProgressV12";host.className="daily-save-progress-v12";host.hidden=true;
  const header=document.createElement("div");header.className="daily-save-progress-v12__header";
  const title=document.createElement("strong");title.id="dailySaveProgressTitleV12";title.textContent="กำลังยืนยันข้อมูล";
  const close=document.createElement("button");close.type="button";close.textContent="×";close.setAttribute("aria-label","ซ่อนสถานะบันทึก");close.onclick=()=>{dailySaveProgressV12=null;host.hidden=true;};
  const status=document.createElement("span");status.id="dailySaveProgressStatusV12";status.setAttribute("role","status");status.setAttribute("aria-live","polite");
  const progress=document.createElement("div");progress.id="dailySaveProgressBarV12";progress.className="daily-save-progress-v12__ring";progress.setAttribute("role","progressbar");progress.setAttribute("aria-label","กำลังส่งข้อมูล");progress.setAttribute("aria-valuetext","กำลังดำเนินการ");
  header.append(title,close);host.append(header,progress,status);document.body.appendChild(host);
 }
 return host;
}
function startDailySaveProgressV12(id,iso){
 if(!isApiEnabled()){showToast("บันทึกข้อมูลในเครื่องแล้ว");return;}
 const key="day:"+id+":"+iso,job=readQueue()[key];if(!job||job.action!=="upsertDay"||job.dailyConfirmV4!==true)return;
 dailySaveProgressV12={id,iso,key,stamp:job.stamp};
 dailySaveAutoExportV14={id,iso,stamp:job.stamp};
 syncDailySaveProgressV12();
}
function syncDailySaveProgressV12(){
 const auto=dailySaveAutoExportV14;if(auto&&(currentPage!=="entry"||!dailySuccessSelectedDayV4(auto.id,auto.iso)))dailySaveAutoExportV14=null;
 const tracked=dailySaveProgressV12;if(!tracked)return;
 const host=dailySaveProgressHostV12();
 if(currentPage!=="entry"||!dailySuccessSelectedDayV4(tracked.id,tracked.iso)){host.hidden=true;dailySaveProgressV12=null;return;}
 const q=readQueue(),job=q[tracked.key];
 if(!job||job.stamp!==tracked.stamp){host.hidden=true;dailySaveProgressV12=null;return;}
 const held=!!job.held,failed=_syncErrorsV3.has(tracked.key),offline=navigator.onLine===false;
 const title=document.getElementById("dailySaveProgressTitleV12"),status=document.getElementById("dailySaveProgressStatusV12"),bar=document.getElementById("dailySaveProgressBarV12");
 const nextTitle=held?"รอตรวจสอบข้อมูล":failed||offline?"รอบันทึกออนไลน์":job.sent?"กำลังบันทึกข้อมูล":"รอส่งข้อมูล";
 const nextStatus=held?"เก็บร่างไว้แล้ว กรุณาตรวจสอบก่อนส่งใหม่":failed||offline?"เก็บร่างไว้แล้ว ระบบจะส่งซ้ำเมื่อเชื่อมต่อได้":job.sent?"กำลังส่งและรอการยืนยันจากระบบ":"ข้อมูลอยู่ในคิวบันทึก";
 if(title.textContent!==nextTitle)title.textContent=nextTitle;
 if(status.textContent!==nextStatus)status.textContent=nextStatus;
 bar.hidden=held||failed||offline;
 host.hidden=false;
}
function finishDailySaveProgressV12(id,iso,stamp){
 const tracked=dailySaveProgressV12;if(!tracked||tracked.id!==id||tracked.iso!==iso||tracked.stamp!==stamp)return;
 dailySaveProgressV12=null;const host=document.getElementById("dailySaveProgressV12");if(host)host.hidden=true;
}

/* Only redirect for a successful receipt from this explicit user interaction. */
function scheduleDailyAutoExportV14(id,iso,stamp,updatedAt){
 const auto=dailySaveAutoExportV14;
 if(!auto||auto.id!==id||auto.iso!==iso||auto.stamp!==stamp)return;
 setTimeout(()=>{
  if(dailySaveAutoExportV14!==auto)return;
  dailySaveAutoExportV14=null;
  if(currentPage!=="entry"||!dailySuccessSelectedDayV4(id,iso))return;
  const rec=store.campaigns[id]?.records[iso];
  if(!rec||rec.updatedAt!==updatedAt||dailyDraftDirtyV4(rec))return;
  switchPage("export");
 },650);
}

// Native selected-format file sharing. Platform tiles are chooser preferences, not direct app routing.
let reportShareStateV25=null,reportShareTokenV25=0;
function reportShareMatchV25(state){
 const x=exportContextV5();return !!state&&currentPage==="export"&&x.ready&&x.campaignId===state.campaignId&&x.day===state.day&&x.format===state.format&&x.signature===state.signature&&exportPreviewV5===state.receipt&&state.receipt.context===exportPreviewContextV5;
}
function reportShareDialogV25(){
 let d=document.getElementById("reportShareDialogV25");if(d)return d;
 d=document.createElement("dialog");d.id="reportShareDialogV25";d.className="report-share-dialog-v25";d.setAttribute("aria-labelledby","reportShareTitleV25");
 d.innerHTML=`<header><h2 id="reportShareTitleV25">แชร์รายงาน</h2><button type="button" data-close aria-label="ปิด">✕</button></header><p data-status role="status"></p><div class="report-share-apps-v25"><button type="button" data-app="LINE" aria-label="แชร์ไฟล์ผ่านเมนูเครื่อง เลือก LINE" disabled><svg viewBox="0 0 48 48" aria-hidden="true"><rect x="2" y="2" width="44" height="44" rx="13" fill="#06C755"/><path fill="white" d="M24 9c-9 0-16 5.8-16 13 0 6.5 5.6 11.8 13 12.7.5.1.9.6.8 1.1l-.4 3c-.1.8.7 1.1 1.3.8 6-3.4 17.3-9.4 17.3-17.6C40 14.8 33 9 24 9Z"/><text x="24" y="26" text-anchor="middle" font-family="Arial,sans-serif" font-size="10.5" font-weight="900" fill="#06C755">LINE</text></svg><span>LINE</span></button><button type="button" data-app="Facebook" aria-label="แชร์ไฟล์ผ่านเมนูเครื่อง เลือก Facebook" disabled><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" fill="#1877F2"/><path fill="#fff" d="M27.5 46V28.4h6l.9-7h-6.9V17c0-2 .6-3.4 3.5-3.4h3.7V7.2c-.6-.1-2.9-.3-5.4-.3-5.5 0-9.2 3.3-9.2 9.5v5h-6.2v7h6.2V46z"/></svg><span>Facebook</span></button><button type="button" data-app="X" aria-label="แชร์ไฟล์ผ่านเมนูเครื่อง เลือก X" disabled><svg viewBox="0 0 48 48" aria-hidden="true"><rect x="2" y="2" width="44" height="44" rx="12" fill="#111827"/><path d="M12 11h7.5l9 12L39 11h-3.8l-8.4 9.7L19.6 11H12Zm7.6 3 17 23h-3.9l-17-23h3.9ZM11 37l11-12.7 1.8 2.5-8.9 10.2H11Zm17.5-13.8L39 37h-7.6l-9.4-12.3 1.8-2.1L34.5 37H39Z" fill="#fff" fill-rule="evenodd"/></svg><span>X</span></button></div><button type="button" data-save class="input-field report-share-download-v25" disabled>ดาวน์โหลด</button>`;
 d.querySelector("[data-close]").addEventListener("click",()=>d.close());d.addEventListener("close",()=>{reportShareTokenV25++;reportShareStateV25=null;document.getElementById("btnShareReportV25")?.focus({preventScroll:true});});
 d.querySelectorAll("[data-app]").forEach(b=>b.addEventListener("click",()=>void shareReportFileV25(b.dataset.app)));
 d.querySelector("[data-save]").addEventListener("click",()=>{if(reportShareMatchV25(reportShareStateV25)&&reportShareStateV25.file)saveReportShareFileV25(reportShareStateV25.file);});
 document.body.appendChild(d);return d;
}
function invalidateReportShareV25(){const d=document.getElementById("reportShareDialogV25");if(d?.open&&reportShareStateV25&&!reportShareMatchV25(reportShareStateV25))d.close();}
function reportShareButtonsV25(d,disabled){d.querySelectorAll("[data-app],[data-save]").forEach(b=>b.disabled=disabled);}
function fileFromReportUriV25(uri,name){
 const match=/^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(uri);
 if(!match)throw Error("invalid_image");
 const raw=atob(match[1]),bytes=Uint8Array.from(raw,v=>v.charCodeAt(0));return new File([bytes],name,{type:"image/jpeg"});
}
function saveReportShareFileV25(file){
 const url=URL.createObjectURL(file),a=document.createElement("a");a.href=url;a.download=file.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);showToast("ดาวน์โหลดไฟล์เรียบร้อย");
}
async function prepareReportShareV25(d,state){
 const token=state.token,status=d.querySelector("[data-status]");reportShareButtonsV25(d,true);status.textContent="กำลังเตรียมไฟล์…";
 try{
  if(!await ensureFreshCampaignV4(state.campaignId)){if(d.open&&token===reportShareTokenV25)status.textContent="ยังเตรียมไฟล์ไม่ได้ กรุณาลองใหม่";return;}
  if(!reportShareMatchV25(state)||token!==reportShareTokenV25||!d.open)return;
  const canvas=document.getElementById("reportCanvas"),x=exportContextV5(),info=x.days.find(v=>v.iso===state.day);
  if(!canvas||!info)throw Error("missing_report");
  let file;
  if(state.format==="xlsx"){await ensureFeatureLibraryV3("excel");if(!reportShareMatchV25(state))return;const {buffer,fname}=await buildReportExcelV26();file=new File([buffer],fname,{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});}
  else if(state.format==="pdf"){await ensureFeatureLibraryV3("pdf");if(!reportShareMatchV25(state))return;const {pdf,fname}=buildReportPdfV26();file=new File([pdf.output("arraybuffer")],fname,{type:"application/pdf"});}
  else if(state.format==="jpg")file=fileFromReportUriV25(canvas.toDataURL("image/jpeg",.96),getBaseFileName(info)+".jpg");
  else throw Error("invalid_format");
  if(!reportShareMatchV25(state)||token!==reportShareTokenV25||!d.open)return;
  state.file=file;
  status.textContent="";reportShareButtonsV25(d,false);
 }catch(e){if(d.open&&token===reportShareTokenV25)status.textContent="เตรียมไฟล์ไม่สำเร็จ";}
}
async function openReportShareV25(){
 refreshExportPreviewV5();const x=exportContextV5(),receipt=exportPreviewV5;if(!x.ready||!receipt)return;
 const d=reportShareDialogV25();if(typeof d.showModal!=="function"){showToast("กรุณาใช้ดาวน์โหลดไฟล์");return;}
 const state={campaignId:x.campaignId,day:x.day,format:x.format,signature:x.signature,receipt,token:++reportShareTokenV25,file:null};reportShareStateV25=state;
 d.querySelector("h2").textContent="แชร์รายงาน "+exportFormatsV5[x.format];d.querySelector("[data-save]").textContent="ดาวน์โหลด "+exportFormatsV5[x.format];
 if(!d.open)d.showModal();await prepareReportShareV25(d,state);
}
async function shareReportFileV25(app){
 const state=reportShareStateV25,d=document.getElementById("reportShareDialogV25");if(!state?.file||!d?.open||!reportShareMatchV25(state))return;
 if(!usableFreshProofV4(state.campaignId,FRESH_EXPORT_MAX_AGE_V4,"export")){await prepareReportShareV25(d,state);if(reportShareMatchV25(state))d.querySelector("[data-status]").textContent="พร้อมแล้ว กดแชร์อีกครั้ง";return;}
 const data={files:[state.file],title:state.file.name};
 if(typeof navigator.share!=="function"||typeof navigator.canShare!=="function"||!navigator.canShare({files:data.files})){saveReportShareFileV25(state.file);return;}
 try{await navigator.share(data);if(d.open&&reportShareMatchV25(state))d.close();}
 catch(e){if(e?.name!=="AbortError"&&reportShareMatchV25(state))showToast("แชร์ไฟล์ไม่ได้ กรุณาใช้ดาวน์โหลด");}
}
