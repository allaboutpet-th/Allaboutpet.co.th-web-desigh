/* ---------- banners: a one-line promo strip (bar) + campaign banners on the home page and the shop ----------
   With Supabase (supabase/migrations/…_banners.sql) every device reads table shop_banner and a manager PIN saves.
   Without it (or before the SQL is run) banners live in this browser, starting from the examples below.
   A banner shows either an uploaded picture or up to 3 of our own 3D packs, so it follows the real pack photos. */
import { calm } from './calm.js';
import { cloud, rpc, token } from './spinStore.js';
import { upload } from './packStore.js';
import { readPublic, toOrigin } from './cdn.js';
import { byId, SHIP_FREE } from './data.js';
import { thumb } from './gl.js';
import { starburst } from './fx.js';

export const SLOTS = {
  bar: { th: 'แถบประกาศบนสุด', d: 'ข้อความสั้น 1 บรรทัด เหนือเมนูทุกหน้า มีหลายอันจะสลับกันเอง' },
  home: { th: 'แบนเนอร์หน้าหลัก', d: 'การ์ดใหญ่ต่อจากส่วน "ได้เวลากินแล้ว" มีหลายอันจะเลื่อนดูได้' },
  shop: { th: 'แบนเนอร์หน้าร้านค้า', d: 'การ์ดบนสุดของหน้าร้านค้า ก่อน "เลือกตามแบรนด์"' },
};
export const LINKS = [['#promos', 'หน้าโปรโมชั่น'], ['#shop', 'ร้านค้า (ทั้งหมด)'], ['#shop-dog', 'ร้านค้า: น้องหมา'], ['#shop-cat', 'ร้านค้า: น้องแมว'], ['#shop-treat', 'ร้านค้า: ขนม'], ['#stores', 'สาขา'], ['#signup', 'สมัครสมาชิก']];
export const SWATCH = ['#E9B4CA', '#F1CD7E', '#FFD6E7', '#FFE38A', '#DF9A90', '#BDAAE6', '#90C0DF', '#14112A'];
export const LAYOUTS = { image: 'รูปแบนเนอร์จากกราฟิก (เต็มใบ)', card: 'ให้เว็บจัดให้: ข้อความ + ถุง 3D' };

const z = n => String(n).padStart(2, '0');
export const today = (d = new Date()) => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;

const SEED = [
  { id: 'bar-ship', slot: 'bar', title: `ส่งฟรีเมื่อซื้อครบ ฿${SHIP_FREE.toLocaleString()} ทุกออเดอร์`, cta: 'ช้อปเลย', href: '#shop', color: '#E9B4CA', active: true, sort: 0, packs: [] },
  { id: 'bar-1212', slot: 'bar', title: '12.12 ซื้อที่สาขาครบ ฿1,212 รับสิทธิ์หมุนวงล้อ ลุ้นแต้มและของรางวัล', cta: 'ดูสาขา', href: '#stores', color: '#F1CD7E', active: true, ends: '2026-12-12', sort: 1, packs: [] },
  { id: 'home-1212', slot: 'home', layout: 'card', tag: '12.12', title: '12.12 SPIN & WIN', sub: 'ซื้อที่สาขาครบ ฿1,212 พนักงานหมุนวงล้อให้ ลุ้นแต้ม LINE และของรางวัลทุกบิล', cta: 'ดูสาขาใกล้คุณ', href: '#stores', color: '#F1CD7E', active: true, ends: '2026-12-12', sort: 0, packs: ['chicken', 'salmon', 'tuna'] },
  { id: 'home-promo', slot: 'home', layout: 'card', tag: 'SALE', title: 'ลดสูงสุด 25%', sub: 'รวมโค้ดส่วนลดทุกแบรนด์ กดรับแล้วใช้ตอนชำระเงิน', cta: 'ดูโปรทั้งหมด', href: '#promos', color: '#E9B4CA', active: true, sort: 1, packs: ['senior', 'duck', 'bonito'] },
  { id: 'home-new', slot: 'home', layout: 'card', tag: 'NEW', title: 'สมาชิกใหม่ลด ฿100', sub: 'สมัครฟรี รับคูปองออเดอร์แรก และเก็บแต้มทุกครั้งที่ซื้อ', cta: 'สมัครสมาชิก', href: '#signup', color: '#FFE38A', active: true, sort: 2, packs: ['puppy', 'lamb'] },
  { id: 'shop-treat', slot: 'shop', layout: 'card', tag: 'TREATS', title: 'ขนมอบช้า ส่วนผสมเดียว', sub: 'หักแบ่งง่าย ไม่เติมเกลือ ใช้ฝึกหรือให้เป็นรางวัล', cta: 'ดูขนมทั้งหมด', href: '#shop-treat', color: '#FFD6E7', active: true, sort: 0, packs: ['jerky', 'crisps', 'dental'] },
];

const LK = 'aap-banners';
let LIST = null, READY = false; // READY = the shop_banner table answered
export const bannerCloud = () => cloud && READY;
const local = () => { try { const v = JSON.parse(localStorage.getItem(LK)); if (Array.isArray(v)) return v; } catch {} return null; };
const keepLocal = l => { try { localStorage.setItem(LK, JSON.stringify(l)); } catch (e) { throw new Error('เครื่องนี้เก็บข้อมูลไม่ได้ (พื้นที่เต็ม) ลองลดขนาดรูป'); } };

export async function fetchBanners(ms = 3500) {
  if (!cloud) return;
  const rows = await readPublic('banners', 'shop_banner?select=*&order=slot,sort,id', ms);
  if (Array.isArray(rows)) { LIST = rows.map(fromRow); READY = true; }
}
const fromRow = r => ({ id: r.id, slot: r.slot, title: r.title, sub: r.sub || '', cta: r.cta || '', href: r.href || '', img: r.img || '', imgM: r.img_m || '', tag: r.tag || '', layout: r.layout || 'card', packs: r.packs || [], color: r.color || '', active: r.active, starts: r.starts || '', ends: r.ends || '', sort: r.sort || 0, by: r.updated_by, at: r.updated_at });

export const allBanners = () => (bannerCloud() ? LIST : local() ?? SEED).slice().sort((a, b) => a.slot.localeCompare(b.slot) || a.sort - b.sort || a.id.localeCompare(b.id));
export const isLive = (b, d = today()) => b.active && (!b.starts || b.starts <= d) && (!b.ends || d <= b.ends);
export const liveFor = slot => allBanners().filter(b => b.slot === slot && isLive(b));
export const seedBanners = () => structuredClone(SEED);
export const newId = slot => `${slot}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

function needPin() { if (!token()) { const e = new Error('ใส่ PIN ผู้จัดการก่อน'); e.auth = true; throw e; } }
export async function saveBanner(b) {
  const row = { ...toOrigin(b), packs: (b.packs || []).filter(byId).slice(0, 3) };
  if (bannerCloud()) {
    needPin();
    if (row.img?.startsWith('data:')) row.img = await upload('banner-' + row.id, row.img);
    if (row.imgM?.startsWith('data:')) row.imgM = await upload('banner-' + row.id, row.imgM);
    const r = fromRow(await rpc('banner_set', { p_token: token().token, p_row: { ...row, starts: row.starts || null, ends: row.ends || null, sub: row.sub || null, cta: row.cta || null, href: row.href || null, img: row.img || null, img_m: row.imgM || null, tag: row.tag || null, layout: row.layout || 'card', color: row.color || null } }));
    LIST = [...LIST.filter(x => x.id !== r.id), r]; return r;
  }
  const l = (local() ?? seedBanners()).filter(x => x.id !== row.id); l.push({ ...row, at: new Date().toISOString() }); keepLocal(l); return row;
}
export async function deleteBanner(id) {
  if (bannerCloud()) { needPin(); await rpc('banner_del', { p_token: token().token, p_id: id }); LIST = LIST.filter(x => x.id !== id); return; }
  keepLocal((local() ?? seedBanners()).filter(x => x.id !== id));
}

/* ---------- drawing ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ink = hex => { const n = parseInt((hex || '#F1CD7E').slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255; return (r * 299 + g * 587 + b * 114) / 1000 < 140 ? '#fff' : '#000'; };
const vis = b => b.img ? `<img class="bnr__img" src="${esc(b.img)}" alt="" loading="lazy" decoding="async">`
  : (b.packs || []).filter(byId).slice(0, 3).map((id, i, a) => `<img class="bnr__p bnr__p${a.length}-${i}" src="${thumb(id)}" alt="">`).join('');

/* one card; used by the page slots and by the back-office preview */
export function bannerCard(b, tag = 'a', i = 0) {
  const c = calm(b.color || '#F1CD7E'), open = tag === 'a' ? `a href="${esc(b.href || '#promos')}"` : 'div', close = tag === 'a' ? 'a' : 'div';
  if (b.layout === 'image' && b.img) return `<${open} class="bnr bnr--art" style="--bc:${c};--k:${i}"><picture>${b.imgM ? `<source media="(max-width:700px)" srcset="${esc(b.imgM)}">` : ''}<img class="bnr__art" data-fit src="${esc(b.img)}" alt="${esc(b.title)}" loading="lazy" decoding="async"></picture></${close}>`;
  return `<${open} class="bnr${b.img ? ' bnr--img' : ''}" style="--bc:${c};--bi:${ink(c)};--k:${i}">
    <i class="bnr__dots" aria-hidden="true"></i>
    ${b.tag ? `<span class="bnr__tag" aria-hidden="true">${starburst(esc(b.tag).slice(0, 8), '✦', '#000', c)}</span>` : ''}
    <div class="bnr__t"><h2 class="bnr__h disp">${esc(b.title)}</h2>${b.sub ? `<p class="bnr__s">${esc(b.sub)}</p>` : ''}<span class="bnr__cta">${esc(b.cta || 'ดูเลย')} <i aria-hidden="true">→</i></span></div>
    <div class="bnr__v" aria-hidden="true">${vis(b)}</div></${close}>`;
}
export function barItem(b, tag = 'a') {
  const c = calm(b.color || '#14112A');
  return `<${tag === 'a' ? `a href="${esc(b.href || '#promos')}"` : 'div'} class="tbar__i" style="--bc:${c};--bi:${ink(c)}"><span>${esc(b.title)}</span>${b.cta ? `<b>${esc(b.cta)} →</b>` : ''}</${tag === 'a' ? 'a' : 'div'}>`;
}

const ARW = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
const MQ = ['PROMO', 'โปรเด็ด', 'NEW', 'ของมาใหม่', 'DEALS', 'ส่งฟรี', '12.12', 'สมาชิกคุ้ม'];
/* a slot on a page: nothing when there is no live banner. home = the "promo board" (title, marquee, arrows, peek of the next card) */
export function slotHTML(slot, cls = '') {
  const l = liveFor(slot); if (!l.length) return '';
  const many = l.length > 1, board = slot === 'home';
  return `<section class="bnrs ${cls}${many ? ' bnrs--many' : ''}" aria-label="${SLOTS[slot].th}" data-bnrs>
    ${board ? `<div class="bnrs__mq" aria-hidden="true"><div>${[0, 1].map(() => `<span>${MQ.map(w => `<b>${w}</b><i>✦</i>`).join('')}</span>`).join('')}</div></div>
    <div class="bnrs__hd"><h2 class="bnrs__h"><span class="disp">PROMO BOARD</span><small>โปรและข่าวจากร้าน</small></h2>
      ${many ? `<div class="bnrs__nav"><span class="bnrs__n disp" aria-live="polite"><b>01</b> / ${String(l.length).padStart(2, '0')}</span><button type="button" class="sq" data-mv="-1" aria-label="แบนเนอร์ก่อนหน้า">${ARW('M20 12H5M11 6l-6 6 6 6')}</button><button type="button" class="sq" data-mv="1" aria-label="แบนเนอร์ถัดไป">${ARW('M4 12h15M13 6l6 6-6 6')}</button></div>` : ''}</div>` : ''}
    <div class="bnrs__track">${l.map((b, i) => bannerCard(b, 'a', i)).join('')}</div>
    ${many ? `<div class="bnrs__dots">${l.map((b, i) => `<button type="button" aria-label="แบนเนอร์ ${i + 1}" data-dot="${i}"${i ? '' : ' aria-current="true"'}><i></i></button>`).join('')}</div>` : ''}</section>`;
}
/* cards slap in when the section scrolls into view; dots/arrows/counter follow the swipe; auto-advance every 6 s until someone touches it */
/* artwork of any shape (long strip, short, square, portrait): its slot takes the picture's own proportions */
export function fitArt(root) {
  root.querySelectorAll('img[data-fit]').forEach(im => {
    const set = () => { if (!im.naturalWidth) return; const r = im.naturalWidth / im.naturalHeight, a = im.closest('.bnr--art');
      a.style.setProperty('--r', r.toFixed(3)); a.dataset.shape = r >= 3 ? 'long' : r >= 1.25 ? 'short' : r > .85 ? 'square' : 'tall'; };
    im.complete ? set() : im.addEventListener('load', set, { once: true });
  });
}
export function wireSlots(root, rm = false) {
  fitArt(root);
  root.querySelectorAll('[data-bnrs]').forEach(s => {
    if (rm || !('IntersectionObserver' in window)) s.classList.add('in');
    else { const io = new IntersectionObserver(e => { if (e[0].isIntersecting) { s.classList.add('in'); io.disconnect(); } }, { threshold: .18 }); io.observe(s); }
    if ('IntersectionObserver' in window) new IntersectionObserver(e => s.classList.toggle('vis', e[0].isIntersecting)).observe(s); else s.classList.add('vis');
    if (!s.classList.contains('bnrs--many')) return;
    const tr = s.querySelector('.bnrs__track'), cards = [...tr.children], dots = [...s.querySelectorAll('[data-dot]')], n = cards.length, num = s.querySelector('.bnrs__n b'); let i = 0, auto = !rm;
    const mark = j => { i = j; dots.forEach((d, k) => d.toggleAttribute('aria-current', k === i)); cards.forEach((c, k) => c.classList.toggle('on', k === i)); if (num) num.textContent = String(i + 1).padStart(2, '0'); s.style.setProperty('--p', i); fitH(); };
    /* on a phone one banner shows at a time: the board takes that banner's height, so a long strip next to a portrait leaves no empty band */
    const fitH = () => { tr.style.height = innerWidth <= 700 ? cards[i].offsetHeight + 20 + 'px' : ''; };
    tr.querySelectorAll('img').forEach(im => im.complete || im.addEventListener('load', fitH, { once: true }));
    // phones fire resize when the address bar slides while scrolling: only a real width change re-measures
    let lw = innerWidth; addEventListener('resize', () => { if (innerWidth !== lw) { lw = innerWidth; fitH(); } }, { passive: true });
    // never switch banners (and change the board height) while the page is being scrolled
    let sy = 0; addEventListener('scroll', () => { sy = performance.now(); }, { passive: true });
    const go = j => { j = (j + n) % n; tr.scrollTo({ left: cards[j].offsetLeft - tr.offsetLeft, behavior: rm ? 'auto' : 'smooth' }); mark(j); };
    dots.forEach(d => d.onclick = () => { auto = false; go(+d.dataset.dot); });
    s.querySelectorAll('[data-mv]').forEach(b => b.onclick = () => { auto = false; go(i + +b.dataset.mv); });
    let st; tr.addEventListener('scroll', () => { clearTimeout(st); st = setTimeout(() => { let best = 0, bd = 1e9; cards.forEach((c, k) => { const d = Math.abs(c.offsetLeft - tr.offsetLeft - tr.scrollLeft); if (d < bd) { bd = d; best = k; } }); const end = tr.scrollLeft >= tr.scrollWidth - tr.clientWidth - 4; if (best !== i && !(end && i > best)) mark(best); }, 60); }, { passive: true });
    ['pointerdown', 'wheel', 'focusin', 'keydown'].forEach(e => s.addEventListener(e, () => auto = false, { passive: true }));
    mark(0);
    const t = setInterval(() => { if (!s.isConnected) return clearInterval(t); if (auto && !document.hidden && s.classList.contains('vis') && performance.now() - sy > 1500) go(i + 1); }, 6000);
  });
}

/* the strip above the header; closing it hides it for this visit */
let barT = null;
export function mountBar() {
  document.querySelector('#tbar')?.remove(); clearInterval(barT);
  const l = liveFor('bar'); let shut = false; try { shut = sessionStorage.getItem('aap-bar-x') === '1'; } catch {}
  if (!l.length || shut) { document.body.classList.remove('has-bar'); return; }
  const el = document.createElement('div'); el.id = 'tbar'; el.className = 'tbar'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'ประกาศจากร้าน');
  el.innerHTML = `<div class="tbar__row">${l.map(b => barItem(b)).join('')}</div><button type="button" class="tbar__x" aria-label="ปิดประกาศ">✕</button>`;
  document.body.prepend(el); document.body.classList.add('has-bar');
  const items = [...el.querySelectorAll('.tbar__i')]; let k = 0;
  const show = () => items.forEach((x, j) => { x.classList.toggle('on', j === k); x.setAttribute('aria-hidden', j !== k); x.tabIndex = j === k ? 0 : -1; });
  show(); if (items.length > 1) barT = setInterval(() => { if (!document.hidden && !el.matches(':hover,:focus-within')) { k = (k + 1) % items.length; show(); } }, 4500);
  el.querySelector('.tbar__x').onclick = () => { try { sessionStorage.setItem('aap-bar-x', '1'); } catch {} el.remove(); clearInterval(barT); document.body.classList.remove('has-bar'); };
}
