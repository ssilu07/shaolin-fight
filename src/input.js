// Keyboard, mouse and touch, all reduced to one small state object.
export const input = { x: 0, y: 0, lookX: 0, lookY: 0, sens: 1, touch: false, flip: false, active: false, press: {}, take(k) { const v = this.press[k]; this.press[k] = false; return v; }, clear() { this.press = {}; keys.clear(); this.x = this.y = 0; stick = look = drag = null; place(0, 0, 0, 0, false); } };
const keys = new Set(); let stick = null, look = null, drag = null;
const MAP = { KeyJ: 'attack', KeyK: 'kick', KeyF: 'kick', Space: 'jump', ShiftLeft: 'dodge', ShiftRight: 'dodge', KeyL: 'dodge', KeyQ: 'guard', KeyU: 'guard', KeyE: 'chi', KeyI: 'chi' };

export function bindInput(canvas, onPause) {
  addEventListener('keydown', e => {
    if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) onPause(); return; }
    if (!input.active) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    keys.add(e.code); if (MAP[e.code] && !e.repeat) input.press[MAP[e.code]] = true; move();
  });
  addEventListener('keyup', e => { keys.delete(e.code); move(); }); addEventListener('blur', () => input.clear());
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => {
    if (!input.active) return;
    if (e.pointerType === 'mouse') { if (document.pointerLockElement !== canvas) { try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* the pane may refuse; dragging still works */ } drag = e.pointerId; } input.press[e.button === 2 ? 'kick' : 'attack'] = true; return; }
    input.touch = true; document.body.classList.add('touch'); canvas.setPointerCapture(e.pointerId);
    if ((input.flip ? innerWidth - e.clientX : e.clientX) < innerWidth * 0.42 && !stick) { stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; place(e.clientX, e.clientY, 0, 0, true); } else look = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') { if (input.active && (document.pointerLockElement === canvas || drag !== null)) { input.lookX += e.movementX * 0.0026 * input.sens; input.lookY += e.movementY * 0.0022 * input.sens; } return; }
    if (stick?.id === e.pointerId) { let dx = e.clientX - stick.x, dy = e.clientY - stick.y; const d = Math.hypot(dx, dy), R = 52; if (d > R) { dx *= R / d; dy *= R / d; } const m = Math.min(1, d / R); input.x = m < 0.15 ? 0 : dx / R; input.y = m < 0.15 ? 0 : -dy / R; place(stick.x, stick.y, dx, dy, true); }
    if (look?.id === e.pointerId) { input.lookX += (e.clientX - look.x) * 0.0062 * input.sens; input.lookY += (e.clientY - look.y) * 0.0045 * input.sens; look.x = e.clientX; look.y = e.clientY; }
  });
  const up = e => { if (e.pointerType === 'mouse') drag = null; if (stick?.id === e.pointerId) { stick = null; input.x = input.y = 0; place(0, 0, 0, 0, false); } if (look?.id === e.pointerId) look = null; };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  for (const b of document.querySelectorAll('[data-act]')) b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (input.active) { input.press[b.dataset.act] = true; b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 110); } });
  // A quick drag must not count as a page swipe, or the browser swallows the next tap for a second (Pause, right after turning the view).
  for (const e of [canvas, ...document.querySelectorAll('[data-act]')]) e.addEventListener('touchstart', t => t.preventDefault(), { passive: false });
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && input.active && !input.touch) onPause('lock'); });
}
function move() { const k = (...c) => c.some(v => keys.has(v)); input.x = (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0); input.y = (k('KeyW', 'ArrowUp') ? 1 : 0) - (k('KeyS', 'ArrowDown') ? 1 : 0); const l = Math.hypot(input.x, input.y); if (l > 1) { input.x /= l; input.y /= l; } }
function place(x, y, dx, dy, on) { const s = document.getElementById('stick'); s.classList.toggle('on', on); if (on) { s.style.left = x + 'px'; s.style.top = y + 'px'; } s.firstElementChild.style.transform = `translate(${dx}px,${dy}px)`; }
