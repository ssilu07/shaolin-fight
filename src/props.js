// Things that can be knocked over and broken: jars, firewood, market stalls, fences and straw. Pieces fall, bounce, and stay where they land.
import * as THREE from 'three';
import { mat, rng, surface, clamp } from './art.js';
import { Kit, stuffs } from './kit.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a), UP = V(0, 1, 0), O = {}, m4 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e1 = new THREE.Euler(), ax = V(), at = V(), sc = V(), none = new THREE.Matrix4().makeScale(0, 0, 0), col = new THREE.Color();
const SIDE = [[0, 0], [0.17, 0], [0.27, 0.16], [0.30, 0.34], [0.24, 0.54], [0.15, 0.62], [0.18, 0.67], [0.15, 0.68], [0.12, 0.6]].map(p => new THREE.Vector2(...p)), CLAY = ['#8a5a3e', '#6b4d3c', '#94694a'];
const white = g => { g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; };
const many = (g, m, n, shadow) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.castShadow = shadow; o.receiveShadow = true; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < n; i++) { o.setMatrixAt(i, none); o.setColorAt(i, col.set('#ffffff')); } return o; };

/** Loose pieces of one shape. The oldest is used again when all are lying about, so their number never grows. flat: how a piece lies when it comes to rest. */
class Bits {
  constructor(g, m, n, { flat = new THREE.Quaternion(), low = 0.03, bounce = 0.32, shadow = false } = {}) { this.mesh = many(g, m, n, shadow); Object.assign(this, { flat, low, bounce, i: 0, list: Array.from({ length: n }, () => ({ on: false, still: true, p: V(), v: V(), w: V(), s: V(1, 1, 1), q: new THREE.Quaternion() })) }); }
  put(i, p, q, s, color) { const b = this.list[i]; b.on = b.still = true; b.p.copy(p); b.q.copy(q); b.s.copy(s); b.v.set(0, 0, 0); this.mesh.setColorAt(i, col.set(color)); this.mesh.instanceColor.needsUpdate = true; this.draw(b, i); return b; }
  toss(x, y, z, vx, vy, vz, s, color, spin = 12) { const i = this.i = (this.i + 1) % this.list.length, b = this.put(i, at.set(x, y, z), q1.setFromEuler(e1.set(rnd(0, 6), rnd(0, 6), rnd(0, 6))), typeof s === 'number' ? sc.set(s, s, s) : s, color); this.kick(b, vx, vy, vz, spin); return b; }
  kick(b, vx, vy, vz, spin = 9) { b.still = false; b.t = 0; b.v.set(vx, vy, vz); b.w.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(spin); b.yaw = rnd(0, 6.28); }
  draw(b, i) { if (b.on) this.mesh.visible = true; this.mesh.setMatrixAt(i, b.on ? m4.compose(b.p, b.q, b.s) : none); this.mesh.instanceMatrix.needsUpdate = true; }
  clear() { this.list.forEach((b, i) => { if (b.on) { b.on = false; b.still = true; this.draw(b, i); } }); }
  update(dt, ground, feet) {
    this.mesh.visible = this.list.some(b => b.on); if (!this.mesh.visible) return; // nothing lying about costs nothing
    this.list.forEach((b, i) => {
      if (!b.on) return;
      if (b.still) { if (feet && Math.abs(b.p.x - feet.x) < 0.34 && Math.abs(b.p.z - feet.z) < 0.34 && Math.abs(b.p.y - feet.y) < 0.3) { const k = rnd(0.25, 0.6); this.kick(b, feet.vx * k + rnd(-0.6, 0.6), rnd(0.4, 1.3), feet.vz * k + rnd(-0.6, 0.6), 7); } else return; } // feet scatter what lies in their way
      b.t += dt; b.v.y -= 17 * dt; b.p.addScaledVector(b.v, dt); ground(b.p.x, b.p.z, O); const y = O.y + this.low * b.s.y, wet = O.kind === 'water' || O.kind === 'abyss' || O.kind === 'bush'; const w = b.w.length();
      if (w > 0.01) b.q.premultiply(q1.setFromAxisAngle(ax.copy(b.w).divideScalar(w), w * dt));
      if (wet) { if (b.p.y < O.y - 0.4) { b.on = false; b.still = true; } }
      else if (b.p.y <= y) { b.p.y = y; if (b.v.y < -1.4) { b.v.y *= -this.bounce; b.v.x *= 0.62; b.v.z *= 0.62; b.w.multiplyScalar(0.55); } else { b.v.y = 0; const f = Math.exp(-7 * dt); b.v.x *= f; b.v.z *= f; b.w.multiplyScalar(Math.exp(-12 * dt)); b.q.slerp(q2.setFromAxisAngle(UP, b.yaw).multiply(this.flat), 1 - Math.exp(-14 * dt)); if (Math.hypot(b.v.x, b.v.z) < 0.05 && w < 0.2) b.still = true; } }
      if (b.t > 6) b.still = true; this.draw(b, i);
    });
  }
}

/** A curved, uneven piece of a jar's side, lying about its own middle. */
function shard() { const g = new THREE.LatheGeometry(SIDE.slice(2, 5), 3, 0, 1).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getX(i), p.getZ(i)), r = Math.hypot(p.getX(i), p.getZ(i)), k = 0.5 + (a - 0.5) * (y > 0.5 ? 0.35 : y < 0.2 ? 0.8 : 1.05); p.setXYZ(i, Math.sin(k - 0.5) * r, y + (a - 0.5) * 0.09 - 0.34, Math.cos(k - 0.5) * r - 0.27); } g.deleteAttribute('uv'); g.computeVertexNormals(); return white(g); }
/** A low, round-shouldered heap of grain. */
function heap() { const g = new THREE.LatheGeometry([[0, 1], [0.16, 0.93], [0.4, 0.62], [0.66, 0.28], [0.88, 0.07], [1, -0.05]].reverse().map(p => new THREE.Vector2(...p)), 22), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), k = 1 + 0.2 * Math.sin(a * 2 + 1) + 0.1 * Math.sin(a * 5) + 0.05 * Math.sin(a * 9); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); return g; }
let clay = null;

export class Props {
  /** W: the place's group and fx come from the game; `solids` is the place's own list, `ground` its floor. */
  constructor(W, solids, ground, rough = false) {
    Object.assign(this, { group: new THREE.Group(), solids, ground, list: [], sheds: [], fx: null }); W.group.add(this.group); this.spec = []; this.r = rng(41);
    clay ||= surface({ side: THREE.DoubleSide, scale: 0.45 }); const LIE = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), DOWN = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2));
    this.shards = new Bits(shard(), clay, 150, { flat: LIE, low: 0.035 }); const rim = white(new THREE.LatheGeometry(SIDE.slice(4), 14)); rim.translate(0, -0.61, 0); this.rims = new Bits(rim, clay, 14, { low: 0.07, shadow: true }); this.feet = new Bits(white(new THREE.LatheGeometry(SIDE.slice(0, 3), 14)), clay, 14, { low: 0, bounce: 0.1, shadow: true });
    this.loose = [this.shards, this.rims, this.feet]; const disc = new THREE.CircleGeometry(1, 56).rotateX(-Math.PI / 2), dp = disc.attributes.position; for (let i = 1; i < dp.count - 1; i++) { const a = Math.atan2(dp.getX(i), dp.getZ(i)), k = 1 + 0.16 * Math.sin(a * 3 + 1) + 0.1 * Math.sin(a * 5); dp.setXYZ(i, dp.getX(i) * k, 0, dp.getZ(i) * k); } dp.setXYZ(dp.count - 1, dp.getX(1), 0, dp.getZ(1));
    this.pools = many(disc, new THREE.MeshBasicMaterial({ color: '#0b0d0e', transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 12, false); this.heaps = many(white(heap()), surface({ scale: 2, grain: 1, amount: 1.6 }), 12, false); this.stains = [this.pools, this.heaps].map(mesh => ({ mesh, i: 0, list: Array.from({ length: 12 }, () => null) }));
    if (rough) { const M = stuffs(), one = (kind, make) => { const K = new Kit(3); make(K); const g = K.list[0][1]; return new THREE.BufferGeometry().copy(g); }; this.planks = new Bits(one('wood', K => K.box('wood', 0.09, 0.04, 1, 0, 0, 0, '#ffffff')), M.wood, 90, { low: 0.03, shadow: true }); this.logs = new Bits(one('wood', K => K.cyl('wood', 0.09, 0.085, 1, 0, 0, 0, '#ffffff', 9)), M.wood, 60, { flat: DOWN, low: 0.09, bounce: 0.25, shadow: true }); this.loose.push(this.planks, this.logs); }
    for (const b of this.loose) this.group.add(b.mesh); this.group.add(this.pools, this.heaps);
  }
  solid(p, o) { p.solid = { x: p.x, z: p.z, y: 0, prop: p, ...o }; this.solids.push(p.solid); this.list.push(p); return p; }
  /** A clay jar. hold: 'water', 'grain' or nothing. */
  jar(x, z, k = 1, hold = null) { const p = this.solid({ kind: 'jar', x, z, k, hold, yaw: this.r() * 6.28, tone: CLAY[(this.r() * 3) | 0] }, { r: 0.29 * k, h: 0.7 * k }); return p; }
  /** A stack of firewood, six logs wide; `a` turns it. */
  stack(x, z, a) { const p = this.solid({ kind: 'logs', x, z, logs: [] }, { r: 0.62, h: 0.75 }), r = this.r; const y0 = this.ground(x, z, O).y; for (let j = 0; j < 4; j++) for (let i = 0; i < 6 - j; i++) p.logs.push({ p: V(x + Math.cos(a) * (i - 2.5 + j / 2) * 0.19, y0 + 0.1 + j * 0.165, z - Math.sin(a) * (i - 2.5 + j / 2) * 0.19), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, a, 0, 'YXZ')), s: V(1 + r() * 0.1, 0.94 + r() * 0.1, 1 + r() * 0.1), c: r() < 0.5 ? '#a88058' : '#96704c' }); return p; }
  /** A market stall: posts, a counter with baskets, and a cloth roof that comes down when it breaks. */
  stall(x, z, a, cloth) {
    const p = this.solid({ kind: 'stall', x, z, a, wob: 0 }, { r: 1.15, h: 2 }), K = new Kit(12), R = new Kit(13); for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.cyl('wood', 0.05, 0.06, sz < 0 ? 2.5 : 2.15, sx * 1.35, 1.15, sz * 0.75, '#937252', 7); K.box('wood', 2.8, 0.08, 1.2, 0, 0.82, 0.1, '#a48460'); for (let i = 0; i < 9; i++) K.cyl('thatch', 0.17, 0.12, 0.17, -1.1 + (i % 5) * 0.52, 0.94, -0.12 + Math.floor(i / 5) * 0.42, '#c8a870', 10);
    const g = new THREE.BoxGeometry(3, 0.03, 1.95, 12, 1, 6); R.add('paint', g, X => Math.floor((X + 9) * 1.7) % 2 ? cloth : '#c8b894'); p.body = K.mesh(); p.roof = R.mesh(); p.flat = p.roof.geometry; p.heap = p.flat.clone(); const h = p.heap.attributes.position; for (let i = 0; i < h.count; i++) { const X = h.getX(i), Z = h.getZ(i); h.setY(i, h.getY(i) + 0.16 * Math.sin(X * 2.6 + 1) * Math.cos(Z * 2.9) + 0.07 * Math.sin(X * 6 + Z * 4) + 0.12); } p.heap.computeVertexNormals();
    p.top = new THREE.Group(); p.top.add(p.body, p.roof); p.top.position.set(x, this.ground(x, z, O).y, z); p.top.rotation.y = a; this.group.add(p.top); return p;
  }
  /** One length of fence beside the street, seen but not walked into. */
  fence(x, z, s) { const p = { kind: 'fence', x, z, s }, K = new Kit(30 + this.list.length), r = this.r; for (let k = -4; k <= 4; k++) K.cyl('wood', 0.035, 0.045, 1.25 + r() * 0.3, r() * 0.05, 0.62, k * 0.27, '#a58560', 6, (r() - 0.5) * 0.12, (r() - 0.5) * 0.12); for (const y of [0.45, 0.95]) K.box('wood', 0.05, 0.07, 2.5, -s * 0.05, y, 0, '#927250'); p.body = K.mesh(); p.body.position.set(x, 0, z); this.group.add(p.body); this.list.push(p); return p; }
  /** Straw, drawn by the place itself: it gives way under a falling body. */
  straw(s) { this.list.push({ kind: 'hay', x: s.x, z: s.z, solid: s }); s.prop = this.list.at(-1); }

  reset() {
    for (const b of this.loose) b.clear(); for (const s of this.stains) { s.list.fill(null); s.mesh.visible = false; for (let i = 0; i < 12; i++) s.mesh.setMatrixAt(i, none); s.mesh.instanceMatrix.needsUpdate = true; } const jars = this.list.filter(p => p.kind === 'jar');
    if (!this.pots && jars.length) { this.pots = many(white(new THREE.LatheGeometry(SIDE, 18)), clay, jars.length, true); this.group.add(this.pots); jars.forEach((p, i) => { p.i = i; this.pots.setColorAt(i, col.set(p.tone)); }); }
    let n = 0; for (const p of this.list) { p.broken = false; p.hp = { jar: 1, logs: 14, stall: 26, fence: 1 }[p.kind] || 1; p.lean = p.push = 0; p.dx = 1; p.dz = 0; p.fall = false; p.wob = 0; if (p.solid) p.solid.off = false; if (p.kind === 'jar') this.drawJar(p); else if (p.kind === 'logs') { p.first = n; for (const l of p.logs) this.logs.put(n++, l.p, l.q, l.s, l.c); } else if (p.kind === 'stall') { p.body.visible = true; p.top.rotation.z = 0; p.roof.geometry = p.flat; p.roof.position.set(0, 2.38, 0); p.roof.rotation.set(0.2, 0, 0); p.drop = 0; } else if (p.kind === 'fence') p.body.visible = true; }
  }
  drawJar(p) { if (p.i === undefined) return; const y = p.y0 ??= this.ground(p.x, p.z, O).y + 0.02; if (p.broken) this.pots.setMatrixAt(p.i, none); else { const e = 0.17 * p.k * clamp(p.lean * 4, -1, 1); q1.setFromAxisAngle(ax.set(p.dz, 0, -p.dx), p.lean); at.set(-p.dx * e, 0, -p.dz * e).applyQuaternion(q1); m4.compose(at.set(p.x + p.dx * e + at.x, y + at.y, p.z + p.dz * e + at.z), q1.multiply(q2.setFromAxisAngle(UP, p.yaw)), sc.setScalar(p.k)); this.pots.setMatrixAt(p.i, m4); } this.pots.instanceMatrix.needsUpdate = true; } // it tips over the edge of its foot
  /** What can be lifted from p: a jar, or the uppermost log at hand. */
  near(p) {
    let best = null, q = 9; for (const j of this.list) if (j.kind === 'jar' && !j.broken && !j.fall) { const d = Math.hypot(j.x - p.x, j.z - p.z) - j.solid.r; if (d < 0.75 && d < q && Math.abs((j.y0 || 0) - p.y) < 0.6) { q = d; best = { kind: 'jar', x: j.x, z: j.z, prop: j }; } }
    if (best || !this.logs) return best; q = -9; this.logs.list.forEach((b, i) => { if (!b.on || !b.still || b.p.y - p.y > 1.2 || b.p.y < p.y - 0.4) return; const d = Math.hypot(b.p.x - p.x, b.p.z - p.z); if (d < 1.35 && b.p.y * 3 - d > q) { q = b.p.y * 3 - d; best = { kind: 'log', x: b.p.x, z: b.p.z, i }; } }); return best;
  }
  /** Take it from its place. The body returned is drawn alone, wherever it is carried. */
  take(w) {
    const lone = (g, m, color, s) => { const o = many(g, m, 1, true); o.setMatrixAt(0, m4.identity()); o.setColorAt(0, col.set(color)); o.scale.copy(s); o.visible = false; this.group.add(o); return o; };
    if (w.kind === 'jar') { const p = w.prop; if (p.broken) return null; p.broken = true; p.solid.off = true; this.drawJar(p); return { kind: 'jar', k: p.k, hold: p.hold, tone: p.tone, mesh: lone(this.pots.geometry, clay, p.tone, sc.setScalar(p.k)) }; }
    const b = this.logs.list[w.i]; if (!b.on) return null; b.on = false; this.logs.draw(b, w.i); this.logs.mesh.getColorAt(w.i, col); const tone = '#' + col.getHexString(); for (const p of this.list) if (p.kind === 'logs' && !p.broken && p.logs.every((_, i) => !this.logs.list[p.first + i].on)) { p.broken = true; p.solid.off = true; }
    return { kind: 'log', i: w.i, tone, s: b.s.clone(), mesh: lone(this.logs.mesh.geometry, this.logs.mesh.material, tone, b.s) };
  }
  shatter(it, x, y, z, vx, vz) { this.smash({ kind: 'jar', x, z, alt: Math.max(this.ground(x, z, O).y, y - 0.3), k: it.k, hold: it.hold, tone: it.tone, lean: 0, dx: 0, dz: 0 }, vx, vz, 1.4); }
  drop(it, vx, vz) { this.logs.kick(this.logs.put(it.i, it.p, it.mesh.quaternion, it.s, it.tone), vx, 0.8, vz, 3); }
  solidAt(p) { for (const s of this.list) if (!s.broken && s.solid && s.kind !== 'hay' && Math.hypot(s.x - p.x, s.z - p.z) < s.solid.r + 0.1 && p.y < this.ground(s.x, s.z, O).y + s.solid.h) return s; return null; }
  /** Is there spilt water here? */
  wet(x, z) { for (const d of this.stains[0].list) if (d && d.t > 0.3 && Math.hypot(d.x - x, d.z - z) < d.r * 0.9) return true; return false; }
  stain(k, x, z, r, h, color) { const s = this.stains[k], i = s.i = (s.i + 1) % 12; s.mesh.visible = true; s.list[i] = { x, y: this.ground(x, z, O).y + 0.025, z, r, h, t: 0, a: rnd(0, 6.28) }; if (color) { s.mesh.setColorAt(i, col.set(color)); s.mesh.instanceColor.needsUpdate = true; } }

  /** Break it, with the blow going along (dx, dz). */
  smash(p, dx, dz, power = 1) {
    if (p.broken || p.kind === 'hay') return false; p.broken = true; if (p.solid) p.solid.off = true; const g = this.host, fx = g.fx, q = Math.hypot(dx, dz) || 1, y = p.alt ?? this.ground(p.x, p.z, O).y, pw = 0.8 + power * 1.4; dx /= q; dz /= q;
    if (p.kind === 'jar') {
      const k = p.k, lx = p.x + p.dx * 0.3 * Math.sin(p.lean), lz = p.z + p.dz * 0.3 * Math.sin(p.lean); this.drawJar(p); for (let i = 0; i < 13; i++) { const a = i / 13 * 6.28 + rnd(-0.2, 0.2), h = rnd(0.12, 0.6) * k, v = rnd(0.6, 2.2); this.shards.toss(lx + Math.sin(a) * 0.24 * k, y + h, lz + Math.cos(a) * 0.24 * k, Math.sin(a) * v + dx * pw * rnd(0.4, 1.5), rnd(0.8, 2.9) + pw * 0.4, Math.cos(a) * v + dz * pw * rnd(0.4, 1.5), k * rnd(0.45, 1.05), p.tone); }
      const roll = Math.random() < 0.5 ? 1 : -1; this.rims.toss(lx, y + 0.6 * k, lz, dx * pw * 0.9 + dz * roll * 2.2, 2.4, dz * pw * 0.9 - dx * roll * 2.2, k, p.tone, 6); if (p.lean < 0.5 && p.hold !== 'grain') this.feet.toss(p.x, y + 0.05, p.z, dx * 0.3, 0.2, dz * 0.3, k, p.tone, 1);
      for (let i = 0; i < 10; i++) { const a = rnd(0, 6.28), v = rnd(1, 4); fx.one(lx, y + rnd(0.1, 0.6), lz, Math.cos(a) * v + dx * 2, rnd(1, 4), Math.sin(a) * v + dz * 2, rnd(0.03, 0.08), 0.7, p.tone, { kind: 2, grav: 15, drag: 0.6, spin: 14, al: 1 }); } fx.dust(lx, y, lz, 5, 0.7, '#b59a80');
      if (p.hold === 'water') { for (let i = 0; i < 22; i++) { const a = rnd(0, 6.28), v = rnd(0.4, 2.6); fx.one(lx, y + rnd(0.15, 0.5), lz, Math.cos(a) * v + dx * pw, rnd(0.8, 3.4), Math.sin(a) * v + dz * pw, rnd(0.06, 0.17), rnd(0.35, 0.65), i % 3 ? '#a9c4cf' : '#6f96a6', { grav: 14, drag: 0.6, grow: 0.7, al: 0.7 }); } this.stain(0, lx + dx * 0.25, lz + dz * 0.25, 0.85 * k, 1); g.say('splash', p, { gain: 0.35, rate: 1.5 }); }
      else if (p.hold === 'grain') { for (let i = 0; i < 26; i++) { const a = rnd(0, 6.28), v = rnd(0.3, 2.4); fx.one(lx, y + rnd(0.2, 0.55), lz, Math.cos(a) * v + dx * pw, rnd(0.6, 3), Math.sin(a) * v + dz * pw, rnd(0.025, 0.05), rnd(0.5, 0.8), i % 2 ? '#d2b478' : '#a98a55', { kind: 2, grav: 14, drag: 0.5, al: 1 }); } this.stain(1, lx + dx * 0.12, lz + dz * 0.12, 0.34 * k, 0.15 * k, '#b3935c'); }
      g.say('clay', p); g.shake(0.08);
    } else if (p.kind === 'logs') { p.logs.forEach((l, i) => { const b = this.logs.list[p.first + i], k = rnd(0.5, 1.6) * pw; if (b.on) this.logs.kick(b, dx * k + rnd(-1.1, 1.1), rnd(0.6, 2.4) + pw * 0.4, dz * k + rnd(-1.1, 1.1), 6); }); g.say('wood', p); g.say('wood', p, { delay: 0.16, gain: 0.6, rate: 0.85 }); fx.dust(p.x, y, p.z, 8, 0.9, '#a99474'); g.shake(0.15); }
    else if (p.kind === 'stall') {
      p.body.visible = false; const c = Math.cos(p.a), s = Math.sin(p.a), way = (X, Z) => [p.x + X * c + Z * s, p.z - X * s + Z * c]; for (const X of [-1.35, 1.35]) for (const Z of [-0.75, 0.75]) { const [wx, wz] = way(X, Z); for (const h of [0.6, 1.6]) this.planks.toss(wx, y + h, wz, dx * pw * rnd(0.2, 1) + rnd(-0.8, 0.8), rnd(0.3, 1.6), dz * pw * rnd(0.2, 1) + rnd(-0.8, 0.8), V(1.1, 2, rnd(0.85, 1.15)), '#937252', 4); } for (let i = 0; i < 9; i++) { const [wx, wz] = way(rnd(-1.2, 1.2), rnd(-0.4, 0.6)); this.planks.toss(wx, y + 0.85, wz, dx * pw * rnd(0.3, 1.4) + rnd(-1, 1), rnd(0.8, 3), dz * pw * rnd(0.3, 1.4) + rnd(-1, 1), V(rnd(1.4, 2.6), 1.2, rnd(0.5, 1.2)), '#a48460', 8); }
      for (let i = 0; i < 18; i++) { const [wx, wz] = way(rnd(-1.2, 1.2), rnd(-0.4, 0.4)), t = i % 3; fx.one(wx, y + 1, wz, dx * pw + rnd(-1.6, 1.6), rnd(1, 3.4), dz * pw + rnd(-1.6, 1.6), rnd(0.09, 0.14), 1, ['#c7583a', '#d8a544', '#7f9a48'][t], { grav: 14, drag: 0.4, al: 1, kind: 2, spin: 6 }); } p.drop = 0.001; g.say('wood', p); g.say('heavy', p, { delay: 0.1, gain: 0.5 }); g.say('cloth', p, { delay: 0.14, gain: 1.4 }); fx.dust(p.x, y, p.z, 14, 1.2, '#b3a081'); g.shake(0.25);
    } else if (p.kind === 'fence') { p.body.visible = false; for (let k = -4; k <= 4; k++) this.planks.toss(p.x, y + 0.6, p.z + k * 0.27, dx * rnd(0.6, 2) + rnd(-0.4, 0.4), rnd(0.5, 2.2), dz * rnd(0.2, 1) + rnd(-0.6, 0.6), V(0.8, 1.4, rnd(0.6, 1.2)), '#a58560', 7); g.say('wood', p); fx.dust(p.x, y, p.z, 6, 0.8); g.shake(0.12); }
    g.score += p.kind === 'jar' ? 10 : 25; return true;
  }
  strawFly(x, y, z, dx = 0, dz = 0, n = 20) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), v = rnd(0.4, 2.4); this.host.fx.one(x + Math.cos(a) * 0.3, y + rnd(0.2, 0.9), z + Math.sin(a) * 0.3, Math.cos(a) * v + dx, rnd(1, 3.6), Math.sin(a) * v + dz, rnd(0.14, 0.3), rnd(0.8, 1.5), i % 2 ? '#e0c488' : '#c2a05e', { kind: 1, grav: 4, drag: 2.2, grow: 1, spin: rnd(-7, 7), al: 1 }); } this.host.say('cloth', { x, y, z }, { gain: 1.5, rate: 0.8 }); }
  /** A blow of the staff or foot reaches (dx, dz) ahead. Returns whether anything was touched. */
  struck(P, fx, fz, m) { let n = 0; if (P.y > 2.5) return n; for (const p of this.list) { if (p.broken) continue; const dx = p.x - P.x, dz = p.z - P.z, q = Math.hypot(dx, dz) || 1, r = p.solid?.r || 0.3; if (q > m.range - 0.35 + r || (dx * fx + dz * fz) / q < Math.cos(Math.min(m.arc, 3) / 2)) continue; n++; this.damage(p, m.dmg, fx * 0.7 + dx / q * 0.3, fz * 0.7 + dz / q * 0.3, m.fling ? 2 : 1); } return n; }
  damage(p, dmg, dx, dz, power) { if (p.broken) return; if (p.kind === 'hay') { this.strawFly(p.x - dx * 0.5, 0.2, p.z - dz * 0.5, dx, dz, 12); return; } p.hp -= dmg; if (p.hp <= 0) this.smash(p, dx, dz, power); else { p.wob = 1; this.host.say('wood', p, { gain: 0.6 }); this.host.fx.hit(p.x - dx * 0.8, 0.9, p.z - dz * 0.8, 0.5); } }
  blast(c, R) { for (const p of this.list) { const dx = p.x - c.x, dz = p.z - c.z; if (Math.abs(c.y) < 2 && Math.hypot(dx, dz) < R + 0.3) this.damage(p, 40, dx, dz, 2); } }
  /** A body in the air meets something. Returns how much of its speed is left, or null where nothing gives way. */
  meet(s, f) { const p = s.prop; if (f.p.y > (s.h || 1) + 0.25) return 1; if (p.kind === 'hay') { this.strawFly(f.p.x, f.p.y * 0.5, f.p.z, f.v.x * 0.2, f.v.z * 0.2); return 0.25; } this.smash(p, f.v.x, f.v.z, 2); return { jar: 0.85, logs: 0.6, stall: 0.45 }[p.kind] ?? 0.8; }
  /** A body comes down here: whatever is under it breaks. */
  land(x, z, vx, vz) { for (const p of this.list) if (!p.broken && p.kind !== 'hay' && Math.hypot(p.x - x, p.z - z) < (p.solid?.r || 0.4) + 0.65) this.smash(p, vx || p.x - x, vz || p.z - z, 1.2); }
  /** It is thrown against the side of the street. */
  side(p) { for (const f of this.list) if (f.kind === 'fence' && !f.broken && Math.abs(f.z - p.z) < 1.4 && f.x * p.x > 0 && Math.abs(f.x - p.x) < 1.6) this.smash(f, f.s, 0, 1); }

  update(dt, g) {
    const P = g.pl, foot = !P.air && P.speed > 0.6 ? { x: P.p.x, y: P.p.y, z: P.p.z, vx: P.v.x, vz: P.v.z } : null; for (const b of this.loose) b.update(dt, this.ground, foot);
    for (const p of this.list) {
      if (p.kind === 'stall') { if (p.wob > 0) { p.wob = Math.max(0, p.wob - dt * 2.2); p.top.rotation.z = Math.sin(p.wob * 24) * 0.05 * p.wob; } if (p.drop && p.drop < 1) { p.drop = Math.min(1, p.drop + dt * 1.9); const k = p.drop * p.drop; if (p.drop > 0.8) p.roof.geometry = p.heap; p.roof.position.y = 2.38 + (0.06 - 2.38) * k; p.roof.rotation.set(0.2 * (1 - k), 0.12 * k, Math.sin(p.drop * Math.PI) * 0.28); } continue; }
      if (p.kind !== 'jar' || p.broken) continue;
      if (!p.fall && Math.abs(p.x - P.p.x) < 14 && Math.abs(p.z - P.p.z) < 14) { this.bump(p, P.p, P.v, 0.42, P.air, dt); for (const f of g.foes) if (f.used && (f.alive || f.state === 'dead') && f.state !== 'fly' && f.state !== 'sleep') { this.bump(p, f.p, f.v, 0.4, false, dt); if (p.fall || p.broken) break; } }
      if (p.broken) continue; if (p.fall) { p.push += Math.sin(Math.max(0.15, p.lean)) * 15 * dt; p.lean += p.push * dt; if (p.lean > 1.25) { this.smash(p, p.dx, p.dz, 0.7); continue; } this.drawJar(p); }
      else if (p.lean || p.push) { p.push += (-170 * p.lean - 5 * p.push) * dt; p.lean += p.push * dt; if (Math.abs(p.lean) < 0.003 && Math.abs(p.push) < 0.03) p.lean = p.push = 0; this.drawJar(p); }
    }
    for (const s of this.stains) s.list.forEach((d, i) => { if (!d || d.t >= 1) return; d.t = Math.min(1, d.t + dt * 1.6); const k = 1 - (1 - d.t) ** 3; s.mesh.setMatrixAt(i, m4.compose(at.set(d.x, d.y, d.z), q1.setFromAxisAngle(UP, d.a), sc.set(d.r * k, d.h * k, d.r * k))); s.mesh.instanceMatrix.needsUpdate = true; });
  }
  /** A walker brushes past and it rocks; a runner sends it over; anything faster goes straight through it. */
  bump(p, b, v, r, air, dt) { if (air || Math.abs(b.y - (p.y0 || 0)) > 0.6) return; const dx = p.x - b.x, dz = p.z - b.z, q = Math.hypot(dx, dz) || 1, R = p.solid.r + r + 0.07; if (q > R) return; const into = (v.x * dx + v.z * dz) / q; if (into > 6.2) return void this.smash(p, v.x, v.z, 1.2); if (into > 3.7) { p.fall = true; p.solid.off = true; p.dx = dx / q; p.dz = dz / q; p.lean = Math.abs(p.lean); p.push = 1.2 + into * 0.25; this.host.say('clay', p, { gain: 0.3, rate: 0.7 }); return; } if (into > 0.5 && Math.abs(p.push) < 0.4 && Math.abs(p.lean) < 0.03) { p.dx = dx / q; p.dz = dz / q; p.push = 0.5 + into * 0.35; this.host.say('clay', p, { gain: 0.14, rate: 0.6 }); } }
}
