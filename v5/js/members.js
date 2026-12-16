/* Members on this site (api/member.js + Supabase shop_members): sign-up, sign-in, Google / LINE, sign-out.
   Same exports as shared-members.js (which sent everything to the old site), so the login page (auth.js) only swaps its import.
   The session is an httpOnly cookie the page never sees; this module only keeps the member the server returned. */
const API = '/api/member';
const socialKey = 'shop-social', signupKey = 'shop-social-signup';
let member = null;

async function api(body, ms = 20000) {
  const r = await fetch(API, { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body), signal: AbortSignal.timeout(ms) }).catch(() => null);
  const data = r ? await r.json().catch(() => ({})) : {};
  if (!r?.ok) throw Error(data.error || 'ติดต่อระบบสมาชิกไม่ได้ กรุณาลองอีกครั้ง');
  return data;
}
const took = data => { if (!data.member) throw Error('ตรวจสอบบัญชีไม่สำเร็จ'); member = data.member; localStorage.removeItem('aap-me'); return member; };

export const currentMember = () => member;
export function leaveShop() {
  member = null;
  fetch(API, { method: 'POST', credentials: 'same-origin', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: '{"action":"logout"}' }).catch(() => {});
}
/* kept for the old import list: signing in no longer goes through another site */
export async function connect() { location.hash = 'login'; }

export async function loginHere(login, password) {
  try { took(await api({ action: 'login', login, password })); }
  catch (e) { throw /ไม่ถูกต้อง|รอสักครู่|ไม่พร้อม|ขัดข้อง/.test(e.message) ? e : Error('ติดต่อระบบสมาชิกไม่ได้ กรุณาลองอีกครั้ง'); }
}
export async function registerHere(fields) { took(await api({ ...fields, action: 'register' })); }

const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const rand = () => b64url(crypto.getRandomValues(new Uint8Array(32)));
export async function socialStart(provider) {
  const ids = await api({ action: 'social-ids' }, 12000), id = ids[provider];
  if (!id) throw Error(provider === 'line' ? 'ยังเปิดเข้าสู่ระบบด้วย LINE ไม่ได้' : 'ยังเปิดเข้าสู่ระบบด้วย Google ไม่ได้');
  const state = rand(), nonce = rand(), verifier = rand();
  const challenge = b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  sessionStorage.setItem(socialKey, JSON.stringify({ provider, state, nonce, verifier, until: Date.now() + 600000 }));
  const url = new URL(provider === 'google' ? 'https://accounts.google.com/o/oauth2/v2/auth' : 'https://access.line.me/oauth2/v2.1/authorize');
  url.search = new URLSearchParams({ client_id: id, redirect_uri: location.origin + '/', response_type: 'code',
    scope: provider === 'google' ? 'openid email profile' : 'openid profile', state, nonce, code_challenge_method: 'S256', code_challenge: challenge }).toString();
  if (provider === 'google') url.searchParams.set('prompt', 'select_account');
  location.assign(url.href);
}
/* no account yet → the login page asks first (pendingSignup), then signupAccept() makes it */
export const pendingSignup = () => { try { const p = JSON.parse(sessionStorage.getItem(signupKey) || 'null'); return p && p.until > Date.now() ? p : null; } catch { return null; } };
export function signupCancel() { sessionStorage.removeItem(signupKey); }
export async function signupAccept() {
  const p = pendingSignup(); if (!p) throw Error('หมดเวลา กรุณากดปุ่มอีกครั้ง');
  const data = await api({ action: 'social-register', provider: p.provider, token: p.token });
  sessionStorage.removeItem(signupKey); took(data);
}

/* back from Google / LINE (?code=…&state=…) */
async function socialBack() {
  const q = new URLSearchParams(location.search);
  if (!q.has('state') || !(q.has('code') || q.has('error'))) return;
  history.replaceState(null, '', location.pathname + '#login');
  const f = JSON.parse(sessionStorage.getItem(socialKey) || 'null'); sessionStorage.removeItem(socialKey);
  if (!f || f.until <= Date.now() || f.state !== q.get('state')) throw Error('หมดเวลา กรุณากดปุ่มอีกครั้ง');
  if (q.has('error')) throw Error('ยกเลิกการเข้าสู่ระบบแล้ว');
  const r = await api({ action: 'social', provider: f.provider, code: q.get('code'), verifier: f.verifier, nonce: f.nonce });
  if (r.register) { sessionStorage.setItem(signupKey, JSON.stringify({ provider: f.provider, token: r.register, name: r.name || '', until: Date.now() + 540000 })); return; }
  took(r); history.replaceState(null, '', location.pathname + '#profile');
}

try { await socialBack(); } catch (e) { sessionStorage.setItem('shop-error-msg', e.message); }
try { if (!member) member = (await api({ action: 'me' }, 8000)).member || null; } catch { member = null; }
