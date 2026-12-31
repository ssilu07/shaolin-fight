// Body poses: recorded clips, the few still written by hand, and the maths that mixes them.
import { clamp } from './art.js';

// One pose is a flat list: places in metres, turns as quaternions, all in the model's own space (hands and elbows in the chest's).
export const SLOT = { hip: 0, hr: 3, ch: 7, hd: 11, hL: 15, hR: 18, fL: 21, tL: 24, fR: 28, tR: 31, kL: 35, kR: 38, eL: 41, eR: 44, st: 47, ax: 50, g: 53, off: 55, so: 57 };
export const N = 58; const TURNS = [3, 7, 11, 24, 31], S = SLOT, SIGN = [1, 1, 1, 1, 1], TURN_OF = Array.from({ length: N }, (_, i) => TURNS.findIndex(q => i >= q && i < q + 4));
const REST = { hip: [0, 0.93, 0], hr: [0, 0, 0], ch: [0, 0, 0], hd: [0, 0, 0], hL: [0.27, -0.18, 0.08], hR: [-0.27, -0.18, 0.08], fL: [0.13, 0.08, 0, 0], fR: [-0.13, 0.08, 0, 0], st: [0, 1.05, 0.3, 0, 0], g: [-0.25, 0.25], off: [0, 0], so: [0] };
const quat = (x, y, z) => { const a = Math.cos(x / 2), b = Math.cos(y / 2), c = Math.cos(z / 2), d = Math.sin(x / 2), e = Math.sin(y / 2), f = Math.sin(z / 2); return [d * b * c + a * e * f, a * e * c - d * b * f, a * b * f - d * e * c, a * b * c + d * e * f]; }; // YXZ
/** Write a pose by hand: turns as pitch, yaw, roll; feet as x, y, z, pitch; staff as centre, yaw, pitch. */
export function pose(o) {
  const v = { ...REST, ...o }, p = new Float32Array(N), y = v.hr[1]; for (const k of ['hip', 'hL', 'hR', 'g', 'off', 'so']) p.set(v[k], S[k]); for (const k of ['hr', 'ch', 'hd']) p.set(quat(...v[k]), S[k]);
  for (const [L, s] of [['L', 1], ['R', -1]]) { const f = v['f' + L], c = Math.cos(y * 0.6), n = Math.sin(y * 0.6); p.set(f.slice(0, 3), S['f' + L]); p.set(quat(f[3], 0.25 * s + y * 0.4, 0), S['t' + L]); p.set([0.28 * s * c + n, 0.12, c - 0.28 * s * n], S['k' + L]); p.set([-0.5 * s, 0.65, 0.55], S['e' + L]); }
  const [x, h, z, a, b] = v.st; p.set([x, h, z], S.st); p.set([Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)], S.ax); return p;
}
/** Blend two poses. Turns take the short way round; the staff swings instead of shrinking. */
export function mix(a, b, k, out) {
  const dx = clamp(a[50] * b[50] + a[51] * b[51] + a[52] * b[52], -1, 1); const th = Math.acos(dx), sn = Math.sin(th), slow = sn > 0.02, ka = slow ? Math.sin((1 - k) * th) / sn : 1 - k, kb = slow ? Math.sin(k * th) / sn : k, bend = dx < -0.9 ? Math.sin(k * Math.PI) * (-dx - 0.9) * (slow ? 3 : 10) : 0;
  const x = a[50] * ka + b[50] * kb, y = a[51] * ka + b[51] * kb, z = a[52] * ka + b[52] * kb + bend, l = Math.hypot(x, y, z) || 1;
  for (let t = 0; t < 5; t++) { const q = TURNS[t]; SIGN[t] = a[q] * b[q] + a[q + 1] * b[q + 1] + a[q + 2] * b[q + 2] + a[q + 3] * b[q + 3] < 0 ? -1 : 1; }
  for (let i = 0; i < N; i++) { const t = TURN_OF[i]; out[i] = t < 0 ? a[i] + (b[i] - a[i]) * k : a[i] * (1 - k) + b[i] * SIGN[t] * k; }
  for (let t = 0; t < 5; t++) { const q = TURNS[t], m = 1 / (Math.sqrt(out[q] ** 2 + out[q + 1] ** 2 + out[q + 2] ** 2 + out[q + 3] ** 2) || 1); for (let i = 0; i < 4; i++) out[q + i] *= m; }
  out[50] = x / l; out[51] = y / l; out[52] = z / l; return out;
}
/** Turn one part of a pose further, about the model's axes: pitch, yaw, roll. */
export function nudge(p, part, x, y, z) { const q = S[part], [a, b, c, d] = quat(x, y, z), e = p[q], f = p[q + 1], g = p[q + 2], h = p[q + 3]; p[q] = d * e + a * h + b * g - c * f; p[q + 1] = d * f - a * g + b * h + c * e; p[q + 2] = d * g + a * f - b * e + c * h; p[q + 3] = d * h - a * e - b * f - c * g; return p; }
/** Left for right. */
export function mirror(p, out) {
  const v = (from, to) => { out[to] = -p[from]; out[to + 1] = p[from + 1]; out[to + 2] = p[from + 2]; }, q = (from, to) => { out[to] = p[from]; out[to + 1] = -p[from + 1]; out[to + 2] = -p[from + 2]; out[to + 3] = p[from + 3]; };
  v(0, 0); v(47, 47); v(50, 50); q(3, 3); q(7, 7); q(11, 11); for (const k of 'hfke') { v(S[k + 'L'], S[k + 'R']); v(S[k + 'R'], S[k + 'L']); } q(24, 31); q(31, 24); for (let i = 53; i < N; i++) out[i] = p[i]; return out;
}

// ---------- recorded motion ----------
export const CLIP = {};
export function readMotion(buf) { const n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), d = new Int16Array(buf, 4 + n); if (h.N !== N) throw Error('motion.bin is from another version'); for (const k in h.clips) { const c = CLIP[k] = h.clips[k]; c.data = Array.from({ length: c.n }, (_, f) => Float32Array.from(d.subarray((c.at + f) * N, (c.at + f + 1) * N), v => v / 8000)); } }
const A = new Float32Array(N), B = new Float32Array(N), C = new Float32Array(N);
/** Pose of a clip at a frame (30 a second, fractions blend). Cycles take a phase of 0..1 instead. */
export function play(name, f, flip = false, out = A) {
  const c = CLIP[name], n = c.n; if (c.cycle) f = (f - Math.floor(f)) * n; else if (c.loop) { f %= 2 * n - 2; if (f > n - 1) f = 2 * n - 2 - f; } else f = clamp(f, 0, n - 1);
  const i = Math.floor(f), j = c.cycle ? (i + 1) % n : Math.min(i + 1, n - 1); if (!flip) return mix(c.data[i], c.data[j], f - i, out); mix(c.data[i], c.data[j], f - i, C); return mirror(C, out);
}
/** Walk that opens into a run. Returns the pose; advance the phase with stepLength(). */
export const gait = (slow, fast, w, phase, flip) => { if (w <= 0) return play(slow, phase, flip); if (w >= 1) return play(fast, phase, flip); play(fast, phase, flip, B); play(slow, phase, flip, A); return mix(A, B, w, A); };
export const stepLength = (slow, fast, w) => CLIP[slow].stride + (CLIP[fast].stride - CLIP[slow].stride) * clamp(w, 0, 1);
/** Read y at x from [[x, y], ...]: maps game time to clip frames. */
export function track(keys, t) { let i = 0; while (i < keys.length - 2 && t >= keys[i + 1][0]) i++; const [a, u] = keys[i], [b, v] = keys[i + 1]; return u + (v - u) * clamp((t - a) / (b - a), 0, 1); }

/**
 * The monk's own walk, built from footfalls so a planted foot never slides: heel down, sole flat, roll off the toes, long swing.
 * Tall hips that ride over the standing leg, shoulders against hips, a loose left arm, the staff carried low in the right.
 * Same phase as the recorded walk and run (left heel lands at 0), so it opens into the run. Left and right are half a turn apart.
 */
function stroll(n = 48) {
  const TAU = Math.PI * 2, STRIDE = 1.5, LAND = 0.37, FLAT = 0.1, RISE = 0.33, OFF = 0.61, TOE = 0.14, HEEL = -0.05, SOLE = 0.1, ease = k => k * k * (3 - 2 * k), data = [];
  // an ankle turned by `a` (toes down is positive) about a point of the sole that stays on the floor
  const about = (z, at, up, a) => [z + at - at * Math.cos(a) + (SOLE - up) * Math.sin(a), up + at * Math.sin(a) + (SOLE - up) * Math.cos(a) - 0.02];
  const planted = u => { const z = LAND - STRIDE * u; if (u < FLAT) { const a = -0.36 * (1 - ease(u / FLAT)); return [...about(z, HEEL, 0, a), a]; } if (u < RISE) return [z, SOLE - 0.02, 0]; const a = 1.0 * ((u - RISE) / (OFF - RISE)) ** 1.6; return [...about(z, TOE, 0.03, a), a]; };
  const foot = u => {
    u -= Math.floor(u); if (u < OFF) return planted(u); const T = 1 - OFF, k = (u - OFF) / T, e = 0.004, a = planted(OFF - e), b = planted(OFF - 1e-6), c = planted(0), d = planted(e), h = i => { const k2 = k * k, k3 = k2 * k, va = (b[i] - a[i]) / e * T, vb = (d[i] - c[i]) / e * T; return (2 * k3 - 3 * k2 + 1) * b[i] + (k3 - 2 * k2 + k) * va + (3 * k2 - 2 * k3) * c[i] + (k3 - k2) * vb; };
    return [h(0), Math.max(0.085, b[1] + (c[1] - b[1]) * ease(k) + 0.085 * Math.sin(Math.PI * k ** 0.62) ** 2), b[2] + (c[2] - b[2]) * ease(Math.min(1, k * 1.45))];
  };
  for (let i = 0; i < n; i++) {
    const f = i / n, c = Math.cos(TAU * f), s = Math.sin(TAU * f), late = Math.cos(TAU * (f - 0.04)), y = 0.876 - 0.02 * Math.cos(2 * TAU * (f - 0.03)), aL = 0.05 - 0.40 * late, aR = 0.02 + 0.24 * late, L = foot(f), R = foot(f + 0.5);
    const p = pose({ hip: [0.026 * s, y, 0], hr: [0.03, -0.15 * c, 0.05 * s], ch: [0.055 + 0.012 * Math.cos(2 * TAU * f), 0.13 * late, -0.028 * s], hd: [0.02, 0.02 * late, 0], off: [1, 0], so: [0.1], g: [0, 0.3],
      hL: [0.285 - 0.05 * Math.max(0, aL), 0.355 - (0.535 - 0.07 * Math.max(0, aL)) * Math.cos(aL), -0.05 + 0.53 * Math.sin(aL)], hR: [-0.28, -0.15, 0.4 * Math.sin(aR)],
      st: [-0.29 - 0.01 * s, y - 0.095 + 0.5 * (1 - Math.cos(aR)), 0.02 + 0.5 * Math.sin(aR), 0.1 + 0.02 * c, 0.2 - 0.05 * late] });
    for (const [k, F, x] of [['L', L, 1], ['R', R, -1]]) { p.set([x * 0.085, F[1], F[0]], S['f' + k]); p.set(quat(F[2], x * 0.12, 0), S['t' + k]); p.set([x * 0.12 - 0.04 * c, 0.1, 0.99], S['k' + k]); p.set([-0.28 * x, 0.14, 0.95], S['e' + k]); }
    data.push(p);
  }
  return { n, cycle: 1, stride: STRIDE, data };
}
CLIP.stroll = stroll();

const P = pose, Z = o => pose({ off: [1, 1], ...o });
const stance = { fL: [0.2, 0.08, 0.3, 0], fR: [-0.24, 0.08, -0.34, 0] };

export const M = { // the monk
  idle: P({ ...stance, hip: [0, 0.8, -0.02], hr: [0.05, -0.35, 0], ch: [0.12, -0.5, 0], hd: [0.02, 0.02, 0], st: [0.0, 1.0, 0.34, 0.45, 0.22], g: [-0.32, 0.26] }),
  calm: P({ hip: [0, 0.93, 0], ch: [0, 0, 0], st: [-0.36, 1.12, 0.2, 0, 1.57], g: [0, 0.3], off: [1, 0], hL: [0.3, -0.16, 0.06], so: [0] }),
  tuck: P({ hip: [0, 0.62, 0], hr: [0.7, 0, 0], ch: [1.1, 0, 0], hd: [1.4, 0, 0], fL: [0.13, 0.34, 0.28, 0.4], fR: [-0.13, 0.32, 0.22, 0.4], st: [0, 0.72, 0.44, 1.57, 0], g: [-0.28, 0.28] }),
  held: P({ hip: [0, 0.84, 0], ch: [0.3, 0, 0.1], hd: [-0.15, 0, -0.1], st: [0, 0.98, 0.32, 1.45, -0.15], fL: [0.22, 0.08, 0.1, 0], fR: [-0.22, 0.08, -0.1, 0] }),
  s4a: P({ ...stance, hip: [0, 0.94, 0], hr: [-0.1, 0, 0], ch: [-0.35, 0, 0], hd: [0.15, 0, 0], st: [0, 1.72, 0.05, 0, 2.3], g: [-0.2, 0.12], so: [0.4], fL: [0.18, 0.16, 0.2, 0.3], fR: [-0.2, 0.1, -0.2, 0.3] }),
  s4b: P({ hip: [0, 0.62, 0.22], fL: [0.22, 0.08, 0.56, 0], fR: [-0.24, 0.08, -0.4, 0.3], hr: [0.3, 0, 0], ch: [0.72, 0, 0], hd: [-0.45, 0, 0], st: [0, 0.8, 0.66, 0, -0.4], g: [-0.24, 0.14], so: [0.55] }),
  spin: P({ hip: [0, 0.74, 0], fL: [0.3, 0.08, 0.16, 0], fR: [-0.3, 0.08, -0.16, 0], ch: [0.15, 0.3, 0], st: [0.12, 1.14, 0.4, 0.75, 0], g: [-0.24, 0.2], so: [0.55] }),
  burst: P({ hip: [0, 0.9, 0], ch: [-0.3, 0, 0], hd: [-0.3, 0, 0], fL: [0.32, 0.08, 0.05, 0], fR: [-0.32, 0.08, -0.05, 0], st: [0, 1.62, 0.26, 1.57, 0], g: [-0.36, 0.36] }),
};
export const D = { // the dead
  slam: Z({ hip: [0, 0.90, -0.02], hr: [0.10, 0, 0], ch: [-0.16, 0, 0], hd: [-0.25, 0.1, 0.05], hL: [0.56, 0.02, -0.06], hR: [-0.58, 0.10, -0.06], fL: [0.17, 0.16, 0.10, 0.4], fR: [-0.15, 0.10, 0.20, 0.3] }), // flat against a wall
  sag: Z({ hip: [0, 0.52, 0.02], hr: [-0.10, 0, 0], ch: [0.14, 0.05, 0.05], hd: [0.45, 0.15, 0.15], hL: [0.40, -0.30, 0.06], hR: [-0.42, -0.26, 0.06], fL: [0.20, 0.08, 0.42, 0], fR: [-0.16, 0.08, 0.34, 0] }),
  sit: Z({ hip: [0, 0.13, 0.05], hr: [-0.22, 0, 0.04], ch: [0.30, 0.08, 0.10], hd: [0.62, 0.2, 0.22], hL: [0.36, -0.40, 0.16], hR: [-0.38, -0.40, 0.10], fL: [0.24, 0.09, 0.84, -0.9], fR: [-0.20, 0.09, 0.62, -0.3] }), // slumped at the foot of it
  nock: Z({ hip: [0, 0.88, 0], hr: [0, -0.35, 0], ch: [0.12, -0.45, 0], hd: [0, 0.4, 0.08], hL: [0.10, 0.10, 0.44], hR: [-0.02, 0.08, 0.34], fL: [0.15, 0.08, 0.2, 0], fR: [-0.17, 0.08, -0.2, 0] }), // the archer, and with the string drawn
  draw: Z({ hip: [0, 0.87, -0.03], hr: [0, -0.5, 0], ch: [0.04, -0.62, 0], hd: [0, 0.6, 0.08], hL: [0.30, 0.16, 0.52], hR: [-0.14, 0.14, 0.12], fL: [0.17, 0.08, 0.26, 0], fR: [-0.19, 0.08, -0.26, 0] }),
  idle: Z({ hip: [0, 0.86, 0], ch: [0.48, 0.1, 0.06], hd: [0.1, 0.1, 0.22], hL: [0.28, 0.02, 0.32], hR: [-0.28, -0.05, 0.26], fL: [0.15, 0.08, 0.12, 0], fR: [-0.15, 0.08, -0.12, 0] }),
  grab: Z({ hip: [0, 0.88, 0.05], ch: [0.35, 0, 0], hd: [0.1, 0.35, 0.3], hL: [-0.12, 0.2, 0.52], hR: [0.1, 0.13, 0.54], fL: [0.17, 0.08, 0.1, 0], fR: [-0.17, 0.08, -0.15, 0] }),
  press: Z({ hip: [0, 0.78, 0.0], hr: [0.25, 0, 0], ch: [0.55, 0, 0], hd: [0.12, 0, 0.08], hL: [0.05, 0.2, 0.5], hR: [-0.07, -0.02, 0.5], fL: [0.2, 0.08, 0.18, 0], fR: [-0.2, 0.08, -0.5, 0.35] }),
  perch: Z({ hip: [0, 0.5, 0], hr: [0.4, 0, 0], ch: [0.75, 0, 0], hd: [-0.6, 0, 0.1], hL: [0.24, -0.28, 0.42], hR: [-0.24, -0.28, 0.42], fL: [0.22, 0.08, 0.02, 0], fR: [-0.22, 0.08, 0.02, 0] }),
};
