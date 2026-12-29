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
    throw e;
  }
}

let assetsReady=null;
function loadReportDataUrisV3(){if(!assetsReady)assetsReady=Promise.all(["banner", "mascot", "footer"].map(n => fetchDataUri(`assets/images/${n}.jpg`)))
  .then(([b,m,f])=>{if(!b||!m||!f)throw Error('report_image_missing');ASSET_BANNER=b;ASSET_MASCOT=m;ASSET_FOOTER=f;}).catch(e=>{assetsReady=null;throw e;});return assetsReady;}

function loadImage(src) {
  return new Promise((resolve,reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(Error('report_image_decode_failed'));
    img.src = src;
  });
}

let reportAssetPromiseV3=null,reportAssetsLoadedV3=false;
function preloadAssetsAndFont(){if(!reportAssetPromiseV3)reportAssetPromiseV3=loadReportAssetsV3().catch(e=>{reportAssetPromiseV3=null;assetsReady=null;reportAssetsLoadedV3=false;throw e;});return reportAssetPromiseV3;}
async function loadReportAssetsV3() {
  await loadReportDataUrisV3();
  const [banner, mascot, footer] = await Promise.all([
    loadImage(ASSET_BANNER),
    loadImage(ASSET_MASCOT),
    loadImage(ASSET_FOOTER)
  ]);
  loadedAssets.banner = banner;
  loadedAssets.mascot = mascot;
  loadedAssets.footer = footer;
  if(!document.fonts?.load)throw Error('report_font_unavailable');
  const fonts=await Promise.all([document.fonts.load('400 32px "TH SarabunPSK"'),document.fonts.load('700 32px "TH SarabunPSK"')]);
  if(fonts.some(list=>!list.length||list.some(font=>font.status!=='loaded')))throw Error('report_font_unavailable');
  await document.fonts.ready;
  reportAssetsLoadedV3=true;if(currentPage==="export"&&reportReadyV3())renderReportCanvas();
}

const FEATURE_LIBRARIES_V3={chart:"https://cdn.jsdelivr.net/npm/chart.js@4.4.3/dist/chart.umd.min.js",excel:"https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js",pdf:"https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"};
const featureLoadsV3=new Map();
function ensureFeatureLibraryV3(key){
 if((key==="chart"&&typeof Chart!=="undefined")||(key==="excel"&&typeof ExcelJS!=="undefined")||(key==="pdf"&&window.jspdf))return Promise.resolve();
 if(featureLoadsV3.has(key))return featureLoadsV3.get(key);
 const promise=new Promise((resolve,reject)=>{const script=document.createElement("script");script.src=FEATURE_LIBRARIES_V3[key];script.async=true;script.onload=resolve;script.onerror=()=>{script.remove();featureLoadsV3.delete(key);reject(Error("feature_load_failed"));};document.head.appendChild(script);});
 featureLoadsV3.set(key,promise);return promise;
}
