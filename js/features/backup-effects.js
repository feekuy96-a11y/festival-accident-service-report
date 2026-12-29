// Export Busy Lock helper (prevents accidental double-taps on mobile)
async function runWithExportLock(btnId, fn) {
  const btn=document.getElementById(btnId);
  if(!btn||btn.dataset.busy==="1")return;
  const hold=campaignScopeV2();
  if(!reportReadyV3()&&!hold.cached){renderRemoteHoldV2();return;}
  const campaignId=activeCampaignIdV3(),report=committedCampaignV3(),day=report&&getDayList(report)[report.selectedDay]?.iso,signature=reportSignatureV3();
  if(!day||!signature){renderRemoteHoldV2();return;}
  const stillSame=()=>{
    const current=committedCampaignV3();
    return activeCampaignIdV3()===campaignId&&!!current&&getDayList(current)[current.selectedDay]?.iso===day&&reportReadyV3()&&reportSignatureV3()===signature;
  };
  const fresh=async()=>{
    if(!isApiEnabled())return true;
    if(typeof ensureFreshCampaignV4!=="function")return false;
    try{return await ensureFreshCampaignV4(campaignId)===true;}catch(e){return false;}
  };
  const requireFresh=async()=>{
    if(activeCampaignIdV3()!==campaignId){showToast("รอบหรือวันรายงานเปลี่ยน กรุณาเลือกส่งออกอีกครั้ง");return false;}
    if(!await fresh()){showToast("ยังยืนยันข้อมูลล่าสุดไม่ได้ กรุณาลองใหม่");return false;}
    if(!stillSame()){showToast("ข้อมูลหรือวันรายงานเปลี่ยน กรุณาเลือกส่งออกอีกครั้ง");return false;}
    return true;
  };
  btn.dataset.busy="1";btn.disabled=true;
  const origHtml=btn.innerHTML;
  btn.innerHTML='<span class="btn-spinner"></span><span>กำลังสร้าง...</span>';
  try{
    if(!await requireFresh())return;
    await preloadAssetsAndFont();
    if(btnId==="btnExportExcel")await ensureFeatureLibraryV3("excel");else if(btnId==="btnExportPdf")await ensureFeatureLibraryV3("pdf");
    if(!stillSame()){showToast("ข้อมูลหรือวันรายงานเปลี่ยน กรุณาเลือกส่งออกอีกครั้ง");return;}
    if(!await requireFresh())return;
    await fn({campaignId,day,signature});
  }catch(e){showToast("ยังโหลดเครื่องมือรายงานไม่ได้ กรุณาลองใหม่");}
  finally{
    btn.innerHTML=origHtml;btn.disabled=false;btn.dataset.busy="0";
    if(typeof renderRemoteHoldV2==="function")renderRemoteHoldV2();
  }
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
