// Those who stand beside him: fellow monks who can be cut loose, and will fight.
import * as THREE from 'three';
import { Rig, D, M, gait, stepLength, track, play as clip } from './fighter.js';
import { film, ready } from './film.js';
import { ground, here } from './places.js';
import { Kit } from './kit.js';
import { play } from './audio.js';
import { clamp, lerp } from './art.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a), G = {}, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const AWAY = { perch: 1, smoke: 1, dig: 1, under: 1, sink: 1, fly: 1, dive: 1, sleep: 1 }, TAKES = { walker: 1, leaper: 1, brute: 1, shield: 1 }, SWINGS = ['s1', 's2', 's1', 's2b', 'spear', 'kick', 's4'];

/** A monk in a novice's brown, tied to a post until someone cuts him loose. r and hurt let the dead turn on him as they would on the cart. */
export class Brother {
  constructor(g, seed, x, z, yaw) {
    Object.assign(this, { g, seed, r: 0, yaw, tied: true, hold: 2, t: 0, hp: 60, down: 0, cool: 0, phase: rnd(0, 1), v: 0, move: null, foe: null, flinch: 0 }); this.p = V(x, ground(x, z, G).y, z); this.rig = new Rig('monk', seed); this.rig.mats[1].color.setRGB(0.5, 0.74, 1.5); this.rig.staff.visible = false; g.scene.add(this.rig.root);
    const K = new Kit(40 + seed), y = this.p.y; this.post = V(x - Math.sin(yaw) * 0.34, y, z - Math.cos(yaw) * 0.34); K.cyl('wood', 0.11, 0.13, 2.3, 0, 1.15, 0, '#7a5638', 10).cyl('wood', 0.15, 0.15, 0.12, 0, 2.3, 0, '#5f4530', 10); this.wood = K.mesh(); this.wood.position.copy(this.post); g.scene.add(this.wood);
    this.rope = new THREE.Group(); const cord = new THREE.MeshStandardMaterial({ color: '#c9ac74', roughness: 1 }); for (const h of [0.34, 0.42, 0.5]) { const m = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.02, 6, 22).rotateX(Math.PI / 2), cord); m.position.set(Math.sin(yaw) * 0.17, h, Math.cos(yaw) * 0.17); m.rotation.z = (h - 0.42) * 0.8; this.rope.add(m); } this.rope.position.copy(this.post); g.scene.add(this.rope);
    this.solid = { x: this.post.x, z: this.post.z, r: 0.3, h: 2.3, y }; here.solids.push(this.solid); this.rig.set(D.sit, 1); this.draw(0.016, D.sit);
  }
  get stands() { return !this.tied && !(this.down > 0); }
  /** A blow on the ropes. */
  struck(P, fx, fz, range) { if (!this.tied) return 0; const dx = this.p.x - P.x, dz = this.p.z - P.z, d = Math.hypot(dx, dz) || 1; if (d > range || (d > 0.6 && (dx * fx + dz * fz) / d < 0.3)) return 0; this.g.fx.wood(this.post.x, this.p.y + 0.3, this.post.z); this.g.say('wood', this.p); if (--this.hold <= 0) this.free(); return 1; }
  free() { this.tied = false; this.rope.visible = false; this.rig.staff.visible = true; this.rig.blend(0.5); this.t = 0; this.cool = 0.7; play('good'); this.g.say('kiaiBig', this.p, { rate: 0.94 + this.seed * 0.05 }); this.g.fx.ring(this.p.x, this.p.y, this.p.z, 2.2, 0.5, '#ffd58a'); this.g.ui.pop('Brother freed'); }
  /** They never die. They go down on one knee, and get up again. */
  hurt(dmg) { if (!this.stands) return; this.hp -= dmg; this.flinch = 0.3; this.g.fx.hit(this.p.x, this.p.y + 1.2, this.p.z, 0.6); this.g.say('hurt', this.p, { gain: 0.7 }); if (this.hp <= 0) { this.down = 8; this.move = null; this.rig.blend(0.3); } }
  /** Whom he goes for: near him, and not already taken by another brother. */
  pick(all) { let best = null, q = 13; for (const f of this.g.foes) { if (!f.alive || AWAY[f.state] || Math.abs(f.p.y - this.p.y) > 1.5) continue; const d = Math.hypot(f.p.x - this.p.x, f.p.z - this.p.z) + (all.some(b => b !== this && b.foe === f) ? 4 : 0); if (d < q) { q = d; best = f; } } return best; }
  update(dt, all) {
    const g = this.g, P = g.pl; this.t += dt; this.cool -= dt; this.flinch -= dt; let pose, sp = 0;
    if (this.tied) return this.draw(dt, D.sit);
    if (this.down > 0) { if ((this.down -= dt) <= 0) { this.hp = 60; this.rig.blend(0.4); } return this.draw(dt, clip('squat', 30)); }
    if (this.move) {
      const m = this.move; pose = m.film ? film(m.film, this.t) : clip(m.clip, track(m.at, this.t)); if (!this.did && this.t >= m.hit) { this.did = true; this.land(m); } if (this.t > m.end) { this.move = null; this.cool = rnd(0.35, 0.95); this.rig.blend(0.25); } return this.draw(dt, pose);
    }
    const f = this.foe = g.ended || g.cut ? null : this.pick(all), i = all.indexOf(this), a = P.yaw + Math.PI + (i - 1) * 0.9, T = f ? f.p : { x: P.p.x + Math.sin(a) * 2.6, z: P.p.z + Math.cos(a) * 2.6 }, dx = T.x - this.p.x, dz = T.z - this.p.z, d = Math.hypot(dx, dz) || 0.01, near = f ? 1.75 : 0.9;
    if (d > near) sp = Math.min(4.7, (d - near) * 4 + 1); else if (f && this.cool <= 0 && !(this.flinch > 0)) { this.move = g.moves[SWINGS[(Math.random() * SWINGS.length) | 0]]; this.t = 0; this.did = false; this.yaw = Math.atan2(dx, dz); this.rig.blend(0.1); g.say(this.move.sfx, this.p, { gain: 0.8 }); if (Math.random() < 0.4) g.say('kiai', this.p, { gain: 0.7, rate: 0.9 + this.seed * 0.06 }); return this.draw(dt, film('guard', 0)); }
    this.v = lerp(this.v, sp, Math.min(1, dt * 9)); if (d > 0.3 && (f || this.v > 0.4)) this.yaw += wrap(Math.atan2(dx, dz) - this.yaw) * Math.min(1, dt * 9);
    const z0 = this.p.z; let x = Math.sin(this.yaw) * this.v, z = Math.cos(this.yaw) * this.v; for (const b of [...all, P]) { if (b === this) continue; const ex = this.p.x - b.p.x, ez = this.p.z - b.p.z, e = Math.hypot(ex, ez); if (e < 1.1 && e > 0.01) { x += ex / e * (1.1 - e) * 4; z += ez / e * (1.1 - e) * 4; } }
    this.p.x += x * dt; this.p.z += z * dt; here.confine(this.p, z0, 0.4); if (g.bounds) this.p.z = clamp(this.p.z, ...g.bounds); this.p.y = lerp(this.p.y, ground(this.p.x, this.p.z, G).y, Math.min(1, dt * 14));
    const runs = this.v > 0.5; if (runs !== this.runs) { this.runs = runs; this.rig.blend(0.25); } if (runs) { const k = clamp((this.v - 2.3) / 1.7, 0, 1); this.phase += this.v / stepLength('walk', 'run', k) * dt; pose = gait('walk', 'run', k, this.phase); } else pose = g.alive ? ready(g.clock + this.seed * 1.7) : M.calm; this.draw(dt, pose);
  }
  land(m) { const g = this.g; for (const f of g.foes) { if (!f.alive || AWAY[f.state] || Math.abs(f.p.y - this.p.y) > 1.5) continue; const dx = f.p.x - this.p.x, dz = f.p.z - this.p.z, d = Math.hypot(dx, dz) || 1; if (d > m.range || (dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw)) / d < 0.35) continue; g.strike(f, m.dmg * 0.55, dx, dz, m.kb, { fling: m.fling, up: m.up, noChi: true, ally: true, arm: m.up === 5.2 ? 'kick' : 'staff' }); if (f.alive && TAKES[f.kind]) f.aim = this; } }
  draw(dt, pose) { const R = this.rig; R.root.position.copy(this.p); R.turn.rotation.y = this.yaw; R.cloth(0, this.v, dt); R.shiver = this.flinch > 0 ? 0.05 : 0; R.set(pose, dt); }
  leave() { const s = here.solids, i = s.indexOf(this.solid); if (i >= 0) s.splice(i, 1); for (const o of [this.rig.root, this.wood, this.rope]) this.g.scene.remove(o); }
}
/** The dead share themselves out between him and his brothers. */
export function shareOut(g, all) { for (const f of g.foes) { if (!f.alive || !TAKES[f.kind]) continue; if (f.aim && !f.aim.stands) f.aim = null; if ((f.pickT = (f.pickT || 0) - g.dt) > 0) continue; f.pickT = rnd(1.5, 3); const own = f.p.distanceTo(g.pl.p); let q = own + 1.2, best = null; for (const b of all) if (b.stands) { const d = f.p.distanceTo(b.p); if (d < q) { q = d; best = b; } } f.aim = best; } }
