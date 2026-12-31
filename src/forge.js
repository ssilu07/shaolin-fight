// The Fire Mountain: a rim of black rock, a bridge over molten stone, the ring of anvils, and the forge where every bell was poured.
import * as THREE from 'three';
import { Kit, terrain, field, smooth, rocky } from './kit.js';
import { mat, rng, wind } from './art.js';
import { Fires } from './fire.js';
import { arena, world, weather, lava } from './arena.js';

export const RING = { x: 0, z: -44, r: 13 }, HALL = { x: 0, z: -90, r: 15 }, SLABS = [[-6.6, -39], [6.4, -38], [-7.4, -49], [7.2, -50], [0, -52.6], [0, -35.4]].map(([x, z]) => ({ x, z, r: 1.55 })), VATS = [[-9.2, -84], [9.2, -84], [0, -100.5]].map(([x, z]) => ({ x, z }));
const SHAPES = [[0, 0, 9.5], [0, -7, 0, -33, 2.8], [0, RING.z, RING.r], [0, -55, 0, -77, 2.6], [0, HALL.z, HALL.r]], N1 = field(101), N2 = field(103), solids = [{ x: 0, z: -44, r: 1.5, h: 2.6 }];
for (const v of VATS) solids.push({ x: v.x, z: v.z, r: 1.05, h: 1.2 }); for (const s of [-1, 1]) solids.push({ x: s * 11.4, z: -95, r: 0.8, h: 5 });
const flat = (x, z) => { let y = N1(x * 0.2, z * 0.2) * 0.07; for (const s of SLABS) y = Math.max(y, 0.34 * (1 - smooth(s.r - 0.1, s.r + 0.12, Math.hypot(x - s.x, z - s.z)))); return y; };
const land = (x, z) => { const d = forge.S.d(x, z) + N2(x * 0.5, z * 0.5) * 0.25; return N1(x * 0.2, z * 0.2) * 0.07 - smooth(0.0, 1.4, d) * 5.2 - smooth(1, 5, d) * 3 + smooth(21, 60, d) * (26 + 16 * N1(x * 0.05, z * 0.05)) + smooth(20, 26, d) * 4 * N2(x * 0.15, z * 0.15); };
export const forge = arena({ name: 'forge', shapes: SHAPES, solids, flat, out: 'abyss', deep: -5, air: 'Into the fire', stone: true, box: [-22, 22, -5, 10, -110, 14], gates: [[0, -8], [0, -32.5], [0, -56], [0, -76.5], [-3.6, -44], [3.6, -44]], build });
function build(scene, temple) {
  const W = world(scene), add = m => { W.group.add(m); return m; }, r = rng(53), K = new Kit(33);
  add(rocky(terrain(-96, 96, 78, -178, 1.35, land, () => 0.2, (x, z) => 0.9 + 0.1 * N1(x * 0.3, z * 0.3)), 'cinder', 'float cr = smoothstep(.36,.30,tri(map2, .34, aw, ax, ay)); vec3 bs = vec3(.27,.235,.23) * (.75 + big * .8) * (.65 + fine * 1.1); vec3 cc = mix(rk * vec3(.62,.50,.48), bs, smoothstep(.5,.85,vUp)); diffuseColor.rgb *= cc; totalEmissiveRadiance += vec3(1.0,.20,.03) * smoothstep(-1.2,-4.4,vAt.y) * (.35 + .5 * mid) + vec3(.9,.18,.02) * cr * smoothstep(-.1,-2.,vAt.y) * .5;', 0.45, 0.8));
  W.lava = add(lava(-4.4, -44));
  // the slabs that stay cool
  for (const s of SLABS) { K.cyl('block', s.r, s.r + 0.1, 0.5, s.x, 0.09, s.z, '#8f9aa0', 30).cyl('paint', s.r - 0.25, s.r - 0.25, 0.02, s.x, 0.345, s.z, '#59656b', 30).cyl('block', s.r - 0.4, s.r - 0.4, 0.03, s.x, 0.348, s.z, '#a4afb5', 30); }
  // the great anvil in the middle of the ring
  K.cyl('block', 1.25, 1.5, 0.9, 0, 0.4, -44, '#4c4846', 16).box('paint', 0.9, 0.9, 1.2, 0, 1.2, -44, '#38383c').box('paint', 1.5, 0.55, 2.6, 0, 1.9, -44, '#4b4c52').add('paint', new THREE.ConeGeometry(0.5, 1.4, 14), '#4b4c52', mat(0, 1.95, -42.1, Math.PI / 2));
  // chains strung over the ring from rock to rock
  const chain = (a, b, sag) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), n = Math.round(A.distanceTo(B) / 0.42); let p = A; for (let i = 1; i <= n; i++) { const t = i / n, q = A.clone().lerp(B, t); q.y -= Math.sin(t * Math.PI) * sag; const g = new THREE.TorusGeometry(0.2, 0.055, 6, 10); g.scale(0.75, 1.35, 1); const m = new THREE.Matrix4().compose(p.clone().add(q).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), i % 2 ? 0 : Math.PI / 2)), new THREE.Vector3(1, 1, 1)); K.add('paint', g, '#4a4340', m); p = q; } };
  for (const [x, z] of [[-17, -34], [17, -34], [-17, -54], [17, -54]]) { K.rock(x, 0, z, 2.2, 6.5, 2.2, '#4a4240'); chain([x * 0.94, 5.4, z], [0, 7.5, -44], 1.6); } 
  // the bell that was never finished, hung over the anvil
  K.add('paint', new THREE.LatheGeometry([[0.02, 2.6], [0.7, 2.45], [0.95, 1.9], [1.02, 1.0], [1.14, 0.4], [1.32, 0], [1.2, 0.02], [0.95, 1.0], [0.02, 2.4]].map(p => new THREE.Vector2(...p)), 26), (X, Y) => Y < 0.5 ? '#e0602a' : Y < 0.9 ? '#8c4a30' : '#5c5046', mat(0, 4.9, -44));
  // the forge: a back wall of hot brick, four mouths, bellows, moulds
  const z0 = HALL.z - 16.4; K.box('block', 26, 8, 2.4, 0, 3, z0, '#5d4a44').box('block', 27, 0.9, 3, 0, 7.2, z0, '#40353a'); for (const x of [-9, -3, 3, 9]) { K.box('paint', 3, 3.2, 0.2, x, 1.9, z0 + 1.2, '#1c0f0c').box('glow', 2.4, 2.4, 0.1, x, 1.6, z0 + 1.32, (X, Y) => Y > 0.5 ? '#ff7a2a' : '#ffc060'); K.box('block', 3.6, 0.5, 0.7, x, 3.7, z0 + 1.35, '#74605a'); K.cyl('block', 0.8, 1.0, 5, x, 10, z0, '#4a3e3c', 14); }
  for (const s of [-1, 1]) { K.cyl('block', 0.72, 0.85, 5.4, s * 11.4, 2.5, -95, '#5c524e', 16).cyl('block', 1.0, 0.8, 0.5, s * 11.4, 5.3, -95, '#74685f', 16); }
  for (const v of VATS) { K.cyl('wood', 1.0, 0.9, 1.0, v.x, 0.5, v.z, '#6f5a48', 20).cyl('paint', 1.03, 1.0, 0.1, v.x, 0.85, v.z, '#33302e', 20).cyl('paint', 0.98, 0.95, 0.1, v.x, 0.25, v.z, '#33302e', 20).cyl('paint', 0.92, 0.92, 0.04, v.x, 0.97, v.z, '#5f8ea0', 20); }
  for (let i = 0; i < 26; i++) { const a = r() * 6.283, c = i % 2 ? RING : HALL, d = c.r - 0.3 + r() * 0.9, x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d, q = 0.25 + r() * 0.5; if (Math.abs(x) < 4) continue; K.rock(x, 0.02, z, q, q * 0.8, q, '#4a4240'); }
  for (let i = 0; i < 24; i++) { const a = r() * 6.283, d = 18 + r() * 14, x = Math.sin(a) * d, z = -44 + Math.cos(a) * d * 2; if (forge.S.d(x, z) < 3.5) continue; const q = 0.8 + r() * 1.8; K.rock(x, -4.2, z, q, q * (0.7 + r() * 1.6), q, '#3c3432'); }
  W.still = K.meshes(); W.still.forEach(add); W.fires = new Fires(20); add(W.fires.group); W.air = weather(700, '#ff9040', { len: 0.03, fall: 1.4 }); add(W.air.mesh);
  W.glow = [[-12, -20], [13, -44], [-13, -62], [0, -100]].map(([x, z]) => { const l = new THREE.PointLight('#ff5a20', 60, 30, 1.3); l.position.set(x, z < -90 ? 3 : -1.5, z); return add(l); });
  // the floor of the ring, when the heat comes up through it
  W.hot = new THREE.Mesh(new THREE.CircleGeometry(RING.r, 60).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: wind, k: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float t, k; varying vec2 u; void main(){ float a = sin(u.x * 1.7 + sin(u.y * 1.3 + t) * 1.4) * sin(u.y * 1.9 + sin(u.x * 1.1 - t * .7) * 1.6); vec3 c = mix(vec3(.9,.10,.01), vec3(1.7,.85,.18), smoothstep(-.2,1.,a) * k); gl_FragColor = vec4(c, k * (.55 + .35 * a));\n#include <colorspace_fragment>\n }' })); W.hot.position.set(0, 0.10, RING.z); W.hot.renderOrder = 1; W.hot.visible = false; add(W.hot);
  W.light = () => W.fires.set([[-8.2, 3.5], [8.2, 3.5]].map(([x, z]) => ({ x, y: 0.2, z, s: 0.7, small: true, smoke: 0, light: 20 })).concat(W.extra || []));
  W.reset = () => { W.extra = null; W.air.gust.set(0.8, 0, 0.3); W.air.u.a.value = 0.8; W.hot.visible = false; W.hot.material.uniforms.k.value = 0; W.lava.position.y = -4.4; W.light(); };
  W.update = (dt, cam) => { wind.value += dt; W.t += dt; temple.moveSky(cam); W.fires.update(dt, cam, 1); W.air.update(dt, cam); for (const l of W.glow) l.intensity = 60 * (0.9 + 0.1 * Math.sin(W.t * 2.3 + l.position.z)); return null; }; W.reset(); return W;
}
