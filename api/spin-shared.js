import { timingSafeEqual } from 'node:crypto';
import { isTest } from '../v5/js/spinBackupFormat.js';

const repo = 'kn24482438-gif/aap-spin-backups';
const centralBranch = 'shared/fashion-stock'; // the git branch that holds every branch's central stock file
const contents = 'https://api.github.com/repos/' + repo + '/contents/';
// Fashion Island kept its original file; a branch joins once its file exists (POST { init } from that branch's main desk)
const statePath = branch => branch === 'fashion' ? 'shared/fashion-stock.json' : 'shared/' + branch + '-stock.json';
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

async function readJsonFile(path, headers, signal, missingOk = false) {
  const response = await fetch(path, { headers, signal, cache: 'no-store' });
  if (missingOk && response.status === 404) return { sha: null, data: null };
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

const validState = state => state?.v === 1 && Array.isArray(state.items) && Array.isArray(state.records) &&
  state.applied && typeof state.applied === 'object' && !Array.isArray(state.applied);
const count = v => Number.isSafeInteger(v) && v >= 0 && v <= 9999;
/* the prize list a branch's main desk sends once to start its central stock */
function cleanItems(items) {
  if (!Array.isArray(items) || !items.length || items.length > 60) return null;
  const out = [];
  for (const i of items) {
    if (!i || !validKey(i.id) || typeof i.name !== 'string' || !i.name.trim() || i.name.length > 80 ||
        typeof i.tier !== 'string' || !/^[a-z0-9_-]{1,20}$/i.test(i.tier) || !count(i.remaining)) return null;
    out.push({ id: i.id, name: i.name.trim(), emoji: typeof i.emoji === 'string' ? i.emoji.slice(0, 8) : '', tier: i.tier,
      remaining: i.remaining, original: count(i.original) ? i.original : i.remaining, ...(i.active === false && { active: false }), ...(i.archived === true && { archived: true }) });
  }
  return new Set(out.map(i => i.id)).size === out.length ? out : null;
}
async function readAll(headers, signal) {
  const files = await Promise.all([...knownBranches].map(async b =>
    [b, await readJsonFile(contents + statePath(b) + '?ref=' + encodeURIComponent(centralBranch), headers, signal, true)]));
  return Object.fromEntries(files);
}

/* GET ?recount=1: stock worked out from every real backup file each branch has sent: what the branch started with, less
   the gifts real customers took. Names are read here only to leave trial runs out; none are sent back. */
async function recount(headers, signal) {
  const response = await fetch('https://api.github.com/repos/' + repo + '/git/trees/main?recursive=1', { headers, signal });
  if (!response.ok) throw new Error('GitHub tree ' + response.status);
  const { tree, truncated } = await response.json();
  if (truncated || !Array.isArray(tree)) throw new Error('GitHub tree incomplete');
  const paths = tree.map(e => e.path).filter(p => /^spin\/\d{4}-\d{2}-\d{2}\/(?:chula|ekkamai|ramintra|fashion)\/[\w-]+\.json$/.test(p)).sort();
  const files = [];
  for (let i = 0; i < paths.length; i += 12) files.push(...await Promise.all(paths.slice(i, i + 12).map(async p =>
    ({ b: p.split('/')[2], data: (await readJsonFile(contents + p, headers, signal)).data }))));
  const central = await readAll(headers, signal);
  const all = new Map(), trial = new Set(), newest = {};
  for (const { b, data } of files) { // oldest first, so the newest file of a branch wins
    newest[b] = data.branches?.[b]?.items || newest[b];
    for (const r of data.records || []) { if (!r?.id) continue; all.set(r.id, r); if (isTest(r)) trial.add(r.id); }
  }
  for (const state of Object.values(central)) for (const r of state.data?.records || []) if (!all.has(r.id)) all.set(r.id, r);
  const real = [...all.values()].filter(r => !trial.has(r.id) && !isTest(r)).map(summary).filter(Boolean);
  const stock = Object.fromEntries([...knownBranches].map(b => {
    const items = cleanItems(central[b].data?.items || newest[b]);
    return [b, items && items.map(i => ({ ...i, remaining: Math.max(0, i.original - real.filter(r => r.b === b && r.st === 'done' && r.item === i.id).length) }))];
  }));
  return { enabled: true, stock, records: real.sort((a, b) => b.at - a.at).slice(0, recentLimit), files: paths.length, trials: trial.size };
}
let recountCache;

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

  // the central stock now lives in the Cloudflare Worker (cloudflare/worker.js); this stays readable so it can be copied once
  if (req.method === 'POST') return send(res, 409, { error: 'สต็อกกลางย้ายที่แล้ว กรุณารีเฟรชหน้านี้' });
  const init = req.method === 'POST' && req.body?.init ? req.body.init : null;
  const record = req.method === 'POST' && !init ? summary(req.body?.record) : null;
  if (req.method === 'POST' && !init && (!record ||
      (record.st === 'done' && !record.item) || (record.st === 'pts-ok' && !record.pts))) {
    return send(res, 400, { error: 'ข้อมูลผลหมุนไม่ครบ' });
  }
  const headers = { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' };
  const signal = AbortSignal.timeout(18000);
  try {
    if (req.method === 'GET' && req.query?.recount) {
      if (!(recountCache?.until > Date.now())) recountCache = { until: Date.now() + 60000, value: await recount(headers, signal) };
      return send(res, 200, recountCache.value);
    }
    if (req.method === 'GET') {
      const all = await readAll(headers, signal);
      if (Object.values(all).some(f => f.data && !validState(f.data))) return send(res, 502, { error: 'ข้อมูลกลางอยู่ในรูปแบบที่อ่านไม่ได้' });
      const stock = Object.fromEntries(Object.entries(all).map(([b, f]) => [b, f.data ? f.data.items : null]));
      const merged = { records: Object.values(all).flatMap(f => f.data ? f.data.records : []) };
      const extra = { items: stock.fashion || [], stock, canWrite, open };
      try { return send(res, 200, { ...view(merged, await archiveHistory(headers, signal)), ...extra }); }
      catch { return send(res, 200, { ...view(merged, archiveCache?.records || [], false), ...extra }); }
    }
    if (init) {
      const b = init.branch, items = cleanItems(init.items);
      if (!knownBranches.has(b) || !items) return send(res, 400, { error: 'รายการของรางวัลไม่ถูกต้อง' });
      const { data } = await readJsonFile(contents + statePath(b) + '?ref=' + encodeURIComponent(centralBranch), headers, signal, true);
      if (data) return send(res, 409, { error: 'สาขานี้มีสต็อกกลางแล้ว' });
      const created = await fetch(contents + statePath(b), { method: 'PUT', headers, signal, body: JSON.stringify({
        branch: centralBranch, message: 'Start central wheel stock for ' + b,
        content: Buffer.from(JSON.stringify({ v: 1, items, records: [], applied: {} }, null, 2) + '\n').toString('base64') }) });
      if (created.ok) return send(res, 200, { ok: true, items });
      return send(res, created.status === 422 || created.status === 409 ? 409 : 502, { error: created.status === 422 || created.status === 409 ? 'สาขานี้มีสต็อกกลางแล้ว' : 'ตั้งสต็อกกลางไม่สำเร็จ' });
    }
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data: state, sha } = await readJsonFile(contents + statePath(record.b) + '?ref=' + encodeURIComponent(centralBranch), headers, signal, true);
      if (!state) return send(res, 409, { code: 'no_stock', error: 'สาขานี้ยังไม่ได้ตั้งสต็อกกลาง' });
      if (!validState(state)) return send(res, 502, { error: 'ข้อมูลกลางอยู่ในรูปแบบที่อ่านไม่ได้' });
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
      const update = await fetch(contents + statePath(record.b), {
        method: 'PUT', headers, signal,
        body: JSON.stringify({
          branch: centralBranch, sha, message: 'Update ' + record.b + ' wheel history and stock',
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
