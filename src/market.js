// The Night Market: one bright street between shut houses, a square, and a theatre where the show has never ended.
import * as THREE from 'three';
import { Kit, field, house, terrain, smooth } from './kit.js';
import { mat, rng, wind, Collector, surface } from './art.js';
import { Foliage, roofPanel } from './world.js';
import { Fires } from './fire.js';
import { arena, world, weather } from './arena.js';

export const SQUARE = { x: 0, z: -42, r: 13 }, STAGE = { x: 0, z: -92, r: 14 }, PANS = [[-3.4, -9], [3.4, -20], [-8.6, -36.5], [8.6, -36.5], [-8.6, -47.5], [8.6, -47.5], [-3.2, -62], [-9.4, -86], [9.4, -86], [-9.4, -99], [9.4, -99]].map(([x, z]) => ({ x, z }));
const SHAPES = [[0, 7, 0, -31, 4.8], [0, SQUARE.z, SQUARE.r], [0, -53, 0, -80, 4.4], [0, STAGE.z, STAGE.r]], solids = [], N1 = field(91), STALLS = [[-3.7, 2, 1], [3.7, -4.5, -1], [-3.7, -16, 1], [3.7, -26.5, -1], [-3.4, -70, 1], [3.4, -58, -1]];
for (const p of PANS) solids.push({ x: p.x, z: p.z, r: 0.45, h: 1.1 }); for (const [x, z] of STALLS) for (const k of [-0.8, 0.8]) solids.push({ x: x + Math.sign(x) * 0.35, z: z + k, r: 0.62, h: 1.1 }); solids.push({ x: 0, z: -42, r: 1.6, h: 3.2 });
const flat = () => 0;
export const market = arena({ name: 'market', shapes: SHAPES, solids, flat, stone: true, high: 3.6, eave: 3.5, box: [-24, 24, -1, 10, -112, 16], gates: [[0, -29], [0, -55], [0, -79], [-4, -42], [4, -42]], over: (x, y, z) => z < -104.2 && y < 6, build });
function build(scene, temple) {
  const W = world(scene), add = m => { W.group.add(m); return m; }, r = rng(47), K = new Kit(29), F = new Foliage(), C = new Collector(4);
  for (let z = 14; z > -114; z -= 8) for (const x of [-20, -12, -4, 4, 12, 20]) K.box('stone', 8, 0.2, 8, x, -0.1, z, ['#a59c94', '#9a928c', '#ada39a'][(r() * 3) | 0]);
  add(terrain(-120, 120, 90, -190, 6, (x, z) => -0.6 - (Math.abs(x) < 26 && z < 20 && z > -118 ? 1 : 0) + smooth(60, 120, Math.hypot(x, z + 50)) * 22 * (0.6 + 0.6 * N1(x * 0.03, z * 0.03)), () => 0.6, () => 0.6));
  // shop fronts shoulder to shoulder
  let i = 0; const put = (x, z, a, o = {}) => house(K, F, mat(x, 0, z, 0, a), { w: 6.6, d: 4.8, h: 2.7, tile: true, lamp: i % 3 !== 2, seed: 40 + i++, ...o });
  for (const s of [-1, 1]) { for (const z of [7, 0, -7, -14, -21, -27.6]) put(s * 7.7, z, -s * Math.PI / 2); for (const z of [-58.5, -65.4, -72.3]) put(s * 7.3, z, -s * Math.PI / 2); }
  for (const c of [SQUARE, STAGE]) for (let k = 0; k < 14; k++) { const a = (k + 0.5) / 14 * 6.283, x = c.x + Math.sin(a) * (c.r + 2.9), z = c.z + Math.cos(a) * (c.r + 2.9); if (Math.abs(x) < 7.4 || (c === STAGE && z < -101)) continue; put(x, z, a + Math.PI, { w: 6.2 }); }
  put(0, 15.6, Math.PI, { w: 9, door: false });
  // the stage: posts, red cloth, a curling roof
  const z0 = -106.6; K.box('wood', 15, 1.1, 5, 0, 0.45, z0 - 0.6, '#6e3a28').box('wood', 15.4, 0.16, 5.4, 0, 1.05, z0 - 0.6, '#8d5a3c'); for (const x of [-7, -3.6, 3.6, 7]) K.cyl('wood', 0.2, 0.22, 4.6, x, 3.2, z0 + 1.7, '#9c2f22', 14); K.box('wood', 15.4, 0.5, 0.4, 0, 5.4, z0 + 1.7, '#2f6b60').box('paint', 7, 0.9, 0.12, 0, 4.7, z0 + 1.75, '#1c1512').box('paint', 6.6, 0.1, 0.16, 0, 4.3, z0 + 1.78, '#c99b3c').box('paint', 6.6, 0.1, 0.16, 0, 5.1, z0 + 1.78, '#c99b3c');
  for (const s of [-1, 1]) for (let k = 0; k < 14; k++) K.cyl('paint', 0.16, 0.2, 3.9, s * (3.9 + k * 0.23), 3.0, z0 + 1.3 + (k % 2) * 0.1, k % 2 ? '#a3201f' : '#84161a', 7); K.box('paint', 15, 4.2, 0.1, 0, 3, z0 - 2.6, '#4a1a20'); for (let k = 0; k < 5; k++) K.cyl('paint', 1.5 - k * 0.25, 1.5 - k * 0.25, 0.04, 0, 3.4, z0 - 2.5 + k * 0.02, ['#c99b3c', '#7d1d1f', '#d8b25a', '#5d1518', '#efd58c'][k], 30, Math.PI / 2);
  for (const d of [-1, 1]) roofPanel(C, (u, v, o) => o.set(u * 8.6 * (1 + 0.05 * v), 5.7 + 2.4 * (1 - v) ** 1.3 + 0.7 * Math.abs(u) ** 4 * v, z0 - 0.6 + d * v * 4), 48, '#4c6f63', 5, ['#c99b3c', '#a37a2c']);
  // stalls with striped awnings
  STALLS.forEach(([x, z, s], n) => { const X = x + Math.sign(x) * 0.35; K.box('wood', 1.0, 0.9, 2.7, X, 0.45, z, '#7a5a40'); for (const k of [-1.35, 1.35]) K.cyl('wood', 0.05, 0.06, 2.5, X + s * 0.5, 1.25, z + k, '#5b4330', 7); for (let k = 0; k < 7; k++) K.box('paint', 1.9, 0.05, 0.41, X + s * 0.2, 2.45, z - 1.23 + k * 0.41, k % 2 ? '#e8dcc0' : ['#b0342a', '#2f6b60', '#c27a26'][n % 3], 0, 0, -s * 0.24); for (let k = 0; k < 12; k++) K.add(k % 5 ? 'paint' : 'thatch', new THREE.SphereGeometry(0.11 + r() * 0.05, 9, 7), ['#d4622a', '#c9a13a', '#8a2f2a', '#6f8a3e'][n % 4], mat(X + (r() - 0.5) * 0.7, 0.98, z + (r() - 0.5) * 2.2)); });
  // ropes of lanterns from eave to eave
  const lamp = (x, y, z, c, k = 1) => { const g = new THREE.SphereGeometry(0.24 * k, 12, 9); g.scale(1, 1.15, 1); K.add('glow', g, (X, V) => Math.abs(V) > 0.2 * k ? '#7a2414' : c, mat(x, y, z), 0.04); K.cyl('paint', 0.1 * k, 0.1 * k, 0.07, x, y + 0.27 * k, z, '#2c1a12', 8).cyl('paint', 0.1 * k, 0.1 * k, 0.07, x, y - 0.27 * k, z, '#2c1a12', 8).cyl('paint', 0.02, 0.035, 0.26, x, y - 0.42 * k, z, '#b5332a', 5); };
  const rope = (x0, z0_, x1, z1_, h, n, sag = 0.7) => { let p = null; for (let k = 0; k <= n; k++) { const t = k / n, x = x0 + (x1 - x0) * t, z = z0_ + (z1_ - z0_) * t, y = h - Math.sin(t * Math.PI) * sag; if (p) { const d = new THREE.Vector3(x - p[0], y - p[1], z - p[2]), l = d.length(); K.add('thatch', new THREE.CylinderGeometry(0.014, 0.014, l, 4), '#4a3a2a', new THREE.Matrix4().compose(new THREE.Vector3((x + p[0]) / 2, (y + p[1]) / 2, (z + p[2]) / 2), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1))); } p = [x, y, z]; if (k && k < n) lamp(x, y - 0.36, z, ['#ff7a3a', '#ffb04a', '#ff5a3a'][k % 3], 0.8 + r() * 0.35); } };
  for (const z of [5, -1.5, -8, -14.5, -21, -27]) rope(-5.4, z, 5.4, z - 1.4, 4.1, 6); for (const z of [-57, -63, -69, -75]) rope(-5, z, 5, z + 1, 4.1, 5); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; rope(Math.sin(a) * 1, -42 + Math.cos(a) * 1, Math.sin(a) * 13.4, -42 + Math.cos(a) * 13.4, 5.6, 7, 1.3); }
  // the middle of the square: a drum tower with a paper dragon round it
  K.cyl('block', 1.45, 1.65, 0.8, 0, 0.35, -42, '#9c9488', 20).cyl('wood', 0.3, 0.36, 5.6, 0, 3, -42, '#8e2b20', 14); for (let k = 0; k < 40; k++) { const t = k / 39, a = t * 9.5, g = new THREE.SphereGeometry(0.34 * (1 - t * 0.55), 9, 7); K.add(k % 4 ? 'paint' : 'glow', g, k % 4 ? (k % 2 ? '#c99b3c' : '#b0342a') : '#ff9c42', mat(Math.sin(a) * (0.95 - t * 0.25), 4.7 - t * 3.6, -42 + Math.cos(a) * (0.95 - t * 0.25))); }
  for (const p of PANS) { K.add('paint', new THREE.LatheGeometry([[0.05, 0], [0.24, 0.05], [0.42, 0.2], [0.45, 0.3], [0.41, 0.3], [0.02, 0.1]].map(q => new THREE.Vector2(...q)), 18), '#3a2f28', mat(p.x, 0.82, p.z)); for (let k = 0; k < 3; k++) K.cyl('paint', 0.03, 0.035, 1, p.x + Math.sin(k * 2.094) * 0.2, 0.42, p.z + Math.cos(k * 2.094) * 0.2, '#2a2420', 7, Math.cos(k * 2.094) * -0.22, Math.sin(k * 2.094) * 0.22); }
  for (const s of [-1, 1]) for (let k = 0; k < 8; k++) { const z = 4 - k * 4.3; K.box('paint', 0.05, 1.7, 0.6, s * 5.05, 2.55, z, ['#a83a30', '#c8963c', '#2f6b60', '#e0d4b8'][k % 4]).box('wood', 0.5, 0.05, 0.05, s * 5.2, 3.45, z, '#4a3524'); }
  for (const [fn, rolls] of K.roofs || []) roofPanel(C, fn, rolls, '#5b6468', 5, ['#454d50', '#515a5d']);
  W.still = [...K.meshes(), ...C.chunks(surface({ scale: 0.6, side: THREE.DoubleSide }))]; W.still.forEach(add); W.fires = new Fires(20); add(W.fires.group); W.air = weather(260, '#ffb060', { len: 0.05, fall: 0.5 }); add(W.air.mesh);
  W.glow = [[0, -4], [0, -20], [0, -42], [0, -66], [0, -92]].map(([x, z]) => { const l = new THREE.PointLight('#ff9a50', 46, 24, 1.4); l.position.set(x, 4.2, z); return add(l); });
  W.light = () => W.fires.set([...PANS.filter(p => p.lit).map(p => ({ x: p.x, y: 0.98, z: p.z, s: 0.8, small: true, smoke: 0, light: 34 })), ...(W.extra || [])]);
  W.reset = () => { for (const p of PANS) p.lit = true; W.extra = null; W.air.gust.set(0.4, 0, 0.2); W.air.u.a.value = 0.5; W.light(); };
  W.update = (dt, cam) => { wind.value += dt; W.t += dt; temple.moveSky(cam); W.fires.update(dt, cam, 1); W.air.update(dt, cam); return null; }; W.reset(); return W;
}
