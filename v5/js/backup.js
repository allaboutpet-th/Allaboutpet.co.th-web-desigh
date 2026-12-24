/* ---------- orders taken by the Cloudflare copy while Supabase is over quota (cloudflare/worker.js) ---------- */
import { FALLBACK } from './spinConfig.js';

export async function backupApi(path, { body, code } = {}) {
  const r = await fetch(FALLBACK + path, { method: body ? 'POST' : 'GET', signal: AbortSignal.timeout(10000),
    headers: { ...(body && { 'Content-Type': 'application/json' }), ...(code && { 'X-Staff-Code': encodeURIComponent(code) }) },
    body: body && JSON.stringify(body) }).catch(() => null);
  const data = await r?.json().catch(() => null);
  if (!r?.ok) throw Object.assign(new Error(data?.error || 'ต่อระบบสำรองไม่ได้ ลองอีกครั้ง'), { status: r?.status });
  return data;
}

/* one request id per distinct cart + contact, so pressing again never makes a second order */
let last = '', req = '';
export function backupOrder(items, contact) {
  const now = JSON.stringify([items, contact]);
  if (now !== last) { last = now; req = crypto.randomUUID(); }
  return backupApi('/order', { body: { req, items, contact } });
}
