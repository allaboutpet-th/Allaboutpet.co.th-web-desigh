/* ---------- back office → ออเดอร์ LINE: orders paid through the LINE OA (Supabase shop_orders) ----------
   Staff unlock with their PIN (same as the 12.12 desk). The list refreshes every 15 s.
   Slips the system could not confirm wait in "รอตรวจสลิป": check the slip in LINE OA Manager, then "ยืนยันรับเงิน".
   Managers also publish prices here: checkout charges what shop_prices says, not what this browser shows. */
import { paintBackup } from './backupAdmin.js';
import { cloud, rpc, token, store } from './spinStore.js';
import { SUPABASE } from './spinConfig.js';
import { PRODUCTS, baht } from './data.js';
import { esc, toast } from './main.js';
import { STORES } from './stores.js';

const ST = {
  'awaiting-payment': ['รอโอน', '#FFE7A3'], 'slip-check': ['รอตรวจสลิป', '#FFB4A8'], cod: ['เก็บเงินปลายทาง', '#E3D0FF'],
  paid: ['ชำระแล้ว', '#B8F4C9'], shipped: ['ส่งแล้ว / พร้อมรับ', '#C4E1FF'], done: ['เสร็จ', '#EEEEEE'], cancelled: ['ยกเลิก', '#DDDDDD'],
};
const NEXT = { 'awaiting-payment': [['paid', 'ยืนยันรับเงิน']], 'slip-check': [['paid', 'ยืนยันรับเงิน']], cod: [['shipped', 'ส่งแล้ว']], paid: [['shipped', 'ส่งแล้ว / พร้อมรับ']], shipped: [['done', 'ปิดออเดอร์']] };
const when = t => new Date(t).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/* opts: { bar, q: open with this order searched for } */
export function mountPayAdmin(M, o) {
  let rows = null, err = '', f = o.q ? 'all' : 'open', q = o.q || '', timer = null, prices = null, busy = false;
  const open = r => ['awaiting-payment', 'slip-check', 'cod', 'paid'].includes(r.status);

  async function load() {
    if (!token()) return;
    try { rows = await rpc('shop_orders_list', { p_token: token().token, p_limit: 300 }); err = ''; }
    catch (e) { err = e.message; if (e.auth) rows = null; }
    if (M().querySelector('#payRoot')) draw();
  }
  async function loadPrices() {
    try { const r = await fetch(`${SUPABASE.url}/rest/v1/shop_prices?select=product_id,size,price,on_sale`, { headers: { apikey: SUPABASE.key } }); prices = r.ok ? await r.json() : []; }
    catch { prices = []; }
    if (M().querySelector('#payRoot')) draw();
  }
  // this browser's catalogue vs the prices checkout uses
  const diffs = () => {
    if (!prices) return null;
    const m = new Map(prices.map(p => [p.product_id + '|' + p.size, p])), out = [];
    PRODUCTS.forEach(p => p.sizes.forEach(([label, price], s) => { const c = m.get(p.id + '|' + s); if (!c || c.price !== price || !c.on_sale) out.push({ id: p.id, s, label, name: p.th, price, was: c?.price }); }));
    return out;
  };

  function list() {
    if (!rows) return '';
    const counts = Object.fromEntries(Object.keys(ST).map(k => [k, rows.filter(r => r.status === k).length]));
    const shown = rows.filter(r => (f === 'all' || (f === 'open' ? open(r) : r.status === f)) &&
      (!q || (r.no + ' ' + r.name + ' ' + r.phone).toLowerCase().includes(q.toLowerCase())));
    return `<div class="pya__chips" role="group" aria-label="กรองสถานะ">
        <button type="button" data-f="open" aria-pressed="${f === 'open'}">ต้องจัดการ <b>${rows.filter(open).length}</b></button>
        ${Object.entries(ST).map(([k, [th, c]]) => `<button type="button" data-f="${k}" aria-pressed="${f === k}" style="--c:${c}">${th} <b>${counts[k]}</b></button>`).join('')}
        <button type="button" data-f="all" aria-pressed="${f === 'all'}">ทั้งหมด <b>${rows.length}</b></button></div>
      <div class="ofil"><input type="search" id="payQ" placeholder="ค้นหาเลขออเดอร์ ชื่อ หรือเบอร์" value="${esc(q)}" aria-label="ค้นหาออเดอร์"><button type="button" class="abtn" id="payRe">รีเฟรช</button></div>
      ${shown.length ? `<ul class="pya__list">${shown.map(r => { const [th, c] = ST[r.status] || [r.status, '#eee'], s = STORES.find(x => x.id === r.store);
        return `<li class="pya__o"><div class="pya__h"><b class="disp">${esc(r.no)}</b><span class="pya__st" style="--c:${c}">${th}</span><span class="pya__t">${when(r.created_at)}</span><b class="pya__tot">${baht(r.total)}</b></div>
          <p><b>${esc(r.name)}</b> · ${esc(r.phone)} · ${r.how === 'pick' ? 'รับที่' + esc(s?.th || r.store) : 'ส่ง ' + esc(r.addr + ' ' + r.zip)}</p>
          <p class="pya__it">${r.items.map(i => `${esc(i.name)} ${esc(i.label)} ×${i.q}`).join(' · ')}${r.ship ? ` · ค่าส่ง ${baht(r.ship)}` : ''}</p>
          ${r.status === 'slip-check' && r.note ? `<p class="pya__why">ระบบยืนยันไม่ได้: ${esc(r.note)} ตรวจสลิปในแชท LINE OA แล้วกดยืนยันรับเงิน</p>` : ''}
          ${r.status === 'awaiting-payment' && !r.linked ? '<p class="pya__why pya__why--soft">ลูกค้ายังไม่ได้ส่งเลขออเดอร์ในแชท LINE</p>' : ''}
          ${r.slip_ref ? `<p class="pya__ref">เลขอ้างอิงสลิป ${esc(r.slip_ref)}${r.paid_at ? ' · ' + when(r.paid_at) : ''}</p>` : ''}
          <div class="pya__act">${(NEXT[r.status] || []).map(([to, l]) => `<button type="button" class="abtn ${to === 'paid' ? 'y' : ''}" data-set="${esc(r.no)}" data-to="${to}">${l}</button>`).join('')}
            ${!['done', 'cancelled'].includes(r.status) ? `<button type="button" class="abtn" data-set="${esc(r.no)}" data-to="cancelled">ยกเลิก</button>` : ''}</div></li>`; }).join('')}</ul>`
        : '<p class="pya__empty">ไม่มีออเดอร์ในกลุ่มนี้</p>'}`;
  }
  function priceBox() {
    const d = diffs(), mgr = token()?.role === 'manager';
    if (!d) return '<section class="pya__pr"><h2>ราคาที่ใช้คิดเงิน</h2><p>กำลังโหลด…</p></section>';
    return `<section class="pya__pr"><h2>ราคาที่ใช้คิดเงิน</h2>
      ${d.length ? `<p>ราคาในแคตตาล็อกของเครื่องนี้ต่างจากราคาที่ระบบใช้คิดเงิน <b>${d.length} รายการ</b> ลูกค้าจะถูกคิดตามราคาในระบบจนกว่าจะกดอัปเดต</p>
        <ul class="pya__dl">${d.slice(0, 12).map(x => `<li>${esc(x.name)} ${esc(x.label)}: ${x.was ? `<s>${baht(x.was)}</s> → ` : 'ใหม่ '}<b>${baht(x.price)}</b></li>`).join('')}${d.length > 12 ? `<li>และอีก ${d.length - 12} รายการ</li>` : ''}</ul>
        ${mgr ? `<button type="button" class="abtn y" id="payPub" ${busy ? 'disabled' : ''}>อัปเดตราคาขึ้นระบบชำระเงิน</button>` : '<p class="pya__why pya__why--soft">ต้องใช้ PIN ผู้จัดการเพื่ออัปเดตราคา</p>'}`
        : '<p>✓ ราคาในแคตตาล็อกตรงกับราคาที่ระบบใช้คิดเงินแล้ว</p>'}</section>`;
  }

  function draw() {
    const head = o.bar('ออเดอร์ LINE');
    if (!cloud) { M().innerHTML = head + '<div id="payRoot"><p class="pya__empty">ยังไม่ได้เชื่อม Supabase (ใส่ key ใน js/spinConfig.js) ออเดอร์ที่ชำระผ่าน LINE จะแสดงที่นี่</p></div>'; return; }
    if (!token()) {
      M().innerHTML = head + `<div id="payRoot"><form class="pya__pin" id="payPin"><p>ใส่ PIN พนักงานเพื่อดูออเดอร์ที่ชำระผ่าน LINE</p>
        <input id="payPinI" type="password" inputmode="numeric" autocomplete="off" aria-label="PIN พนักงาน" placeholder="PIN"><button class="abtn y">ปลดล็อก</button><p class="adg__err" id="payPinE" role="alert"></p></form></div><div id="bkRoot"></div>`;
      paintBackup(M().querySelector('#bkRoot'));
      M().querySelector('#payPin').onsubmit = async e => { e.preventDefault(); const v = M().querySelector('#payPinI').value.trim(); if (!v) return;
        try { await store.login(v); toast('ปลดล็อกแล้ว'); rows = null; draw(); load(); loadPrices(); } catch (er) { M().querySelector('#payPinE').textContent = er.message; } };
      return;
    }
    M().innerHTML = head + `<div id="payRoot">${err ? `<p class="pya__why" role="alert">${esc(err)}</p>` : ''}${rows ? list() : '<p class="pya__empty">กำลังโหลดออเดอร์…</p>'}${priceBox()}</div><div id="bkRoot"></div>`;
    paintBackup(M().querySelector('#bkRoot'));
    const $ = s => M().querySelector(s);
    M().querySelectorAll('[data-f]').forEach(b => b.onclick = () => { f = b.dataset.f; draw(); });
    const qi = $('#payQ'); if (qi) qi.oninput = () => { q = qi.value; const p = qi.selectionStart; draw(); const n = $('#payQ'); n.focus(); n.setSelectionRange(p, p); };
    const re = $('#payRe'); if (re) re.onclick = () => { load(); loadPrices(); };
    M().querySelectorAll('[data-set]').forEach(b => b.onclick = async () => {
      const no = b.dataset.set, to = b.dataset.to;
      if (to === 'cancelled' && !confirm(`ยกเลิกออเดอร์ ${no} ?`)) return;
      if (to === 'paid' && !confirm(`ยืนยันว่าได้รับเงินออเดอร์ ${no} แล้ว (ตรวจสลิปแล้ว) ?`)) return;
      b.disabled = true;
      try { await rpc('shop_order_set', { p_token: token().token, p_no: no, p_status: to, p_note: null }); toast(`${no}: ${ST[to][0]}`); await load(); }
      catch (e) { toast(e.message); b.disabled = false; }
    });
    const pub = $('#payPub'); if (pub) pub.onclick = async () => {
      const d = diffs(); if (!d?.length || !confirm(`อัปเดตราคา ${d.length} รายการ ลูกค้าที่สั่งหลังจากนี้จะถูกคิดตามราคาใหม่`)) return;
      busy = true; draw();
      try { await rpc('shop_set_prices', { p_token: token().token, p_rows: d.map(x => ({ id: x.id, s: x.s, price: x.price, label: x.label, name: x.name, on: true })) }); toast('อัปเดตราคาแล้ว'); }
      catch (e) { toast(e.message); }
      busy = false; await loadPrices();
    };
  }

  draw(); load(); if (cloud) loadPrices();
  timer = setInterval(() => { if (!document.hidden && M().querySelector('#payRoot')) load(); else if (!M().querySelector('#payRoot')) clearInterval(timer); }, 15000);
}
