/* Excel report for one completed wheel spin at any branch. The workbook contains
   the sale and result fields only, so customer names and phone numbers stay
   out of the shared reporting folder. */
import { timingSafeEqual } from 'node:crypto';
import { xlsx } from '../v5/js/xlsx.js';

const endpoint = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/;
const bangkok = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
});

export const branchNames = { ekkamai: 'เอกมัย', chula: 'จุฬา', ramintra: 'รามอินทรา', fashion: 'แฟชั่นไอส์แลนด์' };

export function reportSettings(branch, authorization, env = process.env) {
  const { SPIN_DRIVE_REPORT_URL: url, SPIN_DRIVE_REPORT_SECRET: secret, SPIN_SHARED_KEY: key, SPIN_SHARED_OPEN: openFlag } = env;
  if (!Object.hasOwn(branchNames, branch) || (!url && !secret)) return null;
  const open = openFlag === '1' && !key; // no unlock code at the desk (see api/spin-shared.js)
  if (!endpoint.test(url || '') || !secret || secret.length < 32 || (!open && (!key || key.length < 24))) {
    return { status: 503, error: 'ยังตั้งค่าการส่ง Excel เข้า Google Drive ไม่ครบ' };
  }
  if (open) return { url, secret };
  const expected = Buffer.from('Bearer ' + key);
  const actual = Buffer.from(typeof authorization === 'string' ? authorization : '');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return { status: 403, error: 'กรุณาปลดล็อกข้อมูลกลางก่อนส่ง Excel เข้า Google Drive' };
  }
  return { url, secret };
}

export async function saveDriveReport({ url, secret }, record, test) {
  const parts = Object.fromEntries(bangkok.formatToParts(record.at).map(p => [p.type, p.value]));
  const date = parts.year + '-' + parts.month + '-' + parts.day;
  const time = parts.hour + ':' + parts.minute + ':' + parts.second;
  const name = 'วงล้อ_' + date + '_' + time.replaceAll(':', '-') + '_' + branchNames[record.b] + '_' +
    (test ? 'ทดลอง' : 'จริง') + '_' + record.id + '.xlsx';
  const text = value => typeof value === 'string' ? value.slice(0, 120) : '';
  const count = value => typeof value === 'number' && Number.isFinite(value) ? value : '';
  const workbook = xlsx([{
    name: 'ผลหมุน', head: ['วันเวลา', 'สาขา', 'ประเภท', 'รหัสรายการ', 'ใบเสร็จ', 'ยอดซื้อ', 'แต้ม', 'ของรางวัล', 'สถานะ', 'พนักงาน'],
    cols: [23, 23, 12, 26, 20, 14, 12, 24, 19, 22],
    rows: [[date + ' ' + time, branchNames[record.b], test ? 'ทดลอง' : 'จริง', record.id,
      text(record.bill), count(record.amount), count(record.pts), text(record.itemName),
      record.st === 'pts-ok' ? 'ยืนยันสแกนแล้ว' : 'รับของแล้ว', text(record.staff)]]
  }]);
  const response = await fetch(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(14000),
    body: JSON.stringify({ secret, name, year: parts.year, month: parts.month,
      content: Buffer.from(await workbook.arrayBuffer()).toString('base64') })
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.ok || !/^[\w-]{10,}$/.test(result.fileId || '')) {
    throw new Error('Google Drive did not confirm the Excel upload');
  }
  return 'https://drive.google.com/file/d/' + result.fileId + '/view';
}
