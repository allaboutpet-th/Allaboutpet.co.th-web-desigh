/* ---------- back office → ออเดอร์ LINE → ออเดอร์สำรอง: opened with the STAFF_CODE set in Cloudflare ---------- */
import { esc, toast } from './main.js';
import { FALLBACK } from './spinConfig.js';
import { backupApi } from './backup.js';

const KEY = 'aap-backup-code';
const TH = { 'awaiting-payment': 'รอชำระ', cod: 'เก็บเงินปลายทาง', paid: 'ชำระแล้ว', shipped: 'ส่งแล้ว', done: 'เสร็จ', cancelled: 'ยกเลิก', moved: 'ย้ายเข้าระบบหลักแล้ว' };
const when = t => new Date(t).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const saved = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
/* the login screen offers the store code once per device, so staff never meet a second prompt afterwards */
export const storeCode = () => (FALLBACK ? saved() : '');
export const needsStoreCode = () => !!FALLBACK && !saved();
export const keepStoreCode = v => { if (!v) return; try { localStorage.setItem(KEY, v); } catch {} at = 0; err = ''; };
let rows = null, err = '', at = 0, redraw = () => {}; // redraw: the newest section, the page repaints often

export function paintBackup(root) {
  if (!root || !FALLBACK) return;
  const code = saved();
  const draw = () => {
    if (!root.isConnected) return;
    const open = (rows || []).filter(r => !['done', 'cancelled', 'moved'].includes(r.status)).length;
    root.innerHTML = `<section class="pya__pr"><h2>ออเดอร์สำรอง (Cloudflare)${open ? ` · ค้าง ${open}` : ''}</h2>
      <p>ออเดอร์ที่เข้ามาตอนระบบหลักใช้ไม่ได้ เลขขึ้นต้น CF- ตรวจสลิปในแชท LINE เอง</p>
      ${err ? `<p class="pya__why" role="alert">${esc(err)}</p>` : ''}
      ${!code ? `<form class="pya__pin" id="bkF"><input id="bkC" type="password" autocomplete="off" aria-label="รหัสออเดอร์สำรอง" placeholder="รหัสออเดอร์สำรอง" required><button class="abtn y">เปิดดู</button></form>`
        : !rows ? (err ? '<button type="button" class="abtn" id="bkOut">ใส่รหัสใหม่</button>' : '<p>กำลังโหลด…</p>')
        : `${rows.length ? `<ul class="pya__list">${rows.map(r => `<li class="pya__o"><div class="pya__h"><b class="disp">${esc(r.no)}</b><span class="pya__st">${esc(TH[r.status] || r.status)}</span><span class="pya__t">${when(r.at)}</span><b class="pya__tot">฿${Number(r.total).toLocaleString('th-TH')}</b></div>
            <p><b>${esc(r.name)}</b> · ${esc(r.phone)} · ${r.how === 'pick' ? 'รับที่สาขา ' + esc(r.store) : 'ส่ง ' + esc(r.addr + ' ' + r.zip)}</p>
            <p class="pya__it">${r.items.map(i => `${esc(i.name)} ${esc(i.label)} ×${i.q}`).join(' · ')}</p>
            <label>สถานะ <select data-no="${esc(r.no)}">${Object.entries(TH).map(([k, l]) => `<option value="${k}"${k === r.status ? ' selected' : ''}>${l}</option>`).join('')}</select></label></li>`).join('')}</ul>`
          : '<p class="pya__empty">ไม่มีออเดอร์สำรอง</p>'}<button type="button" class="abtn" id="bkOut">ออกจากรหัสนี้</button>`}</section>`;
    const f = root.querySelector('#bkF'); if (f) f.onsubmit = e => { e.preventDefault(); try { localStorage.setItem(KEY, root.querySelector('#bkC').value); } catch {} err = ''; at = 0; paintBackup(root); };
    const out = root.querySelector('#bkOut'); if (out) out.onclick = () => { try { localStorage.removeItem(KEY); } catch {} rows = null; err = ''; paintBackup(root); };
    root.querySelectorAll('[data-no]').forEach(s => s.onchange = async () => {
      try { await backupApi('/staff/status', { code, body: { no: s.dataset.no, status: s.value } }); rows.find(r => r.no === s.dataset.no).status = s.value; toast('บันทึกแล้ว'); draw(); }
      catch (e) { toast(e.message); }
    });
  };
  redraw = draw;
  draw();
  if (code && Date.now() - at > 14000) {
    at = Date.now();
    backupApi('/staff/orders', { code }).then(d => { rows = d.rows; err = ''; }, e => { err = e.message; if (e.status === 401) rows = null; }).then(() => redraw());
  }
}
