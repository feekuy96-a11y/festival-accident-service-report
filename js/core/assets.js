// รูปประกอบรายงาน: อยู่ใน assets/images แล้วแปลงเป็น data URI ตอนโหลด (Canvas และ Excel ต้องใช้)
let ASSET_BANNER = "", ASSET_MASCOT = "", ASSET_FOOTER = "";

async function fetchDataUri(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(res.status);
    const blob = await res.blob();
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch (e) {
    console.warn("โหลดรูปไม่สำเร็จ", url, e);
    return "";
  }
}

const assetsReady = Promise.all(["banner", "mascot", "footer"].map(n => fetchDataUri(`assets/images/${n}.jpg`)))
  .then(([b, m, f]) => { ASSET_BANNER = b; ASSET_MASCOT = m; ASSET_FOOTER = f; });

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function preloadAssetsAndFont() {
  await assetsReady;
  const [banner, mascot, footer] = await Promise.all([
    loadImage(ASSET_BANNER),
    loadImage(ASSET_MASCOT),
    loadImage(ASSET_FOOTER)
  ]);
  loadedAssets.banner = banner;
  loadedAssets.mascot = mascot;
  loadedAssets.footer = footer;
  try {
    if (document.fonts && document.fonts.load) {
      await Promise.all([
        document.fonts.load('400 32px "TH SarabunPSK"'),
        document.fonts.load('700 32px "TH SarabunPSK"')
      ]);
      await document.fonts.ready;
    }
  } catch (e) {}
  renderReportCanvas();
}
