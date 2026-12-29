function initApp() {
  const yearOpts = YEARS_BE.map(y => `<option value="${y}">${y}</option>`).join("");
  document.getElementById("yearSelect").innerHTML = yearOpts;
  document.getElementById("quickYearSelect").innerHTML = yearOpts;

  // Sidebar & Mobile Bottom Tab nav clicks
  document.querySelectorAll(".nav-item, .bottom-nav-item").forEach(btn => {
    btn.addEventListener("click", () => switchPage(btn.dataset.page));
  });
  document.querySelectorAll("[data-goto]").forEach(btn => {
    btn.addEventListener("click", () => switchPage(btn.dataset.goto));
  });
  document.getElementById("btnQuickExport").addEventListener("click", () => switchPage("export"));
  document.getElementById("btnGoExportFromEntry").addEventListener("click", () => switchPage("export"));

  // One-Handed Prev / Next Day
  document.getElementById("btnPrevDay").addEventListener("click", () => {
    const c = getActiveCampaign();
    if (c.selectedDay > 0) { c.selectedDay--; saveStore(); syncAllUI(); }
  });
  document.getElementById("btnNextDay").addEventListener("click", () => {
    const c = getActiveCampaign(), days = getDayList(c);
    if (c.selectedDay < days.length - 1) { c.selectedDay++; saveStore(); syncAllUI(); }
  });

  // Guidance Modal
  document.getElementById("btnHelpModal").addEventListener("click", openHelpModal);
  document.getElementById("btnCloseHelp").addEventListener("click", closeHelpModal);
  document.getElementById("helpModal").addEventListener("click", (e) => {
    if (e.target.id === "helpModal") closeHelpModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeHelpModal();
  });


  // Real-time LIVE clock in top header
  function updateLiveClock() {
    const dateEl = document.getElementById("liveClockDate");
    const timeEl = document.getElementById("liveClockTime");
    if (!timeEl) return;
    const now = thaiNowParts();
    const dd = now.day;
    const mm = TH_MONTHS_SHORT[now.month - 1];
    const yy = String((now.year + 543) % 100).padStart(2, "0");
    const hh = now.hour;
    const mi = now.minute;
    const ss = now.second;
    if (dateEl) dateEl.textContent = `${dd} ${mm} ${yy}`;
    timeEl.textContent = `${hh}:${mi}:${ss} น.`;
  }
  updateLiveClock();
  setInterval(updateLiveClock, 1000);

  // Unified Hamburger Toggle (Desktop collapse/expand, Mobile drawer open)
  const SIDEBAR_COLLAPSE_KEY = "pattani_doh_sidebar_collapsed_v1";
  try {
    if (localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === "1") document.body.classList.add("sidebar-collapsed");
  } catch (e) {}
  document.getElementById("btnMobileMenu").addEventListener("click", () => {
    if (window.innerWidth >= 1024) {
      const collapsed = document.body.classList.toggle("sidebar-collapsed");
      try { localStorage.setItem(SIDEBAR_COLLAPSE_KEY, collapsed ? "1" : "0"); } catch (e) {}
    } else {
      document.getElementById("sidebar").classList.add("open");
      document.getElementById("mobileOverlay").classList.remove("hidden");
    }
  });
  document.getElementById("mobileOverlay").addEventListener("click", () => {
    document.getElementById("sidebar").classList.remove("open");
    document.getElementById("mobileOverlay").classList.add("hidden");
  });

  // Accident input rows (Desktop table + Mobile grouped cards synced together)
  const tbody = document.getElementById("accidentInputBody");
  const mbody = document.getElementById("accidentInputBodyMobile");
  tbody.innerHTML = UNITS.map((u, idx) => `
    <tr class="hover:bg-white/45 transition-colors">
      <td class="px-5 py-2.5 font-medium text-obsidian-900">${u}</td>
      <td class="px-2 py-2"><input data-ui="${idx}" data-field="event" type="number" inputmode="numeric" min="0" placeholder="-" class="input-field input-field-compact w-full px-2.5 text-sm text-right font-num" /></td>
      <td class="px-2 py-2"><input data-ui="${idx}" data-field="dead" type="number" inputmode="numeric" min="0" placeholder="-" class="input-field input-field-compact w-full px-2.5 text-sm text-right font-num" /></td>
      <td class="px-2 py-2"><input data-ui="${idx}" data-field="hurt" type="number" inputmode="numeric" min="0" placeholder="-" class="input-field input-field-compact w-full px-2.5 text-sm text-right font-num" /></td>
    </tr>
  `).join("");
  mbody.innerHTML = UNITS.map((u, idx) => `
    <div class="rounded-2xl bg-white/55 hover:bg-white/75 border border-obsidian-900/[0.07] p-3 transition-colors space-y-2.5">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2 min-w-0">
          <span class="w-1.5 h-1.5 rounded-full bg-slate-400 shrink-0" data-unit-dot="${idx}"></span>
          <span class="text-[13px] font-semibold text-obsidian-900 truncate">${u}</span>
        </div>
        <span data-unit-total="${idx}" class="text-[10.5px] font-semibold font-num px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200/80 shrink-0">0 ครั้ง</span>
      </div>
      <div class="grid grid-cols-3 gap-2">
        <label class="block">
          <span class="block text-[10.5px] font-semibold text-orange-700/90 text-center mb-1">อุบัติเหตุ</span>
          <input data-ui="${idx}" data-field="event" type="number" inputmode="numeric" min="0" placeholder="-" class="input-field input-field-compact w-full min-h-[42px] px-2 text-[14px] font-semibold text-center font-num" />
        </label>
        <label class="block">
          <span class="block text-[10.5px] font-semibold text-rose-700/90 text-center mb-1">เสียชีวิต</span>
          <input data-ui="${idx}" data-field="dead" type="number" inputmode="numeric" min="0" placeholder="-" class="input-field input-field-compact w-full min-h-[42px] px-2 text-[14px] font-semibold text-center font-num" />
        </label>
        <label class="block">
          <span class="block text-[10.5px] font-semibold text-blue-700/90 text-center mb-1">บาดเจ็บ</span>
          <input data-ui="${idx}" data-field="hurt" type="number" inputmode="numeric" min="0" placeholder="-" class="input-field input-field-compact w-full min-h-[42px] px-2 text-[14px] font-semibold text-center font-num" />
        </label>
      </div>
    </div>
  `).join("");
  document.querySelectorAll("#accidentInputBody input, #accidentInputBodyMobile input").forEach(inp => {
    inp.addEventListener("input", (e) => {
      const val = sanitizeIntInput(e.target);
      const ui = Number(e.target.dataset.ui);
      const field = e.target.dataset.field;
      const c = getActiveCampaign();
      const days = getDayList(c);
      const iso = days[c.selectedDay].iso;
      const rec = ensureRecord(c, iso);
      rec.acc[ui][field] = val;
      // Mirror value between mobile & desktop inputs
      document.querySelectorAll(`#accidentInputBody input[data-ui="${ui}"][data-field="${field}"], #accidentInputBodyMobile input[data-ui="${ui}"][data-field="${field}"]`).forEach(other => {
        if (other !== e.target) other.value = val;
      });
      if (val !== "" && Number(val) > 0 && rec.confirmedEmpty) {
        rec.confirmedEmpty = false;
        syncConfirmEmptyBtn(rec);
      }
      rec.updatedAt = new Date().toISOString();
      saveStore();
      enqueueDaySync(campaignKey(store.activeFestival, store.activeYearBE), iso, rec);
      validateAccidentRows(rec);
      const daily = computeDayTotals(c, iso);
      document.getElementById("entryDayAccTotalBadge").textContent = `รวม ${daily.event} ครั้ง`;
      renderDayPills("entryDayPills", c, days);
    });
  });

  // Service inputs
  [["svcCenterUser", "centerUser"], ["svcRestCount", "restCount"], ["svcRestUser", "restUser"], ["svcAllCount", "allCount"], ["svcAllUser", "allUser"], ["svcToiletUser", "toiletUser"], ["svcTruckHelp", "truckHelp"]]
    .forEach(([id, key]) => {
      document.getElementById(id).addEventListener("input", (e) => {
        const val = key === "note" ? e.target.value : sanitizeIntInput(e.target);
        const c = getActiveCampaign();
        const days = getDayList(c);
        const iso = days[c.selectedDay].iso;
        const rec = ensureRecord(c, iso);
        rec.svc[key] = val;
        if (key !== "note" && val !== "" && Number(val) > 0 && rec.confirmedEmpty) {
          rec.confirmedEmpty = false;
          syncConfirmEmptyBtn(rec);
        }
        rec.updatedAt = new Date().toISOString();
        saveStore();
        enqueueDaySync(campaignKey(store.activeFestival, store.activeYearBE), iso, rec);
        renderDayPills("entryDayPills", c, days);
      });
    });

  // Festival / Year sync (header + settings)
  const onFestivalChange = (val) => { store.activeFestival = val; saveStore(); syncAllUI(); if(isApiEnabled()){renderRemoteHoldV2();pullRemoteState();} showToast(`สลับไปรอบ ${store.activeFestival} ปี ${store.activeYearBE}`); };
  const onYearChange = (val) => { store.activeYearBE = Number(val); saveStore(); syncAllUI(); if(isApiEnabled()){renderRemoteHoldV2();pullRemoteState();} showToast(`สลับไปรอบ ${store.activeFestival} ปี ${store.activeYearBE}`); };
  document.getElementById("festivalSelect").addEventListener("change", e => onFestivalChange(e.target.value));
  document.getElementById("quickCampaignSelect").addEventListener("change", e => onFestivalChange(e.target.value));
  document.getElementById("yearSelect").addEventListener("change", e => onYearChange(e.target.value));
  document.getElementById("quickYearSelect").addEventListener("change", e => onYearChange(e.target.value));

  // Dates
  document.getElementById("startDateInput").addEventListener("change", (e) => {
    if (!e.target.value) return;
    const c = getActiveCampaign(); c.startDate = e.target.value;
    if (parseIsoDate(c.endDate) < parseIsoDate(c.startDate)) c.endDate = c.startDate;
    enqueueConfigSync(); syncAllUI();
  });
  document.getElementById("endDateInput").addEventListener("change", (e) => {
    if (!e.target.value) return;
    const c = getActiveCampaign();
    if (parseIsoDate(e.target.value) < parseIsoDate(c.startDate)) { showToast("วันที่สิ้นสุดต้องไม่น้อยกว่าวันที่เริ่มต้น"); e.target.value = c.endDate; return; }
    const diff = Math.round((parseIsoDate(e.target.value) - parseIsoDate(c.startDate)) / 86400000) + 1;
    if (diff > MAX_DAYS) {
      showToast(`รองรับช่วงรายงานสูงสุด ${MAX_DAYS} วัน`);
      const clamped = parseIsoDate(c.startDate); clamped.setUTCDate(clamped.getUTCDate() + MAX_DAYS - 1); c.endDate = toIsoDate(clamped);
    } else { c.endDate = e.target.value; }
    enqueueConfigSync(); syncAllUI();
  });
  document.getElementById("btnApplyDefaultDates").addEventListener("click", () => {
    const c = getActiveCampaign(), def = getDefaultDates(store.activeFestival, store.activeYearBE);
    c.startDate = def.start; c.endDate = def.end; c.selectedDay = 0;
    enqueueConfigSync(); syncAllUI(); showToast(`ใช้ช่วงวันมาตรฐานแล้ว`);
  });

  // Baseline
  [["baseStaff", "staff"], ["baseCenter", "center"], ["baseToilet", "toilet"], ["baseTruck", "truck"]]
    .forEach(([id, key]) => {
      document.getElementById(id).addEventListener("input", (e) => {
        const c = getActiveCampaign();
        c.base[key] = e.target.value === "" ? 0 : Math.max(0, Number(e.target.value));
        enqueueConfigSync();
      });
    });

  // Confirm Empty Day (Mark as Zero / Complete Day)
  document.getElementById("btnConfirmEmptyDay").addEventListener("click", () => {
    const c = getActiveCampaign(), days = getDayList(c), d = days[c.selectedDay];
    const rec = ensureRecord(c, d.iso);
    rec.confirmedEmpty = !rec.confirmedEmpty;
    rec.updatedAt = new Date().toISOString();
    saveStore();
    enqueueDaySync(campaignKey(store.activeFestival, store.activeYearBE), d.iso, rec);
    syncAllUI();
    showToast(rec.confirmedEmpty ? `ยืนยัน ${d.label} (${d.short}) ไม่มีข้อมูลแล้ว` : `ยกเลิกการยืนยัน ${d.label}`);
  });

  // Confirm Modal buttons
  document.getElementById("btnConfirmCancel").addEventListener("click", closeConfirmModal);
  document.getElementById("btnConfirmOk").addEventListener("click", () => {
    const fn = _confirmCallback;
    closeConfirmModal();
    if (typeof fn === "function") fn();
  });
  document.getElementById("confirmModal").addEventListener("click", (e) => {
    if (e.target.id === "confirmModal") closeConfirmModal();
  });

  // Clear / Reset (protected by Glass Confirm Modal)
  document.getElementById("btnClearDay").addEventListener("click", () => {
    const c = getActiveCampaign(), days = getDayList(c), d = days[c.selectedDay];
    openConfirmModal("ล้างข้อมูลประจำวัน", `ต้องการล้างตัวเลขและยกเลิกสถานะยืนยันของ ${d.label} (${d.short}) ใช่หรือไม่?`, "ล้างข้อมูล", () => {
      c.records[d.iso] = { ...emptyDay(), updatedAt: new Date().toISOString() };
      saveStore();
      enqueueDaySync(campaignKey(store.activeFestival, store.activeYearBE), d.iso, c.records[d.iso]);
      syncAllUI();
      showToast(`ล้างข้อมูล ${d.label} แล้ว`);
    });
  });
  document.getElementById("btnResetAll").addEventListener("click", () => {
    if(isApiEnabled()){showToast("ยังไม่เปิดล้างข้อมูลออนไลน์ กรุณารอตรวจสอบรายการ");return;}
    openConfirmModal("รีเซ็ตข้อมูลรอบเทศกาล", `ต้องการล้างข้อมูลทั้งหมดของ${store.activeFestival} ปี ${store.activeYearBE} ใช่หรือไม่?`, "รีเซ็ตทั้งหมด", () => {
      store.campaigns[campaignKey(store.activeFestival, store.activeYearBE)] = createEmptyCampaign(store.activeFestival, store.activeYearBE);
      enqueueCampaignReset(campaignKey(store.activeFestival, store.activeYearBE));
      enqueueConfigSync();
      syncAllUI();
      showToast(`รีเซ็ตข้อมูลรอบนี้แล้ว`);
    });
  });

  // JSON Backup / Restore
  document.getElementById("btnBackupJson").addEventListener("click", backupJsonFile);
  document.getElementById("inputRestoreJson").addEventListener("change", (e) => {
    restoreJsonFile(e.target.files[0]);
    e.target.value = "";
  });

  // Exports (with busy lock & spinner)
  document.getElementById("btnExportExcel").addEventListener("click", () => runWithExportLock("btnExportExcel", exportExcel));
  document.getElementById("btnExportPdf").addEventListener("click", () => runWithExportLock("btnExportPdf", exportPdf));
  document.getElementById("btnExportJpg").addEventListener("click", () => runWithExportLock("btnExportJpg", exportJpg));

  // System Appearance / Branding / 4-Theme Listeners
  document.getElementById("setSystemTitle").addEventListener("input", (e) => {
    brand.systemTitle = e.target.value;
    saveBrand(); applyBrandUI();
  });
  document.getElementById("setAgencyName").addEventListener("input", (e) => {
    brand.agencyName = e.target.value;
    saveBrand(); applyBrandUI();
  });
  const autoToggleEl = document.getElementById("toggleAutoFestivalTheme");
  if (autoToggleEl) {
    autoToggleEl.addEventListener("change", (e) => {
      brand.autoFestivalTheme = e.target.checked;
      saveBrand(); applyBrandUI();
      showToast(brand.autoFestivalTheme ? "เปิดเปลี่ยนสีตามเทศกาลแล้ว" : "ใช้ธีมสีที่เลือกเองแล้ว");
    });
  }
  document.querySelectorAll("[data-theme-choice]").forEach(btn => {
    btn.addEventListener("click", () => {
      brand.theme = btn.dataset.themeChoice;
      brand.autoFestivalTheme = false;
      saveBrand(); applyBrandUI(); updateProgressBadges(getActiveCampaign(), getDayList(getActiveCampaign()));
      showToast(`เปลี่ยนธีมเป็น ${btn.textContent.trim()} แล้ว`);
    });
  });
  document.getElementById("inputLogoUpload").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { showToast("ขนาดโลโก้ไม่ควรเกิน 2 MB"); return; }
    const reader = new FileReader();
    reader.onload = () => {
      brand.logoDataUri = String(reader.result);
      saveBrand(); applyBrandUI();
      enqueueLogoSync(file.name);
      showToast("อัปเดตโลโก้เรียบร้อยแล้ว");
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  });
  document.getElementById("btnResetLogo").addEventListener("click", () => {
    brand.logoDataUri = "";
    saveBrand(); applyBrandUI();
    enqueueLogoSync();
    showToast("ลบโลโก้แล้ว");
  });
  document.getElementById("btnResetBrandDefaults").addEventListener("click", () => {
    openConfirmModal("คืนค่าเริ่มต้นธีมและโลโก้", "ต้องการคืนค่าชื่อระบบ ชื่อหน่วยงาน โลโก้ และธีมสีเป็นค่าเริ่มต้นใช่หรือไม่?", "คืนค่าเริ่มต้น", () => {
      brand = { ...DEFAULT_BRAND };
      saveBrand(); applyBrandUI();
      enqueueLogoSync();
      showToast("คืนค่าเริ่มต้นเรียบร้อย");
    });
  });

  applyBrandUI();
  syncAllUI();
  preloadAssetsAndFont();
  startSync();
}

initApp();
