/* "the site is still being built" bubble on the shop pages: once per browser session, after the intro. Delete this file
   and its <script> in index.html when the work is finished. */
const STAFF = /^#(admin|desk)/;
let seen = false; try { seen = !!sessionStorage.getItem('aap-wip'); } catch {}
const show = () => {
  if (STAFF.test(location.hash) || document.body.classList.contains('locked')) return setTimeout(show, 500);
  const d = document.createElement('dialog');
  d.className = 'wip'; d.setAttribute('aria-labelledby', 'wipT'); d.setAttribute('data-lenis-prevent', '');
  d.innerHTML = `<form method="dialog">
    <button class="wip__x" aria-label="ปิดหน้าต่าง">✕</button>
    <svg viewBox="0 0 120 108" aria-hidden="true"><path d="M60 6 115 101H5Z" fill="#FFD21F" stroke="#000" stroke-width="7" stroke-linejoin="round"/><path d="M60 38v32" stroke="#000" stroke-width="11" stroke-linecap="round"/><circle cx="60" cy="86" r="6.5"/></svg>
    <h2 id="wipT">เว็บอยู่ระหว่างพัฒนา</h2>
    <p>กำลังปรับปรุงอยู่ บางส่วนอาจยังใช้งานได้ไม่ครบ</p>
    <button>เข้าใจแล้ว</button></form>`;
  d.onclose = () => { try { sessionStorage.setItem('aap-wip', '1'); } catch {} d.remove(); };
  document.body.append(d); d.showModal();
};
if (!seen) setTimeout(show, 500);
