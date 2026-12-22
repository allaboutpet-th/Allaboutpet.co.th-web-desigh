/* ---------- back office → ลูกค้าและสมาชิก: the members that now live on this site (Supabase shop_members) ----------
   No PIN here: the back office login of a manager account opens the database session (admin.js). The members come from the old site once:
   its back office gives a file at /api/admin/members-export/, the "นำเข้าจากเว็บเก่า" box here loads it.
   Importing the same file again only updates the members, so it can be repeated right before the switch. */
import { cloud, rpc, token } from './spinStore.js';
import { esc, toast } from './main.js';

export const OLD_SITE = 'https://all-about-pet.onrender.com';
const LABEL = { all: 'สมาชิกทั้งหมด', form: 'กรอกแบบฟอร์ม', google: 'Google', line: 'LINE', other: 'อื่น ๆ', test: 'สมาชิกทดลอง' };
const COLOR = { all: '#FFDBE5', form: '#E3D0FF', google: '#C4E1FF', line: '#B8F4C9', other: '#EEEEEE', test: '#FFE7A3' };
const when = t => t ? new Date(t).toLocaleString('th-TH', { day: 'numeric', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
const num = n => Number(n || 0).toLocaleString('th-TH');

let logged = '';
export function mountMembers(root, { who = '', log, relogin } = {}) {
  if (!root) return;
  let data = null, err = '', f = 'all', q = '', busy = false, last = null;
  const $ = s => root.querySelector(s);

  async function load() {
    if (!token()) return draw();
    try {
      data = await rpc('shop_members_list', { p_token: token().token }); err = '';
      if (logged !== token().token) { logged = token().token; log?.('auth', 'เปิดดูรายชื่อสมาชิก'); }
    }
    catch (e) { err = /shop_members_list/.test(e.message) ? 'ยังไม่ได้รัน SQL 20261221000000_members.sql ใน Supabase' : e.message; data = null; }
    if (root.isConnected) draw();
  }
  const count = k => !data ? 0 : k === 'all' ? data.rows.filter(r => r.channel !== 'test').length : k === 'test' ? data.counts.test : data.counts[k];
  const shown = () => (data?.rows || []).filter(r => (f === 'all' ? r.channel !== 'test' : r.channel === f) &&
    (!q || `${r.name} ${r.phone || ''} ${r.email || ''} ${r.username || ''}`.toLowerCase().includes(q.toLowerCase())));

  function importBox() {
    return `<details class="mba__imp"${busy || last || (data && !data.rows.length) ? ' open' : ''}><summary>นำเข้าสมาชิกจากเว็บเก่า</summary>
      <ol class="mba__how">
        <li>เข้าสู่ระบบหลังบ้านเว็บเก่า: <a href="${OLD_SITE}/admin/" target="_blank" rel="noopener">${OLD_SITE.replace('https://', '')}/admin ↗</a></li>
        <li>เปิดลิงก์ส่งออก จะได้ไฟล์ <code>aap-members-วันที่.json</code>: <a href="${OLD_SITE}/api/admin/members-export/" target="_blank" rel="noopener">ส่งออกสมาชิก ↗</a></li>
        <li>เลือกไฟล์นั้นที่นี่ แล้วกดนำเข้า (นำเข้าซ้ำได้ สมาชิกจะไม่ซ้ำ)</li>
      </ol>
      <div class="mba__pick"><input type="file" id="mbaF" accept=".json,application/json" aria-label="ไฟล์สมาชิกจากเว็บเก่า">
        <button type="button" class="abtn y" id="mbaGo"${busy ? ' disabled' : ''}>${busy ? 'กำลังนำเข้า…' : 'นำเข้า'}</button></div>
      <p class="mba__note">ไฟล์มีข้อมูลส่วนตัวของลูกค้า นำเข้าเสร็จแล้วลบไฟล์ทิ้ง และอย่าส่งต่อในแชท</p>
      ${last ? `<p class="mba__ok" role="status">✓ นำเข้าแล้ว: สมาชิก ${num(last.members)} คน · รหัสผ่าน ${num(last.passwords)} · Google/LINE ${num(last.social)} · ผูก LINE ${num(last.line)} · ประวัติแต้ม ${num(last.points)} รายการ${last.duplicates ? ` · ข้อมูลติดต่อซ้ำ ${last.duplicates} ช่อง (เก็บไว้กับคนแรก)` : ''}${last.skipped ? ` · ข้าม ${last.skipped} รายการ` : ''}</p>` : ''}
    </details>`;
  }

  function draw() {
    const head = '<div class="mba__head"><h2>สมาชิก</h2>' + (data ? '<button type="button" class="abtn" id="mbaRe">รีเฟรช</button>' : '') + '</div>';
    if (!cloud) { root.innerHTML = head + '<p class="mba__why">ยังไม่ได้เชื่อม Supabase (ใส่ key ใน js/spinConfig.js)</p>'; return; }
    const again = '<button type="button" class="abtn y" id="mbaIn">ออกจากระบบแล้วเข้าใหม่</button>';
    const bind = () => { const x = $('#mbaIn'); if (x) x.onclick = () => relogin?.(); };
    if (!token() || token().role !== 'manager') {
      const why = sessionStorage.getItem('aap-cloud-err');
      root.innerHTML = head + `<p class="mba__why">คุณเข้าระบบเป็น <b>${esc(who)}</b> · รายชื่อสมาชิกเปิดได้เมื่อเข้าหลังร้านด้วยบัญชีผู้จัดการและ PIN ผู้จัดการ</p>` +
        (why ? `<p class="mba__why" role="alert">${esc(why)}</p>` : '') + again;
      return bind();
    }
    const l = shown();
    root.innerHTML = head + `<p class="mba__why">เข้าดูโดย <b>${esc(who)}</b></p>` + (err ? `<p class="mba__why" role="alert">${esc(err)}</p>${again}` : '') + (!data ? (err ? '' : '<p class="mba__why">กำลังโหลดสมาชิก…</p>') : `
      <div class="mba__chips" role="group" aria-label="กรองตามช่องทางสมัคร">${Object.keys(LABEL).map(k => `<button type="button" data-f="${k}" aria-pressed="${f === k}" style="--c:${COLOR[k]}">${LABEL[k]}<b>${num(count(k))}</b></button>`).join('')}</div>
      <div class="ofil"><label class="sr" for="mbaQ">ค้นหาสมาชิก</label><input id="mbaQ" type="search" placeholder="ค้นหาชื่อ เบอร์ อีเมล" value="${esc(q)}" autocomplete="off"></div>
      <div class="mba__tbl"><table><thead><tr><th>ชื่อสมาชิก</th><th>โทรศัพท์</th><th>ช่องทาง</th><th>สมัครเมื่อ</th><th>แต้ม</th><th>LINE</th></tr></thead><tbody>
        ${l.length ? l.map(r => `<tr><td><b>${esc(r.name || '—')}</b>${r.email ? `<small>${esc(r.email)}</small>` : ''}</td><td>${esc(r.phone || '—')}</td><td><i class="mba__ch" style="--c:${COLOR[r.channel] || '#eee'}">${LABEL[r.channel] || r.channel}</i></td><td>${when(r.joined)}</td><td>${num(r.points)}</td><td>${r.line ? `ผูกแล้ว${r.card != null ? ` · บัตร ${num(r.card)}` : ''}` : '—'}</td></tr>`).join('')
          : `<tr><td colspan="6" class="mba__none">${data.rows.length ? 'ไม่พบสมาชิก' : 'ยังไม่มีสมาชิก นำเข้าจากเว็บเก่าด้านล่าง'}</td></tr>`}
      </tbody></table></div>`) + importBox();
    bind();
    root.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { f = b.dataset.f; draw(); });
    const qi = $('#mbaQ'); if (qi) qi.oninput = () => { q = qi.value; const p = qi.selectionStart; draw(); const n = $('#mbaQ'); n.focus(); n.setSelectionRange(p, p); };
    const re = $('#mbaRe'); if (re) re.onclick = load;
    $('#mbaGo').onclick = async () => {
      const file = $('#mbaF').files[0]; if (!file) return toast('เลือกไฟล์สมาชิกจากเว็บเก่าก่อน');
      if (file.size > 8e6) return toast('ไฟล์ใหญ่เกินไป');
      let body; try { body = JSON.parse(await file.text()); } catch { return toast('อ่านไฟล์ไม่ได้ ใช้ไฟล์ .json จากลิงก์ส่งออกของเว็บเก่า'); }
      if (body?.format !== 'aap-members-v1') return toast('ไฟล์นี้ไม่ใช่ไฟล์ส่งออกสมาชิกของเว็บเก่า');
      if (!confirm(`นำเข้าสมาชิก ${num(body.members?.length)} คน จากไฟล์ ${file.name} ?`)) return;
      busy = true; draw();
      try { last = await rpc('shop_members_import', { p_token: token().token, p_data: body }); toast(`นำเข้าสมาชิก ${num(last.members)} คนแล้ว`); }
      catch (e) { toast(/shop_members_import/.test(e.message) ? 'ยังไม่ได้รัน SQL 20261221000000_members.sql ใน Supabase' : e.message); }
      busy = false; await load();
    };
  }
  draw(); load();
}
