
// Render Dashboard KPI + Charts
let lastDashboardRenderV3="";
function renderDashboard() {
  const c=committedCampaignV3();if(!c)return;
  const days = getDayList(c);
  const dayInfo = days[c.selectedDay];if(!dayInfo)return;
  const signature=JSON.stringify([campaignKey(store.activeFestival,store.activeYearBE),c.startDate,c.endDate,c.selectedDay,c.base,c.records,brand.theme,brand.autoFestivalTheme,brand.nyPalette,brand.skPalette]);
  if(signature===lastDashboardRenderV3&&trendChartInstance&&unitChartInstance)return;lastDashboardRenderV3=signature;applyFestivalVibe(store.activeFestival);
  const selected=[dayInfo],elapsed=days.slice(0,c.selectedDay+1),dailyMetric=k=>metricStatV3(c,selected,k),cumMetric=k=>metricStatV3(c,elapsed,k),unitMetric=(k,i)=>metricStatV3(c,elapsed,k,i),fmt=st=>st.known?(st.complete?"":"≥")+st.sum.toLocaleString("en-US"):"—";
  const daily = computeDayTotals(c, dayInfo.iso);
  const cum = computeCumulative(c, days, c.selectedDay);

  document.getElementById("dashCurrentDateLabel").textContent = `ประจำวันที่ ${dayInfo.full}`;
  const cumDayEl = document.getElementById("dashCumDayBadge");
  if (cumDayEl) cumDayEl.textContent = `สะสม ${c.selectedDay + 1} วัน`;
  renderDayPills("dashDayPills", c, days);

  const hTitle = document.getElementById("heroCampaignTitle");
  const hSub = document.getElementById("heroCampaignSub");
  if (hTitle) hTitle.textContent = `${store.activeFestival} ปี ${store.activeYearBE}`;
  if (hSub) hSub.textContent = `${days[0].full} ถึง ${days[days.length - 1].full}`;

  document.getElementById("kpiAccCum").textContent=fmt(cumMetric("event"));
  document.getElementById("kpiAccDay").textContent = `${fmt(dailyMetric("event"))} ครั้ง`;
  document.getElementById("kpiDeadCum").textContent=fmt(cumMetric("dead"));
  document.getElementById("kpiDeadDay").textContent = `${fmt(dailyMetric("dead"))} ราย`;
  document.getElementById("kpiHurtCum").textContent=fmt(cumMetric("hurt"));
  document.getElementById("kpiHurtDay").textContent = `${fmt(dailyMetric("hurt"))} ราย`;
  document.getElementById("kpiSvcCum").textContent=fmt(cumMetric("svcTotalAll"));
  document.getElementById("kpiSvcDay").textContent = `+${fmt(dailyMetric("svcTotalAll"))}`;
  const bAcc = document.getElementById("kpiAccBadge");
  const bDead = document.getElementById("kpiDeadBadge");
  const bHurt = document.getElementById("kpiHurtBadge");
  if (bAcc) bAcc.classList.toggle("kpi-pulse-amber", daily.event > 0);
  if (bDead) bDead.classList.toggle("kpi-pulse-red", daily.dead > 0);
  if (bHurt) bHurt.classList.toggle("kpi-pulse-blue", daily.hurt > 0);

  document.getElementById("resStaff").textContent = knownMetricV3(c.base.staff)?Number(c.base.staff).toLocaleString("en-US"):"—";
  document.getElementById("resCenter").textContent = knownMetricV3(c.base.center)?Number(c.base.center).toLocaleString("en-US"):"—";
  document.getElementById("resToilet").textContent = knownMetricV3(c.base.toilet)?Number(c.base.toilet).toLocaleString("en-US"):"—";
  document.getElementById("resTruck").textContent = knownMetricV3(c.base.truck)?Number(c.base.truck).toLocaleString("en-US"):"—";

  // Unit Summary Table
  const curAcc = (c.records[dayInfo.iso] || emptyDay()).acc;
  document.getElementById("dashUnitTableBody").innerHTML = UNITS.map((u, ui) => {
    const dRow = curAcc[ui];
    const cu = cum.byUnit[ui];
    return `
      <tr class="hover:bg-white/45 transition-colors">
        <td class="px-5 py-3 font-medium text-obsidian-900">${u}</td>
        <td class="px-3 py-3 text-center font-num text-slate-600">${fmt(metricStatV3(c,selected,"event",ui))}</td>
        <td class="px-3 py-3 text-center font-num font-semibold text-obsidian-900">${fmt(unitMetric("event",ui))}</td>
        <td class="px-3 py-3 text-center font-num text-rose-800">${fmt(metricStatV3(c,selected,"dead",ui))}</td>
        <td class="px-3 py-3 text-center font-num font-semibold text-rose-900">${fmt(unitMetric("dead",ui))}</td>
        <td class="px-3 py-3 text-center font-num text-slate-600">${fmt(metricStatV3(c,selected,"hurt",ui))}</td>
        <td class="px-3 py-3 text-center font-num font-semibold text-obsidian-900">${fmt(unitMetric("hurt",ui))}</td>
      </tr>
    `;
  }).join("") + `
    <tr class="bg-white/55 font-semibold text-obsidian-900 border-t border-champagne-400/35">
      <td class="px-5 py-3">รวมทั้งหมด</td>
      <td class="px-3 py-3 text-center font-num">${fmt(dailyMetric("event"))}</td>
      <td class="px-3 py-3 text-center font-num text-champagne-600">${fmt(cumMetric("event"))}</td>
      <td class="px-3 py-3 text-center font-num text-rose-900">${fmt(dailyMetric("dead"))}</td>
      <td class="px-3 py-3 text-center font-num text-rose-900">${fmt(cumMetric("dead"))}</td>
      <td class="px-3 py-3 text-center font-num">${fmt(dailyMetric("hurt"))}</td>
      <td class="px-3 py-3 text-center font-num">${fmt(cumMetric("hurt"))}</td>
    </tr>
  `;

  const mobileSummary = document.getElementById("dashUnitCardsMobile");
  if (mobileSummary) {
    mobileSummary.innerHTML = UNITS.map((u, ui) => {
      const dRow = curAcc[ui];
      const cu = cum.byUnit[ui];
      const hasAny = cu.event > 0 || cu.dead > 0 || cu.hurt > 0;
      return `
        <div class="rounded-2xl bg-white/60 border border-obsidian-900/[0.07] p-3 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 min-w-0">
              <span class="w-1.5 h-1.5 rounded-full ${hasAny ? "bg-orange-500" : "bg-slate-300"} shrink-0"></span>
              <span class="text-[13px] font-semibold text-obsidian-900 truncate">${u}</span>
            </div>
            <span class="text-[10.5px] font-medium font-num text-slate-500 shrink-0">สะสม ${fmt(unitMetric("event",ui))} เหตุ</span>
          </div>
          <div class="grid grid-cols-3 gap-2">
            <div class="rounded-xl bg-orange-50/80 border border-orange-200/60 py-1.5 px-2 text-center">
              <div class="text-[10px] font-semibold text-orange-700/90">อุบัติเหตุ</div>
              <div class="text-[15px] font-bold font-num text-obsidian-900 leading-tight">${fmt(unitMetric("event",ui))}</div>
              <div class="text-[9.5px] font-num text-slate-500">วันนี้ ${fmt(metricStatV3(c,selected,"event",ui))}</div>
            </div>
            <div class="rounded-xl bg-rose-50/80 border border-rose-200/60 py-1.5 px-2 text-center">
              <div class="text-[10px] font-semibold text-rose-700/90">เสียชีวิต</div>
              <div class="text-[15px] font-bold font-num text-rose-900 leading-tight">${fmt(unitMetric("dead",ui))}</div>
              <div class="text-[9.5px] font-num text-slate-500">วันนี้ ${fmt(metricStatV3(c,selected,"dead",ui))}</div>
            </div>
            <div class="rounded-xl bg-blue-50/80 border border-blue-200/60 py-1.5 px-2 text-center">
              <div class="text-[10px] font-semibold text-blue-700/90">บาดเจ็บ</div>
              <div class="text-[15px] font-bold font-num text-obsidian-900 leading-tight">${fmt(unitMetric("hurt",ui))}</div>
              <div class="text-[9.5px] font-num text-slate-500">วันนี้ ${fmt(metricStatV3(c,selected,"hurt",ui))}</div>
            </div>
          </div>
        </div>
      `;
    }).join("") + `
      <div class="rounded-2xl bg-white/85 border border-champagne-400/45 p-3 space-y-2 shadow-sm">
        <div class="text-[13px] font-bold text-obsidian-900">รวมทั้งหมด</div>
        <div class="grid grid-cols-3 gap-2">
          <div class="rounded-xl bg-orange-100/80 py-1.5 px-2 text-center">
            <div class="text-[10px] font-semibold text-orange-800">อุบัติเหตุ</div>
            <div class="text-[15px] font-bold font-num text-orange-950 leading-tight">${fmt(cumMetric("event"))}</div>
            <div class="text-[9.5px] font-num text-orange-800/80">วันนี้ ${fmt(dailyMetric("event"))}</div>
          </div>
          <div class="rounded-xl bg-rose-100/80 py-1.5 px-2 text-center">
            <div class="text-[10px] font-semibold text-rose-800">เสียชีวิต</div>
            <div class="text-[15px] font-bold font-num text-rose-950 leading-tight">${fmt(cumMetric("dead"))}</div>
            <div class="text-[9.5px] font-num text-rose-800/80">วันนี้ ${fmt(dailyMetric("dead"))}</div>
          </div>
          <div class="rounded-xl bg-blue-100/80 py-1.5 px-2 text-center">
            <div class="text-[10px] font-semibold text-blue-800">บาดเจ็บ</div>
            <div class="text-[15px] font-bold font-num text-blue-950 leading-tight">${fmt(cumMetric("hurt"))}</div>
            <div class="text-[9.5px] font-num text-blue-800/80">วันนี้ ${fmt(dailyMetric("hurt"))}</div>
          </div>
        </div>
      </div>
    `;
  }

  // Charts load only when the dashboard has a valid visible scope.
  if(typeof Chart==="undefined"){ensureFeatureLibraryV3("chart").then(()=>{if(currentPage==="dashboard")renderDashboard();}).catch(()=>{});return;}
  if (typeof Chart !== "undefined") {
    const labels = days.map(d => d.short);
    const chartValues=stats=>stats.map(t=>t.known>0?t.sum:null);
    const accStats=days.map(d=>metricStatV3(c,[d],"event")),svcStats=days.map(d=>metricStatV3(c,[d],"svcTotalAll"));
    const unitStats=["event","hurt","dead"].map(k=>UNITS.map((_,i)=>unitMetric(k,i)));
    const chartNotes=stats=>({display:stats.some(t=>!t.complete),text:"ข้อมูลบางส่วน (≥) • ช่องว่าง = ยังไม่มีข้อมูล",color:"#475569",font:{family:"IBM Plex Sans Thai",size:11}});
    const chartTooltip={callbacks:{label:context=>{const t=context.dataset.evidenceStats[context.dataIndex];return context.dataset.label+": "+fmt(t)+(t.complete?"":" ("+t.known+"/"+t.total+")");}}};

    const trendCtx = document.getElementById("trendChart").getContext("2d");
    if (trendChartInstance) trendChartInstance.destroy();
    trendChartInstance = new Chart(trendCtx, {
      data: {
        labels,
        datasets: [
          {
            type: "bar",
            label: "อุบัติเหตุ (ครั้ง)",
            data: chartValues(accStats), evidenceStats: accStats,
            backgroundColor: "#FF6B00",
            hoverBackgroundColor: "#FF8533",
            borderRadius: 10,
            maxBarThickness: 32,
            yAxisID: "y"
          },
          {
            type: "line",
            label: "ผู้รับบริการรวม",
            data: chartValues(svcStats), evidenceStats: svcStats,
            borderColor: "#00B887",
            backgroundColor: "rgba(0, 184, 135, 0.16)",
            borderWidth: 2.8,
            tension: 0.4,
            fill: true,
            pointRadius: 4.5,
            pointHoverRadius: 6,
            pointBackgroundColor: "#00B887",
            pointBorderColor: "#FFFFFF",
            pointBorderWidth: 2,
            yAxisID: "y1"
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          subtitle: chartNotes([...accStats,...svcStats]), tooltip: chartTooltip,
          legend: {
            position: "bottom",
            labels: { color: "#1E293B", font: { family: "IBM Plex Sans Thai", size: 12, weight: "600" }, boxWidth: 11, boxHeight: 11, usePointStyle: true, pointStyle: "circle", padding: 16 }
          }
        },
        scales: {
          x: { grid: { display: false }, ticks: { font: { family: "IBM Plex Sans Thai", size: 11 } } },
          y: { beginAtZero: true, grid: { color: "rgba(9,13,22,0.06)" }, ticks: { precision: 0 } },
          y1: { beginAtZero: true, position: "right", grid: { drawOnChartArea: false }, ticks: { precision: 0 } }
        }
      }
    });

    const unitCtx = document.getElementById("unitChart").getContext("2d");
    if (unitChartInstance) unitChartInstance.destroy();
    unitChartInstance = new Chart(unitCtx, {
      type: "bar",
      data: {
        labels: UNITS.map(u => u.replace("หมวดทางหลวง", "หมวดฯ ")),
        datasets: [
          { label: "อุบัติเหตุ", data: chartValues(unitStats[0]), evidenceStats: unitStats[0], backgroundColor: "#FF6B00", hoverBackgroundColor: "#FF8533", borderRadius: 6 },
          { label: "บาดเจ็บ", data: chartValues(unitStats[1]), evidenceStats: unitStats[1], backgroundColor: "#0091FF", hoverBackgroundColor: "#33A7FF", borderRadius: 6 },
          { label: "เสียชีวิต", data: chartValues(unitStats[2]), evidenceStats: unitStats[2], backgroundColor: "#FF2442", hoverBackgroundColor: "#FF4D66", borderRadius: 6 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: "y",
        plugins: {
          subtitle: chartNotes(unitStats.flat()), tooltip: chartTooltip,
          legend: {
            position: "bottom",
            labels: { color: "#1E293B", font: { family: "IBM Plex Sans Thai", size: 12, weight: "600" }, boxWidth: 11, boxHeight: 11, usePointStyle: true, pointStyle: "circle", padding: 16 }
          }
        },
        scales: {
          x: { beginAtZero: true, grid: { color: "rgba(9,13,22,0.06)" }, ticks: { precision: 0 } },
          y: { grid: { display: false }, ticks: { font: { family: "IBM Plex Sans Thai", size: 11 } } }
        }
      }
    });
  }
}
