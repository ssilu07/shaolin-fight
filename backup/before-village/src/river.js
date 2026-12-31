// The Black River: a log raft in the middle of the stream. The raft stands still and the valley runs past it, so everything on deck keeps its footing.
import * as THREE from 'three';
import { Kit, terrain, house, field, smooth } from './kit.js';
import { mat, rng, clamp, lerp, wind, worldTex } from './art.js';
import { Foliage } from './world.js';
import { Fires } from './fire.js';
import { round, inside } from './shape.js';

export const RAFT = { x: 3.7, z: 5.8 };
const LEN = 71.4, N1 = field(31), N2 = field(37), rnd = (a, b) => a + Math.random() * (b - a), solids = [], C0 = {};
for (const x of [-1, 1]) for (const z of [-1, 1]) solids.push({ x: x * (RAFT.x - 0.12), z: z * (RAFT.z - 0.15), r: 0.12, h: 1.5 });
const loop = (f, x, t) => { const w = smooth(LEN - 16, LEN, t); return f(x, t) * (1 - w) + f(x, t - LEN) * w; }; // the end of the valley meets its beginning
const bank = t => 12.6 + 1.6 * Math.sin(t / LEN * 6.2832) + 0.8 * Math.sin(t / LEN * 18.85 + 1);
const land = (x, z) => { const t = -z, d = Math.abs(x) - bank(t), n = loop((a, b) => N1(a * 0.11, b * 0.11), x, t), m = loop((a, b) => N2(a * 0.06, b * 0.06), x, t); return -2.4 + smooth(-2.2, 1.6, d) * 2.6 + smooth(0.5, 9, d) * (1.5 + n) + smooth(8, 30, d) * (17 + 9 * m) + n * 0.25; };
export const river = {
  name: 'river', solids, box: [-14, 14, -2, 8, -14, 14], waterY: -0.45, water: 'Into the river', air: 'Into the river',
  ground(x, z, o = {}) { const on = Math.abs(x) < RAFT.x + 0.1 && Math.abs(z) < RAFT.z + 0.1; o.kind = on ? 'stone' : 'water'; o.wood = on; o.y = on ? 0 : -1.1; return o; },
  confine(p, pz, r = 0.4) { p.x = clamp(p.x, -RAFT.x + r * 0.6, RAFT.x - r * 0.6); p.z = clamp(p.z, -RAFT.z + r * 0.6, RAFT.z - r * 0.6); round(solids, p, r); },
  camHits(x, y, z) { return y < (Math.abs(x) < RAFT.x && Math.abs(z) < RAFT.z ? 0.3 : -0.2); }, way: (f, P) => [P.x, P.z], around() {}, hit: () => null,
  spot(where, P) {
    if (where === 'front' || where === 'back') { const s = where === 'front' ? -1 : 1, x = rnd(-2.4, 2.4); return { from: [x, -1.45, s * (RAFT.z + 1.3)], to: [x, s * rnd(RAFT.z - 2, RAFT.z - 1)] }; }
    const s = where === 'left' ? -1 : where === 'right' ? 1 : Math.random() < 0.5 ? -1 : 1, z = clamp(P.z + rnd(-4, 4), -RAFT.z + 0.8, RAFT.z - 0.8); return { from: [s * (RAFT.x + 1.3), -1.45, z], to: [s * rnd(RAFT.x - 1.4, RAFT.x - 0.6), z + rnd(-0.4, 0.4)] };
  },
  build,
};
function build(scene, temple) {
  const W = { group: new THREE.Group(), dummies: [], t: 0, gateOpen: 0, gateTarget: 0, swing: 0, swingV: 0, ring: 0, still: [], flow: 4, side: 0, lean: 0, run: 0 }, r = rng(12), K = new Kit(9), F = new Foliage(), valley = new THREE.Group(), V3 = (x, y, z) => new THREE.Vector3(x, y, z), k = new THREE.Color(); scene.add(W.group); W.group.add(valley);
  // one stretch of valley, drawn four times over
  const tile = new THREE.Group(); tile.add(terrain(-63, 63, 0, -LEN, 1.4, land, (x, z) => clamp(smooth(0.5, 4, Math.abs(x) - bank(-z)) + N2(x * 0.3, z * 0.3) * 0.25, 0, 1), (x, z) => 0.55 + 0.45 * smooth(-1.4, 1.6, Math.abs(x) - bank(-z))));
  const shore = (s, d, z) => { const x = s * (bank(-z) + d); return V3(x, land(x, z), z); };
  for (let i = 0; i < 300; i++) { const p = shore(r() < 0.5 ? -1 : 1, -1.6 + r() * 2.6, -1 - r() * (LEN - 2)), h = 1.3 + r() * 1.1, o = V3(p.x, p.y - 0.4, p.z); for (let j = 0; j < 4; j++) F.spray(V3(p.x + (r() - 0.5) * 0.6, p.y - 0.15, p.z + (r() - 0.5) * 0.6), V3((r() - 0.5) * 0.5, 1, (r() - 0.5) * 0.5).normalize(), h, 1, k.set(r() < 0.6 ? '#8c8f58' : '#a5975e').multiplyScalar(0.75), o, V3(0.6, 1.6, 0.6), 0.6); } // reeds
  for (let i = 0; i < 34; i++) { // willows and scrub up the banks
    const s = i % 2 ? 1 : -1, p = shore(s, 1.5 + r() * 13, -3 - r() * (LEN - 6)), h = 3.4 + r() * 2.8, lean = -s * (0.1 + r() * 0.2), top = V3(p.x + Math.sin(lean) * h * -1, p.y + h, p.z); K.cyl('wood', 0.12, 0.24, h, (p.x + top.x) / 2, p.y + h / 2 - 0.1, p.z, '#6a5744', 9, 0, lean);
    for (let j = 0; j < 7; j++) { const a = j / 7 * 6.28 + r(), q = V3(top.x + Math.sin(a) * 0.6, top.y - 0.5 + r() * 0.8, p.z + Math.cos(a) * 0.6); for (let n = 0; n < 13; n++) { const t = 0.2 + r() * 1.8; F.spray(V3(q.x + Math.sin(a) * t, q.y + 0.5 - t * 0.35 + r() * 0.5, q.z + Math.cos(a) * t), V3(Math.sin(a) * 0.35, -1, Math.cos(a) * 0.35).normalize(), 1.2 + r() * 0.9, r() < 0.5 ? 0 : 2, k.setRGB(0.66, 0.66, 0.50).multiplyScalar(0.75 + r() * 0.4), V3(top.x, top.y - 0.4, p.z), V3(2.4, 1.8, 2.4), 0.9); } }
  }
  for (let i = 0; i < 44; i++) { const p = shore(r() < 0.5 ? -1 : 1, -1.8 + r() * 5, -r() * LEN), a = 0.35 + r() * r() * 1.3; K.rock(p.x, p.y + a * 0.2, clamp(p.z, -LEN + 1, -1), a, a * 0.7, a, r() < 0.5 ? '#6f6c64' : '#7f7a6e'); }
  house(K, F, mat(-14.3, -1.7, -22, 0.10, Math.PI / 2 - 0.3, 0.07), { w: 6.4, d: 5, seed: 21 }); house(K, F, mat(15.2, -1.5, -52, -0.08, -Math.PI / 2 + 0.25, -0.05), { w: 6.4, d: 5, seed: 23, burnt: true }); // the drowned village
  for (const x of [-1, 1]) for (let i = 0; i < 5; i++) K.cyl('wood', 0.11, 0.13, 3.2, x * 10.6, -0.9 + r() * 0.3, -34 - i * 1.7 * x, '#5e4c3c', 8, (r() - 0.5) * 0.2, (r() - 0.5) * 0.2);
  tile.add(...K.meshes(), ...F.meshes(worldTex.bamboo)); W.leaves = F.share; tile.traverse(o => { o.castShadow = false; }); W.tiles = [tile, tile.clone(), tile.clone(), tile.clone()]; valley.add(...W.tiles);
  // stones in the stream
  W.rocks = Array.from({ length: 7 }, (_, i) => { const q = new Kit(40 + i), g = new THREE.Group(); q.rock(0, 0.05, 0, 1.15, 1.25, 1.2, '#5f5d58').rock(0.8, -0.35, 0.5, 0.7, 0.6, 0.8, '#6b6860'); const foam = new THREE.Mesh(new THREE.RingGeometry(0.9, 2.1, 28).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: wind }, vertexShader: 'varying vec2 p; void main(){ p=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 p; uniform float t; void main(){ float r=length(p), a=atan(p.x,p.y); float k=smoothstep(2.1,1.2,r+.25*sin(a*7.+t*6.)+.15*sin(a*13.-t*9.)); gl_FragColor=vec4(.82,.9,.9,k*.55); }' })); foam.position.y = -0.40; foam.scale.z = 1.5; g.add(q.mesh(), foam); g.visible = false; valley.add(g); return { g, on: false, x: 0, z: 0 }; });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(60, 330, 1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { sky: { value: new THREE.Color('#6a8aa0') }, off: { value: new THREE.Vector2() } }]), vertexShader: '#include <fog_pars_vertex>\nvarying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; vec4 mvPosition=viewMatrix*p; gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n }',
    fragmentShader: '#include <fog_pars_fragment>\nvarying vec3 w; uniform float t; uniform vec3 sky; uniform vec2 off; void main(){ vec2 p=(w.zx-off.yx)*vec2(.5,1.3); float a=sin(p.x*2.+sin(p.y*1.9-t*.8)*1.5)+sin(p.y*2.7+sin(p.x*1.1+t*.5)*2.); float f=pow(1.-abs(normalize(cameraPosition-w).y),4.); vec3 c=mix(sky*vec3(.14,.22,.19)+vec3(.003,.006,.005), sky, clamp(f*.6+.07*a,0.,1.)); float b=sin(p.x*5.3+sin(p.y*4.1+t*1.3)*2.)*sin(p.y*6.1-t*1.7+sin(p.x*3.)*1.5); c*=.86+.18*b; c+=sky*smoothstep(1.5,1.95,a+b*.25)*.45; float edge=max(abs(w.x)-3.75,abs(w.z)-5.9); c+=sky*.5*smoothstep(.55,.0,edge+.12*b); gl_FragColor=vec4(c,.95);\n#include <colorspace_fragment>\n#include <fog_fragment>\n }' }));
  water.material.uniforms.t = wind; water.position.y = -0.45; W.group.add(water); W.water = water;
  // the raft: river logs, lashed and pegged
  { const q = new Kit(8), n = 15, w = RAFT.x * 2 / n; for (let i = 0; i < n; i++) { const L = RAFT.z * 2 + (r() - 0.5) * 0.7, x = -RAFT.x + w * (i + 0.5); q.cyl('wood', w * 0.52, w * 0.55, L, x, -w * 0.5, (r() - 0.5) * 0.2, ['#8f9a90', '#7c877e', '#a0a99c'][i % 3], 12, Math.PI / 2); } for (const z of [-4.9, -2.4, 0, 2.4, 4.9]) { q.cyl('wood', 0.1, 0.1, RAFT.x * 2 + 0.3, 0, -0.5, z, '#6a6c60', 9, 0, Math.PI / 2); for (let i = 0; i < n; i++) q.cyl('thatch', w * 0.56, w * 0.56, 0.13, -RAFT.x + w * (i + 0.5), -w * 0.5, z, '#b9a274', 12, Math.PI / 2); }
    for (const s of solids) { q.cyl('wood', 0.075, 0.095, 1.5, s.x, 0.7, s.z, '#7a6148', 9); q.cyl('thatch', 0.11, 0.11, 0.14, s.x, 0.95, s.z, '#b9a274', 9); } const raft = W.raft = new THREE.Group(); raft.add(...q.meshes()); W.group.add(raft); }
  W.fires = new Fires(8); W.group.add(W.fires.group); W.burn = () => {}; W.light = () => W.fires.set(solids.map(s => ({ x: s.x, y: 1.50, z: s.z, s: 0.36, small: true, smoke: 0, light: 36 })));
  /** A stone comes down the stream, x across the river. */
  W.stone = (x, z = -120) => { const b = W.rocks.find(q => !q.on); if (b) { Object.assign(b, { on: true, x, z, hit: false }); b.g.visible = true; } return b; };
  W.reset = () => { W.flow = W.want = 4; W.side = 0; W.lean = 0; for (const b of W.rocks) { b.on = false; b.g.visible = false; } W.light(); };
  W.update = (dt, cam) => {
    wind.value += dt; W.t += dt; temple.moveSky(cam); W.fires.update(dt, cam, 1); W.flow += (W.want - W.flow) * Math.min(1, dt * 0.9); W.run += W.flow * dt; valley.position.set(-W.side, Math.sin(W.t * 1.3) * 0.05, 0); valley.rotation.z = W.lean * 0.012 + Math.sin(W.t * 0.9) * 0.004; W.water.rotation.z = valley.rotation.z; water.material.uniforms.off.value.set(-W.side, W.run);
    W.tiles.forEach((t, i) => { t.position.z = ((W.run + i * LEN) % (LEN * 4)) - LEN * 3 + 60; }); for (const b of W.rocks) if (b.on) { b.z += W.flow * dt; b.g.position.set(b.x, -0.25, b.z); if (b.z > 40) { b.on = false; b.g.visible = false; } } return null;
  };
  W.reset(); W.update(0.001, { x: 0, y: 2, z: 0 }); return W;
}
