// the old main site's member system on Render (all-about-pet.onrender.com). Members now live on this site (members.js); kept for the back office import only.
const origin = 'https://all-about-pet.onrender.com';
const hex = bytes => Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('');
const storeKey = 'shop-customer-session';
const staffKey = 'shop-staff-session';
let staffSession = JSON.parse(sessionStorage.getItem(staffKey) || 'null');
let stopFeed;
let member;
let expiry;
export const currentMember = () => Date.now() < expiry ? member : null;
export function leaveShop() {
  sessionStorage.removeItem(storeKey);
  member = null;
}
export function leaveStaff() {
  stopFeed?.();
  staffSession = null;
  sessionStorage.removeItem(staffKey);
}

export async function connect(scope) {
  const verifier = hex(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  sessionStorage.setItem('shop-pending', JSON.stringify({scope,verifier,until:Date.now()+600000}));
  // shop = this site's address, so the main site sends the customer back here (it only accepts the shops on its list)
  location.assign(origin + '/shop-link/#' + new URLSearchParams({scope,challenge:hex(new Uint8Array(digest)),shop:location.origin}));
}

async function read(access) {
  const response = await fetch(origin+'/api/shop-link/', {
    method:'POST', credentials:'omit', cache:'no-store',
    headers:{'Content-Type':'application/json'}, body:JSON.stringify(access),
    signal:AbortSignal.timeout(12000)
  });
  if (!response.ok) throw Error('กรุณาเชื่อมบัญชีอีกครั้ง');
  return response.json();
}

export async function loginHere(login,password) {
  const verifier = hex(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier));
  const response = await fetch(origin+'/api/shop-link/',{
    method:'POST', credentials:'omit', cache:'no-store',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action:'login',login,password,challenge:hex(new Uint8Array(digest))}),
    signal:AbortSignal.timeout(20000)
  }).catch(() => null);
  if (response?.status === 401) throw Error('ชื่อผู้ใช้ เบอร์โทร หรือรหัสผ่านไม่ถูกต้อง');
  if (response?.status === 429) throw Error('ลองเข้าสู่ระบบหลายครั้ง กรุณารอสักครู่');
  if (!response?.ok) throw Error('ติดต่อระบบสมาชิกไม่ได้ กรุณาลองอีกครั้ง');
  const {ticket} = await response.json();
  const access = {ticket,verifier};
  const data = await read(access);
  if (!data.member) throw Error('ตรวจสอบบัญชีไม่สำเร็จ');
  sessionStorage.setItem(storeKey,JSON.stringify(access));
  localStorage.removeItem('aap-me');
  member = data.member;
  expiry = data.expires;
}

/* ---------- Google / LINE straight from this site ----------
   The button goes to Google or LINE directly and comes back to this site (redirect URI = this site's root).
   The main site never shows up: it only swaps the code for the member (it holds the secrets) and returns a ticket. */
const socialKey = 'shop-social';
const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const rand = () => b64url(crypto.getRandomValues(new Uint8Array(32)));
async function api(body, ms = 20000) {
  const response = await fetch(origin + '/api/shop-link/', {
    method:'POST', credentials:'omit', cache:'no-store', headers:{'Content-Type':'application/json'},
    body:JSON.stringify(body), signal:AbortSignal.timeout(ms)
  }).catch(() => null);
  const data = response ? await response.json().catch(() => ({})) : {};
  if (!response?.ok) throw Error(data.error || 'ติดต่อระบบสมาชิกไม่ได้ กรุณาลองอีกครั้ง');
  return data;
}
async function useTicket(ticket, verifier) {
  const access = {ticket, verifier};
  const data = await read(access);
  if (!data.member) throw Error('ตรวจสอบบัญชีไม่สำเร็จ');
  sessionStorage.setItem(storeKey, JSON.stringify(access));
  localStorage.removeItem('aap-me');
  member = data.member;
  expiry = data.expires;
}
/* sign-up form filled in on this site; the main site makes the member and returns a ticket */
export async function registerHere(fields) {
  const verifier = hex(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const {ticket} = await api({...fields, action:'register', challenge:hex(new Uint8Array(digest))});
  await useTicket(ticket, verifier);
}
export async function socialStart(provider) {
  const ids = await api({action:'social-ids'}, 12000);
  const id = ids[provider];
  if (!id) throw Error(provider === 'line' ? 'ยังเปิดเข้าสู่ระบบด้วย LINE ไม่ได้' : 'ยังเปิดเข้าสู่ระบบด้วย Google ไม่ได้');
  const state = rand(), nonce = rand(), verifier = rand();
  const challenge = b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  sessionStorage.setItem(socialKey, JSON.stringify({provider, state, nonce, verifier, until:Date.now() + 600000}));
  const url = new URL(provider === 'google' ? 'https://accounts.google.com/o/oauth2/v2/auth' : 'https://access.line.me/oauth2/v2.1/authorize');
  url.search = new URLSearchParams({client_id:id, redirect_uri:location.origin + '/', response_type:'code',
    scope:provider === 'google' ? 'openid email profile' : 'openid profile', state, nonce,
    code_challenge_method:'S256', code_challenge:challenge}).toString();
  if (provider === 'google') url.searchParams.set('prompt', 'select_account');
  location.assign(url.href);
}
/* no account yet → the login page asks first (pendingSignup), then signupAccept() makes it */
export const pendingSignup = () => { try { const p = JSON.parse(sessionStorage.getItem('shop-social-signup') || 'null'); return p && p.until > Date.now() ? p : null; } catch { return null; } };
export function signupCancel() { sessionStorage.removeItem('shop-social-signup'); }
export async function signupAccept() {
  const p = pendingSignup(); if (!p) throw Error('หมดเวลา กรุณากดปุ่มอีกครั้ง');
  const verifier = hex(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const {ticket} = await api({action:'social-register', provider:p.provider, token:p.token, challenge:hex(new Uint8Array(digest))});
  sessionStorage.removeItem('shop-social-signup');
  await useTicket(ticket, verifier);
}
async function socialBack() {
  const q = new URLSearchParams(location.search);
  if (!q.has('state') || !(q.has('code') || q.has('error'))) return;
  history.replaceState(null, '', location.pathname + '#login');
  const f = JSON.parse(sessionStorage.getItem(socialKey) || 'null');
  sessionStorage.removeItem(socialKey);
  if (!f || f.until <= Date.now() || f.state !== q.get('state')) throw Error('หมดเวลา กรุณากดปุ่มอีกครั้ง');
  if (q.has('error')) { sessionStorage.setItem('shop-error-msg', 'ยกเลิกการเข้าสู่ระบบแล้ว'); return; }
  const verifier = hex(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const r = await api({action:'social', provider:f.provider, code:q.get('code'), verifier:f.verifier, nonce:f.nonce, challenge:hex(new Uint8Array(digest))});
  if (r.register) { sessionStorage.setItem('shop-social-signup', JSON.stringify({provider:f.provider, token:r.register, name:r.name || '', until:Date.now() + 540000})); return; }
  await useTicket(r.ticket, verifier);
  history.replaceState(null, '', location.pathname + '#profile');
}

async function resume() {
  try { await socialBack(); } catch (e) { sessionStorage.setItem('shop-error-msg', e.message); }
  const ticket = new URLSearchParams(location.hash.slice(1)).get('shop-ticket');
  if (ticket) {
    const pending = JSON.parse(sessionStorage.getItem('shop-pending') || 'null');
    sessionStorage.removeItem('shop-pending');
    history.replaceState(null,'','#login');
    if (!pending || pending.until <= Date.now()) throw Error('หมดเวลา');
    const access = {ticket, verifier:pending.verifier};
    if (pending.scope === 'staff') {
      staffSession = access;
      sessionStorage.setItem(staffKey,JSON.stringify(access));
      history.replaceState(null,'','#admin-customers');
    } else {
      const data = await read(access);
      if (!data.member) throw Error('บัญชีไม่ถูกต้อง');
      sessionStorage.setItem(storeKey, JSON.stringify(access));
      localStorage.removeItem('aap-me');
      member = data.member;
      expiry = data.expires;
      history.replaceState(null,'','#profile');
    }
  }
  if (!member && sessionStorage.getItem(storeKey)) {
    const data = await read(JSON.parse(sessionStorage.getItem(storeKey)));
    member = data.member;
    expiry = data.expires;
  }
}
try { await resume(); } catch {
  leaveShop();
  if (location.hash === '#login') sessionStorage.setItem('shop-error','1');
}

export function memberPanel(root) {
  stopFeed?.();
  root.innerHTML = `<style>
    #shopMembers .member-grid {display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin:16px 0}
    #shopMembers .member-grid button {border:2px solid black;padding:10px;text-align:left;font:inherit;cursor:pointer}
    #shopMembers .member-grid b {display:block;font-size:1.55rem}
    #shopMembers .member-table {background:white;border:2px solid black;max-height:460px;overflow:auto;margin:12px 0}
    #shopMembers table {width:100%;min-width:670px;table-layout:auto;border-collapse:collapse;text-align:left}
    #shopMembers th {position:sticky;top:0;background:black;color:white}
    #shopMembers td,#shopMembers th {padding:12px;white-space:nowrap;text-align:left;border-bottom:1px solid #ddd}
    #shopMembers td:first-child {font-weight:700}
    #shopMembers tr:nth-child(even){background:#faf8f3}
  </style>
  <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
    <h2>สมาชิก</h2>
    <a class="abtn" href="${origin}/admin/members/" target="_blank" rel="noopener">จัดการสมาชิกและคะแนน ↗</a>
  </div>
  <p role="status">กำลังเชื่อมข้อมูลสมาชิก…</p>
  <div class="member-grid" data-counts></div>
  <div data-list hidden><div class="ofil"><input type="search" placeholder="ค้นหาชื่อหรือเบอร์สมาชิก" aria-label="ค้นหาสมาชิก">
    <button class="abtn" data-refresh>รีเฟรช</button></div>
    <div class="member-table"><table><thead><tr><th>ชื่อสมาชิก</th><th>โทรศัพท์</th><th>ช่องทาง</th><th>วันและเวลาสมัคร</th><th>คะแนน</th></tr></thead><tbody></tbody></table></div>
  </div>`;
  const $ = q => root.querySelector(q);
  const status = $('[role=status]'), list = $('[data-list]');
  const access = staffSession;
  const labels = {all:'สมาชิกจริงทั้งหมด',line:'LINE',google:'Google',form:'กรอกแบบฟอร์ม',other:'อื่น ๆ',test:'สมาชิกทดลอง'};
  const colors = {all:'#ffdbe5',line:'#b8f4c9',google:'#c4e1ff',form:'#e3d0ff',test:'#ffe7a3'};
  let filter = 'all', data, controller, retry;
  function render() {
    const counts = $('[data-counts]');
    counts.replaceChildren();
    ['all','line','google','form','test'].forEach((key) => {
      const btn = document.createElement('button');
      btn.style.background = colors[key];
      btn.style.color = 'black';
      btn.disabled = !data;
      btn.setAttribute('aria-pressed',String(filter === key));
      if (filter === key) btn.style.boxShadow = '3px 3px black';
      btn.textContent = labels[key];
      const total = document.createElement('b');
      total.textContent = data ? (key === 'all' ? data.rows.length-data.counts.test : data.counts[key]) : '—';
      btn.append(total);
      btn.onclick = () => { filter = key; render(); };
      counts.append(btn);
    });
    list.hidden = !data;
    const tbody = $('tbody');
    tbody.replaceChildren();
    if (!data) return;
    const query = $('input').value.trim().toLowerCase();
    for (const r of data.rows) {
      if (filter === 'all' ? r.channel === 'test' : r.channel !== filter) continue;
      if (!(r.name+' '+r.phone).toLowerCase().includes(query)) continue;
      const tr = tbody.insertRow();
      for (const value of [r.name || '—',r.phone || '—',labels[r.channel],r.joined || '—',r.points]) {
        tr.insertCell().textContent = value;
      }
    }
    if (!tbody.rows.length) {
      const cell = tbody.insertRow().insertCell();
      cell.colSpan = 5;
      cell.textContent = 'ไม่พบสมาชิก';
    }
  }
  render();
  function signedOut() {
    status.textContent = 'ต้องใช้บัญชีพนักงานที่มีสิทธิ์อ่านสมาชิก ';
    const link = document.createElement('a');
    link.href = '#admin-customers';
    link.textContent = 'เข้าสู่ระบบพนักงาน';
    link.onclick = e => { e.preventDefault(); connect('staff'); };
    status.append(link);
  }
  if (!access) {
    if (!sessionStorage.getItem('shop-staff-attempt')) {
      sessionStorage.setItem('shop-staff-attempt','1');
      connect('staff');
    } else signedOut();
    return;
  }
  const observer = new MutationObserver(() => { if (!root.isConnected) stop(); });
  observer.observe(document.body,{childList:true,subtree:true});
  function stop() {
    observer.disconnect();
    clearTimeout(retry);
    controller?.abort();
    if (stopFeed === stop) stopFeed = null;
  }
  stopFeed = stop;
  async function update() {
    clearTimeout(retry);
    controller?.abort();
    controller = new AbortController();
    const {signal} = controller;
    try {
      const response = await fetch(origin+'/api/shop-link/', {
        method:'POST',credentials:'omit',cache:'no-store',signal,
        headers:{'Content-Type':'application/json'},body:JSON.stringify({...access,live:true})
      });
      if (signal.aborted) return;
      if (response.status === 401 || response.status === 403) {
        leaveStaff();
        data = null;
        render();
        signedOut();
        return;
      }
      if (!response.ok) throw Error();
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = '';
      while (!signal.aborted) {
        const {done,value} = await reader.read();
        if (done || signal.aborted) break;
        const lines = (buffer+value).split('\n');
        buffer = lines.pop();
        for (const line of lines) {
          if (!line) continue;
          data = JSON.parse(line);
          status.textContent = 'เชื่อมต่อแล้ว · อัปเดตล่าสุด '+new Date().toLocaleTimeString('th-TH');
          render();
        }
      }
    } catch {
      if (signal.aborted) return;
      data = null;
      render();
      status.textContent = 'กำลังเชื่อมต่อใหม่…';
    }
    if (!signal.aborted) retry = setTimeout(update,2000);
  }
  $('input').oninput = render;
  $('[data-refresh]').onclick = update;
  update();
}
