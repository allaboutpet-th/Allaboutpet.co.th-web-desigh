/* aap-fallback: the backup used only while Supabase is over quota. D1 (binding DB) holds a copy of the public shop
   settings (refreshed by the cron) and takes orders in the meantime. Secret STAFF_CODE (8+ characters) opens the
   staff order list. Deploy notes: cloudflare/README.md */
const SB = 'https://raavloowfyaskgdtujki.supabase.co/rest/v1/';
const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJhYXZsb293Znlhc2tnZHR1amtpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTg1MDUxMzAsImV4cCI6MjExNDA4MTEzMH0.xBFooq3tdamEVjFa0p4C9ZWKvBTgQxMI6x7YvYuM0-0'; // public key, same as v5/js/spinConfig.js
const Q = {
  packs: 'shop_pack?select=product_id,pack,color',
  banners: 'shop_banner?select=*&order=slot,sort,id',
  hero: 'shop_hero?select=cfg&id=eq.1',
  events: 'shop_events?select=items&id=eq.1',
  prices: 'shop_prices?select=product_id,size,price,on_sale,label,name',
};
const SITES = ['https://allaboutpet.co.th', 'https://www.allaboutpet.co.th', 'https://awwwards-desigh.vercel.app'];
const STATUS = ['awaiting-payment', 'cod', 'paid', 'shipped', 'done', 'cancelled', 'moved'];
const HOUR = 36e5;
const LIMIT = 500e6; // D1 free plan, per database
const FINISHED = "status in ('done', 'cancelled', 'moved')";

class Bad extends Error { constructor(message, status = 400) { super(message); this.status = status; } }
const need = (ok, message, status) => { if (!ok) throw new Bad(message, status); };

export async function sync(env) {
  for (const [t, path] of Object.entries(Q)) {
    try {
      const r = await fetch(SB + path, { headers: { apikey: KEY } });
      if (!r.ok) continue; // over quota or down: keep the last good copy
      const rows = await r.json();
      if (!Array.isArray(rows) || (t === 'prices' && !rows.length)) continue;
      await env.DB.prepare('insert into snap (t, body, at) values (?1, ?2, ?3) on conflict (t) do update set body = ?2, at = ?3')
        .bind(t, JSON.stringify(rows), Date.now()).run();
    } catch { /* keep the last good copy */ }
  }
}
const snap = async (env, t) => (await env.DB.prepare('select body from snap where t = ?1').bind(t).first())?.body;

const view = o => ({ no: o.no, key: o.key, status: o.status, at: o.at, ...JSON.parse(o.data) });
const clean = (v, max) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, max);

/* the same rules as shop_order_create in supabase/migrations/…_line_pay.sql */
async function createOrder(env, body, ip) {
  const c = body?.contact || {}, items = body?.items, req = String(body?.req || '');
  need(/^[\w-]{16,64}$/.test(req), 'คำสั่งซื้อไม่ถูกต้อง');
  const again = await env.DB.prepare('select * from orders where req = ?1').bind(req).first();
  if (again) return { ...view(again), fb: true };
  need(Array.isArray(items) && items.length >= 1 && items.length <= 30, 'ตะกร้าว่าง หรือมีสินค้ามากเกินไป');
  const how = c.how, pay = c.pay || 'line', name = clean(c.name, 81), phone = String(c.phone || '').replace(/\D/g, ''),
    addr = clean(c.addr, 301), zip = clean(c.zip, 6), store = clean(c.store, 41);
  need(['home', 'pick'].includes(how) && ['line', 'cod'].includes(pay), 'เลือกวิธีรับของและวิธีชำระเงินใหม่');
  need(name.length >= 2 && name.length <= 80, 'กรอกชื่อผู้รับ');
  need(/^0[689]\d{8}$/.test(phone), 'เบอร์มือถือไม่ถูกต้อง');
  need(how !== 'home' || (addr.length >= 10 && addr.length <= 300 && /^\d{5}$/.test(zip)), 'กรอกที่อยู่และรหัสไปรษณีย์ให้ครบ');
  need(how !== 'pick' || /^[a-z0-9-]{2,40}$/.test(store), 'เลือกสาขาที่จะไปรับ');
  const prices = JSON.parse(await snap(env, 'prices') || '[]');
  need(prices.length, 'ระบบสำรองยังไม่พร้อม กรุณาสั่งทาง LINE ร้าน', 503);
  let sub = 0;
  const lines = items.map(i => {
    need(Number.isInteger(i?.q) && i.q >= 1 && i.q <= 50, 'จำนวนสินค้าไม่ถูกต้อง');
    const p = prices.find(x => x.product_id === i.id && x.size === i.s && x.on_sale);
    need(p, 'สินค้าบางรายการไม่มีขายแล้ว ลบออกจากตะกร้าแล้วลองใหม่');
    sub += p.price * i.q;
    return { id: p.product_id, s: p.size, q: i.q, name: p.name, label: p.label, price: p.price };
  });
  const now = Date.now();
  const busy = await env.DB.prepare('select count(case when phone = ?1 then 1 end) p, count(case when ip = ?2 then 1 end) i, count(*) n from orders where at > ?3')
    .bind(phone, ip, now - HOUR).first();
  need(busy.p < 5 && busy.i < 20 && busy.n < 100, 'มีออเดอร์จำนวนมาก กรุณารอสักครู่แล้วลองใหม่', 429);
  const ship = how === 'pick' || sub >= 990 ? 0 : 50;
  const data = { items: lines, sub, ship, total: sub + ship, pay, how, store: how === 'pick' ? store : '', name, phone,
    addr: how === 'home' ? addr : '', zip: how === 'home' ? zip : '', member: clean(c.member, 80) };
  const o = { key: crypto.randomUUID(), status: pay === 'cod' ? 'cod' : 'awaiting-payment', at: now, data: JSON.stringify(data) };
  for (let n = 0; n < 5; n++) {
    o.no = 'CF-' + String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, '0');
    const r = await env.DB.prepare('insert or ignore into orders (no, req, key, at, phone, ip, status, data) values (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)')
      .bind(o.no, req, o.key, now, phone, ip, o.status, o.data).run();
    if (r.meta.changes) return { ...view(o), fb: true };
    const same = await env.DB.prepare('select * from orders where req = ?1').bind(req).first();
    if (same) return { ...view(same), fb: true };
  }
  throw new Bad('สร้างเลขออเดอร์ไม่สำเร็จ ลองอีกครั้ง', 503);
}

const PARTS = ['members', 'passwords', 'social', 'line', 'points'];

/* one-off copy pushed by the database itself (pg_net), open only while IMPORT_HASH (sha-256 of a token the database made for itself) exists */
async function importCopy(env, request) {
  const sent = (request.headers.get('Authorization') || '').replace('Bearer ', '');
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sent)))].map(x => x.toString(16).padStart(2, '0')).join('');
  need(env.IMPORT_HASH && hash === env.IMPORT_HASH, 'not found', 404);
  const t = await request.text();
  need(t.length < 5e6, 'too big', 413);
  const b = JSON.parse(t);
  need(PARTS.every(k => Array.isArray(b?.[k])) && b.members.length, 'bad copy');
  for (const k of PARTS) await env.DB.prepare('insert into copy (t, body, at) values (?1, ?2, ?3) on conflict (t) do update set body = ?2, at = ?3').bind(k, JSON.stringify(b[k]), Date.now()).run();
  return { ok: true, members: b.members.length };
}

/* what the members page shows: never the password hashes or sign-in keys, which have no way out of here */
async function memberList(env) {
  const part = async k => await env.DB.prepare('select body, at from copy where t = ?1').bind(k).first();
  const m = await part('members');
  need(m, 'ยังไม่มีสำเนาสมาชิก', 404);
  const [line, points, pass] = await Promise.all(['line', 'points', 'passwords'].map(async k => JSON.parse((await part(k))?.body || '[]')));
  const all = JSON.parse(m.body), rows = all.filter(x => x.status !== 'archived').map(x => {
    const l = line.find(y => y.member_id === x.id), p = points.filter(y => y.member_id === x.id);
    return { name: x.name, username: x.username, phone: x.phone, email: x.email, channel: x.status === 'test' ? 'test' : x.channel,
      joined: x.joined_at, points: p.length ? p.reduce((a, y) => a + y.delta, 0) : x.base_points,
      line: !!l?.subject, card: l?.card_points ?? null, password: pass.some(y => y.member_id === x.id) };
  }).sort((a, b) => String(b.joined).localeCompare(String(a.joined)));
  const counts = Object.fromEntries(['form', 'google', 'line', 'other'].map(c => [c, all.filter(x => x.status === 'active' && x.channel === c).length]));
  for (const s of ['test', 'archived']) counts[s] = all.filter(x => x.status === s).length;
  return { at: m.at, counts, rows };
}

/* ---------- the 12.12 wheel's central stock ----------
   Same contract as the site's /api/spin-shared (which kept it in a private GitHub repo), here in D1 so desks can ask every
   few seconds. Open like before: no unlock code, prize stock and spin results only, never customer contacts.
   The first request fills every branch from the backup files the desks have sent (real customers only). Trial spins
   (body.record.test) never take a prize. */
const BRANCHES = ['chula', 'ekkamai', 'ramintra', 'fashion'];
const OLD_SPIN = 'https://awwwards-desigh.vercel.app/api/spin-shared?recount=1';
const id64 = v => typeof v === 'string' && /^[a-z0-9_-]{1,64}$/i.test(v);
const count = v => Number.isSafeInteger(v) && v >= 0 && v <= 9999;

function spinRecord(r) {
  if (!r || !id64(r.id) || !BRANCHES.includes(r.b) || !Number.isSafeInteger(r.at) || r.at < 0 || !['done', 'pts-ok'].includes(r.st)) return null;
  const s = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
  return { id: r.id, b: r.b, at: r.at, st: r.st, src: r.src === 'web' ? 'web' : 'desk', bill: s(r.bill, 40),
    amount: Number.isFinite(r.amount) && r.amount >= 0 ? r.amount : null, pts: Number.isInteger(r.pts) && r.pts > 0 && r.pts <= 3 ? r.pts : null,
    slot: s(r.slot, 64), item: id64(r.item) ? r.item : null, itemName: s(r.itemName, 80), staff: s(r.staff, 40), qrViews: count(r.qrViews) ? r.qrViews : 0 };
}
function spinItems(items) {
  if (!Array.isArray(items) || !items.length || items.length > 60) return null;
  const out = [];
  for (const i of items) {
    if (!i || !id64(i.id) || typeof i.name !== 'string' || !i.name.trim() || i.name.length > 80 || !/^[a-z0-9_-]{1,20}$/i.test(i.tier) || !count(i.remaining)) return null;
    out.push({ id: i.id, name: i.name.trim(), emoji: typeof i.emoji === 'string' ? i.emoji.slice(0, 8) : '', tier: i.tier,
      remaining: i.remaining, original: count(i.original) ? i.original : i.remaining, ...(i.active === false && { active: false }), ...(i.archived === true && { archived: true }) });
  }
  return new Set(out.map(i => i.id)).size === out.length ? out : null;
}
const operation = r => r.st === 'done' ? 'gift:' + r.item : 'points:' + r.pts;
const addBranch = (env, b, state) => env.DB.prepare('insert into spin (branch, body, ver) values (?1, ?2, 1) on conflict (branch) do nothing').bind(b, JSON.stringify(state)).run();

async function spinRows(env) {
  const read = async () => (await env.DB.prepare('select * from spin').all()).results;
  let rows = await read();
  if (rows.some(r => r.branch === '_seeded')) return rows;
  const res = await fetch(OLD_SPIN, { signal: AbortSignal.timeout(20000) }).catch(() => null);
  const old = res?.ok ? await res.json().catch(() => null) : null;
  need(old?.enabled && old.stock && Array.isArray(old.records), 'ย้ายสต็อกกลางยังไม่สำเร็จ ลองใหม่อีกครั้ง', 503);
  for (const b of BRANCHES) {
    if (!old.stock[b]) continue;
    const records = old.records.filter(r => r.b === b);
    await addBranch(env, b, { items: old.stock[b], records, applied: Object.fromEntries(records.map(r => [r.id, operation(r)])) });
  }
  await addBranch(env, '_seeded', {});
  return read();
}

async function spinView(env, known) {
  const rows = await spinRows(env), ver = rows.reduce((a, r) => a + r.ver, 0);
  if (String(ver) === known) return { same: true };
  const state = Object.fromEntries(rows.map(r => [r.branch, JSON.parse(r.body)]));
  const stock = Object.fromEntries(BRANCHES.map(b => [b, state[b]?.items || null]));
  const records = BRANCHES.flatMap(b => state[b]?.records || []).sort((a, b) => b.at - a.at).slice(0, 300);
  return { enabled: true, canWrite: true, open: true, archiveAvailable: true, ver, stock, items: stock.fashion || [], records };
}

/* [body, status] */
async function spinWrite(env, body) {
  await spinRows(env);
  if (body?.init) {
    const items = spinItems(body.init.items);
    need(BRANCHES.includes(body.init.branch) && items, 'รายการของรางวัลไม่ถูกต้อง');
    const r = await addBranch(env, body.init.branch, { items, records: [], applied: {} });
    return r.meta.changes ? [{ ok: true, items }] : [{ error: 'สาขานี้มีสต็อกกลางแล้ว' }, 409];
  }
  const rec = spinRecord(body?.record);
  need(rec && (rec.st === 'done' ? rec.item : rec.pts), 'ข้อมูลผลหมุนไม่ครบ');
  for (let attempt = 0; attempt < 5; attempt++) {
    const row = await env.DB.prepare('select * from spin where branch = ?1').bind(rec.b).first();
    if (!row) return [{ code: 'no_stock', error: 'สาขานี้ยังไม่ได้ตั้งสต็อกกลาง' }, 409];
    const state = JSON.parse(row.body);
    if (Object.hasOwn(state.applied, rec.id)) return state.applied[rec.id] === operation(rec) ? [{ ok: true, items: state.items, duplicate: true }] : [{ error: 'รายการนี้บันทึกผลอื่นไว้แล้ว' }, 409];
    if (body.record.test === true) return [{ ok: true, items: state.items, skipped: true }];
    if (rec.st === 'done') {
      const item = state.items.find(p => p.id === rec.item);
      if (!item || item.archived || item.active === false || !(item.remaining > 0)) return [{ code: 'sold_out', items: state.items, error: 'ของรางวัลหมดแล้ว กรุณาเลือกใหม่' }, 409];
      item.remaining--;
      rec.itemName = item.name;
    }
    state.records = [rec, ...state.records].sort((a, b) => b.at - a.at).slice(0, 300);
    state.applied[rec.id] = operation(rec);
    // only if nobody else wrote in between
    const r = await env.DB.prepare('update spin set body = ?2, ver = ver + 1 where branch = ?1 and ver = ?3').bind(rec.b, JSON.stringify(state), row.ver).run();
    if (r.meta.changes) return [{ ok: true, items: state.items }];
  }
  return [{ error: 'มีการอัปเดตพร้อมกัน กรุณาส่งรายการเดิมอีกครั้ง' }, 503];
}

async function staff(env, request, ip) {
  const code = env.STAFF_CODE;
  need(code && code.length >= 8, 'ยังไม่ได้ตั้ง STAFF_CODE ใน Cloudflare', 503);
  const since = Date.now() - 6e5;
  const fails = await env.DB.prepare('select count(*) n from fails where ip = ?1 and at > ?2').bind(ip, since).first();
  need(fails.n < 10, 'ใส่รหัสผิดหลายครั้ง รอ 10 นาที', 429);
  let given = ''; try { given = decodeURIComponent(request.headers.get('X-Staff-Code') || ''); } catch {}
  if (given !== code) {
    await env.DB.prepare('insert into fails (ip, at) values (?1, ?2)').bind(ip, Date.now()).run();
    throw new Bad('รหัสไม่ถูกต้อง', 401);
  }
}

/* ---------- promo board: pictures for the site's #promos page (public to read, store code to change) ---------- */
const BOARD_MAX = 24;
let boardReady = false;
async function board(env) {
  if (!boardReady) await env.DB.prepare('create table if not exists board (id text primary key, img text not null, title text not null, sort integer not null, at integer not null)').run();
  boardReady = true;
  return env.DB;
}
async function boardImg(env, id) {
  const row = await (await board(env)).prepare('select img from board where id = ?1').bind(id).first();
  const m = /^data:(image\/(?:webp|jpeg));base64,(.+)$/.exec(row?.img || '');
  if (!m) return new Response('not found', { status: 404 });
  return new Response(Uint8Array.from(atob(m[2]), c => c.charCodeAt(0)), { headers: { 'Content-Type': m[1], 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' } });
}
async function boardWrite(env, b) {
  const db = await board(env), title = v => String(v ?? '').trim().slice(0, 80);
  if (b?.add) {
    const img = String(b.add.img || '');
    need(img.length <= 800000 && /^data:image\/(webp|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(img), 'ไฟล์รูปไม่ถูกต้องหรือใหญ่เกินไป');
    const { n, top } = await db.prepare('select count(*) n, coalesce(min(sort), 0) top from board').first();
    need(n < BOARD_MAX, `ใส่ได้ไม่เกิน ${BOARD_MAX} รูป ลบรูปเก่าก่อน`);
    await db.prepare('insert into board (id, img, title, sort, at) values (?1, ?2, ?3, ?4, ?5)').bind(crypto.randomUUID(), img, title(b.add.title), top - 1, Date.now()).run();
  } else if (b?.title) await db.prepare('update board set title = ?2 where id = ?1').bind(String(b.title.id), title(b.title.title)).run();
  else if (b?.del) await db.prepare('delete from board where id = ?1').bind(String(b.del)).run();
  else if (Array.isArray(b?.order) && b.order.length <= BOARD_MAX) for (const [i, id] of b.order.entries()) await db.prepare('update board set sort = ?2 where id = ?1').bind(String(id), i).run();
  else throw new Bad('bad request');
  return { ok: true };
}

export async function handle(request, env) {
  const url = new URL(request.url), origin = request.headers.get('Origin') || '';
  const head = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', Vary: 'Origin' };
  if (SITES.includes(origin)) Object.assign(head, { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Content-Type, X-Staff-Code', 'Access-Control-Allow-Methods': 'GET, POST' });
  const out = (data, status = 200) => new Response(typeof data === 'string' ? data : JSON.stringify(data), { status, headers: head });
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: head });
  const ip = request.headers.get('CF-Connecting-IP') || '', route = request.method + ' ' + url.pathname;
  try {
    const body = async (max = 20000) => { const t = await request.text(); need(t.length < max, 'ข้อมูลใหญ่เกินไป', 413); try { return JSON.parse(t); } catch { throw new Bad('ข้อมูลไม่ถูกต้อง'); } };
    if (route === 'GET /pub') {
      const t = url.searchParams.get('t');
      need(Object.hasOwn(Q, t), 'bad request');
      const copy = await snap(env, t);
      return copy ? out(copy) : out({ error: 'no copy yet' }, 404);
    }
    if (route === 'GET /backup/status') return out(await backupStatus(env));
    if (route === 'GET /board') return out({ items: (await (await board(env)).prepare('select id, title, at from board order by sort, at desc').all()).results });
    if (route === 'GET /board/img') return await boardImg(env, url.searchParams.get('id') || '');
    if (route === 'POST /staff/board') { await staff(env, request, ip); return out(await boardWrite(env, await body(900000))); }
    if (route === 'POST /order') return out(await createOrder(env, await body(), ip));
    if (route === 'GET /order') {
      const o = await env.DB.prepare('select * from orders where no = ?1 and key = ?2').bind(url.searchParams.get('no') || '', url.searchParams.get('key') || '').first();
      return o ? out({ no: o.no, status: o.status === 'moved' ? 'paid' : o.status }) : out({ error: 'not found' }, 404);
    }
    if (route === 'GET /staff/orders') {
      await staff(env, request, ip);
      const r = await env.DB.prepare('select * from orders order by at desc limit 300').all();
      return out({ rows: r.results.map(o => ({ ...view(o), key: undefined })) });
    }
    /* capacity: the back office warns near the limit, saves the reports, then removes finished orders only.
       Members, wheel stock and open orders are never removed here. */
    /* where the reports are saved: typed once for the whole shop, read back by any device that has the store code */
    if (route === 'GET /staff/drive') {
      await staff(env, request, ip);
      return out((await env.DB.prepare("select body from copy where t = 'drive'").first())?.body || '{}');
    }
    if (route === 'POST /staff/drive') {
      await staff(env, request, ip);
      const b = await body(), u = String(b?.url || ''), k = String(b?.code || '');
      need(/^https:\/\/script\.google\.com\/(a\/[^/]+\/)?macros\/s\/[\w-]+\/exec$/.test(u), 'URL ต้องเป็นของ script.google.com และลงท้าย /exec');
      need(k.length >= 12 && k.length <= 200, 'รหัสสำรองต้องยาว 12 ตัวขึ้นไป');
      await env.DB.prepare("insert into copy (t, body, at) values ('drive', ?1, ?2) on conflict (t) do update set body = ?1, at = ?2").bind(JSON.stringify({ url: u, code: k }), Date.now()).run();
      return out({ ok: true });
    }
    if (route === 'GET /staff/capacity') {
      await staff(env, request, ip);
      const size = (await env.DB.prepare('select 1').run()).meta.size_after;
      const r = await env.DB.prepare(`select * from orders where ${FINISHED} order by at limit 1000`).all();
      return out({ size, limit: LIMIT, finished: size >= LIMIT * 0.8 ? r.results.map(o => ({ ...view(o), key: undefined })) : [] });
    }
    if (route === 'POST /staff/purge') {
      await staff(env, request, ip);
      const nos = (await body())?.nos;
      need(Array.isArray(nos) && nos.length >= 1 && nos.length <= 1000, 'ไม่มีรายการที่จะลบ');
      const r = await env.DB.prepare(`delete from orders where ${FINISHED} and no in (select value from json_each(?1))`).bind(JSON.stringify(nos.map(String))).run();
      return out({ ok: true, removed: r.meta.changes });
    }
    if (route === 'GET /spin') return out(await spinView(env, url.searchParams.get('v')));
    if (route === 'POST /spin') {
      need(SITES.includes(origin), 'not found', 404);
      return out(...await spinWrite(env, await body()));
    }
    if (route === 'POST /import') return out(await importCopy(env, request));
    if (route === 'GET /staff/members') { await staff(env, request, ip); return out(await memberList(env)); }
    if (route === 'POST /staff/status') {
      await staff(env, request, ip);
      const b = await body();
      need(STATUS.includes(b?.status), 'สถานะไม่ถูกต้อง');
      const r = await env.DB.prepare('update orders set status = ?2 where no = ?1').bind(String(b.no), b.status).run();
      need(r.meta.changes, 'ไม่พบออเดอร์', 404);
      return out({ ok: true });
    }
    return out({ error: 'not found' }, 404);
  } catch (e) {
    if (e instanceof Bad) return out({ error: e.message }, e.status);
    console.error(e);
    return out({ error: 'ระบบสำรองขัดข้อง' }, 500);
  }
}

/* ---------- daily copy of the whole database ----------
   The Worker makes its own key, kept only in D1; the database holds just its sha-256 (supabase/bolt/backup.sql).
   Each day: every table in one piece, kept 14 days. Once: the old system's archive, a few pages per run. */
const sha256 = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(x => x.toString(16).padStart(2, '0')).join('');
async function backupKey(env) {
  await env.DB.prepare('create table if not exists bk (day text not null, part text not null, n integer not null, body text not null, at integer not null, primary key (day, part, n))').run();
  const made = [...crypto.getRandomValues(new Uint8Array(32))].map(x => x.toString(16).padStart(2, '0')).join('');
  await env.DB.prepare("insert or ignore into bk (day, part, n, body, at) values ('key', 'key', 0, ?1, ?2)").bind(made, Date.now()).run();
  return (await env.DB.prepare("select body from bk where day = 'key'").first()).body;
}
const pull = async (key, part, page) => {
  const r = await fetch(SB + 'rpc/backup_export', { method: 'POST', headers: { apikey: KEY, 'x-backup-key': key, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_part: part, p_page: page }) });
  return r.ok ? r.text() : null;
};
/* D1 rows have a size limit: long answers are stored in pieces, joined again in n order */
const keep = (env, day, part, from, text) => env.DB.batch(Array.from({ length: Math.ceil(text.length / 4e5) }, (_, i) =>
  env.DB.prepare('insert or replace into bk (day, part, n, body, at) values (?1, ?2, ?3, ?4, ?5)').bind(day, part, from + i, text.slice(i * 4e5, (i + 1) * 4e5), Date.now())));

export async function backup(env) {
  try {
    const key = await backupKey(env), day = new Date(Date.now() + 7 * HOUR).toISOString().slice(0, 10);
    if (!await env.DB.prepare("select 1 from bk where day = ?1 and part = 'main'").bind(day).first()) {
      const text = await pull(key, 'main', 0);
      if (!text?.startsWith('{')) return; // not set up yet, or the database is down: keep what we have
      await keep(env, day, 'main', 0, text);
      await env.DB.prepare("delete from bk where part = 'main' and day < ?1").bind(new Date(Date.now() + 7 * HOUR - 13 * 24 * HOUR).toISOString().slice(0, 10)).run();
    }
    const last = await env.DB.prepare("select max(n) n, max(body = 'end') done from bk where day = 'archive'").first();
    if (last.done) return;
    for (let page = last.n === null ? 0 : Math.floor(last.n / 100) + 1, i = 0; i < 8; page++, i++) {
      const text = await pull(key, 'archive', page);
      if (text === null) return;
      if (!text.startsWith('[{')) return await keep(env, 'archive', 'end', page * 100, 'end');
      await keep(env, 'archive', 'rows', page * 100, text);
    }
  } catch (e) { console.error('backup', e); }
}
async function backupStatus(env) {
  const key = await backupKey(env);
  const rows = (await env.DB.prepare("select day, part, count(*) pieces, sum(length(body)) size, max(at) at from bk where day != 'key' group by day, part order by day desc").all()).results;
  return { fingerprint: await sha256(key), copies: rows };
}

export default { fetch: handle, scheduled: (event, env, ctx) => ctx.waitUntil(sync(env).then(() => backup(env))) };
