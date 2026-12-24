/* ---------- LINE orders for the merged ออเดอร์ list: the main system's (needs the staff PIN) and the Cloudflare backup's
   (needs the store code). Whatever cannot be read is simply left out; the ออเดอร์ LINE view says why. */
import { cloud, rpc, token } from './spinStore.js';
import { backupApi } from './backup.js';
import { storeCode } from './backupAdmin.js';

/* LINE status → [the key the order list filters by, its label] */
const ST = {
  'awaiting-payment': ['new', 'รอโอน'], 'slip-check': ['new', 'รอตรวจสลิป'], cod: ['new', 'เก็บเงินปลายทาง'],
  paid: ['packing', 'ชำระแล้ว'], shipped: ['shipping', 'ส่งแล้ว'], done: ['done', 'สำเร็จ'], cancelled: ['cancelled', 'ยกเลิก'],
};
export const lineRow = o => {
  if (!ST[o.status]) return null; // e.g. moved into the main system: that copy is listed instead
  let [k, label] = ST[o.status];
  if (k === 'shipping' && o.how === 'pick') [k, label] = ['ready', 'พร้อมรับ'];
  return { line: true, no: o.no, at: o.at ?? Date.parse(o.created_at), name: o.name, phone: o.phone, how: o.how, store: o.store, total: +o.total || 0,
    units: (o.items || []).reduce((a, i) => a + i.q, 0), k, label };
};

export async function lineOrders() {
  const code = storeCode();
  const lists = await Promise.all([
    cloud && token() ? rpc('shop_orders_list', { p_token: token().token, p_limit: 300 }).catch(() => []) : [],
    code ? backupApi('/staff/orders', { code }).then(d => d.rows, () => []) : [],
  ]);
  return lists.flat().map(lineRow).filter(Boolean);
}
