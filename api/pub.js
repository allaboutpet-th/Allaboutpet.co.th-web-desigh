/* GET /api/pub?t=packs|banners|hero|events — the shop's public settings (the same rows any visitor may read with the
   publishable key), cached on Vercel's CDN for a minute so Supabase answers about once a minute per region, not once
   per page view. A manager who just saved reads Supabase directly (see v5/js/cdn.js), so they never see a stale copy. */
import { SUPABASE_URL } from './_pay.js';

const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJhYXZsb293Znlhc2tnZHR1amtpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTg1MDUxMzAsImV4cCI6MjExNDA4MTEzMH0.xBFooq3tdamEVjFa0p4C9ZWKvBTgQxMI6x7YvYuM0-0'; // public key, same as v5/js/spinConfig.js
const Q = {
  packs: 'shop_pack?select=product_id,pack,color',
  banners: 'shop_banner?select=*&order=slot,sort,id',
  hero: 'shop_hero?select=cfg&id=eq.1',
  events: 'shop_events?select=items&id=eq.1',
};

export default async function handler(req, res) {
  const t = new URL(req.url, 'http://x').searchParams.get('t') || '';
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'GET' || !Object.hasOwn(Q, t)) { res.statusCode = 400; res.setHeader('Cache-Control', 'no-store'); return res.end('{"error":"bad request"}'); }
  let r;
  try { r = await fetch(`${SUPABASE_URL}/rest/v1/${Q[t]}`, { headers: { apikey: KEY }, signal: AbortSignal.timeout(8000) }); }
  catch { r = null; }
  if (!r || !r.ok) { res.statusCode = 502; res.setHeader('Cache-Control', 'no-store'); return res.end('{"error":"upstream"}'); }
  const body = await r.text();
  res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
  res.setHeader('CDN-Cache-Control', 'public, max-age=60, stale-while-revalidate=600');
  res.end(body);
}
