// System Appearance & Branding Persistence (theme affects outer shell ONLY)
const BRAND_KEY = "pattani_doh_brand_v1";
const DEFAULT_BRAND = {
  theme: "minimal",
  autoFestivalTheme: true,
  nyPalette: "ny_coral",
  skPalette: "sk_aqua",
  systemTitle: "DOH Pattani",
  agencyName: "แขวงทางหลวงปัตตานี",
  logoDataUri: ""
};
function loadBrand() {
  try {
    const raw = localStorage.getItem(BRAND_KEY);
    if (raw) {
      const parsed = { ...DEFAULT_BRAND, ...JSON.parse(raw) };
      if (!parsed._minimalDefaultMigrated) {
        parsed.theme = "minimal";
        parsed._minimalDefaultMigrated = true;
        localStorage.setItem(BRAND_KEY, JSON.stringify(parsed));
      }
      return parsed;
    }
  } catch (e) {}
  return { ...DEFAULT_BRAND, _minimalDefaultMigrated: true };
}
let brand = loadBrand();
function saveBrand() {
  brand.updatedAt = new Date().toISOString();
  try { localStorage.setItem(BRAND_KEY, JSON.stringify(brand)); } catch (e) {}
  enqueueBrandSync();
}
function applyBrandUI() {
  document.body.setAttribute("data-theme", brand.theme || "minimal");
  const autoFest = brand.autoFestivalTheme !== false;
  document.body.classList.toggle("auto-festival-theme", autoFest);
  const tAuto = document.getElementById("toggleAutoFestivalTheme");
  if (tAuto) tAuto.checked = autoFest;
  document.getElementById("sideSystemLabel").textContent = brand.systemTitle || DEFAULT_BRAND.systemTitle;
  document.getElementById("sideAgencyLabel").textContent = brand.agencyName || DEFAULT_BRAND.agencyName;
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
    btn.classList.toggle("active", btn.dataset.themeChoice === (brand.theme || "minimal"));
  });
}
