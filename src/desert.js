// The Red Desert: dunes, a court of broken columns, and the buried throne of a king who would not leave his gold.
import * as THREE from 'three';
import { Kit, terrain, field, smooth, rocky } from './kit.js';
import { mat, rng, wind } from './art.js';
import { Fires } from './fire.js';
import { arena, world, weather } from './arena.js';

export const COURT = { x: 0, z: -56, r: 15 }, THRONE = { x: 0, z: -106, r: 15 };
export const PITS = [[-5.2, 1.5, 2.5], [5.4, -3.6, 2.4], [0.4, -8.6, 2.0], [-1.6, -22, 2.3], [2.2, -33, 2.3], [-7.4, -51, 2.6], [7.6, -60, 2.7], [-1, -78, 2.2]].map(([x, z, r]) => ({ x, z, r }));
export const FIRES = [[-4.4, 3.5], [3.0, -26], [-3.4, -40], [8.6, -52], [-8.4, -64], [2.2, -82], [0, -97]].map(([x, z]) => ({ x, z }));
const SHAPES = [[0, 0, 13], [0, -10, 0, -44, 5.4], [0, COURT.z, COURT.r], [0, -68, 0, -94, 4.4], [0, THRONE.z, THRONE.r]], N1 = field(71), N2 = field(77), solids = [];
const COLS = [[-9.2, -48.5, 5.2], [9.4, -47.5, 3.0], [-11.4, -57, 2.4], [11.4, -58, 5.6], [-8.4, -66, 4.4], [9.4, -66.4, 1.9], [-3.4, -56, 3.6], [3.6, -57.2, 4.8], [-8.6, -98, 6.2], [8.6, -98, 6.2], [-10.4, -108, 6.2], [10.4, -108, 6.2], [-4.8, -104.6, 6.2], [4.8, -104.6, 3.0]];
for (const [x, z, h] of COLS) solids.push({ x, z, r: 0.78, h }); for (const f of FIRES) solids.push({ x: f.x, z: f.z, r: 0.45, h: 0.8 }); solids.push({ x: 0, z: -118.4, r: 1.7, h: 3 });
const flat = (x, z) => N1(x * 0.12, z * 0.12) * 0.22 + N2(x * 0.4, z * 0.4) * 0.05;
const ridge = (x, z) => { const a = x * 0.052 + z * 0.021 + N1(x * 0.02, z * 0.02) * 1.6, t = a - Math.floor(a); return t < 0.72 ? smooth(0, 0.72, t) : 1 - smooth(0.72, 1, t); };
const land = (x, z) => { const d = desert.S.d(x, z); return flat(x, z) + smooth(0.1, 6, d) * 2.7 + smooth(3, 26, d) * (2 + 9 * ridge(x, z)) + smooth(20, 60, d) * 5; };
export const desert = arena({ name: 'desert', shapes: SHAPES, solids, flat, land: (x, z) => land(x, z), box: [-24, 24, -1, 10, -124, 16], high: 3, eave: 2.8, gates: [[0, -12], [0, -42], [0, -70], [0, -92]], air: 'Under the sand', build });
/** While the quicksand is awake, the dead know better than to walk into it. */
desert.around = (f, go) => { if (PITS.on) for (const p of PITS) go(p.x, p.z, p.r + 0.25); };
function build(scene, temple) {
  const W = world(scene), add = m => { W.group.add(m); return m; }, r = rng(31), K = new Kit(21);
  add(rocky(terrain(-84, 84, 66, -176, 1.5, land, () => 0.3, (x, z) => 0.92 + 0.08 * N1(x * 0.2, z * 0.2)), 'redsand', 'float rp = sin(vAt.x * 5.2 + vAt.z * 2.1 + sin(vAt.z * .7 + vAt.x * .22) * 2.4 + big * 6.) * .5 + .5; vec3 sd = mix(vec3(.74,.44,.22), vec3(.90,.62,.36), big * .8 + .2 * mid) * (.86 + .13 * rp + .10 * fine); diffuseColor.rgb *= mix(rk * vec3(1.7,1.05,.70), sd, smoothstep(.34, .62, vUp));', 0.22));
  const stone = ['#c79a6a', '#b98a5c', '#d2a878'];
  COLS.forEach(([x, z, h], i) => { const y = flat(x, z); K.box('block', 1.9, 0.5, 1.9, x, y + 0.1, z, stone[1], r()); for (let k = 0; k * 1.02 < h; k++) K.cyl('block', 0.62, 0.66, Math.min(1.0, h - k * 1.02), x + (r() - 0.5) * 0.07, y + 0.35 + k * 1.02 + Math.min(1.0, h - k * 1.02) / 2, z + (r() - 0.5) * 0.07, stone[k % 3], 18, 0, 0, r() * 6); if (h > 6) K.box('block', 1.7, 0.4, 1.7, x, y + 6.7, z, stone[2]); if (h < 4) K.cyl('block', 0.6, 0.62, 2.1, x + (i % 2 ? 1.9 : -1.9), y + 0.42, z + 1.1, stone[0], 16, Math.PI / 2, 0, r() * 3); });
  for (const [a, b] of [[8, 9], [10, 11]]) { const [x, z] = COLS[a], [X] = COLS[b]; if (z > -100) K.box('block', X - x + 2, 0.8, 1.3, 0, flat(0, z) + 7.3, z, stone[1]); } // the lintel that still stands
  // a stone king, drowned to the chin
  const head = (x, z, y, s, a) => { K.at(mat(x, y, z, 0.12, a, 0.10, s, s, s)); K.rock(0, 1.4, 0, 1.5, 1.9, 1.4, '#c0936a'); K.box('rock', 0.42, 1.1, 0.5, 0, 1.35, 1.32, '#c79c72', 0, -0.16); for (const q of [-1, 1]) { K.box('rock', 0.85, 0.22, 0.3, q * 0.62, 1.95, 1.12, '#b4865c', q * 0.35).box('paint', 0.5, 0.17, 0.2, q * 0.6, 1.68, 1.17, '#5c3b26', q * 0.35).box('rock', 0.3, 1.3, 0.8, q * 1.5, 1.4, 0, '#b4865c'); } K.box('rock', 0.95, 0.16, 0.3, 0, 0.52, 1.2, '#7d5638').cyl('block', 1.55, 1.7, 0.7, 0, 2.75, -0.05, '#d2a878', 20).cyl('block', 0.7, 1.35, 1.3, 0, 3.7, -0.1, '#c79a6a', 16); K.at(null); };
  head(-19.5, -30, land(-19.5, -30) - 0.6, 2.0, 1.1); head(20, -84, land(20, -84) - 0.9, 2.3, -1.2); head(0, -118.4, flat(0, -118) - 0.2, 1.05, 0);
  // the ribs of something very large
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) { const h = 3.4 + 2.2 * Math.sin((i + 1) / 9 * 3.14), g = new THREE.TorusGeometry(h, 0.17 + 0.05 * Math.sin(i), 7, 18, 1.5); K.add('paint', g, (X, Y) => Y > h * 0.8 ? '#efe3c8' : '#d8c6a2', mat(16.5, land(16.5, -8 - i * 2.1) - 1.6, -8 - i * 2.1, 0, s > 0 ? 0 : Math.PI, 0)); }
  // dead saxaul: trunks and bare arms
  for (let i = 0; i < 34; i++) { const x = (r() - 0.5) * 66, z = 22 - r() * 140, d = desert.S.d(x, z); if (d < 0.8 || d > 22) continue; const y = land(x, z), h = 1.4 + r() * 1.8, a = r() * 6; K.cyl('wood', 0.06, 0.15, h, x, y + h / 2 - 0.2, z, '#6d5744', 7, (r() - 0.5) * 0.5, (r() - 0.5) * 0.5); for (let k = 0; k < 4; k++) K.cyl('wood', 0.015, 0.05, h * 0.7, x + Math.sin(a + k * 1.6) * h * 0.24, y + h * 0.8, z + Math.cos(a + k * 1.6) * h * 0.24, '#7a634e', 5, Math.cos(a + k * 1.6) * 0.8, -Math.sin(a + k * 1.6) * 0.8); }
  for (let i = 0; i < 46; i++) { const x = (r() - 0.5) * 70, z = 20 - r() * 144, d = desert.S.d(x, z); if (d < 0.5 || d > 24) continue; const a = 0.3 + r() * r() * 1.7; K.rock(x, land(x, z) + a * 0.1, z, a, a * 0.7, a, '#a56a44'); }
  // low broken walls round the two courts
  for (const c of [COURT, THRONE]) for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, x = c.x + Math.sin(a) * (c.r + 0.7), z = c.z + Math.cos(a) * (c.r + 0.7); if (desert.S.d(x, z) < 0.35 || r() < 0.22) continue; const h = 0.9 + r() * 2.4; K.box('block', 3.2, h, 0.8, x, flat(x, z) + h / 2 - 0.2, z, stone[i % 3], a); }
  for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) for (const c of [COURT, THRONE]) { const x = c.x + i * 2.6, z = c.z + j * 2.6; if (Math.hypot(x - c.x, z - c.z) > c.r - 2 || r() < 0.45 || PITS.some(p => Math.hypot(p.x - x, p.z - z) < p.r + 1.5)) continue; K.box('stone', 2.4, 0.12, 2.4, x, flat(x, z) - 0.015, z, '#d8b088', (r() - 0.5) * 0.12); } // paving, half swept clean
  for (const f of FIRES) { f.y = flat(f.x, f.z); K.cyl('block', 0.42, 0.52, 0.5, f.x, f.y + 0.2, f.z, '#a87a50', 10); K.cyl('paint', 0.36, 0.3, 0.1, f.x, f.y + 0.48, f.z, '#2b2019', 10); for (let i = 0; i < 4; i++) K.cyl('wood', 0.04, 0.05, 0.6, f.x + Math.sin(i * 1.6) * 0.1, f.y + 0.55, f.z + Math.cos(i * 1.6) * 0.1, '#4a3526', 6, 1.1, 0, i * 1.6); }
  W.still = K.meshes(); W.still.forEach(add); W.fires = new Fires(16); add(W.fires.group); W.air = weather(1100, '#f0c890', { len: 0.03, fall: -0.4 }); add(W.air.mesh);
  // quicksand: a slow whirl, darker towards the middle
  W.pits = PITS.map(p => { const m = new THREE.Mesh(new THREE.CircleGeometry(p.r, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: wind }, vertexShader: 'varying vec2 u; void main(){ u = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float t; varying vec2 u; void main(){ float l = length(u), a = atan(u.y, u.x); float s = sin(a * 3. + l * 15. - t * 2.2) * .5 + .5; vec3 c = mix(vec3(.16,.075,.03), vec3(.50,.27,.12), l * .75 + s * .18); gl_FragColor = vec4(c, smoothstep(1., .80, l) * .92);\n#include <colorspace_fragment>\n }' })); m.position.set(p.x, flat(p.x, p.z) + 0.09, p.z); m.renderOrder = 1; return add(m); });
  W.light = () => W.fires.set([...FIRES.filter(f => f.lit).map(f => ({ x: f.x, y: f.y + 0.6, z: f.z, s: 1.1, small: true, smoke: 1, light: 60 })), ...(W.extra || [])]);
  W.reset = () => { for (const f of FIRES) f.lit = false; W.extra = null; W.air.gust.set(3, 0, 1.2); W.air.u.a.value = 0.35; for (const m of W.pits) m.visible = false; W.light(); };
  W.update = (dt, cam) => { wind.value += dt; W.t += dt; temple.moveSky(cam); W.fires.update(dt, cam, 1); W.air.update(dt, cam); return null; }; W.reset(); return W;
}
