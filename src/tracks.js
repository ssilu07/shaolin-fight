// What feet leave behind: prints in snow and earth, wet soles, grass that bends out of the way.
import * as THREE from 'three';
import { here, ground } from './places.js';
import { tread } from './art.js';

const N = 200, V = () => new THREE.Vector3(), O = {}, p = V(), q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), n = V(), z = V(), x = V(), m = new THREE.Matrix4(), rnd = (a, b) => a + Math.random() * (b - a);
/** How each ground takes a print: seconds it lasts, how strong, and the tint it leaves. */
const SOFT = { snow: [45, 0.75, [0.50, 0.62, 0.80]], village: [25, 0.85, [0.34, 0.28, 0.25]], forest: [25, 0.85, [0.36, 0.33, 0.28]], desert: [40, 0.8, [0.52, 0.36, 0.24]] }, WET = [8, 0.6, [0.32, 0.36, 0.40]];
const LYING = { fly: 1, down: 1, dead: 1, perch: 1, dive: 1, under: 1, smoke: 1, dig: 1, sleep: 1, gone: 1, rise: 1 };

export class Tracks {
  constructor(scene) {
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.k = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2); this.c = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); g.setAttribute('k', this.k); g.setAttribute('tone', this.c);
    // it only darkens or lightens what is there, so it sits right in any light, by day or by night
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: 'attribute vec2 k; attribute vec3 tone; varying vec2 u, a; varying vec3 c; void main(){ u = (uv * 2. - 1.) * 1.3; a = k; c = tone; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 u, a; varying vec3 c; float egg(vec2 p, vec2 o, vec2 r){ return length((p - o) / r); }
        void main(){ float d; if (a.y > 1.5) d = max(abs(u.y) / .95, (abs(u.x + .12 * sin(u.y * 5.)) + .10 * sin(u.y * 31.) * sin(u.y * 17.)) / (.62 * (1.05 - u.y * u.y))); else if (a.y > .5) d = min(egg(u, vec2(0., -.22), vec2(.74, .60)), min(egg(u, vec2(0., .52), vec2(.40, .34)), egg(u, vec2(.1, -.70), vec2(.55, .28)))) + .10 * sin(u.x * 9. + 1.) * sin(u.y * 8.); else d = min(min(egg(u, vec2(.03, -.36), vec2(.60, .56)), egg(u, vec2(-.03, .60), vec2(.46, .34))), max(abs(u.x + .06) / .38, abs(u.y - .12) / .5));
        float in_ = 1. - smoothstep(.72, 1.02, d); float lip = smoothstep(.95, 1.08, d) * (1. - smoothstep(1.08, 1.34, d)) * a.x * step(-.5, a.y); if (in_ * a.x + lip < .01) discard; float deep = mix(.72, 1.15, smoothstep(.2, .9, d)); gl_FragColor = vec4((mix(vec3(1.), c, clamp(in_ * a.x * deep, 0., 1.)) + lip * .30) * .5, 1.); }` }); // darker along the edge, as a hollow is, with a lip of pushed-up earth round it
    this.mesh = new THREE.InstancedMesh(g, mat, N); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.mesh.visible = false; scene.add(this.mesh); this.list = Array.from({ length: N }, () => ({ life: 0 })); this.i = 0; this.back = V(); this.live = 0;
  }
  clear() { for (const t of this.list) t.life = 0; this.k.array.fill(0); this.k.needsUpdate = true; this.mesh.visible = false; for (const t of tread.value) t.w = 0; }
  /** Press one mark into the ground, laid along its slope. */
  mark(px, pz, yaw, w, l, how, kind = 0, force = 1) {
    const y = ground(px, pz, O).y; if (O.kind !== 'stone' && O.kind !== 'stairs') return; n.set(y - ground(px + 0.2, pz, O).y, 0.2, y - ground(px, pz + 0.2, O).y); if (n.y < Math.abs(n.x) || n.y < Math.abs(n.z)) n.copy(UP); n.normalize();
    z.set(Math.sin(yaw), 0, Math.cos(yaw)); z.addScaledVector(n, -z.dot(n)).normalize(); x.crossVectors(n, z); m.makeBasis(x.multiplyScalar(-w * 1.3), n, z.multiplyScalar(-l * 1.3)).setPosition(px, y + 0.018, pz); this.put(m, how, kind, force);
  }
  soft(px, pz) { const s = SOFT[here.name]; if (!s) return null; ground(px, pz, O); if (O.wood || O.kind !== 'stone' || (here.name === 'snow' && Math.hypot(px, pz) < 17.6)) return null; return s; } // no print on planks, rope or ice
  /** The staff scrapes a wall: a pale-lipped score across it, from one point to the next. */
  score(a, b, out, stone) {
    z.subVectors(b, a); const l = z.length(); if (l < 0.02) return; z.addScaledVector(out, -z.dot(out)).normalize(); n.copy(out); x.crossVectors(n, z); p.addVectors(a, b).multiplyScalar(0.5).addScaledVector(n, 0.012); m.makeBasis(x.multiplyScalar(-0.075), n, z.multiplyScalar(-(l + 0.05) * 1.3)).setPosition(p);
    this.put(m, [40, 0.7, stone ? [0.60, 0.58, 0.56] : [0.46, 0.38, 0.32]], 2, 1);
  }
  put(m, how, kind, force) {
    const i = this.i = (this.i + 1) % N, t = this.list[i]; t.life = t.max = how[0]; t.a = how[1] * force; this.mesh.setMatrixAt(i, m); this.mesh.instanceMatrix.needsUpdate = true; this.c.setXYZ(i, ...how[2]); this.c.needsUpdate = true; this.k.setXY(i, t.a, kind); this.k.needsUpdate = true; this.mesh.visible = true;
  }
  /** Someone comes down flat. */
  fall(px, pz, yaw, fx) { const s = this.soft(px, pz); if (!s) return; this.mark(px, pz, yaw, 0.75, 1.7, s, 1, 0.8); if (here.name === 'snow') for (let i = 0; i < 16; i++) { const a = rnd(0, 6.28), v = rnd(0.6, 2.6); fx.one(px, O.y + 0.1, pz, Math.cos(a) * v, rnd(0.6, 2.4), Math.sin(a) * v, rnd(0.12, 0.4), rnd(0.5, 0.9), '#e8eff7', { grav: 5, drag: 2, al: 0.55, grow: 1.5 }); } }
  walker(rig, at, g, dt, me) {
    const F = rig.soles ||= [{ b: 17 }, { b: 21 }].map(o => ({ ...o, x: 0, z: 0, px: 0, pz: 0, on: false, wet: 0 })); rig.body.updateWorldMatrix(true, false);
    for (const f of F) {
      const b = rig.bones[f.b]; p.copy(b.position).applyMatrix4(rig.body.matrixWorld); const sp = Math.hypot(p.x - f.px, p.z - f.pz) / dt; f.px = p.x; f.pz = p.z; const h = p.y - ground(p.x, p.z, O).y;
      if (h > 0.17 * rig.root.scale.x || sp > 2.2) { f.on = false; continue; } if (h > 0.14 * rig.root.scale.x || (f.on && Math.hypot(p.x - f.x, p.z - f.z) < 0.26) || Math.hypot(p.x - f.x, p.z - f.z) < 0.07) continue;
      f.on = true; f.x = p.x; f.z = p.z; if (g.world.props?.wet(p.x, p.z)) f.wet = 7; const s = this.soft(p.x, p.z); if (!s && f.wet <= 0) continue; z.set(0, 0, 1).applyQuaternion(b.quaternion).transformDirection(rig.body.matrixWorld); const yaw = Math.atan2(z.x, z.z), k = rig.root.scale.x, wild = g.world.wild ? g.world.wild(p.x, p.z) : 0, cx = p.x + Math.sin(yaw) * 0.055, cz = p.z + Math.cos(yaw) * 0.055;
      if (s) this.mark(cx, cz, yaw, 0.14 * k, 0.32 * k, s, 0, 1 - 0.55 * Math.min(1, Math.max(0, wild))); if (f.wet > 0) { this.mark(cx, cz, yaw, 0.12 * k, 0.28 * k, WET, -1, f.wet / 7); f.wet--; }
      const v = me ? g.pl.speed : at.v; if (here.name === 'snow' && s && v > 2.5) for (let i = 0; i < 3; i++) g.fx.one(p.x, O.y + 0.06, p.z, rnd(-0.8, 0.8), rnd(0.5, 1.5), rnd(-0.8, 0.8), rnd(0.08, 0.2), rnd(0.3, 0.6), '#eaf1f8', { grav: 5, drag: 2, al: 0.5, grow: 1.4 });
      else if (wild > 0.4 && v > 1.6) for (let i = 0; i < 2; i++) g.fx.one(p.x + rnd(-0.12, 0.12), O.y + 0.08, p.z + rnd(-0.12, 0.12), rnd(-0.9, 0.9), rnd(0.9, 2.1), rnd(-0.9, 0.9), rnd(0.08, 0.16), rnd(0.5, 0.9), here.name === 'forest' ? '#8f9a5a' : '#cdb47c', { kind: 1, grav: 6, drag: 2, grow: 1, spin: rnd(-6, 6), al: 0.9 }); // straw and leaves jump from under the sole
    }
  }
  update(dt, g) {
    if (dt < 0.002) return; const P = g.pl, shown = g.rig.root.visible; if (shown && !P.air && P.state !== 'dodge' && P.state !== 'dead') this.walker(g.rig, P.p, g, dt, true);
    const near = []; for (const f of g.foes) if (f.used && f.rig.root.visible) { const d = Math.hypot(f.p.x - P.p.x, f.p.z - P.p.z); if (d > 15) continue; near.push([d, f]); if (!LYING[f.state]) { f.p.v = Math.hypot(f.v.x, f.v.z); this.walker(f.rig, f.p, g, dt, false); } }
    let on = 0; this.list.forEach((t, i) => { if (t.life <= 0) return; t.life -= dt; on++; this.k.setX(i, t.a * Math.max(0, Math.min(1, t.life / t.max * 2.2))); }); if (on) this.k.needsUpdate = true; this.mesh.visible = on > 0; this.live = on;
    // grass: the monk, the place he has just left (it springs back a little late), and those nearest him
    const T = tread.value, k = Math.min(1, dt * 2.6); this.back.lerp(P.p, k); if (this.back.distanceTo(P.p) > 3) this.back.copy(P.p); T[0].set(P.p.x, P.p.y, P.p.z, shown && P.p.y - ground(P.p.x, P.p.z, O).y < 0.7 ? 1 : 0); T[1].set(this.back.x, this.back.y, this.back.z, shown ? 0.7 : 0);
    near.sort((a, b) => a[0] - b[0]); for (let i = 2; i < T.length; i++) { const f = near[i - 2]?.[1]; if (f) T[i].set(f.p.x, f.p.y, f.p.z, 1); else T[i].w = 0; }
  }
}
