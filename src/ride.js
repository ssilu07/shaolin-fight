// A child carried on his back: held to his chest and hips as they really are this frame, so nothing slides and no light shows between them.
import * as THREE from 'three';
import { clamp } from './art.js';
import { BIND, pose } from './fighter.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), a = V(), b = V(), h = V(), qh = Q(), qc = Q(), qs = Q(), q = Q(), t = Q();
const spin = (x, y, z) => t.setFromEuler(e.set(x, y, z)), UP1 = BIND[1].clone().sub(BIND[0]), UP2 = BIND[2].clone().sub(BIND[1]);
const AT = { back: 0.235, up: 0.135, lean: 0.2, hug: [0.075, 0.34, 0.115], elbow: [-0.55, -0.8, 0], foot: [0.27, -0.1, 0.17], knee: [0.95, 0.25, 0.35], hand: [0.3, 0.0, -0.03], head: [-0.12, -0.6, -0.12] }; // metres, from his chest and his hips

export class Ride {
  constructor(man, child, scene) { Object.assign(this, { man, child, scene, p: pose({ off: [1, 1] }), k: child.root.scale.x }); }
  get on() { return this.man.rider === this; }
  up() {
    const c = this.child, r = c.root; r.updateWorldMatrix(true, true); this.man.body.updateWorldMatrix(true, false); c.bones[0].getWorldPosition(a); this.man.body.worldToLocal(a).divideScalar(this.k).sub(c.bones[0].position); // from where he stood, not out of the air
    this.man.body.add(r); r.position.set(0, 0, 0); c.turn.rotation.y = 0; for (const i of [0, 21, 28]) { c.p[i] += a.x; c.p[i + 1] += a.y; c.p[i + 2] += a.z; } c.blend(0.35); this.man.rider = this;
  }
  down() { if (!this.on) return; this.man.rider = null; this.scene.add(this.child.root); this.child.blend(0.2); }
  /** Before his arms are set: while the left hand is off the staff it goes back under the child's knee. */
  bear(p) {
    const [hips, , chest] = this.man.bones, w = clamp((p[55] - 0.8) / 0.2, 0, 1); if (!w) return; const [x, y, z] = AT.hand;
    a.set(x, y, z).applyQuaternion(hips.quaternion).add(hips.position).sub(b.set(0, 0.1, 0).applyQuaternion(hips.quaternion).add(hips.position)).applyQuaternion(q.copy(chest.quaternion).invert()); p[15] += (a.x - p[15]) * w; p[16] += (a.y - p[16]) * w; p[17] += (a.z - p[17]) * w;
    for (const [i, v] of [[41, -0.45], [42, 0.3], [43, 0.85]]) p[i] += (v - p[i]) * w;
  }
  /** After his bones are set: chest to his back, arms round his neck, knees round his waist. */
  sit(dt) {
    const { p, k } = this, [hips, , chest] = this.man.bones, put = (i, v) => { p[i] = v.x; p[i + 1] = v.y; p[i + 2] = v.z; }, at = (bone, x, y, z) => a.set(x, y, z).applyQuaternion(bone.quaternion).add(bone.position).divideScalar(k);
    qc.copy(chest.quaternion).multiply(spin(AT.lean, 0, 0)); qh.copy(hips.quaternion).slerp(chest.quaternion, 0.6).multiply(spin(-0.12, 0, 0)); qs.slerpQuaternions(qh, qc, 0.5); q.copy(qc).multiply(spin(...AT.head));
    h.copy(at(chest, 0, AT.up, -AT.back)).sub(b.copy(UP2).applyQuaternion(qs)).sub(b.copy(UP1).applyQuaternion(qh)); put(0, h); p[1] -= 0.05; qh.toArray(p, 3); qc.toArray(p, 7); q.toArray(p, 11);
    h.add(b.set(0, 0.1, 0).applyQuaternion(qh)); q.copy(qc).invert();
    for (const [s, hand, el, foot, turn, knee] of [[1, 15, 41, 21, 24, 35], [-1, 18, 44, 28, 31, 38]]) {
      const [x, y, z] = AT.hug; put(hand, at(chest, s * x, y - (s > 0 ? 0 : 0.03), z + (s > 0 ? 0.015 : 0)).sub(h).applyQuaternion(q)); put(el, b.set(AT.elbow[0] * s, AT.elbow[1], AT.elbow[2]));
      put(foot, at(hips, s * AT.foot[0], AT.foot[1], AT.foot[2])); p[foot + 1] -= 0.025; put(knee, b.set(AT.knee[0] * s, AT.knee[1], AT.knee[2]).applyQuaternion(hips.quaternion)); t.copy(hips.quaternion).multiply(qs.setFromEuler(e.set(0.55, 0.3 * s, 0))).toArray(p, turn);
    }
    this.child.set(p, dt); a.set(1, 0, 0).applyQuaternion(chest.quaternion); for (const [i, s] of [[9, 1], [14, -1]]) this.child.bones[i].quaternion.premultiply(t.setFromAxisAngle(a, 0.85)).premultiply(q.setFromAxisAngle(b.set(0, 0, 1).applyQuaternion(chest.quaternion), -0.5 * s)); // the hands lie flat on his chest
  }
}
