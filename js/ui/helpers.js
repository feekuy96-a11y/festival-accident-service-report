// In-page Confirm Modal helper (replaces native confirm())
let _confirmCallback = null;
function openConfirmModal(title, msg, okLabel, onOk) {
  document.getElementById("confirmModalTitle").textContent = title;
  document.getElementById("confirmModalMsg").textContent = msg;
  document.getElementById("btnConfirmOk").textContent = okLabel || "ยืนยัน";
  ensureFestivalButtonEmojiV18(document.getElementById("btnConfirmOk"),"check","check-btn-0");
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
      totalEl.textContent = `${ev} ครั้ง`;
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
 const icon=document.getElementById("dailyConfirmIconV6");if(icon)setFestivalEmojiV18(icon,editing&&!blocked?'edit':'check','daily-confirm');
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
function festivalEmojiV18(kind,key){
 const p='fest3d-'+key;
 if(['edit','export','dashboard','history','settings'].includes(kind)){
  const src=kind==='edit'?document.getElementById('festivalEditEmojiTemplateV20')?.content.querySelector('svg'):document.querySelector('.bottom-nav-item[data-page="'+kind+'"] .bottom-nav-emoji-v16');
  return src?src.innerHTML.replaceAll('nav3d',p+'-'):'';
 }
 const grad=(name,a,b)=>`<linearGradient id="${p}-${name}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`, fill=name=>`url(#${p}-${name})`;
 if(kind==='services')return `<defs>${grad('skin','#ffe8ba','#dfa36e')}${grad('blue','#abd9ff','#4d87d9')}${grad('green','#8aebce','#179a81')}</defs><path d="M3 28q-2-8 8-10t8 10z" fill="#537cb5"/><path d="M3 26q-1-8 8-8t8 8q-8 4-16 0z" fill="${fill('blue')}" stroke="#d4edff" stroke-width=".8"/><circle cx="11" cy="11" r="6" fill="${fill('skin')}"/><path d="M5 11q-1-8 6-8t6 7q-3 0-5-4-3 4-7 5z" fill="#625049"/><path d="M13 28q-2-8 8-10t8 10z" fill="#178671"/><path d="M13 26q-1-8 8-8t8 8q-8 4-16 0z" fill="${fill('green')}" stroke="#cff8ea" stroke-width=".8"/><circle cx="21" cy="12" r="6" fill="${fill('skin')}"/><path d="M15 12q-1-7 6-7t6 7q-4-1-6-4-2 3-6 4z" fill="#503c37"/><path d="M8 12h.1m5 0h.1m5 1h.1m5 0h.1" stroke="#654842" stroke-width="1.4" stroke-linecap="round"/><path d="M9 15q2 1.6 4 0m6 1q2 1.6 4 0M5 22q1-3 4-3M16 22q1-3 4-3" fill="none" stroke="#fff" stroke-width="1.1" stroke-linecap="round"/>`;
 if(kind==='unit')return `<defs>${grad('wall','#fff3d4','#e5ba84')}${grad('glass','#bdeaff','#5296d9')}</defs><path d="M3 26l20-3 6 3v3H3z" fill="#809ab1"/><path d="M3 25l22-1 4 2v2H3z" fill="#d9e7f0" stroke="#fff" stroke-width=".8"/><path d="M5 10l16-3v18H5z" fill="${fill('wall')}" stroke="#fff2d6" stroke-width=".8"/><path d="M21 7l6 3v15l-6 .5z" fill="#c49a78"/><path d="M4 9l17-4 7 3v3l-7-3-17 4z" fill="#74a7e3" stroke="#d4ebff" stroke-width=".9" stroke-linejoin="round"/><g fill="${fill('glass')}" stroke="#edf8ff" stroke-width=".7"><rect x="8" y="13" width="4.5" height="4.5" rx="1"/><rect x="14" y="12" width="4.5" height="4.5" rx="1"/><rect x="8" y="19" width="4.5" height="4.5" rx="1"/><path d="M23 13l3 1v5l-3-1z"/></g><rect x="14" y="18.5" width="4.5" height="6.5" rx="1.1" fill="#6d9ed3" stroke="#d9eaff" stroke-width=".8"/><path d="M7 11l10-2" stroke="#fff" stroke-width="1.1" stroke-linecap="round"/><circle cx="25" cy="23" r="2.6" fill="#53bd96" stroke="#a5e7c7" stroke-width=".8"/>`;
 if(kind==='prev'||kind==='next')return `<defs>${grad('arrow','#b8eaff','#458bd2')}</defs><g ${kind==='next'?'transform="translate(32 0) scale(-1 1)"':''}><path d="M21 7L9 17l12 10" fill="none" stroke="#3e6f9c" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="M21 5L9 15l12 10" fill="none" stroke="${fill('arrow')}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 5L9 14" fill="none" stroke="#e1f7ff" stroke-width="2" stroke-linecap="round"/></g>`;
 if(kind==='help')return `<defs>${grad('help','#c7b4ff','#7651cd')}</defs><circle cx="16" cy="17.5" r="13" fill="#5941a3"/><circle cx="16" cy="15.5" r="13" fill="${fill('help')}" stroke="#eee6ff" stroke-width="1"/><path d="M11.4 11q.2-5 5-5c3.3 0 5.3 2 5.3 4.8 0 2.3-1.5 3.5-3.4 4.9-1.4 1.1-2.2 2.2-2.2 4" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/><circle cx="16" cy="24" r="1.6" fill="#fff"/><path d="M6.6 11.1q2.3-4.5 6.7-6" fill="none" stroke="#fff" stroke-width="1.2" stroke-linecap="round"/>`;
 if(kind==='share')return `<defs>${grad('node','#c5eaff','#478bd5')}${grad('green','#a5efd2','#26a77f')}</defs><path d="M9 16l14-8M9 16l14 8" stroke="#6687ad" stroke-width="4" stroke-linecap="round"/><path d="M9 15l14-8M9 15l14 8" stroke="#d7e9fa" stroke-width="1.5" stroke-linecap="round"/><circle cx="8" cy="17" r="6" fill="#376eac"/><circle cx="8" cy="15" r="6" fill="${fill('node')}" stroke="#ebf7ff" stroke-width=".8"/><circle cx="24" cy="8" r="6" fill="#268a72"/><circle cx="24" cy="6.5" r="6" fill="${fill('green')}" stroke="#edfff8" stroke-width=".8"/><circle cx="24" cy="26" r="6" fill="#376eac"/><circle cx="24" cy="24.5" r="6" fill="${fill('node')}" stroke="#ebf7ff" stroke-width=".8"/><path d="M5 12l2-1M21 3.5l2-1M21 21.5l2-1" stroke="#fff" stroke-width="1.1" stroke-linecap="round"/>`;
 if(kind==='preview')return `<defs>${grad('white','#ffffff','#cadcee')}${grad('iris','#a9e5ff','#3579bd')}</defs><path d="M2 17q14-16 28 0Q16 31 2 17z" fill="#8da6bd"/><path d="M2 15q14-16 28 0Q16 29 2 15z" fill="${fill('white')}" stroke="#fff" stroke-width="1"/><circle cx="16" cy="15" r="7.5" fill="${fill('iris')}" stroke="#d7f3ff" stroke-width="1"/><circle cx="16" cy="15" r="3.7" fill="#243854"/><circle cx="14" cy="12.5" r="2.2" fill="#fff"/><circle cx="19" cy="17.5" r="1.1" fill="#d9f4ff"/>`;
 if(kind==='calendar')return `<defs>${grad('paper','#fff','#dbe9fa')}${grad('header','#ffc1d8','#d75d93')}</defs><rect x="3" y="5" width="26" height="24" rx="6" fill="#8195b5"/><rect x="3" y="3" width="26" height="24" rx="6" fill="${fill('paper')}" stroke="#fff" stroke-width="1"/><path d="M3 9a6 6 0 0 1 6-6h14a6 6 0 0 1 6 6v4H3z" fill="${fill('header')}"/><path d="M10 2v6m12-6v6" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><g fill="#9eb9d7"><rect x="8" y="16" width="4" height="4" rx="1"/><rect x="14" y="16" width="4" height="4" rx="1"/><rect x="20" y="16" width="4" height="4" rx="1"/><rect x="8" y="22" width="4" height="3" rx="1"/><rect x="20" y="22" width="4" height="3" rx="1"/></g><rect x="14" y="22" width="4" height="3" rx="1" fill="#ef609e"/>`;
 return `<defs>${grad('check','#8af0c6','#079c71')}</defs><circle cx="16" cy="17.5" r="13" fill="#087c65"/><circle cx="16" cy="15.8" r="13" fill="${fill('check')}" stroke="#d3ffec" stroke-width="1"/><path d="M9 15l5 5 9-10" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M7.5 10q2-5 7-5" fill="none" stroke="#e2fff2" stroke-width="1.4" stroke-linecap="round"/>`;
}
function setFestivalEmojiV18(svg,kind,key){
 if(svg.dataset.emojiKind===kind)return;
 const markup=festivalEmojiV18(kind,key);if(!markup)return;
 svg.classList.add('festival-emoji-v18');svg.setAttribute('viewBox','0 0 32 32');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');for(const a of ['fill','stroke','stroke-width','stroke-linecap','stroke-linejoin'])svg.removeAttribute(a);svg.innerHTML=markup;svg.dataset.emojiKind=kind;
}
function ensureFestivalButtonEmojiV18(btn,kind,key){
 let svg=btn.querySelector(':scope > svg.festival-emoji-v18');if(!svg){svg=document.createElementNS('http://www.w3.org/2000/svg','svg');btn.prepend(svg);}setFestivalEmojiV18(svg,kind,key);btn.classList.add('festival-emoji-action-v18');
}
function setupFestivalActionEmojiV18(){
 for(const btn of document.querySelectorAll('#sidebar .nav-item[data-page]')){
  const kind=btn.dataset.page==='entry'?'edit':btn.dataset.page,svg=btn.querySelector('svg');
  if(svg)setFestivalEmojiV18(svg,kind,'sidebar-'+btn.dataset.page);
 }

 [['#dashDatePill>svg,#entryDatePill>svg','calendar'],['#btnDownloadReportV5>svg','export'],['#btnShareReportV25>svg','share'],['#exportStudioIconV27','export'],['#exportPreviewCalendarV27','calendar'],['#btnPrevDay>svg','prev'],['#btnNextDay>svg','next'],['#btnHelpModal>svg','help']].forEach(([selector,kind],group)=>document.querySelectorAll(selector).forEach((svg,i)=>setFestivalEmojiV18(svg,kind,kind+'-inline-'+group+'-'+i)));
 for(const [selector,kind] of [['[data-goto="entry"]','edit'],['[data-goto="export"],#btnGoExportFromEntry,#btnBackupJson','export'],['#btnApplyDefaultDates','calendar'],['#btnConfirmOk','check']])document.querySelectorAll(selector).forEach((btn,i)=>ensureFestivalButtonEmojiV18(btn,kind,kind+'-btn-'+i));
}
// The stable origin is separate from the single group of real action buttons.
function setupEntryActionDockV30(){
 const page=document.getElementById("page-entry"),anchor=page?.querySelector(".entry-action-anchor-v30"),actions=page?.querySelector(".entry-primary-actions-v7"),header=document.querySelector("header.glass-header");
 if(!page||!anchor||!actions||!header||actions.dataset.dockReadyV30)return;
 actions.dataset.dockReadyV30="true";
 const mobile=window.matchMedia("(max-width:1023px)");let frame=0;
 const sync=()=>{frame=0;const active=mobile.matches&&!page.classList.contains("hidden"),past=active&&anchor.getBoundingClientRect().bottom<=header.getBoundingClientRect().bottom+8;actions.classList.toggle("is-docked-v30",past);};
 const schedule=()=>{if(!frame)frame=requestAnimationFrame(sync);};
 window.addEventListener("scroll",schedule,{passive:true});window.addEventListener("resize",schedule,{passive:true});
 if(typeof mobile.addEventListener==="function")mobile.addEventListener("change",schedule);
 if(typeof MutationObserver==="function")new MutationObserver(schedule).observe(page,{attributes:true,attributeFilter:["class"]});
 if(typeof ResizeObserver==="function")new ResizeObserver(schedule).observe(header);
 sync();
}
function setupDailySectionsV6(){
 const nav=document.getElementById("entrySectionsNavV6"),strip=document.getElementById("entrySectionsStripV6");
 if(!nav||!strip||strip.childElementCount)return;
 const defs=[{key:"services",label:"บริการประชาชน"},...UNITS.map((label,i)=>({key:"unit-"+i,label:label.replace(/^หมวดทางหลวง\s*/,"")}))];
 for(const d of defs){const b=document.createElement("button");b.type="button";b.className="entry-section-button-v6";b.dataset.entrySectionV6=d.key;b.setAttribute("aria-pressed","false");
  const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("class","entry-section-icon-v6");setFestivalEmojiV18(svg,d.key==='services'?'services':'unit',d.key);
  const label=document.createElement("span");label.textContent=d.label;b.append(svg,label);b.addEventListener("click",()=>showDailySectionV6(d.key,{reveal:true}));strip.append(b);
 }
 setupFestivalActionEmojiV18();
 setupEntryActionDockV30();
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

/* ISO remains the only storage/validation value; the visible picker uses Thailand's calendar labels. */
const thaiDateControlsV19=new Map();
function thaiDateDisplayV19(iso){const d=parseIsoDate(iso);return Number.isFinite(d.getTime())?`${d.getUTCDate()} ${TH_MONTHS_SHORT[d.getUTCMonth()]} ${d.getUTCFullYear()+543}`:'เลือกวันที่';}
function renderThaiDateControlsV19(){for(const [input,btn] of thaiDateControlsV19){btn.querySelector('.thai-date-value-v19').textContent=thaiDateDisplayV19(input.value);btn.disabled=input.disabled;}}
function setupThaiDatePickerV19(){
 const dialog=document.createElement('dialog');if(typeof dialog.showModal!=='function'||thaiDateControlsV19.size)return;
 dialog.className='thai-calendar-v19';dialog.setAttribute('aria-labelledby','thaiCalendarTitleV19');
 dialog.innerHTML=`<div class="thai-calendar-head-v19"><svg></svg><div><h2 id="thaiCalendarTitleV19">เลือกวันที่</h2><p id="thaiCalendarSelectedV19"></p></div></div><div class="thai-calendar-nav-v19"><button type="button" data-step="-1" aria-label="เดือนก่อนหน้า"><svg></svg></button><span class="shared-chevron-select-v23 calendar-month-wrap-v23"><select aria-label="เดือน">${TH_MONTHS_SHORT.map((m,i)=>`<option value="${i}">${m}</option>`).join('')}</select></span><input type="number" min="643" max="10542" step="1" inputmode="numeric" aria-label="ปี พ.ศ."><button type="button" data-step="1" aria-label="เดือนถัดไป"><svg></svg></button></div><div class="thai-calendar-grid-v19" role="group" aria-label="วันที่ในเดือน"></div><button type="button" data-cancel>ปิด</button>`;
 document.body.append(dialog);
 const title=dialog.querySelector('#thaiCalendarTitleV19'),selected=dialog.querySelector('#thaiCalendarSelectedV19'),month=dialog.querySelector('select'),year=dialog.querySelector('input'),grid=dialog.querySelector('.thai-calendar-grid-v19');let active=null,viewYear=0,viewMonth=0,scope=null;
 setFestivalEmojiV18(dialog.querySelector('.thai-calendar-head-v19 svg'),'calendar','calendar-dialog');
 setFestivalEmojiV18(dialog.querySelector('[data-step="-1"] svg'),'prev','calendar-prev');setFestivalEmojiV18(dialog.querySelector('[data-step="1"] svg'),'next','calendar-next');
 function paint(){month.value=String(viewMonth);year.value=String(viewYear+543);grid.replaceChildren();for(const name of ['อา.','จ.','อ.','พ.','พฤ.','ศ.','ส.']){const s=document.createElement('span');s.textContent=name;grid.append(s);}const first=new Date(Date.UTC(viewYear,viewMonth,1));for(let i=0;i<first.getUTCDay();i++)grid.append(document.createElement('span'));const max=new Date(Date.UTC(viewYear,viewMonth+1,0)).getUTCDate(),today=thaiNowParts().isoDate;for(let n=1;n<=max;n++){const d=new Date(Date.UTC(viewYear,viewMonth,n)),iso=toIsoDate(d),b=document.createElement('button');b.type='button';b.textContent=String(n);b.setAttribute('aria-label',thaiDateDisplayV19(iso));b.setAttribute('aria-pressed',String(active?.value===iso));if(iso===today)b.setAttribute('aria-current','date');b.dataset.iso=iso;b.addEventListener('click',()=>{if(!active||active.disabled||scope!==activeCampaignIdV3()){dialog.close();return;}const input=active;dialog.close();if(input.value!==iso){input.value=iso;input.dispatchEvent(new Event('change',{bubbles:true}));}renderThaiDateControlsV19();});grid.append(b);}}
 function step(delta){const d=new Date(Date.UTC(viewYear,viewMonth+delta,1));if(d.getUTCFullYear()<100||d.getUTCFullYear()>9999)return;viewYear=d.getUTCFullYear();viewMonth=d.getUTCMonth();paint();}
 dialog.querySelectorAll('[data-step]').forEach(b=>b.addEventListener('click',()=>step(Number(b.dataset.step))));month.addEventListener('change',()=>{viewMonth=Number(month.value);paint();});year.addEventListener('change',()=>{const y=Number(year.value)-543;if(Number.isInteger(y)&&y>=100&&y<=9999)viewYear=y;paint();});dialog.querySelector('[data-cancel]').addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>{const btn=thaiDateControlsV19.get(active);active=null;scope=null;if(btn&&!btn.disabled)btn.focus({preventScroll:true});});
 grid.addEventListener('keydown',e=>{const days=[...grid.querySelectorAll('button')],i=days.indexOf(document.activeElement),delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[e.key];if(i>=0&&delta&&days[i+delta]){e.preventDefault();days[i+delta].focus();}});
 for(const id of ['startDateInput','endDateInput']){const input=document.getElementById(id),wrapper=input?.parentElement,label=wrapper?.querySelector('label');if(!input||!label)continue;const btn=document.createElement('button'),value=document.createElement('span'),svg=document.createElementNS('http://www.w3.org/2000/svg','svg');btn.type='button';btn.id=id+'DisplayV19';btn.className='input-field thai-date-button-v19';btn.setAttribute('aria-haspopup','dialog');label.id=id+'CaptionV19';label.htmlFor=btn.id;value.id=id+'ValueV19';value.className='thai-date-value-v19';btn.setAttribute('aria-labelledby',label.id+' '+value.id);setFestivalEmojiV18(svg,'calendar',id+'-picker');btn.append(svg,value);wrapper.classList.add('thai-date-wrap-v19');input.tabIndex=-1;input.setAttribute('aria-hidden','true');wrapper.append(btn);thaiDateControlsV19.set(input,btn);new MutationObserver(()=>{renderThaiDateControlsV19();if(dialog.open&&active===input&&input.disabled)dialog.close();}).observe(input,{attributes:true,attributeFilter:['disabled']});btn.addEventListener('click',()=>{if(input.disabled)return;active=input;scope=activeCampaignIdV3();title.textContent='เลือก'+label.textContent;selected.textContent=thaiDateDisplayV19(input.value);const parsed=parseIsoDate(input.value),now=thaiNowParts();viewYear=Number.isFinite(parsed.getTime())?parsed.getUTCFullYear():now.year;viewMonth=Number.isFinite(parsed.getTime())?parsed.getUTCMonth():now.month-1;paint();dialog.showModal();(grid.querySelector('[aria-pressed="true"]')||month).focus();});}
 renderThaiDateControlsV19();
}
