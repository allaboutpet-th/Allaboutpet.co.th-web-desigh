import { timingSafeEqual } from 'node:crypto';

const branch = 'pilot/fashion-stock';
const path = 'pilot/fashion-stock.json';
const idFormat = /^[a-z0-9-]{1,64}$/i;

function reply(res, status, body) {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(status).json(body);
}

function authorized(req, key) {
  const value = req.headers.authorization;
  if (typeof value !== 'string' || !value.startsWith('Bearer ')) return false;
  const supplied = Buffer.from(value.slice(7));
  const expected = Buffer.from(key);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

function publicStock(stock) {
  return { version: 1, branch: 'fashion', items: stock.items };
}

function validStock(stock) {
  return stock?.version === 1 && stock.branch === 'fashion' &&
    Array.isArray(stock.items) && Array.isArray(stock.claims) &&
    stock.items.every(i => i && idFormat.test(i.id) && typeof i.name === 'string' &&
      Number.isSafeInteger(i.remaining) && i.remaining >= 0) &&
    stock.claims.every(c => c && idFormat.test(c.id) && idFormat.test(c.item));
}

export default async function handler(req, res) {
  const { VERCEL_ENV, SPIN_STOCK_PILOT_KEY: key, SPIN_BACKUP_TOKEN: token, SPIN_BACKUP_REPO: repo } = process.env;
  if (VERCEL_ENV !== 'preview') return reply(res, 404, { error: 'หน้านี้เปิดเฉพาะ Vercel Preview' });
  if (!key || !token || repo !== 'kn24482438-gif/aap-spin-backups') {
    return reply(res, 503, { error: 'ยังไม่ได้ตั้งค่าการทดสอบบน Vercel Preview' });
  }
  if (!authorized(req, key)) return reply(res, 401, { error: 'กรุณาใส่รหัสทดสอบให้ถูกต้อง' });
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return reply(res, 405, { error: 'คำขอไม่ถูกต้อง' });
  }

  const { item, id } = req.body || {};
  if (req.method === 'POST' && (typeof item !== 'string' || typeof id !== 'string' || !idFormat.test(item) || !idFormat.test(id))) {
    return reply(res, 400, { error: 'ข้อมูลรายการทดสอบไม่ครบ' });
  }

  const url = 'https://api.github.com/repos/' + repo + '/contents/' + path;
  const headers = { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' };
  const signal = AbortSignal.timeout(12000);

  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      const read = await fetch(url + '?ref=' + encodeURIComponent(branch), { headers, signal, cache: 'no-store' });
      if (!read.ok) return reply(res, 502, { error: 'อ่านสต็อกทดสอบไม่ได้' });
      const file = await read.json();
      const stock = JSON.parse(Buffer.from(file.content, 'base64').toString('utf8'));
      if (!validStock(stock)) return reply(res, 502, { error: 'ข้อมูลสต็อกทดสอบไม่ถูกต้อง' });
      if (req.method === 'GET') return reply(res, 200, publicStock(stock));

      const previous = stock.claims.find(c => c.id === id);
      if (previous) {
        if (previous.item !== item) return reply(res, 409, { ...publicStock(stock), error: 'รหัสนี้ใช้กับของรางวัลอื่นแล้ว' });
        return reply(res, 200, { ...publicStock(stock), duplicate: true });
      }
      const prize = stock.items.find(i => i.id === item);
      if (!prize) return reply(res, 400, { ...publicStock(stock), error: 'ไม่พบของรางวัลนี้' });
      if (prize.remaining === 0) return reply(res, 409, { ...publicStock(stock), error: 'ของรางวัลหมดแล้ว' });

      prize.remaining--;
      stock.claims.push({ id, item });
      const update = await fetch(url, {
        method: 'PUT', headers, signal,
        body: JSON.stringify({
          branch, sha: file.sha, message: 'Fashion Island pilot stock confirmation',
          content: Buffer.from(JSON.stringify(stock, null, 2) + '\n').toString('base64')
        })
      });
      if (update.ok) return reply(res, 200, publicStock(stock));
      if (update.status !== 409) return reply(res, 502, { error: 'บันทึกสต็อกทดสอบไม่สำเร็จ' });
    }
    return reply(res, 503, { error: 'มีการยืนยันพร้อมกัน กรุณากดส่งรายการเดิมอีกครั้ง' });
  } catch {
    return reply(res, 502, { error: 'ติดต่อที่เก็บสต็อกทดสอบไม่ได้ กรุณากดส่งรายการเดิมอีกครั้ง' });
  }
}
