// In-page Confirm Modal helper (replaces native confirm())
let _confirmCallback = null;
function openConfirmModal(title, msg, okLabel, onOk) {
  document.getElementById("confirmModalTitle").textContent = title;
  document.getElementById("confirmModalMsg").textContent = msg;
  document.getElementById("btnConfirmOk").textContent = okLabel || "ยืนยัน";
  _confirmCallback = onOk;
  document.getElementById("confirmModal").classList.add("open");
  document.body.style.overflow = "hidden";
}
function closeConfirmModal() {
  document.getElementById("confirmModal").classList.remove("open");
  document.body.style.overflow = "";
  _confirmCallback = null;
}

// Strict non-negative integer sanitizer
function sanitizeIntInput(el){
 const v=String(el.value||"");if(v==="")return "";
 if(!/^\d+$/.test(v)||!Number.isSafeInteger(Number(v))||Number(v)>999999999){showToast("กรุณากรอกจำนวนเต็มตั้งแต่ 0 ขึ้นไป");return null;}
 return v;
}

// Validate accident rows (dead/hurt > 0 while event == 0)
function validateAccidentRows(rec) {
  let hasWarn = false;
  document.querySelectorAll("#accidentInputBody input[data-field='event'], #accidentInputBodyMobile input[data-field='event']").forEach(inp => {
    const ui = Number(inp.dataset.ui);
    const row = rec.acc[ui] || {};
    const warn = (toNum(row.dead) > 0 || toNum(row.hurt) > 0) && toNum(row.event) === 0;
    inp.classList.toggle("input-warn", warn);
    if (warn) hasWarn = true;
  });
  UNITS.forEach((_, idx) => {
    const row = rec.acc[idx] || {};
    const ev = toNum(row.event);
    const totalEl = document.querySelector(`[data-unit-total="${idx}"]`);
    const dotEl = document.querySelector(`[data-unit-dot="${idx}"]`);
    if (totalEl) {
      totalEl.textContent = `${knownMetricV3(row.event)||rec.confirmedEmpty===true?ev:'\u2014'} ครั้ง`;
      totalEl.className = ev > 0
        ? "text-[10.5px] font-semibold font-num px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200/80 shrink-0"
        : "text-[10.5px] font-semibold font-num px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200/80 shrink-0";
    }
    if (dotEl) {
      dotEl.className = ev > 0
        ? "w-1.5 h-1.5 rounded-full bg-orange-500 shrink-0"
        : "w-1.5 h-1.5 rounded-full bg-slate-400 shrink-0";
    }
  });
  const badge = document.getElementById("accLogicWarnBadge");
  if (badge) badge.classList.toggle("hidden", !hasWarn);
}

// Dynamic per-date confirmation; only a server receipt marks a saved day.
function syncConfirmEmptyBtn(rec){
 const btn=document.getElementById('btnConfirmEmptyDay'),label=document.getElementById('btnConfirmEmptyLabel'),clear=document.getElementById('btnClearDay');if(!btn||!label)return;
 const c=getActiveCampaign(),day=getDayList(c)[c.selectedDay],id=activeCampaignIdV3(),key=day?'day:'+id+':'+day.iso:null,q=isApiEnabled()?readQueue():{},pending=key?q[key]:null,held=key&&isApiEnabled()&&heldForKeyV3(key,q).length>0,verified=!isApiEnabled()||_scopeStatusV2.get(id)?.verified===true;
 const dirty=dailyDraftDirtyV4(rec),hasData=dailyNumericPresentV4(rec),hadSaved=!!day&&hasDayData(c,day.iso),saved=hadSaved&&!dirty,editing=hadSaved&&dirty,offline=isApiEnabled()&&navigator.onLine===false,retry=!!pending&&!held&&!offline&&!_syncInFlight&&_syncErrorsV3.has(key),blocked=!day||!verified||held||offline||!!pending&&!retry;
 btn.className=saved&&!blocked?'ripple-host min-h-[44px] sm:min-h-[38px] px-2.5 sm:px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11.5px] sm:text-xs font-semibold shadow-sm transition inline-flex items-center justify-center gap-1.5 whitespace-nowrap':'ripple-host min-h-[44px] sm:min-h-[38px] px-2.5 sm:px-3.5 rounded-xl border border-emerald-600/30 bg-emerald-50/80 hover:bg-emerald-100/80 text-[11.5px] sm:text-xs font-semibold text-emerald-800 transition inline-flex items-center justify-center gap-1.5 whitespace-nowrap';
 label.textContent=held?'รอตรวจสอบ':offline?(saved?'ยืนยันแล้ว':'รอออนไลน์'):retry?'ลองส่งอีกครั้ง':pending?(dirty?'มีร่างใหม่ รอส่งรายการก่อน':pending.sent?'กำลังยืนยัน':'รอยืนยันออนไลน์'):saved?'ยืนยันแล้ว':editing?'ยืนยันการแก้ไข':hasData?'ยืนยันข้อมูล':'ยืนยันไม่มีข้อมูล';
 const icon=document.getElementById("dailyConfirmIconV6");if(icon){icon.innerHTML=editing&&!blocked?'<path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L9 17l-4 1 1-4z"/>':'<polyline points="20 6 9 17 4 12"/>';}
 btn.disabled=blocked||saved&&!retry;btn.setAttribute('aria-busy',pending&&!held&&!offline&&!retry?'true':'false');if(clear)clear.disabled=blocked||!!pending;
}
function refreshDailyConfirmV4(){if(currentPage!=='entry')return;const c=getActiveCampaign(),d=getDayList(c)[c.selectedDay];syncConfirmEmptyBtn(d?c.records[d.iso]||emptyDay():null);}

let entrySectionV6="services";
function refreshEntrySectionOffsetV6(){
 const nav=document.getElementById("entrySectionsNavV6"),header=document.querySelector("header.glass-header");
 if(nav&&header)nav.style.setProperty("--entry-header-offset",Math.ceil(header.getBoundingClientRect().height)+"px");
}
function showDailySectionV6(key,{reveal=false}={}){
 const nav=document.getElementById("entrySectionsNavV6"),services=document.getElementById("entryServicesV6"),acc=document.getElementById("entryAccidentsV6");
 if(!nav||!services||!acc)return;
 const i=key==="services"?null:/^unit-[0-9]+$/.test(key)?Number(key.slice(5)):NaN;
 if(i!==null&&(!Number.isSafeInteger(i)||i<0||i>=UNITS.length))return;
 entrySectionV6=key;services.hidden=i!==null;acc.hidden=i===null;
 document.querySelectorAll("[data-entry-unit-v6]").forEach(el=>{el.hidden=i===null||Number(el.dataset.entryUnitV6)!==i;});
 nav.querySelectorAll("[data-entry-section-v6]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.entrySectionV6===key)));
 refreshEntrySectionOffsetV6();
 if(reveal&&currentPage==="entry"){
  const panel=i===null?services:acc,top=panel.getBoundingClientRect().top,bottom=nav.getBoundingClientRect().bottom;
  if(top<bottom)window.scrollBy({top:top-bottom-8,behavior:"auto"});
 }
}
function setupDailySectionsV6(){
 const nav=document.getElementById("entrySectionsNavV6"),strip=document.getElementById("entrySectionsStripV6");
 if(!nav||!strip||strip.childElementCount)return;
 const icons={services:'<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',unit:'<path d="M3 21h18M5 21V5h14v16M9 9h1m4 0h1m-6 4h1m4 0h1M10 21v-4h4v4"/>'};
 const defs=[{key:"services",label:"บริการประชาชน",icon:icons.services},...UNITS.map((label,i)=>({key:"unit-"+i,label:label.replace(/^หมวดทางหลวง\s*/,""),icon:icons.unit}))];
 for(const d of defs){const b=document.createElement("button");b.type="button";b.className="entry-section-button-v6";b.dataset.entrySectionV6=d.key;b.setAttribute("aria-pressed","false");
  const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("class","entry-section-icon-v6");svg.setAttribute("aria-hidden","true");svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("fill","none");svg.setAttribute("stroke","currentColor");svg.setAttribute("stroke-width","2");svg.setAttribute("stroke-linecap","round");svg.setAttribute("stroke-linejoin","round");svg.innerHTML=d.icon;
  const label=document.createElement("span");label.textContent=d.label;b.append(svg,label);b.addEventListener("click",()=>showDailySectionV6(d.key,{reveal:true}));strip.append(b);
 }
 showDailySectionV6(entrySectionV6);
 const header=document.querySelector("header.glass-header");if(header&&typeof ResizeObserver==="function"){const observer=new ResizeObserver(refreshEntrySectionOffsetV6);observer.observe(header);}else window.addEventListener("resize",refreshEntrySectionOffsetV6);
}


/* Floating labels reuse the real input and its existing accessible label. */
function setupFloatingLabelsV13(){
 const selector='#page-entry input.input-field,#page-settings input.input-field,#page-settings select.input-field,#page-export select.input-field';
 for(const field of document.querySelectorAll(selector)){
  if(field.classList.contains("floating-input-v13")||["file","checkbox","hidden","radio"].includes(field.type))continue;
  let wrapper=field.parentElement,caption=null;
  if(wrapper.tagName==="LABEL"){
   caption=[...wrapper.children].find(el=>el!==field&&el.tagName==="SPAN");
   if(!caption){
    const textNodes=[...wrapper.childNodes].filter(n=>n.nodeType===Node.TEXT_NODE&&n.textContent.trim());
    if(!textNodes.length)continue;
    caption=document.createElement("span");caption.textContent=textNodes.map(n=>n.textContent.trim()).join(" ");
    wrapper.insertBefore(caption,field);textNodes.forEach(n=>n.remove());
   }
  }else{
   const label=field.previousElementSibling;
   if(!label||label.tagName!=="LABEL"||!field.id||label.htmlFor!==field.id)continue;
   caption=label;
  }
  wrapper.classList.add("floating-field-v13");
  caption.classList.add("floating-caption-v13");
  field.classList.add("floating-input-v13");
  if(field.tagName==="SELECT"||["date","time","datetime-local","month","week"].includes(field.type))wrapper.classList.add("floating-always-v13");
  else if(!field.hasAttribute("placeholder")||!field.getAttribute("placeholder"))field.setAttribute("placeholder"," ");
 }
}
