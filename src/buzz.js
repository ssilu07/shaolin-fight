// A tap in the hand for a blow. Phones only; does nothing where there is no motor.
export const buzz = { on: true };
let until = 0, last = 0;
/** ms of buzz. A weaker tap never cuts a stronger one short, and taps never run together into a hum. */
export function tap(ms) {
  if (!buzz.on || !navigator.vibrate || !matchMedia('(pointer: coarse)').matches) return; const now = performance.now(); if (now < until || (now - last < 90 && ms < 35)) return;
  last = now; until = now + ms; try { navigator.vibrate(Math.round(ms)); } catch { /* not allowed yet */ }
}
