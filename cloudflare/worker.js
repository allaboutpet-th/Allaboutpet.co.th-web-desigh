/* aap-fallback: the backup used only while Supabase is over quota. D1 (binding DB) holds a copy of the public shop
   settings (refreshed by the cron) and takes orders in the meantime. Secret STAFF_CODE (8+ characters) opens the
   staff order list. Deploy notes: cloudflare/README.md */
const SB = 'https://axyvtwvoyhalgrjgasvp.supabase.co/rest/v1/';
const KEY = 'sb_publishable_0FT1qMMcjS-iaMZG_JKUSA_V5cZCDZp'; // public key, same as v5/js/spinConfig.js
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

export async function handle(request, env) {
  const url = new URL(request.url), origin = request.headers.get('Origin') || '';
  const head = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', Vary: 'Origin' };
  if (SITES.includes(origin)) Object.assign(head, { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Content-Type, X-Staff-Code', 'Access-Control-Allow-Methods': 'GET, POST' });
  const out = (data, status = 200) => new Response(typeof data === 'string' ? data : JSON.stringify(data), { status, headers: head });
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: head });
  const ip = request.headers.get('CF-Connecting-IP') || '', route = request.method + ' ' + url.pathname;
  try {
    const body = async () => { const t = await request.text(); need(t.length < 20000, 'ข้อมูลใหญ่เกินไป', 413); try { return JSON.parse(t); } catch { throw new Bad('ข้อมูลไม่ถูกต้อง'); } };
    if (route === 'GET /pub') {
      const t = url.searchParams.get('t');
      need(Object.hasOwn(Q, t), 'bad request');
      const copy = await snap(env, t);
      return copy ? out(copy) : out({ error: 'no copy yet' }, 404);
    }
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

export default { fetch: handle, scheduled: (event, env, ctx) => ctx.waitUntil(sync(env)) };
