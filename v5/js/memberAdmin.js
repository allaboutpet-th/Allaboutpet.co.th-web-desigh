/* ---------- back office → ลูกค้าและสมาชิก ----------
   No database and no PIN: any staff account allowed to see customers opens it. With the central list set up
   (integrations/google-members) every device reads the same Google Sheet: connect once per device with the
   script's URL and access code. Without it, the old site's export file can be loaded into this browser only.
   Password hashes and login keys in that file are never kept or sent. */
import { esc, toast } from './main.js';

export const OLD_SITE = 'https://all-about-pet.onrender.com';
const KEY = 'aap-members-file', LINK = 'aap-members-link';
/* the deployed Apps Script web app; empty = each device types it in once (the access code is never in the code) */
export const MEMBERS_URL = '';
const EXEC = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/;
const WHY = { unauthorized: 'รหัสไม่ถูกต้อง', locked: 'ใส่รหัสผิดหลายครั้ง รอ 10 นาทีแล้วลองใหม่', not_configured: 'ยังไม่ได้ตั้ง MEMBERS_CODE ใน Apps Script', busy: 'ระบบกำลังบันทึกอยู่ ลองอีกครั้ง' };
const link = () => { try { const x = JSON.parse(localStorage.getItem(LINK)); return x && EXEC.test(x.url) && x.code ? x : null; } catch { return null; } };
async function central({ url, code }, action, extra) {
  /* no Content-Type header: Apps Script cannot answer a preflight */
  const res = await fetch(url, { method: 'POST', body: JSON.stringify({ code, action, ...extra }), signal: AbortSignal.timeout(30000) })
    .then(r => r.json()).catch(() => null);
  if (!res?.ok || !Array.isArray(res.rows)) throw new Error(WHY[res?.error] || 'ต่อข้อมูลกลางไม่ได้ ตรวจอินเทอร์เน็ตและ URL');
  return { at: res.at, rows: res.rows };
}
const LABEL = { all: 'สมาชิกทั้งหมด', form: 'กรอกแบบฟอร์ม', google: 'Google', line: 'LINE', other: 'อื่น ๆ', test: 'สมาชิกทดลอง' };
const COLOR = { all: '#FFDBE5', form: '#E3D0FF', google: '#C4E1FF', line: '#B8F4C9', other: '#EEEEEE', test: '#FFE7A3' };
const when = t => t ? new Date(t).toLocaleString('th-TH', { day: 'numeric', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
const num = n => Number(n || 0).toLocaleString('th-TH');
const txt = v => typeof v === 'string' || typeof v === 'number' ? String(v).trim().slice(0, 170) : '';

/* the export file → what the list shows (same channel and points rules as the database import had) */
export function readMembers(body) {
  if (body?.format !== 'aap-members-v1' || !Array.isArray(body.members)) return null;
  const points = new Map(), line = new Map();
  for (const x of body.points || []) if (x && /^-?\d{1,9}$/.test(x.delta)) points.set(x.memberId, (points.get(x.memberId) || 0) + Number(x.delta));
  for (const x of body.line || []) if (x) line.set(x.memberId, x);
  return body.members.filter(m => m?.id && m.status !== 'archived').map(m => {
    const d = m.data || {}, user = txt(d.username).toLowerCase(), suffix = String(m.id).replaceAll('-', '').slice(0, 20), l = line.get(m.id);
    let ch = ['form', 'google', 'line'].includes(d.signupChannel) ? d.signupChannel :
      d.source !== 'customer-account' ? 'other' : user === 'line-' + suffix ? 'line' : user === 'google-' + suffix ? 'google' : 'form';
    if (d.isTestMember === true) ch = 'test';
    return { name: txt(d.name) || [txt(d.firstName), txt(d.lastName)].filter(Boolean).join(' '), username: user, phone: txt(d.phone), email: txt(d.email),
      channel: ch, joined: Number(d.joinedAt) > 0 ? Number(d.joinedAt) : null, points: points.get(m.id) ?? (Number(d.points) || 0),
      line: !!l?.subject, card: l?.cardPoints != null && /^\d{1,9}$/.test(l.cardPoints) ? Number(l.cardPoints) : null };
  }).sort((a, b) => (b.joined || 0) - (a.joined || 0));
}

let logged = '', fetched = 0;
export function mountMembers(root, { u = '', who = '', log, manage = false, settings = false } = {}) {
  if (!root) return;
  let data = null, f = 'all', q = '', err = '', timer = 0;
  try { const x = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(x?.rows)) data = x; } catch {}
  const $ = s => root.querySelector(s);
  const keep = d => { data = d; try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { toast('เก็บในเครื่องไม่ได้ เปิดใหม่ต้องโหลดอีกครั้ง'); } };
  async function sync(force) {
    const c = link(); if (!c || (!force && Date.now() - fetched < 12000)) return;
    fetched = Date.now();
    try {
      const d = await central(c, 'list'); if (!link()) return;
      const changed = !data || d.at !== data.at || err; err = ''; keep(d);
      if (changed && root.isConnected) draw();
    } catch (e) { fetched = 0; if (err !== e.message) { err = e.message; if (root.isConnected) draw(); } }
  }
  const count = k => !data ? 0 : data.rows.filter(r => k === 'all' ? r.channel !== 'test' : r.channel === k).length;
  const shown = () => (data?.rows || []).filter(r => (f === 'all' ? r.channel !== 'test' : r.channel === f) &&
    (!q || `${r.name} ${r.phone || ''} ${r.email || ''} ${r.username || ''}`.toLowerCase().includes(q.toLowerCase())));

  function importBox() {
    const c = link();
    if (!settings) return `<p class="mba__why">${c ? 'ต่อข้อมูลกลางแล้ว' : 'ยังไม่ได้ต่อข้อมูลกลาง'} · <a href="#admin-gdata">ตั้งค่าที่เมนูฐานข้อมูล Google</a></p>`;
    const connect = c ? '' : `<form class="pya__pin" id="mbaLink"><p>ต่อข้อมูลสมาชิกกลาง (ทำครั้งเดียวต่อเครื่อง ขอรหัสจากผู้จัดการ)</p>
      ${MEMBERS_URL ? '' : '<input id="mbaUrl" type="url" autocomplete="off" aria-label="URL ของ Apps Script" placeholder="https://script.google.com/macros/s/…/exec" required>'}
      <input id="mbaCode" type="password" autocomplete="off" aria-label="รหัสข้อมูลกลาง" placeholder="รหัสข้อมูลกลาง" required><button class="abtn y">เชื่อมต่อ</button><p class="adg__err" id="mbaLinkE" role="alert"></p></form>`;
    /* with the central list, only a manager account replaces it */
    if (c && !manage) return connect;
    return connect + `<details class="mba__imp"${data?.rows.length ? '' : ' open'}><summary>${c ? 'อัปเดตข้อมูลกลางจากไฟล์' : 'หรือเลือกไฟล์รายชื่อ (เห็นเฉพาะเครื่องนี้)'}</summary>
      <ol class="mba__how">
        <li>เข้าสู่ระบบหลังบ้านเว็บเก่า: <a href="${OLD_SITE}/admin/" target="_blank" rel="noopener">${OLD_SITE.replace('https://', '')}/admin ↗</a></li>
        <li>เปิดลิงก์ส่งออก จะได้ไฟล์ <code>aap-members-วันที่.json</code>: <a href="${OLD_SITE}/api/admin/members-export/" target="_blank" rel="noopener">ส่งออกสมาชิก ↗</a></li>
        <li>เลือกไฟล์นั้นที่นี่</li>
      </ol>
      <div class="mba__pick"><input type="file" id="mbaF" accept=".json,application/json" aria-label="ไฟล์สมาชิกจากเว็บเก่า"></div>
      <p class="mba__note">${c ? 'รายชื่อในไฟล์จะแทนที่ข้อมูลกลางที่ทุกเครื่องเห็น' : 'ไฟล์อ่านในเครื่องนี้เท่านั้น'} ไฟล์มีข้อมูลส่วนตัวของลูกค้า ใช้เสร็จแล้วลบไฟล์ทิ้ง และอย่าส่งต่อในแชท</p>
    </details>`;
  }

  function draw() {
    const head = `<div class="mba__head"><h2>${settings ? (link() ? 'เชื่อมต่อแล้ว' : 'ยังไม่ได้เชื่อมต่อ') : 'สมาชิก'}</h2>` + (link() ? '<button type="button" class="abtn" id="mbaRe">รีเฟรช</button>' : '') +
      (settings && (data || link()) ? '<button type="button" class="abtn" id="mbaDel">ลบรายชื่อออกจากเครื่องนี้</button>' : '') + '</div>' +
      (err ? `<p class="mba__why" role="alert">${esc(err)}</p>` : '');
    const l = shown();
    if (settings) root.innerHTML = head + (data ? `<p class="mba__why">${link() ? 'ข้อมูลกลาง' : 'ไฟล์ในเครื่องนี้'} ${num(count('all'))} คน · อัปเดตเมื่อ ${when(data.at)}</p>` : '') + importBox();
    else root.innerHTML = head + (data ? `<p class="mba__why">เข้าดูโดย <b>${esc(who)}</b> · ${link() ? 'ข้อมูลกลาง อัปเดตเมื่อ' : 'ข้อมูลจากไฟล์ที่โหลดเมื่อ'} ${when(data.at)}</p>
      <div class="mba__chips" role="group" aria-label="กรองตามช่องทางสมัคร">${Object.keys(LABEL).map(k => `<button type="button" data-f="${k}" aria-pressed="${f === k}" style="--c:${COLOR[k]}">${LABEL[k]}<b>${num(count(k))}</b></button>`).join('')}</div>
      <div class="ofil"><label class="sr" for="mbaQ">ค้นหาสมาชิก</label><input id="mbaQ" type="search" placeholder="ค้นหาชื่อ เบอร์ อีเมล" value="${esc(q)}" autocomplete="off"></div>
      <div class="mba__tbl"><table><thead><tr><th>ชื่อสมาชิก</th><th>โทรศัพท์</th><th>ช่องทาง</th><th>สมัครเมื่อ</th><th>แต้ม</th><th>LINE</th></tr></thead><tbody>
        ${l.length ? l.map(r => `<tr><td><b>${esc(r.name || '—')}</b>${r.email ? `<small>${esc(r.email)}</small>` : ''}</td><td>${esc(r.phone || '—')}</td><td><i class="mba__ch" style="--c:${COLOR[r.channel] || '#eee'}">${LABEL[r.channel] || r.channel}</i></td><td>${when(r.joined)}</td><td>${num(r.points)}</td><td>${r.line ? `ผูกแล้ว${r.card != null ? ` · บัตร ${num(r.card)}` : ''}` : '—'}</td></tr>`).join('')
          : `<tr><td colspan="6" class="mba__none">${data.rows.length ? 'ไม่พบสมาชิก' : 'ยังไม่มีสมาชิก นำเข้าจากเว็บเก่าด้านล่าง'}</td></tr>`}
      </tbody></table></div>` : '') + importBox();
    root.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { f = b.dataset.f; draw(); });
    const qi = $('#mbaQ'); if (qi) qi.oninput = () => { q = qi.value; const p = qi.selectionStart; draw(); const n = $('#mbaQ'); n.focus(); n.setSelectionRange(p, p); };
    const re = $('#mbaRe'); if (re) re.onclick = async () => { await sync(true); if (!err) toast('ข้อมูลล่าสุดแล้ว'); };
    const del = $('#mbaDel'); if (del) del.onclick = () => {
      if (!confirm('ลบรายชื่อสมาชิกและการเชื่อมต่อออกจากเครื่องนี้? (ข้อมูลกลางไม่ถูกลบ)')) return;
      try { localStorage.removeItem(KEY); localStorage.removeItem(LINK); } catch {}
      data = null; err = ''; log?.('auth', 'ลบรายชื่อสมาชิกออกจากเครื่อง'); draw();
    };
    const form = $('#mbaLink'); if (form) form.onsubmit = async e => {
      e.preventDefault();
      const c = { url: MEMBERS_URL || $('#mbaUrl').value.trim(), code: $('#mbaCode').value };
      if (!EXEC.test(c.url)) { $('#mbaLinkE').textContent = 'URL ต้องเป็น https://script.google.com/macros/s/…/exec'; return; }
      $('#mbaLinkE').textContent = 'กำลังเชื่อมต่อ…';
      try {
        const d = await central(c, 'list');
        localStorage.setItem(LINK, JSON.stringify(c)); fetched = Date.now(); err = '';
        /* an empty central list keeps what this device already has until a manager uploads */
        if (d.rows.length || !data) keep(d);
        log?.('auth', 'เชื่อมต่อข้อมูลสมาชิกกลาง'); draw(); toast('เชื่อมต่อแล้ว');
      } catch (er) { const x = $('#mbaLinkE'); if (x) x.textContent = er.message; }
    };
    const file = $('#mbaF'); if (file) file.onchange = async () => {
      const picked = file.files[0]; if (!picked) return;
      if (picked.size > 8e6) return toast('ไฟล์ใหญ่เกินไป');
      let rows; try { rows = readMembers(JSON.parse(await picked.text())); } catch {}
      if (!rows?.length) return toast('อ่านไฟล์ไม่ได้ ใช้ไฟล์ aap-members-….json จากลิงก์ส่งออกของเว็บเก่า');
      const c = link();
      if (c) {
        if (!confirm(`แทนที่ข้อมูลกลางด้วยสมาชิก ${num(rows.length)} คนจากไฟล์นี้? ทุกเครื่องจะเห็นชุดนี้`)) return;
        try { keep(await central(c, 'save', { rows })); err = ''; }
        catch (e) { return toast(e.message); }
      } else keep({ at: Date.now(), rows });
      log?.('auth', `โหลดไฟล์รายชื่อสมาชิก ${num(rows.length)} คน`); draw(); toast(`โหลดสมาชิก ${num(rows.length)} คนแล้ว`);
    };
  }
  if (data && logged !== u) { logged = u; log?.('auth', 'เปิดดูรายชื่อสมาชิก'); }
  draw();
  sync();
  timer = setInterval(() => { if (!root.isConnected) return clearInterval(timer); if (!document.hidden) sync(); }, 15000);
}
