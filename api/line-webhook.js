/* LINE OA webhook (LINE Developers → Messaging API → Webhook URL = https://<site>/api/line-webhook).
   1. The order page opens the OA chat with "ชำระออเดอร์ AAP-123456" → the order is tied to that LINE user and the
      chat answers with the items, the total and a PromptPay QR for exactly that amount.
   2. The customer sends the slip picture → EasySlip checks amount, receiving account, date and that it was never used
      → the order is paid. Anything unclear goes to "รอร้านตรวจสลิป" for staff (back office → ออเดอร์ LINE).
   Other chat messages get no automatic answer, so staff can still chat in LINE OA Manager. */
import { rpc, validSignature, reply, tellStaff, lineImage, checkSlip, qrSig, baht } from './_pay.js';

const ORDER = /AAP-\d{6}/i;
const readRaw = req => new Promise((ok, bad) => { const c = []; let n = 0;
  req.on('data', d => { n += d.length; if (n > 1e6) { bad(Error('too big')); req.destroy(); } else c.push(d); });
  req.on('end', () => ok(Buffer.concat(c))); req.on('error', bad); });

function bill(o, site) {
  const a = String(o.total), qr = `${site}/api/pay-qr?no=${o.no}&a=${a}&s=${qrSig(o.no, a)}`;
  const row = (l, r, b) => ({ type: 'box', layout: 'horizontal', contents: [
    { type: 'text', text: l, size: 'sm', color: b ? '#111111' : '#555555', flex: 5, wrap: true, weight: b ? 'bold' : 'regular' },
    { type: 'text', text: r, size: 'sm', align: 'end', flex: 2, color: '#111111', weight: b ? 'bold' : 'regular' }] });
  const items = o.items.slice(0, 12).map(i => row(`${i.name} ${i.label} ×${i.q}`, baht(i.price * i.q)));
  return { type: 'flex', altText: `ชำระ ${baht(o.total)} ออเดอร์ ${o.no}`, contents: { type: 'bubble',
    header: { type: 'box', layout: 'vertical', backgroundColor: '#111111', contents: [
      { type: 'text', text: 'ALL ABOUT PET', color: '#F1CD7E', size: 'xs', weight: 'bold' },
      { type: 'text', text: `ออเดอร์ ${o.no}`, color: '#FFFFFF', size: 'lg', weight: 'bold' }] },
    hero: { type: 'image', url: qr, size: 'full', aspectRatio: '1:1', aspectMode: 'fit', backgroundColor: '#FFFFFF' },
    body: { type: 'box', layout: 'vertical', spacing: 'sm', contents: [
      { type: 'text', text: 'สแกน QR พร้อมเพย์ด้วยแอปธนาคาร', weight: 'bold', size: 'md' }, ...items,
      { type: 'separator', margin: 'md' },
      ...(o.ship ? [row('ค่าส่ง', baht(o.ship))] : []), row('ยอดชำระ', baht(o.total), true),
      { type: 'text', text: 'โอนแล้วส่ง "รูปสลิป" ในแชทนี้ได้เลย ระบบจะตรวจและยืนยันให้อัตโนมัติ', size: 'xs', color: '#555555', wrap: true, margin: 'md' }] } } };
}

async function onText(e, site) {
  const spare = (e.message.text || '').match(/CF-\d{6}/i);
  if (spare) { // taken by the Cloudflare backup: no automatic QR or slip check, a person answers
    await reply(e.replyToken, `ได้รับออเดอร์ ${spare[0].toUpperCase()} แล้วค่ะ ร้านจะแจ้งยอดและช่องทางโอนในแชทนี้นะคะ`);
    return tellStaff(`🟠 ออเดอร์สำรอง ${spare[0].toUpperCase()} รอแจ้งยอดในแชท (ดูที่ หลังร้าน → ออเดอร์ LINE)`);
  }
  const m = (e.message.text || '').match(ORDER); if (!m) return;
  const o = await rpc('shop_line_link', { p_no: m[0].toUpperCase(), p_user: e.source.userId });
  if (!o) return reply(e.replyToken, `ไม่พบออเดอร์ ${m[0].toUpperCase()} ตรวจเลขออเดอร์อีกครั้งนะคะ`);
  if (o.taken) return reply(e.replyToken, `ออเดอร์ ${m[0].toUpperCase()} ผูกกับบัญชี LINE อื่นแล้ว ถ้าเป็นออเดอร์ของคุณ พิมพ์บอกร้านในแชทนี้ได้เลยค่ะ`);
  if (o.status === 'paid' || o.status === 'shipped' || o.status === 'done') return reply(e.replyToken, `ออเดอร์ ${o.no} ชำระเรียบร้อยแล้วค่ะ ✓`);
  if (o.status === 'cancelled') return reply(e.replyToken, `ออเดอร์ ${o.no} ถูกยกเลิกแล้วค่ะ`);
  if (o.status === 'cod') return reply(e.replyToken, `ออเดอร์ ${o.no} เป็นแบบเก็บเงินปลายทาง ไม่ต้องโอนค่ะ ร้านจะแจ้งเมื่อจัดส่ง`);
  if (o.status === 'slip-check') return reply(e.replyToken, `ได้รับสลิปของออเดอร์ ${o.no} แล้ว ร้านกำลังตรวจสอบยอดให้ค่ะ`);
  return reply(e.replyToken, bill(o, site));
}

async function onImage(e) {
  const user = e.source.userId, open = (await rpc('shop_line_open', { p_user: user }))?.orders || [];
  const o = open.find(x => x.status === 'awaiting-payment'); if (!o) return;   // not a slip for us: let staff chat
  const img = await lineImage(e.message.id);
  const r = img ? await checkSlip(img, o.total, Date.parse(o.linked_at || o.created_at) - 3600e3) : { why: 'โหลดรูปจาก LINE ไม่ได้' };
  if (r.ref) {
    const p = await rpc('shop_line_paid', { p_no: o.no, p_user: user, p_ref: r.ref, p_amount: r.amount, p_slip: r.slip });
    if (p?.ok) {
      await reply(e.replyToken, `ได้รับเงิน ${baht(o.total)} แล้วค่ะ ✓\nออเดอร์ ${o.no} ร้านกำลังเตรียม${o.how === 'pick' ? 'ของให้มารับ' : 'จัดส่ง'} ขอบคุณที่อุดหนุนนะคะ 🐾`);
      return tellStaff(`💰 ชำระแล้ว ${o.no} ${baht(o.total)} (${o.name})`);
    }
    r.why = p?.why === 'duplicate' ? 'สลิปนี้เคยใช้แล้ว' : 'ยืนยันยอดไม่สำเร็จ';
  }
  await rpc('shop_line_review', { p_no: o.no, p_user: user, p_why: r.why, p_slip: r.slip || null });
  await reply(e.replyToken, `รับรูปสลิปแล้วค่ะ ร้านจะตรวจสอบยอดของออเดอร์ ${o.no} ให้เร็วที่สุด`);
  return tellStaff(`🧾 รอตรวจสลิป ${o.no} ${baht(o.total)} (${o.name}): ${r.why}`);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.statusCode = 405; return res.end(); }
  let raw; try { raw = await readRaw(req); } catch { res.statusCode = 413; return res.end(); }
  if (!validSignature(raw, req.headers['x-line-signature'])) { res.statusCode = 401; return res.end(); }
  const site = 'https://' + (req.headers['x-forwarded-host'] || req.headers.host);
  let body; try { body = JSON.parse(raw.toString('utf8')); } catch { res.statusCode = 400; return res.end(); }
  for (const e of body.events || []) {
    if (e.type !== 'message' || e.mode === 'standby' || e.source?.type !== 'user' || !/^U[0-9a-f]{32}$/.test(e.source.userId || '')) continue;
    try {
      if (e.message.type === 'text') await onText(e, site);
      else if (e.message.type === 'image') await onImage(e);
    } catch (err) { console.error('line-webhook', err); }
  }
  res.statusCode = 200; res.setHeader('Content-Type', 'application/json'); res.end('{}');
}
