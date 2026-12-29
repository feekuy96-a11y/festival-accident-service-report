// System Appearance & Branding Persistence (theme affects outer shell ONLY)
const BRAND_KEY = "pattani_doh_brand_v1";
const DEFAULT_BRAND = {
  theme: "minimal",
  autoFestivalTheme: true,
  nyPalette: "ny_coral",
  skPalette: "sk_aqua",
  systemTitle: "",
  agencyName: "",
  logoDataUri: ""
};
function loadBrand() {
  try {
    const raw = localStorage.getItem(BRAND_KEY);
    if (raw) {
      const parsed = { ...DEFAULT_BRAND, ...JSON.parse(raw) };
      return parsed;
    }
  } catch (e) {}
  return { ...DEFAULT_BRAND };
}
let brand = loadBrand();
function saveBrand() {
  brand.updatedAt = new Date().toISOString();
  try { localStorage.setItem(BRAND_KEY, JSON.stringify(brand)); } catch (e) {}
  enqueueBrandSync();
}
function applyBrandUI() {
  const autoFest = brand.autoFestivalTheme !== false;
  if (autoFest) document.body.removeAttribute("data-theme");
  else document.body.setAttribute("data-theme", brand.theme || "minimal");
  document.body.classList.toggle("auto-festival-theme", autoFest);
  const tAuto = document.getElementById("toggleAutoFestivalTheme");
  if (tAuto) tAuto.checked = autoFest;
  const switchState = document.getElementById("festivalThemeSwitchState");
  if (switchState) switchState.textContent = autoFest ? "เปิด" : "ปิด";
  document.getElementById("sideSystemLabel").textContent = brand.systemTitle || "ระบบรายงานช่วงเทศกาล";
  document.getElementById("sideAgencyLabel").textContent = brand.agencyName || "แขวงทางหลวงปัตตานี";
  const tInp = document.getElementById("setSystemTitle");
  const aInp = document.getElementById("setAgencyName");
  if (tInp && document.activeElement !== tInp) tInp.value = brand.systemTitle || "";
  if (aInp && document.activeElement !== aInp) aInp.value = brand.agencyName || "";

  const hasLogo = Boolean(brand.logoDataUri);
  ["sideLogoImg", "logoPreviewImg"].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.src = hasLogo ? brand.logoDataUri : "";
    el.classList.toggle("hidden", !hasLogo);
  });
  ["sideLogoDefault", "logoPreviewDefault"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle("hidden", hasLogo);
  });
  renderFestivalPalettePicker();
  document.querySelectorAll("[data-theme-choice]").forEach(btn => {
    const chosen = btn.dataset.themeChoice === (brand.theme || "minimal");
    btn.classList.toggle("active", chosen);
    btn.setAttribute("aria-pressed", String(chosen));
  });
}
