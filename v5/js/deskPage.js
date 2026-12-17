/* ---------- #desk: the staff page for the 12.12 wheel on its own.
   Open it on the shop phone (bookmark / add to home screen). Only the wheel PIN is asked (Supabase staff session),
   no back-office account is needed, so any phone works. Without Supabase it points to the back office instead. ---------- */
import { mountSpinDesk } from './spinDesk.js';
import { store, spinOffline } from './spinStore.js';
import { logAct } from './staff.js';
import { esc } from './main.js';

const ic = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

export function mountDeskPage(app) {
  document.body.classList.add('is-admin', 'is-desk');
  app.innerHTML = `<section class="adm adm--desk" id="adm">
    <header class="adm__top"><a class="adm__logo" href="#desk"><img src="img/mark.svg" alt="" width="34" height="34"><span class="disp">ALLABOUTPET</span><b class="disp">12.12</b></a>
      <a class="adm__shop" href="./guide.html" target="_blank" rel="noopener">คู่มือ ↗</a></header>
    <div class="adm__main" id="admMain" tabindex="-1"></div></section>`;
  const M = app.querySelector('#admMain');
  if (!store.cloud && !spinOffline) {
    M.innerHTML = `<div class="adm__bar"><h1 class="adm__h disp">วงล้อ 12.12</h1></div><p class="spd__hint">หน้านี้ใช้ได้เมื่อเชื่อมฐานข้อมูลออนไลน์ (Supabase) แล้ว ตอนนี้ใช้ผ่าน <a href="#admin-spin">หลังร้าน → วงล้อ 12.12</a></p>`;
    return { v: 'desk', destroy() { document.body.classList.remove('is-admin', 'is-desk'); } };
  }
  const bar = (title, extra = '') => `<div class="adm__bar"><h1 class="adm__h disp">${esc(title)}</h1>${extra}</div>`;
  const log = (t, msg, ref = '') => logAct({ u: 'desk', name: store.session()?.name || 'พนักงาน', t, msg, ref });
  const off = mountSpinDesk(M, { who: '', user: 'desk', canEdit: true, log, bar, ic });
  return { v: 'desk', destroy() { off?.(); document.body.classList.remove('is-admin', 'is-desk'); } };
}
