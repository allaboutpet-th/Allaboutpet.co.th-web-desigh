/* ---------- back office → ลูกค้าและสมาชิก ----------
   No database and no PIN: any staff account allowed to see customers opens it. The list comes from the old site's
   export file (/api/admin/members-export/), read in this browser. Only the columns on screen are kept here
   (never the password hashes or login keys in that file), until "ลบรายชื่อออกจากเครื่องนี้". */
import { esc, toast } from './main.js';

export const OLD_SITE = 'https://all-about-pet.onrender.com';
const KEY = 'aap-members-file';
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

let logged = '';
export function mountMembers(root, { u = '', who = '', log } = {}) {
  if (!root) return;
  let data = null, f = 'all', q = '';
  try { const x = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(x?.rows)) data = x; } catch {}
  const $ = s => root.querySelector(s);
  const count = k => !data ? 0 : data.rows.filter(r => k === 'all' ? r.channel !== 'test' : r.channel === k).length;
  const shown = () => (data?.rows || []).filter(r => (f === 'all' ? r.channel !== 'test' : r.channel === f) &&
    (!q || `${r.name} ${r.phone || ''} ${r.email || ''} ${r.username || ''}`.toLowerCase().includes(q.toLowerCase())));

  function importBox() {
    return `<details class="mba__imp"${data ? '' : ' open'}><summary>${data ? 'โหลดไฟล์ใหม่' : 'เลือกไฟล์รายชื่อสมาชิก'}</summary>
      <ol class="mba__how">
        <li>เข้าสู่ระบบหลังบ้านเว็บเก่า: <a href="${OLD_SITE}/admin/" target="_blank" rel="noopener">${OLD_SITE.replace('https://', '')}/admin ↗</a></li>
        <li>เปิดลิงก์ส่งออก จะได้ไฟล์ <code>aap-members-วันที่.json</code>: <a href="${OLD_SITE}/api/admin/members-export/" target="_blank" rel="noopener">ส่งออกสมาชิก ↗</a></li>
        <li>เลือกไฟล์นั้นที่นี่</li>
      </ol>
      <div class="mba__pick"><input type="file" id="mbaF" accept=".json,application/json" aria-label="ไฟล์สมาชิกจากเว็บเก่า"></div>
      <p class="mba__note">ไฟล์อ่านในเครื่องนี้เท่านั้น ไม่ส่งขึ้นฐานข้อมูล ไฟล์มีข้อมูลส่วนตัวของลูกค้า โหลดเสร็จแล้วลบไฟล์ทิ้ง และอย่าส่งต่อในแชท</p>
    </details>`;
  }

  function draw() {
    const head = '<div class="mba__head"><h2>สมาชิก</h2>' + (data ? '<button type="button" class="abtn" id="mbaDel">ลบรายชื่อออกจากเครื่องนี้</button>' : '') + '</div>';
    const l = shown();
    root.innerHTML = head + (data ? `<p class="mba__why">เข้าดูโดย <b>${esc(who)}</b> · ข้อมูลจากไฟล์ที่โหลดเมื่อ ${when(data.at)}</p>
      <div class="mba__chips" role="group" aria-label="กรองตามช่องทางสมัคร">${Object.keys(LABEL).map(k => `<button type="button" data-f="${k}" aria-pressed="${f === k}" style="--c:${COLOR[k]}">${LABEL[k]}<b>${num(count(k))}</b></button>`).join('')}</div>
      <div class="ofil"><label class="sr" for="mbaQ">ค้นหาสมาชิก</label><input id="mbaQ" type="search" placeholder="ค้นหาชื่อ เบอร์ อีเมล" value="${esc(q)}" autocomplete="off"></div>
      <div class="mba__tbl"><table><thead><tr><th>ชื่อสมาชิก</th><th>โทรศัพท์</th><th>ช่องทาง</th><th>สมัครเมื่อ</th><th>แต้ม</th><th>LINE</th></tr></thead><tbody>
        ${l.length ? l.map(r => `<tr><td><b>${esc(r.name || '—')}</b>${r.email ? `<small>${esc(r.email)}</small>` : ''}</td><td>${esc(r.phone || '—')}</td><td><i class="mba__ch" style="--c:${COLOR[r.channel] || '#eee'}">${LABEL[r.channel] || r.channel}</i></td><td>${when(r.joined)}</td><td>${num(r.points)}</td><td>${r.line ? `ผูกแล้ว${r.card != null ? ` · บัตร ${num(r.card)}` : ''}` : '—'}</td></tr>`).join('')
          : `<tr><td colspan="6" class="mba__none">${data.rows.length ? 'ไม่พบสมาชิก' : 'ยังไม่มีสมาชิก นำเข้าจากเว็บเก่าด้านล่าง'}</td></tr>`}
      </tbody></table></div>` : '') + importBox();
    root.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { f = b.dataset.f; draw(); });
    const qi = $('#mbaQ'); if (qi) qi.oninput = () => { q = qi.value; const p = qi.selectionStart; draw(); const n = $('#mbaQ'); n.focus(); n.setSelectionRange(p, p); };
    const del = $('#mbaDel'); if (del) del.onclick = () => {
      if (!confirm('ลบรายชื่อสมาชิกออกจากเครื่องนี้?')) return;
      try { localStorage.removeItem(KEY); } catch {}
      data = null; log?.('auth', 'ลบรายชื่อสมาชิกออกจากเครื่อง'); draw();
    };
    $('#mbaF').onchange = async () => {
      const file = $('#mbaF').files[0]; if (!file) return;
      if (file.size > 8e6) return toast('ไฟล์ใหญ่เกินไป');
      let rows; try { rows = readMembers(JSON.parse(await file.text())); } catch {}
      if (!rows) return toast('อ่านไฟล์ไม่ได้ ใช้ไฟล์ aap-members-….json จากลิงก์ส่งออกของเว็บเก่า');
      data = { at: Date.now(), rows };
      try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { toast('เก็บในเครื่องไม่ได้ เปิดใหม่ต้องเลือกไฟล์อีกครั้ง'); }
      log?.('auth', `โหลดไฟล์รายชื่อสมาชิก ${num(rows.length)} คน`); draw(); toast(`โหลดสมาชิก ${num(rows.length)} คนแล้ว`);
    };
  }
  if (data && logged !== u) { logged = u; log?.('auth', 'เปิดดูรายชื่อสมาชิก'); }
  draw();
}
