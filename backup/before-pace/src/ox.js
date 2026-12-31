// A draught ox and the cart it pulls.
import * as THREE from 'three';
import { readMesh, soften, INK, Rig, play as clip, gait, stepLength, D, nudge } from './fighter.js';
import { Kit } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), JOINT = [[0, 1.1, 0], [0, 1.28, 0.8], [0, 1.42, 1.18], [0.19, 0.95, 0.62], [0.19, 0.52, 0.64], [-0.19, 0.95, 0.62], [-0.19, 0.52, 0.64], [0.19, 0.98, -0.7], [0.19, 0.64, -0.62], [-0.19, 0.98, -0.7], [-0.19, 0.64, -0.62], [0, 1.34, -0.95]], UP = [-1, 0, 1, 0, 3, 0, 5, 0, 7, 0, 9, 0]; let hide = null;
export async function loadOx() { if (!hide) hide = readMesh(await fetch(import.meta.env.BASE_URL + 'char/ox.bin').then(r => { if (!r.ok) throw Error('ox'); return r.arrayBuffer(); })); }
class Ox {
  constructor() {
    this.root = new THREE.Group(); this.bones = JOINT.map(() => new THREE.Bone()); JOINT.forEach((p, i) => { const u = UP[i], q = u < 0 ? [0, 0, 0] : JOINT[u]; this.bones[i].position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); (u < 0 ? this.root : this.bones[u]).add(this.bones[i]); }); this.root.updateMatrixWorld(true);
    const m = soften(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), 0.35, [1, 0.8, 0.65], 0.5, 0, { paint: 0.55 }), sk = new THREE.Skeleton(this.bones); this.mesh = new THREE.SkinnedMesh(hide, m); this.line = new THREE.SkinnedMesh(hide, INK); for (const o of [this.mesh, this.line]) { o.frustumCulled = false; this.root.add(o); o.bind(sk, new THREE.Matrix4()); } this.mesh.castShadow = this.mesh.receiveShadow = true; this.phase = 0; this.t = 0; this.go = 0;
  }
  update(dt, speed) {
    this.t += dt; this.go += ((speed > 0.05 ? 1 : 0) - this.go) * Math.min(1, dt * 5); this.phase += speed / 1.55 * dt; const B = this.bones, k = this.go, t = this.t; [0.25, 0.75, 0, 0.5].forEach((o, i) => { const u = (this.phase + o) % 1, st = u < 0.62 ? 0.5 - u / 0.62 : (u - 0.62) / 0.38 - 0.5, lift = u < 0.62 ? 0 : Math.sin((u - 0.62) / 0.38 * Math.PI); B[3 + 2 * i].rotation.x = -(st * 0.62 + lift * 0.12) * k; B[4 + 2 * i].rotation.x = (i < 2 ? 1 : 0.75) * lift * 0.85 * k; });
    const a = this.phase * Math.PI * 4; B[0].position.y = 1.1 - 0.02 * k + Math.sin(a) * 0.012 * k; B[0].rotation.z = Math.sin(a / 2) * 0.02 * k; B[1].rotation.x = 0.10 + Math.sin(a) * 0.05 * k + Math.sin(t * 0.7) * 0.05 * (1 - k); B[2].rotation.x = 0.06 - Math.sin(a) * 0.03 * k + Math.sin(t * 1.3) * 0.03; B[2].rotation.y = Math.sin(t * 0.5) * 0.10; B[11].rotation.z = Math.sin(t * 2.1) * 0.24; B[11].rotation.x = Math.sin(t * 1.3) * 0.08;
  }
}
/** The refugees' cart, facing +z in its own frame. Two villagers ride, one walks at the ox's head. */
export class Cart {
  constructor(scene) {
    this.root = new THREE.Group(); scene.add(this.root); this.ox = new Ox(); this.ox.root.position.z = 1.75; this.root.add(this.ox.root); const K = new Kit(3), W = '#a98660', w = '#8a694a';
    for (let i = 0; i < 9; i++) K.box('wood', 0.17, 0.05, 2.3, -0.72 + i * 0.18, 0.80, -1.35, W); for (const z of [-2.35, -1.35, -0.4]) K.box('wood', 1.7, 0.10, 0.12, 0, 0.73, z, w); for (const s of [-1, 1]) { K.box('wood', 0.09, 0.11, 5.0, s * 0.60, 0.86, 0.35, w, 0, -0.03); for (const y of [1.02, 1.22]) K.box('wood', 0.05, 0.10, 2.3, s * 0.80, y, -1.35, W); for (let i = 0; i < 5; i++) K.box('wood', 0.06, 0.62, 0.07, s * 0.80, 1.06, -2.42 + i * 0.54, w); }
    for (const y of [1.0, 1.2]) K.box('wood', 1.6, 0.10, 0.05, 0, y, -2.48, W); K.cyl('wood', 0.055, 0.055, 2.05, 0, 0.62, -1.35, '#5d4632', 10, 0, Math.PI / 2); K.cyl('wood', 0.055, 0.055, 1.35, 0, 1.60, 2.42, w, 10, 0, Math.PI / 2); for (const s of [-1, 1]) { K.cyl('thatch', 0.02, 0.02, 0.75, s * 0.42, 1.3, 2.45, '#c0a878', 6, 0, s * 0.35); K.box('wood', 0.06, 0.06, 1.3, s * 0.60, 1.2, 2.2, w, 0, -0.55); }
    const sack = (x, y, z, r, c) => { const g = new THREE.SphereGeometry(1, 16, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const Y = p.getY(i), k = 1 + 0.06 * Math.sin(p.getX(i) * 9 + z * 5) - (Y > 0.75 ? 0.4 : 0); p.setXYZ(i, p.getX(i) * r * k, Y * r * 1.05, p.getZ(i) * r * k); } g.computeVertexNormals(); K.add('paint', g, c, new THREE.Matrix4().makeTranslation(x, y, z)); };
    sack(-0.48, 1.08, -2.12, 0.27, '#b59c72'); sack(0.04, 1.06, -2.2, 0.25, '#a68e66'); sack(-0.25, 1.40, -2.14, 0.23, '#c0a97e'); K.box('wood', 0.6, 0.42, 0.45, 0.45, 1.04, -2.05, '#7d4f34'); K.cyl('paint', 0.16, 0.19, 0.42, 0.55, 1.04, -1.55, '#5e3f2e', 14); this.root.add(K.mesh());
    this.wheels = [-1, 1].map(s => { const w = new Kit(4), R = 0.62; for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; w.box('wood', 0.09, 0.10, 0.175, 0, Math.sin(a) * R, Math.cos(a) * R, i % 6 ? '#8d6d4c' : '#76593d', 0, -a + Math.PI / 2 - Math.PI / 2 + Math.PI / 2); } for (let i = 0; i < 5; i++) w.box('wood', 0.055, R * 2 - 0.05, 0.07, 0, 0, 0, '#9a7854', 0, i / 5 * Math.PI); w.cyl('wood', 0.13, 0.13, 0.20, 0, 0, 0, '#5d4632', 14, 0, Math.PI / 2); const m = w.mesh(); m.position.set(s * 0.98, R + 0.05, -1.35); this.root.add(m); return m; });
    this.riders = [[2, 0.36, -0.85, 0.3], [3, -0.34, -1.0, -0.5]].map(([seed, x, z, yaw]) => { const r = new Rig('villager', seed); r.root.position.set(x, 0.80, z); r.turn.rotation.y = yaw; this.root.add(r.root); return r; }); this.driver = new Rig('villager', 5); this.driver.root.position.set(0.95, 0, 2.5); this.root.add(this.driver.root); this.phase = 0; this.t = 0; this.shake = 0;
  }
  update(dt, speed) {
    this.t += dt; this.ox.update(dt, speed); for (const w of this.wheels) w.rotation.x += speed / 0.67 * dt; this.phase += speed / stepLength('walk', 'run', 0) * dt; const d = this.driver; if ((speed > 0.1) !== this.was) { this.was = speed > 0.1; d.blend(0.3); } const p = this.was ? gait('walk', 'run', 0, this.phase) : D.idle.slice(); d.set(p, dt);
    this.riders.forEach((r, i) => { const q = clip('squat', 30).slice(); nudge(q, 'hd', 0.02 + Math.sin(this.t * 0.8 + i * 2) * 0.08, Math.sin(this.t * 0.5 + i) * 0.35, 0); nudge(q, 'ch', -0.72 + Math.sin(this.t * 1.9 + i) * 0.03, 0, 0); r.set(q, dt); }); this.shake = Math.max(0, this.shake - dt * 3); this.root.rotation.z = Math.sin(this.t * 40) * 0.02 * this.shake;
  }
}
