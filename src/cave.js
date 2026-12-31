// Under the mountain: a mouth, a great hall round a bottomless pit, two side chambers, and the crypt of the bell makers.
import * as THREE from 'three';
import { Kit, terrain, field, smooth, rocky } from './kit.js';
import { mat, rng, clamp, wind } from './art.js';
import { Fires } from './fire.js';
import { shape, round, inside } from './shape.js';

export const PIT = { x: 0, z: -38, r: 3.6 }, CRYPT = { x: 0, z: -80, r: 14 }, HALLS = [[-30, -38], [30, -38], [0, -80]], BOWLS = [[4.5, -3], [-9.5, -31], [9.5, -45], [-24.5, -35.6], [24.5, -40.4], [-2.6, -58], [-9.4, -73.5], [9.4, -73.5]].map(([x, z]) => ({ x, z }));
const N1 = field(51), N2 = field(57), rnd = (a, b) => a + Math.random() * (b - a), solids = [], C0 = {}, S = shape([[0, 0, 10], [0, -8, 0, -26, 3.2], [0, -38, 14], [-10, -38, -26, -38, 3], [-30, -38, 8], [10, -38, 26, -38, 3], [30, -38, 8], [0, -50, 0, -68, 3.2], [0, -80, 14]]);
const pit = (x, z) => PIT.r + 0.5 * N1(x * 0.5, z * 0.5) - Math.hypot(x - PIT.x, z - PIT.z), flat = (x, z) => N1(x * 0.2, z * 0.2) * 0.12, wall = (x, z) => S.d(x, z) + N2(x * 0.33, z * 0.33) * 0.55 - 0.35;
const floor = (x, z) => flat(x, z) + smooth(0, 1.9, wall(x, z)) * 8 + N1(x * 0.9, z * 0.9) * 0.25 * smooth(-1.5, 0.5, wall(x, z)) - smooth(-0.6, 0.5, pit(x, z)) * 34, roof = (x, z) => { const d = S.d(x, z); return 4.3 + 4.8 * smooth(0, 9, -d) + N2(x * 0.24, z * 0.24) * 0.8 + N1(x * 0.8, z * 0.8) * 0.35 - smooth(-0.6, 1.7, wall(x, z)) * 6.5; };
const pillars = [[-7.8, -45.8], [8.2, -30.6], [-6.4, -75], [6.4, -75], [-6.4, -86], [6.4, -86]]; for (const [x, z] of pillars) solids.push({ x, z, r: 0.75, h: 9 }); for (const b of BOWLS) solids.push({ x: b.x, z: b.z, r: 0.42, h: 1.1 });
const tombs = [[-11.4, -80, 0], [11.4, -80, 0], [-9.6, -89.4, 0.8], [9.6, -89.4, -0.8], [0, -92, 1.571]]; for (const [x, z, a] of tombs) for (const k of [-0.7, 0.7]) solids.push({ x: x + Math.sin(a) * k, z: z + Math.cos(a) * k, r: 0.75, h: 1.2 });
export const cave = {
  name: 'cave', stone: true, solids, box: [-42, 42, -2, 9, -96, 12], waterY: -30, water: 'Into the pit', air: 'Into the pit', bowls: BOWLS,
  ground(x, z, o = {}) { o.wood = false; if (pit(x, z) > 0) { o.kind = 'abyss'; o.y = -32; } else { o.kind = 'stone'; o.y = flat(x, z); } return o; },
  confine(p, pz, r = 0.4) { S.keep(p, r + 0.1); if (p.y > -2) { const dx = p.x - PIT.x, dz = p.z - PIT.z, d = Math.hypot(dx, dz), R = PIT.r + 0.55 + r * 0.6; if (d < R && d > 1e-3) { p.x = PIT.x + dx / d * R; p.z = PIT.z + dz / d * R; } } round(solids, p, r); },
  camHits(x, y, z) { if (S.d(x, z) > -0.45 || y > roof(x, z) - 0.35) return true; return (y < flat(x, z) + 0.3 && pit(x, z) < 0) || inside(solids, x, y, z); },
  /** Through the tunnels: towards the next junction on the way. */
  way(f, P) { const room = p => Math.abs(p.x) > 12 ? (p.x < 0 ? 3 : 4) : p.z > -25 ? 0 : p.z > -51 ? 1 : 2, a = room(f.p), b = room(P); if (a === b && (a !== 1 || Math.hypot((f.p.x + P.x) / 2, (f.p.z + P.z) / 2 + 38) > 4)) return [P.x, P.z]; if (a === b) return [f.p.x < 0 ? -5.5 : 5.5, (f.p.z + P.z) / 2]; if (a === 3 || a === 4) return [Math.sign(f.p.x) * 11, -38]; if (a === 0) return [0, -27]; if (a === 2) return [0, -49]; return b === 0 ? [0, -23] : b === 2 ? (f.p.z > -42 && Math.abs(f.p.x) < 5.5 ? [f.p.x < 0 ? -6 : 6, -39] : [0, -54]) : [b === 3 ? -14 : 14, -38]; },
  around(f, go) { go(PIT.x, PIT.z, PIT.r + 0.6); },
  hit(o, p) { return p.y > -1 && S.d(p.x, p.z) > -0.15 ? (Math.abs(S.d(o.x, p.z)) < Math.abs(S.d(p.x, o.z)) ? 'x' : 'z') : null; },
  spot(where, P) { for (let i = 0; i < 40; i++) { const a = rnd(0, 6.28), d = where === 'far' ? rnd(8, 13) : rnd(3.6, 7), x = P.x + Math.sin(a) * d, z = P.z + Math.cos(a) * d; if (S.d(x, z) < -1 && pit(x, z) < -1.4 && !inside(solids, x, 0.5, z)) return { from: [x, flat(x, z), z], to: null }; } return { from: [P.x, P.y, P.z + 1.5], to: null }; },
  build,
};
function build(scene, temple) {
  const W = { group: new THREE.Group(), dummies: [], t: 0, gateOpen: 0, gateTarget: 0, swing: 0, swingV: 0, ring: 0 }, add = m => { W.group.add(m); return m; }, r = rng(5), K = new Kit(14); scene.add(W.group);
  const dark = (x, z) => (0.86 + 0.14 * N1(x * 0.3, z * 0.3)) * (1 - 0.7 * smooth(-0.2, 1.4, pit(x, z))); const stone = 'float fl = smoothstep(.70, .90, vUp); vec3 so = mix(vec3(dot(gd, vec3(.33))), gd, .45) * vec3(.80,.84,.90); diffuseColor.rgb *= mix(rk * vec3(1.35,1.30,1.24), so, fl);'; add(rocky(terrain(-44, 44, 16, -100, 0.8, floor, (x, z) => 0.12 + N2(x * 0.3, z * 0.3) * 0.12, dark), 'cavern', stone, 0.35, 0.7));
  { const top = add(rocky(terrain(-44, 44, 16, -100, 0.8, roof, () => 0, (x, z) => 0.78 + 0.16 * N1(x * 0.4, z * 0.4)), 'cavern', stone, 0.2, 0.7)); const i = top.geometry.index.array; for (let k = 0; k < i.length; k += 3) { const t = i[k]; i[k] = i[k + 1]; i[k + 1] = t; } top.geometry.computeVertexNormals(); }
  // stone teeth above and below, joined into columns where men and the dead must go round them
  for (let i = 0; i < 230; i++) { const x = rnd2(r, -40, 40), z = rnd2(r, -95, 11), d = S.d(x, z); if (d > 0.3) continue; const h = 0.5 + r() * r() * 2.4, w = 0.1 + h * 0.13; K.rock(x, roof(x, z) - h * 0.35, z, w, h, w, ['#8a8073', '#7a7268', '#968a79'][i % 3]); if (d > -1.5 && d < -0.2 && i % 2) K.rock(x, flat(x, z), z, w * 1.3, h * 0.55, w * 1.3, '#847a6d'); }
  for (const [x, z] of pillars.slice(0, 2)) for (const [y, w, h] of [[0.3, 1.0, 1.5], [2.2, 0.66, 2.2], [4.6, 0.62, 2.4], [7, 0.95, 2]]) K.rock(x + (r() - 0.5) * 0.15, y, z, w, h, w, '#8c8274');
  for (const [x, z] of pillars.slice(2)) { K.box('block', 1.6, 0.4, 1.6, x, 0.15, z, '#a09684').cyl('block', 0.56, 0.62, 7.6, x, 4.1, z, '#a89c88', 16).box('block', 1.5, 0.35, 1.5, x, 1.0 - 0.55, z, '#8f8676'); for (const y of [1.4, 3.6]) K.cyl('block', 0.66, 0.66, 0.16, x, y, z, '#877d6c', 16); }
  // timber frames hold the tunnels
  const frame = (x, z, a) => { const c = Math.cos(a), s = Math.sin(a); for (const k of [-2.7, 2.7]) K.cyl('wood', 0.15, 0.18, 3.9, x + c * k, 1.85, z - s * k, '#7d6248', 9, 0, 0); K.box('wood', 5.9, 0.3, 0.32, x, 3.75, z, '#6d543d', a); }; for (const z of [-13, -18, -23]) frame(0, z, 0); for (const z of [-55, -62]) frame(0, z, 0); for (const s of [-1, 1]) for (const x of [16, 21]) frame(s * x, -38, Math.PI / 2);
  // stone coffins, some with the lid pushed off
  for (const [i, [x, z, a]] of tombs.entries()) { K.at(mat(x, 0, z, 0, a)); K.box('block', 1.35, 0.22, 2.7, 0, 0.1, 0, '#8d8474').box('block', 1.1, 0.75, 2.4, 0, 0.55, 0, '#a2978a').box('paint', 0.8, 0.02, 2.1, 0, 0.935, 0, '#0c0a09'); K.box('block', 1.25, 0.18, 2.6, i % 2 ? 0.42 : 0, 1.02, i % 2 ? 0.2 : 0, '#b0a594', i % 2 ? 0.3 : 0, 0, i % 2 ? -0.16 : 0); K.at(null); }
  for (let i = 0; i < 90; i++) { const x = rnd2(r, -38, 38), z = rnd2(r, -94, 9), d = S.d(x, z); if (d > -0.1 || d < -1.6) continue; const a = 0.12 + r() * 0.35; K.rock(x, flat(x, z) + a * 0.1, z, a, a * 0.7, a, '#7f766a'); }
  for (const b of BOWLS) { b.y = flat(b.x, b.z); for (let i = 0; i < 3; i++) { const a = i * 2.094; K.cyl('paint', 0.03, 0.035, 1.0, b.x + Math.sin(a) * 0.2, b.y + 0.45, b.z + Math.cos(a) * 0.2, '#2a2724', 7, Math.cos(a) * -0.22, Math.sin(a) * 0.22); } K.add('paint', new THREE.LatheGeometry([[0.05, 0], [0.26, 0.05], [0.42, 0.2], [0.45, 0.3], [0.41, 0.3], [0.36, 0.2], [0.02, 0.1]].map(p => new THREE.Vector2(...p)), 18), '#37322d', mat(b.x, b.y + 0.86, b.z)); }
  W.still = K.meshes(); W.still.forEach(add); W.fires = new Fires(16); add(W.fires.group); W.lamp = new THREE.PointLight('#ffc894', 0, 17, 1.3); add(W.lamp); W.burn = () => {};
  W.light = () => W.fires.set([...BOWLS.filter(b => b.lit).map(b => ({ x: b.x, y: b.y + 1.02, z: b.z, s: 0.75, small: true, smoke: 0, light: 95 })), ...(W.extra || [])]);
  W.reset = () => { for (const b of BOWLS) b.lit = true; W.extra = null; W.lamp.intensity = 0; W.light(); };
  W.update = (dt, cam) => { wind.value += dt; W.t += dt; temple.moveSky(cam); W.fires.update(dt, cam, 1); return null; }; W.reset(); return W;
}
const rnd2 = (r, a, b) => a + r() * (b - a);
