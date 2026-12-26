/* ---------- #events (กิจกรรม): the shop's past events on a curved gallery wall ----------
   three.js: framed posters hang on the inside of a big ring and the camera stands close, facing the wall. Swipe left
   or right (touch, mouse drag, sideways wheel, arrow keys or the buttons) to turn to the next one. Tap the middle
   poster to open the event, tap a neighbour to turn to it. Below: every event as a card list, which is all you get
   without WebGL. */
import * as THREE from 'three';
import { events, fetchEvents, thDate, aspectOf } from './eventStore.js';
import { RM, TOUCH, clamp, esc, scrollY_, scrollTo } from './main.js';
import { dpr } from './perf.js';
import { sfx } from './sfx.js';

const R = 18, H = 6.2, PY = 1.98, STEP = Math.PI * 2 / 30, AROUND = 4;
const WALL = 0xFFEDB5;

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
  const EV = events(), N = EV.length, useGL = !!window.WebGLRenderingContext && N > 0;
  app.innerHTML = `<section class="evx" id="evx">
    ${useGL ? `<div class="evg" id="evStage">
      <canvas class="evg__cv" id="evCv" tabindex="0" aria-label="ภาพกิจกรรมของร้าน ปัดซ้ายขวาเพื่อดู"></canvas>
      <h1 class="evg__k">WALK WITH US · กิจกรรมที่เราเคยจัด</h1>
      <div class="evg__ui">
        <div class="evg__nav"><button type="button" class="evg__ar" id="evPrev" aria-label="ภาพก่อนหน้า"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><p id="evCount" aria-live="polite"></p><button type="button" class="evg__ar" id="evNext" aria-label="ภาพถัดไป"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button></div>
        <p class="evg__hint">ปัดซ้ายขวาเพื่อดูต่อ · แตะรูปเพื่อดูรายละเอียด</p>
        <a class="evg__all" href="#evList" id="evAll">ดูทั้งหมด ${N} กิจกรรม ↓</a>
      </div></div>` : ''}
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

  if (!useGL) return { destroy() { sheetClose?.(); } };

  const cv = $('#evCv'), stage = $('#evStage');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); } catch { stage.remove(); return { destroy() { sheetClose?.(); } }; }
  $('#evAll').onclick = ev => { ev.preventDefault(); scrollTo($('#evList').getBoundingClientRect().top + scrollY_() - 70); };
  renderer.setPixelRatio(dpr(2)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(WALL); scene.fog = new THREE.Fog(WALL, 10, 44);
  const cam = new THREE.PerspectiveCamera(56, 1, .05, 100);
  const shared = [];
  const solid = (geo, mat) => { shared.push(geo, mat, mat.map); return new THREE.Mesh(geo, mat); };
  /* wall with the site's faint grid, pink floor, ceiling */
  const wall = solid(new THREE.CylinderGeometry(R, R, H, 160, 1, true), new THREE.MeshBasicMaterial({ map: gradTex([[0, '#FFE9A8'], [.22, '#FFEDB5'], [.6, '#FFEDB5'], [.9, '#F8E2A0'], [1, '#F8E2A0']], 512, 512, 64), side: THREE.BackSide }));
  wall.material.map.wrapS = THREE.RepeatWrapping; wall.material.map.repeat.set(28, 1); wall.position.y = H / 2; scene.add(wall);
  const floor = solid(new THREE.CircleGeometry(R, 160), new THREE.MeshBasicMaterial({ color: 0xF2B9CB })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const ceil = solid(new THREE.CircleGeometry(R, 120), new THREE.MeshBasicMaterial({ color: 0xFFF5D2, side: THREE.BackSide })); ceil.rotation.x = -Math.PI / 2; ceil.position.y = H; scene.add(ceil);
  const foot = solid(new THREE.CylinderGeometry(R - .01, R - .01, .16, 160, 1, true), new THREE.MeshBasicMaterial({ color: 0x111111, side: THREE.BackSide })); foot.position.y = .08; scene.add(foot);

  const halo = radial('rgba(255,255,255,.92)', .35), shade = radial('rgba(90,60,30,.3)', .25);
  shared.push(halo, shade);
  const loader = new THREE.TextureLoader(); loader.setCrossOrigin('anonymous');
  const photoTex = new Map(), labelT = new Map(), posterT = new Map();
  let dirty = true, alive = true;
  const texFor = (e, i, fa) => {
    if (!e.photo) { if (!posterT.has(i)) posterT.set(i, posterTex(e)); return posterT.get(i); }
    if (!photoTex.has(i)) { const t = loader.load(e.photo, tt => { cover(tt, fa); dirty = true; }); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); photoTex.set(i, t); }
    return photoTex.get(i);
  };
  /* one hanging frame per slot around the ring; only the slots near the camera exist, so any number of events loops */
  const slots = new Map();
  function frame(s) {
    const i = ((s % N) + N) % N, e = EV[i], [pw, ph] = sizeOf(e), round = e.shape === 'round', g = new THREE.Group(), ang = s * STEP, r = R - .07;
    g.position.set(Math.cos(ang) * r, 0, Math.sin(ang) * r); g.lookAt(0, 0, 0);
    const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
    /* the soft glow and shadow are wide: bend them with the wall, or the curve cuts them off with a hard edge */
    const bent = (w, h) => { const geo = new THREE.PlaneGeometry(w, h, 24, 1), a = geo.attributes.position; for (let k = 0; k < a.count; k++) a.setZ(k, a.getX(k) ** 2 / (2 * R)); return geo; };
    add(bent(pw * 2.1, ph * 1.75), new THREE.MeshBasicMaterial({ map: halo, transparent: true, depthWrite: false }), 0, PY + .05, .005);
    add(bent(pw * 1.3, ph * 1.2), new THREE.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false }), .07, PY - .08, .01);
    const black = new THREE.MeshBasicMaterial({ color: 0x111111 }), mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(e.color || '#F1CD7E') });
    let photo;
    if (round) {
      add(new THREE.CylinderGeometry(pw / 2 + .07, pw / 2 + .07, .06, 96), black, 0, PY, .045).rotation.x = Math.PI / 2;
      add(new THREE.CircleGeometry(pw / 2 + .035, 96), mat, 0, PY, .082);
      photo = add(new THREE.CircleGeometry(pw / 2 - .02, 96), new THREE.MeshBasicMaterial({ map: texFor(e, i, 1) }), 0, PY, .086);
    } else {
      add(new THREE.BoxGeometry(pw + .14, ph + .14, .06), black, 0, PY, .045);
      add(new THREE.PlaneGeometry(pw + .07, ph + .07), mat, 0, PY, .081);
      photo = add(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: texFor(e, i, pw / ph) }), 0, PY, .085);
    }
    add(round ? new THREE.CircleGeometry(pw / 2 + .07, 64) : new THREE.PlaneGeometry(pw + .14, ph + .14), black, .06, PY - .06, .012);
    if (!labelT.has(i)) labelT.set(i, labelTex(e));
    const lw = 1.9, lh = lw * 300 / 760;
    /* lift the flat label by the wall's bow at its edge, or the edge sinks into the curved wall */
    add(new THREE.PlaneGeometry(lw, lh), new THREE.MeshBasicMaterial({ map: labelT.get(i), transparent: true }), 0, PY - ph / 2 - .25 - lh / 2, .03 + lw * lw / (8 * R));
    photo.userData = { s, i }; g.userData.photo = photo; scene.add(g); return g;
  }
  const drop = g => { scene.remove(g); g.traverse(m => { m.geometry?.dispose(); m.material?.dispose(); }); };
  const fill = () => {
    const mid = Math.round(pos);
    for (const [s, g] of slots) if (Math.abs(s - mid) > AROUND) { drop(g); slots.delete(s); }
    for (let s = mid - AROUND; s <= mid + AROUND; s++) if (!slots.has(s)) slots.set(s, frame(s));
  };

  /* labels and posters use the site fonts: draw them again once those are in */
  document.fonts?.ready.then(() => { if (!alive) return; [[labelT, labelTex], [posterT, posterTex]].forEach(([map, draw]) => map.forEach((t, i) => { const n = draw(EV[i]); t.image = n.image; t.needsUpdate = true; n.dispose(); })); dirty = true; });

  /* ---------- turning ---------- */
  let pos = Math.min(1, N - 1), goal = pos, down = null, dragged = false, slotPx = 500, seen = -1;
  const count = () => { const i = ((Math.round(goal) % N) + N) % N; if (i !== seen) { seen = i; $('#evCount').textContent = `${i + 1} / ${N}`; } };
  const go = s => { goal = Math.round(s); count(); sfx('step', { i: 2 }); };
  $('#evPrev').onclick = () => go(goal - 1); $('#evNext').onclick = () => go(goal + 1);

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const hit = (x, y) => { const r = cv.getBoundingClientRect(); ndc.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, cam); return ray.intersectObjects([...slots.values()].map(g => g.userData.photo))[0]?.object.userData || null; };
  cv.addEventListener('pointerdown', e => { if (e.button) return; down = { x: e.clientX, y: e.clientY, pos, from: Math.round(goal) }; dragged = false; });
  const onMove = e => {
    if (down) { const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (!dragged && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) { dragged = true; cv.classList.add('drag'); }
      if (dragged) { pos = goal = down.pos - dx / slotPx; count(); dirty = true; } }
    else if (!TOUCH && e.target === cv) cv.style.cursor = hit(e.clientX, e.clientY) ? 'pointer' : 'grab';
  };
  const onUp = e => {
    if (!down) return; const { x, from } = down, was = dragged; down = null; dragged = false; cv.classList.remove('drag');
    if (was) { const dx = e.clientX - x; return go(Math.round(pos) === from && Math.abs(dx) > 40 ? from - Math.sign(dx) : pos); }
    if (e.type !== 'pointerup' || e.target !== cv) return;
    const u = hit(e.clientX, e.clientY); if (!u) return;
    if (u.s === Math.round(pos)) openEvent(u.i); else go(u.s);
  };
  addEventListener('pointermove', onMove); addEventListener('pointerup', onUp); addEventListener('pointercancel', onUp);
  /* a sideways trackpad or wheel turns too; an up/down one keeps scrolling the page */
  let wheelAt = 0;
  cv.addEventListener('wheel', e => { if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); e.stopPropagation(); if (Math.abs(e.deltaX) > 12 && e.timeStamp - wheelAt > 380) { wheelAt = e.timeStamp; go(goal + Math.sign(e.deltaX)); } }, { passive: false });
  const onKey = e => { if (document.querySelector('.evs') || e.target.closest('input,textarea') || stage.getBoundingClientRect().bottom < innerHeight * .5) return;
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); go(goal + d); } };
  addEventListener('keydown', onKey);

  /* ---------- camera and frame loop ---------- */
  let back = 4.3, camY = PY - .5;
  function size() {
    const w = cv.clientWidth, h = cv.clientHeight, tall = h > w;
    renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = tall ? 70 : 56; cam.updateProjectionMatrix();
    back = 5.4; camY = PY - (tall ? .55 : .62);
    slotPx = R * STEP * h / (2 * back * Math.tan(cam.fov * Math.PI / 360)); dirty = true;
  }
  size(); const ro = new ResizeObserver(size); ro.observe(stage);
  let visible = true, last = performance.now(), raf = 0;
  const io = new IntersectionObserver(([x]) => { visible = x.isIntersecting; dirty = true; }); io.observe(stage);
  function tick(now) {
    if (!alive) return; const dt = Math.min(.05, (now - last) / 1000); last = now; raf = requestAnimationFrame(tick);
    if (!down && pos !== goal) { pos = RM || Math.abs(goal - pos) < .002 ? goal : pos + (goal - pos) * (1 - Math.exp(-dt / .13)); dirty = true; }
    if (!visible || !dirty) return; dirty = false; fill();
    const th = pos * STEP, ct = Math.cos(th), st = Math.sin(th), r = R - back;
    cam.position.set(r * ct, camY, r * st); cam.lookAt(R * ct, camY, R * st); renderer.render(scene, cam);
  }
  count(); raf = requestAnimationFrame(tick);

  return { destroy() {
    alive = false; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); sheetClose?.();
    removeEventListener('pointermove', onMove); removeEventListener('pointerup', onUp); removeEventListener('pointercancel', onUp); removeEventListener('keydown', onKey);
    slots.forEach(drop); [...shared, ...photoTex.values(), ...labelT.values(), ...posterT.values()].forEach(x => x?.dispose?.()); renderer.dispose();
  } };
}

/* load the shared list before the page draws (main awaits this for #events) */
export const loadEvents = () => fetchEvents();
