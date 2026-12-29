// ซิงก์ข้อมูลกับ Google Sheets / Drive
// หลักการ: บันทึกลงเบราว์เซอร์ก่อนเสมอ -> เข้าคิว -> ส่งขึ้นเซิร์ฟเวอร์ (ออฟไลน์ก็ไม่หาย)
const QUEUE_KEY = "pattani_doh_pending_queue_v1";
let _syncTimer = null;
let _syncInFlight = false;

function readQueue() {
  try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || "{}"); } catch (e) { return {}; }
}
function writeQueue(q) {
  try { localStorage.setItem(QUEUE_KEY, JSON.stringify(q)); }
  catch (e) { showToast("พื้นที่เบราว์เซอร์เต็ม ข้อมูลอาจยังไม่ถูกส่ง"); }
}

function enqueue(key, action, data) {
  if (!isApiEnabled()) return;
  const q = readQueue();
  q[key] = { action, data, stamp: `${Date.now()}_${Math.random()}` };
  writeQueue(q);
  if (_syncTimer) clearTimeout(_syncTimer);
  _syncTimer = setTimeout(flushSyncQueue, 1200);
}

function enqueueDaySync(campaignId, iso, rec) {
  if (!rec.updatedAt) rec.updatedAt = new Date().toISOString();
  saveStore();
  enqueue(`day:${campaignId}:${iso}`, "upsertDay",
    { campaignId, reportDate: iso, units: UNITS, record: rec });
}

function campaignMeta(campaignId) {
  const cut = campaignId.lastIndexOf("_");
  return { campaignId, festival: campaignId.slice(0, cut), yearBE: Number(campaignId.slice(cut + 1)) };
}

function enqueueConfigSync(campaignId) {
  const id = campaignId || campaignKey(store.activeFestival, store.activeYearBE);
  const c = store.campaigns[id];
  if (!c) return;
  if (!campaignId) c.configUpdatedAt = new Date().toISOString();
  saveStore();
  enqueue(`config:${id}`, "saveConfig", {
    ...campaignMeta(id), startDate: c.startDate, endDate: c.endDate, base: c.base,
    updatedAt: c.configUpdatedAt
  });
}

// ล้างข้อมูลทั้งรอบ: ลบคิวรายวันที่ค้างอยู่ แล้วแจ้งเซิร์ฟเวอร์
function enqueueCampaignReset(campaignId) {
  const c = store.campaigns[campaignId];
  c.resetAt = new Date().toISOString();
  saveStore();
  const q = readQueue();
  Object.keys(q).forEach(k => {
    if (k.startsWith(`day:${campaignId}:`) || k === `reset:${campaignId}`) delete q[k];
  });
  writeQueue(q);
  enqueue(`reset:${campaignId}`, "resetCampaign", { campaignId, resetAt: c.resetAt });
}

function enqueueBrandSync() {
  const { logoDataUri, logoUpdatedAt, ...settings } = brand;
  enqueue("brand", "saveBrand", settings);
}
function enqueueLogoSync(fileName) {
  brand.logoUpdatedAt = new Date().toISOString();
  saveBrand();
  enqueue("logo", "saveLogo",
    { dataUri: brand.logoDataUri, fileName: fileName || "", updatedAt: brand.logoUpdatedAt });
}

async function flushSyncQueue() {
  if (_syncInFlight || !isApiEnabled()) return;
  _syncInFlight = true;
  try {
    for (;;) {
      const q = readQueue();
      const key = Object.keys(q)[0];
      if (!key) break;
      const item = q[key];
      await apiCall(item.action, item.data);
      const cur = readQueue();
      if (cur[key] && cur[key].stamp === item.stamp) { delete cur[key]; writeQueue(cur); }
    }
  } catch (e) {
    console.warn("sync failed", e);
  } finally {
    _syncInFlight = false;
  }
}

// ส่งรายงานเป็นไฟล์เก็บใน Drive และบันทึกประวัติการส่งออก
function logExport(format, fileName, dataUri) {
  if (!isApiEnabled()) return;
  apiCall("logExport", {
    format, fileName, dataUri: dataUri || "",
    campaignId: campaignKey(store.activeFestival, store.activeYearBE)
  }).catch(() => showToast("บันทึกสำเนารายงานลง Drive ไม่สำเร็จ"));
}

// หลังกู้คืน JSON: ให้ข้อมูลที่กู้คืนแทนที่ข้อมูลบนเซิร์ฟเวอร์
function pushWholeStore() {
  Object.entries(store.campaigns).forEach(([id, c]) => {
    enqueueCampaignReset(id);
    const stamp = new Date(Date.parse(c.resetAt) + 1).toISOString();
    c.configUpdatedAt = stamp;
    enqueueConfigSync(id);
    Object.entries(c.records || {}).forEach(([iso, rec]) => {
      rec.updatedAt = stamp;
      enqueueDaySync(id, iso, rec);
    });
  });
}

// รวมข้อมูลจากเซิร์ฟเวอร์ (ค่าที่ใหม่กว่าชนะ, ค่าที่ยังรอส่งไม่ถูกเขียนทับ)
function mergeRemoteCampaign(id, remote) {
  const meta = campaignMeta(id);
  if (!store.campaigns[id]) store.campaigns[id] = createEmptyCampaign(meta.festival, meta.yearBE);
  const c = store.campaigns[id];
  const q = readQueue();
  const cfg = remote.config;

  if (cfg && cfg.updatedAt && !q[`config:${id}`] && cfg.updatedAt > (c.configUpdatedAt || "")) {
    c.startDate = cfg.startDate;
    c.endDate = cfg.endDate;
    c.base = cfg.base;
    c.configUpdatedAt = cfg.updatedAt;
  }
  if (remote.resetAt && remote.resetAt > (c.resetAt || "")) {
    Object.entries(c.records).forEach(([iso, r]) => {
      if ((r.updatedAt || "") <= remote.resetAt) delete c.records[iso];
    });
    c.resetAt = remote.resetAt;
  }
  Object.entries(remote.records).forEach(([iso, r]) => {
    const local = c.records[iso];
    if (q[`day:${id}:${iso}`]) return;
    if (!local || r.updatedAt > (local.updatedAt || "")) c.records[iso] = r;
  });
}

// ส่งข้อมูลที่มีเฉพาะในเครื่องนี้ (หรือใหม่กว่า) ขึ้นเซิร์ฟเวอร์
function pushLocalChanges(remoteCampaigns) {
  const q = readQueue();
  Object.entries(store.campaigns).forEach(([id, c]) => {
    const remote = remoteCampaigns[id] || { records: {} };
    const remoteCfgAt = (remote.config && remote.config.updatedAt) || "";
    if (!q[`config:${id}`] && c.configUpdatedAt && c.configUpdatedAt > remoteCfgAt) enqueueConfigSync(id);
    Object.entries(c.records).forEach(([iso, rec]) => {
      if (!rec.updatedAt || q[`day:${id}:${iso}`]) return;
      const r = remote.records[iso];
      if (!r || rec.updatedAt > r.updatedAt) enqueueDaySync(id, iso, rec);
    });
  });
}

async function mergeRemoteBrand(state) {
  const q = readQueue();
  let changed = false;
  if (state.brand && !q.brand && (state.brand.updatedAt || "") > (brand.updatedAt || "")) {
    brand = { ...brand, ...state.brand };
    changed = true;
  }
  const logo = state.logo;
  if (logo && !q.logo && logo.updatedAt > (brand.logoUpdatedAt || "")) {
    brand.logoDataUri = logo.hasFile ? await apiCall("getLogo") : "";
    brand.logoUpdatedAt = logo.updatedAt;
    changed = true;
  }
  if (changed) {
    try { localStorage.setItem(BRAND_KEY, JSON.stringify(brand)); } catch (e) {}
    applyBrandUI();
  }
}

let _pulling = false;
async function pullRemoteState() {
  if (!isApiEnabled() || _pulling) return;
  _pulling = true;
  try {
    await flushSyncQueue();
    const state = await apiCall("getState");
    const before = JSON.stringify(store.campaigns);
    Object.entries(state.campaigns).forEach(([id, remote]) => mergeRemoteCampaign(id, remote));
    getActiveCampaign();
    pushLocalChanges(state.campaigns);
    saveStore();
    await mergeRemoteBrand(state);
    document.getElementById("connModeBadge").textContent = "Google Sheets Connected";
    if (JSON.stringify(store.campaigns) !== before) refreshWhenIdle();
  } catch (e) {
    console.warn("pull failed", e);
  } finally {
    _pulling = false;
  }
}

// ไม่วาดหน้าจอใหม่ขณะผู้ใช้กำลังพิมพ์
function refreshWhenIdle() {
  const el = document.activeElement;
  if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) {
    el.addEventListener("blur", () => setTimeout(refreshWhenIdle, 100), { once: true });
    return;
  }
  syncAllUI();
}

function startSync() {
  if (!isApiEnabled()) return;
  pullRemoteState();
  window.addEventListener("online", pullRemoteState);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) pullRemoteState(); });
  setInterval(() => { if (!document.hidden) pullRemoteState(); }, 60000);
}
