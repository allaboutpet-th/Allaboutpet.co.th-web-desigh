/* ---------- home showcase: which products the hero shows and how its backdrop looks ----------
   Shared through Supabase when supabase/migrations/…_home_hero.sql has been run (table shop_hero, write = manager PIN
   → hero_set). Otherwise kept in this browser (localStorage 'aap-hero'). Pictures go to the "pack-photos" bucket under
   hero-bg/… (backdrops) and hero-mascot/… (the mascot), using the same upload tickets as the pack photos.
   cfg = { items: [{ id, color?, title?, bg? }], stickers, burst, burstSub, ring, mascot, mascotSide } */
import { cloud, rpc, token } from './spinStore.js';
import { upload } from './packStore.js';
import { readPublic, toOrigin } from './cdn.js';
import { setHero } from './data.js';

export const HERO_DEFAULT = {
  items: ['hills-dog-adult', 'hills-cat-adult', 'hills-cd-dog', 'chicken', 'salmon', 'lamb', 'tuna', 'duck'].map(id => ({ id })),
  stickers: true, burst: 'PET', burstSub: 'SHOP', ring: 'PET SHOP ✦ ร้านสัตว์เลี้ยง', mascot: '', mascotSide: 'right',
};
export const HERO_MAX = 8;
const LK = 'aap-hero';
let CLOUD = null, READY = false; // READY = the shop_hero table answered
export const heroCloud = () => cloud && READY;

const local = () => { try { const v = JSON.parse(localStorage.getItem(LK)); if (v && Array.isArray(v.items)) return v; } catch {} return null; };
export const heroCfg = () => ({ ...HERO_DEFAULT, ...((heroCloud() ? CLOUD : local()) || {}) });

/* push the settings into data.js, so home.js, the loader and the page colour all read the same list */
export function applyHero(c = heroCfg()) {
  const x = {}; for (const it of c.items || []) { const o = {}; if (it.color) o.color = it.color; if (it.title) o.title = it.title; if (it.bg) o.bg = it.bg; if (Object.keys(o).length) x[it.id] = o; }
  setHero((c.items || []).map(it => it.id), x);
}

export async function fetchHero(ms = 3500) {
  if (cloud) {
    const rows = await readPublic('hero', 'shop_hero?select=cfg&id=eq.1', ms);
    if (Array.isArray(rows)) { CLOUD = rows[0]?.cfg || null; READY = true; }
  }
  applyHero();
}

export async function saveHero(c) {
  const cfg = toOrigin(c);
  if (heroCloud()) {
    if (!token()) { const e = new Error('ใส่ PIN ผู้จัดการก่อน'); e.auth = true; throw e; }
    for (const it of cfg.items) if (it.bg?.startsWith('data:')) it.bg = await upload('hero-bg', it.bg);
    if (cfg.mascot?.startsWith('data:')) cfg.mascot = await upload('hero-mascot', cfg.mascot);
    CLOUD = await rpc('hero_set', { p_token: token().token, p_cfg: cfg });
  } else {
    try { localStorage.setItem(LK, JSON.stringify(cfg)); } catch { throw new Error('เครื่องนี้เก็บรูปไม่ไหว (พื้นที่เต็ม) ลองใช้รูปเล็กลง'); }
  }
  applyHero(); return heroCfg();
}
