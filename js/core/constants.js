
const TH_MONTHS_FULL = [
  "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
  "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"
];
const TH_MONTHS_SHORT = [
  "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
  "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."
];
const UNITS = [
  "หมวดทางหลวงโคกโพธิ์",
  "หมวดทางหลวงหนองจิก",
  "หมวดทางหลวงปะนาเระ",
  "หมวดทางหลวงสายบุรี",
  "หมวดทางหลวงยะรัง"
];
const YEARS_BE = [2569, 2570, 2571, 2572, 2573, 2574, 2575];
const STORAGE_KEY = "pattani_doh_festival_system_v2";
const MAX_DAYS = 31;

// Official DOH Report Colors (strictly preserved for Excel/Canvas/PDF/JPG)
const COLORS = {
  navy: "#203764",
  blue: "#9BC2E6",
  yellow: "#FFD966",
  orange: "#F4B084",
  lightBlue: "#DDEBF7",
  lightYellow: "#FFF2CC",
  white: "#FFFFFF",
  border: "#000000",
  text: "#000000"
};

const loadedAssets = { banner: null, mascot: null, footer: null };
let trendChartInstance = null;
let unitChartInstance = null;
let toastTimer = null;
let currentPage = "dashboard";
