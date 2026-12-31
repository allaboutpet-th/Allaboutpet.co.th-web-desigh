/* ---------- shop filter as a paper shop map ----------
   Pressing "ตัวกรอง" picks a folded map up from the bottom-right corner and unfolds it.
   1 who is it for (dog / cat faces)  2 budget (chips)  3 which aisle (a plain list with counts). Brands are picked on the page itself (brand bar), so the map leaves them out. The result count pops when it changes. */
import { KIND, PRODUCTS } from './data.js';
import { RM, fast, lenis, onSkip } from './main.js';
import { sfx, hush } from './sfx.js';
import { lite, watchFrames } from './perf.js';

export const BUDGETS = [200, 500, 1000, 2000, 0]; // 0 = no limit
/* only budget steps that actually narrow the catalogue (below the dearest starting price), then no limit */
const budgets = () => { const max = Math.max(0, ...PRODUCTS.map(p => p.sizes[0][1])); return [...BUDGETS.filter(v => v && v < max), 0]; };
export const budLabel = v => v ? '฿' + v.toLocaleString('en-US') : 'ไม่จำกัด';

const DOG = `<svg viewBox="0 0 100 100" aria-hidden="true"><g stroke="#000" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
  <path class="ear ear--l" d="M28 28C10 26 4 50 9 66c3 9 15 7 18-5z" fill="#7A4A2A"/>
  <path class="ear ear--r" d="M72 28c18-2 24 22 19 38-3 9-15 7-18-5z" fill="#7A4A2A"/>
  <ellipse cx="50" cy="54" rx="29" ry="31" fill="#E9B472"/>
  <path d="M50 24c-6 8-6 18 0 24 6-6 6-16 0-24z" fill="#fff" stroke-width="3"/>
  <ellipse cx="50" cy="71" rx="16" ry="12" fill="#FFF3DF"/>
  <circle class="eye" cx="38" cy="49" r="4.6" fill="#000" stroke="none"/><circle class="eye" cx="62" cy="49" r="4.6" fill="#000" stroke="none"/>
  <path d="M44 62h12l-6 6z" fill="#000"/><path d="M50 68v4M43 73q7 5 14 0" fill="none"/>
  <path class="tng" d="M47 76q3 9 6 0" fill="#FF7A8A" stroke-width="3"/></g></svg>`;
const CAT = `<svg viewBox="0 0 100 100" aria-hidden="true"><g stroke="#000" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
  <path class="ear ear--l" d="M21 46l4-34 22 18z" fill="#F29A3E"/><path class="ear ear--r" d="M79 46l-4-34-22 18z" fill="#F29A3E"/>
  <path d="M27 36l1-13 9 8zM73 36l-1-13-9 8z" fill="#FFB7C4" stroke="none"/>
  <ellipse cx="50" cy="57" rx="32" ry="28" fill="#F6B25C"/>
  <path d="M42 31q2 5 0 10M50 30v11M58 31q-2 5 0 10" fill="none" stroke-width="3"/>
  <ellipse class="eye" cx="38" cy="54" rx="5" ry="6.5" fill="#000" stroke="none"/><ellipse class="eye" cx="62" cy="54" rx="5" ry="6.5" fill="#000" stroke="none"/>
  <path d="M45 63h10l-5 5z" fill="#FF7A8A" stroke-width="3"/><path d="M50 68q-4 6-9 3M50 68q4 6 9 3" fill="none" stroke-width="3"/>
  <path d="M16 62h14M17 71l13-4M84 62H70M83 71l-13-4" fill="none" stroke-width="2.5"/></g></svg>`;
/* the printed outside of the map: cover on the corner panel, the other top panels are seen while it opens */
const OUTSIDE = () => [`<div class="mf__cover"><small>ALLABOUTPET</small><b>FILTER<br>MAP</b><span>แผนที่ตัวกรอง · พับเก็บได้</span></div>`,
  `<div class="mf__out"><b class="disp">วิธีใช้แผนที่</b><ol><li><i>1</i>มาซื้อให้ใคร</li><li><i>2</i>งบในกระเป๋า</li><li><i>3</i>เดินไปช่องไหน</li></ol></div>`,
  `<div class="mf__out"><b class="disp">ผังร้าน</b><ul>${Object.entries(AISLE).map(([k, [c, col]]) => `<li style="--bc:${col}"><i></i>ช่อง ${c} ${KIND[k]}</li>`).join('')}</ul></div>`];
const PETS = [['dog', 'ให้น้องหมา', DOG], ['cat', 'ให้น้องแมว', CAT], ['all', 'ทั้งคู่', `<span class="duo">${DOG}${CAT}</span>`]];
const AISLE = { dry: ['A', '#E9B472'], wet: ['B', '#90C0DF'], treat: ['C', '#E9B4CA'], care: ['D', '#BDAAE6'], wipe: ['E', '#9ED8C6'], litter: ['F', '#C9B08A'], supp: ['G', '#F2CE87'] };
/* what sits in the wallet at each budget: Thai notes (100 red, 500 purple, 1000 brown) and coins */
const CASH = { 200: [[100, 100], 2], 500: [[100, 100, 500], 3], 1000: [[100, 500, 1000], 4], 2000: [[100, 500, 1000, 1000], 5] };
/* a typed budget: count it out in notes (biggest first, at most 5 in the wallet), small change as coins */
const cashFor = v => { if (CASH[v]) return CASH[v]; const n = []; let r = v;
  for (const d of [1000, 500, 100]) while (r >= d && n.length < 5) { n.push(d); r -= d; }
  return [n.reverse(), r > 0 ? Math.max(1, Math.min(5, Math.ceil(r / 20))) : 2]; };

export function shopMap({ get, act, countWith }) {
  const el = document.createElement('div');
  el.className = 'smap'; el.hidden = true;
  el.innerHTML = `<div class="smap__bg" data-close></div>
  <section class="smap__sheet" role="dialog" aria-modal="true" aria-labelledby="smapH" data-lenis-prevent>
    <i class="smap__fold" aria-hidden="true"></i>
    <header class="smap__hd"><div><p class="smap__k">ALLABOUTPET · FILTER MAP</p><h2 id="smapH" class="disp">แผนที่ตัวกรอง</h2><p class="smap__sub">เลือกเส้นทางช้อปของคุณ จำนวนสินค้าเปลี่ยนตามทุกจุดที่เลือก</p></div>
      <button type="button" class="smap__x" data-close aria-label="ปิดแผนที่ตัวกรอง">✕</button></header>
    <div class="smap__grid">
      <fieldset class="smap__sec smap__sec--pet"><legend><b>1</b>มาซื้อให้ใคร</legend>
        <div class="pets">${PETS.map(([k, l, svg]) => `<button type="button" class="pet pet--${k}" data-pet="${k}" aria-pressed="false">${svg}<span>${l}</span><small data-n></small></button>`).join('')}</div>
</fieldset>
      <fieldset class="smap__sec smap__sec--plan"><legend><b>3</b>เดินไปช่องไหน <small>เลือกได้หลายช่อง</small></legend>
        <div class="plan">
          <div class="plan__row">${Object.entries(AISLE).map(([k, [c, col]]) => `<button type="button" class="ais" data-kind="${k}" style="--ac:${col}" aria-pressed="false">
            <span class="ais__l"><b>${c}</b>${KIND[k]}</span><small data-n></small></button>`).join('')}</div>
</div></fieldset>
      <fieldset class="smap__sec smap__sec--bud"><legend><b>2</b>งบในกระเป๋า <small>ราคาเริ่มต้นไม่เกินงบ</small></legend>
        <div class="buds" role="radiogroup" aria-label="งบต่อชิ้น">${budgets().map(v => `<button type="button" role="radio" data-bud="${v}" aria-checked="false">${budLabel(v)}</button>`).join('')}<button type="button" role="radio" data-bud="custom" aria-checked="false">กำหนดเอง</button></div>
        <label class="buds__in" hidden><span>งบต่อชิ้นไม่เกิน</span><b>฿</b><input type="number" inputmode="numeric" min="1" max="99999" step="10" placeholder="เช่น 350" aria-label="พิมพ์งบต่อชิ้น (บาท)"></label></fieldset>
    </div>
    <footer class="smap__ft"><button type="button" class="lnk" data-clear>ล้างแผนที่</button>
      <span class="smap__none" role="status">ยังไม่เจอสินค้า ลองเอาบางจุดออก</span>
      <button type="button" class="smap__go" data-close data-go>ไปดู <b data-total>0</b> รายการ →</button></footer>
  </section>`;
  document.body.append(el);
  const $ = s => el.querySelector(s), sheet = $('.smap__sheet');
  let isOpen = false, ret = null, lastTotal = null, anim = null;
  const still = () => RM || fast();

  /* custom budget: typed amount applies a moment after the last key, so the wallet refills once, not per digit */
  const bIn = $('.buds__in input'); let custom = false, bT = 0;
  bIn.addEventListener('input', () => { clearTimeout(bT); bT = setTimeout(() => { const v = Math.min(99999, Math.max(0, Math.round(+bIn.value || 0)));
    if (v !== get().budget) { if (v) sfx('cash', { n: cashFor(v)[1] }); act('budget', v); } }, 380); });
  bIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); bIn.blur(); } });

  function sync() {
    const s = get(), pet = s.f === 'dog' || s.f === 'cat' ? s.f : 'all';
    el.querySelectorAll('[data-pet]').forEach(b => { b.setAttribute('aria-pressed', b.dataset.pet === pet); const n = countWith({ f: b.dataset.pet }); b.querySelector('[data-n]').textContent = n + ' รายการ'; });
    el.querySelectorAll('[data-kind]').forEach(b => { b.setAttribute('aria-pressed', s.kinds.has(b.dataset.kind)); const n = countWith({ kinds: new Set([b.dataset.kind]) }); b.querySelector('[data-n]').textContent = n; b.classList.toggle('zero', !n); });
    el.querySelectorAll('[data-bud]').forEach(b => b.setAttribute('aria-checked', b.dataset.bud === 'custom' ? custom : !custom && +b.dataset.bud === s.budget));
    bIn.parentElement.hidden = !custom; if (custom && document.activeElement !== bIn) bIn.value = s.budget || '';
    const total = countWith({});
    $('[data-total]').textContent = total; el.classList.toggle('smap--none', !total);
    if (total !== lastTotal && lastTotal !== null && isOpen && !still()) walk();
    lastTotal = total;
  }
  const walk = () => $('[data-total]').animate([{ scale: 1 }, { scale: 1.35 }, { scale: 1 }], { duration: 320, easing: 'ease-out' });
  el.addEventListener('click', e => {
    const t = e.target.closest('[data-close],[data-clear],[data-pet],[data-kind],[data-bud]'); if (!t) return;
    if (t.dataset.clear != null) { sfx('remove'); custom = false; act('clear'); return; }
    if (t.dataset.close != null) { open(false); return; }
    if (t.dataset.pet) { const k = t.dataset.pet; sfx(k === 'dog' ? 'bark' : k === 'cat' ? 'meow' : 'pop');
      t.classList.remove('wig'); void t.offsetWidth; if (!still()) t.classList.add('wig'); act('pet', k); return; }
    if (t.dataset.kind) { const on = t.getAttribute('aria-pressed') !== 'true'; sfx(on ? 'pin' : 'popDown'); act('kind', t.dataset.kind); return; }
    if (t.dataset.bud === 'custom') { custom = true; sync(); if (!t.dataset.key) bIn.focus(); delete t.dataset.key; return; }
    if (t.dataset.bud != null) { const v = +t.dataset.bud, was = custom; custom = false; if (v === get().budget) { if (was) sync(); return; } sfx(v ? 'cash' : 'card', { n: v ? cashFor(v)[1] : 0 }); act('budget', v); return; }
  });
  el.addEventListener('animationend', e => e.target.closest?.('.wig')?.classList.remove('wig'));
  el.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.stopPropagation(); open(false); return; }
    if (e.key === 'Tab') { const f = [...sheet.querySelectorAll('button:not([disabled])')]; const a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
    if (e.target.matches('[data-bud]') && /Arrow(Left|Right|Up|Down)/.test(e.key)) { e.preventDefault(); const bs = [...el.querySelectorAll('[data-bud]')], i = bs.indexOf(e.target) + (/Right|Down/.test(e.key) ? 1 : -1), n = bs[(i + bs.length) % bs.length]; n.focus(); n.dataset.key = '1'; n.click(); }
  });

  function open(o, from) {
    if (o === isOpen) return; isOpen = o; anim?.cancel();
    const bg = $('.smap__bg');
    if (o) {
      ret = from || document.activeElement; { const b = get().budget; custom = !!b && !budgets().includes(b); } el.hidden = false; sheet.scrollTop = 0; lenis?.stop(); document.body.style.overflow = 'hidden'; sync();
      const focus = () => isOpen && (el.querySelector('[data-pet][aria-pressed=true]') || $('[data-pet]')).focus({ preventScroll: true });
      if (RM) focus(); else if (fast()) { sheet.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140 }); focus(); }
      else { bg.style.opacity = '0'; fold(true, focus, () => { bg.style.opacity = ''; bg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400 }); }); }
    } else {
      const done = () => { el.hidden = true; lenis?.start(); document.body.style.overflow = ''; };
      if (RM) done(); else if (fast()) { sheet.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120 }).onfinish = done; }
      else {
        bg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, fill: 'forwards' });
        fold(false, () => { bg.getAnimations().forEach(a => a.cancel()); done(); });
      }
      ret?.focus?.({ preventScroll: true });
    }
    act('open', o);
  }
  /* ---------- the fold: the map is cut into 3 columns x 2 rows of paper panels, each showing its part of the sheet.
     Folded: top row folded down, then the columns zig-zagged onto the bottom-right panel, so the outside shows a cover.
     Opening: the packet comes up from the corner, opens left once, left again, then the top half lifts up. Closing runs it backwards. */
  let mf = null, unskip = null;
  /* smooth mode: the same story with two layers only. The cover comes up from the corner and flips open,
     the real sheet widens panel by panel and then drops open; nothing is copied, so weak machines keep 60fps */
  function foldLite(opening, after, onStart) {
    const r = sheet.getBoundingClientRect(), W = r.width, H = r.height;
    const cv = document.createElement('div'); cv.className = 'mfl'; cv.setAttribute('aria-hidden', 'true'); cv.innerHTML = OUTSIDE()[0];
    cv.style.cssText = `left:${r.right - W / 3}px;top:${r.bottom - H / 2}px;width:${W / 3}px;height:${H / 2}px`;
    el.append(cv); mf = cv; const me = cv;
    let seen = false; try { seen = !!sessionStorage.getItem('aap-map'); if (opening) sessionStorage.setItem('aap-map', '1'); } catch {}
    const T = (opening ? 1000 : 700) * (seen ? .6 : 1), o = { duration: T, direction: opening ? 'normal' : 'reverse', fill: 'both' }, E = 'cubic-bezier(.45,.05,.3,1)';
    const fl = $('.smap__fold');
    const anims = [
      cv.animate([{ transform: `translate(${W / 4}px,${H * .5}px) rotate(-16deg)`, opacity: 0 }, { opacity: 1, offset: .06 }, { transform: 'none', offset: .26, easing: E },
        { transform: 'none', offset: .3, easing: 'ease-in' }, { transform: 'perspective(900px) rotateY(-90deg)', opacity: 1, offset: .42 }, { transform: 'perspective(900px) rotateY(-90deg)', opacity: 0 }], o),
      sheet.animate([{ transform: 'scale(.3334,.5)', opacity: 0 }, { transform: 'scale(.3334,.5)', opacity: 0, offset: .3 }, { transform: 'scale(.3334,.5)', opacity: 1, offset: .32, easing: E },
        { transform: 'scale(.6667,.5)', offset: .52, easing: E }, { transform: 'scale(1,.5)', offset: .72, easing: E }, { transform: 'none' }], o),
      fl.animate([{ opacity: 1 }, { opacity: 1, offset: .72 }, { opacity: .14 }], o),
    ];
    const at = k => (opening ? k : 1 - k) * T / 1000;
    sfx(opening ? 'mapOpen' : 'mapFold'); [[.5, 0], [.7, 1], [.95, 2]].forEach(([k, i]) => sfx('mapFlap', { t: at(k), i }));
    let fin = false;
    const end = () => { if (fin || mf !== me) return; fin = true; unskip?.(); unskip = null; anims.forEach(a => a.cancel()); cv.remove(); mf = null; after?.(); };
    onStart?.(); anims[1].onfinish = end; unskip = onSkip(() => { hush(); end(); });
  }
  function fold(opening, after, onStart) {
    mf?.remove(); unskip?.();
    if (lite()) return foldLite(opening, after, onStart);
    const r = sheet.getBoundingClientRect(), W = r.width, H = r.height;
    const copy = sheet.cloneNode(true); copy.querySelectorAll('[id]').forEach(n => n.removeAttribute('id')); copy.removeAttribute('role');
    copy.style.cssText = `position:absolute;left:0;top:0;right:auto;bottom:auto;width:${W}px;height:${H}px;max-height:none;overflow:hidden;box-shadow:none;transform:none`;
    const face = (c, row) => `<div class="mf__f"><div class="mf__clip" style="left:${-c * W / 3}px;top:${-row * H / 2}px">${copy.outerHTML}</div><i class="mf__sh"></i></div>`;
    const back = (c, row) => `<div class="mf__b mf__b--${row ? 'y' : 'x'}">${row ? '' : OUTSIDE()[c]}</div>`;
    const col = (c, inner) => `<div class="mf__col mf__col${c}"><div class="mf__p mf__top">${face(c, 0)}${back(c, 0)}</div><div class="mf__p mf__bot">${face(c, 1)}${back(c, 1)}</div>${inner}</div>`;
    mf = document.createElement('div'); mf.className = 'mf'; mf.setAttribute('aria-hidden', 'true');
    mf.style.cssText = `left:${r.left}px;top:${r.top}px;width:${W}px;height:${H}px`;
    mf.innerHTML = col(2, col(1, col(0, '')));
    mf.style.opacity = '0'; el.append(mf); const me = mf;
    let fin = false, anims = [];
    const end = () => { if (fin || mf !== me) return; fin = true; stopWatch?.(); $('.smap__bg').style.opacity = ''; unskip?.(); unskip = null; anims.forEach(a => a.cancel()); mf.remove(); mf = null; sheet.style.visibility = ''; after?.(); };
    unskip = onSkip(() => { hush(); end(); });
    // give the browser two frames to lay out and paint the six panels before anything moves (no hitch on the first frame)
    requestAnimationFrame(() => requestAnimationFrame(() => { if (fin || mf !== me) return; mf.style.opacity = ''; sheet.style.visibility = 'hidden'; onStart?.(); start(); }));
    let stopWatch = null;
    function start() {
      stopWatch = watchFrames(); // if this machine drops frames here, the next unfold uses the light version
    // the first unfold of the visit plays slowly; after that the same folds, quicker
    let seen = false; try { seen = !!sessionStorage.getItem('aap-map'); if (opening) sessionStorage.setItem('aap-map', '1'); } catch {}
    const T = (opening ? 1650 : 1100) * (seen ? .55 : 1), q = (a, k) => a.animate(k, { duration: T, direction: opening ? 'normal' : 'reverse', fill: 'both' });
    const E = 'cubic-bezier(.45,.05,.3,1)', c1 = mf.querySelector('.mf__col1'), c0 = mf.querySelector('.mf__col0');
    // the folded packet sits on the bottom-right panel and flies in from the screen corner
    anims = [
      q(mf, [{ transform: `translate(${W / 3}px,${H * .7}px) rotate(-16deg) scale(.85)`, opacity: 0 }, { opacity: 1, offset: .05 },
        { transform: `translate(${-W / 12}px,${-H / 14}px) rotate(-3deg) scale(1.04)`, offset: .2, easing: E }, { transform: 'none', offset: .26 }, { transform: 'none' }]),
      q(c1, [{ transform: 'rotateY(179deg)' }, { transform: 'rotateY(179deg)', offset: .28, easing: E }, { transform: 'rotateY(0deg)', offset: .5 }, { transform: 'rotateY(0deg)' }]),
      q(c0, [{ transform: 'rotateY(-178deg)' }, { transform: 'rotateY(-178deg)', offset: .5, easing: E }, { transform: 'rotateY(0deg)', offset: .72 }, { transform: 'rotateY(0deg)' }]),
      ...[...mf.querySelectorAll('.mf__top')].map(t => q(t, [{ transform: 'rotateX(-179deg)' }, { transform: 'rotateX(-179deg)', offset: .72, easing: E }, { transform: 'rotateX(0deg)', offset: .95 }, { transform: 'rotateX(0deg)' }])),
      // fold shadows fade as each panel lies flat
      ...[...c1.querySelectorAll(':scope>.mf__p .mf__sh')].map(n => q(n, [{ opacity: .5 }, { opacity: .5, offset: .3 }, { opacity: 0, offset: .5 }, { opacity: 0 }])),
      ...[...c0.querySelectorAll(':scope>.mf__p .mf__sh')].map(n => q(n, [{ opacity: .5 }, { opacity: .5, offset: .52 }, { opacity: 0, offset: .72 }, { opacity: 0 }])),
      ...[...mf.querySelectorAll('.mf__top>.mf__f .mf__sh')].map(n => q(n, [{ opacity: .55 }, { opacity: .55, offset: .74 }, { opacity: 0, offset: .95 }, { opacity: 0 }])),
    ];
    // paper sounds land on each fold
    const at = k => (opening ? k : 1 - k) * T / 1000;
    sfx(opening ? 'mapOpen' : 'mapFold');
    [[.4, 0], [.62, 1], [.86, 2]].forEach(([k, i]) => sfx('mapFlap', { t: at(k), i }));
    if (!opening) sfx('mapFlap', { t: at(.12), i: 3 });
    anims[0].onfinish = end;
    }
  }
  return { el, open, sync, isOpen: () => isOpen, destroy() { unskip?.(); if (isOpen) { lenis?.start(); document.body.style.overflow = ''; } el.remove(); } };
}
