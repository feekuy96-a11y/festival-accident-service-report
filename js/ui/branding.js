// System Appearance & Branding Persistence (theme affects outer shell ONLY)
const DEFAULT_BRAND = {
  ...DEFAULT_THEME_V16,
  systemTitle: "",
  agencyName: "",
  logoDataUri: ""
};
function loadBrand() {
  try {
    const cached = takeStartupJSONV16("brand",BRAND_KEY);
    if (cached) {
      const parsed = { ...DEFAULT_BRAND, ...cached };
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
  paintThemeShellV16(brand,store.activeFestival);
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
