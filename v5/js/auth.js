import { currentMember, leaveShop, connect, loginHere, socialStart, registerHere, pendingSignup, signupAccept, signupCancel } from './shared-members.js';
/* Existing device accounts remain available separately from store accounts. */
import { PRODUCTS, bitURL } from './data.js';
import { RM, esc, toast } from './main.js';
import { icon, starburst, eyesSVG } from './fx.js';

const USERS = 'aap-users', ME = 'aap-me';
const users = () => { try { return JSON.parse(localStorage.getItem(USERS)) || {}; } catch { return {}; } };
export function me() { if (currentMember()) return currentMember(); const ph = localStorage.getItem(ME), u = ph && users()[ph]; return u ? { ...u, phone: ph } : null; }
const tell = () => dispatchEvent(new Event('aap-auth'));
export function logout() { leaveShop(); localStorage.removeItem(ME); tell(); }
/* styled sign-out: confirm sheet, then a quick "bye" card with a waving paw, then sign out */
export const OUT_BTN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>ออกจากระบบ';
export function signOut(done) {
  const u = me(), el = document.createElement('div'); el.className = 'bye'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'byeH');
  el.innerHTML = `<div class="bye__card"><p class="bye__k disp">SIGN OUT</p><h2 class="bye__h" id="byeH">ออกจากระบบใช่ไหม?</h2>
    <p>ตะกร้าและออเดอร์ของคุณ${u ? esc(firstName(u.name)) : ''} ยังเก็บไว้ เข้าสู่ระบบใหม่เมื่อไหร่ก็เจอเหมือนเดิม</p>
    <div class="bye__row"><button type="button" class="bye__yes" data-b="yes">${OUT_BTN}</button><button type="button" class="bye__no" data-b="no">อยู่ต่อ</button></div></div>`;
  document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('on'));
  const prev = document.activeElement; el.querySelector('[data-b="no"]').focus({ preventScroll: true });
  const shut = () => { el.classList.remove('on'); removeEventListener('keydown', onK); setTimeout(() => el.remove(), RM ? 0 : 250); };
  const onK = e => { if (e.key === 'Escape') { shut(); prev?.focus?.({ preventScroll: true }); } }; addEventListener('keydown', onK);
  el.addEventListener('click', e => { const b = e.target.closest('[data-b]');
    if (e.target === el || b?.dataset.b === 'no') { shut(); prev?.focus?.({ preventScroll: true }); return; }
    if (b?.dataset.b !== 'yes') return;
    el.querySelector('.bye__card').innerHTML = `<div class="bye__paw" aria-hidden="true"><svg viewBox="0 0 40 40"><ellipse cx="20" cy="27" rx="8" ry="7"/><circle cx="9" cy="17" r="4"/><circle cx="16" cy="9" r="4"/><circle cx="24" cy="9" r="4"/><circle cx="31" cy="17" r="4"/></svg></div>
      <p class="bye__big disp">SEE YOU!</p><h2 class="bye__h" id="byeH">ออกจากระบบแล้ว</h2><p>แล้วแวะมาเติมอาหารให้น้องใหม่นะ</p>`;
    el.classList.add('done'); logout();
    setTimeout(() => { shut(); done?.(); }, RM ? 600 : 1300); });
}

export const normPhone = v => { let d = String(v).replace(/\D/g, ''); if (d.startsWith('66') && d.length === 11) d = '0' + d.slice(2); return d; };
export const fmtPhone = d => d.length === 10 ? `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}` : d;
const graphemes = s => window.Intl?.Segmenter ? [...new Intl.Segmenter('th', { granularity: 'grapheme' }).segment(s)].map(x => x.segment) : Array.from(s);
export const firstName = n => n.trim().split(/\s+/)[0] || n;
export const initial = n => graphemes(n.trim().replace(/^[เแโใไ]/, ''))[0] || '?';

async function hash(pw, salt) {
  if (window.crypto?.subtle) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + '|' + pw)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
  let h = 0; for (const c of salt + '|' + pw) h = (h * 31 + c.charCodeAt(0)) | 0; return 'f' + h;
}
const wait = ms => new Promise(r => setTimeout(r, ms));
const letters = (line, off = 0) => graphemes(line).map((c, i) => c === ' ' ? '<i class="sp"> </i>' : `<i style="--k:${i + off}">${esc(c)}</i>`).join('');

const COPY = {
  signup: { big: ['JOIN', 'THE PACK'], h: 'สมัครสมาชิก', sub: 'กรอกแค่ 4 ช่อง ใช้เบอร์มือถือกับรหัสผ่านเข้าระบบ', btn: 'สมัครสมาชิก', busy: 'กำลังสมัคร…', alt: 'มีบัญชีแล้ว?', altA: 'เข้าสู่ระบบ', altH: '#login' },
  login: { big: ['HELLO', 'AGAIN'], h: 'เข้าสู่ระบบ', sub: 'ใช้เบอร์มือถือกับรหัสผ่านที่สมัครไว้', btn: 'เข้าสู่ระบบ', busy: 'กำลังเข้าสู่ระบบ…', alt: 'ยังไม่มีบัญชี?', altA: 'สมัครเลย', altH: '#signup' },
};

/* password strength, 0 empty · 1 weak · 2 medium · 3 strong. Any password is accepted; this only advises. */
const COMMON = /^(password|passw0rd|qwerty\w*|abc123|iloveyou|admin|letmein|111111|123123|000000|112233|asdf\w*)$/i;
export function strength(v, phone = '') {
  if (!v) return 0;
  const n = [...v].length, kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^\w\s\u0E00-\u0E7F]/, /[\u0E00-\u0E7F]/].filter(r => r.test(v)).length;
  const seq = '0123456789abcdefghijklmnopqrstuvwxyz', lw = v.toLowerCase();
  const plain = /^(.)\1*$/.test(v) || COMMON.test(v) || (n >= 4 && (seq.includes(lw) || [...seq].reverse().join('').includes(lw))) || (phone && v.replace(/\D/g, '').length >= 6 && phone.includes(v.replace(/\D/g, '')));
  if (plain || n < 6 || (n < 8 && kinds < 2)) return 1;
  if ((n >= 12 && kinds >= 2) || (n >= 10 && kinds >= 3) || n >= 16) return 3;
  return 2;
}

export function mountAuth(app, mode0) {
  let mode = mode0 === 'login' ? 'login' : 'signup', busy = false, wel = null;
  app.innerHTML = `<section class="auth" id="auth" data-mode="${mode}">
    <div class="grid-bg" aria-hidden="true"></div>
    <div class="auth__art" aria-hidden="true">
      <p class="auth__big disp" id="aBig"></p>
      <div class="auth__st st-a">${starburst('4 ช่อง', 'จบ!')}</div>
      <div class="auth__st st-b">${eyesSVG()}</div>
      <div class="drift">${['paw', 'spark', 'plus', 'paw', 'bolt'].map((k, i) => icon(k, 'dr' + (i % 3))).join('')}</div>
    </div>
    <div class="auth__card" id="aCard"></div>
  </section>`;
  const $ = s => app.querySelector(s), card = $('#aCard');

  function bigWords() { const c = COPY[mode]; $('#aBig').innerHTML = c.big.map((l, j) => `<span class="ln">${letters(l, j * 5)}</span>`).join(''); }

  /* ---------- logged-in view ---------- */
  function drawMe(u) {
    $('#auth').dataset.mode = 'me'; document.title = 'บัญชีของฉัน | ALLABOUTPET';
    $('#aBig').innerHTML = `<span class="ln">${letters('HI,')}</span><span class="ln">${letters(firstName(u.name).toUpperCase(), 3)}</span>`;
    card.innerHTML = `<div class="acct"><div class="acct__av" aria-hidden="true">${esc(initial(u.name))}</div>
      <h1 class="auth__h">สวัสดี คุณ${esc(firstName(u.name))}</h1>
      <dl class="acct__dl"><dt>ชื่อ</dt><dd>${esc(u.name)}</dd><dt>เบอร์มือถือ</dt><dd>${esc(fmtPhone(u.phone))}</dd><dt>อีเมล</dt><dd>${u.email ? esc(u.email) : '<span class="muted">ยังไม่ได้ใส่</span>'}</dd></dl>
      <a class="auth__go" href="#shop">ไปช้อปเลย <span aria-hidden="true">→</span></a>
      <a class="auth__ghost" href="#profile">ดูโปรไฟล์</a>
      <button class="outbtn" type="button" id="aOut">${OUT_BTN}</button></div>`;
    $('#aOut').onclick = () => signOut(() => { mode = 'login'; history.replaceState(null, '', '#login'); drawForm(); });
  }

  /* ---------- the form (one form, signup-only fields fold away on login) ---------- */
  function drawForm(keep = {}) {
    const c = COPY[mode]; $('#auth').dataset.mode = mode; bigWords();
    card.innerHTML = `<div class="tabs" role="group" aria-label="เลือก"><span class="tabs__ind" aria-hidden="true"></span>
        <a href="#signup" data-m="signup" ${mode === 'signup' ? 'aria-current="page"' : ''}>สมัครสมาชิก</a><a href="#login" data-m="login" ${mode === 'login' ? 'aria-current="page"' : ''}>เข้าสู่ระบบ</a></div>
      <h1 class="auth__h" id="aH">${c.h}</h1><p class="auth__sub" id="aSub">${c.sub}</p>
      <section style="display:grid;gap:10px;margin:18px 0">
        ${(() => { const p = pendingSignup(); return p ? `<div id="socialSignup" role="alert" style="display:grid;gap:10px;padding:14px;border:2px solid #111;background:#FFF6D6">
          <b>ยังไม่มีบัญชีที่ผูกกับ ${p.provider === 'line' ? 'LINE' : 'Google'} นี้${p.name ? ` (${esc(p.name)})` : ''}</b>
          <span style="font-size:14px">สมัครสมาชิกด้วยบัญชีนี้เลยไหม ร้านจะใช้ชื่อ${p.provider === 'google' ? 'และอีเมล' : ''}จากบัญชีนี้</span>
          <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn btn--ink" id="ssYes">สมัครสมาชิก</button><button type="button" class="btn" id="ssNo">ไม่ใช่ตอนนี้</button></div></div>` : ''; })()}
        <button type="button" class="btn" data-provider="google">ดำเนินการด้วย Google</button>
        <button type="button" class="btn" style="background:#06c755;color:#101010" data-provider="line">ดำเนินการด้วย LINE</button>
        <form id="shopSignup" novalidate style="display:grid;gap:2px">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <div class="fld"><label for="suFirst">ชื่อ</label><input id="suFirst" autocomplete="given-name" required maxlength="80"></div>
          <div class="fld"><label for="suLast">นามสกุล</label><input id="suLast" autocomplete="family-name" required maxlength="80"></div></div>
          <div class="fld"><label for="suUser">ชื่อผู้ใช้ <span class="opt">(ภาษาอังกฤษหรือตัวเลข 4–30 ตัว)</span></label><input id="suUser" autocomplete="username" autocapitalize="none" spellcheck="false" required maxlength="30" placeholder="เช่น somjai88"></div>
          <div class="fld"><label for="suPhone">เบอร์มือถือ</label><input id="suPhone" type="tel" inputmode="tel" autocomplete="tel-national" required maxlength="12" placeholder="08x-xxx-xxxx"></div>
          <div class="fld"><label for="suMail">อีเมล <span class="opt">(ไม่บังคับ)</span></label><input id="suMail" type="email" inputmode="email" autocomplete="email" maxlength="120"></div>
          <div class="fld"><label for="suPw">รหัสผ่าน <span class="opt">(อย่างน้อย 8 ตัว)</span></label><input id="suPw" type="password" autocomplete="new-password" required maxlength="256"></div>
          <label style="display:flex;gap:10px;align-items:flex-start;font-size:14px;margin:6px 0;cursor:pointer"><input type="checkbox" id="suOk" style="width:20px;height:20px;flex:none;margin-top:2px;accent-color:#111"> ยอมรับนโยบายความเป็นส่วนตัวของร้าน และให้ร้านใช้ชื่อ เบอร์ และอีเมลนี้ดูแลสมาชิก</label>
          <p id="suMsg" role="alert" style="color:#a31515;margin:0"></p>
          <button type="submit" class="auth__go">สมัครสมาชิก →</button>
        </form>
        <form id="shopCredentials">
          <div class="fld"><label for="shopUser">ชื่อผู้ใช้หรือเบอร์โทร</label>
          <input id="shopUser" name="login" autocomplete="username" autocapitalize="none" required maxlength="256"></div>
          <div class="fld"><label for="shopPassword">รหัสผ่าน</label>
          <input id="shopPassword" name="password" type="password" autocomplete="current-password" required maxlength="256"></div>
          <p id="shopMessage" role="alert" style="color:#a31515"></p>
          <button type="submit" class="auth__go">เข้าสู่ระบบ →</button>
        </form>
      </section>
      <details id="deviceLogin"><summary style="cursor:pointer">บัญชีเดิมที่เก็บในเครื่องนี้</summary>
      <div class="auth__sum" id="aSum" role="alert" tabindex="-1" hidden></div>
      <form id="aForm" novalidate>
        <div class="su" ${mode === 'login' ? 'inert' : ''}><div>
          <div class="fld"><label for="fName">ชื่อ-นามสกุล</label><input id="fName" name="name" autocomplete="name" aria-describedby="eName" value="${esc(keep.name || '')}"><p class="fld__e" id="eName"></p></div>
        </div></div>
        <div class="fld"><label for="fPhone">เบอร์มือถือ</label><input id="fPhone" name="phone" type="tel" inputmode="tel" autocomplete="tel-national" placeholder="08x-xxx-xxxx" aria-describedby="hPhone ePhone" value="${esc(keep.phone || '')}"><p class="fld__h" id="hPhone">ใช้เบอร์นี้เข้าสู่ระบบ</p><p class="fld__e" id="ePhone"></p></div>
        <div class="su" ${mode === 'login' ? 'inert' : ''}><div>
          <div class="fld"><label for="fMail">อีเมล <span class="opt">(ไม่บังคับ)</span></label><input id="fMail" name="email" type="email" inputmode="email" autocomplete="email" placeholder="name@gmail.com" aria-describedby="hMail eMail" value="${esc(keep.email || '')}"><p class="fld__h" id="hMail">ไว้รับใบเสร็จทางอีเมล</p><p class="fld__e" id="eMail"></p></div>
        </div></div>
        <div class="fld"><label for="fPw">รหัสผ่าน</label><div class="pw"><input id="fPw" name="password" type="password" autocomplete="${mode === 'signup' ? 'new-password' : 'current-password'}" aria-describedby="hPw ePw"><button type="button" class="pw__t" id="pwT" aria-pressed="false" aria-controls="fPw">แสดง</button></div>
          <p class="fld__h" id="hPw">${mode === 'signup' ? '<span class="pwm" id="pwm" data-l="0" role="status"><span class="pwm__bars" aria-hidden="true"><i></i><i></i><i></i></span><b class="pwm__l" id="pwmL">ใส่อะไรก็ได้ กี่ตัวก็ได้</b><span class="pwm__t" id="pwmT"></span></span>' : '<button type="button" class="lnk" id="aForgot">ลืมรหัสผ่าน?</button>'}</p><p class="fld__e" id="ePw"></p></div>
        <button class="auth__go" type="submit" id="aGo"><span class="rl" data-t="${c.btn}">${c.btn}</span> <span aria-hidden="true">→</span></button>
      </form></details>
      <p class="auth__alt">${c.alt} <a href="${c.altH}" data-m="${c.altH.slice(1)}">${c.altA}</a></p>`;
    // Google / LINE go straight to Google or LINE and come back here (never through the main site)
    card.querySelectorAll('[data-provider]').forEach(btn => {
      btn.onclick = async () => {
        if (btn.disabled) return; btn.disabled = true; $('#shopMessage').textContent = '';
        try { await socialStart(btn.dataset.provider); } catch (error) { $('#shopMessage').textContent = error.message; btn.disabled = false; }
      };
    });
    if ($('#ssYes')) {
      $('#ssYes').onclick = async () => {
        $('#ssYes').disabled = true;
        try { await signupAccept(); tell(); toast('สมัครสมาชิกเรียบร้อย'); location.hash = 'profile'; }
        catch (error) { $('#shopMessage').textContent = error.message; signupCancel(); drawForm(); }
      };
      $('#ssNo').onclick = () => { signupCancel(); drawForm(); };
    }
    $('#shopSignup').onsubmit = async event => {
      event.preventDefault();
      const go = event.currentTarget.querySelector('[type=submit]'), msg = $('#suMsg');
      if (go.disabled) return;
      const v = id => $(id).value.trim();
      const f = { firstName: v('#suFirst'), lastName: v('#suLast'), username: v('#suUser').toLowerCase(), phone: v('#suPhone').replace(/\D/g, ''), email: v('#suMail'), password: $('#suPw').value, consent: $('#suOk').checked };
      const bad = !f.firstName || !f.lastName ? 'กรอกชื่อและนามสกุล' : !/^[a-z0-9][a-z0-9._-]{3,29}$/.test(f.username) ? 'ชื่อผู้ใช้ต้องเป็นภาษาอังกฤษหรือตัวเลข 4–30 ตัว'
        : !/^0\d{8,9}$/.test(f.phone) ? 'ตรวจสอบเบอร์มือถืออีกครั้ง' : f.email && !/^\S+@\S+\.\S+$/.test(f.email) ? 'ตรวจสอบอีเมลอีกครั้ง'
        : f.password.length < 8 ? 'รหัสผ่านต้องมีอย่างน้อย 8 ตัว' : !f.consent ? 'กรุณาติ๊กยอมรับนโยบายความเป็นส่วนตัว' : '';
      if (bad) { msg.textContent = bad; return; }
      go.disabled = true; msg.textContent = 'กำลังสมัครสมาชิก…';
      try { await registerHere(f); tell(); toast('สมัครสมาชิกเรียบร้อย'); location.hash = 'profile'; }
      catch (error) { msg.textContent = error.message; }
      finally { go.disabled = false; }
    };
    $('#shopCredentials').onsubmit = async event => {
      event.preventDefault();
      const form = event.currentTarget;
      const submit = form.querySelector('button');
      if (submit.disabled) return;
      const message = $('#shopMessage');
      submit.disabled = true;
      message.textContent = 'กำลังเข้าสู่ระบบ…';
      try {
        await loginHere($('#shopUser').value.trim(), $('#shopPassword').value);
        form.reset();
        tell();
        location.hash = 'profile';
      } catch (error) {
        message.textContent = error.message;
      } finally {
        submit.disabled = false;
      }
    };
    updateShopMode();
    { const m = sessionStorage.getItem('shop-error-msg'); if (m) { sessionStorage.removeItem('shop-error-msg'); $('#shopMessage').textContent = m; } }
    if (sessionStorage.getItem('shop-error')) {
      sessionStorage.removeItem('shop-error');
      toast('เชื่อมบัญชีไม่สำเร็จ กรุณาลองอีกครั้ง');
    }
    bind(); moveTab();
  }

  const F = () => ({ name: $('#fName'), phone: $('#fPhone'), email: $('#fMail'), pw: $('#fPw') });
  const V = {
    name: v => v.trim().length >= 2 ? '' : 'กรอกชื่อและนามสกุล เช่น สมใจ ใจดี',
    phone: v => { const d = normPhone(v); return /^0[689]\d{8}$/.test(d) ? '' : d ? 'เบอร์มือถือต้องมี 10 หลัก ขึ้นต้นด้วย 06, 08 หรือ 09' : 'กรอกเบอร์มือถือ เช่น 081-234-5678'; },
    email: v => !v.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : 'อีเมลยังไม่ครบ ตัวอย่าง: name@gmail.com (หรือเว้นว่างไว้ก็ได้)',
    pw: v => v ? '' : mode === 'signup' ? 'ตั้งรหัสผ่าน ใส่อะไรก็ได้ กี่ตัวก็ได้' : 'กรอกรหัสผ่าน',
  };
  const active = () => mode === 'signup' ? ['name', 'phone', 'email', 'pw'] : ['phone', 'pw'];
  function show(k, msg, html) {
    const el = F()[k], e = el.closest('.fld').querySelector('.fld__e');
    el.setAttribute('aria-invalid', msg ? 'true' : 'false'); el.closest('.fld').classList.toggle('bad', !!msg);
    e.innerHTML = msg ? `<span class="x" aria-hidden="true">!</span>${html || esc(msg)}` : '';
  }
  function check(k) { const m = V[k](F()[k].value); show(k, m); return m; }

  function bind() {
    const f = F();
    card.querySelectorAll('[data-m]').forEach(a => a.onclick = e => { e.preventDefault(); setMode(a.dataset.m, true); });
    for (const k of ['name', 'phone', 'email', 'pw']) {
      f[k].addEventListener('blur', () => { if (f[k].value || f[k].getAttribute('aria-invalid') === 'true') check(k); if (k === 'phone' && !V.phone(f.phone.value)) f.phone.value = fmtPhone(normPhone(f.phone.value)); });
      f[k].addEventListener('input', () => { if (f[k].getAttribute('aria-invalid') === 'true' && !V[k](f[k].value)) show(k, ''); if (k === 'pw') pwHint(); });
    }
    $('#pwT').onclick = () => { const on = f.pw.type === 'password'; f.pw.type = on ? 'text' : 'password'; $('#pwT').textContent = on ? 'ซ่อน' : 'แสดง'; $('#pwT').setAttribute('aria-pressed', on); };
    $('#aForgot') && ($('#aForgot').onclick = () => toast('ทักเราทาง LINE @allaboutpet เพื่อตั้งรหัสผ่านใหม่'));
    $('#aForm').onsubmit = submit;
    pwHint();
  }
  let lastL = -1;
  function pwHint() {
    const m = $('#pwm'); if (mode !== 'signup' || !m) return;
    const v = F().pw.value, l = strength(v, normPhone(F().phone.value));
    if (l === lastL) return; lastL = l; m.dataset.l = l;
    $('#pwmL').textContent = ['ใส่อะไรก็ได้ กี่ตัวก็ได้', 'ไม่ปลอดภัย', 'ปานกลาง', 'ปลอดภัย'][l];
    $('#pwmT').textContent = ['', 'เดาง่ายไป ลองให้ยาวขึ้น หรือผสมตัวเลข/สัญลักษณ์', 'ใช้ได้ เพิ่มอีกนิดจะเดายากขึ้น', 'เยี่ยม เดายากมาก'][l];
    if (l && !RM) m.querySelectorAll('.pwm__bars i').forEach((b, i) => i < l && b.animate([{ transform: 'scaleY(.3)' }, { transform: 'scaleY(1.25)' }, { transform: 'none' }], { duration: 380, delay: i * 50, easing: 'cubic-bezier(.34,1.56,.64,1)' }));
  }

  function updateShopMode() {
    $('#shopSignup').style.display = mode === 'login' ? 'none' : 'grid';
    $('#shopCredentials').style.display = mode === 'login' ? 'block' : 'none';
    $('#deviceLogin').hidden = mode !== 'login';
    $('#deviceLogin').open = false;
    $('#aSub').textContent = 'เข้าสู่ระบบหรือสมัครสมาชิกด้วยบัญชีร้าน';
  }

  function moveTab() {
    const t = card.querySelector('.tabs'); if (!t) return; const a = t.querySelector(`[data-m="${mode}"]`), ind = t.querySelector('.tabs__ind');
    ind.style.width = a.offsetWidth + 'px'; ind.style.transform = `translateX(${a.offsetLeft}px)`;
  }

  // switch between signup and login in place (no page wipe), keeping what was typed
  function setMode(m, push) {
    if (me()) return drawMe(me());
    if (m === mode && card.querySelector('form')) return;
    const f = F(), keep = f.phone ? { name: f.name.value, phone: f.phone.value, email: f.email.value } : {};
    mode = m === 'login' ? 'login' : 'signup';
    if (push) history.replaceState(null, '', '#' + mode);
    document.title = (mode === 'login' ? 'เข้าสู่ระบบ' : 'สมัครสมาชิก') + ' | ALLABOUTPET';
    if (!f.phone) return drawForm(keep);
    // morph instead of redraw: fold fields, swap copy, slide the tab
    const c = COPY[mode]; $('#auth').dataset.mode = mode; bigWords();
    card.querySelectorAll('.su').forEach(s => s.toggleAttribute('inert', mode === 'login'));
    card.querySelectorAll('.tabs a').forEach(a => a.dataset.m === mode ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    $('#aH').textContent = c.h; updateShopMode();
    $('#aGo').innerHTML = `<span class="rl" data-t="${c.btn}">${c.btn}</span> <span aria-hidden="true">→</span>`;
    card.querySelector('.auth__alt').innerHTML = `${c.alt} <a href="${c.altH}" data-m="${c.altH.slice(1)}">${c.altA}</a>`;
    card.querySelector('.auth__alt a').onclick = e => { e.preventDefault(); setMode(e.currentTarget.dataset.m, true); };
    f.pw.autocomplete = mode === 'signup' ? 'new-password' : 'current-password';
    $('#hPw').innerHTML = mode === 'signup' ? '<span class="pwm" id="pwm" data-l="0" role="status"><span class="pwm__bars" aria-hidden="true"><i></i><i></i><i></i></span><b class="pwm__l" id="pwmL">ใส่อะไรก็ได้ กี่ตัวก็ได้</b><span class="pwm__t" id="pwmT"></span></span>' : '<button type="button" class="lnk" id="aForgot">ลืมรหัสผ่าน?</button>';
    $('#aForgot') && ($('#aForgot').onclick = () => toast('ทักเราทาง LINE @allaboutpet เพื่อตั้งรหัสผ่านใหม่'));
    ['name', 'phone', 'email', 'pw'].forEach(k => show(k, '')); $('#aSum').hidden = true; lastL = -1; pwHint(); moveTab();
  }

  async function submit(e) {
    e.preventDefault(); if (busy) return;
    const f = F(), bad = active().map(k => [k, check(k)]).filter(x => x[1]);
    const sum = $('#aSum');
    if (bad.length) {
      const lab = { name: 'ชื่อ-นามสกุล', phone: 'เบอร์มือถือ', email: 'อีเมล', pw: 'รหัสผ่าน' };
      sum.innerHTML = `<b>ยังกรอกไม่ครบ ${bad.length} ช่อง</b><ul>${bad.map(([k]) => `<li><a href="#${f[k].id}" data-k="${k}">${lab[k]}</a></li>`).join('')}</ul>`;
      sum.hidden = false; sum.querySelectorAll('a').forEach(a => a.onclick = ev => { ev.preventDefault(); f[a.dataset.k].focus(); });
      if (!RM) card.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-10px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(-4px)' }, { transform: 'none' }], { duration: 380 });
      sum.focus(); return;
    }
    sum.hidden = true;
    busy = true; const go = $('#aGo'); go.setAttribute('aria-busy', 'true'); go.innerHTML = `<span class="spin" aria-hidden="true"></span>${COPY[mode].busy}`;
    const phone = normPhone(f.phone.value), all = users();
    await wait(RM ? 0 : 650);
    const done = () => { busy = false; go.removeAttribute('aria-busy'); go.innerHTML = `<span class="rl" data-t="${COPY[mode].btn}">${COPY[mode].btn}</span> <span aria-hidden="true">→</span>`; };
    if (mode === 'signup') {
      if (all[phone]) {
        done(); show('phone', 'x', `เบอร์นี้สมัครไว้แล้ว <button type="button" class="lnk" id="toLogin">เข้าสู่ระบบด้วยเบอร์นี้</button>`);
        $('#toLogin').onclick = () => { setMode('login', true); F().pw.focus(); }; f.phone.focus(); return;
      }
      const salt = Math.random().toString(36).slice(2, 10);
      all[phone] = { name: f.name.value.trim().replace(/\s+/g, ' '), email: f.email.value.trim(), salt, hash: await hash(f.pw.value, salt), at: Date.now() };
      try { localStorage.setItem(USERS, JSON.stringify(all)); localStorage.setItem(ME, phone); }
      catch { done(); sum.innerHTML = '<b>บันทึกไม่สำเร็จ</b> เบราว์เซอร์นี้ไม่ให้เก็บข้อมูล ลองปิดโหมดส่วนตัวแล้วกดสมัครอีกครั้ง'; sum.hidden = false; sum.focus(); return; }
      tell(); celebrate(all[phone].name, 'signup', go);
    } else {
      const u = all[phone];
      if (!u || await hash(f.pw.value, u.salt) !== u.hash) {
        done(); sum.innerHTML = `<b>เบอร์หรือรหัสผ่านไม่ถูกต้อง</b> ลองอีกครั้ง หรือ <a href="#signup" data-m="signup">สมัครสมาชิกใหม่</a>`;
        sum.hidden = false; sum.querySelector('a').onclick = ev => { ev.preventDefault(); setMode('signup', true); }; sum.focus(); return;
      }
      localStorage.setItem(ME, phone); tell(); celebrate(u.name, 'login', go);
    }
  }

  /* ---------- the payoff: colour flood + rainbow letters + kibble burst ---------- */
  function celebrate(name, kind, from) {
    const r = from.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const cols = PRODUCTS.map(p => p.color), fn = firstName(name);
    const lines = kind === 'signup' ? ['WELCOME', 'TO THE PACK'] : ['WELCOME', 'BACK'];
    wel = document.createElement('div'); wel.className = 'wel'; wel.setAttribute('role', 'dialog'); wel.setAttribute('aria-modal', 'true'); wel.setAttribute('aria-label', kind === 'signup' ? 'สมัครสมาชิกสำเร็จ' : 'เข้าสู่ระบบสำเร็จ');
    wel.style.setProperty('--mx', cx + 'px'); wel.style.setProperty('--my', cy + 'px');
    let k = 0;
    wel.innerHTML = `<div class="wel__rays" aria-hidden="true"></div><div class="wel__bits" aria-hidden="true"></div>
      <div class="wel__in">
        <h2 class="wel__big disp">${lines.map(l => `<span class="ln">${graphemes(l).map(c => c === ' ' ? '<i class="sp"> </i>' : `<i style="--k:${k};--c:${cols[k++ % cols.length]}">${c}</i>`).join('')}</span>`).join('')}</h2>
        <p class="wel__hi"><span id="welHi"></span><span class="caret" aria-hidden="true"></span></p>
        <p class="wel__sub">${kind === 'signup' ? `บัญชีพร้อมแล้ว ครั้งหน้าเข้าระบบด้วยเบอร์ <span class="nw">${esc(fmtPhone(normPhone(F().phone.value)))}</span>` : 'เข้าสู่ระบบแล้ว ของในตะกร้ายังอยู่ครบ'}</p>
        <div class="wel__cta">${(() => { let nx = null; try { nx = sessionStorage.getItem('aap-next'); sessionStorage.removeItem('aap-next'); } catch {} return nx === '#1212' ? '<a class="auth__go" href="#1212" id="welGo">กลับไปหมุนวงล้อ <span aria-hidden="true">→</span></a>' : '<a class="auth__go" href="#shop" id="welGo">ไปช้อปเลย <span aria-hidden="true">→</span></a>'; })()}<a class="auth__ghost" href="#profile">ดูโปรไฟล์</a></div>
      </div>
      <div class="wel__st" aria-hidden="true">${starburst(kind === 'signup' ? 'สมาชิก' : 'ยินดี', kind === 'signup' ? 'ใหม่!' : 'ต้อนรับ', '#fff', '#000')}</div>`;
    document.body.appendChild(wel);
    requestAnimationFrame(() => wel.classList.add('on'));
    // typed greeting
    const hi = `สวัสดี คุณ${fn}`, gs = graphemes(hi), out = wel.querySelector('#welHi');
    if (RM) out.textContent = hi; else gs.forEach((g, i) => setTimeout(() => { out.textContent += g; }, 1100 + i * 55));
    // kibble burst with gravity
    if (!RM) {
      const box = wel.querySelector('.wel__bits'), pool = [...new Set(PRODUCTS.flatMap(p => p.bits))].concat('kibble', 'kibble', 'bone', 'bone');
      for (let i = 0; i < (innerWidth < 600 ? 26 : 44); i++) {
        const im = document.createElement('img'); im.src = bitURL(pool[i % pool.length]); im.alt = ''; box.appendChild(im);
        const a = -Math.PI / 2 + (Math.random() - .5) * 2.4, sp = 520 + Math.random() * 620, vx = Math.cos(a) * sp, vy = Math.sin(a) * sp, g = 1500, T = 1.5 + Math.random() * .6, spin = (Math.random() - .5) * 900, s = .6 + Math.random() * .8;
        const kf = []; for (let j = 0; j <= 14; j++) { const t = T * j / 14; kf.push({ transform: `translate(${cx + vx * t}px,${cy + vy * t + g * t * t / 2}px) rotate(${spin * t}deg) scale(${j ? s : 0})`, opacity: j > 11 ? 1 - (j - 11) / 3 : 1 }); }
        im.animate(kf, { duration: T * 1000, delay: 380 + Math.random() * 220, easing: 'linear', fill: 'both' });
      }
    }
    setTimeout(() => wel?.querySelector('#welGo')?.focus({ preventScroll: true }), RM ? 0 : 1300);
    wel.addEventListener('keydown', e => { if (e.key === 'Escape') closeWel(); if (e.key === 'Tab') { const fs = [...wel.querySelectorAll('a')]; if (!fs.length) return; const i = fs.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); fs.at(-1).focus(); } else if (!e.shiftKey && i === fs.length - 1) { e.preventDefault(); fs[0].focus(); } } });
    wel.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setTimeout(closeWel, 500)));
    busy = false; drawMe(me());
  }
  function closeWel() {
    const w = wel; if (!w) return; wel = null;
    if (RM) return w.remove();
    w.classList.remove('on'); w.classList.add('off'); setTimeout(() => w.remove(), 700);
  }

  const onResize = () => moveTab(); addEventListener('resize', onResize);
  if (me()) drawMe(me()); else drawForm();
  return {
    v: 'auth', setMode: m => setMode(m, false),
    enter() { if (RM) return; app.querySelectorAll('.auth__st').forEach((el, i) => el.animate([{ scale: 0, rotate: '-40deg' }, { scale: 1, rotate: '0deg' }], { duration: 800, delay: 300 + i * 150, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'backwards' })); },
    destroy() { removeEventListener('resize', onResize); closeWel(); },
  };
}
