/* ---------- 12.12 data layer. One set of async calls for the customer page and the staff desk.
   cloud: Supabase RPCs from supabase/migrations/…_spin1212.sql (random pick, one spin per phone, stock and QR on the server)
   local: this browser's localStorage, same rules, same record shape. Picked by spinConfig.js (empty key = local). ---------- */
import { SUPABASE, LOCAL_QR, LOCAL_CHULA_LINE, SPIN_OFFLINE } from './spinConfig.js';
import { kget, kset, kdel, remembered } from './keep.js';
import { TIERS, KEY, load, save, slots, inStock, draw, usedBill, webCode } from './spin.js';

export const cloud = !!(SUPABASE.url && SUPABASE.key);
const sc = cloud && !SPIN_OFFLINE; // the wheel itself: Supabase, or this browser while the emergency switch is on
export const spinOffline = cloud && SPIN_OFFLINE;
const TK = 'aap-spin-token';
const phoneOf = p => String(p || '').replace(/\D/g, '') || null;

/* ---------- cloud ---------- */
export async function rpc(fn, args = {}) {
  let res;
  try {
    res = await fetch(`${SUPABASE.url}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: SUPABASE.key, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
  } catch { throw new Error('ต่อฐานข้อมูลไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่'); }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const e = new Error(body?.code === 'PGRST202' ? `ฐานข้อมูลยังไม่มีคำสั่ง ${fn} ให้ผู้ดูแลรัน SQL อัปเดตล่าสุดใน Supabase ก่อน` : body?.message || `ฐานข้อมูลตอบกลับผิดพลาด (${res.status})`);
    if (body?.code === '28000') { e.auth = true; kdel(TK); }
    e.down = [402, 503, 540].includes(res.status); // over quota / paused: nothing was processed
    throw e;
  }
  return body;
}
export const token = () => { try { return JSON.parse(kget(TK) || 'null'); } catch { return null; } };
const tk = () => { const t = token(); if (!t) { const e = new Error('ใส่ PIN พนักงานก่อน'); e.auth = true; throw e; } return t.token; };

/* ---------- local helpers ---------- */
const findRec = (d, id) => { const r = d.records.find(x => x.id === id); if (!r) throw new Error('ไม่พบรายการนี้'); return r; };
const touchCustomer = (d, phone, name) => {
  if (!phone) return; d.customers = d.customers || {};
  const c = d.customers[phone] || (d.customers[phone] = { phone, name: null, first: Date.now() });
  c.last = Date.now(); if (name) c.name = name;
};
const customersOf = d => Object.values(d.customers || {});
function localChoose(d, r, item, stAfter) {
  if (r.st !== 'choose') throw new Error('สิทธิ์นี้เลือกของไปแล้ว');
  if (!inStock(d, r.b, r.slot).length) { Object.assign(r, { slot: 'p1', pts: 1, st: 'pts' }); return r; }
  const x = inStock(d, r.b, r.slot).find(y => y.id === item);
  if (!x) throw new Error('ของชิ้นนี้เพิ่งหมด เลือกชิ้นอื่นนะ');
  x.remaining--; Object.assign(r, { st: stAfter, item: x.id, itemName: x.name, emoji: x.emoji });
  return r;
}
const spinOut = (d, b, amount) => { const sl = slots(d, b), i = draw(d, b, amount), t = sl[i]; return { sl, i, t, gift: !!TIERS[t].gift }; };
const persist = d => { if (!save(d)) throw new Error('บันทึกไม่สำเร็จ พื้นที่ในเบราว์เซอร์อาจเต็ม'); };

/* Each branch can finish its own pending spin. Keep the previous single-draft
   format readable and merge only that spin and its reward into current data. */
const DRAFT_KEY = KEY + '-desk-draft';

function deskDrafts() {
  if (!spinOffline) return [];
  const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
  const drafts = Array.isArray(saved?.drafts) ? saved.drafts : saved ? [saved] : [];
  return drafts.flatMap(draft => {
    const record = draft?.data?.records?.find(row => row.id === draft.id);
    return record ? [{ ...draft, record }] : [];
  });
}

function saveDrafts(drafts) {
  try {
    if (!drafts.length) localStorage.removeItem(DRAFT_KEY);
    else localStorage.setItem(DRAFT_KEY, JSON.stringify({ drafts: drafts.map(({ id, data, uploaded, prepared }) => ({ id, data, uploaded, prepared })) }));
  } catch {
    throw new Error('เก็บรายการรอดำเนินการไม่ได้ พื้นที่ในเบราว์เซอร์อาจเต็ม');
  }
}

function writeDraft(draft) {
  const record = findRec(draft.data, draft.id);
  const drafts = deskDrafts();
  const current = drafts.find(other => other.record.b === record.b);
  if (current && current.id !== draft.id) throw new Error('กรุณาทำรายการที่ค้างของสาขานี้ให้เสร็จก่อน');
  saveDrafts([...drafts.filter(other => other.id !== draft.id), draft]);
}

function draftFor(id) {
  return deskDrafts().find(draft => draft.id === id);
}

function assertBranchReady(branch) {
  if (deskDrafts().some(draft => draft.record.b === branch)) {
    throw new Error('กรุณาทำรายการที่ค้างของสาขานี้ให้เสร็จก่อน');
  }
}

function applyDraft(data, draft) {
  const record = draft.record;
  const index = data.records.findIndex(row => row.id === record.id);
  if (index === -1) data.records.push(record);
  else data.records[index] = record;

  if (record.st === 'done' && record.item) {
    const items = data.branches[record.b]?.items || [];
    const item = draft.data.branches[record.b]?.items.find(row => row.id === record.item);
    const original = items.findIndex(row => row.id === record.item);
    if (item && original !== -1) items[original] = { ...items[original], remaining: item.remaining };
    else if (item) items.push(item);
  }

  const customer = record.acct && draft.data.customers?.[record.acct];
  if (customer) {
    data.customers ||= {};
    const current = data.customers[record.acct];
    if (!current) data.customers[record.acct] = customer;
    else data.customers[record.acct] = {
      ...current, ...customer,
      first: Math.min(current.first ?? record.at, customer.first ?? record.at),
      last: Math.max(current.last ?? record.at, customer.last ?? record.at),
      name: (current.last ?? 0) > (customer.last ?? 0) ? current.name || customer.name : customer.name || current.name
    };
  }
  return data;
}

function persistDesk(data, id) {
  if (!spinOffline) return persist(data);
  writeDraft({ id, data, uploaded: false });
}

function localLine(data, branch) {
  const saved = data.line?.[branch];
  if (branch !== 'chula') return saved;
  return { oa: saved?.oa || LOCAL_CHULA_LINE.oa, q: LOCAL_CHULA_LINE.q.map((url, i) => saved?.q?.[i] || url) };
}

/* =========================================================================================================== */
export const store = {
  cloud: sc,

  /* the prize board for customers: { threshold, date, webOpen, branches } */
  async board() { return sc ? rpc('spin_public') : { ...load(), records: [], ...(spinOffline ? { webOpen: false } : {}) }; },

  /* ---------- customers (website account = phone number) ---------- */
  async webMine(phone) {
    const p = phoneOf(phone); if (!p) return null;
    if (sc) return rpc('spin_web_mine', { p_phone: p });
    return load().records.find(r => r.src === 'web' && phoneOf(r.acct) === p) || null;
  },
  /* → { record, slots, index }: the wheel turns to `index` of `slots` */
  async webSpin({ phone, name, b }) {
    if (sc) return rpc('spin_web_spin', { p_phone: phoneOf(phone), p_name: name || null, p_branch: b });
    if (spinOffline) throw new Error('ช่วงนี้ปิดหมุนออนไลน์ชั่วคราว ซื้อที่สาขาครบยอด พนักงานหมุนให้ได้เลย');
    const d = load(), p = phoneOf(phone);
    if (d.webOpen === false) throw new Error('ปิดรับการหมุนออนไลน์แล้ว');
    if (d.records.some(r => r.src === 'web' && phoneOf(r.acct) === p)) throw new Error('บัญชีนี้ใช้สิทธิ์หมุนแล้ว');
    const { sl, i, t, gift } = spinOut(d, b);
    const r = { id: 'w' + Date.now().toString(36), at: Date.now(), src: 'web', real: true, acct: p, name: name || null, b, bill: webCode(), amount: null, staff: `ออนไลน์ · ${name || p}`, slot: t, qrViews: 0 };
    if (gift) r.st = 'choose'; else { r.pts = TIERS[t].pts; r.st = 'pts'; }
    d.records.push(r); touchCustomer(d, p, name); persist(d);
    return { record: r, slots: sl, index: i };
  },
  async webChoose({ phone, code, item }) {
    if (sc) return rpc('spin_web_choose', { p_phone: phoneOf(phone), p_code: code, p_item: item });
    const d = load(), r = d.records.find(x => x.src === 'web' && phoneOf(x.acct) === phoneOf(phone) && x.bill === code);
    if (!r) throw new Error('ไม่พบสิทธิ์ของบัญชีนี้');
    localChoose(d, r, item, 'won'); persist(d); return r;
  },

  /* ---------- staff ---------- */
  session: () => sc ? token() : { name: null, role: 'manager', branch: null },
  async login(pin) {
    const p_pin = String(pin || '');
    // remembered device → 30-day server session (spin_staff_remember); falls back to the 14-hour login until that SQL is run
    let r = null;
    if (remembered()) r = await rpc('spin_staff_remember', { p_pin }).catch(e => { if (/spin_staff_remember/.test(e.message)) return null; throw e; });
    if (!r) r = await rpc('spin_staff_login', { p_pin });
    if (r?.error) throw new Error(r.error);
    kset(TK, JSON.stringify(r));
    return r;
  },
  async logout() { const t = token(); kdel(TK); if (sc && t) await rpc('spin_staff_logout', { p_token: t.token }).catch(() => {}); },

  /* everything the desk shows: board (hidden items too) + records + customers */
  async desk() {
    if (sc) return rpc('spin_desk_state', { p_token: tk() });
    const d = deskDrafts().reduce(applyDraft, load());
    return { ...d, customers: customersOf(d) };
  },
  pendingDeskSpins() { return deskDrafts().map(({ id, record }) => ({ id, record })); },
  pendingDeskSpin(branch) { return deskDrafts().find(row => row.record.b === branch) || null; },
  prepareDeskBackup(id) {
    const draft = draftFor(id);
    if (!draft) throw new Error('ไม่พบรายการที่รอบันทึก');
    if (draft.prepared || draft.uploaded) return draft.data;
    const data = applyDraft(load(), draft);
    writeDraft({ ...draft, data, prepared: true });
    return data;
  },
  /* a points spin still waiting for its scan: nothing has been saved or sent yet, so dropping it leaves no trace */
  discardDeskSpin(id) {
    if (draftFor(id)?.data.records.find(r => r.id === id)?.st !== 'pts') throw new Error('ยกเลิกได้เฉพาะรายการที่ยังรอสแกน');
    saveDrafts(deskDrafts().filter(row => row.id !== id));
  },
  reopenSharedGift(id, items) {
    const draft = draftFor(id);
    const record = draft && findRec(draft.data, id);
    if (!record || !draft.data.branches[record.b] || record.st !== 'done') throw new Error('ไม่พบรางวัลที่ให้เลือกใหม่');
    draft.data.branches[record.b].items = items;
    record.st = 'choose';
    delete record.item;
    delete record.itemName;
    delete record.emoji;
    delete record.givenAt;
    delete record.givenBy;
    writeDraft({ ...draft, uploaded: false, prepared: false });
  },
  markDeskBackup(id, data) {
    const draft = draftFor(id);
    if (!draft || JSON.stringify(draft.data) !== JSON.stringify(data)) {
      throw new Error('รายการเปลี่ยนแล้ว กรุณาเปิดหน้าวงล้อใหม่');
    }
    writeDraft({ ...draft, uploaded: true });
  },
  finishDeskSpin(id) {
    const draft = draftFor(id);
    if (!draft?.uploaded) throw new Error('กรุณาส่งไฟล์สำรองขึ้นระบบก่อน');
    persist(applyDraft(load(), draft));
    saveDrafts(deskDrafts().filter(row => row.id !== id));
  },
  async deskSpin({ b, bill, amount, staff, phone, name, sharedItems }) {
    if (sc) return rpc('spin_desk_spin', { p_token: tk(), p_branch: b, p_bill: bill, p_amount: amount, p_staff: staff, p_phone: phoneOf(phone), p_name: name || null });
    assertBranchReady(b);
    const d = load(), p = phoneOf(phone);
    if (sharedItems) d.branches[b].items = structuredClone(sharedItems);
    if (!String(bill || '').trim()) throw new Error('กรอกเลขที่ใบเสร็จ');
    if (p && !/^0\d{8,9}$/.test(p)) throw new Error('เบอร์ลูกค้าไม่ถูกต้อง');
    if (!(amount >= d.threshold)) throw new Error(`ยอดซื้อยังไม่ถึงขั้นต่ำ ฿${Number(d.threshold).toLocaleString('th-TH')}`);
    const u = usedBill(d, bill); if (u && u.src !== 'web') throw new Error(`ใบเสร็จ ${bill} ใช้สิทธิ์แล้ว`);
    if (d.records.some(r => r.src !== 'web' && r.b === b && r.st === 'choose')) throw new Error('มีรางวัลรอลูกค้าเลือกอยู่ เลือกให้เสร็จก่อน');
    const { sl, i, t, gift } = spinOut(d, b, amount);
    const r = { id: 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), at: Date.now(), src: 'desk', real: true, b, bill: String(bill).trim().toUpperCase().replace(/\s+/g, ''), amount, staff, acct: p, name: name || null, slot: t, qrViews: 0 };
    if (gift) r.st = 'choose'; else { r.pts = TIERS[t].pts; r.st = 'pts'; }
    d.records.push(r); touchCustomer(d, p, name); persistDesk(d, r.id);
    return { record: r, slots: sl, index: i };
  },
  async deskChoose({ id, item, by, sharedItems }) {
    if (sc) return rpc('spin_desk_choose', { p_token: tk(), p_id: id, p_item: item });
    const draft = draftFor(id), d = draft?.data || load(), r = findRec(d, id);
    if (!draft) assertBranchReady(r.b);
    if (sharedItems) d.branches[r.b].items = structuredClone(sharedItems);
    localChoose(d, r, item, 'done');
    if (r.st === 'done') Object.assign(r, { givenAt: Date.now(), givenBy: by }); persistDesk(d, id); return r;
  },
  /* → { url, pts, views, record } */
  /* card: undefined = the branch's own card if it has one, else the main OA's; 'main' / 'branch' = the customer's choice */
  async pointsQr(id, card) {
    if (sc) {
      if (!card) return rpc('spin_points_qr', { p_token: tk(), p_id: id });
      return rpc('spin_points_qr_for', { p_token: tk(), p_id: id, p_card: card }).catch(e => {
        if (!/spin_points_qr_for/.test(e.message)) throw e;
        if (card === 'branch') return rpc('spin_points_qr', { p_token: tk(), p_id: id });
        throw new Error('ยังเลือก LINE หลักไม่ได้ ให้ผู้ดูแลรัน SQL 20261220000000_points_card_choice.sql ใน Supabase ก่อน');
      });
    }
    const draft = draftFor(id), d = draft?.data || load(), r = findRec(d, id);
    if (r.st !== 'pts' || !r.pts) throw new Error('รายการนี้ให้แต้มไปแล้ว หรือไม่ใช่รางวัลแต้ม');
    const settings = localLine(load(), r.b);
    const mine = settings?.q?.[r.pts - 1];
    if (card === 'branch' && !mine) throw new Error(`สาขานี้ยังไม่ได้ตั้ง QR ${r.pts} แต้มของ LINE สาขา ใช้ LINE หลักแทน`);
    const own = card === 'main' ? null : mine, url = own || LOCAL_QR[r.pts]; if (!url) throw new Error(`ยังไม่ได้ตั้งค่า QR สำหรับ ${r.pts} แต้ม`);
    r.qrViews = (r.qrViews || 0) + 1; r.qrAt = Date.now();
    r.qrOa = own ? settings.oa : null;
    r.qrJoin = url.startsWith('https://line.me/R/ti/p/');
    if (draft) persistDesk(d, id); else persist(d);
    return { url, oa: own ? settings.oa : null, pts: r.pts, views: r.qrViews, record: r };
  },
  /* per-branch LINE OA: { branch: { oa, cards, q? } } (q = the 4 point links, managers only). Empty before the SQL is run. */
  async lineSetup() {
    if (sc) return rpc('spin_line_setup', { p_token: tk() }).catch(e => { if (/spin_line_setup/.test(e.message)) return {}; throw e; });
    const d = load();
    return Object.fromEntries(Object.keys(d.branches).map(b => {
      const x = localLine(d, b);
      return [b, { oa: x?.oa || null, cards: (x?.q || []).filter(Boolean).length, q: x?.q || [null, null, null] }];
    }));
  },
  async lineSave(b, oa, q) {
    if (sc) return rpc('spin_line_save', { p_token: tk(), p_branch: b, p_oa: oa, p_q: q });
    let o = String(oa || '').trim().toLowerCase(); if (o && o[0] !== '@') o = '@' + o;
    if (o && !/^@[a-z0-9._-]{3,30}$/.test(o)) throw new Error('LINE ID ของ OA ไม่ถูกต้อง (เช่น @378vocgx)');
    const qq = q.map(x => String(x || '').trim() || null);
    qq.forEach((x, i) => { if (x && !/^https:\/\/(liff\.line\.me\/|line\.me\/R\/ti\/p\/@[a-z0-9._-]{3,30}$)/.test(x)) throw new Error(`ลิงก์ QR ${i + 1} แต้ม ต้องเป็น https://liff.line.me/… หรือลิงก์แอดไลน์ https://line.me/R/ti/p/@…`); });
    const d = load(); d.line = { ...(d.line || {}), [b]: { oa: o || null, q: qq } }; persist(d); return this.lineSetup();
  },
  async pointsDone(id, by) {
    if (sc) return rpc('spin_points_done', { p_token: tk(), p_id: id });
    const d = draftFor(id)?.data || load(), r = findRec(d, id); if (r.st !== 'pts') throw new Error('รายการนี้ให้แต้มไปแล้ว');
    Object.assign(r, { st: 'pts-ok', okAt: Date.now(), okBy: by }); persistDesk(d, id); return r;
  },
  async give(id, by) {
    if (sc) return rpc('spin_give', { p_token: tk(), p_id: id });
    const d = load(), r = findRec(d, id); if (r.st !== 'won') throw new Error('รายการนี้มอบของไปแล้ว');
    Object.assign(r, { st: 'done', givenAt: Date.now(), givenBy: by }); persistDesk(d, id); return r;
  },

  /* ---------- managers ---------- */
  async setStock(b, changes, by) {
    if (sc) return rpc('spin_set_stock', { p_token: tk(), p_branch: b, p_changes: changes });
    assertBranchReady(b);
    const d = load(); let n = 0;
    for (const c of changes) { const x = d.branches[b]?.items.find(y => y.id === c.id); if (!x) continue;
      if (c.remaining != null && c.remaining !== x.remaining) { d.adjustments.push({ at: Date.now(), b, id: x.id, from: x.remaining, to: c.remaining, by }); x.remaining = c.remaining; x.original = Math.max(x.original, c.remaining); }
      if (c.tier && TIERS[c.tier]?.gift && c.tier !== x.tier) { d.adjustments.push({ at: Date.now(), b, id: x.id, tierFrom: x.tier, tier: c.tier, by }); x.tier = c.tier; }
      n++; }
    persist(d); return n;
  },
  async hidePrize(b, id, by) {
    if (sc) return rpc('spin_hide_prize', { p_token: tk(), p_branch: b, p_id: id });
    assertBranchReady(b);
    const d = load(), x = d.branches[b]?.items.find(y => y.id === id); if (!x) return;
    x.archived = true; d.adjustments.push({ at: Date.now(), b, id, hide: true, by }); persist(d);
  },
  async addPrize(b, { name, emoji, tier, qty }) {
    if (sc) return rpc('spin_add_prize', { p_token: tk(), p_branch: b, p_name: name, p_emoji: emoji, p_tier: tier, p_qty: qty });
    assertBranchReady(b);
    const d = load(); d.branches[b].items.push({ id: 'x' + Date.now().toString(36), name, emoji: emoji || '🎁', tier, original: qty, remaining: qty }); persist(d);
  },
  /* odds: { mode: 'equal' | 'tier', bands: [{ min, w: { p1: %, … } }] } for one branch */
  async setOdds(b, odds, by) {
    if (sc) return rpc('spin_set_odds', { p_token: tk(), p_branch: b, p_odds: odds });
    const d = load(); if (!d.branches[b]) throw new Error('ไม่พบสาขานี้');
    d.branches[b].odds = odds; d.adjustments.push({ at: Date.now(), b, odds: odds.mode, by }); persist(d);
  },
  async setSettings({ threshold, date, webOpen }) {
    if (sc) return rpc('spin_set_settings', { p_token: tk(), p_threshold: threshold, p_date: date, p_web_open: webOpen });
    const d = load(); Object.assign(d, { threshold, date, webOpen }); persist(d);
  },
};
