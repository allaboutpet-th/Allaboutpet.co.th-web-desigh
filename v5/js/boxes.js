/* ---------- cart as boxes on a packing table, checkout, and the pack-and-tape scene.
   Boxes are plain CSS 3D (divs), no WebGL: the open box is the unpaid cart, taped boxes are past orders.
   The unpaid cart is a basket seen from the front; its contents are listed beside it (no tap-to-open). Paid orders: tap one to see its status.
   Pay: short flaps, long flaps, tape along the seam, address label, done. Orders live in this browser only. */
import { FALLBACK } from './spinConfig.js';
import { backupApi, backupOrder } from './backup.js';
import { byId, baht, SHIP_FREE, SHIP, brandOf, brandById, PRODUCTS } from './data.js';
import { thumb } from './gl.js';
import { RM, fast, onSkip, clamp, easeIO, esc, toast, cartItems, lineP, subtotal, cartCount, setQty, removeLine, clearCart, addToCart, onCart, lenis, CART } from './main.js';
import { me, fmtPhone, normPhone } from './auth.js';
import { STORES } from './stores.js';
import { applyCode } from './codes.js';
import { statusKey, statusTh, moveStock, trackOf, CARRIERS } from './ops.js';
import { sfx, hush } from './sfx.js';
import { addrs, defAddr, saveAddr, LABELS, short } from './addr.js';
import { cloud, rpc } from './spinStore.js';
import { LINE_OA } from './spinConfig.js';
import { CASHIER_SVG } from './cashier.js';
import qrcode from './vendor/qrcode.js';

/* ---------- orders ---------- */
const okey = () => 'aap-orders-' + (me()?.id || me()?.phone || 'guest');
export const orders = () => { try { return JSON.parse(localStorage.getItem(okey())) || []; } catch { return []; } };
const saveOrders = l => { try { localStorage.setItem(okey(), JSON.stringify(l.slice(0, 24))); } catch {} };
const units = items => items.reduce((a, i) => a + i.q, 0);
const thDate = t => new Date(t).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
/* orders paid through LINE live on Supabase (shop_orders): o.cloud holds the server status, o.key reads it back */
const CLOUD_ST = { 'awaiting-payment': 'new', 'slip-check': 'new', cod: 'new', paid: 'packing', shipped: 'shipping', done: 'done', cancelled: 'cancelled' };
const CLOUD_TH = { 'awaiting-payment': 'รอชำระผ่าน LINE', 'slip-check': 'ร้านกำลังตรวจสลิป', paid: 'ชำระแล้ว กำลังเตรียมของ' };
const statusOf = o => CLOUD_TH[o.cloud] || statusTh(o);
export const payLink = o => `https://line.me/R/oaMessage/${encodeURIComponent(LINE_OA.id)}/?${encodeURIComponent('ชำระออเดอร์ ' + o.no)}`;
/* ask the server for the latest status of this browser's LINE orders; true when something changed */
export async function refreshCloudOrders(only) {
  if (!cloud) return false;
  const l = orders(); let changed = false;
  await Promise.all(l.filter(o => o.cloud && o.key && (!only || o.no === only) && !['done', 'cancelled'].includes(o.cloud)).map(async o => {
    const r = await (o.fb ? backupApi(`/order?no=${encodeURIComponent(o.no)}&key=${encodeURIComponent(o.key)}`) : rpc('shop_order_status', { p_no: o.no, p_key: o.key })).catch(() => null);
    if (r?.status && r.status !== o.cloud) { o.cloud = r.status; o.st = CLOUD_ST[r.status]; changed = true; }
  }));
  if (changed) saveOrders(l);
  return changed;
}
/* tracking number the shop entered in the back office, with a copy button */
const trackHTML = o => { const t = o.how === 'home' && trackOf(o); return t ? `<p class="bxp__trk"><span>${CARRIERS[t.c].th}</span><b>${t.no}</b><button type="button" data-copytrk="${t.no}">คัดลอกเลขพัสดุ</button></p>` : ''; };

/* ---------- 3D box ---------- */
const PAW = '<img class="bx__paw" src="img/mark.svg" alt="">';
const ICONS = ['<path d="M8 20V6M4 10l4-4 4 4M18 20V6M14 10l4-4 4 4"/>', '<path d="M4 13a9 9 0 0 1 18 0zM13 13v6a2 2 0 0 1-4 0M13 4v0"/>', '<path d="M8 4h10l-1 7a4 4 0 0 1-8 0zM13 15v6M9 21h8"/>'].map(p => `<svg viewBox="0 0 26 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`).join('');
const CUTTER = '<svg viewBox="0 0 120 30" aria-hidden="true"><path d="M92 9 L118 15 L92 21 Z" fill="#DDE3EA" stroke="#000" stroke-width="2" stroke-linejoin="round"/><path d="M96 12 L112 15 L96 18" fill="none" stroke="#9AA6B2" stroke-width="1.5"/><rect x="4" y="4" width="90" height="22" rx="6" fill="#F1CD7E" stroke="#000" stroke-width="2.5"/><rect x="12" y="9" width="44" height="12" rx="3" fill="#000"/><rect x="62" y="1" width="14" height="8" rx="2" fill="#DF9E90" stroke="#000" stroke-width="2"/><path d="M16 15h36" stroke="#F1CD7E" stroke-width="2" stroke-dasharray="3 4"/></svg>';
const dims = n => n <= 3 ? [220, 150, 110] : n <= 8 ? [280, 190, 130] : [340, 228, 150];
/* real-world scale for the basket scene: 5.5 px ≈ 1 cm (the basket is about 42 × 30 × 22 cm, the cashier about 160 cm tall).
   A pack's height comes from its size label: a 1.5 kg bag stands about 30 cm (the tallest a pack gets here), a 100 g treat pouch about
   12 cm, a 200 ml can about 15 cm; counts (ชิ้น, ซอง, แผ่น) get a box of about 14 cm. */
const PXCM = 5.5;
const bdims = n => n <= 3 ? [240, 165, 120] : n <= 8 ? [300, 205, 128] : [360, 245, 136];
const packCm = (id, si) => { const lb = String(byId(id)?.sizes?.[si]?.[0] || ''), m = lb.match(/([\d.]+)\s*(กก|ก\.|มล|ลิตร)/);
  if (!m) return 14; const v = parseFloat(m[1]), kg = m[2] === 'กก' ? v : m[2] === 'ลิตร' ? v : v / 1000;
  return Math.max(8, Math.min(30, 26 * Math.cbrt(kg))); }; // capped at a 1.5 kg bag: bigger sacks looked oversized beside the basket
const ANG = { closed: [0, 0], loose: [104, 118], open: [178, 184] }; // [short, long] flap angles
export function makeBox({ items = [], state = 'loose', taped = false, tag = '', label = null, card = null, basket = false }) {
  // basket: the unpaid cart is a plastic supermarket basket (open top, slotted walls, no handle, no flaps); paying packs it into a taped box
  const [w, d, h0] = (basket ? bdims : dims)(units(items) || 1), h = h0, fs = Math.min(w, d) * .45, fl = d / 2, tw = Math.max(26, d * .2);
  const el = document.createElement('div'); el.className = basket ? 'bx bx--bk' : 'bx';
  const TA = 9, tp = Math.round(h * Math.sin(TA * Math.PI / 180)), clip = `clip-path:polygon(0 0,100% 0,calc(100% - ${tp}px) 100%,${tp}px 100%);`; el.style.setProperty('--h', h + 'px');
  const T = (x, y, z, rest = '') => `transform:translate3d(${x}px,${y}px,${z}px) ${rest}`;
  // contents: one pack per unit (max 14), tossed in loose: each pack's spot comes from its own key (product + unit no.),
  // so adding one more never moves the others. Open boxes get bubble wrap lining the walls.
  const hs = str => { let x = 2166136261; for (const ch of str) x = Math.imul(x ^ ch.charCodeAt(0), 16777619); return (x >>> 0) % 2147483646 + 1; };
  const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pcs = items.flatMap(i => Array.from({ length: Math.min(i.q, 14) }, (_, j) => ({ id: i.id, s: i.s, key: i.id + '#' + i.s + '#' + j }))).slice(0, 14), n = pcs.length;
  const IW = w * .8, ID = d * .74, iw = Math.min(w * .26, d * .3), ih = iw * 1.28;
  let inner = '';
  // basket: the packs stand up in it at real size, tallest at the back, sticking out above the rim like in a real basket
  if (basket) { const st = pcs.map(p => ({ ...p, ph: packCm(p.id, p.s) * PXCM })).sort((a, b) => b.ph - a.ph);
    // pack pictures are 360 × 460 with a clear margin: the pack itself fills about 73% of the height and ends 12% above the bottom
    const vw = st.reduce((a, p) => a + p.ph * .69, 0) / Math.max(1, st.length), per = Math.max(1, Math.min(st.length, Math.floor((w - 16) / (vw * .78)))), rows = Math.ceil(st.length / per);
    st.forEach((p, k) => { const r = rng(hs(p.key)), row = Math.floor(k / per), col = k % per, inRow = Math.min(per, st.length - row * per);
      const IH = p.ph / .73, IW = IH * 360 / 460, cx = inRow === 1 ? (r() - .5) * 20 : ((col + .5) / inRow - .5) * (w - 16 - p.ph * .69 * .7) + (r() - .5) * 8;
      const cy = rows === 1 ? 0 : (row / (rows - 1) - .5) * (d - 60), lean = (r() - .5) * 10, x = cx - IW / 2, y = cy - IH / 2, z = 3 + IH * .38;
      inner += `<img class="bx__it" data-up="1" data-k="${p.key}" data-t="${x},${y},${z},${lean.toFixed(1)}" src="${thumb(p.id)}" alt="" style="width:${IW}px;height:${IH}px;${T(x, y, z, `rotateX(-90deg) rotate(${lean.toFixed(1)}deg)`)}">`; }); }
  else pcs.forEach((p, k) => { const r = rng(hs(p.key)), cx = (r() - .5) * (IW - iw * .9), cy = (r() - .5) * (ID - ih * .8), rot = (r() - .5) * 70;
    inner += `<img class="bx__it" data-k="${p.key}" data-t="${cx - iw / 2},${cy - ih / 2},${4 + k * 1.6},${rot.toFixed(1)}" src="${thumb(p.id)}" alt="" style="width:${iw}px;height:${ih}px;${T(cx - iw / 2, cy - ih / 2, 4 + k * 1.6, `rotate(${rot.toFixed(1)}deg)`)}">`; });
  if (!taped && !basket) {
    // bubble wrap lines the four inner walls, tucked over the rim and slumping a little inward
    const bh = h - 2, ix = w / 2 - 3, iy = d / 2 - 3;
    inner += `<div class="bx__bw" style="width:${w - 6}px;height:${bh}px;${T(-ix, -iy, h - 1, 'rotateX(-81deg)')}"></div>`
      + `<div class="bx__bw" style="width:${w - 6}px;height:${bh}px;${T(-ix, iy, h - 1, 'rotateX(-99deg)')}"></div>`
      + `<div class="bx__bw" style="width:${d - 6}px;height:${bh}px;${T(ix, -iy, h - 1, 'rotateZ(90deg) rotateX(-81deg)')}"></div>`
      + `<div class="bx__bw" style="width:${d - 6}px;height:${bh}px;${T(-ix, -iy, h - 1, 'rotateZ(90deg) rotateX(-99deg)')}"></div>`; }
  el.innerHTML = `<div class="bx__sh" style="width:${w}px;height:${d}px;${T(-w / 2 + 12, -d / 2 + 12, .5)}"></div>
    ${basket ? `<div class="bx__f bx__bot" style="width:${w - 2 * tp}px;height:${d - 2 * tp}px;${T(-w / 2 + tp, -d / 2 + tp, 1)}">${n ? '' : '<span class="disp">EMPTY</span>'}</div>${inner}
    <div class="bx__f bx__w bx__in" style="width:${w}px;height:${h}px;${clip}${T(-w / 2, -d / 2, h, `rotateX(${-90 + TA}deg)`)}"></div>`
    : `<div class="bx__f bx__bot" style="width:${w}px;height:${d}px;${T(-w / 2, -d / 2, 1)}">${n ? '' : '<span class="disp">EMPTY</span>'}</div>${inner}
    <div class="bx__f bx__w bx__in" style="width:${w}px;height:${h}px;${T(-w / 2, -d / 2, h, 'rotateX(-90deg)')}"></div>`}
    ${basket ? `<div class="bx__f bx__w bx__side" style="width:${d}px;height:${h}px;${clip}${T(w / 2, -d / 2, h, `rotateZ(90deg) rotateX(${-90 + TA}deg)`)}"></div>
    <div class="bx__f bx__w bx__side" style="width:${d}px;height:${h}px;${clip}${T(-w / 2, -d / 2, h, `rotateZ(90deg) rotateX(${-90 - TA}deg)`)}"></div>
    <div class="bx__f bx__w bx__front" style="width:${w}px;height:${h}px;${clip}${T(-w / 2, d / 2, h, `rotateX(${-90 - TA}deg)`)}"><div class="bx__bkt">${PAW}<b class="disp">ALLABOUTPET</b><span>${esc(tag || 'ตะกร้า')}</span></div></div>
    <div class="bx__rim" style="width:${w + 10}px;height:${d + 10}px;${T(-w / 2 - 5, -d / 2 - 5, h + 1)}"></div>`
    : `<div class="bx__f bx__w bx__side" style="width:${d}px;height:${h}px;${T(w / 2, -d / 2, h, 'rotateZ(90deg) rotateX(-90deg)')}">${PAW}<span>KEEP DRY · เก็บในที่แห้ง</span></div>
    <div class="bx__f bx__w bx__side" style="width:${d}px;height:${h}px;${T(-w / 2, -d / 2, h, 'rotateZ(90deg) rotateX(-90deg)')}">${PAW}<span>KEEP DRY · เก็บในที่แห้ง</span></div>`}
    ${basket ? '' : `<div class="bx__f bx__w bx__front" style="width:${w}px;height:${h}px;${T(-w / 2, d / 2, h, 'rotateX(-90deg)')}">
      <div class="bx__brand">${PAW}<b class="disp">ALLABOUTPET</b><small>PET FOOD · BANGKOK</small>${tag && !label ? `<span class="bx__stk">${esc(tag)}</span>` : ''}</div>
      ${label ? `<div class="bx__ship"><i>SHIP TO · ผู้รับ</i><b>${esc(label.to)}</b><span>${esc(label.addr)}</span><em>${esc(label.no)}</em></div>` : ''}
      <div class="bx__icons" aria-hidden="true">${ICONS}</div><span class="bx__size">BOX-${units(items) <= 3 ? 'S' : units(items) <= 8 ? 'M' : 'L'} · ${w}×${d}×${h}</span></div>`}
    <div class="bx__fl s" data-f="e" style="width:${d}px;height:${fs}px"></div><div class="bx__fl s" data-f="w" style="width:${d}px;height:${fs}px"></div>
    <div class="bx__fl l" data-f="n" style="width:${w}px;height:${fl}px">${taped ? `<i class="bx__ht" style="height:${tw / 2}px"></i>` : ''}</div><div class="bx__fl l" data-f="s" style="width:${w}px;height:${fl}px">${taped ? `<i class="bx__ht" style="height:${tw / 2}px"></i>` : ''}</div>
    <div class="bx__tape" style="width:${w + 2}px;height:${tw}px"><span>ALLABOUTPET ✦ ALLABOUTPET ✦ ALLABOUTPET ✦ ALLABOUTPET</span></div>
    <div class="bx__tend" data-t="e" style="width:${tw}px;height:${h * .42}px"></div><div class="bx__tend" data-t="w" style="width:${tw}px;height:${h * .42}px"></div>
    ${label ? `<div class="bx__lbl" style="width:${w * .76}px;height:${d / 2 - tw / 2 - 12}px;font-size:${d * .037}px"><div class="bx__lblh"><i>SHIP TO · ผู้รับ</i><em>${esc(label.no)}</em></div><b>${esc(label.to)}</b><span>${esc(label.addr)}</span><i class="bx__bar" aria-hidden="true"></i></div>` : ''}
    ${card ? `<div class="bx__card" style="${T(-95, d / 2 + 34, 64, 'rotateX(-90deg)')}"><b>${card[0]}</b><span>${card[1]}</span></div>` : ''}`;
  const g = { w, d, h, fs, fl, tw, el };
  const flapT = (f, a) => f === 'n' ? `translate3d(${-w / 2}px,${-d / 2}px,${h + 1.5}px) rotateX(${a}deg)` : f === 's' ? `translate3d(${w / 2}px,${d / 2}px,${h + 1.5}px) rotateZ(180deg) rotateX(${a}deg)`
    : f === 'e' ? `translate3d(${w / 2}px,${-d / 2}px,${h + .5}px) rotateZ(90deg) rotateX(${a}deg)` : `translate3d(${-w / 2}px,${d / 2}px,${h + .5}px) rotateZ(-90deg) rotateX(${a}deg)`;
  g.flaps = (st, part = 'all') => { if (el.isConnected && !el.classList.contains('bx--now') && (part !== 'all' || st !== g.state)) sfx(st === 'open' ? 'flapOpen' : 'flap'); const [as, al] = ANG[st]; el.querySelectorAll('.bx__fl').forEach(f => { const s = f.classList.contains('s'); if (part === 'all' || (part === 'short') === s) f.style.transform = flapT(f.dataset.f, s ? as : al); }); g.state = st; };
  g.angles = (as, al) => { el.classList.add('bx--now'); el.querySelectorAll('.bx__fl').forEach(f => { const sh = f.classList.contains('s'); f.style.transform = flapT(f.dataset.f, sh ? as : al); }); };
  g.tape = on => { if (on && el.isConnected && !el.classList.contains('bx--now')) sfx('tape'); el.querySelector('.bx__tape').style.transform = `translate3d(${-w / 2 - 1}px,${-tw / 2}px,${h + 3}px) scaleX(${on ? 1 : 0})`;
    el.querySelectorAll('.bx__tend').forEach(t => t.style.transform = `translate3d(${t.dataset.t === 'e' ? w / 2 + 1 : -w / 2 - 1}px,${-tw / 2}px,${h + 1}px) rotateZ(90deg) rotateX(-90deg) scaleY(${on ? 1 : 0})`); };
  const lblT = (z = 0, r = -1.5, s = 1) => `translate3d(${-w * .38}px,${tw / 2 + 6}px,${h + 4 + z}px) rotateZ(${r}deg) scale(${s})`;
  g.label = on => { const l = el.querySelector('.bx__lbl'); if (l) { l.style.transform = lblT(); l.style.opacity = on ? 1 : 0; } };
  g.slap = () => { const l = el.querySelector('.bx__lbl'); if (!l) return; sfx('slap', { t: .2 }); l.style.opacity = 1; l.animate([{ transform: lblT(160, -16, 1.5), opacity: 0 }, { transform: lblT(0, 2, .96), opacity: 1, offset: .7 }, { transform: lblT() }], { duration: 300, easing: 'cubic-bezier(.3,0,.3,1)' }); };
  g.noAnim = on => el.classList.toggle('bx--now', on);
  g.noAnim(true); g.flaps(state); g.tape(taped); g.label(taped); requestAnimationFrame(() => requestAnimationFrame(() => g.noAnim(false)));
  return g;
}

const totals = (items, code, how, phone) => { const sub = items.reduce((a, i) => a + lineP(i), 0), c = code ? applyCode(code, items, phone) : null, ok = c && !c.err;
  const disc = ok ? c.disc : 0, ship = how === 'pick' || (ok && c.free) || sub - disc >= SHIP_FREE ? 0 : SHIP; return { sub, disc, ship, total: sub - disc + ship, c }; };

/* ---------- camera helper for a CSS 3D stage ---------- */
function stage(view, world) {
  const cam = { tilt: 56, k: 1, fx: 0, fy: 0, fz: 0, X: 0, Y: 0 }, tgt = { ...cam };
  const ws = [].concat(world), put = () => { const t = `translate(${cam.X}px,${cam.Y}px) scale(${cam.k}) rotateX(${cam.tilt}deg) translate3d(${-cam.fx}px,${-cam.fy}px,${-cam.fz}px)`; for (const w of ws) w.style.transform = t; };
  return { cam, tgt, put, snap() { Object.assign(cam, tgt); put(); },
    step(dt, rate = .12) { const f = 1 - Math.pow(1 - rate, dt); let moving = false; for (const k in tgt) { const d = tgt[k] - cam[k]; if (Math.abs(d) > .001) { cam[k] += d * f; moving = true; } else cam[k] = tgt[k]; } if (moving) put(); return moving; } };
}


/* warehouse: real CSS 3D racks, sacks and boxes behind the packing table. Built once per layout; nothing animates,
   only the camera moves, so phones just re-composite. Faces are lit: top light, front base, sides dark. */
const mixc = (h, t, k) => { const a = parseInt(h.slice(1), 16), b = parseInt(t.slice(1), 16), c = s => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k); return `rgb(${c(16)},${c(8)},${c(0)})`; };
function cub(x, y, z, w, d, h, col, o = {}) { // (x,y) = back-left corner, z = base; camera looks from +y
  const f = (cls, W, H, tr, bg) => `<i class="wh ${o.cls || ''} ${cls}" style="width:${W}px;height:${H}px;transform:${tr};background:${bg}"></i>`;
  const LT = 'linear-gradient(rgba(255,255,255,.3),rgba(255,255,255,0) 9px),', FR = 'linear-gradient(rgba(255,255,255,.22),rgba(255,255,255,0) 6px,rgba(0,0,0,0) 55%,rgba(0,0,0,.24)),';
  let s = o.noTop ? '' : f('t', w, d, `translate3d(${x}px,${y}px,${z + h}px)`, 'linear-gradient(rgba(0,0,0,.12),rgba(255,255,255,.08) 60%,rgba(255,255,255,.35) calc(100% - 2px),rgba(0,0,0,.1) calc(100% - 2px)),' + (o.top || '') + mixc(col, '#ffffff', .22));
  s += f('', w, h, `translate3d(${x}px,${y + d}px,${z + h}px) rotateX(-90deg)`, FR + (o.front || '') + col);
  if (o.sides !== false) { const sd = mixc(col, '#000000', .3);
    s += f('', d, h, `translate3d(${x}px,${y}px,${z + h}px) rotateZ(90deg) rotateX(-90deg)`, LT + sd) + f('', d, h, `translate3d(${x + w}px,${y}px,${z + h}px) rotateZ(90deg) rotateX(-90deg)`, LT + sd); }
  return s;
}
/* big flat surfaces are canvases at a fixed low resolution: the browser keeps their pixels as-is instead of
   rasterising huge 3D layers at screen density, which ran phones out of graphics memory (faces vanished mid-slide) */
const csh = (x, y, z, w, d, k = .45) => `<i class="wh whsh" style="width:${w + 40}px;height:${d + 40}px;transform:translate3d(${x - 20}px,${y - 14}px,${z + .6}px);background:radial-gradient(closest-side,rgba(30,15,0,${k}),rgba(30,15,0,${k * .5}) 60%,transparent)"></i>`;
const cv = (kind, W, H, R, tr, cls = '') => `<canvas class="wh cv ${cls}" data-cv="${kind}" data-r="${R}" width="${Math.max(2, Math.round(W * R))}" height="${Math.max(2, Math.round(H * R))}" style="width:${W}px;height:${H}px;transform:${tr}"></canvas>`;
const PAINT = {
  // plain back wall: one soft warm tone, a gentle light from above, no pattern
  // shelving wall full of packs: soft back boards, light wood shelves, the shop's real packs drawn on as they load
  /* shelving wall full of packs, laid out like a real shop shelf: each product stands in a group of 3 facings, every pack's
     base sits on the shelf (the transparent margin around each picture is trimmed first), the shelf's front lip covers
     the bottoms, and a price strip runs along the lip */
  shelves(c, W, H) { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#EFE3CE'); g.addColorStop(1, '#E0D0B4'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const ROW = 270, PH = 160, LIP = 26, BAY = 620, rows = []; for (let y = H - 30; y - PH > 20; y -= ROW) rows.push(y);
    const lip = () => rows.forEach(y => { c.fillStyle = '#C99A62'; c.fillRect(0, y - 4, W, LIP); c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(0, y - 4, W, 3);
      c.fillStyle = 'rgba(70,40,10,.4)'; c.fillRect(0, y + LIP - 6, W, 2); const sg = c.createLinearGradient(0, y + LIP - 4, 0, y + LIP + 50); sg.addColorStop(0, 'rgba(70,45,15,.3)'); sg.addColorStop(1, 'rgba(70,45,15,0)'); c.fillStyle = sg; c.fillRect(0, y + LIP - 4, W, 54); });
    const uprights = () => { for (let x = 0; x < W; x += BAY) { c.fillStyle = '#BFA380'; c.fillRect(x, 0, 12, H); c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(x, 0, 3, H); } };
    // the back of each shelf: a darker band where the packs stand, so they read as standing in a cubby, not stuck on the wall
    rows.forEach(y => { const bg = c.createLinearGradient(0, y - PH - 40, 0, y); bg.addColorStop(0, 'rgba(90,60,25,0)'); bg.addColorStop(1, 'rgba(90,60,25,.16)'); c.fillStyle = bg; c.fillRect(0, y - PH - 40, W, PH + 40); });
    uprights(); lip();
    const L = PRODUCTS.filter(p => !p.hidden); if (!L.length) return;
    const imgs = L.map(p => { const im = new Image(); im.src = thumb(p.id); return im; });
    const trim = im => { const w = im.naturalWidth, h = im.naturalHeight, t = document.createElement('canvas'); t.width = w; t.height = h; const x = t.getContext('2d'); x.drawImage(im, 0, 0);
      const d = x.getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = 0, y1 = 0;
      for (let y = 0; y < h; y += 2) for (let xx = 0; xx < w; xx += 2) if (d[(y * w + xx) * 4 + 3] > 40) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      return x1 > x0 ? [x0, y0, x1 - x0 + 2, y1 - y0 + 2] : [0, 0, w, h]; };
    const draw = () => { const ok = imgs.map(im => im.naturalWidth ? [im, trim(im)] : null).filter(Boolean); if (!ok.length) return;
      c.fillStyle = g; c.fillRect(0, 0, W, H); rows.forEach(y => { const bg = c.createLinearGradient(0, y - PH - 40, 0, y); bg.addColorStop(0, 'rgba(90,60,25,0)'); bg.addColorStop(1, 'rgba(90,60,25,.16)'); c.fillStyle = bg; c.fillRect(0, y - PH - 40, W, PH + 40); });
      uprights();
      rows.forEach((y, ri) => { let k = ri * 2;
        for (let bx = 0; bx < W; bx += BAY) { let x = bx + 20;
          while (true) { const [im, [sx, sy, sw, sh]] = ok[k % ok.length], h = PH, w = h * sw / sh;
            if (x + 3 * (w + 3) > bx + BAY - 8) break;
            for (let f = 0; f < 3; f++) { const fx = x + f * (w + 3);
              c.fillStyle = 'rgba(60,35,10,.28)'; c.beginPath(); c.ellipse(fx + w / 2, y + 2, w * .52, 7, 0, 0, Math.PI * 2); c.fill(); // contact shadow on the shelf
              c.drawImage(im, sx, sy, sw, sh, fx, y + 10 - h, w, h); }
            k++; x += 3 * (w + 3) + 14; } } });
      lip();
      // price strips on the lip, one under each group
      rows.forEach(y => { for (let bx = 0; bx < W; bx += BAY) for (let x = bx + 40; x < bx + BAY - 60; x += 150) { c.fillStyle = '#FFFCF4'; c.fillRect(x, y + 2, 44, 14); c.fillStyle = '#E34B2E'; c.fillRect(x, y + 2, 10, 14); } }); };
    let left = imgs.length; imgs.forEach(im => { const done = () => { if (--left === 0) draw(); }; if (im.complete) done(); else { im.onload = done; im.onerror = done; } }); },
  plain(c, W, H) { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#F3E9D8'); g.addColorStop(.75, '#EADCC4'); g.addColorStop(1, '#DCCBAE'); c.fillStyle = g; c.fillRect(0, 0, W, H); },
  floor(c, W, H) { c.fillStyle = '#8F8473'; c.fillRect(0, 0, W, H); for (let x = 315; x < W; x += 630) glow(c, x, H * .45, 330, 380, 'rgba(255,240,200,.3)');
    c.fillStyle = 'rgba(0,0,0,.18)'; for (let x = 238; x < W; x += 240) c.fillRect(x, 0, 2, H);
    const g = c.createLinearGradient(0, 0, 0, H * .6); g.addColorStop(0, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); },
  // the cashier counter top: long warm planks with grain, darker seams, a soft light pool in the middle
  counter(c, W, H) { c.fillStyle = '#C98B4E'; c.fillRect(0, 0, W, H); let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let y = 0; y < H; y += 96) { c.fillStyle = `rgba(${rnd() < .5 ? '255,230,190' : '90,50,20'},${(.04 + rnd() * .08).toFixed(3)})`; c.fillRect(0, y, W, 96);
      c.strokeStyle = 'rgba(90,50,20,.18)'; c.lineWidth = 1.2; for (let k = 0; k < 7; k++) { const yy = y + 8 + rnd() * 80; c.beginPath(); c.moveTo(0, yy); for (let x = 0; x <= W; x += 120) c.lineTo(x, yy + Math.sin(x / 180 + k) * 3); c.stroke(); }
      c.fillStyle = 'rgba(40,20,5,.55)'; c.fillRect(0, y, W, 3); for (let x = (rnd() * 700) | 0; x < W; x += 700 + ((rnd() * 500) | 0)) c.fillRect(x, y, 3, 96); }
    glow(c, W * (900 / W), H * .45, 520, 420, 'rgba(255,240,205,.32)'); edge(c, W, H, 3); },
  mat(c, W, H) { c.fillStyle = '#55695E'; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(255,255,255,.07)';
    for (let x = 0; x < W; x += 24) c.fillRect(x, 0, 1, H); for (let y = 0; y < H; y += 24) c.fillRect(0, y, W, 1);
    c.fillStyle = 'rgba(255,255,255,.16)'; for (let x = 0; x < W; x += 120) c.fillRect(x, 0, 2, H); for (let y = 0; y < H; y += 120) c.fillRect(0, y, W, 2); edge(c, W, H, 3); }
};
function glow(c, x, y, rx, ry, col, mid) { c.save(); c.translate(x, y); c.scale(1, ry / rx); const g = c.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, col); if (mid) g.addColorStop(.6, mid); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(-rx, -rx, rx * 2, rx * 2); c.restore(); }
function edge(c, W, H, b) { c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = Math.min(b, 1.5); c.strokeRect(b / 2, b / 2, W - b, H - b); }
function paintCv(root) { root.querySelectorAll('canvas[data-cv]:not([data-done])').forEach(el => { const R = +el.dataset.r, W = parseFloat(el.style.width), H = parseFloat(el.style.height), c = el.getContext('2d'); if (!c) return;
  c.scale(el.width / W, el.height / H); PAINT[el.dataset.cv](c, W, H, 0); el.dataset.done = 1; }); }
/* till + card reader stand on the counter (the small counter sign went: from the front the basket hides it, and the wall sign says it), so they live in the boxes' world (the counter would hide them otherwise) */
function till() {
  const keys = 'repeating-linear-gradient(90deg,transparent 0 6px,rgba(0,0,0,.35) 6px 8px) 18px 38px/96px 54px no-repeat,repeating-linear-gradient(transparent 0 11px,rgba(0,0,0,.35) 11px 13px) 18px 38px/96px 54px no-repeat,linear-gradient(#5A544C,#5A544C) 18px 38px/96px 54px no-repeat,';
  return csh(70, -400, 0, 150, 110) + csh(-210, -330, 0, 52, 72, .35)
    + cub(70, -400, 0, 150, 110, 56, '#2E2A26', { cls: 'tl', top: keys, front: 'linear-gradient(transparent 58%,rgba(0,0,0,.6) 58% 61%,rgba(255,255,255,.12) 61% 63%,transparent 63%),linear-gradient(#8A8178,#8A8178) 82% 30%/10% 8% no-repeat,' })
    + cub(96, -392, 56, 100, 18, 70, '#3A3530', { cls: 'tl', front: 'linear-gradient(155deg,rgba(255,255,255,.45),rgba(255,255,255,0) 40%) 50% 40%/76% 46% no-repeat,radial-gradient(ellipse at 50% 40%,#BDF0A0,#7FC95C) 50% 40%/76% 46% no-repeat,linear-gradient(#1C1916,#1C1916) 50% 40%/84% 58% no-repeat,' })
    + cub(184, -372, 56, 30, 30, 26, '#F4ECDD', { cls: 'tl' })
    + cub(-210, -330, 0, 52, 72, 22, '#3A3530', { cls: 'tl', top: 'linear-gradient(#1C1916,#1C1916) 50% 22%/70% 30% no-repeat,repeating-linear-gradient(90deg,transparent 0 9px,rgba(255,255,255,.18) 9px 11px) 50% 78%/70% 30% no-repeat,', front: 'linear-gradient(#F1CD7E,#F1CD7E) 50% 50%/70% 40% no-repeat,' });
}
const CZ = 400, CK = .78; // top of the cashier picture and its scale (the picture is 400 × 600)
const ZS = 250; // zone seam: left = cashier (wood counter), right = where the paid boxes stand (packing mat)
/* the room behind the counter: a wall of shelves full of packs, the cashier standing behind the counter, a plain wall above */
function warehouse(x0, x1) {
  // the wall and floor run well past both ends so no dark gap shows at the screen edges
  const FZ = -90, WY = -1520, M = 2400, W = x1 - x0 + 2 * M;
  const SY = -1060, SH = 1180; // shelving: closer than the wall, tall enough to fill the view behind the cashier
  return cv('plain', W, 1600, .1, `translate3d(${x0 - M}px,${WY}px,${FZ + 1600}px) rotateX(-90deg)`) + cv('floor', W, -420 - WY, .2, `translate3d(${x0 - M}px,${WY}px,${FZ}px)`)
    + cv('shelves', W, SH, .34, `translate3d(${x0 - M}px,${SY}px,${FZ + SH}px) rotateX(-90deg)`)
    // she stands just behind the counter, right behind the basket; the counter top hides her below the waist
    + `<div class="bxcs" style="transform:translate3d(${-200 * CK + 30}px,-560px,${CZ}px) rotateX(-90deg) scale(${CK})">${CASHIER_SVG}</div>`;
}

/* ================= CART PAGE ================= */
export function mountCart(app) {
  app.innerHTML = `<section class="bxt" id="bxt" aria-label="ตะกร้าและออเดอร์ของฉัน">
    <div class="bxt__view" id="bxView"><div class="bxt__world" id="bxWhW" aria-hidden="true"><div class="bxt__wh" id="bxWh"></div></div><div class="bxt__world" id="bxWorld"><div id="bxMatW"></div></div></div>
    <div class="bxt__head"><p class="bxt__k disp">MY CART · กล่องของฉัน</p><h1 class="bxt__h disp">YOUR BOXES</h1>
</div>
    <div class="bxt__nav" id="bxNav"><button type="button" class="bxt__arr" data-mv="-1" aria-label="กล่องก่อนหน้า">←</button><button type="button" class="bxt__arr" data-mv="1" aria-label="กล่องถัดไป">→</button></div>
    <div class="bxt__bar" id="bxBar"></div>
    <button type="button" class="bxt__back" id="bxBack" hidden>← กลับไปที่โต๊ะ</button>
    <aside class="bxp" id="bxPanel" aria-live="polite"></aside>
    <aside class="bxp bxl on" id="bxList" aria-label="สินค้าในตะกร้า" aria-live="polite"></aside>
    <div class="bxok" id="bxOk" role="alertdialog" aria-modal="true" aria-labelledby="bxOkH" hidden></div>
  </section>`;
  const pop = document.createElement('div'); pop.className = 'cop'; pop.hidden = true;
  pop.innerHTML = `<div class="cop__bg" data-x></div><div class="cop__win" role="dialog" aria-modal="true" aria-labelledby="copH" data-lenis-prevent>
    <header class="cop__hd"><div><p class="co__k disp">CHECKOUT</p><h2 id="copH">ชำระเงิน</h2></div><button type="button" class="cop__x" data-x aria-label="ปิดหน้าต่างชำระเงิน">✕</button></header><div class="cop__body"></div></div>`;
  document.body.appendChild(pop);
  let co = null, popFrom = null;
  function payOpen(from) {
    if (!cartCount() || co) return; popFrom = from; pop.hidden = false; document.documentElement.classList.add('cop-on'); lenis?.stop();
    co = mountCheckout(pop.querySelector('.cop__body')); sfx('open');
    pop.querySelector('.cop__win').scrollTop = 0; requestAnimationFrame(() => pop.classList.add('on')); pop.querySelector('.cop__x').focus({ preventScroll: true });
  }
  function payClose(placed) {
    if (!co) return; const c = co; co = null; pop.classList.remove('on'); document.documentElement.classList.remove('cop-on'); lenis?.start();
    const end = () => { if (co) return; c.destroy(); pop.querySelector('.cop__body').innerHTML = ''; pop.hidden = true; };
    if (placed || RM) end(); else setTimeout(end, 260);
    if (!placed) popFrom?.focus?.({ preventScroll: true });
  }
  pop.addEventListener('click', e => { if (e.target.closest('[data-x],[data-cart]')) { e.preventDefault(); payClose(); } });
  pop.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); payClose(); } });
  app.addEventListener('click', e => { const b = e.target.closest('[data-pay]'); if (b) payOpen(b); });
  const $ = s => app.querySelector(s), view = $('#bxView'), world = $('#bxWorld'), panel = $('#bxPanel'), list = $('#bxList'), st = stage(view, [$('#bxWhW'), world]);
  const GAP = 420; let boxes = [], focus = -1, scroll = 0, sTarget = 0, raf = 0, last = performance.now();

  let seen = null; // packs already in the cart box; new ones drop in when the box is open
  function drop(g) {
    const now = new Set([...g.el.querySelectorAll('.bx__it')].map(i => i.dataset.k)), old = seen; seen = now;
    if (!old || RM) return;
    let d = 0; g.el.querySelectorAll('.bx__it').forEach(img => { if (old.has(img.dataset.k)) return;
      const [x, y, z, rot] = img.dataset.t.split(',').map(Number), up = img.dataset.up ? 'rotateX(-90deg) ' : '', at = (zz, rr, sc = 1) => `translate3d(${x}px,${y}px,${zz}px) ${up}rotate(${rr}deg) scale(${sc})`;
      img.animate([{ transform: at(z + g.h + 340, rot - 50, 1.15), opacity: 0, easing: 'cubic-bezier(.55,0,1,.45)' }, { opacity: 1, offset: .12 },
        { transform: at(z, rot + 6, 1), offset: .62, easing: 'cubic-bezier(0,.5,.5,1)' }, { transform: at(z + 22, rot - 3, 1), offset: .8, easing: 'cubic-bezier(.5,0,1,.5)' }, { transform: at(z, rot) }],
        { duration: 720, delay: d, fill: 'backwards' }); sfx('bkdrop', { t: (d + 450) / 1000 }); d += 90; });
  }
  function build() {
    world.querySelectorAll('.bx').forEach(b => b.remove());
    const it = cartItems(), list = orders().filter(o => statusKey(o) !== 'cancelled');
    const cb = makeBox({ basket: true, items: it, state: 'open', tag: 'ยังไม่ชำระ' });
    boxes = [{ kind: 'cart', g: cb }].concat(list.map(o => ({ kind: 'order', o, g: makeBox({ items: o.items, state: 'closed', taped: true, tag: '#' + o.no, label: { to: o.name, addr: o.how === 'pick' ? 'รับที่' + (STORES.find(s => s.id === o.store)?.th || 'สาขา') : `${o.addr} ${o.zip}`, no: o.no }, card: ['#' + o.no + ' · ' + statusOf(o), `${thDate(o.at)} · ${baht(o.total)}`] }) })));
    boxes.forEach((b, i) => { b.x = i * GAP; b.g.el.dataset.i = i; b.g.el.style.transform = `translate3d(${b.x}px,0,0)`; world.appendChild(b.g.el); if (focus >= 0 && i !== focus) b.g.el.classList.add('away'); });
    const x0 = -900, x1 = (boxes.length - 1) * GAP + 900, wk = x0 + '|' + x1;
    if ($('#bxWh').dataset.k !== wk) { $('#bxWh').dataset.k = wk; $('#bxWh').innerHTML = warehouse(x0, x1); paintCv($('#bxWh'));
      const mw = $('#bxMatW'); mw.innerHTML = cv('counter', ZS - x0, 1500, .5, `translate3d(${x0}px,-420px,0)`, 'bxt__mat') + cv('mat', x1 - ZS, 1500, .5, `translate3d(${ZS}px,-420px,0)`, 'bxt__mat'); paintCv(mw); world.querySelectorAll(':scope>.bxt__mat').forEach(m => m.remove()); world.querySelector(':scope>.bxt__till')?.remove();
      const td = document.createElement('div'); td.className = 'bxt__till'; td.innerHTML = till(); world.prepend(td); world.prepend(...mw.children); }
    drop(cb); drawList();
    const n0 = boxes.length - 1; $('#bxNav').hidden = n0 < 1;
    const n = cartCount();
    $('#bxBar').innerHTML = n ? `<button type="button" class="bxt__go" data-pay>ชำระเงิน →</button>` : `<a class="bxt__go" href="#shop">ไปร้านค้า →</a>`;
  }
  // the widest box on the table sets the zoom: about two-thirds of a phone, a third of a big screen, never taller than the view allows
  const bigW = () => Math.max(220, ...boxes.map(b => b.g.w));
  const maxS = () => (boxes.length - 1) * GAP;
  function pose() {
    const W = view.clientWidth, H = view.clientHeight, ph = W < 760, t = st.tgt;
    if (focus < 0) { Object.assign(t, { tilt: ph ? 76 : 78, k: ph ? clamp(Math.min(W * .64 / bigW(), H / 760), .6, 1.15) : clamp(Math.min(W * (W < 1100 ? .5 : .36) / bigW(), H / 640), .6, 1.6), fx: scroll, fy: ph ? 10 : 40, fz: 70, X: ph ? W / 2 : (W - 470) / 2, Y: H * (ph ? .58 : .56) }); return; }
    const b = boxes[focus], g = b.g, open = b.kind === 'cart' || b.cut, fw = g.w + (open ? 2 * g.fs : 0), fd = open ? g.d * 2 : g.d * 1.2;
    const aw = ph ? W - 24 : W - 470, ah = ph ? H * .33 : H - 190, k = Math.min(aw / fw, ah / fd, 2.2) * .9;
    Object.assign(t, { tilt: 7, k, fx: b.x, fy: 0, fz: g.h, X: ph ? W / 2 : aw / 2 + 12, Y: ph ? 96 + ah / 2 : 120 + ah / 2 });
  }
  // one timeline drives the camera glide and the flaps, so the box finishes opening as the top view arrives
  let tw = null;
  const sm = (a, b, p) => easeIO(clamp((p - a) / (b - a)));
  let lastIdx = 0; const stepIf = () => { const i = Math.round(sTarget / GAP); if (i !== lastIdx) { lastIdx = i; sfx('step', { i }); } };
  function glide(kind, g, dur, done) { kick(); if (!RM && dur > 300) { sfx(kind === 'open' ? 'open' : 'close'); if (g && !g.el.classList.contains('bx--bk')) { const D = dur / 1000; if (kind === 'open') { sfx('flapOpen', { t: D * .25 }); sfx('flapOpen', { t: D * .55 }); } else { sfx('flap', { t: D * .42 }); sfx('flap', { t: D * .78 }); } } }
    const from = { ...st.cam }; pose(); const to = { ...st.tgt };
    if (RM) { Object.assign(st.cam, to); st.put(); if (g) g.flaps(kind === 'open' ? 'open' : 'closed'); done?.(); return; }
    tw = { t0: performance.now(), dur, from, to, kind, g, done };
  }
  function runTw(now) {
    const p = clamp((now - tw.t0) / tw.dur), e = easeIO(p), { from, to, g } = tw;
    for (const k in to) st.cam[k] = from[k] + (to[k] - from[k]) * e; st.put();
    if (g) { const [S, L] = ANG.open;
      if (tw.kind === 'open') g.angles(S * sm(.42, .95, p), L * sm(.18, .72, p));
      else g.angles(S * (1 - sm(0, .45, p)), L * (1 - sm(.3, .8, p))); }
    if (p >= 1) { const t = tw; tw = null; if (g) { g.state = t.kind === 'open' ? 'open' : 'closed'; g.el.classList.remove('bx--now'); } t.done?.(); }
  }
  // the loop sleeps once the camera settles (no frames drawn while idle) and any input wakes it
  function kick() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }
  // adaptive quality: if frames run slow while the camera moves, drop the small warehouse props (level 1, then 2)
  let qN = 0, qT = 0, qLv = +(sessionStorage.getItem('aap-q') || 0);
  const setQ = l => { qLv = l; $('#bxWh').classList.toggle('lq1', l >= 1); $('#bxWh').classList.toggle('lq2', l >= 2); try { sessionStorage.setItem('aap-q', l); } catch {} };
  const sample = ms => { if (qLv >= 2 || ms > 200) return; qN++; qT += ms; if (qN >= 36) { if (qT / qN > 21) setQ(qLv + 1); qN = qT = 0; } };
  function loop(now) { raf = requestAnimationFrame(loop); const ms = now - last, dt = Math.min(3, ms / 16.667); last = now; if (focus < 0 && Math.abs(sTarget - scroll) > 1) sample(ms);
    if (tw) { runTw(now); return; }
    if (focus < 0) { const d = sTarget - scroll; scroll = Math.abs(d) < .05 ? sTarget : scroll + d * (1 - Math.pow(1 - .1, dt)); pose(); }
    if (!st.step(dt, focus < 0 ? .16 : .1) && scroll === sTarget && !drag) { cancelAnimationFrame(raf); raf = 0; } }

  function open(i) {
    if (tw || busy) return; focus = i; const b = boxes[i];
    boxes.forEach((x, k) => x.g.el.classList.toggle('away', k !== i));
    $('#bxt').classList.add('focus'); drawPanel();
    glide('open', b.kind === 'cart' ? b.g : null, 1150, () => { $('#bxBack').hidden = false; panel.classList.add('on'); });
  }
  /* cancel an order: peel the label, a box cutter slits the tape, the flaps open,
     the packs fly back up to the warehouse shelves and the empty box folds away */
  let busy = false;
  let qk = false; // quick: reduced motion, rush mode, or the customer tapped to skip
  const wait = ms => new Promise(res => setTimeout(res, RM || qk ? 0 : ms));
  const glideP = (kind, g, dur) => new Promise(res => glide(kind, g, dur, res));
  // cancel window: one hour after ordering, shown as a live countdown in the order panel
  const CANCEL_MS = 36e5, leftMs = o => CANCEL_MS - (Date.now() - o.at), canCancel = o => !o.cloud && leftMs(o) > 0 && statusKey(o) === 'new';
  const mmss = ms => { const t = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
  const tick = setInterval(() => { const b = boxes[focus]; if (!b || b.kind !== 'order' || busy) return; const el = panel.querySelector('[data-left]'); if (!el) return;
    const l = leftMs(b.o); if (l <= 0) { drawPanel(); return; } el.textContent = mmss(l); panel.querySelector('.bxp__win i').style.width = (l / CANCEL_MS * 100) + '%'; }, 1000);
  const okEl = $('#bxOk');
  function showOk(o) {
    okEl.innerHTML = `<div class="bxok__card"><span class="bxok__ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>
      <p class="bxok__k disp">CANCELLED</p><h2 class="bxok__h" id="bxOkH">ยกเลิกสำเร็จแล้ว</h2>
      <p>ออเดอร์ <b>#${esc(o.no)}</b> ถูกยกเลิกแล้ว ของทั้งหมดกลับขึ้นชั้นเรียบร้อย</p>
      <p class="bxok__pay">${o.pay === 'cod' ? 'ออเดอร์นี้ยังไม่ได้เก็บเงิน ไม่มีค่าใช้จ่ายใดๆ' : `คืนเงิน <b>${baht(o.total)}</b> เข้าพร้อมเพย์ภายใน 3–5 วันทำการ`}</p>
      <div class="bxok__row"><button type="button" class="auth__go" data-ok>ตกลง</button><a class="bxp__cxb" href="#shop" data-ok>ไปร้านค้า</a></div></div>`;
    okEl.hidden = false; requestAnimationFrame(() => okEl.classList.add('on')); okEl.querySelector('button').focus({ preventScroll: true });
  }
  const hideOk = () => { okEl.classList.remove('on'); setTimeout(() => okEl.hidden = true, RM ? 0 : 220); };
  okEl.addEventListener('click', e => { if (e.target === okEl || e.target.closest('[data-ok]')) hideOk(); });
  async function cancelOrder() {
    const i = focus, b = boxes[i], g = b.g, el = g.el, o = b.o; if (!b || b.kind !== 'order' || busy || tw) return;
    busy = true; qk = RM || fast(); const offSkip = onSkip(() => { qk = true; hush(); if (tw) tw.dur = 1; el.querySelectorAll('*').forEach(n => n.getAnimations().forEach(x => x.finish())); el.getAnimations().forEach(x => x.finish()); }); const hint = qk ? null : document.body.appendChild(Object.assign(document.createElement('p'), { className: 'pk__skip bxskip', textContent: 'แตะเพื่อข้าม' })); panel.classList.remove('on'); $('#bxBack').hidden = true; if (scrollY) scrollTo({ top: 0, behavior: qk ? 'auto' : 'smooth' });
    await wait(250);
    // 1. label peels off and flutters away
    const lbl = el.querySelector('.bx__lbl');
    if (lbl && !qk) { sfx('peel'); const t0 = lbl.style.transform; await lbl.animate([{ transform: t0, opacity: 1 }, { transform: t0 + ' translateZ(30px) rotateX(-25deg) rotateZ(-6deg)', opacity: 1, offset: .35 }, { transform: t0 + ' translate3d(-60px,-120px,220px) rotateX(-70deg) rotateZ(-30deg)', opacity: 0 }], { duration: 520, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' }).finished; }
    if (lbl) lbl.style.visibility = 'hidden';
    // 2. box cutter drops in at the left end of the seam and slides along the tape, the slit grows behind it
    const z = g.h + 4, slit = document.createElement('i'), cut = document.createElement('div');
    slit.className = 'bx__slit'; slit.style.cssText = `width:${g.w + 2}px;transform:translate3d(${-g.w / 2 - 1}px,-1.5px,${z}px) scaleX(0)`;
    cut.className = 'bx__cut'; cut.innerHTML = CUTTER; el.append(slit, cut);
    const ct = (x, zz, rz = 0) => `translate3d(${x - 96}px,-15px,${zz}px) rotateZ(${rz}deg)`;
    if (!qk) {
      sfx('cutterIn');
      await cut.animate([{ transform: ct(-g.w / 2 - 60, z + 160, -25), opacity: 0 }, { opacity: 1, offset: .4 }, { transform: ct(-g.w / 2 - 6, z + 6, 0) }], { duration: 420, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' }).finished;
      const D = 260 + g.w * 2.4, e = 'cubic-bezier(.45,0,.4,1)'; sfx('slice', { d: D / 1000 });
      slit.animate([{ transform: slit.style.transform }, { transform: `translate3d(${-g.w / 2 - 1}px,-1.5px,${z}px) scaleX(1)` }], { duration: D, easing: e, fill: 'forwards' });
      await cut.animate([{ transform: ct(-g.w / 2 - 6, z + 6) }, { transform: ct(-g.w / 6, z + 4, 2), offset: .35 }, { transform: ct(g.w / 6, z + 6, -2), offset: .7 }, { transform: ct(g.w / 2 + 8, z + 4) }], { duration: D, easing: e, fill: 'forwards' }).finished;
      sfx('cutterOut'); cut.animate([{ transform: ct(g.w / 2 + 8, z + 4) }, { transform: ct(g.w / 2 + 90, z + 200, 30), opacity: 0 }], { duration: 420, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' });
    }
    // 3. tape splits onto the two long flaps, flaps open (long first, then short)
    el.classList.add('cut'); slit.remove(); b.cut = true; sfx('snap');
    await glideP('open', g, qk ? 1 : 1100); cut.remove();
    await wait(150);
    // 4. packs fly back up to the shelves while the camera pulls back to the table
    focus = -1; sTarget = scroll = b.x;
    boxes.forEach(x => x.g.el.classList.remove('away'));
    const flyCam = glideP('close', null, qk ? 1 : 1500);
    const its = [...el.querySelectorAll('.bx__it')];
    if (!qk) its.forEach((_, k) => { sfx('fly', { t: (650 + k * 80) / 1000 }); sfx('shelf', { t: (650 + k * 80 + 1410) / 1000 }); });
    const flights = its.map((img, k) => { const [x, y, zz, rot] = img.dataset.t.split(',').map(Number), up = img.dataset.up ? 'rotateX(-90deg) ' : '', at = (X, Y, Z, R, S = 1) => `translate3d(${X}px,${Y}px,${Z}px) ${up}rotate(${R}deg) scale(${S})`;
      const tx = x + (((k * 53) % 9) - 4) * 40, lv = [0, 230, 460][k % 3], ty = -1330 + 150 - 70, tz = -90 + lv + 30;
      return qk ? null : img.animate([{ transform: at(x, y, zz, rot) }, { transform: at(x, y, zz + g.h + 60, rot + 20, 1.1), offset: .2, easing: 'cubic-bezier(.3,0,.5,1)' },
        { transform: at((x + tx) / 2, (y + ty) / 2, Math.max(zz, tz) + 520, rot + 120, 1.05), offset: .6, easing: 'cubic-bezier(.4,0,.7,1)' },
        { transform: at(tx, ty, tz, 0, .9), opacity: 1, offset: .94 }, { transform: at(tx, ty - 10, tz, 0, .85), opacity: 0 }],
        { duration: 1500, delay: 650 + k * 80, fill: 'forwards' }).finished; });
    await Promise.all([flyCam, ...flights]); $('#bxt').classList.remove('focus');
    // 5. the empty box closes up and folds away
    glide('close', g, qk ? 1 : 700); await wait(720);
    if (!qk) sfx('fold');
    if (!qk) await el.animate([{ transform: el.style.transform, opacity: 1 }, { transform: el.style.transform + ' translateZ(-30px) scale(.4) rotateZ(25deg)', opacity: 0 }], { duration: 480, easing: 'cubic-bezier(.5,0,.8,.3)', fill: 'forwards' }).finished;
    saveOrders(orders().map(x => x.no === o.no ? { ...x, st: 'cancelled', cancelledAt: Date.now(), cancelBy: 'customer' } : x)); moveStock(o.items, 1, o.no, 'ลูกค้ายกเลิก');
    offSkip(); hint?.remove(); busy = false; build(); sTarget = clamp(Math.round(sTarget / GAP) * GAP, 0, maxS()); pose(); kick();
    showOk(o); sfx('cancelled');
  }
  function close() {
    if (focus < 0 || tw || busy) return; const b = boxes[focus];
    sTarget = scroll = b.x; focus = -1; $('#bxBack').hidden = true; panel.classList.remove('on');
    glide('close', b.kind === 'cart' && b.g.state === 'open' ? b.g : null, 950, () => { boxes.forEach(x => x.g.el.classList.remove('away')); $('#bxt').classList.remove('focus'); });
  }
  const line = (i, k, ro) => { const p = byId(i.id); return `<li class="bxp__li"><img src="${thumb(p.id)}" alt=""><div><b>${esc(p.th)}</b><span>${p.sizes[i.s][0]} · ${baht(p.sizes[i.s][1])}</span>
      ${ro ? `<span>× ${i.q}</span>` : `<div class="bxp__step"><button type="button" data-q="${k}" data-d="-1" aria-label="ลด ${esc(p.th)}">−</button><output>${i.q}</output><button type="button" data-q="${k}" data-d="1" aria-label="เพิ่ม ${esc(p.th)}">+</button><button type="button" class="bxp__rm" data-rm="${k}">ลบ</button></div>`}</div><b class="bxp__lp">${baht(lineP(i))}</b></li>`; };
  // what is in the cart: always on screen (beside the basket on a computer, under it on a phone), edit here
  function drawList() {
    const it = cartItems(), t = totals(it, '', 'home'), left = Math.max(0, SHIP_FREE - t.sub);
    list.innerHTML = it.length ? `<h2 class="bxp__h">ในตะกร้า <span>${cartCount()} ชิ้น</span></h2>
        <ul class="bxp__ul">${it.map((i, k) => line(i, k)).join('')}</ul>
        <div class="bxp__ship">${left ? `อีก <b>${baht(left)}</b> ส่งฟรี` : '<b>ได้ส่งฟรีแล้ว</b>'}<div class="meter"><i style="width:${clamp(t.sub / SHIP_FREE) * 100}%"></i></div></div>
        <dl class="bxp__tot"><dt>ยอดสินค้า</dt><dd>${baht(t.sub)}</dd><dt>ค่าส่ง</dt><dd>${t.ship ? baht(t.ship) : 'ฟรี'}</dd><dt class="big">รวม</dt><dd class="big">${baht(t.total)}</dd></dl>
        <button type="button" class="auth__go" data-pay>ชำระเงิน ${baht(t.total)} →</button><p class="bxp__note">ใส่โค้ดส่วนลดได้ตอนชำระเงิน</p>`
      : `<h2 class="bxp__h">ยังไม่มีอะไรในตะกร้า</h2><p>เลือกสูตรที่น้องชอบ แล้วกด "ใส่ตะกร้า" ของจะมาอยู่ในตะกร้านี้</p><a class="auth__go" href="#shop">ไปร้านค้า →</a>`;
  }
  function drawPanel() {
    const b = boxes[focus]; if (!b || b.kind !== 'order') return;
    {
      const o = b.o, s = STORES.find(x => x.id === o.store);
      panel.innerHTML = `<p class="bxp__k disp">ออเดอร์ #${esc(o.no)}</p><h2 class="bxp__h">${statusOf(o)}</h2>${trackHTML(o)}<p class="bxp__meta">สั่งเมื่อ ${thDate(o.at)} · ${o.pay === 'cod' ? (o.how === 'pick' ? 'จ่ายที่ร้าน' : 'เก็บเงินปลายทาง') : o.pay === 'line' ? 'ชำระผ่าน LINE' : 'พร้อมเพย์'}</p>
        ${o.cloud === 'awaiting-payment' ? `<a class="dn__line" href="#order-${esc(o.no)}">ชำระผ่าน LINE ${baht(o.total)} →</a>` : ''}
        <ul class="bxp__ul">${o.items.map((i, k) => line(i, k, true)).join('')}</ul>
        <dl class="bxp__tot">${o.disc ? `<dt>ส่วนลด</dt><dd>−${baht(o.disc)}</dd>` : ''}<dt>ค่าส่ง</dt><dd>${o.ship ? baht(o.ship) : 'ฟรี'}</dd><dt class="big">รวม</dt><dd class="big">${baht(o.total)}</dd></dl>
        <p class="bxp__addr"><b>${o.how === 'pick' ? 'รับที่' : 'ส่งถึง'}</b> ${esc(o.name)} · ${esc(fmtPhone(o.phone))}<br>${esc(o.how === 'pick' ? (s ? s.th + ' · ' + s.addr : '') : o.addr + ' ' + o.zip)}</p>
        <button type="button" class="auth__go" id="bxAgain">สั่งซ้ำ ใส่ตะกร้าทั้งหมด</button>
        ${canCancel(o) ? `<div class="bxp__cx"><p class="bxp__win"><span>ยกเลิกได้อีก <b data-left>${mmss(leftMs(o))}</b> นาที</span><span class="meter"><i style="width:${leftMs(o) / CANCEL_MS * 100}%"></i></span><small>ยกเลิกได้ภายใน 1 ชั่วโมงหลังสั่ง ก่อนร้านเริ่มแพ็กของ</small></p><div id="bxCx"><button type="button" class="bxp__cxb" data-cx="ask">ยกเลิกออเดอร์นี้</button></div></div>`
          : `<p class="bxp__note">เลยเวลายกเลิกแล้ว (ยกเลิกได้ภายใน 1 ชั่วโมงหลังสั่ง) ร้านเริ่มแพ็กของแล้ว ถ้าต้องการเปลี่ยนแปลง ติดต่อสาขาได้เลย</p>`}`;
    }
  }
  list.addEventListener('click', e => { const q = e.target.closest('[data-q]'), rm = e.target.closest('[data-rm]'); if (q) setQty(+q.dataset.q, +q.dataset.d); if (rm) removeLine(+rm.dataset.rm); });
  panel.addEventListener('click', e => {
    const ct = e.target.closest('[data-copytrk]'); if (ct) { const v = ct.dataset.copytrk; (navigator.clipboard?.writeText(v) || Promise.reject()).catch(() => { const i = document.createElement('textarea'); i.value = v; i.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(i); i.select(); try { document.execCommand('copy'); } catch { } i.remove(); }).finally(() => toast('คัดลอกเลขพัสดุแล้ว')); return; }
    const cx = e.target.closest('[data-cx]');
    if (cx) { const box = $('#bxCx'), v = cx.dataset.cx;
      if (v === 'ask') { box.innerHTML = `<p><b>ยกเลิกออเดอร์ #${esc(boxes[focus].o.no)}?</b> ของจะถูกคืนขึ้นชั้น และย้อนกลับไม่ได้</p><div class="bxp__cxrow"><button type="button" class="bxp__cxb red" data-cx="yes">ยืนยัน ยกเลิกเลย</button><button type="button" class="bxp__cxb" data-cx="no">ไม่ยกเลิก</button></div>`; box.querySelector('[data-cx="no"]').focus({ preventScroll: true }); }
      else if (v === 'no') { box.innerHTML = `<button type="button" class="bxp__cxb" data-cx="ask">ยกเลิกออเดอร์นี้</button>`; box.firstChild.focus({ preventScroll: true }); }
      else cancelOrder(); return; }
    if (e.target.id === 'bxAgain') { const o = boxes[focus].o; o.items.forEach(i => byId(i.id) && addToCart(i.id, i.s, i.q)); toast('ใส่ของจากออเดอร์นี้ลงตะกร้าแล้ว'); close(); }
  });
  const cs = () => $('#bxWh .bxcs'); let csT = 0;
  const hop = () => { const e = cs(); if (!e || RM) return; e.classList.remove('talk'); void e.offsetWidth; e.classList.add('talk'); clearTimeout(csT); csT = setTimeout(() => e.classList.remove('talk'), 1300); };
  const off = onCart(() => { build(); pose(); kick(); hop(); });

  // drag / swipe / wheel-x to slide along the table; tap a box to open it
  let drag = null;
  view.addEventListener('pointerdown', e => { if (e.button) return; drag = { x: e.clientX, y: e.clientY, s: sTarget, moved: false, lx: e.clientX, lt: performance.now(), v: 0 }; });
  const onMove = e => { if (!drag || focus >= 0) return; kick(); const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - drag.y)) { drag.moved = true; view.classList.add('drag'); }
    if (drag.moved) { sTarget = clamp(drag.s - dx * 1.3 / st.cam.k, -60, maxS() + 60); const now = performance.now(); drag.v = (e.clientX - drag.lx) / Math.max(1, now - drag.lt); drag.lx = e.clientX; drag.lt = now; } };
  const onUp = e => { if (!drag) return; kick(); const d = drag; drag = null; view.classList.remove('drag');
    if (d.moved) { if (performance.now() - d.lt < 90) sTarget -= d.v * 300 / st.cam.k; sTarget = clamp(Math.round(sTarget / GAP) * GAP, 0, maxS()); stepIf(); return; }
    const bx = e.target.closest?.('.bx'); if (bx && focus < 0 && boxes[+bx.dataset.i]?.kind === 'order') open(+bx.dataset.i); };
  addEventListener('pointermove', onMove, { passive: true }); addEventListener('pointerup', onUp);
  view.addEventListener('wheel', e => { if (focus >= 0 || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); kick(); sTarget = clamp(sTarget + e.deltaX * 1.2, 0, maxS()); clearTimeout(view._w); view._w = setTimeout(() => { sTarget = clamp(Math.round(sTarget / GAP) * GAP, 0, maxS()); kick(); }, 160); }, { passive: false });
  $('#bxNav').addEventListener('click', e => { const b = e.target.closest('[data-mv]'); if (b) { sTarget = clamp(Math.round(sTarget / GAP + +b.dataset.mv) * GAP, 0, maxS()); stepIf(); kick(); } });
  $('#bxBack').onclick = close;
  const onKey = e => { if (co) return; if (e.key === 'Escape') { if (!okEl.hidden) { hideOk(); return; } close(); } if (focus < 0 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) sTarget = clamp(Math.round(sTarget / GAP + (e.key === 'ArrowRight' ? 1 : -1)) * GAP, 0, maxS()), stepIf(), kick(); };
  addEventListener('keydown', onKey);
  const onRs = () => { pose(); kick(); }; addEventListener('resize', onRs);

  build(); setQ(qLv); pose(); st.snap(); raf = requestAnimationFrame(loop);
  { let want = false; try { want = sessionStorage.getItem('aap-pay') === '1'; sessionStorage.removeItem('aap-pay'); } catch {} if (want && cartCount()) setTimeout(() => payOpen(app.querySelector('.bxt__go')), RM ? 0 : 450); }
  // LINE orders: pick up payments made since last time (the open panel redraws with the new status)
  refreshCloudOrders().then(ch => { if (ch && app.isConnected && focus >= 0 && boxes[focus]?.kind === 'order') { const n = orders().find(x => x.no === boxes[focus].o.no); if (n) { boxes[focus].o = n; drawPanel(); } } });
  return {
    v: 'cart',
    // an order placed in the popup goes straight to its order page (the pack scene already covers the screen)
    noWipe: r => !!co?.noWipe?.(r),
    // leaving for anything but checkout: just close the box (no tape)
    leave(r) { if (RM || boxes[0].g.state === 'closed' || boxes[0].g.el.classList.contains('bx--bk')) return; const g = boxes[0].g; g.flaps('closed', 'short'); setTimeout(() => g.flaps('closed', 'long'), 140); return new Promise(res => setTimeout(res, 520)); },
    destroy() { payClose(true); pop.remove(); cancelAnimationFrame(raf); clearInterval(tick); off(); removeEventListener('pointermove', onMove); removeEventListener('pointerup', onUp); removeEventListener('keydown', onKey); removeEventListener('resize', onRs); }
  };
}

/* ================= CHECKOUT ================= */
/* checkout: the payment popup on the cart page (#cart+checkout); there is no separate checkout page any more */
function mountCheckout(app) {
  const it = cartItems();
  const u = me(), book = addrs(), d0 = defAddr(); let how = 'home', pay = cloud ? 'line' : 'pp', code = '', store = STORES[0].id, paying = false, lab = d0?.label || LABELS[0];
  app.innerHTML = `<section class="co co--pop">
    <div class="co__grid">
      <form class="co__form" id="coForm" novalidate>
        <div class="auth__sum" id="coSum" tabindex="-1" role="alert" hidden></div>
        <fieldset class="co__card"><legend><i class="disp">1</i>ผู้รับ</legend>
          ${book.length ? `<div class="co__book"><p class="co__bookh">ที่อยู่ที่บันทึกไว้ <span>แตะเพื่อใช้ ไม่ต้องพิมพ์ใหม่</span></p><div class="co__opts co__bookl" role="radiogroup" aria-label="ที่อยู่ที่บันทึกไว้">${book.map(a => `<label class="co__opt co__ad"><input type="radio" name="book" value="${a.id}" ${a.id === d0.id ? 'checked' : ''}><b><i class="co__adl">${esc(a.label)}</i>${esc(a.name)}${a.def ? '<em>ค่าเริ่มต้น</em>' : ''}</b><span>${esc(fmtPhone(a.phone))} · ${esc(short(a))} ${esc(a.zip)}</span></label>`).join('')}<label class="co__opt co__ad co__adnew"><input type="radio" name="book" value=""><b>+ ที่อยู่ใหม่</b><span>กรอกเอง แล้วบันทึกไว้ได้</span></label></div><a class="co__bookm" href="#profile">จัดการที่อยู่</a></div>` : ''}
          <div class="fld"><label for="cName">ชื่อ-นามสกุล</label><input id="cName" autocomplete="name" value="${esc(u?.name || '')}"><p class="fld__e" id="eName"></p></div>
          <div class="fld"><label for="cPhone">เบอร์มือถือ</label><input id="cPhone" type="tel" inputmode="numeric" autocomplete="tel" placeholder="08x-xxx-xxxx" value="${esc(u ? fmtPhone(u.phone) : '')}"><p class="fld__h">ให้คนส่งของโทรหาได้</p><p class="fld__e" id="ePhone"></p></div></fieldset>
        <fieldset class="co__card"><legend><i class="disp">2</i>รับของแบบไหน</legend>
          <div class="co__opts" role="radiogroup" aria-label="วิธีรับของ">
            <label class="co__opt"><input type="radio" name="how" value="home" checked><b>ส่งถึงบ้าน</b><span>ถึงใน 1–2 วัน · ${baht(SHIP)} ฟรีเมื่อครบ ${baht(SHIP_FREE)}</span></label>
            <label class="co__opt"><input type="radio" name="how" value="pick"><b>รับที่สาขา</b><span>พร้อมรับใน 2 ชม. · ฟรี</span></label></div>
          <div id="coHome"><div class="fld"><label for="cAddr">ที่อยู่</label><textarea id="cAddr" rows="3" autocomplete="street-address" placeholder="บ้านเลขที่ ซอย ถนน แขวง/ตำบล เขต/อำเภอ จังหวัด"></textarea><p class="fld__e" id="eAddr"></p></div>
            <div class="fld co__zip"><label for="cZip">รหัสไปรษณีย์</label><input id="cZip" inputmode="numeric" maxlength="5" autocomplete="postal-code" placeholder="10400"><p class="fld__e" id="eZip"></p></div>
            <div class="co__keep"><label class="co__keepc"><input type="checkbox" id="cKeep" checked><span>บันทึกที่อยู่นี้ไว้ใช้ครั้งหน้า</span></label>
              <div class="co__labs" role="group" aria-label="ตั้งชื่อที่อยู่">${LABELS.map(l => `<button type="button" data-lab="${l}" aria-pressed="${l === lab}">${l}</button>`).join('')}</div>
              <p class="co__keeph">${u ? 'เก็บไว้กับบัญชีของคุณในเครื่องนี้' : 'เก็บไว้ในเบราว์เซอร์นี้ · สมัครสมาชิกเพื่อแยกสมุดที่อยู่ของคุณเอง'}</p></div></div>
          <div id="coPick" hidden><div class="co__opts co__stores" role="radiogroup" aria-label="เลือกสาขา">${STORES.map((s, i) => `<label class="co__opt"><input type="radio" name="store" value="${s.id}" ${i ? '' : 'checked'}><b>${s.th}</b><span>เปิด ${s.open[0]}:00–${s.open[1]}:00</span></label>`).join('')}</div></div></fieldset>
        <fieldset class="co__card"><legend><i class="disp">3</i>จ่ายด้วย</legend>
          <div class="co__opts" role="radiogroup" aria-label="วิธีชำระเงิน">
            ${cloud ? `<label class="co__opt co__opt--line"><input type="radio" name="pay" value="line" checked><b>ชำระผ่าน LINE</b><span>ร้านส่ง QR พร้อมเพย์ในแชท LINE แล้วส่งรูปสลิปกลับ ระบบยืนยันให้อัตโนมัติ</span></label>`
              : `<label class="co__opt"><input type="radio" name="pay" value="pp" checked><b>พร้อมเพย์</b><span>สแกน QR จากแอปธนาคาร</span></label>`}
            <label class="co__opt"><input type="radio" name="pay" value="cod"><b id="codB">เก็บเงินปลายทาง</b><span id="codS">จ่ายเงินสดตอนรับของ</span></label></div></fieldset>
      </form>
      <aside class="co__sum" aria-label="สรุปคำสั่งซื้อ">
        <div class="co__card"><div class="co__boxv" id="coBoxV" aria-hidden="true"><div class="co__boxw" id="coBoxW"></div></div>
          <h2 class="co__sh">ในตะกร้า <span>${cartCount()} ชิ้น</span> <a href="#${CART}" data-cart>แก้ไข</a></h2>
          <ul class="co__lines">${it.map(i => { const p = byId(i.id); return `<li><img src="${thumb(p.id)}" alt=""><span><b>${esc(p.th)}</b>${p.sizes[i.s][0]} × ${i.q}</span><b>${baht(lineP(i))}</b></li>`; }).join('')}</ul>
          ${cloud ? '<p class="co__cmsg">โค้ดส่วนลดยังใช้กับการชำระผ่าน LINE ไม่ได้</p>' : ''}<div class="co__code" ${cloud ? 'hidden' : ''}><label for="cCode">โค้ดส่วนลด</label><div><input id="cCode" placeholder="เช่น AAP2X15" autocomplete="off"><button type="button" id="cApply">ใช้โค้ด</button></div><p class="co__cmsg" id="cMsg" role="status"></p></div>
          <dl class="bxp__tot" id="coTot"></dl>
          <button type="submit" form="coForm" class="auth__go co__pay" id="coPay"></button>
          <p class="bxp__note">${cloud ? 'ยอดที่ต้องโอนคิดจากราคาในระบบของร้าน แสดงอีกครั้งในแชท LINE ก่อนโอน' : 'ร้านตัวอย่าง: ไม่มีการตัดเงินจริง'}</p></div>
      </aside>
    </div>
    <div class="co__bar" id="coBar"><span id="coBarT"></span><button type="submit" form="coForm" class="co__barb">ชำระเงิน</button></div>
  </section>`;
  const $ = s => app.querySelector(s);
  const curPhone = () => { const v = normPhone($('#cPhone')?.value || ''); return /^0\d{9}$/.test(v) ? v : (u?.phone || ''); };
  const codeMsg = c => { $('#cMsg').textContent = c.err || `ใช้โค้ด ${c.pr.code} แล้ว · ${c.note}`; $('#cMsg').className = 'co__cmsg ' + (c.err ? 'bad' : 'ok'); };
  // mini box: top view, open, items inside
  const mini = makeBox({ basket: true, items: it, state: 'open', tag: 'รอชำระ' }), mw = $('#coBoxW'); mw.appendChild(mini.el);
  const fitMini = () => { const v = $('#coBoxV'), k = Math.min(v.clientWidth / (mini.w + 2 * mini.fs), v.clientHeight / (mini.d * 2)) * .92; mw.style.transform = `translate(${v.clientWidth / 2}px,${v.clientHeight / 2}px) scale(${k}) rotateX(14deg) translate3d(0,0,${-mini.h}px)`; };
  fitMini(); addEventListener('resize', fitMini);

  function draw() {
    const t = totals(it, code, how, curPhone());
    $('#coTot').innerHTML = `<dt>ยอดสินค้า</dt><dd>${baht(t.sub)}</dd>${t.disc ? `<dt>ส่วนลด</dt><dd class="dc">−${baht(t.disc)}</dd>` : ''}<dt>ค่าส่ง</dt><dd>${t.ship ? baht(t.ship) : 'ฟรี'}</dd><dt class="big">รวม</dt><dd class="big">${baht(t.total)}</dd>`;
    $('#coPay').textContent = (pay === 'cod' ? 'ยืนยันสั่งซื้อ ' : pay === 'line' ? 'สั่งซื้อและชำระผ่าน LINE ' : 'ชำระเงิน ') + baht(t.total);
    $('#coBarT').innerHTML = `รวม <b>${baht(t.total)}</b>`; $('#coBar .co__barb').textContent = pay === 'cod' ? 'ยืนยันสั่งซื้อ' : 'ชำระเงิน';
    $('#codB').textContent = how === 'pick' ? 'จ่ายที่ร้าน' : 'เก็บเงินปลายทาง'; $('#codS').textContent = how === 'pick' ? 'จ่ายตอนมารับของ' : 'จ่ายเงินสดตอนรับของ';
    return t;
  }
  app.querySelectorAll('input[name=how]').forEach(r => r.onchange = () => { how = r.value; $('#coHome').hidden = how !== 'home'; $('#coPick').hidden = how !== 'pick'; ['addr', 'zip'].forEach(k => show(k, '')); draw(); });
  app.querySelectorAll('input[name=pay]').forEach(r => r.onchange = () => { pay = r.value; draw(); });
  app.querySelectorAll('input[name=store]').forEach(r => r.onchange = () => { store = r.value; });
  $('#cApply').onclick = () => { const v = $('#cCode').value.trim(); if (!v) { code = ''; $('#cMsg').textContent = ''; draw(); return; } const c = applyCode(v, it, curPhone());
    codeMsg(c); sfx(c.err ? 'error' : 'codeOk'); code = c.err ? '' : c.pr.code; draw(); };
  /* a "once per customer" code is checked again when the phone number is known */
  $('#cPhone').addEventListener('change', () => { if (!code) return; const c = applyCode(code, it, curPhone()); if (c.err) { codeMsg(c); code = ''; draw(); } });
  $('#cCode').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#cApply').click(); } });

  const F = { name: $('#cName'), phone: $('#cPhone'), addr: $('#cAddr'), zip: $('#cZip') }, E = { name: '#eName', phone: '#ePhone', addr: '#eAddr', zip: '#eZip' };
  const V = { name: v => v.trim().length >= 2 ? '' : 'กรอกชื่อผู้รับ', phone: v => /^0\d{9}$/.test(normPhone(v)) ? '' : v.trim() ? 'เบอร์มือถือต้องมี 10 หลัก ขึ้นต้นด้วย 0' : 'กรอกเบอร์มือถือ',
    addr: v => how === 'pick' || v.trim().length >= 10 ? '' : v.trim() ? 'ใส่ที่อยู่ให้ละเอียดขึ้นอีกนิด (บ้านเลขที่ ถนน เขต จังหวัด)' : 'กรอกที่อยู่สำหรับส่งของ', zip: v => how === 'pick' || /^\d{5}$/.test(v.trim()) ? '' : 'รหัสไปรษณีย์มี 5 หลัก' };
  const LAB = { name: 'ชื่อ-นามสกุล', phone: 'เบอร์มือถือ', addr: 'ที่อยู่', zip: 'รหัสไปรษณีย์' };
  function show(k, m) { $(E[k]).textContent = m; F[k].setAttribute('aria-invalid', !!m); F[k].setAttribute('aria-describedby', E[k].slice(1)); }
  /* address book: the default address is filled in, tapping another fills that one; typing switches to "new address" */
  let filling = false;
  const fill = a => { filling = true; F.name.value = a.name; F.phone.value = fmtPhone(a.phone); F.addr.value = a.addr; F.zip.value = a.zip; Object.keys(F).forEach(k => show(k, '')); lab = a.label; drawLabs(); filling = false; F.phone.dispatchEvent(new Event('change')); };
  const drawLabs = () => app.querySelectorAll('[data-lab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lab === lab));
  app.querySelectorAll('[data-lab]').forEach(b => b.onclick = () => { lab = b.dataset.lab; drawLabs(); $('#cKeep').checked = true; });
  app.querySelectorAll('input[name=book]').forEach(r => r.onchange = () => { const a = book.find(x => x.id === r.value); if (a) { fill(a); sfx('toggle'); } else { filling = true; ['addr', 'zip'].forEach(k => F[k].value = ''); filling = false; lab = LABELS[0]; drawLabs(); F.addr.focus(); } });
  ['addr', 'zip', 'name', 'phone'].forEach(k => F[k].addEventListener('input', () => { if (filling) return; const n = app.querySelector('input[name=book][value=""]'); if (n && !n.checked) n.checked = true; }));
  if (d0) fill(d0);
  Object.keys(F).forEach(k => { F[k].addEventListener('blur', () => F[k].value && show(k, V[k](F[k].value))); F[k].addEventListener('input', () => { if (F[k].getAttribute('aria-invalid') === 'true' && !V[k](F[k].value)) show(k, ''); }); });

  $('#coForm').onsubmit = async e => {
    e.preventDefault(); if (paying) return;
    const bad = Object.keys(F).map(k => [k, V[k](F[k].value)]).filter(([, m]) => m); Object.keys(F).forEach(k => show(k, V[k](F[k].value)));
    const sum = $('#coSum');
    if (bad.length) { sum.hidden = false; sum.innerHTML = `<b>ยังขาดอีก ${bad.length} ช่อง</b><ul>${bad.map(([k, m]) => `<li><a href="#" data-k="${k}">${LAB[k]}: ${m}</a></li>`).join('')}</ul>`;
      sum.querySelectorAll('a').forEach(a => a.onclick = ev => { ev.preventDefault(); F[a.dataset.k].focus(); }); sum.focus(); sum.scrollIntoView({ block: 'center', behavior: RM ? 'auto' : 'smooth' }); return; }
    if (code) { const c = applyCode(code, it, curPhone()); if (c.err) { codeMsg(c); code = ''; draw(); sum.hidden = false; sum.innerHTML = `<b>โค้ดส่วนลดใช้ไม่ได้</b><ul><li><a href="#" id="sumCode">${esc(c.err)}</a></li></ul>`; $('#sumCode').onclick = ev => { ev.preventDefault(); $('#cCode').focus(); }; sum.focus(); return; } }
    sum.hidden = true; paying = true;
    if (cloud) return placeCloud(sum);
    const t = draw(), o = { no: 'AAP-' + String(Date.now()).slice(-6), at: Date.now(), items: it.map(i => ({ ...i })), sub: t.sub, disc: t.disc, ship: t.ship, total: t.total, code, how, store, pay,
      name: F.name.value.trim().replace(/\s+/g, ' '), phone: normPhone(F.phone.value), addr: how === 'home' ? F.addr.value.trim().replace(/\s+/g, ' ') : '', zip: how === 'home' ? F.zip.value.trim() : '' };
    if (how === 'home' && $('#cKeep').checked) saveAddr({ label: lab, name: o.name, phone: o.phone, addr: o.addr, zip: o.zip });
    const ov = await pack(o, e.submitter || $('#coPay'));
    saveOrders([o, ...orders()]); moveStock(o.items, -1, o.no); clearCart(); noWipe = true;
    location.hash = 'order-' + o.no;
    setTimeout(() => { ov.classList.add('off'); setTimeout(() => ov.remove(), 450); }, RM ? 0 : 160);
  };
  /* real order: the server prices it from shop_prices, then the order page sends the customer to the LINE chat */
  async function placeCloud(sum) {
    const btns = app.querySelectorAll('[type=submit]'); btns.forEach(b => b.disabled = true); const label = $('#coPay').textContent; $('#coPay').textContent = 'กำลังสร้างออเดอร์…';
    const c = { how, pay, store, name: F.name.value.trim().replace(/\s+/g, ' '), phone: normPhone(F.phone.value), addr: how === 'home' ? F.addr.value.trim().replace(/\s+/g, ' ') : '', zip: how === 'home' ? F.zip.value.trim() : '', member: me()?.id || '' };
    try {
      const want = it.map(i => ({ id: i.id, s: i.s, q: i.q }));
      const r = await rpc('shop_order_create', { p_items: want, p_contact: c }).catch(er => { if (er.down && FALLBACK) return backupOrder(want, c); throw er; });
      if (how === 'home' && $('#cKeep').checked) saveAddr({ label: lab, name: c.name, phone: c.phone, addr: c.addr, zip: c.zip });
      const o = { ...c, no: r.no, key: r.key, fb: r.fb, cloud: r.status, st: CLOUD_ST[r.status], at: Date.now(), items: it.map(i => ({ ...i })), sub: r.sub, disc: 0, ship: r.ship, total: r.total, code: '' };
      saveOrders([o, ...orders()]); clearCart(); noWipe = true; sfx('register');
      try { sessionStorage.setItem('aap-linepay', o.no); } catch {}
      location.hash = 'order-' + o.no;
    } catch (er) {
      paying = false; btns.forEach(b => b.disabled = false); $('#coPay').textContent = label; sfx('error');
      sum.hidden = false; sum.innerHTML = `<b>สั่งซื้อไม่สำเร็จ</b><ul><li>${esc(er.message)}</li></ul>`; sum.focus();
    }
  }
  // phone: sticky bar until the real pay button is on screen
  const io = new IntersectionObserver(es => $('#coBar').classList.toggle('hide', es[0].isIntersecting), { threshold: .3 }); io.observe($('#coPay'));
  let noWipe = false;
  draw();
  return { v: 'checkout', noWipe: r => noWipe && r.v === 'done', destroy() { io.disconnect(); removeEventListener('resize', fitMini); } };
}

/* ---------- the pack-and-tape scene (about 1.7 s) ---------- */
function pack(o, btn) {
  const ov = document.createElement('div'); ov.className = 'pk'; ov.setAttribute('role', 'status');
  ov.innerHTML = `<div class="grid-bg" aria-hidden="true"></div><div class="pk__view"><div class="pk__world"></div></div>
    <div class="pk__cap"><ol class="pk__steps" aria-hidden="true"><li></li><li></li><li></li><li></li></ol><p class="pk__t disp" id="pkT">กำลังแพ็กของ…</p></div><div class="pk__done disp" aria-hidden="true">PAID ✓</div>`;
  document.body.appendChild(ov);
  const s = STORES.find(x => x.id === o.store);
  const g = makeBox({ items: o.items, state: 'open', label: { to: o.name, addr: o.how === 'pick' ? 'รับที่' + (s?.th || 'สาขา') : `${o.addr} ${o.zip}`, no: o.no } }), w = ov.querySelector('.pk__world');
  w.appendChild(g.el);
  const fit = () => { const k = Math.min(innerWidth / (g.w + 2 * g.fs), innerHeight * .6 / (g.d * 1.7)) * .9; w.style.transform = `translate(${innerWidth / 2}px,${innerHeight * .44}px) scale(${k}) rotateX(16deg) translate3d(0,0,${-g.h}px)`; };
  fit();
  const b = btn?.getBoundingClientRect(), cx = b ? b.left + b.width / 2 : innerWidth / 2, cy = b ? b.top + b.height / 2 : innerHeight / 2;
  const T = ov.querySelector('#pkT'), steps = [...ov.querySelectorAll('.pk__steps li')], say = (i, m) => { sfx('stepTick', { i }); T.textContent = m; steps.forEach((l, k) => l.classList.toggle('on', k <= i)); };
  // reduced motion, rush mode, or a tap: jump straight to the packed, paid box
  const done = (ms, snd) => { g.noAnim(true); g.flaps('closed'); g.tape(true); g.label(true); say(3, 'เรียบร้อย!'); T.textContent = 'แพ็กเสร็จ!'; ov.classList.add('ok'); if (snd) { sfx('stamp'); sfx('paid', { t: .1 }); } return new Promise(r => setTimeout(() => r(ov), ms)); };
  if (RM) return done(400);
  if (fast()) return done(450, true);
  ov.insertAdjacentHTML('beforeend', '<p class="pk__skip">แตะเพื่อข้าม</p>');
  sfx('open'); ov.animate([{ clipPath: `circle(0px at ${cx}px ${cy}px)` }, { clipPath: `circle(${Math.hypot(innerWidth, innerHeight)}px at ${cx}px ${cy}px)` }], { duration: 380, easing: 'cubic-bezier(.7,0,.2,1)' });
  const tm = [], at = (ms, f) => tm.push(setTimeout(f, ms));
  return new Promise(res => {
    const off = onSkip(() => { tm.forEach(clearTimeout); hush(); ov.getAnimations().forEach(a => a.finish()); done(350, true).then(res); });
    at(1800, off);
    at(330, () => { say(0, 'ปิดฝาข้างสั้น'); g.flaps('closed', 'short'); });
    at(600, () => { say(1, 'ปิดฝาข้างยาว'); g.flaps('closed', 'long'); });
    at(900, () => { say(2, 'ติดเทปตรงกลาง'); g.tape(true); });
    at(1220, () => { say(3, 'แปะป้ายที่อยู่'); g.slap(); });
    at(1520, () => { T.textContent = 'แพ็กเสร็จ!'; ov.classList.add('ok'); sfx('stamp'); sfx('register', { t: .08 }); sfx('paid', { t: .3 }); });
    at(1800, () => res(ov));
  });
}

/* ================= ORDER DONE ================= */
export function mountDone(app, no) {
  const o = orders().find(x => x.no === no);
  if (!o) { app.innerHTML = `<section class="co co--empty"><div class="grid-bg" aria-hidden="true"></div><div class="co__card co__emptycard"><h1 class="co__h">ไม่พบออเดอร์นี้</h1><p>ออเดอร์ถูกเก็บไว้ในเบราว์เซอร์ที่ใช้สั่งเท่านั้น</p><a class="auth__go" href="#${CART}">ดูกล่องของฉัน</a></div></section>`; return { v: 'done', destroy() {} }; }
  if (o.cloud) return mountCloudDone(app, o);
  const s = STORES.find(x => x.id === o.store), eta = new Date(o.at + 2 * 864e5).toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'short' });
  app.innerHTML = `<section class="dn"><div class="grid-bg" aria-hidden="true"></div>
    <div class="dn__txt"><p class="co__k disp">ORDER #${esc(o.no)}</p><h1 class="dn__h disp">THANK YOU!</h1><p class="dn__s">สั่งซื้อเรียบร้อย ${o.pay === 'pp' ? 'ชำระเงินแล้ว' : o.how === 'pick' ? `จ่าย ${baht(o.total)} ตอนมารับ` : `เตรียมเงิน ${baht(o.total)} ตอนรับของ`}</p>
      <ol class="dn__tl"><li class="on">สั่งซื้อแล้ว</li><li class="on">แพ็กลงกล่อง</li><li>${o.how === 'pick' ? 'พร้อมรับที่ร้าน' : 'กำลังส่ง'}</li><li>${o.how === 'pick' ? 'รับของแล้ว' : 'ถึงบ้าน'}</li></ol>
      <div class="co__card dn__card"><p><b>${o.how === 'pick' ? 'รับที่' : 'ส่งถึง'}</b> ${esc(o.name)} · ${esc(fmtPhone(o.phone))}</p><p>${esc(o.how === 'pick' ? (s?.th || 'สาขา') + ' · พร้อมรับภายใน 2 ชม.' : o.addr + ' ' + o.zip)}</p>${o.how === 'home' ? (trackOf(o) ? `<p><b>${CARRIERS[trackOf(o).c].th}</b> เลขพัสดุ ${trackOf(o).no}</p>` : `<p><b>ถึงประมาณ</b> ${eta}</p>`) : ''}
        <p><b>${units(o.items)} ชิ้น</b> · รวม ${baht(o.total)}${o.disc ? ` (ประหยัด ${baht(o.disc)})` : ''}</p></div>
      <div class="dn__cta"><a class="auth__go" href="#${CART}">ดูกล่องของฉัน</a><a class="auth__ghost" href="#shop">ช้อปต่อ</a></div>
      <p class="bxp__note">ร้านตัวอย่าง: ไม่มีการตัดเงินหรือส่งของจริง</p></div>
    <div class="dn__box" id="dnBox" aria-hidden="true"><div class="dn__w" id="dnW"></div></div></section>`;
  const g = makeBox({ items: o.items, state: 'closed', taped: true, tag: '#' + o.no, label: { to: o.name, addr: o.how === 'pick' ? 'รับที่' + (s?.th || 'สาขา') : `${o.addr} ${o.zip}`, no: o.no } }), v = app.querySelector('#dnBox'), w = app.querySelector('#dnW');
  w.appendChild(g.el);
  const fit = () => { const k = Math.min(v.clientWidth / (g.w * 1.5), v.clientHeight / (g.d * 2.6), 1.6); w.style.transform = `translate(${v.clientWidth / 2}px,${v.clientHeight * .55}px) scale(${k}) rotateX(52deg) rotateZ(-14deg) translate3d(0,0,${-g.h / 2}px)`; };
  fit(); addEventListener('resize', fit);
  return { v: 'done', destroy() { removeEventListener('resize', fit); } };
}

/* ---------- order page for a LINE order: pay button, then the status follows the chat (polls every 5 s) ---------- */
function mountCloudDone(app, o) {
  const s = STORES.find(x => x.id === o.store);
  const STEP = { 'awaiting-payment': 1, 'slip-check': 2, cod: 2, paid: 3, shipped: 4, done: 5, cancelled: 0 };
  const draw = () => {
    const st = o.cloud, n = STEP[st] ?? 1, wait = st === 'awaiting-payment';
    app.innerHTML = `<section class="dn dn--line"><div class="grid-bg" aria-hidden="true"></div>
      <div class="dn__txt"><p class="co__k disp">ORDER #${esc(o.no)}</p>
        <h1 class="dn__h disp">${st === 'cancelled' ? 'CANCELLED' : wait || st === 'slip-check' ? 'ALMOST!' : 'THANK YOU!'}</h1>
        <p class="dn__s" role="status">${{ 'awaiting-payment': `ออเดอร์ถูกสร้างแล้ว เหลือขั้นตอนเดียว: ชำระ <b>${baht(o.total)}</b> ผ่าน LINE`, 'slip-check': 'ได้รับสลิปแล้ว ร้านกำลังตรวจสอบยอดให้', cod: o.how === 'pick' ? `จ่าย ${baht(o.total)} ตอนมารับ` : `เตรียมเงิน ${baht(o.total)} ตอนรับของ`, paid: `ชำระ ${baht(o.total)} เรียบร้อย ร้านกำลังเตรียมของ`, shipped: o.how === 'pick' ? 'ของพร้อมให้มารับที่ร้านแล้ว' : 'ร้านส่งของออกไปแล้ว', done: 'ออเดอร์นี้เสร็จสมบูรณ์', cancelled: 'ออเดอร์นี้ถูกยกเลิก' }[st] || ''}</p>
        ${wait ? `<a class="dn__line" href="${payLink(o)}" target="_blank" rel="noopener" data-linepay><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3C6.5 3 2 6.6 2 11c0 3.9 3.5 7.2 8.3 7.9.3.1.8.2.9.5.1.3.1.7 0 1l-.1.9c0 .3-.2 1 .9.5s5.8-3.4 7.9-5.9c1.4-1.6 2.1-3.2 2.1-4.9C22 6.6 17.5 3 12 3z" fill="currentColor"/></svg>ชำระผ่าน LINE ${baht(o.total)}</a>
          ${o.fb ? `<ol class="dn__how"><li>กดปุ่มด้านบน แชท LINE ของร้าน (${esc(LINE_OA.id)}) จะเปิดพร้อมข้อความ "ชำระออเดอร์ ${esc(o.no)}" แล้วกด<b>ส่ง</b></li><li>ตอนนี้ระบบอัตโนมัติไม่พร้อม ร้านจะแจ้งช่องทางโอนยอด ${baht(o.total)} ในแชท</li><li>โอนแล้ว<b>ส่งรูปสลิป</b>ในแชทเดียวกัน ร้านตรวจให้เอง</li></ol>` : `<ol class="dn__how"><li>กดปุ่มด้านบน แชท LINE ของร้าน (${esc(LINE_OA.id)}) จะเปิดพร้อมข้อความ "ชำระออเดอร์ ${esc(o.no)}" แล้วกด<b>ส่ง</b></li><li>ร้านส่ง QR พร้อมเพย์ยอด ${baht(o.total)} กลับมาในแชท</li><li>สแกนจ่ายด้วยแอปธนาคาร แล้ว<b>ส่งรูปสลิป</b>ในแชทเดียวกัน หน้านี้จะเปลี่ยนเป็น "ชำระแล้ว" เอง</li></ol>`}` : ''}
        ${st !== 'cancelled' ? `<ol class="dn__tl"><li class="on">สั่งซื้อแล้ว</li><li class="${n >= 3 || st === 'cod' ? 'on' : ''}">${st === 'cod' ? 'ยืนยันออเดอร์' : 'ชำระเงิน'}</li><li class="${n >= 4 ? 'on' : ''}">${o.how === 'pick' ? 'พร้อมรับที่ร้าน' : 'ส่งของแล้ว'}</li><li class="${n >= 5 ? 'on' : ''}">${o.how === 'pick' ? 'รับของแล้ว' : 'ถึงบ้าน'}</li></ol>` : ''}
        <div class="co__card dn__card"><p><b>${o.how === 'pick' ? 'รับที่' : 'ส่งถึง'}</b> ${esc(o.name)} · ${esc(fmtPhone(o.phone))}</p><p>${esc(o.how === 'pick' ? (s?.th || '') + ' · ร้านแจ้งเมื่อของพร้อม' : o.addr + ' ' + o.zip)}</p>
          <p><b>${units(o.items)} ชิ้น</b> · สินค้า ${baht(o.sub)} · ค่าส่ง ${o.ship ? baht(o.ship) : 'ฟรี'} · <b>รวม ${baht(o.total)}</b></p></div>
        <div class="dn__cta"><a class="auth__go" href="#${CART}">ดูกล่องของฉัน</a><a class="auth__ghost" href="#shop">ช้อปต่อ</a></div></div>
      <div class="dn__box" id="dnBox" aria-hidden="true"><div class="dn__w" id="dnW"></div></div></section>`;
    const g = makeBox({ items: o.items, state: n >= 3 ? 'closed' : 'open', taped: n >= 3, tag: '#' + o.no, label: n >= 3 ? { to: o.name, addr: o.how === 'pick' ? 'รับที่' + (s?.th || '') : `${o.addr} ${o.zip}`, no: o.no } : undefined }),
      v = app.querySelector('#dnBox'), w = app.querySelector('#dnW');
    w.appendChild(g.el);
    fit = () => { const k = Math.min(v.clientWidth / (g.w * 1.5), v.clientHeight / (g.d * 2.6), 1.6); w.style.transform = `translate(${v.clientWidth / 2}px,${v.clientHeight * .55}px) scale(${k}) rotateX(52deg) rotateZ(-14deg) translate3d(0,0,${-g.h / 2}px)`; };
    fit();
  };
  let fit = () => {}; const onR = () => fit(); let lp = null;
  const openPay = () => { if (o.cloud !== 'awaiting-payment' || lp) return; lp = linePay(o, () => { lp = null; app.querySelector('[data-linepay]')?.focus({ preventScroll: true }); }); };
  app.addEventListener('click', e => { if (e.target.closest('[data-linepay]') && !e.metaKey && !e.ctrlKey) { e.preventDefault(); openPay(); } });
  draw(); addEventListener('resize', onR);
  { let want = ''; try { want = sessionStorage.getItem('aap-linepay'); sessionStorage.removeItem('aap-linepay'); } catch {} if (want === o.no) setTimeout(openPay, RM ? 0 : 350); }
  const poll = setInterval(async () => {
    if (document.hidden || ['done', 'cancelled'].includes(o.cloud)) return;
    if (await refreshCloudOrders(o.no)) { const n = orders().find(x => x.no === o.no); if (n) { const was = o.cloud; Object.assign(o, n); if (o.cloud !== 'awaiting-payment') lp?.close(); if (was === 'awaiting-payment' || was === 'slip-check') { if (o.cloud === 'paid') { sfx('paid'); toast('ชำระเงินเรียบร้อย ขอบคุณค่ะ'); } } draw(); } }
  }, 5000);
  return { v: 'done', destroy() { lp?.close(true); clearInterval(poll); removeEventListener('resize', onR); } };
}

/* ---------- pay through LINE: a popup with a button that opens the shop's LINE chat with the order message ready,
   and a QR of the same link. On a computer the customer scans it with their phone; on a phone it is the way out when
   the button cannot open the LINE app (save a screenshot, then LINE > scan QR > pick the picture). Drawn here from the
   link, nothing is sent anywhere. ---------- */
function qrOf(url) {
  const q = qrcode(0, 'M'); q.addData(url); q.make(); const n = q.getModuleCount(), m = 3; let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + m} ${y + m}h1v1h-1z`;
  return `<svg viewBox="0 0 ${n + m * 2} ${n + m * 2}" shape-rendering="crispEdges" role="img" aria-label="QR เปิดแชท LINE ของร้าน เพื่อชำระออเดอร์"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#111"/></svg>`;
}
const LINE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3C6.5 3 2 6.6 2 11c0 3.9 3.5 7.2 8.3 7.9.3.1.8.2.9.5.1.3.1.7 0 1l-.1.9c0 .3-.2 1 .9.5s5.8-3.4 7.9-5.9c1.4-1.6 2.1-3.2 2.1-4.9C22 6.6 17.5 3 12 3z" fill="currentColor"/></svg>';
function linePay(o, onClose) {
  const url = payLink(o), msg = 'ชำระออเดอร์ ' + o.no, from = document.activeElement;
  const el = document.createElement('div'); el.className = 'lp';
  el.innerHTML = `<div class="lp__bg" data-x></div><div class="lp__win" role="dialog" aria-modal="true" aria-labelledby="lpH" data-lenis-prevent>
    <button type="button" class="cop__x lp__x" data-x aria-label="ปิด">✕</button>
    <p class="co__k disp">ORDER #${esc(o.no)}</p><h2 class="lp__h" id="lpH">ชำระผ่าน LINE <b>${baht(o.total)}</b></h2>
    <div class="lp__grid">
      <div class="lp__go"><a class="dn__line lp__btn" href="${url}" target="_blank" rel="noopener">${LINE_ICON}เปิด LINE เพื่อชำระ</a>
        <ol class="lp__how"><li>แชทของร้าน (${esc(LINE_OA.id)}) จะเปิดพร้อมข้อความ <b>"${esc(msg)}"</b> กด<b>ส่ง</b></li>
          <li>${o.fb ? `ร้านจะแจ้งช่องทางโอนยอด ${baht(o.total)} ในแชท` : `ร้านส่ง QR พร้อมเพย์ยอด ${baht(o.total)} กลับมาในแชท`}</li>
          <li>โอนแล้ว<b>ส่งรูปสลิป</b>ในแชทเดียวกัน หน้านี้จะเปลี่ยนเป็น "ชำระแล้ว" เอง</li></ol></div>
      <figure class="lp__qr"><div class="lp__qrb">${qrOf(url)}</div>
        <figcaption><b class="lp__pc">สแกนด้วยมือถือ</b><span class="lp__pc">เปิดกล้องหรือแอป LINE แล้วสแกน แชทร้านจะเปิดบนมือถือพร้อมข้อความ</span>
          <b class="lp__ph">เปิดแอป LINE ไม่ได้?</b><span class="lp__ph">บันทึกภาพหน้าจอนี้ แล้วในแอป LINE กด สแกน QR › เลือกรูปภาพ หรือสแกนจากมือถืออีกเครื่อง</span></figcaption></figure>
    </div>
    <div class="lp__alt"><span>หรือแอด LINE <b>${esc(LINE_OA.id)}</b> แล้วพิมพ์ <b>${esc(msg)}</b></span><button type="button" data-copy="${esc(msg)}">คัดลอกข้อความ</button></div>
  </div>`;
  document.body.appendChild(el); document.documentElement.classList.add('cop-on'); lenis?.stop(); sfx('open');
  requestAnimationFrame(() => el.classList.add('on')); el.querySelector('.lp__btn').focus({ preventScroll: true });
  let gone = false;
  const close = now => { if (gone) return; gone = true; el.classList.remove('on'); document.documentElement.classList.remove('cop-on'); lenis?.start();
    setTimeout(() => el.remove(), now || RM ? 0 : 260); if (!now) { (from?.isConnected ? from : null)?.focus?.({ preventScroll: true }); onClose?.(); } };
  el.addEventListener('click', async e => { if (e.target.closest('[data-x]')) return close();
    const c = e.target.closest('[data-copy]'); if (c) { try { await navigator.clipboard.writeText(c.dataset.copy); c.textContent = 'คัดลอกแล้ว ✓'; } catch { c.textContent = c.dataset.copy; } } });
  el.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); }
    if (e.key === 'Tab') { const f = [...el.querySelectorAll('a[href],button')], a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } } });
  return { close };
}
