/* ---------- #events (กิจกรรม): the shop's past events ----------
   One flat row of framed posters you swipe left and right (arrows, arrow keys and a mouse drag do the same). The card
   in the middle is the big one: tap it to open the event, tap a neighbour to bring it to the middle. Below the row:
   every event as a card list. */
import { events, fetchEvents, thDate } from './eventStore.js';
import { RM, clamp, esc, scrollY_, scrollTo } from './main.js';
import { sfx } from './sfx.js';

const short = t => String(t).replace(/^ตัวอย่าง:\s*/, '');

export function mountEvents(app) {
  const EV = events();
  app.innerHTML = `<section class="evx" id="evx">
    ${EV.length ? `<div class="evr">
      <header class="evr__hd"><p class="evr__k">WALK WITH US · กิจกรรมที่เราเคยจัด</p><h1 class="disp">OUR EVENTS</h1></header>
      <ul class="evr__rail" id="evRail" tabindex="0" aria-label="กิจกรรมของร้าน ปัดซ้ายขวาเพื่อดู">${EV.map((e, i) => `<li><button type="button" class="evr__c evr__c--${e.shape || 'portrait'}" data-i="${i}" style="--c:${e.color || '#F1CD7E'}">
        <span class="evr__ph">${e.photo ? `<img src="${esc(e.photo)}" alt="" draggable="false"${i > 2 ? ' loading="lazy"' : ''}>` : `<span class="evr__po"><b class="disp">EVENT</b><span>${esc(short(e.title))}</span></span>`}${e.sample ? '<i class="evc__s">ตัวอย่าง</i>' : ''}</span>
        <span class="evr__t"><small>${esc(thDate(e.date) || 'กิจกรรม')}</small><b>${esc(e.title)}</b><span>${esc(e.place || '')}</span></span></button></li>`).join('')}</ul>
      <div class="evr__nav"><button type="button" class="evr__ar" id="evPrev" aria-label="ภาพก่อนหน้า"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><p id="evCount" aria-live="polite"></p><button type="button" class="evr__ar" id="evNext" aria-label="ภาพถัดไป"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button></div>
      <p class="evr__hint">ปัดซ้ายหรือขวาเพื่อดูต่อ · แตะรูปตรงกลางเพื่อดูรายละเอียด</p>
      <a class="evr__all" href="#evList" id="evAll">ดูทั้งหมด ${EV.length} กิจกรรม ↓</a>
    </div>` : ''}
    <div class="evx__list" id="evList">
      <header class="evx__lh"><p class="evx__k">ALLABOUTPET · ON THE ROAD</p><h2 class="disp">ALL EVENTS</h2><p>เราไม่ได้มีแค่หน้าเว็บ นี่คือที่ที่เราเคยไปเจอน้องๆ และเจ้าของตัวจริง</p></header>
      ${EV.length ? `<ol class="evx__cards">${EV.map((e, i) => `<li><button type="button" class="evc evc--${e.shape || 'portrait'}" data-ev="${i}" style="--c:${e.color || '#F1CD7E'}">
        <span class="evc__ph">${e.photo ? `<img src="${esc(e.photo)}" alt="" loading="lazy">` : `<span class="evc__po disp">EVENT</span>`}${e.sample ? '<i class="evc__s">ตัวอย่าง</i>' : ''}</span>
        <span class="evc__t"><small>${esc(thDate(e.date) || 'กิจกรรม')}</small><b>${esc(e.title)}</b><span>${esc(e.place || '')}</span></span></button></li>`).join('')}</ol>`
        : '<p class="evx__none">ยังไม่มีกิจกรรม เร็วๆ นี้เจอกัน</p>'}
    </div>
  </section>`;
  const $ = s => app.querySelector(s);
  let sheetClose = null;
  app.querySelectorAll('[data-ev]').forEach(b => b.onclick = () => openEvent(+b.dataset.ev, b));

  /* ---------- the event sheet ---------- */
  function openEvent(i, from) {
    sheetClose?.(); const e = EV[i]; if (!e) return; sfx('open');
    const el = document.createElement('div'); el.className = 'evs'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'evsT');
    const pics = [e.photo, ...(e.more || [])].filter(Boolean);
    el.innerHTML = `<div class="evs__card" style="--c:${e.color || '#F1CD7E'}">
      <button type="button" class="evs__x" aria-label="ปิด"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
      <div class="evs__ph evs__ph--${e.shape || 'portrait'}">${pics.length ? `<img id="evsImg" src="${esc(pics[0])}" alt="${esc(e.title)}">` : `<span class="evc__po disp">EVENT</span>`}</div>
      ${pics.length > 1 ? `<div class="evs__more" role="group" aria-label="รูปทั้งหมด">${pics.map((u, k) => `<button type="button" data-pic="${k}" aria-pressed="${!k}" aria-label="รูปที่ ${k + 1}"><img src="${esc(u)}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}
      <div class="evs__t"><p class="evs__d">${esc(thDate(e.date) || 'กิจกรรม')}</p><h2 id="evsT">${esc(e.title)}</h2>${e.place ? `<p class="evs__pl">${esc(e.place)}</p>` : ''}
        ${e.text ? `<div class="evs__tx">${esc(e.text).replace(/\n/g, '<br>')}</div>` : ''}
        <div class="evs__nav"><button type="button" class="btn" data-go="-1">← ก่อนหน้า</button><span>${i + 1} / ${EV.length}</span><button type="button" class="btn btn--ink" data-go="1">ถัดไป →</button></div></div>
    </div>`;
    const close = () => { el.remove(); removeEventListener('keydown', key); sheetClose = null; from?.focus?.(); };
    const key = ev => { if (ev.key === 'Escape') close(); if (ev.key === 'ArrowRight') openEvent((i + 1) % EV.length, from); if (ev.key === 'ArrowLeft') openEvent((i - 1 + EV.length) % EV.length, from); };
    el.querySelector('.evs__x').onclick = close; el.addEventListener('click', ev => { if (ev.target === el) close(); });
    el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => openEvent((i + +b.dataset.go + EV.length) % EV.length, from));
    el.querySelectorAll('[data-pic]').forEach(b => b.onclick = () => { el.querySelector('#evsImg').src = pics[+b.dataset.pic]; el.querySelectorAll('[data-pic]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
    addEventListener('keydown', key); document.body.append(el); el.querySelector('.evs__x').focus(); sheetClose = close;
  }

  const rail = $('#evRail');
  if (!rail) return { destroy() { sheetClose?.(); } };
  const all = $('#evAll'); all.onclick = ev => { ev.preventDefault(); scrollTo($('#evList').getBoundingClientRect().top + scrollY_() - 70); };

  /* ---------- the row ---------- */
  const items = [...rail.children];
  let cur = 0;
  const mid = li => li.offsetLeft + li.offsetWidth / 2 - rail.clientWidth / 2;
  const go = (i, smooth = !RM) => rail.scrollTo({ left: mid(items[clamp(i, 0, items.length - 1)]), behavior: smooth ? 'smooth' : 'instant' });
  const mark = () => {
    const x = rail.scrollLeft;
    cur = items.reduce((best, li, i) => Math.abs(mid(li) - x) < Math.abs(mid(items[best]) - x) ? i : best, 0);
    items.forEach((li, i) => li.classList.toggle('on', i === cur));
    $('#evCount').textContent = `${cur + 1} / ${items.length}`;
    $('#evPrev').disabled = !cur; $('#evNext').disabled = cur === items.length - 1;
  };
  rail.addEventListener('scroll', mark, { passive: true });
  $('#evPrev').onclick = () => go(cur - 1); $('#evNext').onclick = () => go(cur + 1);
  rail.onkeydown = e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); go(cur + d); } };
  /* touch swipes natively; this adds the same with a mouse */
  let down = null, dragged = false;
  rail.addEventListener('pointerdown', e => { dragged = false; if (e.pointerType === 'mouse' && e.button === 0) down = { x: e.clientX, left: rail.scrollLeft, from: cur }; });
  const onMove = e => { if (!down) return; const dx = e.clientX - down.x; if (Math.abs(dx) > 6) { dragged = true; rail.classList.add('drag'); } if (dragged) rail.scrollLeft = down.left - dx; };
  const onUp = e => { if (!down) return; const dx = e.clientX - down.x, from = down.from; down = null; if (!dragged) return; rail.classList.remove('drag'); go(cur === from && Math.abs(dx) > 50 ? from - Math.sign(dx) : cur); };
  addEventListener('pointermove', onMove); addEventListener('pointerup', onUp);
  rail.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { if (dragged) return; const i = +b.dataset.i; if (i === cur) openEvent(i, b); else go(i); });
  const onSize = () => go(cur, false); addEventListener('resize', onSize);
  requestAnimationFrame(() => { go(Math.min(1, items.length - 1), false); mark(); });

  return { destroy() { sheetClose?.(); removeEventListener('pointermove', onMove); removeEventListener('pointerup', onUp); removeEventListener('resize', onSize); } };
}

/* load the shared list before the page draws (main awaits this for #events) */
export const loadEvents = () => fetchEvents();
