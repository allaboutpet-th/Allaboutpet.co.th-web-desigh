/* ---------- promo board: the pictures staff upload for the #promos page ----------
   Stored by the Cloudflare Worker (cloudflare/worker.js, table "board"), so every visitor sees the same board while
   Supabase is over quota. Reading is public; changing it needs the store code (the same one as the backup orders). */
import { FALLBACK } from './spinConfig.js';
import { backupApi } from './backup.js';
import { storeCode, keepStoreCode } from './backupAdmin.js';
import { esc, toast } from './main.js';

export const BOARD_MAX = 24;
export const boardImg = it => `${FALLBACK}/board/img?id=${encodeURIComponent(it.id)}&v=${it.at}`;
export const fetchBoard = async () => (FALLBACK ? (await backupApi('/board')).items : []);

/* a poster stays readable when zoomed, and small enough to store */
const shrink = file => new Promise((ok, no) => { const u = URL.createObjectURL(file), im = new Image();
  im.onload = () => { URL.revokeObjectURL(u); let max = 1600, q = .86, out;
    do { const r = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * r); c.height = Math.round(im.height * r);
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
      out = c.toDataURL('image/webp', q); if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/jpeg', q);
      if (q > .55) q -= .08; else max *= .85; } while (out.length > 750000 && max > 500);
    ok(out); };
  im.onerror = () => { URL.revokeObjectURL(u); no(); }; im.src = u; });

/* back office → โปรโมชั่น: add, rename, reorder, remove. root is redrawn often by the page around it, so state lives here */
let items = null, err = '', busy = '', at = 0, live = null;
export function paintBoard(root, canEdit) {
  if (!root || !FALLBACK) return;
  live = { root, canEdit };
  draw();
  if (Date.now() - at > 15000) load();
}
async function load() {
  at = Date.now();
  try { items = await fetchBoard(); err = ''; } catch (e) { err = e.message; }
  draw();
}
async function send(body, done) {
  try { await backupApi('/staff/board', { code: storeCode(), body }); err = ''; if (done) toast(done); }
  catch (e) { if (e.status === 401) { try { localStorage.removeItem('aap-backup-code'); } catch {} } err = e.message; toast(e.message); }
  await load();
}
function draw() {
  const { root, canEdit } = live || {}; if (!root?.isConnected) return;
  const code = storeCode(), list = items || [], ed = canEdit && code;
  root.innerHTML = `<section class="bd">
    <header class="bd__hd"><h2>รูปบนหน้าโปรโมชั่น <span>${list.length}/${BOARD_MAX}</span></h2><a class="abtn" href="#promos" target="_blank" rel="noopener">ดูหน้าเว็บ ↗</a></header>
    ${err ? `<p class="bd__err" role="alert">${esc(err)}</p>` : ''}
    ${canEdit && !code ? `<form class="bd__pin" data-pin><label>ใส่รหัสร้านครั้งเดียวเพื่อเพิ่มรูป<input type="password" autocomplete="off" required></label><button class="abtn y">ตกลง</button></form>` : ''}
    ${ed && list.length < BOARD_MAX ? `<label class="bd__add"><input type="file" accept="image/*" multiple data-add ${busy ? 'disabled' : ''} hidden><b>${busy || '+ เพิ่มรูปโปรโมชั่น'}</b><small>รูปใหม่ขึ้นบนสุดของหน้า เลือกได้หลายรูป</small></label>` : ''}
    ${!items ? (err ? '' : '<p>กำลังโหลด…</p>') : list.length ? `<ol class="bd__l">${list.map((it, i) => `<li data-id="${esc(it.id)}"><img src="${esc(boardImg(it))}" alt="" loading="lazy">
      ${ed ? `<input data-title value="${esc(it.title)}" maxlength="80" placeholder="ชื่อโปร (ไม่ใส่ก็ได้)" aria-label="ชื่อโปร">
      <div class="bd__a"><button type="button" class="abtn" data-mv="-1" ${i ? '' : 'disabled'} aria-label="เลื่อนขึ้น">← ก่อน</button><button type="button" class="abtn" data-mv="1" ${i < list.length - 1 ? '' : 'disabled'} aria-label="เลื่อนลง">หลัง →</button><button type="button" class="abtn bd__del" data-del>ลบ</button></div>` : `<b>${esc(it.title)}</b>`}</li>`).join('')}</ol>` : '<p class="bd__none">ยังไม่มีรูป</p>'}
  </section>`;
  const $ = s => root.querySelector(s);
  if ($('[data-pin]')) $('[data-pin]').onsubmit = e => { e.preventDefault(); keepStoreCode(e.target.querySelector('input').value); draw(); };
  if ($('[data-add]')) $('[data-add]').onchange = async e => {
    const files = [...e.target.files].slice(0, BOARD_MAX - list.length);
    for (const [k, f] of files.entries()) {
      busy = `กำลังอัปโหลด ${k + 1}/${files.length}…`; draw();
      let img; try { img = await shrink(f); } catch { toast(`เปิดรูป ${f.name} ไม่ได้ ใช้ไฟล์ JPG หรือ PNG`); continue; }
      await send({ add: { img } });
      if (err) break;
    }
    busy = ''; draw();
  };
  root.querySelectorAll('[data-title]').forEach(x => x.onchange = () => send({ title: { id: x.closest('li').dataset.id, title: x.value } }, 'บันทึกชื่อแล้ว'));
  root.querySelectorAll('[data-mv]').forEach(b => b.onclick = () => { const ids = list.map(i => i.id), i = ids.indexOf(b.closest('li').dataset.id), j = i + +b.dataset.mv; [ids[i], ids[j]] = [ids[j], ids[i]]; send({ order: ids }); });
  root.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { if (confirm('ลบรูปนี้ออกจากหน้าโปรโมชั่น?')) send({ del: b.closest('li').dataset.id }, 'ลบรูปแล้ว'); });
}
