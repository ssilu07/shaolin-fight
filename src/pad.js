// The buttons on a phone: where they sit, how big and how clear they are, and the screen for changing that.
import { input } from './input.js';
import { clamp } from './art.js';

/** Size of each button, then its distance from the thumb's side of the screen and from the bottom. */
const HOME = { attack: [94, 34, 34], kick: [70, 142, 26], dodge: [70, 122, 108], jump: [70, 40, 142], chi: [58, 214, 74], guard: [66, 202, 137] }, TALL = 212, HEAD = 60;
const names = Object.keys(HOME), $ = id => document.getElementById(id), btn = k => document.querySelector(`#pad [data-act=${k}]`);
let conf = null, keep = () => {}, spots = {}, hold = null;
export const fresh = () => ({ k: 1, o: 1, flip: 0, at: {} });

/** The part of the screen buttons may use: clear of a camera hole at the sides, and of the bars along the top. */
function room() { const s = getComputedStyle($('pad')); return { l: parseFloat(s.paddingLeft) || 0, r: parseFloat(s.paddingRight) || 0, w: innerWidth, h: innerHeight }; }
const scale = R => Math.min(conf.k, Math.max(0.6, (R.h - HEAD) / TALL)); // never so big that they run into the top
const fit = (x, y, r, R) => [clamp(x, R.l + r + 4, R.w - R.r - r - 4), clamp(y, Math.min(HEAD + r, R.h - r), R.h - r - 4)];
const clash = (k, x, y) => names.find(n => n !== k && Math.hypot(x - spots[n].x, y - spots[n].y) < spots[n].r + spots[k].r - 1);

export function placePad() {
  if (!conf) return; const R = room(), q = scale(R); input.flip = !!conf.flip; document.body.classList.toggle('flip', input.flip); $('pad').style.opacity = conf.o; $('pad').style.setProperty('--q', q);
  for (const n of names) { const [size, side, up] = HOME[n], [a, b] = conf.at[n] || [side, up], r = size * q / 2, x = a * q + r, [cx, cy] = fit(conf.flip ? R.l + x : R.w - R.r - x, R.h - b * q - r, r, R); spots[n] = { x: cx, y: cy, r }; }
  // a button that came with an update finds itself a free place among those the player has already moved
  if (Object.keys(conf.at).length) for (const n of names) if (!conf.at[n] && clash(n, spots[n].x, spots[n].y)) { const s = spots[n], from = { ...s }; let best = 1e9; for (let x = 0; x <= R.w; x += 12) for (let y = 0; y <= R.h; y += 12) { const [a, b] = fit(x, y, s.r, R), d = Math.hypot(a - from.x, b - from.y); if (d < best && !clash(n, a, b)) { best = d; s.x = a; s.y = b; } } }
  for (const n of names) put(n);
}
function put(n) { const s = spots[n], e = btn(n).style; e.width = e.height = s.r * 2 + 'px'; e.left = s.x - s.r + 'px'; e.top = s.y - s.r + 'px'; e.right = e.bottom = 'auto'; }

export function bindPad(save, store) {
  conf = Object.assign(fresh(), save.pad); conf.at = { ...conf.at }; keep = () => { save.pad = conf; store(); };
  const show = () => { $('l-size').value = conf.k; $('l-clear').value = conf.o; for (const b of document.querySelectorAll('[data-hand]')) b.classList.toggle('sel', +b.dataset.hand === conf.flip); placePad(); };
  $('l-size').oninput = e => { conf.k = +e.target.value; placePad(); }; $('l-clear').oninput = e => { conf.o = +e.target.value; placePad(); };
  for (const b of document.querySelectorAll('[data-hand]')) b.onclick = () => { conf.flip = +b.dataset.hand; show(); }; $('l-reset').onclick = () => { conf = fresh(); show(); };
  const editing = () => document.body.dataset.state === 'layout';
  for (const n of names) btn(n).addEventListener('pointerdown', e => { if (!editing() || hold) return; const s = spots[n]; hold = { n, id: e.pointerId, dx: s.x - e.clientX, dy: s.y - e.clientY }; btn(n).setPointerCapture(e.pointerId); btn(n).classList.add('held'); });
  addEventListener('pointermove', e => {
    if (hold?.id !== e.pointerId) return; const { n } = hold, s = spots[n], R = room(); let [x, y] = fit(e.clientX + hold.dx, e.clientY + hold.dy, s.r, R);
    for (let i = 0; i < 3; i++) { const o = spots[clash(n, x, y)]; if (!o) break; const d = Math.hypot(x - o.x, y - o.y) || 1, g = (o.r + s.r) / d; [x, y] = fit(o.x + (x - o.x) * g, o.y + (y - o.y) * g, s.r, R); } // slides round its neighbours
    if (!clash(n, x, y)) { s.x = x; s.y = y; put(n); }
  });
  const drop = e => {
    if (hold?.id !== e.pointerId) return; btn(hold.n).classList.remove('held'); hold = null; const R = room(), q = scale(R);
    for (const n of names) { const s = spots[n]; conf.at[n] = [((conf.flip ? s.x - R.l : R.w - R.r - s.x) - s.r) / q, (R.h - s.y - s.r) / q]; }
  };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop); addEventListener('resize', placePad); show(); return { save: keep };
}
