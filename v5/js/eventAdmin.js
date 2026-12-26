/* ---------- back office → กิจกรรม: write the shop's events and upload their photos ----------
   Each event: title, place, date, story, a shape for its frame (portrait, square, round, wide: picked from the photo,
   changeable), a colour, one main photo plus up to 8 more. Order here = order in the gallery. Shared through Supabase
   once …_events.sql has been run (writes need the manager PIN); otherwise this browser only. */
import { savedEvents, saveEvents, evCloud, SHAPES, EV_COLORS, EV_MAX, EV_MORE, thDate, newId } from './eventStore.js';
import { cloud } from './spinStore.js';
import { isManager, managerLogin } from './packStore.js';
import { esc, toast } from './main.js';

const clone = x => JSON.parse(JSON.stringify(x));
/* shrink a picture to a data URL under ~560 KB, and report its shape */
const shrink = (file, max = 1800) => new Promise((ok, no) => { const u = URL.createObjectURL(file), im = new Image();
  im.onload = () => { const r = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * r); c.height = Math.round(im.height * r);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
    let q = .86, out; do { out = c.toDataURL('image/webp', q); q -= .08; } while (out.length * .75 > 560000 && q > .4);
    if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/jpeg', .82);
    const a = im.width / im.height; ok({ url: out, shape: a > 1.3 ? 'wide' : a < .85 ? 'portrait' : 'square' }); };
  im.onerror = () => { URL.revokeObjectURL(u); no(); }; im.src = u; });

/* opts: { canEdit, bar, ic, log } */
export function mountEventAdmin(M, o) {
  const shared = evCloud(), needSql = cloud && !shared;
  const ed = () => o.canEdit && !(shared && !isManager());
  let d = clone(savedEvents() || []), init = JSON.stringify(d), sel = d.length ? 0 : -1, saving = false;
  const dirty = () => JSON.stringify(d) !== init, cur = () => d[sel];

  const thumbOf = e => `<span class="eva__th eva__th--${e.shape}" style="--c:${e.color || '#F1CD7E'}">${e.photo ? `<img src="${esc(e.photo)}" alt="">` : '<b class="disp">EV</b>'}</span>`;
  function editor() {
    const e = cur(); if (!e) return `<div class="eva__empty"><p>ยังไม่มีกิจกรรม กดปุ่ม “+ เพิ่มกิจกรรม” เพื่อเริ่ม</p></div>`;
    const dis = ed() ? '' : 'disabled';
    return `<div class="eva__ed">
      <div class="eva__pv">${thumbOf(e)}<p><small>${esc(thDate(e.date) || 'ยังไม่ใส่วันที่')}</small><b>${esc(e.title || 'ยังไม่มีชื่อ')}</b><span>${esc(e.place || '')}</span></p></div>
      <label class="hed__f"><span>ชื่อกิจกรรม *</span><input data-k="title" maxlength="80" value="${esc(e.title)}" placeholder="เช่น ออกบูธงาน Pet Expo" ${dis}></label>
      <div class="eva__two"><label class="hed__f"><span>สถานที่</span><input data-k="place" maxlength="80" value="${esc(e.place)}" placeholder="เช่น ไบเทค บางนา" ${dis}></label>
        <label class="hed__f"><span>วันที่</span><input data-k="date" type="date" value="${esc(e.date)}" ${dis}></label></div>
      <label class="hed__f"><span>เล่าเรื่องงาน <small>(${(e.text || '').length}/1200)</small></span><textarea data-k="text" maxlength="1200" rows="5" placeholder="ทำอะไรกันบ้าง ใครมาร่วม น้องๆ ได้อะไรกลับบ้าน" ${dis}>${esc(e.text)}</textarea></label>
      <div class="hed__f"><span>รูปหลัก <small>(รูปที่แขวนบนผนัง · ระบบเลือกทรงกรอบจากรูปให้ เปลี่ยนเองได้)</small></span>
        <div class="hed__up">${e.photo ? `<img src="${esc(e.photo)}" alt="">` : ''}${ed() ? `<label class="abtn sm"><input type="file" accept="image/*" data-main hidden>${e.photo ? 'เปลี่ยนรูป' : 'อัปโหลดรูป'}</label>${e.photo ? '<button type="button" class="abtn sm" data-mainx>เอารูปออก</button>' : ''}` : ''}</div></div>
      <div class="hed__f"><span>ทรงกรอบ</span><div class="spd__seg" role="group" aria-label="ทรงกรอบ">${SHAPES.map(([k, l]) => `<button type="button" data-shape="${k}" aria-pressed="${e.shape === k}" ${dis}><i class="eva__sh eva__sh--${k}" aria-hidden="true"></i>${l}</button>`).join('')}</div></div>
      <div class="hed__f"><span>สีกรอบ</span><div class="hed__sw">${EV_COLORS.map(c => `<button type="button" data-col="${c}" style="--c:${c}" aria-pressed="${(e.color || '').toLowerCase() === c.toLowerCase()}" aria-label="สี ${c}" ${dis}></button>`).join('')}<input type="color" data-colin value="${esc(e.color || '#F1CD7E')}" aria-label="เลือกสีเอง" ${dis}></div></div>
      <div class="hed__f"><span>รูปเพิ่มเติม <small>(${(e.more || []).length}/${EV_MORE} · เห็นเมื่อลูกค้าเปิดดูกิจกรรม)</small></span>
        <div class="eva__more">${(e.more || []).map((u, k) => `<span><img src="${esc(u)}" alt="">${ed() ? `<button type="button" data-morex="${k}" aria-label="ลบรูปที่ ${k + 1}">✕</button>` : ''}</span>`).join('')}
          ${ed() && (e.more || []).length < EV_MORE ? `<label class="eva__add"><input type="file" accept="image/*" multiple data-more hidden>+ เพิ่มรูป</label>` : ''}</div></div>
    </div>`;
  }
  function draw() {
    M().innerHTML = o.bar('กิจกรรม', '') + `
      <p class="bad__where">${shared ? '<b class="bad__ok">✓ เชื่อม Supabase</b> ลูกค้าทุกคนเห็นกิจกรรมชุดเดียวกัน' : needSql
        ? '<b class="bad__warn">ตอนนี้บันทึกได้เฉพาะเครื่องนี้</b> ลูกค้ายังไม่เห็นสิ่งที่แก้ (รอระบบหลักพร้อม)'
        : 'โหมดเครื่องเดียว: กิจกรรมเก็บในเบราว์เซอร์นี้'} · <a href="#events" target="_blank" rel="noopener">เปิดหน้ากิจกรรม ↗</a></p>
      ${shared && o.canEdit && !isManager() ? `<form class="bad__pin" id="evPin"><b>ใส่ PIN ผู้จัดการเพื่อแก้กิจกรรม</b><input id="evPinI" type="password" inputmode="numeric" autocomplete="off" maxlength="12" placeholder="PIN ผู้จัดการ" aria-label="PIN ผู้จัดการ"><button class="abtn y" type="submit">ปลดล็อก</button><span class="bad__err" id="evPinE" role="alert"></span></form>` : ''}
      ${!savedEvents() ? '<p class="bad__where"><b class="bad__warn">หน้ากิจกรรมตอนนี้แสดงตัวอย่าง 6 งาน</b> เพิ่มกิจกรรมจริงแล้วกดบันทึก ตัวอย่างจะหายไปเอง</p>' : ''}
      <div class="eva">
        <section class="acard eva__list"><header><h2>กิจกรรม <span class="bad__n">${d.length}/${EV_MAX}</span></h2><p>บนลงล่าง = ลำดับบนผนัง</p></header>
          <ol class="eva__l">${d.map((e, i) => `<li class="${sel === i ? 'sel' : ''}"><button type="button" class="eva__pick" data-sel="${i}" aria-pressed="${sel === i}">${thumbOf(e)}<span><b>${esc(e.title || 'ยังไม่มีชื่อ')}</b><small>${esc(thDate(e.date) || 'ไม่มีวันที่')}${e.place ? ' · ' + esc(e.place) : ''}</small></span></button>
            ${ed() ? `<div class="hed__a"><button type="button" class="abtn sm" data-up="${i}" ${i ? '' : 'disabled'} aria-label="เลื่อนขึ้น">↑</button><button type="button" class="abtn sm" data-dn="${i}" ${i < d.length - 1 ? '' : 'disabled'} aria-label="เลื่อนลง">↓</button><button type="button" class="abtn sm" data-rm="${i}" aria-label="ลบ ${esc(e.title)}">ลบ</button></div>` : ''}</li>`).join('')}</ol>
          ${ed() ? `<button type="button" class="abtn y eva__new" data-new ${d.length >= EV_MAX ? 'disabled' : ''}>+ เพิ่มกิจกรรม</button>` : ''}
        </section>
        <section class="acard eva__edit"><header><h2>${cur() ? 'แก้กิจกรรม' : 'รายละเอียด'}</h2><p>ใส่รูปได้ทุกขนาด ทั้งแนวตั้ง แนวนอน สี่เหลี่ยม หรือให้แสดงเป็นวงกลม</p></header>${editor()}</section>
      </div>
      ${ed() ? `<div class="hed__save${dirty() ? ' on' : ''}"><p id="evMsg" role="status">${dirty() ? 'มีการแก้ไขที่ยังไม่ได้บันทึก' : 'บันทึกแล้ว ตรงกับหน้าเว็บ'}</p>
        <button type="button" class="abtn" id="evUndo" ${dirty() ? '' : 'disabled'}>ยกเลิกที่แก้</button><button type="button" class="abtn y" id="evSave" ${dirty() && !saving ? '' : 'disabled'}>${saving ? 'กำลังบันทึก…' : 'บันทึก'}</button></div>` : ''}`;
    wire();
  }
  function bar() { const b = M().querySelector('.hed__save'); if (!b) return; const on = dirty(); b.classList.toggle('on', on);
    M().querySelector('#evMsg').textContent = on ? 'มีการแก้ไขที่ยังไม่ได้บันทึก' : 'บันทึกแล้ว ตรงกับหน้าเว็บ'; M().querySelector('#evSave').disabled = !on || saving; M().querySelector('#evUndo').disabled = !on; }
  /* typing updates the preview and the list row without redrawing the inputs */
  function soft() { const e = cur(), pv = M().querySelector('.eva__pv p'); if (pv) pv.innerHTML = `<small>${esc(thDate(e.date) || 'ยังไม่ใส่วันที่')}</small><b>${esc(e.title || 'ยังไม่มีชื่อ')}</b><span>${esc(e.place || '')}</span>`;
    const row = M().querySelector(`[data-sel="${sel}"] span`); if (row) row.innerHTML = `<b>${esc(e.title || 'ยังไม่มีชื่อ')}</b><small>${esc(thDate(e.date) || 'ไม่มีวันที่')}${e.place ? ' · ' + esc(e.place) : ''}</small>`;
    const n = M().querySelector('[data-k="text"]')?.closest('label').querySelector('small'); if (n) n.textContent = `(${(e.text || '').length}/1200)`; bar(); }

  function wire() {
    const $ = s => M().querySelector(s), all = s => M().querySelectorAll(s);
    const pf = $('#evPin'); if (pf) pf.onsubmit = async ev => { ev.preventDefault(); const v = $('#evPinI').value.trim(); if (!v) return;
      try { await managerLogin(v); toast('ปลดล็อกแล้ว แก้กิจกรรมได้'); draw(); } catch (er) { $('#evPinE').textContent = er.message; $('#evPinI').select(); } };
    all('[data-sel]').forEach(b => b.onclick = () => { sel = +b.dataset.sel; draw(); });
    all('[data-new]').forEach(b => b.onclick = () => { if (d.length >= EV_MAX) return; d.unshift({ id: newId(), title: '', place: '', date: new Date().toISOString().slice(0, 10), text: '', shape: 'portrait', color: EV_COLORS[d.length % EV_COLORS.length], photo: '', more: [] }); sel = 0; draw(); $('[data-k="title"]')?.focus(); });
    const mv = (i, j) => { [d[i], d[j]] = [d[j], d[i]]; sel = sel === i ? j : sel === j ? i : sel; draw(); };
    all('[data-up]').forEach(b => b.onclick = () => mv(+b.dataset.up, +b.dataset.up - 1));
    all('[data-dn]').forEach(b => b.onclick = () => mv(+b.dataset.dn, +b.dataset.dn + 1));
    all('[data-rm]').forEach(b => b.onclick = () => { const i = +b.dataset.rm; if (!confirm(`ลบกิจกรรม "${d[i].title || 'ไม่มีชื่อ'}" ?`)) return; d.splice(i, 1); sel = Math.min(sel, d.length - 1); draw(); });
    all('[data-k]').forEach(x => x.oninput = () => { cur()[x.dataset.k] = x.value; soft(); });
    all('[data-shape]').forEach(b => b.onclick = () => { cur().shape = b.dataset.shape; draw(); });
    all('[data-col]').forEach(b => b.onclick = () => { cur().color = b.dataset.col; draw(); });
    const ci = $('[data-colin]'); if (ci) ci.onchange = () => { cur().color = ci.value; draw(); };
    const mf = $('[data-main]'); if (mf) mf.onchange = async () => { const f = mf.files[0]; if (!f) return; try { const r = await shrink(f); const e = cur(); e.photo = r.url; if (e.shape !== 'round') e.shape = r.shape; draw(); } catch { toast('เปิดรูปนี้ไม่ได้ ลองไฟล์ JPG หรือ PNG'); } };
    const mx = $('[data-mainx]'); if (mx) mx.onclick = () => { cur().photo = ''; draw(); };
    const mo = $('[data-more]'); if (mo) mo.onchange = async () => { const e = cur(); e.more = e.more || [];
      for (const f of [...mo.files].slice(0, EV_MORE - e.more.length)) { try { e.more.push((await shrink(f, 1600)).url); } catch { toast(`เปิดรูป ${f.name} ไม่ได้`); } } draw(); };
    all('[data-morex]').forEach(b => b.onclick = () => { cur().more.splice(+b.dataset.morex, 1); draw(); });
    const sv = $('#evSave'); if (sv) sv.onclick = save;
    const un = $('#evUndo'); if (un) un.onclick = () => { d = JSON.parse(init); sel = Math.min(Math.max(sel, 0), d.length - 1); draw(); };
  }
  async function save() {
    const bad = d.findIndex(e => !e.title.trim()); if (bad >= 0) { sel = bad; draw(); return toast('ใส่ชื่อกิจกรรมให้ครบก่อนบันทึก'); }
    saving = true; draw();
    try { await saveEvents(d); d = clone(savedEvents() || []); init = JSON.stringify(d); o.log?.('promo', `บันทึกกิจกรรม ${d.length} รายการ`); toast('บันทึกกิจกรรมแล้ว เปิดหน้ากิจกรรมเพื่อดูได้เลย'); }
    catch (e) { toast(e.message || 'บันทึกไม่สำเร็จ'); }
    saving = false; draw();
  }
  draw();
  return { dirty };
}
