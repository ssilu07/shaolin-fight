// Sharpened stakes across the gate. He raises them, the dead tear them down.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { ground, here } from './places.js';
import { play } from './audio.js';
import { clamp } from './art.js';

const G = {}, FULL = 95, HALF = 1.45;
export class Barricade {
  constructor(g, x, z, seed = 1) {
    this.g = g; this.p = new THREE.Vector3(x, ground(x, z, G).y, z); this.r = 1; this.up = false; this.k = 0; this.hp = 0; this.wob = 0; const K = new Kit(seed), L = new Kit(seed + 9);
    for (const y of [0.5, 0.95]) K.cyl('wood', 0.075, 0.085, HALF * 2, 0, y, 0, '#8a6644', 9, 0, Math.PI / 2); for (let i = 0; i < 7; i++) { const X = -HALF + 0.2 + i * (HALF * 2 - 0.4) / 6, s = i % 2 ? 1 : -1; K.cyl('wood', 0.02, 0.07, 1.75, X, 0.72, 0, ['#a07a52', '#8f6b48', '#7c5b3c'][i % 3], 7, s * 0.62 + (i % 3) * 0.05, 0.06 * s); } for (const s of [-1, 1]) K.cyl('thatch', 0.12, 0.12, 0.16, s * 0.9, 0.95, 0, '#cbb07c', 8, 0, Math.PI / 2);
    for (let i = 0; i < 6; i++) L.cyl('wood', 0.07, 0.08, 2.1, (i % 2) * 0.12, 0.08 + (i > 2 ? 0.14 : 0), ((i % 3) - 1) * 0.17, ['#a07a52', '#8f6b48', '#7c5b3c'][i % 3], 8, 0, Math.PI / 2);
    this.wall = K.mesh(); this.pile = L.mesh(); for (const m of [this.wall, this.pile]) { m.position.copy(this.p); g.scene.add(m); } this.body = [-1, 0, 1].map(i => ({ x: x + i * 0.95, z, r: 0.5, h: 1.1, y: 0, off: true })); here.solids.push(...this.body); this.show();
  }
  show() { this.wall.visible = this.up || this.k > 0.02; this.pile.visible = !this.up; this.wall.scale.y = this.up ? 1 : Math.max(0.05, this.k); for (const b of this.body) b.off = !this.up; }
  /** Raised by standing beside the timber with nobody upon him. Returns how far along it is while he works. */
  build(dt) {
    if (this.up) return 0; const P = this.g.pl, d = Math.hypot(Math.max(0, Math.abs(P.p.x - this.p.x) - 1), P.p.z - this.p.z), on = d < 1.7 && !P.air && P.state === 'move' && !this.g.foes.some(f => f.alive && f.p.distanceTo(P.p) < 2.6);
    this.k = clamp(this.k + (on ? dt / 1.7 : -dt / 6), 0, 1); if (on && (this.tap = (this.tap || 0) - dt) <= 0) { this.tap = 0.34; this.g.say('wood', this.p, { gain: 0.7, rate: 0.9 + this.k * 0.4 }); this.g.fx.dust(this.p.x, this.p.y, this.p.z, 3, 0.6); }
    if (this.k >= 1) { this.up = true; this.hp = FULL; this.k = 0; if (Math.abs(P.p.z - this.p.z) < 0.95) P.p.z = this.p.z + (P.p.z > this.p.z ? 1 : -1) * 0.95; play('good'); this.g.shake(0.15); this.g.ui.pop('Barricade up'); this.show(); return 0; } this.show(); return on ? this.k : 0;
  }
  hurt(dmg) { if (!this.up) return; this.hp -= dmg; this.wob = 1; this.g.fx.wood(this.p.x + (Math.random() - 0.5) * 2, this.p.y + 0.2, this.p.z); this.g.say('wood', this.p); if (this.hp <= 0) { this.up = false; this.k = 0; this.g.say('heavy', this.p); this.g.fx.dust(this.p.x, this.p.y, this.p.z, 14, 1.3); this.g.world.props?.planks && this.toss(); this.g.ui.pop('Barricade down'); this.show(); } }
  toss() { const v = new THREE.Vector3(1, 1.4, 1); for (let i = 0; i < 9; i++) this.g.world.props.planks.toss(this.p.x + (i / 8 - 0.5) * 2.6, this.p.y + 0.7, this.p.z, (Math.random() - 0.5) * 2, 1 + Math.random() * 2, -1 - Math.random() * 2.5, v, '#8f6b48', 7); }
  update(dt) { if (this.wob > 0) this.wob = Math.max(0, this.wob - dt * 3); this.wall.rotation.x = Math.sin(this.wob * 20) * 0.07 * this.wob - (this.up ? (1 - this.hp / FULL) * 0.22 : 0); }
  leave() { for (const b of this.body) { const i = here.solids.indexOf(b); if (i >= 0) here.solids.splice(i, 1); } this.g.scene.remove(this.wall, this.pile); }
}
