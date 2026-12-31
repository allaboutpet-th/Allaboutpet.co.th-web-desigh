/* ---------- back office → ลูกค้าและสมาชิก: the members that now live on this site (Supabase shop_members) ----------
   Managers unlock with their PIN (same as ออเดอร์ LINE / the 12.12 desk). The members come from the old site once:
   its back office gives a file at /api/admin/members-export/, the "นำเข้าจากเว็บเก่า" box here loads it.
   Importing the same file again only updates the members, so it can be repeated right before the switch. */
import { cloud, rpc, token, store } from './spinStore.js';
import { esc, toast } from './main.js';
import { SUPABASE, FALLBACK } from './spinConfig.js';
import { backupApi } from './backup.js';
import { storeCode, keepStoreCode } from './backupAdmin.js';

/* is Supabase refusing everything (over quota / paused)? only then does the Cloudflare copy stand in */
const isDown = () => fetch(`${SUPABASE.url}/rest/v1/shop_pack?select=product_id&limit=1`, { headers: { apikey: SUPABASE.key }, signal: AbortSignal.timeout(8000) })
  .then(r => [402, 503, 540].includes(r.status), () => false);

export const OLD_SITE = 'https://all-about-pet.onrender.com';
const LABEL = { all: 'สมาชิกทั้งหมด', form: 'กรอกแบบฟอร์ม', google: 'Google', line: 'LINE', other: 'อื่น ๆ', test: 'สมาชิกทดลอง' };
const CHIPS = ['all', 'form', 'google', 'line', 'test']; // no 'other' chip: the four sign-up channels already cover it
const COLOR = { all: '#FFDBE5', form: '#E3D0FF', google: '#C4E1FF', line: '#B8F4C9', other: '#EEEEEE', test: '#FFE7A3' };
const when = t => t ? new Date(t).toLocaleString('th-TH', { day: 'numeric', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
const num = n => Number(n || 0).toLocaleString('th-TH');

export function mountMembers(root) {
  if (!root) return;
  let data = null, err = '', f = 'all', q = '', busy = false, last = null, spare = false;
  const $ = s => root.querySelector(s);

  async function fromCopy() {
    spare = true;
    const code = storeCode(); if (!code) { data = null; err = ''; return draw(); }
    try { data = await backupApi('/staff/members', { code }); err = ''; } catch (e) { data = null; err = e.message; }
    if (root.isConnected) draw();
  }
  async function load() {
    if (FALLBACK && cloud && await isDown()) return fromCopy();
    spare = false;
    if (!token()) return draw();
    try { data = await rpc('shop_members_list', { p_token: token().token }); err = ''; }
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

  function table() {
    const l = shown();
    return `
      <div class="mba__chips" role="group" aria-label="กรองตามช่องทางสมัคร">${CHIPS.map(k => `<button type="button" data-f="${k}" aria-pressed="${f === k}" style="--c:${COLOR[k]}">${LABEL[k]}<b>${num(count(k))}</b></button>`).join('')}</div>
      <div class="ofil"><label class="sr" for="mbaQ">ค้นหาสมาชิก</label><input id="mbaQ" type="search" placeholder="ค้นหาชื่อ เบอร์ อีเมล" value="${esc(q)}" autocomplete="off"></div>
      <div class="mba__tbl"><table><thead><tr><th>ชื่อสมาชิก</th><th>โทรศัพท์</th><th>ช่องทาง</th><th>สมัครเมื่อ</th><th>แต้ม</th><th>LINE</th></tr></thead><tbody>
        ${l.length ? l.map(r => `<tr><td><b>${esc(r.name || '—')}</b>${r.email ? `<small>${esc(r.email)}</small>` : ''}</td><td>${esc(r.phone || '—')}</td><td><i class="mba__ch" style="--c:${COLOR[r.channel] || '#eee'}">${LABEL[r.channel] || r.channel}</i></td><td>${when(r.joined)}</td><td>${num(r.points)}</td><td>${r.line ? `ผูกแล้ว${r.card != null ? ` · บัตร ${num(r.card)}` : ''}` : '—'}</td></tr>`).join('')
          : `<tr><td colspan="6" class="mba__none">${data.rows.length ? 'ไม่พบสมาชิก' : 'ยังไม่มีสมาชิก'}</td></tr>`}
      </tbody></table></div>`;
  }
  function wireTable() {
    root.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { f = b.dataset.f; draw(); });
    const qi = $('#mbaQ'); if (qi) qi.oninput = () => { q = qi.value; const p = qi.selectionStart; draw(); const n = $('#mbaQ'); n.focus(); n.setSelectionRange(p, p); };
    const re = $('#mbaRe'); if (re) re.onclick = load;
  }

  function draw() {
    const head = '<div class="mba__head"><h2>สมาชิก</h2>' + (data ? '<button type="button" class="abtn" id="mbaRe">รีเฟรช</button>' : '') + '</div>';
    if (!cloud) { root.innerHTML = head + '<p class="mba__why">ยังไม่ได้เชื่อม Supabase (ใส่ key ใน js/spinConfig.js)</p>'; return; }
    if (spare) {
      root.innerHTML = head + `<p class="mba__why">ระบบหลักใช้ไม่ได้ กำลังแสดง<b>สำเนาสำรอง</b>${data ? ` เมื่อ ${when(data.at)}` : ''} ดูได้อย่างเดียว</p>` +
        (err ? `<p class="mba__why" role="alert">${esc(err)}</p>` : '') +
        (!storeCode() || err ? `<form class="pya__pin" id="mbaCodeF"><input id="mbaCode" type="password" autocomplete="off" aria-label="รหัสร้าน" placeholder="รหัสร้าน" required><button class="abtn y">เปิดดู</button></form>` : data ? table() : '<p class="mba__why">กำลังโหลดสมาชิก…</p>');
      const cf = $('#mbaCodeF'); if (cf) cf.onsubmit = e => { e.preventDefault(); keepStoreCode($('#mbaCode').value); fromCopy(); };
      return wireTable();
    }
    if (!token() || token().role !== 'manager') {
      root.innerHTML = head + `<form class="pya__pin" id="mbaPin"><p>${token() ? 'ข้อมูลสมาชิกต้องใช้ PIN ผู้จัดการ' : 'ใส่ PIN ผู้จัดการเพื่อดูและนำเข้าสมาชิก'}</p>
        <input id="mbaPinI" type="password" inputmode="numeric" autocomplete="off" aria-label="PIN ผู้จัดการ" placeholder="PIN"><button class="abtn y">ปลดล็อก</button><p class="adg__err" id="mbaPinE" role="alert"></p></form>`;
      $('#mbaPin').onsubmit = async e => { e.preventDefault(); const v = $('#mbaPinI').value.trim(); if (!v) return;
        try { await store.login(v); if (token()?.role !== 'manager') throw new Error('PIN นี้ไม่ใช่ผู้จัดการ'); toast('ปลดล็อกแล้ว'); load(); }
        catch (er) { $('#mbaPinE').textContent = er.message; } };
      return;
    }
    root.innerHTML = head + (err ? `<p class="mba__why" role="alert">${esc(err)}</p>` : '') + (!data ? (err ? '' : '<p class="mba__why">กำลังโหลดสมาชิก…</p>') : table()) + importBox();
    wireTable();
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
