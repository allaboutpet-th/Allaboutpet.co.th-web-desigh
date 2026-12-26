import { memberPanel, leaveStaff } from './shared-members.js';
/* ---------- back office (staff only). Hidden entry: tap the paw in the header logo 5 times -> warp -> staff login.
   Front-end demo: staff PIN check, orders and stock all live in this browser. Charts are hand-made SVG/HTML in the
   site's brutalist style (black outlines, hard shadows), every chart has a hover tooltip and a table view. ---------- */
import { ALL, BRANDS, byId, brandById, brandOf, baht, BITS, bitURL, PET, KIND, DEF, catalog, saveCatalog, isBase, baseOf } from './data.js';
import { forget, drawFront, previewThumb, loadPhoto } from './gl.js';
import { SHAPES, photoColor, gramsOf } from './packKit.js';
import { packCloud, isManager, managerLogin, savePack } from './packStore.js';
import { setCloudPacks } from './data.js';
import { thumb } from './gl.js';
import { RM, esc, toast } from './main.js';
import { STORES } from './stores.js';
import { coupon } from './promos.js';
import { paintBoard } from './board.js';
import { PROMOS, savePromos, resetPromos, promosEdited, byCode, stateOf, STATE, TYPES, DOW, DEFAULTS, dowText, thd, sod, validCode, productsFor, condText, offOf, untilOf } from './codes.js';
import { ST, flowOf, statusKey, allOrders, patchOrder, stock, setStock, moveStock, LOW, lots, moves, receive, writeOff, daysLeft, expState, EXP_SOON, CARRIERS, cleanTrack, validTrack, trackOf, pickLot } from './ops.js';
import { xlsx, download } from './xlsx.js';
import { PERMS, ROLES, roleTh, permsOf, roleFor, staffAll, saveStaff, pinHash, validUser, weakPin, managers, ACTS, audit, logAct, lastSeen } from './staff.js';
import { MAIN, resolve, openCal, iso, addD } from './cal.js';
import { mountSpinDesk } from './spinDesk.js';
import { mountBanners } from './bannerAdmin.js';
import { mountHeroAdmin } from './heroAdmin.js';
import { mountEventAdmin } from './eventAdmin.js';
import { mountPayAdmin } from './payAdmin.js';
import { lineOrders } from './lineOrders.js';
import { checkCapacity } from './reportBackup.js';
import { needsStoreCode, keepStoreCode } from './backupAdmin.js';
import { mountMembers } from './memberAdmin.js';
import { kget, kset, kdel, remembered, setRemember } from './keep.js';
import { store as spinStore, cloud as mainOn, token as mainToken } from './spinStore.js';
let spinOff = null;

/* ---------- staff session ---------- */
const AK = 'aap-admin';
const who = () => session()?.name || 'พนักงาน';
const session = () => { try { const s = JSON.parse(kget(AK)); return s && s.exp > Date.now() ? s : null; } catch { return null; } };
/* the signed-in person, read fresh from the staff list so a changed role or a switched-off account applies at once */
const me = () => { const s = session(); if (!s) return null; const r = staffAll()[s.u]; return r && r.on ? { u: s.u, ...r } : null; };
const can = k => permsOf(me()).includes(k === 'pay' ? 'orders' : k === 'banners' || k === 'hero' || k === 'events' ? 'promos' : k === 'banners.edit' || k === 'hero.edit' || k === 'events.edit' ? 'promos.edit' : k);
const log = (t, msg, ref = '') => logAct({ u: session()?.u || '', name: who(), t, msg, ref });

/* chart palette: brand hues stepped down so they pass the contrast/CVD checks on white (validated), always outlined */
const BC = { aap: '#D9971A', kibbo: '#E0583C', neko: '#3A9BDB', muncho: '#E86FA8', pawlab: '#8F70E0' };
const CH = { home: '#E0583C', pick: '#3A9BDB', pp: '#3A9BDB', cod: '#D9971A' };
const DAY = 864e5, num = n => n.toLocaleString('th-TH'), pct = n => (n * 100).toFixed(1) + '%';
const thD = t => new Date(t).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
const thDT = t => new Date(t).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const nice = v => { if (v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; };
const short = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1e3 ? (n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace(/\.0$/, '') + 'k' : String(Math.round(n));
const pill = o => { const k = statusKey(o); return `<span class="ast ast--${k}"><i aria-hidden="true">${ST[k].ic}</i>${ST[k].short}</span>`; };
const TABS = [['dash', 'ภาพรวม', 'M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 3v6h8V3z'], ['orders', 'ออเดอร์', 'M4 7h16M4 12h16M4 17h10'], ['products', 'สินค้า', 'M6 3h12l2 5v13H4V8zM4 8h16M10 12h4'], ['stock', 'สต็อก', 'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8'], ['customers', 'ลูกค้าและสมาชิก', 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M17 11a3 3 0 1 0 0-6M22 21a6 6 0 0 0-4-5.6'], ['promos', 'โปรโมชั่น', 'M20 12l-8 8-9-9V3h8zM7.5 7.5h.01'], ['hero', 'หน้าแรก', 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z'], ['banners', 'แบนเนอร์', 'M3 5h18v11H3zM7 20h10M9 9l3 3 4-4'], ['events', 'กิจกรรม', 'M4 4h16v16H4zM4 15l5-5 4 4 3-3 4 4M15 8.5h.01'], ['spin', 'วงล้อ 12.12', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4'], ['report', 'รายงาน', 'M6 2h9l5 5v15H6zM14 2v6h6M9 13h8M9 17h8'], ['staff', 'ทีมงาน', 'M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20a6 6 0 0 1 12 0M14 14.5a6 6 0 0 1 8 5.5']];
const ic = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/* ---------- easter egg: 5 taps on the logo paw, then a warp into the back office ---------- */
export function staffEgg() {
  const paw = document.querySelector('.logo .logo__mark'); if (!paw) return; let n = 0, t = 0;
  paw.style.cursor = 'pointer';
  paw.addEventListener('click', e => {
    const now = performance.now(); n = now - t < 900 ? n + 1 : 1; t = now;
    /* already on the home page: the logo only scrolls to the top, so the page is not rebuilt between taps */
    if (!location.hash || location.hash === '#home') { e.preventDefault(); if (n === 1) scrollTo({ top: 0, behavior: RM ? 'auto' : 'smooth' }); }
    if (!RM) paw.animate([{ transform: 'rotate(0) scale(1)' }, { transform: `rotate(${n % 2 ? -18 : 18}deg) scale(${1 + n * .06})` }, { transform: 'rotate(0) scale(1)' }], { duration: 260, easing: 'cubic-bezier(.3,1.6,.6,1)' });
    if (n < 5) return; n = 0; e.preventDefault(); e.stopPropagation(); warp();
  }, true);
}
function warp() {
  if (document.querySelector('.warp')) return;
  const w = document.createElement('div'); w.className = 'warp'; w.setAttribute('aria-hidden', 'true');
  w.innerHTML = `<div class="warp__rings"></div><div class="warp__sign"><b class="disp">STAFF ONLY</b><span>กำลังวาร์ปไปหลังร้าน…</span></div>`;
  document.body.appendChild(w); requestAnimationFrame(() => w.classList.add('on'));
  setTimeout(() => { location.hash = 'admin'; }, RM ? 50 : 820);
  setTimeout(() => { w.classList.add('out'); setTimeout(() => w.remove(), 500); }, RM ? 200 : 1350);
}

/* ---------- mount ---------- */
export function mountAdmin(app, tab = 'dash') {
  document.body.classList.add('is-admin');
  let lineRows = [], lineAt = 0;
  let st = { tab, src: 'all', lq: '', rng: (() => { try { return JSON.parse(sessionStorage.getItem('aap-admin-rng')) || { k: '30' }; } catch { return { k: '30' }; } })(), q: '', f: 'all', more: 40, sq: '', sf: 'all', cq: '' }, drawer = null, ro = null, onKey = null;
  /* this browser may keep its own copy of a LINE order: once it is cancelled there, it is cancelled everywhere and counts as no sale */
  const data = () => { const cx = new Set(lineRows.filter(o => o.k === 'cancelled').map(o => o.no));
    return allOrders().filter(o => !o._demo).map(o => cx.has(o.no) ? { ...o, st: 'cancelled' } : o).sort((a, b) => b.at - a.at); };
  const oldest = l => l.length ? Math.min(...l.map(o => o.at)) : Date.now();
  const win = (l = data()) => resolve(st.rng, oldest(l));
  const inW = (l, w) => l.filter(o => o.at >= w.a && o.at < w.b);
  const setRng = r => { st.rng = r; st.more = 40; sessionStorage.setItem('aap-admin-rng', JSON.stringify(r)); view(); };

  function gate() {
    app.innerHTML = `<section class="adg"><div class="adg__stripes" aria-hidden="true"></div>
      <form class="adg__card" id="adgF" novalidate autocomplete="off">
        <p class="adg__k disp">STAFF ONLY · หลังร้าน</p><h1 class="adg__h disp">BACK<br>OFFICE</h1>
        <label for="adgU">ชื่อผู้ใช้พนักงาน</label><input id="adgU" name="u" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="เช่น admin">
        ${needsStoreCode() ? '<label for="adgS">รหัสร้าน (ใส่ครั้งแรกครั้งเดียว ไม่มีให้เว้นว่าง)</label><input id="adgS" type="password" autocomplete="off">' : ''}
        <label for="adgP0">รหัส PIN 6 หลัก</label>
        <div class="adg__pin" id="adgPin" role="group" aria-label="รหัส PIN 6 หลัก">${Array.from({ length: 6 }, (_, i) => `<input id="adgP${i}" inputmode="numeric" pattern="[0-9]*" maxlength="1" autocomplete="${i ? 'off' : 'one-time-code'}" aria-label="หลักที่ ${i + 1}">`).join('')}</div>
        <label class="adg__keep"><input type="checkbox" id="adgK"${remembered() ? ' checked' : ''}> <span>จำเครื่องนี้ไว้ 30 วัน <small>ไม่ต้องใส่ PIN ใหม่ทุกครั้ง · เครื่องที่ใช้ร่วมกับคนอื่นไม่ควรติ๊ก</small></span></label>
        <p class="adg__err" id="adgE" role="alert"></p>
        <button class="adg__go" id="adgGo" type="submit">เข้าหลังร้าน <span aria-hidden="true">→</span></button>
        <a class="adg__back" href="#home">← กลับหน้าร้าน</a>
      </form></section>`;
    const pins = [...app.querySelectorAll('.adg__pin input')], err = app.querySelector('#adgE'), u = app.querySelector('#adgU');
    pins.forEach((p, i) => {
      p.addEventListener('input', () => { p.value = p.value.replace(/\D/g, '').slice(-1); if (p.value && i < 5) pins[i + 1].focus(); if (pins.every(x => x.value)) app.querySelector('#adgF').requestSubmit(); });
      p.addEventListener('keydown', e => { if (e.key === 'Backspace' && !p.value && i) pins[i - 1].focus(); });
      p.addEventListener('paste', e => { const v = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6); if (!v) return; e.preventDefault(); v.split('').forEach((c, k) => pins[k] && (pins[k].value = c)); pins[Math.min(5, v.length)].focus(); if (v.length === 6) app.querySelector('#adgF').requestSubmit(); });
    });
    setTimeout(() => u.focus({ preventScroll: true }), 350);
    app.querySelector('#adgF').onsubmit = async e => {
      e.preventDefault(); const lock = +(sessionStorage.getItem('aap-admin-lock') || 0);
      if (lock > Date.now()) { err.textContent = `ใส่ผิดหลายครั้ง รออีก ${Math.ceil((lock - Date.now()) / 1000)} วินาทีแล้วลองใหม่`; return; }
      const name = u.value.trim().toLowerCase(), pin = pins.map(p => p.value).join('');
      if (!name) { err.textContent = 'กรอกชื่อผู้ใช้พนักงานก่อน'; u.focus(); return; }
      if (pin.length < 6) { err.textContent = 'กรอกรหัส PIN ให้ครบ 6 หลัก'; pins.find(p => !p.value).focus(); return; }
      const s = staffAll()[name];
      if (!s || await pinHash(name, pin) !== s.h) {
        logAct({ u: name, name: s?.name || name, t: 'auth', msg: `เข้าสู่ระบบไม่สำเร็จ (ชื่อผู้ใช้หรือ PIN ผิด)`, bad: true });
        const n = +(sessionStorage.getItem('aap-admin-fail') || 0) + 1; sessionStorage.setItem('aap-admin-fail', n);
        if (n >= 5) { sessionStorage.setItem('aap-admin-lock', Date.now() + 30e3); sessionStorage.setItem('aap-admin-fail', 0); }
        err.textContent = n >= 5 ? 'ใส่ผิด 5 ครั้ง ล็อกไว้ 30 วินาที' : `ชื่อผู้ใช้หรือ PIN ไม่ถูกต้อง (เหลืออีก ${5 - n} ครั้ง)`;
        pins.forEach(p => p.value = ''); pins[0].focus();
        if (!RM) app.querySelector('.adg__card').animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-10px)' }, { transform: 'translateX(10px)' }, { transform: 'translateX(0)' }], { duration: 260 });
        return;
      }
      if (!s.on) { err.textContent = 'บัญชีนี้ถูกปิดใช้งาน ติดต่อผู้จัดการร้าน'; logAct({ u: name, name: s.name, t: 'auth', msg: 'พยายามเข้าสู่ระบบด้วยบัญชีที่ปิดอยู่', bad: true }); pins.forEach(p => p.value = ''); return; }
      sessionStorage.setItem('aap-admin-fail', 0);
      keepStoreCode(app.querySelector('#adgS')?.value);
      setRemember(app.querySelector('#adgK').checked);
      /* the main system checks the PIN itself; signing in there with the same one saves a second PIN box later */
      if (mainOn && !mainToken()) spinStore.login(pin).then(() => loadLines(), () => {});
      kset(AK, JSON.stringify({ u: name, name: s.name, role: roleTh(s), exp: Date.now() + (remembered() ? 30 * 864e5 : 8 * 36e5) }));
      logAct({ u: name, name: s.name, t: 'auth', msg: 'เข้าสู่ระบบ', ok: true });
      shell();
    };
  }

  function shell() {
    const s = me(); if (!s) { kdel(AK); return gate(); }
    app.innerHTML = `<section class="adm" id="adm">
      <header class="adm__top"><a class="adm__logo" href="#admin"><img src="img/mark.svg" alt="" width="34" height="34"><span class="disp">ALLABOUTPET</span><b class="disp">STAFF</b></a>
        <span class="adm__who"><i aria-hidden="true">${esc(s.name.slice(0, 1))}</i><span>${esc(s.name)}<small>${esc(roleTh(s))}</small></span></span>
        <a class="adm__shop" href="#home">หน้าร้าน ↗</a><button type="button" class="adm__out" id="admOut">ออกจากระบบ</button></header>
      <nav class="adm__nav" aria-label="เมนูหลังร้าน">${TABS.filter(([k]) => can(k)).map(([k, l, d]) => `<a href="#admin${k === 'dash' ? '' : '-' + k}" data-t="${k}">${ic(d)}<span>${l}</span></a>`).join('')}<button type="button" class="adm__more" aria-expanded="false">${ic('M4 6h16M4 12h16M4 18h16')}<span>เมนูอื่น</span></button></nav>
      <div class="adm__main" id="admMain" tabindex="-1"></div>
      <div class="adm__tip" id="admTip" role="tooltip" hidden></div>
    </section>`;
    app.querySelector('#admOut').onclick = () => { log('auth', 'ออกจากระบบ'); leaveStaff(); kdel(AK); spinStore.logout(); toast('ออกจากหลังร้านแล้ว'); gate(); };
    ro = new ResizeObserver(() => { clearTimeout(ro._t); ro._t = setTimeout(() => app.querySelectorAll('[data-chart]').forEach(drawChart), 120); });
    ro.observe(app.querySelector('#admMain'));
    view();
    if (can('report')) checkCapacity(app.querySelector('#adm'), { done: msg => did('report', msg), make: fullReport });
  }
  const M = () => app.querySelector('#admMain');
  function view() {
    if (!session()) return gate();
    /* ออเดอร์ LINE lives inside ออเดอร์ now; the old address opens that view */
    if (st.tab === 'pay') { st.tab = 'orders'; st.src = 'line'; history.replaceState(null, '', '#admin-orders'); }
    /* the Drive set-up window has its own address, not a menu entry */
    const driveSetup = st.tab === 'drive';
    if (driveSetup) { st.tab = 'report'; history.replaceState(null, '', '#admin-report'); }
    if (!me()) { kdel(AK); toast('บัญชีนี้ถูกปิดใช้งาน เข้าสู่ระบบใหม่อีกครั้ง'); return gate(); }
    closeDrawer(true); closeEditor(true); closeSheet(true);
    /* a tab you have no right to open sends you to the first one you can */
    if (!can(st.tab)) { const f = TABS.find(([k]) => can(k)), name = TABS.find(([k]) => k === st.tab)?.[1]; if (name) toast(`คุณไม่มีสิทธิ์เปิดหน้า "${name}"`); st.tab = f[0]; history.replaceState(null, '', '#admin' + (f[0] === 'dash' ? '' : '-' + f[0])); }
    /* read-only areas: edit controls are hidden by CSS and every edit path checks can() as well */
    ['orders', 'products', 'stock', 'promos'].forEach(a => document.body.classList.toggle('ro-' + a, !can(a + '.edit')));
    const nav = app.querySelector('.adm__nav'), more = nav.querySelector('.adm__more'), open = v => { nav.classList.toggle('open', v); more.setAttribute('aria-expanded', v); };
    more.onclick = () => open(!nav.classList.contains('open'));
    nav.onclick = e => { if (e.target.closest('a')) open(false); };
    more.classList.toggle('on', [...nav.querySelectorAll('a')].findIndex(a => a.dataset.t === st.tab) > 3);
    open(false);
    app.querySelectorAll('.adm__nav a').forEach(a => a.classList.toggle('on', a.dataset.t === st.tab));
    app.querySelectorAll('.adm__nav a').forEach(a => a.toggleAttribute('aria-current', a.dataset.t === st.tab));
    spinOff?.(); spinOff = null;
    /* what was just changed in the LINE view must be re-read; otherwise at most every 14 s */
    if (['dash', 'orders', 'customers', 'report'].includes(st.tab) && Date.now() - lineAt > 14000) loadLines();
    ({ dash, orders, products, stock: stockV, customers, promos, banners: () => mountBanners(M, { canEdit: can('promos.edit'), sheet, closeSheet, bar, ic, log }), hero: () => mountHeroAdmin(M, { canEdit: can('promos.edit'), bar, ic, log }), events: () => mountEventAdmin(M, { canEdit: can('promos.edit'), bar, ic, log }), spin: spinV, report, staff: staffV })[st.tab]?.();
    if (driveSetup && can('report')) checkCapacity(app.querySelector('#adm'), { setup: true, done: msg => did('report', msg), make: () => fullReport([]) });
    M().scrollTop = 0; window.scrollTo(0, 0);
  }

  /* ---------- shared bits ---------- */
  /* date filter: the four everyday presets as one clear row + "กำหนดเอง" opening the calendar; a line under it says exactly which days are counted */
  const rangeBar = (w = win()) => { const main = MAIN.some(([k]) => k === st.rng.k);
    return `<div class="rng"><div class="rng__seg" role="group" aria-label="ช่วงเวลา">${MAIN.map(([k, l]) => `<button type="button" data-rng="${k}" aria-pressed="${st.rng.k === k}">${l}</button>`).join('')}<button type="button" class="rng__cal" data-cal aria-pressed="${!main}" aria-haspopup="dialog">${ic('M4 6h16v14H4zM4 10h16M8 3v5M16 3v5')}<span>${main ? 'กำหนดเอง' : w.k === 'custom' ? 'กำหนดเอง' : w.name}</span></button></div>
      <p class="rng__now">${ic('M4 6h16v14H4zM4 10h16M8 3v5M16 3v5')}<b>${w.text}</b><span>${w.days} วัน</span>${w.prev ? `<small>เทียบกับ ${w.ptext}</small>` : ''}</p></div>`; };
  /* toast + activity log in one go, for every change a person makes */
  const did = (t, msg, ref = '') => { toast(msg); log(t, msg, ref); };
  const RO = { orders: 1, products: 1, stock: 1, promos: 1, banners: 1 };
  const bar = (title, extra = '') => `<div class="adm__bar"><h1 class="adm__h disp">${title}</h1>${extra}</div>${RO[st.tab] && !can(st.tab + '.edit') ? `<p class="adm__ro">${ic('M12 11v6M12 7h.01M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0')}ดูได้อย่างเดียว · บัญชีของคุณ (${esc(roleTh(me()))}) แก้ไขหน้านี้ไม่ได้</p>` : ''}`;
  const card = (id, title, sub, opts = '') => `<article class="acard ${opts}" id="c-${id}"><header class="acard__hd"><div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div><button type="button" class="acard__tb" data-table="${id}" aria-pressed="false">ตาราง</button></header><div class="acard__bd" data-chart="${id}"></div></article>`;
  const charts = {};
  function wire() {
    M().querySelectorAll('[data-rng]').forEach(b => b.onclick = () => setRng({ k: b.dataset.rng }));
    M().querySelectorAll('[data-cal]').forEach(b => b.onclick = () => openCal({ range: st.rng, oldest: oldest(data()), onApply: setRng }));
    M().querySelectorAll('[data-table]').forEach(b => b.onclick = () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); b.textContent = on ? 'กราฟ' : 'ตาราง'; drawChart(M().querySelector(`[data-chart="${b.dataset.table}"]`)); });
    M().querySelectorAll('[data-chart]').forEach(drawChart);
  }
  function drawChart(el) {
    const c = charts[el.dataset.chart]; if (!c) return;
    const tbl = M().querySelector(`[data-table="${el.dataset.chart}"]`)?.getAttribute('aria-pressed') === 'true';
    if (tbl) { el.innerHTML = `<div class="atbl-wrap"><table class="atbl"><thead><tr>${c.table.head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${c.table.rows.map(r => `<tr>${r.map((v, i) => `<td${i ? ' class="n"' : ''}>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; return; }
    c.draw(el);
  }
  const tip = () => app.querySelector('#admTip');
  function showTip(html, x, y) { const t = tip(); t.innerHTML = html; t.hidden = false; const r = t.getBoundingClientRect(), W = innerWidth; t.style.left = Math.max(8, Math.min(W - r.width - 8, x - r.width / 2)) + 'px'; t.style.top = Math.max(8, y - r.height - 14) + 'px'; }
  const hideTip = () => { const t = tip(); if (t) t.hidden = true; };

  /* line chart: one series over time, crosshair + tooltip */
  function lineChart(pts, fmt, label, lab = thD, tlab = thD) {
    return el => {
      const W = Math.max(280, el.clientWidth), H = W < 520 ? 200 : 250, L = 46, R = 12, T = 14, B = 28, iw = W - L - R, ih = H - T - B;
      const max = nice(Math.max(1, ...pts.map(p => p.y)) * 1.1), x = i => L + (pts.length < 2 ? iw / 2 : i / (pts.length - 1) * iw), y = v => T + ih - v / max * ih;
      const ticks = [0, .25, .5, .75, 1].map(f => f * max), step = Math.ceil(pts.length / (W < 520 ? 4 : 7));
      const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.y).toFixed(1)}`).join('');
      el.innerHTML = `<svg class="ach" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(label)}">
        ${ticks.map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="g"/><text x="${L - 8}" y="${y(v) + 4}" class="yt">${short(v)}</text>`).join('')}
        ${pts.map((p, i) => i % step === 0 || i === pts.length - 1 ? `<text x="${x(i)}" y="${H - 8}" class="xt">${lab(p.t)}</text>` : '').join('')}
        <path d="${line}L${x(pts.length - 1)},${T + ih}L${x(0)},${T + ih}Z" class="ar"/><path d="${line}" class="ln"/>
        <line class="cx" y1="${T}" y2="${T + ih}" x1="0" x2="0" style="opacity:0"/><circle class="dot" r="6" cx="-20" cy="-20" style="opacity:0"/>
        <rect x="${L}" y="${T}" width="${iw}" height="${ih}" fill="transparent" class="hit"/></svg>`;
      const svg = el.querySelector('svg'), cx = svg.querySelector('.cx'), dot = svg.querySelector('.dot');
      const move = e => { const r = svg.getBoundingClientRect(), mx = (e.clientX - r.left) * W / r.width, i = Math.max(0, Math.min(pts.length - 1, Math.round((mx - L) / iw * (pts.length - 1)))), p = pts[i];
        cx.setAttribute('x1', x(i)); cx.setAttribute('x2', x(i)); cx.style.opacity = 1; dot.style.opacity = 1; dot.setAttribute("cx", x(i)); dot.setAttribute('cy', y(p.y));
        showTip(`<b>${tlab(p.t)}</b>${fmt(p.y)}${p.n != null ? `<small>${p.n} ออเดอร์</small>` : ''}`, r.left + x(i) * r.width / W, r.top + y(p.y) * r.height / H); };
      svg.querySelector('.hit').addEventListener('pointermove', move); svg.querySelector('.hit').addEventListener('pointerdown', move);
      svg.querySelector('.hit').addEventListener('pointerleave', () => { cx.style.opacity = 0; dot.style.opacity = 0; hideTip(); });
    };
  }
  /* horizontal bars (HTML): label, outlined bar, value; hover tooltip */
  function hbars(rows, fmt) {
    return el => { const max = Math.max(1, ...rows.map(r => r.v));
      el.innerHTML = `<ul class="hb">${rows.map((r, i) => `<li data-i="${i}" tabindex="0">${r.img ? `<img src="${r.img}" alt="">` : ''}<span class="hb__l">${esc(r.l)}${r.s ? `<small>${esc(r.s)}</small>` : ''}</span><span class="hb__t"><i style="width:${Math.max(1.5, r.v / max * 100)}%;--c:${r.c || '#000'}"></i></span><b class="hb__v">${fmt(r.v)}</b></li>`).join('')}</ul>`;
      el.querySelectorAll('li').forEach(li => { const r = rows[+li.dataset.i]; const on = () => { const b = li.getBoundingClientRect(); showTip(`<b>${esc(r.l)}</b>${fmt(r.v)}${r.tip ? `<small>${r.tip}</small>` : ''}`, b.left + b.width / 2, b.top); };
        li.addEventListener('pointerenter', on); li.addEventListener('focus', on); li.addEventListener('pointerleave', hideTip); li.addEventListener('blur', hideTip); }); };
  }
  /* 100% stacked bar(s) with legend + direct labels */
  function stack(groups) {
    return el => { el.innerHTML = groups.map(g => { const tot = g.parts.reduce((a, p) => a + p.v, 0) || 1;
      return `<div class="astk"><p class="astk__t">${g.t}</p><div class="astk__bar">${g.parts.map(p => `<i style="flex:${Math.max(p.v, .0001)};--c:${p.c}" data-tip="${esc(p.l)}|${num(p.v)} ออเดอร์ · ${pct(p.v / tot)}"><span>${p.v / tot > .12 ? pct(p.v / tot) : ''}</span></i>`).join('')}</div>
        <ul class="lg">${g.parts.map(p => `<li><i style="--c:${p.c}"></i>${p.l} <b>${num(p.v)}</b></li>`).join('')}</ul></div>`; }).join('');
      el.querySelectorAll('[data-tip]').forEach(i => { i.addEventListener('pointerenter', () => { const [a, b] = i.dataset.tip.split('|'), r = i.getBoundingClientRect(); showTip(`<b>${a}</b>${b}`, r.left + r.width / 2, r.top); }); i.addEventListener('pointerleave', hideTip); }); };
  }
  /* columns: 24 hours */
  function cols(vals, labelOf, fmt) {
    return el => { const W = Math.max(280, el.clientWidth), H = 190, L = 34, B = 26, T = 10, iw = W - L - 6, ih = H - T - B, max = nice(Math.max(1, ...vals) * 1.1), bw = iw / vals.length;
      el.innerHTML = `<svg class="ach" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="ออเดอร์ตามชั่วโมง">
        ${[0, .5, 1].map(f => `<line x1="${L}" x2="${W - 6}" y1="${T + ih - f * ih}" y2="${T + ih - f * ih}" class="g"/><text x="${L - 6}" y="${T + ih - f * ih + 4}" class="yt">${short(f * max)}</text>`).join('')}
        ${vals.map((v, i) => { const h = v / max * ih; return `<rect class="col" data-i="${i}" x="${L + i * bw + 1.5}" y="${T + ih - h}" width="${Math.max(2, bw - 3)}" height="${Math.max(0, h)}" rx="2"/>${i % (W < 520 ? 6 : 3) === 0 ? `<text x="${L + i * bw + bw / 2}" y="${H - 8}" class="xt">${labelOf(i)}</text>` : ''}<rect class="hitc" data-i="${i}" x="${L + i * bw}" y="${T}" width="${bw}" height="${ih}" fill="transparent"/>`; }).join('')}</svg>`;
      el.querySelectorAll('.hitc').forEach(h => { const i = +h.dataset.i; const on = () => { const r = h.getBoundingClientRect(); el.querySelectorAll('.col').forEach(c => c.classList.toggle('dim', +c.dataset.i !== i)); showTip(`<b>${labelOf(i)}–${labelOf(i + 1)}</b>${fmt(vals[i])}`, r.left + r.width / 2, r.top + r.height - vals[i] / max * ih); };
        h.addEventListener('pointerenter', on); h.addEventListener('pointerdown', on); h.addEventListener('pointerleave', () => { el.querySelectorAll('.col').forEach(c => c.classList.remove('dim')); hideTip(); }); }); };
  }

  /* ---------- metrics ---------- */
  const live = l => l.filter(o => statusKey(o) !== 'cancelled');
  function metrics(l) { const ok = live(l), rev = ok.reduce((a, o) => a + o.total, 0), cust = new Set(ok.map(o => o.phone || o._who)).size;
    return { rev, n: ok.length, aov: ok.length ? rev / ok.length : 0, cust, cancel: l.length ? (l.length - ok.length) / l.length : 0, units: ok.reduce((a, o) => a + o.items.reduce((b, i) => b + i.q, 0), 0) }; }
  const delta = (a, b, inv = false) => { if (!b) return '<span class="dl">—</span>'; const d = (a - b) / b, up = d >= 0, good = inv ? !up : up; return `<span class="dl ${good ? 'dl--up' : 'dl--dn'}">${up ? '▲' : '▼'} ${Math.abs(d * 100).toFixed(1)}%<small> เทียบช่วงก่อน</small></span>`; };

  /* ---------- dashboard ---------- */
  function spinV() { const s = me(); spinOff = mountSpinDesk(M(), { who: s.name, user: s.u, canEdit: can('spin.edit'), log, bar, ic }); }
  function dash() {
    const all = data(), w = win(all), cur = inW(all, w), prev = w.prev ? inW(all, w.prev) : [], m = metrics(cur), p = metrics(prev), ok = live(cur), cmp = !!w.prev;
    // daily revenue
    /* one or two days -> hourly points, otherwise daily */
    const hourly = w.days <= 2, stepT = t => hourly ? t + 36e5 : addD(t, 1), pts = [];
    for (let t = w.a; t < w.b && t <= w.end; t = stepT(t)) { const e = stepT(t), l = ok.filter(o => o.at >= t && o.at < e); pts.push({ t, y: l.reduce((a, o) => a + o.total, 0), n: l.length }); }
    const brand = BRANDS.map(b => { const v = ok.reduce((a, o) => a + o.items.filter(i => byId(i.id).brand === b.id).reduce((s, i) => s + byId(i.id).sizes[i.s][1] * i.q, 0), 0); return { l: b.name, v, c: BC[b.id], tip: b.th }; }).sort((a, b) => b.v - a.v);
    const prodMap = {}; ok.forEach(o => o.items.forEach(i => { const k = i.id; prodMap[k] = prodMap[k] || { q: 0, v: 0 }; prodMap[k].q += i.q; prodMap[k].v += byId(i.id).sizes[i.s][1] * i.q; }));
    const top = Object.entries(prodMap).sort((a, b) => b[1].v - a[1].v).slice(0, 5).map(([id, x]) => ({ l: byId(id).th, s: `${num(x.q)} ชิ้น`, v: x.v, c: BC[byId(id).brand], img: thumb(id), tip: `${num(x.q)} ชิ้น` }));
    const hrs = Array(24).fill(0); ok.forEach(o => hrs[new Date(o.at).getHours()]++);
    const storeRows = STORES.map(s => { const l = ok.filter(o => o.store === s.id); return { l: s.th, s: `${num(l.length)} ออเดอร์`, v: l.reduce((a, o) => a + o.total, 0), c: '#000', tip: `${num(l.filter(o => o.how === 'pick').length)} รับที่ร้าน · ${num(l.filter(o => o.how === 'home').length)} ส่งจากสาขา` }; }).sort((a, b) => b.v - a.v);
    const sk = stock(), low = ALL.flatMap(pr => pr.sizes.map((z, s) => ({ pr, s, z, q: sk[pr.id + ':' + s] ?? 0 }))).filter(x => x.q <= LOW).sort((a, b) => a.q - b.q);
    const lm = lots(), expRisk = Object.entries(lm).flatMap(([k, l]) => { const [id, si] = k.split(':'), p = byId(id); return p ? l.filter(x => ['out', 'soon'].includes(expState(x.exp))).map(x => ({ p, s: +si, l: x })) : []; }).sort((a, b) => a.l.exp - b.l.exp);
    const homeN = ok.filter(o => o.how === 'home').length, pickN = ok.length - homeN, ppN = ok.filter(o => o.pay === 'pp').length;
    const lab = hourly ? (t => new Date(t).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })) : thD;
    charts.rev = { draw: lineChart(pts, v => baht(v), hourly ? 'ยอดขายรายชั่วโมง' : 'ยอดขายรายวัน', lab, hourly ? (t => thD(t) + ' ' + lab(t)) : thD), table: { head: [hourly ? 'เวลา' : 'วันที่', 'ยอดขาย', 'ออเดอร์'], rows: pts.slice().reverse().map(p => [hourly ? thD(p.t) + ' ' + lab(p.t) : thD(p.t), baht(p.y), num(p.n)]) } };
    charts.brand = { draw: hbars(brand, baht), table: { head: ['แบรนด์', 'ยอดขาย'], rows: brand.map(r => [r.l, baht(r.v)]) } };
    charts.mix = { draw: stack([{ t: 'ช่องทางรับของ', parts: [{ l: 'ส่งถึงบ้าน', v: homeN, c: CH.home }, { l: 'รับที่ร้าน', v: pickN, c: CH.pick }] }, { t: 'การชำระเงิน', parts: [{ l: 'พร้อมเพย์', v: ppN, c: CH.pp }, { l: 'ปลายทาง / ที่ร้าน', v: ok.length - ppN, c: CH.cod }] }]), table: { head: ['ประเภท', 'ออเดอร์', 'สัดส่วน'], rows: [['ส่งถึงบ้าน', num(homeN), pct(homeN / (ok.length || 1))], ['รับที่ร้าน', num(pickN), pct(pickN / (ok.length || 1))], ['พร้อมเพย์', num(ppN), pct(ppN / (ok.length || 1))], ['ปลายทาง / ที่ร้าน', num(ok.length - ppN), pct((ok.length - ppN) / (ok.length || 1))]] } };
    charts.top = { draw: hbars(top, baht), table: { head: ['สินค้า', 'ชิ้น', 'ยอดขาย'], rows: top.map(r => [r.l, r.s, baht(r.v)]) } };
    charts.hrs = { draw: cols(hrs, i => String(i % 24).padStart(2, '0') + ':00', v => `${num(v)} ออเดอร์`), table: { head: ['ชั่วโมง', 'ออเดอร์'], rows: hrs.map((v, i) => [String(i).padStart(2, '0') + ':00', num(v)]) } };
    charts.store = { draw: hbars(storeRows, baht), table: { head: ['สาขา', 'ออเดอร์', 'ยอดขาย'], rows: storeRows.map(r => [r.l, r.s, baht(r.v)]) } };
    M().innerHTML = bar('ภาพรวม', `<div class="adm__tools"><button type="button" class="abtn y" data-go="report">${ic('M12 3v12M7 10l5 5 5-5M4 21h16')}Excel</button></div>`) + rangeBar(w) + `
      <div class="kpis">
        <div class="kpi big"><span>ยอดขายสุทธิ</span><b class="disp">${baht(Math.round(m.rev))}</b>${cmp ? delta(m.rev, p.rev) : ''}</div>
        <div class="kpi"><span>ออเดอร์</span><b class="disp">${num(m.n)}</b>${cmp ? delta(m.n, p.n) : ''}</div>
        <div class="kpi"><span>เฉลี่ยต่อบิล</span><b class="disp">${baht(Math.round(m.aov))}</b>${cmp ? delta(m.aov, p.aov) : ''}</div>
        <div class="kpi"><span>ลูกค้า</span><b class="disp">${num(m.cust)}</b>${cmp ? delta(m.cust, p.cust) : ''}</div>
        <div class="kpi"><span>อัตรายกเลิก</span><b class="disp">${pct(m.cancel)}</b>${cmp ? delta(m.cancel, p.cancel, true) : ''}</div>
      </div>
      <div class="agrid">
        ${card('rev', hourly ? 'ยอดขายรายชั่วโมง' : 'ยอดขายรายวัน', `${w.text} · แตะหรือชี้ที่กราฟเพื่อดูตัวเลข`, 'w2')}
        ${card('brand', 'ยอดขายตามแบรนด์', 'ยอดสินค้าก่อนหักส่วนลด')}
        ${card('mix', 'ช่องทาง & การจ่ายเงิน', 'สัดส่วนจากจำนวนออเดอร์')}
        ${card('top', 'สินค้าขายดี 5 อันดับ', 'เรียงตามยอดขาย')}
        ${card('hrs', 'ลูกค้าสั่งช่วงไหน', 'จำนวนออเดอร์ตามชั่วโมง')}
        ${card('store', 'ยอดขายตามสาขา', 'รับที่ร้าน + ส่งจากสาขา')}
        <article class="acard"><header class="acard__hd"><div><h2>สต็อกใกล้หมด</h2><p>เหลือไม่เกิน ${LOW} ชิ้น</p></div><button type="button" class="acard__tb" data-go="stock">จัดการ</button></header>
          <ul class="alist">${low.length ? low.slice(0, 6).map(x => `<li><img src="${thumb(x.pr.id)}" alt=""><span>${esc(x.pr.th)}<small>${esc(x.z[0])}</small></span><b class="${x.q ? 'lowq' : 'zero'}">${x.q ? `เหลือ ${x.q}` : 'หมด'}</b></li>`).join('') : '<li class="empty">สต็อกพอทุกตัว</li>'}</ul></article>
        <article class="acard"><header class="acard__hd"><div><h2>ใกล้หมดอายุ</h2><p>ล็อตที่หมดอายุแล้วหรือเหลือไม่เกิน ${EXP_SOON} วัน</p></div><button type="button" class="acard__tb" data-go="stock" data-sv="exp">จัดการ</button></header>
          <ul class="alist">${expRisk.length ? expRisk.slice(0, 6).map(x => `<li><img src="${thumb(x.p.id)}" alt=""><span>${esc(x.p.th)}<small>${esc(x.p.sizes[x.s][0])} · ล็อต ${x.l.id} · ${num(x.l.q)} ชิ้น</small></span>${expPill(x.l.exp)}</li>`).join('') : '<li class="empty">ไม่มีล็อตที่ใกล้หมดอายุ</li>'}</ul></article>
        <article class="acard w2"><header class="acard__hd"><div><h2>ออเดอร์ล่าสุด</h2><p>แตะเพื่อดูรายละเอียดและเปลี่ยนสถานะ</p></div><button type="button" class="acard__tb" data-go="orders">ดูทั้งหมด</button></header>
          <div class="orows">${all.slice(0, 6).map(orow).join('') || '<p class="empty">ยังไม่มีออเดอร์</p>'}</div></article>
      </div>`;
    wire(); wireRows();
  }
  function wireGo() { M().querySelectorAll('[data-go]').forEach(b => b.onclick = () => { if (b.dataset.sv) st.sv = b.dataset.sv; location.hash = 'admin-' + b.dataset.go; }); }

  /* ---------- orders ---------- */
  /* LINE orders share the list, in green; the switch above the list shows them on their own */
  const srcBar = () => `<div class="osrc" role="group" aria-label="แยกออเดอร์"><button type="button" data-src="all" aria-pressed="${st.src !== 'line'}">ออเดอร์ทั้งหมด</button><button type="button" class="osrc__line" data-src="line" aria-pressed="${st.src === 'line'}">ออเดอร์ LINE${lineRows.length ? `<b>${num(lineRows.filter(o => !['done', 'cancelled'].includes(o.k)).length)} ค้าง</b>` : ''}</button></div>`;
  const wireSrc = () => { M().onclick = e => { const b = e.target.closest('[data-src]'); if (!b || st.tab !== 'orders') return; st.src = b.dataset.src; st.lq = ''; st.more = 40; view(); }; };
  const lrow = o => `<button type="button" class="orow orow--line" data-line="${esc(o.no)}"><span class="orow__no">#${esc(o.no)} <em class="line">LINE</em></span><span class="orow__d">${thDT(o.at)}</span><span class="orow__c">${esc(o.name || '-')}<small>${o.how === 'pick' ? 'รับที่' + (STORES.find(s => s.id === o.store)?.th.replace('สาขา', '') || 'ร้าน') : 'ส่งถึงบ้าน'} · ${o.units} ชิ้น</small></span><b class="orow__t">${baht(o.total)}</b><span class="ast ast--${o.k}">${o.label}</span><span class="orow__go" aria-hidden="true">›</span></button>`;
  const kOf = o => o.line ? o.k : statusKey(o);
  async function loadLines() {
    lineAt = Date.now();
    const rows = await lineOrders();
    if (JSON.stringify(rows) === JSON.stringify(lineRows)) return;
    lineRows = rows;
    /* redraw only if the list is what is on screen and nobody is in the middle of something */
    const again = { dash, orders: st.src !== 'line' && orders, customers, report }[st.tab];
    if (again && !drawer && document.activeElement?.tagName !== 'INPUT') again();
  }
  const orow = o => `<button type="button" class="orow" data-no="${o.no}"><span class="orow__no">#${o.no}${o._demo ? '' : ' <em class="real">จริง</em>'}</span><span class="orow__d">${thDT(o.at)}</span><span class="orow__c">${esc(o.name || '-')}<small>${o.how === 'pick' ? 'รับที่' + (STORES.find(s => s.id === o.store)?.th.replace('สาขา', '') || 'ร้าน') : 'ส่งถึงบ้าน'} · ${o.items.reduce((a, i) => a + i.q, 0)} ชิ้น</small></span><b class="orow__t">${baht(o.total)}</b>${pill(o)}<span class="orow__go" aria-hidden="true">›</span></button>`;
  function wireRows() { wireGo(); M().querySelectorAll('.orow').forEach(b => b.onclick = () => openDrawer(b.dataset.no)); }
  function orders() {
    if (st.src === 'line') { lineAt = 0; mountPayAdmin(M, { bar: () => bar('ออเดอร์') + srcBar(), q: st.lq }); return wireSrc(); }
    const inLine = new Set(lineRows.map(o => o.no));
    const all = [...inW(data(), win()).filter(o => !inLine.has(o.no)), ...inW(lineRows, win())].sort((a, b) => b.at - a.at), q = st.q.trim().toLowerCase();
    const groups = [['all', 'ทั้งหมด'], ['new', 'ใหม่'], ['packing', 'กำลังแพ็ก'], ['shipping', 'จัดส่ง'], ['ready', 'พร้อมรับ'], ['done', 'สำเร็จ'], ['cancelled', 'ยกเลิก']];
    const cnt = k => k === 'all' ? all.length : all.filter(o => kOf(o) === k).length;
    let l = st.f === 'all' ? all : all.filter(o => kOf(o) === st.f);
    if (q) l = l.filter(o => o.no.toLowerCase().includes(q) || (o.name || '').toLowerCase().includes(q) || (o.phone || o._who || '').includes(q.replace(/\D/g, '') || '¤'));
    const toPack = l.filter(o => !o.line && ['new', 'packing'].includes(statusKey(o)));
    M().innerHTML = bar('ออเดอร์', `<div class="adm__tools"><button type="button" class="abtn" id="oPrint" ${toPack.length ? '' : 'disabled'} title="ใบแพ็กของออเดอร์ใหม่และกำลังแพ็กในรายการนี้">${ic('M6 9V3h12v6M6 18H4v-7h16v7h-2M6 14h12v7H6z')}พิมพ์ใบแพ็กที่รอแพ็ก (${toPack.length})</button></div>`) + srcBar() + rangeBar() + `
      <div class="ofil"><label class="sr" for="oq">ค้นหาออเดอร์</label><input id="oq" type="search" placeholder="ค้นหาเลขออเดอร์ ชื่อ หรือเบอร์" value="${esc(st.q)}" autocomplete="off">
        <div class="chipsx" role="group" aria-label="กรองตามสถานะ">${groups.map(([k, lb]) => `<button type="button" data-f="${k}" aria-pressed="${st.f === k}">${lb}<b>${num(cnt(k))}</b></button>`).join('')}</div></div>
      <p class="adm__cnt" aria-live="polite">${num(l.length)} ออเดอร์ · ยอดรวม ${baht(l.filter(o => kOf(o) !== 'cancelled').reduce((a, o) => a + o.total, 0))}</p>
      <div class="orows orows--full"><div class="orows__hd" aria-hidden="true"><span>เลขที่</span><span>วันเวลา</span><span>ลูกค้า</span><span>ยอด</span><span>สถานะ</span></div>${l.slice(0, st.more).map(o => o.line ? lrow(o) : orow(o)).join('') || '<p class="empty">ไม่พบออเดอร์ที่ตรงกับตัวกรอง</p>'}</div>
      ${l.length > st.more ? `<button type="button" class="abtn more" id="oMore">แสดงเพิ่ม (${num(l.length - st.more)})</button>` : ''}`;
    wire(); wireRows(); wireSrc();
    M().querySelectorAll('[data-line]').forEach(b => b.onclick = () => { st.src = 'line'; st.lq = b.dataset.line; view(); });
    const qi = M().querySelector('#oq'); qi.oninput = () => { st.q = qi.value; st.more = 40; clearTimeout(qi._t); qi._t = setTimeout(() => { orders(); const n = M().querySelector('#oq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 220); };
    M().querySelectorAll('[data-f]').forEach(b => b.onclick = () => { st.f = b.dataset.f; st.more = 40; orders(); });
    M().querySelector('#oMore')?.addEventListener('click', () => { st.more += 60; orders(); });
    M().querySelector('#oPrint').onclick = () => printSlips(toPack);
  }
  /* delivery block in the order drawer: the tracking card once shipped, otherwise the carrier + number form */
  function shipSec(o, k, edit) {
    if (o.how !== 'home') return `<h3>การรับสินค้า</h3><p class="adr__c">ลูกค้ามารับเองที่${esc(STORES.find(x => x.id === o.store)?.th || 'ร้าน')} ไม่ต้องใช้เลขพัสดุ</p>`;
    const t = trackOf(o);
    if (t && !edit) return `<h3>การจัดส่ง</h3><div class="trk"><span class="trk__c">${ic('M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z')}${CARRIERS[t.c].th}</span><b class="trk__no">${t.no}</b>${t.at ? `<small>ส่งของเมื่อ ${thDT(t.at)}</small>` : ''}<div class="trk__b"><button type="button" class="abtn sm" data-copy="${t.no}">${ic('M8 8h12v12H8zM4 16V4h12')}คัดลอก</button>${k !== 'cancelled' ? '<button type="button" class="abtn sm" data-tedit>แก้ไข</button>' : ''}</div></div>`;
    if (k === 'cancelled') return '';
    const c0 = o.carrier || 'kerry';
    return `<h3>การจัดส่ง</h3><div class="trkf" id="trkF"><div class="chipsx chipsx--sm" role="radiogroup" aria-label="บริษัทขนส่ง">${Object.entries(CARRIERS).map(([id, c]) => `<button type="button" role="radio" data-car="${id}" aria-checked="${id === c0}" aria-pressed="${id === c0}">${c.th}</button>`).join('')}</div>
      <label class="fl"><span>เลขพัสดุ</span><input id="trkN" value="${esc(t?.no || '')}" placeholder="${CARRIERS[c0].ph}" autocapitalize="characters" spellcheck="false" maxlength="24" autocomplete="off"><em class="fl__e" id="trkE"></em></label>
      <button type="button" class="abtn y" data-tsave>${['new', 'packing'].includes(k) ? 'บันทึก + เปลี่ยนเป็น "กำลังจัดส่ง"' : 'บันทึกเลขพัสดุ'}</button>${edit ? '<button type="button" class="ped__lnk" data-tcancel>ไม่แก้ไข</button>' : ''}</div>`;
  }
  async function copyText(t) {
    try { await navigator.clipboard.writeText(t); } catch { const i = document.createElement('textarea'); i.value = t; i.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(i); i.select(); try { document.execCommand('copy'); } catch { } i.remove(); }
    toast(`คัดลอก ${t} แล้ว`);
  }
  function openDrawer(no, editTrack = false) {
    const o = data().find(x => x.no === no); if (!o) return; closeDrawer(true);
    const k = statusKey(o), flow = flowOf(o), i = flow.indexOf(k), next = k !== 'cancelled' && i < flow.length - 1 ? flow[i + 1] : null, s = STORES.find(x => x.id === o.store);
    drawer = document.createElement('div'); drawer.className = 'adr'; drawer.setAttribute('role', 'dialog'); drawer.setAttribute('aria-modal', 'true'); drawer.setAttribute('aria-labelledby', 'adrH');
    drawer.innerHTML = `<div class="adr__p"><header class="adr__hd"><div><p class="disp">ออเดอร์${o._demo ? ' · ตัวอย่าง' : ' · จริง'}</p><h2 id="adrH">#${o.no}</h2></div><button type="button" class="adr__x" aria-label="ปิด">✕</button></header>
      <div class="adr__bd">
        <div class="adr__st">${pill(o)}<span>${thDT(o.at)}</span></div>
        <ol class="tl">${flow.map((f, j) => `<li class="${k === 'cancelled' ? '' : j < i ? 'did' : j === i ? 'now' : ''}"><i></i>${ST[f].th}</li>`).join('')}${k === 'cancelled' ? `<li class="cx"><i></i>ยกเลิก${o.cancelBy === 'customer' ? 'โดยลูกค้า' : o.cancelBy === 'staff' ? 'โดยร้าน' : ''}${o.cancelledAt ? ' · ' + thDT(o.cancelledAt) : ''}</li>` : ''}</ol>
        <h3>สินค้า</h3><ul class="adr__it">${o.items.map(it => { const p = byId(it.id); return `<li><img src="${thumb(it.id)}" alt=""><span>${esc(p.th)}<small>${esc(p.sizes[it.s][0])} · ${baht(p.sizes[it.s][1])} × ${it.q}</small></span><b>${baht(p.sizes[it.s][1] * it.q)}</b></li>`; }).join('')}</ul>
        <dl class="adr__tot"><dt>ยอดสินค้า</dt><dd>${baht(o.sub)}</dd>${o.disc ? `<dt>ส่วนลด${o.code ? ' (' + esc(o.code) + ')' : ''}</dt><dd>−${baht(o.disc)}</dd>` : ''}<dt>ค่าส่ง</dt><dd>${o.ship ? baht(o.ship) : 'ฟรี'}</dd><dt class="big">รวม</dt><dd class="big">${baht(o.total)}</dd></dl>
        <h3>ลูกค้า</h3><p class="adr__c"><b>${esc(o.name || '-')}</b> · ${esc(o.phone || o._who || '-')}<br>${o.how === 'pick' ? 'รับที่ ' + esc(s ? s.th : 'ร้าน') : esc((o.addr || '') + ' ' + (o.zip || ''))}<br>${o.pay === 'cod' ? (o.how === 'pick' ? 'จ่ายที่ร้าน' : 'เก็บเงินปลายทาง') : 'พร้อมเพย์'}</p>
        ${shipSec(o, k, editTrack)}
      </div>
      <footer class="adr__ft" id="adrFt">${next ? `<button type="button" class="abtn y" data-next="${next}">ย้ายไป: ${ST[next].th} →</button>` : ''}${k !== 'cancelled' && k !== 'done' ? `<button type="button" class="abtn red" data-cx>ยกเลิกออเดอร์</button>` : ''}${!next && (k === 'done' || k === 'cancelled') ? `<p class="adr__fin">${k === 'done' ? 'ออเดอร์นี้เสร็จสมบูรณ์แล้ว' : 'ออเดอร์นี้ถูกยกเลิกแล้ว'}</p>` : ''}${k !== 'cancelled' ? `<button type="button" class="abtn" data-print>${ic('M6 9V3h12v6M6 18H4v-7h16v7h-2M6 14h12v7H6z')}พิมพ์ใบแพ็ก</button>` : ''}</footer></div>`;
    app.querySelector('#adm').appendChild(drawer); requestAnimationFrame(() => drawer.classList.add('on'));
    const prev = document.activeElement; drawer._prev = prev; drawer.querySelector('.adr__x').focus({ preventScroll: true });
    drawer.addEventListener('click', e => {
      if (!can('orders.edit') && e.target.closest('[data-next],[data-tsave],[data-tedit],[data-cx],[data-cxy],[data-print]')) return;
      if (e.target === drawer || e.target.closest('.adr__x')) return closeDrawer();
      const n = e.target.closest('[data-next]');
      if (n && n.dataset.next === 'shipping' && o.how === 'home' && !trackOf(o)) { const inp = drawer.querySelector('#trkN'); drawer.querySelector('#trkE').textContent = 'ใส่เลขพัสดุก่อนเปลี่ยนเป็น "กำลังจัดส่ง" ลูกค้าจะได้ติดตามของได้'; inp.setAttribute('aria-invalid', 'true'); inp.focus(); inp.scrollIntoView({ block: 'center', behavior: RM ? 'auto' : 'smooth' }); return; }
      if (n) { patchOrder(o, { st: n.dataset.next }); did('order', `#${o.no} → ${ST[n.dataset.next].th}`, o.no); closeDrawer(true); view(); openDrawer(o.no); return; }
      const car = e.target.closest('[data-car]'); if (car) { drawer.querySelectorAll('[data-car]').forEach(x => { x.setAttribute('aria-pressed', x === car); x.setAttribute('aria-checked', x === car); }); drawer.querySelector('#trkN').placeholder = CARRIERS[car.dataset.car].ph; return; }
      if (e.target.closest('[data-tsave]')) { const inp = drawer.querySelector('#trkN'), v = cleanTrack(inp.value), c = drawer.querySelector('[data-car][aria-pressed=true]').dataset.car;
        if (!validTrack(v)) { drawer.querySelector('#trkE').textContent = v ? 'เลขพัสดุควรเป็นตัวอักษรอังกฤษหรือตัวเลข 8–20 ตัว' : 'ใส่เลขพัสดุจากใบเสร็จขนส่ง'; inp.setAttribute('aria-invalid', 'true'); inp.focus(); return; }
        const toShip = ['new', 'packing'].includes(k); patchOrder(o, { carrier: c, track: v, shippedAt: o.shippedAt || Date.now(), ...(toShip ? { st: 'shipping' } : {}) });
        did('order', toShip ? `#${o.no} กำลังจัดส่ง · ${CARRIERS[c].th} ${v}` : `บันทึกเลขพัสดุ #${o.no} · ${CARRIERS[c].th} ${v}`, o.no); closeDrawer(true); view(); openDrawer(o.no); return; }
      if (e.target.closest('[data-tedit]')) { closeDrawer(true); openDrawer(o.no, true); setTimeout(() => drawer?.querySelector('#trkN')?.focus(), 80); return; }
      if (e.target.closest('[data-tcancel]')) { closeDrawer(true); openDrawer(o.no); return; }
      const cp = e.target.closest('[data-copy]'); if (cp) { copyText(cp.dataset.copy); return; }
      if (e.target.closest('[data-print]')) { printSlips([data().find(x => x.no === o.no)]); return; }
      if (e.target.closest('[data-cx]')) { drawer.querySelector('#adrFt').innerHTML = `<p class="adr__q"><b>ยกเลิก #${o.no}?</b> ${o._demo ? '' : 'สินค้าจะคืนเข้าสต็อก '}แจ้งลูกค้าก่อนยกเลิกทุกครั้ง</p><button type="button" class="abtn red" data-cxy>ยืนยันยกเลิก</button><button type="button" class="abtn" data-cxn>ไม่ยกเลิก</button>`; drawer.querySelector('[data-cxn]').focus(); return; }
      if (e.target.closest('[data-cxn]')) { closeDrawer(true); openDrawer(o.no); return; }
      if (e.target.closest('[data-cxy]')) { patchOrder(o, { st: 'cancelled', cancelledAt: Date.now(), cancelBy: 'staff' }); if (!o._demo) moveStock(o.items, 1, o.no, who()); did('order', `ยกเลิก #${o.no} แล้ว (คืนของเข้าสต็อก)`, o.no); closeDrawer(true); view(); openDrawer(o.no); }
    });
    drawer.querySelector('#trkN')?.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); drawer.querySelector('[data-tsave]').click(); } });
    drawer.querySelector('#trkN')?.addEventListener('input', e => { e.target.removeAttribute('aria-invalid'); drawer.querySelector('#trkE').textContent = ''; });
    onKey = e => { if (e.key === 'Escape' && !document.querySelector('.slp')) closeDrawer(); }; addEventListener('keydown', onKey);
  }
  function closeDrawer(now) { if (!drawer) return; const d = drawer; drawer = null; removeEventListener('keydown', onKey); d.classList.remove('on'); setTimeout(() => d.remove(), now || RM ? 0 : 260); if (!now) d._prev?.focus?.({ preventScroll: true }); }

  /* ---------- packing slips: preview on screen, then the browser's print (100 × 150 mm label pages) ---------- */
  function slip(o) {
    const s = STORES.find(x => x.id === o.store), t = trackOf(o), units = o.items.reduce((a, i) => a + i.q, 0);
    return `<article class="slip"><header class="slip__hd"><span class="slip__logo"><img src="img/mark.svg" alt="" width="24" height="24">ALLABOUTPET</span><span class="slip__no"><small>ออเดอร์</small><b>#${o.no}</b><small>${thDT(o.at)}</small></span></header>
      <section class="slip__to"><small>${o.how === 'home' ? 'ผู้รับ' : 'ลูกค้ารับที่ร้าน'}</small><b>${esc(o.name || '-')}</b><p>โทร ${esc(o.phone || o._who || '-')}</p><p>${o.how === 'home' ? esc(`${o.addr || ''} ${o.zip || ''}`) : esc(s ? s.th : '')}</p></section>
      <div class="slip__meta"><span>${o.how === 'home' ? (t ? `${CARRIERS[t.c].th}<b>${t.no}</b>` : 'เลขพัสดุ<b>__________________</b>') : `รับที่<b>${esc(s ? s.th : 'ร้าน')}</b>`}</span><span class="${o.pay === 'cod' ? 'cod' : ''}">${o.pay === 'cod' ? (o.how === 'pick' ? 'เก็บเงินที่ร้าน' : 'เก็บเงินปลายทาง') + `<b>${baht(o.total)}</b>` : 'ชำระแล้ว<b>พร้อมเพย์</b>'}</span></div>
      <table class="slip__it"><thead><tr><th aria-label="หยิบแล้ว"></th><th>สินค้า</th><th>หยิบล็อต</th><th>จำนวน</th></tr></thead><tbody>${o.items.map(i => { const p = byId(i.id), l = pickLot(i.id, i.s); return `<tr><td><i class="slip__ck"></i></td><td><b>${esc(p.th)}</b><small>${esc(brandOf(p).name)} · ${esc(p.sizes[i.s][0])}</small></td><td>${l ? `${l.id}<small>หมดอายุ ${expD(l.exp)}</small>` : '-'}</td><td class="q">${i.q}</td></tr>`; }).join('')}</tbody></table>
      <footer class="slip__ft"><span>รวม <b>${units}</b> ชิ้น</span><span>แพ็กโดย ________</span><span>ตรวจโดย ________</span></footer>
      <p class="slip__from">จาก ALLABOUTPET ${esc(s ? s.th : '')}${s?.addr ? ' · ' + esc(s.addr) : ''}</p></article>`;
  }
  function printSlips(list) {
    list = list.filter(Boolean); if (!list.length || !can('orders.edit')) return;
    log('order', list.length > 1 ? `เปิดใบแพ็กของ ${list.length} ออเดอร์เพื่อพิมพ์` : `เปิดใบแพ็กของ #${list[0].no} เพื่อพิมพ์`, list.length > 1 ? '' : list[0].no);
    document.querySelector('.slp')?.remove();
    const el = document.createElement('div'); el.className = 'slp'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'ตัวอย่างใบแพ็ก'); el._prev = document.activeElement;
    el.innerHTML = `<div class="slp__bar"><p><b>ใบแพ็ก ${list.length} ใบ</b><span>กระดาษ 100 × 150 มม. (สติกเกอร์ขนส่ง) หรือ A6</span></p><button type="button" class="abtn" data-sx>ปิด</button><button type="button" class="abtn y" data-sp>${ic('M6 9V3h12v6M6 18H4v-7h16v7h-2M6 14h12v7H6z')}พิมพ์</button></div><div class="slp__pages">${list.map(slip).join('')}</div>`;
    document.body.appendChild(el); document.body.classList.add('printing');
    const close = () => { el.remove(); document.body.classList.remove('printing'); removeEventListener('keydown', k, true); el._prev?.focus?.({ preventScroll: true }); };
    const k = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    addEventListener('keydown', k, true);
    el.querySelector('[data-sx]').onclick = close;
    el.querySelector('[data-sp]').onclick = () => { try { window.print(); } catch { toast('เบราว์เซอร์นี้ไม่อนุญาตให้พิมพ์จากหน้านี้'); } };
    el.querySelector('[data-sp]').focus();
  }

  /* ---------- products: list + editor ---------- */
  const SWATCH = ['#F1CD7E', '#F1E07E', '#DFB890', '#DF9A90', '#DF9E90', '#E9B4CA', '#BDAAE6', '#A1B4E4', '#90C0DF', '#99D5E1', '#92DED8', '#ABDC93', '#DCB994', '#F4EFE4'];
  const NUT = ['โปรตีน', 'ไขมัน', 'ไฟเบอร์', 'ความชื้น'];
  let ped = null;
  function products() {
    const sk = stock(), q = (st.pq || '').trim().toLowerCase(), f = st.pf || 'all', b = st.pb || 'all';
    const w30 = Date.now() - 30 * DAY, sold = {}; live(data()).filter(o => o.at >= w30).forEach(o => o.items.forEach(i => { sold[i.id] = (sold[i.id] || 0) + i.q; }));
    const cnt = { all: ALL.length, on: ALL.filter(p => !p.hidden).length, off: ALL.filter(p => p.hidden).length };
    let l = ALL.slice();
    if (f === 'on') l = l.filter(p => !p.hidden); if (f === 'off') l = l.filter(p => p.hidden);
    if (b !== 'all') l = l.filter(p => p.brand === b);
    if (q) l = l.filter(p => (p.th + ' ' + p.en + ' ' + brandOf(p).name).toLowerCase().includes(q));
    M().innerHTML = bar('สินค้า', `<div class="adm__tools"><button type="button" class="abtn y" id="pAdd">${ic('M12 5v14M5 12h14')}เพิ่มสินค้า</button></div>`) + `
      <div class="ofil"><label class="sr" for="pq">ค้นหาสินค้า</label><input id="pq" type="search" placeholder="ค้นหาชื่อสินค้าหรือแบรนด์" value="${esc(st.pq || '')}" autocomplete="off">
        <div class="chipsx" role="group" aria-label="สถานะการขาย">${[['all', 'ทั้งหมด'], ['on', 'วางขาย'], ['off', 'ปิดการขาย']].map(([k, lb]) => `<button type="button" data-pf="${k}" aria-pressed="${f === k}">${lb}<b>${cnt[k]}</b></button>`).join('')}</div>
        <div class="chipsx chipsx--sm" role="group" aria-label="แบรนด์">${[['all', 'ทุกแบรนด์'], ...BRANDS.map(x => [x.id, x.name])].map(([k, lb]) => `<button type="button" data-pb="${k}" aria-pressed="${b === k}">${lb}</button>`).join('')}</div></div>
      <p class="adm__cnt" aria-live="polite">${num(l.length)} สินค้า${f === 'all' && cnt.off ? ` · ปิดการขาย ${cnt.off}` : ''}</p>
      <ul class="pdl">${l.map(p => { const tot = p.sizes.reduce((a, _, s) => a + (sk[p.id + ':' + s] ?? 0), 0); return `<li class="pdl__i${p.hidden ? ' off' : ''}" data-id="${p.id}">
        <div class="pdl__top"><img src="${thumb(p.id)}" alt="" loading="lazy">
          <div class="pdl__n"><b>${esc(p.th)}</b><small>${esc(p.en)}</small><span class="pdl__tags"><em><i style="--c:${BC[p.brand] || '#000'}"></i>${esc(brandOf(p).name)}</em><em>${PET[p.pet]}</em><em>${KIND[p.kind]}</em>${p._new ? '<em class="new">เพิ่มใหม่</em>' : ''}${p.hidden ? '<em class="hid">ปิดการขาย</em>' : ''}</span></div></div>
        <ul class="pdl__sz">${p.sizes.map((z, s) => `<li><span>${esc(z[0])}</span><b>${baht(z[1])}</b><small>สต็อก ${num(sk[p.id + ':' + s] ?? 0)}</small>${p.cost?.[s] ? `<small class="pdl__cost">ทุน ${baht(p.cost[s])} · กำไร ${Math.round((z[1] - p.cost[s]) / z[1] * 100)}%</small>` : ''}</li>`).join('')}</ul>
        <p class="pdl__m"><span>สต็อกรวม <b>${num(tot)}</b></span><span>ขาย 30 วัน <b>${num(sold[p.id] || 0)}</b> ชิ้น</span></p>
        <div class="pdl__ft"><label class="sw"><input type="checkbox" data-live ${p.hidden ? '' : 'checked'} aria-label="วางขาย ${esc(p.th)}"><span></span>${p.hidden ? 'ปิดการขาย' : 'วางขาย'}</label><button type="button" class="abtn sm" data-edit>${ic('M4 20h4L19 9l-4-4L4 16zM14 6l4 4')}แก้ไข</button></div></li>`; }).join('') || '<li class="empty">ไม่พบสินค้าที่ตรงกับตัวกรอง</li>'}</ul>`;
    const pq = M().querySelector('#pq'); pq.oninput = () => { st.pq = pq.value; clearTimeout(pq._t); pq._t = setTimeout(() => { products(); const n = M().querySelector('#pq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 220); };
    M().querySelectorAll('[data-pf]').forEach(x => x.onclick = () => { st.pf = x.dataset.pf; products(); });
    M().querySelectorAll('[data-pb]').forEach(x => x.onclick = () => { st.pb = x.dataset.pb; products(); });
    M().querySelector('#pAdd').onclick = () => openEditor(null);
    M().querySelectorAll('[data-edit]').forEach(x => x.onclick = () => openEditor(x.closest('[data-id]').dataset.id));
    M().querySelectorAll('[data-live]').forEach(x => x.onchange = () => { const id = x.closest('[data-id]').dataset.id; setLive(id, x.checked); });
  }
  function patchCat(id, rec) {
    const c = catalog();
    if (isBase(id)) { const b = baseOf(id), e = { ...(c.edits[id] || {}), ...rec };
      Object.keys(e).forEach(k => { if (JSON.stringify(e[k]) === JSON.stringify(b[k] ?? (k === 'hidden' ? false : undefined))) delete e[k]; });
      if (Object.keys(e).length) c.edits[id] = e; else delete c.edits[id]; }
    else { const i = c.added.findIndex(a => a.id === id); if (i >= 0) c.added[i] = { ...c.added[i], ...rec }; else c.added.push({ id, ...rec }); }
    saveCatalog(c); forget(id);
  }
  function setLive(id, on) {
    if (!can('products.edit')) return products();
    patchCat(id, { hidden: !on }); const p = byId(id);
    did('product', on ? `วางขาย "${p.th}" ในหน้าร้านแล้ว` : `ปิดการขาย "${p.th}" แล้ว ลูกค้าจะไม่เห็นในร้าน`, id); products();
  }
  const usedIn = id => allOrders().some(o => o.items.some(i => i.id === id));
  function openEditor(id) {
    if (!can('products.edit')) return;
    closeEditor(true);
    const p0 = id ? byId(id) : null, isNew = !p0, nOld = p0 ? p0.sizes.length : 0, sk = stock();
    const d = p0 ? JSON.parse(JSON.stringify({ th: p0.th, en: p0.en, brand: p0.brand, pet: p0.pet, kind: p0.kind, color: p0.color, sizes: p0.sizes, blurb: p0.blurb || '', ing: p0.ing || '', kcal: p0.kcal || '', nut: p0.nut || {}, bits: p0.bits || [], hidden: !!p0.hidden, pack: p0.pack || null }))
      : { th: '', en: '', brand: 'aap', pet: 'dog', kind: 'dry', color: '#F1CD7E', sizes: [['', '']], blurb: '', ing: '', kcal: '', nut: {}, bits: [...DEF.dry.bits], hidden: false, pack: null };
    const init = JSON.stringify(d), newQ = {};
    const packKey = () => JSON.stringify(d.pack?.shape ? [d.pack, d.color] : null), pack0 = packKey();
    let mode = 'edit';
    ped = document.createElement('div'); ped.className = 'adr ped'; ped.setAttribute('role', 'dialog'); ped.setAttribute('aria-modal', 'true'); ped.setAttribute('aria-labelledby', 'pedH'); ped._prev = document.activeElement;
    const seg = (g, opts, v) => `<div class="seg" role="radiogroup" aria-label="${g}">${opts.map(([k, l]) => `<button type="button" role="radio" data-g="${g}" data-v="${k}" aria-checked="${v === k}" aria-pressed="${v === k}">${l}</button>`).join('')}</div>`;
    ped.innerHTML = `<div class="adr__p ped__p">
      <header class="adr__hd"><div><p class="disp">${isNew ? 'สินค้าใหม่' : 'แก้ไขสินค้า'}</p><h2 id="pedH">${isNew ? 'เพิ่มสินค้า' : esc(p0.th)}</h2></div><button type="button" class="adr__x" aria-label="ปิด">✕</button></header>
      <form class="adr__bd ped__f" id="pedF" novalidate autocomplete="off">
        <div class="ped__pv" aria-hidden="true"><canvas id="pedCv" width="300" height="426"></canvas><img id="pedImg" alt="" hidden><small id="pedPvL">ตัวอย่างหน้าซอง</small></div>
        <fieldset class="ped__g"><legend>ข้อมูลหลัก</legend>
          <label class="fl"><span>ชื่อสินค้า (ไทย) <i>*</i></span><input name="th" maxlength="40" value="${esc(d.th)}" placeholder="เช่น ไก่ & ฟักทอง"><em class="fl__e" id="eTh"></em></label>
          <label class="fl"><span>ชื่อบนซอง (อังกฤษ) <i>*</i></span><input name="en" maxlength="30" value="${esc(d.en)}" placeholder="เช่น CHICKEN & PUMPKIN" autocapitalize="characters" spellcheck="false"><small>ใส่ & เพื่อแบ่งเป็นสองบรรทัด</small><em class="fl__e" id="eEn"></em></label>
          <div class="fl"><span>แบรนด์</span><div class="chipsx chipsx--sm" role="radiogroup" aria-label="แบรนด์">${BRANDS.map(x => `<button type="button" role="radio" data-g="brand" data-v="${x.id}" aria-checked="${d.brand === x.id}" aria-pressed="${d.brand === x.id}">${x.name}</button>`).join('')}</div></div>
          <div class="fl2"><div class="fl"><span>สำหรับ</span>${seg('pet', [['dog', 'น้องหมา'], ['cat', 'น้องแมว']], d.pet)}</div><div class="fl"><span>ประเภท</span>${seg('kind', [['dry', 'เม็ด'], ['wet', 'เปียก'], ['treat', 'ขนม']], d.kind)}</div></div>
        </fieldset>
        <fieldset class="ped__g"><legend>ขนาดและราคา</legend>
          <div class="psz" id="pSz"></div><em class="fl__e" id="eSz"></em>
          <button type="button" class="abtn sm" id="pSzAdd">${ic('M12 5v14M5 12h14')}เพิ่มขนาด</button>
          ${nOld ? '<p class="ped__note">ขนาดที่มีอยู่แล้วลบไม่ได้ เพื่อให้ออเดอร์เก่ายังแสดงถูกต้อง ถ้าไม่ขายแล้วให้ปิดการขายทั้งสินค้า</p>' : ''}
        </fieldset>
        <fieldset class="ped__g"><legend>แพ็กเกจ 3D</legend>
          <div class="fl"><span>ทรงแพ็กเกจ</span><div class="chipsx chipsx--sm" role="radiogroup" aria-label="ทรงแพ็กเกจ">${[['', 'ซองวาดเดิม'], ...Object.entries(SHAPES).map(([k, v]) => [k, v.th])].map(([k, l]) => `<button type="button" role="radio" data-shape="${k}" aria-checked="false" aria-pressed="false">${l}</button>`).join('')}</div></div>
          <div id="pKit"></div>
        </fieldset>
        <fieldset class="ped__g"><legend>หน้าซอง</legend>
          <div class="fl"><span>สีซอง</span><div class="swt" role="radiogroup" aria-label="สีซอง">${SWATCH.map(c => `<button type="button" role="radio" data-col="${c}" style="--c:${c}" aria-checked="${d.color.toLowerCase() === c.toLowerCase()}" aria-label="สี ${c}"></button>`).join('')}<label class="swt__c" title="เลือกสีเอง"><input type="color" id="pCol" value="${d.color}"><span>สีอื่น</span></label></div></div>
          <div class="fl"><span>สติกเกอร์วัตถุดิบ <small id="bitN"></small></span><div class="bitp" role="group" aria-label="สติกเกอร์วัตถุดิบ เลือกได้ 3">${Object.keys(BITS).map(k => `<button type="button" data-bit="${k}" aria-pressed="false" aria-label="${k}"><img src="${bitURL(k)}" alt=""></button>`).join('')}</div></div>
        </fieldset>
        <fieldset class="ped__g"><legend>รายละเอียด</legend>
          <label class="fl"><span>คำโปรย</span><textarea name="blurb" rows="2" maxlength="160" placeholder="ประโยคสั้นๆ ที่ขึ้นในหน้าสินค้า">${esc(d.blurb)}</textarea></label>
          <label class="fl"><span>ส่วนผสม</span><textarea name="ing" rows="3" placeholder="เรียงจากมากไปน้อย">${esc(d.ing)}</textarea></label>
          <div class="fl5">${NUT.map(n => `<label class="fl"><span>${n}</span><input name="nut-${n}" value="${esc(d.nut[n] || '')}" placeholder="%" maxlength="6"></label>`).join('')}<label class="fl"><span>kcal/กก.</span><input name="kcal" inputmode="numeric" value="${esc(String(d.kcal || ''))}" maxlength="5"></label></div>
        </fieldset>
        <label class="sw ped__live"><input type="checkbox" id="pLive" ${d.hidden ? '' : 'checked'}><span></span>วางขายในหน้าร้าน</label>
      </form>
      <footer class="adr__ft ped__ft" id="pedFt"></footer></div>`;
    document.body.appendChild(ped); requestAnimationFrame(() => ped.classList.add('on'));
    const F = ped.querySelector('#pedF'), $p = s => ped.querySelector(s), cv = $p('#pedCv');
    const drawSz = () => {
      $p('#pSz').innerHTML = `<div class="psz__h" aria-hidden="true"><span>ขนาด</span><span>ราคา (บาท)</span><span>สต็อก</span></div>` + d.sizes.map((z, i) => `<div class="psz__r" data-i="${i}">
        <input name="szl" value="${esc(z[0])}" placeholder="เช่น 1.5 กก." maxlength="16" aria-label="ขนาดที่ ${i + 1}">
        <span class="psz__p"><i aria-hidden="true">฿</i><input name="szp" inputmode="numeric" value="${z[1] || ''}" placeholder="0" maxlength="6" aria-label="ราคาขนาดที่ ${i + 1}"></span>
        ${i < nOld ? `<span class="psz__q" title="ปรับจำนวนได้ที่หน้าสต็อก">${num(sk[id + ':' + i] ?? 0)}</span><span class="psz__lk" aria-label="ลบไม่ได้">${ic('M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3')}</span>`
          : `<input name="szq" inputmode="numeric" value="${newQ[i] ?? ''}" placeholder="0" maxlength="4" aria-label="สต็อกเริ่มต้นขนาดที่ ${i + 1}"><button type="button" class="psz__x" data-rm="${i}" aria-label="ลบขนาดที่ ${i + 1}" ${d.sizes.length < 2 ? 'disabled' : ''}>✕</button>`}</div>`).join('');
      $p('#pSz').querySelectorAll('[data-rm]').forEach(x => x.onclick = () => { collect(); const i = +x.dataset.rm; d.sizes.splice(i, 1); const q = {}; Object.keys(newQ).forEach(k => { if (+k < i) q[k] = newQ[k]; else if (+k > i) q[k - 1] = newQ[k]; }); Object.keys(newQ).forEach(k => delete newQ[k]); Object.assign(newQ, q); drawSz(); preview(); });
    };
    function collect() {
      d.th = F.th.value.trim(); d.en = F.en.value.trim().toUpperCase().replace(/\s+/g, ' ');
      d.sizes = [...F.querySelectorAll('.psz__r')].map(r => [r.querySelector('[name=szl]').value.trim(), r.querySelector('[name=szp]').value.replace(/[^\d]/g, '')]);
      F.querySelectorAll('.psz__r').forEach(r => { const q = r.querySelector('[name=szq]'); if (q) newQ[r.dataset.i] = q.value.replace(/[^\d]/g, ''); });
      d.blurb = F.blurb.value.trim(); d.ing = F.ing.value.trim(); d.kcal = F.kcal.value.replace(/[^\d]/g, '');
      NUT.forEach(n => { const v = F['nut-' + n].value.trim(); if (v) d.nut[n] = /^\d+(\.\d+)?$/.test(v) ? v + '%' : v; else delete d.nut[n]; });
      d.hidden = !$p('#pLive').checked;
      const k = d.pack; if (k) { const n = s => +String(F[s]?.value || '').replace(/[^\d.]/g, '') || 0;
        if (k.shape === 'tissue') { k.cm = { w: n('kcm-w') || SHAPES.tissue.cm.w, h: n('kcm-h') || SHAPES.tissue.cm.h, d: n('kcm-d') || SHAPES.tissue.cm.d }; if (n('ksheets')) k.sheets = Math.round(n('ksheets')); else delete k.sheets; delete k.grams; delete k.count; }
        else { delete k.cm; delete k.sheets; if (F.kgrams && n('kgrams')) k.grams = Math.round(n('kgrams')); else delete k.grams; if (k.shape === 'stick') k.count = Math.max(1, Math.min(8, Math.round(n('kcount')) || 4)); else delete k.count; } }
    }
    const prodOf = () => ({ ...d, id: id || 'new', shape: (p0 && !p0._new ? p0.shape : DEF[d.kind].shape), en: d.en || 'NEW PRODUCT', th: d.th || 'ชื่อสินค้า', sizes: d.sizes.map(z => [z[0] || '—', +z[1] || 0]), bits: d.bits.length ? d.bits : ['kibble'] });
    function preview() {
      const kit = !!d.pack?.shape, im = $p('#pedImg'); cv.hidden = kit; im.hidden = !kit; $p('#pedPvL').textContent = kit ? 'ตัวอย่าง 3D' : 'ตัวอย่างหน้าซอง';
      try { if (kit) im.src = previewThumb(prodOf()); else { const src = drawFront(prodOf(), 300); cv.width = src.width; cv.height = src.height; cv.getContext('2d').drawImage(src, 0, 0); } } catch (e) { console.error(e); }
    }
    /* the template fields: photo, weight (or cm for tissue), number of sticks */
    function drawKit() {
      const k = d.pack, box = $p('#pKit');
      ped.querySelectorAll('[data-shape]').forEach(x => { const on = (k?.shape || '') === x.dataset.shape; x.setAttribute('aria-pressed', on); x.setAttribute('aria-checked', on); });
      if (!k) { box.innerHTML = '<p class="ped__note">ใช้ซองที่วาดจากชื่อและสติกเกอร์แบบเดิม เลือกทรงด้านบนเพื่อใช้รูปสินค้าจริงแปะหน้าแพ็กเกจ</p>'; return; }
      const auto = gramsOf(d.sizes[0]?.[0]);
      box.innerHTML = `<div class="kit">
          <div class="kit__ph">${k.photo ? `<img src="${k.photo}" alt="รูปสินค้า">` : '<span>ยังไม่มีรูป</span>'}</div>
          <div class="kit__b"><label class="abtn sm">${ic('M12 21V9M7 14l5-5 5 5M4 3h16')}${k.photo ? 'เปลี่ยนรูป' : 'อัปโหลดรูปสินค้า'}<input type="file" accept="image/*" id="kPhoto" hidden></label>
            ${k.photo ? `<button type="button" class="abtn sm" id="kCol">ใช้สีจากรูป</button><button type="button" class="ped__lnk red" id="kRm">ลบรูป</button>` : ''}
            <small>รูปหน้าสินค้า พื้นหลังโปร่ง (PNG) สวยสุด ย่อเหลือ 640px อัตโนมัติ</small></div></div>
        ${k.shape === 'tissue' ? `<div class="fl4">${[['w', 'กว้าง'], ['h', 'สูง'], ['d', 'ลึก']].map(([a, l]) => `<label class="fl"><span>${l} (ซม.)</span><input name="kcm-${a}" inputmode="decimal" value="${esc(String(k.cm?.[a] ?? SHAPES.tissue.cm[a]))}" maxlength="5"></label>`).join('')}<label class="fl"><span>จำนวนแผ่น</span><input name="ksheets" inputmode="numeric" value="${esc(String(k.sheets || ''))}" maxlength="4"></label></div>`
          : `<div class="fl2"><label class="fl"><span>น้ำหนัก (กรัม)</span><input name="kgrams" inputmode="numeric" value="${esc(String(k.grams || ''))}" placeholder="${auto ? `อัตโนมัติ ${auto}` : 'เช่น 1500'}" maxlength="6"><small>${auto ? `ว่างไว้ = ใช้ ${auto} ก. จากขนาดแรก` : 'ขนาดแพ็กเกจปรับตามน้ำหนัก'}</small></label>
            ${k.shape === 'stick' ? `<label class="fl"><span>จำนวนซองในแพ็ก</span><input name="kcount" inputmode="numeric" value="${esc(String(k.count || 4))}" maxlength="1"></label>` : ''}</div>`}`;
      const f = $p('#kPhoto'); f.onchange = async () => { const file = f.files[0]; if (!file) return;
        try { k.photo = await shrink(file); await loadPhoto(k.photo); drawKit(); preview(); } catch { toast('เปิดรูปนี้ไม่ได้ ลองไฟล์ JPG หรือ PNG'); } };
      const cb = $p('#kCol'); if (cb) cb.onclick = async () => { const im = await loadPhoto(k.photo); if (!im) return; d.color = photoColor(im); $p('#pCol').value = d.color; paintPicks(); preview(); };
      const rm = $p('#kRm'); if (rm) rm.onclick = () => { delete k.photo; drawKit(); preview(); };
    }
    const shrink = file => new Promise((ok, no) => { const u = URL.createObjectURL(file), im = new Image();
      im.onload = () => { const r = Math.min(1, 640 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * r); c.height = Math.round(im.height * r);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); let out = c.toDataURL('image/webp', .85); if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/png'); ok(out); };
      im.onerror = () => { URL.revokeObjectURL(u); no(); }; im.src = u; });
    const paintPicks = () => {
      ped.querySelectorAll('[data-g]').forEach(x => { const on = d[x.dataset.g] === x.dataset.v; x.setAttribute('aria-pressed', on); x.setAttribute('aria-checked', on); });
      ped.querySelectorAll('[data-col]').forEach(x => x.setAttribute('aria-checked', x.dataset.col.toLowerCase() === d.color.toLowerCase()));
      $p('.swt__c').classList.toggle('on', !SWATCH.some(c => c.toLowerCase() === d.color.toLowerCase())); $p('.swt__c').style.setProperty('--c', d.color);
      ped.querySelectorAll('[data-bit]').forEach(x => x.setAttribute('aria-pressed', d.bits.includes(x.dataset.bit)));
      $p('#bitN').textContent = `(เลือกแล้ว ${d.bits.length}/3)`;
    };
    function errors() {
      const e = {};
      if (!d.th) e.th = 'กรอกชื่อสินค้าภาษาไทย';
      if (!d.en) e.en = 'กรอกชื่อภาษาอังกฤษที่จะพิมพ์บนซอง'; else if (!/^[A-Z0-9 &'.\-]+$/.test(d.en)) e.en = 'ใช้ได้เฉพาะตัวอักษรอังกฤษ ตัวเลข เว้นวรรค และ &';
      const bad = d.sizes.findIndex(z => !z[0] || !(+z[1] > 0)); if (bad >= 0) e.sz = `ขนาดที่ ${bad + 1}: ${!d.sizes[bad][0] ? 'กรอกชื่อขนาด' : 'กรอกราคามากกว่า 0'}`;
      else if (new Set(d.sizes.map(z => z[0])).size < d.sizes.length) e.sz = 'มีชื่อขนาดซ้ำกัน';
      return e;
    }
    function showErr(e) {
      [['th', '#eTh', F.th], ['en', '#eEn', F.en]].forEach(([k, s, inp]) => { $p(s).textContent = e[k] || ''; inp.setAttribute('aria-invalid', !!e[k]); if (e[k]) inp.setAttribute('aria-describedby', s.slice(1)); else inp.removeAttribute('aria-describedby'); });
      $p('#eSz').textContent = e.sz || '';
    }
    const dirty = () => { collect(); return JSON.stringify(d) !== init || Object.values(newQ).some(v => v); };
    function foot() {
      const ft = $p('#pedFt'), canDel = p0 && p0._new && !usedIn(id), canReset = p0 && isBase(id) && catalog().edits[id];
      if (mode === 'edit') ft.innerHTML = `<p class="ped__sum" id="pedSum" role="alert"></p><div class="ped__btns"><button type="button" class="abtn" id="pCancel">ยกเลิก</button><button type="button" class="abtn y" id="pSave">${isNew ? 'เพิ่มสินค้า' : 'บันทึก'}</button></div>
        ${canReset || canDel ? `<div class="ped__more">${canReset ? '<button type="button" class="ped__lnk" id="pReset">คืนค่าเดิมของสินค้านี้</button>' : ''}${canDel ? '<button type="button" class="ped__lnk red" id="pDel">ลบสินค้านี้</button>' : ''}</div>` : ''}`;
      else if (mode === 'leave') ft.innerHTML = `<p class="adr__q"><b>ยังไม่ได้บันทึก</b> ทิ้งการแก้ไขทั้งหมดไหม?</p><div class="ped__btns"><button type="button" class="abtn" id="pBack">กลับไปแก้ต่อ</button><button type="button" class="abtn red" id="pDrop">ทิ้งการแก้ไข</button></div>`;
      else if (mode === 'del') ft.innerHTML = `<p class="adr__q"><b>ลบ "${esc(p0.th)}"?</b> ลบแล้วกู้คืนไม่ได้ (สินค้านี้ยังไม่มีออเดอร์)</p><div class="ped__btns"><button type="button" class="abtn" id="pBack">ไม่ลบ</button><button type="button" class="abtn red" id="pDelOk">ลบสินค้า</button></div>`;
      else if (mode === 'pin') ft.innerHTML = `<p class="adr__q"><b>ยืนยัน PIN ผู้จัดการ</b> เพื่อเก็บรูปและแพ็กเกจ 3D ไว้บน Supabase ทุกเครื่องจะเห็นตรงกัน</p><p class="ped__sum" id="pedSum" role="alert"></p>
        <div class="ped__btns ped__pinrow"><input id="pPin" class="ped__pin" type="password" inputmode="numeric" autocomplete="off" maxlength="12" placeholder="PIN ผู้จัดการ" aria-label="PIN ผู้จัดการ"><button type="button" class="abtn" id="pBack">กลับ</button><button type="button" class="abtn y" id="pPinOk">ยืนยันแล้วบันทึก</button></div>`;
      else if (mode === 'reset') ft.innerHTML = `<p class="adr__q"><b>คืนค่าเดิม?</b> ชื่อ ราคา สี และรายละเอียดจะกลับเป็นค่าเริ่มต้นของร้าน</p><div class="ped__btns"><button type="button" class="abtn" id="pBack">ไม่คืนค่า</button><button type="button" class="abtn red" id="pResetOk">คืนค่าเดิม</button></div>`;
      const on = (s, fn) => { const x = $p(s); if (x) x.onclick = fn; };
      on('#pCancel', tryClose); on('#pSave', save);
      on('#pPinOk', async () => { const b = $p('#pPinOk'), pin = $p('#pPin').value.trim(); if (!pin) return $p('#pPin').focus(); b.disabled = true;
        try { await managerLogin(pin); mode = 'edit'; foot(); save(); } catch (e) { b.disabled = false; $p('#pedSum').textContent = e.message; $p('#pPin').select(); } });
      const pinI = $p('#pPin'); if (pinI) { pinI.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $p('#pPinOk').click(); } }; setTimeout(() => pinI.focus(), 30); } on('#pBack', () => { mode = 'edit'; foot(); });
      on('#pDrop', () => closeEditor()); on('#pDel', () => { mode = 'del'; foot(); $p('#pBack').focus(); }); on('#pReset', () => { mode = 'reset'; foot(); $p('#pBack').focus(); });
      on('#pDelOk', () => { const c = catalog(); c.added = c.added.filter(a => a.id !== id); saveCatalog(c); forget(id); did('product', `ลบสินค้า "${p0.th}" แล้ว`, id); closeEditor(); products(); });
      on('#pResetOk', () => { const c = catalog(); delete c.edits[id]; saveCatalog(c); forget(id); did('product', `คืนค่าเดิมของ "${byId(id).th}" แล้ว`, id); closeEditor(); products(); });
    }
    function tryClose() { if (mode === 'edit' && dirty()) { mode = 'leave'; foot(); $p('#pBack').focus(); } else closeEditor(); }
    let saving = false;
    async function save() {
      if (saving) return;
      collect(); const e = errors(); showErr(e);
      if (Object.keys(e).length) { $p('#pedSum').textContent = `ยังบันทึกไม่ได้ · แก้ ${Object.keys(e).length} จุดที่มีสีแดง`; (e.th ? F.th : e.en ? F.en : $p('#pSz input[aria-invalid], #pSz input')).focus(); return; }
      const rec = { th: d.th, en: d.en, brand: d.brand, pet: d.pet, kind: d.kind, color: d.color, sizes: d.sizes.map(z => [z[0], +z[1]]), blurb: d.blurb, ing: d.ing, kcal: +d.kcal || 0, nut: d.nut, bits: d.bits.length ? d.bits : ['kibble'], hidden: d.hidden, pack: d.pack?.shape ? d.pack : undefined };
      let pid = id;
      if (isNew) { const base = 'p-' + (d.en.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item'); pid = base; let n = 2; while (byId(pid)) pid = base + '-' + n++; rec.shape = DEF[d.kind].shape; rec.addedAt = Date.now(); }
      else if (p0._new) rec.shape = DEF[d.kind].shape;
      /* with Supabase the pack (and its photo) is stored there, not in this browser */
      if (packCloud) {
        if (packKey() !== pack0) {
          if (!isManager()) { mode = 'pin'; foot(); return; }
          const sb = $p('#pSave'); saving = true; sb.disabled = true; $p('#pedSum').textContent = d.pack?.photo?.startsWith('data:') ? 'กำลังอัปโหลดรูปขึ้น Supabase…' : 'กำลังบันทึกแพ็กเกจ…';
          try { const r = await savePack(pid, d.pack?.shape ? d.pack : null, d.color); setCloudPacks([{ product_id: pid, pack: r?.pack || null, color: r?.color }], false); }
          catch (err) { saving = false; if (err.auth) { mode = 'pin'; foot(); return; } sb.disabled = false; $p('#pedSum').textContent = err.message; return; }
          saving = false;
        }
        delete rec.pack; rec.pack = undefined;
      }
      try { patchCat(pid, rec); } catch (err) { console.error(err); $p('#pedSum').textContent = 'บันทึกไม่ได้ · พื้นที่เก็บข้อมูลในเบราว์เซอร์เต็ม (รูปสินค้าใหญ่เกินไป)'; return; }
      d.sizes.forEach((_, i) => { if (i < nOld) return; const k = pid + ':' + i, q0 = +(newQ[i] || 0); if (q0) { const e = new Date(); e.setHours(0, 0, 0, 0); e.setMonth(e.getMonth() + ({ wet: 24, treat: 12 }[d.kind] || 15)); receive(k, q0, e.getTime(), 'สต็อกเริ่มต้น', who()); } else setStock(k, 0, who()); });
      did('product', isNew ? `เพิ่ม "${d.th}" แล้ว${d.hidden ? ' (ยังไม่วางขาย)' : ' ลูกค้าเห็นในร้านแล้ว'}` : `บันทึก "${d.th}" แล้ว`);
      closeEditor(); products();
      requestAnimationFrame(() => { const li = M().querySelector(`[data-id="${pid}"]`); if (li) { li.classList.add('flash'); li.scrollIntoView({ block: 'nearest', behavior: RM ? 'auto' : 'smooth' }); } });
    }
    ped.addEventListener('click', e => {
      const g = e.target.closest('[data-g]'); if (g) { const was = d[g.dataset.g]; d[g.dataset.g] = g.dataset.v; /* a new product still on the default stickers follows the kind */ if (g.dataset.g === 'kind' && isNew && JSON.stringify(d.bits) === JSON.stringify(DEF[was].bits)) d.bits = [...DEF[g.dataset.v].bits]; paintPicks(); preview(); return; }
      const sh = e.target.closest('[data-shape]'); if (sh) { collect(); const v = sh.dataset.shape; d.pack = v ? { ...(d.pack || {}), shape: v } : null; drawKit(); preview(); return; }
      const c = e.target.closest('[data-col]'); if (c) { d.color = c.dataset.col; $p('#pCol').value = d.color; paintPicks(); preview(); return; }
      const bt = e.target.closest('[data-bit]'); if (bt) { const k = bt.dataset.bit; if (d.bits.includes(k)) d.bits = d.bits.filter(x => x !== k); else if (d.bits.length < 3) d.bits.push(k); else { d.bits.shift(); d.bits.push(k); } paintPicks(); preview(); return; }
      if (e.target === ped) tryClose();
    });
    $p('#pCol').oninput = e => { d.color = e.target.value; paintPicks(); preview(); };
    $p('#pSzAdd').onclick = () => { collect(); d.sizes.push(['', '']); drawSz(); const r = [...F.querySelectorAll('[name=szl]')].pop(); r.focus(); };
    let pt; F.addEventListener('input', e => { clearTimeout(pt); pt = setTimeout(() => { collect(); preview(); const sm = $p('#pedSum'); if (sm?.textContent) { const e = errors(), n = Object.keys(e).length; showErr(e); sm.textContent = n ? `ยังบันทึกไม่ได้ · แก้ ${n} จุดที่มีสีแดง` : ''; } }, 160); if (e.target.name === 'szp' || e.target.name === 'szq' || e.target.name === 'kcal') e.target.value = e.target.value.replace(/[^\d]/g, ''); });
    F.onsubmit = e => { e.preventDefault(); save(); };
    $p('.adr__x').onclick = tryClose;
    ped._key = e => { if (e.key === 'Escape') { e.preventDefault(); tryClose(); } else if (e.key === 'Tab') { const f = [...ped.querySelectorAll('button:not([disabled]),input,textarea')].filter(x => x.offsetParent); const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } } };
    addEventListener('keydown', ped._key);
    drawSz(); paintPicks(); drawKit(); foot(); preview();
    setTimeout(() => (isNew ? F.th : $p('.adr__x')).focus({ preventScroll: true }), 60);
  }
  function closeEditor(now) { if (!ped) return; const x = ped; ped = null; removeEventListener('keydown', x._key); x.classList.remove('on'); setTimeout(() => x.remove(), now || RM ? 0 : 260); if (!now) x._prev?.focus?.({ preventScroll: true }); }

  /* ---------- stock: on hand / expiry (lots) / movement log ---------- */
  const expD = t => new Date(t).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
  const expPill = exp => { const d = daysLeft(exp), s = expState(exp); return `<span class="exp exp--${s}"><i aria-hidden="true">${s === 'out' ? '✕' : s === 'soon' ? '!' : s === 'mid' ? '◷' : '✓'}</i>${s === 'out' ? `หมดอายุแล้ว ${-d} วัน` : d === 0 ? 'หมดอายุวันนี้' : `อีก ${d} วัน`}</span>`; };
  const WHY = [['all', 'ทั้งหมด'], ['รับเข้า', 'รับเข้า'], ['ขาย', 'ขาย'], ['คืน (ยกเลิก)', 'คืน'], ['ปรับยอด', 'ปรับยอด'], ['ตัดทิ้ง', 'ตัดทิ้ง']];
  const skuRows = () => { const sk = stock(), lm = lots(); return ALL.flatMap(p => p.sizes.map((z, s) => { const k = p.id + ':' + s; return { p, s, z, k, q: sk[k] ?? 0, lots: lm[k] || [] }; })); };
  const skuName = k => { const [id, s] = k.split(':'), p = byId(id); return p ? `${p.th} · ${p.sizes[+s]?.[0] || ''}` : k; };
  function stockV() {
    const rows0 = skuRows(), q = st.sq.trim().toLowerCase(), v = st.sv || 'on';
    const lotsAll = rows0.flatMap(r => r.lots.map(l => ({ ...l, r })));
    const nLow = rows0.filter(r => r.q > 0 && r.q <= LOW).length, nZero = rows0.filter(r => !r.q).length, val = rows0.reduce((a, r) => a + r.q * r.z[1], 0);
    const nOut = lotsAll.filter(l => expState(l.exp) === 'out').length, nSoon = lotsAll.filter(l => expState(l.exp) === 'soon').length;
    const match = r => !q || (r.p.th + r.p.en + brandOf(r.p).name).toLowerCase().includes(q);
    M().innerHTML = bar('สต็อกสินค้า', `<div class="adm__tools"><button type="button" class="abtn y" id="sRecv">${ic('M12 4v12M6 10l6 6 6-6M4 20h16')}รับของเข้า</button></div>`) + `
      <div class="kpis k6">
        <div class="kpi"><span>SKU ทั้งหมด</span><b class="disp">${num(rows0.length)}</b></div>
        <div class="kpi${nLow ? ' warn' : ''}"><span>ใกล้หมด (≤ ${LOW})</span><b class="disp">${nLow}</b></div>
        <div class="kpi${nZero ? ' bad' : ''}"><span>หมดสต็อก</span><b class="disp">${nZero}</b></div>
        <div class="kpi${nSoon ? ' warn' : ''}"><span>ล็อตหมดอายุใน ${EXP_SOON} วัน</span><b class="disp">${nSoon}</b></div>
        <div class="kpi${nOut ? ' bad' : ''}"><span>ล็อตหมดอายุแล้ว</span><b class="disp">${nOut}</b></div>
        <div class="kpi"><span>มูลค่าสต็อก (ราคาขาย)</span><b class="disp">${baht(val)}</b></div></div>
      <div class="stabs" role="tablist" aria-label="มุมมองสต็อก">${[['on', 'คงเหลือ', ''], ['exp', 'วันหมดอายุ', nOut + nSoon], ['log', 'ประวัติเข้า-ออก', '']].map(([k, l, n]) => `<button type="button" role="tab" data-sv="${k}" aria-selected="${v === k}">${l}${n ? `<b>${n}</b>` : ''}</button>`).join('')}</div>
      <div id="sBody"></div>`;
    const B = M().querySelector('#sBody');
    if (v === 'on') {
      let rows = rows0.filter(match); if (st.sf === 'low') rows = rows.filter(r => r.q > 0 && r.q <= LOW); if (st.sf === 'zero') rows = rows.filter(r => !r.q);
      B.innerHTML = `<div class="ofil"><label class="sr" for="sq">ค้นหาสินค้า</label><input id="sq" type="search" placeholder="ค้นหาสินค้าหรือแบรนด์" value="${esc(st.sq)}" autocomplete="off">
        <div class="chipsx" role="group" aria-label="กรองสต็อก">${[['all', 'ทั้งหมด'], ['low', 'ใกล้หมด'], ['zero', 'หมด']].map(([k, l]) => `<button type="button" data-sf="${k}" aria-pressed="${st.sf === k}">${l}</button>`).join('')}</div></div>
        <p class="adm__note">ปุ่ม − / + ใช้ปรับยอดเมื่อนับสต็อกไม่ตรง ถ้าเป็นของเข้าใหม่ให้กด "รับของเข้า" เพื่อบันทึกวันหมดอายุ</p>
        <ul class="skl">${rows.map(r => { const first = r.lots[0]; return `<li data-k="${r.k}" class="${r.q ? r.q <= LOW ? 'low' : '' : 'zero'}"><img src="${thumb(r.p.id)}" alt=""><span class="skl__n">${esc(r.p.th)}${r.p.hidden ? ' <em class="hidt">ปิดขาย</em>' : ''}<small>${esc(brandOf(r.p).name)} · ${esc(r.z[0])} · ${baht(r.z[1])}</small>
          ${first ? `<button type="button" class="skl__exp" data-lots>${expPill(first.exp)}<span>${r.lots.length} ล็อต · ใกล้สุด ${expD(first.exp)}</span></button>` : '<span class="skl__exp none">ยังไม่มีล็อต</span>'}</span>
          <span class="skl__lv" aria-hidden="true"><i style="width:${Math.min(100, r.q / 120 * 100)}%"></i></span>
          <span class="skl__b">${r.q ? r.q <= LOW ? '<em class="lowq">ใกล้หมด</em>' : '' : '<em class="zero">หมด</em>'}</span>
          ${can('stock.edit') ? '' : `<span class="astep ro"><b>${num(r.q)}</b><small>ชิ้น</small></span>`}<span class="astep"><button type="button" data-d="-1" aria-label="ลด ${esc(r.p.th)} ${esc(r.z[0])}">−</button><input type="number" inputmode="numeric" min="0" value="${r.q}" aria-label="จำนวนสต็อก ${esc(r.p.th)} ${esc(r.z[0])}"><button type="button" data-d="1" aria-label="เพิ่ม ${esc(r.p.th)} ${esc(r.z[0])}">+</button></span>
          <button type="button" class="abtn sm" data-recv>${ic('M12 4v12M6 10l6 6 6-6')}รับเข้า</button></li>`; }).join('') || '<li class="empty">ไม่พบสินค้า</li>'}</ul>`;
      const sq = B.querySelector('#sq'); sq.oninput = () => { st.sq = sq.value; clearTimeout(sq._t); sq._t = setTimeout(() => { stockV(); const n = M().querySelector('#sq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 220); };
      B.querySelectorAll('[data-sf]').forEach(b => b.onclick = () => { st.sf = b.dataset.sf; stockV(); });
      B.querySelectorAll('.skl li[data-k]').forEach(li => { const inp = li.querySelector('input'), k = li.dataset.k; let t;
        /* the stepper only changes the box; the adjustment is saved (and logged once) after the last tap */
        const paint = q => { li.className = q ? q <= LOW ? 'low' : '' : 'zero'; li.querySelector('.skl__lv i').style.width = Math.min(100, q / 120 * 100) + '%'; li.querySelector('.skl__b').innerHTML = q ? q <= LOW ? '<em class="lowq">ใกล้หมด</em>' : '' : '<em class="zero">หมด</em>'; };
        const commit = () => { clearTimeout(t); if (!can('stock.edit')) return; const before = stock()[k] ?? 0, q = setStock(k, +inp.value, who()); inp.value = q; paint(q); if (q !== before) did('stock', `ปรับยอด ${skuName(k)} จาก ${num(before)} เป็น ${num(q)} ชิ้น`, k); };
        li.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { inp.value = Math.max(0, (+inp.value || 0) + +b.dataset.d); paint(+inp.value); clearTimeout(t); t = setTimeout(commit, 900); });
        inp.onchange = commit; li.querySelector('[data-recv]').onclick = () => openReceive(k); li.querySelector('[data-lots]')?.addEventListener('click', () => openLots(k)); });
    } else if (v === 'exp') {
      const f = st.ef || 'risk', ok = l => { const s = expState(l.exp); return f === 'all' || (f === 'risk' ? s === 'out' || s === 'soon' : s === f); };
      const l = lotsAll.filter(x => match(x.r) && ok(x)).sort((a, b) => a.exp - b.exp);
      const cnt = k => lotsAll.filter(x => match(x.r) && (k === 'all' || (k === 'risk' ? ['out', 'soon'].includes(expState(x.exp)) : expState(x.exp) === k))).length;
      B.innerHTML = `<div class="ofil"><label class="sr" for="sq">ค้นหาสินค้า</label><input id="sq" type="search" placeholder="ค้นหาสินค้าหรือแบรนด์" value="${esc(st.sq)}" autocomplete="off">
        <div class="chipsx" role="group" aria-label="กรองตามวันหมดอายุ">${[['risk', 'ต้องจัดการ'], ['out', 'หมดอายุแล้ว'], ['soon', `ภายใน ${EXP_SOON} วัน`], ['mid', '31–90 วัน'], ['all', 'ทั้งหมด']].map(([k, lb]) => `<button type="button" data-ef="${k}" aria-pressed="${f === k}">${lb}<b>${cnt(k)}</b></button>`).join('')}</div></div>
        <p class="adm__note">${ic('M12 8v5M12 16h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z')}เมื่อมีออเดอร์ ระบบตัดสต็อกจากล็อตที่หมดอายุก่อน (FEFO) ให้อัตโนมัติ ล็อตที่หมดอายุแล้วควรตัดทิ้งเพื่อไม่ให้หยิบผิด</p>
        <ul class="lotl">${l.map(x => `<li class="lotl__i lotl--${expState(x.exp)}" data-k="${x.r.k}" data-lot="${x.id}"><img src="${thumb(x.r.p.id)}" alt="">
          <span class="lotl__n"><b>${esc(x.r.p.th)}</b><small>${esc(x.r.z[0])} · ล็อต ${x.id} · รับเข้า ${expD(x.at)}</small></span>
          <span class="lotl__q"><b>${num(x.q)}</b><small>ชิ้น</small></span>
          <span class="lotl__e"><small>หมดอายุ</small><b>${expD(x.exp)}</b>${expPill(x.exp)}</span>
          <button type="button" class="abtn sm${expState(x.exp) === 'out' ? ' red' : ''}" data-wo>ตัดทิ้ง</button></li>`).join('') || `<li class="empty">${f === 'risk' ? 'ไม่มีล็อตที่ต้องจัดการ 🎉' : 'ไม่พบล็อต'}</li>`}</ul>`;
      const sq = B.querySelector('#sq'); sq.oninput = () => { st.sq = sq.value; clearTimeout(sq._t); sq._t = setTimeout(() => { stockV(); const n = M().querySelector('#sq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 220); };
      B.querySelectorAll('[data-ef]').forEach(b => b.onclick = () => { st.ef = b.dataset.ef; stockV(); });
      B.querySelectorAll('[data-wo]').forEach(b => b.onclick = () => { const li = b.closest('li'); openWriteOff(li.dataset.k, li.dataset.lot); });
    } else {
      const w = win(moves().map(m => ({ at: m.at }))), wf = st.mf || 'all';
      let l = moves().filter(m => m.at >= w.a && m.at < w.b);
      const cnt = k => k === 'all' ? l.length : l.filter(m => m.why.startsWith(k)).length;
      if (wf !== 'all') l = l.filter(m => m.why.startsWith(wf)); if (q) l = l.filter(m => skuName(m.k).toLowerCase().includes(q) || (m.lot || '').toLowerCase().includes(q) || (m.ref || '').toLowerCase().includes(q));
      const inQ = l.filter(m => m.d > 0).reduce((a, m) => a + m.d, 0), outQ = l.filter(m => m.d < 0).reduce((a, m) => a - m.d, 0);
      B.innerHTML = rangeBar(w) + `<div class="ofil"><label class="sr" for="sq">ค้นหา</label><input id="sq" type="search" placeholder="ค้นหาสินค้า เลขล็อต หรือเลขออเดอร์" value="${esc(st.sq)}" autocomplete="off">
        <div class="chipsx" role="group" aria-label="ประเภทรายการ">${WHY.map(([k, lb]) => `<button type="button" data-mf="${k}" aria-pressed="${wf === k}">${lb}<b>${cnt(k)}</b></button>`).join('')}</div></div>
        <p class="adm__cnt">${num(l.length)} รายการ · เข้า <b class="mv--in">+${num(inQ)}</b> · ออก <b class="mv--out">−${num(outQ)}</b> ชิ้น</p>
        <ul class="mvl">${l.slice(0, st.more).map(m => { const p = byId(m.k.split(':')[0]); return `<li><span class="mvl__d">${thDT(m.at)}</span>
          <span class="mvl__n"><b>${esc(skuName(m.k))}</b><small>${m.lot ? 'ล็อต ' + m.lot : ''}${m.ref ? ` · ${m.ref.startsWith('AAP-') ? '#' : ''}${esc(m.ref)}` : ''}${m.by ? ` · โดย ${esc(m.by)}` : ''}</small></span>
          <span class="mvt mvt--${m.why.startsWith('รับ') ? 'in' : m.why.startsWith('ขาย') ? 'sale' : m.why.startsWith('คืน') ? 'back' : m.why.startsWith('ตัด') ? 'wo' : 'adj'}">${esc(m.why)}</span>
          <b class="mvl__q ${m.d > 0 ? 'mv--in' : 'mv--out'}">${m.d > 0 ? '+' : '−'}${num(Math.abs(m.d))}</b></li>`; }).join('') || '<li class="empty">ยังไม่มีการเคลื่อนไหวในช่วงนี้ ลองเลือกช่วงวันที่กว้างขึ้น</li>'}</ul>
        ${l.length > st.more ? `<button type="button" class="abtn more" id="mMore">แสดงเพิ่ม (${num(l.length - st.more)})</button>` : ''}`;
      wire();
      const sq = B.querySelector('#sq'); sq.oninput = () => { st.sq = sq.value; clearTimeout(sq._t); sq._t = setTimeout(() => { stockV(); const n = M().querySelector('#sq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 220); };
      B.querySelectorAll('[data-mf]').forEach(b => b.onclick = () => { st.mf = b.dataset.mf; st.more = 40; stockV(); });
      B.querySelector('#mMore')?.addEventListener('click', () => { st.more += 60; stockV(); });
    }
    M().querySelectorAll('[data-sv]').forEach(b => b.onclick = () => { st.sv = b.dataset.sv; st.more = 40; stockV(); M().querySelector(`[data-sv="${b.dataset.sv}"]`).focus(); });
    M().querySelector('#sRecv').onclick = () => openReceive(null);
  }

  /* a side sheet in the drawer style, with focus trap + Escape; used by lots / receive / write-off */
  let sh = null;
  function sheet({ kicker, title, body, wide }) {
    closeSheet(true);
    const el = document.createElement('div'); el.className = 'adr' + (wide ? ' ped' : ''); el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'shH'); el._prev = document.activeElement;
    el.innerHTML = `<div class="adr__p"><header class="adr__hd"><div><p class="disp">${kicker}</p><h2 id="shH">${title}</h2></div><button type="button" class="adr__x" aria-label="ปิด">✕</button></header><div class="adr__bd">${body}</div><footer class="adr__ft"></footer></div>`;
    document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('on'));
    /* el._close lets a form ask "discard changes?" before the sheet goes */
    const ask = () => (el._close || closeSheet)();
    el.querySelector('.adr__x').onclick = ask; el.addEventListener('click', e => { if (e.target === el) ask(); });
    el._key = e => { if (e.key === 'Escape') { if (document.querySelector('.cal')) return; e.preventDefault(); ask(); } else if (e.key === 'Tab') { const f = [...el.querySelectorAll('button:not([disabled]),input,textarea,select')].filter(x => x.offsetParent); const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } } };
    addEventListener('keydown', el._key); sh = el;
    setTimeout(() => el.querySelector('.adr__x').focus({ preventScroll: true }), 60);
    return el;
  }
  function closeSheet(now) { if (!sh) return; const x = sh; sh = null; removeEventListener('keydown', x._key); x.classList.remove('on'); setTimeout(() => x.remove(), now || RM ? 0 : 260); if (!now) x._prev?.isConnected && x._prev.focus({ preventScroll: true }); }

  function openLots(k) {
    const [id, s] = k.split(':'), p = byId(id), l = lots()[k] || [], tot = l.reduce((a, x) => a + x.q, 0);
    const el = sheet({ kicker: 'ล็อต & วันหมดอายุ', title: esc(p.th), body: `<p class="adr__st"><img class="lot__img" src="${thumb(id)}" alt="">${esc(p.sizes[+s][0])} · คงเหลือ <b>${num(tot)}</b> ชิ้น ใน ${l.length} ล็อต</p>
      <p class="adm__note">ล็อตบนสุดจะถูกหยิบขายก่อน (หมดอายุก่อน ออกก่อน)</p>
      <ul class="lotl lotl--in">${l.map((x, i) => `<li class="lotl__i lotl--${expState(x.exp)}" data-lot="${x.id}"><span class="lotl__o">${i + 1}</span>
        <span class="lotl__n"><b>ล็อต ${x.id}</b><small>รับเข้า ${expD(x.at)}${x.note ? ' · ' + esc(x.note) : ''}</small></span>
        <span class="lotl__q"><b>${num(x.q)}</b><small>ชิ้น</small></span>
        <span class="lotl__e"><small>หมดอายุ</small><b>${expD(x.exp)}</b>${expPill(x.exp)}</span>
        <button type="button" class="abtn sm${expState(x.exp) === 'out' ? ' red' : ''}" data-wo>ตัดทิ้ง</button></li>`).join('') || '<li class="empty">ยังไม่มีล็อต</li>'}</ul>` });
    el.querySelector('.adr__ft').innerHTML = `<button type="button" class="abtn y big" id="lRecv">${ic('M12 4v12M6 10l6 6 6-6M4 20h16')}รับของเข้า ${esc(p.sizes[+s][0])}</button>`;
    el.querySelector('#lRecv').onclick = () => openReceive(k);
    el.querySelectorAll('[data-wo]').forEach(b => b.onclick = () => openWriteOff(k, b.closest('li').dataset.lot));
  }

  function openReceive(k0) {
    if (!can('stock.edit')) return;
    let k = k0, qty = 1, exp = null, pq = '';
    const kindOf = () => byId((k || '').split(':')[0])?.kind;
    const el = sheet({ kicker: 'รับของเข้า', title: 'บันทึกของเข้าสต็อก', wide: true, body: `<form id="rvF" class="rv" novalidate autocomplete="off">
      <fieldset class="ped__g"><legend>1. สินค้า</legend><div id="rvP"></div><em class="fl__e" id="rvEp"></em></fieldset>
      <fieldset class="ped__g"><legend>2. จำนวน</legend>
        <div class="rv__q"><button type="button" data-q="-10" aria-label="ลด 10">−10</button><button type="button" data-q="-1" aria-label="ลด 1">−</button><input id="rvQ" inputmode="numeric" value="1" aria-label="จำนวนที่รับเข้า" maxlength="4"><button type="button" data-q="1" aria-label="เพิ่ม 1">+</button><button type="button" data-q="10" aria-label="เพิ่ม 10">+10</button></div>
        <div class="chipsx chipsx--sm" role="group" aria-label="จำนวนลัด">${[12, 24, 48, 96].map(n => `<button type="button" data-qq="${n}">${n} ชิ้น</button>`).join('')}</div><em class="fl__e" id="rvEq"></em></fieldset>
      <fieldset class="ped__g"><legend>3. วันหมดอายุ</legend>
        <button type="button" class="rv__date" id="rvD" aria-haspopup="dialog">${ic('M4 6h16v14H4zM4 10h16M8 3v5M16 3v5')}<span>แตะเพื่อเลือกวันหมดอายุ</span></button>
        <div class="chipsx chipsx--sm" role="group" aria-label="วันหมดอายุลัด">${[[6, '+6 เดือน'], [12, '+12 เดือน'], [18, '+18 เดือน'], [24, '+24 เดือน']].map(([m, l]) => `<button type="button" data-em="${m}">${l}</button>`).join('')}</div>
        <p class="rv__warn" id="rvW" role="status"></p><em class="fl__e" id="rvEe"></em></fieldset>
      <fieldset class="ped__g"><legend>4. หมายเหตุ (ไม่บังคับ)</legend><label class="fl"><span>เลขใบส่งของ / ผู้ส่ง</span><input id="rvN" maxlength="60" placeholder="เช่น INV-2612-044 · บริษัท ABC"></label></fieldset>
    </form>` });
    const $r = s => el.querySelector(s), ft = el.querySelector('.adr__ft');
    ft.innerHTML = `<p class="ped__sum" id="rvSum" role="alert"></p><div class="ped__btns"><button type="button" class="abtn" id="rvX">ยกเลิก</button><button type="button" class="abtn y" id="rvGo">บันทึกรับเข้า</button></div>`;
    function drawP() {
      if (k) { const [id, s] = k.split(':'), p = byId(id); $r('#rvP').innerHTML = `<div class="rv__pick"><img src="${thumb(id)}" alt=""><span><b>${esc(p.th)}</b><small>${esc(brandOf(p).name)}</small></span>${k0 ? '' : '<button type="button" class="abtn sm" id="rvChg">เปลี่ยน</button>'}</div>
        <div class="fl"><span>ขนาด</span><div class="seg" role="radiogroup" aria-label="ขนาด">${p.sizes.map((z, i) => `<button type="button" role="radio" data-sz="${i}" aria-checked="${+s === i}" aria-pressed="${+s === i}">${esc(z[0])}</button>`).join('')}</div><small>คงเหลือตอนนี้ ${num(stock()[k] ?? 0)} ชิ้น</small></div>`;
        $r('#rvChg')?.addEventListener('click', () => { k = null; drawP(); $r('#rvS')?.focus(); });
        el.querySelectorAll('[data-sz]').forEach(b => b.onclick = () => { k = id + ':' + b.dataset.sz; drawP(); });
      } else {
        const l = ALL.filter(p => !pq || (p.th + p.en + brandOf(p).name).toLowerCase().includes(pq.toLowerCase()));
        $r('#rvP').innerHTML = `<label class="sr" for="rvS">ค้นหาสินค้า</label><input id="rvS" class="rv__s" type="search" placeholder="พิมพ์ชื่อสินค้าหรือแบรนด์" value="${esc(pq)}">
          <ul class="rv__list" role="listbox" aria-label="เลือกสินค้า">${l.slice(0, 30).map(p => `<li><button type="button" role="option" data-pid="${p.id}"><img src="${thumb(p.id)}" alt=""><span><b>${esc(p.th)}</b><small>${esc(brandOf(p).name)} · ${p.sizes.map(z => z[0]).join(' / ')}</small></span></button></li>`).join('') || '<li class="empty">ไม่พบสินค้า</li>'}</ul>`;
        const s = $r('#rvS'); s.oninput = () => { pq = s.value; clearTimeout(s._t); s._t = setTimeout(() => { drawP(); const n = $r('#rvS'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 150); };
        el.querySelectorAll('[data-pid]').forEach(b => b.onclick = () => { k = b.dataset.pid + ':0'; drawP(); });
      }
      warn();
    }
    const setQ = n => { qty = Math.max(0, Math.min(9999, Math.round(n) || 0)); $r('#rvQ').value = qty || ''; };
    function setExp(t) { exp = t; if (tried) setTimeout(check, 0); const b = $r('#rvD'); b.classList.add('on'); b.querySelector('span').innerHTML = `<b>${new Date(t).toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' })}</b><small>อีก ${num(daysLeft(t))} วัน</small>`; warn(); }
    function warn() { const w = $r('#rvW'); if (!exp) { w.textContent = ''; return; } const d = daysLeft(exp); w.textContent = d < 60 ? `วันหมดอายุใกล้มาก (อีก ${d} วัน) ตรวจสอบกับใบส่งของอีกครั้ง` : ''; }
    el.querySelectorAll('[data-q]').forEach(b => b.onclick = () => setQ(qty + +b.dataset.q));
    el.querySelectorAll('[data-qq]').forEach(b => b.onclick = () => setQ(+b.dataset.qq));
    $r('#rvQ').oninput = e => { e.target.value = e.target.value.replace(/\D/g, ''); qty = +e.target.value || 0; };
    el.querySelectorAll('[data-em]').forEach(b => b.onclick = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setMonth(d.getMonth() + +b.dataset.em); setExp(d.getTime()); });
    $r('#rvD').onclick = () => { const t0 = new Date(); t0.setHours(0, 0, 0, 0); const mx = new Date(t0); mx.setFullYear(mx.getFullYear() + 5); openCal({ single: true, title: 'วันหมดอายุ', min: t0.getTime(), max: mx.getTime(), value: exp ?? (() => { const d = new Date(t0); d.setMonth(d.getMonth() + ({ wet: 24, treat: 12 }[kindOf()] || 15)); return d.getTime(); })(), onApply: r => setExp(r.a) }); };
    $r('#rvX').onclick = () => closeSheet();
    /* errors show after the first save attempt, then update live as each one is fixed */
    let tried = false;
    function check() {
      const e = []; $r('#rvEp').textContent = !k ? 'เลือกสินค้าที่รับเข้า' : ''; $r('#rvEq').textContent = !(qty > 0) ? 'ใส่จำนวนอย่างน้อย 1 ชิ้น' : ''; $r('#rvEe').textContent = !exp ? 'เลือกวันหมดอายุตามที่พิมพ์บนสินค้า' : '';
      if (!k) e.push('#rvS'); if (!(qty > 0)) e.push('#rvQ'); if (!exp) e.push('#rvD');
      $r('#rvSum').textContent = e.length ? `ยังบันทึกไม่ได้ · ขาดอีก ${e.length} อย่าง` : ''; return e;
    }
    el.addEventListener('click', () => { if (tried) setTimeout(check, 0); }); el.addEventListener('input', () => { if (tried) check(); });
    $r('#rvGo').onclick = () => {
      tried = true; const e = check();
      if (e.length) { $r(e[0])?.focus(); return; }
      const lot = receive(k, qty, exp, $r('#rvN').value.trim(), who());
      closeSheet(true); did('stock', `รับเข้า ${skuName(k)} ${num(qty)} ชิ้น · ล็อต ${lot.id}`); stockV();
    };
    drawP();
  }

  function openWriteOff(k, lotId) {
    if (!can('stock.edit')) return;
    const l = (lots()[k] || []).find(x => x.id === lotId); if (!l) return;
    let q = l.q, why = expState(l.exp) === 'out' ? 'ตัดทิ้ง (หมดอายุ)' : 'ตัดทิ้ง (เสียหาย)';
    const el = sheet({ kicker: 'ตัดสต็อกทิ้ง', title: `ล็อต ${l.id}`, body: `<p class="adr__st">${esc(skuName(k))}</p><p class="adr__st">หมดอายุ ${expD(l.exp)} ${expPill(l.exp)} · ในล็อต ${num(l.q)} ชิ้น</p>
      <div class="fl"><span>เหตุผล</span><div class="chipsx" role="radiogroup" aria-label="เหตุผล">${['ตัดทิ้ง (หมดอายุ)', 'ตัดทิ้ง (เสียหาย)', 'ตัดทิ้ง (สูญหาย)'].map(w => `<button type="button" role="radio" data-why="${w}" aria-checked="${why === w}" aria-pressed="${why === w}">${w.slice(8, -1)}</button>`).join('')}</div></div>
      <div class="fl"><span>จำนวนที่ตัดทิ้ง</span><div class="rv__q"><button type="button" data-q="-1" aria-label="ลด">−</button><input id="woQ" inputmode="numeric" value="${q}" aria-label="จำนวนที่ตัดทิ้ง"><button type="button" data-q="1" aria-label="เพิ่ม">+</button><button type="button" data-q="all">ทั้งล็อต</button></div></div>` });
    const ft = el.querySelector('.adr__ft'), inp = el.querySelector('#woQ');
    const paint = () => { ft.innerHTML = `<p class="adr__q">ตัดทิ้ง <b>${num(q)}</b> ชิ้น ออกจากสต็อก (ย้อนกลับไม่ได้ ต้องรับเข้าใหม่)</p><div class="ped__btns"><button type="button" class="abtn" id="woX">ยกเลิก</button><button type="button" class="abtn red" id="woGo" ${q ? '' : 'disabled'}>ตัดทิ้ง ${num(q)} ชิ้น</button></div>`;
      ft.querySelector('#woX').onclick = () => closeSheet(); ft.querySelector('#woGo').onclick = () => { const n = writeOff(k, lotId, q, why, who()); closeSheet(true); did('stock', `ตัดทิ้ง ${num(n)} ชิ้น จากล็อต ${lotId} แล้ว`); stockV(); }; };
    const setQ = n => { q = Math.max(0, Math.min(l.q, Math.round(n) || 0)); inp.value = q; paint(); };
    el.querySelectorAll('[data-q]').forEach(b => b.onclick = () => setQ(b.dataset.q === 'all' ? l.q : q + +b.dataset.q));
    inp.oninput = () => { inp.value = inp.value.replace(/\D/g, ''); q = Math.min(l.q, +inp.value || 0); paint(); };
    el.querySelectorAll('[data-why]').forEach(b => b.onclick = () => { why = b.dataset.why; el.querySelectorAll('[data-why]').forEach(x => { x.setAttribute('aria-pressed', x === b); x.setAttribute('aria-checked', x === b); }); });
    paint();
  }

  /* ---------- team: staff accounts + activity log ---------- */
  const AV = ['#F1CD7E', '#90C0DF', '#E9B4CA', '#ABDC93', '#BDAAE6', '#DF9A90', '#DFB890'];
  const avC = u => AV[[...(u || '?')].reduce((a, c) => a + c.charCodeAt(0), 0) % AV.length];
  const av = (u, name) => `<i class="tav" style="--c:${avC(u)}" aria-hidden="true">${esc((name || u || '?').slice(0, 1))}</i>`;
  const ago = t => { if (!t) return 'ยังไม่เคยเข้าใช้'; const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'เมื่อสักครู่' : m < 60 ? `${m} นาทีที่แล้ว` : m < 1440 ? `${Math.round(m / 60)} ชม.ที่แล้ว` : thDT(t); };
  const AREAS = [...new Set(PERMS.map(p => p[1]))];
  function staffV() {
    const v = st.tv || 'team', lg = audit();
    M().innerHTML = bar('ทีมงาน', v === 'team' ? `<div class="adm__tools"><button type="button" class="abtn y" id="tAdd">${ic('M12 5v14M5 12h14')}เพิ่มพนักงาน</button></div>` : '') + `
      <div class="stabs" role="tablist" aria-label="มุมมองทีมงาน">${[['team', 'พนักงาน', Object.keys(staffAll()).length], ['log', 'ประวัติการใช้งาน', '']].map(([k, l, n]) => `<button type="button" role="tab" data-tv="${k}" aria-selected="${v === k}">${l}${n ? `<b>${n}</b>` : ''}</button>`).join('')}</div>
      <div id="tBody"></div>`;
    M().querySelectorAll('[data-tv]').forEach(b => b.onclick = () => { st.tv = b.dataset.tv; staffV(); });
    const B = M().querySelector('#tBody');
    if (v === 'team') {
      const m = staffAll(), mine = session().u, list = Object.entries(m).sort(([a, x], [b, y]) => (y.on - x.on) || (a === mine ? -1 : b === mine ? 1 : 0) || x.name.localeCompare(y.name, 'th'));
      B.innerHTML = `<ul class="tml">${list.map(([u, x]) => { const ps = permsOf(x); return `<li class="tml__i${x.on ? '' : ' off'}" data-u="${esc(u)}">
          <div class="tml__h">${av(u, x.name)}<div><b>${esc(x.name)}${u === mine ? ' <em class="tml__me">คุณ</em>' : ''}</b><small>@${esc(u)} · ${x.on ? 'เข้าใช้ล่าสุด ' + ago(lastSeen(u)) : 'ปิดใช้งานอยู่'}</small></div><span class="tml__role">${esc(roleTh(x))}</span></div>
          <ul class="tml__p">${AREAS.map(a => { const k = PERMS.find(p => p[1] === a)[0], ed = ps.includes(k + '.edit'), vw = ps.includes(k); return vw ? `<li class="${ed || !PERMS.some(p => p[0] === k + '.edit') ? 'e' : ''}">${a}${PERMS.some(p => p[0] === k + '.edit') ? `<small>${ed ? 'แก้ไขได้' : 'ดูอย่างเดียว'}</small>` : ''}</li>` : ''; }).join('')}</ul>
          <div class="pdl__ft"><span class="cst cst--${x.on ? 'live' : 'off'}">${x.on ? 'ใช้งานได้' : 'ปิดใช้งาน'}</span><button type="button" class="abtn sm" data-tedt>${ic('M4 20h4L19 9l-4-4L4 16zM14 6l4 4')}แก้ไข</button></div></li>`; }).join('')}</ul>
        <section class="trl"><h2>สิทธิ์ของแต่ละตำแหน่ง</h2><p class="adm__note">เลือกตำแหน่งตอนเพิ่มพนักงาน แล้วปรับสิทธิ์ทีละข้อได้ (จะกลายเป็น "กำหนดเอง")</p>
          <div class="trl__t" role="region" aria-label="ตารางสิทธิ์" tabindex="0"><table><thead><tr><th scope="col">สิทธิ์</th>${Object.values(ROLES).map(r => `<th scope="col">${r.th}</th>`).join('')}</tr></thead>
          <tbody>${PERMS.map(([k, a, d]) => `<tr><th scope="row"><b>${a}</b> ${d}</th>${Object.values(ROLES).map(r => `<td>${r.p.includes(k) ? '<span class="yes" aria-label="ได้">✓</span>' : '<span class="no" aria-label="ไม่ได้">–</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`;
      M().querySelector('#tAdd').onclick = () => openStaff(null);
      B.querySelectorAll('[data-tedt]').forEach(b => b.onclick = () => openStaff(b.closest('[data-u]').dataset.u));
      return;
    }
    /* activity log: same date filter as everywhere, then person + type chips and a search */
    const w = win(), who0 = st.lu || 'all', t0 = st.lt || 'all', q = (st.lq || '').trim().toLowerCase();
    const inR = lg.filter(e => e.at >= w.a && e.at < w.b), people = [...new Map(inR.map(e => [e.u, e.name])).entries()];
    const l = inR.filter(e => (who0 === 'all' || e.u === who0) && (t0 === 'all' || e.t === t0) && (!q || (e.msg + ' ' + e.name + ' ' + (e.ref || '')).toLowerCase().includes(q)));
    const n = st.lm || 60, days = []; l.slice(0, n).forEach(e => { const d = new Date(e.at).toDateString(); let g = days[days.length - 1]; if (!g || g.d !== d) days.push(g = { d, t: e.at, l: [] }); g.l.push(e); });
    const tc = {}; inR.forEach(e => tc[e.t] = (tc[e.t] || 0) + 1);
    B.innerHTML = rangeBar(w) + `<div class="ofil"><label class="sr" for="lq">ค้นหาในประวัติ</label><input id="lq" type="search" placeholder="ค้นหา เช่น เลขออเดอร์ ชื่อสินค้า โค้ด" value="${esc(st.lq || '')}" autocomplete="off">
        <div class="chipsx chipsx--sm" role="group" aria-label="ประเภท">${[['all', 'ทุกประเภท', inR.length], ...Object.entries(ACTS).map(([k, lb]) => [k, lb, tc[k] || 0])].map(([k, lb, c]) => `<button type="button" data-lt="${k}" aria-pressed="${t0 === k}">${lb}<b>${c}</b></button>`).join('')}</div>
        ${people.length ? `<div class="chipsx chipsx--sm" role="group" aria-label="พนักงาน"><button type="button" data-lu="all" aria-pressed="${who0 === 'all'}">ทุกคน</button>${people.map(([u, nm]) => `<button type="button" data-lu="${esc(u)}" aria-pressed="${who0 === u}">${av(u, nm)}${esc(nm)}</button>`).join('')}</div>` : ''}</div>
      <p class="adm__cnt" aria-live="polite">${num(l.length)} รายการ · เก็บไว้ ${num(3000)} รายการล่าสุดในเบราว์เซอร์นี้</p>
      ${days.map(g => `<section class="lgd"><h3>${new Date(g.t).toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</h3><ol class="lgl">${g.l.map(e => `<li class="lgl__i${e.bad ? ' bad' : ''}"><time datetime="${new Date(e.at).toISOString()}">${new Date(e.at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}</time>${av(e.u, e.name)}<span class="lgl__m"><b>${esc(e.name || e.u)}</b> ${esc(e.msg)}</span><span class="lgl__t lgt--${e.t}">${ACTS[e.t] || e.t}</span>${e.t === 'order' && e.ref && can('orders') ? `<button type="button" class="abtn sm" data-lo="${esc(e.ref)}">ดูออเดอร์</button>` : ''}</li>`).join('')}</ol></section>`).join('') || `<p class="empty lgl__none">${lg.length ? 'ไม่มีประวัติในช่วงหรือตัวกรองที่เลือก' : 'ยังไม่มีประวัติ ทุกการเปลี่ยนแปลงในหลังร้านจะถูกบันทึกไว้ที่นี่'}</p>`}
      ${l.length > n ? `<button type="button" class="abtn more" id="lMore">แสดงเพิ่ม (${num(l.length - n)})</button>` : ''}`;
    wire();
    const lq = B.querySelector('#lq'); lq.oninput = () => { st.lq = lq.value; st.lm = 60; clearTimeout(lq._t); lq._t = setTimeout(() => { staffV(); const x = M().querySelector('#lq'); x.focus(); x.setSelectionRange(x.value.length, x.value.length); }, 220); };
    B.querySelectorAll('[data-lt]').forEach(b => b.onclick = () => { st.lt = b.dataset.lt; st.lm = 60; staffV(); });
    B.querySelectorAll('[data-lu]').forEach(b => b.onclick = () => { st.lu = b.dataset.lu; st.lm = 60; staffV(); });
    B.querySelectorAll('[data-lo]').forEach(b => b.onclick = () => { if (data().some(o => o.no === b.dataset.lo)) openDrawer(b.dataset.lo); else toast('ไม่พบออเดอร์นี้ (อาจเป็นข้อมูลตัวอย่างที่ปิดอยู่)'); });
    B.querySelector('#lMore')?.addEventListener('click', () => { st.lm = n + 100; staffV(); });
  }

  function openStaff(u0) {
    if (!can('staff')) return;
    const m = staffAll(), x0 = u0 ? m[u0] : null, isNew = !x0, self = u0 === session().u;
    const d = x0 ? { u: u0, name: x0.name, role: x0.role, perms: [...permsOf(x0)], on: x0.on } : { u: '', name: '', role: 'front', perms: [...ROLES.front.p], on: true };
    let pin = '', pin2 = '', setPin = isNew, tried = false, mode = 'edit';
    const el = sheet({ kicker: isNew ? 'เพิ่มพนักงาน' : 'แก้ไขพนักงาน', title: isNew ? 'พนักงานใหม่' : esc(x0.name), wide: true, body: `<form id="tF" class="tf" novalidate autocomplete="off">
      <fieldset class="ped__g"><legend>1. ข้อมูลพนักงาน</legend><div class="fl2">
        <label class="fl"><span>ชื่อที่แสดง <i>*</i></span><input id="tN" maxlength="30" value="${esc(d.name)}" placeholder="เช่น น้องมายด์ (หน้าร้าน)" aria-describedby="tEn"></label>
        <label class="fl"><span>ชื่อผู้ใช้ (ใช้ล็อกอิน) <i>*</i></span><input id="tU" maxlength="20" value="${esc(d.u)}" placeholder="เช่น mind" autocapitalize="off" spellcheck="false" ${isNew ? '' : 'readonly aria-readonly="true"'} aria-describedby="tUh tEu"><small id="tUh">${isNew ? 'ภาษาอังกฤษตัวเล็ก ตัวเลข . _ - ยาว 3–20 ตัว ขึ้นต้นด้วยตัวอักษร' : 'เปลี่ยนชื่อผู้ใช้ไม่ได้ เพื่อให้ประวัติการใช้งานไม่ปนกัน'}</small></label></div>
        <em class="fl__e" id="tEn"></em><em class="fl__e" id="tEu"></em></fieldset>
      <fieldset class="ped__g"><legend>2. ตำแหน่ง</legend>
        <div class="trc" role="radiogroup" aria-label="ตำแหน่ง">${Object.entries(ROLES).map(([k, r]) => `<button type="button" role="radio" data-role="${k}"><b>${r.th}</b><small>${r.d}</small></button>`).join('')}</div>
        <p class="ped__note" id="tRn"></p></fieldset>
      <fieldset class="ped__g"><legend>3. สิทธิ์ (ปรับเองได้)</legend>
        <div class="tpm" id="tPm"></div><em class="fl__e" id="tEp"></em></fieldset>
      <fieldset class="ped__g"><legend>4. รหัส PIN 6 หลัก</legend>
        ${isNew ? '' : `<label class="sw"><input type="checkbox" id="tSet"><span></span>ตั้ง PIN ใหม่ให้พนักงานคนนี้</label>`}
        <div class="fl2" id="tPin" ${setPin ? '' : 'hidden'}>
          <label class="fl"><span>PIN ใหม่ <i>*</i></span><input id="tP1" inputmode="numeric" maxlength="6" autocomplete="new-password" type="password" placeholder="••••••" aria-describedby="tEpin"></label>
          <label class="fl"><span>พิมพ์ PIN อีกครั้ง <i>*</i></span><input id="tP2" inputmode="numeric" maxlength="6" autocomplete="new-password" type="password" placeholder="••••••" aria-describedby="tEpin"></label>
          <div class="tf__pinx"><label class="sw"><input type="checkbox" id="tShow"><span></span>แสดงตัวเลข</label><button type="button" class="abtn sm" id="tRnd">สุ่ม PIN</button></div></div>
        <p class="ped__note">บอก PIN กับพนักงานโดยตรง ระบบเก็บ PIN แบบเข้ารหัส ดูย้อนหลังไม่ได้</p><em class="fl__e" id="tEpin"></em></fieldset>
      <label class="sw ped__live"><input type="checkbox" id="tOn" ${d.on ? 'checked' : ''} ${self ? 'disabled' : ''}><span></span>${self ? 'บัญชีของคุณเอง (ปิดตัวเองไม่ได้)' : 'เปิดให้เข้าใช้งานได้'}</label>
    </form>` });
    const $t = s => el.querySelector(s), ft = el.querySelector('.adr__ft');
    function paint() {
      d.role = roleFor(d.perms);
      el.querySelectorAll('[data-role]').forEach(b => { b.setAttribute('aria-checked', b.dataset.role === d.role); b.setAttribute('aria-pressed', b.dataset.role === d.role); });
      $t('#tRn').textContent = d.role === 'custom' ? 'สิทธิ์ที่เลือกไม่ตรงกับตำแหน่งไหน จะบันทึกเป็น "กำหนดเอง"' : `${ROLES[d.role].th}: ${ROLES[d.role].d}`;
      $t('#tPm').innerHTML = `<div class="tpm__h" aria-hidden="true"><span>หน้า</span><span>ดู</span><span>แก้ไข</span></div>` + AREAS.map(a => { const k = PERMS.find(p => p[1] === a)[0], e = PERMS.find(p => p[0] === k + '.edit');
        return `<div class="tpm__r"><span><b>${a}</b><small>${PERMS.find(p => p[0] === k)[2]}${e ? ' · แก้ไข: ' + e[2] : ''}</small></span>
          <label class="tpm__c"><input type="checkbox" data-pm="${k}" ${d.perms.includes(k) ? 'checked' : ''} ${self && k === 'staff' ? 'disabled' : ''} aria-label="${a}: ดู"><span aria-hidden="true"></span></label>
          ${e ? `<label class="tpm__c"><input type="checkbox" data-pm="${k}.edit" ${d.perms.includes(k + '.edit') ? 'checked' : ''} aria-label="${a}: แก้ไข"><span aria-hidden="true"></span></label>` : '<span class="tpm__na">–</span>'}</div>`; }).join('');
      if (tried) showErr(errors());
    }
    function collect() { d.name = $t('#tN').value.trim().replace(/\s+/g, ' '); d.u = $t('#tU').value.trim().toLowerCase(); d.on = self ? true : $t('#tOn').checked; pin = $t('#tP1').value; pin2 = $t('#tP2').value; setPin = isNew || !!$t('#tSet')?.checked; }
    function errors() {
      const e = {};
      if (d.name.length < 2) e.n = 'ใส่ชื่อที่แสดงอย่างน้อย 2 ตัวอักษร';
      if (isNew) { if (!d.u) e.u = 'ใส่ชื่อผู้ใช้'; else if (!validUser(d.u)) e.u = 'ใช้ a–z 0–9 . _ - ยาว 3–20 ตัว ขึ้นต้นด้วยตัวอักษร'; else if (staffAll()[d.u]) e.u = `มีชื่อผู้ใช้ ${d.u} แล้ว เลือกชื่ออื่น`; }
      if (!d.perms.length) e.p = 'เลือกอย่างน้อย 1 หน้าที่พนักงานคนนี้เปิดได้';
      if (setPin) { if (!/^\d{6}$/.test(pin)) e.pin = 'PIN ต้องเป็นตัวเลข 6 หลัก'; else if (weakPin(pin)) e.pin = 'PIN นี้เดาง่ายเกินไป (เช่น 111111, 123456) ลองชุดอื่น'; else if (pin !== pin2) e.pin = 'PIN สองช่องไม่ตรงกัน'; }
      /* never leave the shop without someone who can manage staff */
      if (!isNew) { const after = { ...staffAll(), [d.u]: { ...x0, on: d.on, role: d.role, perms: d.perms } }; if (!managers(after).length) e.p = 'ต้องมีพนักงานที่จัดการทีมงานได้อย่างน้อย 1 คนที่เปิดใช้งาน'; }
      return e;
    }
    function showErr(e) {
      $t('#tEn').textContent = e.n || ''; $t('#tN').setAttribute('aria-invalid', !!e.n); $t('#tEu').textContent = e.u || ''; $t('#tU').setAttribute('aria-invalid', !!e.u);
      $t('#tEp').textContent = e.p || ''; $t('#tEpin').textContent = e.pin || ''; $t('#tP1').setAttribute('aria-invalid', !!e.pin);
      const s = $t('#tSum'); if (s) s.textContent = Object.keys(e).length ? `ยังบันทึกไม่ได้ · แก้ ${Object.keys(e).length} จุดที่มีสีแดง` : '';
    }
    let init = '';
    const snap = () => JSON.stringify([d, pin, pin2, setPin]);
    function foot() {
      if (mode === 'edit') ft.innerHTML = `<p class="ped__sum" id="tSum" role="alert"></p><div class="ped__btns"><button type="button" class="abtn" id="tX">ยกเลิก</button><button type="button" class="abtn y" id="tGo">${isNew ? 'เพิ่มพนักงาน' : 'บันทึก'}</button></div>`;
      else ft.innerHTML = `<p class="adr__q"><b>ยังไม่ได้บันทึก</b> ทิ้งการแก้ไขทั้งหมดไหม?</p><div class="ped__btns"><button type="button" class="abtn" id="tBack">กลับไปแก้ต่อ</button><button type="button" class="abtn red" id="tDrop">ทิ้งการแก้ไข</button></div>`;
      const on = (s, fn) => { const b = ft.querySelector(s); if (b) b.onclick = fn; };
      on('#tX', tryClose); on('#tGo', save); on('#tBack', () => { mode = 'edit'; foot(); }); on('#tDrop', () => closeSheet());
      if (tried && mode === 'edit') showErr(errors());
    }
    function tryClose() { collect(); if (mode === 'edit' && snap() !== init) { mode = 'leave'; foot(); ft.querySelector('#tBack').focus(); } else closeSheet(); }
    el._close = tryClose;
    async function save() {
      collect(); tried = true; const e = errors(); showErr(e);
      if (Object.keys(e).length) { ({ n: $t('#tN'), u: $t('#tU'), p: $t('[data-pm]'), pin: $t('#tP1') })[Object.keys(e)[0]]?.focus(); return; }
      const all = staffAll(), rec = { ...(x0 || { at: Date.now() }), name: d.name, role: d.role, on: d.on, upd: Date.now(), by: session().u };
      if (d.role === 'custom') rec.perms = [...d.perms]; else delete rec.perms;
      if (setPin) rec.h = await pinHash(d.u, pin);
      all[d.u] = rec; saveStaff(all);
      const ch = []; if (!isNew) { if (x0.name !== rec.name) ch.push(`ชื่อเป็น "${rec.name}"`); if (JSON.stringify(permsOf(x0).sort()) !== JSON.stringify(permsOf(rec).sort())) ch.push(`สิทธิ์เป็น ${roleTh(rec)}`); if (x0.on !== rec.on) ch.push(rec.on ? 'เปิดใช้งาน' : 'ปิดใช้งาน'); if (setPin) ch.push('ตั้ง PIN ใหม่'); }
      closeSheet(true);
      did('staff', isNew ? `เพิ่มพนักงาน ${rec.name} (@${d.u}) ตำแหน่ง ${roleTh(rec)}` : ch.length ? `แก้ไข ${rec.name} (@${d.u}): ${ch.join(', ')}` : `บันทึก ${rec.name} (@${d.u}) ไม่มีอะไรเปลี่ยน`, d.u);
      if (self) { const s = session(); kset(AK, JSON.stringify({ ...s, name: rec.name, role: roleTh(rec) })); shell(); return; }
      staffV(); requestAnimationFrame(() => M().querySelector(`[data-u="${d.u}"]`)?.classList.add('flash'));
    }
    el.addEventListener('click', e => {
      const r = e.target.closest('[data-role]'); if (r) { d.perms = [...ROLES[r.dataset.role].p]; if (self && !d.perms.includes('staff')) d.perms.push('staff'); paint(); return; }
    });
    el.addEventListener('change', e => {
      const p = e.target.closest('[data-pm]');
      if (p) { const k = p.dataset.pm, base = k.replace('.edit', ''); if (p.checked) { d.perms = [...new Set([...d.perms, k, base])]; } else { d.perms = d.perms.filter(x => x !== k && (k.endsWith('.edit') || x !== k + '.edit')); }
        d.perms = PERMS.map(q => q[0]).filter(q => d.perms.includes(q)); paint(); el.querySelector(`[data-pm="${k}"]`)?.focus(); return; }
      if (e.target.id === 'tSet') { $t('#tPin').hidden = !e.target.checked; if (e.target.checked) $t('#tP1').focus(); }
      if (e.target.id === 'tShow') ['#tP1', '#tP2'].forEach(s => $t(s).type = e.target.checked ? 'text' : 'password');
      if (tried) { collect(); showErr(errors()); }
    });
    ['#tP1', '#tP2'].forEach(s => $t(s).addEventListener('input', ev => { ev.target.value = ev.target.value.replace(/\D/g, '').slice(0, 6); if (tried) { collect(); showErr(errors()); } }));
    $t('#tU').addEventListener('input', ev => { if (!isNew) return; const x = ev.target; x.value = x.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''); if (tried) { collect(); showErr(errors()); } });
    $t('#tN').addEventListener('input', () => { if (tried) { collect(); showErr(errors()); } });
    $t('#tRnd').onclick = () => { let p; do { p = String(Math.floor(Math.random() * 1e6)).padStart(6, '0'); } while (weakPin(p)); $t('#tP1').value = $t('#tP2').value = p; $t('#tShow').checked = true; ['#tP1', '#tP2'].forEach(s => $t(s).type = 'text'); if (tried) { collect(); showErr(errors()); } };
    $t('#tF').onsubmit = ev => { ev.preventDefault(); save(); };
    paint(); foot(); collect(); init = snap();
    setTimeout(() => (isNew ? $t('#tN') : $t('.adr__x'))?.focus({ preventScroll: true }), 80);
  }

  /* ---------- customers ---------- */
  function custList() {
    const map = Object.create(null), users = (() => { try { return JSON.parse(localStorage.getItem('aap-users')) || {}; } catch { return {}; } })();
    Object.entries(users).forEach(([ph, u]) => map[ph] = { ph, name: u.name, email: u.email, member: true, since: u.at, n: 0, v: 0, last: 0, real: true });
    data().forEach(o => { const ph = o.phone || o._who; if (!ph || ph === 'guest') return; const c = map[ph] = map[ph] || { ph, name: o.name, n: 0, v: 0, last: 0, real: !o._demo };
      if (statusKey(o) !== 'cancelled') { c.n++; c.v += o.total; } c.last = Math.max(c.last, o.at); if (!c.name) c.name = o.name; });
    return Object.values(map).sort((a, b) => b.v - a.v);
  }
  function customers() {
    const buyers = custList().filter(c => c.n > 0);
    const tot = buyers.length, rep = buyers.filter(c => c.n > 1).length;
    const top = buyers.slice(0,50);
    const q = st.cq.trim().toLowerCase();
    let l = top;
    if (q) l = l.filter(c => (c.name || '').toLowerCase().includes(q) || c.ph.includes(q.replace(/\D/g, '') || '¤'));
    M().innerHTML = bar('ลูกค้าและสมาชิก') + '<section id="shopMembers" style="margin-bottom:28px"></section>' + `
      <div class="kpis"><div class="kpi"><span>กลับมาซื้อซ้ำ</span><b class="disp">${tot ? pct(rep / tot) : '—'}</b><small>${num(rep)} จาก ${num(tot)} คน</small></div></div>
      <h2 style="margin:20px 0 12px">50 อันดับยอดซื้อสูงสุด</h2>
      <div class="ofil"><label class="sr" for="cq">ค้นหาลูกค้า</label><input id="cq" type="search" placeholder="ค้นหาชื่อหรือเบอร์" value="${esc(st.cq)}" autocomplete="off"></div>
      <ul class="cul">${l.map(c => `<li><span class="cul__r">${top.indexOf(c) + 1}</span><span class="cul__av" aria-hidden="true">${esc((c.name || '?').slice(0, 1))}</span><span class="cul__n">${esc(c.name || '-')} ${c.member ? '<em class="mem">สมาชิก</em>' : ''}<small>${esc(c.ph)}${c.email ? ' · ' + esc(c.email) : ''}</small></span><span class="cul__s"><b>${baht(c.v)}</b><small>${num(c.n)} ออเดอร์${c.last ? ' · ล่าสุด ' + thD(c.last) : ''}</small></span><button type="button" class="abtn sm" data-ph="${esc(c.ph)}">ออเดอร์</button></li>`).join('') || '<li class="empty">ไม่พบลูกค้า</li>'}</ul>`;
    wire();
    mountMembers(M().querySelector('#shopMembers'));
    const cq = M().querySelector('#cq'); cq.oninput = () => { st.cq = cq.value; clearTimeout(cq._t); cq._t = setTimeout(() => { customers(); const n = M().querySelector('#cq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 220); };
    M().querySelectorAll('[data-ph]').forEach(b => b.onclick = () => { st.q = b.dataset.ph; st.f = 'all'; st.rng = { k: 'all' }; location.hash = 'admin-orders'; });
  }

  /* ---------- promos: list + create / edit / switch off ---------- */
  const realUses = () => { const m = {}; allOrders().forEach(o => { if (o.code && statusKey(o) !== 'cancelled') m[o.code] = (m[o.code] || 0) + 1; }); return m; };
  const GRP = { live: 'live', full: 'done', end: 'done', soon: 'soon', off: 'off' };
  const ORD = { live: 0, soon: 1, full: 2, end: 3, off: 4 };
  const pColor = p => p.b === 'all' ? '#000' : BC[p.b] || '#000';
  const brandName = b => b === 'all' ? 'ทุกแบรนด์' : brandById(b)?.name || b;
  const when = p => `${p.start ? thd(p.start) : 'วันนี้'} – ${p.end ? thd(p.end) : 'ไม่มีกำหนด'}${p.dow.length ? ' · ' + dowText(p.dow) : ''}`;
  function promoRows(l) { const ok = live(l); return PROMOS.map(p => { const used = ok.filter(o => o.code === p.code); return { p, n: used.length, disc: used.reduce((a, o) => a + (o.disc || 0), 0), v: used.reduce((a, o) => a + o.total, 0) }; }).sort((a, b) => b.n - a.n); }
  function promos() {
    const w = win(), rows = promoRows(inW(data(), w)), ru = realUses(), now = Date.now(), f = st.cf || 'all', q = (st.cq || '').trim().toUpperCase();
    const S = Object.fromEntries(PROMOS.map(p => [p.code, stateOf(p, now, ru[p.code] || 0)]));
    const cnt = { all: PROMOS.length, live: 0, soon: 0, done: 0, off: 0 }; PROMOS.forEach(p => cnt[GRP[S[p.code]]]++);
    const used = rows.filter(r => r.n), tN = used.reduce((a, r) => a + r.n, 0), tD = used.reduce((a, r) => a + r.disc, 0), tV = used.reduce((a, r) => a + r.v, 0);
    const list = rows.filter(r => (f === 'all' || GRP[S[r.p.code]] === f) && (!q || (r.p.code + ' ' + r.p.th).toUpperCase().includes(q))).sort((a, b) => ORD[S[a.p.code]] - ORD[S[b.p.code]] || b.n - a.n);
    charts.pro = { draw: hbars(used.map(r => ({ l: r.p.code, s: r.p.th, v: r.n, c: pColor(r.p), tip: `ส่วนลดรวม ${baht(r.disc)} · ยอดขาย ${baht(r.v)}` })), v => `${num(v)} ครั้ง`), table: { head: ['โค้ด', 'ใช้', 'ส่วนลดรวม', 'ยอดขาย'], rows: used.map(r => [r.p.code, num(r.n), baht(r.disc), baht(r.v)]) } };
    M().innerHTML = bar('โปรโมชั่น', `<div class="adm__tools"><button type="button" class="abtn y" id="cdAdd">${ic('M12 5v14M5 12h14')}สร้างโค้ดใหม่</button></div>`) + `<div id="boardBox"></div>` + rangeBar(w) + `
      <div class="kpis k4">
        <div class="kpi big"><span>โค้ดที่ใช้งานอยู่</span><b class="disp">${cnt.live}</b></div>
        <div class="kpi"><span>ใช้โค้ด · ${esc(w.name)}</span><b class="disp">${num(tN)}</b></div>
        <div class="kpi"><span>ส่วนลดที่ให้ไป</span><b class="disp">${baht(tD)}</b></div>
        <div class="kpi"><span>ยอดขายจากออเดอร์ที่ใช้โค้ด</span><b class="disp">${baht(tV)}</b></div></div>
      ${used.length ? `<div class="agrid">${card('pro', 'โค้ดที่ถูกใช้มากที่สุด', `จำนวนออเดอร์ที่ใช้โค้ด · ${esc(w.text)}`, 'w2')}</div>` : ''}
      <div class="ofil"><label class="sr" for="cq">ค้นหาโค้ด</label><input id="cq" type="search" placeholder="ค้นหาโค้ดหรือชื่อโปร" value="${esc(st.cq || '')}" autocomplete="off">
        <div class="chipsx" role="group" aria-label="สถานะโค้ด">${[['all', 'ทั้งหมด'], ['live', 'ใช้งานอยู่'], ['soon', 'ตั้งเวลาไว้'], ['done', 'หมดอายุ / ครบ'], ['off', 'ปิดอยู่']].map(([k, lb]) => `<button type="button" data-cf="${k}" aria-pressed="${f === k}">${lb}<b>${cnt[k]}</b></button>`).join('')}</div></div>
      <p class="adm__cnt" aria-live="polite">${num(list.length)} โค้ด · ตัวเลข "ใช้แล้ว" นับเฉพาะออเดอร์จริง (ไม่รวมตัวอย่าง)</p>
      <ul class="pcl">${list.map(({ p, n, disc }) => { const s = S[p.code], u = ru[p.code] || 0; return `<li class="pcl__i s-${s}" data-code="${esc(p.code)}" style="--c:${pColor(p)}">
        <div class="pcl__stub"><b class="disp">${esc(p.off)}</b><small>${TYPES[p.type]}</small></div>
        <div class="pcl__n"><span class="pcl__c disp">${esc(p.code)}</span><b>${esc(p.th)}</b><small>${esc(brandName(p.b))}${condText(p) ? ' · ' + esc(condText(p)) : ''}</small></div>
        <div class="pcl__w"><span class="cst cst--${s}">${STATE[s]}</span><small>${when(p)}</small></div>
        <div class="pcl__u"><span><b>${num(u)}</b>${p.limit ? ` / ${num(p.limit)}` : ''} <small>ใช้แล้ว</small></span>${p.limit ? `<span class="meter"><i style="width:${Math.min(100, u / p.limit * 100)}%"></i></span>` : ''}<small>${esc(w.name)}: ${num(n)} ครั้ง · ลด ${baht(disc)}</small></div>
        <div class="pcl__ft"><label class="sw"><input type="checkbox" data-on ${p.on ? 'checked' : ''} aria-label="เปิดใช้โค้ด ${esc(p.code)}"><span></span>${p.on ? 'เปิด' : 'ปิด'}</label><button type="button" class="abtn sm" data-cedit>${ic('M4 20h4L19 9l-4-4L4 16zM14 6l4 4')}แก้ไข</button></div></li>`; }).join('') || '<li class="empty">ไม่พบโค้ดที่ตรงกับตัวกรอง</li>'}</ul>
      ${promosEdited() ? `<p class="pcl__reset"><button type="button" class="ped__lnk" id="cdReset">คืนค่าโค้ดตัวอย่างทั้งหมด</button></p>` : ''}`;
    wire();
    paintBoard(M().querySelector('#boardBox'), can('promos.edit'));
    const cq = M().querySelector('#cq'); cq.oninput = () => { st.cq = cq.value; clearTimeout(cq._t); cq._t = setTimeout(() => { promos(); const n = M().querySelector('#cq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 220); };
    M().querySelectorAll('[data-cf]').forEach(x => x.onclick = () => { st.cf = x.dataset.cf; promos(); });
    M().querySelector('#cdAdd').onclick = () => openCode(null);
    M().querySelectorAll('[data-cedit]').forEach(x => x.onclick = () => openCode(x.closest('[data-code]').dataset.code));
    M().querySelectorAll('[data-on]').forEach(x => x.onchange = () => { if (!can('promos.edit')) return promos(); const c = x.closest('[data-code]').dataset.code; savePromos(PROMOS.map(p => p.code === c ? { ...p, on: x.checked, upd: Date.now(), by: who() } : p)); did('promo', x.checked ? `เปิดโค้ด ${c} แล้ว ลูกค้าใช้ได้ตามช่วงเวลาที่ตั้งไว้` : `ปิดโค้ด ${c} แล้ว ลูกค้าใช้ไม่ได้ทันที`); promos(); M().querySelector(`[data-code="${c}"] [data-on]`)?.focus(); });
    const rs = M().querySelector('#cdReset'); if (rs) rs.onclick = () => { const p = rs.parentElement; p.innerHTML = `<span><b>คืนค่าโค้ดตัวอย่าง?</b> โค้ดที่สร้างหรือแก้ไขเองจะหายทั้งหมด</span> <button type="button" class="abtn sm" id="cdRsN">ไม่คืนค่า</button> <button type="button" class="abtn sm red" id="cdRsY">คืนค่า</button>`; p.querySelector('#cdRsN').onclick = promos; p.querySelector('#cdRsY').onclick = () => { resetPromos(); did('promo', 'คืนค่าโค้ดตัวอย่างทั้งหมด'); promos(); }; p.querySelector('#cdRsN').focus(); };
  }

  /* editor: one sheet, sections in the order people think about a promo (code -> discount -> who -> when -> wording) */
  function openCode(code0) {
    if (!can('promos.edit')) return;
    const p0 = code0 ? PROMOS.find(p => p.code === code0) : null, isNew = !p0, u0 = p0 ? (realUses()[p0.code] || 0) : 0, lockCode = !isNew && u0 > 0;
    const t0 = sod(Date.now());
    const d = p0 ? { ...DEFAULTS, ...p0, dow: [...p0.dow] } : { ...DEFAULTS, start: t0, end: addD(t0, 30) - 0 };
    delete d.off; delete d.until;
    if (isNew) d.pid = productsFor(d.b)[0]?.id || '';
    let init = '', mode = 'edit', tried = false;
    const sug = () => { const bn = d.b === 'all' ? 'ทั้งร้าน' : 'สินค้า ' + brandName(d.b), mn = d.min ? ` เมื่อซื้อครบ ฿${num(d.min)}` : '', pn = byId(d.pid)?.th || '';
      return { title: { pct: `SAVE ${d.val || 0}%`, baht: `SAVE ฿${d.val || 0}`, ship: 'FREE SHIPPING', bxgy: 'BUY 3 PAY 2', gift: 'FREE GIFT' }[d.type],
        th: { pct: `ลด ${d.val || 0}% ${bn}${mn}`, baht: `ลด ฿${d.val || 0} ${bn}${mn}`, ship: `ส่งฟรี ${mn ? mn.trim() : 'ไม่มีขั้นต่ำ'}`, bxgy: `${bn} ซื้อ 3 จ่าย 2`, gift: `ซื้อ${pn ? ' ' + pn : bn} รับ${d.val || 'ของแถม'}` }[d.type],
        tag: { pct: 'ลดราคา', baht: 'คูปอง', ship: 'ส่งฟรี', bxgy: 'ซื้อเยอะคุ้ม', gift: 'ของแถม' }[d.type], body: 'กรอกโค้ดในหน้าชำระเงิน ส่วนลดคิดให้อัตโนมัติ' }; };
    const dateBtn = (id, t, ph) => `<span class="rv__date-i">${ic('M4 6h16v14H4zM4 10h16M8 3v5M16 3v5')}</span><span>${t ? `<b>${new Date(t).toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}</b>` : ph}</span>`;
    const el = sheet({ kicker: isNew ? 'สร้างโค้ดใหม่' : 'แก้ไขโค้ด', title: isNew ? 'โค้ดส่วนลดใหม่' : esc(p0.code), wide: true, body: `<form id="cdF" class="cdf" novalidate autocomplete="off">
      <div class="cdf__pv"><p class="cdf__pvh">ตัวอย่างบนหน้าโปร</p><div id="cdPv"></div><p class="cdf__st" id="cdSt" role="status"></p></div>
      <fieldset class="ped__g"><legend>1. โค้ด</legend>
        <label class="fl"><span>โค้ดที่ลูกค้าพิมพ์ <i>*</i></span><div class="cdf__code"><input id="cdC" value="${esc(d.code)}" maxlength="16" spellcheck="false" ${lockCode ? 'readonly aria-readonly="true"' : ''} placeholder="เช่น AAP15OFF" aria-describedby="cdCh cdEc">${lockCode ? '' : '<button type="button" class="abtn sm" id="cdRnd">สุ่มโค้ด</button>'}</div>
        <small id="cdCh">${lockCode ? `มีออเดอร์ใช้โค้ดนี้แล้ว ${num(u0)} ครั้ง จึงเปลี่ยนชื่อโค้ดไม่ได้` : 'ตัวอังกฤษหรือตัวเลข 4–16 ตัว ไม่มีเว้นวรรค ระบบเปลี่ยนเป็นตัวพิมพ์ใหญ่ให้'}</small></label><em class="fl__e" id="cdEc"></em></fieldset>
      <fieldset class="ped__g"><legend>2. ส่วนลด</legend>
        <div class="seg cdf__type" role="radiogroup" aria-label="ประเภทส่วนลด">${Object.entries(TYPES).map(([k, l]) => `<button type="button" role="radio" data-ty="${k}">${l}</button>`).join('')}</div>
        <div id="cdVal"></div><em class="fl__e" id="cdEv"></em></fieldset>
      <fieldset class="ped__g"><legend>3. ใช้กับสินค้า</legend>
        <div class="fl"><span>แบรนด์</span><div class="chipsx chipsx--sm" role="radiogroup" aria-label="แบรนด์">${[['all', 'ทุกแบรนด์ (ทั้งร้าน)'], ...BRANDS.map(b => [b.id, b.name])].map(([k, l]) => `<button type="button" role="radio" data-cb="${k}">${l}</button>`).join('')}</div><small>ส่วนลดคิดจากสินค้าของแบรนด์ที่เลือกเท่านั้น</small></div>
        <label class="fl"><span>สินค้าที่โชว์บนคูปอง</span><select id="cdP" class="cdf__sel"></select><small>ใช้เป็นรูปและลิงก์ "ดูสินค้า" บนหน้าโปร</small></label><em class="fl__e" id="cdEp"></em></fieldset>
      <fieldset class="ped__g"><legend>4. เงื่อนไข</legend>
        <div class="fl2">
          <label class="fl"><span>ยอดซื้อขั้นต่ำ <small>(฿, 0 = ไม่มี)</small></span><input id="cdMin" inputmode="numeric" maxlength="6" value="${d.min || ''}" placeholder="0"></label>
          <label class="fl"><span>จำนวนชิ้นขั้นต่ำ <small>(0 = ไม่มี)</small></span><input id="cdMq" inputmode="numeric" maxlength="2" value="${d.mq || ''}" placeholder="0"></label>
          <label class="fl"><span>จำกัดสิทธิ์ทั้งหมด <small>(ครั้ง, 0 = ไม่จำกัด)</small></span><input id="cdLim" inputmode="numeric" maxlength="6" value="${d.limit || ''}" placeholder="ไม่จำกัด" aria-describedby="cdEl"></label></div>
        <label class="sw cdf__once"><input type="checkbox" id="cdOnce" ${d.once ? 'checked' : ''}><span></span>ลูกค้า 1 คน (1 เบอร์) ใช้ได้ครั้งเดียว</label><em class="fl__e" id="cdEl"></em></fieldset>
      <fieldset class="ped__g"><legend>5. ช่วงเวลา</legend>
        <div class="fl2">
          <div class="fl"><span>เริ่มใช้ได้</span><button type="button" class="rv__date" id="cdS" aria-haspopup="dialog"></button></div>
          <div class="fl"><span>ใช้ได้ถึง <small>(รวมวันนั้น)</small></span><button type="button" class="rv__date" id="cdE" aria-haspopup="dialog"></button><label class="sw"><input type="checkbox" id="cdNoEnd" ${d.end ? '' : 'checked'}><span></span>ไม่มีวันสิ้นสุด</label></div></div>
        <div class="chipsx chipsx--sm" role="group" aria-label="ช่วงเวลาลัด">${[['7', '7 วัน'], ['14', '14 วัน'], ['30', '30 วัน'], ['eom', 'ถึงสิ้นเดือนนี้'], ['nm', 'เดือนหน้าทั้งเดือน']].map(([k, l]) => `<button type="button" data-rq="${k}">${l}</button>`).join('')}</div>
        <div class="fl"><span>ใช้ได้เฉพาะวัน <small>(ไม่เลือก = ทุกวัน)</small></span><div class="cdf__dow" role="group" aria-label="วันในสัปดาห์">${[1, 2, 3, 4, 5, 6, 0].map(i => `<button type="button" data-dw="${i}">${DOW[i]}</button>`).join('')}</div></div>
        <em class="fl__e" id="cdEd"></em></fieldset>
      <fieldset class="ped__g"><legend>6. ข้อความบนหน้าโปร</legend>
        <p class="ped__note">เว้นว่างได้ ระบบจะใช้ข้อความที่เห็นเป็นตัวจางให้อัตโนมัติ</p>
        <div class="fl2"><label class="fl"><span>ป้ายเล็ก</span><input id="cdTag" maxlength="16" value="${esc(d.tag)}"></label>
          <label class="fl"><span>หัวข้อภาษาอังกฤษ</span><input id="cdTi" maxlength="24" value="${esc(d.title)}"></label></div>
        <label class="fl"><span>หัวข้อภาษาไทย</span><input id="cdTh" maxlength="60" value="${esc(d.th)}"></label>
        <label class="fl"><span>รายละเอียด</span><textarea id="cdBd" rows="2" maxlength="160">${esc(d.body)}</textarea></label></fieldset>
      <label class="sw ped__live"><input type="checkbox" id="cdOn" ${d.on ? 'checked' : ''}><span></span>เปิดใช้งานโค้ดนี้</label>
    </form>` });
    const $c = s => el.querySelector(s), ft = el.querySelector('.adr__ft');
    const intOf = v => Math.max(0, parseInt(String(v).replace(/\D/g, ''), 10) || 0);
    function collect() {
      d.code = $c('#cdC').value.toUpperCase().replace(/\s/g, ''); d.min = intOf($c('#cdMin').value); d.mq = intOf($c('#cdMq').value); d.limit = intOf($c('#cdLim').value); d.once = $c('#cdOnce').checked; d.on = $c('#cdOn').checked;
      d.tag = $c('#cdTag').value.trim(); d.title = $c('#cdTi').value.trim(); d.th = $c('#cdTh').value.trim(); d.body = $c('#cdBd').value.trim(); d.pid = $c('#cdP').value;
      const v = $c('#cdV'); if (v) d.val = d.type === 'gift' ? v.value.trim() : intOf(v.value);
      if ($c('#cdNoEnd').checked) d.end = null;
    }
    function drawVal() {
      const V = $c('#cdVal');
      if (d.type === 'pct' || d.type === 'baht') { const pc = d.type === 'pct', v = typeof d.val === 'number' ? d.val : (pc ? 10 : 100); d.val = v;
        V.innerHTML = `<div class="fl"><span>${pc ? 'ลดกี่ %' : 'ลดกี่บาท'} <i>*</i></span><div class="cdf__num"><input id="cdV" inputmode="numeric" maxlength="${pc ? 2 : 5}" value="${v || ''}" aria-describedby="cdEv"><i>${pc ? '%' : '฿'}</i></div></div>
          <div class="chipsx chipsx--sm" role="group" aria-label="ค่าลัด">${(pc ? [5, 10, 15, 20, 25] : [30, 50, 100, 200]).map(n => `<button type="button" data-vq="${n}">${pc ? n + '%' : '฿' + n}</button>`).join('')}</div>`; }
      else if (d.type === 'gift') { const v = typeof d.val === 'string' ? d.val : ''; d.val = v;
        V.innerHTML = `<label class="fl"><span>ป้ายของแถม (โชว์บนคูปอง) <i>*</i></span><input id="cdV" maxlength="12" value="${esc(v)}" placeholder="เช่น +2 ซอง" aria-describedby="cdEv"><small>ระบบไม่ลดราคา ร้านแถมของให้ตอนแพ็ก (ดูโค้ดในรายละเอียดออเดอร์)</small></label>`; }
      else { d.val = 0; V.innerHTML = `<p class="ped__note">${d.type === 'ship' ? 'ค่าส่งเป็น ฿0 ทุกออเดอร์ที่ใช้โค้ดนี้ (ตั้งยอดขั้นต่ำได้ในข้อ 4)' : 'ซื้อสินค้าในแบรนด์ที่เลือกครบ 3 ชิ้น ชิ้นที่ถูกที่สุดฟรี คละสินค้าได้ (ทุก 3 ชิ้นฟรี 1)'}</p>`; }
      V.querySelectorAll('[data-vq]').forEach(b => b.onclick = () => { $c('#cdV').value = b.dataset.vq; refresh(); });
    }
    function drawProducts() { const l = productsFor(d.b); if (!l.some(p => p.id === d.pid)) d.pid = d.b === 'all' ? '' : l[0]?.id || '';
      $c('#cdP').innerHTML = (d.b === 'all' ? '<option value="">ไม่ระบุ (ลิงก์ไปหน้าร้าน)</option>' : '') + l.map(p => `<option value="${p.id}" ${p.id === d.pid ? 'selected' : ''}>${esc(p.th)} · ${esc(brandOf(p).name)}</option>`).join(''); }
    function paintPicks() {
      el.querySelectorAll('[data-ty]').forEach(b => { b.setAttribute('aria-checked', b.dataset.ty === d.type); b.setAttribute('aria-pressed', b.dataset.ty === d.type); });
      el.querySelectorAll('[data-cb]').forEach(b => { b.setAttribute('aria-checked', b.dataset.cb === d.b); b.setAttribute('aria-pressed', b.dataset.cb === d.b); });
      el.querySelectorAll('[data-dw]').forEach(b => b.setAttribute('aria-pressed', d.dow.includes(+b.dataset.dw)));
      $c('#cdS').innerHTML = dateBtn('s', d.start || t0); $c('#cdS').classList.toggle('on', !!d.start);
      const ne = $c('#cdNoEnd').checked; $c('#cdE').disabled = ne; $c('#cdE').innerHTML = dateBtn('e', ne ? null : d.end, ne ? '<b>ไม่มีวันสิ้นสุด</b>' : 'แตะเพื่อเลือกวัน'); $c('#cdE').classList.toggle('on', !ne && !!d.end);
    }
    function errors() {
      const e = {}, others = PROMOS.filter(p => p !== p0).map(p => p.code);
      if (!d.code) e.c = 'ใส่โค้ด'; else if (!validCode(d.code)) e.c = 'ใช้ได้เฉพาะ A–Z และ 0–9 ยาว 4–16 ตัว'; else if (others.includes(d.code)) e.c = `มีโค้ด ${d.code} อยู่แล้ว เลือกชื่ออื่น`;
      if (d.type === 'pct' && !(d.val >= 1 && d.val <= 90)) e.v = 'ส่วนลดต้องอยู่ระหว่าง 1–90%';
      if (d.type === 'baht' && !(d.val >= 1)) e.v = 'ใส่จำนวนเงินที่ลด อย่างน้อย ฿1';
      if (d.type === 'baht' && d.min && d.val >= d.min) e.v = `ส่วนลด ฿${num(d.val)} มากกว่ายอดขั้นต่ำ ฿${num(d.min)} ลองเพิ่มยอดขั้นต่ำ`;
      if (d.type === 'gift' && !d.val) e.v = 'ใส่ป้ายของแถม เช่น +2 ซอง';
      if (d.b !== 'all' && !d.pid) e.p = 'เลือกสินค้าที่จะโชว์บนคูปอง';
      if (!$c('#cdNoEnd').checked && !d.end) e.d = 'เลือกวันสิ้นสุด หรือติ๊ก "ไม่มีวันสิ้นสุด"';
      else if (d.end && d.start && d.end < d.start) e.d = 'วันสิ้นสุดต้องไม่ก่อนวันเริ่ม';
      return e;
    }
    function showErr(e) {
      $c('#cdEc').textContent = e.c || ''; $c('#cdC').setAttribute('aria-invalid', !!e.c); $c('#cdEv').textContent = e.v || ''; $c('#cdV')?.setAttribute('aria-invalid', !!e.v);
      $c('#cdEp').textContent = e.p || ''; $c('#cdEd').textContent = e.d || '';
      const sum = $c('#cdSum'); if (sum) sum.textContent = Object.keys(e).length ? `ยังบันทึกไม่ได้ · แก้ ${Object.keys(e).length} จุดที่มีสีแดง` : '';
    }
    /* what the promo will look like, and what state it lands in */
    function preview() {
      const s = sug(), full = { ...d, tag: d.tag || s.tag, title: d.title || s.title, th: d.th || s.th, body: d.body || s.body, code: d.code || 'CODE' };
      $c('#cdTag').placeholder = s.tag; $c('#cdTi').placeholder = s.title; $c('#cdTh').placeholder = s.th; $c('#cdBd').placeholder = s.body;
      const pv = { ...full, off: offOf(full), until: untilOf(full) }; $c('#cdPv').innerHTML = coupon(pv, true);
      const ex = d.end && d.end + DAY <= Date.now(), soon = d.start && d.start > Date.now(), fullU = d.limit && u0 >= d.limit;
      $c('#cdSt').innerHTML = !d.on ? '<span class="cst cst--off">ปิดอยู่</span> ลูกค้าใช้ไม่ได้ และไม่แสดงบนหน้าโปร'
        : ex ? '<span class="cst cst--end">หมดอายุ</span> วันสิ้นสุดผ่านไปแล้ว ลูกค้าจะใช้ไม่ได้' : fullU ? `<span class="cst cst--full">ใช้ครบแล้ว</span> ใช้ไป ${num(u0)} ครั้ง เท่ากับจำนวนสิทธิ์`
        : soon ? `<span class="cst cst--soon">ตั้งเวลาไว้</span> เริ่มแสดงและใช้ได้ ${thd(d.start)}` : '<span class="cst cst--live">ใช้งานอยู่</span> ลูกค้าเห็นบนหน้าโปรและใช้ได้ทันทีหลังบันทึก';
    }
    function refresh() { collect(); paintPicks(); preview(); if (tried) showErr(errors()); }
    function foot() {
      const canDel = !isNew && u0 === 0;
      if (mode === 'edit') ft.innerHTML = `<p class="ped__sum" id="cdSum" role="alert"></p><div class="ped__btns"><button type="button" class="abtn" id="cdX">ยกเลิก</button><button type="button" class="abtn y" id="cdGo">${isNew ? 'สร้างโค้ด' : 'บันทึก'}</button></div>
        ${!isNew ? `<div class="ped__more">${canDel ? '<button type="button" class="ped__lnk red" id="cdDel">ลบโค้ดนี้</button>' : '<span class="ped__note">มีออเดอร์ใช้โค้ดนี้แล้ว ลบไม่ได้ ปิดใช้งานแทนได้</span>'}</div>` : ''}`;
      else if (mode === 'leave') ft.innerHTML = `<p class="adr__q"><b>ยังไม่ได้บันทึก</b> ทิ้งการแก้ไขทั้งหมดไหม?</p><div class="ped__btns"><button type="button" class="abtn" id="cdBack">กลับไปแก้ต่อ</button><button type="button" class="abtn red" id="cdDrop">ทิ้งการแก้ไข</button></div>`;
      else if (mode === 'del') ft.innerHTML = `<p class="adr__q"><b>ลบโค้ด ${esc(p0.code)}?</b> ลบแล้วกู้คืนไม่ได้ (ยังไม่มีออเดอร์ใช้โค้ดนี้)</p><div class="ped__btns"><button type="button" class="abtn" id="cdBack">ไม่ลบ</button><button type="button" class="abtn red" id="cdDelOk">ลบโค้ด</button></div>`;
      const on = (s, fn) => { const x = ft.querySelector(s); if (x) x.onclick = fn; };
      on('#cdX', tryClose); on('#cdGo', save); on('#cdBack', () => { mode = 'edit'; foot(); }); on('#cdDrop', () => closeSheet());
      on('#cdDel', () => { mode = 'del'; foot(); ft.querySelector('#cdBack').focus(); });
      on('#cdDelOk', () => { savePromos(PROMOS.filter(p => p !== p0)); closeSheet(true); did('promo', `ลบโค้ด ${p0.code} แล้ว`, p0.code); promos(); });
      if (tried && mode === 'edit') showErr(errors());
    }
    function tryClose() { collect(); if (mode === 'edit' && JSON.stringify(d) !== init) { mode = 'leave'; foot(); ft.querySelector('#cdBack').focus(); } else closeSheet(); }
    el._close = tryClose;
    function save() {
      collect(); tried = true; const e = errors(); showErr(e);
      if (Object.keys(e).length) { ({ c: $c('#cdC'), v: $c('#cdV') || $c('[data-ty]'), p: $c('#cdP'), d: $c('#cdE') })[Object.keys(e)[0]]?.focus(); return; }
      const s = sug(), rec = { ...d, tag: d.tag || s.tag, title: d.title || s.title, th: d.th || s.th, body: d.body || s.body, upd: Date.now(), by: who() }; if (isNew) rec.at = Date.now();
      savePromos(isNew ? [...PROMOS, rec] : PROMOS.map(p => p === p0 ? rec : p));
      closeSheet(true); const st2 = stateOf(byCode(rec.code)); did('promo', `${isNew ? 'สร้าง' : 'แก้ไข'}โค้ด ${rec.code} แล้ว · ${STATE[st2]}`, rec.code);
      if (st.cf && st.cf !== 'all' && GRP[st2] !== st.cf) st.cf = 'all';
      promos(); requestAnimationFrame(() => { const li = M().querySelector(`[data-code="${rec.code}"]`); if (li) { li.classList.add('flash'); li.scrollIntoView({ block: 'nearest', behavior: RM ? 'auto' : 'smooth' }); } });
    }
    el.addEventListener('click', e => {
      const ty = e.target.closest('[data-ty]'); if (ty) { collect(); d.type = ty.dataset.ty; d.val = null; drawVal(); refresh(); return; }
      const cb = e.target.closest('[data-cb]'); if (cb) { collect(); d.b = cb.dataset.cb; drawProducts(); refresh(); return; }
      const dw = e.target.closest('[data-dw]'); if (dw) { const i = +dw.dataset.dw; d.dow = d.dow.includes(i) ? d.dow.filter(x => x !== i) : [...d.dow, i].sort(); refresh(); return; }
      const rq = e.target.closest('[data-rq]'); if (rq) { const k = rq.dataset.rq, n = new Date(t0); let a = t0, b;
        if (k === 'eom') b = new Date(n.getFullYear(), n.getMonth() + 1, 0).getTime(); else if (k === 'nm') { a = new Date(n.getFullYear(), n.getMonth() + 1, 1).getTime(); b = new Date(n.getFullYear(), n.getMonth() + 2, 0).getTime(); } else b = addD(t0, +k - 1) - 0;
        d.start = a; d.end = b; $c('#cdNoEnd').checked = false; refresh(); return; }
    });
    $c('#cdRnd')?.addEventListener('click', () => { collect(); const pre = (d.b === 'all' ? 'SHOP' : d.b.toUpperCase().slice(0, 4)) + (typeof d.val === 'number' && d.val ? d.val : ''), A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let c; do { c = pre + Array.from({ length: 3 }, () => A[Math.floor(Math.random() * A.length)]).join(''); } while (PROMOS.some(p => p.code === c)); $c('#cdC').value = c; refresh(); });
    $c('#cdC').addEventListener('input', e => { const x = e.target, p = x.selectionStart; x.value = x.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); x.setSelectionRange(p, p); });
    ['#cdMin', '#cdMq', '#cdLim'].forEach(s => $c(s).addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, ''); }));
    el.addEventListener('input', e => { if (e.target.id === 'cdV' && d.type !== 'gift') e.target.value = e.target.value.replace(/\D/g, ''); refresh(); });
    el.addEventListener('change', e => { if (e.target.id === 'cdNoEnd' && !e.target.checked && !d.end) d.end = addD(d.start || t0, 30); refresh(); });
    $c('#cdS').onclick = () => openCal({ single: true, title: 'วันเริ่มใช้โค้ด', value: d.start || t0, min: Math.min(d.start || t0, t0), max: addD(t0, 730) - 0, onApply: r => { d.start = r.a; if (d.end && d.end < d.start) d.end = d.start; refresh(); } });
    $c('#cdE').onclick = () => openCal({ single: true, title: 'ใช้โค้ดได้ถึงวันที่', value: d.end || addD(d.start || t0, 30) - 0, min: d.start || t0, max: addD(t0, 1095) - 0, onApply: r => { d.end = r.a; refresh(); } });
    $c('#cdF').onsubmit = e => { e.preventDefault(); save(); };
    drawVal(); drawProducts(); foot(); refresh(); init = JSON.stringify(d);
    if (isNew) setTimeout(() => $c('#cdC').focus({ preventScroll: true }), 80);
  }

  /* ---------- report: Excel export ---------- */
  function report() {
    const w = win(), from = iso(w.a), to = iso(addD(w.b, -1));
    const SH = [['sum', 'สรุปยอดขาย', 'KPI + ยอดรายวัน'], ['ord', 'ออเดอร์', 'ทุกออเดอร์ในช่วงที่เลือก'], ['line', 'รายการสินค้าในออเดอร์', 'แยกทีละสินค้า'], ['prod', 'ยอดขายตามสินค้า', 'ชิ้น + ยอดขาย'], ['stk', 'สต็อกคงเหลือ', 'ณ ตอนดาวน์โหลด'], ['lot', 'ล็อต & วันหมดอายุ', 'ทุกล็อตที่ยังมีของ'], ['mov', 'ประวัติสต็อกเข้า-ออก', 'ในช่วงที่เลือก'], ['cus', 'ลูกค้า', 'ยอดซื้อสะสม'], ['pro', 'โปรโมชั่น', 'การใช้โค้ด']];
    const sel = st.sheets || new Set(SH.map(s => s[0]));
    const pick = () => inW(data(), w);
    M().innerHTML = bar('รายงาน Excel') + `
      <div class="rep">
        <section class="acard"><header class="acard__hd"><div><h2>1. เลือกช่วงวันที่</h2><p>ช่วงนี้ใช้ร่วมกับหน้าภาพรวม ออเดอร์ และโปรโมชั่น</p></div></header>
          ${rangeBar(w)}
          <p class="rep__pv" id="rPv" aria-live="polite"></p></section>
        <section class="acard"><header class="acard__hd"><div><h2>2. เลือกชีตในไฟล์</h2></div></header>
          <ul class="rep__s">${SH.map(([k, l, d]) => `<li><label><input type="checkbox" data-s="${k}" ${sel.has(k) ? 'checked' : ''}><span class="ck" aria-hidden="true"></span><b>${l}</b><small>${d}</small></label></li>`).join('')}</ul></section>
        <section class="acard rep__go"><header class="acard__hd"><div><h2>3. ดาวน์โหลด</h2><p>ไฟล์ .xlsx เปิดได้ใน Excel, Google Sheets, Numbers</p></div></header>
          <button type="button" class="abtn y big" id="rGo">${ic('M12 3v12M7 10l5 5 5-5M4 21h16')}ดาวน์โหลดรายงาน Excel</button>
          </section>
      </div>`;
    wire();
    const pv = () => { const l = pick(), m = metrics(l); M().querySelector('#rPv').innerHTML = `<b>${num(l.length)}</b> ออเดอร์ · ยอดขายสุทธิ <b>${baht(m.rev)}</b> · ยกเลิก ${num(l.length - m.n)}`; };
    pv();
    M().querySelectorAll('[data-s]').forEach(c => c.onchange = () => { const s = new Set([...M().querySelectorAll('[data-s]:checked')].map(x => x.dataset.s)); st.sheets = s; M().querySelector('#rGo').disabled = !s.size; });
    M().querySelector('#rGo').onclick = () => {
      const l = pick(), f = from, t = to, s = st.sheets || sel; if (!s.size) return;
      const blob = xlsx(buildSheets(l, s, f, t)); download(blob, `ALLABOUTPET-report-${f}_${t}.xlsx`);
      did('report', `ดาวน์โหลดรายงาน Excel ${from} ถึง ${to} (${num(l.length)} ออเดอร์)`);
    };
  }
  /* every sheet, all dates, plus the full detail of the orders about to be removed */
  async function fullReport(removing) {
    await loadLines();
    const all = data(), sheets = buildSheets(all, new Set(['sum', 'ord', 'line', 'prod', 'stk', 'lot', 'mov', 'cus', 'pro']), iso(oldest(all)), iso(Date.now()));
    sheets.push({ name: 'ออเดอร์ที่จะลบ', title: 'ออเดอร์ที่จะลบออกจากฐานข้อมูล', sub: `ณ ${new Date().toLocaleString('th-TH')}`, cols: [13, 17, 14, 22, 14, 12, 12, 40, 50, 12], head: ['เลขที่', 'วันเวลา', 'สถานะ', 'ลูกค้า', 'เบอร์', 'ช่องทาง', 'สาขา', 'ที่อยู่', 'สินค้า', 'รวม'],
      rows: removing.map(o => [o.no, { v: o.at, f: 'date' }, o.status, o.name || '', o.phone || '', o.how === 'pick' ? 'รับที่ร้าน' : 'ส่งถึงบ้าน', o.store || '', `${o.addr || ''} ${o.zip || ''}`.trim(), o.items.map(i => `${i.name} ${i.label} ×${i.q}`).join(', '), { v: o.total, f: 'money' }]) });
    return xlsx(sheets);
  }
  function buildSheets(l, sel, f, t) {
    const ok = live(l), m = metrics(l), sub = `ช่วง ${f} ถึง ${t} · ดาวน์โหลด ${new Date().toLocaleString('th-TH')}`, out = [];
    const payTh = o => o.pay === 'cod' ? (o.how === 'pick' ? 'จ่ายที่ร้าน' : 'เก็บเงินปลายทาง') : 'พร้อมเพย์', storeTh = id => STORES.find(s => s.id === id)?.th || '';
    if (sel.has('sum')) { const byDay = {}; ok.forEach(o => { const d = new Date(o.at); d.setHours(0, 0, 0, 0); const k = d.getTime(); byDay[k] = byDay[k] || { n: 0, v: 0, u: 0 }; byDay[k].n++; byDay[k].v += o.total; byDay[k].u += o.items.reduce((a, i) => a + i.q, 0); });
      const days = Object.entries(byDay).sort((a, b) => a[0] - b[0]);
      out.push({ name: 'สรุปยอดขาย', title: 'ALLABOUTPET · สรุปยอดขาย', sub, cols: [26, 18, 14, 14, 16], head: ['รายการ / วันที่', 'ยอดขาย', 'ออเดอร์', 'ชิ้น', 'เฉลี่ยต่อบิล'],
        rows: [['ยอดขายสุทธิ', { v: m.rev, f: 'money' }], ['จำนวนออเดอร์', { v: m.n, f: 'int' }], ['เฉลี่ยต่อบิล', { v: Math.round(m.aov), f: 'money' }], ['ลูกค้า', { v: m.cust, f: 'int' }], ['ชิ้นที่ขาย', { v: m.units, f: 'int' }], ['อัตรายกเลิก', { v: m.cancel, f: 'pct' }], [''], ['ยอดรายวัน'],
          ...days.map(([d, x]) => [{ v: +d, f: 'date' }, { v: x.v, f: 'money' }, { v: x.n, f: 'int' }, { v: x.u, f: 'int' }, { v: Math.round(x.v / x.n), f: 'money' }])],
        foot: [{ v: 'รวม', f: 'bold' }, { v: m.rev, f: 'moneyB' }, { v: m.n, f: 'bold' }, { v: m.units, f: 'bold' }, { v: Math.round(m.aov), f: 'moneyB' }] }); }
    if (sel.has('ord')) out.push({ name: 'ออเดอร์', title: 'ออเดอร์', sub, cols: [13, 17, 22, 14, 14, 16, 14, 11, 11, 11, 12, 14, 14, 36], head: ['เลขที่', 'วันเวลา', 'ลูกค้า', 'เบอร์', 'สถานะ', 'ช่องทาง', 'สาขา', 'จ่ายด้วย', 'ชิ้น', 'ยอดสินค้า', 'ส่วนลด', 'ค่าส่ง', 'รวม', 'ที่อยู่ / โค้ด'],
      rows: l.map(o => [o.no, { v: o.at, f: 'date' }, o.name || '', o.phone || o._who || '', ST[statusKey(o)].th, o.how === 'pick' ? 'รับที่ร้าน' : 'ส่งถึงบ้าน', storeTh(o.store), payTh(o), { v: o.items.reduce((a, i) => a + i.q, 0), f: 'int' }, { v: o.sub, f: 'money' }, { v: o.disc || 0, f: 'money' }, { v: o.ship || 0, f: 'money' }, { v: o.total, f: 'money' }, [o.how === 'home' ? `${o.addr || ''} ${o.zip || ''}`.trim() : '', o.code ? 'โค้ด ' + o.code : ''].filter(Boolean).join(' · ')]),
      foot: [{ v: 'รวม (ไม่นับที่ยกเลิก)', f: 'bold' }, '', '', '', '', '', '', '', { v: m.units, f: 'bold' }, { v: ok.reduce((a, o) => a + o.sub, 0), f: 'moneyB' }, { v: ok.reduce((a, o) => a + (o.disc || 0), 0), f: 'moneyB' }, { v: ok.reduce((a, o) => a + (o.ship || 0), 0), f: 'moneyB' }, { v: m.rev, f: 'moneyB' }, ''] });
    if (sel.has('line')) out.push({ name: 'รายการสินค้า', title: 'รายการสินค้าในออเดอร์', sub, cols: [13, 17, 14, 26, 14, 12, 8, 13], head: ['เลขที่', 'วันเวลา', 'แบรนด์', 'สินค้า', 'ขนาด', 'ราคา', 'จำนวน', 'รวม'],
      rows: ok.flatMap(o => o.items.map(i => { const p = byId(i.id); return [o.no, { v: o.at, f: 'date' }, brandOf(p).name, p.th, p.sizes[i.s][0], { v: p.sizes[i.s][1], f: 'money' }, { v: i.q, f: 'int' }, { v: p.sizes[i.s][1] * i.q, f: 'money' }]; })) });
    if (sel.has('prod')) { const pm = {}; ok.forEach(o => o.items.forEach(i => { const k = i.id + ':' + i.s; pm[k] = pm[k] || { i, q: 0, v: 0 }; pm[k].q += i.q; pm[k].v += byId(i.id).sizes[i.s][1] * i.q; }));
      const rows = Object.values(pm).sort((a, b) => b.v - a.v); out.push({ name: 'ยอดตามสินค้า', title: 'ยอดขายตามสินค้า', sub, cols: [14, 28, 14, 10, 14, 12], head: ['แบรนด์', 'สินค้า', 'ขนาด', 'ชิ้น', 'ยอดขาย', 'สัดส่วน'],
        rows: rows.map(r => { const p = byId(r.i.id); return [brandOf(p).name, p.th, p.sizes[r.i.s][0], { v: r.q, f: 'int' }, { v: r.v, f: 'money' }, { v: r.v / (rows.reduce((a, x) => a + x.v, 0) || 1), f: 'pct' }]; }) }); }
    if (sel.has('stk')) { const sk = stock(); out.push({ name: 'สต็อก', title: 'สต็อกคงเหลือ', sub: `ณ ${new Date().toLocaleString('th-TH')}`, cols: [14, 28, 14, 12, 10, 14, 14], head: ['แบรนด์', 'สินค้า', 'ขนาด', 'ราคา', 'คงเหลือ', 'มูลค่า', 'สถานะ'],
      rows: ALL.flatMap(p => p.sizes.map((z, s) => { const q = sk[p.id + ':' + s] ?? 0; return [brandOf(p).name, p.th, z[0], { v: z[1], f: 'money' }, { v: q, f: 'int' }, { v: q * z[1], f: 'money' }, q ? q <= LOW ? 'ใกล้หมด' : 'ปกติ' : 'หมด']; })) }); }
    if (sel.has('lot')) { const lm = lots(); out.push({ name: 'ล็อต', title: 'ล็อต & วันหมดอายุ', sub: `ณ ${new Date().toLocaleString('th-TH')} · เรียงตามวันหมดอายุ`, cols: [14, 28, 14, 14, 10, 14, 14, 10, 16], head: ['แบรนด์', 'สินค้า', 'ขนาด', 'ล็อต', 'จำนวน', 'รับเข้า', 'หมดอายุ', 'เหลือ (วัน)', 'สถานะ'],
      rows: Object.entries(lm).flatMap(([k, l]) => { const [id, si] = k.split(':'), p = byId(id); return p ? l.map(x => ({ p, z: p.sizes[+si], x })) : []; }).sort((a, b) => a.x.exp - b.x.exp).map(({ p, z, x }) => [brandOf(p).name, p.th, z?.[0] || '', x.id, { v: x.q, f: 'int' }, { v: x.at, f: 'date' }, { v: x.exp, f: 'date' }, { v: daysLeft(x.exp), f: 'int' }, { out: 'หมดอายุแล้ว', soon: 'ใกล้หมดอายุ', mid: 'ภายใน 90 วัน', ok: 'ปกติ' }[expState(x.exp)]]) }); }
    if (sel.has('mov')) { const a0 = new Date(f + 'T00:00:00').getTime(), b0 = new Date(t + 'T23:59:59').getTime(), l = moves().filter(m => m.at >= a0 && m.at <= b0);
      out.push({ name: 'ประวัติสต็อก', title: 'ประวัติสต็อกเข้า-ออก', sub, cols: [17, 34, 14, 12, 16, 14, 16], head: ['วันเวลา', 'สินค้า', 'ล็อต', 'จำนวน', 'ประเภท', 'อ้างอิง', 'โดย'],
        rows: l.map(m => [{ v: m.at, f: 'date' }, skuName(m.k), m.lot || '', { v: m.d, f: 'int' }, m.why, m.ref || '', m.by || '']),
        foot: [{ v: 'รวมเข้า / ออก', f: 'bold' }, '', '', { v: l.reduce((a, m) => a + m.d, 0), f: 'bold' }, `+${l.filter(m => m.d > 0).reduce((a, m) => a + m.d, 0)} / ${l.filter(m => m.d < 0).reduce((a, m) => a + m.d, 0)}`, '', ''] }); }
    if (sel.has('cus')) out.push({ name: 'ลูกค้า', title: 'ลูกค้า', sub: 'ยอดซื้อสะสมทั้งหมด (ไม่นับที่ยกเลิก)', cols: [24, 14, 26, 10, 14, 16, 10], head: ['ชื่อ', 'เบอร์', 'อีเมล', 'ออเดอร์', 'ยอดซื้อ', 'ล่าสุด', 'สมาชิก'],
      rows: custList().map(c => [c.name || '', c.ph, c.email || '', { v: c.n, f: 'int' }, { v: c.v, f: 'money' }, c.last ? { v: c.last, f: 'date' } : '', c.member ? 'ใช่' : '']) });
    if (sel.has('pro')) out.push({ name: 'โปรโมชั่น', title: 'การใช้โค้ดโปรโมชั่น', sub, cols: [14, 34, 14, 10, 14, 14], head: ['โค้ด', 'โปรโมชั่น', 'แบรนด์', 'ใช้', 'ส่วนลดรวม', 'ยอดขาย'],
      rows: promoRows(l).map(r => [r.p.code, r.p.th, brandName(r.p.b), { v: r.n, f: 'int' }, { v: r.disc, f: 'money' }, { v: r.v, f: 'money' }]) });
    return out;
  }

  /* new LINE orders show up in the list by themselves */
  const lineT = setInterval(() => { if ((st.tab === 'dash' || st.tab === 'orders' && st.src !== 'line') && !document.hidden && M()) loadLines(); }, 15000);
  if (session()) shell(); else gate();
  return { v: 'admin', setTab(t) { st.tab = t; if (!session()) return gate(); if (!app.querySelector('#adm')) shell(); else view(); },
    destroy() { clearInterval(lineT); document.body.classList.remove('is-admin', 'ro-orders', 'ro-products', 'ro-stock', 'ro-promos'); ro?.disconnect(); closeDrawer(true); closeEditor(true); closeSheet(true); hideTip(); } };
}
