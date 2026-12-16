/* Members on this site: sign-up, sign-in (username or phone + password, or Google / LINE), the signed-in member, sign-out.
   POST /api/member  {action: 'me' | 'login' | 'register' | 'logout' | 'social-ids' | 'social' | 'social-register', ...}
   The session is an httpOnly cookie (aap_m, 30 days); the database keeps only its sha256.
   Passwords are scrypt "salt:hash" like the old site, so imported members keep their passwords.
   Vercel Environment Variables (never in the site's files):
     SUPABASE_SECRET_KEY                                    (already set for the LINE payments)
     GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET     (Google sign-in; same client as the old site)
     LINE_LOGIN_CHANNEL_ID, LINE_LOGIN_CHANNEL_SECRET       (LINE Login channel; same as the old site)
     MEMBER_ORIGINS  (optional) other addresses that show this site through a rewrite, e.g. https://allaboutpet.co.th
   The Google / LINE redirect URI is this site's root with a slash, e.g. https://allaboutpet.co.th/ */
import { createHash, createPublicKey, randomBytes, scryptSync, timingSafeEqual, verify } from 'node:crypto';

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://axyvtwvoyhalgrjgasvp.supabase.co';
const env = k => process.env[k] || '';
const COOKIE = 'aap_m', DAYS = 30;
const sha = v => createHash('sha256').update(v).digest('hex');
const rand = () => randomBytes(32).toString('hex');
class Fail extends Error { constructor(status, message) { super(message); this.status = status; } }

async function rpc(fn, args) {
  const key = env('SUPABASE_SECRET_KEY'); if (!key) throw new Fail(503, 'ระบบสมาชิกยังไม่พร้อม (ยังไม่ได้ตั้ง SUPABASE_SECRET_KEY)');
  let r; try {
    r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: 'POST', signal: AbortSignal.timeout(10000),
      headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
  } catch { throw new Fail(503, 'ติดต่อระบบสมาชิกไม่ได้ กรุณาลองอีกครั้ง'); }
  const body = await r.json().catch(() => null);
  if (r.ok) return body;
  if (body?.code === 'PGRST202') throw new Fail(503, 'ระบบสมาชิกยังไม่พร้อม (ยังไม่ได้รัน SQL 20261222000000_member_auth.sql)');
  const status = { P0409: 409, P0410: 410, P0400: 400 }[body?.code];
  if (status) throw new Fail(status, body.message);
  console.error('member rpc', fn, r.status, body?.message);
  throw new Fail(503, 'ระบบสมาชิกขัดข้อง กรุณาลองอีกครั้ง');
}

/* ---------- passwords (same as the old site: scrypt, 16-byte hex salt, 64-byte key) ---------- */
const hashPassword = pw => { const salt = randomBytes(16).toString('hex'); return salt + ':' + scryptSync(pw, salt, 64).toString('hex'); };
const DUMMY = '0'.repeat(32) + ':' + '0'.repeat(128);
function passwordOk(pw, stored) {
  try { if (pw.length > 256) return false; const [salt, h] = stored.split(':'); return timingSafeEqual(Buffer.from(h, 'hex'), scryptSync(pw, salt, 64)); }
  catch { return false; }
}

/* ---------- Google / LINE (the same checks the old site made) ---------- */
const PROVIDER = {
  google: { id: () => env('GOOGLE_OAUTH_CLIENT_ID'), secret: () => env('GOOGLE_OAUTH_CLIENT_SECRET'), token: 'https://oauth2.googleapis.com/token' },
  line: { id: () => env('LINE_LOGIN_CHANNEL_ID'), secret: () => env('LINE_LOGIN_CHANNEL_SECRET'), token: 'https://api.line.me/oauth2/v2.1/token' },
};
async function postForm(url, fields) {
  const r = await fetch(url, { method: 'POST', body: new URLSearchParams(fields), cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Fail(502, 'เชื่อมต่อ Google หรือ LINE ไม่สำเร็จ กรุณาลองใหม่');
  return r.json();
}
async function googleClaims(token) {
  const pieces = token.split('.');
  if (pieces.length !== 3 || pieces.some(p => !/^[A-Za-z0-9_-]+$/.test(p))) throw Error('bad token');
  const [head, body, sig] = pieces, header = JSON.parse(Buffer.from(head, 'base64url').toString('utf8'));
  if (header.alg !== 'RS256' || typeof header.kid !== 'string') throw Error('bad alg');
  const r = await fetch('https://www.googleapis.com/oauth2/v3/certs', { redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw Error('certs');
  const key = (await r.json()).keys?.find(k => k.kid === header.kid && k.kty === 'RSA' && k.alg === 'RS256' && k.use === 'sig');
  if (!key || !verify('RSA-SHA256', Buffer.from(head + '.' + body), createPublicKey({ key, format: 'jwk' }), Buffer.from(sig, 'base64url'))) throw Error('bad signature');
  return JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
}
const clean = (v, max) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : '';
async function socialIdentity(provider, origin, code, verifier, nonce) {
  const p = PROVIDER[provider], id = p.id(), secret = p.secret();
  if (!id || !secret) throw new Fail(503, provider === 'line' ? 'ยังเปิดเข้าสู่ระบบด้วย LINE ไม่ได้' : 'ยังเปิดเข้าสู่ระบบด้วย Google ไม่ได้');
  if (typeof code !== 'string' || !code || code.length > 2048 || typeof verifier !== 'string' || !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier) ||
      typeof nonce !== 'string' || !/^[A-Za-z0-9_-]{16,128}$/.test(nonce)) throw new Fail(400, 'คำขอไม่ถูกต้อง');
  const token = await postForm(p.token, { grant_type: 'authorization_code', code, redirect_uri: origin + '/', client_id: id, client_secret: secret, code_verifier: verifier });
  if (typeof token.id_token !== 'string' || token.id_token.length > 16384) throw new Fail(502, 'เชื่อมต่อ Google หรือ LINE ไม่สำเร็จ กรุณาลองใหม่');
  const google = provider === 'google';
  let c; try { c = google ? await googleClaims(token.id_token) : await postForm('https://api.line.me/oauth2/v2.1/verify', { id_token: token.id_token, client_id: id, nonce }); }
  catch (e) { if (e instanceof Fail) throw e; throw new Fail(502, 'ตรวจสอบบัญชี Google หรือ LINE ไม่ผ่าน'); }
  const issuer = google ? ['https://accounts.google.com', 'accounts.google.com'].includes(String(c.iss)) : c.iss === 'https://access.line.me';
  const sub = c.sub;
  if (!issuer || c.aud !== id || (c.azp !== undefined && c.azp !== id) || c.nonce !== nonce || typeof c.exp !== 'number' || c.exp * 1000 <= Date.now() ||
      typeof sub !== 'string' || !(google ? /^[A-Za-z0-9_-]{1,255}$/.test(sub) : /^U[0-9a-f]{32}$/.test(sub))) throw new Fail(502, 'ตรวจสอบบัญชี Google หรือ LINE ไม่ผ่าน');
  const email = typeof c.email === 'string' ? c.email.trim().toLowerCase() : '';
  return { subject: sub, name: clean(c.name, 120) || 'สมาชิก All About Pet', firstName: clean(c.given_name, 80), lastName: clean(c.family_name, 80),
    email: google && c.email_verified === true && email.length <= 120 && /^\S+@\S+\.\S+$/.test(email) ? email : '' };
}

/* ---------- request helpers ---------- */
/* the page's own address, or one listed in MEMBER_ORIGINS (comma-separated, e.g. "https://allaboutpet.co.th,https://www.allaboutpet.co.th")
   for a domain that reaches this site through another host's rewrite (Render, while the DNS still points there) */
const extra = () => env('MEMBER_ORIGINS').split(',').map(v => v.trim()).filter(v => /^https:\/\/[a-z0-9.-]+$/.test(v));
function originOf(req) {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  const o = String(req.headers.origin || '');
  if (!o) return null;
  if (extra().includes(o)) return o;
  if (!host) return null;
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  return o === `https://${host}` || (local && o === `http://${host}`) ? o : null;
}
const cookieOf = req => (String(req.headers.cookie || '').match(/(?:^|;\s*)aap_m=([0-9a-f]{64})(?:;|$)/) || [])[1] || null;
function setCookie(res, origin, token) {
  const secure = origin.startsWith('https://') ? '; Secure' : '';
  res.setHeader('Set-Cookie', token ? `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${DAYS * 86400}${secure}`
    : `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`);
}
async function bodyOf(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  let raw = typeof req.body === 'string' ? req.body : Buffer.isBuffer(req.body) ? req.body.toString('utf8') : '';
  if (!raw && typeof req.on === 'function') raw = await new Promise((ok, no) => { let s = ''; req.on('data', d => { s += d; if (s.length > 8000) no(new Fail(413, 'คำขอใหญ่เกินไป')); }); req.on('end', () => ok(s)); req.on('error', no); });
  if (raw.length > 8000) throw new Fail(413, 'คำขอใหญ่เกินไป');
  try { return JSON.parse(raw || '{}'); } catch { throw new Fail(400, 'คำขอไม่ถูกต้อง'); }
}
const ipOf = req => String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'local').split(',')[0].trim();
async function limit(req, kind, n, seconds) {
  if (!(await rpc('shop_auth_hit', { p_key: sha(kind + ':' + ipOf(req)), p_limit: n, p_window_s: seconds }))) throw new Fail(429, 'ลองหลายครั้งเกินไป กรุณารอสักครู่แล้วลองใหม่');
}
async function signIn(res, origin, memberId) {
  const token = rand(); const member = await rpc('shop_member_session_new', { p_member: memberId, p_token_hash: sha(token), p_days: DAYS });
  setCookie(res, origin, token); return { member };
}

/* ---------- actions ---------- */
async function act(req, res, origin, b) {
  switch (b.action) {
    case 'me': {
      const t = cookieOf(req); if (!t) return { member: null };
      const member = await rpc('shop_member_session', { p_token_hash: sha(t) }); if (!member) setCookie(res, origin, null);
      return { member: member || null };
    }
    case 'logout': { const t = cookieOf(req); if (t) await rpc('shop_member_session_end', { p_token_hash: sha(t) }); setCookie(res, origin, null); return { ok: true }; }
    case 'login': {
      await limit(req, 'login', 12, 900);
      const login = String(b.login || '').trim().toLowerCase(), pw = String(b.password || '');
      const found = login && login.length <= 120 ? await rpc('shop_member_login', { p_login: login }) : null;
      const valid = passwordOk(pw, found?.hash || DUMMY);
      if (!valid || !found) throw new Fail(401, 'ชื่อผู้ใช้ เบอร์โทร หรือรหัสผ่านไม่ถูกต้อง');
      return signIn(res, origin, found.id);
    }
    case 'register': {
      await limit(req, 'register', 12, 900);
      const f = k => String(b[k] || '').trim();
      const firstName = f('firstName'), lastName = f('lastName'), username = f('username').toLowerCase(), phone = f('phone'), email = f('email').toLowerCase(), pw = String(b.password || '');
      if (!firstName || !lastName || firstName.length > 80 || lastName.length > 80) throw new Fail(400, 'กรุณากรอกชื่อและนามสกุล ช่องละไม่เกิน 80 ตัวอักษร');
      if (!/^[a-z0-9][a-z0-9._-]{3,29}$/.test(username)) throw new Fail(400, 'ชื่อผู้ใช้ต้องเป็นภาษาอังกฤษหรือตัวเลข 4–30 ตัว');
      if (!/^0\d{8,9}$/.test(phone) || email.length > 120 || (email && !/^\S+@\S+\.\S+$/.test(email))) throw new Fail(400, 'ตรวจสอบเบอร์โทรและอีเมลอีกครั้ง');
      if (pw.length < 8 || pw.length > 256) throw new Fail(400, 'รหัสผ่านต้องมี 8–256 ตัวอักษร');
      if (b.consent !== true) throw new Fail(400, 'กรุณายอมรับนโยบายความเป็นส่วนตัว');
      const { id } = await rpc('shop_member_register', { p: { firstName, lastName, username, phone, email }, p_hash: hashPassword(pw) });
      return signIn(res, origin, id);
    }
    case 'social-ids': return { google: PROVIDER.google.id() || null, line: PROVIDER.line.id() || null };
    case 'social': {
      if (!PROVIDER[b.provider]) throw new Fail(400, 'คำขอไม่ถูกต้อง');
      await limit(req, 'social', 20, 900);
      const who = await socialIdentity(b.provider, origin, b.code, b.verifier, b.nonce);
      const found = await rpc('shop_member_social', { p_key: sha(b.provider + ':' + who.subject) });
      if (found) return signIn(res, origin, found.id);
      // no member yet: the page asks the customer first, then sends social-register with this token (10 minutes, once)
      const token = rand(); await rpc('shop_member_pending_put', { p_token_hash: sha(token), p_provider: b.provider, p_identity: who });
      return { register: token, name: who.name };
    }
    case 'social-register': {
      if (!PROVIDER[b.provider] || typeof b.token !== 'string' || !/^[0-9a-f]{64}$/.test(b.token)) throw new Fail(410, 'หมดเวลา กรุณากดปุ่มอีกครั้ง');
      const { id } = await rpc('shop_member_social_register', { p_token_hash: sha(b.token), p_provider: b.provider });
      return signIn(res, origin, id);
    }
    default: throw new Fail(400, 'คำขอไม่ถูกต้อง');
  }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const send = (status, body) => { res.statusCode = status; res.end(JSON.stringify(body)); };
  if (req.method !== 'POST') return send(405, { error: 'POST only' });
  const origin = originOf(req);   // same-site pages only: other sites cannot use a member's cookie
  if (!origin || !String(req.headers['content-type'] || '').startsWith('application/json')) return send(403, { error: 'คำขอไม่ถูกต้อง' });
  try { return send(200, await act(req, res, origin, await bodyOf(req))); }
  catch (e) {
    if (e instanceof Fail) return send(e.status, { error: e.message });
    console.error('member', e); return send(500, { error: 'ระบบสมาชิกขัดข้อง กรุณาลองอีกครั้ง' });
  }
}
