/* POST /api/spin-backup — the 12.12 desk's emergency-mode backup (SPIN_OFFLINE), sent to a PRIVATE GitHub repository so the
   owner sees every branch's file in one place. Needs two Vercel Environment Variables (nothing works without them):
     SPIN_BACKUP_REPO   owner/name of a private repository, e.g. tgnntg-ctrl/aap-spin-backups (never this public site repo)
     SPIN_BACKUP_TOKEN  a fine-grained GitHub token with "Contents: Read and write" on that one repository only
   Files never overwrite each other: spin/<date>/<branch>/<time>-<random>.json. Body: { branch, staff, data }. */
import { createHash, randomBytes } from 'node:crypto';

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
  const json = JSON.stringify(d, null, 1);
  if (Buffer.byteLength(json) > MAX) return send(res, 400, { error: 'ไฟล์ใหญ่เกิน' });
  const branch = String(b.branch || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 30) || 'unknown';
  const staff = String(b.staff || '').replace(/[\r\n]/g, ' ').slice(0, 60);
  const record = b.recordId == null ? null : d.records.find(r => r?.id === b.recordId);
  if (b.recordId != null && (!record || !/^[a-z0-9-]{1,40}$/.test(record.id) || record.b !== branch ||
    !['pts-ok', 'done'].includes(record.st) || !Number.isSafeInteger(record.at) || record.at < 0 || record.at > Date.now() + 3600e3)) {
    return send(res, 400, { error: 'รายการนี้ยังไม่พร้อมสำรอง' });
  }
  const now = new Date((record?.at ?? Date.now()) + 7 * 3600e3).toISOString(); // Bangkok time
  const suffix = record ? record.id + '-' + createHash('sha256').update(json).digest('hex').slice(0, 16) : randomBytes(3).toString('hex');
  const path = `spin/${now.slice(0, 10)}/${branch}/${now.slice(11, 19).replace(/:/g, '')}-${suffix}.json`;
  const url = `https://api.github.com/repos/${repo}/contents/${path}`;
  const headers = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'aap-spin-backup', 'Content-Type': 'application/json' };
  const signal = AbortSignal.timeout(15000);
  let r;
  try {
    r = await fetch(url, { method: 'PUT', signal, headers,
      body: JSON.stringify({ message: `วงล้อ ${branch} ${now.slice(0, 16).replace('T', ' ')}${staff ? ' · ' + staff : ''} (${d.records.length} รายการ)`, content: Buffer.from(json).toString('base64') }) });
    // A retry after a lost response can encounter the file already written.
    if (record && [409, 422].includes(r.status)) {
      const existing = await fetch(url, { headers, signal });
      const expected = createHash('sha1').update(`blob ${Buffer.byteLength(json)}\0`).update(json).digest('hex');
      if (existing.ok && (await existing.json()).sha === expected) return send(res, 200, { ok: true, path });
    }
  } catch { return send(res, 502, { error: 'ส่งขึ้นระบบไม่ได้' }); }
  if (!r.ok) { console.error('spin-backup github', r.status, (await r.text().catch(() => '')).slice(0, 200)); return send(res, 502, { error: 'ส่งขึ้นระบบไม่ได้' }); }
  return send(res, 200, { ok: true, path });
}
