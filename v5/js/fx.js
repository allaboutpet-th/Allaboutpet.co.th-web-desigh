// Pearl-Tea-style effects, adapted: foam dissolve, gooey pour, treat-pile physics, stickers
import { bitImg } from './gl.js';
import { sfx } from './sfx.js';
import { dpr as DPR, lite } from './perf.js';
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches, lerp = (a, b, t) => a + (b - a) * t;

/* ---------- foam dissolve: colour sheet breaks into growing bubbles ---------- */
export function foam(canvas, color, dur, done) {
  const c = canvas.getContext('2d'), dpr = DPR(1.5);
  const W = innerWidth, H = innerHeight; canvas.width = W * dpr; canvas.height = H * dpr; c.scale(dpr, dpr);
  const n = W < 600 ? 5 : 7, cell = W / n, rows = Math.ceil(H / cell) + 1, cells = [];
  for (let y = -1; y <= rows; y++) for (let x = -1; x <= n; x++) { const h1 = fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5), h2 = fract(Math.sin(x * 269.5 + y * 183.3) * 43758.5); cells.push({ x, y, h1, h2 }); }
  const t0 = performance.now();
  (function step(now) {
    const t = Math.min(1, (now - t0) / dur), tt = now / 1000;
    c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, W, H); c.fillStyle = color; c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'destination-out'; c.beginPath();
    for (const k of cells) {
      const r = clampR((t - .42 * k.h1) / .5) * (2.4 + .4 * k.h2) * .62 * cell;
      if (r <= 0) continue;
      const cx = (k.x + .5 + .42 * Math.sin(6.28 * k.h1 + 1.5 * tt)) * cell, cy = (k.y + .5 + .42 * Math.sin(6.28 * k.h2 + 1.5 * tt)) * cell;
      c.moveTo(cx + r, cy); c.arc(cx, cy, r, 0, 7);
    }
    c.fill();
    if (t < 1) requestAnimationFrame(step); else done();
  })(t0);
}
const fract = v => v - Math.floor(v), clampR = v => Math.max(0, Math.min(1, v));

/* ---------- gooey pour: soft dots thresholded at low res + kibble pellets ---------- */
export class Pour {
  constructor(canvas) {
    this.cv = canvas; this.c = canvas.getContext('2d');
    this.on = false; this.rgb = [0, 0, 0]; this.bits = ['kibble']; this.resize();
    // solid pieces only (no liquid)
    const N = innerWidth < 600 ? 28 : 44; this.K = Array.from({ length: N }, (_, i) => ({ dead: true, d: i / N }));
    this.strip = null;
  }
  resize() { this.W = innerWidth; this.H = innerHeight; const dpr = DPR(2); this.cv.width = this.W * dpr; this.cv.height = this.H * dpr; this.c.setTransform(dpr, 0, 0, dpr, 0, 0); this.u = Math.min(this.W / 1440, this.H / 900) * (this.W < 820 ? 1.6 : 1); }
  /* mode: how this pack opens. pour = torn bag pouring pieces · shake = box tipped out · spray = mist puffs from a nozzle
     bubble = foam bubbles rising (shampoo, mousse, gel) · wipe = wet-wipe sheets pulled out of the lid · drop = drops from a dropper bottle */
  setMode(m, color) { this.mode = m || 'pour'; this.col = color || '#ffffff'; }
  start() { const now = performance.now(), m = this.mode || 'pour'; this.on = true;
    this.K.forEach((k, i) => { k.dead = true; k.img = null;
      k.born = m === 'spray' ? now + 40 + Math.floor(k.d * 3) * 520 + (k.d * 3 % 1) * 110 : m === 'bubble' ? now + 60 + k.d * 1600 : m === 'wipe' ? (i < 3 ? now + 120 + i * 750 : Infinity) : m === 'drop' ? now + 80 + k.d * 2000 : now + 60 + k.d * 700; }); }
  again(q, now) { const m = this.mode || 'pour'; q.born = now + (m === 'spray' ? 1100 + Math.random() * 500 : m === 'wipe' ? 1600 + Math.random() * 600 : m === 'bubble' ? Math.random() * 900 : m === 'drop' ? 300 + Math.random() * 900 : Math.random() * 400); }
  rip(x, y, w, color, rz) { this.strip = { x, y, w, h: w * .13, color, vx: 4, vy: -9, a: rz * Math.PI / 180, va: .09, life: 1 }; }
  spawn(o, p) { const u = this.u, m = this.mode || 'pour', R = Math.random;
    p.dead = false; p.x = o.x; p.y = o.y; p.life = 1; p.t0 = performance.now(); p.ph = R() * 6.28;
    if (m === 'spray') { const ang = o.ang + (R() - .5) * .45, sp = (6 + R() * 6) * u * 2; Object.assign(p, { vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, r: (3 + R() * 8) * u, dec: .016 + R() * .014 }); return; }
    if (m === 'bubble') Object.assign(p, { x: o.x + (R() - .5) * 30 * u, vx: (R() - .5) * 1.4 * u, vy: -(1 + R() * 1.6) * u * 1.4, r: (6 + R() * 16) * u, dec: .005 + R() * .006 });
    else if (m === 'wipe') Object.assign(p, { vx: (R() - .5) * 2 * u, vy: -(8.5 + R() * 2) * u, r: (62 + R() * 10) * u, a: (R() - .5) * .3, va: (R() - .5) * .01, dec: .004 });
    else if (m === 'drop') { const ang = o.ang + (R() - .5) * .25, sp = (1.4 + R()) * u * 2; Object.assign(p, { vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, r: (7 + R() * 5) * u, dec: 0 }); }
    else { const sp = (1.6 + R() * 2.4) * u * 2.2, ang = o.ang + (R() - .5) * .5;
      Object.assign(p, { x: o.x + (R() - .5) * 10 * u, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, r: (10 + R() * 12) * u * 1.2, a: (R() - .5) * .8, va: (R() - .5) * .03, dec: 0, img: bitImg(this.bits[Math.floor(R() * this.bits.length)]) }); }
  }
  frame(o, dt, now) {
    const k = Math.min(3, dt / 16.67), g = .32 * this.u * 2 * k, { c, W, H } = this;
    c.clearRect(0, 0, W, H);
    const m = this.mode || 'pour', u = this.u;
    for (const q of this.K) {
      if (q.dead) { if (this.on && o && now >= q.born) this.spawn(o, q); else continue; }
      if (m === 'spray') { const f = Math.pow(.93, k); q.vx *= f; q.vy = q.vy * f + g * .06; q.r += .5 * u * k; }
      else if (m === 'bubble') { q.vx += Math.sin(now / 260 + q.ph) * .05 * u * k; q.vy *= Math.pow(.995, k); }
      else if (m === 'wipe') { if (q.vy > 0) { q.vy = Math.min(q.vy + g * .12, 1.6 * u); q.vx = Math.sin(now / 420 + q.ph) * 1.8 * u; q.a = Math.sin(now / 380 + q.ph) * .35; } else q.vy += g * .5; }
      else if (m === 'drop') q.vy += g * .8;
      else q.vy += g;
      q.x += q.vx * k; q.y += q.vy * k; q.a = (q.a || 0) + (q.va || 0) * k; q.life -= (q.dec || 0) * k;
      if (q.y > H + 120 || q.y < -160 || q.life <= 0) { q.dead = true; this.again(q, now); continue; }
      this.draw(q, m, now);
    }
    const st = this.strip;
    if (st && st.life > 0) {
      st.vy += g * .8; st.x += st.vx * k; st.y += st.vy * k; st.a += st.va * k; st.life -= .012 * k;
      c.save(); c.globalAlpha = Math.max(0, st.life); c.translate(st.x, st.y); c.rotate(st.a); c.fillStyle = st.color; c.strokeStyle = '#000'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(-st.w / 2, -st.h / 2); c.lineTo(st.w / 2, -st.h / 2);
      for (let x = st.w / 2; x > -st.w / 2; x -= st.w / 14) c.lineTo(x - st.w / 28, st.h / 2 + (Math.round(x) % 2 ? 6 : -2)); c.closePath(); c.fill(); c.stroke(); c.restore();
    }
  }
}
Pour.prototype.draw = function (q, m, now) {
  const c = this.c, L = Math.max(0, Math.min(1, q.life));
  c.save(); c.translate(q.x, q.y);
  if (m === 'spray') { c.globalAlpha = L * .8; c.fillStyle = '#fff'; c.strokeStyle = 'rgba(28,23,51,.35)'; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, q.r, 0, 6.29); c.fill(); c.stroke(); }
  else if (m === 'bubble') { const pop = L < .12; c.globalAlpha = pop ? L / .12 : 1; c.lineWidth = 2.5; c.strokeStyle = '#1C1733'; c.fillStyle = 'rgba(255,255,255,.55)';
    c.beginPath(); c.arc(0, 0, q.r * (pop ? 1.25 : 1), 0, 6.29); c.fill(); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-q.r * .35, -q.r * .38, q.r * .26, q.r * .16, -.6, 0, 6.29); c.fill(); }
  else if (m === 'wipe') { const s = Math.max(.05, Math.min(1, (now - q.t0) / 260)), w = q.r * 1.15 * s, h = q.r * .9 * s; c.rotate(q.a || 0); c.globalAlpha = Math.min(1, L * 3);
    c.fillStyle = '#fff'; c.strokeStyle = '#1C1733'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-w / 2, -h / 2);
    for (let i = 1; i <= 8; i++) c.lineTo(-w / 2 + w * i / 8, -h / 2 + (i % 2 ? -3 : 3) * s);
    for (let i = 1; i <= 8; i++) c.lineTo(w / 2 - w * i / 8, h / 2 + (i % 2 ? 3 : -3) * s);
    c.closePath(); c.fill(); c.stroke(); c.fillStyle = this.col; c.globalAlpha *= .55;
    for (let y = -1; y <= 1; y++) for (let x = -2; x <= 2; x++) { c.beginPath(); c.arc(x * w / 6, y * h / 4, 2.2 * s, 0, 6.29); c.fill(); } }
  else if (m === 'drop') { const r = q.r; c.rotate(Math.atan2(q.vy, q.vx) - Math.PI / 2); c.fillStyle = this.col; c.strokeStyle = '#1C1733'; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(0, -r * 1.9); c.bezierCurveTo(r * .9, -r * .6, r, 0, r, r * .2); c.arc(0, r * .2, r, 0, Math.PI); c.bezierCurveTo(-r, 0, -r * .9, -r * .6, 0, -r * 1.9); c.fill(); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.ellipse(-r * .35, r * .1, r * .18, r * .32, .3, 0, 6.29); c.fill(); }
  else if (q.img) { c.rotate(q.a); c.drawImage(q.img, -q.r, -q.r, q.r * 2, q.r * 2); }
  c.restore();
};
export const hexRGB = (h, dark = 0) => [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * (1 - dark)));

/* ---------- treat pile: rain from cursor, circle physics, grows on the floor ---------- */
export class Pile {
  constructor(canvas, kinds, touch = false) {
    this.cv = canvas;
    this.c = canvas.getContext('2d');
    this.kinds = kinds;
    this.touch = touch;
    this.B = [];
    this.nextKind = 0;
    this.lastSpawn = -Infinity;
    this.resize();
  }
  get compact() { return this.touch || this.W < 600 || lite(); }
  get max() { return 8; }
  get autoLimit() { return this.compact ? 1 : 2; }
  canAdd(now) { return now - this.lastSpawn >= (this.compact ? 580 : 380); }
  clear() {
    this.B.length = 0;
    this.c.clearRect(0, 0, this.W, this.H);
  }
  resize() { const r = this.cv.getBoundingClientRect(), dpr = DPR(1); this.W = r.width; this.H = r.height; this.cv.width = this.W * dpr; this.cv.height = this.H * dpr; this.c.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.U = this.H / 4.56; this.size = Math.min(this.H * .1, this.W * .19) * (this.W < 600 ? .85 : 1); }
  add(x, y, now = performance.now()) {
    if (!this.canAdd(now)) return false;
    this.lastSpawn = now;
    sfx('kibble', { t: .25 });
    const k = this.kinds[this.nextKind++ % this.kinds.length];
    const b = this.B.length >= this.max ? this.B.shift() : {};
    Object.assign(b, { x: x + (Math.random() - .5) * 12, y, vx: (Math.random() - .5) * 40, vy: 0, a: (Math.random() - .5) * .5, img: bitImg(k), born: now, fadeAt: Infinity, r: this.size * .36 });
    this.B.push(b);
    return true;
  }
  frame(dt, now) {
    const { B, W, H, U, c } = this;
    if (!B.length) return;
    const d = Math.min(.05, dt / 1000);
    const fadeDuration = 180;
    while (B.length && now >= B[0].fadeAt + fadeDuration) B.shift();
    // Leave recent drops on screen while the four oldest fade together.
    if (B.length && B[0].fadeAt === Infinity) {
      if (B.length >= 6) {
        for (let i = 0; i < 4; i++) B[i].fadeAt = now;
      } else if (now - this.lastSpawn >= 1100) {
        // Stagger leftovers so a small pile never vanishes all at once.
        for (let i = 0; i < B.length; i++) B[i].fadeAt = now + i * 130;
      }
    }
    c.clearRect(0, 0, W, H);
    for (const b of B) {
      b.vy = Math.min(2.2 * U, b.vy + 5 * U * d); b.x += b.vx * d; b.y += b.vy * d; 
      if (b.y > H - b.r) { b.y = H - b.r; b.vy *= -.05; b.vx *= .9; }
      if (b.x < b.r) { b.x = b.r; b.vx *= -.4; } if (b.x > W - b.r) { b.x = W - b.r; b.vx *= -.4; }
    }
    for (let pass = 0; pass < 3; pass++) for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
      const a = B[i], e = B[j], dx = e.x - a.x, dy = e.y - a.y, m = a.r + e.r; if (Math.abs(dx) > m || Math.abs(dy) > m) continue;
      const dd = Math.hypot(dx, dy) || .01; if (dd >= m) continue;
      const o = (m - dd) / 2, nx = dx / dd, ny = dy / dd; a.x -= nx * o; a.y -= ny * o; e.x += nx * o; e.y += ny * o;
      const rv = (e.vx - a.vx) * nx + (e.vy - a.vy) * ny; if (rv < 0) { const q = rv * .5; a.vx += nx * q; a.vy += ny * q; e.vx -= nx * q; e.vy -= ny * q; }
    }
    for (const b of B) {
      const age = Math.max(0, now - b.born), z = this.size * Math.min(1, age / 200);
      c.save();
      c.globalAlpha = Math.min(1, 1 - (now - b.fadeAt) / fadeDuration);
      c.translate(b.x, b.y);
      c.rotate(b.a);
      c.drawImage(b.img, -z / 2, -z / 2, z, z);
      c.restore();
    }
  }
}

/* ---------- sticker SVGs ---------- */
export function starburst(l1, l2, fill = '#000', ink = '#fff') {
  const pts = []; for (let i = 0; i < 48; i++) { const r = i % 2 ? 80 : 100, a = i / 48 * Math.PI * 2; pts.push((100 + Math.cos(a) * r).toFixed(1) + ',' + (100 + Math.sin(a) * r).toFixed(1)); }
  return `<svg viewBox="0 0 200 200"><polygon points="${pts.join(' ')}" fill="${fill}"/><text x="100" y="92" text-anchor="middle" font-family="Anton" font-size="46" fill="${ink}">${l1}</text><text x="100" y="138" text-anchor="middle" font-family="Kanit" font-weight="800" font-size="34" fill="${ink}">${l2}</text></svg>`;
}
export function ringBadge(txt, id) {
  return `<svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="96" fill="#fff" stroke="#000" stroke-width="4"/><path id="${id}" d="M100,26 a74,74 0 1,1 -0.1,0" fill="none"/>
  <g class="spin"><text font-family="Anton" font-size="23" letter-spacing="1"><textPath href="#${id}" textLength="462" lengthAdjust="spacing">${txt}</textPath></text></g>
  <image href="img/mark.svg" x="58" y="58" width="84" height="84"/></svg>`;
}
export const eyesSVG = () => `<svg viewBox="0 0 90 60"><g stroke="#000" stroke-width="4"><ellipse cx="30" cy="30" rx="17" ry="26" fill="#fff"/><ellipse cx="66" cy="30" rx="17" ry="26" fill="#fff"/></g><ellipse cx="35" cy="38" rx="8" ry="11"/><ellipse cx="71" cy="38" rx="8" ry="11"/><path d="M4 18l-4-6M4 34H-3" stroke="#000" stroke-width="4" stroke-linecap="round"/></svg>`;
export const smileySVG = () => `<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="54" fill="#F1CD7E" stroke="#000" stroke-width="6"/><circle cx="42" cy="50" r="7"/><circle cx="78" cy="50" r="7"/><path d="M34 72c10 16 42 16 52 0" fill="none" stroke="#000" stroke-width="6" stroke-linecap="round"/></svg>`;
export const ICONS = {
  spark: '<path d="M20 0C22 14 26 18 40 20C26 22 22 26 20 40C18 26 14 22 0 20C14 18 18 14 20 0Z"/>',
  plus: '<path d="M16 4h8v12h12v8H24v12h-8V24H4v-8h12z"/>',
  paw: '<ellipse cx="20" cy="27" rx="8" ry="7"/><circle cx="9" cy="17" r="4"/><circle cx="16" cy="9" r="4"/><circle cx="24" cy="9" r="4"/><circle cx="31" cy="17" r="4"/>',
  bolt: '<path d="M24 0L6 23h12l-4 17 20-25H22z"/>',
  ring: '<circle cx="20" cy="20" r="15" fill="none" stroke="currentColor" stroke-width="4"/>',
};
export const icon = (k, cls = '') => `<svg class="${cls}" viewBox="0 0 40 40" fill="currentColor">${ICONS[k]}</svg>`;

/* stop-motion jiggle every 6 s: steps every 125 ms */
export function jiggle(els) {
  let stop = false;
  const run = () => { if (stop) return; els.forEach(({ el, dur, off, j, base = 0, pulse }) => { const t0 = performance.now();
      const id = setInterval(() => { const p = (performance.now() - t0) / dur; if (p >= 1 || stop) { clearInterval(id); el.style.rotate = base + 'deg'; el.style.scale = ''; return; }
        el.style.rotate = (base + off * Math.sin(Math.PI * p) + (Math.random() * 2 - 1) * j) + 'deg'; if (pulse) el.style.scale = 1 + (pulse - 1) * Math.sin(Math.PI * p); }, 125); }); };
  const iv = setInterval(run, 6000); setTimeout(run, 1200);
  return () => { stop = true; clearInterval(iv); };
}

/* ---------- feeding bowl: kibble pours in to match the daily amount (dog = deep bowl, cat = shallow dish on a stand with ears).
   No physics: each piece falls to a precomputed slot in a mound, so it is cheap and never spins or jitters once settled. */
export class Bowl {
  constructor(canvas) {
    this.cv = canvas; this.c = canvas.getContext('2d'); this.pieces = []; this.n = 0; this.pet = 'dog'; this.col = '#F1CD7E'; this.raf = 0; this.live = false;
    this.ro = new ResizeObserver(() => this.size()); this.ro.observe(canvas); this.size();
  }
  size() {
    const r = this.cv.getBoundingClientRect(), dpr = DPR(2); if (!r.width) return;
    this.W = r.width; this.H = r.height; this.cv.width = r.width * dpr; this.cv.height = r.height * dpr; this.c.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.geo(); this.pieces.forEach((p, i) => { const s = this.slots[i]; if (s) { p.tx = s.x; p.ty = s.y; if (p.done) { p.x = s.x; p.y = s.y; } } }); this.draw();
  }
  geo() {
    const { W, H } = this, cat = this.pet === 'cat';
    const rx = Math.min(W * (cat ? .3 : .33), cat ? 150 : 160), ry = rx * (cat ? .3 : .26);
    const rimY = H * (cat ? .52 : .5), baseY = cat ? rimY + rx * .36 : Math.min(H * .9, rimY + rx * .62), brx = rx * (cat ? .72 : .7);
    this.g = { cx: W / 2, rx, ry, rimY, baseY, brx, cat, pr: rx * (cat ? .075 : .085) };
    // slots: candidates inside the bowl floor and the mound above it, ordered bottom-up
    const g = this.g, step = g.pr * 1.45, mound = rx * (cat ? .5 : .62), cand = [];
    let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let y = rimY + ry * .75; y > rimY - ry - mound; y -= step * .8) for (let x = -rx; x <= rx; x += step) {
      const px = x + (rnd() - .5) * step * .6, py = y + (rnd() - .5) * step * .5, u = px / (rx * .9);
      if (Math.abs(u) >= 1) continue;
      const floor = rimY + ry * .72 * Math.sqrt(1 - u * u), top = rimY - ry * .2 - mound * (1 - u * u);
      if (py > floor || py < top) continue;
      cand.push({ x: g.cx + px, y: py, s: (floor - py) / (floor - top) + rnd() * .12 });
    }
    this.slots = cand.sort((a, b) => a.s - b.s);
  }
  set(n, pet, col) {
    if (col) this.col = col;
    if (pet && pet !== this.pet) { this.pet = pet; this.pieces = []; this.geo(); }
    n = Math.min(n, this.slots.length);
    const now = performance.now(); if (!RM && n > this.pieces.length) sfx('pour', { n: Math.ceil((n - this.pieces.length) / 3) });
    while (this.pieces.length < n) {
      const i = this.pieces.length, s = this.slots[i], k = this.pieces.filter(p => !p.done).length;
      const pc = { tx: s.x, ty: s.y, x: this.g.cx + (Math.random() - .5) * this.g.rx * .35, y: -20, t0: now + k * 22, a: (Math.random() - .5) * 2, done: RM, out: 0,
        shape: Math.random() < .14 ? 2 : Math.random() < .5 ? 1 : 0, tone: ['#9A5B2A', '#B87436', '#7A4520', '#C98A45'][Math.floor(Math.random() * 4)], bit: Math.random() < .12 };
      if (RM) { pc.x = s.x; pc.y = s.y; }
      this.pieces.push(pc);
    }
    if (this.pieces.length > n) this.pieces.slice(n).forEach(p => { if (!p.out) p.out = now; });
    this.n = n; this.kick();
  }
  kick() { if (!this.raf) this.raf = requestAnimationFrame(t => this.tick(t)); }
  tick(now) {
    this.raf = 0; let busy = false;
    for (const p of this.pieces) {
      if (p.out) { busy = true; continue; }
      if (p.done || now < p.t0) { busy ||= !p.done; continue; }
      const t = (now - p.t0) / 1000, y = -20 + 1900 * t * t, dist = p.ty + 20, f = Math.min(1, (y + 20) / dist);
      p.x = lerp(p.x, p.tx, Math.min(1, f * .25 + .02)); p.y = Math.min(y, p.ty);
      if (y >= p.ty) { p.x = p.tx; p.y = p.ty; p.done = true; p.land = now; } busy = true;
    }
    this.pieces = this.pieces.filter(p => !(p.out && now - p.out > 260));
    this.draw(now);
    if (busy || this.pieces.some(p => p.land && now - p.land < 220)) this.kick();
  }
  draw(now = performance.now()) {
    const { c, W, H, g } = this; if (!g) return; c.clearRect(0, 0, W, H);
    const { cx, rx, ry, rimY, baseY, brx, cat } = g;
    const body = () => { c.beginPath(); c.moveTo(cx - rx, rimY); c.ellipse(cx, rimY, rx, ry, 0, Math.PI, 0, true); c.lineTo(cx + brx, baseY); c.ellipse(cx, baseY, brx, ry * .8, 0, 0, Math.PI, false); c.closePath(); };
    c.lineWidth = 3; c.strokeStyle = '#000'; c.lineJoin = 'round';
    if (cat) { // stand legs + ears behind the dish
      c.fillStyle = '#fff';
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(cx + s * brx * .55, baseY); c.lineTo(cx + s * brx * .75, baseY + rx * .32); c.lineTo(cx + s * brx * .62, baseY + rx * .32); c.lineTo(cx + s * brx * .4, baseY); c.closePath(); c.fill(); c.stroke(); }
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(cx + s * rx * .78, rimY - ry * .3); c.lineTo(cx + s * rx * .66, rimY - ry * 2.3); c.lineTo(cx + s * rx * .3, rimY - ry * .85); c.closePath(); c.fillStyle = this.col; c.fill(); c.stroke();
        c.beginPath(); c.moveTo(cx + s * rx * .68, rimY - ry * .65); c.lineTo(cx + s * rx * .64, rimY - ry * 1.7); c.lineTo(cx + s * rx * .44, rimY - ry * .95); c.closePath(); c.fillStyle = '#E9B4CA'; c.fill(); }
    }
    // hard shadow + inside
    c.save(); c.translate(7, 7); body(); c.fillStyle = '#000'; c.fill(); c.restore();
    c.beginPath(); c.ellipse(cx, rimY, rx, ry, 0, 0, 7); c.fillStyle = '#3b2416'; c.fill(); c.stroke();
    // kibble
    const r = g.pr;
    for (const p of this.pieces) {
      let k = 1; if (p.out) k = 1 - Math.min(1, (now - p.out) / 260);
      let sq = 1; if (p.land) { const d = (now - p.land) / 220; if (d < 1) sq = 1 - .25 * Math.sin(d * Math.PI); }
      c.save(); c.translate(p.x, p.y - (p.out ? (1 - k) * 30 : 0)); c.rotate(p.a); c.scale(k, k * sq); c.globalAlpha = k;
      c.fillStyle = p.bit ? this.col : p.tone; c.lineWidth = 1.5; c.beginPath();
      if (cat && p.shape === 2) { c.moveTo(-r, 0); c.quadraticCurveTo(0, -r * .9, r * .7, 0); c.lineTo(r * 1.1, -r * .5); c.lineTo(r * 1.1, r * .5); c.lineTo(r * .7, 0); c.quadraticCurveTo(0, r * .9, -r, 0); } // fish
      else if (p.shape === 2) { for (const s of [-1, 1]) { c.moveTo(s * r * .9 + r * .35, -r * .35); c.arc(s * r * .9, -r * .35, r * .35, 0, 7); c.moveTo(s * r * .9 + r * .35, r * .35); c.arc(s * r * .9, r * .35, r * .35, 0, 7); } c.rect(-r * .9, -r * .28, r * 1.8, r * .56); } // bone
      else if (p.shape === 1) { c.moveTo(0, -r); c.lineTo(r * .95, r * .7); c.lineTo(-r * .95, r * .7); c.closePath(); }
      else c.ellipse(0, 0, r, r * .8, 0, 0, 7);
      c.fill(); c.stroke(); c.restore();
    }
    c.globalAlpha = 1; c.lineWidth = 3;
    // front of the bowl covers the pieces below the rim
    body(); c.fillStyle = cat ? '#fff' : this.col; c.fill(); c.stroke();
    c.save(); body(); c.clip();
    c.fillStyle = cat ? this.col : '#fff'; c.fillRect(cx - rx - 4, rimY + (baseY - rimY) * (cat ? .5 : .42), rx * 2 + 8, (baseY - rimY) * (cat ? .22 : .16));
    c.restore();
    // emblem: paw (dog) / fish (cat)
    const ey = rimY + ry + (baseY - rimY - ry) * (cat ? .1 : .35), es = rx * (cat ? .1 : .13); c.fillStyle = '#000';
    if (!cat) { c.beginPath(); c.ellipse(cx, ey + es * .35, es * .55, es * .45, 0, 0, 7); for (const [dx, dy] of [[-.62, -.15], [-.24, -.55], [.24, -.55], [.62, -.15]]) { c.moveTo(cx + dx * es + es * .2, ey + dy * es); c.arc(cx + dx * es, ey + dy * es, es * .2, 0, 7); } c.fill(); }
    // rim highlight line
    c.beginPath(); c.ellipse(cx, rimY, rx, ry, 0, Math.PI * 1.05, Math.PI * 1.95); c.strokeStyle = '#000'; c.stroke();
  }
  destroy() { cancelAnimationFrame(this.raf); this.ro.disconnect(); }
}
