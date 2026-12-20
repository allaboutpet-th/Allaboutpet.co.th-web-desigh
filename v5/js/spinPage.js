/* ---------- #1212: the customer page for the in-store 12.12 SPIN & WIN.
   A poster for the event: the wheel itself is the picture, then how it works, every prize per branch with what is left,
   what points are worth, and the rules. A signed-in member spins once per account (by phone number); the prize is picked
   up at the branch chosen in the prizes tabs with a code. In-store receipt spins happen at the staff desk. ---------- */
import { TIERS, ids, slots, items, giftsLeft, inStock, wheelSVG, turn, picHTML, winPop, tint } from './spin.js';
import { store } from './spinStore.js';
import { RM, esc, toast } from './main.js';
import { me } from './auth.js';
import { sfx } from './sfx.js';

const fmt = n => Number(n).toLocaleString('th-TH');
const thDate = iso => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'][m - 1]} ${y + 543}`; };
const daysTo = iso => { const [y, m, d] = iso.split('-').map(Number), a = new Date(y, m - 1, d), n = new Date(); n.setHours(0, 0, 0, 0); return Math.round((a - n) / 864e5); };

export function mountSpinPage(app) {
  app.innerHTML = '<section class="spp spp--load" id="spp" aria-busy="true"><div class="spp__glow" aria-hidden="true"></div><p class="spp__loading">กำลังโหลดวงล้อ…</p></section>';
  store.board().then(db => { if (app.isConnected && app.querySelector('#spp')) render(app, db); })
    .catch(e => { if (app.isConnected) app.querySelector('#spp').innerHTML = `<p class="spp__loading">${esc(e.message)}</p>`; });
  return { v: 'spin' };
}

function render(app, db) {
  let br = ids(db).includes('ekkamai') ? 'ekkamai' : ids(db)[0], rot = 0, busy = false;
  const left = daysTo(db.date);
  const when = left > 1 ? `อีก ${left} วัน` : left === 1 ? 'พรุ่งนี้!' : left === 0 ? 'วันนี้!' : 'จบกิจกรรมแล้ว';
  const total = ids(db).reduce((a, b) => a + giftsLeft(db, b), 0);

  app.innerHTML = `<section class="spp" id="spp">
    <div class="spp__glow" aria-hidden="true"><i></i><i></i><i></i></div>
    <header class="spp__hero">
      <div class="spp__copy">
        <p class="spp__k"><span class="spp__chip">1 บัญชี หมุนได้ 1 ครั้ง</span><span class="spp__chip w">${thDate(db.date)} · ${when}</span></p>
        <h1 class="spp__h disp"><span>12.12</span><span>SPIN&nbsp;&amp;&nbsp;WIN</span></h1>
        <p class="spp__lead">ช้อปที่หน้าร้านครบ <b>฿${fmt(db.threshold)}</b> ต่อบิล หมุนวงล้อได้ 1 ครั้ง <b>ทุกช่องมีรางวัล</b> ได้ทั้งแต้มสะสมและของพรีเมียมจากแบรนด์ดัง</p>
        <div class="spp__cta" id="sppCta"></div>
        <p class="spp__fine" id="sppFine"></p>
      </div>
      <div class="spp__wheel">
        <div class="spp__sun" aria-hidden="true"></div>
        <div class="spp__w" id="sppW"></div>
        <p class="spp__res" id="sppRes" role="status" aria-live="polite"></p>
      </div>
      <div class="spp__burst" aria-hidden="true"><span>ของรางวัลทั้งหมด</span><b class="disp">${fmt(total)}</b><span>ชิ้น · ${ids(db).length} สาขา</span></div>
    </header>

    <div class="spp__tape" aria-hidden="true"><div>${Array(8).fill('<span>12.12 SPIN &amp; WIN</span><i>✦</i><span>ซื้อครบ ฿' + fmt(db.threshold) + ' หมุนเลย</span><i>✦</i>').join('')}</div></div>

    <section class="spp__steps" aria-labelledby="sppHow">
      <h2 class="spp__h2 disp" id="sppHow">HOW IT WORKS</h2>
      <ol>
        <li style="--c:#FFE6A6"><span class="disp">01</span><div><h3>ช้อปครบ ฿${fmt(db.threshold)}</h3><p>ยอดรวมต่อ 1 ใบเสร็จ ที่สาขาที่ร่วมกิจกรรม วันที่ ${thDate(db.date)}</p></div></li>
        <li style="--c:#FFC6DC"><span class="disp">02</span><div><h3>หมุนที่เคาน์เตอร์</h3><p>พนักงานกรอกเลขใบเสร็จแล้วให้คุณหมุน 1 ใบเสร็จ = 1 สิทธิ์ ไม่ต้องใช้รหัสสมาชิก</p></div></li>
        <li style="--c:#D6C8FF"><span class="disp">03</span><div><h3>เลือกของ หรือสแกนรับแต้ม</h3><p>ได้กลุ่มของรางวัล เลือกเองได้ 1 ชิ้น ได้แต้ม พนักงานเปิด QR LINE OA ให้สแกนรับแต้มที่เคาน์เตอร์</p></div></li>
      </ol>
    </section>

    <section class="spp__prizes" aria-labelledby="sppPz">
      <div class="spp__ph"><h2 class="spp__h2 disp" id="sppPz">PRIZES</h2><p>ของรางวัลแต่ละสาขาไม่เหมือนกัน เลือกสาขาเพื่อดูรายการ</p></div>
      <div class="spp__tabs" role="tablist" aria-label="สาขา">${ids(db).map(b => `<button type="button" role="tab" data-b="${b}" aria-selected="${b === br}">${esc(db.branches[b].name)}<small>${fmt(giftsLeft(db, b))} ชิ้น</small></button>`).join('')}</div>
      <div class="spp__grid" id="sppGrid" role="tabpanel"></div>
      <p class="spp__note">จำนวนเป็นยอดตั้งต้นของกิจกรรม ของอาจหมดระหว่างวัน ถามพนักงานที่สาขาได้เลย</p>
    </section>

    <section class="spp__pts" aria-labelledby="sppPt">
      <div class="spp__ticket"><span class="disp">50</span><b>แต้ม</b><i aria-hidden="true">=</i><span class="disp">฿200</span><b>ส่วนลด</b></div>
      <div><h2 id="sppPt">ได้แต้มก็คุ้ม</h2><p>ช่อง 1, 2 และ 3 แต้ม รับผ่าน LINE OA ALLABOUTPET: พนักงานเปิด QR ให้สแกนที่เคาน์เตอร์ 1 สิทธิ์สแกนได้ครั้งเดียว สะสมครบ 50 แต้ม แลกส่วนลด 200 บาทในการซื้อครั้งถัดไป</p></div>
    </section>

    <section class="spp__rules" aria-labelledby="sppR">
      <h2 class="spp__h2 disp" id="sppR">THE RULES</h2>
      <ul>
        <li>สมาชิกเว็บไซต์หมุนออนไลน์ได้ 1 ครั้งต่อ 1 บัญชี (1 เบอร์มือถือ) รับของรางวัลหรือแต้มที่สาขาที่เลือกด้วยโค้ดรับรางวัล ภายในวันที่ ${thDate(db.date)}</li>
        <li>แต้มรับผ่าน QR LINE OA ที่พนักงานเปิดให้ที่เคาน์เตอร์เท่านั้น ไม่ส่ง QR ทางออนไลน์</li>
        <li>สิทธิ์หน้าร้าน: เฉพาะการซื้อที่หน้าร้าน ${ids(db).map(b => esc(db.branches[b].name)).join(' · ')} วันที่ ${thDate(db.date)}</li>
        <li>ยอดซื้อขั้นต่ำ ฿${fmt(db.threshold)} ต่อใบเสร็จ 1 ใบเสร็จหมุนได้ 1 ครั้ง ใบเสร็จที่ใช้สิทธิ์แล้วใช้ซ้ำไม่ได้</li>
        <li>วงล้อมี 12 ช่อง ทุกช่องมีโอกาสเท่ากัน ช่องของรางวัลที่ของหมดแล้วจะเปลี่ยนเป็น 1 แต้ม</li>
        <li>ของรางวัลเปลี่ยนเป็นเงินสดหรือสินค้าอื่นไม่ได้ จำนวนมีจำกัด</li>
        <li>บริษัทขอสงวนสิทธิ์ในการเปลี่ยนแปลงเงื่อนไขโดยไม่ต้องแจ้งล่วงหน้า</li>
      </ul>
    </section>
  </section>`;

  const $ = s => app.querySelector(s), W = $('#sppW'), res = $('#sppRes');
  const drawWheel = () => { W.innerHTML = wheelSVG(slots(db, br), { id: 'sppRot' }); const g = $('#sppRot'); g.style.transform = `rotate(${rot}deg)`; };
  const drawGrid = () => {
    const list = items(db, br).filter(x => x.active !== false), order = ['grand', 'special', 'basic', 'duck', 'scoop'];
    list.sort((a, b) => order.indexOf(a.tier) - order.indexOf(b.tier));
    $('#sppGrid').innerHTML = list.map(x => { const T = TIERS[x.tier], pct = x.original ? x.remaining / x.original : 0, out = x.remaining <= 0;
      return `<article class="spz${out ? ' out' : ''}" style="--c:${tint(T)}">
        ${picHTML(x, 'tile')}
        <div class="spz__b"><span class="spz__tier">${T.th}</span><h3>${esc(x.name)}</h3>
          <div class="spz__bar" aria-hidden="true"><i style="width:${Math.round(pct * 100)}%"></i></div>
          <p>${out ? 'หมดแล้ว' : `เหลือ <b>${fmt(x.remaining)}</b> จาก ${fmt(x.original)}`}</p></div></article>`; }).join('') || '<p class="spp__note">สาขานี้ยังไม่มีรายการ</p>';
  };
  drawWheel(); drawGrid();

  /* tapping the wheel spins when a spin is on offer (same as the "หมุน" button, so login and rights are checked the same way) */
  W.addEventListener('click', () => { const b = $('#sppCta [data-go="spin"]'); if (b && !b.disabled && !busy) b.click(); });
  $('.spp__tabs').addEventListener('click', e => { const b = e.target.closest('[data-b]'); if (!b || busy || b.dataset.b === br) return; sfx('tap');
    br = b.dataset.b; app.querySelectorAll('.spp__tabs [data-b]').forEach(x => x.setAttribute('aria-selected', x === b)); res.textContent = ''; drawWheel(); drawGrid(); cta(); });

  /* ---------- one spin per account (phone). The record comes from the store, so it holds across devices with Supabase ---------- */
  let myRec = null, myFor = null;
  const mine = () => { const u = me(); return u && myFor === u.phone ? myRec : null; };
  const refreshMine = async () => { const u = me(); myFor = u?.phone || null; myRec = u?.phone ? await store.webMine(u.phone).catch(() => null) : null; if (app.isConnected) cta(); };
  const cta = () => {
    const u = me(), r = mine(), bn = esc(db.branches[br].name);
    const ic = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    $('#sppCta').innerHTML = !u ? `<button type="button" class="spp__go" data-go="login"><span>เข้าสู่ระบบเพื่อหมุน</span>${ic}</button><a class="spp__ghost" href="#signup" data-next>สมัครสมาชิก</a>`
      : r?.st === 'choose' ? `<button type="button" class="spp__go" data-go="choose"><span>เลือกรางวัลของคุณ</span></button>`
      : r ? `<button type="button" class="spp__go" data-go="mine"><span>ดูรางวัลของฉัน</span></button><span class="spp__used">ใช้สิทธิ์แล้ว</span>`
      : `<button type="button" class="spp__go" data-go="spin"><span>หมุนเลย</span>${ic}</button><a class="spp__ghost" href="#stores">ดู 4 สาขา</a>`;
    $('#sppFine').innerHTML = !u ? 'สมาชิกหมุนออนไลน์ได้ 1 ครั้งต่อบัญชี ช้อปหน้าร้านครบยอดหมุนเพิ่มที่เคาน์เตอร์'
      : r ? `หมุนแล้วเมื่อ ${new Date(r.at).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · บัญชี ${esc(u.name)}`
      : `คุณ${esc(u.name)} มี 1 สิทธิ์ · รับของที่สาขา <b>${bn}</b> (เปลี่ยนสาขาได้ที่แท็บด้านล่าง)`;
    $('#sppCta').querySelectorAll('[data-go]').forEach(b => b.onclick = () => ({ login, spin, choose, mine: showMine })[b.dataset.go]());
    $('#sppCta').querySelector('[data-next]')?.addEventListener('click', () => { try { sessionStorage.setItem('aap-next', '#1212'); } catch {} });
  };
  const login = () => winPop({ kicker: '1 บัญชี หมุนได้ 1 ครั้ง', title: 'เข้าสู่ระบบก่อนหมุน', sub: 'ใช้เบอร์มือถือเข้าสู่ระบบหรือสมัครสมาชิกฟรี แล้วกลับมาหมุนได้เลย',
    actions: [{ label: 'เข้าสู่ระบบ', href: '#login', primary: true, onClick: () => { try { sessionStorage.setItem('aap-next', '#1212'); } catch {} } }, { label: 'สมัครสมาชิก', href: '#signup', onClick: () => { try { sessionStorage.setItem('aap-next', '#1212'); } catch {} } }] });
  const until = `รับได้ถึง ${thDate(db.date)} ที่สาขา`;
  const showMine = () => { const r = mine(); if (!r) return; const T = TIERS[r.slot], b = db.branches[r.b]?.name || '';
    if (r.pts) return winPop({ kicker: r.st === 'pts-ok' ? 'รับแต้มแล้ว' : 'รางวัลของคุณ', title: 'ได้แต้มสะสม!', pts: r.pts, color: T.c, sub: r.st === 'pts-ok' ? 'สแกนรับแต้มทาง LINE OA เรียบร้อย ขอบคุณที่ร่วมสนุก' : `แสดงโค้ดนี้ที่เคาน์เตอร์สาขา${b} พนักงานจะเปิด QR LINE OA ให้สแกนรับแต้ม`, code: r.bill, codeNote: until + b });
    const x = db.branches[r.b]?.items.find(y => y.id === r.item) || { id: r.item, emoji: r.emoji };
    winPop({ kicker: r.st === 'done' ? 'รับของแล้ว' : 'รางวัลของคุณ', title: r.itemName, item: x, color: tint(T), sub: r.st === 'done' ? 'ขอบคุณที่ร่วมสนุก' : `แสดงโค้ดนี้ที่สาขา${b}`, code: r.bill, codeNote: until + b }); };

  async function spin() {
    const u = me(); if (busy) return; if (!u) return login(); if (!u.phone) return toast('กรุณาเพิ่มเบอร์โทรในบัญชีร้านก่อนหมุนวงล้อ'); if (mine()) return showMine();
    busy = true; const lock = on => app.querySelectorAll('.spp__tabs button, #sppCta button').forEach(b => b.disabled = on); lock(true); res.className = 'spp__res';
    let out; try { out = await store.webSpin({ phone: u.phone, name: u.name, b: br }); }
    catch (e) { busy = false; lock(false); sfx('error'); toast(e.message); return refreshMine(); }
    const { record: r, slots: sl, index: i } = out, t = sl[i], T = TIERS[t];
    if (sl.join() !== slots(db, br).join()) { W.innerHTML = wheelSVG(sl, { id: 'sppRot' }); $('#sppRot').style.transform = `rotate(${rot}deg)`; }
    sfx('spin');
    rot = await turn($('#sppRot'), i, sl.length, { from: rot, reduce: RM, onTick: () => sfx('tap') });
    myRec = r; myFor = u.phone; busy = false; lock(false);
    res.innerHTML = r.pts ? `<b>+${r.pts} แต้ม</b> รับผ่าน LINE OA ที่เคาน์เตอร์` : `<b>${T.th}!</b> เลือกของได้ 1 ชิ้น`; res.classList.add('on');
    sfx(r.pts ? 'pop' : 'bell'); cta();
    if (r.pts) showMine(); else choose();
  }

  /* gift group hit: the member picks one item (with its picture), then gets the pickup code */
  async function choose() {
    const r = mine(); if (!r || r.st !== 'choose') return;
    db = await store.board().catch(() => db); drawGrid();
    const T = TIERS[r.slot], list = inStock(db, r.b, r.slot);
    const el = document.createElement('div'); el.className = 'spd__sheet'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'sppCh');
    el.innerHTML = `<div class="spd__card" style="--c:${T.c};--k:${T.ink}"><p class="spd__ck">รับที่สาขา${esc(db.branches[r.b]?.name || '')} · โค้ด ${esc(r.bill)}</p><h2 id="sppCh"><span>ได้</span> ${T.th}!</h2><p>${list.length ? 'เลือกของที่อยากได้ 1 ชิ้น' : 'ของกลุ่มนี้หมดพอดี รับเป็น 1 แต้มแทนนะ'}</p>
      <div class="spd__ch pics">${list.map(x => `<button type="button" data-pick="${esc(x.id)}" aria-pressed="false">${picHTML(x)}<b>${esc(x.name)}</b><small>เหลือ ${fmt(x.remaining)}</small></button>`).join('')}</div>
      <div class="spd__cf"><button type="button" class="spd__go" data-done${list.length ? ' disabled' : ''}>${list.length ? 'เลือกของก่อน' : 'รับ 1 แต้ม'}</button><button type="button" class="abtn" data-later>ไว้ก่อน</button></div></div>`;
    document.body.append(el); sfx('pop'); let pickId = list.length ? null : '-';
    const done = el.querySelector('[data-done]');
    el.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { pickId = b.dataset.pick; sfx('tap'); el.querySelectorAll('[data-pick]').forEach(x => x.setAttribute('aria-pressed', x === b)); done.disabled = false; done.textContent = 'รับชิ้นนี้'; });
    el.querySelector('[data-later]').onclick = () => { el.remove(); toast('กลับมาเลือกได้ที่ปุ่ม "เลือกรางวัลของคุณ"'); };
    done.onclick = async () => { const u = me(); if (!u || !pickId) return; done.disabled = true;
      try { myRec = await store.webChoose({ phone: u.phone, code: r.bill, item: pickId }); }
      catch (e) { toast(e.message); el.remove(); return choose(); }
      el.remove(); sfx('bell'); cta(); db = await store.board().catch(() => db); drawGrid(); showMine(); };
    el.querySelector('[data-pick]')?.focus();
  }
  cta(); refreshMine();
  const onAuth = () => { if (app.isConnected) refreshMine(); else removeEventListener('aap-auth', onAuth); }; addEventListener('aap-auth', onAuth);
}
