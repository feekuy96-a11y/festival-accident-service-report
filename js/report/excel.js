// Shared generator preserves the exact original workbook template for download and share.
async function buildReportExcelV26() {
    const c=committedCampaignV3(),agency=reportAgencyV11()?.name;if(!c||!agency)throw Error("report_scope_unavailable");
    const days = getDayList(c);
    const rangeFull = `${days[0].full} - ${days[days.length - 1].full}`;
    const rangeShort = `${days[0].short} - ${days[days.length - 1].short}`;
    const N = days.length;
    const wb = new ExcelJS.Workbook();
    wb.creator = reportAgencyFooterV11(agency);
    const stripDataUri = (s) => s.replace(/^data:image\/\w+;base64,/, "");
    const reportBanner=reportBannerV11(agency);
    const bannerData=reportBanner===loadedAssets.banner?ASSET_BANNER:reportBanner.toDataURL("image/jpeg",0.96);
    const bannerImgId = wb.addImage({ base64: stripDataUri(bannerData), extension: "jpeg" });
    const mascotImgId = wb.addImage({ base64: stripDataUri(ASSET_MASCOT), extension: "jpeg" });
    const footerImgId = wb.addImage({ base64: stripDataUri(ASSET_FOOTER), extension: "jpeg" });
    const thinBorder = { top: { style: "thin", color: { argb: "FF000000" } }, left: { style: "thin", color: { argb: "FF000000" } }, bottom: { style: "thin", color: { argb: "FF000000" } }, right: { style: "thin", color: { argb: "FF000000" } } };
    const mkFill = (hex) => ({ type: "pattern", pattern: "solid", fgColor: { argb: "FF" + hex.replace("#", "") } });
    const mkFont = (size, bold = false, color = "000000") => ({ name: "TH SarabunPSK", size, bold, color: { argb: "FF" + color } });

    for (let dIdx = 0; dIdx <= c.selectedDay; dIdx++) {
      const dInfo = days[dIdx];
      const daily = computeDayTotals(c, dInfo.iso);
      const cum = computeCumulative(c, days, dIdx);
      const curAcc = (c.records[dInfo.iso] || emptyDay()).acc;
      const svcStartRow = 20, svcEndRow = svcStartRow + N - 1, svcTotRow = svcEndRow + 1;
      const sec3Row = svcTotRow + 1, accH1Row = sec3Row + 1, accH2Row = sec3Row + 2;
      const accStartRow = sec3Row + 3, accEndRow = accStartRow + UNITS.length - 1, accTotRow = accEndRow + 1;
      const f1Row = accTotRow + 1, f2Row = accTotRow + 2, f3Row = accTotRow + 3;

      const ws = wb.addWorksheet(dInfo.label, {
        views: [{ showGridLines: true }],
        pageSetup: { orientation: "portrait", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 1, horizontalCentered: true, margins: { left: 0.2, right: 0.2, top: 0.2, bottom: 0.2, header: 0.1, footer: 0.1 } }
      });
      ws.pageSetup.printArea = `B1:N${f3Row}`;
      [2.9, 30.7, 11.6, 13.0, 13.7, 13.4, 13.7, 13.4, 11.6, 11.9, 11.6, 13.0, 12.7, 13.0].forEach((w, i) => { ws.getColumn(i + 1).width = w; });
      const rowHeights = { 1: 20.1, 2: 20.1, 3: 94.5, 4: 57, 5: 159.75, 6: 53.4, 7: 30.75, 8: 27, 9: 27, 10: 27, 11: 27, 12: 27, 13: 27, 14: 27, 15: 27, 16: 42, 17: 27, 18: 98.25, 19: 36.75 };
      for (let r = svcStartRow; r <= svcEndRow; r++) rowHeights[r] = 27;
      rowHeights[svcTotRow] = 33; rowHeights[sec3Row] = 60; rowHeights[accH1Row] = 49.5; rowHeights[accH2Row] = 24;
      for (let r = accStartRow; r <= accEndRow; r++) rowHeights[r] = 27;
      rowHeights[accTotRow] = 33; rowHeights[f1Row] = 40.5; rowHeights[f2Row] = 40.5; rowHeights[f3Row] = 40.5;
      Object.entries(rowHeights).forEach(([r, h]) => { ws.getRow(Number(r)).height = h; });

      const styleRange = (r1, c1, r2, c2, { fill, font, align, border = true } = {}) => {
        if (r1 !== r2 || c1 !== c2) ws.mergeCells(r1, c1, r2, c2);
        for (let r = r1; r <= r2; r++) for (let col = c1; col <= c2; col++) {
          const cell = ws.getCell(r, col);
          if (fill) cell.fill = fill; if (font) cell.font = font; if (align) cell.alignment = align; if (border) cell.border = thinBorder;
        }
        return ws.getCell(r1, c1);
      };

      ws.mergeCells("B1:N4");
      ws.addImage(bannerImgId, { tl: { col: 1, row: 0 }, br: { col: 14, row: 4 }, editAs: "oneCell" });
      styleRange(5, 2, 5, 14, { fill: mkFill(COLORS.navy), font: mkFont(36, true, "FFFFFF"), align: { horizontal: "center", vertical: "middle", wrapText: true }, border: false }).value =
        `${agency}\nสรุปอุบัติเหตุและการให้บริการช่วง${store.activeFestival} ปี ${store.activeYearBE}\nระหว่างวันที่  ${rangeFull}`;
      styleRange(6, 2, 6, 14, { fill: mkFill(COLORS.blue), font: mkFont(36, true), align: { horizontal: "center", vertical: "middle" }, border: false }).value = `ประจำวันที่ ${dInfo.full}`;
      styleRange(7, 2, 15, 2, { fill: mkFill(COLORS.white) });
      ws.addImage(mascotImgId, { tl: { col: 1, row: 6 }, br: { col: 2, row: 15 }, editAs: "oneCell" });
      styleRange(7, 3, 7, 6, { fill: mkFill(COLORS.blue), font: mkFont(22, true), align: { horizontal: "center", vertical: "middle" } }).value = "สรุปจำนวนอุบัติเหตุ ผู้เสียชีวิต ผู้บาดเจ็บ";
      styleRange(7, 7, 7, 10, { fill: mkFill(COLORS.blue), font: mkFont(22, true), align: { horizontal: "center", vertical: "middle" } }).value = `วันที่ ${dInfo.full}`;
      styleRange(7, 11, 7, 14, { fill: mkFill(COLORS.blue), font: mkFont(22, true), align: { horizontal: "center", vertical: "middle" } }).value = `สะสม ${dIdx + 1} วัน`;

      [["1. จำนวนอุบัติเหตุ", daily.event, cum.event, "ครั้ง"], ["2. เสียชีวิต", daily.dead, cum.dead, "ราย"], ["3. บาดเจ็บ", daily.hurt, cum.hurt, "ราย"], ["4. ใช้จุดบริการ (2+4)", daily.svcPoint, cum.svcPoint, "ราย"], ["5. ใช้บริการห้องน้ำ", daily.toilet, cum.toilet, "ครั้ง"], ["6. รถช่วยเหลือ", daily.truckHelp, cum.truckHelp, "ครั้ง"], ["7. จุดพักรถ", daily.restUser, cum.restUser, "คัน"]]
        .forEach(([lbl, dv, cv, unit], ki) => {
          const r = 8 + ki;
          styleRange(r, 3, r, 6, { fill: mkFill(COLORS.white), font: mkFont(18, true), align: { horizontal: "left", vertical: "middle", indent: 1 } }).value = lbl;
          const cd = styleRange(r, 7, r, 8, { fill: mkFill(COLORS.white), font: mkFont(18, true), align: { horizontal: "center", vertical: "middle" } });
          cd.value = dv > 0 ? dv : "-"; if (dv > 0) cd.numFmt = "#,##0";
          styleRange(r, 9, r, 10, { fill: mkFill(COLORS.white), font: mkFont(18, true), align: { horizontal: "center", vertical: "middle" } }).value = unit;
          const cc = styleRange(r, 11, r, 12, { fill: mkFill(COLORS.white), font: mkFont(18, true), align: { horizontal: "center", vertical: "middle" } });
          cc.value = cv > 0 ? cv : "-"; if (cv > 0) cc.numFmt = "#,##0";
          styleRange(r, 13, r, 14, { fill: mkFill(COLORS.white), font: mkFont(18, true), align: { horizontal: "center", vertical: "middle" } }).value = unit;
        });
      styleRange(15, 3, 15, 6, { fill: mkFill(COLORS.white), font: mkFont(18, true), align: { horizontal: "left", vertical: "middle", indent: 1 } }).value = `8. จำนวนเจ้าหน้าที่ผู้ปฏิบัติงาน (${rangeShort})`;
      const cs = styleRange(15, 7, 15, 12, { fill: mkFill(COLORS.white), font: mkFont(18, true), align: { horizontal: "center", vertical: "middle" } });
      cs.value = toNum(c.base.staff); cs.numFmt = "#,##0";
      styleRange(15, 13, 15, 14, { fill: mkFill(COLORS.white), font: mkFont(18, true), align: { horizontal: "center", vertical: "middle" } }).value = "คน";

      styleRange(16, 2, 16, 14, { fill: mkFill(COLORS.blue), font: mkFont(28, true), align: { horizontal: "center", vertical: "middle" }, border: false }).value = "สรุปจำนวนประชาชนเข้าใช้บริการ";
      styleRange(17, 2, 19, 2, { fill: mkFill(COLORS.yellow), font: mkFont(18, true), align: { horizontal: "center", vertical: "middle" } }).value = "วันที่";
      styleRange(17, 3, 17, 10, { fill: mkFill(COLORS.yellow), font: mkFont(18, true), align: { horizontal: "center", vertical: "middle" } }).value = "จำนวนศูนย์ฯและการให้บริการ";
      styleRange(17, 11, 17, 12, { fill: mkFill(COLORS.yellow), font: mkFont(18, true), align: { horizontal: "center", vertical: "middle" } }).value = "จุดบริการห้องน้ำ";
      styleRange(17, 13, 17, 14, { fill: mkFill(COLORS.yellow), font: mkFont(18, true), align: { horizontal: "center", vertical: "middle" } }).value = "รถบริการช่วยเหลือฉุกเฉิน";
      ["ศูนย์อำนวยการ\n(สทล.)", "ผู้ใช้บริการ\n(1)", "ศูนย์ปฏิบัติการ\n(ขท./ขทพ.)", "ผู้ใช้บริการ\n(2)", "จุดพักรถโดยสาร\n(Rest Area)", "ผู้ใช้บริการ\n(3)", "จุดให้บริการ\nทั่วไทย", "ผู้ใช้บริการ\n(4)", "จุดบริการห้องน้ำ", "ผู้ใช้บริการ", "รถบริการช่วยเหลือฉุกเฉิน", "ให้ความ\nช่วยเหลือ"]
        .forEach((txt, i) => {
          styleRange(18, 3 + i, 18, 3 + i, { fill: mkFill(COLORS.yellow), font: mkFont(16, true), align: { horizontal: "center", vertical: "middle", wrapText: true } }).value = txt;
          styleRange(19, 3 + i, 19, 3 + i, { fill: mkFill(COLORS.yellow), font: mkFont(16, true), align: { horizontal: "center", vertical: "middle" } }).value = ["(แห่ง)", "(ราย)", "(แห่ง)", "(ราย)", "(แห่ง)", "(ราย)", "(แห่ง)", "(ราย)", "(แห่ง)", "(ราย)", "(คัน)", "(ครั้ง)"][i];
        });

      const svcColFills = [COLORS.white, COLORS.lightBlue, COLORS.lightBlue, COLORS.lightYellow, COLORS.white, COLORS.lightYellow, COLORS.white, COLORS.lightBlue, COLORS.lightBlue, COLORS.lightYellow, COLORS.white, COLORS.lightYellow, COLORS.white];
      let sumF = 0, sumG = 0, sumH = 0, sumI = 0, sumJ = 0, sumL = 0, sumN = 0;
      days.forEach((rowD, ri) => {
        const r = svcStartRow + ri, s = (c.records[rowD.iso] || emptyDay()).svc;
        sumF += toNum(s.centerUser); sumG += toNum(s.restCount); sumH += toNum(s.restUser); sumI += toNum(s.allCount); sumJ += toNum(s.allUser); sumL += toNum(s.toiletUser); sumN += toNum(s.truckHelp);
        [rowD.full, null, null, toNum(c.base.center) || null, excelNumOrDash(s.centerUser), excelNumOrDash(s.restCount), excelNumOrDash(s.restUser), s.allCount ? excelNumOrDash(s.allCount) : null, s.allUser ? excelNumOrDash(s.allUser) : null, toNum(c.base.toilet) || null, excelNumOrDash(s.toiletUser), toNum(c.base.truck) || null, excelNumOrDash(s.truckHelp)]
          .forEach((v, ci) => { const cell = styleRange(r, 2 + ci, r, 2 + ci, { fill: mkFill(svcColFills[ci]), font: mkFont(20, ci === 0), align: { horizontal: "center", vertical: "middle" } }); cell.value = v; if (typeof v === "number") cell.numFmt = "#,##0"; });
      });
      const totColFills = [COLORS.orange, COLORS.lightBlue, COLORS.lightBlue, COLORS.lightYellow, COLORS.orange, COLORS.lightYellow, COLORS.orange, COLORS.lightBlue, COLORS.lightBlue, COLORS.lightYellow, COLORS.orange, COLORS.lightYellow, COLORS.orange];
      ["รวม", null, null, toNum(c.base.center) || null, { formula: `SUM(F${svcStartRow}:F${svcEndRow})`, result: sumF }, { formula: `SUM(G${svcStartRow}:G${svcEndRow})`, result: sumG }, { formula: `SUM(H${svcStartRow}:H${svcEndRow})`, result: sumH }, sumI > 0 ? { formula: `SUM(I${svcStartRow}:I${svcEndRow})`, result: sumI } : null, sumJ > 0 ? { formula: `SUM(J${svcStartRow}:J${svcEndRow})`, result: sumJ } : null, toNum(c.base.toilet) || null, { formula: `SUM(L${svcStartRow}:L${svcEndRow})`, result: sumL }, toNum(c.base.truck) || null, { formula: `SUM(N${svcStartRow}:N${svcEndRow})`, result: sumN }]
        .forEach((v, ci) => { const cell = styleRange(svcTotRow, 2 + ci, svcTotRow, 2 + ci, { fill: mkFill(totColFills[ci]), font: mkFont(20, [0, 3, 4, 6, 10, 12].includes(ci)), align: { horizontal: "center", vertical: "middle" } }); cell.value = v; if (typeof v === "number" || (v && v.formula)) cell.numFmt = "#,##0"; });

      styleRange(sec3Row, 2, sec3Row, 14, { fill: mkFill(COLORS.blue), font: mkFont(28, true), align: { horizontal: "center", vertical: "middle" }, border: false }).value = `สรุปจำนวนอุบัติเหตุ ผู้เสียชีวิต ผู้บาดเจ็บ ประจำวันที่ ${dInfo.full}`;
      styleRange(accH1Row, 2, accH2Row, 2, { fill: mkFill(COLORS.yellow), font: mkFont(20, true), align: { horizontal: "center", vertical: "middle" } }).value = "หน่วยงาน";
      styleRange(accH1Row, 3, accH1Row, 6, { fill: mkFill(COLORS.yellow), font: mkFont(20, true), align: { horizontal: "center", vertical: "middle" } }).value = "จำนวนอุบัติเหตุ (ครั้ง)";
      styleRange(accH1Row, 7, accH1Row, 10, { fill: mkFill(COLORS.yellow), font: mkFont(20, true), align: { horizontal: "center", vertical: "middle" } }).value = "เสียชีวิต (ราย)";
      styleRange(accH1Row, 11, accH1Row, 14, { fill: mkFill(COLORS.yellow), font: mkFont(20, true), align: { horizontal: "center", vertical: "middle" } }).value = "บาดเจ็บ (ราย)";
      const accSpans = [[3, 4], [5, 6], [7, 8], [9, 10], [11, 12], [13, 14]];
      ["ประจำวัน", `สะสม ${dIdx + 1} วัน`, "ประจำวัน", `สะสม ${dIdx + 1} วัน`, "ประจำวัน", `สะสม ${dIdx + 1} วัน`].forEach((lbl, i) => { styleRange(accH2Row, accSpans[i][0], accH2Row, accSpans[i][1], { fill: mkFill(COLORS.yellow), font: mkFont(20, true), align: { horizontal: "center", vertical: "middle" } }).value = lbl; });

      UNITS.forEach((u, ui) => {
        const r = accStartRow + ui, cur = curAcc[ui], cu = cum.byUnit[ui];
        styleRange(r, 2, r, 2, { fill: mkFill(COLORS.white), font: mkFont(20, true), align: { horizontal: "left", vertical: "middle", indent: 1 } }).value = u;
        [excelNumOrDash(cur.event), cu.event > 0 ? cu.event : "-", excelNumOrDash(cur.dead), cu.dead > 0 ? cu.dead : "-", excelNumOrDash(cur.hurt), cu.hurt > 0 ? cu.hurt : "-"]
          .forEach((v, pi) => { const cell = styleRange(r, accSpans[pi][0], r, accSpans[pi][1], { fill: mkFill(COLORS.white), font: mkFont(20, true), align: { horizontal: "center", vertical: "middle" } }); cell.value = v; if (typeof v === "number") cell.numFmt = "#,##0"; });
      });
      styleRange(accTotRow, 2, accTotRow, 2, { fill: mkFill(COLORS.orange), font: mkFont(20, true), align: { horizontal: "center", vertical: "middle" } }).value = "รวม";
      const accColsLetters = ["C", "E", "G", "I", "K", "M"], accEndLetters = ["D", "F", "H", "J", "L", "N"], accRes = [daily.event, cum.event, daily.dead, cum.dead, daily.hurt, cum.hurt];
      accSpans.forEach(([c1, c2], pi) => { const cell = styleRange(accTotRow, c1, accTotRow, c2, { fill: mkFill(COLORS.orange), font: mkFont(18, true), align: { horizontal: "center", vertical: "middle" } }); cell.value = { formula: `SUM(${accColsLetters[pi]}${accStartRow}:${accEndLetters[pi]}${accEndRow})`, result: accRes[pi] }; cell.numFmt = "#,##0"; });

      styleRange(f1Row, 2, f1Row, 6, { fill: mkFill(COLORS.navy), font: mkFont(24, true, "FFFFFF"), align: { horizontal: "center", vertical: "middle" }, border: false }).value = "รายงานโดย";
      styleRange(f2Row, 2, f2Row, 6, { fill: mkFill(COLORS.navy), font: mkFont(24, true, "FFFFFF"), align: { horizontal: "center", vertical: "middle" }, border: false }).value = reportAgencyFooterV11(agency);
      styleRange(f3Row, 2, f3Row, 6, { fill: mkFill(COLORS.navy), font: mkFont(24, true, "FFFFFF"), align: { horizontal: "center", vertical: "middle" }, border: false }).value = `ข้อมูล ณ วันที่ ${dInfo.cutoff}`;
      ws.mergeCells(f1Row, 7, f3Row, 14);
      ws.addImage(footerImgId, { tl: { col: 6, row: f1Row - 1 }, br: { col: 14, row: f3Row }, editAs: "oneCell" });
    }

    const fname = getBaseFileName(days[c.selectedDay]) + ".xlsx";
    const buffer = await wb.xlsx.writeBuffer();
    return {buffer,fname};
}

async function exportExcel(scope) {
  await preloadAssetsAndFont();
  if (typeof ExcelJS === "undefined") { showToast("ไม่สามารถโหลด ExcelJS ได้"); return; }
  showToast("กำลังสร้างไฟล์ Excel รูปแบบต้นฉบับ...");
  try {
    const {buffer,fname}=await buildReportExcelV26();
    if(scope.campaignId!==activeCampaignIdV3()||!reportReadyV3()||scope.signature!==reportSignatureV3()||scope.isCurrent?.()===false)return;
    const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = fname; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    showToast("ดาวน์โหลด Excel เรียบร้อย");
    logExport("xlsx",fname,"",scope.campaignId);
  } catch (err) {
    showToast("เกิดข้อผิดพลาดในการสร้าง Excel");
  }
}
