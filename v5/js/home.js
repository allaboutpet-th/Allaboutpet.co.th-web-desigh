import { Pack, raycast, view, thumb, PHONE } from './gl.js';
import { HERO, HERO_X, heroColor, heroTitle, byId, baht, bitURL, SHIP_FREE, BRANDS, PRODUCTS } from './data.js';
import { heroCfg } from './heroStore.js';
import { RM, TOUCH, clamp, lerp, easeIO, bezier, setFlav, addToCart, subtotal, onCart, scrollY_, scrollTo, esc } from './main.js';
import { sfx } from './sfx.js';
import { slotHTML, wireSlots } from './banners.js';
import { Pour, Pile, Bowl, hexRGB, starburst, ringBadge, eyesSVG, smileySVG, icon, jiggle } from './fx.js';

const SLOTS = [[0, 0, 430, 0, 0], [245, 24, 330, 4, 16], [452, 44, 312, 8, 26], [660, 80, 296, 12, 34], [860, 118, 280, 15, 40]];
const glide = bezier(.25, .75, .2, 1), rise = bezier(.16, 1, .3, 1);
const STEPS = [
  ['REAL MEAT FIRST', 'เนื้อแท้เป็นวัตถุดิบอันดับหนึ่งเสมอ ดูได้จากฉลาก', 'เนื้อแท้'],
  ['READ THE BACK', 'พลิกถุงดู ตารางโภชนาการอ่านจบในสิบวินาที', 'ฉลาก'],
  ['SLOW BAKED', 'อบช้าที่ 90°C ทีละถาด เม็ดหอม กรอบ ย่อยง่าย', 'อบช้า'],
  ['', 'สูตรที่คุณเลือก พร้อมส่งถึงหน้าบ้าน', 'สูตรนี้'],
];
const ANG = [0, 180, 360, 720];

/* the big backdrop word: "SALMON & SWEET POTATO" → two lines; anything else is balanced into one or two lines */
function titleLines(t) {
  const s = String(t || '').trim().toUpperCase(), i = s.indexOf(' & ');
  if (i > 0) return [s.slice(0, i), s.slice(i + 1)];
  const w = s.split(/\s+/); if (w.length < 2 || s.length <= 12) return [s];
  let best = 1, gap = Infinity; for (let k = 1; k < w.length; k++) { const d = Math.abs(w.slice(0, k).join(' ').length - w.slice(k).join(' ').length); if (d < gap) { gap = d; best = k; } }
  return [w.slice(0, best).join(' '), w.slice(best).join(' ')];
}

export function mountHome(app, withIntro) {
  const N = HERO.length, HC = heroCfg(), hasBg = HERO.some(id => HERO_X[id]?.bg);
  app.innerHTML = `
  <section class="hero" id="hero" aria-label="เลือกสูตร">
    <div class="grid-bg"></div><div class="reveal" id="reveal"></div>${hasBg ? '<div class="hero__bg" id="heroBg" aria-hidden="true"></div>' : ''}
    <div class="drift" id="drift" aria-hidden="true">${['spark','plus','paw','bolt','spark','ring','plus','paw','spark'].map((k,i)=>icon(k,'dr'+(i%3))).join('')}</div>
    <div class="stk${HC.stickers === false ? ' stk--off' : ''}${HC.mascot ? ' stk--m-' + (HC.mascotSide === 'left' ? 'l' : 'r') : ''}" id="stk" aria-hidden="true">
      ${HC.mascot ? `<div class="st st-mascot"><img src="${esc(HC.mascot)}" alt="" decoding="async"></div>` : ''}
      <div class="st st-burst" id="stBurst">${starburst(HC.burst || '100%', HC.burstSub || '')}</div>
      <svg class="st st-scrib" id="stScrib" viewBox="0 0 170 110"><path pathLength="1" d="M10 70C4 40 30 18 66 18s62 14 62 34-24 26-42 22-22-20-4-26 46-2 60 24 6 30 6 30" fill="none" stroke="#000" stroke-width="5" stroke-linecap="round"/></svg>
      <div class="st st-eyes" id="stEyes">${eyesSVG()}</div>
      <div class="st st-smile" id="stSmile">${smileySVG()}</div>
    </div>
    <h1 class="htitle disp" id="title" aria-live="polite"></h1>
    <div class="tear" id="tearWrap"><svg class="tear__arrow" viewBox="0 0 40 70" aria-hidden="true"><path id="tearA" pathLength="1" d="M22 66C10 52 8 36 14 10M5 20l9-12 10 10" fill="none" stroke="#000" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>
      <button class="tag" id="tear" type="button">ฉีกซองเลย</button></div>
    <div class="hbar">
      <button class="hask" id="hAsk" type="button" aria-expanded="false" aria-controls="hBub">${TOUCH ? 'แตะ' : 'ชี้'}ที่ถุงตรงกลาง ดูราคา</button>
      <div class="hctl"><div class="count" id="count"><span>02</span></div>
        <div class="row"><button class="auto" id="auto" type="button" aria-pressed="${!RM}"><i></i><span>เล่นอัตโนมัติ</span></button>
        <button class="sq" id="prev" type="button" aria-label="สูตรก่อนหน้า"><svg viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12H5M11 6l-6 6 6 6"/></svg></button>
        <button class="sq" id="next" type="button" aria-label="สูตรถัดไป"><svg viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h15M13 6l6 6-6 6"/></svg></button></div></div>
    </div>
    <div class="hbub" id="hBub" role="group" aria-label="ราคาสินค้า"><h2 id="hTh"></h2><p id="hBlurb"></p><span class="price" id="hPrice"></span>
      <div class="row"><button class="btn btn--ink" id="hAdd" type="button">ใส่ตะกร้า</button><a class="btn" id="hMore" href="#">ดูรายละเอียด</a></div></div>
  </section>
  <canvas class="pourcv" id="pour" aria-hidden="true"></canvas>
  <section class="inside" id="inside" aria-label="ในถุงมีอะไร">
    <svg class="tide" viewBox="0 0 1440 200" preserveAspectRatio="none" aria-hidden="true"><path id="tideF" fill="#000"/><path id="tideR" fill="none" stroke="var(--flav)" stroke-width="5"/></svg>
    <div class="pin"><div class="in-dark" id="inDark"></div>
      <div class="in-num" id="inNum">01</div>
      <h2 class="in-head" id="inHead"><span id="inEn">REAL MEAT FIRST</span><span class="in-th" id="inTh"></span></h2>
      <div class="in-steps" id="inSteps">${STEPS.map((s, i) => `<button type="button" data-i="${i}"><b>0${i + 1}</b><span>${s[2]}</span></button>`).join('')}</div>
      <div id="inBar"></div><div class="storm" id="storm"></div>
    </div>
  </section>
  <section class="hours" id="hours" aria-label="ได้เวลากินแล้ว">
    <div class="pin">
      <span class="edge e1">อบช้า 90°C</span><span class="edge e2">เนื้อแท้ก่อนเสมอ</span><span class="edge e3">ส่งทั่วไทย</span><span class="edge e4">ฉลากอ่านง่าย</span>
      <div class="drift dk" aria-hidden="true">${['paw','spark','bolt','plus','paw','ring'].map((k,i)=>icon(k,'dr'+(i%3))).join('')}</div>
      <div class="hw" id="hw"><span class="hl disp">DINNER</span><span class="hl disp">O'CLOCK</span><span class="hth">ได้เวลากินแล้ว เขย่าถุงทีไร น้องวิ่งมาทุกที</span>
        <nav class="hbr" aria-label="แบรนด์ในร้าน"><span class="hbr__k">${BRANDS.length} แบรนด์ในร้าน</span><div class="hbr__row">${BRANDS.map((b, i) => `<a class="hbt" href="#brand-${b.id}" style="--bc:${b.color};--i:${i}"><span class="hbt__n disp">${b.name}</span><span class="hbt__c">${PRODUCTS.filter(p => p.brand === b.id).length} สินค้า <span aria-hidden="true">→</span></span></a>`).join('')}</div></nav></div>
    </div>
  </section>
  ${slotHTML('home', 'bnrs--home')}
  <div class="ribbon" aria-hidden="true"><svg viewBox="0 0 1440 240" preserveAspectRatio="none"><path id="rbP" d="M-260 120 C 120 40, 380 220, 760 190 S 1300 40, 1700 110" fill="none" stroke="#fff" stroke-width="110"/><text dy="22"><textPath id="rbT" href="#rbP">${'REAL FOOD FOR REAL PETS ✦ อบช้า เนื้อแท้ ✦ '.repeat(6)}</textPath></text></svg></div>
  <section class="bento" id="bento" aria-label="เลือกให้น้อง">
    <div class="sechead"><h2><span class="kin"><span>PICK FOR</span></span><span class="kin"><span>YOUR PET</span></span></h2>
      <p>สูตรที่คุณเลือกด้านบนอยู่ในช่องใหญ่แล้ว ลองคำนวณปริมาณต่อวัน หรือไปเลือกตามประเภทน้องได้เลย</p></div>
    <div class="bgrid">
      <article class="cell c-live" id="live"><span class="tag">สูตรที่เลือก</span>
        <div class="txt"><h3 id="lvEn"></h3><p class="th" id="lvTh"></p><span class="price" id="lvPrice"></span>
          <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn btn--ink" id="lvAdd" type="button">ใส่ตะกร้า</button><a class="btn" id="lvMore" href="#">ดูสูตร</a></div></div>
        <div class="slot" id="slot"></div></article>
      <a class="cell c-pet" href="#shop-dog" style="--c:#F1CD7E" data-eyes><div><h3>DOGS</h3><p class="th">น้องหมา</p></div>${dog()}<span class="go" aria-hidden="true">${arrow()}</span></a>
      <a class="cell c-pet" href="#shop-cat" style="--c:#90C0DF" data-eyes><div><h3>CATS</h3><p class="th">น้องแมว</p></div>${cat()}<span class="go" aria-hidden="true">${arrow()}</span></a>
      <div class="cell c-calc"><div><h3>กินวันละเท่าไร</h3>
          <div class="seg" role="group" aria-label="ประเภทน้อง"><button type="button" data-pet="dog" aria-pressed="true">หมา</button><button type="button" data-pet="cat" aria-pressed="false">แมว</button></div>
          <label for="kg">น้ำหนักน้อง <b id="kgv">10</b> กก.</label><input id="kg" type="range" min="1" max="40" value="10" step="0.5">
          <label for="act">กิจกรรม</label><div class="seg" id="act" role="group" aria-label="กิจกรรม"><button type="button" data-a=".9" aria-pressed="false">ชิล</button><button type="button" data-a="1" aria-pressed="true">ปกติ</button><button type="button" data-a="1.25" aria-pressed="false">ซน</button></div></div>
        <div class="bowl"><canvas id="bowlCv" aria-hidden="true"></canvas><span class="bowl__tag disp" id="bowlTag">DOG BOWL</span></div>
        <div class="res"><output id="grams" for="kg">0</output><p>กรัมต่อวัน แบ่ง 2 มื้อ</p><div class="lasts" id="lasts" aria-live="polite"></div><p class="note">ค่าประมาณจากพลังงานของสูตรที่เลือก ปรึกษาสัตวแพทย์สำหรับน้องที่มีโรคประจำตัว</p></div></div>
      <a class="cell c-pet" href="#shop-treat" style="--c:#E9B4CA"><div><h3>TREATS</h3><p class="th">ขนมรางวัล</p></div><img src="${bitURL('bone')}" alt="" style="width:46%;align-self:flex-end;transform:rotate(-14deg)"><span class="go" aria-hidden="true">${arrow()}</span></a>
      <div class="cell c-ship"><div><h3>FREE SHIP</h3><p class="th">ส่งฟรีครบ ${baht(SHIP_FREE)}</p></div><div><div class="meter"><i id="shipBar"></i></div><p id="shipTxt"></p></div></div>
      <div class="cell c-trial"><div class="packs"><img src="${thumb('chicken')}" alt=""><img src="${thumb('salmon')}" alt=""><img src="${thumb('tuna')}" alt=""></div>
        <div class="card"><h3 style="font-size:clamp(28px,2.6vw,40px)">ยังไม่แน่ใจ ลองก่อน</h3><p>ซองทดลอง 3 สูตร ซองละ 100 ก. ราคา ${baht(99)} ให้น้องเลือกเอง</p><button class="btn btn--ink" id="trial" type="button">ใส่ชุดทดลองลงตะกร้า</button></div></div>
    </div>
  </section>
  <section class="rain" id="rain" aria-label="ขนมรางวัล">
    <div class="pin" id="rainPin">
      <span class="edge e1">ส่วนผสมเดียว</span><span class="edge e2">ไม่เติมเกลือ</span><span class="edge e3">หักแบ่งง่าย</span><span class="edge e4">อบช้า</span>
      <div class="rw" id="rw">${[['PILE','THE'],['TREATS','HIGHER']].map((row,ri)=>`<div class="rrow">${row.map((w,k)=>{const i=ri*2+k;return `<svg class="rword" data-i="${i}" aria-hidden="true"><defs><clipPath id="rc${i}"><path/></clipPath></defs><text class="b">${w}</text><text class="f" clip-path="url(#rc${i})">${w}</text></svg>`}).join('')}</div>`).join('')}</div>
      <h2 class="sr">กองขนมให้สูงขึ้น</h2>
      <canvas class="pilecv" id="pile" aria-hidden="true"></canvas>
      <div class="rain__cta"><p id="rainHint"><span style="display:inline-block;background:#fff;color:#111;border:2px solid #111;padding:5px 10px;line-height:1.5">${TOUCH ? 'ปัดนิ้วหรือเลื่อนจอ ขนมจะร่วงลงมา' : 'ขยับเมาส์ตรงนี้ ขนมจะร่วงลงมา'}</span></p><a class="btn btn--ink" href="#shop-treat">ไปเลือกขนม</a><button class="btn" id="rainClr" type="button">เก็บกวาด</button></div>
    </div>
  </section>`;
  const $ = s => app.querySelector(s);
  wireSlots(app, RM);

  /* ---------- state ---------- */
  let pos = withIntro && !RM ? -2.6 : 1, target = 1, tw = null, revealRun = null, autoOn = !RM, lastAct = withIntro && !RM ? Infinity : performance.now(), live = 1;
  const pool = Array.from({ length: 11 }, () => new Pack()), trav = new Pack();
  trav.k = 0; // the middle pack is drawn by `trav`, not the pool; it sits in front, so test it first
  const front = [trav, ...pool];
  const flav = j => HERO[((j % N) + N) % N];
  const slotPx = () => 245 * U() * (PHONE() ? 1.02 : 1);
  const U = () => { const { vw, vh } = view(); return PHONE() ? Math.min(vw / 560, vh / 980) : Math.min(vw / 1440, vh / 900); };
  function arcState(k, j, now) {
    const { vw } = view(), hero = $('#hero'), hh = hero.offsetHeight, u = U(), a = Math.min(Math.abs(k), 4), i = Math.floor(a), f = a - i;
    const s0 = SLOTS[i], s1 = SLOTS[Math.min(4, i + 1)], L = n => lerp(s0[n], s1[n], f), sg = Math.sign(k);
    const cy = PHONE() ? hh * .43 : hh / 2 - 60 * u, b = RM ? 0 : Math.sin(now / 4600 * 6.283 + 1.37 * j);
    return { x: vw / 2 + sg * L(0) * u * (PHONE() ? 1.02 : 1), y: cy + L(1) * u - (b * .5 + .5) * 9 * u, h: L(2) * u * .9, rz: sg * L(3) + .4 * b, ry: -sg * L(4), z: -a * 34 * u,
      op: a < 3.3 ? 1 : clamp(1 - (a - 3.3) / .6), shadow: 1 };
  }

  /* ---------- title / info ---------- */
  const title = $('#title');
  function setTitle(id, dir = 1, instant) {
    const p = byId(id), { vw } = view();
    const ctx = setTitle.c || (setTitle.c = document.createElement('canvas').getContext('2d')); ctx.font = '400 100px Anton';
    const size = l => Math.min(PHONE() ? 120 : 300, (vw * .94) * 100 / ctx.measureText(l).width, innerHeight * (PHONE() ? .14 : .3));
    const lines = titleLines(heroTitle(id));
    const old = [...title.querySelectorAll('i')];
    old.forEach((el, k) => { el.style.transitionDelay = k * 11 + 'ms'; el.style.transitionTimingFunction = 'cubic-bezier(.45,0,.75,.3)'; el.style.transform = `translateY(${-110 * dir}%)`; el.style.opacity = 0; });
    const build = () => {
      title.innerHTML = lines.map(l => `<span class="ln" style="font-size:${size(l)}px">${[...l].map(c => `<i>${c === ' ' ? '&nbsp;' : esc(c)}</i>`).join('')}</span>`).join('');
      const ns = [...title.querySelectorAll('i')];
      ns.forEach((el, k) => { el.style.transition = 'none'; el.style.transform = `translateY(${110 * dir}%)`; el.style.opacity = 0; });
      title.offsetWidth;
      ns.forEach((el, k) => { el.style.transition = ''; el.style.transitionDelay = (instant ? 0 : 120 + k * 22) + 'ms'; el.style.transform = 'none'; el.style.opacity = 1; });
      title.setAttribute('aria-label', heroTitle(id) + ' ' + p.th);
    };
    if (instant || RM || !old.length) build(); else setTimeout(build, 300);
    $('#hTh').textContent = p.th; $('#hBlurb').textContent = p.blurb;
    $('#hPrice').innerHTML = `<small>เริ่ม</small>${baht(p.sizes[0][1])}`; $('#hMore').href = '#p-' + id;
    const c = $('#count'), n = String(HERO.indexOf(id) + 1).padStart(2, '0');
    if (instant || RM) c.firstElementChild.textContent = n;
    else { const sp = c.firstElementChild; sp.animate([{ translate: '0 0', opacity: 1 }, { translate: '0 -10px', opacity: 0 }], { duration: 220, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' }).onfinish = () => { sp.textContent = n; sp.animate([{ translate: '0 14px', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' }); }; }
    // bento live cell + story step 4
    $('#lvEn').textContent = p.en; $('#lvTh').textContent = p.th; $('#lvPrice').innerHTML = `<small>เริ่ม</small>${baht(p.sizes[0][1])}`; $('#lvMore').href = '#p-' + id;
    if (step === 3) { $('#inEn').textContent = p.en; $('#inTh').textContent = p.th + ' · ' + p.blurb; }
    calc();
  }
  function reveal(color) {
    const { vw } = view(), hero = $('#hero'), hh = hero.offsetHeight, cy = PHONE() ? hh * .43 : hh / 2 - 60 * U();
    if (revealRun) revealRun.finish();
    if (RM) return setFlav(color);
    const el = $('#reveal'), R = 1.45 * Math.hypot(Math.max(vw / 2, vw / 2), Math.max(cy, hh - cy));
    el.style.setProperty('--rv', color); const t0 = performance.now();
    revealRun = { finish() { setFlav(color); el.style.setProperty('--rv', 'transparent'); el.style.maskImage = el.style.webkitMaskImage = ''; revealRun = null; },
      tick(now) { const t = clamp((now - t0) / 420), r = R * glide(t), f = Math.max(60, .35 * r);
        el.style.maskImage = el.style.webkitMaskImage = `radial-gradient(circle at ${vw / 2}px ${cy}px, #000 ${Math.max(0, r - f)}px, transparent ${r}px)`; if (t >= 1) this.finish(); } };
  }
  function goTo(to, dur) {
    lastAct = performance.now();
    const from = pos, d = Math.abs(to - from), t0 = performance.now(), D = dur ?? (RM ? 0 : 650 + 160 * Math.max(0, Math.round(d) - 1));
    const dir = Math.sign(to - target) || 1, changed = flav(Math.round(to)) !== flav(target);
    target = to; let fired = false;
    tw = { tick(now) { const t = D ? clamp((now - t0) / D) : 1; pos = lerp(from, to, glide(t)); if (!fired && t >= .12) { fired = true; if (changed) change(dir); } if (t >= 1) tw = null; } };
    if (!D) tw.tick(t0);
  }
  function change(dir) { bubble(false); const id = flav(target); sfx('step', { i: HERO.indexOf(id) }); live = HERO.indexOf(id); reveal(heroColor(id)); backdrop(id); setTitle(id, dir); reseal(); }
  /* the backdrop picture of the product in front (crossfades; none = just the colour) */
  function backdrop(id) {
    const host = $('#heroBg'); if (!host) return; const u = HERO_X[id]?.bg || '';
    if (host.dataset.u === u) return; host.dataset.u = u;
    host.querySelectorAll('img').forEach(x => { x.classList.remove('on'); setTimeout(() => x.remove(), 700); });
    if (!u) return; const im = new Image(); im.alt = ''; im.decoding = 'async'; im.src = u; host.append(im);
    const show = () => requestAnimationFrame(() => im.classList.add('on')); im.complete ? show() : im.onload = show;
  }

  /* ---------- input ---------- */
  const hero = $('#hero'); let drag = null, vel = 0;
  const bub = $('#hBub'), ask = $('#hAsk'); let bubT = 0;
  const bubble = on => { clearTimeout(bubT); bubT = 0; bub.classList.toggle('on', on); ask.setAttribute('aria-expanded', on); };
  const closeSoon = () => { if (!bubT && bub.classList.contains('on')) bubT = setTimeout(() => bubble(false), 500); };
  ask.onclick = () => bubble(!bub.classList.contains('on'));
  hero.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') closeSoon(); });
  hero.addEventListener('pointerdown', e => { if (e.button || e.target.closest('button,a')) return; drag = { x: e.clientX, p0: pos, on: false, lx: e.clientX, lt: performance.now(), id: e.pointerId }; vel = 0; });
  hero.addEventListener('pointermove', e => {
    if (!drag) { if (e.pointerType !== 'mouse') return; if (e.target.closest('.hbub,.hask')) return bubble(true); if (e.target.closest('button,a')) return; const hit = raycast(front, e.clientX, e.clientY); hero.style.cursor = hit ? 'pointer' : ''; if (hit?.k === 0) bubble(true); else closeSoon(); return; }
    const dx = e.clientX - drag.x;
    if (!drag.on && Math.abs(dx) > 6) { drag.on = true; tw = null; hero.setPointerCapture(drag.id); document.body.classList.add('dragging'); }
    if (drag.on) { pos = drag.p0 - dx / slotPx(); const now = performance.now(), v = -(e.clientX - drag.lx) / slotPx() / Math.max(1, now - drag.lt); vel = lerp(vel, v, .4); drag.lx = e.clientX; drag.lt = now; lastAct = now; }
  });
  const release = e => {
    if (!drag) return; const d = drag; drag = null; document.body.classList.remove('dragging');
    if (d.on) { const to = Math.round(pos + clamp(vel * 220, -2, 2)); target = Math.round(d.p0); goTo(to, Math.max(380, 650 * Math.min(1, Math.abs(to - pos) + .35))); }
    else if (e.type === 'pointerup') { const hit = raycast(front, e.clientX, e.clientY); if (hit?.k) goTo(target + hit.k); else if (e.pointerType !== 'mouse') bubble(!!hit && !bub.classList.contains('on')); }
  };
  hero.addEventListener('pointerup', release); hero.addEventListener('pointercancel', release);
  $('#next').onclick = () => goTo(target + 1); $('#prev').onclick = () => goTo(target - 1);
  const onKey = e => { const r = hero.getBoundingClientRect(); if (r.bottom < innerHeight / 2 || e.target.closest('input')) return; if (e.key === 'ArrowRight') goTo(target + 1); if (e.key === 'ArrowLeft') goTo(target - 1); };
  addEventListener('keydown', onKey);
  const auto = $('#auto'); auto.onclick = () => { autoOn = !autoOn; auto.setAttribute('aria-pressed', autoOn); lastAct = performance.now(); };
  $('#hAdd').onclick = e => addToCart(flav(target), 0, 1, e.currentTarget);
  $('#lvAdd').onclick = e => addToCart(flav(target), 0, 1, $('#slot'));
  $('#trial').onclick = e => { ['chicken', 'salmon', 'tuna'].forEach((id, i) => setTimeout(() => addToCart(id, 0, 1, e.currentTarget), i * 140)); };

  /* ---------- calculator ---------- */
  let pet = 'dog', act = 1, bowl = null, bowlOn = false;
  function calc() { const kg = +$('#kg').value, p0 = byId(flav(target)), p = p0.kcal ? p0 : byId(HERO.find(id => byId(id)?.kcal) || PRODUCTS.find(x => x.kcal)?.id); $('#kgv').textContent = kg;
    const rer = 70 * Math.pow(kg, .75), mer = rer * (pet === 'dog' ? 1.6 : 1.2) * act, g = Math.round(mer / (p.kcal / 1000)); $('#grams').textContent = g;
    // how long each bag size lasts
    $('#lasts').innerHTML = `<span class="lasts__h">${esc(p.th)} 1 ถุงอยู่ได้</span>` + p.sizes.map(([lab]) => { const m = /([\d.]+)\s*(กก|ก)/.exec(lab); if (!m) return ''; const gr = +m[1] * (m[2] === 'กก' ? 1000 : 1), d = Math.floor(gr / g);
      return `<span class="lasts__c"><small>${lab}</small><b class="disp">${d >= 60 ? '~' + Math.round(d / 30) : '~' + d}</b><small>${d >= 60 ? 'เดือน' : 'วัน'}</small></span>`; }).join('');
    $('#bowlTag').textContent = pet === 'cat' ? 'CAT DISH' : 'DOG BOWL';
    if (bowl && bowlOn) bowl.set(Math.round(Math.max(8, Math.min(130, Math.sqrt(g) * 4.4))), pet, p.color); }
  $('#kg').oninput = calc;
  app.querySelectorAll('[data-pet]').forEach(b => b.onclick = () => { pet = b.dataset.pet; app.querySelectorAll('[data-pet]').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#kg').max = pet === 'cat' ? 10 : 40; if (+$('#kg').value > +$('#kg').max) $('#kg').value = 4; calc(); });
  bowl = new Bowl($('#bowlCv'));
  const bowlIO = new IntersectionObserver(es => { if (es[0].isIntersecting && !bowlOn) { bowlOn = true; calc(); bowlIO.disconnect(); } }, { threshold: .35 }); bowlIO.observe($('#bowlCv'));
  app.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { act = +b.dataset.a; app.querySelectorAll('[data-a]').forEach(x => x.setAttribute('aria-pressed', x === b)); calc(); });
  const ship = () => { const s = subtotal(); $('#shipBar').style.width = clamp(s / SHIP_FREE) * 100 + '%'; $('#shipTxt').textContent = s >= SHIP_FREE ? 'ตะกร้านี้ส่งฟรีแล้ว' : `ตะกร้าตอนนี้ ${baht(s)} อีก ${baht(SHIP_FREE - s)} ส่งฟรี`; };
  const offCart = onCart(ship); ship();

  /* ---------- bento micro-interactions: tilt + eyes follow ---------- */
  const cells = [...app.querySelectorAll('.cell')];
  const onMove = e => {
    for (const c of cells) {
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      if (Math.abs(x) < .5 && Math.abs(y) < .5 && !c.classList.contains('c-live')) c.style.transform = `perspective(900px) rotateX(${-y * 6}deg) rotateY(${x * 6}deg) translateY(-4px)`; else c.style.transform = '';
      c.querySelectorAll('.pupil').forEach(p => { const pr = p.parentNode.getBoundingClientRect(), a = Math.atan2(e.clientY - pr.top - pr.height / 2, e.clientX - pr.left - pr.width / 2); p.setAttribute('transform', `translate(${Math.cos(a) * 3.5} ${Math.sin(a) * 3.5})`); });
    }
  };
  if (!TOUCH && !RM) addEventListener('pointermove', onMove);
  const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && e.target.classList.add('seen')), { threshold: .18 });
  io.observe($('.sechead'));

  /* ---------- story steps ---------- */
  let step = 0, ang = 0, flip = null;
  app.querySelectorAll('#inSteps button').forEach(b => b.onclick = () => { const s = $('#inside'), top = s.offsetTop, len = s.offsetHeight - innerHeight; scrollTo(top + len * (+b.dataset.i * .19 + .095)); });
  function setStep(s) {
    if (s === step && flip) return; const from = ang, to = ANG[s], half = Math.abs(to - from) / 180, D = RM ? 0 : 720 * clamp(half, .4, 2), t0 = performance.now(); let swapped = false;
    step = s; flip = { tick(now) { const t = D ? clamp((now - t0) / D) : 1; ang = lerp(from, to, -(Math.cos(Math.PI * t) - 1) / 2);
      if (!swapped && (now - t0) >= .38 * Math.min(D, 720)) { swapped = true; swapText(s); } if (t >= 1) flip = null; } };
    app.querySelectorAll('#inSteps button').forEach((b, i) => b.classList.toggle('on', i === s));
  }
  function swapText(s) {
    const p = byId(flav(target)), [en, th] = s === 3 ? [p.en, p.th + ' · ' + p.blurb] : STEPS[s];
    const els = [$('#inHead'), $('#inNum')];
    els.forEach(el => el.animate([{ translate: '0 0', opacity: 1 }, { translate: '0 -10px', opacity: 0 }], { duration: RM ? 0 : 240, fill: 'forwards' }).onfinish = () => {
      if (el.id === 'inNum') el.textContent = '0' + (s + 1); else if ($('#inEn')) { $('#inEn').textContent = en; $('#inTh').textContent = th; }
      el.animate([{ translate: '0 14px', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: RM ? 0 : 460, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' }); });
  }
  swapText(0); app.querySelector('#inSteps button').classList.add('on');
  // storm pieces
  const storm = $('#storm'), pieces = Array.from({ length: 22 }, (_, i) => { const im = new Image(); im.alt = ''; storm.appendChild(im); let s = i * 7919 % 1000 / 1000;
    return { im, a: s * 6.283 + i, ph: i / 22 + (i * 37 % 10) / 330, spin: (i % 2 ? 1 : -1) * 360, size: .7 + (i * 53 % 70) / 100, own: i % 10 < 7, k: ['drum', 'fish', 'pumpkin', 'pea', 'berry', 'leaf', 'potato', 'kibble'][i % 8] }; });
  let stormFor = null;
  function stormSrc() { const p = byId(flav(target)); if (stormFor === p.id) return; stormFor = p.id; pieces.forEach((pc, i) => pc.im.src = bitURL(pc.own ? p.bits[i % p.bits.length] : pc.k)); }

  /* ---------- entrance (called when the loader foam opens) ---------- */
  setTitle(flav(target), 1, true); setFlav(heroColor(flav(target))); backdrop(flav(target));
  if (!withIntro) pos = 1;
  let entered = false, opened = false, tip = 0, tipTw = null;
  const pour = new Pour($('#pour'));
  const stk = $('#stk'), sts = [...stk.querySelectorAll('.st')];
  function enter() {
    if (entered) return; entered = true; if (!hero.isConnected) return;
    if (withIntro) { const to = target, from = to - 3.6, t0 = performance.now(); pos = from; tw = { tick(now) { const t = clamp((now - t0) / 1700); pos = lerp(from, to, rise(t)); if (t >= 1) tw = null; } }; }
    lastAct = performance.now() + 2600;
    if (!RM) {
      sts.forEach((el, i) => el.animate([{ scale: 0, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 900, delay: 700 + i * 120, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'backwards' }));
      $('#stScrib path').animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 1000, delay: 900, easing: 'cubic-bezier(.33,1,.68,1)', fill: 'backwards' });
      $('#tearA').animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 1400, delay: 1200, easing: 'cubic-bezier(.33,1,.68,1)', fill: 'backwards' });
      $('#tearWrap').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 360, delay: 1700, fill: 'backwards' });
    }
    setTimeout(() => { if (!opened && hero.getBoundingClientRect().bottom > innerHeight * .5) tear(); }, RM ? 400 : 2500);
  }
  /* how this product opens: a bag tears, a spray bottle sprays, a shampoo foams, wet wipes pull out of the lid */
  const OPEN = { pour: ['ฉีกซองเลย', 26, [.3, -.5, -.25]], shake: ['เปิดกล่องเลย', 38, [0, -.5, -.6]], spray: ['กดสเปรย์เลย', -6, [-.12, -.47, Math.PI + .45]],
    bubble: ['ปั๊มดูฟองเลย', -4, [0, -.42, -Math.PI / 2]], wipe: ['ดึงทิชชู่เลย', 0, [0, -.12, -Math.PI / 2]], drop: ['หยดดูเลย', 32, [.04, -.5, -Math.PI / 2]] };
  function openOf(id) { const p = byId(id), pk = p.pack || {}, en = (p.en || '') + ' ' + (pk.label || '');
    if (p.kind === 'wipe' || pk.shape === 'tissue') return 'wipe';
    if (pk.cap === 'spray' || /SPRAY|FRESH AIR/i.test(en)) return 'spray';
    if (p.kind === 'care' || /GEL|SHAMPOO|MOUSSE|FOAM/i.test(en)) return 'bubble';
    if (pk.shape === 'bottle') return 'drop';
    if (pk.shape === 'box') return 'shake';
    return 'pour'; }
  let om = openOf(flav(target)); $('#tear').textContent = OPEN[om][0];
  function tear() {
    const st = arcState(0, Math.round(target), performance.now()), id = flav(target);
    if (!opened) { opened = true; $('#tear').textContent = 'เลื่อนลงไปดูข้างใน'; $('#tearA').style.transform = 'rotate(180deg)'; }
    else { scrollTo($('#inside').offsetTop); return; }
    const t0 = performance.now(); tipTw = { tick(now) { const t = clamp((now - t0) / (RM ? 1 : 650)); tip = 1 - Math.pow(1 - t, 3) * Math.cos(t * 9) ; if (t >= 1) { tip = 1; tipTw = null; } } };
    om = openOf(id); pour.setMode(om, byId(id).color);
    if (om === 'pour') { sfx('rip'); pour.rip(st.x + st.h * .05, st.y - st.h * .47, st.h * .66, byId(id).color, 0); } else sfx(om === 'wipe' ? 'peel' : 'pop');
    startT = setTimeout(() => { if (opened) { pour.start(); sfx({ pour: 'pour', shake: 'pour', spray: 'spray', bubble: 'bubble', drop: 'drip', wipe: 'fly' }[om], { n: 24 }); } }, RM ? 0 : om === 'pour' ? 320 : 220); lastAct = Math.max(lastAct, performance.now() + 2600);
  }
  $('#tear').onclick = tear;
  // switching product: close the bag again, then tear the new one once it has settled
  let tearT = 0, startT = 0;
  function reseal() {
    clearTimeout(tearT); clearTimeout(startT); om = openOf(flav(target)); $('#tear').textContent = OPEN[om][0];
    if (opened) {
      opened = false; pour.on = false;
      $('#tearA').style.transform = '';
      const from = tip, t0 = performance.now(); tipTw = { tick(now) { const t = clamp((now - t0) / (RM ? 1 : 380)); tip = from * (1 - easeIO(t)); if (t >= 1) { tip = 0; tipTw = null; } } };
    }
    if (entered) tearT = setTimeout(function again() { if (opened) return; if (tw || drag) { tearT = setTimeout(again, 200); return; } if (hero.getBoundingClientRect().bottom > innerHeight * .5) tear(); }, RM ? 300 : 900);
  }
  // stop-motion jiggle + eyes hop
  const stopJig = RM ? () => {} : jiggle([{ el: $('#stBurst'), dur: 1600, off: 4, j: 2, base: -8 }, { el: $('#stEyes'), dur: 1111, off: 5, j: 2 }, { el: $('#stSmile'), dur: 2000, off: 5, j: 2, base: 10 }, { el: $('#tearWrap'), dur: 1600, off: 0, j: 0, pulse: 1.08 }]);
  let hopT = null; const hop = () => { if (RM) return; $('#stEyes').animate([{ translate: '0 0', easing: 'cubic-bezier(.33,1,.68,1)' }, { translate: '0 -50px', offset: .33, easing: 'cubic-bezier(.5,0,.5,1)' }, { translate: '0 0', offset: .8 }, { translate: '0 -10px', offset: .9 }, { translate: '0 0' }], { duration: 1200 }); hopT = setTimeout(hop, 3500 + Math.random() * 1000); };
  hopT = setTimeout(hop, 3000);
  // drifting icons
  const drifts = [...app.querySelectorAll('.drift svg')].map(el => ({ el, box: el.parentNode, x: Math.random(), y: Math.random(), r: Math.random(), rot: Math.random() * 360 }));
  // cursor parallax + title outline near cursor
  let tx = 0, ty = 0, px = 0, py = 0, mx = -999, my = -999;
  const onPtr = e => { tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1; mx = e.clientX; my = e.clientY; };
  if (!TOUCH) addEventListener('pointermove', onPtr);

  /* ---------- hours: letters rise as ghosts, fill from the centre, wobble, warp ---------- */
  const hw = $('#hw'), hls = [...hw.querySelectorAll('.hl')];
  hls.forEach(l => { l.innerHTML = [...l.textContent].map(c => `<i style="--r:${Math.random().toFixed(3)}">${c}</i>`).join(''); });
  const hletters = [...hw.querySelectorAll('i')];
  function fitHours() { const c = document.createElement('canvas').getContext('2d'); c.font = '400 100px Anton'; const W = innerWidth * (PHONE() ? .9 : .82);
    const sz = Math.min(...hls.map(l => W * 100 / c.measureText(l.textContent).width)); hls.forEach(l => l.style.fontSize = Math.min(sz, innerHeight * (innerHeight < 500 ? .2 : .26)) + 'px'); }
  fitHours();
  let hT = 0;

  /* ---------- rain: words fill bottom-up with a wavy edge, treats pile up ---------- */
  const rwords = [...app.querySelectorAll('.rword')];
  function fitRain() { const c = document.createElement('canvas').getContext('2d'); c.font = '400 200px Anton';
    rwords.forEach(sv => { const w = c.measureText(sv.querySelector('text').textContent).width, H = 175; sv.setAttribute('viewBox', `0 0 ${w.toFixed(0)} ${H}`); sv.dataset.w = w; sv.querySelectorAll('text').forEach(t => { t.setAttribute('y', 168); t.setAttribute('font-size', 200); }); }); }
  fitRain();
  const pileCanvas = $('#pile');
  const pile = new Pile(pileCanvas, ['bone', 'drum', 'fish', 'kibble', 'bone', 'berry'], TOUCH);
  let rainActive = false, lastTouchY = null, lastScroll = scrollY_(), autoRain = 0;
  const rainPin = $('#rainPin');
  const dropFromTop = (now, y = pile.H * .12) => pile.add(pile.W * (.2 + Math.random() * .6), y, now);
  rainPin.addEventListener('pointermove', e => {
    if (!rainActive || e.pointerType !== 'mouse') return;
    const now = performance.now();
    if (!pile.canAdd(now)) return;
    const r = pileCanvas.getBoundingClientRect();
    pile.add(e.clientX - r.left, e.clientY - r.top, now);
  });
  rainPin.addEventListener('touchmove', e => {
    if (!rainActive || e.touches.length !== 1) return;
    const y = e.touches[0].clientY;
    if (lastTouchY == null) lastTouchY = y;
    else if (Math.abs(y - lastTouchY) > 100 && dropFromTop(performance.now())) lastTouchY = y;
  }, { passive: true });
  const resetTouch = () => { lastTouchY = null; };
  rainPin.addEventListener('touchend', resetTouch);
  rainPin.addEventListener('touchcancel', resetTouch);
  $('#rainClr').onclick = () => { pile.clear(); autoRain = Infinity; };

  const setInfoH = () => hero.style.setProperty('--infoH', ask.offsetHeight + 'px'); setInfoH();
  const onResize2 = () => { pour.resize(); pile.resize(); fitHours(); fitRain(); setInfoH(); };
  addEventListener('resize', onResize2);

  /* ---------- frame ---------- */
  let sOff = 0;
  function frame(now, dt) {
    tw?.tick(now); revealRun?.tick(now); flip?.tick(now);
    const { vw, vh } = view(), y = scrollY_();
    // autoplay
    const hr = hero.getBoundingClientRect();
    if (autoOn && !bub.classList.contains('on') && !drag && !tw && now - lastAct > 3200 && !document.hidden && hr.bottom > vh * .6) goTo(target + 1);
    // ribbon marquee
    const tp = app.querySelector('#rbT'); if (tp && !RM) { sOff = (sOff - dt * .07) % 900; tp.setAttribute('startOffset', sOff); }
    // story mapping
    const ins = $('#inside'), ir = ins.getBoundingClientRect(), len = ins.offsetHeight - vh, p = clamp(-ir.top / len);
    const s = Math.floor(Math.min(p, .759) / .19); if (ir.top < vh && ir.bottom > 0 && s !== step) setStep(s);
    const q = clamp((p - .76) / .24);
    $('#inDark').style.opacity = clamp(3.5 * q) * .9; $('#inHead').style.opacity = $('#inSteps').style.opacity = 1 - clamp(4 * q); $('#inNum').style.opacity = .9 * (1 - clamp(4 * q));
    if (q > 0 && q < 1 && !RM) { stormSrc(); const R = .55 * Math.hypot(vw, vh), base = .09 * Math.min(vw, vh);
      pieces.forEach(pc => { const ss = clamp((q - .45 * pc.ph) / .55); if (ss <= 0 || ss >= 1) { pc.im.style.opacity = 0; return; }
        const rad = (.06 + Math.pow(ss, 1.5) * .95) * R, sc = (.2 + 1.7 * ss) * pc.size * base / 100;
        pc.im.style.transform = `translate(${vw / 2 + Math.cos(pc.a) * rad - 50}px,${vh / 2 + Math.sin(pc.a) * rad * .8 - 50}px) scale(${sc}) rotate(${pc.spin * ss}deg)`;
        pc.im.style.opacity = Math.sin(Math.PI * ss) * clamp(5 * q) * clamp(6 * (1 - q)); });
    } else pieces.forEach(pc => pc.im.style.opacity = 0);
    // stickers: parallax + drift
    if (!TOUCH && !RM) { px = lerp(px, -tx * .025 * vh, .035); py = lerp(py, -ty * .022 * vh, .035); stk.style.transform = `translate(${px}px,${py}px)`; }
    if (!RM) drifts.forEach(d => { const bh = d.box.clientHeight || vh; d.y -= (.2 * dt * d.r + .3) / bh; d.rot += dt * d.r * .03; if (d.y < -.08) { d.y = 1.05; d.x = Math.random(); }
      d.el.style.transform = `translate(${d.x * d.box.clientWidth}px,${d.y * bh}px) rotate(${d.rot}deg)`; });
    if (!TOUCH && !RM && hr.bottom > 0) title.querySelectorAll('i').forEach(l => { const r = l.getBoundingClientRect(); l.classList.toggle('ol', Math.hypot(r.left + r.width / 2 - mx, r.top + r.height / 2 - my) < Math.max(90, r.height * .6)); });
    // hours
    { const H = $('#hours'), r = H.getBoundingClientRect();
      if (r.top < vh && r.bottom > 0) { const sp = clamp(-r.top / (H.offsetHeight - vh)), on = clamp((vh - r.top) / vh); hT = lerp(hT, clamp((on - .3) / .6), RM ? 1 : .07);
        const f = clamp((sp - .05) / .55);
        hletters.forEach((l, i) => { const rr = +l.style.getPropertyValue('--r'), lb = l.getBoundingClientRect(), cx = lb.left + lb.width / 2 - vw / 2, cy = lb.top + lb.height / 2 - vh / 2;
          const dist = Math.hypot(cx / vw, cy / vh) * 1.6, solid = clamp(f * 2.2 - dist), dm = Math.hypot(lb.left + lb.width / 2 - mx, lb.top + lb.height / 2 - my), warp = TOUCH ? 0 : clamp(1 - dm / 180);
          l.style.transform = `translateY(${(1 - hT) * (120 + rr * 100)}%) scaleY(${1 + warp * .22})`; l.style.opacity = hT; l.style.color = `rgba(0,0,0,${.0 + solid})`; });
        app.querySelectorAll('.hbt').forEach((t, i) => { const k = RM ? 1 : clamp((sp - .28) * 6 - i * .35); t.style.opacity = k; t.style.transform = `translateY(${(1 - k) * 60}px) rotate(${(i % 2 ? 3 : -3) * (1 - k) + (i % 2 ? 1.5 : -1.5)}deg)`; });
        if (!RM) hls.forEach((l, i) => l.style.translate = `${Math.sin(now / 900 + i * 2) * 1.2}vw 0`), hw.style.transform = `translateY(${lerp(6, -6, sp)}vh) skewY(${Math.sin(now / 1100) * 1.2}deg)`;
      } }
    // rain
    { const R = $('#rain'), r = R.getBoundingClientRect(), visible = r.top < vh && r.bottom > 0;
      if (visible !== rainActive) {
        rainActive = visible;
        lastScroll = scrollY_();
        resetTouch();
        if (!visible) pile.clear();
      }
      if (rainActive) { const sp = clamp(-r.top / (R.offsetHeight - vh) + .25);
        rwords.forEach((sv, i) => { const T = clamp((sp - [.05, .09, .13, .3][i]) / .32), w = +sv.dataset.w, H = 175, top = H * (1.05 - T * 1.15), path = [`M0 ${H + 10}`];
          for (let x = 0; x <= w + 20; x += 20) path.push(`L${x} ${(top + Math.sin(x / 55 + now / 400 + i) * 7).toFixed(1)}`); path.push(`L${w + 20} ${H + 10}Z`); sv.querySelector('clipPath path').setAttribute('d', path.join('')); });
        if (TOUCH) {
          const y = scrollY_();
          if (Math.abs(y - lastScroll) > 180 && dropFromTop(now)) lastScroll = y;
        }
        if (!RM && autoRain < pile.autoLimit && r.top < vh * .3 && dropFromTop(now, -20)) autoRain++;
        pile.frame(dt, now);
      } }
    // tide edge
    { const tf = app.querySelector('#tideF'); if (tf && ir.top < vh && ir.top > -200) { const pts = []; for (let x = 0; x <= 1440; x += 40) pts.push([x, 110 + Math.sin(x / 140 + now / 700) * 26 + Math.sin(x / 61 - now / 500) * 10]);
      const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0] + ' ' + p[1].toFixed(1)).join(''); tf.setAttribute('d', line + 'L1440 200L0 200Z'); app.querySelector('#tideR').setAttribute('d', pts.map((p, i) => (i ? 'L' : 'M') + p[0] + ' ' + (p[1] - 7).toFixed(1)).join('')); } }
    // arc pool
    const jT = Math.round(target), p1 = clamp(1 - ir.top / vh), fade = 1 - clamp(1.6 * p1), base = Math.floor(pos);
    pool.forEach((pk, i) => { const j = base - 5 + i, k = j - pos; pk.k = j - target; if (j === jT || hr.bottom < 0) return pk.visible(false); pk.set(flav(j)); const st = arcState(k, j, now); st.y += hr.top; st.op *= fade; pk.place(st); });
    // traveller
    trav.set(flav(jT));
    let st = arcState(jT - pos, jT, now); st.y += hr.top;
    if (p1 > 0) { const b = $('#inBar').getBoundingClientRect(), bob = RM ? 0 : Math.sin(now / 2600 * 6.283) * 6, e = easeIO(p1);
      const B = { x: b.left + b.width / 2, y: b.top + b.height / 2 + bob, h: b.height, rz: PHONE() ? 6 : 12, ry: ang + (RM ? 0 : 720 * q), rx: 0, z: 0, op: 1, shadow: 1 };
      st = mixS(st, B, e);
      const sl = $('#slot').getBoundingClientRect(), p3 = clamp((vh - $('#bento').getBoundingClientRect().top) / (.75 * vh));
      if (p3 > 0) { const C = { x: sl.left + sl.width / 2, y: sl.top + sl.height / 2, h: sl.height, rz: -4, ry: Math.round(B.ry / 360) * 360 - 18, rx: 4, z: 30, op: 1, shadow: 0 }; st = mixS(st, C, easeIO(p3)); }
    }
    tipTw?.tick(now);
    const tipK = tip * (1 - clamp(p1 * 2.5));
    if (tipK > 0.001) { st.rz += OPEN[om][1] * tipK; st.y -= st.h * .04 * tipK; }
    trav.place(st);
    // pour from the torn corner (top-right of the traveller, rotated with it)
    if (opened || pour.strip) {
      const [ox, oy, oa] = OPEN[om][2], a = st.rz * Math.PI / 180, lx = st.h * ox, ly = st.h * oy, o = hr.bottom > 0 && p1 < .35 ? { x: st.x + lx * Math.cos(a) - ly * Math.sin(a), y: st.y + lx * Math.sin(a) + ly * Math.cos(a), ang: a + oa } : null;
      const p = byId(flav(jT)); pour.bits = p.bits.concat('kibble', 'kibble', 'kibble', 'kibble', 'kibble', 'kibble');
      pour.on = opened && !!o; pour.frame(o, dt, now);
    }
  }
  const mixS = (a, b, t) => { const o = {}; for (const k of ['x', 'y', 'h', 'rz', 'ry', 'rx', 'z', 'op', 'shadow']) o[k] = lerp(a[k] || 0, b[k] || 0, t); return o; };

  const onResize = () => setTitle(flav(target), 1, true); addEventListener('resize', onResize);
  return { frame, enter, destroy() { bowl?.destroy(); bowlIO.disconnect(); stopJig(); clearTimeout(tearT); clearTimeout(startT); clearTimeout(hopT); removeEventListener('pointermove', onPtr); removeEventListener('resize', onResize2); pool.forEach(p => p.dispose()); trav.dispose(); removeEventListener('keydown', onKey); removeEventListener('pointermove', onMove); removeEventListener('resize', onResize); offCart(); io.disconnect(); } };
}

const arrow = () => `<svg viewBox="0 0 24 24" width="24" fill="none" stroke="#000" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19L19 5M9 5h10v10"/></svg>`;
function eyes(cx, cy) { return [-1, 1].map(s => `<g transform="translate(${cx + s * 15} ${cy})"><circle r="9" fill="#fff" stroke="#000" stroke-width="2.4"/><circle class="pupil" r="4.2" fill="#000"/></g>`).join(''); }
function dog() { return `<svg viewBox="0 0 120 110" aria-hidden="true"><g stroke="#000" stroke-width="3" stroke-linejoin="round"><ellipse cx="60" cy="62" rx="40" ry="36" fill="#fff"/><path d="M24 40c-14 4-18 30-8 42 8-6 12-22 14-34zM96 40c14 4 18 30 8 42-8-6-12-22-14-34z" fill="#000"/><ellipse cx="60" cy="80" rx="18" ry="13" fill="#FFE2A6"/><ellipse cx="60" cy="74" rx="7" ry="5" fill="#000"/><path d="M60 79v6M52 88c4 4 12 4 16 0" fill="none" stroke-linecap="round"/></g>${eyes(60, 55)}</svg>`; }
function cat() { return `<svg viewBox="0 0 120 110" aria-hidden="true"><g stroke="#000" stroke-width="3" stroke-linejoin="round"><path d="M24 50L26 12l26 22zM96 50L94 12 68 34z" fill="#fff"/><ellipse cx="60" cy="64" rx="42" ry="34" fill="#fff"/><path d="M56 74h8l-4 5z" fill="#FF7AA8"/><path d="M60 79c-2 5-8 6-11 3m11-3c2 5 8 6 11 3M30 74l-18-3m18 9l-17 4m78-10l18-3m-18 9l17 4" fill="none" stroke-linecap="round"/></g>${eyes(60, 58)}</svg>`; }
