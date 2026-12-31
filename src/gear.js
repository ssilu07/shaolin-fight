// What some of the dead carry: a door for a shield, a bow, a pot of black powder. One mesh each, in the space of the body.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const Q = new THREE.Quaternion(), UP = new THREE.Quaternion(), c = new THREE.Color(); let G = null, mat = null;
const part = (g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { g = g.index ? g.toNonIndexed() : g; g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); c.set(color); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const s = 0.88 + 0.12 * Math.sin(i * 12.9); a.set([c.r * s, c.g * s, c.b * s], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
const box = (...s) => new THREE.BoxGeometry(...s), rod = (r, l, r2 = r) => new THREE.CylinderGeometry(r2, r, l, 7);
function arrow() { return mergeGeometries([part(rod(0.011, 0.72), '#8a6a44', 0, 0, 0, Math.PI / 2), part(new THREE.ConeGeometry(0.026, 0.1, 5), '#c9ced2', 0, 0, 0.4, Math.PI / 2), part(box(0.07, 0.004, 0.13), '#a83a2a', 0, 0, -0.3), part(box(0.004, 0.07, 0.13), '#a83a2a', 0, 0, -0.3)]); }
function shapes() {
  if (G) return G; mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  const planks = [-0.225, -0.075, 0.075, 0.225].map((x, i) => part(box(0.142, 1.02 + (i % 2) * 0.06, 0.045), ['#7d5533', '#8d613a', '#74502f', '#86592f'][i], x, 0, 0));
  const shield = mergeGeometries([...planks, part(box(0.62, 0.075, 0.03), '#3f4347', 0, 0.32, 0.034), part(box(0.62, 0.075, 0.03), '#3f4347', 0, -0.32, 0.034), part(new THREE.SphereGeometry(0.1, 10, 6, 0, 6.3, 0, 1.4), '#565c61', 0, 0, 0.02, Math.PI / 2), ...[-0.24, 0.24].flatMap(x => [0.32, -0.32].map(y => part(new THREE.SphereGeometry(0.02, 6, 4), '#8a9096', x, y, 0.052)))]);
  const limb = Array.from({ length: 10 }, (_, i) => { const a = -1.05 + i * 0.21, b = a + 0.21, R = 0.68, y = R * Math.sin((a + b) / 2), z = R * Math.cos((a + b) / 2) - R; return part(rod(0.017, R * 0.225), '#5b3a22', 0, y, z, -(a + b) / 2); });
  const bow = mergeGeometries([...limb, part(rod(0.026, 0.14), '#2f2a28', 0, 0, 0)]);
  const pot = mergeGeometries([part(new THREE.SphereGeometry(0.2, 14, 10), '#5a3524', 0, 0, 0), part(rod(0.08, 0.09, 0.1), '#4a2a1c', 0, 0.2, 0), part(new THREE.TorusGeometry(0.2, 0.018, 5, 16), '#c9a56a', 0, 0.02, 0, Math.PI / 2), part(new THREE.TorusGeometry(0.2, 0.018, 5, 16), '#c9a56a', 0, 0, 0), part(rod(0.012, 0.14), '#e8d9b0', 0.02, 0.3, 0, 0, 0, 0.3)]);
  return G = { shield, bow, pot, arrow: arrow(), string: new THREE.BufferGeometry() };
}
export const arrowMesh = () => { const g = shapes(), m = new THREE.Mesh(g.arrow, mat); m.castShadow = true; return m; };

export class Gear {
  constructor(rig) { const g = shapes(); this.rig = rig; for (const k of ['shield', 'bow', 'pot', 'arrow']) { const m = this[k] = new THREE.Mesh(g[k], mat); m.castShadow = true; m.visible = false; rig.body.add(m); }
    this.string = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)), new THREE.LineBasicMaterial({ color: '#e8dfc8' })); this.string.frustumCulled = false; this.string.visible = false; this.bow.add(this.string); }
  /** Follow the body: shield and bow ride the left hand but stay as upright as a living grip would hold them. draw 0..1, or null when no arrow is on the string. */
  update(f, draw) {
    const B = this.rig.bones, gone = f.ash > 0.35, sh = this.shield.visible = f.shield > 0 && !gone, bw = this.bow.visible = this.string.visible = f.kind === 'archer' && !gone, pt = this.pot.visible = f.kind === 'bomber' && !gone; this.arrow.visible = bw && draw !== null;
    if (!sh && !bw && !pt) return; const up = f.state === 'fly' || f.state === 'down' || f.state === 'dead' || f.state === 'wall' || f.state === 'rise' ? 1 : 0.25; Q.copy(UP).slerp(B[2].quaternion, up); const h = B[9].position;
    if (sh) { this.shield.quaternion.copy(Q); this.shield.position.set(0, -0.06, 0.1).applyQuaternion(Q).add(h); }
    if (bw) { this.bow.quaternion.copy(Q); this.bow.position.set(0, 0, 0.03).applyQuaternion(Q).add(h); const a = this.string.geometry.attributes.position, pull = -0.34 - 0.36 * (draw || 0); a.setXYZ(0, 0, 0.6, -0.34); a.setXYZ(1, 0, 0, pull); a.setXYZ(2, 0, -0.6, -0.34); a.needsUpdate = true; this.arrow.quaternion.copy(Q); this.arrow.position.set(0, 0.02, pull + 0.4).applyQuaternion(Q).add(this.bow.position); }
    if (pt) { Q.copy(B[2].quaternion); this.pot.quaternion.copy(Q); this.pot.position.set(0, -0.12, 0.24).applyQuaternion(Q).add(B[2].position); }
  }
}
