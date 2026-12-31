/* ---------- my profile: site-style brutalist page; photo card (customer's own photo or GIF) + collar name tag. Front-end only: stored in this browser. */
import { PRODUCTS, byId, brandOf } from './data.js';
import { thumb } from './gl.js';
import { RM, esc, toast } from './main.js';
import { me, signOut, OUT_BTN, firstName, fmtPhone, normPhone } from './auth.js';
import { addrs, saveAddr, delAddr, setDef, LABELS } from './addr.js';

const GIF_MAX = 1.5 * 1024 * 1024, IMG_MAX = 12 * 1024 * 1024, SIDE = 900;
const profKey = ph => 'aap-prof-' + ph, avaKey = ph => 'aap-ava-' + ph;
const load = ph => { try { return JSON.parse(localStorage.getItem(profKey(ph))) || {}; } catch { return {}; } };
const seedOf = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 100003; return h; };

const ACH = [['สมาชิกใหม่', 'สมัครสมาชิกแล้ว'], ['นักชิม', 'ลองครบ 3 สูตร'], ['ขาประจำ', 'สั่งติดกัน 3 เดือน'], ['สายประหยัด', 'ใช้โค้ดครั้งแรก'], ['เพื่อนซี้สาขา', 'แวะร้าน 2 สาขา'], ['ขนมไม่ขาด', 'ซื้อขนม 10 ซอง']];

export function mountProfile(app) {
  const u = me();
  if (!u) {
    app.innerHTML = `<section class="pfx"><div class="grid-bg" aria-hidden="true"></div><div class="pfx__in"><p class="pfx__k disp">MY PROFILE</p><h1 class="pfx__h">เข้าสู่ระบบเพื่อดูโปรไฟล์</h1><p class="pfx__p">ดูสถิติการสั่ง สูตรโปรด และตั้งรูปโปรไฟล์ของคุณ</p>
      <div class="pfx__cta"><a class="auth__go" href="#login">เข้าสู่ระบบ →</a><a class="auth__ghost" href="#signup">สมัครสมาชิก</a></div></div></section>`;
    return { destroy() {} };
  }
  const prof = load(u.id || u.phone), sd = seedOf(u.id || u.phone), favs = ['chicken', 'tuna', 'salmon', 'jerky', 'duck'].sort((a, b) => ((seedOf(a) + sd) % 7) - ((seedOf(b) + sd) % 7));
  const stats = [['chicken', 6 + sd % 30, 'ถุงที่สั่ง'], ['jerky', 3 + sd % 18, 'ขนมที่ให้น้อง'], ['tuna', 1 + sd % 4, 'สาขาที่แวะ']];
  let fav = 0, ava = localStorage.getItem(avaKey(u.id || u.phone)) || '';
  const petLine = () => prof.pet ? `${prof.type === 'cat' ? 'ทาสของ' : 'เจ้าของ'}น้อง${prof.pet} · ${prof.type === 'cat' ? 'น้องแมว' : 'น้องหมา'}` : '';

  const paw = `<svg viewBox="0 0 40 40" aria-hidden="true"><ellipse cx="20" cy="27" rx="8" ry="7"/><circle cx="9" cy="17" r="4"/><circle cx="16" cy="9" r="4"/><circle cx="24" cy="9" r="4"/><circle cx="31" cy="17" r="4"/></svg>`;
  const ACOL = ['#F1CD7E', '#DF9E90', '#90C0DF', '#E9B4CA', '#BDAAE6', '#8BD17C'];
  app.innerHTML = `<section class="pfp" id="pfp"><div class="grid-bg" aria-hidden="true"></div>
    <p class="pf__k disp">MY PROFILE · สมาชิก ALLABOUTPET</p>
    <div class="pf__grid">
      <div class="pf__left">
        <div class="pf__hero" id="pfHero">${ava ? `<img class="pf__ava" src="${ava}" alt="รูปโปรไฟล์">` : `<div class="pf__def" aria-hidden="true">${paw}<span>ใส่รูปคุณหรือรูปน้องได้เลย</span></div>`}
          <label class="pf__edit" title="เปลี่ยนรูปโปรไฟล์"><input type="file" id="pfFile" accept="image/png,image/jpeg,image/webp,image/gif" class="sr"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/></svg>เปลี่ยนรูป</label>
          <p class="pf__msg" id="pfMsg" role="status"></p>
        </div>
        <p class="pf__hint">JPG / PNG / WEBP หรือ GIF ไม่เกิน 1.5 MB</p>
      </div>
      <div class="pf__right">
        <div class="pf__id">
          <div class="pf__tag"><i class="pf__ring" aria-hidden="true"></i><span class="pf__hello disp">HELLO! ชื่อฉันคือ</span><h1 class="pf__name disp">${esc(firstName(u.name))}</h1><span class="pf__stamp" aria-hidden="true">${paw}</span></div>
          <p class="pf__sub" id="pfSub"${prof.pet ? '' : ' hidden'}>${esc(petLine())}</p>
        </div>
        <div class="pf__sum"><button type="button" class="pf__ach" id="pfAch" aria-expanded="false" aria-controls="pfAchList"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10v4a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M10 14h4v3h-4zM8 20h8" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg><b class="disp">${ACH.length}</b> ความสำเร็จ<span class="pf__chev" aria-hidden="true">↓</span></button>
        <ul class="pf__stats" aria-label="สรุปการสั่งซื้อ">${stats.map(([id, n, l], i) => `<li style="--i:${i};--c:${byId(id).color}"><img src="${thumb(id)}" alt=""><b class="disp">${n}</b><span>${l}</span></li>`).join('')}</ul></div>
        <ul class="pf__achl" id="pfAchList" hidden>${ACH.map(([t, d], i) => `<li style="--c:${ACOL[i]}"><i class="disp">${String(i + 1).padStart(2, '0')}</i><b>${t}</b><span>${d}</span></li>`).join('')}</ul>
        <div class="pf__card pf__fav" id="pfFav" style="--c:${byId(favs[0]).color}"><img id="pfFavImg" src="${thumb(favs[0])}" alt=""><div><span class="disp">สูตรโปรด</span><b id="pfFavN">${esc(byId(favs[0]).th)}</b><small id="pfFavC">สั่งไปแล้ว ${4 + sd % 20} ครั้ง</small></div>
          <button type="button" class="pf__shuf" id="pfShuf" aria-label="ดูสูตรโปรดอันถัดไป"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>
        <div class="pf__two">
          <form class="pf__card pf__pet" id="pfPet"><h2 class="disp">ข้อมูลน้อง</h2>
            <label for="pfPetN">ชื่อน้อง</label><input id="pfPetN" maxlength="24" autocomplete="off" placeholder="เช่น โมจิ" value="${esc(prof.pet || '')}">
            <div class="pf__seg" role="group" aria-label="ประเภทน้อง"><button type="button" data-ty="dog" aria-pressed="${prof.type !== 'cat'}">น้องหมา</button><button type="button" data-ty="cat" aria-pressed="${prof.type === 'cat'}">น้องแมว</button></div>
            <button class="pf__save" type="submit">บันทึก</button></form>
          <div class="pf__card pf__acc"><h2 class="disp">บัญชี</h2><dl><dt>ชื่อ</dt><dd>${esc(u.name)}</dd><dt>เบอร์มือถือ</dt><dd>${esc(fmtPhone(u.phone))}</dd><dt>อีเมล</dt><dd>${u.email ? esc(u.email) : 'ยังไม่ได้ใส่'}</dd></dl>
            <button type="button" class="outbtn" id="pfOut">${OUT_BTN}</button></div>
        </div>
        <section class="pf__card pf__pet pf__adr" aria-labelledby="pfAdrH"><div class="pf__adrh"><h2 class="disp" id="pfAdrH">ที่อยู่ของฉัน</h2><button type="button" class="abtn" id="pfAdAdd">+ เพิ่มที่อยู่</button></div>
          <div id="pfAdF"></div><ul class="pf__adl" id="pfAdL"></ul></section>
        <p class="pf__note">สถิติเป็นตัวอย่าง (ยังไม่มีระบบสั่งซื้อจริง) · รูปโปรไฟล์เก็บไว้ในเบราว์เซอร์นี้เท่านั้น</p>
      </div>
    </div>
  </section>`;
  const $ = s => app.querySelector(s), msg = t => { $('#pfMsg').textContent = t; $('#pfMsg').classList.toggle('on', !!t); };

  // profile picture: GIF kept as-is (max 1.5 MB, keeps animation); photos resized to 900px JPEG
  $('#pfFile').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return; msg('');
    if (!/^image\/(png|jpeg|webp|gif)$/.test(f.type)) return msg('ใช้ได้เฉพาะไฟล์ JPG, PNG, WEBP หรือ GIF');
    let url;
    if (f.type === 'image/gif') { if (f.size > GIF_MAX) return msg(`GIF ใหญ่ ${(f.size / 1048576).toFixed(1)} MB เกินกำหนด 1.5 MB ลองย่อหรือตัดให้สั้นลง`); url = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(f); }); }
    else {
      if (f.size > IMG_MAX) return msg('รูปใหญ่เกิน 12 MB ลองรูปที่เล็กกว่านี้');
      const img = await createImageBitmap(f).catch(() => null); if (!img) return msg('เปิดรูปนี้ไม่ได้ ลองไฟล์อื่น');
      const s = Math.min(1, SIDE / Math.max(img.width, img.height)), cv = document.createElement('canvas'); cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); url = cv.toDataURL('image/jpeg', .85);
    }
    try { localStorage.setItem(avaKey(u.id || u.phone), url); } catch { return msg('พื้นที่เก็บในเบราว์เซอร์เต็ม ลองรูปที่เล็กกว่านี้'); }
    ava = url; const hero = $('#pfHero'); hero.querySelector('.pf__def, .pf__ava')?.remove();
    const im = document.createElement('img'); im.className = 'pf__ava'; im.alt = 'รูปโปรไฟล์'; im.src = url; hero.prepend(im); toast('เปลี่ยนรูปโปรไฟล์แล้ว');
  };
  $('#pfAch').onclick = () => { const l = $('#pfAchList'), o = l.hidden; l.hidden = !o; $('#pfAch').setAttribute('aria-expanded', o); };
  $('#pfShuf').onclick = () => { fav = (fav + 1) % favs.length; const p = byId(favs[fav]), im = $('#pfFavImg');
    if (!RM) im.animate([{ transform: 'scale(1) rotate(0)' }, { transform: 'scale(.6) rotate(-20deg)', opacity: 0 }, { transform: 'scale(1) rotate(0)', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.34,1.56,.64,1)' });
    setTimeout(() => { im.src = thumb(p.id); $('#pfFavN').textContent = p.th; $('#pfFav').style.setProperty('--c', p.color); $('#pfFavC').textContent = `สั่งไปแล้ว ${2 + (sd + fav * 7) % 20} ครั้ง`; }, RM ? 0 : 140); };
  let type = prof.type || 'dog';
  app.querySelectorAll('[data-ty]').forEach(b => b.onclick = () => { type = b.dataset.ty; app.querySelectorAll('[data-ty]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
  $('#pfPet').onsubmit = e => { e.preventDefault(); prof.pet = $('#pfPetN').value.trim(); prof.type = type; localStorage.setItem(profKey(u.id || u.phone), JSON.stringify(prof)); $('#pfSub').textContent = petLine(); $('#pfSub').hidden = !prof.pet; toast('บันทึกข้อมูลน้องแล้ว'); };
  $('#pfOut').onclick = () => signOut(() => { location.hash = 'home'; });
  /* ---------- my addresses: the same book checkout fills from ---------- */
  let editing = null, sureT = 0;
  function drawAd() {
    const l = addrs();
    $('#pfAdL').innerHTML = l.length ? l.map(a => `<li class="${a.def ? 'def' : ''}"><b><i class="co__adl">${esc(a.label)}</i>${esc(a.name)}${a.def ? '<em>ค่าเริ่มต้น</em>' : ''}</b><p>${esc(fmtPhone(a.phone))}<br>${esc(a.addr)} ${esc(a.zip)}</p>
      <div class="pf__adb">${a.def ? '' : `<button type="button" data-def="${a.id}">ตั้งเป็นค่าเริ่มต้น</button>`}<button type="button" data-ed="${a.id}">แก้ไข</button><button type="button" class="del" data-del="${a.id}">ลบ</button></div></li>`).join('')
      : '<li class="pf__adnone" style="display:block">ยังไม่มีที่อยู่ที่บันทึกไว้ กด "+ เพิ่มที่อยู่" หรือติ๊ก "บันทึกที่อยู่นี้" ตอนชำระเงิน แล้วครั้งหน้าไม่ต้องพิมพ์ใหม่</li>';
  }
  function form(a) {
    editing = a || {}; const lab0 = a?.label || LABELS[0];
    $('#pfAdF').innerHTML = `<form class="pf__adf" id="pfAdForm" novalidate><b>${a ? 'แก้ไขที่อยู่' : 'ที่อยู่ใหม่'}</b>
      <div class="co__labs" role="group" aria-label="ตั้งชื่อที่อยู่">${LABELS.map(l => `<button type="button" data-lab="${l}" aria-pressed="${l === lab0}">${l}</button>`).join('')}</div>
      <div class="row"><div class="fld"><label for="adN">ชื่อผู้รับ</label><input id="adN" autocomplete="name" value="${esc(a?.name || u.name)}"><p class="fld__e" id="adNe"></p></div>
      <div class="fld"><label for="adP">เบอร์มือถือ</label><input id="adP" type="tel" inputmode="numeric" autocomplete="tel" value="${esc(fmtPhone(a?.phone || u.phone))}"><p class="fld__e" id="adPe"></p></div></div>
      <div class="fld"><label for="adA">ที่อยู่</label><textarea id="adA" rows="3" autocomplete="street-address" placeholder="บ้านเลขที่ ซอย ถนน แขวง/ตำบล เขต/อำเภอ จังหวัด">${esc(a?.addr || '')}</textarea><p class="fld__e" id="adAe"></p></div>
      <div class="fld co__zip"><label for="adZ">รหัสไปรษณีย์</label><input id="adZ" inputmode="numeric" maxlength="5" autocomplete="postal-code" placeholder="10400" value="${esc(a?.zip || '')}"><p class="fld__e" id="adZe"></p></div>
      <div class="acts"><button type="submit" class="abtn pf__save">บันทึกที่อยู่</button><button type="button" class="abtn" id="adX">ยกเลิก</button></div></form>`;
    let lab = lab0; const f = $('#pfAdForm');
    f.querySelectorAll('[data-lab]').forEach(b => b.onclick = () => { lab = b.dataset.lab; f.querySelectorAll('[data-lab]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
    $('#adX').onclick = () => { $('#pfAdF').innerHTML = ''; editing = null; $('#pfAdAdd').focus(); };
    f.onsubmit = e => { e.preventDefault();
      const v = { name: $('#adN').value.trim(), phone: normPhone($('#adP').value), addr: $('#adA').value.trim(), zip: $('#adZ').value.trim() };
      const err = { adN: v.name.length >= 2 ? '' : 'กรอกชื่อผู้รับ', adP: /^0\d{9}$/.test(v.phone) ? '' : 'เบอร์มือถือต้องมี 10 หลัก ขึ้นต้นด้วย 0', adA: v.addr.length >= 10 ? '' : 'ใส่ที่อยู่ให้ละเอียดขึ้น (บ้านเลขที่ ถนน เขต จังหวัด)', adZ: /^\d{5}$/.test(v.zip) ? '' : 'รหัสไปรษณีย์มี 5 หลัก' };
      Object.entries(err).forEach(([k, m]) => { $('#' + k + 'e').textContent = m; $('#' + k).setAttribute('aria-invalid', !!m); $('#' + k).setAttribute('aria-describedby', k + 'e'); });
      const first = Object.keys(err).find(k => err[k]); if (first) { $('#' + first).focus(); return; }
      saveAddr({ ...v, id: editing.id, label: lab }, !editing.id || !!editing.def || !addrs().length); $('#pfAdF').innerHTML = ''; editing = null; drawAd(); toast('บันทึกที่อยู่แล้ว ครั้งหน้าตอนชำระเงินจะกรอกให้อัตโนมัติ'); };
    $('#adA').focus();
  }
  $('#pfAdAdd').onclick = () => form(null);
  $('#pfAdL').addEventListener('click', e => {
    const d = e.target.closest('[data-def]'), ed = e.target.closest('[data-ed]'), x = e.target.closest('[data-del]');
    if (d) { setDef(d.dataset.def); drawAd(); toast('ตั้งเป็นที่อยู่ค่าเริ่มต้นแล้ว'); }
    if (ed) form(addrs().find(a => a.id === ed.dataset.ed));
    if (x) { if (!x.classList.contains('sure')) { x.classList.add('sure'); x.textContent = 'แตะอีกครั้งเพื่อลบ'; clearTimeout(sureT); sureT = setTimeout(() => { x.classList.remove('sure'); x.textContent = 'ลบ'; }, 3000); return; }
      delAddr(x.dataset.del); drawAd(); toast('ลบที่อยู่แล้ว'); }
  });
  drawAd();
  return { destroy() { clearTimeout(sureT); } };
}
