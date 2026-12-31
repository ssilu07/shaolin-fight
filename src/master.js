// The First Monk: he fights with the player's own body, staff and moves, and guards against anything that is not well timed.
import { M, N, play as clip, gait, stepLength, track, mix, nudge } from './fighter.js';
import { film, ready, wheel } from './film.js';
import { clamp, lerp } from './art.js';
import { play } from './audio.js';

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), turn = (a, b, k) => a + wrap(b - a) * Math.min(1, k), rnd = (a, b) => a + Math.random() * (b - a), buf = new Float32Array(N);
export const MASTERLY = { walk: 1, mwait: 1, mstrike: 1, mroll: 1, mblock: 1, mopen: 1, mchi: 1, mbow: 1 };
const STRINGS = [['s1', 's2', 's4'], ['s1', 's2b', 's3'], ['sweep', 'lift'], ['pole', 'crown'], ['s3', 's1', 'sweep', 's4']];
/** What he does this frame; gives back the pose. T is the player as a target, MOVES the shared table of blows. */
export function master(g, f, dt, { d, face, dx, dz, MOVES }) {
  const P = g.pl, fr = k => { const e = Math.exp(-k * dt); f.v.x *= e; f.v.z *= e; }, fast = f.hp < f.max * 0.5; f.spin = 0; f.tuck = 0;
  switch (f.state) {
    case 'walk': {
      f.yaw = turn(f.yaw, face, dt * 7); let ax = dx, az = dz; const l = Math.hypot(ax, az) || 1; ax /= l; az /= l; const s = f.orbit > 0 ? 1 : -1, in_ = d > 3.6 ? 1 : d < 2.4 ? -0.7 : 0, side = d < 5 ? 0.75 * s : 0, sp = d > 5 ? 4.6 : 2.2, vx = (ax * in_ - az * side) * sp, vz = (az * in_ + ax * side) * sp, k = Math.min(1, dt * 7); f.v.x = lerp(f.v.x, vx, k); f.v.z = lerp(f.v.z, vz, k); if (Math.random() < dt * 0.5) f.orbit *= -1;
      const v = Math.hypot(f.v.x, f.v.z), back = Math.sin(f.yaw) * f.v.x + Math.cos(f.yaw) * f.v.z < -0.1; if (g.cut || g.ended || P.state === 'dead') { fr(9); return ready(g.clock); }
      if (P.state === 'attack' && P.t < 0.06 && d < 3 && f.cool < 1.2 && Math.random() < (fast ? 0.34 : 0.22)) { f.away = s; f.go('mroll', 0.1); play('dodge'); return ready(g.clock); }
      if (f.cool <= 0 && d < 4.4) { f.chain = fast && Math.random() < 0.3 && f.chiT <= 0 ? null : STRINGS[(Math.random() * STRINGS.length) | 0]; f.n = 0; f.go('mwait', 0.12); f.warn = f.chain ? 0.5 : 0.95; if (!f.chain) { f.chiT = 9; play('chi'); } }
      f.chiT = (f.chiT ?? 6) - dt; if (v < 0.35) return ready(g.clock); f.phase += (back ? -1 : 1) * v / stepLength('walk', 'run', clamp((v - 2.3) / 1.7, 0, 1)) * dt; return gait('walk', 'run', clamp((v - 2.3) / 1.7, 0, 1), f.phase);
    }
    case 'mwait': fr(9); f.yaw = turn(f.yaw, face, dt * 9); if (f.t > (f.chain ? (fast ? 0.42 : 0.52) : 0.95)) { if (f.chain) begin(g, f, d); else { f.go('mchi', 0.1); f.pulse = 0; } } return f.chain ? ready(g.clock) : M.burst;
    case 'mstrike': {
      const m = f.move, q = m.film ? 0 : track(m.at, f.t); if (m.turn) { const k = clamp((f.t - m.turn[0]) / (m.turn[1] - m.turn[0]), 0, 1); f.spin = k >= 1 ? 0 : Math.PI * 2 * k * k * (3 - 2 * k); } if (f.t > m.hit) fr(14);
      if (!f.did && f.t >= m.hit) { f.did = true; const a = Math.abs(wrap(face - f.yaw)); if (d < Math.min(m.range, 2.9) && a < Math.max(0.9, m.arc / 2) && !(m.trip && P.air)) { const at = g.hurt(m.dmg * 0.62 * (f.dmg / 10), f.p, { kb: m.fling ? 8 : 3, by: f }); if (f.state !== 'mstrike') return film('lock', 0); if (at) { g.say(m.hitSfx || 'hit', P.p); if (!m.fling && P.inv > 0.3) P.inv = 0.3; } else if (P.state === 'dodge') f.missed = true; } if (m.slam) { play('slam'); g.shake(0.3); g.fx.dust(f.p.x + Math.sin(f.yaw) * 1.6, f.p.y, f.p.z + Math.cos(f.yaw) * 1.6, 9); } }
      if (f.t >= m.next && f.did) { if (++f.n < f.chain.length) begin(g, f, d); else if (f.t > m.end) { f.stunT = f.missed ? 1.9 : fast ? 0.75 : 1.0; if (f.missed) { g.ui.pop('Opening'); g.mission?.crash?.(g, f); } f.missed = false; f.go('mopen', 0.2); } } return m.film ? film(m.film, f.t) : clip(m.clip, q);
    }
    case 'mopen': fr(9); if (f.stunT <= 0) { f.cool = rnd(0.7, 1.5) * (fast ? 0.7 : 1); f.go('walk', 0.25); } { const p = buf; mix(ready(g.clock), clip('flinch', 14), 0.55, p); return nudge(p, 'ch', 0.2 + Math.sin(f.t * 7) * 0.03, 0, 0); }
    case 'mblock': fr(10); f.yaw = turn(f.yaw, face, dt * 9); if (f.t > 0.26) { if (Math.random() < 0.4 && d < 3) { f.chain = STRINGS[2 + ((Math.random() * 2) | 0)]; f.n = 0; f.warn = 0.4; f.go('mwait', 0.12); } else f.go('walk', 0.15); } return film('lock', 0);
    case 'mroll': { const a = face + Math.PI + f.away * 0.9; f.v.x = Math.sin(a) * 7.5; f.v.z = Math.cos(a) * 7.5; f.tuck = Math.min(1, f.t / 0.42) * -Math.PI * 2; if (f.t > 0.44) { f.tuck = 0; f.cool = Math.min(f.cool, 0.5); f.go('walk', 0.12); } return M.tuck; }
    case 'mchi': { f.spin = f.t * 9.7; const k = 3.1; f.v.x = Math.sin(face) * k; f.v.z = Math.cos(face) * k; if ((f.pulse -= dt) <= 0) { f.pulse = 0.24; g.say('twirl', f.p); g.fx.ring(f.p.x, f.p.y + 0.8, f.p.z, 2.8, 0.35, '#9fc4ff'); if (d < 2.7) g.hurt(9, f.p, { kb: 9 }); } if (f.t > 1.7) { f.stunT = 2.2; f.go('mopen', 0.2); } return wheel(f.t * 21, buf); }
  }
  fr(9); return ready(g.clock);
}
function begin(g, f, d) { const m = g.moves[f.chain[f.n]]; f.move = m; f.yaw = Math.atan2(g.pl.p.x - f.p.x, g.pl.p.z - f.p.z); const sp = clamp((d - 1.5) / m.hit, -1, 11); f.v.x = Math.sin(f.yaw) * sp; f.v.z = Math.cos(f.yaw) * sp; g.say(m.sfx, f.p); if (m.cry || f.n === f.chain.length - 1) g.say('kiai', f.p, { rate: 0.86, delay: 0.06 }); f.go('mstrike', 0.085); }
/** Struck: does the blow get through? Only while he is open, or when several arrive faster than he can turn them. */
export function guarded(g, f, o) { if (f.stunT > 0 || f.state === 'mchi' || f.state === 'mopen') return false; if (f.state === 'mroll') return true; f.took = (f.took || 0) + 1; if (f.took % (f.state === 'mstrike' ? 2 : 4) === 0 || o.big) return false; g.say('wood', f.p, { gain: 1.2 }); g.say('hit', f.p, { gain: 0.5 }); g.fx.hit(f.p.x, f.p.y + 1.25, f.p.z, 0.7); if (f.state === 'walk' || f.state === 'mwait') f.go('mblock', 0.06); return true; }
