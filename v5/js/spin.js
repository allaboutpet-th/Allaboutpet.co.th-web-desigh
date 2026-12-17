/* ---------- 12.12 SPIN & WIN: shared core for the customer page (#1212) and the staff desk (#admin-spin) ----------
   Rules (from the V6 brief): 12 equal slots per branch. 9 are points (1/2/3), 3 are gift groups. A gift group with no stock
   left turns into a 1-point slot. The customer picks one gift from the group they hit. Points are not sent anywhere:
   staff add them in the member system by hand, then tick them off here.
   Front-end demo: everything lives in this browser's localStorage, one main device per branch. */

import qrcode from './vendor/qrcode.js';
import { LINE_OA } from './spinConfig.js';

export const KEY = 'aap-spin1212';
/* soft pastel slices with one deep-ink jackpot slice: calm next to the site's brights, still easy to read from across the counter */
export const INK = '#1C1733';
export const TIERS = {
  p1: { th: '1 แต้ม', short: '1', unit: 'แต้ม', c: '#FFE6A6', ink: INK, pts: 1 },
  p2: { th: '2 แต้ม', short: '2', unit: 'แต้ม', c: '#FFC6DC', ink: INK, pts: 2 },
  p3: { th: '3 แต้ม', short: '3', unit: 'แต้ม', c: '#D6C8FF', ink: INK, pts: 3 },
  basic: { th: 'ของทั่วไป', short: 'ทั่วไป', unit: 'ของ', c: '#BFE9C2', ink: INK, gift: true },
  special: { th: 'ของพิเศษ', short: 'พิเศษ', unit: 'ของ', c: '#B9DEFB', ink: INK, gift: true },
  grand: { th: 'รางวัลใหญ่', short: 'ใหญ่', unit: 'รางวัล', c: INK, ink: '#FFD873', gift: true, dark: true },
  duck: { th: 'เป็ดยาง', short: 'เป็ดยาง', unit: 'ของแถม', c: '#BFE9C2', ink: INK, gift: true },
  scoop: { th: 'ที่ตักอาหาร', short: 'ที่ตัก', unit: 'ของแถม', c: '#B9DEFB', ink: INK, gift: true },
  extras: { th: 'ของรางวัลเพิ่มเติม', short: 'เพิ่ม', unit: 'ของรางวัล', c: '#FFCDBE', ink: INK, gift: true },
};
/* a colour that reads on white: the jackpot slice is dark, so cards and popups use gold for it */
export const tint = T => T.dark ? '#FFD873' : T.c;
export const GIFT_TIERS = ['basic', 'special', 'grand', 'duck', 'scoop'];
const it = (id, name, n, left, tier, emoji) => ({ id, name, original: n, remaining: left, tier, emoji });
const DUCK_SCOOP = n => [it('duck', 'เป็ดยาง', n, n, 'duck', '🦆'), it('scoop', 'ที่ตักอาหาร', n, n, 'scoop', '🥄')];
export const DEFAULTS = {
  v: 1, threshold: 1212, date: '2026-12-12',
  branches: {
    ekkamai: { name: 'เอกมัย', items: [
      it('garfield_tray', 'ถาด Garfield × Nekko', 3, 1, 'special', '🎁'), it('garfield_cup', 'แก้ว Garfield × Nekko', 3, 1, 'special', '🥤'),
      it('toro_bag', 'กระเป๋าผ้า TORO', 4, 2, 'special', '👜'), it('nekko_neck', 'หมอนรองคอ Nekko', 3, 1, 'special', '💗'),
      it('garfield_orange', 'ของพรีเมียมผ้าสีส้ม Garfield', 12, 3, 'basic', '🧡'), it('rc_bucket', 'ถัง Royal Canin', 2, 1, 'grand', '🏆'),
      it('felix_blue', 'ของพรีเมียมผ้า Felix สีน้ำเงิน', 7, 2, 'basic', '💙'), it('felix_pillow', 'หมอนแมว Felix', 3, 1, 'special', '🐱'),
      it('purina_pinkbag', 'กระเป๋าชมพู Purina ONE', 36, 10, 'basic', '🛍️'), it('proplan_bucket', 'ถัง Pro Plan', 15, 4, 'grand', '🏆'),
      it('friskies_cushion', 'เบาะ/หมอน Friskies', 5, 2, 'special', '🛏️'), it('purina_bed', 'เบาะนอน Purina ONE', 5, 2, 'grand', '🛏️')] },
    chula: { name: 'จุฬา', items: DUCK_SCOOP(15) },
    ramintra: { name: 'รามอินทรา กม.9', items: DUCK_SCOOP(10) },
    fashion: { name: 'แฟชั่นไอส์แลนด์', items: DUCK_SCOOP(15) },
  },
  records: [], adjustments: [], pending: null,
};
export const BRANCH_IDS = Object.keys(DEFAULTS.branches);
/* branch order: the event's own order first (Supabase returns branches keyed alphabetically), then any others */
export const ids = d => Object.keys(d.branches || {}).sort((a, b) => ((BRANCH_IDS.indexOf(a) + 1) || 99) - ((BRANCH_IDS.indexOf(b) + 1) || 99));
const clone = x => JSON.parse(JSON.stringify(x));

/* ---------- storage ---------- */
export function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.v === 1 && d.branches && Array.isArray(d.records)) return d; } catch {}
  return clone(DEFAULTS);
}
export function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch { return false; } }
export const canStore = () => { try { localStorage.setItem(KEY + '?', '1'); localStorage.removeItem(KEY + '?'); return true; } catch { return false; } };

/* accepts our own backup, or a V6 file (version 1, eventDate, records with other fields): V6 brings branches and settings only */
export function fromFile(o) {
  if (o?.mode === 'test' || o?.report?.mode === 'test' || (Array.isArray(o?.records) && o.records.some(r => r?.src === 'test'))) {
    throw new Error('ใช้ไฟล์ทดลองแทนข้อมูลวงล้อจริงไม่ได้');
  }
  if (!o || typeof o !== 'object' || !o.branches || typeof o.branches !== 'object') throw new Error('ไฟล์นี้ไม่ใช่ข้อมูลวงล้อ 12.12');
  const branches = {};
  for (const [k, b] of Object.entries(o.branches)) {
    if (!b || !Array.isArray(b.items)) throw new Error(`ข้อมูลสาขา ${k} ไม่ครบ`);
    branches[k] = { name: String(b.name || k), ...(b.odds && typeof b.odds === 'object' ? { odds: b.odds } : {}), items: b.items.map(x => ({ id: String(x.id), name: String(x.name), emoji: String(x.emoji || '🎁'), tier: TIERS[x.tier] ? x.tier : 'basic',
      original: Math.max(0, +x.original || 0), remaining: Math.max(0, +x.remaining || 0), ...(x.archived ? { archived: true } : {}), ...(x.active === false ? { active: false } : {}) })) };
  }
  if (!Object.keys(branches).length) throw new Error('ไฟล์นี้ไม่มีสาขา');
  const own = o.v === 1;
  return { v: 1, threshold: Math.max(0, Math.round(+o.threshold || 1212)), date: String(o.date || o.eventDate || '2026-12-12'), branches,
    records: own && Array.isArray(o.records) ? o.records : [], adjustments: own && Array.isArray(o.adjustments) ? o.adjustments : [], pending: own ? o.pending || null : null };
}

/* ---------- rules ---------- */
export const items = (d, b) => (d.branches[b]?.items || []).filter(x => !x.archived);
export const live = (d, b) => items(d, b).filter(x => x.active !== false);
export const inStock = (d, b, tier) => live(d, b).filter(x => (tier === 'extras' ? ['basic', 'special', 'grand'].includes(x.tier) : x.tier === tier) && x.remaining > 0);
export const giftsLeft = (d, b) => live(d, b).reduce((a, x) => a + x.remaining, 0);
/* the wheel as drawn before stock is looked at: 9 point slots and the branch's 3 gift groups */
export const layout = b => ['p1', 'p2', 'p1', 'p2', 'p1', 'p3', 'p1', 'p2', 'p3', ...(b === 'ekkamai' ? ['basic', 'special', 'grand'] : ['duck', 'scoop', 'extras'])];
export const oddsKeys = b => [...new Set(layout(b))];
export function slots(d, b) {
  return layout(b).map(v => v === 'extras' && !inStock(d, b, v).length ? 'p3' : v).map(v => !v.startsWith('p') && !inStock(d, b, v).length ? 'p1' : v);
}
/* fair pick: every slot has the same chance, from the browser's crypto source */
export function pick(n) { const a = new Uint32Array(1), lim = Math.floor(2 ** 32 / n) * n; do crypto.getRandomValues(a); while (a[0] >= lim); return a[0] % n; }

/* ---------- odds. Per branch: { mode: 'equal' | 'tier', bands: [{ min, w: { p1: %, p2: %, … } }] }
   equal: every one of the 12 slots has the same chance. tier: each group gets its %, shared by that group's slots.
   bands: a bigger receipt uses the highest band it reaches (online spins have no receipt: first band).
   A gift group that has run out keeps its % but lands as 1 point, like the wheel shows. The server does the same. ---------- */
export const r1 = n => Math.round(n * 10) / 10;
export function equalW(b) {
  const L = layout(b), w = {}; for (const k of oddsKeys(b)) w[k] = r1(L.filter(x => x === k).length / L.length * 100);
  w.p1 = r1(w.p1 + 100 - Object.values(w).reduce((a, v) => a + v, 0)); return w;
}
export const oddsOf = (d, b) => { const o = d.branches[b]?.odds; return o && o.mode === 'tier' && Array.isArray(o.bands) && o.bands.length ? o : { mode: 'equal', bands: [{ min: 0, w: equalW(b) }] }; };
export function bandOf(o, amount) {
  const bs = o.bands.slice().sort((a, c) => a.min - c.min); let k = bs[0];
  if (amount != null) for (const x of bs) if (amount >= x.min) k = x;
  return k;
}
/* weight of each of the 12 slots (integers, for a fair pick) */
export function weights(d, b, amount) {
  const L = layout(b), o = oddsOf(d, b); if (o.mode !== 'tier') return L.map(() => 1);
  const w = bandOf(o, amount).w || {}; return L.map(k => Math.round(Math.max(0, +w[k] || 0) * 100000 / L.filter(x => x === k).length));
}
export function draw(d, b, amount) {
  const ws = weights(d, b, amount), tot = ws.reduce((a, v) => a + v, 0); if (!(tot > 0)) return pick(ws.length);
  let r = pick(tot); for (let i = 0; i < ws.length; i++) { if (r < ws[i]) return i; r -= ws[i]; } return ws.length - 1;
}
/* what actually comes out right now, by group, in % (sold-out groups fold into 1 point) */
export function chances(d, b, amount) {
  const ws = weights(d, b, amount), sl = slots(d, b), tot = ws.reduce((a, v) => a + v, 0) || 1, out = {};
  sl.forEach((t, i) => { out[t] = (out[t] || 0) + ws[i] / tot * 100; }); return out;
}
export const normBill = s => String(s || '').trim().toUpperCase().replace(/\s+/g, '');
export const usedBill = (d, bill) => d.records.find(r => r.real && normBill(r.bill) === normBill(bill));
export const dayKey = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

/* ---------- the wheel, drawn as SVG at 520 units. Slot i is centred at i*30deg clockwise from the top ---------- */
export function wheelSVG(sl, { id = 'w', hub = true } = {}) {
  const n = sl.length, R = 214, step = 360 / n, rad = a => (a - 90) * Math.PI / 180, P = (a, r) => `${(Math.cos(rad(a)) * r).toFixed(2)} ${(Math.sin(rad(a)) * r).toFixed(2)}`;
  const slices = sl.map((t, i) => { const T = TIERS[t], a0 = i * step - step / 2, a1 = a0 + step;
    const gift = T.gift, lab = gift ? `<text class="sw__s" y="-182" fill="${T.ink}">${T.unit}</text><text class="sw__t${T.short.length > 5 ? ' sm' : ''}" y="-152" fill="${T.ink}">${T.short}</text><g transform="translate(0 -118)">${star(T.dark ? '#FFD873' : '#fff', 10)}</g>`
      : `<text class="sw__n" y="-136" fill="${T.ink}">${T.short}</text><text class="sw__u" y="-108" fill="${T.ink}">${T.unit}</text>`;
    return `<path d="M0 0L${P(a0, R)}A${R} ${R} 0 0 1 ${P(a1, R)}Z" fill="${T.c}"/><g transform="rotate(${i * step})">${lab}</g>`; }).join('');
  const XY = (a, r) => P(a, r).split(' ');
  const seps = sl.map((_, i) => { const [x, y] = XY(i * step - step / 2, R); return `<line x2="${x}" y2="${y}" stroke="${INK}" stroke-width="3"/>`; }).join('');
  const bulbs = Array.from({ length: 24 }, (_, i) => { const [x, y] = XY(i * 15, 238); return `<circle class="sw__b${i % 2}" cx="${x}" cy="${y}" r="6.5"/>`; }).join('');
  return `<svg class="sw" viewBox="-260 -270 520 540" role="img" aria-label="วงล้อ ${n} ช่อง: ${sl.map(t => TIERS[t].th).join(', ')}">
    <defs><radialGradient id="${id}Rim" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="#3A3160"/><stop offset="1" stop-color="${INK}"/></radialGradient></defs><circle r="252" fill="url(#${id}Rim)"/>${bulbs}
    <g class="sw__rot" id="${id}">${slices}${seps}<circle r="${R}" fill="none" stroke="${INK}" stroke-width="5"/><circle r="${R - 9}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2"/></g>
    ${hub ? `<circle r="58" fill="${INK}"/><circle r="51" fill="#fff"/><circle r="45" fill="${INK}"/><text class="sw__hub" y="4">12.12</text><text class="sw__hs" y="24">SPIN</text>` : ''}
    <g class="sw__ptr" transform="translate(0 -236)"><path d="M-24 -26H24L0 30Z" fill="${INK}" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><circle cy="-8" r="6" fill="#E9B4CA"/></g>
  </svg>`;
}
export function star(fill, r = 10) { const p = []; for (let i = 0; i < 10; i++) { const a = Math.PI / 5 * i - Math.PI / 2, q = i % 2 ? r * .45 : r; p.push(`${(Math.cos(a) * q).toFixed(1)},${(Math.sin(a) * q).toFixed(1)}`); } return `<polygon points="${p.join(' ')}" fill="${fill}" stroke="${INK}" stroke-width="1.5"/>`; }

/* turn the wheel so slot i stops under the pointer. Returns a promise that resolves after it lands.
   onTick fires each time a slice edge passes the pointer (for the click sound). */
export function turn(g, i, n, { from = 0, dur = 5200, reduce = false, onTick } = {}) {
  const step = 360 / n, jitter = (Math.random() - .5) * step * .6, base = Math.ceil(from / 360) * 360;
  const to = base + 360 * (reduce ? 1 : 6) + (360 - i * step) % 360 + jitter;
  if (reduce) { g.style.transform = `rotate(${to}deg)`; return Promise.resolve(to); }
  return new Promise(res => {
    const t0 = performance.now(), ease = t => 1 - Math.pow(1 - t, 4); let last = Math.floor((from + step / 2) / step);
    const f = now => { const t = Math.min(1, (now - t0) / dur), a = from + (to - from) * ease(t); g.style.transform = `rotate(${a}deg)`;
      const k = Math.floor((a + step / 2) / step); if (k !== last) { last = k; onTick?.(); }
      if (t < 1) requestAnimationFrame(f); else res(to); };
    requestAnimationFrame(f);
  });
}

/* ---------- prize pictures: put a photo at img/prizes/<item id>.jpg (or set item.img). Until then the emoji stands in. ---------- */
const escH = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const prizeImg = x => x.img || `img/prizes/${x.id}.jpg`;
export const picHTML = (x, cls = '') => `<span class="spic ${cls}" data-emoji="${escH(x.emoji || '🎁')}"><img src="${escH(prizeImg(x))}" alt="" loading="lazy" onerror="this.parentNode.classList.add('none');this.remove()"><i aria-hidden="true">${escH(x.emoji || '🎁')}</i><small>รูปสินค้า</small></span>`;
export const webCode = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', a = new Uint32Array(6); crypto.getRandomValues(a); return 'W' + [...a].map(n => A[n % A.length]).join(''); };

/* the "you got it" popup: big picture, name, a line, optional pickup code, buttons. Confetti unless reduced motion.
   o: { kicker, title, item?, pts?, color, ink, sub, code, codeNote, actions: [{ label, href?, primary?, cls?, onClick? }] } → close() */
export function winPop(o) {
  const el = document.createElement('div'); el.className = 'spw'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'spwH');
  const cols = ['#FFD873', '#E9B4CA', '#9FDFA6', '#A0C8E3', '#BDAAE6', '#FFB39E', '#fff'];
  const conf = matchMedia('(prefers-reduced-motion: reduce)').matches ? '' : `<div class="spw__conf" aria-hidden="true">${Array.from({ length: 36 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--d:${(i % 7) * .12}s;--r:${(i * 53) % 360}deg;--c:${cols[i % cols.length]};--s:${.8 + (i % 4) * .2}"></i>`).join('')}</div>`;
  const pic = o.item ? picHTML(o.item, 'big') : o.pts ? `<span class="spic big pts"><b class="disp">+${o.pts}</b><small>แต้ม</small></span>` : '';
  el.innerHTML = `${conf}<div class="spw__card" style="--c:${o.color || '#D6C8FF'};--k:${o.ink || INK}">
    <p class="spw__k">${escH(o.kicker || 'ยินดีด้วย!')}</p>
    <div class="spw__pic">${pic}</div>
    <h2 id="spwH" class="spw__h">${escH(o.title)}</h2>
    ${o.sub ? `<p class="spw__sub">${escH(o.sub)}</p>` : ''}
    ${o.code ? `<div class="spw__code"><span>โค้ดรับรางวัล</span><b class="disp">${escH(o.code)}</b>${o.codeNote ? `<small>${escH(o.codeNote)}</small>` : ''}</div>` : ''}
    <div class="spw__act">${(o.actions || [{ label: 'ปิด', primary: true }]).map((a, i) => a.href ? `<a class="spw__b${a.primary ? ' p' : ''}" href="${escH(a.href)}" data-i="${i}">${escH(a.label)}</a>` : `<button type="button" class="spw__b${a.primary ? ' p' : ''}${a.cls ? ' ' + escH(a.cls) : ''}" data-i="${i}">${escH(a.label)}</button>`).join('')}</div></div>`;
  document.body.append(el);
  const close = () => { el.remove(); removeEventListener('keydown', key); };
  const key = e => { if (e.key === 'Escape') close(); };
  addEventListener('keydown', key);
  el.addEventListener('click', e => { if (e.target === el) close(); });
  el.querySelectorAll('[data-i]').forEach(b => b.addEventListener('click', () => { const a = (o.actions || [{}])[+b.dataset.i] || {}; a.onClick?.(); close(); }));
  el.querySelector('[data-i]')?.focus();
  return close;
}

/* ---------- LINE OA points QR, staff screen only. Drawn here from the link (no image file, nothing sent anywhere).
   It shows for 60 seconds, then hides itself; "แสดงอีกครั้ง" asks again (and is counted). ---------- */
export function qrSVG(url, label = 'QR รับแต้ม LINE') {
  const q = qrcode(0, 'M'); q.addData(url); q.make();
  const n = q.getModuleCount(), m = 4; let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + m} ${y + m}h1v1h-1z`;
  return `<svg class="spq__svg" viewBox="0 0 ${n + m * 2} ${n + m * 2}" shape-rendering="crispEdges" role="img" aria-label="${escH(label)}"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#06C755"/></svg>`;
}
/* o: { pts, url, views, bill, who, onDone(): Promise, onAgain(): Promise<{url,views}> } */
/* a branch can put its OA's add-friend link where a points link goes (จุฬา while its points are being sorted out):
   the popup then asks the customer to add the OA instead of promising points */
export const isJoinLink = u => /^https:\/\/line\.me\/R\/ti\/p\//.test(u || '');
export function qrPop(o) {
  const el = document.createElement('div'); el.className = 'spq'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'spqH');
  const T = TIERS['p' + Math.min(3, o.pts)] || TIERS.p1; let timer = 0, left = 60, cur = o;
  const draw = () => {
    el.innerHTML = `<div class="spq__card" style="--c:${T.c}">
      <button type="button" class="spq__x" data-close aria-label="ปิด"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
      <p class="spq__k"><span>LINE OA · ALLABOUTPET${cur.oa ? ' ' + escH(cur.oa) : ''}</span><span>${escH(cur.bill)}</span></p>
      ${isJoinLink(cur.url) ? `<h2 id="spqH" class="spq__h spq__h--s">สแกนแอดไลน์ <small>LINE OA ${escH(cur.oa || '')} · สแกนด้วยกล้องหรือแอป LINE</small></h2>`
        : `<h2 id="spqH" class="spq__h"><b class="disp">+${cur.pts}</b> แต้ม <small>สแกนด้วยกล้องหรือแอป LINE</small></h2>`}
      <div class="spq__qr${left <= 0 ? ' off' : ''}">${left > 0 ? qrSVG(cur.url, isJoinLink(cur.url) ? 'QR แอด LINE OA ' + (cur.oa || '') : undefined) : '<p>ซ่อน QR แล้ว<br><small>กดแสดงอีกครั้งถ้าลูกค้ายังไม่ได้สแกน</small></p>'}</div>
      <p class="spq__meta">${left > 0 ? `<span class="spq__t" aria-live="off">ซ่อนอัตโนมัติใน <b>${left}</b> วิ</span>` : ''}<span>เปิดครั้งที่ ${cur.views}${cur.views > 1 ? ' · ตรวจสอบก่อนให้สแกนซ้ำ' : ''}</span></p>
      <div class="spq__act"><button type="button" class="spq__ok" data-ok>${isJoinLink(cur.url) ? 'ลูกค้าแอดไลน์แล้ว' : 'ลูกค้าสแกนรับแต้มแล้ว'}</button>${left > 0 ? '' : '<button type="button" class="spq__b" data-again>แสดงอีกครั้ง</button>'}<button type="button" class="spq__b" data-x>ปิด</button></div>
    </div>`;
    el.querySelector('[data-ok]').onclick = async e => { e.target.disabled = true; try { await o.onDone(); close(); } catch (err) { e.target.disabled = false; o.onError?.(err); } };
    el.querySelector('[data-x]').onclick = el.querySelector('[data-close]').onclick = close;
    const ag = el.querySelector('[data-again]'); if (ag) ag.onclick = async () => { ag.disabled = true; try { const r = await o.onAgain(); cur = { ...cur, ...r }; left = 60; tick(); draw(); } catch (err) { ag.disabled = false; o.onError?.(err); } };
  };
  const tick = () => { clearInterval(timer); timer = setInterval(() => { left--; const t = el.querySelector('.spq__t b'); if (t) t.textContent = left; if (left <= 0) { clearInterval(timer); draw(); } }, 1000); };
  const key = e => { if (e.key === 'Escape') close(); };
  function close() { clearInterval(timer); el.remove(); removeEventListener('keydown', key); o.onClose?.(); }
  addEventListener('keydown', key); document.body.append(el); draw(); tick(); el.querySelector('[data-ok]')?.focus();
  return close;
}

/* Step 2 after a points scan, or "join" for a customer who is not a member yet: a QR that opens the shop's LINE OA.
   It is the public add-friend link, so it does not time out and is not counted.
   o: { mode: 'slip' | 'join', pts, bill, oa, onClose }: oa = the branch's own OA (e.g. จุฬา @378vocgx), else the main one */
export function slipPop(o = {}) {
  document.querySelector('.spq.slip')?.remove();
  const join = o.mode === 'join', el = document.createElement('div');
  const oa = o.oa || LINE_OA.id, url = oa === LINE_OA.id ? LINE_OA.url : `https://line.me/R/ti/p/${oa}`;
  el.className = 'spq slip'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'spqS');
  el.innerHTML = `<div class="spq__card">
      <button type="button" class="spq__x" data-close aria-label="ปิด"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
      <p class="spq__k"><span>LINE OA · ALLABOUTPET ${escH(oa)}</span><span>${join ? 'สมาชิกใหม่' : 'ขั้นที่ 2/2'}</span></p>
      ${join ? '' : `<ol class="spq__steps" aria-label="ขั้นตอน"><li class="ok"><i>✓</i>สแกนรับ +${escH(o.pts || '')} แต้มแล้ว</li><li class="on"><i>2</i>ส่งสลิปรับแต้มเพิ่ม</li></ol>`}
      <h2 id="spqS" class="spq__h spq__h--s">${join ? 'สแกนแอดไลน์ <small>เป็นสมาชิกแล้วสะสมแต้มได้ทันที</small>' : 'ส่งสลิปรับแต้มเพิ่ม <small>สแกนเพื่อเปิดแชท LINE OA</small>'}</h2>
      <div class="spq__qr">${qrSVG(url, 'QR แอด LINE OA ALLABOUTPET ' + oa)}</div>
      <div class="spq__say"><b>บอกลูกค้า</b><p>${join ? `“สแกนเพื่อแอดไลน์ร้าน ${escH(oa)} แล้วส่งรูปสลิปในแชท รับแต้มสะสมได้เลยค่ะ”` : `“สแกนแอดไลน์ร้าน แล้วส่งรูปสลิปในแชท รับแต้มเพิ่มตามยอดซื้อค่ะ”`}</p></div>
      <div class="spq__act"><button type="button" class="spq__ok" data-x>${join ? 'เสร็จแล้ว' : 'บอกลูกค้าแล้ว เสร็จสิ้น'}</button></div>
    </div>`;
  const key = e => { if (e.key === 'Escape') close(); };
  function close() { el.remove(); removeEventListener('keydown', key); o.onClose?.(); }
  el.querySelector('[data-x]').onclick = el.querySelector('[data-close]').onclick = close;
  el.addEventListener('click', e => { if (e.target === el) close(); });
  addEventListener('keydown', key); document.body.append(el); el.querySelector('[data-x]').focus();
  return close;
}
