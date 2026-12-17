/* ---------- events (กิจกรรม): the shop's past events for the #events gallery ----------
   Shared through Supabase once supabase/migrations/20261214000000_events.sql has been run (table shop_events,
   write = manager PIN → events_set). Otherwise kept in this browser (localStorage 'aap-events').
   Pictures go to the "pack-photos" bucket under events/… with the same upload tickets as the pack photos.
   event = { id, title, place, date 'YYYY-MM-DD', text, shape 'portrait'|'square'|'round'|'wide', color, photo, more[] } */
import { cloud, rpc, token } from './spinStore.js';
import { upload } from './packStore.js';
import { readPublic, toOrigin } from './cdn.js';

export const EV_MAX = 40, EV_MORE = 8;
export const SHAPES = [['portrait', 'แนวตั้ง', 3 / 4], ['square', 'สี่เหลี่ยม', 1], ['round', 'วงกลม', 1], ['wide', 'แนวนอน', 16 / 9]];
export const aspectOf = s => (SHAPES.find(x => x[0] === s) || SHAPES[0])[2];
export const EV_COLORS = ['#F1CD7E', '#DF9A90', '#E9B4CA', '#ABDC93', '#90C0DF', '#BDAAE6'];

/* samples until the shop adds its own: no photos, clearly marked, so nothing here pretends to be a real record */
export const EV_SAMPLE = [
  ['ตัวอย่าง: วันเปิดสาขา', 'portrait', '#F1CD7E'], ['ตัวอย่าง: ชิมอาหารอบช้า', 'wide', '#DF9A90'], ['ตัวอย่าง: ออกบูธงานสัตว์เลี้ยง', 'square', '#90C0DF'],
  ['ตัวอย่าง: วันรับเลี้ยงน้องหมาแมว', 'round', '#ABDC93'], ['ตัวอย่าง: เวิร์กช็อปอ่านฉลาก', 'portrait', '#BDAAE6'], ['ตัวอย่าง: 12.12 หมุนวงล้อ', 'wide', '#E9B4CA'],
].map(([title, shape, color], i) => ({ id: 'sample-' + (i + 1), title, place: 'สถานที่จัดงาน', date: '', shape, color, photo: '', more: [], sample: true,
  text: 'นี่คือกิจกรรมตัวอย่าง ใส่รูปจริง ชื่องาน สถานที่ และเรื่องราวของงานได้ที่หลังร้าน → กิจกรรม' }));

const LK = 'aap-events';
let CLOUD = null, READY = false;
export const evCloud = () => cloud && READY;
const local = () => { try { const v = JSON.parse(localStorage.getItem(LK)); if (Array.isArray(v)) return v; } catch {} return null; };
/* what the gallery shows: saved events, or the samples while nothing has been saved yet */
export const events = () => { const v = evCloud() ? CLOUD : local(); return v && v.length ? v : (v ? [] : EV_SAMPLE); };
export const savedEvents = () => (evCloud() ? CLOUD : local()) || null;

export async function fetchEvents(ms = 3500) {
  if (!cloud) return;
  const rows = await readPublic('events', 'shop_events?select=items&id=eq.1', ms);
  if (Array.isArray(rows)) { CLOUD = rows[0]?.items || null; READY = true; }
}

export async function saveEvents(list) {
  const items = toOrigin(list).map(({ sample, ...e }) => e);
  if (evCloud()) {
    if (!token()) { const e = new Error('ใส่ PIN ผู้จัดการก่อน'); e.auth = true; throw e; }
    for (const e of items) {
      if (e.photo?.startsWith('data:')) e.photo = await upload('events', e.photo);
      e.more = await Promise.all((e.more || []).map(u => u.startsWith('data:') ? upload('events', u) : u));
    }
    CLOUD = await rpc('events_set', { p_token: token().token, p_items: items });
  } else {
    try { localStorage.setItem(LK, JSON.stringify(items)); } catch { throw new Error('เครื่องนี้เก็บรูปไม่ไหว (พื้นที่เต็ม) ลองใช้รูปน้อยลงหรือเล็กลง'); }
  }
  return events();
}

/* Thai date for labels: 2026-12-12 → 12 ธ.ค. 2569 */
const TM = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
export const thDate = d => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''); return m ? `${+m[3]} ${TM[+m[2] - 1]} ${+m[1] + 543}` : ''; };
export const newId = () => 'ev-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
