/* ---------- address book: saved delivery addresses, per signed-in member (guests get one book in this browser).
   Front-end only, kept in localStorage. Each entry: { id, label, name, phone, addr, zip, def }. The newest-used address becomes the default. */
import { me } from './auth.js';

export const LABELS = ['บ้าน', 'ที่ทำงาน', 'อื่นๆ'];
const key = () => 'aap-addr-' + (me()?.id || me()?.phone || 'guest');
export function addrs() { try { const l = JSON.parse(localStorage.getItem(key())) || []; return l.sort((a, b) => (b.def ? 1 : 0) - (a.def ? 1 : 0)); } catch { return []; } }
const put = l => { try { localStorage.setItem(key(), JSON.stringify(l.slice(0, 8))); } catch {} };
const norm = s => (s || '').trim().replace(/\s+/g, ' ');
export const same = (a, b) => norm(a.addr) === norm(b.addr) && norm(a.zip) === norm(b.zip) && norm(a.name) === norm(b.name) && norm(a.phone) === norm(b.phone);
export const defAddr = () => addrs().find(a => a.def) || addrs()[0] || null;

/* add or update; returns the saved entry. makeDef: this one becomes the default */
export function saveAddr(e, makeDef = true) {
  const l = addrs(), hit = e.id ? l.find(a => a.id === e.id) : l.find(a => same(a, e));
  const x = { ...(hit || { id: 'a' + Date.now().toString(36) }), label: e.label || hit?.label || LABELS[0], name: norm(e.name), phone: norm(e.phone), addr: norm(e.addr), zip: norm(e.zip) };
  const rest = l.filter(a => a.id !== x.id);
  if (makeDef || !rest.length) { rest.forEach(a => a.def = false); x.def = true; } else x.def = !!hit?.def;
  put([x, ...rest]); return x;
}
export function delAddr(id) { const l = addrs().filter(a => a.id !== id); if (l.length && !l.some(a => a.def)) l[0].def = true; put(l); }
export function setDef(id) { const l = addrs(); l.forEach(a => a.def = a.id === id); put(l); }
export const short = a => a.addr.length > 46 ? a.addr.slice(0, 44) + '…' : a.addr;
