// What the five far places share: who may walk where, how the dead find a way, weather in the air, and wide water or fire below.
import * as THREE from 'three';
import { wind, mat } from './art.js';
import { shape, round, inside } from './shape.js';

const rnd = (a, b) => a + Math.random() * (b - a);
/** gates: [x, z] in the doorways between rooms. out: 'wall' where the ground rises, or 'water' / 'abyss' where it ends. */
export function arena({ name, shapes, solids, flat, gates = [], out = 'wall', deep = -30, high = 4, eave = 3.4, over = null, wood = () => false, land = null, ...rest }) {
  const S = shape(shapes), open = out !== 'wall', C = {};
  const sees = (ax, az, bx, bz) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 1.2); for (let i = 1; i < n; i++) if (S.d(ax + (bx - ax) * i / n, az + (bz - az) * i / n) > -0.35) return false; return true; };
  const free = (x, z, m = -0.8) => S.d(x, z) < m && !inside(solids, x, 0.5, z);
  const A = {
    name, solids, S, sees, free, waterY: -1, water: 'Into the water', air: 'Over the edge', ...rest,
    ground(x, z, o = {}) { if (open && S.d(x, z) > 0.12) { o.wood = false; o.kind = out; o.y = deep; } else { o.kind = 'stone'; o.wood = wood(x, z); o.y = flat(x, z); } return o; },
    confine(p, pz, r = 0.4) { S.keep(p, open ? r * 0.7 : r); round(solids, p, r); },
    camHits(x, y, z) { const d = S.d(x, z); if (over?.(x, y, z)) return true; if (d < 0.1 && y < flat(x, z) + 0.3) return true; if (!open && (land ? y < land(x, z) + 0.35 : d > -0.1 && y < high)) return true; return inside(solids, x, y, z); },
    /** Straight there if nothing is in between; otherwise by the doorway that makes the shortest road. */
    way(f, P) {
      const x = f.p.x, z = f.p.z; if (sees(x, z, P.x, P.z)) return [P.x, P.z]; let best = null, m = 1e9;
      for (const [gx, gz] of gates) { const near = Math.hypot(gx - x, gz - z); if (near < 1 || !sees(x, z, gx, gz)) continue; const c = near + Math.hypot(gx - P.x, gz - P.z) * 1.05; if (c < m) { m = c; best = [gx, gz]; } }
      return best || [P.x, P.z];
    },
    around() {},
    hit(o, p) { return !open && p.y < high && S.d(p.x, p.z) > -0.1 ? (Math.abs(S.d(o.x, p.z)) < Math.abs(S.d(p.x, o.z)) ? 'x' : 'z') : null; },
    /** 'edge' and 'roof' leap in over the rim; 'ahead' stands further along the road; 'far' and 'near' round about; 'earth' digs its way up. */
    spot(where, P) {
      if (where === 'edge' || where === 'roof') for (let i = 0; i < 40; i++) {
        const a = rnd(0, 6.28), s = Math.sin(a), c = Math.cos(a); let d = 1; while (d < 16 && S.d(P.x + s * d, P.z + c * d) < 0.7) d += 0.4; if (d >= 16 || d < 3) continue;
        const to = [P.x + s * (d - 2.6), P.z + c * (d - 2.6)]; if (!free(to[0], to[1])) continue; return { from: [P.x + s * d, open ? flat(...to) - 1.5 : eave, P.z + c * d], to };
      }
      for (let i = 0; i < 60; i++) { const a = rnd(0, 6.28), d = where === 'far' ? rnd(8, 13) : rnd(3.8, 7), x = where === 'ahead' ? P.x + rnd(-5, 5) : P.x + Math.sin(a) * d, z = where === 'ahead' ? P.z - rnd(7, 13) : P.z + Math.cos(a) * d; if (free(x, z)) return { from: [x, flat(x, z), z], to: null }; }
      return { from: [P.x, P.y, P.z + 1.4], to: null };
    },
  };
  return A;
}

/** The parts every place's world has. */
export const world = scene => { const W = { group: new THREE.Group(), dummies: [], t: 0, gateOpen: 0, gateTarget: 0, swing: 0, swingV: 0, ring: 0, still: [], burn() {} }; scene.add(W.group); return W; };

/** Grit, spray, sparks or petals on the wind, wrapped round the camera. */
export function weather(n, color, { len = 0.03, fall = -1.5, size = 26, seed = Math.random } = {}) {
  const g = new THREE.BufferGeometry(), p = new Float32Array(n * 6), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const q = [seed() * size, seed() * size, seed() * size]; p.set(q, i * 6); p.set(q, i * 6 + 3); e[i * 2 + 1] = 1; } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
  const u = { d: { value: new THREE.Vector3() }, c: { value: new THREE.Vector3() }, v: { value: new THREE.Vector3() }, k: { value: new THREE.Color(color) }, a: { value: 0.7 }, z: { value: size } };
  const mesh = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: 'attribute float e; uniform vec3 d, c, v; uniform float z; varying float f; void main(){ vec3 p = mod(position + d - c, z) - z * .5 + c; float l = length(p - c); f = smoothstep(z * .5, z * .27, l) * smoothstep(.4, 1.6, l); gl_Position = projectionMatrix * viewMatrix * vec4(p + v * e, 1.); }', fragmentShader: 'uniform vec3 k; uniform float a; varying float f; void main(){ gl_FragColor = vec4(k, f * a);\n#include <colorspace_fragment>\n }' })); mesh.frustumCulled = false; mesh.renderOrder = 4;
  const gust = new THREE.Vector3(0.6, 0, 0.3); return { mesh, gust, u, update(dt, cam) { u.d.value.x += gust.x * dt; u.d.value.z += gust.z * dt; u.d.value.y += fall * dt; u.c.value.copy(cam); u.v.value.set(gust.x, fall, gust.z).multiplyScalar(len); } };
}

const plane = (w, y, z, uniforms, fragment, transparent) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent, fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, uniforms]), vertexShader: '#include <fog_pars_vertex>\nvarying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; vec4 mvPosition=viewMatrix*p; gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n }', fragmentShader: '#include <fog_pars_fragment>\nvarying vec3 w; uniform float t; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); } float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); } float fb(vec2 p){ return n2(p)*.55+n2(p*2.1+7.)*.3+n2(p*4.3+3.)*.15; }\n' + fragment + '\n#include <colorspace_fragment>\n#include <fog_fragment>\n }' })); m.material.uniforms.t = wind; m.position.set(0, y, z); return m; };
/** The sea: long swells, short chop, light lying along the crests. */
export const sea = (y, z) => plane(420, y, z, { sky: { value: new THREE.Color('#6a8aa0') } }, 'uniform vec3 sky; void main(){ vec2 p=w.xz*.42; float a=sin(p.x*1.1+p.y*.6+t*.9)+sin(p.y*1.7-t*.7+sin(p.x*.8)*1.5), b=fb(p*2.3+vec2(t*.35,-t*.22)); float f=pow(1.-abs(normalize(cameraPosition-w).y),3.5); vec3 c=mix(sky*vec3(.10,.22,.24)+vec3(.002,.010,.014), sky*.92, clamp(f*.66+.05*a+.22*(b-.5),0.,1.)); c+=sky*smoothstep(.70,.84,b+.05*a)*.38; gl_FragColor=vec4(c,1.);', false);
/** Molten rock: dark plates drifting on what glows between them. */
export const lava = (y, z) => { const m = plane(300, y, z, { heat: { value: 1 } }, 'uniform float heat; void main(){ vec2 p=w.xz*.22+vec2(t*.03,t*.05); float q=fb(p+fb(p*1.4+t*.04)*1.6), r=abs(q-.5)*2., k=smoothstep(.34,.0,r); float s=fb(w.xz*.9+t*.1); vec3 c=mix(vec3(.050,.016,.012)*(.6+s), vec3(1.6,.34,.03), k); c=mix(c, vec3(2.4,1.25,.28), smoothstep(.72,1.,k)*(.6+.6*s)); gl_FragColor=vec4(c*heat,1.);', false); return m; };
/** A floor of cloud seen from above. */
export const clouds = (y, z) => plane(520, y, z, { sky: { value: new THREE.Color('#ffffff') } }, 'uniform vec3 sky; void main(){ vec2 p=w.xz*.035+vec2(t*.012,t*.006); float a=fb(p+fb(p*1.7)*.9), b=fb(p*3.1-t*.02); float v=smoothstep(.22,.78,a*.75+b*.25); gl_FragColor=vec4(mix(sky*vec3(.56,.62,.78), sky*1.08+.03, v),1.);', false);

/** Flat stone or timber laid over the walkable shapes, a hair apart so nothing flickers where they meet. */
export function lay(K, kind, shapes, y, depth, color, rim = null) {
  shapes.forEach((s, i) => { const e = y - i * 0.006; if (s.length === 3) { const [x, z, r] = s; K.cyl(kind, r + 0.1, r + 0.02, depth, x, e - depth / 2, z, color, 56); if (rim) K.add(rim[0], new THREE.TorusGeometry(r + 0.04, 0.16, 8, 72), rim[1], mat(x, e - 0.05, z, Math.PI / 2, 0, 0)); } else { const [x, z, X, Z, r] = s, l = Math.hypot(X - x, Z - z); K.box(kind, r * 2 + 0.1, depth, l, (x + X) / 2, e - depth / 2, (z + Z) / 2, color, Math.atan2(X - x, Z - z)); } });
}
/** A glowing ring on the ground that says: not here. */
export function warning(scene, r, color = '#ff5a2a') { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false })); m.renderOrder = 2; m.visible = false; scene.add(m); return m; }

