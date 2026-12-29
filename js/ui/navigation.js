
function showToast(msg) {
  const el = document.getElementById("toast");
  document.getElementById("toastMsg").textContent = msg;
  el.classList.add("show");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}

// Navigation
const PAGE_META = {
  dashboard: ["ภาพรวม KPI", ""],
  entry: ["บันทึกข้อมูลรายวัน", ""],
  export: ["รายงานและส่งออก", ""],
  settings: ["ตั้งค่าระบบ", ""]
};

function switchPage(page) {
  const changed = currentPage !== page;
  currentPage = page;
  ["dashboard", "entry", "export", "settings"].forEach(p => {
    document.getElementById(`page-${p}`).classList.toggle("hidden", p !== page);
  });
  document.querySelectorAll(".nav-item, .bottom-nav-item").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.page === page);
    if(btn.classList.contains("bottom-nav-item")){if(btn.dataset.page===page)btn.setAttribute("aria-current","page");else btn.removeAttribute("aria-current");}
  });
  document.getElementById("pageTitle").textContent = PAGE_META[page][0];
  const activeSec = document.getElementById(`page-${page}`);
  activeSec.classList.remove("page-enter");
  if (changed && !document.getElementById("helpModal")?.classList.contains("open")) {
    void activeSec.offsetWidth;
    activeSec.classList.add("page-enter");
    playPageWave();
  }
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("mobileOverlay").classList.add("hidden");
  if(changed)window.scrollTo({top:0,behavior:"instant"});

  syncAllUI();
}

function playPageWave() {
  document.getElementById("pageWaveOverlay")?.remove();
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const wave=document.createElement("div");
  wave.id="pageWaveOverlay";wave.setAttribute("aria-hidden","true");
  const header=document.querySelector("header.glass-header");
  if(header)wave.style.setProperty("--page-wave-top",Math.max(0,Math.round(header.getBoundingClientRect().bottom))+"px");
  document.body.appendChild(wave);
  wave.addEventListener("animationend",()=>wave.remove(),{once:true});
  setTimeout(()=>wave.remove(),950);
}

// Guided tour: targets existing page controls; never clicks or changes data.
const HELP_TOUR_STEPS = [
  { page: "dashboard", target: "#quickCampaignContext", title: "เลือกเทศกาลและปี", text: "เลือกเทศกาลและปี พ.ศ. จากแถบด้านบนก่อนใช้งาน ข้อมูลทุกหน้าจะแสดงตามรอบเดียวกัน" },
  { page: "dashboard", target: "#heroRingPct", title: "ดูความคืบหน้า", text: "วงกลมแสดงสัดส่วนวันที่ยืนยันแล้ว ภาพรวมและกราฟสรุปข้อมูลตามรอบที่เลือก" },
  { page: "entry", target: "#entryDayPills", title: "เลือกวันที่บันทึก", text: "แตะวันที่ที่ต้องการ วงกลมสีเขียวพร้อมเครื่องหมายถูกคือวันที่ยืนยันแล้ว ขอบวงกลมสีเด่นคือวันที่เลือกอยู่" },
  { page: "entry", target: "#entrySectionsNavV6", title: "เลือกหมวดข้อมูล", text: "เลือกการให้บริการประชาชนหรือเลื่อนเลือกหมวดทางหลวง จากนั้นกรอกข้อมูลของวันที่เลือก ชื่อช่องจะลอยขึ้นขณะกรอกหรือเมื่อมีค่าแล้ว" },
  { page: "entry", target: "#btnConfirmEmptyDay", title: "ยืนยันข้อมูลประจำวัน", text: "กรอกแล้วกดยืนยันข้อมูล หรือยืนยันไม่มีข้อมูล หากแก้ไขให้กดยืนยันการแก้ไข วงแหวนจะแสดงขณะส่ง หากออฟไลน์ให้เก็บร่างไว้แล้วกดยืนยันเมื่อออนไลน์" },
  { page: "entry", target: "#btnClearDay", title: "ล้างข้อมูลวันนี้", text: "ใช้เฉพาะเมื่อต้องการล้างข้อมูลของวันที่เลือกและยกเลิกสถานะยืนยัน ไม่จำเป็นต้องกดในงานปกติ" },
  { page: "export", target: "#exportFormatV5", title: "เลือกรูปแบบรายงาน", text: "เมื่อยืนยันสำเร็จ ระบบพามาหน้าส่งออกของวันนั้นอัตโนมัติ เลือกรูปแบบ JPG (ค่าเริ่มต้น), PDF หรือ Excel ได้" },
  { page: "export", target: "#btnDownloadReportV5", title: "ดาวน์โหลดรายงาน", text: "ระบบสร้างตัวอย่างรายงานหลังยืนยันสำเร็จ กดดาวน์โหลดเมื่อตรวจตัวอย่างแล้ว หากแก้ข้อมูลให้ยืนยันใหม่เพื่อสร้างตัวอย่างล่าสุด" },
  { page: "settings", target: "#quickCampaignContext", title: "เลือกรอบที่จะตั้งค่า", text: "เลือกเทศกาลและปี พ.ศ. ที่ต้องการตั้งค่าให้ถูกต้องก่อนแก้ไขช่วงวันและข้อมูลพื้นฐาน" },
  { page: "settings", target: "#festivalDateRangeContext", title: "กำหนดช่วงเทศกาล", text: "กำหนดวันเริ่มและสิ้นสุดรอบเทศกาล รวมทั้งกำลังพลและทรัพยากรตั้งต้น ระบบใช้เวลาไทย" },
  { page: "settings", target: "#setAgencyName", title: "ตั้งค่าชื่อและธีม", text: "ชื่อหน่วยงานใช้ในรายงาน แนบโลโก้ และเลือกธีมเทศกาลหรือปิดสวิตช์เพื่อใช้ธีมสีพื้นฐานได้" }
];
let helpTourState = null;

function helpTourElement(id) { return document.getElementById(id); }
function helpTourPlace() {
  if (!helpTourState) return;
  const panel = helpTourElement("helpTourPanel");
  const spot = helpTourElement("helpTourSpotlight");
  const target = document.querySelector(HELP_TOUR_STEPS[helpTourState.index].target);
  const w = document.documentElement.clientWidth, h = window.innerHeight;
  const margin = 12, pad = 6;
  const r = target?.getBoundingClientRect();
  const visible = r && r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < h && r.right > 0 && r.left < w;
  const pw = panel.offsetWidth, ph = panel.offsetHeight;
  if (!visible) {
    Object.assign(spot.style, { left: "0px", top: "0px", width: "0px", height: "0px" });
    panel.style.left = Math.max(margin, (w - pw) / 2) + "px";
    panel.style.top = Math.max(margin, (h - ph) / 2) + "px";
    return;
  }
  const left = Math.max(margin, r.left - pad), top = Math.max(margin, r.top - pad);
  const right = Math.min(w - margin, r.right + pad), bottom = Math.min(h - margin, r.bottom + pad);
  Object.assign(spot.style, { left: left + "px", top: top + "px", width: Math.max(0, right - left) + "px", height: Math.max(0, bottom - top) + "px" });
  panel.style.left = Math.max(margin, Math.min(w - margin - pw, (left + right - pw) / 2)) + "px";
  const below = bottom + margin, above = top - margin - ph;
  panel.style.top = (below + ph <= h - margin ? below : above >= margin ? above : Math.max(margin, Math.min(h - margin - ph, below))) + "px";
}
function showHelpTourStep(index) {
  if (!helpTourState) return;
  const step = HELP_TOUR_STEPS[index];
  if (!step) return;
  helpTourState.index = index;
  if (currentPage !== step.page) switchPage(step.page);
  const target = document.querySelector(step.target);
  if (target) target.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
  helpTourElement("helpTourCount").textContent = `ขั้นตอน ${index + 1} / ${HELP_TOUR_STEPS.length}`;
  helpTourElement("helpModalTitle").textContent = step.title;
  helpTourElement("helpTourText").textContent = step.text;
  const progress = helpTourElement("helpTourProgress");
  progress.max = HELP_TOUR_STEPS.length;
  progress.value = index + 1;
  helpTourElement("helpTourPrev").disabled = index === 0;
  helpTourElement("helpTourNext").textContent = index === HELP_TOUR_STEPS.length - 1 ? "เสร็จสิ้น" : "ถัดไป";
  helpTourElement("helpModalTitle").focus({ preventScroll: true });
  helpTourPlace();
  requestAnimationFrame(helpTourPlace);
  setTimeout(helpTourPlace, 350);
}
function helpTourKeyboard(event) {
  if (!helpTourState || event.key !== "Tab") return;
  const buttons = [...helpTourElement("helpTourPanel").querySelectorAll("button:not(:disabled)")];
  const first = buttons[0], last = buttons[buttons.length - 1], active = document.activeElement;
  if (event.shiftKey && (active === first || !buttons.includes(active))) { event.preventDefault(); last?.focus(); }
  else if (!event.shiftKey && active === last) { event.preventDefault(); first?.focus(); }
}
function openHelpModal() {
  if (helpTourState) return;
  const modal = helpTourElement("helpModal");
  const siblings = [...document.body.children].filter(el => el !== modal && !["SCRIPT", "STYLE", "LINK"].includes(el.tagName));
  helpTourState = { index: 0, page: currentPage, scroll: window.scrollY, focus: document.activeElement, overflow: document.body.style.overflow, siblings: siblings.map(el => [el, el.inert]) };
  for (const el of siblings) el.inert = true;
  modal.hidden = false;
  modal.classList.add("open");
  document.body.style.overflow = "hidden";
  helpTourElement("helpTourSkip").onclick = closeHelpModal;
  helpTourElement("helpTourPrev").onclick = () => showHelpTourStep(helpTourState.index - 1);
  helpTourElement("helpTourNext").onclick = () => helpTourState.index === HELP_TOUR_STEPS.length - 1 ? closeHelpModal() : showHelpTourStep(helpTourState.index + 1);
  window.addEventListener("resize", helpTourPlace);
  window.addEventListener("scroll", helpTourPlace, { passive: true });
  document.addEventListener("keydown", helpTourKeyboard);
  showHelpTourStep(0);
}
function closeHelpModal() {
  if (!helpTourState) return;
  const saved = helpTourState;
  helpTourState = null;
  const modal = helpTourElement("helpModal");
  modal.classList.remove("open");
  modal.hidden = true;
  window.removeEventListener("resize", helpTourPlace);
  window.removeEventListener("scroll", helpTourPlace);
  document.removeEventListener("keydown", helpTourKeyboard);
  for (const [el, wasInert] of saved.siblings) el.inert = wasInert;
  document.body.style.overflow = saved.overflow;
  if (currentPage !== saved.page) switchPage(saved.page);
  window.scrollTo({ top: saved.scroll, behavior: "instant" });
  if (saved.focus?.isConnected) saved.focus.focus({ preventScroll: true });
}

// Progress Badge updater
function updateProgressBadges(c, days) {
  const doneCount = days.filter(d => hasDayData(c, d.iso)).length;
  const total = days.length;
  const isAll = doneCount === total && total > 0;
  const txt = isAll ? `ครบ ${doneCount}/${total} วัน` : `${doneCount} / ${total} วัน`;
  const clsDone = "shrink-0 text-[11px] font-semibold font-num px-3 py-1 rounded-full bg-emerald-600 text-white shadow-sm border border-emerald-400/50";
  const clsProg = "shrink-0 text-[11px] font-semibold font-num px-3 py-1 rounded-full bg-white/75 border border-obsidian-900/10 text-slate-600 shadow-sm";
  const clsDashDone = "shrink-0 inline-flex items-center justify-center text-[12.5px] sm:text-[13.5px] font-semibold font-num leading-snug px-3.5 pt-2 pb-1.5 rounded-xl bg-emerald-600 text-white shadow-sm border border-emerald-400/50";
  const clsDashProg = "shrink-0 inline-flex items-center justify-center text-[12.5px] sm:text-[13.5px] font-semibold font-num leading-snug px-3.5 pt-2 pb-1.5 rounded-xl bg-white/80 border border-obsidian-900/10 text-slate-700 shadow-sm";
  ["dashProgressBadge", "entryProgressBadge"].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = txt;
    if (id === "dashProgressBadge") el.className = isAll ? clsDashDone : clsDashProg;
    else el.className = isAll ? clsDone : clsProg;
  });
  const ring = document.getElementById("heroRingCircle");
  const pctEl = document.getElementById("heroRingPct");
  const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;
  if (ring) {
    const circ = 2 * Math.PI * 26;
    ring.style.strokeDashoffset = String(circ * (1 - pct / 100));
    const isFestAuto = brand.autoFestivalTheme !== false;
    const themeRing = isFestAuto ? (String(store.activeFestival).includes("สงกรานต์") ? "#FEF08A" : "#FDE047") : ({ minimal: "#94A3B8", obsidian: "#DFC78B", emerald: "#6EE7B7", navy: "#7DD3FC", rose: "#F9A8D4" }[brand.theme] || "#94A3B8"); ring.setAttribute("stroke", isAll ? "#10B981" : themeRing);
  }
  if (pctEl) pctEl.textContent = `${pct}%`;
}

// Interactive Emerald Progress Timeline Renderer
const CHECK_SVG = `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;

function renderDayPills(containerId, c, days) {
  const wrap = document.getElementById(containerId);
  const flags = days.map(d => hasDayData(c, d.iso));
  const renderedCampaignId=activeCampaignIdV3(),selectionKey=JSON.stringify([renderedCampaignId,days.map(d=>d.iso),c.selectedDay]);
  const renderKey=JSON.stringify([selectionKey,flags]);
  if(wrap.dataset.renderKey===renderKey&&wrap.childElementCount===Math.max(0,days.length*2-1)){updateProgressBadges(c,days);return;}
  const selectionChanged=wrap.dataset.selectionKey!==selectionKey;
  wrap.dataset.selectionKey=selectionKey;wrap.dataset.renderKey=renderKey;
  const previousScroll=wrap.scrollLeft;
  wrap.innerHTML = days.map((d, i) => {
    const active = d.idx === c.selectedDay;
    const filled = flags[i];
    const nextFilled = i < days.length - 1 ? flags[i + 1] : false;
    const nodeClass = active
      ? (filled ? "active-done" : "active-empty")
      : (filled ? "done" : "empty");
    const labelColor = active
      ? "text-obsidian-900 font-semibold"
      : (filled ? "text-emerald-700 font-medium" : "text-slate-500");
    const lineHtml = i < days.length - 1
      ? `<div class="tl-line ${filled && nextFilled ? "done" : "empty"}"></div>`
      : "";
    return `
      <div class="tl-node-wrap">
        <button type="button" data-day="${d.idx}" class="tl-btn" aria-label="${d.label} ${d.short}">
          <span class="tl-node ${nodeClass}">${filled ? CHECK_SVG : `<span class="font-num">${i + 1}</span>`}</span>
          <span class="text-[10.5px] leading-tight whitespace-nowrap ${labelColor}">${d.label}</span>
          <span class="text-[9.5px] leading-none whitespace-nowrap text-slate-400 font-num">${d.short}</span>
        </button>
      </div>
      ${lineHtml}
    `;
  }).join("");

  wrap.querySelectorAll("button").forEach(b => {
    b.addEventListener("click", () => {
      if(activeCampaignIdV3()!==renderedCampaignId||wrap.dataset.selectionKey!==selectionKey)return;
      const selected=days[Number(b.dataset.day)]?.iso,live=getActiveCampaign(),index=getDayList(live).findIndex(d=>d.iso===selected);
      if(!selected||index<0){showToast("ไม่พบวันที่เลือกในรอบปัจจุบัน");return;}
      live.selectedDateV3=selected;live.selectedDay=index;saveStore();
      if(containerId==="dashDayPills"&&currentPage==="dashboard")switchPage("entry");else syncAllUI();
    });
  });

  // Scroll only the horizontal strip, never the page or focused form.
  wrap.scrollLeft=previousScroll;
  if(selectionChanged){const activeBtn=wrap.querySelector(`[data-day="${c.selectedDay}"]`);if(activeBtn){const outer=wrap.getBoundingClientRect(),inner=activeBtn.getBoundingClientRect();if(inner.left<outer.left||inner.right>outer.right){const left=wrap.scrollLeft+inner.left-outer.left-(wrap.clientWidth-inner.width)/2;wrap.scrollTo({left:Math.max(0,left),behavior:"smooth"});}}}
  updateProgressBadges(c, days);
}

// Update One-Handed Mobile Prev/Next Buttons
function updatePrevNextButtons(c, days) {
  const prevBtn = document.getElementById("btnPrevDay");
  const nextBtn = document.getElementById("btnNextDay");
  const prevLbl = document.getElementById("btnPrevDayLabel");
  const nextLbl = document.getElementById("btnNextDayLabel");
  const hasPrev = c.selectedDay > 0;
  const hasNext = c.selectedDay < days.length - 1;
  prevBtn.disabled = !hasPrev;
  nextBtn.disabled = !hasNext;
  prevLbl.textContent = hasPrev ? days[c.selectedDay - 1].label : "วันแรก";
  nextLbl.textContent = hasNext ? days[c.selectedDay + 1].label : "วันสุดท้าย";
}
