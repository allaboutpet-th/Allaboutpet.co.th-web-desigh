/* PNG of the PromptPay QR for one order: /api/pay-qr?no=AAP-123456&a=1090&s=<signature from the chat> */
import { promptpay, qrPng, qrSig } from './_pay.js';
import { timingSafeEqual } from 'node:crypto';

export default function handler(req, res) {
  const u = new URL(req.url, 'http://x'), no = u.searchParams.get('no') || '', a = u.searchParams.get('a') || '', s = u.searchParams.get('s') || '';
  const want = /^AAP-\d{6}$/.test(no) && /^\d{1,7}$/.test(a) && process.env.PAY_PROMPTPAY_ID ? qrSig(no, a) : '';
  if (!want || s.length !== want.length || !timingSafeEqual(Buffer.from(s), Buffer.from(want))) { res.statusCode = 404; return res.end(); }
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
  res.end(qrPng(promptpay(process.env.PAY_PROMPTPAY_ID, Number(a))));
}
