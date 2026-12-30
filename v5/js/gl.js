import * as THREE from 'three';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';
import { byId, bitURL, BITS, brandOf, ALL } from './data.js';
import { buildPack, gramsOf } from './packKit.js';
import { lite, dpr } from './perf.js';

export const PHONE = () => innerWidth < 820;
let renderer, scene, camera, vw = innerWidth, vh = innerHeight;
const canvas = document.getElementById('gl');
const imgs = {};

export async function initGL() {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !lite(), alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(dpr(PHONE() ? 1.75 : 2));
  addEventListener('aap-lite', () => renderer.setPixelRatio(dpr(PHONE() ? 1.75 : 2))); // smooth mode: draw at 1x pixels
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const key = new THREE.DirectionalLight(0xffffff, 1.1); key.position.set(-0.6, 0.9, 1.4); scene.add(key);
  camera = new THREE.PerspectiveCamera(30, 1, 10, 9000);
  resize();
  addEventListener('resize', resize);
  await Promise.all([
    // Thai glyphs live in their own font files (unicode-range): ask for Thai text too, or Thai copy blinks in later
    ...['400 100px Anton', '800 60px Kanit', '400 30px Anuphan', '600 30px Anuphan', '700 30px Anuphan'].flatMap(f => [document.fonts.load(f, 'Aa1'), document.fonts.load(f, 'กขคไทย')]),
    ...Object.keys(BITS).map(k => new Promise(r => { const i = new Image(); i.onload = i.onerror = r; i.src = bitURL(k); imgs[k] = i; })),
    ...ALL.filter(p => p.pack?.photo).map(p => loadPhoto(p.pack.photo)),
  ]);
}
function resize() {
  vw = innerWidth; vh = innerHeight;
  renderer.setSize(vw, vh, false);
  canvas.style.height = vh + 'px';
  const D = Math.min(2200, Math.max(1000, 1500 * Math.min(vw / 1440, vh / 900)));
  camera.position.set(0, 0, D); camera.aspect = vw / vh;
  camera.fov = 2 * Math.atan(vh / 2 / D) * 180 / Math.PI; camera.far = 4 * D;
  camera.updateProjectionMatrix();
}
export const view = () => ({ vw, vh });
export const bitImg = k => imgs[k];

/* ---------- textures ---------- */
const mix = (a, b, t) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const A = p(a), B = p(b); return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',') + ')'; };
function fit(ctx, txt, font, size, maxW) { ctx.font = font.replace('$', size); const w = ctx.measureText(txt).width; if (w > maxW) { size *= maxW / w; ctx.font = font.replace('$', size); } return size; }
function seals(c, W, H, col) {
  c.fillStyle = mix(col, '#000000', .16); c.fillRect(0, 0, W, H * .075); c.fillRect(0, H * .955, W, H * .045);
  c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 2;
  for (let x = 6; x < W; x += 10) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H * .075); c.moveTo(x, H * .955); c.lineTo(x, H); c.stroke(); }
  c.fillStyle = 'rgba(0,0,0,.55)'; rr(c, W / 2 - W * .07, H * .022, W * .14, H * .026, H * .013); c.fill(); // hang hole
}
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function band(c, W, H, col, name = 'ALLABOUTPET') {
  c.fillStyle = '#000'; c.fillRect(0, H * .1, W, H * .085);
  c.fillStyle = col; const s = fit(c, name, '400 $px Anton', H * .07, W * .84);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(name, W / 2, H * .144);
}
function face(c, x, y, r, pet, col) {
  c.lineWidth = r * .055; c.strokeStyle = '#000'; c.lineJoin = 'round'; c.lineCap = 'round';
  const light = mix(col, '#ffffff', .55);
  if (pet === 'cat') {
    c.fillStyle = light;
    c.beginPath(); c.moveTo(x - r * .62, y - r * .2); c.lineTo(x - r * .55, y - r * .92); c.lineTo(x - r * .12, y - r * .55); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(x + r * .62, y - r * .2); c.lineTo(x + r * .55, y - r * .92); c.lineTo(x + r * .12, y - r * .55); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(x, y, r * .7, r * .58, 0, 0, 7); c.fill(); c.stroke();
    c.beginPath(); for (const s of [-1, 1]) for (const k of [-1, 1]) { c.moveTo(x + s * r * .3, y + r * .14 + k * r * .05); c.lineTo(x + s * r * .95, y + r * .1 + k * r * .14); } c.stroke();
  } else {
    c.fillStyle = light;
    c.beginPath(); c.ellipse(x, y, r * .66, r * .6, 0, 0, 7); c.fill(); c.stroke();
    c.fillStyle = '#000';
    for (const s of [-1, 1]) { c.beginPath(); c.ellipse(x + s * r * .66, y - r * .05, r * .2, r * .44, s * .35, 0, 7); c.fill(); }
    c.fillStyle = '#ff7aa8'; c.beginPath(); c.ellipse(x, y + r * .42, r * .12, r * .16, 0, 0, 7); c.fill(); c.stroke();
  }
  c.fillStyle = '#000';
  for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * r * .25, y - r * .08, r * .08, 0, 7); c.fill(); }
  c.beginPath(); c.ellipse(x, y + r * .12, r * .11, r * .08, 0, 0, 7); c.fill();
  c.beginPath(); c.moveTo(x - r * .14, y + r * .26); c.quadraticCurveTo(x - r * .07, y + r * .34, x, y + r * .22); c.quadraticCurveTo(x + r * .07, y + r * .34, x + r * .14, y + r * .26); c.stroke();
}
export function drawFront(p, W) {
  const H = Math.round(W * p.shape.h), cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'); c.fillStyle = p.color; c.fillRect(0, 0, W, H);
  seals(c, W, H, p.color); band(c, W, H, p.color, brandOf(p).name);
  const [a, b] = p.en.includes(' & ') ? p.en.split(' & ') : [p.en.split(' ')[0], p.en.split(' ').slice(1).join(' ')];
  c.fillStyle = '#000'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  let s1 = fit(c, a, '400 $px Anton', W * .2, W * .86); c.fillText(a, W / 2, H * .2 + s1 * .98);
  const l2 = (p.en.includes('&') ? '& ' : '') + b; let y2 = H * .2 + s1 * .98;
  let s2 = fit(c, l2, '400 $px Anton', W * .125, W * .86); y2 += s2 * 1.0; c.fillText(l2, W / 2, y2);
  c.font = `800 ${W * .052}px Kanit`; c.fillText(p.th, W / 2, y2 + W * .085);
  const cy = H * .7, r = W * .2;
  c.fillStyle = '#fff'; c.lineWidth = W * .008; c.strokeStyle = '#000'; c.beginPath(); c.arc(W / 2, cy, r, 0, 7); c.fill(); c.stroke();
  face(c, W / 2, cy + r * .05, r * .82, p.pet, p.color);
  p.bits.slice(0, 3).forEach((k, i) => { const z = W * [.18, .16, .14][i], pos = [[.17, .62], [.83, .64], [.82, .8]][i]; c.drawImage(imgs[k], W * pos[0] - z / 2, H * pos[1] - z / 2, z, z); });
  // bottom pill
  c.fillStyle = '#000'; rr(c, W * .3, H * .87, W * .4, H * .06, H * .03); c.fill();
  c.fillStyle = p.color; c.font = `400 ${H * .042}px Anton`; c.textBaseline = 'middle';
  c.fillText(p.sizes[0][0].replace('กก.', 'KG').replace('ก.', 'G').replace('ซอง', 'POUCH').replace('กล่อง 12 ซอง', '12 POUCH'), W / 2, H * .9);
  c.fillStyle = '#000'; c.font = `800 ${W * .036}px Kanit`; c.textAlign = 'left'; c.fillText(p.pet === 'dog' ? 'สำหรับสุนัข' : 'สำหรับแมว', W * .05, H * .9);
  c.textAlign = 'right'; c.font = `400 ${W * .04}px Anton`; c.fillText(p.kind === 'dry' ? 'DRY' : p.kind === 'wet' ? 'WET' : 'TREAT', W * .95, H * .9);
  return cv;
}
export function drawBack(p, W) {
  const H = Math.round(W * p.shape.h), cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'); c.fillStyle = p.color; c.fillRect(0, 0, W, H);
  seals(c, W, H, p.color); band(c, W, H, p.color, brandOf(p).name);
  const x0 = W * .08, w = W * .84; let y = H * .225;
  c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = W * .006; c.fillRect(x0, y, w, H * .36); c.strokeRect(x0, y, w, H * .36);
  c.fillStyle = '#000'; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  c.font = `400 ${W * .07}px Anton`; c.fillText('NUTRITION', x0 + W * .04, y + W * .09);
  c.font = `600 ${W * .032}px Anuphan`; c.fillText('คุณค่าทางโภชนาการ (ต่อ 100 ก.)', x0 + W * .04, y + W * .135);
  c.fillRect(x0 + W * .04, y + W * .155, w - W * .08, W * .01);
  const rows = Object.entries(p.nut).concat([['พลังงาน', p.kcal + ' kcal/kg']]);
  rows.forEach(([k, v], i) => {
    const ry = y + W * .21 + i * H * .042;
    c.font = `${i < 2 ? 600 : 400} ${W * .038}px Anuphan`; c.textAlign = 'left'; c.fillText(k, x0 + W * .04, ry);
    c.textAlign = 'right'; c.fillText(v, x0 + w - W * .04, ry);
    c.fillRect(x0 + W * .04, ry + W * .014, w - W * .08, 2);
  });
  y = H * .63; c.textAlign = 'left'; c.font = `400 ${W * .05}px Anton`; c.fillText('INGREDIENTS', x0, y);
  c.font = `400 ${W * .033}px Anuphan`; let line = '', ly = y + W * .06;
  for (const word of p.ing.split(' ')) { const t = line ? line + ' ' + word : word; if (c.measureText(t).width > w) { c.fillText(line, x0, ly); ly += W * .046; line = word; } else line = t; }
  c.fillText(line, x0, ly);
  // barcode
  const bx = W * .58, by = H * .82, bw = W * .34, bh = H * .1; c.fillStyle = '#fff'; c.fillRect(bx, by, bw, bh); c.strokeRect(bx, by, bw, bh);
  c.fillStyle = '#000'; let seed = p.id.length * 97; for (let x = bx + 10; x < bx + bw - 10;) { seed = (seed * 9301 + 49297) % 233280; const ww = 2 + (seed / 233280) * 6; if (seed % 3) c.fillRect(x, by + 10, ww, bh - 34); x += ww + 3; }
  c.font = `400 ${W * .022}px Anuphan`; c.textAlign = 'center'; c.fillText('8 850000 ' + (100000 + p.id.length * 4321), bx + bw / 2, by + bh - 10);
  c.textAlign = 'left'; c.font = `800 ${W * .04}px Kanit`; c.fillText('เพื่อนซี้สี่ขา', x0, H * .86);
  c.font = `400 ${W * .028}px Anuphan`; c.fillText('ฉลากตัวอย่าง (สินค้าสมมุติ)', x0, H * .9);
  return cv;
}
const texCache = {};
function textures(id) {
  if (texCache[id]) return texCache[id];
  const p = byId(id), W = PHONE() ? 512 : 768;
  const mk = cv => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  return (texCache[id] = { f: mk(drawFront(p, W)), b: mk(drawBack(p, W)) });
}

/* ---------- geometry: a puffed stand-up pouch ---------- */
const geoCache = {};
function pouchGeo({ h, d }) {
  const k = h + '_' + d; if (geoCache[k]) return geoCache[k];
  const make = back => {
    const g = new THREE.PlaneGeometry(1, h, 36, 56), pos = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const u = uv.getX(i), v = uv.getY(i), ex = Math.abs(2 * u - 1);
      const top = THREE.MathUtils.smoothstep((0.925 - v) / 0.17, 0, 1), bot = THREE.MathUtils.smoothstep(v / 0.14, 0, 1);
      const bulge = Math.sqrt(Math.max(0, 1 - Math.pow(ex, 2.4))) * top * bot;
      pos.setZ(i, (back ? -1 : 1) * d * 0.5 * bulge);
      pos.setX(i, pos.getX(i) * (1 - 0.035 * bulge));
      if (back) uv.setX(i, 1 - u);
    }
    if (back) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 2]; ix[i + 2] = t; } }
    g.computeVertexNormals(); return g;
  };
  return (geoCache[k] = { f: make(false), b: make(true) });
}
let shadowTex;
function shadowTexture() {
  if (shadowTex) return shadowTex;
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 256; const c = cv.getContext('2d');
  c.setTransform(1, 0, 0, 2, 0, 0); const g = c.createRadialGradient(64, 88, 4, 64, 88, 40);
  g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  return (shadowTex = new THREE.CanvasTexture(cv));
}

/* ---------- pack templates (packKit): a product with p.pack = { shape, photo, grams?, cm?, count?, sheets? } gets the
   template model with its photo on the front instead of the drawn pouch. The model is scaled to sit in the same 1 × 1.42
   box as the pouch, so every page that places packs keeps its layout. ---------- */
const photos = {};
export function loadPhoto(src) {
  if (!src) return Promise.resolve(null);
  let i = photos[src]; if (i?._done) return Promise.resolve(i._ok ? i : null);
  if (!i) { i = photos[src] = new Image(); i.decoding = 'async'; if (!src.startsWith('data:')) i.crossOrigin = 'anonymous'; /* Storage URL: keep the canvas readable for thumbnails */ i.onload = () => { i._done = i._ok = true; }; i.onerror = () => { i._done = true; }; i.src = src; }
  return new Promise(r => { i.addEventListener('load', () => r(i), { once: true }); i.addEventListener('error', () => r(null), { once: true }); });
}
const photoNow = src => photos[src]?._ok ? photos[src] : null;
export const packIn = p => ({ shape: p.pack.shape, name: p.pack.label || p.th, brand: brandOf(p).name, color: p.color, grams: +p.pack.grams || gramsOf(p.sizes?.[0]?.[0]) || undefined, cm: p.pack.cm, count: p.pack.count, sheets: p.pack.sheets, cap: p.pack.cap, size: p.pack.size });
export const KIT_H = 1.42;
function kitModel(p) {
  const g = buildPack(packIn(p), photoNow(p.pack.photo), photoNow(p.pack.back)), box = new THREE.Box3().setFromObject(g), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  g.position.sub(c); const w = new THREE.Group(); w.add(g); w.scale.setScalar(Math.min(1 / size.x, KIT_H / size.y)); return w;
}
const kitCache = {};
function kitFor(id) {
  if (kitCache[id]) return kitCache[id];
  const p = byId(id), m = kitModel(p);
  const ready = s => !s || photoNow(s);
  if (ready(p.pack.photo) && ready(p.pack.back)) kitCache[id] = m; // a photo still loading: draw without it, build again next time
  else Promise.all([loadPhoto(p.pack.photo), loadPhoto(p.pack.back)]).then(() => forget(id));
  return m;
}
const usesKit = p => !!p?.pack?.shape;
const clr = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3));
const clrMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false, transparent: true });

let packN = 0;
export class Pack {
  constructor() {
    this.g = new THREE.Group(); this.g.rotation.order = 'ZYX';
    const mat = () => new THREE.MeshPhysicalMaterial({ roughness: .42, metalness: 0, clearcoat: .7, clearcoatRoughness: .28, envMapIntensity: .5, transparent: true });
    this.mf = mat(); this.mb = mat();
    this.f = new THREE.Mesh(undefined, this.mf); this.b = new THREE.Mesh(undefined, this.mb);
    this.g.add(this.f, this.b);
    // packs never cut into each other: each pack clears depth before it draws, painted back to front by z
    this.idx = packN++ % 128; this.f.onBeforeRender = r => r.clearDepth();
    this.sm = new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false });
    this.sh = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.5), this.sm); this.sh.renderOrder = -1;
    this.clr = new THREE.Mesh(clr, clrMat); this.clr.frustumCulled = false; this.clr.onBeforeRender = r => r.clearDepth(); this.clr.visible = false; this.g.add(this.clr);
    scene.add(this.g, this.sh); this.id = null; this.kit = null; this.visible(false);
  }
  set(id) {
    const p = byId(id), k = usesKit(p) ? kitFor(id) : null;
    if (this.id === id && this.src === k) return; this.id = id; this.src = k; this.dropKit();
    if (k) { // own copy (materials too, for opacity), textures and geometry shared
      this.kit = k.clone(); this.kit.traverse(o => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(m => Object.assign(m.clone(), { transparent: true })) : Object.assign(o.material.clone(), { transparent: true }); });
      this.g.add(this.kit); this.H = KIT_H; this.f.visible = this.b.visible = false; this.clr.visible = true; return;
    }
    this.f.visible = this.b.visible = true; this.clr.visible = false;
    const t = textures(id), g = pouchGeo(p.shape);
    this.H = p.shape.h; this.f.geometry = g.f; this.b.geometry = g.b; this.mf.map = t.f; this.mb.map = t.b; this.mf.needsUpdate = this.mb.needsUpdate = true;
  }
  kitMats(f) { this.kit?.traverse(o => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(f); }); }
  dropKit() { if (!this.kit) return; this.kitMats(m => m.dispose()); this.g.remove(this.kit); this.kit = null; }
  visible(v) { this.g.visible = this.sh.visible = v; }
  place(s) {
    if (!this.id || s.op <= 0.01) return this.visible(false);
    this.visible(true);
    const sc = s.h / this.H;
    this.g.position.set(s.x - vw / 2, vh / 2 - s.y, s.z || 0);
    const ro = Math.round((s.z || 0) * 4) * 256 + this.idx * 2; this.f.renderOrder = ro; this.b.renderOrder = ro + 1;
    if (this.kit) { this.clr.renderOrder = ro; this.kit.traverse(o => { if (o.isMesh) o.renderOrder = ro + 1; }); const op = Math.min(1, s.op); this.kitMats(m => { m.opacity = op; }); }
    this.g.scale.set(sc * (s.sx || 1), sc * (s.sy || 1), sc);
    this.g.rotation.set((s.rx || 0) * Math.PI / 180, (s.ry || 0) * Math.PI / 180, -(s.rz || 0) * Math.PI / 180);
    this.mf.opacity = this.mb.opacity = Math.min(1, s.op);
    const shf = s.shadow ?? 1;
    this.sh.visible = shf > 0.01;
    this.sh.position.set(this.g.position.x, this.g.position.y - s.h * .3, (s.z || 0) - s.h * .3);
    this.sh.rotation.z = this.g.rotation.z;
    this.sh.scale.set(s.h * .8 * Math.max(.3, Math.abs(Math.cos(this.g.rotation.y))), s.h * .9, 1);
    this.sm.opacity = .5 * s.op * shf;
  }
  hit(ray) { return this.g.visible && (this.kit ? ray.intersectObject(this.kit, true) : ray.intersectObjects([this.f, this.b])).length > 0; }
  dispose() { this.dropKit(); scene.remove(this.g, this.sh); this.mf.dispose(); this.mb.dispose(); this.sm.dispose(); }
}
const ray = new THREE.Raycaster();
export function raycast(packs, x, y) {
  ray.setFromCamera(new THREE.Vector2(x / vw * 2 - 1, -(y / vh) * 2 + 1), camera);
  return packs.find(p => p.hit(ray));
}
// draw only while a pack is on screen; pages without 3D packs (shop, cart, back office) leave the GPU free
let blank = false;
export function render() { if (!scene.children.some(o => o.isGroup && o.visible)) { if (!blank) { renderer.clear(); blank = true; } return; } blank = false; renderer.render(scene, camera); }
export function clear() { renderer.clear(); }

/* ---------- 3D thumbnails for cards ---------- */
const thumbs = {};
/* drop cached pouch art after a product is edited in the back office */
export function forget(id) { delete texCache[id]; delete kitCache[id]; delete thumbs[id + 'true']; delete thumbs[id + 'false']; delete thumbs[id + 'falsefront']; }
/* front: the pack faces the customer squarely (shop cards); otherwise it stands at its usual angle */
export function thumb(id, back = false, front = false) {
  const key = id + back + (front ? 'front' : ''); if (thumbs[key]) return thumbs[key];
  const p = byId(id), k = usesKit(p) ? kitFor(id) : null, url = shot(p, back, k, front);
  if (!k || kitCache[id] === k) thumbs[key] = url; // not cached while the photo is still loading
  return url;
}
/* back-office preview of a product that is not saved yet (no cache) */
export function previewThumb(p, back = false) {
  if (!usesKit(p)) return shot(p, back, null);
  const k = kitModel(p), url = shot(p, back, k);
  k.traverse(o => { if (o.isMesh) { o.geometry.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.map?.dispose(); m.dispose(); }); } });
  return url;
}
function shot(p, back, kit, front) {
  const W = 360, H = 460;
  const r2 = thumb.r || (thumb.r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }));
  r2.setSize(W, H, false); r2.setPixelRatio(1); r2.outputColorSpace = THREE.SRGBColorSpace;
  const sc = new THREE.Scene(); sc.environment = scene.environment; sc.add(new THREE.AmbientLight(0xffffff, front ? 1.05 : .55));
  const l = new THREE.DirectionalLight(0xffffff, 1.1); l.position.set(-.6, .9, 1.4); sc.add(l);
  const cam = new THREE.PerspectiveCamera(30, W / H, .1, 50); cam.position.set(0, .05, 3.6);
  const grp = new THREE.Group(); let mats = [];
  if (kit) grp.add(kit);
  else { const t = textures(p.id), g = pouchGeo(p.shape);
    const m = map => new THREE.MeshPhysicalMaterial({ map, roughness: .42, clearcoat: .7, clearcoatRoughness: .28, envMapIntensity: .5 });
    mats = [m(t.f), m(t.b)]; grp.add(new THREE.Mesh(g.f, mats[0]), new THREE.Mesh(g.b, mats[1])); }
  if (front) { grp.rotation.y = back ? Math.PI : 0; grp.position.y = .05; } else grp.rotation.set(.06, (back ? Math.PI : 0) - .32, back ? -.05 : .05); grp.scale.setScalar((front ? (kit ? 1.6 : 1.74) : 1.36) / (kit ? KIT_H : p.shape.h)); sc.add(grp);
  /* a wide box or tin must not be cut off at the sides when drawn this close */
  if (front) { const size = new THREE.Box3().setFromObject(grp).getSize(new THREE.Vector3()); grp.scale.multiplyScalar(Math.min(1, 1.38 / size.x, 1.76 / size.y)); }
  r2.render(sc, cam); const url = r2.domElement.toDataURL('image/png');
  grp.remove(kit); mats.forEach(m => m.dispose()); return url;
}
