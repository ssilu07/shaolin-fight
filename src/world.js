// The temple: courtyard, gate, pond, great stairs and the bell pavilion.
// North is -Z. The courtyard is at y=0; the stairs climb to a terrace at y=9.
import * as THREE from 'three';
import { Props } from './props.js';
import { Collector, zone, mat, rng, lerp, clamp, wind, surface, worldTex } from './art.js';

export const TOP = 9, POND = { x: 10.2, z: -7.4, rx: 4, rz: 3 }, STAIR = { x: 4.3, z0: -12, z1: -30 }, BELL = { x: 0, z: -44.6, r: 1.75 }, LOG = { z: -38.6, pivot: TOP + 6.2, len: 4.85 };
const TEAL = '#2f7a72', TEAL_D = '#1f5852', RED = '#b8433a', RED_D = '#84302c', STONE = '#b7b4a4', STONE_D = '#85867f', WOOD = '#8a4a2c';

export const inPond = (x, z, m = 0) => ((x - POND.x) / (POND.rx + m)) ** 2 + ((z - POND.z) / (POND.rz + m)) ** 2 < 1;
const hill = z => lerp(4.3, TOP - 0.2, clamp((-12 - z) / 18, 0, 1));
/** Ground height and surface under a point. */
export function ground(x, z, out = {}) {
  out.kind = 'stone'; out.y = 0; out.wood = false;
  if (z > STAIR.z0) { if (inPond(x, z)) { out.kind = 'water'; out.y = -0.5; } else if (Math.abs(x) > 17 || z > 27) { out.kind = 'abyss'; out.y = -30; } }
  else if (z > STAIR.z1) { if (Math.abs(x) < 4.9) { out.kind = 'stairs'; out.y = clamp((-12 - z) * 0.5 + 0.13, 0, TOP); } else if (Math.abs(x) < 17) { out.kind = 'bush'; out.y = hill(z); } else { out.kind = 'abyss'; out.y = -30; } }
  else if (Math.abs(x) < 15.2 && z > -51.5) out.y = TOP; else { out.kind = 'abyss'; out.y = -30; }
  return out;
}
export const solids = []; // {x,z,r} pillars that stop walkers
/** Keep a walking body inside the playable floor. `pz` is where it stood before the step. */
export function confine(p, pz, r = 0.4) {
  if (pz > STAIR.z0) {
    p.x = clamp(p.x, -15.4 + r, 15.4 - r); p.z = Math.min(p.z, 15.2 - r + (p.gate ? 14 : 0)); if (p.gate && p.z > 14) p.x = clamp(p.x, -2.2, 2.2);
    if (Math.abs(p.x) > STAIR.x - r) { if (p.z < STAIR.z0 + 0.5 + r) { if (Math.abs(p.x) < STAIR.x + 0.4 && pz < STAIR.z0 + 0.6 + r) p.x = Math.sign(p.x) * (STAIR.x - r); else p.z = STAIR.z0 + 0.5 + r; } }
    if (inPond(p.x, p.z, 0.45 + r)) { const a = Math.atan2((p.z - POND.z) / (POND.rz + 0.45 + r), (p.x - POND.x) / (POND.rx + 0.45 + r)); p.x = POND.x + Math.cos(a) * (POND.rx + 0.46 + r); p.z = Math.max(STAIR.z0 + 0.5 + r, POND.z + Math.sin(a) * (POND.rz + 0.46 + r)); }
  } else if (pz > STAIR.z1) p.x = clamp(p.x, -STAIR.x + r, STAIR.x - r);
  else { p.x = clamp(p.x, -13.6 + r, 13.6 - r); p.z = Math.max(p.z, -50 + r); if (Math.abs(p.x) > STAIR.x - r && p.z > STAIR.z1 - 0.5 - r) { if (Math.abs(p.x) < STAIR.x + 0.4 && pz > STAIR.z1 - 0.6 - r) p.x = Math.sign(p.x) * (STAIR.x - r); else p.z = STAIR.z1 - 0.5 - r; } }
  for (const s of solids) { if (s.off || (s.y > 1) !== (p.y > 5)) continue; const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz), R = s.r + r; if (d < R && d > 1e-4) { p.x = s.x + dx / d * R; p.z = s.z + dz / d * R; } }
}
/** Would the camera be inside something here? */
export function camHits(x, y, z) {
  for (const s of solids) if (!s.off && s.r < 0.7 && y > (s.y > 1 ? TOP : -1) && y < (s.y > 1 ? TOP + 7 : s.h || 2.3) && Math.hypot(x - s.x, z - s.z) < s.r + 0.12) return true; // posts and training dummies
  if (z > STAIR.z0) return y < 0.25 || (Math.abs(x) > 15.1 && y < 4.6) || (z > 14.7 && y < 5.5);
  if (z > STAIR.z1) return Math.abs(x) < 5.4 ? y < (-12 - z) * 0.5 + 0.5 : y < hill(z) + 1.5;
  return y < TOP + 0.3 || Math.hypot(x - BELL.x, z - BELL.z) < 2.1 && y < TOP + 5.6;
}

/** Curved tile roof panel. fn(u -1..1, v 0 ridge..1 eave) gives the surface. */
export function roofPanel(C, fn, rolls, color = TEAL, nv = 7, tip = [TEAL_D, '#3f978b']) {
  const cols = rolls * 5, pos = [], idx = [], v = new THREE.Vector3();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= cols; i++) { fn((i / cols) * 2 - 1, j / nv, v); const k = (i % 5) / 5, b = i % 5 === 0 ? 0 : Math.sin(k * Math.PI); pos.push(v.x, v.y + (k > 0.1 ? b * 0.12 : 0), v.z); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i, b = a + 1, c = a + cols + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  if (g.attributes.normal.getY(Math.floor(cols / 2)) < 0) { g.index.array.reverse(); g.computeVertexNormals(); }
  C.add(g, color, null, 0.02);
  for (let i = 0; i < rolls; i++) { fn(((i + 0.5) / rolls) * 2 - 1, 1, v); C.ball(0.09, 0.09, 0.06, v.x, v.y + 0.04, v.z, tip[i % 2], 6); }
}
const sideRoof = (len, w, h, x, y, z, along, dir) => (u, v, o) => { const a = u * len / 2, b = dir * v * w, yy = y + h * (1 - v) ** 1.25; return along === 'x' ? o.set(x + a, yy, z + b) : o.set(x + b, yy, z + a); };
function gableRoof(C, len, w, h, x, y, z, along) { const rolls = Math.round(len / 0.36); for (const d of [-1, 1]) roofPanel(C, sideRoof(len, w, h, x, y, z, along, d), rolls, TEAL, 4); along === 'x' ? C.box(len + 0.2, 0.26, 0.3, x, y + h + 0.1, z, TEAL_D) : C.box(0.3, 0.26, len + 0.2, x, y + h + 0.1, z, TEAL_D); }

function lion(C, x, z, face, y0 = 0) {
  const G = '#8d958f', L = '#a5aca2', D = '#6d7672', r = rng(5), put = (rx, ry, rz, a, b, c, col, s = 10) => C.ball(rx, ry, rz, x + a * face, y0 + 1.55 + b, z + c, col, s);
  C.box(2.3, 0.35, 2.7, x, y0 + 0.17, z, STONE_D).box(1.95, 0.22, 2.35, x, y0 + 0.45, z, G).box(1.7, 0.6, 2.1, x, y0 + 0.82, z, STONE_D).box(1.95, 0.16, 2.35, x, y0 + 1.18, z, G).box(2.15, 0.22, 2.55, x, y0 + 1.37, z, L);
  put(0.52, 0.5, 0.62, 0, 0.42, -0.45, G); put(0.46, 0.72, 0.42, 0, 0.82, 0.05, G); put(0.36, 0.42, 0.3, 0, 0.95, 0.32, L);
  for (const s of [-1, 1]) { put(0.17, 0.55, 0.18, s * 0.3, 0.42, 0.5, G); put(0.2, 0.13, 0.27, s * 0.3, 0.05, 0.66, L); put(0.24, 0.32, 0.45, s * 0.46, 0.27, -0.4, L); put(0.18, 0.11, 0.3, s * 0.48, 0.05, 0.02, G); }
  put(0.44, 0.42, 0.42, 0, 1.6, 0.3, G, 12); put(0.27, 0.2, 0.26, 0, 1.5, 0.64, L); put(0.13, 0.08, 0.1, 0, 1.62, 0.86, D); put(0.22, 0.07, 0.2, 0, 1.36, 0.66, '#3e4644'); put(0.22, 0.08, 0.22, 0, 1.28, 0.6, L);
  for (const s of [-1, 1]) { put(0.09, 0.09, 0.07, s * 0.17, 1.74, 0.64, L); put(0.045, 0.045, 0.04, s * 0.17, 1.74, 0.7, '#2f3735'); put(0.14, 0.05, 0.08, s * 0.18, 1.85, 0.6, G); put(0.1, 0.13, 0.06, s * 0.42, 1.84, 0.28, L); }
  for (let i = 0; i < 74; i++) { const a = r() * 6.283, t = r() * 2.1 - 0.25, R = 0.45 + 0.05 * r(), px = Math.sin(a) * R * Math.cos(t * 0.6), pz = 0.12 - Math.abs(Math.cos(a)) * R * 0.75; put(0.1, 0.1, 0.1, px, 1.55 + Math.sin(t) * 0.42 - (r() < 0.35 ? 0.4 : 0), pz, r() < 0.5 ? L : D, 7); }
  for (let i = 0; i < 9; i++) put(0.13 - i * 0.004, 0.13, 0.12, Math.sin(i * 0.8) * 0.12, 0.35 + i * 0.13, -1.0 + Math.sin(i * 0.4) * 0.12, i % 2 ? L : G, 7);
}

function dummyGeometry() {
  const C = new Collector(8); C.cyl(0.2, 0.24, 2.35, 0, 1.18, 0, '#93502f', 14).cyl(0.17, 0.2, 0.06, 0, 2.38, 0, '#c98d58', 14);
  for (const y of [0.72, 1.32, 2.1]) C.cyl(0.235, 0.235, 0.05, 0, y, 0, '#5b2c1c', 14);
  for (const [y, a] of [[1.78, 0.5], [1.68, -0.5], [1.2, 0.05], [0.95, 2.4]]) { const c = new THREE.CylinderGeometry(0.035, 0.055, 0.62, 8); c.translate(0, 0.42, 0); C.add(c, '#b5703f', mat(0, y, 0, Math.PI / 2, a)); }
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.78; C.box(0.13, 0.13, 0.8, Math.sin(a) * 0.4, 0.08, Math.cos(a) * 0.4, '#6d3823', a); const b = new THREE.BoxGeometry(0.08, 0.7, 0.08); C.add(b, '#7f4329', mat(Math.sin(a) * 0.42, 0.34, Math.cos(a) * 0.42, -0.7, a)); }
  return C.geometry();
}

/** Trees and bushes. Trunks and boughs are real geometry, foliage is cards of photographed sprays (tools/scenery), each card growing out of its bough. */
const SPRAY = [[0, 0.5], [0.5, 0.5], [0, 0], [0.5, 0]], UP = new THREE.Vector3(0, 1, 0);
export class Foliage {
  constructor() { this.z = new Map(); this.r = rng(77); }
  /** One spray from p towards d. `o` is the middle of the crown: it sets the soft shading and how deep in shade the card sits. */
  spray(p, d, size, kind, tint, o, R, wide = 1) {
    const key = zone(o.x, o.z); if (!this.z.has(key)) this.z.set(key, { p: [], n: [], c: [], u: [] }); const Q = this.z.get(key), r = this.r, a = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5), n = new THREE.Vector3(), [u0, v0] = SPRAY[kind];
    if (kind === 2) a.set(d.z, (r() - 0.5) * 0.5, -d.x); a.addScaledVector(d, -a.dot(d)).normalize().multiplyScalar(size * 0.5 * wide); const flip = r() < 0.5 ? 1 : -1;
    for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) {
      const x = p.x + a.x * u + d.x * size * v, y = p.y + a.y * u + d.y * size * v - v * v * size * 0.10, z = p.z + a.z * u + d.z * size * v;
      n.set((x - o.x) / R.x, (y - o.y) / R.y, (z - o.z) / R.z); const depth = clamp(n.length(), 0, 1.15), sh = (0.26 + 0.78 * depth * depth) * (0.82 + 0.26 * clamp(n.y, -0.7, 0.8)); n.normalize(); n.y += 0.35;
      Q.p.push(x, y, z); Q.n.push(n.x, n.y, n.z); Q.c.push(tint.r * sh, tint.g * sh, tint.b * sh); Q.u.push(u0 + (u * flip + 1) / 4 * 0.98 + 0.005, v0 + v * 0.49 + 0.005);
    }
  }
  tint(warm, light) { const r = this.r, k = light * 0.60 * (0.82 + r() * 0.36), w = warm + (r() - 0.5) * 0.2; return new THREE.Color(k * (0.86 + w), k, k * (0.62 - w * 0.4)); }
  /** Low bush: many shoots from the ground up. */
  clump(x, y, z, rx, ry, rz, n, kind = 1, light = 1) {
    const r = this.r, o = new THREE.Vector3(x, y - ry * 0.25, z), R = new THREE.Vector3(rx, ry, rz), p = new THREE.Vector3(), d = new THREE.Vector3(), sz = (rx + ry + rz) / 3;
    n = Math.round(n * 1.7); for (let i = 0; i < n; i++) { d.set(r() * 2 - 1, r() * 1.35 - 0.2, r() * 2 - 1).normalize(); const k = 0.15 + r() * 0.5; p.set(o.x + d.x * rx * k, o.y + d.y * ry * k, o.z + d.z * rz * k); d.y += 0.25; d.normalize(); this.spray(p, d, sz * (0.85 + r() * 0.45), kind === 1 && r() < 0.3 ? 3 : kind, this.tint(0.02, light), o, R); }
  }
  limb(C, pts, r0, r1, col) { const seg = pts.length - 1, sides = r0 > 0.12 ? 9 : 5, g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg * 2, 1, sides, false), P = g.attributes.position, c = new THREE.Vector3(), cv = g.parameters.path; for (let i = 0; i <= seg * 2; i++) { cv.getPointAt(i / (seg * 2), c); for (let j = 0; j <= sides; j++) { const k = i * (sides + 1) + j, f = lerp(r0, r1, i / (seg * 2)) * (1 + (i === 0 && r0 > 0.12 ? 0.55 : 0)) * (1 + Math.sin(j * 2.6 + i) * 0.07); P.setXYZ(k, c.x + (P.getX(k) - c.x) * f, c.y + (P.getY(k) - c.y) * f, c.z + (P.getZ(k) - c.z) * f); } } g.computeVertexNormals(); C.add(g, col); }
  /** kind 0/1 broadleaf, 2 pine with flat tiers. */
  tree(C, x, y, z, h, w, kind, light = 1, n = 150) {
    const r = this.r, V3 = (a, b, c) => new THREE.Vector3(a, b, c), pine = kind === 2, bark = pine ? '#6a4a38' : '#5d5146', trunk = [V3(x, y - 0.4, z)], lean = r() * 6.28, L = pine ? 0.9 : 0.5; let top = V3(x, y, z);
    for (let i = 1; i <= 5; i++) { top = V3(x + Math.sin(lean) * L * i / 5 + (r() - 0.5) * 0.34, y + h * i / 5 * (pine ? 0.97 : 0.8), z + Math.cos(lean) * L * i / 5 + (r() - 0.5) * 0.34); trunk.push(top); }
    this.limb(C, trunk, h * 0.034 + 0.05, 0.04, bark); const at = t => { const f = clamp(t, 0, 1) * 5, i = Math.min(4, f | 0); return trunk[i].clone().lerp(trunk[i + 1], f - i); };
    const boughs = pine ? 9 : 8, each = Math.max(4, Math.round(n * 2.1 / (boughs + 1))), o = V3(), R = V3();
    for (let b = 0; b < boughs; b++) {
      const t = pine ? 0.42 + 0.58 * b / (boughs - 1) : 0.38 + 0.56 * b / (boughs - 1), a = b * 2.4 + r() * 0.8, p = at(t), len = w * (pine ? 1.12 - 0.72 * (t - 0.42) / 0.58 : 0.62 + 0.42 * Math.sin((t - 0.2) * 3.3)) * (0.8 + r() * 0.35), rise = pine ? 0.10 + r() * 0.12 : 0.35 + t * 0.75, dir = V3(Math.sin(a), rise, Math.cos(a)).normalize(), side = V3(dir.z, 0, -dir.x), pts = [p.clone()];
      for (let i = 1; i <= 4; i++) pts.push(p.clone().addScaledVector(dir, len * i / 4).addScaledVector(side, Math.sin(i * 1.3 + b) * len * 0.07).add(V3(0, pine ? -0.05 * len * Math.sin(i * 0.8) : 0, 0)));
      this.limb(C, pts, 0.028 + h * 0.008 * (1.15 - t), 0.012, bark); const tint = this.tint(pine ? 0 : 0.03, light);
      if (pine) { o.copy(pts[3]).y -= 0.25; R.set(len * 0.75, 0.55, len * 0.75); } else { o.copy(pts[3]); R.setScalar(len * 0.62 + 0.35); R.y *= 0.8; }
      for (let i = 0; i < each; i++) {
        const k = 0.42 + 0.58 * Math.sqrt(r()), f = k * 4, j = Math.min(3, f | 0), q = pts[j].clone().lerp(pts[j + 1], f - j); let d;
        if (pine) { const s = (r() - 0.5) * 2.5; d = V3(dir.x * Math.cos(s) + side.x * Math.sin(s), 0.12 + r() * 0.34, dir.z * Math.cos(s) + side.z * Math.sin(s)).normalize(); this.spray(q, d, 0.85 + r() * 0.5, 2, tint, o, R, 0.95); }
        else { d = V3(r() * 2 - 1, r() * 1.5 - 0.5, r() * 2 - 1).normalize().addScaledVector(dir, 0.45).normalize(); q.addScaledVector(d, len * 0.18 * r()); this.spray(q, d, len * 0.20 + 0.58 + r() * 0.45, kind, tint, o, R); }
      }
    }
    o.copy(top); R.set(w * 0.5, pine ? 0.5 : w * 0.45, w * 0.5); const tint = this.tint(0.04, light * 1.05); for (let i = 0; i < each; i++) { const d = V3(r() * 2 - 1, r() * 1.1 - 0.1, r() * 2 - 1).normalize(); this.spray(o.clone().addScaledVector(d, 0.1), d, pine ? 0.8 + r() * 0.4 : w * 0.18 + 0.6 + r() * 0.4, kind, tint, o, R); }
  }
  meshes(map, trod = false) { // trod: bends away from feet
    const material = surface({ map, alphaTest: 0.4, alphaToCoverage: true, side: THREE.DoubleSide, sway: 0.05, bump: 0, amount: 0, leaf: true, trod }), F = (a, k) => new THREE.Float32BufferAttribute(a, k); material.shadowSide = THREE.DoubleSide;
    const share = this.share = { main: 1, shade: 0.4 };
    return [...this.z.values()].map(Q => {
      const n = Q.u.length / 12, r = rng(3), ord = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [ord[i], ord[j]] = [ord[j], ord[i]]; } // shuffled, so any leading share of the cards still fills every crown
      for (const k in Q) { const w = k === 'u' ? 12 : 18, a = Q[k]; Q[k] = ord.flatMap(i => a.slice(i * w, i * w + w)); }
      const g = new THREE.BufferGeometry(), cut = f => g.setDrawRange(0, Math.round(n * f) * 6); g.setAttribute('position', F(Q.p, 3)); g.setAttribute('normal', F(Q.n, 3)); g.setAttribute('color', F(Q.c, 3)); g.setAttribute('uv', F(Q.u, 2)); const m = new THREE.Mesh(g, material); m.castShadow = true; m.renderOrder = 2; m.onBeforeRender = () => cut(share.main); m.onBeforeShadow = () => cut(share.shade); m.onAfterShadow = () => cut(share.main); return m; });
  }
}

export function buildWorld(scene) {
  const W = { group: new THREE.Group(), dummies: [], t: 0 }, add = m => { W.group.add(m); return m; }; scene.add(W.group);
  const r = rng(42), mPaint = surface({ side: THREE.DoubleSide, scale: 0.45, bump: 0.6 }), NS = new THREE.Vector2(1.3, 1.3), mStone = surface({ map: worldTex.floor, normalMap: worldTex.floor_n, normalScale: NS, amount: 0.35, bump: 0, grain: 0, scale: 0.11, rough: 0.74 }), mBlock = surface({ map: worldTex.wall, normalMap: worldTex.wall_n, normalScale: NS, amount: 0.35, bump: 0, grain: 0, scale: 0.13 });
  const white = (g, c = '#ffffff') => { const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const flat = (shape, y, m, s = 8) => { const g = new THREE.ShapeGeometry(shape, 40); g.rotateX(-Math.PI / 2); const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / s, p.getZ(i) / s); const o = add(new THREE.Mesh(white(g), m)); o.position.y = y; o.receiveShadow = true; return o; };
  const rect = (x0, z0, x1, z1) => { const s = new THREE.Shape(); s.moveTo(x0, -z0); s.lineTo(x1, -z0); s.lineTo(x1, -z1); s.lineTo(x0, -z1); return s; };
  // floors
  const yard = rect(-16.6, 27, 16.6, -12.2), hole = new THREE.Path(); hole.absellipse(POND.x, -POND.z, POND.rx, POND.rz, 0, Math.PI * 2); yard.holes.push(hole); flat(yard, 0, mStone); flat(rect(-15.2, -29.9, 15.2, -51.5), TOP, mStone);
  // stone walls
  const wall = (w, h, x, y, z, ry = 0, tint) => { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w / 5, u.getY(i) * h / 5); const m = add(new THREE.Mesh(white(g, tint), mBlock)); m.position.set(x, y + h / 2, z); m.rotation.y = ry; m.receiveShadow = true; return m; };
  for (const s of [-1, 1]) { wall(11.9, 4.5, s * 10.75, 0, -12); wall(18, 9, s * 5.4, 0, -21, s * Math.PI / 2, '#cfd6cf').visible = false; wall(10.4, 5, s * 10.2, TOP - 5, -29.88); wall(21.8, 14, s * 15.2, TOP - 14, -40.7, s * Math.PI / 2); }
  wall(30.4, 14, 0, TOP - 14, -51.5, Math.PI);

  const C = new Collector(3);
  // courtyard walls with tiled caps
  for (const s of [-1, 1]) { C.box(0.7, 2.7, 28.5, s * 16, 1.55, 2.2, '#c9c6b8').box(0.95, 0.55, 28.5, s * 16, 0.27, 2.2, STONE_D).box(0.85, 0.16, 28.5, s * 16, 2.86, 2.2, WOOD); gableRoof(C, 28.6, 0.95, 0.62, s * 16, 2.95, 2.2, 'z'); }
  for (const s of [-1, 1]) { C.box(12.6, 2.7, 0.7, s * 9.7, 1.55, 16, '#c9c6b8').box(12.6, 0.55, 0.95, s * 9.7, 0.27, 16, STONE_D).box(12.6, 0.16, 0.85, s * 9.7, 2.86, 16, WOOD); gableRoof(C, 12.4, 0.95, 0.62, s * 9.8, 2.95, 16, 'x'); }
  // gate
  for (const s of [-1, 1]) { C.cyl(0.36, 0.4, 5.4, s * 3.1, 2.7, 16, RED, 16).cyl(0.55, 0.6, 0.45, s * 3.1, 0.22, 16, STONE, 16).cyl(0.28, 0.3, 4.6, s * 3.1, 2.3, 18, RED, 12); C.box(0.5, 0.5, 2.9, s * 3.1, 4.7, 17, RED_D); }
  C.box(8.2, 0.55, 0.6, 0, 4.55, 16, RED).box(7.4, 0.36, 0.5, 0, 3.85, 16, RED_D).box(9, 0.3, 0.8, 0, 5.3, 16, RED_D).box(2.2, 0.8, 0.14, 0, 4.55, 15.66, '#24404a').box(1.9, 0.55, 0.16, 0, 4.55, 15.64, '#d9b25a').box(5.6, 0.14, 0.7, 0, 0.07, 16, RED_D);
  for (let i = -5; i <= 5; i++) C.box(0.26, 0.42, 1.4, i * 0.8, 5.02, 16, i % 2 ? '#2d6d68' : '#c98a3a');
  for (const d of [-1, 1]) roofPanel(C, (u, v, o) => o.set(u * lerp(4.4, 5.2, v), 5.55 + 1.6 * (1 - v) ** 1.4 + 0.75 * Math.abs(u) ** 5 * v, 16 + d * v * 2.3), 28, TEAL, 6);
  C.box(9, 0.34, 0.4, 0, 7.25, 16, TEAL_D); for (const s of [-1, 1]) C.ball(0.34, 0.5, 0.3, s * 4.4, 7.5, 16, TEAL_D);
  // stairs, laid slab by slab with a worn bright lip
  for (let i = 0; i < 30; i++) { let x = -4.75; const y = (i + 1) * 0.3, z = -12 - 0.6 * i; while (x < 4.7) { let w = 1 + r() * 1.4; if (4.75 - x - w < 0.7) w = 4.75 - x; const t = ['#c3c0ae', '#b6b6a9', '#ccc6b0', '#adb0a4'][(r() * 4) | 0]; C.box(w - 0.025, 0.3, 0.7, x + w / 2, y - 0.15, z - 0.35, t).box(w - 0.025, 0.045, 0.05, x + w / 2, y - 0.018, z + 0.002, '#e6dfc6'); if (r() < 0.12) C.ball(0.2 + r() * 0.3, 0.035, 0.1, x + w / 2, y, z - 0.5, '#7f9440', 7); x += w; } }
  const slope = Math.atan(0.5), SL = Math.hypot(18, 9);
  for (const s of [-1, 1]) { // balustrades
    const tri = new THREE.Shape(); tri.moveTo(0, 0); tri.lineTo(18, 9); tri.lineTo(18, 0); const eg = new THREE.ExtrudeGeometry(tri, { depth: 0.7, bevelEnabled: false }); eg.rotateY(Math.PI / 2); eg.translate(s * 5.15 - 0.35, 0, -12); C.add(eg, STONE_D);
    const bank = new THREE.Shape(); bank.moveTo(0, 0); bank.lineTo(0, 4.5); bank.lineTo(18, 9); bank.lineTo(18, 0); const bg = new THREE.ExtrudeGeometry(bank, { depth: 0.3, bevelEnabled: false }); bg.rotateY(Math.PI / 2); bg.translate(s * 5.45 - 0.15, -0.03, -12.06); /* set back: flush with the block wall the two flicker */ C.add(bg, '#8f9184');
    C.box(0.85, 1.5, SL + 0.5, s * 5.15, 4.45, -21, STONE, 0, slope).box(1.0, 0.2, SL + 0.7, s * 5.15, 5.3, -21, '#d5d0bd', 0, slope); C.box(1.1, 1.9, 1.1, s * 5.15, 0.95, -11.75, STONE).box(1.3, 0.2, 1.3, s * 5.15, 1.95, -11.75, '#d5d0bd');
    const post = (x, y, z) => C.box(0.34, 1.15, 0.34, x, y + 0.57, z, '#cbc8b8').ball(0.2, 0.26, 0.2, x, y + 1.36, z, '#dcd8c6', 9).cyl(0.13, 0.2, 0.12, x, y + 1.17, z, STONE, 9);
    for (let i = 0; i <= 5; i++) post(s * (5.15 + i * 1.95), TOP, -30.2); for (let i = 0; i < 5; i++) C.box(1.62, 0.55, 0.13, s * (6.12 + i * 1.95), TOP + 0.36, -30.2, STONE).box(1.95, 0.13, 0.22, s * (6.12 + i * 1.95), TOP + 0.86, -30.2, '#d5d0bd');
    for (let i = 0; i <= 10; i++) { post(s * 14.9, TOP, -30.2 - i * 2.1); if (i < 10) C.box(0.13, 0.55, 1.76, s * 14.9, TOP + 0.36, -31.25 - i * 2.1, STONE).box(0.22, 0.13, 2.1, s * 14.9, TOP + 0.86, -31.25 - i * 2.1, '#d5d0bd'); }
  }
  for (let i = 0; i < 15; i++) C.box(1.76, 0.55, 0.13, -14 + i * 2, TOP + 0.36, -51.2, STONE).box(2, 0.13, 0.22, -14 + i * 2, TOP + 0.86, -51.2, '#d5d0bd').box(0.34, 1.15, 0.34, -15 + i * 2, TOP + 0.57, -51.2, '#cbc8b8').ball(0.2, 0.26, 0.2, -15 + i * 2, TOP + 1.36, -51.2, '#dcd8c6', 8);
  for (const s of [-1, 1]) { C.box(11.4, 0.3, 0.7, s * 10.9, 4.6, -12.1, '#d0ccba'); lion(C, s * 6.9, -10, s); solids.push({ x: s * 6.9, z: -10, r: 1.35, y: 0 }); }
  // pond: rim, basin, culvert
  for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, x = POND.x + Math.cos(a) * (POND.rx + 0.22), z = POND.z + Math.sin(a) * (POND.rz + 0.22), ry = -Math.atan2(Math.cos(a) * POND.rz, -Math.sin(a) * POND.rx); C.box(1.0, 0.95, 0.5, x, 0.02, z, r() < 0.5 ? STONE : '#a9aa9a', ry).box(1.04, 0.13, 0.62, x, 0.54, z, '#d2cebb', ry); }
  const basin = new THREE.CylinderGeometry(1, 1, 1.6, 40, 1, true); C.add(basin, '#5d7069', mat(POND.x, -0.82, POND.z, 0, 0, 0, POND.rx, 1, POND.rz));
  for (let i = 0; i <= 12; i++) { const a = Math.PI * i / 12; C.box(0.36, 0.55, 0.34, 10.2 + Math.cos(a) * 1.6, 0.6 + Math.sin(a) * 1.35, -11.95, i % 2 ? '#d0ccba' : STONE, 0, 0, a + Math.PI / 2); }
  C.add(new THREE.CircleGeometry(1, 24, 0, Math.PI), '#14282b', mat(10.2, 0.6, -11.97, 0, 0, 0, 1.45, 1.2, 1));
  // pavilion
  const PX = 6.6, PZ = 5.6, PC = -41.6, EY = TOP + 7.1;
  for (const x of [-PX, -2.6, 2.6, PX]) for (const z of [-PZ, PZ]) { if (z > 0 && Math.abs(x) < 3) continue; C.cyl(0.33, 0.37, 7, x, TOP + 3.5, PC + z, RED, 16).cyl(0.52, 0.6, 0.4, x, TOP + 0.2, PC + z, STONE, 16); solids.push({ x, z: PC + z, r: 0.5, y: 9 }); }
  for (const x of [-PX, PX]) { C.cyl(0.33, 0.37, 7, x, TOP + 3.5, PC, RED, 16).cyl(0.52, 0.6, 0.4, x, TOP + 0.2, PC, STONE, 16); solids.push({ x, z: PC, r: 0.5, y: 9 }); }
  for (const z of [-PZ, PZ, 0]) C.box(PX * 2 + 1.2, 0.5, 0.42, 0, TOP + 6.5, PC + z, RED).box(PX * 2 + 0.8, 0.26, 0.34, 0, TOP + 5.85, PC + z, '#2d6d68');
  for (const x of [-PX, 0, PX]) C.box(0.42, 0.5, PZ * 2 + 1.2, x, TOP + 6.55, PC, RED_D); C.box(0.5, 0.55, 5, 0, TOP + 6.6, BELL.z, RED_D).box(2.6, 0.4, 0.4, 0, LOG.pivot + 0.1, LOG.z, RED_D);
  for (let i = 0; i < 17; i++) for (const s of [-1, 1]) C.box(0.24, 0.4, 1.3, -PX - 0.4 + i * 0.875, TOP + 6.95, PC + s * PZ, i % 2 ? '#c98a3a' : '#2d6d68');
  const A = 9.6, Bz = 8.4, R0 = 4, H = 4.4, prof = (u, v) => EY + H * (1 - v) ** 1.55 + 1.35 * Math.abs(u) ** 5 * v ** 2;
  const front = d => (u, v, o) => o.set(u * lerp(R0, A, v), prof(u, v), PC + d * Bz * v), side = d => (u, v, o) => o.set(d * lerp(R0, A, v), prof(u, v), PC + u * Bz * v);
  const under = fn => (u, v, o) => { fn(u, v, o); o.y -= 0.16; return o; };
  for (const d of [-1, 1]) { roofPanel(C, front(d), 50, TEAL, 9); roofPanel(C, side(d), 42, TEAL, 9); }
  for (const fn of [front(1), front(-1), side(1), side(-1)]) { // painted underside and rafters
    const pos = [], idx = [], v = new THREE.Vector3(), n = 14; for (let j = 0; j <= 8; j++) for (let i = 0; i <= n; i++) { under(fn)(i / n * 2 - 1, j / 8, v); pos.push(v.x, v.y, v.z); } for (let j = 0; j < 8; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; idx.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); if (g.attributes.normal.getY(20) > 0) { g.index.array.reverse(); g.computeVertexNormals(); } C.add(g, '#4a4a33');
    for (let i = 0; i <= 20; i++) { const a = new THREE.Vector3(), b = new THREE.Vector3(); for (const [v0, v1] of [[0.3, 0.65], [0.65, 1]]) { fn(i / 10 - 1, v0, a); fn(i / 10 - 1, v1, b); a.y -= 0.24; b.y -= 0.24; const L = a.distanceTo(b); C.add(new THREE.BoxGeometry(0.13, 0.14, L), '#8a6a36', new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), b.clone().sub(a).normalize()), new THREE.Vector3(1, 1, 1)), 0.1); } }
  }
  C.box(R0 * 2 + 0.6, 0.55, 0.5, 0, EY + H + 0.15, PC, TEAL_D); for (const s of [-1, 1]) { C.ball(0.42, 0.75, 0.35, s * (R0 + 0.2), EY + H + 0.6, PC, TEAL_D); for (const d of [-1, 1]) { const o = new THREE.Vector3(), q = []; for (let i = 0; i <= 12; i++) { front(d)(s, i / 12, o); q.push(o.clone().setY(o.y + 0.1)); } C.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q), 24, 0.2, 7), TEAL_D); C.ball(0.26, 0.42, 0.26, q[12].x, q[12].y + 0.25, q[12].z, '#3f978b'); } }
  // log rests, hillside
  const hg = new THREE.PlaneGeometry(1, 1, 8, 14); for (const s of [-1, 1]) { const g = hg.clone(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5, x = lerp(5.4, 17, u), z = lerp(-12.2, -30, v); p.setXYZ(i, s * x, hill(z) + Math.sin(x * 1.3 + z) * 0.2 - 0.1, z); } if (s < 0) g.index.array.reverse(); g.computeVertexNormals(); C.add(g, '#4d5f2c'); }
  const F = new Foliage(), q = rng(12);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 17; i++) F.clump(s * (6.6 + q() * 9), hill(-13 - i) + 0.4, -13.2 - i * 0.98, 1 + q() * 0.6, 0.75 + q() * 0.5, 1 + q() * 0.4, 34, i % 3 ? 1 : 3, 0.95 + q() * 0.3);
    F.tree(C, s * 11.5, 4.6, -15.5, 5.2, 2.3, 0, 1.1, 190); F.tree(C, s * 14.8, 6, -20, 6.8, 2.5, 2, 1.1, 200); F.tree(C, s * 9.2, 6.5, -23, 4.9, 2, 1, 1.1, 170);
    for (let i = 0; i < 7; i++) F.tree(C, s * (19.5 + q() * 4), -0.5, 13 - i * 5 + q() * 2, 6 + q() * 3.4, 2.5 + q() * 0.9, [0, 2, 1, 0, 2, 1, 0][i], 1 + q() * 0.25, 150);
    for (let i = 0; i < 9; i++) F.clump(s * (18.3 + q()), 1.8 + q(), 15 - i * 3.3, 1.7, 1.4, 1.8, 34, i % 2 ? 1 : 3, 0.95 + q() * 0.3);
    for (let i = 0; i < 4; i++) F.tree(C, s * (18.5 + q() * 2), TOP - 5, -33 - i * 5, 7 + q() * 2, 2.7, i % 2 ? 2 : 0, 1.05 + q() * 0.2, 130);
    for (let i = 0; i < 4; i++) F.tree(C, s * (7 + i * 3.2), -0.5, 20 + q() * 4, 6 + q() * 2.5, 2.4, i % 2 ? 1 : 2, 1.05 + q() * 0.2, 130);
    for (let i = 0; i < 11; i++) F.clump(s * (15.1 - q() * 0.3), 0.12, 14 - i * 2.4, 0.32, 0.2 + q() * 0.18, 0.5, 9, 3, 1.05);
  }
  W.still = [...C.chunks(mPaint), ...F.meshes(worldTex.leaf, true)]; W.still.forEach(add); W.leaves = F.share;

  // breakable training dummies
  const dg = dummyGeometry(), dm = surface({ scale: 0.9, grain: 1 });
  [[-11.5, 9], [-8.2, 10.6], [-4.8, 11.8], [5.2, 11.6], [8.6, 10.2], [11.8, 7.6], [-12.4, 4.2], [-12.6, -1.5], [-11.6, -6.6]].forEach(([x, z], i) => { const m = add(new THREE.Mesh(dg, dm)); m.position.set(x, 0, z); m.rotation.y = i * 1.3 + Math.PI; m.castShadow = m.receiveShadow = true; const s = { x, z, r: 0.36, y: 0 }; solids.push(s); W.dummies.push({ mesh: m, solid: s, hp: 2, wob: 0 }); });
  const props = W.props = new Props(W, solids, ground); for (const [x, z, k, h] of [[-14.4, 12.9, 1.2, 'water'], [-13.6, 13.6, 0.9], [-12.7, 13.9, 1, 'grain'], [14.3, 13.1, 1.1, 'grain'], [13.5, 13.8, 0.85], [8.2, 14.4, 1.05, 'water'], [-8.6, 14.4, 1.05, 'water'], [-14.4, 1.6, 1.15, 'grain'], [-14.2, 0.7, 0.8], [14.4, 3.0, 1, 'water'], [14.2, 3.8, 0.8], [-9.0, -10.6, 1.1, 'water'], [-9.8, -10.4, 0.85], [-14.3, -9.6, 1.1, 'grain'], [-14.3, 6.6, 0.9, 'grain'], [14.3, -2.6, 0.95, 'water']]) props.jar(x, z, k, h);
  // gate doors
  W.doors = [-1, 1].map(s => { const D = new Collector(4); D.box(2.7, 3.7, 0.16, -s * 1.35, 1.95, 0, '#9c2a24'); for (let i = 0; i < 4; i++) D.box(2.7, 0.14, 0.24, -s * 1.35, 0.5 + i * 0.98, 0, RED_D); for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) D.ball(0.07, 0.07, 0.07, -s * (0.35 + i * 0.5), 0.75 + j * 0.65, -0.1, '#d9a441', 7); const m = add(D.mesh(mPaint)); m.position.set(s * 2.74, 0, 16); return m; });
  W.gateOpen = 0; W.gateTarget = 0;
  // bell
  const bp = [[0.02, 3.75], [0.5, 3.72], [0.95, 3.5], [1.2, 3.1], [1.28, 2.6], [1.33, 2.5], [1.3, 2.4], [1.36, 1.6], [1.41, 1.5], [1.38, 1.4], [1.46, 0.75], [1.56, 0.62], [1.62, 0.35], [1.76, 0.06], [1.74, 0], [1.6, 0.05], [1.45, 0.5]].map(([a, b]) => new THREE.Vector2(a, b));
  const BC = new Collector(6), bronze = (x, y, z) => { const n = Math.sin(x * 5 + y * 3) * Math.sin(z * 4 - y * 7); return new THREE.Color(y > 2.45 || (y < 0.7 && y > 0.3) ? '#b09a68' : '#9a875c').lerp(new THREE.Color('#86957c'), clamp(n * 0.55 + 0.15, 0, 0.5)); };
  BC.add(new THREE.LatheGeometry(bp, 44), bronze); BC.add(new THREE.TorusGeometry(0.3, 0.1, 8, 18), '#5b4c2a', mat(0, 3.95, 0)); for (let i = 0; i < 24; i++) for (let j = 0; j < 3; j++) { const a = (i + 0.5) / 24 * 6.283; if (i % 6 === 5) continue; BC.ball(0.06, 0.06, 0.09, Math.sin(a) * 1.27, 2.68 + j * 0.19, Math.cos(a) * 1.27, '#a08a4c', 6); } for (let i = 0; i < 4; i++) { const a = i * 1.571; BC.add(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 18), '#a08a4c', mat(Math.sin(a) * 1.43, 1.12, Math.cos(a) * 1.43, Math.PI / 2, a)); }
  W.bell = new THREE.Group(); const bell = BC.mesh(surface({ side: THREE.DoubleSide, scale: 0.6, rough: 0.42, metalness: 0.55, grain: 0 })); bell.position.y = -5.05; W.bell.add(bell); W.bell.position.set(BELL.x, TOP + 5.75, BELL.z); add(W.bell); solids.push({ x: BELL.x, z: BELL.z, r: 1.5, y: 9 });
  const chain = new Collector(2); for (let i = 0; i < 9; i++) chain.add(new THREE.TorusGeometry(0.1, 0.03, 6, 10), '#3f372c', mat(0, TOP + 4.8 + i * 0.19, BELL.z, 0, i % 2 * 1.571)); add(chain.mesh(mPaint));
  // striking log
  const LC = new Collector(9); const lg = new THREE.CylinderGeometry(0.42, 0.42, 2.7, 18, 3); lg.rotateX(Math.PI / 2); LC.add(lg, '#8a5530', mat(0, -LOG.len, 0)); for (const s of [-1, 1]) { LC.add(new THREE.CircleGeometry(0.4, 18), '#d3a066', mat(0, -LOG.len, s * 1.353, 0, s < 0 ? Math.PI : 0)); LC.add(new THREE.CircleGeometry(0.22, 18), '#b98149', mat(0, -LOG.len, s * 1.357, 0, s < 0 ? Math.PI : 0)); LC.add(new THREE.CylinderGeometry(0.45, 0.45, 0.16, 18), '#4d3a2a', mat(0, -LOG.len, s * 0.85, Math.PI / 2)); for (let i = 0; i < 15; i++) LC.add(new THREE.TorusGeometry(0.09, 0.028, 5, 9), '#5a4630', mat(s * 0.02, -0.25 - i * 0.285, s * 0.85 * (0.25 + i / 20), 0, i % 2 * 1.571, 0, 1, 1.7, 1)); }
  W.log = LC.mesh(mPaint); W.log.position.set(0, LOG.pivot, LOG.z); add(W.log); W.swing = 0; W.swingV = 0;
  // water
  W.water = add(new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { t: wind }, vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position,1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: `varying vec3 w; uniform float t; void main(){ vec2 p = w.xz; float a = sin(p.x*2.1+t*.9+sin(p.y*1.7-t*.5)*1.6)+sin(p.y*2.9-t*.7+sin(p.x*1.3+t*.4)*1.8); float d = length((p-vec2(${POND.x.toFixed(2)},${POND.z.toFixed(2)}))/vec2(4.,3.)); vec3 c = mix(vec3(.045,.10,.075), vec3(.012,.045,.04), smoothstep(.95,.2,d)); c = mix(c, vec3(.22,.34,.33), smoothstep(.2,1.5,a)*.45); c = mix(c, vec3(.85,1.,.95), smoothstep(1.72,1.86,a)*.8); gl_FragColor = vec4(c,1.);\n#include <colorspace_fragment>\n }` })));
  W.water.position.set(POND.x, -0.42, POND.z); W.water.scale.set(POND.rx + 0.05, 1, POND.rz + 0.05);
  const PC2 = new Collector(15); for (let i = 0; i < 19; i++) { const a = q() * 6.283, d = Math.sqrt(q()) * 0.85, s = 0.22 + q() * 0.26, x = POND.x + Math.cos(a) * d * POND.rx, z = POND.z + Math.sin(a) * d * POND.rz; PC2.add(new THREE.CylinderGeometry(s, s * 0.92, 0.03, 14, 1, false, 0.3, 5.7), i % 3 ? '#4f9a3e' : '#76b04a', mat(x, -0.4, z, 0, q() * 6)); if (i % 5 === 0) for (let k = 0; k < 13; k++) { const b = k * 2.4, e = k < 6 ? 0.07 : 0.15; PC2.add(new THREE.SphereGeometry(1, 6, 5), k < 6 ? '#ffd3df' : '#f08fb0', mat(x + Math.cos(b) * e, -0.29 + (k < 6 ? 0.05 : 0), z + Math.sin(b) * e, 0.7, -b + 1.571, 0, 0.05, 0.11, 0.025)); } } add(PC2.mesh(surface({ scale: 1, rough: 0.5 })));
  // backdrop
  const sky = W.sky = new THREE.Mesh(new THREE.CylinderGeometry(190, 190, 270, 48, 1, true), new THREE.MeshBasicMaterial({ map: worldTex.valley, side: THREE.BackSide, toneMapped: false, fog: false, depthWrite: false })); sky.renderOrder = 5; sky.frustumCulled = false; scene.add(sky);
  const cap = new THREE.Mesh(new THREE.CircleGeometry(195, 32).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#96c2d5', toneMapped: false, fog: false, depthWrite: false })); cap.position.y = 134; cap.renderOrder = 5; sky.add(cap); const low = new THREE.Mesh(new THREE.CircleGeometry(195, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#c9d8d8', toneMapped: false, fog: false, depthWrite: false })); low.position.y = -95; low.renderOrder = 6; sky.add(low);

  { const haze = W.haze = { value: new THREE.Vector4(1, 1, 1, 0) }; sky.material.onBeforeCompile = s => { s.uniforms.haze = haze; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHi;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHi = position.y;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHi; uniform vec4 haze;').replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, haze.rgb, haze.a * (1. - .45 * smoothstep(-50., 70., vHi)));\n#include <opaque_fragment>'); }; }
  W.moveSky = cam => sky.position.set(cam.x * 0.92, cam.y * 0.8 + 62, cam.z * 0.92); W.skyCaps = [cap.material, low.material];
  W.reset = () => { props.reset(); for (const d of W.dummies) { d.mesh.visible = true; d.solid.off = false; d.hp = 2; d.wob = 0; } W.gateOpen = W.gateTarget = 0; W.swing = W.swingV = 0; };
  /** Advance moving parts. Returns 'gong' on the frame the log meets the bell. */
  W.update = (dt, cam) => {
    let ev = null; wind.value += dt; W.gateOpen += (W.gateTarget - W.gateOpen) * Math.min(1, dt * 7); W.doors[0].rotation.y = -W.gateOpen * 1.75; W.doors[1].rotation.y = W.gateOpen * 1.75;
    W.swingV += (-9.8 / LOG.len * 1.7 * Math.sin(W.swing) - W.swingV * 0.16) * dt; W.swing += W.swingV * dt;
    if (W.swing > 0.62) { W.swing = 0.62; if (W.swingV > 0.75) ev = 'gong'; W.swingV *= -0.45; W.ring = 1; }
    if (Math.abs(W.swing) < 0.004 && Math.abs(W.swingV) < 0.01) W.swing = W.swingV = 0; W.log.rotation.x = W.swing;
    W.ring = Math.max(0, (W.ring || 0) - dt * 0.35); W.bell.rotation.x = Math.sin(W.t * 9) * 0.05 * W.ring; W.t += dt;
    for (const d of W.dummies) if (d.wob > 0) { d.wob = Math.max(0, d.wob - dt * 2); d.mesh.rotation.z = Math.sin(d.wob * 22) * 0.09 * d.wob; }
    W.moveSky(cam); return ev;
  };
  return W;
}
