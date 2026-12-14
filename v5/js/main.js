import { calm } from './calm.js';
import { initGL, render, thumb } from './gl.js';
import { fetchPacks } from './packStore.js';
import { fetchBanners, mountBar } from './banners.js';
import { PRODUCTS, byId, baht, SHIP_FREE, SHIP, bitURL, HERO, setCloudPacks, heroColor } from './data.js';
import { fetchHero } from './heroStore.js';
import { foam } from './fx.js';
import { mountHome } from './home.js';
import { mountShop } from './shop.js';
import { mountProduct } from './product.js';
import { mountStores } from './stores.js';
import { mountEvents } from './events.js';
import { fetchEvents, events as eventList } from './eventStore.js';
import { mountPromos } from './promos.js';
import { mountProfile } from './profile.js';
import { mountAuth, me, firstName, initial } from './auth.js';
import { mountCart, mountCheckout, mountDone } from './boxes.js';
import { mountAdmin, staffEgg } from './admin.js';
import { mountDeskPage } from './deskPage.js';
import { shopDoors, basket, basketTarget } from './door.js';
import { sfx, setSound, soundOn } from './sfx.js';
import { mountSpinPage } from './spinPage.js';
import { lite, setLite } from './perf.js';

export const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const TOUCH = matchMedia('(pointer: coarse)').matches;
/* rush mode: for customers in a hurry. No door, no intro, pages switch with a quick fade, packing and cancelling finish at once */
let FAST = (() => { try { return localStorage.getItem('aap-fast') === '1'; } catch { return false; } })();
export const fast = () => FAST;
/* tap-to-skip: while a scene plays, any tap or key finishes it. Scenes register a skipper here */
let skipper = null;
export const onSkip = f => { skipper = f; return () => { if (skipper === f) skipper = null; }; };
addEventListener('pointerdown', () => { const f = skipper; if (f) { skipper = null; f(); } }, { capture: true });
addEventListener('keydown', e => { if (e.key === 'Tab' || e.key === 'Shift') return; const f = skipper; if (f) { skipper = null; f(); } }, { capture: true });
const $ = s => document.querySelector(s);
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export function bezier(x1, y1, x2, y2) { // cubic-bezier solver
  const A = (a, b) => 1 - 3 * b + 3 * a, B = (a, b) => 3 * b - 6 * a, C = a => 3 * a;
  const calc = (t, a, b) => ((A(a, b) * t + B(a, b)) * t + C(a)) * t;
  const slope = (t, a, b) => 3 * A(a, b) * t * t + 2 * B(a, b) * t + C(a);
  return x => { if (x <= 0) return 0; if (x >= 1) return 1; let t = x; for (let i = 0; i < 8; i++) { const s = slope(t, x1, x2); if (!s) break; t -= (calc(t, x1, x2) - x) / s; } return calc(t, y1, y2); };
}
export function setFlav(c) { document.documentElement.style.setProperty('--flav', calm(c)); }

/* ---------- smooth scroll ---------- */
export let lenis = null;
if (!RM && !TOUCH && !lite() && window.Lenis) { lenis = new Lenis({ duration: 1.2, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true }); lenis.stop(); }
export const scrollY_ = () => lenis ? lenis.scroll : scrollY;
export function scrollTo(y, opt = {}) { if (lenis) lenis.scrollTo(y, { duration: 1.4, ...opt }); else scrollTo_(y, opt.immediate); }
function scrollTo_(y, imm) { window.scrollTo({ top: y, behavior: imm || RM ? 'instant' : 'smooth' }); }

/* ---------- cart ---------- */
let cart = [];
try { cart = JSON.parse(localStorage.getItem('aap-cart') || '[]').filter(i => byId(i.id)); } catch { cart = []; }
const save = () => { try { localStorage.setItem('aap-cart', JSON.stringify(cart)); } catch {} };
export const lineP = i => byId(i.id).sizes[i.s][1] * i.q;
export const cartItems = () => cart;
export function setQty(k, d) { const i = cart[k]; if (!i) return; i.q = Math.min(99, i.q + d); sfx(d > 0 ? 'pop' : i.q < 1 ? 'remove' : 'popDown'); if (i.q < 1) cart.splice(k, 1); save(); drawCart(); }
export function removeLine(k) { sfx('remove'); cart.splice(k, 1); save(); drawCart(); }
export function clearCart() { if (cart.length) sfx('empty'); cart = []; save(); drawCart(); }
export const subtotal = () => cart.reduce((a, i) => a + lineP(i), 0);
export const cartCount = () => cart.reduce((a, i) => a + i.q, 0);
const listeners = new Set(); export const onCart = f => (listeners.add(f), () => listeners.delete(f));
export function addToCart(id, s = 0, q = 1, fromEl) {
  if (!byId(id) || byId(id).hidden) { toast('สินค้านี้ปิดการขายชั่วคราว'); return; }
  const f = cart.find(i => i.id === id && i.s === s); if (f) f.q = Math.min(99, f.q + q); else cart.push({ id, s, q });
  save(); const p = byId(id), fly = fromEl && !RM; sfx(fly ? 'pick' : 'pop');
  const done = () => { if (fly) sfx('land'); drawCart(); const b = $('#cartBtn'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); };
  if (fromEl && !RM) flyTo(fromEl, thumb(id), done); else done();
  toast(`ใส่ตะกร้าแล้ว: ${p.th} ${p.sizes[s][0]} × ${q}`);
}
function flyTo(el, src, cb) {
  const a = el.getBoundingClientRect(), b = (basketTarget() || $('#cartBtn')).getBoundingClientRect();
  const img = new Image(); img.src = src; img.className = 'fly'; img.alt = ''; document.body.appendChild(img);
  const w = 80, x0 = a.left + a.width / 2 - w / 2, y0 = a.top + a.height / 2 - w * .6;
  const dx = b.left + b.width / 2 - w / 2 - x0, dy = b.top + b.height / 2 - w * .6 - y0;
  img.style.left = x0 + 'px'; img.style.top = y0 + 'px';
  img.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * .4}px,${dy * .4 - Math.min(160, Math.abs(dy) * .35 + 60)}px) scale(.8) rotate(-10deg)`, opacity: 1, offset: .45 },
    { transform: `translate(${dx}px,${dy}px) scale(.3) rotate(-18deg)`, opacity: .2 }], { duration: 850, easing: 'cubic-bezier(.5,0,.2,1)' }).onfinish = () => { img.remove(); cb(); };
}
export function drawCart() {
  $('#cartN').textContent = cartCount();
  listeners.forEach(f => f());
}
$('#cartBtn').onclick = () => { location.hash = 'cart'; };

let tt; export function toast(m) { sfx('toast'); const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2200); }

/* ---------- footer: arched paper, rolling links, arc wordmark, throwable stickers ---------- */
function footer() {
  const roll = w => [...w].map(c => `<span>${c === ' ' ? '&nbsp;' : c}</span>`).join('');
  $('#foot').innerHTML = `<div class="ft">
    <div class="ft__top">
      <ul class="ft__links">
        <li><a href="#shop" aria-label="ร้านค้า">${roll('SHOP')}</a></li>
        <li><a href="#shop-dog" aria-label="อาหารหมา">${roll('DOGS')}</a></li>
        <li><a href="#shop-cat" aria-label="อาหารแมว">${roll('CATS')}</a></li>
        <li><a href="#home" aria-label="หน้าแรก">${roll('HOME')}</a></li>
      </ul>
      <div class="ft__side">
        <img class="ft__crest" src="img/crest.svg" alt="ตรา All About Pet" width="150" height="150" loading="lazy">
        <h3>อาหารที่อ่านฉลากแล้วเข้าใจ</h3>
        <p>ALLABOUTPET อบอาหารหมาแมวแบบช้า เนื้อแท้มาก่อนเสมอ ส่งทั่วไทย ส่งฟรีเมื่อช้อปครบ ${baht(SHIP_FREE)}</p>
        <p>แชตกับเราได้ทุกวัน 9:00–21:00<br>LINE @allaboutpet</p>
        <div class="ft__soc"><a href="https://www.instagram.com/" rel="noopener">Instagram</a><a href="https://www.tiktok.com/" rel="noopener">TikTok</a><a href="https://www.facebook.com/" rel="noopener">Facebook</a></div>
      </div>
    </div>
    <div class="ft__play" id="play">
      <svg class="ft__arc" viewBox="0 0 1400 520" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><path id="arcP" d="M40 560 Q700 150 1360 560" fill="none"/><text text-anchor="middle"><textPath href="#arcP" startOffset="50%">ALLABOUTPET</textPath></text></svg>
      <span class="ft__hint">ลากแล้วโยนสติกเกอร์ได้</span>
    </div>
    <div class="ft__bot"><span>© 2026 ALLABOUTPET · ร้านตัวอย่าง สินค้าและราคาเป็นข้อมูลสมมุติ</span><span>ทำในกรุงเทพฯ ด้วยใจรักหมาแมว</span></div>
  </div>`;
  balls($('#play'));
}
function balls(box) {
  const kinds = ['drum', 'fish', 'bone', 'pumpkin', 'pea', 'berry', 'kibble', 'leaf'], cols = PRODUCTS.map(p => p.color);
  let W = box.clientWidth, H = box.clientHeight;
  const B = kinds.map((k, i) => { const r = (W < 600 ? 34 : 56) + (i % 3) * 8, el = document.createElement('div'); el.className = 'ball';
    el.style.cssText = `width:${2 * r}px;height:${2 * r}px;background:${cols[i % cols.length]}`; el.innerHTML = `<img src="${bitURL(k)}" alt="">`; box.appendChild(el);
    return { el, r, x: W * (.1 + .8 * Math.random()), y: -Math.random() * 300 - r, vx: (Math.random() - .5) * 4, vy: 0, a: 0, va: 0 }; });
  let drag = null, last = 0, active = false;
  new IntersectionObserver(([e]) => { active = e.isIntersecting; }).observe(box);
  addEventListener('resize', () => { W = box.clientWidth; H = box.clientHeight; });
  B.forEach(b => b.el.addEventListener('pointerdown', e => { drag = { b, ox: e.clientX, oy: e.clientY, px: b.x, py: b.y, t: performance.now() }; b.el.setPointerCapture(e.pointerId); }));
  box.addEventListener('pointermove', e => { if (!drag) return; const b = drag.b, nx = drag.px + e.clientX - drag.ox, ny = drag.py + e.clientY - drag.oy; b.vx = nx - b.x; b.vy = ny - b.y; b.x = nx; b.y = ny; });
  const up = () => { drag = null; }; box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  (function step(t) {
    requestAnimationFrame(step); if (!active) return;
    for (const b of B) {
      if (drag?.b !== b) { b.vy += .5; b.x += b.vx; b.y += b.vy; b.vx *= .995; }
      if (b.y > H - b.r) { if (b.vy > 5) sfx('boing', { v: b.vy }); b.y = H - b.r; b.vy *= -.45; b.vx *= .92; }
      if (b.x < b.r) { b.x = b.r; b.vx *= -.6; } if (b.x > W - b.r) { b.x = W - b.r; b.vx *= -.6; }
      b.a += b.vx / b.r;
    }
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
      const a = B[i], c = B[j], dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy) || 1, m = a.r + c.r;
      if (d < m) { const o = (m - d) / 2, nx = dx / d, ny = dy / d; a.x -= nx * o; a.y -= ny * o; c.x += nx * o; c.y += ny * o;
        const rv = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny; if (rv < 0) { const k = rv * .8; a.vx += nx * k; a.vy += ny * k; c.vx -= nx * k; c.vy -= ny * k; } }
    }
    for (const b of B) b.el.style.transform = `translate(${b.x - b.r}px,${b.y - b.r}px) rotate(${b.a}rad)`;
  })();
}

/* ---------- nav: sliding indicator + full-screen menu ---------- */
const nav = $('#nav'), ind = $('#navInd');
function moveInd(el) { if (!el) { nav.classList.add('no-ind'); return; } nav.classList.remove('no-ind'); ind.style.width = el.offsetWidth + 'px'; ind.style.transform = `translateX(${el.offsetLeft}px)`; }
const activeNav = () => nav.querySelector('a.on');
function markNav(key) { document.querySelectorAll('.nav a').forEach(a => a.classList.toggle('on', a.dataset.r === key || (a.dataset.r === 'shop' && key.startsWith('shop-')))); document.querySelectorAll('.mnu__list a').forEach(a => a.classList.toggle('on', a.dataset.r === key || (a.dataset.r === 'shop' && key.startsWith('shop-')))); moveInd(activeNav()); }
nav.querySelectorAll('a').forEach(a => { a.addEventListener('pointerenter', () => moveInd(a)); a.addEventListener('focus', () => moveInd(a)); });
nav.addEventListener('pointerleave', () => moveInd(activeNav())); nav.addEventListener('focusout', () => moveInd(activeNav()));
addEventListener('resize', () => moveInd(activeNav()));
const MENU = [['home', 'HOME', 'หน้าแรก', null, 'lamb'], ['shop', 'SHOP', 'หมา แมว ขนม ครบในนี้', p => true, 'salmon'], ['promos', 'PROMOS', 'โปรโมชั่นทุกแบรนด์', 11, 'beef'], ['stores', 'STORES', 'สาขาและแผนที่', 4, 'duck'], ['events', 'EVENTS', 'กิจกรรมที่เราเคยจัด', 'ev', 'tuna']];
function buildMenu() {
  $('#mnuList').innerHTML = MENU.map(([r, w, th, f, pk]) => `<li><a href="#${r}" data-r="${r}" data-pk="${pk}">${typeof f === 'number' ? `<span class="mnu__n" aria-label="${f} ${r === 'promos' ? 'โปร' : 'สาขา'}">${f}</span>` : f === 'ev' ? `<span class="mnu__n" aria-label="${eventList().length} กิจกรรม">${eventList().length}</span>` : f ? `<span class="mnu__n" aria-label="${PRODUCTS.filter(f).length} รายการ">${PRODUCTS.filter(f).length}</span>` : '<span class="mnu__n" aria-hidden="true">↖</span>'}<span class="mnu__w" aria-label="${w}">${[...w].map((c, k) => `<i style="--k:${k};transition-delay:${RM ? 0 : 250 + k * 30}ms">${c}</i>`).join('')}</span><span class="mnu__th">${th}</span></a></li>`).join('');
  $('#mnuTop').innerHTML = ['chicken', 'tuna', 'jerky'].map(id => { const p = byId(id); return `<a class="mtop" href="#p-${id}" style="--c:${p.color}"><img src="${thumb(id)}" alt=""><div><b>${p.en}</b><span>${p.th} · เริ่ม ${baht(p.sizes[0][1])}</span></div></a>`; }).join('');
  // a menu link that changes the page keeps the menu up; the page cover grows over it and the menu closes underneath
  $('#mnu').addEventListener('click', e => { const a = e.target.closest('a'); if (!a) return; if (a.getAttribute('href') !== location.hash && !RM) menuLater = true; else openMenu(false); });
}
let menuOpen = false, menuLater = false;
function closeMenuNow() { menuLater = false; if (!menuOpen) return; const m = $('#mnu'); m.classList.add('now'); openMenu(false); requestAnimationFrame(() => requestAnimationFrame(() => m.classList.remove('now'))); }
function openMenu(o) {
  if (o === menuOpen) return; menuOpen = o; if (o) drawAcct();
  const b = $('#menuBtn'), r = b.getBoundingClientRect(), m = $('#mnu');
  if (!m.classList.contains('now')) sfx(o ? 'menuOpen' : 'menuClose');
  m.style.setProperty('--mx', r.left + r.width / 2 + 'px'); m.style.setProperty('--my', r.top + r.height / 2 + 'px');
  document.body.classList.toggle('menu-open', o); b.setAttribute('aria-expanded', o); m.setAttribute('aria-hidden', !o);
  b.setAttribute('aria-label', o ? 'ปิดเมนู' : 'เปิดเมนู');
  if (o) { lenis?.stop(); document.body.style.overflow = 'hidden'; setTimeout(() => m.querySelector('a')?.focus({ preventScroll: true }), 300); }
  else { lenis?.start(); document.body.style.overflow = ''; }
}
$('#menuBtn').onclick = () => openMenu(!menuOpen);
addEventListener('keydown', e => {
  if (!menuOpen) return;
  if (e.key === 'Escape') { openMenu(false); $('#menuBtn').focus(); }
  if (e.key === 'Tab') { const f = [$('#menuBtn'), ...$('#mnu').querySelectorAll('a')], i = f.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } }
});

/* ---------- router + page wipe ---------- */
let cur = null, first = true, transit = false; // transit: the old page is frozen under the cover, so the cover animates on a free main thread
function routeOf(h) { h = (h || '').replace('#', ''); if (h === 'admin' || h.startsWith('admin-')) return { v: 'admin', tab: h.slice(6) || 'dash' }; if (h === 'login' || h === 'signup') return { v: 'auth', m: h }; if (h === 'stores') return { v: 'stores' }; if (h === 'events') return { v: 'events' }; if (h === '1212') return { v: 'spin' }; if (h === 'desk') return { v: 'desk' }; if (h === 'promos') return { v: 'promos' }; if (h === 'profile') return { v: 'profile' }; if (h === 'cart') return { v: 'cart' }; if (h === 'checkout') return { v: 'checkout' }; if (h.startsWith('order-')) return { v: 'done', no: h.slice(6) }; if (h.startsWith('brand-')) return { v: 'shop', f: 'all', b: h.slice(6) }; if (h.startsWith('p-') && byId(h.slice(2))) return { v: 'product', id: h.slice(2) }; if (h.startsWith('shop')) return { v: 'shop', f: h.split('-')[1] || 'all' }; return { v: 'home' }; }
function colorOf(r) { return r.v === 'spin' ? '#BDAAE6' : r.v === 'admin' || r.v === 'desk' ? '#F1CD7E' : r.v === 'cart' || r.v === 'checkout' || r.v === 'done' ? '#F1CD7E' : r.v === 'profile' ? '#F1CD7E' : r.v === 'promos' ? '#F1CD7E' : r.v === 'stores' ? '#F1CD7E' : r.v === 'events' ? '#E9B4CA' : r.v === 'auth' ? '#F1CD7E' : r.v === 'product' ? byId(r.id).color : r.v === 'shop' ? (r.f === 'cat' ? '#90C0DF' : r.f === 'dog' ? '#F1CD7E' : r.f === 'treat' ? '#E9B4CA' : '#ABDC93') : heroColor(HERO[1 % HERO.length]); }
/* wait until the browser has drawn two frames of the newly mounted page (layout, images, first paint happen under the cover) */
export const decoded = (root, n = 14, ms = 400) => { const imgs = [...root.querySelectorAll('img')].slice(0, n).map(i => i.decode ? i.decode().catch(() => {}) : 0);
  return Promise.race([Promise.all(imgs), new Promise(r => setTimeout(r, ms))]); };
export const settle = () => decoded($('#app')).then(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 0)))));
/* page change: two solid panels (black, then the new page's colour with the logo) rise from the bottom and cover the screen,
   the new page mounts and paints underneath, then the panels carry on upward and the new page settles up into place.
   Everything that moves is transform-only, so the compositor runs it even while the main thread is busy mounting. */
/* rush mode page change: new page mounts, then fades up in 160 ms */
async function quick(color, mid) { await mid(); if (RM || first) return; sfx('tap'); $('#app').animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 160, easing: 'ease-out' }); }
/* page wipe: the first few play in full (with a "tap to skip" hint), after that a quicker version so browsing never drags */
let wipes = 0;
async function wipe(color, mid) {
  if (RM || first) return mid();
  const full = wipes++ < 3, K = full ? 1 : .55;
  const w = $('#wipe'); w.innerHTML = `<i class="wp wp--k"></i><i class="wp" style="background:${color}"><img src="img/mark.svg" alt=""></i>${full ? '<p class="pk__skip wp__skip">แตะเพื่อข้าม</p>' : ''}`;
  const [k, c] = w.children, IN = 'cubic-bezier(.7,0,.25,1)', OUT = 'cubic-bezier(.65,0,.3,1)';
  let skip = false; const fin = () => { skip = true; w.getAnimations({ subtree: true }).forEach(a => a.finish()); $('#app').getAnimations().forEach(a => a.finish()); }, off = onSkip(fin);
  sfx('cover');
  k.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 420 * K, easing: IN, fill: 'forwards' });
  await c.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 420 * K, delay: 70 * K, easing: IN, fill: 'forwards' }).finished;
  await mid(); await settle(); // the new page lays out, decodes its first images and paints while covered
  const app = $('#app'); sfx('reveal');
  app.animate([{ transform: 'translateY(60px)' }, { transform: 'none' }], { duration: 620 * K, easing: 'cubic-bezier(.2,.7,.2,1)' });
  k.animate([{ transform: 'none' }, { transform: 'translateY(-100%)' }], { duration: 460 * K, easing: OUT, fill: 'forwards' });
  const last = c.animate([{ transform: 'none' }, { transform: 'translateY(-100%)' }], { duration: 460 * K, easing: OUT, fill: 'forwards' }); if (skip) fin();
  await last.finished; off(); w.innerHTML = '';
}
async function go() {
  const r = routeOf(location.hash);
  if (cur && cur.key === JSON.stringify(r)) { if (menuLater) { menuLater = false; openMenu(false); } return; }
  if (cur?.v === 'admin' && r.v === 'admin') { cur.setTab(r.tab); cur.key = JSON.stringify(r); return; }
  if (cur?.v === 'auth' && r.v === 'auth') { cur.setMode(r.m); cur.key = JSON.stringify(r); return; }
  if (cur?.v === 'shop' && r.v === 'shop') { // filter change: update in place, no page wipe
    if (menuLater) { menuLater = false; openMenu(false); }
    const k = r.f === 'all' ? 'shop' : 'shop-' + r.f; markNav(k);
    setFlav(colorOf(r)); cur.setFilter(r.f, r.b); cur.key = JSON.stringify(r); return;
  }
  const key = r.v === 'shop' ? (r.f === 'all' ? 'shop' : 'shop-' + r.f) : r.v;
  markNav(key);
  if (cur?.leave) { try { await cur.leave(r); } catch {} }
  // walking into the shop from any other page goes through the shop doors
  // the shop door plays once per visit; after that (and always in rush mode) pages wipe or fade
  let door = false; if (r.v === 'shop' && !first && !FAST) { try { door = !sessionStorage.getItem('aap-door'); sessionStorage.setItem('aap-door', '1'); } catch {} }
  const run = cur?.noWipe?.(r) ? (c, mid) => mid() : door ? shopDoors : FAST ? quick : wipe;
  if (r.v !== 'shop' && r.v !== 'product') basket(false);
  transit = !first;
  await run(colorOf(r), async () => {
    closeMenuNow(); cur?.destroy?.(); window.scrollTo(0, 0); lenis?.scrollTo(0, { immediate: true });
    const app = $('#app'); app.innerHTML = ''; document.body.classList.remove('spd-big'); document.querySelectorAll('.spd__sheet,.spq,.spw').forEach(x => x.remove());
    setFlav(colorOf(r));
    cur = r.v === 'admin' ? mountAdmin(app, r.tab) : r.v === 'desk' ? mountDeskPage(app) : r.v === 'spin' ? mountSpinPage(app) : r.v === 'cart' ? mountCart(app) : r.v === 'checkout' ? mountCheckout(app) : r.v === 'done' ? mountDone(app, r.no) : r.v === 'profile' ? mountProfile(app) : r.v === 'promos' ? mountPromos(app) : r.v === 'stores' ? mountStores(app) : r.v === 'events' ? mountEvents(app) : r.v === 'auth' ? mountAuth(app, r.m) : r.v === 'product' ? mountProduct(app, r.id) : r.v === 'shop' ? mountShop(app, r.f, r.b) : mountHome(app, first && !RM);
    if (!first) cur.enter?.();
    basket(r.v === 'shop' || r.v === 'product');
    cur.key = JSON.stringify(r);
    document.title = r.v === 'admin' ? 'หลังร้าน | ALLABOUTPET' : r.v === 'desk' ? 'วงล้อ 12.12 พนักงาน | ALLABOUTPET' : r.v === 'spin' ? '12.12 Spin & Win | ALLABOUTPET' : r.v === 'cart' ? 'ตะกร้าของฉัน | ALLABOUTPET' : r.v === 'checkout' ? 'ชำระเงิน | ALLABOUTPET' : r.v === 'done' ? 'สั่งซื้อสำเร็จ | ALLABOUTPET' : r.v === 'profile' ? 'โปรไฟล์ของฉัน | ALLABOUTPET' : r.v === 'promos' ? 'โปรโมชั่น | ALLABOUTPET' : r.v === 'stores' ? 'สาขาของเรา | ALLABOUTPET' : r.v === 'events' ? 'กิจกรรมของเรา | ALLABOUTPET' : r.v === 'auth' ? (me() ? 'บัญชีของฉัน' : r.m === 'login' ? 'เข้าสู่ระบบ' : 'สมัครสมาชิก') + ' | ALLABOUTPET' : r.v === 'product' ? `${byId(r.id).th} | ALLABOUTPET` : r.v === 'shop' ? 'ร้านค้า | ALLABOUTPET' : 'ALLABOUTPET อาหารสัตว์อบช้า';
    if (!first) $('#app').focus({ preventScroll: true });
    transit = false;
  });
  transit = false;
  first = false;
}

/* ---------- account button (header + menu) ---------- */
function drawAcct() {
  const u = me(), b = $('#acctBtn'), i = $('#acctI'), m = $('#mnuAcct'); b.href = m.href = u ? '#profile' : '#login';
  b.classList.toggle('in', !!u); i.textContent = u ? initial(u.name) : '';
  b.setAttribute('aria-label', u ? `บัญชีของ คุณ${firstName(u.name)}` : 'เข้าสู่ระบบ หรือ สมัครสมาชิก');
  // signed in: the customer's photo (from the profile page) is taped onto the card; it flies in each time the menu opens
  let ph = ''; if (u) { try { ph = localStorage.getItem('aap-ava-' + (u.id || u.phone)) || ''; } catch {} }
  m.classList.toggle('has-ph', !!u);
  m.innerHTML = u ? `<b>บัญชีของฉัน</b><span>คุณ${esc(firstName(u.name))}</span><span class="mnu__ph" aria-hidden="true">${ph ? `<img src="${ph}" alt="">` : `<em>${esc(initial(u.name))}</em>`}<i class="mnu__pht"></i></span>` : '<b>เข้าสู่ระบบ</b><span>หรือสมัครสมาชิก กรอกแค่ 4 ช่อง</span>';
}
let wasIn = !!me();
addEventListener('aap-auth', () => { const u = !!me(); if (u !== wasIn) sfx(u ? 'chime' : 'bye'); wasIn = u; drawAcct(); });
/* rush mode on/off */
{ const b = $('#fastBtn'), paint = () => { b.classList.toggle('on', FAST); b.setAttribute('aria-checked', FAST); }; paint();
  b.onclick = () => { FAST = !FAST; try { localStorage.setItem('aap-fast', FAST ? '1' : '0'); } catch {} paint(); document.documentElement.classList.toggle('fast', FAST);
    toast(FAST ? 'โหมดรีบเปิดแล้ว: ข้ามฉากทั้งหมด เปลี่ยนหน้าทันที' : 'ปิดโหมดรีบแล้ว: กลับมาดูฉากเต็ม'); };
  document.documentElement.classList.toggle('fast', FAST); }
/* smooth mode switch (js/perf.js): on by itself for weaker machines, the person can override it */
{ const b = $('#liteBtn'), paint = () => { b.classList.toggle('on', lite()); b.setAttribute('aria-checked', lite()); }; paint();
  addEventListener('aap-lite', () => { paint(); if (lite()) { lenis?.destroy(); lenis = null; } });
  b.onclick = () => { setLite(!lite()); paint(); if (!lite() && !lenis && !RM && !TOUCH && window.Lenis) toast('ปิดโหมดลื่นแล้ว: รีเฟรชหน้าเพื่อให้เอฟเฟกต์เต็มกลับมาครบ');
    else toast(lite() ? 'โหมดลื่นเปิดแล้ว: ลดเอฟเฟกต์หนัก เครื่องไม่กระตุก' : 'ปิดโหมดลื่นแล้ว: เอฟเฟกต์เต็ม'); }; }
/* sound on/off */
{ const b = $('#sndBtn'); b.classList.toggle('off', !soundOn()); b.setAttribute('aria-pressed', soundOn()); b.setAttribute('aria-label', soundOn() ? 'ปิดเสียงเว็บ' : 'เปิดเสียงเว็บ'); b.onclick = () => setSound(!soundOn()); }

/* ---------- header hide on scroll down ---------- */
let lastY = 0;
function header() { const y = scrollY_(); document.documentElement.classList.toggle('bar-gone', y > 40); $('#hd').classList.toggle('up', y > lastY + 2 && y > 200); if (y < lastY - 2) $('#hd').classList.remove('up'); lastY = y; }

/* ---------- boot ---------- */
let prev = performance.now();
function loop(t) {
  requestAnimationFrame(loop); const dt = Math.min(50, t - prev); prev = t;
  lenis?.raf(t); header(); if (!transit) { cur?.frame?.(t, dt); render(); }
}
export function unlock() { document.body.classList.remove('locked'); lenis?.start(); $('#hd').classList.add('in'); }

/* ---------- loader: rainbow letters + ring %, then foam dissolve ---------- */
const intro = $('#intro'), t0 = performance.now();
let letterEnd = 0;
function letters() {
  const word = intro.querySelector('.intro__word');
  word.querySelectorAll('span').forEach(s => s.innerHTML = [...s.textContent].map(c => `<i>${c}</i>`).join(''));
  const cols = HERO.map(heroColor).concat('#000'), ls = [...word.querySelectorAll('i')];
  if (RM) { ls.forEach(l => { l.style.color = '#000'; l.style.transform = 'none'; }); return; }
  ls.forEach((l, i) => {
    l.animate([{ transform: 'translateY(110%) scaleY(.4)' }, { transform: 'translateY(-8%) scaleY(1.15)', offset: .6 }, { transform: 'none' }], { duration: 700, delay: 300 + i * 70, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'forwards' });
    cols.forEach((c, k) => setTimeout(() => l.style.color = c, 300 + i * 70 + k * 70));
  });
  letterEnd = 300 + ls.length * 70 + 900;
}
let leaving = false;
async function leave(color, enter) {
  if (leaving || !intro.isConnected) return; leaving = true;
  const fin = () => { intro.remove(); unlock(); enter?.(); };
  if (RM) return fin();
  const ld = $('#ld'); await ld.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.96)' }], { duration: 320, fill: 'forwards' }).finished;
  intro.style.background = 'transparent'; intro.querySelector('.intro__skip').remove();
  setTimeout(() => enter && (enter(), enter = null), 250);
  foam($('#foam'), color, 1600, () => { intro.remove(); unlock(); enter?.(); });
}
(async () => {
  intro.style.background = `color-mix(in oklab, ${colorOf(routeOf(location.hash))} 56%, #F4ECDD)`;
  letters(); staffEgg();
  const skipIntro = () => { if (!intro.isConnected || leaving) return; leaving = true; intro.remove(); unlock(); cur?.enter?.(); };
  intro.querySelector('.intro__skip').onclick = skipIntro; intro.addEventListener('pointerdown', skipIntro); // tap anywhere skips
  try { const [packs] = await Promise.all([fetchPacks(), fetchBanners(), fetchHero(), fetchEvents()]); setCloudPacks(packs); } catch (e) { console.error(e); } // before initGL, so their photos load with the fonts
  mountBar();
  try { await initGL(); } catch (e) { console.error(e); }
  window.__p = 80;
  footer(); drawCart(); buildMenu(); drawAcct();
  addEventListener('hashchange', go);
  await go();
  if (!intro.isConnected) cur?.enter?.(); // intro was skipped before the page existed
  requestAnimationFrame(loop);
  window.__p = 100;
  // render every pack thumbnail in idle time, one per idle slot, so no page has to make them during a transition
  { const q = PRODUCTS.flatMap(p => [[p.id, false], [p.id, true]]), idle = window.requestIdleCallback || (f => setTimeout(() => f({ timeRemaining: () => 10 }), 60));
    const step = () => { const n = q.shift(); if (!n) return; try { thumb(n[0], n[1]); } catch {} idle(step, { timeout: 800 }); }; setTimeout(() => idle(step), 1500); }
  const wait = Math.max(500, letterEnd - (performance.now() - t0));
  if (FAST) skipIntro(); else setTimeout(() => leave(colorOf(routeOf(location.hash)), cur?.enter), RM ? 0 : wait);
})();
