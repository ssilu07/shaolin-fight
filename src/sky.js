// The Palace Above the Clouds: white terraces joined by narrow bridges, with nothing at all beneath them.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { mat, rng, wind, worldTex, Collector, surface } from './art.js';
import { Foliage, roofPanel } from './world.js';
import { Fires } from './fire.js';
import { arena, world, weather, clouds, lay } from './arena.js';

export const LOTUS = { x: 0, z: -37, r: 12 }, CROWN = { x: 0, z: -82, r: 16 }, ISLES = [[-23, -37], [23, -37]].map(([x, z]) => ({ x, z, r: 5.5 }));
const SHAPES = [[0, 0, 9.5], [0, -7, 0, -27, 2.4], [0, LOTUS.z, LOTUS.r], [-10, -37, -19, -37, 1.9], [10, -37, 19, -37, 1.9], [-23, -37, 5.5], [23, -37, 5.5], [0, -47, 0, -68, 2.4], [0, CROWN.z, CROWN.r]], solids = [];
const COLS = [[-7.2, -29.6], [7.2, -29.6], [-7.2, -44.4], [7.2, -44.4], [-11.4, -73.5], [11.4, -73.5], [-13.6, -84], [13.6, -84], [-10, -93.2], [10, -93.2]]; for (const [x, z] of COLS) solids.push({ x, z, r: 0.6, h: 5 });
const flat = () => 0;
export const sky = arena({ name: 'sky', shapes: SHAPES, solids, flat, out: 'abyss', deep: -40, air: 'Through the clouds', stone: true, box: [-30, 30, -2, 9, -102, 14], gates: [[0, -8.5], [0, -26.5], [0, -48], [0, -67], [-11, -37], [11, -37], [-18.8, -37], [18.8, -37]], build });
function build(scene, temple) {
  const W = world(scene), add = m => { W.group.add(m); return m; }, r = rng(59), K = new Kit(37), F = new Foliage(), C = new Collector(6);
  const marble = new THREE.Color(1.75, 1.85, 2.0); lay(K, 'stone', SHAPES, 0, 0.6, () => marble, ['paint', '#d2a94e']); for (const s of SHAPES) if (s.length === 3) { const [x, z, R] = s; K.cyl('block', R - 0.1, R * 0.86, 1.0, x, -1.1, z, '#c5cbd2', 48); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + r(), d = R * (0.25 + r() * 0.5), h = R * (0.35 + r() * 0.45); K.rock(x + Math.sin(a) * d, -1.9 - h * 1.25, z + Math.cos(a) * d, R * 0.36, h, R * 0.36, ['#9aa3b0', '#8a93a2', '#a9b0ba'][i % 3]); } for (let k = 0; k < 4; k++) K.add('paint', new THREE.TorusGeometry(R * (0.3 + k * 0.2), 0.045, 5, 64), k % 2 ? '#c9a55a' : '#9fb4bf', mat(x, 0.0, z, Math.PI / 2)); }
  for (const [x, z, X, Z, w] of SHAPES.filter(s => s.length === 5)) { const along = X === x, n = Math.round(Math.hypot(X - x, Z - z) / 2); for (let i = 1; i < n; i++) for (const s of [-1, 1]) { const px = along ? s * (w - 0.02) : x + (X - x) * i / n, pz = along ? z + (Z - z) * i / n : z + s * (w - 0.02); if (sky.S.d(px, pz) < -0.4) continue; K.box('block', 0.22, 0.5, 0.22, px, 0.2, pz, '#f2f3f4').add('paint', new THREE.SphereGeometry(0.13, 10, 8), '#d2a94e', mat(px, 0.55, pz)); } }
  for (const [x, z] of COLS) { K.cyl('paint', 0.42, 0.48, 5.2, x, 2.6, z, '#a63a2c', 20).cyl('block', 0.72, 0.82, 0.4, x, 0.2, z, '#dfe3e6', 20).cyl('paint', 0.52, 0.46, 0.3, x, 5.2, z, '#d2a94e', 20); for (let k = 0; k < 14; k++) { const a = k * 0.62; K.add('paint', new THREE.SphereGeometry(0.12, 7, 6), k % 3 ? '#d8b25a' : '#efd58c', mat(x + Math.sin(a) * 0.5, 0.9 + k * 0.27, z + Math.cos(a) * 0.5)); } }
  // the palace: three roofs, one over another, behind the last terrace
  const roof = (y, w, d, z, h) => { for (const s of [-1, 1]) { roofPanel(C, (u, v, o) => o.set(u * w * (0.55 + 0.45 * v), y + h * (1 - v) ** 1.35 + 0.9 * Math.abs(u) ** 4 * v * v, z + s * v * d), Math.round(w * 4), '#c98f36', 6, ['#8a2d22', '#e0b458']); roofPanel(C, (u, v, o) => o.set(s * w * (0.55 + 0.45 * v), y + h * (1 - v) ** 1.35 + 0.9 * Math.abs(u) ** 4 * v * v, z + u * v * d), Math.round(d * 3), '#c98f36', 6, ['#8a2d22', '#e0b458']); } K.box('paint', w * 1.12, 0.4, 0.4, 0, y + h + 0.1, z, '#8a2d22'); };
  const P = -108; K.cyl('stone', 15, 14, 1.2, 0, -0.4, P - 1, '#e4e7ea', 50); K.box('block', 24, 1.6, 11, 0, 0.8, P, '#dfe3e6'); for (let k = 0; k < 4; k++) K.box('stone', 8, 0.4, 0.8, 0, 0.2 + k * 0.4, P + 8 - k * 0.7, '#eef0f1'); for (const [y, w, d, h] of [[1.6, 10, 4, 4.2], [7.2, 7.4, 3, 3.2], [11.8, 5, 2.2, 2.8]]) { K.box('paint', w * 2, h, d * 2, 0, y + h / 2, P, '#8f2f25'); for (let i = 0; i <= 8; i++) K.cyl('paint', 0.22, 0.24, h, -w + i * w / 4, y + h / 2, P + d + 0.4, '#b8402f', 12); for (let i = 0; i < 8; i++) K.box('glow', w / 5, h * 0.55, 0.1, -w + (i + 0.5) * w / 4, y + h * 0.5, P + d + 0.06, '#ffd890'); roof(y + h, w + 2.4, d + 2.6, P, 2.2); }
  for (const [x, z, s, y] of [[-62, -70, 1.4, -6], [58, -96, 1.7, -3], [-46, -140, 2, 4], [70, -20, 1.2, -9], [-74, 0, 1.3, -8]]) { K.at(mat(x, y, z, 0, 0, 0, s, s, s)); for (let k = 0; k < 6; k++) K.rock((r() - 0.5) * 6, -2 - r() * 3, (r() - 0.5) * 6, 3.4, 3.5 + r() * 2, 3.4, '#8f9aa9'); for (let k = 0; k < 4; k++) K.cyl('paint', 2.2 - k * 0.4, 2.2 - k * 0.4, 1.8, 0, 1.6 + k * 2.4, 0, '#a5483a', 8).cyl('paint', 1.4 - k * 0.3, 3.4 - k * 0.5, 0.7, 0, 2.8 + k * 2.4, 0, '#b98a3c', 8); K.at(null); } // far pagodas on stones of their own
  for (const [x, z, h] of [[-6.6, 5.6, 4.6], [6.8, 5, 4.2], [-26, -40, 4.4], [26, -34, 4.6]]) F.tree(K_(K), x, 0, z, h, 2.2, 0, 1.5, 120);
  W.still = [...K.meshes(), ...C.chunks(surface({ scale: 0.6, side: THREE.DoubleSide })), ...F.meshes(worldTex.leaf)]; W.still.forEach(add); W.leaves = F.share; W.mist0 = add(clouds(-10, -50)); W.mist0.material.uniforms.sky.value.set('#ffffff');
  W.fires = new Fires(12); add(W.fires.group); W.air = weather(420, '#ffd6e0', { len: 0.05, fall: -0.7 }); add(W.air.mesh); W.gust = W.air.gust;
  W.light = () => W.fires.set(W.extra || []); W.tone = m => { W.mist0.material.uniforms.sky.value.set(m.cloud || m.fog); };
  W.reset = () => { W.extra = null; W.gust.set(1.0, 0, 0.5); W.air.u.a.value = 0.7; W.light(); };
  W.update = (dt, cam) => { wind.value += dt; W.t += dt; temple.moveSky(cam); W.fires.update(dt, cam, 1); W.air.update(dt, cam); return null; }; W.reset(); return W;
}
/** Boughs are built by a plain collector: let them grow in the kit's own timber. */
const K_ = K => ({ add: (g, c) => K.add('wood', g, c) });
