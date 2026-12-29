function syncAllUI(){
 applyFestivalVibe(store.activeFestival);
 const c=getActiveCampaign(),days=getDayList(c);if(c.selectedDay>=days.length)c.selectedDay=Math.max(0,days.length-1);if(c.selectedDay<0)c.selectedDay=0;
 const selectedDate=days.findIndex(d=>d.iso===c.selectedDateV3);if(selectedDate>=0)c.selectedDay=selectedDate;
 const dayInfo=days[c.selectedDay];
 document.getElementById("quickCampaignSelect").value=store.activeFestival;document.getElementById("quickYearSelect").value=String(store.activeYearBE);
 if(currentPage==="settings"){
  document.getElementById("startDateInput").value=c.startDate;document.getElementById("endDateInput").value=c.endDate;
  document.getElementById("totalDaysBadge").textContent=days.length?"รวม "+days.length+" วัน":"—";
  for(const [id,k] of [["baseStaff","staff"],["baseCenter","center"],["baseToilet","toilet"],["baseTruck","truck"]])document.getElementById(id).value=c.base[k];
  const configBlocked=isApiEnabled()&&recoveryBlockedV3(activeCampaignIdV3());
  for(const id of ["startDateInput","endDateInput","baseStaff","baseCenter","baseToilet","baseTruck","btnApplyDefaultDates"])document.getElementById(id).disabled=configBlocked;
 }else if(currentPage==="entry"){
  const canNavigate=!!dayInfo&&(!isApiEnabled()||_scopeStatusV2.get(activeCampaignIdV3())?.verified===true);
  const canEdit=canNavigate&&(!isApiEnabled()||!recoveryBlockedV3(activeCampaignIdV3(),dayInfo.iso));
  for(const el of document.querySelectorAll("#accidentInputBody input,#accidentInputBodyMobile input,#page-entry input"))el.disabled=!canEdit;
  for(const id of ["btnConfirmEmptyDay","btnClearDay"])document.getElementById(id).disabled=!canEdit;
  for(const id of ["btnPrevDay","btnNextDay"])document.getElementById(id).disabled=!canNavigate;
  const dayBadge=document.getElementById("entryDayIndexBadge"),dayBadgeWrap=document.getElementById("entryDayIndexBadgeWrap");
  dayBadge.textContent=dayInfo?.label||"";dayBadgeWrap.hidden=!dayInfo;
  if(!dayInfo){document.getElementById("entryDateHeading").textContent="ยังไม่ได้กำหนดช่วงวัน";document.getElementById("entryDayPills").textContent="";document.getElementById("entryDayAccTotalBadge").textContent="—";document.getElementById("entryProgressBadge").textContent="—";for(const el of document.querySelectorAll("#accidentInputBody input,#accidentInputBodyMobile input,#page-entry input"))el.value="";validateAccidentRows(emptyDay());refreshDailyConfirmV4();}
  else{
   document.getElementById("entryDateHeading").textContent=dayInfo.full;renderDayPills("entryDayPills",c,days);updatePrevNextButtons(c,days);
   const curRec=c.records[dayInfo.iso]||emptyDay();syncConfirmEmptyBtn(curRec);
   for(const [id,k] of [["svcCenterUser","centerUser"],["svcRestCount","restCount"],["svcRestUser","restUser"],["svcAllCount","allCount"],["svcAllUser","allUser"],["svcToiletUser","toiletUser"],["svcTruckHelp","truckHelp"]])document.getElementById(id).value=curRec.svc[k];
   document.getElementById("entryDayAccTotalBadge").textContent="รวม "+metricStatV3(c,[dayInfo],"event").sum.toLocaleString("en-US")+" ครั้ง";
   document.querySelectorAll("#accidentInputBody input, #accidentInputBodyMobile input").forEach(inp=>{inp.value=curRec.acc[Number(inp.dataset.ui)][inp.dataset.field];});validateAccidentRows(curRec);
  }
 }else if(currentPage==="dashboard"){renderDashboard();}
 renderRemoteHoldV2();
 if(currentPage==="settings")renderThaiDateControlsV19();
 syncDailySaveProgressV12();
}

const FESTIVAL_PALETTES = {
  newyear: [
    { id: "ny_coral", label: "Coral Glow", sub: "ส้มคอรัล-ทองอบอุ่น", c1: "#B83B5E", c2: "#F59E0B", bar: "rgba(245, 158, 11, 0.90)", line: "#E11D48" },
    { id: "ny_candy", label: "Candy Party", sub: "ม่วงพลัม-ชมพูพาสเทล", c1: "#6D28D9", c2: "#EC4899", bar: "rgba(168, 85, 247, 0.88)", line: "#DB2777" },
    { id: "ny_gold", label: "Golden Cream", sub: "ครีมวานิลลา-ทองสดใส", c1: "#92400E", c2: "#FBBF24", bar: "rgba(217, 119, 6, 0.88)", line: "#B45309" }
  ],
  songkran: [
    { id: "sk_aqua", label: "Splash Aqua", sub: "ฟ้าทะเล-เขียวมิ้นต์", c1: "#0284C7", c2: "#14B8A6", bar: "rgba(14, 165, 233, 0.88)", line: "#0D9488" },
    { id: "sk_mint", label: "Lagoon Mint", sub: "เขียวมิ้นต์-ฟ้าใส", c1: "#0F766E", c2: "#34D399", bar: "rgba(16, 185, 129, 0.88)", line: "#0F766E" },
    { id: "sk_sunset", label: "Sunset Pool", sub: "ฟ้าคราม-ชมพูซันเซ็ต", c1: "#1D4ED8", c2: "#EC4899", bar: "rgba(59, 130, 246, 0.88)", line: "#DB2777" }
  ]
};
function getActiveFestivalPaletteObj() {
  const isSk = String(store.activeFestival || "").includes("สงกรานต์");
  const mode = isSk ? "songkran" : "newyear";
  const list = FESTIVAL_PALETTES[mode];
  const chosenId = isSk ? (brand.skPalette || "sk_aqua") : (brand.nyPalette || "ny_coral");
  return list.find(p => p.id === chosenId) || list[0];
}
function renderFestivalPalettePicker() {
  const isSk = String(store.activeFestival || "").includes("สงกรานต์");
  const mode = isSk ? "songkran" : "newyear";
  const list = FESTIVAL_PALETTES[mode];
  const activeObj = getActiveFestivalPaletteObj();
  const autoFest = brand.autoFestivalTheme !== false;
  const box = document.getElementById("festivalPaletteBox");
  const lbl = document.getElementById("festivalPaletteLabel");
  const grid = document.getElementById("festivalPaletteGrid");
  const manual = document.getElementById("manualPaletteBox");
  if (box) box.hidden = !autoFest;
  if (manual) manual.hidden = autoFest;
  if (lbl) lbl.textContent = isSk ? "ชุดสีประจำเทศกาลสงกรานต์ (เลือกได้ 3 ชุด)" : "ชุดสีประจำเทศกาลปีใหม่ (เลือกได้ 3 ชุด)";
  if (!autoFest) return;
  if (grid) {
    grid.innerHTML = list.map(p => `
      <button type="button" data-fest-pal="${p.id}" aria-pressed="${p.id === activeObj.id}" class="theme-swatch ${p.id === activeObj.id ? "active" : ""} flex items-center gap-2.5 p-2 rounded-xl bg-white/85 border-2 border-obsidian-900/10 text-left">
        <span class="w-7 h-7 rounded-lg shrink-0 shadow-sm" style="background:linear-gradient(135deg, ${p.c1} 0%, ${p.c2} 100%);"></span>
        <span class="min-w-0">
          <span class="block text-[11.5px] font-bold text-obsidian-900 truncate leading-tight">${p.label}</span>
          <span class="block text-[10px] text-slate-500 truncate">${p.sub}</span>
        </span>
      </button>
    `).join("");
    grid.querySelectorAll("[data-fest-pal]").forEach(btn => {
      btn.addEventListener("click", () => {
        if (brand.autoFestivalTheme === false) return;
        if (isSk) brand.skPalette = btn.dataset.festPal;
        else brand.nyPalette = btn.dataset.festPal;
        saveBrand(); applyBrandUI();
        if (currentPage === "dashboard") renderDashboard();
        showToast(`ใช้ชุดสี ${btn.querySelector(".font-bold").textContent} แล้ว`);
      });
    });
  }
}
