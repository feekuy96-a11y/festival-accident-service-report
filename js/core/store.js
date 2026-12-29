
function pad2(n) { return String(n).padStart(2, "0"); }
// All actual instants displayed in Thailand time; calendar-only dates use UTC carriers below.
const THAI_CLOCK_FORMATTER=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Bangkok",calendar:"gregory",numberingSystem:"latn",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"});
function thaiNowParts(now=new Date()){
 const o=Object.fromEntries(THAI_CLOCK_FORMATTER.formatToParts(now).filter(p=>p.type!=="literal").map(p=>[p.type,p.value]));
 return {year:Number(o.year),month:Number(o.month),day:Number(o.day),hour:o.hour,minute:o.minute,second:o.second,isoDate:o.year+"-"+o.month+"-"+o.day};
}

function toIsoDate(d) { return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`; }
function parseIsoDate(iso) {
  const parts = String(iso).split("-").map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return new Date(Date.UTC(2026, 11, 26));
  return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
}
function fmtThaiFull(d) { return `${d.getUTCDate()} ${TH_MONTHS_FULL[d.getUTCMonth()]} ${d.getUTCFullYear() + 543}`; }
function fmtThaiShort(d) { return `${d.getUTCDate()} ${TH_MONTHS_SHORT[d.getUTCMonth()]} ${String(d.getUTCFullYear() + 543).slice(-2)}`; }

function getDefaultDates(festival, yearBE) {
  const yearCE = Number(yearBE) - 543;
  if (festival === "เทศกาลสงกรานต์") {
    return { start: `${yearCE}-04-10`, end: `${yearCE}-04-19` };
  }
  return { start: `${yearCE - 1}-12-26`, end: `${yearCE}-01-04` };
}

function campaignKey(festival, yearBE) { return `${festival}_${yearBE}`; }
function emptyDay() {
  return {
    confirmedEmpty: false,
    svc: { centerUser: "", restCount: "", restUser: "", allCount: "", allUser: "", toiletUser: "", truckHelp: "", note: "" },
    acc: UNITS.map(() => ({ event: "", dead: "", hurt: "" }))
  };
}
function createEmptyCampaign(festival, yearBE) {
  const def = getDefaultDates(festival, yearBE);
  return {
    startDate: def.start,
    endDate: def.end,
    selectedDay: festival === "เทศกาลปีใหม่" && Number(yearBE) === 2570 ? 1 : 0,
    base: { staff: 55, center: 1, toilet: 5, truck: 8 },
    records: {}
  };
}
function loadStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.campaigns && parsed.activeFestival && parsed.activeYearBE) {
        if (!parsed._staff55Migrated) {
          Object.values(parsed.campaigns).forEach(camp => {
            if (camp && camp.base && Number(camp.base.staff) === 54) camp.base.staff = 55;
          });
          parsed._staff55Migrated = true;
        }
        return parsed;
      }
    }
  } catch (e) {}
  const st = { activeFestival: "เทศกาลปีใหม่", activeYearBE: 2570, campaigns: {} };
  st.campaigns[campaignKey("เทศกาลปีใหม่", 2570)] = createEmptyCampaign("เทศกาลปีใหม่", 2570);
  return st;
}
function saveStore() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(store)); } catch (e) {}
}

let store = loadStore();

function getActiveCampaign() {
  const key = campaignKey(store.activeFestival, store.activeYearBE);
  if (!store.campaigns[key]) store.campaigns[key] = createEmptyCampaign(store.activeFestival, store.activeYearBE);
  return store.campaigns[key];
}
function getDayList(campaign) {
  const start = parseIsoDate(campaign.startDate);
  let end = parseIsoDate(campaign.endDate);
  if (end < start) end = new Date(start.getTime());
  const list = [];
  let cur = new Date(start.getTime());
  let idx = 0;
  while (cur <= end && idx < MAX_DAYS) {
    const nextDay = new Date(Date.UTC(cur.getUTCFullYear(), cur.getUTCMonth(), cur.getUTCDate() + 1));
    list.push({
      idx,
      iso: toIsoDate(cur),
      date: new Date(cur.getTime()),
      label: `วันที่ ${idx + 1}`,
      full: fmtThaiFull(cur),
      short: fmtThaiShort(cur),
      cutoff: `${fmtThaiFull(nextDay)} เวลา 06.00 น.`
    });
    cur.setUTCDate(cur.getUTCDate() + 1);
    idx++;
  }
  return list;
}
function ensureRecord(campaign, iso) {
  if (!campaign.records[iso]) campaign.records[iso] = emptyDay();
  return campaign.records[iso];
}
function hasDayData(campaign, iso) {
  const r = campaign.records[iso];
  if (!r) return false;
  if (r.confirmedEmpty === true) return true;
  const s = r.svc || {};
  const anySvc = [s.centerUser, s.restCount, s.restUser, s.allCount, s.allUser, s.toiletUser, s.truckHelp].some(v => v !== "" && Number(v) > 0);
  const anyAcc = (r.acc || []).some(u => Number(u.event) > 0 || Number(u.dead) > 0 || Number(u.hurt) > 0);
  return anySvc || anyAcc;
}

function toNum(v) {
  if (v === "" || v === null || v === undefined) return 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}
function dashOrNum(n) { return n > 0 ? n.toLocaleString("en-US") : "-"; }
function dashOrVal(v) {
  if (v === "" || v === null || v === undefined) return "-";
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n.toLocaleString("en-US") : "-";
}
function excelNumOrDash(v) {
  if (v === "" || v === null || v === undefined) return "-";
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : "-";
}
function getBaseFileName(dayInfo) {
  return `สรุปอุบัติเหตุและการให้บริการช่วง${store.activeFestival} ปี ${store.activeYearBE} ข้อมูล ณ วันที่ ${dayInfo.short}`;
}

function computeDayTotals(campaign, iso) {
  const d = campaign.records[iso] || emptyDay();
  let event = 0, dead = 0, hurt = 0;
  d.acc.forEach(u => {
    event += toNum(u.event);
    dead += toNum(u.dead);
    hurt += toNum(u.hurt);
  });
  const svcPoint = toNum(d.svc.centerUser) + toNum(d.svc.allUser);
  const toilet = toNum(d.svc.toiletUser);
  const truckHelp = toNum(d.svc.truckHelp);
  const restUser = toNum(d.svc.restUser);
  const svcTotalAll = svcPoint + toilet + truckHelp + restUser;
  return { event, dead, hurt, svcPoint, toilet, truckHelp, restUser, svcTotalAll };
}
function computeCumulative(campaign, days, upToIdx) {
  let event = 0, dead = 0, hurt = 0, svcPoint = 0, toilet = 0, truckHelp = 0, restUser = 0, svcTotalAll = 0;
  const byUnit = UNITS.map(() => ({ event: 0, dead: 0, hurt: 0 }));
  for (let i = 0; i <= upToIdx; i++) {
    const iso = days[i].iso;
    const t = computeDayTotals(campaign, iso);
    event += t.event; dead += t.dead; hurt += t.hurt;
    svcPoint += t.svcPoint; toilet += t.toilet; truckHelp += t.truckHelp; restUser += t.restUser;
    svcTotalAll += t.svcTotalAll;
    const rec = campaign.records[iso] || emptyDay();
    rec.acc.forEach((u, ui) => {
      byUnit[ui].event += toNum(u.event);
      byUnit[ui].dead += toNum(u.dead);
      byUnit[ui].hurt += toNum(u.hurt);
    });
  }
  return { event, dead, hurt, svcPoint, toilet, truckHelp, restUser, svcTotalAll, byUnit };
}
