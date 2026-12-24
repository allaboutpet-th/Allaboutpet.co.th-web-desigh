/* ---------- back office: 12.12 SPIN & WIN counter (#admin-spin).
   1 receipt = 1 spin. A gift group opens a picker for the customer. Points go out through LINE OA: staff open the QR for that
   one spin on this screen, the customer scans it, staff tick "scanned". The QR is never shown anywhere else, every opening is
   counted, and once ticked it can't be opened again, so one spin can't be scanned over and over.
   Tabs: points + QR, online pickups, customers, history, stock (with each gift's tier), odds per branch, settings. Data: spinStore (Supabase or this browser).
   "จอลูกค้า" blows the wheel up to the whole screen so the customer can watch it turn. ---------- */
import { TIERS, GIFT_TIERS, ids, items, live, inStock, giftsLeft, slots, draw, layout, oddsKeys, oddsOf, equalW, chances, r1, dayKey, wheelSVG, turn, picHTML, winPop, qrPop, slipPop, isJoinLink, tint, canStore, fromFile, save } from './spin.js';
import { store, spinOffline } from './spinStore.js';
import { backupJson, isTest } from './spinBackupFormat.js';
import { LINE_OA, FALLBACK } from './spinConfig.js';
import { RM, esc, toast } from './main.js';
import { sfx } from './sfx.js';
import { xlsx, download } from './xlsx.js';

const fmt = n => Number(n).toLocaleString('th-TH');
const tm = t => new Date(t).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const BK = 'aap-spin1212-branch';
const norm = s => String(s || '').toUpperCase().replace(/[\s-]/g, '');
const ST = { choose: 'รอเลือกของ', won: 'รอรับที่สาขา', pts: 'รอสแกนแต้ม', 'pts-ok': 'รับแต้มแล้ว', done: 'รับของแล้ว' };
const resultOf = r => r.pts ? `+${r.pts} แต้ม` : r.itemName ? `${r.emoji || ''} ${r.itemName}`.trim() : TIERS[r.slot]?.th || r.slot;

/* one row per customer (phone): what they spun, points, gifts, what is still open */
function customers(db) {
  const m = new Map();
  for (const c of db.customers || []) m.set(c.phone, { phone: c.phone, name: c.name, first: c.first, last: c.last, recs: [] });
  for (const r of db.records) { if (!r.acct) continue;
    const c = m.get(r.acct) || (m.set(r.acct, { phone: r.acct, name: null, first: r.at, last: r.at, recs: [] }), m.get(r.acct));
    c.recs.push(r); c.name = c.name || r.name || (r.staff?.startsWith('ออนไลน์ · ') ? r.staff.slice(10) : null);
    c.first = Math.min(c.first || r.at, r.at); c.last = Math.max(c.last || 0, r.at); }
  return [...m.values()].map(c => ({ ...c, pts: c.recs.reduce((a, r) => a + (r.pts || 0), 0), gifts: c.recs.filter(r => r.itemName).length,
    open: c.recs.filter(r => ['choose', 'won', 'pts'].includes(r.st)).length })).sort((a, b) => b.last - a.last);
}

export function mountSpinDesk(root, { who, user, canEdit, log, bar, ic }) {
  let db = null, br = null, real = true, busy = false, rot = 0, pane = 'pts', big = false, choice = null, pendingFile = null;
  let q = '', lf = 'all', openCust = null, alive = true, poll = 0, pin = '';
  let line = {}, lineB = null; /* per-branch LINE OA, the branch whose links are being edited */
  let od = null, odB = null, obi = 0; /* odds draft for branch odB, selected band */
  const form = { bill: '', amount: '', staff: who || store.session()?.name || '', phone: '', name: '' };
  const S = () => store.session();
  const mgr = () => canEdit && (!store.cloud || S()?.role === 'manager');
  let sharedEnabled = null, sharedState = null, sharedKey = '', sharedError = '';
  let sharedRequest = null;
  const SHARED = FALLBACK ? FALLBACK + '/spin' : '/api/spin-shared';
  const B = () => db.branches[br];
  /* central stock per branch: Fashion Island always had one; another branch joins once its main desk sets it up */
  const CK = 'aap_spin_central_';
  const stockOf = b => sharedState ? (sharedState.stock ? sharedState.stock[b] || null : b === 'fashion' ? sharedState.items || null : null) : null;
  const remembered = b => { try { return localStorage.getItem(CK + b) === '1'; } catch { return false; } };
  const isCentral = b => b === 'fashion' || !!stockOf(b) || remembered(b);
  const setStock = (b, items) => {
    if (!sharedState) return;
    if (sharedState.stock) sharedState.stock[b] = items;
    if (b === 'fashion') sharedState.items = items;
  };
  const tracksStock = branch => spinOffline && sharedEnabled === true && !!stockOf(branch);

  async function sharedCall(record) {
    const known = !record && sharedState?.ver ? '?v=' + sharedState.ver : '';
    const response = await fetch(SHARED + known, {
      method: record ? 'POST' : 'GET', cache: 'no-store',
      headers: { ...(sharedKey && { Authorization: 'Bearer ' + sharedKey }),
        ...(record && { 'Content-Type': 'application/json' }) },
      ...(record && { body: JSON.stringify({ record }) }),
      signal: AbortSignal.timeout(22000)
    });
    const result = await response.json().catch(() => null);
    if (!response.ok) {
      if (result?.enabled) sharedEnabled = true;
      throw Object.assign(new Error(result?.error || 'โหลดข้อมูลกลางไม่ได้'), {
        status: response.status, code: result?.code, items: result?.items
      });
    }
    return result;
  }

  async function syncShared() {
    if (!spinOffline) return;
    if (!sharedRequest) sharedRequest = (async () => {
      try {
        const result = await sharedCall();
        if (result.same) return true;
        sharedEnabled = result.enabled === true;
        sharedState = sharedEnabled ? result : null;
        sharedError = sharedState?.archiveAvailable === false ? 'กำลังแสดงประวัติสำรองที่อ่านได้ล่าสุด' : '';
        for (const [b, items] of Object.entries(sharedState?.stock || {})) {
          if (items) try { localStorage.setItem(CK + b, '1'); } catch {}
        }
        return true;
      } catch (error) {
        if (error.status === 401) { sharedKey = ''; sharedState = null; }
        sharedError = error.message;
        return false;
      }
    })().finally(() => { sharedRequest = null; });
    return sharedRequest;
  }

  function mergedHistory() {
    const rows = new Map((sharedState?.records || []).map(record => [record.id, record]));
    for (const record of officialRecords()) {
      const central = rows.get(record.id);
      rows.set(record.id, central ? { ...record, ...central } : record);
    }
    return [...rows.values()];
  }
  const oaOf = b => line[b]?.oa || null;
  /* a branch with its own OA and point cards (จุฬา): the customer picks the main OA's card or the branch's */
  const two = b => !!(line[b]?.oa && line[b]?.cards > 0);
  const failedBackupPreparation = new Set();
  const lastCard = {}; /* record id → the card whose QR was shown, so step 2 opens the same OA */
  const qrActs = rec => two(rec.b)
    ? [{ label: `สะสม +${rec.pts} แต้ม · LINE หลัก (กลุ่มใหญ่) ${LINE_OA.id}`, primary: true, cls: 'line', onClick: () => setTimeout(() => openQr(rec.id, 'main')) },
       { label: `สะสม +${rec.pts} แต้ม · LINE สาขา${db.branches[rec.b]?.name || ''} ${line[rec.b].oa}`, primary: true, cls: 'line2', onClick: () => setTimeout(() => openQr(rec.id, 'branch')) }, { label: 'ไว้ทีหลัง' }]
    : [{ label: 'แสดง QR รับแต้ม', primary: true, onClick: () => setTimeout(() => openQr(rec.id)) }, { label: 'ไว้ทีหลัง' }];
  const fail = e => { sfx('error'); if (e?.auth) { db = null; paint(); } toast(e?.message || 'ทำรายการไม่สำเร็จ'); };

  async function refresh() {
    try { db = await store.desk(); } catch (e) { if (e.auth) { db = null; return paint(); } toast(e.message); return; }
    line = await store.lineSetup().catch(() => line);
    const own = S()?.branch;
    if (!br) { try { br = localStorage.getItem(BK); } catch {} }
    if (own && db.branches[own]) br = own;
    if (!br) br = store.pendingDeskSpins()[0]?.record.b;
    for (const b of Object.keys(db.branches)) { const items = stockOf(b); if (items) db.branches[b].items = items; }
    if (!db.branches[br]) br = ids(db).includes('ekkamai') ? 'ekkamai' : ids(db)[0];
    paint();
    return true;
  }
  const officialRecords = () => {
    const pendingIds = new Set(store.pendingDeskSpins().map(draft => draft.id));
    return db.records.filter(r => !pendingIds.has(r.id) && r.real !== false);
  };
  const pendingRec = () => db.records.find(r => r.src !== 'web' && r.st === 'choose' && r.b === br);
  const hit = r => !q || [r.bill, r.acct, r.name, r.staff, r.itemName].some(v => norm(v).includes(norm(q)));

  /* ---------- PIN lock (Supabase mode) ---------- */
  function paintLock() {
    root.innerHTML = bar('วงล้อ 12.12', '') + `<div class="spk"><article class="spk__card">
      <p class="spk__k">ฐานข้อมูลออนไลน์ · Supabase</p><h2>ใส่ PIN พนักงาน</h2><p>PIN เดียวใช้ได้ทั้งกะ ปิดเบราว์เซอร์แล้วต้องใส่ใหม่</p>
      <div class="spk__dots" aria-hidden="true">${Array.from({ length: 6 }, (_, i) => `<i class="${i < pin.length ? 'on' : ''}"></i>`).join('')}</div>
      <input id="spkIn" class="spk__in" type="password" inputmode="numeric" autocomplete="one-time-code" maxlength="12" aria-label="PIN พนักงาน" value="${esc(pin)}">
      <div class="spk__pad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'].map(k => `<button type="button" data-k="${k}"${k === 'ok' ? ' class="ok"' : ''}>${k === 'del' ? 'ลบ' : k === 'ok' ? 'เข้าใช้' : k}</button>`).join('')}</div>
      <p class="spd__err" id="spkErr" role="alert"></p></article></div>`;
    const inp = root.querySelector('#spkIn'), dots = () => root.querySelectorAll('.spk__dots i').forEach((d, i) => d.classList.toggle('on', i < pin.length));
    const go = async () => { if (pin.length < 4) { root.querySelector('#spkErr').textContent = 'PIN อย่างน้อย 4 หลัก'; return; }
      root.querySelectorAll('.spk__pad button').forEach(b => b.disabled = true);
      try { const s = await store.login(pin); pin = ''; if (!form.staff) form.staff = s.name || ''; log('spin', `เข้าใช้วงล้อด้วย PIN (${s.name})`); sfx('pop'); await refresh(); }
      catch (e) { pin = ''; sfx('error'); paintLock(); root.querySelector('#spkErr').textContent = e.message; } };
    inp.oninput = () => { pin = inp.value.replace(/\D/g, '').slice(0, 12); inp.value = pin; dots(); };
    inp.onkeydown = e => { if (e.key === 'Enter') go(); };
    root.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const k = b.dataset.k; sfx('tap');
      if (k === 'ok') return go(); pin = k === 'del' ? pin.slice(0, -1) : (pin + k).slice(0, 12); inp.value = pin; dots(); });
    inp.focus();
  }

  function paint() {
    if (!alive) return;
    if (store.cloud && !S()) return paintLock();
    if (!db) { root.innerHTML = bar('วงล้อ 12.12', '') + '<p class="empty">กำลังโหลด…</p>'; return; }
    const today = dayKey(Date.now()), recs = db.records.filter(r => r.real !== false);
    const staged = store.pendingDeskSpin(br)?.record;
    const spunToday = officialRecords().filter(r => r.b === br && dayKey(r.at) === today).length, ptsWait = recs.filter(r => r.st === 'pts');
    const webWait = recs.filter(r => r.src === 'web' && r.b === br && r.st === 'won'), cs = customers({ ...db, records: officialRecords() }), pend = pendingRec(), s = S();
    root.innerHTML = bar('วงล้อ 12.12', `<div class="adm__tools">
        <span class="spd__src ${store.cloud ? 'on' : ''}" title="${store.cloud ? 'ข้อมูลอยู่บน Supabase ทุกเครื่องเห็นตรงกัน' : 'ข้อมูลอยู่ในเบราว์เซอร์เครื่องนี้'}"><i></i>${store.cloud ? `ออนไลน์ · ${esc(s?.name || '')}` : 'เครื่องนี้'}</span>
        <button type="button" class="abtn line" data-act="join">${ic('M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2z')}QR แอดไลน์</button>
        <button type="button" class="abtn y" data-act="big">${ic('M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5')}จอลูกค้า</button>
        <button type="button" class="abtn" data-act="xlsx">${ic('M12 3v12M7 10l5 5 5-5M4 21h16')}Excel</button>
        <button type="button" class="abtn" data-act="sync">${ic('M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5')}รีเฟรชวงล้อ</button>
        ${store.cloud ? `<button type="button" class="abtn" data-act="lock">${ic('M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3')}ล็อก</button>`
          : `<button type="button" class="abtn" data-act="json">${ic('M12 3v12M7 10l5 5 5-5M4 21h16')}สำรอง JSON</button><label class="abtn">${ic('M12 21V9M7 14l5-5 5 5M4 3h16')}นำเข้า<input type="file" accept=".json,application/json" id="spdFile" hidden></label>`}</div>`) + `
      ${pendingFile ? `<div class="spd__ask" role="alert"><p><b>แทนที่ข้อมูลทั้งหมดด้วยไฟล์ "${esc(pendingFile.name)}"?</b> ${pendingFile.d.records.length ? `มีประวัติ ${fmt(pendingFile.d.records.length)} รายการ` : 'ไฟล์นี้ไม่มีประวัติ เริ่มกิจกรรมใหม่'} · ข้อมูลเดิมบนเครื่องนี้จะหายไป</p><button type="button" class="abtn y" data-act="restoreOk">แทนที่</button><button type="button" class="abtn" data-act="restoreNo">ยกเลิก</button></div>` : ''}
      ${store.cloud || canStore() ? '' : '<p class="spd__warn">เบราว์เซอร์นี้บันทึกข้อมูลไม่ได้ (โหมดส่วนตัว?) ห้ามใช้บันทึกสิทธิ์จริง</p>'}
      ${pend ? `<div class="spd__ask hot" role="alert"><p><b>มีรางวัลรอลูกค้าเลือก</b> รายการ ${esc(pend.bill)} · ${TIERS[pend.slot].th}</p><button type="button" class="abtn y" data-act="choose">เลือกรางวัล</button></div>` : ''}
      ${staged?.st === 'pts' ? `<div class="spd__ask hot" role="alert"><p><b>หมุนแล้ว รอสแกน QR</b> รายการ ${esc(staged.bill)}</p><button type="button" class="abtn y" data-act="resumePoints">เปิด QR ของรายการนี้</button>${mgr() ? '<button type="button" class="abtn" data-act="dropPoints">ยกเลิกรายการ (ผู้จัดการ)</button>' : ''}</div>` : ''}
      ${staged && ['pts-ok', 'done'].includes(staged.st) ? `<div class="spd__ask hot" role="alert"><p><b>มีรายการรอบันทึก</b> รายการ ${esc(staged.bill)} ของสาขา${esc(B().name)}</p><button type="button" class="abtn y" data-act="resumeBackup">กลับไปบันทึกผล</button></div>` : ''}
      ${spinOffline && (sharedEnabled || sharedError) ? `<div class="spd__ask" aria-live="polite">
        <p><b>${sharedState ? 'ประวัติกลาง · ' + (stockOf(br) ? 'สต็อกกลาง' + esc(B()?.name || '') : 'สาขานี้ยังใช้สต็อกในเครื่อง') : 'ข้อมูลกลางวงล้อ'}</b> ${esc(sharedError)}</p>
        ${sharedState?.canWrite && sharedState.stock && !stockOf(br) && B() ? '<button type="button" class="abtn" data-act="sharedInit">ตั้งสต็อกกลางจากเครื่องนี้</button>' : ''}
        ${sharedState ? (sharedState.open ? '' : '<button type="button" class="abtn" data-act="sharedLock">เปลี่ยนรหัสข้อมูลกลาง</button>')
          : sharedEnabled ? '<form id="spdShared"><label>รหัสข้อมูลกลาง <input type="password" name="key" required autocomplete="off"></label> <button class="abtn y">ปลดล็อก</button></form>'
            : '<button type="button" class="abtn" data-act="sharedRefresh">ลองเชื่อมใหม่</button>'}</div>` : ''}
      <div class="kpis k6 spd__k">
        <div class="kpi big"><span>หมุนจริงวันนี้ · ${esc(B().name)}</span><b class="disp">${fmt(spunToday)}</b></div>
        <div class="kpi"><span>ของรางวัลเหลือ · ${esc(B().name)}</span><b class="disp">${fmt(giftsLeft(db, br))}</b></div>
        <div class="kpi ${ptsWait.length ? 'warn' : ''}"><span>แต้มรอสแกน LINE</span><b class="disp">${fmt(ptsWait.length)}</b></div>
        <div class="kpi"><span>ลูกค้าที่ร่วมสนุก</span><b class="disp">${fmt(cs.length)}</b></div>
      </div>
      <div class="spd">
        <article class="acard spd__stage${big ? ' big' : ''}" id="spdStage">
          <header class="spd__sh"><div class="spd__seg" role="group" aria-label="สาขา">${ids(db).map(b => `<button type="button" data-b="${b}" aria-pressed="${b === br}"${s?.branch && s.branch !== b ? ' disabled' : ''}>${esc(db.branches[b].name)}</button>`).join('')}</div>
            <button type="button" class="spd__x" data-act="big" aria-label="ปิดจอลูกค้า">✕</button></header>
          <p class="spd__bigt disp" aria-hidden="true">12.12 SPIN &amp; WIN</p>
          <div class="spd__w" id="spdW">${wheelSVG(slots(db, br), { id: 'spdRot' })}</div>
          <p class="spd__res" id="spdRes" role="status" aria-live="polite">${real ? 'โหมดจริง: กรอกยอดซื้อแล้วกดหมุน' : 'โหมดทดลอง: ใช้สำเนาสต็อก แล้วส่งรายงานทดลอง'}</p>
          <button type="button" class="spd__go" id="spdGo"${pend || (real && staged) ? ' disabled' : ''}>${real ? 'ตรวจสิทธิ์แล้วหมุน' : 'หมุนทดลอง'}</button>
        </article>
        <article class="acard spd__form">
          <header class="acard__hd"><div><h2>รับสิทธิ์หมุน</h2><p>ยอดซื้อครบ ฿${fmt(db.threshold)} = 1 สิทธิ์ · กรอกแค่ยอด</p></div><a class="abtn sm" href="./guide.html" target="_blank" rel="noopener">${ic('M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5M9 7h6')}คู่มือ</a></header>
          <ol class="spd__steps" aria-label="ขั้นตอน"><li><b>1</b>กรอกยอด</li><li><b>2</b>กดหมุน</li><li><b>3</b>ให้รางวัล</li><li><b>4</b>QR ส่งสลิป</li></ol>
          <div class="spd__mode" role="group" aria-label="โหมด"><button type="button" data-mode="0" aria-pressed="${!real}">ทดลอง</button><button type="button" data-mode="1" aria-pressed="${real}">บันทึกสิทธิ์จริง</button></div>
          <label class="spd__f"><span>ยอดซื้อ (บาท)</span><input id="spdAmt" type="number" inputmode="decimal" min="0" step="0.01" placeholder="${db.threshold}" value="${esc(form.amount)}"${real ? '' : ' disabled'}></label>
          <div class="spd__two"><label class="spd__f"><span>เบอร์ลูกค้า <i>ไม่บังคับ</i></span><input id="spdPh" type="tel" inputmode="tel" maxlength="12" autocomplete="off" placeholder="08x xxx xxxx" value="${esc(form.phone)}"${real ? '' : ' disabled'}></label>
          <label class="spd__f"><span>ชื่อลูกค้า <i>ไม่บังคับ</i></span><input id="spdNm" maxlength="40" autocomplete="off" value="${esc(form.name)}"${real ? '' : ' disabled'}></label></div>
          <label class="spd__f"><span>พนักงาน</span><input id="spdStaff" maxlength="60" autocomplete="off" value="${esc(form.staff)}"${real ? '' : ' disabled'}></label>
          <p class="spd__err" id="spdErr" role="alert"></p>
          <button type="button" class="spd__go spd__go2" id="spdGo2"${pend || (real && staged) ? ' disabled' : ''}>${real ? 'ตรวจสิทธิ์แล้วหมุน' : 'หมุนทดลอง'}</button>
          <p class="spd__hint">${store.cloud ? 'ข้อมูลรวมทุกสาขาบน Supabase · ใส่เบอร์เพื่อเก็บประวัติลูกค้า' : spinOffline ? 'ใช้เครื่องหลักของสาขา · ส่งไฟล์สำรองก่อนบันทึกผลหมุนจริง' : 'ข้อมูลอยู่เฉพาะเครื่องนี้ ใช้เครื่องหลักเครื่องเดียวต่อสาขา และสำรอง JSON ทุกสิ้นวัน'}</p>
        </article>
      </div>
      <article class="acard spd__tabs">
        <div class="spd__tabbar" role="tablist">${[['pts', `แต้ม · QR LINE`, ptsWait.length], ['web', 'รับของออนไลน์', webWait.length], ['cust', 'ลูกค้า', cs.length], ['log', 'ประวัติ'], ['stock', 'ของรางวัล'], ['odds', 'โอกาส %'], ['set', 'ตั้งค่า']].map(([k, l, n]) => `<button type="button" role="tab" data-pane="${k}" aria-selected="${pane === k}">${l}${n != null ? `<em>${fmt(n)}</em>` : ''}</button>`).join('')}</div>
        ${['pts', 'web', 'cust', 'log'].includes(pane) ? `<div class="spd__find"><input id="spdQ" type="search" placeholder="${pane === 'cust' ? 'ค้นหาชื่อ หรือเบอร์' : 'ค้นหาโค้ด W… เลขรายการ เบอร์ หรือชื่อ'}" value="${esc(q)}" aria-label="ค้นหา">${pane === 'log' ? `<div class="spd__chips" role="group" aria-label="กรอง">${[['all', 'ทั้งหมด'], ['pts', 'แต้ม'], ['gift', 'ของรางวัล'], ['open', 'ยังไม่เสร็จ'], ['web', 'ออนไลน์']].map(([k, l]) => `<button type="button" data-lf="${k}" aria-pressed="${lf === k}">${l}</button>`).join('')}</div>` : ''}</div>` : ''}
        <div class="spd__pane">${({ pts: paneP, web: paneW, cust: paneC, stock: paneS, odds: paneO, log: paneL, set: paneSet })[pane](ptsWait, webWait, cs)}</div>
      </article>`;
    document.getElementById('spdRot').style.transform = `rotate(${rot}deg)`;
    document.body.classList.toggle('spd-big', big);
    wire();
  }

  const who2 = r => r.src === 'web' ? `ออนไลน์${r.name ? ' · ' + esc(r.name) : ''}` : esc(r.staff || '');
  const paneP = l => { l = l.filter(hit).slice().sort((a, b) => b.at - a.at);
    const L = line[br], miss = L?.oa && L.cards < 3 ? `<p class="spd__warn" role="note">สาขา${esc(B().name)} ใช้ LINE OA ${esc(L.oa)} แต่ตั้ง QR รับแต้มไว้ ${L.cards}/3 ค่า ${mgr() ? 'ใส่ลิงก์ที่แท็บ "ตั้งค่า"' : 'แจ้งผู้จัดการให้ใส่ลิงก์'} ระหว่างนี้แต้มค่าที่ยังไม่ได้ตั้งจะเข้า OA หลัก @514zlsyy</p>` : '';
    return miss + `<p class="spd__hint">ลูกค้ายื่นมือถือมา: ① เปิด QR ของรายการนั้นให้สแกนด้วย LINE แล้วกด "สแกนแล้ว" (QR ซ่อนเองใน 60 วิ เปิดไม่ได้อีกหลังยืนยัน) ② จอจะขึ้น QR แอดไลน์ บอกลูกค้าส่งสลิปในแชทเพื่อรับแต้มเพิ่ม</p>` + (l.length ? `<ul class="spd__q">${l.map(r => `<li><span class="spd__pt disp" style="--c:${TIERS['p' + Math.min(3, r.pts)]?.c}">+${r.pts}</span><div><b>${r.src === 'web' ? 'โค้ด' : 'รายการ'} ${esc(r.bill)}</b><small>${esc(db.branches[r.b]?.name || r.b)} · ${tm(r.at)} · ${who2(r)}${r.acct ? ` · ${esc(r.acct)}` : ''}${r.qrViews ? ` · <i class="spd__tag">เปิด QR แล้ว ${r.qrViews} ครั้ง</i>` : ''}</small></div><div class="spd__acts">${two(r.b) ? `<button type="button" class="abtn line" data-qr="${esc(r.id)}" data-card="main">${ic('M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2')}+${r.pts} แต้ม · LINE หลัก (กลุ่มใหญ่)<small>${esc(LINE_OA.id)}</small></button><button type="button" class="abtn line2" data-qr="${esc(r.id)}" data-card="branch">${ic('M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2')}+${r.pts} แต้ม · LINE สาขา${esc(db.branches[r.b]?.name || '')}<small>${esc(line[r.b].oa)}</small></button>`
          : `<button type="button" class="abtn line" data-qr="${esc(r.id)}">${ic('M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2')}แสดง QR</button>`}${r.qrViews ? `<button type="button" class="abtn sm" data-ok="${esc(r.id)}">สแกนแล้ว</button>` : ''}</div></li>`).join('')}</ul>` : `<p class="empty">${q ? 'ไม่พบรายการที่ค้นหา' : 'ไม่มีแต้มรอสแกน'}</p>`); };
  const paneW = (_, l) => { l = l.filter(hit);
    return `<p class="spd__hint">สมาชิกที่หมุนออนไลน์แล้วเลือกรับของที่สาขา${esc(B().name)} ตรวจโค้ดกับมือถือลูกค้า แล้วกดมอบของ</p>` + (l.length ? `<ul class="spd__q">${l.map(r => { const x = B().items.find(y => y.id === r.item) || { id: r.item, emoji: r.emoji }; return `<li>${picHTML(x, 'sm')}<div><b>${esc(r.itemName)}</b><small>โค้ด <b>${esc(r.bill)}</b> · ${who2(r)} · ${esc(r.acct || '')}</small></div><button type="button" class="abtn y" data-give="${esc(r.id)}">มอบของแล้ว</button></li>`; }).join('')}</ul>` : `<p class="empty">${q ? 'ไม่พบรายการที่ค้นหา' : 'ไม่มีของรอรับ'}</p>`); };
  const paneC = (_, __, cs) => { const l = cs.filter(c => !q || norm(c.phone).includes(norm(q)) || norm(c.name).includes(norm(q)));
    const anon = db.records.filter(r => !r.acct && r.real !== false).length;
    return (l.length ? `<ul class="spc">${l.slice(0, 300).map(c => `<li class="${openCust === c.phone ? 'open' : ''}"><button type="button" class="spc__row" data-cust="${esc(c.phone)}" aria-expanded="${openCust === c.phone}">
        <span class="spc__av" aria-hidden="true">${esc((c.name || '#').trim().charAt(0))}</span>
        <span class="spc__who"><b>${esc(c.name || 'ไม่ระบุชื่อ')}</b><small>${esc(c.phone)} · ล่าสุด ${tm(c.last)}</small></span>
        <span class="spc__st"><b class="disp">${c.recs.length}</b><small>ครั้ง</small></span><span class="spc__st"><b class="disp">${c.pts}</b><small>แต้ม</small></span><span class="spc__st"><b class="disp">${c.gifts}</b><small>ของ</small></span>
        ${c.open ? `<i class="spd__tag">ค้าง ${c.open}</i>` : '<i class="spd__tag ok">ครบ</i>'}</button>
        ${openCust === c.phone ? `<ol class="spc__recs">${c.recs.slice().sort((a, b) => b.at - a.at).map(r => `<li><span>${tm(r.at)}</span><span>${esc(db.branches[r.b]?.name || r.b)}</span><span>${r.src === 'web' ? 'ออนไลน์' : 'หน้าร้าน'} · ${esc(r.bill)}</span><b>${esc(resultOf(r))}</b><i class="spd__tag${['pts-ok', 'done'].includes(r.st) ? ' ok' : ''}">${ST[r.st] || r.st}</i></li>`).join('')}</ol>` : ''}</li>`).join('')}</ul>` : `<p class="empty">${q ? 'ไม่พบลูกค้าที่ค้นหา' : 'ยังไม่มีลูกค้า ใส่เบอร์ตอนรับสิทธิ์เพื่อเก็บประวัติ'}</p>`)
      + (anon ? `<p class="spd__hint">มีอีก ${fmt(anon)} สิทธิ์ที่ไม่ได้ใส่เบอร์ลูกค้า (ดูในประวัติ)</p>` : ''); };
  const paneS = () => { const ed = mgr() && !tracksStock(br); return `<ul class="spd__stock">${items(db, br).map(x => { const T = TIERS[x.tier]; return `<li class="${x.active === false ? 'off' : ''}"><span class="spd__gi" style="--c:${tint(T)}">${esc(x.emoji)}</span><div><b>${esc(x.name)}</b><small>${ed ? '' : T.th + ' · '}ตั้งต้น ${fmt(x.original)}</small></div>
      ${ed ? `<label class="spd__tier" style="--c:${tint(T)}"><span class="sr">ระดับ ${esc(x.name)}</span><select data-tier="${esc(x.id)}">${giftTiers().map(t => `<option value="${t}"${t === x.tier ? ' selected' : ''}>${TIERS[t].th}</option>`).join('')}</select></label><input type="number" min="0" max="99999" step="1" value="${x.remaining}" data-q="${esc(x.id)}" aria-label="คงเหลือ ${esc(x.name)}"><button type="button" class="spd__mini" data-hide="${esc(x.id)}">ซ่อน</button>` : `<b class="disp spd__n">${fmt(x.remaining)}</b>`}</li>`; }).join('')}</ul>
    ${ed ? `<div class="spd__row"><button type="button" class="abtn y" data-act="saveStock">บันทึกจำนวนและระดับ</button></div>
    <details class="spd__add"><summary>เพิ่มของรางวัลให้สาขา${esc(B().name)}</summary><div class="spd__addg">
      <label class="spd__f"><span>ชื่อ</span><input id="spdNN" maxlength="80"></label><label class="spd__f"><span>ไอคอน</span><input id="spdNE" maxlength="8" value="🎁"></label>
      <label class="spd__f"><span>กลุ่ม</span><select id="spdNT">${giftTiers().map(t => `<option value="${t}">${TIERS[t].th}</option>`).join('')}</select></label>
      <label class="spd__f"><span>จำนวน</span><input id="spdNQ" type="number" min="1" max="99999" value="1"></label></div>
      <button type="button" class="abtn" data-act="addItem">เพิ่มรายการ</button></details>` : `<p class="spd__hint">${store.cloud ? 'แก้จำนวนของได้ด้วย PIN ผู้จัดการ' : 'บัญชีของคุณดูได้อย่างเดียว'}</p>`}`; };
  const giftTiers = () => br === 'ekkamai' ? ['basic', 'special', 'grand'] : GIFT_TIERS;

  /* ---------- odds: equal slots, or a % per group that can step up with the receipt total ---------- */
  const draft = () => { if (odB !== br || !od) { od = JSON.parse(JSON.stringify(oddsOf(db, br))); odB = br; obi = 0; } return od; };
  const sum = w => r1(oddsKeys(br).reduce((a, k) => a + (+w[k] || 0), 0));
  const bandName = (o, i) => i === 0 ? `฿${fmt(db.threshold)} ขึ้นไป` : `฿${fmt(o.bands[i].min)} ขึ้นไป`;
  const barHTML = w => { const t = sum(w) || 1; return oddsKeys(br).map(k => { const v = +w[k] || 0, T = TIERS[k];
    return v > 0 ? `<i style="--c:${T.c};--k:${T.ink};flex:${v / t}" title="${T.th} ${v}%"><span>${v >= 10 ? `${T.short} ${v}%` : ""}</span></i>` : ''; }).join(''); };
  const paneO = () => {
    const o = draft(), ed = mgr(), L = layout(br), tier = o.mode === 'tier', bi = Math.min(obi, o.bands.length - 1), b = o.bands[bi], w = tier ? b.w : equalW(br);
    const now = chances(db, br, tier ? (bi ? b.min : null) : null), sold = oddsKeys(br).filter(k => TIERS[k].gift && !(now[k] > 0));
    const s0 = sum(w), good = Math.abs(s0 - 100) < .05;
    return `<div class="spo">
      <div class="spo__mode" role="radiogroup" aria-label="รูปแบบโอกาส">
        <button type="button" role="radio" data-om="equal" aria-checked="${!tier}"${ed ? '' : ' disabled'}><i aria-hidden="true">⚖️</i><b>เท่ากันทุกช่อง</b><small>12 ช่อง ช่องละ 8.3% ทุกยอดซื้อ</small></button>
        <button type="button" role="radio" data-om="tier" aria-checked="${tier}"${ed ? '' : ' disabled'}><i aria-hidden="true">🎯</i><b>ตั้ง % ตามระดับ</b><small>ยอดซื้อสูง ให้โอกาสดีขึ้นได้</small></button>
      </div>
      ${tier ? `<div class="spo__bands" role="tablist" aria-label="ขั้นยอดซื้อ">${o.bands.map((x, i) => `<button type="button" role="tab" data-ob="${i}" aria-selected="${i === bi}"><small>ขั้น ${i + 1}</small>${bandName(o, i)}</button>`).join('')}
        ${ed && o.bands.length < 4 ? `<button type="button" class="spo__add" data-oa="add">+ เพิ่มขั้นยอดซื้อ</button>` : ''}</div>
        ${bi > 0 ? `<div class="spo__min"><label class="spd__f"><span>ขั้นนี้ใช้กับยอดซื้อตั้งแต่ (บาท)</span><input id="spoMin" type="number" min="${db.threshold + 1}" step="1" value="${b.min}"${ed ? '' : ' disabled'}></label>${ed ? `<button type="button" class="spd__mini" data-oa="del">ลบขั้นนี้</button>` : ''}</div>`
          : `<p class="spd__hint">ขั้นแรกใช้กับทุกบิลตั้งแต่ยอดขั้นต่ำ ฿${fmt(db.threshold)} และหมุนออนไลน์${o.bands.length > 1 ? ' · บิลที่ถึงขั้นถัดไปจะใช้ % ของขั้นนั้นแทน' : ''}</p>`}` : ''}
      <div class="spo__bar" id="spoBar" aria-hidden="true">${barHTML(w)}</div>
      <ul class="spo__rows">${oddsKeys(br).map(k => { const T = TIERS[k], n = L.filter(x => x === k).length, v = +w[k] || 0, out = sold.includes(k);
        return `<li style="--c:${tint(T)}"><span class="spo__sw" style="--c:${T.c};--k:${T.ink}">${T.pts ? `<b class="disp">${T.pts}</b>` : esc(T.short)}</span>
          <div><b>${T.th}</b><small>${n} ช่อง${out ? ' · <em>ของหมด ตกเป็น 1 แต้ม</em>' : ''}</small></div>
          ${tier && ed ? `<input type="range" min="0" max="100" step="0.5" value="${v}" data-ok-r="${k}" aria-label="% ${T.th}"><label class="spo__n"><input type="number" min="0" max="100" step="0.1" value="${v}" data-ok-n="${k}" aria-label="% ${T.th}"><span>%</span></label>`
            : `<span class="spo__meter"><i style="width:${Math.min(100, v)}%"></i></span><b class="disp spo__v">${v}%</b>`}</li>`; }).join('')}</ul>
      <div class="spo__foot"><p class="spo__tot${good ? ' ok' : ''}" id="spoTot">รวม <b class="disp">${s0}%</b> <span>${good ? 'ครบ 100 พอดี' : 'ต้องรวมให้ได้ 100%'}</span></p>
        ${tier && ed ? `<button type="button" class="spd__mini" data-oa="fit">ปรับให้รวม 100%</button><button type="button" class="spd__mini" data-oa="even">เริ่มจากค่าเท่ากัน</button>` : ''}</div>
      ${ed ? `<div class="spd__row"><button type="button" class="abtn y" data-act="saveOdds">บันทึกโอกาส · ${esc(B().name)}</button></div>` : `<p class="spd__hint">${store.cloud ? 'ตั้งโอกาสได้ด้วย PIN ผู้จัดการ' : 'บัญชีของคุณดูได้อย่างเดียว'}</p>`}
      <p class="spd__hint">วงล้อยังแบ่ง 12 ช่องเท่าเดิม แต่ระบบสุ่มตาม % ที่ตั้งไว้ (สุ่มบนเซิร์ฟเวอร์) ของรางวัลกลุ่มไหนหมด % ของกลุ่มนั้นจะออกเป็น 1 แต้มแทน</p>
    </div>`;
  };
  function wireOdds() {
    const $ = s => root.querySelector(s); if (!$('.spo')) return;
    const o = draft(), b = () => o.bands[Math.min(obi, o.bands.length - 1)];
    const live2 = () => { const w = b().w, s0 = sum(w), good = Math.abs(s0 - 100) < .05; $('#spoBar').innerHTML = barHTML(w);
      const t = $('#spoTot'); t.classList.toggle('ok', good); t.innerHTML = `รวม <b class="disp">${s0}%</b> <span>${good ? 'ครบ 100 พอดี' : 'ต้องรวมให้ได้ 100%'}</span>`; };
    root.querySelectorAll('[data-om]').forEach(x => x.onclick = () => { const m = x.dataset.om; if (m === o.mode) return; sfx('toggle');
      o.mode = m; if (m === 'tier' && !(o.bands[0]?.w && sum(o.bands[0].w))) o.bands = [{ min: 0, w: equalW(br) }]; obi = 0; paint(); });
    root.querySelectorAll('[data-ob]').forEach(x => x.onclick = () => { obi = +x.dataset.ob; sfx('tap'); paint(); });
    root.querySelectorAll('[data-ok-r],[data-ok-n]').forEach(i => i.oninput = () => { const k = i.dataset.okR || i.dataset.okN, v = Math.max(0, Math.min(100, r1(+i.value || 0)));
      b().w[k] = v; const pair = root.querySelector(i.dataset.okR ? `[data-ok-n="${k}"]` : `[data-ok-r="${k}"]`); if (pair) pair.value = v; live2(); });
    const mi = $('#spoMin'); if (mi) mi.onchange = () => { b().min = Math.max(db.threshold + 1, Math.round(+mi.value || 0)); paint(); };
    root.querySelectorAll('[data-oa]').forEach(x => x.onclick = () => { const a = x.dataset.oa; sfx('tap');
      if (a === 'add') { const last = o.bands.reduce((m, y) => Math.max(m, y.min), db.threshold); o.bands.push({ min: Math.ceil((last + db.threshold) / 500) * 500 + (last < db.threshold * 2 ? 1000 : 0), w: { ...b().w } }); o.bands.sort((p, c) => p.min - c.min); obi = o.bands.length - 1; }
      if (a === 'del') { o.bands.splice(obi, 1); obi = Math.max(0, obi - 1); }
      if (a === 'even') b().w = equalW(br);
      if (a === 'fit') { const w = b().w, t = sum(w); if (!(t > 0)) b().w = equalW(br); else { const ks = oddsKeys(br); ks.forEach(k => w[k] = r1((+w[k] || 0) * 100 / t)); const big = ks.reduce((m, k) => (+w[k] > +w[m] ? k : m), ks[0]); w[big] = r1(w[big] + 100 - sum(w)); } }
      paint(); });
  }
  const paneL = () => { const l = mergedHistory().filter(hit).filter(r => lf === 'all' || (lf === 'pts' ? r.pts : lf === 'gift' ? !r.pts : lf === 'web' ? r.src === 'web' : ['choose', 'won', 'pts'].includes(r.st))).slice().sort((a, b) => b.at - a.at);
    return l.length ? `<div class="spd__tbl"><table><thead><tr><th>เวลา</th><th>สาขา</th><th>รายการ / โค้ด</th><th>ยอด</th><th>ลูกค้า</th><th>ผล</th><th>สถานะ</th><th>พนักงาน</th></tr></thead><tbody>${l.slice(0, 300).map(r => `<tr><td>${tm(r.at)}</td><td>${esc(db.branches[r.b]?.name || r.b)}</td><td>${esc(r.bill)}</td><td>${r.amount == null ? 'ออนไลน์' : '฿' + fmt(r.amount)}</td><td>${esc(r.name || '')} ${esc(r.acct || '')}</td><td>${esc(resultOf(r))}</td><td><i class="spd__tag${['pts-ok', 'done'].includes(r.st) ? ' ok' : ''}">${ST[r.st] || r.st}</i>${r.qrViews ? ` <small>QR ${r.qrViews}×</small>` : ''}</td><td>${esc(r.okBy || r.givenBy || r.staff || '')}</td></tr>`).join('')}</tbody></table></div>${l.length > 300 ? `<p class="spd__hint">แสดง 300 จาก ${fmt(l.length)} รายการ ดาวน์โหลด Excel เพื่อดูทั้งหมด</p>` : ''}` : `<p class="empty">${q || lf !== 'all' ? 'ไม่พบรายการ' : 'ยังไม่มีการใช้สิทธิ์จริง'}</p>`; };
  const lineBox = () => { const L = line[br] || {}, q = L.q || [null, null, null, null];
    return `<section class="spd__line" aria-labelledby="spdLnH"><h3 id="spdLnH">LINE OA ของสาขา${esc(B().name)}</h3>
      <p class="spd__hint">เว้นว่าง = ใช้ OA หลัก @514zlsyy · ลิงก์ QR รับแต้มเอามาจาก LINE OA Manager ของ OA สาขา → บัตรสะสมแต้ม → QR โค้ดมอบแต้ม · ถ้ายังไม่แจกแต้ม ใส่ลิงก์แอดไลน์ (https://line.me/R/ti/p/@…) แทน ลูกค้าจะได้ QR เข้า OA สาขาแทนแต้ม</p>
      <label class="spd__f"><span>LINE ID ของ OA</span><input id="spdOa" autocomplete="off" spellcheck="false" placeholder="@514zlsyy (OA หลัก)" value="${esc(L.oa || '')}"></label>
      ${[1, 2, 3].map(n => `<label class="spd__f"><span>ลิงก์ QR รับ ${n} แต้ม</span><input id="spdQ${n}" type="url" autocomplete="off" spellcheck="false" placeholder="https://liff.line.me/… หรือ https://line.me/R/ti/p/@…" value="${esc(q[n - 1] || '')}"></label>`).join('')}
      <button type="button" class="abtn" data-act="lineJoin">ใช้ QR แอดไลน์ OA นี้แทนแต้มทั้ง 3 ช่อง</button>
      <button type="button" class="abtn y" data-act="saveLine">บันทึก LINE OA สาขา${esc(B().name)}</button></section>`; };
  const paneSet = () => mgr() ? `<div class="spd__addg"><label class="spd__f"><span>ยอดซื้อขั้นต่ำ (บาท)</span><input id="spdTh" type="number" min="0" step="1" value="${db.threshold}"></label><label class="spd__f"><span>วันที่กิจกรรม</span><input id="spdDate" type="date" value="${esc(db.date)}"></label>
      <label class="spd__f"><span>หมุนออนไลน์</span><select id="spdWeb"><option value="1"${db.webOpen !== false ? ' selected' : ''}>เปิด</option><option value="0"${db.webOpen === false ? ' selected' : ''}>ปิด</option></select></label></div><button type="button" class="abtn y" data-act="saveSet">บันทึกการตั้งค่า</button>` + lineBox() : `<p class="spd__hint">${store.cloud ? 'แก้การตั้งค่าได้ด้วย PIN ผู้จัดการ' : 'บัญชีของคุณดูได้อย่างเดียว'}</p>`;

  function wire() {
    const $ = s => root.querySelector(s);
    const unlock = $('#spdShared');
    if (unlock) unlock.onsubmit = async event => {
      event.preventDefault();
      sharedKey = new FormData(unlock).get('key').trim();
      unlock.querySelector('input').value = '';
      await syncShared();
      await refresh();
    };
    root.querySelectorAll('[data-b]').forEach(b => b.onclick = () => { if (busy || document.querySelector('.spd__sheet,.spq,.spw')) return; br = b.dataset.b; try { localStorage.setItem(BK, br); } catch {} sfx('tap'); paint(); });
    root.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { if (busy) return; real = b.dataset.mode === '1'; sfx('toggle'); paint(); });
    root.querySelectorAll('[data-pane]').forEach(b => b.onclick = () => { pane = b.dataset.pane; q = ''; paint(); });
    root.querySelectorAll('[data-lf]').forEach(b => b.onclick = () => { lf = b.dataset.lf; paint(); });
    root.querySelectorAll('[data-cust]').forEach(b => b.onclick = () => { openCust = openCust === b.dataset.cust ? null : b.dataset.cust; paint(); });
    const qi = $('#spdQ'); if (qi) qi.oninput = () => { q = qi.value; const at = qi.selectionStart; paint(); const n = $('#spdQ'); n.focus(); n.setSelectionRange(at, at); };
    [['#spdAmt', 'amount'], ['#spdStaff', 'staff'], ['#spdPh', 'phone'], ['#spdNm', 'name']].forEach(([s, k]) => { const i = $(s); if (i) i.oninput = () => { form[k] = i.value; $('#spdErr').textContent = ''; }; });
    $('#spdGo').onclick = go;
    $('#spdGo2').onclick = () => { $('#spdStage').scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'center' }); go(); };
    root.querySelectorAll('[data-act]').forEach(b => b.onclick = () => act(b.dataset.act));
    wireOdds();
    root.querySelectorAll('[data-qr]').forEach(b => b.onclick = () => openQr(b.dataset.qr, b.dataset.card));
    root.querySelectorAll('[data-ok]').forEach(b => b.onclick = () => ptsDone(b.dataset.ok));
    root.querySelectorAll('[data-give]').forEach(b => b.onclick = async () => { b.disabled = true; try { const r = await store.give(b.dataset.give, who); log('spin', `มอบ ${r.itemName} ให้สมาชิก โค้ด ${r.bill}`, r.bill); sfx('bell'); toast(`มอบ ${r.itemName} แล้ว`); } catch (e) { fail(e); } refresh(); });
    root.querySelectorAll('[data-hide]').forEach(b => b.onclick = async () => { if (tracksStock(br)) return toast('รายการรางวัลอิงจากสต็อกกลาง'); const x = B().items.find(y => y.id === b.dataset.hide); try { await store.hidePrize(br, b.dataset.hide, who); log('spin', `ซ่อนของรางวัล ${x?.name} (${B().name})`); } catch (e) { fail(e); } refresh(); });
    const f = $('#spdFile'); if (f) f.onchange = async () => { const file = f.files[0]; if (!file) return; try { pendingFile = { name: file.name, d: fromFile(JSON.parse(await file.text())) }; } catch (e) { toast(e.message || 'อ่านไฟล์ไม่ได้'); } paint(); };
  }

  async function act(a) {
    const $ = s => root.querySelector(s);
    if (a === 'join') { sfx('pop'); log('spin', 'เปิด QR แอดไลน์ (ลูกค้าใหม่)'); slipPop({ mode: 'join', oa: oaOf(br) }); return; }
    if (a === 'big') { big = !big; sfx('toggle'); paint(); if (big) $('#spdGo').focus(); return; }
    if (a === 'choose') return openChoose();
    if (a === 'sharedRefresh') return act('sync');
    if (a === 'sharedInit') {
      const name = B()?.name || br;
      if (!confirm('ตั้งสต็อกกลางของสาขา' + name + ' จากจำนวนของรางวัลในเครื่องนี้?\nกดครั้งเดียว ที่เครื่องหลักของสาขาเท่านั้น')) return;
      try {
        const response = await fetch(SHARED, { method: 'POST', cache: 'no-store',
          headers: { 'Content-Type': 'application/json', ...(sharedKey && { Authorization: 'Bearer ' + sharedKey }) },
          body: JSON.stringify({ init: { branch: br, items: B().items } }), signal: AbortSignal.timeout(22000) });
        const result = await response.json().catch(() => null);
        if (!response.ok && response.status !== 409) throw new Error(result?.error || 'ตั้งสต็อกกลางไม่สำเร็จ');
        await syncShared();
        toast(response.ok ? 'ตั้งสต็อกกลางสาขา' + name + 'แล้ว' : result?.error || 'สาขานี้มีสต็อกกลางแล้ว');
      } catch (e) { fail(e); }
      return refresh();
    }
    if (a === 'sharedLock') { sharedKey = ''; sharedState = null; await syncShared(); return refresh(); }
    if (a === 'resumePoints') {
      const staged = store.pendingDeskSpin(br)?.record; if (!staged) return;
      pane = 'pts'; q = staged.bill; paint();
      // two LINE cards: the customer picks one in the list, so bring it into view; otherwise open the QR straight away
      return two(br) ? root.querySelector('.spd__pane').scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'center' }) : openQr(staged.id);
    }
    if (a === 'dropPoints') {
      const staged = store.pendingDeskSpin(br)?.record; if (!staged || !mgr()) return;
      if (!confirm(`ยกเลิกรายการ ${staged.bill} ?\nใช้เฉพาะรายการทดลองหรือกดผิด ลูกค้าจะไม่ได้แต้มจากรายการนี้`)) return;
      try { store.discardDeskSpin(staged.id); } catch (e) { return fail(e); }
      log('spin', `ยกเลิกรายการรอสแกน ${staged.bill}`, staged.bill); q = ''; toast(`ยกเลิกรายการ ${staged.bill} แล้ว`);
      return refresh();
    }
    if (a === 'resumeBackup') {
      const staged = store.pendingDeskSpin(br);
      if (!staged) return;
      failedBackupPreparation.delete(staged.id);
      if (tracksStock(br) && !sharedState?.canWrite) return toast('กรุณาปลดล็อกข้อมูลกลางก่อน');
      return backupPop();
    }
    if (a === 'sync') {
      if (busy || document.querySelector('.spd__sheet,.spq,.spw')) return;
      const button = $('[data-act="sync"]');
      if (button?.disabled) return;
      if (button) { button.disabled = true; button.textContent = 'กำลังรีเฟรช…'; }
      const synced = await syncShared();
      const local = await refresh();
      if (button?.isConnected) { button.disabled = false; button.textContent = 'รีเฟรชวงล้อ'; }
      if (local) toast(spinOffline && !synced && sharedEnabled !== false ? sharedError : 'รีเฟรชข้อมูลวงล้อแล้ว');
      return;
    }
    if (a === 'lock') { await store.logout(); db = null; log('spin', 'ล็อกวงล้อ'); return paint(); }
    if (a === 'json') { download(new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' }), `AAP_12-12_Spin_${dayKey(Date.now())}.json`); log('spin', 'สำรอง JSON'); return; }
    if (a === 'xlsx') return exportX();
    if (a === 'restoreNo') { pendingFile = null; return paint(); }
    if (a === 'restoreOk' && store.pendingDeskSpins().length) return toast('กรุณาทำรายการที่ค้างให้เสร็จก่อนนำเข้า');
    if (a === 'restoreOk') { save(pendingFile.d); log('spin', `นำเข้าข้อมูลจาก ${pendingFile.name}`); pendingFile = null; rot = 0; toast('นำเข้าข้อมูลแล้ว'); return refresh(); }
    try {
      if (tracksStock(br) && ['saveStock', 'addItem'].includes(a)) {
        return toast('รายการและจำนวนของสาขานี้อิงจากสต็อกกลาง');
      }
      if (a === 'saveStock') { const ch = []; root.querySelectorAll('[data-q]').forEach(i => { const x = B().items.find(y => y.id === i.dataset.q), v = Math.round(+i.value), t = root.querySelector(`[data-tier="${CSS.escape(i.dataset.q)}"]`)?.value;
          if (!x) return; const nv = Number.isFinite(v) && v >= 0 ? v : x.remaining, nt = t && t !== x.tier ? t : null; /* always send remaining: an older server function would read a missing one as 0 */
          if (nv !== x.remaining || nt) ch.push({ id: x.id, remaining: nv, ...(nt ? { tier: nt } : {}) }); });
        if (!ch.length) return toast('ไม่มีอะไรเปลี่ยน');
        await store.setStock(br, ch, who); log('spin', `ปรับจำนวนของรางวัล ${ch.length} รายการ (${B().name})`); toast(`บันทึก ${ch.length} รายการแล้ว`); return refresh(); }
      if (a === 'addItem') { const name = $('#spdNN').value.trim(), qty = Math.round(+$('#spdNQ').value), tier = $('#spdNT').value;
        if (!name) return toast('ใส่ชื่อของรางวัลก่อน'); if (!(qty > 0)) return toast('จำนวนต้องมากกว่า 0');
        await store.addPrize(br, { name, emoji: $('#spdNE').value.trim() || '🎁', tier, qty }); log('spin', `เพิ่มของรางวัล ${name} ×${qty} (${B().name})`); toast('เพิ่มแล้ว'); return refresh(); }
      if (a === 'saveOdds') { const o = draft();
        if (o.mode === 'tier') { const bad = o.bands.findIndex(x => Math.abs(sum(x.w) - 100) >= .05);
          if (bad >= 0) { obi = bad; paint(); return toast(`ขั้น ${bandName(o, bad)} รวมได้ ${sum(o.bands[bad].w)}% ต้องรวมเป็น 100%`); }
          const mins = o.bands.slice(1).map(x => x.min); if (new Set(mins).size !== mins.length) return toast('มีขั้นยอดซื้อซ้ำกัน');
          o.bands.sort((p, c) => p.min - c.min); o.bands[0].min = 0; }
        const out = o.mode === 'tier' ? { mode: 'tier', bands: o.bands.map(x => ({ min: x.min, w: Object.fromEntries(oddsKeys(br).map(k => [k, r1(+x.w[k] || 0)])) })) } : { mode: 'equal' };
        await store.setOdds(br, out, who); log('spin', `ตั้งโอกาส ${o.mode === 'tier' ? `ตามระดับ ${out.bands.length} ขั้น` : 'เท่ากันทุกช่อง'} (${B().name})`); sfx('bell'); toast('บันทึกโอกาสแล้ว'); od = null; return refresh(); }
      if (a === 'lineJoin') { let oa = $('#spdOa').value.trim().toLowerCase(); if (!oa) return toast('ใส่ LINE ID ของ OA ก่อน'); if (oa[0] !== '@') oa = '@' + oa;
        [1, 2, 3].forEach(n => { $('#spdQ' + n).value = 'https://line.me/R/ti/p/' + oa; }); return toast('ใส่ลิงก์แอดไลน์แล้ว กดบันทึกเพื่อใช้งาน'); }
      if (a === 'saveLine') { const oa = $('#spdOa').value, qs = [1, 2, 3].map(n => $('#spdQ' + n).value).concat(''); /* the wheel gives 1-3 points: no 4-point link */
        line = await store.lineSave(br, oa, qs); const L = line[br]; log('spin', `ตั้ง LINE OA สาขา${B().name}: ${L?.oa || 'OA หลัก'} · QR แต้ม ${L?.cards || 0}/3`); sfx('bell'); toast('บันทึก LINE OA ของสาขาแล้ว'); return paint(); }
      if (a === 'saveSet') { const th = Math.round(+$('#spdTh').value), d = $('#spdDate').value, webOpen = $('#spdWeb').value === '1';
        if (!(th >= 0)) return toast('ยอดขั้นต่ำไม่ถูกต้อง'); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return toast('เลือกวันที่กิจกรรม');
        await store.setSettings({ threshold: th, date: d, webOpen }); log('spin', `ตั้งค่าขั้นต่ำ ฿${th} วันที่ ${d} ออนไลน์${webOpen ? 'เปิด' : 'ปิด'}`); toast('บันทึกการตั้งค่าแล้ว'); return refresh(); }
    } catch (e) { fail(e); }
  }

  /* ---------- LINE points QR ---------- */
  async function openQr(id, card) {
    if (document.querySelector('.spq')) return;
    let r; try { r = await store.pointsQr(id, card); } catch (e) { fail(e); return refresh(); }
    if (spinOffline && db.branches[r.record.b]) br = r.record.b;
    const oa = r.oa || (card === 'main' ? LINE_OA.id : null), where = card === 'main' ? ' · LINE หลัก' : r.oa ? ' · LINE ' + r.oa : '';
    lastCard[id] = r.oa || null;
    log('spin', `เปิด QR LINE +${r.pts} แต้ม${where} ${r.record.bill} (ครั้งที่ ${r.views})`, r.record.bill); sfx('pop');
    qrPop({ pts: r.pts, url: r.url, oa, views: r.views, bill: r.record.bill,
      onDone: () => ptsDone(id, true, isJoinLink(r.url)),
      onAgain: async () => { const n = await store.pointsQr(id, card); log('spin', `เปิด QR LINE อีกครั้ง${where} ${n.record.bill} (ครั้งที่ ${n.views})`, n.record.bill); return { url: n.url, oa: n.oa || oa, views: n.views }; },
      onError: fail, onClose: () => refresh() });
  }
  /* Emergency mode: keep the spin recoverable on this device while the QR is
     open. The backup API must confirm every configured destination before final save. */
  const TH_M = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const safe = v => String(v || '').replace(/[\\/:*?"<>|\s]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);

  async function uploadBackup(data, record, test = false) {
    const response = await fetch('/api/spin-backup', {
      method: 'POST', headers: { 'Content-Type': 'application/json',
        ...(isCentral(record.b) && sharedKey && { Authorization: 'Bearer ' + sharedKey }) },
      body: JSON.stringify({ branch: record.b, staff: record.staff, recordId: record.id,
        ...(test && { mode: 'test' }), data }),
      signal: AbortSignal.timeout(36000)
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.ok || !result.path) throw new Error(result?.error || 'ส่งไฟล์สำรองไม่สำเร็จ');
    return result;
  }

  function finishTrial(data, record, prize) {
    const copy = data.branches[record.b].items.find(item => item.id === prize?.id);
    if (copy) {
      record.stockBefore = copy.remaining;
      copy.remaining--;
      Object.assign(record, { st: 'done', item: copy.id, itemName: copy.name, stockAfter: copy.remaining });
    } else if (TIERS[record.slot]?.gift) {
      Object.assign(record, { slot: 'p1', pts: 1 });
    }
    data.records.push(record);
    const el = document.createElement('div'); el.className = 'spd__sheet spd__bk';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'spdTrialH');
    el.innerHTML = '<div class="spd__card" style="--c:#FFFF67;--k:#14112A"><h2 id="spdTrialH">ผลหมุนทดลอง</h2>' +
      '<p class="spd__bkp" role="status"></p><div class="spd__cf">' +
      '<a class="abtn" data-file target="_blank" rel="noopener" style="display:none" hidden>ดูไฟล์ใน GitHub</a>' +
      '<button type="button" class="spd__go" data-finish></button></div></div>';
    document.body.append(el);
    const file = el.querySelector('[data-file]'), status = el.querySelector('[role="status"]'), button = el.querySelector('[data-finish]');
    const outcome = copy ? copy.name + ' · สำเนา ' + record.stockBefore + ' → ' + record.stockAfter : '+' + record.pts + ' แต้มทดลอง';
    async function upload() {
      button.disabled = true;
      button.textContent = 'กำลังส่งไฟล์ทดลอง…';
      status.textContent = outcome;
      try {
        const { path, reportUrl } = await uploadBackup(data, record, true);
        status.textContent = outcome + (reportUrl ? ' · บันทึก Excel ลง Google Drive แล้ว' : ' · ส่งไฟล์ขึ้น GitHub แล้ว');
        if (reportUrl && /^https:\/\/drive\.google\.com\/file\/d\/[\w-]+\/view$/.test(reportUrl)) {
          file.href = reportUrl;
          file.textContent = 'ดู Excel ใน Google Drive';
          file.hidden = false;
          file.style.removeProperty('display');
        } else if (/^spin-test\/\d{4}-\d{2}-\d{2}\/[a-z0-9-]+\/[a-z0-9-]+\.json$/.test(path)) {
          file.href = 'https://github.com/kn24482438-gif/aap-spin-backups/blob/main/' + path;
          file.hidden = false;
          file.style.removeProperty('display');
        }
        button.textContent = 'เสร็จสิ้น';
        button.onclick = () => { el.remove(); root.querySelector('#spdGo')?.focus(); };
      } catch (error) {
        status.textContent = outcome + ' · ' + error.message;
        button.textContent = 'ลองส่งรายการเดิมอีกครั้ง';
        button.onclick = upload;
      } finally {
        button.disabled = false;
        button.focus();
      }
    }
    void upload();
  }

  function backupPop() {
    if (!alive || busy || !db || document.querySelector('.spd__sheet,.spq,.spw')) return;
    const draft = store.pendingDeskSpin(br);
    if (!draft || failedBackupPreparation.has(draft.id) || !['pts-ok', 'done'].includes(draft.record.st)) return;
    const { record } = draft;
    if (isCentral(record.b) && (sharedEnabled === null || tracksStock(record.b) && !sharedState?.canWrite)) return;
    let data;
    try { data = store.prepareDeskBackup(record.id); }
    catch (error) { failedBackupPreparation.add(record.id); return toast(error.message); }
    const el = document.createElement('div'); el.className = 'spd__sheet spd__bk'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'spdBkH');
    el.innerHTML = '<div class="spd__card" style="--c:#9FDFA6;--k:#14112A"><h2 id="spdBkH">บันทึกผลหมุน</h2>' +
      '<p class="spd__bkp" role="status"></p><div class="spd__cf">' +
      '<button type="button" class="abtn" data-download>ดาวน์โหลดไฟล์ JSON</button>' +
      '<button type="button" class="spd__go" data-bk></button></div></div>';
    document.body.append(el); sfx('pop');
    const button = el.querySelector('[data-bk]'), status = el.querySelector('[role="status"]');
    el.querySelector('[data-download]').onclick = () => {
      const d = new Date(), z = n => String(n).padStart(2, '0');
      const name = ['วงล้อ', safe(data.branches[record.b]?.name || record.b),
        d.getDate() + TH_M[d.getMonth()], z(d.getHours()) + '.' + z(d.getMinutes()) + 'น', safe(record.staff)]
        .filter(Boolean).join('_') + '.json';
      download(new Blob([backupJson(data, record)], { type: 'application/json' }), name);
    };

    function allowSave(reportUrl) {
      status.textContent = reportUrl ? 'บันทึก Excel ลง Google Drive แล้ว' :
        tracksStock(record.b) ? 'อัปเดตข้อมูลกลางและส่งไฟล์สำรองแล้ว' : 'ส่งไฟล์สำรองขึ้นระบบแล้ว';
      button.textContent = 'บันทึกผลหมุนจริง';
      button.disabled = false;
      button.onclick = async () => {
        button.disabled = true;
        try { store.finishDeskSpin(record.id); }
        catch (error) { status.textContent = error.message; button.disabled = false; return; }
        failedBackupPreparation.delete(record.id);
        el.remove(); sfx('bell'); toast('บันทึกผลหมุนจริงแล้ว');
        await refresh(); root.querySelector('#spdGo')?.focus();
      };
      button.focus();
    }

    async function upload() {
      button.disabled = true;
      button.textContent = 'กำลังส่งไฟล์สำรอง…';
      status.textContent = 'รอระบบยืนยันก่อนบันทึกผลหมุนจริง';
      try {
        if (tracksStock(record.b)) {
          const { id, b, at, bill, amount, st, src, slot, pts, item, itemName, staff, qrViews } = record;
          const central = await sharedCall({ id, b, at, bill, amount, st, src, slot, pts, item, itemName, staff, qrViews, test: isTest(record) });
          setStock(record.b, central.items);
        }
        const backup = await uploadBackup(data, record);
        store.markDeskBackup(record.id, data);
        allowSave(backup.reportUrl);
      } catch (error) {
        if (error.code === 'sold_out' && Array.isArray(error.items)) {
          try {
            store.reopenSharedGift(record.id, error.items);
            setStock(record.b, error.items);
            el.remove();
            toast(error.message);
            await refresh();
            openChoose();
            return;
          } catch (retryError) { error = retryError; }
        }
        status.textContent = error.message || 'ยังส่งไฟล์สำรองไม่สำเร็จ กรุณาลองส่งอีกครั้ง';
        if (error.message === 'ยังไม่ได้ตั้งที่เก็บไฟล์สำรอง') status.textContent = error.message;
        button.textContent = 'ลองส่งอีกครั้ง';
        button.onclick = upload;
        button.disabled = false;
        button.focus();
      }
    }

    if (draft.uploaded && !isCentral(record.b)) allowSave();
    else void upload();
  }
  const bkT = spinOffline ? setInterval(backupPop, 350) : 0;

  async function ptsDone(id, fromPop, joined) {
    try { const r = await store.pointsDone(id, who);
      // an add-friend QR instead of points: the customer is already in the OA's chat, so there is no step 2
      const oa = id in lastCard ? lastCard[id] : Object.hasOwn(r, 'qrOa') ? r.qrOa : oaOf(r.b || br);
      if (joined || r.qrJoin) { log('spin', `ลูกค้าแอดไลน์ ${oa || LINE_OA.id} แทนรับแต้ม ${r.bill}`, r.bill); sfx('bell'); toast(`ลูกค้าแอดไลน์แล้ว (${r.bill})`); }
      else { log('spin', `ลูกค้าสแกนรับ +${r.pts} แต้ม ${r.bill}`, r.bill); sfx('bell'); toast(`ให้ +${r.pts} แต้ม แล้ว (${r.bill})`);
        slipPop({ mode: 'slip', pts: r.pts, bill: r.bill, oa }); } }
    catch (e) { if (fromPop) throw e; fail(e); }
    if (!fromPop) refresh();
  }

  async function go() {
    if (busy || document.querySelector('.spd__sheet,.spq,.spw') || pendingRec() || (real && store.pendingDeskSpin(br))) return;
    const err = root.querySelector('#spdErr'), btn = root.querySelector('#spdGo'), res = root.querySelector('#spdRes');
    const lockUI = on => { btn.disabled = on; root.querySelectorAll('[data-b],[data-mode],#spdGo2').forEach(b => b.disabled = on); };
    if (!real) {
      busy = true; lockUI(true); res.className = 'spd__res'; res.textContent = 'กำลังอ่านสต็อก…';
      try {
        const synced = isCentral(br) ? await syncShared() : true;
        if (spinOffline && isCentral(br) && (sharedEnabled === null || tracksStock(br) && (!synced || !sharedState))) {
          throw new Error('กรุณาเชื่อมข้อมูลกลางก่อนทดลอง');
        }
        const latest = await store.desk();
        const branch = br;
        const picked = structuredClone(latest.branches[branch]);
        if (tracksStock(branch)) picked.items = structuredClone(stockOf(branch));
        const source = tracksStock(branch) ? 'github' : store.cloud ? 'supabase' : 'branch_device';
        const data = { v: 1, mode: 'test', threshold: latest.threshold, date: latest.date,
          branches: { [branch]: picked }, records: [], adjustments: [] };
        const amt = form.amount !== '' && Number.isFinite(+form.amount) ? +form.amount : null;
        const sl = slots(data, branch), i = draw(data, branch, amt), slot = sl[i], T = TIERS[slot];
        const id = 't-' + crypto.randomUUID();
        const record = { id, at: Date.now(), b: branch, bill: 'TEST-' + id.slice(2, 10).toUpperCase(),
          amount: amt, staff: form.staff.trim(), slot, src: 'test', real: false, st: 'pts-ok', pts: T.pts || 0, stockSource: source };
        if (sl.join() !== slots(db, branch).join()) {
          root.querySelector('#spdW').innerHTML = wheelSVG(sl, { id: 'spdRot' });
          root.querySelector('#spdRot').style.transform = `rotate(${rot}deg)`;
        }
        res.textContent = 'กำลังหมุนทดลอง…'; sfx('spin');
        rot = await turn(root.querySelector('#spdRot'), i, sl.length, { from: rot, reduce: RM, onTick: () => sfx('tap') });
        sfx(T.gift ? 'bell' : 'pop');
        res.innerHTML = `<b>${T.th}</b> · ทดลอง`; res.classList.add('on');
        if (T.gift) openChoose({ record, data });
        else finishTrial(data, record);
      } catch (error) {
        res.textContent = error.message || 'ทดลองหมุนไม่สำเร็จ';
        sfx('error');
      } finally { busy = false; lockUI(false); }
      return;
    }
    /* no receipt number at the counter: staff key in the amount only, the record gets its own reference */
    const z = n => String(n).padStart(2, '0'), nw = new Date(), amt = +form.amount;
    const bill = `${String(br).slice(0, 2).toUpperCase()}-${z(nw.getHours())}${z(nw.getMinutes())}-${Array.from(crypto.getRandomValues(new Uint8Array(3)), n => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n % 32]).join('')}`; // short, e.g. EK-0943-K7P
    const bad = form.amount === '' || !Number.isFinite(amt) ? 'กรอกยอดซื้อ' : amt < db.threshold ? `ยอดซื้อ ฿${fmt(amt)} ยังไม่ถึงขั้นต่ำ ฿${fmt(db.threshold)}` : !form.staff.trim() ? 'กรอกชื่อพนักงาน' : '';
    if (bad) { err.textContent = bad; sfx('error'); if (big) toast(bad); return; }
    busy = true; lockUI(true); res.className = 'spd__res'; res.textContent = 'กำลังตรวจสิทธิ์…';
    let out;
    try {
      if (spinOffline && isCentral(br)) {
        await syncShared();
        if (tracksStock(br) && sharedState?.canWrite === false) throw new Error('รหัสนี้เปิดดูประวัติได้อย่างเดียว');
        if (sharedEnabled === null || tracksStock(br) && !sharedState?.canWrite) {
          throw new Error('กรุณาเชื่อมข้อมูลกลางก่อนหมุนจริง');
        }
      }
      out = await store.deskSpin({ b: br, bill, amount: amt, staff: form.staff.trim(), phone: form.phone, name: form.name.trim(),
        sharedItems: tracksStock(br) ? stockOf(br) : null });
    }
    catch (e) { busy = false; lockUI(false); res.textContent = ''; err.textContent = e.message; sfx('error'); if (big) toast(e.message); if (e.auth) { db = null; paint(); } return; }
    const { record: r, slots: sl, index: i } = out, T = TIERS[sl[i]];
    if (sl.join() !== slots(db, br).join()) { root.querySelector('#spdW').innerHTML = wheelSVG(sl, { id: 'spdRot' }); root.querySelector('#spdRot').style.transform = `rotate(${rot}deg)`; }
    res.textContent = 'กำลังหมุน…'; sfx('spin');
    rot = await turn(root.querySelector('#spdRot'), i, sl.length, { from: rot, reduce: RM, onTick: () => sfx('tap') });
    sfx(T.gift ? 'bell' : 'pop'); busy = false;
    log('spin', `หมุนจริง รายการ ${r.bill} ได้ ${T.th}`, r.bill);
    form.bill = ''; form.amount = ''; form.phone = ''; form.name = '';
    await refresh();
    const res2 = root.querySelector('#spdRes'); if (res2) { res2.innerHTML = T.gift ? `<b>${T.th}!</b> ให้ลูกค้าเลือกของ` : `<b>+${T.pts} แต้ม</b> เปิด QR LINE ให้ลูกค้าสแกน`; res2.classList.add('on'); }
    if (T.gift) openChoose();
    else winPop({ kicker: `รายการ ${r.bill}`, title: 'ได้แต้มสะสม!', pts: T.pts, color: T.c, sub: 'ขอมือถือลูกค้า แล้วเปิด QR LINE OA ให้สแกนรับแต้ม',
      actions: qrActs(r) });
  }

  /* the customer picks one gift from the group they hit. Real spins can't be closed without a pick (the banner brings it back) */
  function openChoose(demo) {
    const r = demo?.record || pendingRec(); if (!r || document.querySelector('.spd__sheet')) return;
    const list = inStock(demo?.data || db, r.b, r.slot), T = TIERS[r.slot]; choice = list.length ? null : '-';
    const el = document.createElement('div'); el.className = 'spd__sheet'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'spdCh');
    el.innerHTML = `<div class="spd__card" style="--c:${T.c};--k:${T.ink}"><p class="spd__ck">${demo ? 'ทดลอง · ' : ''}รายการ ${esc(r.bill)}</p><h2 id="spdCh"><span>ได้</span> ${T.th}!</h2><p>${list.length ? 'เลือกของ 1 ชิ้นจากกลุ่มนี้' : 'ของกลุ่มนี้หมดพอดี เปลี่ยนเป็น 1 แต้ม'}</p>
      <div class="spd__ch pics">${list.map(x => `<button type="button" data-pick="${esc(x.id)}" aria-pressed="false">${picHTML(x)}<b>${esc(x.name)}</b><small>เหลือ ${fmt(x.remaining)}</small></button>`).join('')}</div>
      <div class="spd__cf"><button type="button" class="spd__go" data-done${list.length ? ' disabled' : ''}>${list.length ? 'ยืนยันรับรางวัล' : 'เปลี่ยนเป็น 1 แต้ม'}</button>${demo || spinOffline ? '<button type="button" class="abtn" data-close>' + (demo ? 'ปิด' : 'พักรายการนี้') + '</button>' : ''}</div></div>`;
    document.body.append(el); sfx('pop');
    const done = el.querySelector('[data-done]');
    el.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { choice = b.dataset.pick; sfx('tap'); el.querySelectorAll('[data-pick]').forEach(x => x.setAttribute('aria-pressed', x === b)); done.disabled = false; done.textContent = demo ? 'ยืนยันรางวัลทดลอง' : 'ยืนยันรับรางวัล'; });
    const close = () => { el.remove(); root.querySelector('#spdGo')?.focus(); };
    el.querySelector('[data-close]')?.addEventListener('click', close);
    done.onclick = async () => { if (!choice) return;
      if (demo) { const x = list.find(y => y.id === choice); close(); return finishTrial(demo.data, r, x); }
      done.disabled = true; let rec;
      try {
        if (tracksStock(r.b) && !sharedState?.canWrite) throw new Error('กรุณาปลดล็อกข้อมูลกลางก่อน');
        rec = await store.deskChoose({ id: r.id, item: choice, by: who,
          sharedItems: tracksStock(r.b) ? stockOf(r.b) : null });
      }
      catch (e) { toast(e.message); sfx('error'); close(); await refresh(); return openChoose(); }
      close(); await refresh();
      if (rec.pts) { log('spin', `ของหมด เปลี่ยนเป็น +1 แต้ม รายการ ${rec.bill}`, rec.bill);
        return winPop({ kicker: `รายการ ${rec.bill}`, title: 'ได้แต้มสะสม!', pts: 1, color: TIERS.p1.c, sub: 'ของกลุ่มนี้หมด เปลี่ยนเป็น 1 แต้ม', actions: qrActs(rec) }); }
      const x = db.branches[rec.b]?.items.find(y => y.id === rec.item) || { id: rec.item, emoji: rec.emoji };
      log('spin', `ลูกค้าเลือก ${rec.itemName} รายการ ${rec.bill}`, rec.bill); sfx('bell');
      winPop({ kicker: `รายการ ${rec.bill}`, title: rec.itemName, item: x, color: tint(T), sub: spinOffline ? 'ปิดหน้านี้เพื่อบันทึกผล ให้มอบของหลังหน้าจอยืนยันแล้ว' : 'ตัดสต็อกแล้ว มอบของให้ลูกค้าได้เลย' }); };
    el.querySelector('[data-pick]')?.focus();
  }

  function exportX() {
    const rs = mergedHistory().sort((a, b) => a.at - b.at), cs = customers({ ...db, records: rs });
    download(xlsx([
      { name: 'ประวัติ', title: `12.12 SPIN & WIN · ประวัติการใช้สิทธิ์ (${rs.length})`, cols: [18, 16, 18, 12, 14, 16, 26, 16, 8, 16], head: ['เวลา', 'สาขา', 'รายการ/โค้ด', 'ยอดซื้อ', 'เบอร์', 'ชื่อ', 'ผล', 'สถานะ', 'เปิด QR', 'พนักงาน'],
        rows: rs.map(r => [{ v: r.at, f: 'date' }, db.branches[r.b]?.name || r.b, r.bill, r.amount == null ? 'ออนไลน์' : { v: +r.amount, f: 'money' }, r.acct || '', r.name || '', resultOf(r), ST[r.st] || r.st, { v: r.qrViews || 0, f: 'int' }, r.staff || '']) },
      { name: 'ลูกค้า', title: `ลูกค้าที่ร่วมสนุก (${cs.length})`, cols: [14, 20, 8, 8, 8, 8, 18], head: ['เบอร์', 'ชื่อ', 'หมุน', 'แต้ม', 'ของ', 'ค้าง', 'ล่าสุด'],
        rows: cs.map(c => [c.phone, c.name || '', { v: c.recs.length, f: 'int' }, { v: c.pts, f: 'int' }, { v: c.gifts, f: 'int' }, { v: c.open, f: 'int' }, { v: c.last, f: 'date' }]) },
      { name: 'สต็อก', title: 'ของรางวัลคงเหลือ', cols: [16, 32, 14, 10, 10, 10], head: ['สาขา', 'ของรางวัล', 'กลุ่ม', 'ตั้งต้น', 'คงเหลือ', 'แจกไป'],
        rows: ids(db).flatMap(b => live(db, b).map(x => [db.branches[b].name, x.name, TIERS[x.tier].th, { v: x.original, f: 'int' }, { v: x.remaining, f: 'int' }, { v: rs.filter(r => r.b === b && r.item === x.id).length, f: 'int' }])) },
    ]), `AAP_12-12_Spin_${dayKey(Date.now())}.xlsx`);
    log('spin', 'ดาวน์โหลดรายงาน Excel');
  }

  const onKey = e => { if (e.key === 'Escape' && big && !document.querySelector('.spd__sheet,.spq,.spw')) { big = false; paint(); } };
  addEventListener('keydown', onKey);
  /* Supabase: other counters and the website change data too, so pull every 20 s while nobody is mid-action */
  if (store.cloud) poll = setInterval(() => { const a = document.activeElement;
    if (!busy && db && S() && document.visibilityState === 'visible' && !document.querySelector('.spd__sheet,.spq,.spw') && !(a && /INPUT|SELECT|TEXTAREA/.test(a.tagName) && root.contains(a))) refresh(); }, 20000);
  const sharedPoll = spinOffline ? setInterval(async () => {
    const active = document.activeElement;
    if (!alive || busy || document.visibilityState !== 'visible' || document.querySelector('.spd__sheet,.spq,.spw') ||
      (active && /INPUT|SELECT|TEXTAREA/.test(active.tagName) && root.contains(active))) return;
    const seen = sharedState?.ver;
    await syncShared();
    if (alive && !busy && (!seen || seen !== sharedState?.ver) && !document.querySelector('.spd__sheet,.spq,.spw')) await refresh();
  }, 3000) : 0;
  paint();
  if (!store.cloud || S()) {
    refresh().then(async () => {
      if (spinOffline) { await syncShared(); if (alive && !busy) await refresh(); }
      if (alive && db && pendingRec() && (!tracksStock(br) || sharedState?.canWrite)) openChoose();
    });
  }
  return () => { alive = false; sharedKey = ''; clearInterval(sharedPoll); clearInterval(poll); clearInterval(bkT); document.querySelector('.spd__bk')?.remove(); removeEventListener('keydown', onKey); document.body.classList.remove('spd-big'); document.querySelectorAll('.spd__sheet,.spq').forEach(x => x.remove()); };
}
