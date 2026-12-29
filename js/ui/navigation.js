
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
  currentPage = page;
  ["dashboard", "entry", "export", "settings"].forEach(p => {
    document.getElementById(`page-${p}`).classList.toggle("hidden", p !== page);
  });
  document.querySelectorAll(".nav-item, .bottom-nav-item").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.page === page);
  });
  document.getElementById("pageTitle").textContent = PAGE_META[page][0];
  const activeSec = document.getElementById(`page-${page}`);
  activeSec.classList.remove("page-enter");
  void activeSec.offsetWidth;
  activeSec.classList.add("page-enter");
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("mobileOverlay").classList.add("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });

  syncAllUI();
}

// Guidance Modal
function openHelpModal() {
  document.getElementById("helpModal").classList.add("open");
  document.body.style.overflow = "hidden";
}
function closeHelpModal() {
  document.getElementById("helpModal").classList.remove("open");
  document.body.style.overflow = "";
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
