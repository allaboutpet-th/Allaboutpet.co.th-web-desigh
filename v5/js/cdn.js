/* ---------- read the shop's public settings and pictures through Vercel's CDN (api/pub.js, api/img.js) ----------
   Supabase's free plan has a small egress quota, and every page view used to pull the settings and every pack / banner /
   hero / event picture straight from Supabase. Now visitors get them from the CDN; Supabase is asked about once a minute.
   Saved rows keep the real Supabase URLs (the SQL checks them): toOrigin() turns CDN links back before any save. */
import { SUPABASE, FALLBACK } from './spinConfig.js';
import { token } from './spinStore.js';

const ORIG = `${SUPABASE.url}/storage/v1/object/public/pack-photos/`;
const VIA = '/api/img?n=';
// only where our /api functions run (Vercel, or a proxy in front of it); a local static server reads Supabase directly
const ON = typeof location !== 'undefined' && location.protocol === 'https:' && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname);

const swap = (x, a, b) => x == null ? x : JSON.parse(JSON.stringify(x).split(a).join(b));
export const toCdn = x => ON ? swap(x, ORIG, VIA) : x;
export const toOrigin = x => swap(x, VIA, ORIG);

async function backup(t) {
  if (!FALLBACK) return null;
  try { const r = await fetch(`${FALLBACK}/pub?t=${t}`, { signal: AbortSignal.timeout(3500) }); return r.ok ? toCdn(await r.json()) : null; }
  catch { return null; }
}

/* t: packs | banners | hero | events; path: the PostgREST query used when the CDN can't help. Returns parsed rows or null. */
export async function readPublic(t, path, ms = 3500) {
  const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), ms);
  try {
    if (ON && !token()) { // staff read fresh, so a manager sees what they just saved
      try { const r = await fetch(`/api/pub?t=${t}`, { signal: ctl.signal }); if (r.ok) return toCdn(await r.json()); } catch (e) { if (ctl.signal.aborted) return null; }
    }
    const r = await fetch(`${SUPABASE.url}/rest/v1/${path}`, { headers: { apikey: SUPABASE.key }, signal: ctl.signal }).catch(() => null);
    return r?.ok ? toCdn(await r.json()) : await backup(t);
  } catch { return await backup(t); } finally { clearTimeout(tm); }
}
