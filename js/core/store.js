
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
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso)) || parts.length !== 3 || parts.some(isNaN)) return new Date(NaN);
  const d=new Date(Date.UTC(parts[0],parts[1]-1,parts[2]));return toIsoDate(d)===iso?d:new Date(NaN);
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
function createEmptyCampaign(festival,yearBE){
 return {startDate:"",endDate:"",selectedDay:0,base:{staff:"",center:"",toilet:"",truck:""},records:{}};
}
function isGeneratedMockConfigV3(c,id){const cut=id.lastIndexOf('_'),d=getDefaultDates(id.slice(0,cut),Number(id.slice(cut+1)));return !c.configUpdatedAt&&!c.configRevision&&c.startDate===d.start&&c.endDate===d.end&&['staff','center','toilet','truck'].every((k,i)=>String(c.base?.[k])===String([55,1,5,8][i]));}
function loadStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.campaigns && parsed.activeFestival && parsed.activeYearBE) {
        for(const [id,camp] of Object.entries(parsed.campaigns)){if(camp&&isGeneratedMockConfigV3(camp,id)){camp.startDate="";camp.endDate="";camp.base={staff:"",center:"",toilet:"",truck:""};camp.selectedDay=0;}}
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
  if (!Number.isFinite(start.getTime())||!Number.isFinite(end.getTime())||end<start)return [];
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
// Timeline records a saved day, not the stricter official-report completeness gate.
function hasDayData(campaign, iso) {
  let r=campaign.records[iso];
  if(isApiEnabled()){const scope=_scopeStatusV2.get(activeCampaignIdV3());if(!scope?.verified||scope.held?.includes(iso))return false;r=campaign.committedRecords?.[iso];if(typeof r?.revision!=="string"||!r.revision)return false;}
  if(!r)return false;
  if(r.confirmedEmpty===true)return true;
  return ['centerUser','restCount','restUser','allCount','allUser','toiletUser','truckHelp'].some(k=>knownMetricV3(r.svc?.[k]))||UNITS.some((_,i)=>['event','dead','hurt'].some(k=>knownMetricV3(r.acc?.[i]?.[k])));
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
  return Number.isFinite(n) && n >= 0 ? n.toLocaleString("en-US") : "-";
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

// UI evidence distinguishes verified blank/unknown from actual explicit zero and positive partial totals.
function knownMetricV3(v){return v!==""&&v!==null&&v!==undefined&&Number.isFinite(Number(v))&&Number(v)>=0;}
function metricStatV3(c,days,field,unit=null){
 let sum=0,known=0,total=0;
 for(const day of days){const r=c.records[day.iso];let vals;
 if(field==="svcTotalAll")vals=["centerUser","allUser","toiletUser","truckHelp","restUser"].map(k=>r?.svc?.[k]);
 else vals=unit===null?UNITS.map((_,i)=>r?.acc?.[i]?.[field]):[r?.acc?.[unit]?.[field]];
 for(const value of vals){total++;if(knownMetricV3(value)){known++;sum+=Number(value);}else if(r?.confirmedEmpty===true){known++;}}
 }return {sum,known,total,complete:total>0&&known===total};
}
function metricTextV3(st){return st.complete?st.sum.toLocaleString("en-US"):st.sum>0?"≥"+st.sum.toLocaleString("en-US"):"—";}
function completeReportRecordV3(r){if(!r)return false;const all=[...['centerUser','restCount','restUser','allCount','allUser','toiletUser','truckHelp'].map(k=>r.svc?.[k]),...UNITS.flatMap((_,i)=>['event','dead','hurt'].map(k=>r.acc?.[i]?.[k]))];if(r.confirmedEmpty===true)return all.every(v=>!knownMetricV3(v)||Number(v)===0);return all.every(v=>knownMetricV3(v));}
function reportDayKnownV3(c,day){return !!day&&completeReportRecordV3(c.records[day.iso]);}
// Per-date local draft; no network mutation until the explicit confirmation.
function dailyNumericPresentV4(r){return !!r&&(['centerUser','restCount','restUser','allCount','allUser','toiletUser','truckHelp'].some(k=>knownMetricV3(r.svc?.[k]))||UNITS.some((_,i)=>['event','dead','hurt'].some(k=>knownMetricV3(r.acc?.[i]?.[k]))));}
function dailyDraftDirtyV4(r){return !!r&&(r._dailyDraftV4?.dirty===true||(!r._dailyDraftV4&&!!r.updatedAt&&r.updatedAt!==r.syncSourceUpdatedAt));}
function hasUnconfirmedDailyDraftsV4(id){const c=store.campaigns[id];return Object.values(c?.records||{}).some(dailyDraftDirtyV4);}
function persistDailyDraftV4(){try{localStorage.setItem(STORAGE_KEY,JSON.stringify(store));return true;}catch(e){showToast('พื้นที่เก็บร่างในเครื่องไม่เพียงพอ กรุณาอย่าเพิ่งปิดหน้าเว็บ');return false;}}
function beginDailyDraftV4(id,iso,r){if(r._dailyDraftV4?.dirty)return r._dailyDraftV4;const key='day:'+id+':'+iso,pending=isApiEnabled()?readQueue()[key]:null;const legacyDirty=dailyDraftDirtyV4(r);const baseRevision=pending?null:legacyDirty?(typeof r.revision==='string'?r.revision:null):isApiEnabled()?expectedRevision(key,'upsertDay',{campaignId:id}):'';r._dailyDraftV4={dirty:true,baseRevision,baseStamp:pending?.stamp||null,token:Date.now()+'_'+Math.random()};return r._dailyDraftV4;}
function touchDailyDraftV4(r){const previous=Date.parse(r.updatedAt)||0;r.updatedAt=new Date(Math.max(Date.now(),previous+1)).toISOString();return persistDailyDraftV4();}

