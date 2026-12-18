/* POST /api/spin-backup — the 12.12 desk's emergency-mode backup (SPIN_OFFLINE), sent to a PRIVATE GitHub repository so the
   owner sees every branch's file in one place. Needs two Vercel Environment Variables (nothing works without them):
     SPIN_BACKUP_REPO   owner/name of a private repository, e.g. tgnntg-ctrl/aap-spin-backups (never this public site repo)
     SPIN_BACKUP_TOKEN  a fine-grained GitHub token with "Contents: Read and write" on that one repository only
   Real files live under spin/, test files under spin-test/. Body: { branch, staff, recordId, mode, data }. */
import { createHash, randomBytes } from 'node:crypto';
import { backupJson } from '../v5/js/spinBackupFormat.js';
import { reportSettings, saveDriveReport } from '../lib/spinDriveReport.js';

const env = k => process.env[k] || '';
const MAX = 2_000_000; // bytes of JSON

function originOk(req) {
  const o = String(req.headers.origin || ''), host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  const extra = env('MEMBER_ORIGINS').split(',').map(v => v.trim()).filter(Boolean);
  return !!o && (extra.includes(o) || o === `https://${host}`);
}
const send = (res, status, obj) => { res.statusCode = status; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(obj)); };

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  let s = ''; for await (const c of req) { s += c; if (s.length > MAX) throw new Error('big'); }
  return JSON.parse(s || '{}');
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
  if (!originOk(req)) return send(res, 403, { error: 'คำขอไม่ถูกต้อง' });
  const repo = env('SPIN_BACKUP_REPO'), token = env('SPIN_BACKUP_TOKEN');
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !token) return send(res, 503, { error: 'ยังไม่ได้ตั้งที่เก็บไฟล์สำรอง' });
  let b; try { b = await readBody(req); } catch { return send(res, 400, { error: 'ไฟล์ใหญ่เกินหรืออ่านไม่ได้' }); }
  const d = b?.data;
  if (!d || d.v !== 1 || !d.branches || typeof d.branches !== 'object' || !Array.isArray(d.records)) return send(res, 400, { error: 'ข้อมูลไม่ใช่ไฟล์วงล้อ' });
  const test = b.mode === 'test';
  if ((b.mode && !['test', 'real'].includes(b.mode)) || (!test && (d.mode === 'test' || d.records.some(r => r?.real === false && r?.src === 'test')))) {
    return send(res, 400, { error: 'ประเภทไฟล์สำรองไม่ถูกต้อง' });
  }
  const branch = String(b.branch || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 30) || 'unknown';
  const staff = String(b.staff || '').replace(/[\r\n]/g, ' ').slice(0, 60);
  const record = b.recordId == null ? null : d.records.find(r => r?.id === b.recordId);
  if (b.recordId != null && (!record || !/^[a-z0-9-]{1,40}$/.test(record.id) || record.b !== branch ||
    !['pts-ok', 'done'].includes(record.st) || !Number.isSafeInteger(record.at) || record.at < 0 || record.at > Date.now() + 3600e3)) {
    return send(res, 400, { error: 'รายการนี้ยังไม่พร้อมสำรอง' });
  }
  if (test && (!record || d.records.length !== 1 || record.real !== false || record.src !== 'test' ||
      record.acct || record.name || Object.keys(d.customers || {}).length || !d.branches[branch] ||
      Object.keys(d.branches).length !== 1)) {
    return send(res, 400, { error: 'ไฟล์ทดลองต้องมีเฉพาะสต็อกสำเนาและรายการทดลอง' });
  }
  const drive = record ? reportSettings(branch, req.headers.authorization) : null;
  if (drive?.error) return send(res, drive.status, { error: drive.error });
  const finish = async (path) => {
    if (!drive) return send(res, 200, { ok: true, path });
    try {
      const reportUrl = await saveDriveReport(drive, record, test);
      return send(res, 200, { ok: true, path, reportUrl });
    } catch {
      return send(res, 502, { error: 'ยังไม่ได้รับการยืนยันจาก Google Drive กรุณาลองส่งรายการเดิมอีกครั้ง' });
    }
  };
  const legacy = JSON.stringify(d, null, 1);
  const json = backupJson(d, record, test);
  if (Buffer.byteLength(json) > MAX) return send(res, 400, { error: 'ไฟล์ใหญ่เกิน' });
  const now = new Date((record?.at ?? Date.now()) + 7 * 3600e3).toISOString(); // Bangkok time
  const suffix = record ? record.id + '-' + createHash('sha256').update(test ? json : legacy).digest('hex').slice(0, 16) : randomBytes(3).toString('hex');
  const path = `${test ? 'spin-test' : 'spin'}/${now.slice(0, 10)}/${branch}/${now.slice(11, 19).replace(/:/g, '')}-${suffix}.json`;
  const url = `https://api.github.com/repos/${repo}/contents/${path}`;
  const headers = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'aap-spin-backup', 'Content-Type': 'application/json' };
  const signal = AbortSignal.timeout(15000);
  let r;
  try {
    r = await fetch(url, { method: 'PUT', signal, headers,
      body: JSON.stringify({ message: `${test ? 'ทดลองวงล้อ' : 'วงล้อ'} ${branch} ${now.slice(0, 16).replace('T', ' ')}${staff ? ' · ' + staff : ''} (${d.records.length} รายการ)`, content: Buffer.from(json).toString('base64') }) });
    // A retry after a lost response can encounter the file already written.
    if (record && [409, 422].includes(r.status)) {
      const existing = await fetch(url, { headers, signal });
      const blobSha = value => createHash('sha1').update(`blob ${Buffer.byteLength(value)}\0`).update(value).digest('hex');
      if (existing.ok) {
        const { sha } = await existing.json();
        if (sha === blobSha(json) || (!test && sha === blobSha(legacy))) return finish(path);
      }
    }
  } catch { return send(res, 502, { error: 'ส่งขึ้นระบบไม่ได้' }); }
  if (!r.ok) { console.error('spin-backup github', r.status, (await r.text().catch(() => '')).slice(0, 200)); return send(res, 502, { error: 'ส่งขึ้นระบบไม่ได้' }); }
  return finish(path);
}
