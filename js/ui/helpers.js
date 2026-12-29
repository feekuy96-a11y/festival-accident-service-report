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
 const dirty=dailyDraftDirtyV4(rec),hasData=dailyNumericPresentV4(rec),saved=!!day&&!dirty&&hasDayData(c,day.iso),blocked=!day||!verified||held||!!pending;
 btn.className=saved&&!blocked?'ripple-host min-h-[44px] sm:min-h-[38px] px-2.5 sm:px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11.5px] sm:text-xs font-semibold shadow-sm transition inline-flex items-center justify-center gap-1.5 whitespace-nowrap':'ripple-host min-h-[44px] sm:min-h-[38px] px-2.5 sm:px-3.5 rounded-xl border border-emerald-600/30 bg-emerald-50/80 hover:bg-emerald-100/80 text-[11.5px] sm:text-xs font-semibold text-emerald-800 transition inline-flex items-center justify-center gap-1.5 whitespace-nowrap';
 label.textContent=held?'รอตรวจสอบ':pending?(dirty?'มีร่างใหม่ รอส่งรายการก่อน':pending.sent?'กำลังยืนยัน':'รอยืนยันออนไลน์'):saved?(rec?.confirmedEmpty?'ยืนยันไม่มีข้อมูลแล้ว':'ยืนยันข้อมูลแล้ว'):dirty||hasData?'ยืนยันข้อมูล':'ยืนยันไม่มีข้อมูล';
 btn.disabled=blocked||saved;btn.setAttribute('aria-busy',pending&&!held?'true':'false');if(clear)clear.disabled=blocked;
}
function refreshDailyConfirmV4(){if(currentPage!=='entry')return;const c=getActiveCampaign(),d=getDayList(c)[c.selectedDay];syncConfirmEmptyBtn(d?c.records[d.iso]||emptyDay():null);}
