import { Pack, view, PHONE } from './gl.js';
import { PRODUCTS, byId, baht, bitURL, PET, KIND, brandOf, FOOD } from './data.js';
import { addToCart, clamp, lerp, RM, TOUCH, scrollY_, esc } from './main.js';
import { card, bindAdd } from './shop.js';
import { starburst, ringBadge } from './fx.js';

// x, y, h (fractions of viewport), roll, pitch
const POSE = [[.5, .45, .56, 7, 8], [.73, .55, .74, 12, 6], [.27, .52, .64, -6, -4], [.72, .55, .62, 18, -10]];
const POSE_M = [[.55, .36, .3, 7, 8], [.77, .2, .2, 12, 6], [.77, .2, .2, -6, -4], [.77, .2, .2, 18, -10]];

export function mountProduct(app, id) {
  const p = byId(id), [a, b] = p.en.includes(' & ') ? p.en.split(' & ') : [p.en, ''];
  const food = FOOD(p.kind);
  /* care items, wipes, litter, supplements: related = same brand first, then the same kind */
  const rel = (food ? PRODUCTS.filter(x => x.id !== id && x.pet === p.pet) : [...PRODUCTS.filter(x => x.id !== id && x.brand === p.brand), ...PRODUCTS.filter(x => x.id !== id && x.brand !== p.brand && x.kind === p.kind)]).slice(0, 4);
  const sizeOf = i => p.sizes[i][0], info = [['ขนาด', p.sizes.map(z => z[0]).join(' / ')], ['ใช้กับ', PET[p.pet]], ['หมวด', KIND[p.kind]], ...(p.reg ? [['เลขทะเบียน', p.reg]] : []), ...((p.bar || []).some(Boolean) ? [['บาร์โค้ด', (p.bar || []).map((b, i) => b && `${b} (${sizeOf(i)})`).filter(Boolean).join('<br>')]] : [])];
  const kg = p.pet === 'dog' ? [5, 10, 20, 30] : [2, 4, 6, 8];
  /* products added in the back office may not have nutrition yet: assume a typical energy so the feeding guide still reads sensibly */
  const kcal = p.kcal || (p.kind === 'wet' ? 900 : p.kind === 'treat' ? 3300 : 3700), nut = p.nut || {};
  const grams = w => Math.round(70 * Math.pow(w, .75) * (p.pet === 'dog' ? 1.6 : 1.2) / (kcal / 1000));
  app.innerHTML = `<div class="pg">
  <section class="ps ps1" aria-label="${esc(p.th)}">
    <h2 class="vhead" aria-hidden="true"><span>${a}</span>${b ? `<span>& ${b}</span>` : ''}</h2>
    ${p.bits.map((k, i) => `<img class="prop" src="${bitURL(k)}" alt="" style="left:${[22, 66, 30][i]}%;top:${[16, 20, 62][i]}%;transform:rotate(${[-12, 16, -24][i]}deg)">`).join('')}
    <div class="st st-burst" aria-hidden="true">${nut['โปรตีน'] ? starburst(nut['โปรตีน'], 'โปรตีน') : starburst('NEW', 'สินค้าใหม่')}</div><div class="st st-ring" aria-hidden="true">${food && p.brand !== 'hills' ? ringBadge('SLOW BAKED ✦ อบช้า ✦ SLOW BAKED ✦ อบช้า ✦', 'rgPd') : ringBadge(`${brandOf(p).name} ✦ ${KIND[p.kind]} ✦ ${brandOf(p).name} ✦ `, 'rgPd')}</div>
    <svg class="ring" viewBox="0 0 760 110" preserveAspectRatio="none" aria-hidden="true"><ellipse cx="380" cy="55" rx="376" ry="51" fill="none" stroke="#000" stroke-width="3" stroke-dasharray="10 10" vector-effect="non-scaling-stroke"/></svg>
    <button class="handle" id="handle" type="button" aria-label="ลากเพื่อหมุนถุง หรือกดลูกศรซ้ายขวา"><svg viewBox="0 0 20 20" fill="currentColor"><path d="M7.5 5.5 3 10l4.5 4.5zM12.5 5.5 17 10l-4.5 4.5z"/></svg></button>
    <div class="buy">
      <p class="crumb"><a href="#shop">ร้านค้า</a> / <a href="#shop-${food ? p.pet : 'care'}">${food ? PET[p.pet] : 'ของใช้'}</a> / ${KIND[p.kind]}</p>
      <a class="pc__brand pbrand" href="#brand-${brandOf(p).id}" style="--bc:${brandOf(p).color}">${brandOf(p).name}</a><h1>${p.en}</h1><p class="th">${p.th}</p>
      <span class="price" id="price"></span>
      <div class="sizes" role="group" aria-label="ขนาด">${p.sizes.map((s, i) => `<button type="button" data-s="${i}" aria-pressed="${i === 0}">${s[0]}</button>`).join('')}</div>
      <div class="row"><div class="step" role="group" aria-label="จำนวน"><button type="button" id="minus" aria-label="ลดจำนวน">−</button><output id="qty" aria-live="polite">1</output><button type="button" id="plus" aria-label="เพิ่มจำนวน">+</button></div>
        <button class="btn btn--ink" id="add" type="button"></button></div>
      <button class="btn buy__now" id="buyNow" type="button">ซื้อเลย → ไปชำระเงิน</button>
      <p class="note">ส่งฟรีเมื่อช้อปครบ ฿990 · ราคาตัวอย่าง</p>
    </div>
    <div class="turn"><button class="sq" id="left" type="button" aria-label="หมุนไปทางซ้าย"><svg viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12H5M11 6l-6 6 6 6"/></svg></button><button class="sq" id="right" type="button" aria-label="หมุนไปทางขวา"><svg viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h15M13 6l6 6-6 6"/></svg></button><span>หมุนดูหลังถุงได้</span></div>
  </section>
  <section class="ps" aria-label="ส่วนผสม">
    <div class="ribbon" aria-hidden="true" style="position:absolute;top:0;left:0;right:0"><svg viewBox="0 0 1440 240" preserveAspectRatio="none"><path id="rbP2" d="M-260 70 C 120 30, 380 210, 760 190 S 1300 40, 1700 70" fill="none" stroke="#fff" stroke-width="110"/><text dy="22"><textPath id="rbT2" href="#rbP2">${(p.en + ' ✦ ' + p.th + ' ✦ ').repeat(6)}</textPath></text></svg></div>
    <div class="pcopy" style="left:clamp(16px,4vw,60px)"><h2>${food ? "What's<br>inside" : 'Made<br>for'}</h2><p>${esc(p.blurb || (food ? 'อาหารอบช้าคัดวัตถุดิบ รายละเอียดเพิ่มเติมเร็วๆ นี้' : 'รายละเอียดเพิ่มเติมเร็วๆ นี้'))}</p>${p.ing ? `<p style="margin-top:14px"><b>ส่วนประกอบ:</b> ${esc(p.ing)}</p>` : ''}
      <div class="chiprow">${p.bits.map(k => `<span><img src="${bitURL(k)}" alt="">${({ drum: 'ไก่', fish: 'ปลา', pumpkin: 'ฟักทอง', potato: 'มันหวาน', pea: 'ถั่วลันเตา', leaf: 'ผักและสาหร่าย', berry: 'เบอร์รี่', kibble: 'เม็ดอบช้า', bone: 'เคี้ยวเพลิน' })[k]}</span>`).join('')}</div></div>
  </section>
  <section class="ps" aria-label="โภชนาการ">
    <div class="pcopy" style="left:auto;right:clamp(16px,4vw,60px)"><h2>Read<br>the back</h2><p>${food ? 'ถุงหมุนมาให้ดูด้านหลังแล้ว ตัวเลขเดียวกับบนฉลาก' : 'หมุนมาให้ดูด้านหลังแล้ว รายละเอียดสินค้า'}</p>
      <table class="ntable"><tbody>${!food ? info.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('') : ''}${!food ? '' : Object.entries(nut).map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}${food ? `<tr><td>พลังงาน</td><td>${p.kcal ? p.kcal.toLocaleString() + ' kcal/kg' : '—'}</td></tr>` : ''}</tbody></table></div>
    <svg class="wave" viewBox="0 0 1440 240" preserveAspectRatio="none" aria-hidden="true"><path d="M-80 120 C 140 40, 330 20, 560 90 S 980 220, 1180 140 S 1420 30, 1540 60" fill="none" stroke="#fff" stroke-width="100" stroke-linecap="round"/></svg>
  </section>
  <section class="ps" aria-label="ปริมาณต่อวัน">
    <div class="pcopy" style="left:clamp(16px,4vw,60px)">${!food ? `<h2>Pick<br>a size</h2><p>ใช้ตามวิธีบนฉลาก หากพบความผิดปกติให้หยุดใช้และปรึกษาสัตวแพทย์</p>
      <div class="feed">${p.sizes.map(z => `<div><small>${esc(z[0])}</small><b>${baht(z[1])}</b><small>ราคาปลีก</small></div>`).join('')}</div>` : `<h2>How much<br>a day</h2><p>ปริมาณโดยประมาณต่อวันสำหรับ${PET[p.pet]}โตเต็มวัย กิจกรรมปกติ${p.kind === 'treat' ? ' (ขนมไม่ควรเกิน 10% ของพลังงานต่อวัน)' : ''}</p>
      <div class="feed">${kg.map(w => `<div><small>${w} กก.</small><b>${p.kind === 'dry' ? grams(w) + 'g' : p.kind === 'wet' ? Math.max(1, Math.round(grams(w) * 3.9 / .9 / 70)) + ' ซอง' : Math.round(grams(w) * .1) + 'g'}</b><small>ต่อวัน</small></div>`).join('')}</div>
      `}<button class="btn" id="add2" type="button" style="margin-top:22px">${food ? 'ใส่ตะกร้าอีกถุง' : 'ใส่ตะกร้าอีกชิ้น'}</button></div>
  </section></div>
  <section class="related"><div class="sechead"><h2 style="font-size:clamp(48px,7vw,110px)">YOU MAY<br>ALSO LIKE</h2><p>${food ? `สูตรอื่นสำหรับ${PET[p.pet]} สลับให้น้องไม่เบื่อ` : `สินค้าอื่นจาก ${brandOf(p).name} และ${KIND[p.kind]}`}</p></div><div class="pgrid">${rel.map(card).join('')}</div></section>`;
  const $ = s => app.querySelector(s);
  const fitV = () => { const vh = $('.vhead'); const c = document.createElement('canvas').getContext('2d'); c.font = '400 100px Anton';
    if (PHONE()) { const w = c.measureText(vh.textContent.replace(/\s+/g, ' ') + '  ').width; vh.style.fontSize = Math.min(46, (innerWidth - 28) * 100 / w) + 'px'; return; }
    const w = Math.max(...[...vh.children].map(s => c.measureText(s.textContent).width)); vh.style.fontSize = Math.min(118 * Math.min(innerWidth / 1440, innerHeight / 900), innerHeight * .64 * 100 / w) + 'px'; };
  fitV(); addEventListener('resize', fitV);
  let size = 0, qty = 1;
  const upd = () => { $('#price').textContent = baht(p.sizes[size][1]); $('#qty').textContent = qty; $('#add').textContent = p.hidden ? 'ปิดการขายชั่วคราว' : `ใส่ตะกร้า ${baht(p.sizes[size][1] * qty)}`; };
  app.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { size = +b.dataset.s; app.querySelectorAll('[data-s]').forEach(x => x.setAttribute('aria-pressed', x === b)); upd(); });
  $('#minus').onclick = () => { qty = Math.max(1, qty - 1); upd(); }; $('#plus').onclick = () => { qty = Math.min(20, qty + 1); upd(); };
  $('#add').onclick = e => addToCart(id, size, qty, e.currentTarget);
  $('#buyNow').onclick = () => { if (p.hidden) return; addToCart(id, size, qty); location.hash = 'checkout'; }; $('#add2').onclick = e => addToCart(id, size, 1, e.currentTarget);
  /* taken off sale in the back office: the page still opens (old links, order history) but cannot be bought */
  if (p.hidden) { $('#add').disabled = $('#add2').disabled = $('#buyNow').disabled = true; $('.buy .note').textContent = 'สินค้านี้ปิดการขายชั่วคราว ดูสินค้าอื่นได้ในร้านค้า'; }
  bindAdd($('.related')); upd();

  /* ---------- turntable ---------- */
  const pack = new Pack(); pack.set(id);
  let spin = 0, speed = 0, nudge = 0, shown = null, born = performance.now(), dragX = null;
  const target = () => RM ? 0 : Math.PI * 2 / 5;
  $('#left').onclick = () => nudge -= Math.PI / 2; $('#right').onclick = () => nudge += Math.PI / 2;
  const h = $('#handle');
  h.addEventListener('pointerdown', e => { dragX = e.clientX; h.setPointerCapture(e.pointerId); });
  h.addEventListener('pointermove', e => { if (dragX == null) return; const dx = e.clientX - dragX; dragX = e.clientX; spin += dx * .012; speed = dx * .012 * 60; });
  h.addEventListener('pointerup', () => dragX = null); h.addEventListener('pointercancel', () => dragX = null);
  h.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') nudge -= Math.PI / 2; if (e.key === 'ArrowRight') nudge += Math.PI / 2; });
  const ease3 = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  let sOff = 0;
  /* phone: sections 2-4 put the text at the top, so the pack goes in the middle of the empty space under it, as big as
     that space allows; if the text fills the section, it sits beside the heading instead (under the ribbon, not on it).
     Measured once per screen size (and again once the web fonts have loaded) */
  let pm = null, pmKey = '';
  addEventListener('resize', () => pm = null); document.fonts?.ready.then(() => pm = null); setTimeout(() => pm = null, 1200);
  function phonePoses(secs, vh) {
    const key = innerWidth + 'x' + vh; if (pm && pmKey === key) return pm;
    pm = POSE_M.map((base, i) => {
      if (!i) return base;
      const sec = secs[i], c = sec?.querySelector('.pcopy'); if (!c) return base;
      /* keep clear of the white wave / ribbon at the foot of the section and the basket tag */
      const H = Math.min(sec.offsetHeight, vh) - 96, below = c.offsetTop + c.offsetHeight + 18, free = H - below;
      if (free > vh * .22) { const h = Math.min(vh * .38, free * .86); return [.5, (below + free / 2) / vh, h / vh, base[3] * .4, base[4] * .4]; }
      const h2 = c.querySelector('h2'), cy = c.offsetTop + h2.offsetTop + h2.offsetHeight / 2;
      return [.77, Math.max(cy, 150) / vh, Math.min(.22, h2.offsetHeight * 1.5 / vh), base[3], base[4]];
    });
    pmKey = key; return pm;
  }
  function frame(now, dt) {
    const { vw, vh } = view(), d = dt / 1000, y = scrollY_();
    const secs = [...app.querySelectorAll('.ps')], tops = secs.map(s => s.offsetTop), P = PHONE() ? phonePoses(secs, vh) : POSE;
    let i = 0; while (i < 2 && y >= tops[i + 1]) i++;
    const u = clamp((y - tops[i]) / (tops[i + 1] - tops[i])), k = ease3(clamp((u - .04) / .68));
    const T = P[i].map((v, n) => lerp(v, P[i + 1][n], k));
    if (y > tops[3]) T[1] -= (y - tops[3]) / vh;
    shown = shown ? shown.map((v, n) => lerp(v, T[n], 1 - Math.exp(-d * 7.5))) : T.slice();
    // in the nutrition section stop spinning and show the back
    const atBack = i === 1 ? k : i === 2 ? 1 - k : 0;
    speed = lerp(speed, target() * (1 - atBack), 1 - Math.exp(-d * 2.2));
    if (dragX == null) spin += speed * d;
    const n = nudge * (1 - Math.exp(-d * 6)); spin += n; nudge -= n;
    if (atBack > .02 && dragX == null) { const goal = Math.round((spin - Math.PI) / (2 * Math.PI)) * 2 * Math.PI + Math.PI; spin = lerp(spin, goal, 1 - Math.exp(-d * 4 * atBack)); }
    const intro = RM ? 1 : clamp((now - born - 200) / 800), rise = 1 - Math.pow(1 - intro, 3);
    pack.place({ x: shown[0] * vw, y: (shown[1] + (1 - rise) * .95) * vh, h: shown[2] * vh, rz: shown[3], rx: shown[4], ry: spin * 180 / Math.PI, op: 1, shadow: 1 });
    if (!RM) { sOff = (sOff - dt * .07) % 1200; $('#rbT2')?.setAttribute('startOffset', sOff); }
  }
  // opening sequence for the UI
  if (!RM) app.querySelectorAll('.vhead,.buy,.prop,.turn,.ring,.handle').forEach((el, i) => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 350 + i * 60, easing: 'ease-out', fill: 'backwards' }));
  return { frame, destroy() { pack.dispose(); removeEventListener('resize', fitV); } };
}
