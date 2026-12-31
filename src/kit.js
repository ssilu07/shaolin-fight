// Textured carpentry: walls, beams, roofs and ground for the village and the forest.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, mat, surface, worldTex, zone, clamp, lerp } from './art.js';

const NS = v => new THREE.Vector2(v, v); let shared = null;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** One material for each stuff, made once the textures are here. */
export function stuffs() {
  if (shared) return shared; const t = (n, o = {}) => surface({ map: worldTex[n], normalMap: worldTex[n + '_n'], normalScale: NS(o.ns || 1.1), amount: 0, bump: 0, grain: 0, side: o.side || THREE.FrontSide });
  return shared = { wood: t('planks'), plaster: t('plaster'), thatch: t('thatch', { side: THREE.DoubleSide, ns: 1.4 }), stone: t('floor'), block: t('wall'), earth: t('dirt'), paint: surface({ side: THREE.DoubleSide, scale: 0.45, bump: 0.6 }), rock: surface({ scale: 0.55, amount: 1.9, grain: 0.6 }), glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }) };
}
const SPAN = { wood: 1.6, plaster: 3.4, thatch: 2.6, stone: 5, block: 4, earth: 4, paint: 1, rock: 1, glow: 1 }, col = new THREE.Color();
export class Kit {
  constructor(seed = 1) { this.list = []; this.r = rng(seed); this.T = null; }
  /** Everything added until the next call is placed by this matrix. */
  at(m) { this.T = m; return this; }
  add(kind, g, color = '#ffffff', m = null, jitter = 0.08, uv = false) {
    g = g.index ? g.toNonIndexed() : g.clone(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    const p = g.attributes.position, n = g.attributes.normal, N = p.count, s = SPAN[kind], u = new Float32Array(N * 2), c = new Float32Array(N * 3), a = this.r(), b = this.r(), j = 1 + (this.r() - 0.5) * 2 * jitter; g.computeBoundingBox(); const e = g.boundingBox.getSize(new THREE.Vector3()).toArray();
    for (let i = 0; i < N; i++) {
      const q = [p.getX(i), p.getY(i), p.getZ(i)];
      if (uv) { u[i * 2] = g.attributes.uv.getX(i); u[i * 2 + 1] = g.attributes.uv.getY(i); } else { const f = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))], k = f[0] > f[1] && f[0] > f[2] ? 0 : f[1] > f[2] ? 1 : 2; let [x, y] = k === 0 ? [2, 1] : k === 1 ? [0, 2] : [0, 1]; if (kind === 'wood' && e[x] > e[y]) [x, y] = [y, x]; u[i * 2] = q[x] / s + a; u[i * 2 + 1] = q[y] / s + b; } // the grain runs the long way
      col.set(typeof color === 'function' ? color(...q) : color); c[i * 3] = col.r * j; c[i * 3 + 1] = col.g * j; c[i * 3 + 2] = col.b * j;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); if (m) g.applyMatrix4(m); if (this.T) g.applyMatrix4(this.T); this.list.push([kind, g]); return this;
  }
  box(kind, w, h, d, x, y, z, color, ry = 0, rx = 0, rz = 0) { return this.add(kind, new THREE.BoxGeometry(w, h, d), color, mat(x, y, z, rx, ry, rz)); }
  cyl(kind, r1, r2, h, x, y, z, color, seg = 12, rx = 0, rz = 0, ry = 0) { return this.add(kind, new THREE.CylinderGeometry(r1, r2, h, seg), color, mat(x, y, z, rx, ry, rz)); }
  /** A weathered boulder. */
  rock(x, y, z, sx, sy, sz, color = '#8d8a80') { let g = new THREE.IcosahedronGeometry(1, 5); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-4); const p = g.attributes.position, a = this.r() * 9; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), k = 1 + 0.16 * Math.sin(X * 3.1 + a) * Math.sin(Y * 3.7 + a * 2) + 0.12 * Math.sin(Z * 4.3 - a) + 0.05 * Math.sin(X * 11 + Z * 9 + a) + 0.03 * Math.sin(Y * 17 - X * 13 + a) + 0.02 * Math.sin(Z * 29 + Y * 23); p.setXYZ(i, X * k, Y * k, Z * k); } g.computeVertexNormals(); return this.add('rock', g, (X, Y) => col.set(color).multiplyScalar(0.75 + 0.35 * clamp(Y + 0.4, 0, 1)).getStyle(), mat(x, y, z, 0, a, 0, sx, sy, sz)); }
  meshes() {
    const M = stuffs(), map = new Map(), box = new THREE.Box3(); for (const [kind, g] of this.list) { box.setFromBufferAttribute(g.attributes.position); const k = kind + zone((box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2); map.has(k) ? map.get(k).g.push(g) : map.set(k, { kind, g: [g] }); }
    this.list = []; return [...map.values()].map(({ kind, g }) => { const m = new THREE.Mesh(mergeGeometries(g), M[kind]); m.castShadow = m.receiveShadow = true; return m; });
  }
  mesh() { const l = this.meshes(); if (l.length === 1) return l[0]; const o = new THREE.Group(); l.forEach(m => o.add(m)); return o; }
}

/** Smooth noise in two dimensions, for ground and roofs. */
export function field(seed) { const r = rng(seed), g = Array.from({ length: 4096 }, () => r()); const at = (i, j) => g[((i & 63) << 6) | (j & 63)]; const one = (x, z) => { const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return lerp(lerp(at(i, j), at(i + 1, j), u), lerp(at(i, j + 1), at(i + 1, j + 1), u), v) * 2 - 1; }; return (x, z) => one(x, z) * 0.65 + one(x * 2.1 + 9, z * 2.1) * 0.35; }

/** Ground from a height function. wild(x, z) 0..1 goes from trodden earth to leaf litter and grass. */
export function terrain(x0, x1, z0, z1, step, height, wild, shade = () => 1) {
  const nx = Math.round((x1 - x0) / step), nz = Math.round((z0 - z1) / step), pos = [], uv = [], cl = [], mx = [], idx = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + (x1 - x0) * i / nx, z = z0 - (z0 - z1) * j / nz, s = shade(x, z); pos.push(x, height(x, z), z); uv.push(x / 4.2, z / 4.2); cl.push(s, s, s); mx.push(wild(x, z)); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(), F = (a, k) => new THREE.Float32BufferAttribute(a, k); g.setAttribute('position', F(pos, 3)); g.setAttribute('uv', F(uv, 2)); g.setAttribute('color', F(cl, 3)); g.setAttribute('wild', F(mx, 1)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, map: worldTex.dirt, normalMap: worldTex.dirt_n, normalScale: NS(1.2), side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    s.uniforms.map2 = { value: worldTex.litter }; s.uniforms.map3 = { value: worldTex.plaster }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float wild; varying float vWild; varying vec3 vAt; varying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWild = wild; vAt = position; vUp = normal.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWild; varying vec3 vAt; varying float vUp; uniform sampler2D map2; uniform sampler2D map3;')
      .replace('#include <map_fragment>', `vec4 e1 = texture2D(map, vMapUv), e2 = texture2D(map2, vMapUv * .93 + .37); e1.rgb /= 1. + max(0., dot(e1.rgb, vec3(.33)) - .13) * 5.; float far = texture2D(map2, vMapUv * .11).g * 1.5 + .62; float k2 = smoothstep(.32, .68, vWild + (dot(e2.rgb, vec3(.5)) - .30) * .9);
        vec2 rq = vec2(vAt.x * .16 + vAt.y * .05, vAt.y * .055), rx = dFdx(rq), ry = dFdy(rq), rs = vec2(3.1, 2.3); vec3 rk = vec3(0.); if (vUp < .80) { rk = textureGrad(map3, rq, rx, ry).rgb * textureGrad(map2, rq * rs, rx * rs, ry * rs).g * 3.0; rk = mix(vec3(dot(rk, vec3(.33))), rk, .35) * vec3(.62, .62, .57); } // rock shows only where the ground is steep
         vec3 gd = mix(mix(e1.rgb * vec3(1.42, 1.50, 1.62), e2.rgb * 1.7, k2) * far, rk, smoothstep(.80, .58, vUp)); diffuseColor.rgb *= gd;`);
  }; m.customProgramCacheKey = () => 'terrain';
  const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.userData.ground = true; return o;
}

/** Bare rock seen from every side without stretching, for cliffs and caves. `ground` turns the usual ground gd and the rock rk into the final colour. */
export function rocky(o, key, ground, relief = 0.5, soil = 2) { // soil: how level the ground must be before any earth shows on it; where none shows, or a side of the rock hardly faces this way, its pictures are not read
  const m = o.material, old = m.onBeforeCompile; m.normalScale.setScalar(relief); m.onBeforeCompile = (s, r) => {
    old(s, r); s.vertexShader = s.vertexShader.replace('varying float vUp;', 'varying float vUp; varying vec3 vNo;').replace('vUp = normal.y;', 'vUp = normal.y; vNo = normal;');
    s.fragmentShader = s.fragmentShader.replace('uniform sampler2D map3;', 'uniform sampler2D map3; varying vec3 vNo;\nfloat tri(sampler2D t, float k, vec3 w, vec3 dx, vec3 dy){ float v = 0.; dx *= k; dy *= k; if (w.x > .004) v += textureGrad(t, vAt.zy * k, dx.zy, dy.zy).g * w.x; if (w.y > .004) v += textureGrad(t, vAt.xz * k, dx.xz, dy.xz).g * w.y; if (w.z > .004) v += textureGrad(t, vAt.xy * k, dx.xy, dy.xy).g * w.z; return v; }').replace('vec4 e1 = texture2D(map, vMapUv), e2 = texture2D(map2, vMapUv * .93 + .37);', `bool earth = vUp > ${soil.toFixed(2)}; vec2 ux = dFdx(vMapUv), uy = dFdy(vMapUv); vec4 e1 = vec4(0.), e2 = vec4(0.); if (earth) { e1 = textureGrad(map, vMapUv, ux, uy); e2 = textureGrad(map2, vMapUv * .93 + .37, ux * .93, uy * .93); }`).replace('float far = texture2D(map2, vMapUv * .11).g', 'float far = (earth ? textureGrad(map2, vMapUv * .11, ux * .11, uy * .11).g : 0.)').replace('if (vUp < .80)', 'if (earth && vUp < .80)')
      .replace('diffuseColor.rgb *= gd;', 'vec3 aw = pow(abs(normalize(vNo)), vec3(5.)); aw /= aw.x + aw.y + aw.z; vec3 ax = dFdx(vAt), ay = dFdy(vAt); float big = tri(map3, .055, aw, ax, ay), mid = tri(map2, .16, aw, ax, ay), fine = tri(map2, .62, aw, ax, ay); float layer = .5 + .5 * sin(vAt.y * 2.6 + big * 9. + sin(vAt.x * .3 + vAt.z * .24) * 2.); rk = vec3(.50,.49,.47) * (.30 + big * .75) * (.50 + mid * 1.7) * (.62 + fine * 1.25) * (.80 + .30 * layer); ' + ground);
  }; m.customProgramCacheKey = () => key; return o;
}

/** A thatched or tiled farmhouse. Its front looks down +z of the frame it is placed in. */
export function house(K, F, T, { w = 6.4, d = 4.8, h = 2.5, tile = false, burnt = false, seed = 1, door = true, lamp = false, n2 = field(seed), roof: R = K } = {}) {
  const r = rng(seed * 31 + 7), W = burnt ? '#5b4a40' : ['#b08a66', '#9c7a5c', '#a88468'][seed % 3], P = burnt ? (x, y) => (y > 0.8 ? '#4c423b' : '#8d7d69') : ['#e9dcc4', '#d9cdb8', '#efe2cc'][seed % 3], rise = tile ? 1.7 : 2.3, out = 0.75, X = w / 2, Z = d / 2; K.at(T);
  K.box('block', w + 0.5, 0.36, d + 0.5, 0, 0.1, 0, '#a7a294'); const y0 = 0.28;
  // mud plaster between timber posts
  const gap = door ? 0.62 : 0; if (door) for (const s of [-1, 1]) K.box('plaster', X - gap, h, 0.2, s * (X + gap) / 2, y0 + h / 2, Z - 0.1, P); else K.box('plaster', w, h, 0.2, 0, y0 + h / 2, Z - 0.1, P);
  K.box('plaster', w, h, 0.2, 0, y0 + h / 2, -Z + 0.1, P); for (const s of [-1, 1]) K.box('plaster', 0.2, h, d, s * (X - 0.1), y0 + h / 2, 0, P); if (door) K.box('plaster', gap * 2, h - 2.05, 0.2, 0, y0 + 2.05 + (h - 2.05) / 2, Z - 0.1, P);
  const n = Math.round(w / 1.6); for (let i = 0; i <= n; i++) { const x = -X + w * i / n; if (door && Math.abs(x) < gap) continue; K.cyl('wood', 0.09, 0.105, h + 0.1, x, y0 + h / 2, Z + 0.02, W, 8); } for (const x of [-X, X]) K.cyl('wood', 0.10, 0.115, h + 0.1, x, y0 + h / 2, -Z, W, 8);
  for (const [y, t] of [[y0 + h, 0.2], [y0 + 0.08, 0.16]]) { K.box('wood', w + 0.5, t, 0.2, 0, y, Z + 0.02, W); for (const s of [-1, 1]) K.box('wood', 0.2, t, d + 0.4, s * X, y, 0, W); }
  // lattice windows
  for (const s of door ? [-1, 1] : [0]) { const x = s * (X + gap) / 2, y = y0 + 1.45, c = burnt ? '#120d0a' : lamp ? '#ffb85a' : '#2a231d'; K.box(lamp ? 'glow' : 'paint', 1.05, 0.95, 0.06, x, y, Z + 0.02, c); for (let i = -2; i <= 2; i++) { K.box('wood', 0.035, 0.95, 0.05, x + i * 0.2, y, Z + 0.06, W); K.box('wood', 1.05, 0.035, 0.05, x, y + i * 0.19, Z + 0.06, W); } for (const q of [-1, 1]) { K.box('wood', 0.09, 1.12, 0.12, x + q * 0.56, y, Z + 0.05, W); K.box('wood', 1.2, 0.09, 0.12, x, y + q * 0.52, Z + 0.05, W); } }
  if (door) { K.box('paint', gap * 2, 2.05, 0.05, 0, y0 + 1.02, Z - 0.42, burnt ? '#1c0f08' : '#17110d'); for (const s of [-1, 1]) K.box('wood', 0.13, 2.15, 0.26, s * (gap + 0.02), y0 + 1.05, Z, W); K.box('wood', gap * 2 + 0.36, 0.15, 0.28, 0, y0 + 2.1, Z, W); K.box('stone', 1.5, 0.2, 0.7, 0, 0.1, Z + 0.55, '#b5b1a3'); }
  R.at(T); // R: another kit, where the roof is to be kept apart
  // roof: a thick skin of straw with a sagging ridge, or grey tiles
  const top = y0 + h + 0.05, L = w + out * 2, D = Z + out, sag = t => -0.13 * Math.sin((t * 0.5 + 0.5) * Math.PI), hole = (u, v) => burnt && n2(u * 2.3 + seed, v * 2.6) > 0.02 + 0.45 * Math.abs(u) - 0.25 * (1 - v);
  for (const s of [-1, 1]) {
    const nx = 22, ny = 9, th = tile ? 0.12 : 0.34, S = (u, v, o) => { const lump = tile ? 0 : n2(u * 5 + s * 9, v * 4) * 0.06; return [u * L / 2 * (1 + lump * 0.12), top - 0.22 + (rise + 0.22) * (1 - v) ** 1.08 + sag(u) * (1 - v * 0.5) + lump + o * 0.9, s * D * v + s * o * 0.4]; };
    const pos = [], uv = [], cl = [], q = (a, b, c, e, m) => { for (const t of [a, b, c, a, c, e]) { pos.push(...t.p); uv.push(t.u, t.v); cl.push(m); } }, pt = (i, j, o) => { const u = i / nx * 2 - 1, v = j / ny; return { p: S(u, v, o), u: (u * L / 2) / 2.6 + seed * 0.37, v: -v * (D * 1.25) / 2.6 }; };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const u = (i + 0.5) / nx * 2 - 1, v = (j + 0.5) / ny; if (hole(u, v)) continue; const near = burnt ? smooth(0.5, 0, 0.02 + 0.45 * Math.abs(u) - 0.25 * (1 - v) - n2(u * 2.3 + seed, v * 2.6)) : 0, c = lerp(tile ? 0.5 : 1, 0.16, near); const f = [pt(i, j, th), pt(i + 1, j, th), pt(i + 1, j + 1, th), pt(i, j + 1, th)], b = [pt(i, j, 0), pt(i + 1, j, 0), pt(i + 1, j + 1, 0), pt(i, j + 1, 0)]; s > 0 ? q(f[0], f[3], f[2], f[1], c) : q(f[0], f[1], f[2], f[3], c); s > 0 ? q(b[0], b[1], b[2], b[3], c * 0.45) : q(b[0], b[3], b[2], b[1], c * 0.45); if (j === ny - 1) q(f[3], b[3], b[2], f[2], c * 0.75); if (i === 0) q(f[0], b[0], b[3], f[3], c * 0.8); if (i === nx - 1) q(f[1], f[2], b[2], b[1], c * 0.8); }
    if (!tile || burnt) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); let i = 0; R.add('thatch', g, () => { const c = cl[(i++ / 6) | 0]; return col.setRGB(c, c * 0.97, c * 0.92); }, null, 0.05, true); }
    else R.roofs = (R.roofs || []).concat([[(u, v, o) => { const a = S(u, v, 0.02); return o.set(...a).applyMatrix4(T); }, Math.round(L / 0.34)]]);
    if (burnt || tile) for (let i = 0; i <= 9; i++) { const u = (i / 9 * 2 - 1) * 0.96, a = new THREE.Vector3(...S(u, 0.02, -0.06)), b = new THREE.Vector3(...S(u, burnt && r() < 0.35 ? 0.55 : 0.98, -0.06)), l = a.distanceTo(b); R.add('wood', new THREE.BoxGeometry(0.1, 0.12, l), burnt ? '#2b2320' : W, new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), b.clone().sub(a).normalize()), new THREE.Vector3(1, 1, 1))); }
    if (F && !tile) for (let i = 0; i < 46; i++) { const u = r() * 2 - 1; if (hole(u, 0.97)) continue; const e = new THREE.Vector3(...S(u, 0.985, 0.12)).applyMatrix4(T), dn = new THREE.Vector3((r() - 0.5) * 0.3, -0.75, s * 0.5).transformDirection(T); F.spray(e, dn, 0.42 + r() * 0.16, 1, new THREE.Color(burnt ? '#4a4038' : '#d8b878'), e.clone().addScaledVector(dn, -0.6), new THREE.Vector3(0.7, 0.7, 0.7), 1.1); } // ragged straw along the eaves
  }
  if (!tile) R.cyl('thatch', 0.17, 0.17, burnt ? 0.01 : L * 0.96, 0, top + rise + 0.13, 0, '#c9b48c', 9, 0, Math.PI / 2);
  for (const s of [-1, 1]) { const g = new THREE.Shape(); g.moveTo(-Z, 0); g.lineTo(Z, 0); g.lineTo(0, rise * 0.98); const e = new THREE.ShapeGeometry(g); e.rotateY(s * Math.PI / 2); R.add('plaster', e, P, mat(s * (X - 0.05), top - 0.08, 0)); R.box('wood', 0.14, rise, 0.14, s * X, top + rise / 2 - 0.1, 0, W); R.box('wood', 0.13, 0.13, d * 0.55, s * X, top + rise * 0.42, 0, W); }
  K.at(null); R.at(null);
}
