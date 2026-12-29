// เรียก Google Apps Script Web App
// ใช้ Content-Type: text/plain เพื่อเลี่ยง CORS preflight ซึ่ง Apps Script ไม่รองรับ

function isApiEnabled() { return Boolean(APP_CONFIG.API_URL); }

async function apiCall(action, data) {
  if (!isApiEnabled()) throw new Error("api_not_configured");
  const res = await fetch(APP_CONFIG.API_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action, data })
  });
  if (!res.ok) throw new Error("api_http_error");
  const out = await res.json();
  if (!out.ok) throw new Error(out.error || "api_error");
  return out.result;
}
