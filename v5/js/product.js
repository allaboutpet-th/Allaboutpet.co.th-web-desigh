import { byId, PRODUCTS, baht, bitURL, PET, KIND, brandOf, FOOD } from './data.js';
import { thumb } from './gl.js';
import { addToCart, esc, TOUCH, clamp } from './main.js';
import { card, bindAdd } from './shop.js';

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
  /* flat pictures, like any shop: the product photo when there is one, otherwise a still of its pack */
  const ph = p.pack?.shape === 'photo' && p.pack.photo;
  const shots = [ph || thumb(id, false, true), ph ? p.pack.back : thumb(id, true, true)].filter(Boolean);
  app.innerHTML = `<div class="pg pd">
  <section class="pd__top" aria-label="${esc(p.th)}">
    <div class="pd__pic"><div class="pd__zoom" id="zoom"><img id="pic" src="${esc(shots[0])}" alt="${esc(p.th)} ด้านหน้า"></div>
      <p class="pd__hint">${TOUCH ? 'แตะรูปเพื่อซูม ลากเพื่อเลื่อนดู' : 'เอาเมาส์จ่อที่รูปเพื่อซูม'}</p>
      ${shots.length > 1 ? `<div class="pd__sides" role="group" aria-label="ด้านของสินค้า">${['ด้านหน้า', 'ด้านหลัง'].map((t, i) => `<button type="button" data-side="${i}" aria-pressed="${!i}"><img src="${esc(shots[i])}" alt="">${t}</button>`).join('')}</div>` : ''}</div>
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
  </section>
  <section class="pd__info">
    <div class="pd__box"><h2>${food ? "What's inside" : 'Made for'}</h2><p>${esc(p.blurb || 'รายละเอียดเพิ่มเติมเร็วๆ นี้')}</p>${p.ing ? `<p>${esc(p.ing)}</p>` : ''}
      <div class="chiprow">${p.bits.map(k => `<span><img src="${bitURL(k)}" alt="">${({ drum: 'ไก่', fish: 'ปลา', pumpkin: 'ฟักทอง', potato: 'มันหวาน', pea: 'ถั่วลันเตา', leaf: 'ผักและสาหร่าย', berry: 'เบอร์รี่', kibble: 'เม็ดอบช้า', bone: 'เคี้ยวเพลิน' })[k]}</span>`).join('')}</div></div>
    <div class="pd__box"><h2>Read the back</h2>
      <table class="ntable"><tbody>${!food ? info.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('') : ''}${!food ? '' : Object.entries(nut).map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}${food ? `<tr><td>พลังงาน</td><td>${p.kcal ? p.kcal.toLocaleString() + ' kcal/kg' : '—'}</td></tr>` : ''}</tbody></table></div>
    <div class="pd__box">${!food ? `<h2>Pick<br>a size</h2><p>ใช้ตามวิธีบนฉลาก หากพบความผิดปกติให้หยุดใช้และปรึกษาสัตวแพทย์</p>
      <div class="feed">${p.sizes.map(z => `<div><small>${esc(z[0])}</small><b>${baht(z[1])}</b><small>ราคาปลีก</small></div>`).join('')}</div>` : `<h2>How much<br>a day</h2><p>ปริมาณโดยประมาณต่อวันสำหรับ${PET[p.pet]}โตเต็มวัย กิจกรรมปกติ${p.kind === 'treat' ? ' (ขนมไม่ควรเกิน 10% ของพลังงานต่อวัน)' : ''}</p>
      <div class="feed">${kg.map(w => `<div><small>${w} กก.</small><b>${p.kind === 'dry' ? grams(w) + 'g' : p.kind === 'wet' ? Math.max(1, Math.round(grams(w) * 3.9 / .9 / 70)) + ' ซอง' : Math.round(grams(w) * .1) + 'g'}</b><small>ต่อวัน</small></div>`).join('')}</div>
      `}<button class="btn" id="add2" type="button" style="margin-top:22px">${food ? 'ใส่ตะกร้าอีกถุง' : 'ใส่ตะกร้าอีกชิ้น'}</button></div>
  </section></div>
  <section class="related"><div class="sechead"><h2 style="font-size:clamp(48px,7vw,110px)">YOU MAY<br>ALSO LIKE</h2><p>${food ? `สูตรอื่นสำหรับ${PET[p.pet]} สลับให้น้องไม่เบื่อ` : `สินค้าอื่นจาก ${brandOf(p).name} และ${KIND[p.kind]}`}</p></div><div class="pgrid">${rel.map(card).join('')}</div></section>`;
  const $ = s => app.querySelector(s);
  let size = 0, qty = 1;
  const upd = () => { $('#price').textContent = baht(p.sizes[size][1]); $('#qty').textContent = qty; $('#add').textContent = p.hidden ? 'ปิดการขายชั่วคราว' : `ใส่ตะกร้า ${baht(p.sizes[size][1] * qty)}`; };
  app.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { size = +b.dataset.s; app.querySelectorAll('[data-s]').forEach(x => x.setAttribute('aria-pressed', x === b)); upd(); });
  $('#minus').onclick = () => { qty = Math.max(1, qty - 1); upd(); }; $('#plus').onclick = () => { qty = Math.min(20, qty + 1); upd(); };
  $('#add').onclick = e => addToCart(id, size, qty, e.currentTarget);
  $('#buyNow').onclick = () => { if (p.hidden) return; addToCart(id, size, qty); location.hash = 'checkout'; }; $('#add2').onclick = e => addToCart(id, size, 1, e.currentTarget);
  /* taken off sale in the back office: the page still opens (old links, order history) but cannot be bought */
  if (p.hidden) { $('#add').disabled = $('#add2').disabled = $('#buyNow').disabled = true; $('.buy .note').textContent = 'สินค้านี้ปิดการขายชั่วคราว ดูสินค้าอื่นได้ในร้านค้า'; }
  bindAdd($('.related')); upd();

  app.querySelectorAll('[data-side]').forEach(b => b.onclick = () => { const i = +b.dataset.side; $('#pic').src = shots[i]; $('#zoom').classList.remove('on'); $('#zoom').style.touchAction = ''; $('#pic').alt = p.th + (i ? ' ด้านหลัง' : ' ด้านหน้า'); app.querySelectorAll('[data-side]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
  /* magnifier: the photo grows around the point under the mouse; on a phone a tap zooms and a drag looks around */
  const zoom = $('#zoom'), pic = $('#pic');
  const aim = e => { const r = zoom.getBoundingClientRect(); pic.style.transformOrigin = `${clamp((e.clientX - r.left) / r.width) * 100}% ${clamp((e.clientY - r.top) / r.height) * 100}%`; };
  /* the big file is fetched only when someone zooms, then stays in place */
  const sharpen = () => { const i = shots.indexOf(pic.getAttribute('src')), big = p.pack?.zoom?.[i]; if (i < 0 || !big) return; const im = new Image(); im.onload = () => { if (pic.getAttribute('src') === shots[i]) pic.src = big; }; im.src = big; };
  const zoomed = on => { zoom.classList.toggle('on', on); if (on) sharpen(); };
  let from = null;
  zoom.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { aim(e); zoomed(true); } else if (zoom.classList.contains('on')) aim(e); });
  zoom.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') zoomed(false); });
  zoom.addEventListener('pointerdown', e => from = [e.clientX, e.clientY]);
  zoom.addEventListener('pointerup', e => { if (e.pointerType === 'mouse' || !from || Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 8) return; aim(e); zoomed(!zoom.classList.contains('on')); zoom.style.touchAction = zoom.classList.contains('on') ? 'none' : ''; });
  return { destroy() {} };
}
