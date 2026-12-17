/* ---------- 3D pack settings + product photos on Supabase (supabase/migrations/…_pack_photos.sql).
   Read: table shop_pack (public). Write: manager PIN session (same PIN as the 12.12 desk) →
   pack_ticket gives a one-off file name → the photo goes to Storage bucket "pack-photos" → pack_set saves the settings.
   Without Supabase (no key in spinConfig.js) packs stay in this browser's catalogue, photos as data URLs. ---------- */
import { SUPABASE } from './spinConfig.js';
import { cloud, rpc, token, store } from './spinStore.js';
import { readPublic, toOrigin } from './cdn.js';

export const packCloud = cloud;
export const isManager = () => token()?.role === 'manager';

export async function fetchPacks(ms = 3500) {
  if (!cloud) return [];
  return (await readPublic('packs', 'shop_pack?select=product_id,pack,color', ms)) || [];
}

export async function managerLogin(pin) {
  const r = await store.login(pin);
  if (r.role !== 'manager') { try { await store.logout(); } catch {} throw new Error('ต้องใช้ PIN ผู้จัดการ'); }
  return r;
}

const EXT = { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg' };
export async function upload(id, dataURL) {
  const blob = await (await fetch(dataURL)).blob(), ext = EXT[blob.type];
  if (!ext) throw new Error('รองรับรูป webp png jpg เท่านั้น');
  const { name } = await rpc('pack_ticket', { p_token: token()?.token, p_product: id, p_ext: ext });
  let res;
  try { res = await fetch(`${SUPABASE.url}/storage/v1/object/pack-photos/${name}`, { method: 'POST', headers: { apikey: SUPABASE.key, 'Content-Type': blob.type, 'x-upsert': 'false', 'cache-control': '31536000' }, body: blob }); }
  catch { throw new Error('อัปโหลดรูปไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่'); }
  if (!res.ok) { const b = await res.json().catch(() => null); throw new Error('อัปโหลดรูปไม่สำเร็จ: ' + (b?.message || b?.error || res.status)); }
  return `${SUPABASE.url}/storage/v1/object/public/pack-photos/${name}`;
}

/* pack null = back to the drawn pouch. Returns the saved { pack, color }. */
export async function savePack(id, pack, color) {
  if (!token()) { const e = new Error('ใส่ PIN ผู้จัดการก่อน'); e.auth = true; throw e; }
  if (!pack) { await rpc('pack_set', { p_token: token().token, p_product: id, p_pack: null, p_color: null }); return null; }
  const p = toOrigin({ ...pack });
  if (p.photo?.startsWith('data:')) p.photo = await upload(id, p.photo);
  const r = await rpc('pack_set', { p_token: token().token, p_product: id, p_pack: p, p_color: /^#[0-9a-f]{6}$/i.test(color || '') ? color : null });
  return { pack: r.pack, color: r.color };
}
