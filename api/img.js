/* GET /api/img?n=<folder>/<32 hex>.<webp|png|jpg> — a picture from the Supabase "pack-photos" bucket, served through
   Vercel's CDN. Every upload gets a new random name (pack_ticket), so a name never changes content and the CDN may keep it
   for a year: Supabase is asked once per CDN region instead of once per visitor (its egress quota is small). */
import { SUPABASE_URL } from './_pay.js';

const NAME = /^[a-z0-9-]{1,60}\/[0-9a-f]{32}\.(webp|png|jpg)$/;
const TYPE = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg' };

export default async function handler(req, res) {
  const n = new URL(req.url, 'http://x').searchParams.get('n') || '';
  const m = NAME.exec(n);
  if (req.method !== 'GET' && req.method !== 'HEAD' || !m) { res.statusCode = 400; res.setHeader('Cache-Control', 'no-store'); return res.end('bad request'); }
  let r;
  try { r = await fetch(`${SUPABASE_URL}/storage/v1/object/public/pack-photos/${n}`, { signal: AbortSignal.timeout(10000) }); }
  catch { r = null; }
  if (!r || !r.ok) {
    res.statusCode = r?.status === 404 || r?.status === 400 ? 404 : 502;
    res.setHeader('Cache-Control', 'no-store'); return res.end();
  }
  const buf = Buffer.from(await r.arrayBuffer());
  res.setHeader('Content-Type', TYPE[m[1]]);
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.setHeader('CDN-Cache-Control', 'public, max-age=31536000, immutable');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(req.method === 'HEAD' ? undefined : buf);
}
