/* ---------- stores: "ME" -> a line you drive by scrolling, zig-zagging through 4 branches ----------
   Branch data comes from the old site; maps are OpenStreetMap. */
import { RM, TOUCH, clamp, lerp, esc, scrollY_ } from './main.js';
import { icon, starburst } from './fx.js';

export const STORES = [
  { id: 'chula', en: 'CHULA', th: 'สาขาจุฬา', addr: 'โรงพยาบาลสัตว์จุฬา', open: [8, 16], tel: '095-164-1360', color: '#F1CD7E', ll: [13.7423002, 100.5348454] },
  { id: 'ekkamai', en: 'EKKAMAI', th: 'สาขาเอกมัย', addr: 'ชั้น 2 ศูนย์การค้าเกตเวย์ เอกมัย เลขที่ 982/22 ถ.สุขุมวิท แขวงพระโขนง เขตคลองเตย กรุงเทพมหานคร 10110', open: [10, 19], tel: '095-164-1362', color: '#FF7A6B', ll: [13.7190371, 100.5850937] },
  { id: 'fashion', en: 'FASHION', th: 'สาขาแฟชั่นไอส์แลนด์', addr: 'ชั้น B ประตูทางออกที่ 8 (ฝั่งที่จอดรถ Parking D) ศูนย์การค้าแฟชั่นไอส์แลนด์', open: [10, 20], tel: '095-164-1361', color: '#90C0DF', ll: [13.825104, 100.6798836] },
  { id: 'km9', en: 'KM.9', th: 'สาขา กม.9', addr: 'ถนนรามอินทรา กม.9 (ปากซอยรามอินทรา 79/1 ก่อนถึงคอนโดออริจิ้น) แขวงรามอินทรา เขตคันนายาว กรุงเทพมหานคร 10230', open: [10, 20], tel: '063-956-6812', tel2: '089-679-8753', color: '#ABDC93', ll: [13.8355699, 100.6660504] },
];

/* real street maps (OpenStreetMap through Leaflet), loaded only when a branch card comes near the screen */
let leaflet;
function loadLeaflet() {
  return leaflet ||= (document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="js/vendor/leaflet.css">'), import('./vendor/leaflet.js'));
}
function drawMap(L, el, st, n) {
  const map = L.map(el, { center: st.ll, zoom: 15, scrollWheelZoom: false, dragging: !TOUCH, zoomControl: false });
  L.control.zoom({ position: 'topright' }).addTo(map);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(map);
  L.marker(st.ll, { title: st.th, keyboard: false, icon: L.divIcon({ className: 'map__pinN', html: `<b><i>${n}</i></b>`, iconSize: [44, 54], iconAnchor: [22, 54] }) }).addTo(map);
  map.attributionControl.setPrefix('Leaflet');
  return map;
}

function openNow(st, d = new Date()) {
  const h = d.getHours() + d.getMinutes() / 60, [o, c] = st.open;
  return h >= o && h < c ? { on: true, t: `เปิดอยู่ · ปิด ${c}:00` } : { on: false, t: `ปิดอยู่ · เปิด ${o}:00` };
}

export function mountStores(app) {
  app.innerHTML = `<section class="stores" id="stores">
    <div class="grid-bg" aria-hidden="true"></div>
    <svg class="trail" id="trail" aria-hidden="true"><path class="trail__ghost" id="trG"/><path class="trail__ink" id="trI"/><g class="trail__head" id="trH"><circle r="20"/><g transform="translate(-12 -12) scale(.6)">${'<ellipse cx="20" cy="27" rx="8" ry="7"/><circle cx="9" cy="17" r="4"/><circle cx="16" cy="9" r="4"/><circle cx="24" cy="9" r="4"/><circle cx="31" cy="17" r="4"/>'}</g></g></svg>
    <header class="me">
      <p class="me__k">FIND US · 4 สาขา</p>
      <h1 class="me__w disp" aria-label="ME"><i style="--k:0">M</i><i style="--k:1">E</i></h1>
      <p class="me__t">คุณอยู่ตรงนี้ เลื่อนลงแล้วตามเส้นไปหาเราได้เลย</p>
      <span class="me__dot" id="meDot" aria-hidden="true"></span>
    </header>
    <ol class="brs">${STORES.map((st, i) => { const o = openNow(st); return `
      <li class="br ${i % 2 ? 'l' : 'r'}" style="--c:${st.color}" id="br-${st.id}">
        <div class="br__big" aria-hidden="true"><span class="br__n disp">0${i + 1}</span><span class="br__en disp">${st.en}</span></div>
        <article class="br__card" aria-labelledby="brh-${st.id}">
          <span class="br__in" aria-hidden="true"></span>
          <div class="map"><div class="map__live" data-map="${i}" role="region" aria-label="แผนที่${esc(st.th)}"></div></div>
          <div class="br__body">
            <p class="br__k">สาขา 0${i + 1}</p>
            <h2 class="br__h" id="brh-${st.id}">${st.th.replace('ไอส์แลนด์', '<wbr><span style="white-space:nowrap">ไอส์แลนด์</span>')}</h2>
            <p class="br__open ${o.on ? 'on' : ''}"><span class="dot" aria-hidden="true"></span>${o.t} <span class="muted">(ทุกวัน ${st.open[0]}:00–${st.open[1]}:00)</span></p>
            <p class="br__addr">${esc(st.addr)}</p>
            <ul class="br__tags"><li>สินค้าเพื่อน้อง</li><li>รับสินค้าที่สาขา</li></ul>${st.tel2 ? `<p class="br__addr">โทรอีกเบอร์ <a href="tel:${st.tel2.replace(/-/g, '')}">${st.tel2}</a></p>` : ''}
            <div class="br__cta"><a class="auth__go" href="https://www.google.com/maps/dir/?api=1&destination=${st.ll}" target="_blank" rel="noopener">นำทาง <span aria-hidden="true">↗</span></a><a class="auth__ghost" href="tel:${st.tel.replace(/-/g, '')}">โทร ${st.tel}</a></div>
          </div>
          <span class="br__out" aria-hidden="true"></span>
        </article>
      </li>`; }).join('')}
    </ol>
    <footer class="fin"><div class="fin__st" aria-hidden="true">${starburst('ครบ', '4 สาขา!')}</div><p class="fin__w disp">SEE YOU<br>THERE</p><span class="fin__dot" id="finDot" aria-hidden="true"></span>
      <p class="fin__t">ไม่สะดวกมาที่ร้าน? สั่งออนไลน์ ส่งทั่วไทย <a href="#shop">ไปร้านค้า →</a></p></footer>
  </section>`;

  const $ = s => app.querySelector(s), sec = $('#stores'), svg = $('#trail'), ink = $('#trI'), ghost = $('#trG'), head = $('#trH');
  const cards = [...app.querySelectorAll('.br')];
  let samples = [], total = 1, stops = [], cardSpans = [], drawn = 0, built = false;

  // measure the anchors and build one continuous path: ME -> (in, out) per card -> end
  function build() {
    const W = sec.offsetWidth, H = sec.offsetHeight;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.height = H + 'px';
    const at = el => { let x = el.offsetWidth / 2, y = el.offsetHeight / 2, e = el; while (e && e !== sec) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } return [x, y]; }; // layout position, ignores the cards' entrance transforms
    const pts = [at($('#meDot'))];
    cards.forEach(c => { pts.push(at(c.querySelector('.br__in'))); pts.push(at(c.querySelector('.br__out'))); });
    pts.push(at($('#finDot')));
    let d = `M${pts[0][0]} ${pts[0][1]}`;
    for (let k = 1; k < pts.length; k++) {
      const [x0, y0] = pts[k - 1], [x1, y1] = pts[k], dy = y1 - y0;
      d += (k % 2 === 0) ? ` L${x1} ${y1}` : ` C${x0} ${y0 + dy * .55} ${x1} ${y1 - dy * .55} ${x1} ${y1}`; // through a card: straight; between: S-curve
    }
    ink.setAttribute('d', d); ghost.setAttribute('d', d);
    total = ink.getTotalLength(); ink.style.strokeDasharray = total; ink.style.strokeDashoffset = total - drawn * total;
    samples = []; const N = Math.ceil(total / 6);
    for (let j = 0; j <= N; j++) { const p = ink.getPointAtLength(total * j / N); samples.push([total * j / N, p.y, p.x]); }
    const lenAtY = y => { let lo = 0, hi = samples.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (samples[m][1] < y) lo = m + 1; else hi = m; } return samples[lo][0]; };
    stops = cards.map((c, i) => lenAtY(pts[1 + i * 2][1]));
    cardSpans = cards.map((c, i) => [pts[1 + i * 2][1], pts[2 + i * 2][1]]);
    build.lenAtY = lenAtY; built = true;
  }

  const maps = []; let gone = false;
  const io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; io.unobserve(e.target); const i = +e.target.dataset.map;
    loadLeaflet().then(L => { if (!gone) maps.push(drawMap(L, e.target, STORES[i], i + 1)); }); }), { rootMargin: '400px' });
  app.querySelectorAll('[data-map]').forEach(el => io.observe(el));

  const ro = new ResizeObserver(() => build()); ro.observe(sec);
  document.fonts?.ready.then(build);

  function frame() {
    if (!built) return;
    const vh = innerHeight, top = sec.getBoundingClientRect().top;
    const yHead = -top + vh * .62;                    // the line's tip rides 62% down the screen
    const target = clamp(build.lenAtY(yHead) / total, 0, 1);
    drawn = RM ? target : lerp(drawn, target, .14);
    const L = drawn * total;
    ink.style.strokeDashoffset = total - L;
    const p = samples[Math.min(samples.length - 1, Math.round(drawn * (samples.length - 1)))];
    const inside = cardSpans.some(([a, b]) => p[1] > a + 10 && p[1] < b - 10);
    head.setAttribute('transform', `translate(${p[2]} ${p[1]})`); head.style.opacity = inside || drawn < .002 || drawn > .998 ? 0 : 1;
    cards.forEach((c, i) => c.classList.toggle('on', L >= stops[i] - 4));
    $('.fin').classList.toggle('on', drawn > .985);
  }

  return {
    frame,
    enter() { if (RM) return; app.querySelectorAll('.me__w i').forEach(el => el.animate([{ transform: 'translateY(100%) rotate(10deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 900, delay: 200 + +el.style.getPropertyValue('--k') * 120, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'backwards' })); },
    destroy() { gone = true; io.disconnect(); ro.disconnect(); maps.forEach(m => m.remove()); },
  };
}
