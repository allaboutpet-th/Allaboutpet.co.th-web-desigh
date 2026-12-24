/* ---------- รายงาน → สำรองรายงานร้าน: every report, all dates, onto this device AND into a private Drive folder.
   Drive is the owner's own Apps Script (integrations/google-drive/Backup.gs); its URL and code are typed here once and
   kept on this device only. Nothing is deleted. ---------- */
import { download } from './xlsx.js';
import { esc, toast } from './main.js';

const URL_K = 'aap-drive-url', CODE_K = 'aap-drive-code', LAST_K = 'aap-drive-last';
const get = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const set = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const okUrl = u => /^https:\/\/script\.google\.com\/(a\/[^/]+\/)?macros\/s\/[\w-]+\/exec$/.test(u);
const WHY = { unauthorized: 'รหัสไม่ตรงกับใน Apps Script', not_configured: 'ยังไม่ได้ตั้ง BACKUP_CODE ใน Apps Script', drive_write_failed: 'เขียนลง Drive ไม่ได้', busy: 'Drive กำลังยุ่ง ลองใหม่อีกครั้ง' };

/* a month without a confirmed copy in Drive */
export const backupDue = () => Date.now() - (+get(LAST_K) || 0) > 30 * 864e5;

const base64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = no; r.readAsDataURL(blob); });
async function toDrive(blob, name) {
  let out;
  /* text/plain keeps this a "simple" request: Apps Script cannot answer a CORS preflight */
  try { out = await (await fetch(get(URL_K), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ code: get(CODE_K), name, content: await base64(blob) }), signal: AbortSignal.timeout(90000) })).json(); }
  catch { throw new Error('ติดต่อ Google Drive ไม่ได้ ตรวจอินเทอร์เน็ต หรือการตั้งค่า Deploy (Who has access: Anyone)'); }
  if (!out?.ok) throw new Error(WHY[out?.error] || 'Drive ไม่รับไฟล์');
}

/* opts: { make: async () => Blob, done: msg => … } */
export function paintReportBackup(root, o) {
  if (!root) return;
  const ready = okUrl(get(URL_K)) && !!get(CODE_K), last = +get(LAST_K) || 0;
  root.innerHTML = `<header class="acard__hd"><div><h2>สำรองรายงานร้าน</h2><p>ทุกชีต ทุกวันที่ · ลงเครื่องนี้และ Google Drive · ไม่ลบข้อมูล</p></div></header>
    <p class="${backupDue() ? 'pya__why' : 'rep__pv'}">${last ? `สำรองขึ้น Drive ล่าสุด ${new Date(last).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })}${backupDue() ? ' · เกิน 30 วันแล้ว' : ''}` : 'ยังไม่เคยสำรองขึ้น Drive จากเครื่องนี้'}</p>
    <button type="button" class="abtn y big" id="bkGo">สำรองตอนนี้</button>
    <p id="bkSt" role="status"></p>
    <details ${ready ? '' : 'open'}><summary>ตั้งค่า Google Drive (ครั้งเดียว)</summary>
      <form class="pya__pin" id="bkSet"><input id="bkU" type="url" placeholder="URL ที่ลงท้าย /exec" aria-label="URL ของ Apps Script" value="${esc(get(URL_K))}"><input id="bkK" type="password" autocomplete="off" placeholder="${get(CODE_K) ? 'รหัสถูกบันทึกแล้ว (เว้นว่างถ้าไม่เปลี่ยน)' : 'BACKUP_CODE'}" aria-label="รหัสสำรอง"><button class="abtn">บันทึก</button></form></details>`;
  const say = t => { root.querySelector('#bkSt').textContent = t; };
  root.querySelector('#bkSet').onsubmit = e => {
    e.preventDefault();
    const u = root.querySelector('#bkU').value.trim(), k = root.querySelector('#bkK').value;
    if (!okUrl(u)) return toast('URL ต้องเป็นของ script.google.com และลงท้าย /exec');
    set(URL_K, u); if (k) set(CODE_K, k); paintReportBackup(root, o); toast('บันทึกแล้ว');
  };
  root.querySelector('#bkGo').onclick = async e => {
    const b = e.currentTarget; b.disabled = true; say('กำลังรวมรายงาน…');
    try {
      const blob = await o.make(), name = `ALLABOUTPET-backup-${new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 19).replace('T', '_').replace(/:/g, '-')}.xlsx`;
      download(blob, name);
      if (!(okUrl(get(URL_K)) && get(CODE_K))) { say('ดาวน์โหลดลงเครื่องแล้ว แต่ยังไม่ได้ส่งขึ้น Drive: ตั้งค่า Google Drive ด้านล่างก่อน'); return; }
      say('ดาวน์โหลดลงเครื่องแล้ว กำลังส่งขึ้น Drive…');
      await toDrive(blob, name);
      set(LAST_K, Date.now()); paintReportBackup(root, o); root.querySelector('#bkSt').textContent = `✓ สำเร็จ: ${name} อยู่ใน Drive แล้ว`;
      o.done(`สำรองรายงานขึ้น Drive: ${name}`);
    } catch (er) { say('ยังไม่ขึ้น Drive: ' + er.message); }
    finally { b.disabled = false; }
  };
}
