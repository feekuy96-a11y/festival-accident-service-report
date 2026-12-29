function exportJpg(scope) {
  const c=committedCampaignV3(), days = getDayList(c);
  try {
    const canvas = renderReportCanvas();
    const a = document.createElement("a");
    const fname = getBaseFileName(days[c.selectedDay]) + ".jpg";
    const dataUri=canvas.toDataURL("image/jpeg",0.96);a.href=dataUri; a.download = fname;
    document.body.appendChild(a); a.click(); a.remove();
    showToast("ดาวน์โหลด JPG เรียบร้อย");
    logExport("jpg",fname,dataUri,scope.campaignId);
  } catch (err) { showToast("เกิดข้อผิดพลาดในการสร้าง JPG"); }
}

function exportPdf(scope) {
  if (typeof window.jspdf === "undefined") { showToast("ไม่สามารถโหลด jsPDF ได้"); return; }
  const c=committedCampaignV3(), days = getDayList(c);
  try {
    const canvas = renderReportCanvas();
    const imgData = canvas.toDataURL("image/jpeg", 0.96);
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageW = pdf.internal.pageSize.getWidth(), pageH = pdf.internal.pageSize.getHeight();
    const margin = 4;
    const ratio = Math.min((pageW - margin * 2) / canvas.width, (pageH - margin * 2) / canvas.height);
    const rW = canvas.width * ratio, rH = canvas.height * ratio;
    pdf.addImage(imgData, "JPEG", (pageW - rW) / 2, (pageH - rH) / 2, rW, rH);
    const fname = getBaseFileName(days[c.selectedDay]) + ".pdf";
    pdf.save(fname);
    showToast("ดาวน์โหลด PDF เรียบร้อย");
    logExport("pdf",fname,pdf.output("datauristring"),scope.campaignId);
  } catch (err) { showToast("เกิดข้อผิดพลาดในการสร้าง PDF"); }
}
