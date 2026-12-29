// Sync UI across all 4 pages

// Dynamic Cute Festival Accents (New Year vs Songkran)
let _renderedFestivalVibe = "";
function applyFestivalVibe(festivalName) {
  const isSongkran = String(festivalName || "").includes("สงกรานต์");
  const mode = isSongkran ? "songkran" : "newyear";
  const previousMode=document.body.dataset.festival;
  paintThemeShellV16(brand,festivalName);
  if(previousMode!==mode)renderFestivalPalettePicker();
  if (_renderedFestivalVibe === mode) return;
  _renderedFestivalVibe = mode;

  const ambient = document.getElementById("festivalAmbientLayer");
  const heroDecor = document.getElementById("heroFestivalDecor");
  const heroIcon = document.getElementById("heroFestivalIcon");

  if (mode === "newyear") {
    // Gentle golden stars & pastel confetti drifting softly
    if (ambient) {
      const items = [
        { l: 5, s: 13, d: 14, del: 0, c: "#E2CFA8", t: "star" },
        { l: 14, s: 7, d: 17, del: 2, c: "#FBBF24", t: "dot" },
        { l: 24, s: 10, d: 15, del: 4, c: "#F472B6", t: "conf" },
        { l: 36, s: 12, d: 19, del: 1, c: "#93C5FD", t: "star" },
        { l: 48, s: 8, d: 16, del: 6, c: "#FDE68A", t: "dot" },
        { l: 61, s: 14, d: 18, del: 3, c: "#E2CFA8", t: "star" },
        { l: 72, s: 10, d: 15, del: 5, c: "#FCA5A5", t: "conf" },
        { l: 83, s: 11, d: 20, del: 2.5, c: "#C4B5FD", t: "star" },
        { l: 92, s: 8, d: 17, del: 4.5, c: "#FCD34D", t: "dot" },
        { l: 96, s: 12, d: 16, del: 7, c: "#E2CFA8", t: "star" }
      ];
      ambient.innerHTML = items.map(it => {
        const inner = it.t === "star"
          ? `<svg width="${it.s}" height="${it.s}" viewBox="0 0 24 24" fill="${it.c}"><path d="M12 2l2.3 7.2L22 12l-7.7 2.8L12 22l-2.3-7.2L2 12l7.7-2.8L12 2z"/></svg>`
          : it.t === "conf"
          ? `<span style="display:block;width:${it.s}px;height:${Math.round(it.s*0.55)}px;border-radius:3px;background:${it.c};"></span>`
          : `<span style="display:block;width:${it.s}px;height:${it.s}px;border-radius:9999px;background:${it.c};"></span>`;
        return `<div class="fest-particle fest-ny-star" style="left:${it.l}%;top:-24px;animation-duration:${it.d}s;animation-delay:-${it.del}s;">${inner}</div>`;
      }).join("");
    }
    // Subtle firework sparkles inside Hero card
    if (heroDecor) {
      heroDecor.innerHTML = `
        <svg class="hero-fest-twinkle absolute right-5 top-3 w-7 h-7 text-amber-200/75" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.1 7.1L21 12l-6.9 2.9L12 22l-2.1-7.1L3 12l6.9-2.9L12 2z"/></svg>
        <svg class="hero-fest-twinkle absolute right-14 top-10 w-4 h-4 text-rose-200/70" style="animation-delay:0.8s" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.1 7.1L21 12l-6.9 2.9L12 22l-2.1-7.1L3 12l6.9-2.9L12 2z"/></svg>
        <svg class="hero-fest-twinkle absolute left-[44%] top-2.5 w-3.5 h-3.5 text-yellow-200/65" style="animation-delay:1.4s" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.1 7.1L21 12l-6.9 2.9L12 22l-2.1-7.1L3 12l6.9-2.9L12 2z"/></svg>
        <svg class="hero-fest-twinkle absolute left-[38%] bottom-3 w-5 h-5 text-amber-100/55" style="animation-delay:2s" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.1 7.1L21 12l-6.9 2.9L12 22l-2.1-7.1L3 12l6.9-2.9L12 2z"/></svg>
      `;
    }
    if (heroIcon) {
      heroIcon.innerHTML = `<svg class="w-6 h-6 text-amber-300 drop-shadow-sm" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.1 6.7L21 11l-6.9 2.3L12 20l-2.1-6.7L3 11l6.9-2.3L12 2z"/><circle cx="19" cy="5" r="1.4" fill="#FDE68A"/><circle cx="5" cy="18" r="1.1" fill="#FBCFE8"/></svg>`;
    }
    const expDecor = document.getElementById("exportFestivalDecor");
    if (expDecor) {
      expDecor.innerHTML = `
        <svg class="hero-fest-twinkle absolute right-5 top-3 w-6 h-6 text-amber-200/70" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.1 7.1L21 12l-6.9 2.9L12 22l-2.1-7.1L3 12l6.9-2.9L12 2z"/></svg>
        <svg class="hero-fest-twinkle absolute right-14 bottom-3 w-4 h-4 text-rose-200/60" style="animation-delay:1s" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.1 7.1L21 12l-6.9 2.9L12 22l-2.1-7.1L3 12l6.9-2.9L12 2z"/></svg>
      `;
    }
    const sMascot = document.getElementById("sidebarMascotSvg");
    const sTitle = document.getElementById("sidebarMascotTitle");
    const sSub = document.getElementById("sidebarMascotSub");
    if (sMascot) {
      sMascot.innerHTML = `<svg class="w-9 h-9" viewBox="0 0 48 48" fill="none">
        <rect x="9" y="19" width="30" height="22" rx="6" fill="#FEF3C7" stroke="#D97706" stroke-width="2"/>
        <rect x="7" y="14" width="34" height="7" rx="3" fill="#FDE68A" stroke="#D97706" stroke-width="2"/>
        <rect x="21" y="14" width="6" height="27" fill="#F43F5E"/>
        <path d="M24 14C20 8 13 8 14 12.5C14.7 15 21 14 24 14Z" fill="#FB7185" stroke="#BE123C" stroke-width="1.5"/>
        <path d="M24 14C28 8 35 8 34 12.5C33.3 15 27 14 24 14Z" fill="#FB7185" stroke="#BE123C" stroke-width="1.5"/>
        <circle cx="17" cy="29" r="1.8" fill="#1F2937"/>
        <circle cx="31" cy="29" r="1.8" fill="#1F2937"/>
        <path d="M21.5 33.5Q24 36 26.5 33.5" stroke="#1F2937" stroke-width="1.8" stroke-linecap="round"/>
        <circle cx="14" cy="32" r="2" fill="#FDA4AF" opacity="0.7"/>
        <circle cx="34" cy="32" r="2" fill="#FDA4AF" opacity="0.7"/>
      </svg>`;
    }
    if (sTitle) sTitle.textContent = "เทศกาลปีใหม่";
    if (sSub) sSub.textContent = "เดินทางปลอดภัย ไร้อุบัติเหตุ";
  } else {
    // Cute Songkran floating water bubbles & aqua droplets + soft frangipani petals
    if (ambient) {
      const items = [
        { l: 6, s: 14, d: 15, del: 0, c: "#38BDF8", t: "drop" },
        { l: 16, s: 16, d: 18, del: 3, c: "#7DD3FC", t: "bubble" },
        { l: 27, s: 12, d: 14, del: 5, c: "#FDE68A", t: "petal" },
        { l: 38, s: 10, d: 17, del: 1.5, c: "#0EA5E9", t: "drop" },
        { l: 50, s: 18, d: 19, del: 4, c: "#BAE6FD", t: "bubble" },
        { l: 62, s: 13, d: 16, del: 2, c: "#38BDF8", t: "drop" },
        { l: 74, s: 14, d: 15, del: 6, c: "#FBCFE8", t: "petal" },
        { l: 84, s: 15, d: 20, del: 1, c: "#7DD3FC", t: "bubble" },
        { l: 93, s: 11, d: 16, del: 3.5, c: "#0EA5E9", t: "drop" },
        { l: 96, s: 13, d: 18, del: 7, c: "#BAE6FD", t: "bubble" }
      ];
      ambient.innerHTML = items.map(it => {
        const inner = it.t === "drop"
          ? `<svg width="${it.s}" height="${it.s}" viewBox="0 0 24 24" fill="${it.c}" fill-opacity="0.7"><path d="M12 2.5C12 2.5 5 10.2 5 15a7 7 0 0 0 14 0c0-4.8-7-12.5-7-12.5Z"/></svg>`
          : it.t === "petal"
          ? `<svg width="${it.s}" height="${it.s}" viewBox="0 0 24 24" fill="${it.c}" fill-opacity="0.82"><circle cx="12" cy="7.5" r="3.4"/><circle cx="16.3" cy="10.6" r="3.4"/><circle cx="14.6" cy="15.7" r="3.4"/><circle cx="9.4" cy="15.7" r="3.4"/><circle cx="7.7" cy="10.6" r="3.4"/><circle cx="12" cy="12" r="2.2" fill="#F59E0B"/></svg>`
          : `<span style="display:block;width:${it.s}px;height:${it.s}px;border-radius:9999px;border:1.6px solid ${it.c};background:rgba(186,230,253,0.22);"></span>`;
        return `<div class="fest-particle fest-sk-drop" style="left:${it.l}%;bottom:-24px;animation-duration:${it.d}s;animation-delay:-${it.del}s;">${inner}</div>`;
      }).join("");
    }
    // Subtle water splash bubbles & flower inside Hero card
    if (heroDecor) {
      heroDecor.innerHTML = `
        <svg class="hero-fest-twinkle absolute right-5 top-3 w-7 h-7 text-sky-300/75" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5C12 2.5 5 10.2 5 15a7 7 0 0 0 14 0c0-4.8-7-12.5-7-12.5Z"/></svg>
        <svg class="hero-fest-twinkle absolute right-14 top-10 w-4 h-4 text-cyan-200/70" style="animation-delay:0.9s" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5C12 2.5 5 10.2 5 15a7 7 0 0 0 14 0c0-4.8-7-12.5-7-12.5Z"/></svg>
        <svg class="hero-fest-twinkle absolute left-[42%] top-2.5 w-5 h-5 text-pink-200/75" style="animation-delay:1.3s" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="7.5" r="3.2"/><circle cx="16.3" cy="10.6" r="3.2"/><circle cx="14.6" cy="15.7" r="3.2"/><circle cx="9.4" cy="15.7" r="3.2"/><circle cx="7.7" cy="10.6" r="3.2"/><circle cx="12" cy="12" r="2" fill="#FCD34D"/></svg>
        <span class="hero-fest-twinkle absolute left-[38%] bottom-3 w-4 h-4 rounded-full border border-sky-200/60 bg-sky-200/15" style="animation-delay:1.9s"></span>
      `;
    }
    if (heroIcon) {
      heroIcon.innerHTML = `<svg class="w-6 h-6 text-sky-300 drop-shadow-sm" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.6C12 2.6 5.5 10 5.5 14.8a6.5 6.5 0 0 0 13 0C18.5 10 12 2.6 12 2.6Z"/><path d="M9.5 15.2a2.8 2.8 0 0 0 2.5 2.3" fill="none" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" opacity="0.75"/></svg>`;
    }
    const expDecor = document.getElementById("exportFestivalDecor");
    if (expDecor) {
      expDecor.innerHTML = `
        <svg class="hero-fest-twinkle absolute right-5 top-3 w-6 h-6 text-sky-300/75" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5C12 2.5 5 10.2 5 15a7 7 0 0 0 14 0c0-4.8-7-12.5-7-12.5Z"/></svg>
        <svg class="hero-fest-twinkle absolute right-14 bottom-3 w-5 h-5 text-pink-200/75" style="animation-delay:1.1s" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="7.5" r="3.2"/><circle cx="16.3" cy="10.6" r="3.2"/><circle cx="14.6" cy="15.7" r="3.2"/><circle cx="9.4" cy="15.7" r="3.2"/><circle cx="7.7" cy="10.6" r="3.2"/><circle cx="12" cy="12" r="2" fill="#FCD34D"/></svg>
      `;
    }
    const sMascot = document.getElementById("sidebarMascotSvg");
    const sTitle = document.getElementById("sidebarMascotTitle");
    const sSub = document.getElementById("sidebarMascotSub");
    if (sMascot) {
      sMascot.innerHTML = `<svg class="w-9 h-9" viewBox="0 0 48 48" fill="none">
        <path d="M24 6C24 6 10 21.5 10 30.5C10 38.2 16.3 43 24 43C31.7 43 38 38.2 38 30.5C38 21.5 24 6 24 6Z" fill="#BAE6FD" stroke="#0284C7" stroke-width="2"/>
        <path d="M16.5 26C16 23 17.5 19.5 19.5 17" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" opacity="0.8"/>
        <circle cx="19" cy="30" r="1.9" fill="#0C4A6E"/>
        <circle cx="29" cy="30" r="1.9" fill="#0C4A6E"/>
        <path d="M21.5 34.5Q24 37.2 26.5 34.5" stroke="#0C4A6E" stroke-width="1.8" stroke-linecap="round"/>
        <circle cx="15.5" cy="33" r="2.2" fill="#FDA4AF" opacity="0.65"/>
        <circle cx="32.5" cy="33" r="2.2" fill="#FDA4AF" opacity="0.65"/>
        <circle cx="34" cy="14" r="3" fill="#FDE68A" stroke="#F59E0B" stroke-width="1.2"/>
        <circle cx="34" cy="14" r="1.2" fill="#F59E0B"/>
      </svg>`;
    }
    if (sTitle) sTitle.textContent = "เทศกาลสงกรานต์";
    if (sSub) sSub.textContent = "ขับขี่มีวินัย น้ำใจบนถนน";
  }
}
