'use strict';
window.PNApi = (() => {
  const reads = new Set(['summary','settings','records','stats']);
  const writes = new Set(['accident.create','service.create','record.update','settings.save','logo.upload']);
  class ApiError extends Error {
    constructor(code,message,retryable=false){super(message);this.code=code;this.retryable=retryable;}
  }
  function url(){
    const raw=window.PN_HOLIDAY_CONFIG?.apiEndpoint?.trim();
    if(!raw) throw new ApiError('UNCONFIGURED','ยังไม่ได้ตั้งค่า URL ของ API');
    let u; try{u=new URL(raw,location.href);}catch{throw new ApiError('CONFIG','URL API ไม่ถูกต้อง');}
    if(u.protocol!=='https:' && !(u.protocol==='http:'&&['localhost','127.0.0.1'].includes(u.hostname)))throw new ApiError('CONFIG','ต้องใช้ API ผ่าน HTTPS');
    if(u.username||u.password||u.hash)throw new ApiError('CONFIG','URL API ไม่ถูกต้อง');
    return u;
  }
  async function request(u,options){
    let res;
    try{res=await fetch(u,{...options,cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(18000)});}
    catch{throw new ApiError('NETWORK','เชื่อมต่อ API ไม่สำเร็จ กรุณาลองใหม่',true);}
    let obj;try{obj=await res.json();}catch{throw new ApiError('RESPONSE','API ตอบกลับไม่ถูกต้อง กรุณาตรวจสอบการเชื่อมต่อ',true);}
    if(!obj||typeof obj.success!=='boolean'||!Object.hasOwn(obj,'data')||!Object.hasOwn(obj,'error'))throw new ApiError('RESPONSE','รูปแบบข้อมูลจาก API ไม่ถูกต้อง',true);
    if(!res.ok||!obj.success){const e=obj.error||{};throw new ApiError(String(e.code||'API'),typeof e.message==='string'?e.message:'API ไม่สามารถทำรายการได้',e.retryable===true||res.status>=500);}
    return obj.data;
  }
  async function get(action,params={}){
    if(!reads.has(action))throw new ApiError('ACTION','คำสั่ง API ไม่รองรับ'); const u=url();u.searchParams.set('action',action);
    for(const[k,v] of Object.entries(params)){if(v!==''&&v!==null&&v!==undefined)u.searchParams.set(k,String(v));}
    return request(u,{method:'GET'});
  }
  async function post(action,requestId,payload){
    if(!writes.has(action)||typeof requestId!=='string'||!requestId||!payload||typeof payload!=='object')throw new ApiError('ACTION','คำสั่งบันทึกไม่ถูกต้อง');
    return request(url(),{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({action,requestId,payload})});
  }
  return Object.freeze({get,post,ApiError,configured:()=>!!window.PN_HOLIDAY_CONFIG?.apiEndpoint?.trim()});
})();
