/* ---------- promotions: the picture board from the back office, then every code, filterable by brand (samples). */
import { BRANDS, byId, baht, ALL } from './data.js';
import { fetchBoard, boardImg } from './board.js';
import { esc, toast } from './main.js';
import { PROMOS, shown, condText } from './codes.js';
import { sfx } from './sfx.js';

export { PROMOS };
const promosOf = b => shown(b);

export function copyCode(code) {
  sfx('copy'); const ok = () => toast(`คัดลอกโค้ด ${code} แล้ว ใช้ตอนชำระเงินได้เลย`);
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(code).then(ok, () => toast(`โค้ดคือ ${code}`)); else toast(`โค้ดคือ ${code}`);
}
export const ALLB = { id: 'all', name: 'ทุกแบรนด์', th: 'ใช้ได้ทั้งร้าน', color: '#F1CD7E' };
export const coupon = (p, prev) => { const br = p.b === 'all' ? ALLB : BRANDS.find(b => b.id === p.b) || ALLB, c = condText(p), pid = p.pid && byId(p.pid) ? p.pid : ''; return `<article class="cp" style="--bc:${br.color}">
  <div class="cp__stub"><span class="cp__off disp">${esc(p.off)}</span><span class="cp__br">${esc(br.name)}</span></div>
  <div class="cp__body"><p class="cp__tag">${esc(p.tag)}</p><h3 class="cp__h">${esc(p.th)}</h3><p class="cp__p">${esc(p.body)}</p>
    <p class="cp__until">${esc(p.until)}${c ? ' · ' + esc(c) : ''}</p>
    <div class="cp__row"><button type="button" class="cp__code" ${prev ? 'tabindex="-1"' : `data-copy="${esc(p.code)}"`} aria-label="คัดลอกโค้ด ${esc(p.code)}"><span>${esc(p.code)}</span><b>คัดลอก</b></button><a class="cp__go" href="${pid ? '#p-' + pid : '#shop'}"${prev ? ' tabindex="-1"' : ''}>${pid ? 'ดูสินค้า' : 'ไปช้อป'} →</a></div></div>
  ${pid && byId(pid).pack?.photo ? `<img class="cp__img" src="${esc(byId(pid).pack.photo)}" alt="" loading="lazy">` : ''}</article>`; };

export function mountPromos(app) {
  app.innerHTML = `<section class="pbd" aria-labelledby="pbdH">
    <header class="pbd__hd"><p class="pbd__k">PROMOTIONS</p><h1 class="disp" id="pbdH">โปรโมชั่น</h1><p>แตะรูปเพื่อดูใหญ่</p></header>
    <div id="pbdList"><p class="pbd__msg">กำลังโหลดรูปโปรโมชั่น…</p></div>
  </section>
  <section class="plist" id="plist" aria-labelledby="plistH">
    <div class="plist__head"><h2 id="plistH">โค้ดส่วนลด <span>${shown().length} โค้ด</span></h2>
      <div class="plist__chips" role="group" aria-label="กรองตามแบรนด์"><button type="button" data-lb="" aria-pressed="true">ทุกแบรนด์</button>${BRANDS.filter(b => promosOf(b.id).length).map(b => `<button type="button" data-lb="${b.id}" aria-pressed="false">${b.name}</button>`).join('')}</div></div>
    <ul class="vch" id="vch"></ul>
    <p class="plist__note">โปรโมชันและโค้ดในหน้านี้เป็นข้อมูลตัวอย่าง</p>
  </section>`;
  const $ = s => app.querySelector(s);

  /* ---------- the board: pictures uploaded in the back office ---------- */
  let alive = true, zoom = null;
  const close = () => { zoom?.remove(); zoom = null; removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  function open(it, from) {
    close(); sfx('open');
    zoom = document.createElement('div'); zoom.className = 'pbz'; zoom.setAttribute('role', 'dialog'); zoom.setAttribute('aria-modal', 'true'); zoom.setAttribute('aria-label', it.title || 'รูปโปรโมชั่น');
    zoom.innerHTML = `<button type="button" class="pbz__x">ปิด ✕</button><img src="${esc(boardImg(it))}" alt="${esc(it.title || 'รูปโปรโมชั่น')}">`;
    zoom.onclick = () => { close(); from.focus(); };
    document.body.append(zoom); addEventListener('keydown', onKey); zoom.querySelector('button').focus();
  }
  async function loadBoard() {
    let items;
    try { items = await fetchBoard(); }
    catch { if (alive) { $('#pbdList').innerHTML = '<p class="pbd__msg">โหลดรูปไม่สำเร็จ <button type="button" class="pbd__again">ลองอีกครั้ง</button></p>'; $('.pbd__again').onclick = loadBoard; } return; }
    if (!alive) return;
    $('#pbdList').innerHTML = items.length ? `<ul class="pbd__l">${items.map((it, i) => `<li><button type="button" data-i="${i}"><img src="${esc(boardImg(it))}" alt="${esc(it.title || 'รูปโปรโมชั่น')}"${i > 2 ? ' loading="lazy"' : ''}>${it.title ? `<span>${esc(it.title)}</span>` : ''}</button></li>`).join('')}</ul>`
      : '<p class="pbd__msg">ตอนนี้ยังไม่มีรูปโปรโมชั่น ดูโค้ดส่วนลดด้านล่างได้เลย</p>';
    app.querySelectorAll('.pbd__l [data-i]').forEach(b => b.onclick = () => open(items[+b.dataset.i], b));
  }
  loadBoard();

  /* ---------- the codes ---------- */
  let lb = '';
  /* one small ticket per code, so the whole list fits on about one screen */
  const ticket = p => { const br = BRANDS.find(b => b.id === p.b) || ALLB, c = condText(p), pid = p.pid && byId(p.pid) ? p.pid : ''; return `<li style="--bc:${br.color}">
    <div class="vch__off"><b class="disp">${esc(p.off)}</b><small>${esc(br.name)}</small></div>
    <div class="vch__t"><h3>${esc(p.th)}</h3><p>${esc(p.until)}${c ? ' · ' + esc(c) : ''}</p><p><code>${esc(p.code)}</code><a href="${pid ? '#p-' + pid : '#shop'}">${pid ? 'ดูสินค้า' : 'ไปช้อป'} →</a></p></div>
    <button type="button" data-copy="${esc(p.code)}" aria-label="คัดลอกโค้ด ${esc(p.code)}">คัดลอก</button></li>`; };
  function drawList() {
    $('#vch').innerHTML = (lb ? promosOf(lb) : [...shown('all'), ...BRANDS.flatMap(b => promosOf(b.id))]).map(ticket).join('');
    app.querySelectorAll('[data-lb]').forEach(x => x.setAttribute('aria-pressed', x.dataset.lb === lb));
  }
  drawList();
  app.addEventListener('click', e => {
    const c = e.target.closest('[data-copy]'); if (c) { copyCode(c.dataset.copy); c.classList.add('done'); setTimeout(() => c.classList.remove('done'), 1200); return; }
    const l = e.target.closest('[data-lb]'); if (l) { lb = l.dataset.lb; drawList(); }
  });
  return { destroy() { alive = false; close(); } };
}
