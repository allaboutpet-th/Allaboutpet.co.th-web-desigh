/* ---------- the backup database is nearly full: a window nobody can skip saves every report onto this device AND into a
   private Drive folder (the owner's own Apps Script, integrations/google-drive/Backup.gs), and only then offers to remove
   finished orders. It never appears otherwise. ---------- */
import { download } from './xlsx.js';
import { esc, toast } from './main.js';
import { backupApi } from './backup.js';
import { storeCode } from './backupAdmin.js';

const URL_K = 'aap-drive-url', CODE_K = 'aap-drive-code';
const get = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const set = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const okUrl = u => /^https:\/\/script\.google\.com\/(a\/[^/]+\/)?macros\/s\/[\w-]+\/exec$/.test(u);
const WHY = { unauthorized: 'รหัสไม่ตรงกับใน Apps Script', not_configured: 'ยังไม่ได้ตั้ง BACKUP_CODE ใน Apps Script', drive_write_failed: 'เขียนลง Drive ไม่ได้', busy: 'Drive กำลังยุ่ง ลองใหม่อีกครั้ง' };

const base64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = no; r.readAsDataURL(blob); });
async function toDrive(blob, name) {
  let out;
  /* text/plain keeps this a "simple" request: Apps Script cannot answer a CORS preflight */
  try { out = await (await fetch(get(URL_K), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ code: get(CODE_K), name, content: await base64(blob) }), signal: AbortSignal.timeout(90000) })).json(); }
  catch { throw new Error('ติดต่อ Google Drive ไม่ได้ ตรวจอินเทอร์เน็ต หรือการตั้งค่า Deploy (Who has access: Anyone)'); }
  if (!out?.ok) throw new Error(WHY[out?.error] || 'Drive ไม่รับไฟล์');
}

/* opts: { make: async finishedOrders => Blob, done: msg => … } */
export async function checkCapacity(host, o) {
  const code = storeCode();
  if (!code || host.querySelector('.cap')) return;
  const c = await backupApi('/staff/capacity', { code }).catch(() => null);
  if (!c?.finished?.length || host.querySelector('.cap')) return;
  const el = document.createElement('div'); el.className = 'cap'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'capH');
  el.innerHTML = `<div class="cap__p"><h2 id="capH" class="disp">ฐานข้อมูลใกล้เต็ม</h2>
    <p>ใช้แล้ว <b>${Math.round(c.size / 1e6)} จาก ${c.limit / 1e6} MB</b> ต้องโหลดรายงานเก็บก่อน แล้วจึงลบออเดอร์ที่จบแล้ว</p>
    <button type="button" class="abtn y big" id="capSave">1. โหลดลงเครื่อง + ส่ง Google Drive</button>
    <button type="button" class="abtn red big" id="capDel" disabled>2. ลบออเดอร์ที่จบแล้ว ${c.finished.length} รายการ</button>
    <p id="capSt" role="status"></p>
    <form class="pya__pin" id="capSet" ${okUrl(get(URL_K)) && get(CODE_K) ? 'hidden' : ''}><p>ตั้งค่า Google Drive (ครั้งเดียว)</p><input id="capU" type="url" placeholder="URL ที่ลงท้าย /exec" aria-label="URL ของ Apps Script" value="${esc(get(URL_K))}"><input id="capK" type="password" autocomplete="off" placeholder="BACKUP_CODE" aria-label="รหัสสำรอง"><button class="abtn">บันทึก</button></form>
    <button type="button" class="ped__lnk" id="capLater" hidden>ทำภายหลัง (ส่ง Drive ไม่ได้)</button></div>`;
  host.appendChild(el);
  const $ = s => el.querySelector(s), say = t => { $('#capSt').textContent = t; };
  $('#capSave').focus();
  $('#capSet').onsubmit = e => {
    e.preventDefault();
    const u = $('#capU').value.trim(), k = $('#capK').value;
    if (!okUrl(u)) return toast('URL ต้องเป็นของ script.google.com และลงท้าย /exec');
    set(URL_K, u); if (k) set(CODE_K, k); toast('บันทึกแล้ว');
  };
  $('#capLater').onclick = () => el.remove();
  $('#capSave').onclick = async () => {
    $('#capSave').disabled = true; say('กำลังรวมรายงาน…');
    try {
      const blob = await o.make(c.finished), name = `ALLABOUTPET-backup-${new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 19).replace('T', '_').replace(/:/g, '-')}.xlsx`;
      download(blob, name);
      if (!(okUrl(get(URL_K)) && get(CODE_K))) throw new Error('ตั้งค่า Google Drive ด้านล่างก่อน');
      say('ดาวน์โหลดลงเครื่องแล้ว กำลังส่งขึ้น Drive…');
      await toDrive(blob, name);
      say(`✓ เก็บแล้วทั้งในเครื่องและ Drive: ${name}`); $('#capDel').disabled = false; $('#capSet').hidden = true;
      o.done(`สำรองรายงานขึ้น Drive: ${name}`);
    } catch (er) { say('ยังไม่ขึ้น Drive: ' + er.message); $('#capSet').hidden = false; $('#capLater').hidden = false; }
    $('#capSave').disabled = false;
  };
  $('#capDel').onclick = async () => {
    if (!confirm(`ลบออเดอร์ที่จบแล้ว ${c.finished.length} รายการออกจากฐานข้อมูลถาวร กู้คืนไม่ได้ (เปิดไฟล์ที่โหลดตรวจก่อน) ลบเลยไหม`)) return;
    $('#capDel').disabled = true;
    try { const r = await backupApi('/staff/purge', { code, body: { nos: c.finished.map(x => x.no) } }); el.remove(); o.done(`ลบออเดอร์ที่จบแล้ว ${r.removed} รายการหลังสำรอง`); }
    catch (er) { say(er.message); $('#capDel').disabled = false; }
  };
}
