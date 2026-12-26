/* ---------- back office → แบนเนอร์: list per slot, on/off, order, and one editor sheet with a live preview ----------
   Shared through Supabase when the banner SQL has been run (writes need the manager PIN); otherwise saved in this browser. */
import { SLOTS, LINKS, SWATCH, LAYOUTS, allBanners, isLive, today, saveBanner, deleteBanner, seedBanners, newId, bannerCard, barItem, bannerCloud, mountBar } from './banners.js';
import { cloud } from './spinStore.js';
import { isManager, managerLogin } from './packStore.js';
import { PRODUCTS, byId } from './data.js';
import { thumb } from './gl.js';
import { esc, toast, RM } from './main.js';

const ST = { live: 'แสดงอยู่', soon: 'ตั้งเวลาไว้', end: 'หมดเวลาแล้ว', off: 'ปิดอยู่' };
const stOf = (b, d = today()) => !b.active ? 'off' : b.starts && d < b.starts ? 'soon' : b.ends && d > b.ends ? 'end' : 'live';
const thd = s => s ? new Date(s + 'T00:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }) : '';
const when = b => b.starts || b.ends ? `${b.starts ? thd(b.starts) : 'วันนี้'} – ${b.ends ? thd(b.ends) : 'ไม่มีกำหนด'}` : 'ไม่มีกำหนดวัน';

/* opts: { canEdit, sheet, closeSheet, bar, ic, log } from admin.js */
export function mountBanners(M, o) {
  const shared = bannerCloud(), needSql = cloud && !shared;
  const locked = () => shared && !isManager();
  const ed = () => o.canEdit && !locked();

  async function act(fn, ok) {
    try { await fn(); mountBar(); if (ok) toast(ok); } catch (e) { toast(e.message || 'บันทึกไม่สำเร็จ'); } draw();
  }

  function draw() {
    const all = allBanners(), d = today();
    M().innerHTML = o.bar('แบนเนอร์', ed() ? `<div class="adm__tools"><button type="button" class="abtn y" id="bnAdd">${o.ic('M12 5v14M5 12h14')}เพิ่มแบนเนอร์</button></div>` : '') + `
      <p class="bad__where">${shared ? '<b class="bad__ok">✓ เชื่อม Supabase</b> ทุกเครื่องและลูกค้าทุกคนเห็นแบนเนอร์เดียวกัน' : needSql
        ? '<b class="bad__warn">ตอนนี้บันทึกได้เฉพาะเครื่องนี้</b> ลูกค้ายังไม่เห็นสิ่งที่แก้ (รอระบบหลักพร้อม)'
        : 'โหมดเครื่องเดียว: แบนเนอร์เก็บในเบราว์เซอร์นี้'}</p>
      ${shared && o.canEdit && !isManager() ? `<form class="bad__pin" id="bnPin"><b>ใส่ PIN ผู้จัดการเพื่อแก้แบนเนอร์</b><input id="bnPinI" type="password" inputmode="numeric" autocomplete="off" maxlength="12" placeholder="PIN ผู้จัดการ" aria-label="PIN ผู้จัดการ"><button class="abtn y" type="submit">ปลดล็อก</button><span class="ped__sum" id="bnPinE" role="alert"></span></form>` : ''}
      ${shared && !all.length && ed() ? `<p class="bad__empty">ยังไม่มีแบนเนอร์ <button type="button" class="abtn" id="bnSeed">ใส่แบนเนอร์ตัวอย่าง 6 อัน</button></p>` : ''}
      <p class="adm__note">ลำดับในแต่ละตำแหน่ง: บนสุดแสดงก่อน (แบนเนอร์ใหม่จะขึ้นบนสุด) · แบนเนอร์ที่ "แสดงอยู่" มีหลายอัน หน้าเว็บจะเลื่อนสลับให้เอง</p>
      ${Object.entries(SLOTS).map(([k, s]) => { const l = all.filter(b => b.slot === k), n = l.filter(b => isLive(b, d)).length; return `
      <section class="bad__slot"><header><h2>${s.th} <span class="bad__n">${n} แสดงอยู่</span></h2><p>${s.d}</p></header>
        ${l.length ? `<ol class="bad__l">${l.map((b, i) => { const st = stOf(b, d); return `<li class="bad__i s-${st}" data-id="${esc(b.id)}">
          <div class="bad__pv${k === 'bar' ? ' bad__pv--bar' : ''}" aria-hidden="true">${k === 'bar' ? `<div class="tbar tbar--pv">${barItem(b, 'div').replace('tbar__i', 'tbar__i on')}</div>` : bannerCard(b, 'div')}</div>
          <div class="bad__m"><b>${esc(b.title)}</b><small>${esc(LINKS.find(x => x[0] === b.href)?.[1] || b.href || '')}${b.by ? ` · แก้โดย ${esc(b.by)}` : ''}</small>
            <span><span class="cst cst--${st === 'live' ? 'live' : st === 'soon' ? 'soon' : st === 'end' ? 'end' : 'off'}">${ST[st]}</span><small>${when(b)}</small></span></div>
          ${ed() ? `<div class="bad__a"><label class="sw"><input type="checkbox" data-on ${b.active ? 'checked' : ''} aria-label="แสดงแบนเนอร์ ${esc(b.title)}"><span></span>${b.active ? 'เปิด' : 'ปิด'}</label>
            <button type="button" class="abtn sm" data-up ${i ? '' : 'disabled'} aria-label="เลื่อนขึ้น">↑</button><button type="button" class="abtn sm" data-dn ${i < l.length - 1 ? '' : 'disabled'} aria-label="เลื่อนลง">↓</button>
            <button type="button" class="abtn sm" data-ed>แก้ไข</button></div>` : ''}</li>`; }).join('')}</ol>` : '<p class="empty">ยังไม่มีแบนเนอร์ในตำแหน่งนี้</p>'}
      </section>`; }).join('')}`;
    const $ = s => M().querySelector(s);
    $('#bnAdd') && ($('#bnAdd').onclick = () => edit(null));
    $('#bnSeed') && ($('#bnSeed').onclick = () => act(async () => { for (const b of seedBanners()) await saveBanner(b); }, 'ใส่แบนเนอร์ตัวอย่างแล้ว'));
    const pf = $('#bnPin'); if (pf) pf.onsubmit = async e => { e.preventDefault(); const v = $('#bnPinI').value.trim(); if (!v) return;
      try { await managerLogin(v); toast('ปลดล็อกแล้ว แก้แบนเนอร์ได้'); draw(); } catch (er) { $('#bnPinE').textContent = er.message; $('#bnPinI').select(); } };
    const byLi = x => all.find(b => b.id === x.closest('[data-id]').dataset.id);
    M().querySelectorAll('[data-on]').forEach(x => x.onchange = () => { const b = byLi(x); act(() => saveBanner({ ...b, active: x.checked }), x.checked ? `เปิดแบนเนอร์ "${b.title}" แล้ว` : `ปิดแบนเนอร์ "${b.title}" แล้ว`); o.log?.('promo', `${x.checked ? 'เปิด' : 'ปิด'}แบนเนอร์ ${b.title}`); });
    M().querySelectorAll('[data-ed]').forEach(x => x.onclick = () => edit(byLi(x)));
    M().querySelectorAll('[data-up],[data-dn]').forEach(x => x.onclick = () => { const b = byLi(x), l = all.filter(y => y.slot === b.slot), i = l.indexOf(b), j = i + (x.hasAttribute('data-up') ? -1 : 1);
      [l[i], l[j]] = [l[j], l[i]]; act(async () => { for (const [k, y] of l.entries()) if (y.sort !== k) await saveBanner({ ...y, sort: k }); }); });
  }

  /* ---------- editor ---------- */
  const shrink = (file, max) => new Promise((ok, no) => { const u = URL.createObjectURL(file), im = new Image();
    im.onload = () => { const r = Math.min(1, max / Math.max(im.width, im.height * .75)), c = document.createElement('canvas'); c.width = Math.round(im.width * r); c.height = Math.round(im.height * r);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
      let q = .86, out; do { out = c.toDataURL('image/webp', q); q -= .08; } while (out.length * .75 > 560000 && q > .4);
      if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/jpeg', .82); ok(out); };
    im.onerror = () => { URL.revokeObjectURL(u); no(); }; im.src = u; });

  function edit(b0) {
    if (!ed()) return;
    const isNew = !b0, all = allBanners();
    const d = b0 ? structuredClone(b0) : { id: '', slot: 'home', layout: 'image', imgM: '', title: '', sub: '', cta: '', href: '#promos', tag: '', color: SWATCH[0], packs: [], img: '', active: true, starts: '', ends: '', sort: 0 };
    d.packs ||= []; d.layout ||= 'card';
    const init = JSON.stringify(d); let mode = 'edit';
    const el = o.sheet({ kicker: isNew ? 'แบนเนอร์ใหม่' : 'แก้ไขแบนเนอร์', title: isNew ? 'เพิ่มแบนเนอร์' : esc(b0.title), wide: true, body: `<form id="bnF" class="cdf bnf" novalidate>
      <div class="cdf__pv"><p class="cdf__pvh">ตัวอย่างบนหน้าเว็บ</p><div id="bnPv" class="bnf__pv"></div></div>
      <fieldset class="ped__g"><legend>1. วางตรงไหน</legend>
        <div class="chipsx" role="radiogroup" aria-label="ตำแหน่ง">${Object.entries(SLOTS).map(([k, s]) => `<button type="button" role="radio" data-slot="${k}">${s.th}</button>`).join('')}</div><small class="bnf__hint" id="bnSlotD"></small>
        <div class="chipsx" role="radiogroup" aria-label="รูปแบบ" id="bnLay">${Object.entries(LAYOUTS).map(([k, l]) => `<button type="button" role="radio" data-lay="${k}">${l}</button>`).join('')}</div></fieldset>
      <fieldset class="ped__g"><legend>2. ข้อความ</legend>
        <label class="fl"><span>หัวข้อ <i>*</i> <small id="bnTn"></small></span><input id="bnT" maxlength="80" value="${esc(d.title)}" placeholder="เช่น 12.12 ลดทั้งร้าน"></label>
        <label class="fl" data-nb><span>ข้อความรอง <small>(ไม่บังคับ)</small></span><textarea id="bnS" rows="2" maxlength="160" placeholder="รายละเอียดสั้นๆ 1–2 บรรทัด">${esc(d.sub)}</textarea></label>
        <div class="fl2"><label class="fl"><span>ข้อความบนปุ่ม</span><input id="bnC" maxlength="30" value="${esc(d.cta)}" placeholder="ดูเลย"></label>
          <label class="fl"><span>กดแล้วไปหน้า</span><select id="bnH" class="cdf__sel">${LINKS.map(([v, l]) => `<option value="${v}"${d.href === v ? ' selected' : ''}>${l}</option>`).join('')}${LINKS.some(x => x[0] === d.href) || !d.href ? '' : `<option value="${esc(d.href)}" selected>${esc(d.href)}</option>`}</select></label>
          <label class="fl" data-nb><span>ป้ายสติกเกอร์ <small>(เช่น SALE, NEW, 12.12)</small></span><input id="bnG" maxlength="8" value="${esc(d.tag)}" placeholder="SALE"></label></div></fieldset>
      <fieldset class="ped__g"><legend>3. สีและภาพ</legend>
        <div class="fl"><span>สีพื้น</span><div class="bnf__sw" role="radiogroup" aria-label="สีพื้น">${SWATCH.map(c => `<button type="button" role="radio" data-col="${c}" style="--c:${c}" aria-label="${c}"></button>`).join('')}<label class="bnf__cc" title="เลือกสีเอง"><input type="color" id="bnCol" value="${esc(d.color || SWATCH[0])}" aria-label="เลือกสีเอง"></label></div></div>
        <div class="fl" data-nb id="bnPk"><span>ถุง 3D ในแบนเนอร์ <small id="bnPkN"></small></span><div class="chipsx chipsx--sm bnf__pk">${PRODUCTS.map(p => `<button type="button" data-pk="${p.id}"><img src="${thumb(p.id)}" alt="">${esc(p.th)}</button>`).join('')}</div></div>
        <div class="fl" data-nb><span id="bnImL"></span><div class="bnf__im"><label class="abtn sm">${o.ic('M12 21V9M7 14l5-5 5 5M4 3h16')}<span id="bnImB"></span><input type="file" accept="image/*" id="bnIm" hidden></label><button type="button" class="ped__lnk red" id="bnImX">ลบรูป</button></div><small id="bnImH"></small></div>
        <div class="fl" id="bnMw"><span>รูปสำหรับมือถือ <small>(ไม่บังคับ แต่แนะนำ)</small></span><div class="bnf__im"><label class="abtn sm">${o.ic('M12 21V9M7 14l5-5 5 5M4 3h16')}<span id="bnMB"></span><input type="file" accept="image/*" id="bnM" hidden></label><button type="button" class="ped__lnk red" id="bnMX">ลบรูป</button></div><small>ถ้ารูปหลักเป็นแนวยาว บนมือถือตัวหนังสือจะเล็ก ทำอีกไฟล์ขนาด 1080 × 1080 หรือ 1080 × 1350 px จะอ่านง่ายกว่า · ไม่ใส่ = ใช้รูปหลัก</small></div></fieldset>
      <fieldset class="ped__g"><legend>4. แสดงเมื่อไร</legend>
        <div class="fl2"><label class="fl"><span>เริ่ม <small>(ว่าง = ทันที)</small></span><input type="date" id="bnA" value="${esc(d.starts || '')}"></label>
          <label class="fl"><span>ถึงวันที่ <small>(ว่าง = ไม่มีกำหนด)</small></span><input type="date" id="bnB" value="${esc(d.ends || '')}"></label></div>
        <label class="sw"><input type="checkbox" id="bnOn" ${d.active ? 'checked' : ''}><span></span>เปิดแสดง</label></fieldset>
    </form>` });
    const $p = s => el.querySelector(s), ft = el.querySelector('.adr__ft'); el.querySelector('.adr__p').classList.add('ped__p');
    const paint = () => {
      el.querySelectorAll('[data-slot]').forEach(x => x.setAttribute('aria-pressed', x.setAttribute('aria-checked', x.dataset.slot === d.slot) ?? x.dataset.slot === d.slot));
      el.querySelectorAll('[data-lay]').forEach(x => x.setAttribute('aria-pressed', x.dataset.lay === d.layout));
      el.querySelectorAll('[data-col]').forEach(x => x.setAttribute('aria-checked', x.dataset.col.toLowerCase() === (d.color || '').toLowerCase()));
      el.querySelectorAll('[data-pk]').forEach(x => x.setAttribute('aria-pressed', d.packs.includes(x.dataset.pk)));
      const bar = d.slot === 'bar', art = !bar && d.layout === 'image';
      $p('#bnSlotD').textContent = SLOTS[d.slot].d; $p('#bnLay').hidden = bar;
      el.querySelectorAll('[data-nb]').forEach(x => x.hidden = bar);
      $p('#bnPk').hidden = bar || art || !!d.img;
      $p('#bnPkN').textContent = `(เลือก ${d.packs.length}/3 · ใช้เมื่อไม่มีรูป)`;
      $p('#bnTn').textContent = art ? '(ใช้เป็นคำอธิบายรูป สำหรับคนที่มองไม่เห็นรูป)' : bar ? '(1 บรรทัด ไม่เกิน ~60 ตัวอักษร)' : '';
      $p('#bnImL').textContent = art ? 'รูปแบนเนอร์ (ทำจากกราฟิก)' : 'รูปแทนถุง 3D (ไม่บังคับ)';
      $p('#bnImH').textContent = art ? 'ได้ทุกทรง: ยาว (1800 × 400) สั้น (1800 × 900) สี่เหลี่ยม (1200 × 1200) แนวตั้ง (1080 × 1350) แสดงเต็มรูปไม่ตัดขอบ ช่องจะกว้างแคบตามทรงรูป เว็บย่อไฟล์ให้เองไม่เกิน 560 KB' : 'ใส่รูปแล้วถุง 3D จะไม่แสดง';
      $p('#bnImB').textContent = d.img ? 'เปลี่ยนรูป' : 'อัปโหลดรูป'; $p('#bnImX').hidden = !d.img;
      $p('#bnMw').hidden = !art; $p('#bnMB').textContent = d.imgM ? 'เปลี่ยนรูปมือถือ' : 'อัปโหลดรูปมือถือ'; $p('#bnMX').hidden = !d.imgM;
      el.querySelectorAll('[data-nb] textarea,[data-nb] #bnG').forEach(x => x.closest('[data-nb]').hidden = bar || art);
      const pv = { ...d, title: d.title || 'หัวข้อแบนเนอร์', layout: art && !d.img ? 'card' : d.layout };
      $p('#bnPv').innerHTML = bar ? `<div class="tbar tbar--pv">${barItem(pv, 'div').replace('tbar__i', 'tbar__i on')}</div>` : `<div class="bnrs in bnf__one">${bannerCard(pv, 'div')}</div>`;
    };
    el.querySelectorAll('[data-slot]').forEach(x => x.onclick = () => { d.slot = x.dataset.slot; paint(); });
    el.querySelectorAll('[data-lay]').forEach(x => x.onclick = () => { d.layout = x.dataset.lay; paint(); });
    el.querySelectorAll('[data-col]').forEach(x => x.onclick = () => { d.color = x.dataset.col; $p('#bnCol').value = d.color; paint(); });
    $p('#bnCol').oninput = e => { d.color = e.target.value; paint(); };
    el.querySelectorAll('[data-pk]').forEach(x => x.onclick = () => { const k = x.dataset.pk; d.packs = d.packs.includes(k) ? d.packs.filter(y => y !== k) : d.packs.length >= 3 ? (toast('เลือกได้สูงสุด 3 ถุง'), d.packs) : [...d.packs, k]; paint(); });
    [['#bnT', 'title'], ['#bnS', 'sub'], ['#bnC', 'cta'], ['#bnG', 'tag'], ['#bnA', 'starts'], ['#bnB', 'ends']].forEach(([s, k]) => $p(s).oninput = e => { d[k] = e.target.value; paint(); });
    $p('#bnH').onchange = e => { d.href = e.target.value; };
    $p('#bnOn').onchange = e => { d.active = e.target.checked; };
    $p('#bnIm').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { d.img = await shrink(f, d.layout === 'image' ? 1800 : 900); paint(); } catch { toast('เปิดรูปนี้ไม่ได้ ลองไฟล์ JPG หรือ PNG'); } };
    $p('#bnImX').onclick = () => { d.img = ''; paint(); };
    $p('#bnM').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { d.imgM = await shrink(f, 1080); paint(); } catch { toast('เปิดรูปนี้ไม่ได้ ลองไฟล์ JPG หรือ PNG'); } };
    $p('#bnMX').onclick = () => { d.imgM = ''; paint(); };

    const dirty = () => JSON.stringify(d) !== init;
    const close = () => { el._close = null; o.closeSheet(); };
    el._close = () => { if (dirty() && mode === 'edit') { mode = 'leave'; foot(); } else close(); };
    async function save() {
      const err = !d.title.trim() ? 'ใส่หัวข้อก่อน' : d.slot !== 'bar' && d.layout === 'image' && !d.img ? 'แบนเนอร์แบบรูปเต็มต้องอัปโหลดรูป' : d.starts && d.ends && d.ends < d.starts ? 'วันสิ้นสุดต้องไม่ก่อนวันเริ่ม' : '';
      if (err) { $p('#bnSum').textContent = err; return; }
      const row = { ...d, title: d.title.trim(), id: d.id || newId(d.slot), sort: isNew || d.slot !== b0.slot ? Math.min(0, ...all.filter(b => b.slot === d.slot).map(b => b.sort)) - 1 : d.sort };
      if (row.layout !== 'image') row.imgM = '';
      if (row.slot === 'bar') { row.layout = 'card'; row.packs = []; row.img = ''; row.imgM = ''; row.sub = ''; row.tag = ''; }
      const b = $p('#bnSave'); b.disabled = true; b.textContent = 'กำลังบันทึก…';
      try { await saveBanner(row); o.log?.('promo', `${isNew ? 'เพิ่ม' : 'แก้'}แบนเนอร์ ${row.title} (${SLOTS[row.slot].th})`); mountBar(); close(); toast(isNew ? 'เพิ่มแบนเนอร์แล้ว' : 'บันทึกแบนเนอร์แล้ว'); draw(); }
      catch (e) { b.disabled = false; b.textContent = 'บันทึก'; $p('#bnSum').textContent = e.message || 'บันทึกไม่สำเร็จ'; }
    }
    function foot() {
      if (mode === 'edit') ft.innerHTML = `<p class="ped__sum" id="bnSum" role="alert"></p><div class="ped__btns"><button type="button" class="abtn" id="bnX">ยกเลิก</button><button type="button" class="abtn y" id="bnSave">${isNew ? 'เพิ่มแบนเนอร์' : 'บันทึก'}</button></div>${isNew ? '' : '<div class="ped__more"><button type="button" class="ped__lnk red" id="bnDel">ลบแบนเนอร์นี้</button></div>'}`;
      else if (mode === 'leave') ft.innerHTML = `<p class="adr__q"><b>ยังไม่ได้บันทึก</b> ทิ้งการแก้ไขไหม?</p><div class="ped__btns"><button type="button" class="abtn" id="bnBack">กลับไปแก้ต่อ</button><button type="button" class="abtn red" id="bnDrop">ทิ้งการแก้ไข</button></div>`;
      else if (mode === 'del') ft.innerHTML = `<p class="adr__q"><b>ลบ "${esc(b0.title)}"?</b> ลบแล้วกู้คืนไม่ได้ ถ้าแค่อยากซ่อน ให้ปิดสวิตช์แทน</p><p class="ped__sum" id="bnSum" role="alert"></p><div class="ped__btns"><button type="button" class="abtn" id="bnBack">ไม่ลบ</button><button type="button" class="abtn red" id="bnDelOk">ลบแบนเนอร์</button></div>`;
      const on = (s, f) => { const x = $p(s); if (x) x.onclick = f; };
      on('#bnX', el._close); on('#bnSave', save); on('#bnBack', () => { mode = 'edit'; foot(); }); on('#bnDrop', close);
      on('#bnDel', () => { mode = 'del'; foot(); $p('#bnBack').focus(); });
      on('#bnDelOk', async () => { try { await deleteBanner(b0.id); o.log?.('promo', `ลบแบนเนอร์ ${b0.title}`); mountBar(); close(); toast('ลบแบนเนอร์แล้ว'); draw(); } catch (e) { $p('#bnSum').textContent = e.message; } });
    }
    paint(); foot();
  }

  draw();
}
