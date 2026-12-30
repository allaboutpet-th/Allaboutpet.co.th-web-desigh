/* Server helpers for paying through the LINE OA (Vercel functions in /api).
   Secrets come only from Vercel Environment Variables, never from the site's own files:
     LINE_CHANNEL_SECRET, LINE_CHANNEL_ACCESS_TOKEN  (Messaging API channel of the OA)
     DB_PROXY_KEY                                    (long random key; its sha256 is in supabase/bolt/gate.sql; calls the shop_line_* functions)
     EASYSLIP_API_KEY                                (optional: checks slips automatically)
     PAY_PROMPTPAY_ID, PAY_BANK_CODE, PAY_BANK_ACCOUNT (where the money goes; slips are matched to the account)
     LINE_STAFF_TO                                   (optional: LINE user/group id told about each payment) */
import { createHmac, timingSafeEqual } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import qrcode from '../v5/js/vendor/qrcode.js';

export const SUPABASE_URL = 'https://raavloowfyaskgdtujki.supabase.co';
const env = k => process.env[k] || '';
export const ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJhYXZsb293Znlhc2tnZHR1amtpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTg1MDUxMzAsImV4cCI6MjExNDA4MTEzMH0.xBFooq3tdamEVjFa0p4C9ZWKvBTgQxMI6x7YvYuM0-0'; // public key, same as v5/js/spinConfig.js
/* the database's service_role key stays inside it: secret calls go through public.svc (supabase/bolt/gate.sql) */
export const svc = (fn, args, key) => fetch(`${SUPABASE_URL}/rest/v1/rpc/svc`, {
  method: 'POST', headers: { apikey: ANON_KEY, 'x-proxy-key': key, 'Content-Type': 'application/json' },
  body: JSON.stringify({ p_fn: fn, p_args: args }), signal: AbortSignal.timeout(10000),
});

export async function rpc(fn, args) {
  const key = env('DB_PROXY_KEY') || env('PROXY_KEY');
  if (!key) throw Error('DB_PROXY_KEY missing');
  const r = await svc(fn, args, key);
  const body = await r.json().catch(() => null);
  if (!r.ok) throw Error(`${fn}: ${body?.message || r.status}`);
  return body;
}

/* ---------- LINE ---------- */
export function validSignature(raw, sig) {
  const secret = env('LINE_CHANNEL_SECRET');
  if (!secret || !sig) return false;
  const want = createHmac('sha256', secret).update(raw).digest();
  let got; try { got = Buffer.from(sig, 'base64'); } catch { return false; }
  return got.length === want.length && timingSafeEqual(got, want);
}
async function line(path, body) {
  const r = await fetch('https://api.line.me/v2/bot/message/' + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env('LINE_CHANNEL_ACCESS_TOKEN') },
    body: JSON.stringify(body), signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) console.error('LINE', path, r.status, await r.text().catch(() => ''));
}
const msg = m => typeof m === 'string' ? { type: 'text', text: m } : m;
export const reply = (token, ...m) => token && line('reply', { replyToken: token, messages: m.map(msg) });
export const tellStaff = text => env('LINE_STAFF_TO') && line('push', { to: env('LINE_STAFF_TO'), messages: [msg(text)] });

export async function lineImage(id) {
  const r = await fetch('https://api-data.line.me/v2/bot/message/' + encodeURIComponent(id) + '/content', {
    headers: { Authorization: 'Bearer ' + env('LINE_CHANNEL_ACCESS_TOKEN') }, signal: AbortSignal.timeout(12000) });
  if (!r.ok) return null;
  const buf = Buffer.from(await r.arrayBuffer());
  return buf.length && buf.length <= 4194304 ? { buf, type: r.headers.get('content-type') || 'image/jpeg' } : null;
}

/* ---------- slip check (EasySlip, same rules as the old site) ---------- */
export async function checkSlip(img, total, issuedAt) {
  const key = env('EASYSLIP_API_KEY'), bank = env('PAY_BANK_CODE'), acct = env('PAY_BANK_ACCOUNT').replace(/\D/g, '');
  if (!key) return { why: 'ยังไม่ได้ตั้งค่าตรวจสลิปอัตโนมัติ' };
  if (!/^\d{3}$/.test(bank) || !/^\d{8,20}$/.test(acct)) return { why: 'ยังไม่ได้ตั้งค่าบัญชีรับเงิน' };
  const form = new FormData();
  form.append('image', new Blob([img.buf], { type: img.type }), 'slip');
  form.append('matchAccount', 'true');
  form.append('matchAmount', total.toFixed(2));
  form.append('checkDuplicate', 'true');
  const r = await fetch('https://api.easyslip.com/v2/verify/bank', {
    method: 'POST', headers: { Authorization: 'Bearer ' + key }, body: form, signal: AbortSignal.timeout(15000) }).catch(() => null);
  if (!r?.ok) return { why: 'ตรวจสลิปอัตโนมัติไม่สำเร็จ' };
  const res = await r.json().catch(() => null), s = res?.data, a = s?.matchedAccount, ref = s?.rawSlip?.transRef, at = Date.parse(s?.rawSlip?.date ?? '');
  if (res?.success !== true) return { why: 'อ่านสลิปไม่ได้' };
  if (s.isDuplicate !== false) return { why: 'สลิปนี้เคยใช้แล้ว' };
  if (s.isAmountMatched !== true || typeof s.amountInSlip !== 'number' || Math.round(s.amountInSlip * 100) !== Math.round(total * 100)) return { why: 'ยอดในสลิปไม่ตรงกับออเดอร์' };
  if (a?.bank?.code !== bank || a.bankNumber?.replace(/[ -]/g, '') !== acct) return { why: 'บัญชีผู้รับไม่ตรงกับร้าน' };
  if (!Number.isFinite(at) || at < Math.floor(issuedAt / 1000) * 1000 - 60000 || at > Date.now() + 60000) return { why: 'เวลาในสลิปไม่ตรงกับออเดอร์' };
  if (typeof ref !== 'string' || !ref.trim() || ref.length > 128) return { why: 'อ่านเลขอ้างอิงสลิปไม่ได้' };
  return { ref: ref.trim(), amount: s.amountInSlip, slip: { ref: ref.trim(), amount: s.amountInSlip, date: s.rawSlip.date } };
}

/* ---------- PromptPay QR (EMVCo), with the amount filled in ---------- */
const tlv = (id, v) => id + String(v.length).padStart(2, '0') + v;
function crc16(s) {
  let c = 0xffff;
  for (const ch of Buffer.from(s, 'ascii')) { c ^= ch << 8; for (let i = 0; i < 8; i++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff; }
  return c.toString(16).toUpperCase().padStart(4, '0');
}
export function promptpay(id, amount) {
  const d = String(id).replace(/\D/g, '');
  const acc = d.length === 10 ? tlv('01', '0066' + d.slice(1)) : d.length === 13 ? tlv('02', d) : d.length === 15 ? tlv('03', d) : null;
  if (!acc) throw Error('PAY_PROMPTPAY_ID must be a 10-digit phone, 13-digit ID or 15-digit e-wallet');
  const body = tlv('00', '01') + tlv('01', '12') + tlv('29', tlv('00', 'A000000677010111') + acc) + tlv('58', 'TH') +
    tlv('53', '764') + tlv('54', amount.toFixed(2)) + '6304';
  return body + crc16(body);
}
// the QR link in the chat is signed, so nobody can make the shop's QR show another amount
export const qrSig = (no, amount) => createHmac('sha256', 'pay-qr:' + env('LINE_CHANNEL_SECRET')).update(no + '|' + amount).digest('hex').slice(0, 32);

/* ---------- a QR as a PNG (no packages: zlib + a CRC table) ---------- */
const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = b => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t, 'ascii'), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, c]); };
export function qrPng(text, scale = 10, margin = 4) {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(), size = (n + margin * 2) * scale, raw = Buffer.alloc((size + 1) * size, 255);
  for (let y = 0; y < size; y++) {
    raw[y * (size + 1)] = 0;
    const r = Math.floor(y / scale) - margin;
    for (let x = 0; x < size; x++) { const c = Math.floor(x / scale) - margin; if (r >= 0 && c >= 0 && r < n && c < n && q.isDark(r, c)) raw[y * (size + 1) + 1 + x] = 0; }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

export const baht = n => '฿' + Number(n).toLocaleString('th-TH');
