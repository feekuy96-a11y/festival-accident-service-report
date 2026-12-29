// =========================================================================
// PIXEL-EXACT CANVAS REPORT RENDERER (TH SarabunPSK — 1806x2630)
// =========================================================================
function renderReportCanvas({partialPreview=false}={}) {
  const c=committedCampaignV3();if(!c)return null;
  const days = getDayList(c);if(!days[c.selectedDay])return null;
  const firstDay = days[0];
  const lastDay = days[days.length - 1];
  const idx = c.selectedDay;
  const dayInfo = days[idx];
  const daily = computeDayTotals(c, dayInfo.iso);
  const cum = computeCumulative(c, days, idx);
  const previewMetric=t=>t.known?(t.complete?"":"≥")+t.sum.toLocaleString("en-US"):"—";
  const knownValue=v=>knownMetricV3(v)?Number(v).toLocaleString("en-US"):"—";
  const serviceStat=(ds,keys)=>{let sum=0,known=0,total=0;for(const d of ds){const r=c.records[d.iso];for(const k of keys){total++;const v=r?.svc?.[k];if(knownMetricV3(v)){known++;sum+=Number(v);}else if(r?.confirmedEmpty===true){known++;}}}return {sum,known,total,complete:total>0&&known===total};};
  const previewFields=[["event"],["dead"],["hurt"],["centerUser","allUser"],["toiletUser"],["truckHelp"],["restUser"]];
  const previewKpi=(ds,i)=>previewMetric(i<3?metricStatV3(c,ds,previewFields[i][0]):serviceStat(ds,previewFields[i]));
  const rangeFull = `${firstDay.full} - ${lastDay.full}`;
  const rangeShort = `${firstDay.short} - ${lastDay.short}`;

  const W = 1806;
  const rawCols = [30.7, 11.6, 13.0, 13.7, 13.4, 13.7, 13.4, 11.6, 11.9, 11.6, 13.0, 12.7, 13.0];
  const rawSum = rawCols.reduce((a, b) => a + b, 0);
  const colW = rawCols.map(w => (w / rawSum) * W);
  const colX = [0];
  for (let i = 0; i < colW.length; i++) colX.push(colX[i] + colW[i]);
  colX[colX.length - 1] = W;

  const hBanner = 320, hNavy = 262, hDateBar = 84, hKpiHdr = 56, hKpiRow = 46, hSec2 = 68;
  const hSvcH1 = 46, hSvcH2 = 166, hSvcH3 = 58, hSvcRow = 46, hSvcTot = 54;
  const hSec3 = 94, hAccH1 = 74, hAccH2 = 42, hAccRow = 46, hAccTot = 54, hFooter = 204;

  const totalH = hBanner + hNavy + hDateBar + (hKpiHdr + 8 * hKpiRow) + hSec2 +
    (hSvcH1 + hSvcH2 + hSvcH3) + days.length * hSvcRow + hSvcTot +
    hSec3 + (hAccH1 + hAccH2) + UNITS.length * hAccRow + hAccTot + hFooter;

  const canvas = document.getElementById("reportCanvas");
  if (canvas.width !== W || canvas.height !== totalH) {
    canvas.width = W;
    canvas.height = totalH;
  }
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = COLORS.white;
  ctx.fillRect(0, 0, W, totalH);
  const FONT_FAM = '"TH SarabunPSK", "IBM Plex Sans Thai", sans-serif';
  const setFont = (size, bold = false) => { ctx.font = `${bold ? "700" : "400"} ${size}px ${FONT_FAM}`; };
  const spanX = (c1, c2) => ({ x: colX[c1], w: colX[c2 + 1] - colX[c1] });

  function drawCell(x, y, w, h, text, opts = {}) {
    const { fill = null, color = COLORS.text, size = 32, bold = false, align = "center", padX = 14, border = true, lineHeight = 1.15 } = opts;
    if (fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); }
    if (border) { ctx.strokeStyle = COLORS.border; ctx.lineWidth = 1.5; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); }
    if (text !== null && text !== undefined && String(text) !== "") {
      ctx.fillStyle = color; setFont(size, bold); ctx.textBaseline = "middle";
      const lines = String(text).split("\n");
      const step = size * lineHeight;
      const startY = y + h / 2 - ((lines.length - 1) * step) / 2;
      if (align === "left") { ctx.textAlign = "left"; lines.forEach((ln, li) => ctx.fillText(ln, x + padX, startY + li * step)); }
      else if (align === "right") { ctx.textAlign = "right"; lines.forEach((ln, li) => ctx.fillText(ln, x + w - padX, startY + li * step)); }
      else { ctx.textAlign = "center"; lines.forEach((ln, li) => ctx.fillText(ln, x + w / 2, startY + li * step)); }
    }
  }

  let y = 0;
  if (loadedAssets.banner) ctx.drawImage(loadedAssets.banner, 0, y, W, hBanner);
  else drawCell(0, y, W, hBanner, "กรมทางหลวง — แขวงทางหลวงปัตตานี สำนักงานทางหลวงที่ 18", { fill: COLORS.navy, color: "#FFFFFF", size: 48, bold: true, border: false });
  y += hBanner;

  ctx.fillStyle = COLORS.navy; ctx.fillRect(0, y, W, hNavy);
  ctx.fillStyle = "#FFFFFF"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  setFont(68, true); ctx.fillText("แขวงทางหลวงปัตตานี", W / 2, y + 54);
  setFont(62, true); ctx.fillText(`สรุปอุบัติเหตุและการให้บริการช่วง${store.activeFestival} ปี ${store.activeYearBE}`, W / 2, y + 138);
  setFont(56, true); ctx.fillText(`ระหว่างวันที่  ${rangeFull}`, W / 2, y + 216);
  y += hNavy;

  drawCell(0, y, W, hDateBar, partialPreview?`ตัวอย่างเท่านั้น • ข้อมูลยังไม่ครบ • ${dayInfo.full}`:`ประจำวันที่ ${dayInfo.full}`, { fill: COLORS.blue, size: 58, bold: true, border: false });
  y += hDateBar;

  const kpiTotalH = hKpiHdr + 8 * hKpiRow;
  ctx.fillStyle = COLORS.white; ctx.fillRect(colX[0], y, colW[0], kpiTotalH);
  if (loadedAssets.mascot) ctx.drawImage(loadedAssets.mascot, colX[0] + 2, y + 2, colW[0] - 4, kpiTotalH - 4);
  ctx.strokeStyle = COLORS.border; ctx.lineWidth = 1.5; ctx.strokeRect(colX[0] + 0.5, y + 0.5, colW[0] - 1, kpiTotalH - 1);

  const kC = spanX(1, 4), kG = spanX(5, 8), kK = spanX(9, 12);
  drawCell(kC.x, y, kC.w, hKpiHdr, "สรุปจำนวนอุบัติเหตุ ผู้เสียชีวิต ผู้บาดเจ็บ", { fill: COLORS.blue, size: 38, bold: true });
  drawCell(kG.x, y, kG.w, hKpiHdr, `วันที่ ${dayInfo.full}`, { fill: COLORS.blue, size: 38, bold: true });
  drawCell(kK.x, y, kK.w, hKpiHdr, `สะสม ${idx + 1} วัน`, { fill: COLORS.blue, size: 38, bold: true });
  y += hKpiHdr;

  const kGH = spanX(5, 6), kIJ = spanX(7, 8), kKL = spanX(9, 10), kMN = spanX(11, 12);
  [
    ["1. จำนวนอุบัติเหตุ", daily.event, cum.event, "ครั้ง"],
    ["2. เสียชีวิต", daily.dead, cum.dead, "ราย"],
    ["3. บาดเจ็บ", daily.hurt, cum.hurt, "ราย"],
    ["4. ใช้จุดบริการ (2+4)", daily.svcPoint, cum.svcPoint, "ราย"],
    ["5. ใช้บริการห้องน้ำ", daily.toilet, cum.toilet, "ครั้ง"],
    ["6. รถช่วยเหลือ", daily.truckHelp, cum.truckHelp, "ครั้ง"],
    ["7. จุดพักรถ", daily.restUser, cum.restUser, "คัน"]
  ].forEach(([label, dv, cv, unit], i) => {
    drawCell(kC.x, y, kC.w, hKpiRow, label, { fill: COLORS.white, size: 32, bold: true, align: "left", padX: 16 });
    drawCell(kGH.x, y, kGH.w, hKpiRow, partialPreview?previewKpi([dayInfo],i):dashOrNum(dv), { fill: COLORS.white, size: 32, bold: true });
    drawCell(kIJ.x, y, kIJ.w, hKpiRow, unit, { fill: COLORS.white, size: 32, bold: true });
    drawCell(kKL.x, y, kKL.w, hKpiRow, partialPreview?previewKpi(days.slice(0,idx+1),i):dashOrNum(cv), { fill: COLORS.white, size: 32, bold: true });
    drawCell(kMN.x, y, kMN.w, hKpiRow, unit, { fill: COLORS.white, size: 32, bold: true });
    y += hKpiRow;
  });
  const kGL = spanX(5, 10);
  drawCell(kC.x, y, kC.w, hKpiRow, `8. จำนวนเจ้าหน้าที่ผู้ปฏิบัติงาน (${rangeShort})`, { fill: COLORS.white, size: 30, bold: true, align: "left", padX: 16 });
  drawCell(kGL.x, y, kGL.w, hKpiRow, partialPreview?knownValue(c.base.staff):toNum(c.base.staff).toLocaleString("en-US"), { fill: COLORS.white, size: 32, bold: true });
  drawCell(kMN.x, y, kMN.w, hKpiRow, "คน", { fill: COLORS.white, size: 32, bold: true });
  y += hKpiRow;

  drawCell(0, y, W, hSec2, "สรุปจำนวนประชาชนเข้าใช้บริการ", { fill: COLORS.blue, size: 46, bold: true, border: false });
  y += hSec2;

  const hSvcHdrAll = hSvcH1 + hSvcH2 + hSvcH3;
  drawCell(colX[0], y, colW[0], hSvcHdrAll, "วันที่", { fill: COLORS.yellow, size: 32, bold: true });
  const sCJ = spanX(1, 8), sKL = spanX(9, 10), sMN = spanX(11, 12);
  drawCell(sCJ.x, y, sCJ.w, hSvcH1, "จำนวนศูนย์ฯและการให้บริการ", { fill: COLORS.yellow, size: 32, bold: true });
  drawCell(sKL.x, y, sKL.w, hSvcH1, "จุดบริการห้องน้ำ", { fill: COLORS.yellow, size: 32, bold: true });
  drawCell(sMN.x, y, sMN.w, hSvcH1, "รถบริการช่วยเหลือฉุกเฉิน", { fill: COLORS.yellow, size: 30, bold: true });

  const svcSubHeaders = [
    "ศูนย์\nอำนวยการ\n(สทล.)", "ผู้ใช้บริการ\n(1)", "ศูนย์ปฏิบัติการ\n(ขท./ขทพ.)", "ผู้ใช้บริการ\n(2)",
    "จุดพักรถโดยสาร\n(Rest Area)", "ผู้ใช้บริการ\n(3)", "จุดให้บริการ\nทั่วไทย", "ผู้ใช้บริการ\n(4)",
    "จุดบริการ\nห้องน้ำ", "ผู้ใช้บริการ", "รถบริการ\nช่วยเหลือ\nฉุกเฉิน", "ให้ความ\nช่วยเหลือ"
  ];
  const svcUnits = ["(แห่ง)", "(ราย)", "(แห่ง)", "(ราย)", "(แห่ง)", "(ราย)", "(แห่ง)", "(ราย)", "(แห่ง)", "(ราย)", "(คัน)", "(ครั้ง)"];
  for (let ci = 0; ci < 12; ci++) {
    drawCell(colX[ci + 1], y + hSvcH1, colW[ci + 1], hSvcH2, svcSubHeaders[ci], { fill: COLORS.yellow, size: 27, bold: true, lineHeight: 1.22 });
    drawCell(colX[ci + 1], y + hSvcH1 + hSvcH2, colW[ci + 1], hSvcH3, svcUnits[ci], { fill: COLORS.yellow, size: 27, bold: true });
  }
  y += hSvcHdrAll;

  let sumF = 0, sumG = 0, sumH = 0, sumI = 0, sumJ = 0, sumL = 0, sumN = 0;
  const colFills = [COLORS.white, COLORS.lightBlue, COLORS.lightBlue, COLORS.lightYellow, COLORS.white, COLORS.lightYellow, COLORS.white, COLORS.lightBlue, COLORS.lightBlue, COLORS.lightYellow, COLORS.white, COLORS.lightYellow, COLORS.white];
  days.forEach(d => {
    const s = (c.records[d.iso] || emptyDay()).svc;
    sumF += toNum(s.centerUser); sumG += toNum(s.restCount); sumH += toNum(s.restUser);
    sumI += toNum(s.allCount); sumJ += toNum(s.allUser); sumL += toNum(s.toiletUser); sumN += toNum(s.truckHelp);
    const svcValue=k=>previewMetric(serviceStat([d],[k]));
    const vals = partialPreview?[d.full,"","",knownValue(c.base.center),svcValue("centerUser"),svcValue("restCount"),svcValue("restUser"),svcValue("allCount"),svcValue("allUser"),knownValue(c.base.toilet),svcValue("toiletUser"),knownValue(c.base.truck),svcValue("truckHelp")]:[d.full, "", "", toNum(c.base.center) || "", dashOrVal(s.centerUser), dashOrVal(s.restCount), dashOrVal(s.restUser), s.allCount ? dashOrVal(s.allCount) : "", s.allUser ? dashOrVal(s.allUser) : "", toNum(c.base.toilet) || "", dashOrVal(s.toiletUser), toNum(c.base.truck) || "", dashOrVal(s.truckHelp)];
    for (let ci = 0; ci < 13; ci++) drawCell(colX[ci], y, colW[ci], hSvcRow, vals[ci], { fill: colFills[ci], size: 32, bold: ci === 0 });
    y += hSvcRow;
  });
  const totFills = [COLORS.orange, COLORS.lightBlue, COLORS.lightBlue, COLORS.lightYellow, COLORS.orange, COLORS.lightYellow, COLORS.orange, COLORS.lightBlue, COLORS.lightBlue, COLORS.lightYellow, COLORS.orange, COLORS.lightYellow, COLORS.orange];
  const svcTotal=k=>previewMetric(serviceStat(days,[k]));
  const totVals = partialPreview?["รวม","","",knownValue(c.base.center),svcTotal("centerUser"),svcTotal("restCount"),svcTotal("restUser"),svcTotal("allCount"),svcTotal("allUser"),knownValue(c.base.toilet),svcTotal("toiletUser"),knownValue(c.base.truck),svcTotal("truckHelp")]:["รวม", "", "", toNum(c.base.center) || "", sumF.toLocaleString("en-US"), sumG.toLocaleString("en-US"), sumH.toLocaleString("en-US"), sumI > 0 ? sumI.toLocaleString("en-US") : "", sumJ > 0 ? sumJ.toLocaleString("en-US") : "", toNum(c.base.toilet) || "", sumL.toLocaleString("en-US"), toNum(c.base.truck) || "", sumN.toLocaleString("en-US")];
  for (let ci = 0; ci < 13; ci++) drawCell(colX[ci], y, colW[ci], hSvcTot, totVals[ci], { fill: totFills[ci], size: 32, bold: [0, 3, 4, 6, 10, 12].includes(ci) });
  y += hSvcTot;

  drawCell(0, y, W, hSec3, `สรุปจำนวนอุบัติเหตุ ผู้เสียชีวิต ผู้บาดเจ็บ ประจำวันที่ ${dayInfo.full}`, { fill: COLORS.blue, size: 46, bold: true, border: false });
  y += hSec3;

  drawCell(colX[0], y, colW[0], hAccH1 + hAccH2, "หน่วยงาน", { fill: COLORS.yellow, size: 34, bold: true });
  const a1 = spanX(1, 4), a2 = spanX(5, 8), a3 = spanX(9, 12);
  drawCell(a1.x, y, a1.w, hAccH1, "จำนวนอุบัติเหตุ (ครั้ง)", { fill: COLORS.yellow, size: 34, bold: true });
  drawCell(a2.x, y, a2.w, hAccH1, "เสียชีวิต (ราย)", { fill: COLORS.yellow, size: 34, bold: true });
  drawCell(a3.x, y, a3.w, hAccH1, "บาดเจ็บ (ราย)", { fill: COLORS.yellow, size: 34, bold: true });
  const accPairs = [[1, 2, "ประจำวัน"], [3, 4, `สะสม ${idx + 1} วัน`], [5, 6, "ประจำวัน"], [7, 8, `สะสม ${idx + 1} วัน`], [9, 10, "ประจำวัน"], [11, 12, `สะสม ${idx + 1} วัน`]];
  accPairs.forEach(([c1, c2, lbl]) => { const sp = spanX(c1, c2); drawCell(sp.x, y + hAccH1, sp.w, hAccH2, lbl, { fill: COLORS.yellow, size: 32, bold: true }); });
  y += hAccH1 + hAccH2;

  const curAcc = (c.records[dayInfo.iso] || emptyDay()).acc;
  UNITS.forEach((u, ui) => {
    const cur = curAcc[ui], cu = cum.byUnit[ui];
    drawCell(colX[0], y, colW[0], hAccRow, u, { fill: COLORS.white, size: 32, bold: true, align: "left", padX: 20 });
    const vals = partialPreview?["event","dead","hurt"].flatMap(k=>[previewMetric(metricStatV3(c,[dayInfo],k,ui)),previewMetric(metricStatV3(c,days.slice(0,idx+1),k,ui))]):[dashOrVal(cur.event), dashOrNum(cu.event), dashOrVal(cur.dead), dashOrNum(cu.dead), dashOrVal(cur.hurt), dashOrNum(cu.hurt)];
    accPairs.forEach(([c1, c2], pi) => { const sp = spanX(c1, c2); drawCell(sp.x, y, sp.w, hAccRow, vals[pi], { fill: COLORS.white, size: 32, bold: true }); });
    y += hAccRow;
  });
  drawCell(colX[0], y, colW[0], hAccTot, "รวม", { fill: COLORS.orange, size: 34, bold: true });
  [daily.event, cum.event, daily.dead, cum.dead, daily.hurt, cum.hurt].forEach((val, pi) => {
    const sp = spanX(accPairs[pi][0], accPairs[pi][1]);
    drawCell(sp.x, y, sp.w, hAccTot, partialPreview?previewMetric(metricStatV3(c,pi%2?days.slice(0,idx+1):[dayInfo],["event","dead","hurt"][Math.floor(pi/2)])):val.toLocaleString("en-US"), { fill: COLORS.orange, size: 32, bold: true });
  });
  y += hAccTot;

  const fLeft = spanX(0, 4), fRight = spanX(5, 12);
  ctx.fillStyle = COLORS.navy; ctx.fillRect(fLeft.x, y, fLeft.w, hFooter);
  ctx.fillStyle = "#FFFFFF"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  setFont(40, true); ctx.fillText("รายงานโดย", fLeft.x + fLeft.w / 2, y + 40);
  setFont(40, true); ctx.fillText("แขวงทางหลวงปัตตานี สำนักงานทางหลวงที่ 18", fLeft.x + fLeft.w / 2, y + 102);
  setFont(38, true); ctx.fillText(partialPreview?"≥ ข้อมูลบางส่วน • — ยังไม่มีข้อมูล":`ข้อมูล ณ วันที่ ${dayInfo.cutoff}`, fLeft.x + fLeft.w / 2, y + 164);
  if (loadedAssets.footer) ctx.drawImage(loadedAssets.footer, fRight.x, y, fRight.w, hFooter);
  return canvas;
}
