/* ---------- #events (กิจกรรม): walk through the shop's past events ----------
   A ring-shaped corridor rendered with three.js. Event photos hang on both walls in thick black frames with a colour
   mat, in their own shape (portrait, square, round or wide). Scrolling the page walks forward one lap (the gallery is
   sticky), the arrow buttons / keys / a drag step along it. Click a photo to glide up to it, click again to open the
   event. Below the walk: every event as a card list. Without WebGL (or in smooth mode) the list is all you get. */
import * as THREE from 'three';
import { events, fetchEvents, thDate, aspectOf } from './eventStore.js';
import { RM, TOUCH, clamp, esc, scrollY_, scrollTo } from './main.js';
import { dpr } from './perf.js';
import { sfx } from './sfx.js';

const TAU = Math.PI * 2, R = 18, RIN = 12.2, H = 6.2, PY = 1.98, OUT = 30, INN = 20, STEP = TAU / OUT;
const small = () => matchMedia('(max-width: 819px), (orientation: portrait) and (max-width: 1100px), (orientation: landscape) and (max-height: 500px)').matches;
const portrait = () => small() && innerHeight > innerWidth;
const ease4 = t => 1 - Math.pow(1 - t, 4), ease2 = t => 1 - Math.pow(1 - t, 2), ease3 = t => 1 - Math.pow(1 - t, 3);
/* frame size in metres by shape */
const SIZE = { portrait: [1.36, 1.82], square: [1.6, 1.6], round: [1.66, 1.66], wide: [2.5, 1.42] };
const sizeOf = e => SIZE[e.shape] || SIZE.portrait;

function canvasTex(cv) { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }
function gradTex(stops, w = 4, h = 256, lines = 0) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'), g = c.createLinearGradient(0, 0, 0, h);
  stops.forEach(([o, col]) => g.addColorStop(o, col)); c.fillStyle = g; c.fillRect(0, 0, w, h);
  if (lines) { c.strokeStyle = 'rgba(0,0,0,.05)'; c.lineWidth = 2; for (let y = h - lines; y > 0; y -= lines) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } for (let x = 0; x < w; x += lines) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } }
  return canvasTex(cv);
}
function wrap(c, text, maxW) { const out = []; let line = ''; for (const ch of [...String(text)]) { if (c.measureText(line + ch).width > maxW && line) { out.push(line); line = ch; } else line += ch; } if (line) out.push(line); return out; }
/* an event without a photo yet: a poster in the site's style */
function posterTex(e) {
  const a = aspectOf(e.shape), W = 900, Hh = Math.round(W / a), cv = document.createElement('canvas'); cv.width = W; cv.height = Hh; const c = cv.getContext('2d');
  c.fillStyle = e.color || '#F1CD7E'; c.fillRect(0, 0, W, Hh);
  c.strokeStyle = 'rgba(0,0,0,.09)'; c.lineWidth = 3; for (let x = 0; x < W; x += 60) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, Hh); c.stroke(); } for (let y = 0; y < Hh; y += 60) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
  c.fillStyle = '#000'; c.textBaseline = 'alphabetic';
  if (e.shape === 'round') { /* a circle cuts the corners: centre everything and keep it inside the middle band */
    c.textAlign = 'center'; c.font = `400 ${Math.round(W * .17)}px Anton, Impact, sans-serif`; c.fillText('EVENT', W / 2, Hh * .42);
    c.font = `800 ${Math.round(W * .062)}px Kanit, Anuphan, sans-serif`;
    wrap(c, e.title.replace(/^ตัวอย่าง:\s*/, ''), W * .62).slice(0, 2).forEach((l, i) => c.fillText(l, W / 2, Hh * .55 + i * W * .08));
    if (e.sample) { c.save(); c.translate(W / 2, Hh * .78); c.rotate(-.08); c.fillRect(-130, -40, 260, 70); c.fillStyle = '#fff'; c.font = `800 40px Kanit, sans-serif`; c.fillText('ตัวอย่าง', 0, 10); c.restore(); }
    return canvasTex(cv);
  }
  c.font = `400 ${Math.round(W * .2)}px Anton, Impact, sans-serif`;
  c.fillText('EVENT', W * .07, Hh * (e.shape === 'wide' ? .42 : .3));
  c.font = `800 ${Math.round(W * .075)}px Kanit, Anuphan, sans-serif`;
  wrap(c, e.title.replace(/^ตัวอย่าง:\s*/, ''), W * .84).slice(0, 3).forEach((l, i) => c.fillText(l, W * .08, Hh * (e.shape === 'wide' ? .62 : .5) + i * W * .095));
  if (e.sample) { c.save(); c.translate(W * .78, Hh * .86); c.rotate(-.12); c.fillStyle = '#000'; c.fillRect(-150, -46, 300, 80); c.fillStyle = '#fff'; c.font = `800 46px Kanit, sans-serif`; c.textAlign = 'center'; c.fillText('ตัวอย่าง', 0, 12); c.restore(); }
  return canvasTex(cv);
}
/* the plate under each frame: date, title, place */
function labelTex(e) {
  const W = 760, Hh = 300, cv = document.createElement('canvas'); cv.width = W; cv.height = Hh; const c = cv.getContext('2d');
  c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 8; c.fillRect(4, 4, W - 20, Hh - 20); c.fillStyle = '#000'; c.fillRect(20, Hh - 16, W - 20, 12); c.fillRect(W - 16, 20, 12, Hh - 20);
  c.strokeRect(4, 4, W - 20, Hh - 20);
  const d = thDate(e.date); c.fillStyle = e.color || '#F1CD7E'; c.fillRect(30, 30, Math.max(150, c.measureText(d).width + 40), 56);
  c.fillStyle = '#000'; c.font = '700 34px Kanit, sans-serif'; c.fillText(d || 'กิจกรรม', 46, 70);
  c.font = '800 54px Kanit, sans-serif'; wrap(c, e.title, W - 90).slice(0, 2).forEach((l, i) => c.fillText(l, 34, 150 + i * 60));
  c.font = '600 36px Kanit, sans-serif'; c.fillStyle = '#222'; c.fillText(e.place || '', 34, 258);
  return canvasTex(cv);
}
function radial(inner, a0, size = 256) { const cv = document.createElement('canvas'); cv.width = cv.height = size; const c = cv.getContext('2d'), g = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner); g.addColorStop(a0, inner); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, size, size); return canvasTex(cv); }
/* crop a photo texture to cover a frame of aspect fa */
function cover(t, fa) { const img = t.image, ia = img.width / img.height; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  if (ia > fa) { t.repeat.set(fa / ia, 1); t.offset.set((1 - fa / ia) / 2, 0); } else { t.repeat.set(1, ia / fa); t.offset.set(0, (1 - ia / fa) / 2); } t.needsUpdate = true; }

export function mountEvents(app) {
  const EV = events(), useGL = !!window.WebGLRenderingContext;
  app.innerHTML = `<section class="evx" id="evx">
    ${useGL ? `<div class="evx__walk" id="evWalk" style="--laps:${Math.max(4, Math.min(9, EV.length + 3))}"><div class="evx__pin">
      <canvas class="evx__cv" id="evCv" aria-label="ทางเดินภาพกิจกรรมของร้าน"></canvas><div class="evx__veil" id="evVeil"></div>
      <div class="evx__ui">
        <div class="evx__arrows"><button type="button" class="evx__ar" id="evPrev" aria-label="ภาพก่อนหน้า"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><button type="button" class="evx__ar" id="evNext" aria-label="ภาพถัดไป"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button></div>
        <p class="evx__hint" id="evHint"><span class="m"><span>เลื่อนลง ลาก หรือกดลูกศรบนพื้นเพื่อเดิน</span></span><span class="m"><span>กดที่รูปเพื่อดูรายละเอียด</span></span></p>
        <div class="evx__cap"><p class="evx__k m"><span>WALK WITH US · กิจกรรมที่เราเคยจัด</span></p>
          <h1 class="evx__h disp"><span class="m"><span>OUR</span></span> <span class="m"><span>EVENTS</span></span></h1>
          <a class="evx__all m" href="#evList" id="evAll"><span>ดูทั้งหมด ${EV.length} กิจกรรม ↓</span></a></div>
        <p class="evx__pill" id="evPill" aria-hidden="true">กดเพื่อเปิดดู</p>
        <button type="button" class="evx__wt" id="evWalkTip">${matchMedia('(pointer: coarse)').matches ? 'แตะลูกศรเพื่อเดินต่อ · หรือปัดขึ้น' : 'กดลูกศรเพื่อเดินต่อ · หรือเลื่อนเมาส์'}</button>
        <p class="evx__tip" id="evTip" aria-hidden="true"><span>กดที่รูปเพื่อดูรายละเอียด</span><svg viewBox="0 0 40 40"><path d="M6 6c10 2 20 12 26 26M32 32l-1-10M32 32l-10-2"/></svg></p>
      </div></div></div>` : ''}
    <div class="evx__list" id="evList">
      <header class="evx__lh"><p class="evx__k">ALLABOUTPET · ON THE ROAD</p><h2 class="disp">ALL EVENTS</h2><p>เราไม่ได้มีแค่หน้าเว็บ นี่คือที่ที่เราเคยไปเจอน้องๆ และเจ้าของตัวจริง</p></header>
      ${EV.length ? `<ol class="evx__cards">${EV.map((e, i) => `<li><button type="button" class="evc evc--${e.shape || 'portrait'}" data-ev="${i}" style="--c:${e.color || '#F1CD7E'}">
        <span class="evc__ph">${e.photo ? `<img src="${esc(e.photo)}" alt="" loading="lazy">` : `<span class="evc__po disp">EVENT</span>`}${e.sample ? '<i class="evc__s">ตัวอย่าง</i>' : ''}</span>
        <span class="evc__t"><small>${esc(thDate(e.date) || 'กิจกรรม')}</small><b>${esc(e.title)}</b><span>${esc(e.place || '')}</span></span></button></li>`).join('')}</ol>`
        : '<p class="evx__none">ยังไม่มีกิจกรรม เร็วๆ นี้เจอกัน</p>'}
    </div>
  </section>`;
  const $ = s => app.querySelector(s);
  let sheetClose = null;
  app.querySelectorAll('[data-ev]').forEach(b => b.onclick = () => openEvent(+b.dataset.ev, b));

  /* ---------- the event sheet ---------- */
  function openEvent(i, from) {
    sheetClose?.(); const e = EV[i]; if (!e) return; sfx('open');
    const el = document.createElement('div'); el.className = 'evs'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'evsT');
    const pics = [e.photo, ...(e.more || [])].filter(Boolean);
    el.innerHTML = `<div class="evs__card" style="--c:${e.color || '#F1CD7E'}">
      <button type="button" class="evs__x" aria-label="ปิด"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
      <div class="evs__ph evs__ph--${e.shape || 'portrait'}">${pics.length ? `<img id="evsImg" src="${esc(pics[0])}" alt="${esc(e.title)}">` : `<span class="evc__po disp">EVENT</span>`}</div>
      ${pics.length > 1 ? `<div class="evs__more" role="group" aria-label="รูปทั้งหมด">${pics.map((u, k) => `<button type="button" data-pic="${k}" aria-pressed="${!k}" aria-label="รูปที่ ${k + 1}"><img src="${esc(u)}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}
      <div class="evs__t"><p class="evs__d">${esc(thDate(e.date) || 'กิจกรรม')}</p><h2 id="evsT">${esc(e.title)}</h2>${e.place ? `<p class="evs__pl">${esc(e.place)}</p>` : ''}
        ${e.text ? `<div class="evs__tx">${esc(e.text).replace(/\n/g, '<br>')}</div>` : ''}
        <div class="evs__nav"><button type="button" class="btn" data-go="-1">← ก่อนหน้า</button><span>${i + 1} / ${EV.length}</span><button type="button" class="btn btn--ink" data-go="1">ถัดไป →</button></div></div>
    </div>`;
    const close = () => { el.remove(); removeEventListener('keydown', key); sheetClose = null; from?.focus?.(); };
    const key = ev => { if (ev.key === 'Escape') close(); if (ev.key === 'ArrowRight') openEvent((i + 1) % EV.length, from); if (ev.key === 'ArrowLeft') openEvent((i - 1 + EV.length) % EV.length, from); };
    el.querySelector('.evs__x').onclick = close; el.addEventListener('click', ev => { if (ev.target === el) close(); });
    el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => openEvent((i + +b.dataset.go + EV.length) % EV.length, from));
    el.querySelectorAll('[data-pic]').forEach(b => b.onclick = () => { el.querySelector('#evsImg').src = pics[+b.dataset.pic]; el.querySelectorAll('[data-pic]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
    addEventListener('keydown', key); document.body.append(el); el.querySelector('.evs__x').focus(); sheetClose = close;
  }

  const all = $('#evAll'); if (all) all.onclick = ev => { ev.preventDefault(); scrollTo($('#evList').getBoundingClientRect().top + scrollY_() - 70); };
  if (!useGL) return { destroy() { sheetClose?.(); } };

  /* ---------- three.js room ---------- */
  const cv = $('#evCv'), walk = $('#evWalk');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); } catch { walk.remove(); return { destroy() { sheetClose?.(); } }; }
  renderer.setPixelRatio(dpr(2)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(), WALL = 0xB7CBAD; scene.background = new THREE.Color(WALL); scene.fog = new THREE.Fog(WALL, 10, 44);
  const cam = new THREE.PerspectiveCamera(56, 1, .05, 100);
  const mats = [], geos = [], texs = [];
  const keep = (m, g, t) => { if (m) mats.push(m); if (g) geos.push(g); if (t) texs.push(t); };
  const mesh = (g, m) => { keep(m, g, m.map); return new THREE.Mesh(g, m); };
  /* walls with the site's faint grid, floor, ceiling */
  const ow = mesh(new THREE.CylinderGeometry(R, R, H, 160, 1, true), new THREE.MeshBasicMaterial({ map: gradTex([[0, '#ABC2A2'], [.22, '#BDD1B3'], [.6, '#BDD1B3'], [.9, '#B2C7A8'], [1, '#9FB595']], 512, 512, 64), side: THREE.BackSide }));
  ow.material.map.wrapS = THREE.RepeatWrapping; ow.material.map.repeat.set(28, 1); ow.position.y = H / 2; scene.add(ow);
  const iw = mesh(new THREE.CylinderGeometry(RIN, RIN, H, 120, 1, true), new THREE.MeshBasicMaterial({ map: gradTex([[0, '#B4C9AA'], [.3, '#C6D8BC'], [.8, '#C0D3B6'], [1, '#A6BC9C']], 512, 512, 64) }));
  iw.material.map.wrapS = THREE.RepeatWrapping; iw.material.map.repeat.set(19, 1); iw.position.y = H / 2; scene.add(iw);
  { const fc = document.createElement('canvas'); fc.width = fc.height = 1024; const c = fc.getContext('2d'), g = c.createRadialGradient(512, 512, 512 * RIN / R, 512, 512, 512);
    g.addColorStop(0, '#C99F69'); g.addColorStop(.55, '#D9B585'); g.addColorStop(1, '#C9A06C'); c.fillStyle = g; c.fillRect(0, 0, 1024, 1024);
    c.strokeStyle = 'rgba(0,0,0,.06)'; c.lineWidth = 2; for (let k = 0; k < 72; k++) { const a = k / 72 * TAU; c.beginPath(); c.moveTo(512 + Math.cos(a) * 512 * RIN / R, 512 + Math.sin(a) * 512 * RIN / R); c.lineTo(512 + Math.cos(a) * 512, 512 + Math.sin(a) * 512); c.stroke(); }
    const fl = mesh(new THREE.CircleGeometry(R, 160), new THREE.MeshBasicMaterial({ map: canvasTex(fc) })); fl.rotation.x = -Math.PI / 2; scene.add(fl); }
  const ce = mesh(new THREE.CircleGeometry(R, 120), new THREE.MeshBasicMaterial({ color: 0xDCE7D3, side: THREE.BackSide })); ce.rotation.x = -Math.PI / 2; ce.position.y = H; scene.add(ce);
  /* a colour stripe along the foot of both walls, like the site's borders */
  const strip = (r, side) => { const s = mesh(new THREE.CylinderGeometry(r, r, .16, 160, 1, true), new THREE.MeshBasicMaterial({ color: 0x111111, side })); s.position.y = .08; scene.add(s); };
  strip(R - .01, THREE.BackSide); strip(RIN + .01, THREE.FrontSide);

  /* ---------- frames ---------- */
  const halo = radial('rgba(255,255,255,.92)', .35), shade = radial('rgba(90,60,30,.3)', .25);
  keep(null, null, halo); keep(null, null, shade);
  const loader = new THREE.TextureLoader(); loader.setCrossOrigin('anonymous');
  const photoTex = new Map(), labelT = new Map(), posterT = new Map();
  const texFor = (e, i, fa, onReady) => {
    if (!e.photo) { if (!posterT.has(i)) { const t = posterTex(e); posterT.set(i, t); keep(null, null, t); } return posterT.get(i); }
    if (!photoTex.has(i)) { const t = loader.load(e.photo, tt => { cover(tt, fa); onReady?.(); }, undefined, () => {}); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); photoTex.set(i, t); keep(null, null, t); }
    return photoTex.get(i);
  };
  const picks = [], frames = [];
  function frame(i, ang, outer) {
    const e = EV[i], [pw, ph] = sizeOf(e), round = e.shape === 'round', g = new THREE.Group(), r = outer ? R - .02 : RIN + .02;
    g.position.set(Math.cos(ang) * r, 0, Math.sin(ang) * r);
    if (outer) g.lookAt(0, 0, 0); else g.lookAt(g.position.x * 2, 0, g.position.z * 2);
    const add = (geo, mat, x, y, z) => { const m = mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
    add(new THREE.PlaneGeometry(pw * 2.1, ph * 1.75), new THREE.MeshBasicMaterial({ map: halo, transparent: true, depthWrite: false }), 0, PY + .05, .005);
    add(new THREE.PlaneGeometry(pw * 1.3, ph * 1.2), new THREE.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false }), .07, PY - .08, .01);
    const col = new THREE.Color(e.color || '#F1CD7E'), black = new THREE.MeshBasicMaterial({ color: 0x111111 }), mat = new THREE.MeshBasicMaterial({ color: col });
    let photo;
    if (round) {
      const fr = add(new THREE.CylinderGeometry(pw / 2 + .07, pw / 2 + .07, .06, 96), black, 0, PY, .045); fr.rotation.x = Math.PI / 2;
      add(new THREE.CircleGeometry(pw / 2 + .035, 96), mat, 0, PY, .082);
      photo = add(new THREE.CircleGeometry(pw / 2 - .02, 96), new THREE.MeshBasicMaterial({ map: texFor(e, i, 1) }), 0, PY, .086);
    } else {
      add(new THREE.BoxGeometry(pw + .14, ph + .14, .06), black, 0, PY, .045);
      add(new THREE.PlaneGeometry(pw + .07, ph + .07), mat, 0, PY, .081);
      photo = add(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: texFor(e, i, pw / ph) }), 0, PY, .085);
    }
    /* site-style offset shadow block behind the frame */
    add(round ? new THREE.CircleGeometry(pw / 2 + .07, 64) : new THREE.PlaneGeometry(pw + .14, ph + .14), black, .06, PY - .06, .012);
    if (!labelT.has(i)) { const t = labelTex(e); labelT.set(i, t); keep(null, null, t); }
    const lw = 1.12, lh = lw * 300 / 760, lx = -pw / 2 + lw / 2 - (round ? .1 : .13);
    /* a flat card on a curved wall: lift it by the wall's bow at its far edge, or that edge sinks into the wall and the text is cut */
    const far = Math.abs(lx) + lw / 2, lift = .03 + far * far / (2 * (outer ? R : RIN));
    add(new THREE.PlaneGeometry(lw, lh), new THREE.MeshBasicMaterial({ map: labelT.get(i), transparent: true }), lx, PY - ph / 2 - .3 - lh / 2, lift);
    photo.userData = { i, ang, outer }; picks.push(photo); frames.push(g); scene.add(g);
  }
  const N = EV.length;
  if (N) { for (let s = 0; s < OUT; s++) frame(s % N, s * STEP, true); for (let k = 0; k < INN; k++) frame((k + Math.ceil(N / 2)) % N, (k + .5) * TAU / INN, false); }
  /* ---------- floor arrows: thin chevrons just ahead on the floor, tap them to walk on ---------- */
  const arrows = [], arrowHits = [], chevMat = [];
  for (let k = 0; k < 3; k++) {
    const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0x1a1a1a, transparent: true, opacity: .5, depthWrite: false }); chevMat.push(m); keep(m);
    for (const sgn of [1, -1]) { const geo = new THREE.PlaneGeometry(.56, .05); geo.rotateX(-Math.PI / 2); geo.translate(-.28 + .025, 0, 0); geo.rotateY(sgn * Math.PI / 4); keep(null, geo); g.add(new THREE.Mesh(geo, m)); }
    const hg = new THREE.PlaneGeometry(1, 1.1); hg.rotateX(-Math.PI / 2); const hm = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }); keep(hm, hg);
    const hb = new THREE.Mesh(hg, hm); hb.userData.walk = 1; g.add(hb); arrowHits.push(hb);
    scene.add(g); arrows.push(g);
  }
  const walkEl = $('#evWalkTip'), ap = new THREE.Vector3();
  function placeArrows(th0, now, show) {
    const rr = portrait() ? 15.05 : 15.2;
    arrows.forEach((g, k) => { const a = th0 - (.2 + k * .065), tx = Math.sin(a), tz = -Math.cos(a);
      g.position.set(rr * Math.cos(a), .015, rr * Math.sin(a)); g.rotation.y = Math.atan2(-tz, tx); g.visible = show;
      /* a soft wave runs forward through the three */
      chevMat[k].opacity = RM ? .45 : .22 + .4 * Math.max(0, Math.sin(now / 420 - k * 1.1)); });
  }

  /* labels are drawn with the site fonts: redraw once they are in */
  document.fonts?.ready.then(() => { if (!alive) return; labelT.forEach((t, i) => { const n = labelTex(EV[i]); t.image = n.image; t.needsUpdate = true; n.dispose(); }); posterT.forEach((t, i) => { const n = posterTex(EV[i]); t.image = n.image; t.needsUpdate = true; n.dispose(); }); });

  /* ---------- camera ---------- */
  const D = () => portrait() ? .14 + .9 * STEP : .14;
  const WALK = () => portrait() ? { r: 15.4, yaw: -.42, y: 1.9, pitch: -.1 } : { r: 15.6, yaw: -.3, y: 1.92, pitch: -.12 };
  const FOCUS = (outer, sh) => { const back = (portrait() ? 5.2 : 4.3) + (sh === 'wide' ? .6 : 0);
    return outer ? { r: R - back, yaw: Math.PI / 2, y: PY - (portrait() ? 1 : .5), pitch: 0 } : { r: RIN + back, yaw: -Math.PI / 2, y: PY - (portrait() ? 1 : .5), pitch: 0 }; };
  let th = D(), tgt = th, off = 0, alive = true, focus = null, glide = null, pose = { th, ...WALK() };
  const lap = () => { const r = walk.getBoundingClientRect(), len = walk.offsetHeight - innerHeight; return clamp(-r.top / Math.max(1, len)); };
  const walkTh = () => D() - lap() * TAU - off;
  function place(p) {
    const ct = Math.cos(p.th), st = Math.sin(p.th), tx = st, tz = -ct, nx = ct, nz = st, dx = Math.cos(p.yaw) * tx + Math.sin(p.yaw) * nx, dz = Math.cos(p.yaw) * tz + Math.sin(p.yaw) * nz;
    cam.position.set(p.r * ct, p.y, p.r * st); cam.lookAt(cam.position.x + dx, p.y + p.pitch, cam.position.z + dz);
  }
  function glideTo(to, ms = RM ? 0 : 950) { const from = { ...pose }, t0 = performance.now(); glide = { from, to, t0, ms }; }
  const near = (a, ref) => a + Math.round((ref - a) / TAU) * TAU;
  function focusOn(u) { const e = EV[u.i]; focus = u; sfx('pop'); glideTo({ th: near(u.ang, pose.th), ...FOCUS(u.outer, e.shape) }); hint(true); }
  function unfocus() { if (!focus) return; focus = null; tgt = walkTh(); glideTo({ th: tgt, ...WALK() }); hint(false); pill(false); }
  const hintEl = $('#evHint');
  const hint = f => { $('.evx__ui').classList.toggle('focus', f); const s = hintEl.querySelectorAll('.m span'); s[0].textContent = f ? 'กดที่รูปอีกครั้งเพื่อเปิดรายละเอียด' : 'เลื่อนลง ลาก หรือกดลูกศรบนพื้นเพื่อเดิน'; s[1].textContent = f ? 'Esc หรือกดที่ว่างเพื่อถอยออกมา' : 'กดที่รูปเพื่อดูรายละเอียด'; };

  /* ---------- input ---------- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const hit = (x, y) => { const r = cv.getBoundingClientRect(); ndc.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, cam); return ray.intersectObjects(focus ? picks : [...picks, ...arrowHits])[0]?.object.userData || null; };
  let down = null, dragged = false, lastScroll = scrollY_();
  cv.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, off }; dragged = false; });
  addEventListener('pointermove', onMove);
  addEventListener('pointerup', onUp);
  function onMove(e) {
    if (down) { const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (!dragged && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) { dragged = true; cv.classList.add('drag'); if (focus) unfocus(); }
      /* dragging left walks forward */
      if (dragged) off = down.off - dx * (small() ? .0042 : .0022); }
    if (!TOUCH && e.target === cv && !dragged) { const u = hit(e.clientX, e.clientY); cv.style.cursor = u ? 'pointer' : down ? 'grabbing' : 'grab';
      const on = u && (u.walk || !focus || (u.i === focus.i && u.ang === focus.ang));
      pill(!!on, e.clientX, e.clientY, u?.walk ? 'กดเพื่อเดินต่อ →' : focus ? 'กดเพื่อเปิดรายละเอียด' : 'กดเพื่อดูใกล้ๆ'); }
    else if (e.target !== cv) pill(false);
  }
  function onUp(e) {
    if (!down) return; const was = dragged; down = null; dragged = false; cv.classList.remove('drag'); if (was) return;
    if (e.target !== cv) return; const u = hit(e.clientX, e.clientY);
    if (!u) return unfocus();
    if (u.walk) return stepBy(1);
    seen = true;
    if (focus && u.i === focus.i && u.ang === focus.ang) return openEvent(u.i);
    focusOn(u);
  }
  const pillEl = $('#evPill');
  function pill(on, x, y, t) { pillEl.classList.toggle('on', on); if (t) pillEl.textContent = t; if (on && x != null) { pillEl.style.left = x + 'px'; pillEl.style.top = y + 'px'; } }
  /* until the first photo is opened, a small tag points at the next photo on the right wall */
  let seen = false; const tipEl = $('#evTip'), wp = new THREE.Vector3();
  function tip(show) {
    if (show && !seen) {
      const W = cv.clientWidth, Hh = cv.clientHeight;
      const cand = picks.filter(m => m.userData.outer).map(m => ({ m, d: ((pose.th - m.userData.ang) % TAU + TAU) % TAU })).filter(c => c.d > .02 && c.d < .9).sort((a, b) => a.d - b.d);
      for (const { m } of cand) {
        m.getWorldPosition(wp); wp.y += sizeOf(EV[m.userData.i])[1] / 2 + .05; wp.project(cam);
        const x = (wp.x + 1) / 2 * W, y = (1 - wp.y) / 2 * Hh;
        if (wp.z < 1 && x > 220 && x < W - 20 && y > 120 && y < Hh * .6) { tipEl.classList.add('on'); tipEl.style.transform = `translate(${x}px, ${y}px)`; return; }
      }
    }
    tipEl.classList.remove('on');
  }

  const stepBy = d => { if (focus) unfocus(); sfx('step', { i: d > 0 ? 3 : 1 }); const cur = walkTh(); const snapped = (Math.round((cur - D()) / STEP) - d) * STEP + D(); off += cur - snapped; };
  $('#evNext').onclick = () => stepBy(1); $('#evWalkTip').onclick = () => stepBy(1); $('#evPrev').onclick = () => stepBy(-1);
  const onKey = e => { if (document.querySelector('.evs') || e.target.closest('input,textarea')) return; const r = walk.getBoundingClientRect(); if (r.bottom < innerHeight * .5 || r.top > innerHeight * .5) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); stepBy(1); } if (e.key === 'ArrowLeft') { e.preventDefault(); stepBy(-1); } if (e.key === 'Escape') unfocus(); };
  addEventListener('keydown', onKey);

  /* ---------- size + entrance ---------- */
  function size() { const w = cv.clientWidth, h = cv.clientHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w >= h ? 56 : 70; cam.updateProjectionMatrix(); }
  size(); addEventListener('resize', size);
  const veil = $('#evVeil'); veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: RM ? 0 : 900, easing: 'ease-out', fill: 'forwards' });
  app.querySelectorAll('.evx__ui .m > span, .evx__all > span').forEach((s, k) => s.animate([{ transform: 'translateY(105%)' }, { transform: 'none' }], { duration: RM ? 0 : 1000, delay: RM ? 0 : 250 + k * 60, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' }));
  const intro = { t0: performance.now(), ms: RM ? 0 : 1400 };

  /* ---------- frame ---------- */
  let last = performance.now(), visible = true;
  const io = new IntersectionObserver(([x]) => { visible = x.isIntersecting; }); io.observe(walk);
  function tick(now) {
    if (!alive) return; const dt = Math.min(.05, (now - last) / 1000); last = now;
    const sy = scrollY_(); if (focus && !glide && Math.abs(sy - lastScroll) > 40) unfocus(); if (!focus) lastScroll = sy;
    if (!focus && !glide) { tgt = walkTh(); th = RM ? tgt : th + (tgt - th) * (1 - Math.exp(-dt / .36)); pose = { th, ...WALK() }; }
    if (glide) { const t = glide.ms ? clamp((now - glide.t0) / glide.ms) : 1, a = glide.from, b = glide.to;
      pose = { th: a.th + (b.th - a.th) * ease4(t), yaw: a.yaw + (b.yaw - a.yaw) * ease2(t), r: a.r + (b.r - a.r) * ease3(t), y: a.y + (b.y - a.y) * ease3(t), pitch: a.pitch + (b.pitch - a.pitch) * ease3(t) };
      if (t >= 1) { glide = null; if (!focus) th = pose.th; } }
    const p = { ...pose }; const it = intro.ms ? clamp((now - intro.t0) / intro.ms) : 1;
    if (it < 1) { const k = 1 - (1 - Math.pow(2, -10 * it)); p.th += .16 * k; p.r -= .35 * k; }
    if (visible) { place(p); placeArrows(p.th, now, !focus && !glide); renderer.render(scene, cam); tip(!focus && !glide && it >= 1);
      let on = !focus && !glide && it >= 1; if (on) { arrows[1].getWorldPosition(ap); ap.project(cam); const x = (ap.x + 1) / 2 * cv.clientWidth, y = (1 - ap.y) / 2 * cv.clientHeight; on = ap.z < 1 && y < cv.clientHeight - 30; if (on) walkEl.style.transform = `translate(${x}px, ${y}px)`; }
      walkEl.classList.toggle('on', on); }
    raf = requestAnimationFrame(tick);
  }
  let raf = requestAnimationFrame(tick);
  if (TOUCH) cv.style.touchAction = 'pan-y';

  return { destroy() {
    alive = false; cancelAnimationFrame(raf); io.disconnect(); sheetClose?.();
    removeEventListener('pointermove', onMove); removeEventListener('pointerup', onUp); removeEventListener('keydown', onKey); removeEventListener('resize', size);
    geos.forEach(g => g.dispose()); mats.forEach(m => m.dispose()); texs.forEach(t => t?.dispose?.()); renderer.dispose();
  } };
}

/* load the shared list before the page draws (main awaits this for #events) */
export const loadEvents = () => fetchEvents();
