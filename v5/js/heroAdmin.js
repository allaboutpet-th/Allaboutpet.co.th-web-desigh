/* ---------- back office → หน้าแรก: the home hero showcase ----------
   Pick 2–8 products and their order, then per product: the backdrop colour, the big backdrop word, an optional backdrop
   picture. Plus the stickers (100% burst, spinning ring) and a mascot picture for later. A live preview shows the result.
   Shared through Supabase once …_home_hero.sql has been run (writes need the manager PIN); otherwise this browser only. */
import { HERO_DEFAULT, HERO_MAX, heroCfg, heroCloud, saveHero } from './heroStore.js';
import { cloud } from './spinStore.js';
import { isManager, managerLogin } from './packStore.js';
import { PRODUCTS, byId, KIND, brandOf } from './data.js';
import { thumb } from './gl.js';
import { esc, toast } from './main.js';
import { starburst, ringBadge } from './fx.js';

const SW = ['#F1CD7E', '#DF9A90', '#E9B4CA', '#ABDC93', '#90C0DF', '#BDAAE6', '#B591DE', '#F4ECDD'];
const clone = x => JSON.parse(JSON.stringify(x));
const upper = s => String(s || '').toUpperCase();
const shrink = (file, max, png) => new Promise((ok, no) => { const u = URL.createObjectURL(file), im = new Image();
  im.onload = () => { const r = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * r); c.height = Math.round(im.height * r);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
    let q = .86, out; do { out = c.toDataURL('image/webp', q); q -= .08; } while (out.length * .75 > 560000 && q > .4);
    if (!out.startsWith('data:image/webp')) out = png ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', .82); ok(out); };
  im.onerror = () => { URL.revokeObjectURL(u); no(); }; im.src = u; });

/* opts: { canEdit, bar, ic, log } */
export function mountHeroAdmin(M, o) {
  const shared = heroCloud(), needSql = cloud && !shared;
  const ed = () => o.canEdit && !(shared && !isManager());
  let d = clone(heroCfg()), init = JSON.stringify(d), sel = Math.min(1, d.items.length - 1), open = -1, q = '', saving = false;
  const dirty = () => JSON.stringify(d) !== init;
  const P = id => byId(id);
  const colorOf = it => it.color || P(it.id)?.color || '#F1CD7E';
  const titleOf = it => upper(it.title || P(it.id)?.en || '');

  function preview() {
    const it = d.items[sel] || d.items[0]; if (!it) return '<div class="hed__pv"><p>ยังไม่ได้เลือกสินค้า</p></div>';
    const n = d.items.length, at = k => d.items[((sel + k) % n + n) % n], t = titleOf(it), i = t.indexOf(' & ');
    const lines = i > 0 ? [t.slice(0, i), t.slice(i + 1)] : [t];
    return `<div class="hed__pv" style="--pc:${colorOf(it)}">
      <div class="hed__grid"></div>${it.bg ? `<img class="hed__bg" src="${esc(it.bg)}" alt="">` : ''}
      <div class="hed__t disp" aria-hidden="true">${lines.map(l => `<span style="font-size:${Math.min(17, 150 / Math.max(5, l.length)).toFixed(2)}cqw">${esc(l)}</span>`).join('')}</div>
      ${d.stickers !== false ? `<div class="hed__burst">${starburst(d.burst || '100%', d.burstSub || '')}</div><div class="hed__ring">${ringBadge(`${d.ring || ''} ✦ ${d.ring || ''} ✦`, 'hedRg')}</div>` : ''}
      ${d.mascot ? `<img class="hed__m hed__m--${d.mascotSide === 'left' ? 'l' : 'r'}" src="${esc(d.mascot)}" alt="">` : ''}
      <div class="hed__packs">${n > 2 ? `<img class="hed__p s2" src="${thumb(at(-2).id)}" alt="">` : ''}<img class="hed__p s1" src="${thumb(at(-1).id)}" alt=""><img class="hed__p s0" src="${thumb(it.id)}" alt=""><img class="hed__p s1 r" src="${thumb(at(1).id)}" alt="">${n > 3 ? `<img class="hed__p s2 r" src="${thumb(at(2).id)}" alt="">` : ''}</div>
      <p class="hed__cap"><b>${String(sel + 1).padStart(2, '0')}</b> / ${String(n).padStart(2, '0')} · ${esc(P(it.id)?.th || it.id)}</p>
    </div>`;
  }

  function row(it, i) {
    const p = P(it.id), on = open === i, c = colorOf(it);
    if (!p) return `<li class="hed__i miss"><span>ไม่พบสินค้า ${esc(it.id)} (อาจถูกลบ)</span>${ed() ? `<button type="button" class="abtn sm" data-rm="${i}">เอาออก</button>` : ''}</li>`;
    return `<li class="hed__i${sel === i ? ' sel' : ''}" style="--pc:${c}">
      <button type="button" class="hed__pick" data-sel="${i}" aria-pressed="${sel === i}"><b class="disp">${String(i + 1).padStart(2, '0')}</b><img src="${thumb(it.id)}" alt=""><span><b>${esc(p.th)}</b><small>${esc(brandOf(p).name)} · ${esc(KIND[p.kind] || '')}${it.bg ? ' · มีรูปฉาก' : ''}</small></span><i class="hed__dot" title="สีฉาก"></i></button>
      ${ed() ? `<div class="hed__a"><button type="button" class="abtn sm" data-up="${i}" ${i ? '' : 'disabled'} aria-label="เลื่อนขึ้น">↑</button><button type="button" class="abtn sm" data-dn="${i}" ${i < d.items.length - 1 ? '' : 'disabled'} aria-label="เลื่อนลง">↓</button>
        <button type="button" class="abtn sm${on ? ' y' : ''}" data-op="${i}" aria-expanded="${on}">ตั้งค่าฉาก</button><button type="button" class="abtn sm" data-rm="${i}" aria-label="เอา ${esc(p.th)} ออก" ${d.items.length <= 2 ? 'disabled' : ''}>✕</button></div>` : ''}
      ${on && ed() ? `<div class="hed__set">
        <div class="hed__f"><span>สีฉากหลัง</span><div class="hed__sw">${[p.color, ...SW.filter(x => x.toLowerCase() !== p.color.toLowerCase())].map((x, k) => `<button type="button" data-col="${x}" style="--c:${x}" aria-pressed="${c.toLowerCase() === x.toLowerCase()}" aria-label="${k ? 'สี ' + x : 'สีของสินค้า'}">${k ? '' : '<small>สินค้า</small>'}</button>`).join('')}<label class="hed__cp"><input type="color" data-colin value="${c}" aria-label="เลือกสีเอง"><span>เลือกเอง</span></label></div></div>
        <label class="hed__f"><span>ข้อความตัวใหญ่ด้านหลัง <small>(ไม่ใส่ = ใช้ชื่อสินค้า "${esc(p.en)}" · ใส่ " & " เพื่อขึ้นบรรทัดใหม่)</small></span><input data-tt maxlength="40" value="${esc(it.title || '')}" placeholder="${esc(p.en)}"></label>
        <div class="hed__f"><span>รูปฉากหลัง <small>(ไม่บังคับ · แนวนอน 1920 × 1080 · ภาพจะเต็มฉากแทนสี)</small></span>
          <div class="hed__up">${it.bg ? `<img src="${esc(it.bg)}" alt="">` : ''}<label class="abtn sm"><input type="file" accept="image/*" data-bgf hidden>${it.bg ? 'เปลี่ยนรูป' : 'อัปโหลดรูป'}</label>${it.bg ? '<button type="button" class="abtn sm" data-bgx>เอารูปออก</button>' : ''}</div></div>
      </div>` : ''}</li>`;
  }

  function draw() {
    const inSet = new Set(d.items.map(x => x.id)), ql = q.trim().toLowerCase();
    const pool = PRODUCTS.filter(p => !ql || [p.th, p.en, brandOf(p).name, p.id].some(v => String(v || '').toLowerCase().includes(ql)));
    M().innerHTML = o.bar('หน้าแรก', '') + `
      <p class="bad__where">${shared ? '<b class="bad__ok">✓ เชื่อม Supabase</b> ลูกค้าทุกคนเห็นหน้าแรกแบบเดียวกัน' : needSql
        ? '<b class="bad__warn">ตอนนี้บันทึกได้เฉพาะเครื่องนี้</b> ลูกค้ายังไม่เห็นสิ่งที่แก้ (รอระบบหลักพร้อม)'
        : 'โหมดเครื่องเดียว: การตั้งค่าเก็บในเบราว์เซอร์นี้'}</p>
      ${shared && o.canEdit && !isManager() ? `<form class="bad__pin" id="hePin"><b>ใส่ PIN ผู้จัดการเพื่อแก้หน้าแรก</b><input id="hePinI" type="password" inputmode="numeric" autocomplete="off" maxlength="12" placeholder="PIN ผู้จัดการ" aria-label="PIN ผู้จัดการ"><button class="abtn y" type="submit">ปลดล็อก</button><span class="bad__pinE" id="hePinE" role="alert"></span></form>` : ''}
      <div class="hed">
        <section class="hed__stage acard"><header><h2>ตัวอย่างหน้าแรก</h2><p>กดสินค้าในรายการเพื่อดูฉากของชิ้นนั้น</p></header>${preview()}</section>
        <section class="hed__list acard"><header><h2>สินค้าที่โชว์ <span class="bad__n">${d.items.length}/${HERO_MAX}</span></h2><p>เรียงจากบนลงล่าง = ลำดับบนหน้าแรก (เลือกได้ 2–${HERO_MAX} ชิ้น)</p></header>
          <ol class="hed__l">${d.items.map(row).join('')}</ol>
          ${ed() ? `<details class="hed__add"${d.items.length >= HERO_MAX ? '' : ' open'}><summary>เพิ่มสินค้าโชว์</summary>
            <input id="heQ" type="search" placeholder="ค้นหาชื่อสินค้า หรือแบรนด์" value="${esc(q)}" aria-label="ค้นหาสินค้า">
            <div class="hed__pool">${pool.map(p => `<button type="button" data-add="${esc(p.id)}" ${inSet.has(p.id) || d.items.length >= HERO_MAX ? 'disabled' : ''}><img src="${thumb(p.id)}" alt="" loading="lazy"><span>${esc(p.th)}</span>${inSet.has(p.id) ? '<i>โชว์อยู่</i>' : ''}</button>`).join('') || '<p class="empty">ไม่พบสินค้า</p>'}</div></details>` : ''}
        </section>
        <section class="hed__more acard"><header><h2>สติกเกอร์และมาสคอต</h2><p>ใช้กับทุกสินค้าในหน้าแรก</p></header>
          <label class="sw"><input type="checkbox" id="heSt" ${d.stickers !== false ? 'checked' : ''} ${ed() ? '' : 'disabled'}><span></span>แสดงสติกเกอร์ (ป้าย 100% วงกลมหมุน ตา และหน้ายิ้ม)</label>
          <div class="hed__g3"><label class="hed__f"><span>ป้ายใหญ่</span><input id="heB1" maxlength="8" value="${esc(d.burst || '')}" ${ed() ? '' : 'disabled'}></label>
            <label class="hed__f"><span>ป้ายเล็ก</span><input id="heB2" maxlength="14" value="${esc(d.burstSub || '')}" ${ed() ? '' : 'disabled'}></label>
            <label class="hed__f"><span>ข้อความวงกลมหมุน</span><input id="heRg" maxlength="40" value="${esc(d.ring || '')}" ${ed() ? '' : 'disabled'}></label></div>
          <div class="hed__f"><span>มาสคอต <small>(PNG พื้นใส สูงอย่างน้อย 800 px · ยังไม่มีก็เว้นไว้ได้)</small></span>
            <div class="hed__up">${d.mascot ? `<img class="hed__mi" src="${esc(d.mascot)}" alt="">` : '<span class="hed__ph" aria-hidden="true">?</span>'}
              ${ed() ? `<label class="abtn sm"><input type="file" accept="image/png,image/webp,image/*" id="heMf" hidden>${d.mascot ? 'เปลี่ยนมาสคอต' : 'อัปโหลดมาสคอต'}</label>${d.mascot ? '<button type="button" class="abtn sm" id="heMx">เอาออก</button>' : ''}
              <div class="spd__seg" role="group" aria-label="ตำแหน่งมาสคอต">${[['left', 'ซ้าย'], ['right', 'ขวา']].map(([k, l]) => `<button type="button" data-ms="${k}" aria-pressed="${(d.mascotSide || 'right') === k}">${l}</button>`).join('')}</div>` : ''}</div></div>
        </section>
      </div>
      ${ed() ? `<div class="hed__save${dirty() ? ' on' : ''}"><p id="heMsg" role="status">${dirty() ? 'มีการแก้ไขที่ยังไม่ได้บันทึก' : 'บันทึกแล้ว ตรงกับหน้าเว็บ'}</p>
        <button type="button" class="abtn" id="heReset">คืนค่าเริ่มต้น</button><button type="button" class="abtn" id="heUndo" ${dirty() ? '' : 'disabled'}>ยกเลิกที่แก้</button><button type="button" class="abtn y" id="heSave" ${dirty() && !saving ? '' : 'disabled'}>${saving ? 'กำลังบันทึก…' : 'บันทึกหน้าแรก'}</button></div>` : ''}`;
    wire();
  }

  function wire() {
    const $ = s => M().querySelector(s), all = s => M().querySelectorAll(s), it = () => d.items[open];
    const pf = $('#hePin'); if (pf) pf.onsubmit = async e => { e.preventDefault(); const v = $('#hePinI').value.trim(); if (!v) return;
      try { await managerLogin(v); toast('ปลดล็อกแล้ว แก้หน้าแรกได้'); draw(); } catch (er) { $('#hePinE').textContent = er.message; $('#hePinI').select(); } };
    all('[data-sel]').forEach(b => b.onclick = () => { sel = +b.dataset.sel; draw(); });
    const mv = (i, j) => { const l = d.items; [l[i], l[j]] = [l[j], l[i]]; if (sel === i) sel = j; else if (sel === j) sel = i; if (open === i) open = j; else if (open === j) open = i; draw(); };
    all('[data-up]').forEach(b => b.onclick = () => mv(+b.dataset.up, +b.dataset.up - 1));
    all('[data-dn]').forEach(b => b.onclick = () => mv(+b.dataset.dn, +b.dataset.dn + 1));
    all('[data-op]').forEach(b => b.onclick = () => { const i = +b.dataset.op; open = open === i ? -1 : i; sel = i; draw(); });
    all('[data-rm]').forEach(b => b.onclick = () => { const i = +b.dataset.rm; if (d.items.length <= 2) return toast('ต้องมีอย่างน้อย 2 ชิ้น'); d.items.splice(i, 1); open = -1; sel = Math.min(sel, d.items.length - 1); draw(); });
    all('[data-add]').forEach(b => b.onclick = () => { if (d.items.length >= HERO_MAX) return; d.items.push({ id: b.dataset.add }); sel = d.items.length - 1; draw(); });
    const qi = $('#heQ'); if (qi) qi.oninput = () => { q = qi.value; const at = qi.selectionStart; draw(); const n = $('#heQ'); n.focus(); n.setSelectionRange(at, at); };
    all('[data-col]').forEach(b => b.onclick = () => { const x = it(), pc = P(x.id).color; if (b.dataset.col.toLowerCase() === pc.toLowerCase()) delete x.color; else x.color = b.dataset.col; draw(); });
    const ci = $('[data-colin]'); if (ci) ci.onchange = () => { it().color = ci.value; draw(); };
    const tt = $('[data-tt]'); if (tt) { tt.oninput = () => { const v = tt.value.trim(); if (v) it().title = v; else delete it().title; const pv = $('.hed__pv'); if (pv) pv.outerHTML = preview(); bar(); };
      tt.onchange = () => draw(); }
    const bf = $('[data-bgf]'); if (bf) bf.onchange = async () => { const f = bf.files[0]; if (!f) return; try { it().bg = await shrink(f, 1920); draw(); } catch { toast('เปิดรูปนี้ไม่ได้ ลองไฟล์ JPG หรือ PNG'); } };
    const bx = $('[data-bgx]'); if (bx) bx.onclick = () => { delete it().bg; draw(); };
    const st = $('#heSt'); if (st) st.onchange = () => { d.stickers = st.checked; draw(); };
    [['#heB1', 'burst'], ['#heB2', 'burstSub'], ['#heRg', 'ring']].forEach(([s, k]) => { const x = $(s); if (x) { x.oninput = () => { d[k] = x.value; const pv = $('.hed__pv'); if (pv) pv.outerHTML = preview(); bar(); }; } });
    const mf = $('#heMf'); if (mf) mf.onchange = async () => { const f = mf.files[0]; if (!f) return; try { d.mascot = await shrink(f, 900, true); draw(); } catch { toast('เปิดรูปนี้ไม่ได้ ลองไฟล์ PNG'); } };
    const mx = $('#heMx'); if (mx) mx.onclick = () => { d.mascot = ''; draw(); };
    all('[data-ms]').forEach(b => b.onclick = () => { d.mascotSide = b.dataset.ms; draw(); });
    const sv = $('#heSave'); if (sv) sv.onclick = save;
    const un = $('#heUndo'); if (un) un.onclick = () => { d = JSON.parse(init); open = -1; sel = Math.min(sel, d.items.length - 1); draw(); };
    const rs = $('#heReset'); if (rs) rs.onclick = () => { d = clone(HERO_DEFAULT); open = -1; sel = 1; draw(); toast('คืนค่าเริ่มต้นแล้ว กดบันทึกเพื่อใช้จริง'); };
  }
  /* the save bar follows typing without redrawing the inputs */
  function bar() { const b = M().querySelector('.hed__save'); if (!b) return; const on = dirty(); b.classList.toggle('on', on);
    M().querySelector('#heMsg').textContent = on ? 'มีการแก้ไขที่ยังไม่ได้บันทึก' : 'บันทึกแล้ว ตรงกับหน้าเว็บ'; M().querySelector('#heSave').disabled = !on || saving; M().querySelector('#heUndo').disabled = !on; }

  async function save() {
    const bad = d.items.filter(x => !P(x.id)); if (bad.length) return toast('มีสินค้าที่หาไม่พบ เอาออกก่อนบันทึก');
    if (d.items.length < 2) return toast('เลือกสินค้าโชว์อย่างน้อย 2 ชิ้น');
    saving = true; draw();
    try { d = clone(await saveHero(d)); init = JSON.stringify(d); o.log?.('promo', `ตั้งค่าหน้าแรก: ${d.items.map(x => P(x.id)?.th || x.id).join(', ')}`); toast('บันทึกหน้าแรกแล้ว เปิดหน้าแรกเพื่อดูได้เลย'); }
    catch (e) { toast(e.message || 'บันทึกไม่สำเร็จ'); }
    saving = false; draw();
  }

  draw();
  return { dirty };
}
