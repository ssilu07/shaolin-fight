// Jars and logs in the monk's hand: lifting, carrying, throwing, and what they do where they land.
import * as THREE from 'three';
import { pose, mix } from './poses.js';
import { ground, camHits } from './places.js';
import { clamp } from './art.js';

const V = () => new THREE.Vector3(), H = V(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), O = {}, FALL = 14, buf = new Float32Array(58), SHOULDER = { jar: [0.4, 0.34, 0.06], log: [0.3, 0.4, 0.04] };
const STOOP = pose({ hip: [0, 0.62, -0.06], hr: [0.25, 0, 0], ch: [0.85, 0, 0], hd: [-0.35, 0, 0], fL: [0.2, 0.08, 0.26, 0], fR: [-0.22, 0.08, -0.26, 0.2], st: [-0.42, 0.9, 0.16, 0, 1.45], g: [0, 0.3], off: [1, 0], hL: [0.2, -0.34, 0.42] });
const BACK = pose({ hip: [0, 0.84, -0.1], hr: [0, 0.4, 0], ch: [-0.18, 0.65, 0], hd: [0.05, 0, 0], fL: [0.18, 0.08, -0.3, 0.2], fR: [-0.18, 0.08, 0.3, 0], st: [-0.42, 1.05, 0.2, 0, 1.45], g: [0, 0.3], off: [1, 0], hL: [0.36, 0.3, -0.08] });
const LEVEL = pose({ hr: [0, 0, 0], ch: [0, 0.05, -0.06], hd: [0, 0, -0.08] }).slice(3, 15);
const UPRIGHT = pose({ st: [-0.4, 1.1, 0.16, 0, 1.5], g: [0, 0.3], off: [1, 0], so: [0] }).slice(47); // staff in the right hand alone
const AWAY = pose({ hip: [0, 0.79, 0.14], hr: [0.08, -0.25, 0], ch: [0.38, -0.5, 0], hd: [-0.05, 0.1, 0], fL: [0.17, 0.08, 0.42, 0], fR: [-0.2, 0.08, -0.36, 0.4], st: [-0.44, 1.0, -0.02, 0.3, 1.3], g: [0, 0.3], off: [1, 0], hL: [0.06, 0.2, 0.54] });

/** What he could lift from where he stands, if nobody is upon him. */
export function within(g) {
  const P = g.pl, W = g.world.props; if (!W || P.load || P.air || P.state !== 'move' || g.mode === 'title' || g.ended || g.cut || g.mission?.lesson) return null;
  for (const f of g.foes) if (f.alive) { const d = f.p.distanceTo(P.p); if (d < 1.8 || (d < 4 && (f.warn > 0 || f.state === 'claw' || f.state === 'pounce'))) return null; }
  for (const k of g.knives) if (!k.done && !k.back && k.p.distanceTo(P.p) < 7) return null; return W.near(P.p);
}
export function lift(g, it) { const P = g.pl; P.yaw = Math.atan2(it.x - P.p.x, it.z - P.p.z); P.v.set(0, 0, 0); P.want = it; g.act('lift', 0.12); }
/** Let fly at whoever is in front of him, or at the nearest. */
export function heave(g, mx, mz) {
  const P = g.pl, dir = Math.hypot(mx, mz) > 0.3, a = dir ? Math.atan2(mx, mz) : P.yaw; let best = null, bs = 1e9; for (const f of g.foes) { if (!f.alive || f.state === 'dig' || f.state === 'smoke' || !f.rig.root.visible) continue; const dx = f.p.x - P.p.x, dz = f.p.z - P.p.z, d = Math.hypot(dx, dz), t = Math.atan2(dx, dz) - a, off = Math.abs(Math.atan2(Math.sin(t), Math.cos(t))); if (d > 13 || Math.abs(f.p.y - P.p.y) > 5) continue; const s = d * 0.4 + off * 3 + (off > 1.4 ? 9 : 0) + (f.state === 'down' ? 3 : 0); if (s < bs) { bs = s; best = f; } }
  P.mark = best; P.yaw = best ? Math.atan2(best.p.x - P.p.x, best.p.z - P.p.z) : a; P.v.multiplyScalar(0.3); g.act('throw', 0.08); g.mission?.noise?.(g, 'attack');
}
function release(g) {
  const P = g.pl, it = P.load, f = P.mark?.alive ? P.mark : null, sp = it.kind === 'jar' ? 14 : 13, fx = Math.sin(P.yaw), fz = Math.cos(P.yaw); P.load = null; it.p = it.mesh.position.clone(); if (it.kind === 'jar') it.p.y += 0.3 * it.k; it.t = 0; it.hits = []; it.spin = 0; it.yaw = P.yaw;
  if (f) { const d = Math.hypot(f.p.x - it.p.x, f.p.z - it.p.z), t = Math.max(0.12, d / sp), walks = f.state === 'walk' ? 0.8 : 0, x = f.p.x + f.v.x * t * walks, z = f.p.z + f.v.z * t * walks; it.v = new THREE.Vector3((x - it.p.x) / t, (f.p.y + (f.state === 'down' ? 0.2 : 1.05 * f.scale) - it.p.y) / t + FALL * t / 2, (z - it.p.z) / t); } else it.v = new THREE.Vector3(fx * sp * 0.8, 2.2, fz * sp * 0.8);
  g.flung.push(it); g.say('sweep', P.p); g.say('kiai', P.p);
}
/** It leaves his hand without being thrown. */
function unload(g) { const P = g.pl, it = P.load; P.load = null; const p = it.mesh.position; it.p = p; land(g, it, P.v.x * 0.3, P.v.z * 0.3); }
export function forget(g) { for (const it of [...(g.flung || []), g.pl.load]) it && scrap(it); g.flung = []; g.pl.load = null; }
const scrap = it => { it.mesh.removeFromParent(); it.mesh.dispose(); };
function land(g, it, vx, vz) { scrap(it); const W = g.world.props; if (it.kind === 'jar') W.shatter(it, it.p.x, it.p.y, it.p.z, vx, vz); else { W.drop(it, vx, vz); g.say('wood', it.p, { gain: 0.8 }); } }

/** The pose for his state, or his usual one with the load on his shoulder. */
export function carried(g, was) {
  const P = g.pl;
  if (P.state === 'lift') { P.v.set(0, 0, 0); if (!P.did && P.t > 0.2) { P.did = true; const it = g.world.props.take(P.want); if (it) { P.load = it; g.say(it.kind === 'jar' ? 'clay' : 'wood', P.p, { gain: 0.35, rate: 0.8 }); g.say('cloth', P.p); } } if (P.t > 0.3) g.act('move', 0.24); return STOOP; }
  if (P.state === 'throw') { const k = clamp((P.t - 0.1) / 0.13, 0, 1); if (!P.air) P.v.multiplyScalar(0.9); if (!P.did && P.t > 0.2 && P.load) { P.did = true; release(g); } if (P.t > 0.46) g.act('move', 0.22); return mix(BACK, AWAY, k * k * (3 - 2 * k), buf); }
  if (P.load && (P.state === 'move' || P.state === 'air')) { was.set(UPRIGHT, 47); was.set(SHOULDER[P.load.kind], 15); if (P.state === 'move' && P.speed < 0.35) was.set(LEVEL, 3); } return was;
}
/** Once the body has moved: the load follows the palm, the thrown fly on. */
export function haul(g, dt) {
  const P = g.pl, it = P.load;
  if (it) { if (!['move', 'air', 'lift', 'throw'].includes(P.state)) unload(g); else { g.rig.bones[9].getWorldPosition(H); const y = P.yaw + P.spin; if (it.kind === 'jar') { const up = P.state === 'lift' ? 0 : 1; it.mesh.position.copy(H); it.mesh.position.y += 0.03; it.mesh.quaternion.setFromEuler(e.set(0.05 * up, y, -0.1 * up)); } else { it.mesh.position.copy(H); it.mesh.quaternion.setFromEuler(e.set(Math.PI / 2 - (P.state === 'throw' ? 0 : 0.18), y, 0)); } it.mesh.visible = true; } }
  if (!g.flung.length) return;
  g.flung = g.flung.filter(k => {
    k.t += dt; k.v.y -= FALL * dt; k.p.addScaledVector(k.v, dt); k.spin += dt * (k.kind === 'jar' ? 9 : 5); const p = k.p, vx = k.v.x, vz = k.v.z, sp = Math.hypot(vx, vz) || 1;
    if (k.kind === 'jar') { q.setFromEuler(e.set(k.spin, k.yaw, 0)); k.mesh.quaternion.copy(q); k.mesh.position.copy(p).sub(H.set(0, 0.32 * k.k, 0).applyQuaternion(q)); } else { k.mesh.quaternion.setFromEuler(e.set(Math.PI / 2, k.yaw + Math.PI / 2 * Math.min(1, k.t * 6), 0)); k.mesh.position.copy(p); } // the log turns broadside on, and bowls over more than one
    const wide = k.kind === 'jar' ? 0.62 : 0.85; for (const f of g.foes) {
      if (!f.alive || k.hits.includes(f) || !f.rig.root.visible || f.state === 'dig' || Math.hypot(f.p.x - p.x, f.p.z - p.z) > wide * Math.max(1, f.scale) || p.y < f.p.y - 0.3 || p.y > f.p.y + 2 * f.scale) continue; k.hits.push(f); g.ui.count('throw');
      if (k.kind === 'jar') { g.strike(f, 36 * g.gain.thrown * (g.strong.thrown || 1), vx, vz, 7.5, { fling: true, up: 4.2, arm: 'jar', sfx: 'heavy' }); for (const o of g.foes) if (o !== f && o.alive && Math.hypot(o.p.x - p.x, o.p.z - p.z) < 1.15 && Math.abs(o.p.y - f.p.y) < 1) g.strike(o, 12, o.p.x - p.x, o.p.z - p.z, 3.5, { sfx: null }); g.stop = Math.max(g.stop, 0.05); g.shake(0.25); land(g, k, vx, vz); return false; }
      g.strike(f, 24 * g.gain.thrown * (g.strong.thrown || 1), vx, vz, 7, { fling: true, trip: true, up: 3.6, arm: 'log', sfx: 'heavy' }); g.stop = Math.max(g.stop, 0.04); g.shake(0.2); k.v.x *= 0.8; k.v.z *= 0.8; if (k.hits.length > 2) { land(g, k, vx * 0.1, vz * 0.1); return false; }
    }
    for (const d of g.world.dummies) if (!d.solid.off && p.y < 2.2 && Math.hypot(d.solid.x - p.x, d.solid.z - p.z) < 0.55) { d.wob = 1; if ((d.hp -= 1.5) <= 0) g.breakDummy(d); land(g, k, vx * 0.1, vz * 0.1); return false; }
    const s = g.world.props.solidAt(p); if (s) { g.world.props.damage(s, 30, vx / sp, vz / sp, 2); land(g, k, vx * 0.2, vz * 0.2); return false; }
    if (camHits(p.x + vx / sp * 0.2, p.y, p.z + vz / sp * 0.2)) { land(g, k, -vx * 0.12, -vz * 0.12); return false; }
    ground(p.x, p.z, O); if (p.y < O.y + 0.15) { if (O.kind === 'water') { g.fx.splash(p.x, O.y, p.z); scrap(k); return false; } if (O.kind === 'abyss' && p.y > O.y - 8) return true; p.y = O.y + 0.15; land(g, k, vx * 0.5, vz * 0.5); return false; }
    if (k.t > 4) { scrap(k); return false; } return true;
  });
}
