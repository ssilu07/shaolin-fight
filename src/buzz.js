// What the hand feels. In the app each beat has its own strength (Feel.java); a browser knows only on and off, so there a weak beat is a short one.
import { Capacitor, registerPlugin } from '@capacitor/core';
/** power 0..1: the player's choice. */
export const buzz = { on: true, power: 1 };
const native = Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('Feel') ? registerPlugin('Feel') : null, coarse = matchMedia('(pointer: coarse)');
export const can = () => !!native || (!!navigator.vibrate && coarse.matches);
/** Beats, each [ms, strength 0..1, ms of rest after it]. */
const FEELS = {
  tick: [[9, 0.35]], coin: [[10, 0.4, 45], [10, 0.5, 45], [14, 0.7]], star: [[24, 0.75]], good: [[14, 0.45, 60], [24, 0.75]],
  hit: [[20, 0.7]], many: [[28, 0.9]], fling: [[34, 0.95]], kill: [[22, 0.8, 26], [14, 0.4]], lift: [[14, 0.45]], mash: [[18, 0.75]],
  hurt: [[60, 1, 30], [36, 0.55]], guard: [[24, 0.7]], parry: [[20, 1, 36], [46, 0.65]], dodge: [[12, 0.55, 34], [16, 0.75]],
  slam: [[70, 1], [60, 0.45], [50, 0.2]], final: [[90, 1], [90, 0.55], [110, 0.25]], chi: [[50, 0.2], [50, 0.45], [50, 0.7], [110, 1], [90, 0.35]],
  gong: [[60, 1], [110, 0.5], [140, 0.28], [180, 0.12]], roar: [[60, 0.35], [110, 0.7], [90, 0.5], [80, 0.25]], heart: [[26, 0.6, 130], [20, 0.35]],
  fallen: [[110, 1, 50], [90, 0.6, 70], [200, 0.25]], splash: [[30, 0.6], [70, 0.25]],
};
const long = L => L.reduce((s, b) => s + b[0] + (b[2] || 0), 0), force = L => L.reduce((s, b) => s + b[0] * b[1], 0);
let until = 0, last = -1e9, now_ = 0;
/** A name from the list, or ms with a strength. What is weaker never cuts off what is stronger, and light beats never run together into a hum. */
export function tap(what, strength = 0.6) {
  if (!buzz.on || !can()) return false; const L = typeof what === 'string' ? FEELS[what] : [[what, strength]]; if (!L) return false;
  const now = performance.now(), f = force(L); if (now < until ? f <= now_ : now - last < 90 && f < 22) return false;
  last = now; until = now + long(L); now_ = f;
  const p = buzz.power, k = native ? 1 : 0.5; // weaker setting: softer in the app, shorter in a browser
  try {
    if (native) native.play({ ms: L.flatMap(b => [Math.round(b[0]), b[2] || 0]), force: L.flatMap(b => [Math.max(1, Math.round(255 * Math.min(1, b[1] * p))), 0]) }).catch(() => {});
    else navigator.vibrate(L.flatMap(b => [Math.max(8, Math.round(b[0] * (k + (1 - k) * b[1]) * (0.4 + 0.6 * p))), b[2] || 0]).slice(0, -1));
  } catch { /* not allowed yet */ } return true;
}
/** Which sounds are also felt. Far or faint ones are only heard. */
const FELT = { slam: 'slam', gong: 'gong', roar: 'roar', chi: 'chi', hurt: 'hurt', fallen: 'fallen', splash: 'splash', stone: 'fling', heavy: 'fling', parry: 'parry', final: 'final', good: 'good', heart: 'heart', tick: 'tick', paid: 'coin' };
export function felt(name, o) { if (FELT[name] && (o?.far || 0) < 7 && (o?.gain ?? 1) >= 0.55) tap(FELT[name]); }
