import { timingSafeEqual } from 'node:crypto';

const repo = 'kn24482438-gif/aap-spin-backups';
const centralBranch = 'shared/fashion-stock';
const branchId = 'fashion';
const contents = 'https://api.github.com/repos/' + repo + '/contents/';
const statePath = 'shared/fashion-stock.json';
const keyPattern = /^[a-z0-9_-]{1,64}$/i;
const knownBranches = new Set(['chula', 'ekkamai', 'ramintra', 'fashion']);
const recentLimit = 300;
let archiveCache;

function send(res, status, value) {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(status).json(value);
}

function authorized(req, key) {
  const header = req.headers.authorization;
  if (!key || typeof header !== 'string' || !header.startsWith('Bearer ')) return false;
  const supplied = Buffer.from(header.slice(7));
  const expected = Buffer.from(key);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

const validKey = value => typeof value === 'string' && keyPattern.test(value);
function summary(record) {
  if (!record || !validKey(record.id) || !knownBranches.has(record.b) ||
      !Number.isSafeInteger(record.at) || record.at < 0 ||
      !['done', 'pts-ok'].includes(record.st)) return null;
  const short = (value, limit) => typeof value === 'string' ? value.slice(0, limit) : '';
  return {
    id: record.id, b: record.b, at: record.at, st: record.st,
    src: record.src === 'web' ? 'web' : 'desk',
    bill: short(record.bill, 40),
    amount: Number.isFinite(record.amount) && record.amount >= 0 ? record.amount : null,
    pts: Number.isInteger(record.pts) && record.pts > 0 && record.pts <= 3 ? record.pts : null,
    slot: short(record.slot, 20), item: validKey(record.item) ? record.item : null,
    itemName: short(record.itemName, 100),
    staff: record.src !== 'web' ? short(record.staff || record.okBy || record.givenBy, 60) : '',
    qrViews: Number.isInteger(record.qrViews) && record.qrViews >= 0 ? record.qrViews : 0
  };
}

async function readJsonFile(path, headers, signal) {
  const response = await fetch(path, { headers, signal, cache: 'no-store' });
  if (!response.ok) throw new Error('GitHub read ' + response.status);
  const file = await response.json();
  return { sha: file.sha, data: JSON.parse(Buffer.from(file.content, 'base64').toString('utf8')) };
}

async function archiveHistory(headers, signal) {
  if (archiveCache?.until > Date.now()) return archiveCache.records;
  const response = await fetch('https://api.github.com/repos/' + repo + '/git/trees/main?recursive=1', { headers, signal });
  if (!response.ok) throw new Error('GitHub tree ' + response.status);
  const { tree, truncated } = await response.json();
  if (truncated || !Array.isArray(tree)) throw new Error('GitHub tree incomplete');
  const paths = tree.filter(entry => /^spin\/\d{4}-\d{2}-\d{2}\/(?:chula|ekkamai|ramintra|fashion)\/[\w-]+\.json$/.test(entry.path))
    .map(entry => entry.path).sort().reverse();
  const files = [...knownBranches].flatMap(branch => paths.filter(path => path.split('/')[2] === branch).slice(0, 2));
  const snapshots = await Promise.all(files.map(path => readJsonFile(contents + path, headers, signal)));
  const records = snapshots.flatMap(({ data }) => Array.isArray(data.records)
    ? data.records.map(summary).filter(Boolean) : []);
  archiveCache = { until: Date.now() + 20000, records };
  return records;
}

function view(state, archive = [], archiveAvailable = true) {
  const records = new Map();
  for (const record of [...archive].reverse().concat(state.records)) {
    const entry = summary(record);
    if (entry) records.set(entry.id, entry);
  }
  return {
    enabled: true, items: state.items, archiveAvailable,
    records: [...records.values()].sort((a, b) => b.at - a.at).slice(0, recentLimit)
  };
}

export default async function handler(req, res) {
  const { SPIN_SHARED_KEY: key, SPIN_SHARED_READ_KEY: readKey, SPIN_BACKUP_REPO: configuredRepo, SPIN_BACKUP_TOKEN: token, SPIN_SHARED_OPEN: openFlag } = process.env;
  // SPIN_SHARED_OPEN=1 (and no SPIN_SHARED_KEY): no unlock code at the desk; anyone who reaches this API may read and write
  const open = openFlag === '1' && !key;
  if (!key && !open) {
    return req.method === 'GET' ? send(res, 200, { enabled: false }) : send(res, 503, { error: 'ยังไม่ได้เปิดสต็อกกลาง' });
  }
  if ((!open && key.length < 24) || configuredRepo !== repo || !token) {
    return send(res, 503, { enabled: true, error: 'ตั้งค่าข้อมูลกลางไม่ครบ' });
  }
  const canWrite = open || authorized(req, key);
  const canRead = canWrite || (readKey?.length >= 24 && authorized(req, readKey));
  if (!canRead) return send(res, 401, { enabled: true, error: 'กรุณาปลดล็อกข้อมูลกลาง' });
  if (req.method === 'POST' && !canWrite) return send(res, 403, { error: 'รหัสนี้เปิดดูได้อย่างเดียว' });
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return send(res, 405, { error: 'คำขอไม่ถูกต้อง' });
  }

  const record = req.method === 'POST' ? summary(req.body?.record) : null;
  if (req.method === 'POST' && (!record || record.b !== branchId ||
      (record.st === 'done' && !record.item) || (record.st === 'pts-ok' && !record.pts))) {
    return send(res, 400, { error: 'ข้อมูลผลหมุนแฟชั่นไอส์แลนด์ไม่ครบ' });
  }
  const headers = { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' };
  const signal = AbortSignal.timeout(18000);
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data: state, sha } = await readJsonFile(contents + statePath + '?ref=' + encodeURIComponent(centralBranch), headers, signal);
      if (state?.v !== 1 || !Array.isArray(state.items) || !Array.isArray(state.records) ||
          !state.applied || typeof state.applied !== 'object' || Array.isArray(state.applied)) {
        return send(res, 502, { error: 'ข้อมูลกลางอยู่ในรูปแบบที่อ่านไม่ได้' });
      }
      if (req.method === 'GET') {
        try { return send(res, 200, { ...view(state, await archiveHistory(headers, signal)), canWrite, open }); }
        catch { return send(res, 200, { ...view(state, archiveCache?.records || [], false), canWrite, open }); }
      }
      const operation = record.st === 'done' ? 'gift:' + record.item : 'points:' + record.pts;
      if (Object.hasOwn(state.applied, record.id)) {
        if (state.applied[record.id] !== operation) return send(res, 409, { error: 'รายการนี้บันทึกผลอื่นไว้แล้ว' });
        return send(res, 200, { ok: true, items: state.items, duplicate: true });
      }
      if (state.records.some(old => old.id === record.id)) {
        return send(res, 200, { ok: true, items: state.items, duplicate: true });
      }

      if (record.st === 'done') {
        const item = state.items.find(prize => prize.id === record.item);
        if (!item || item.archived || item.active === false || !Number.isInteger(item.remaining) || item.remaining <= 0) {
          return send(res, 409, { code: 'sold_out', items: state.items, error: 'ของรางวัลหมดแล้ว กรุณาเลือกใหม่' });
        }
        item.remaining--;
        record.itemName = item.name;
      }
      state.records = [...state.records, record].sort((a, b) => b.at - a.at).slice(0, recentLimit);
      state.applied = { ...state.applied, [record.id]: operation };
      const update = await fetch(contents + statePath, {
        method: 'PUT', headers, signal,
        body: JSON.stringify({
          branch: centralBranch, sha, message: 'Update Fashion Island wheel history and stock',
          content: Buffer.from(JSON.stringify(state, null, 2) + '\n').toString('base64')
        })
      });
      if (update.ok) return send(res, 200, { ok: true, items: state.items });
      if (update.status !== 409) return send(res, 502, { error: 'บันทึกข้อมูลกลางไม่สำเร็จ' });
    }
    return send(res, 503, { error: 'มีการอัปเดตพร้อมกัน กรุณาส่งรายการเดิมอีกครั้ง' });
  } catch {
    return send(res, 502, { error: 'ติดต่อที่เก็บข้อมูลกลางไม่ได้ กรุณาลองอีกครั้ง' });
  }
}
