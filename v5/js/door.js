/* Shop entrance + browsing basket.
   1. shopDoors(mid): every time you walk into the shop from another page, the screen becomes the shop front:
      awning, sign, a doorway with two glass push doors. Through the glass you see the real products on the shelves.
      The bell rings, the doors swing inward (CSS 3D, hinged at the frame), the lights come on and the camera walks
      through the doorway into the shop page, which is mounted underneath while the doors are open. Tap to skip.
   2. Basket: while browsing (shop + product pages) a basket sits on a small counter at the bottom of the screen.
      Every pack you add flies into it and drops in; the newest packs peek over the rim. Tap it to see your boxes. */
import { PRODUCTS, baht } from './data.js';
import { thumb } from './gl.js';
import { RM, settle, decoded } from './main.js';
import { sfx } from './sfx.js';

let tap = [innerWidth / 2, innerHeight * .9];
addEventListener('pointerdown', e => { tap = [e.clientX, e.clientY]; }, { capture: true, passive: true });

/* the basket body is shared by the shop counter (inside the doors) and the floating one */
const BACK = `<svg class="bk__bk" viewBox="0 0 120 90" aria-hidden="true"><path d="M24 36C24 2 96 2 96 36" fill="none" stroke="#000" stroke-width="8" stroke-linecap="round"/><path d="M24 36C24 2 96 2 96 36" fill="none" stroke="var(--bk,#E9B04A)" stroke-width="3.4" stroke-linecap="round"/><path d="M9 32H111L106 44H14Z" fill="#7a4f22" stroke="#000" stroke-width="3" stroke-linejoin="round"/></svg>`;
const FRONT = `<svg class="bk__fr" viewBox="0 0 120 90" aria-hidden="true"><path d="M8 40H112L102 87H18Z" fill="var(--bk,#E9B04A)" stroke="#000" stroke-width="3" stroke-linejoin="round"/>
  <g stroke="#000" stroke-width="1.6" opacity=".55"><path d="M30 41L33 86M45 41L46.5 86M60 41V86M75 41L73.5 86M90 41L87 86"/><path d="M12 56H108M14 71H106" stroke-dasharray="7 4"/></g>
  <path d="M4 32H116V42H4Z" fill="var(--bk,#E9B04A)" stroke="#000" stroke-width="3" stroke-linejoin="round"/><path d="M8 37H112" stroke="#000" stroke-width="1.4" stroke-dasharray="5 4" opacity=".6"/></svg>`;
const SLOT = [[2, -8], [32, 4], [60, -4], [16, 9], [46, -10], [72, 7]]; // [left %, rotate deg]
const packs = (ids, n = 6) => ids.slice(-n).map((id, k) => `<img class="bk__it" src="${thumb(id)}" alt="" style="left:${SLOT[k][0]}%;--r:${SLOT[k][1]}deg">`).join('');
export const basketHTML = ids => `<div class="bk__b">${BACK}<div class="bk__in">${packs(ids)}</div>${FRONT}</div>`;

/* ---------- 1. the shop doors ---------- */
const DOOR = (side) => `<div class="sd__door ${side}"><div class="sd__face">
    <div class="sd__glass">${side === 'l' ? '<span class="sd__gt disp">ALL<br>ABOUT</span><img class="sd__gm" src="img/mark.svg" alt="">' : '<span class="sd__gt disp">PET</span><div class="sd__open"><i></i><b class="disp">OPEN</b><span>เปิดแล้ว 9:00–21:00</span></div>'}</div>
    <div class="sd__kick"><b class="disp">PUSH</b><span>ผลัก</span></div><i class="sd__bar"></i><i class="sd__sh"></i></div><i class="sd__edge"></i></div>`;

function shelves(n) {
  const L = PRODUCTS.length ? PRODUCTS : [], row = k => Array.from({ length: n }, (_, i) => L[(k * n + i) % L.length]);
  return [0, 1, 2].map(k => `<div class="sd__row"><div class="sd__goods">${row(k).map(p => `<span class="sd__g"><img src="${thumb(p.id)}" alt=""><em>${baht(p.sizes[0][1])}</em></span>`).join('')}</div><i class="sd__plank"></i></div>`).join('');
}

export async function shopDoors(color, mid) {
  if (RM) return mid();
  const ov = document.createElement('div'); ov.className = 'sd'; ov.setAttribute('aria-hidden', 'true'); ov.style.setProperty('--flav', color); ov.style.opacity = 0;
  const wide = innerWidth >= 1000, dw = Math.min(innerWidth * .92, Math.min(innerHeight * .62, 720) * .98), per = Math.max(3, Math.round(dw / 100));
  const win = side => `<div class="sd__win ${side}"><div class="sd__wgl">${PRODUCTS.slice(side === 'l' ? 0 : 3, side === 'l' ? 3 : 6).map(p => `<span class="sd__ped"><img src="${thumb(p.id)}" alt=""></span>`).join('')}<b class="sd__new disp">NEW · ใหม่</b></div></div>`;
  ov.innerHTML = `<div class="sd__scene">
      <div class="sd__wall"></div>${wide ? win('l') + win('r') : ''}
      <div class="sd__sign"><img src="img/mark.svg" alt=""><div><b class="disp">ALLABOUTPET</b><span>PET SHOP · อาหารและของใช้สัตว์เลี้ยง</span></div></div>
      <div class="sd__awn"></div>
      <div class="sd__way">
        <div class="sd__in"><i class="sd__lamp" style="left:28%"></i><i class="sd__lamp" style="left:72%"></i>${shelves(per)}
          <div class="sd__floor"></div><div class="sd__ctr"><div class="sd__bk">${basketHTML([])}</div><b class="disp">CASHIER · จ่ายเงิน</b></div><i class="sd__dim"></i></div>
        <div class="sd__doors">${DOOR('l')}${DOOR('r')}</div>
        <div class="sd__bell"><i></i><svg viewBox="0 0 40 40"><path d="M20 6c-7 0-11 6-11 14v6l-4 5h30l-4-5v-6c0-8-4-14-11-14z" fill="#F1CD7E" stroke="#000" stroke-width="3" stroke-linejoin="round"/><circle cx="20" cy="34" r="3.4" fill="#000"/></svg></div>
        <b class="sd__ding disp">กริ๊ง!</b>
      </div>
      <div class="sd__walk"></div><div class="sd__mat"><span class="disp">WELCOME</span> ยินดีต้อนรับ</div>
    </div><p class="sd__skip">แตะเพื่อข้าม</p>`;
  document.body.appendChild(ov);
  const $ = s => ov.querySelector(s), L = $('.sd__door.l'), R = $('.sd__door.r'), shL = L.querySelector('.sd__sh'), shR = R.querySelector('.sd__sh');
  const dim = $('.sd__dim'), scene = $('.sd__scene'), sign = $('.sd__open'), bell = $('.sd__bell');
  let skip = false; const anims = []; const doSkip = () => { skip = true; anims.forEach(a => { try { a.finish(); } catch {} }); }; ov.addEventListener('pointerdown', doSkip); addEventListener('keydown', doSkip, { once: true });
  const wait = ms => skip ? Promise.resolve() : new Promise(r => setTimeout(r, ms));
  const MAX = 84;
  const set = a => { L.style.transform = `rotateY(${a}deg)`; R.style.transform = `rotateY(${-a}deg)`; const s = Math.max(0, a) / MAX * .5; shL.style.opacity = shR.style.opacity = s; sign.style.transform = `rotate(${-Math.max(0, a) * .35}deg)`; };
  set(0);
  // 1. the shop front fades in over the current page (opacity + a little scale: compositor only, no repaint per frame)
  await decoded(ov, 30, 300);
  ov.style.transformOrigin = `${tap[0]}px ${tap[1]}px`; if (!skip) sfx('doorIn');
  await ov.animate([{ opacity: 0, transform: 'scale(1.04)' }, { opacity: 1, transform: 'none' }], { duration: skip ? 1 : 320, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' }).finished;
  ov.style.opacity = 1; ov.getAnimations().forEach(a => a.cancel());
  // 2. the bell rings (runs on the compositor) while the shop page mounts underneath and paints, so nothing looks frozen
  if (!skip) { sfx('bell'); bell.animate([{ rotate: '0deg' }, { rotate: '24deg' }, { rotate: '-20deg' }, { rotate: '14deg' }, { rotate: '-8deg' }, { rotate: '0deg' }], { duration: 900, easing: 'ease-out' }); $('.sd__ding').classList.add('on'); }
  const t1 = performance.now(); await mid(); await settle();
  await wait(Math.max(0, 420 - (performance.now() - t1)));
  // 3. press, swing inward, bump the stop: one keyframe animation per part, run by the compositor (smooth even on slow phones)
  const D = 1020, run = (el, kf, o = {}) => { const a = el.animate(kf, { duration: D, fill: 'forwards', ...o }); anims.push(a); return a; };
  const swing = sg => [{ transform: 'rotateY(0deg)', easing: 'cubic-bezier(.45,0,.55,1)' }, { transform: `rotateY(${sg * -1.6}deg)`, offset: .18, easing: 'cubic-bezier(.22,.8,.25,1)' },
    { transform: `rotateY(${sg * (MAX + 4)}deg)`, offset: .82, easing: 'cubic-bezier(.3,0,.3,1)' }, { transform: `rotateY(${sg * MAX}deg)` }];
  if (!skip) { sfx('creak', { t: D * .16 / 1000 }); sfx('doorStop', { t: D * .8 / 1000 }); }
  run(L, swing(1)); run(R, swing(-1));
  [shL, shR].forEach(el => run(el, [{ opacity: 0 }, { opacity: 0, offset: .18 }, { opacity: .5, offset: .82 }, { opacity: .48 }]));
  run(sign, [{ transform: 'rotate(0deg)' }, { transform: 'rotate(0deg)', offset: .18 }, { transform: 'rotate(-34deg)', offset: .7 }, { transform: 'rotate(-26deg)' }]);
  await run(dim, [{ opacity: .74 }, { opacity: .74, offset: .18 }, { opacity: 0, offset: .62 }, { opacity: 0 }]).finished;
  // 4. walk through the doorway: the shop front grows past us and fades while the shop page comes forward to meet us
  const r = $('.sd__way').getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const S = Math.max(innerWidth / r.width, innerHeight / r.height) * 1.25, tx = innerWidth / 2 - cx, ty = innerHeight / 2 - cy;
  scene.style.transformOrigin = `${cx}px ${cy}px`; $('.sd__skip')?.remove();
  const W = 760; if (!skip) sfx('walkIn');
  run(scene, [{ transform: 'none' }, { transform: `translate(${tx}px,${ty}px) scale(${S})` }], { duration: W, easing: 'cubic-bezier(.55,0,.3,1)' });
  document.querySelector('#app').animate([{ transform: 'scale(.9)', opacity: .4 }, { transform: 'none', opacity: 1 }], { duration: W, delay: skip ? 0 : 160, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' });
  await run(ov, [{ opacity: 1 }, { opacity: 1, offset: .25 }, { opacity: 0 }], { duration: W, easing: 'linear' }).finished;
  removeEventListener('keydown', doSkip); ov.remove();
}
