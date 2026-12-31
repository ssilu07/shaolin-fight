// The last one standing: one great blow, seen slowly and from the side.
import { clamp, lerp } from './art.js';
import { lensHits } from './places.js';
import { play } from './audio.js';

const KINDS = { walker: 1, leaper: 1, brute: 1, shield: 1, archer: 1 }, OPEN = { walk: 1, wind: 1, claw: 1, stun: 1, hurt: 1, aim: 1, reach: 1 }, BLOWS = { attack: ['lift', 'crown', 's4', 's3'], kick: ['pole', 'spin'] };

/** Called when he strikes. Takes over the blow if it is the one that ends the fight. */
export function finisher(g, want, mx, mz, MOVES) {
  const P = g.pl, m = g.mission; if (g.fin || g.queue.length || g.alive !== 1 || g.sneak || g.kills - g.finished < 3 || m?.lesson || m?.h?.fell) return false;
  const dir = Math.hypot(mx, mz) > 0.3, f = g.target(2.9, dir ? mx : Math.sin(P.yaw), dir ? mz : Math.cos(P.yaw)); if (!f || !KINDS[f.kind] || !OPEN[f.state] || f.lit || Math.abs(f.p.y - P.p.y) > 0.8 || f.hp > Math.max(24, f.max * 0.55)) return false;
  const L = BLOWS[want], name = L[(Math.random() * L.length) | 0], dx = f.p.x - P.p.x, dz = f.p.z - P.p.z, a = Math.atan2(dx, dz), M = MOVES[name];
  f.go('stun', 0.12); f.stunT = 3; f.warn = 0; f.shield = 0; f.v.set(0, 0, 0); f.yaw = a + Math.PI; g.attack(name, dx, dz); P.move = { ...M, dmg: 9999, big: true, fling: true, kb: Math.max(M.kb, 8), up: M.up === 5.2 ? 5.2 : Math.max(M.up || 0, 5.4), range: M.range + 0.9, arc: 3.4, hitSfx: 'heavy' }; P.cry = 'kiaiBig'; P.inv = 2.5; P.riposte = 0;
  g.finished = g.kills + 1; g.fin = watch(g, f, 3.2); return true;
}
/** Set the camera beside the two of them, on whichever side has room. */
export function watch(g, f, dist, hold = 1.25) {
  const P = g.pl, yaw = Math.atan2(f.p.x - P.p.x, f.p.z - P.p.z), y = P.p.y + 1.2, x = (P.p.x + f.p.x) / 2, z = (P.p.z + f.p.z) / 2, clear = s => { const a = yaw + s * 1.3; let L = 0.5; while (L < dist && !lensHits(x - Math.sin(a) * L, y, z - Math.cos(a) * L)) L += 0.2; return L; };
  const l = clear(1), r = clear(-1), near = Math.sin(g.cam.yaw - yaw) >= 0 ? 1 : -1, side = Math.abs(l - r) < 0.3 ? near : l > r ? 1 : -1; if (g.camera.aspect < 1) dist *= 1.35; return g.shot = { f, yaw, side, dist, hold, t: 0, k: 0, hit: false, on: Math.max(l, r) > 1.7 };
}
/** Real time, once a frame, before anything moves. */
export function tend(g, real) {
  const s = g.shot; if (!s) return; s.t += real; const P = g.pl;
  if (g.fin) { if (s.hit || P.t > P.move.hit - 0.17) g.slow = Math.max(g.slow, 0.05); if (!s.hit && P.did) { s.hit = true; s.t = 0; if (!s.f.alive) { g.stop = 0.13; play('final'); g.shake(0.5); g.score += 150; g.ui.pop('Final blow'); g.ui.count('final'); g.ui.hud(g); } else s.t = 9; } if (g.ended || (s.hit ? s.t > s.hold : s.t > 2.4) || (P.state !== 'attack' && P.state !== 'kick' && !s.hit)) { g.fin = null; s.over = true; P.inv = Math.min(P.inv, 0.4); } }
  else if (s.t > s.hold) s.over = true;
  s.k = clamp(s.k + (s.over ? -real / 0.55 : real / 0.32), 0, 1); if (s.over && !s.k) g.shot = null;
}
/** Lean the finished camera over towards the shot. */
export function frame(g) {
  const s = g.shot; if (!s?.on || !s.k) return; const P = g.pl.p, f = s.f.p, c = g.camera, t = g.cam.look, e = s.k * s.k * (3 - 2 * s.k), d = Math.hypot(f.x - P.x, f.z - P.z), h = Math.min(0.5, 1.5 / (d || 1)), x = lerp(P.x, f.x, h), z = lerp(P.z, f.z, h), y = P.y + 1.05 + clamp((f.y - P.y) * 0.3, 0, 0.7);
  const a = s.yaw + s.side * (1.3 - 0.1 * s.t), p = 0.1, want = s.dist + clamp(d - 2, 0, 2) * 0.5, X = -Math.sin(a) * Math.cos(p), Y = Math.sin(p), Z = -Math.cos(a) * Math.cos(p); let L = 0.6; while (L < want && !lensHits(x + X * (L + 0.25), y + Y * (L + 0.25), z + Z * (L + 0.25))) L += 0.1; s.len = s.len === undefined || L < s.len ? L : lerp(s.len, L, 0.1);
  c.position.set(lerp(c.position.x, x + X * s.len, e), lerp(c.position.y, y + Y * s.len, e), lerp(c.position.z, z + Z * s.len, e)); c.lookAt(lerp(t.x, x, e), lerp(t.y + 0.12, y, e), lerp(t.z, z, e));
}
