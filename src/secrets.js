// What the road hides: letters nobody sent, boxes out of reach, and walls with something behind them.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { ground, here } from './places.js';
import { mid } from './forest.js';
import { play } from './audio.js';

const G = {}, rnd = (a, b) => a + Math.random() * (b - a), letter = (x, z, say) => ({ kind: 'letter', x, z, say, pay: 15 }), box = (x, y, z, rope) => ({ kind: 'box', x, y, z, rope, pay: 30 }), wall = (x, z, yaw) => ({ kind: 'wall', x, z, yaw, pay: 30 }), W = Math.PI / 2;
/** Two for each of the first twelve missions. box: hangs or stands above his head. wall: yaw is the way it looks. */
export const SECRETS = [
  [letter(5.0, 12.7, 'To whoever finds my house empty: the hens are fed. We have gone to look at the lights among the graves.'), box(-6.0, 2.72, 1.6)],
  [letter(5.2, -36.4, 'Mother, the bell rang, and Grandfather knocked. We buried him in spring. I have not opened the door.'), box(6.0, 2.72, -5.3)],
  [letter(4.8, -86.4, 'Dear sister, the ferry is gone and the bridge shakes. If the ox lives, so shall we.'), box(-6.0, 2.72, -16.1)],
  [letter(12.4, -47.2, 'Owed to the butcher: two pigs, and one apology. He never asked for either.'), wall(-12.5, -52.8, W)],
  [letter(mid(12.3) - 2.6, 12.3, 'I light the four lanterns every evening. Tonight something walked behind me and blew out the first.'), wall(mid(-33) + 3.8, -33, -W)],
  [letter(mid(-49) - 2.6, -49.6, 'He taught us to walk without a sound. He did not say whom we would have to pass.'), box(mid(5) + 2.4, 2.5, 5, 5)],
  [letter(mid(-58) + 2.7, -58, 'These ropes will hold until the one who tied them cuts them.'), wall(mid(-65.5) - 3.1, -65.5, W)],
  [letter(8.6, -189.6, 'Brother, do not follow me. I put on the mask so that she would not know my face.'), wall(-11.4, -177.5, W)],
  [letter(14.1, 13.6, 'Swept the yard today. Swept it yesterday. The Abbot has not left his room since the funeral.'), wall(-14.5, 1.4, W)],
  [letter(-14.2, -10.6, 'The scrolls say how to call the dead. I have cut that page out. But he has a good memory.'), box(-14.95, 2.6, 7, 0.45)],
  [box(14.95, 2.6, 4.5, 0.45), letter(12.6, -48.6, 'She counted these steps aloud every morning. He still stops at the last one, and waits for the number.')],
  [letter(1.3, -48.4, 'If the bell could bring back one, I would ring it until my hands broke. Forgive me. I know what I am asking.'), wall(-12.7, -35, W)],
];

const paper = () => { const o = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#f1e4c2', emissive: '#6a5a34', roughness: 0.9, side: THREE.DoubleSide }), s = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.4, 1, 6), m), a = s.geometry.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, 0.05 * Math.cos(a.getY(i) * 9)); s.geometry.computeVertexNormals(); s.rotation.x = -0.5; s.position.y = 0.24; const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.015, 10).rotateX(W), new THREE.MeshStandardMaterial({ color: '#b3261e', roughness: 0.5 })); seal.position.set(0.06, 0.14, 0.12); o.add(s, seal); for (const q of [s, seal]) q.castShadow = true; const K = new Kit(3); K.rock(0, 0.03, -0.12, 0.22, 0.16, 0.13, '#8d8a80'); o.add(K.mesh()); return o; };
const chest = rope => { const K = new Kit(6); K.box('wood', 0.56, 0.32, 0.38, 0, 0.16, 0, '#8a5a34').box('wood', 0.6, 0.1, 0.42, 0, 0.36, 0, '#6e4526').box('paint', 0.1, 0.13, 0.02, 0, 0.29, 0.205, '#e0b04a'); for (const s of [-1, 1]) K.box('paint', 0.05, 0.43, 0.43, s * 0.2, 0.2, 0, '#b98a35'); if (rope) K.cyl('thatch', 0.018, 0.018, rope, 0, 0.4 + rope / 2, 0, '#c9ac74', 5).cyl('thatch', 0.02, 0.02, 0.62, 0, 0.42, 0, '#c9ac74', 5, 0, W); return K.mesh(); };
const niche = () => { const o = new THREE.Group(), K = new Kit(8), S = new Kit(9), I = new Kit(10); for (const s of [-1, 1]) K.box('stone', 0.28, 1.75, 0.5, s * 0.66, 0.87, -0.1, '#9a978a'); K.box('stone', 1.8, 0.26, 0.62, 0, 1.86, -0.1, '#aeab9c').box('stone', 1.7, 0.2, 0.66, 0, 0.08, -0.08, '#a29f92').box('stone', 1.1, 1.7, 0.12, 0, 0.9, -0.3, '#4c4a44');
  const slabs = [[-0.27, 0.45, 0.52, 0.62], [0.27, 0.38, 0.52, 0.5], [-0.24, 1.08, 0.56, 0.6], [0.28, 0.95, 0.48, 0.6], [0.02, 1.52, 1.04, 0.36]]; slabs.forEach(([x, y, w, h], i) => S.box('stone', w - 0.03, h - 0.03, 0.12, x, y, 0.06, ['#c2bca8', '#b2ac9a', '#cbc5b2'][i % 3], 0, 0, (i % 2 ? 1 : -1) * 0.035)); I.cyl('paint', 0.2, 0.26, 0.12, 0, 0.26, -0.1, '#b98a35', 14).cyl('paint', 0.1, 0.19, 0.36, 0, 0.5, -0.1, '#e0b04a', 14).cyl('paint', 0.085, 0.095, 0.17, 0, 0.76, -0.1, '#e8bd5c', 12); const front = S.mesh(); o.add(K.mesh(), front, I.mesh()); o.front = front; return o; };

/** The secrets of one mission that have not been found yet. */
export class Secrets {
  constructor(g, i) {
    this.g = g; this.i = i; const had = g.ui.found?.(i) || 0; this.list = (SECRETS[i] || []).map((d, j) => ({ ...d, j })).filter(s => !(had & (1 << s.j))); this.solids = here.solids;
    for (const s of this.list) { s.y0 = ground(s.x, s.z, G).y; s.y1 = s.y0 + (s.y || 0); s.mesh = s.kind === 'letter' ? paper() : s.kind === 'box' ? chest(s.rope) : niche(); s.mesh.position.set(s.x, s.y1, s.z); s.mesh.rotation.y = s.yaw ?? (s.kind === 'box' ? -Math.sign(s.x || 1) * W * (s.rope > 1 ? 0 : 1) : (s.x > 0 ? -0.6 : 0.6)); if (s.kind === 'letter' && s.z > 5) s.mesh.rotation.y += Math.PI; g.scene.add(s.mesh); s.glint = rnd(0, 1); s.hp = 3; if (s.kind === 'wall') { s.solid = { x: s.x, z: s.z, r: 0.6, h: 1.9, y: s.y0 > 5 ? 9 : 0 }; this.solids.push(s.solid); } }
  }
  update(dt) {
    const P = this.g.pl, fx = this.g.fx; for (const s of this.list) {
      if (s.got) { if (s.t > 0 && (s.t -= dt) <= 0) s.mesh.visible = s.kind === 'wall'; continue; } const d = Math.hypot(P.p.x - s.x, P.p.z - s.z), h = s.kind === 'wall' ? 1 : 0.25;
      if (d < 16 && (s.glint -= dt) <= 0) { s.glint = d < 6 ? 0.28 : 0.6; fx.one(s.x + rnd(-0.3, 0.3), s.y1 + h + rnd(-0.1, 0.4), s.z + rnd(-0.3, 0.3), 0, 0.35, 0, rnd(0.05, 0.1), 0.8, '#ffe08a', { kind: 1, grow: 0.3, drag: 1, al: 1 }); }
      if (s.kind === 'letter' && d < 0.95 && Math.abs(P.p.y - s.y0) < 1.2) this.find(s);
      else if (s.kind === 'box') { if (s.fall !== undefined) { s.fall += dt * 16; s.y1 -= s.fall * dt; s.mesh.rotation.z += dt * 2; if (s.y1 <= s.y0) { s.y1 = s.y0; s.mesh.rotation.z = 0; fx.wood(s.x, s.y0 + 0.2, s.z); this.g.say('heavy', s.mesh.position); s.mesh.visible = false; this.find(s); } s.mesh.position.y = s.y1; } else if ((P.air && P.p.y - s.y0 > 0.6 && d < 1.25) || this.g.flung.some(k => k.p.distanceTo(s.mesh.position) < 0.9)) { s.fall = 0; this.g.say('wood', s.mesh.position); } }
    }
  }
  /** His staff or foot meets a wall that is thinner than it looks. */
  contact(m, fx, fz) { let n = 0; const P = this.g.pl.p; for (const s of this.list) { if (s.kind !== 'wall' || s.got) continue; const dx = s.x - P.x, dz = s.z - P.z, d = Math.hypot(dx, dz) || 1; if (d > m.range || (dx * fx + dz * fz) / d < 0.35 || Math.abs(P.y - s.y0) > 1.5) continue; n++; s.hp -= m.kick || m.fling ? 1.5 : 1; this.crumb(s, 5); this.g.say('stone', s.mesh.position); if (s.hp <= 0) { s.mesh.front.visible = false; this.crumb(s, 26); this.g.fx.dust(s.x, s.y0, s.z, 16, 1.3); this.g.say('heavy', s.mesh.position); this.g.shake(0.35); this.find(s); } } return n; }
  crumb(s, n) { for (let i = 0; i < n; i++) this.g.fx.one(s.x + rnd(-0.4, 0.4), s.y0 + rnd(0.3, 1.6), s.z + rnd(-0.4, 0.4), Math.sin(s.yaw) * rnd(1, 4) + rnd(-1, 1), rnd(0.5, 3), Math.cos(s.yaw) * rnd(1, 4) + rnd(-1, 1), rnd(0.05, 0.16), rnd(0.6, 1), i % 2 ? '#b2ac9a' : '#8a867a', { kind: 2, grav: 14, drag: 0.6, al: 1, spin: 12 }); }
  find(s) { s.got = true; s.t = 0.01; play('star'); play('good', { delay: 0.12 }); this.g.fx.ring(s.x, s.y0, s.z, 1.8, 0.6, '#ffe08a'); for (let i = 0; i < 18; i++) this.g.fx.one(s.x, s.y0 + 0.5, s.z, rnd(-2, 2), rnd(2, 5), rnd(-2, 2), rnd(0.05, 0.1), rnd(0.6, 1), '#ffd35c', { kind: 2, grav: 9, drag: 0.8, al: 1 }); this.g.heal(15); this.g.ui.secret?.(this.i, s.j, s); }
  leave() { for (const s of this.list) { this.g.scene.remove(s.mesh); const i = this.solids.indexOf(s.solid); if (s.solid && i >= 0) this.solids.splice(i, 1); } this.list = []; }
}
