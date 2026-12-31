// Loads the sculpted characters and drives them: poses in, bones out, both fists locked to the staff.
import * as THREE from 'three';
import { clamp, order } from './art.js';
import { N, M, D, SLOT, mix, readMotion } from './poses.js';
export * from './poses.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const NAMES = ['hips', 'spine', 'chest', 'neck', 'head', 'cL', 'aL', 'eL', 'tL', 'hL', 'cR', 'aR', 'eR', 'tR', 'hR', 'lL', 'kL', 'fL', 'oL', 'lR', 'kR', 'fR', 'oR', 'sash'];
const I = Object.fromEntries(NAMES.map((n, i) => [n, i]));
const SIDE = { c: [0.061, 1.4383, -0.0357], a: [0.1876, 1.4357, -0.0617], e: [0.4616, 1.4357, -0.0617], t: [0.4616, 1.4357, -0.0617], h: [0.7378, 1.4357, -0.0617], l: [0.0912, 0.9314, -0.0006], k: [0.0937, 0.5254, -0.0057], f: [0.0912, 0.1049, -0.0263], o: [0.095, 0.0328, 0.1134] };
const MID = { hips: [0, 0.98, 0], spine: [0, 1.08, -0.01], chest: [0, 1.2, -0.02], neck: [0, 1.4975, -0.0348], head: [0, 1.6008, -0.0034], sash: [0.07, 1.0, 0.16] };
export const BIND = NAMES.map(n => { const b = MID[n] || SIDE[n[0]]; return V(MID[n] || n[1] === 'L' ? b[0] : -b[0], b[1], b[2]); });
// The body was modelled with its arms out. Arm bones work in a hanging frame, so their inverse binds include the quarter turn.
const INVERSE = NAMES.map((n, i) => { const t = new THREE.Matrix4().makeTranslation(-BIND[i].x, -BIND[i].y, -BIND[i].z); return !MID[n] && 'aeth'.includes(n[0]) ? new THREE.Matrix4().makeRotationZ(n[1] === 'L' ? -Math.PI / 2 : Math.PI / 2).multiply(t) : t; });
const ARM = [0.274, 0.2762], LEG = [0.406, 0.4213], PALM = [0.043, -0.1, 0.01]; // PALM: centre of the closed fist from the wrist
const FRONT = 0.25, WRIST = 1.35, LOW = 4, FLARE = 0.36, COST = [], SW = [], BEST = [0], GIVE = [0], UP = V(), HY = V(), H0 = new THREE.Quaternion(); // how far a fist keeps from the spine, how far (radians) a wrist may bend, how much an elbow dislikes rising over the shoulder, and how wide it stands: tucked elbows vanish behind his back, where the camera is

// ---------- assets ----------
const lib = {}, tex = {}; const BASE = import.meta.env.BASE_URL + 'char/';
export function readMesh(buf) {
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); let at = 4 + n;
  const take = (T, c) => { const a = new T(buf, at, c); at += Math.ceil(a.byteLength / 4) * 4; return a; };
  const nv = head.reduce((s, h) => s + h.v, 0), ni = head.reduce((s, h) => s + h.i, 0), g = new THREE.BufferGeometry(), A = { position: [Float32Array, 3], normal: [Int8Array, 4, true], uv: [Float32Array, 2], color: [Float32Array, 3], skinIndex: [Uint8Array, 4], skinWeight: [Uint8Array, 4, true] }, out = {};
  for (const k in A) out[k] = new A[k][0](nv * A[k][1]); const index = new Uint16Array(ni); let v = 0, i = 0;
  head.forEach((h, m) => {
    out.position.set(take(Float32Array, h.v * 3), v * 3); out.normal.set(take(Int8Array, h.v * 4), v * 4); out.uv.set(take(Float32Array, h.v * 2), v * 2);
    const c = take(Uint8Array, h.v * 4); for (let j = 0; j < h.v; j++) for (let k = 0; k < 3; k++) out.color[(v + j) * 3 + k] = Math.pow(c[j * 4 + k] / 255, 2.2);
    out.skinIndex.set(take(Uint8Array, h.v * 4), v * 4); out.skinWeight.set(take(Uint8Array, h.v * 4), v * 4); const x = order(take(Uint16Array, h.i), h.v); for (let j = 0; j < h.i; j++) index[i + j] = x[j] + v; g.addGroup(i, h.i, m); v += h.v; i += h.i;
  });
  for (const k in A) g.setAttribute(k, new THREE.BufferAttribute(out[k], A[k][1], !!A[k][2])); g.setIndex(new THREE.BufferAttribute(index, 1)); return g;
}
export async function loadCharacters(renderer) {
  const loader = new THREE.TextureLoader(), small = matchMedia('(pointer: coarse)').matches, T = async (n, srgb, tile) => { const t = await loader.loadAsync(BASE + n + '.webp'); if (small && !tile) { const c = document.createElement('canvas'); c.width = c.height = 1024; c.getContext('2d').drawImage(t.image, 0, 0, 1024, 1024); t.image = c; } // phones keep a quarter of the memory
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (tile) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); tex[n] = t; };
  await Promise.all([fetch(BASE + 'motion.bin').then(r => { if (!r.ok) throw Error('motion'); return r.arrayBuffer(); }).then(readMotion), T('fabric', true, true), T('fabric_n', false, true), T('dead2', true), T('dead2_n'), ...['monk', 'dead', 'boss'].flatMap(k => [T(k, true), T(k + '_n')]), ...['monk', 'dead', 'boss', 'butcher', 'ninja', 'villager'].flatMap(k => [fetch(BASE + k + '.bin').then(r => { if (!r.ok) throw Error(k); return r.arrayBuffer(); }).then(b => { lib[k] = readMesh(b); })])]);
}
/** The hour of the day for painted figures: how dark a shadow may go, how far light is lifted, how much of its colour shows. */
export const mood = { value: new THREE.Vector3(0.4, 1, 0) };
/** Light that wraps past the terminator and a cool sky edge, so skin and cloth read as solid under one sun. */
export function soften(m, wrap, warm, rim, glint = 0, { paint = 0.72, tint = 1, glow = 0, crisp = 0 } = {}) {
  const ash = m.userData.ash = { value: 0 }; m.onBeforeCompile = s => {
    s.uniforms.uAsh = ash; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAsh;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAsh = position;');
    s.uniforms.uMood = mood; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uMood; uniform float uAsh; varying vec3 vAsh;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float ashN = 1.; if (uAsh > 0.) { vec3 q = vAsh; ashN = .5 + .20 * sin(q.x * 23. + 2. * sin(q.y * 17.)) * sin(q.y * 21. + 2. * sin(q.z * 19.)) + .18 * sin(q.z * 47. + q.x * 31.) * sin(q.y * 53. - q.x * 29.) + .12 * sin(q.x * 131. + q.z * 97.) * sin(q.y * 143.) - uAsh * 1.08; if (ashN < 0.) discard; }`)
      .replace('#include <opaque_fragment>', `
        #if NUM_DIR_LIGHTS > 0
          float ndl = dot(normal, directionalLights[0].direction), wr = max(0., (ndl + ${wrap.toFixed(2)}) / ${(1 + wrap).toFixed(2)}) - max(0., ndl);
          outgoingLight += diffuseColor.rgb * directionalLights[0].color * wr * vec3(${warm.join()}) * .32;
        #endif
        float rm = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.5); outgoingLight += (diffuseColor.rgb * .6 + .05) * vec3(.72, .9, 1.) * rm * ${rim.toFixed(2)} * (normal.y * .5 + .6);
        ${glint ? `vec3 rf = reflect(-normalize(vViewPosition), normal); outgoingLight += vec3(.85, .93, 1.) * smoothstep(.80, .97, dot(rf, normalize(mat3(viewMatrix) * vec3(-.35, .62, .1) + vec3(0., 0., .75)))) * ${glint.toFixed(2)};` : ''} // window of sky in a wet surface
        { // painted, not photographed: light gathers into broad tones with soft edges, shadows stay warm, and form turns away into a dark drawn line
          vec3 base = max(diffuseColor.rgb, vec3(.012)); vec3 raw = outgoingLight / base; float lit = dot(raw, vec3(.3, .59, .11)); vec3 hue = clamp(raw / max(lit, .02), 0., 2.2); lit *= uMood.y;
          float br = sin(vViewPosition.x * 38. + vViewPosition.y * 61.) * sin(vViewPosition.y * 47. - vViewPosition.x * 23.) * ${crisp ? '.018' : '.05'}, l = lit + br * lit;
          float tone = uMood.x + .34 * ${crisp ? 'smoothstep(.54, .62, l) + .34 * smoothstep(1.04, 1.15, l) + .22 * smoothstep(1.85, 2.0, l)' : 'smoothstep(.50, .66, l) + .34 * smoothstep(.98, 1.22, l) + .22 * smoothstep(1.75, 2.1, l)'};
          vec3 ink = mix(vec3(1.), mix(vec3(.80, .62, .66), vec3(1.), smoothstep(.45, 1.05, l)), ${tint.toFixed(2)});
          outgoingLight = mix(outgoingLight, base * tone * ink * mix(vec3(1.), hue, uMood.z), ${paint.toFixed(2)});
          float edge = abs(dot(normal, normalize(vViewPosition))); outgoingLight *= mix(.30, 1., smoothstep(.10, .30, edge));
          ${glow ? 'if (vColor.r > .55 && vColor.g < .45 && vColor.b < .36) outgoingLight = vColor * vec3(3.2, 1.5, 1.2);' : ''}
        }
        if (uAsh > 0.) { outgoingLight = mix(outgoingLight, vec3(dot(outgoingLight, vec3(.3, .5, .2))) * .55, min(1., uAsh * 2.5)); outgoingLight += vec3(1.3, .42, .10) * smoothstep(.055, .0, ashN); } // greys, then the edge glows as it goes
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'soft2' + wrap + warm + rim + glint + paint + tint + glow + crisp; return m;
}
const PEASANT = ['#ffffff', '#b8c4d6', '#e8c9a8', '#c4d0b4', '#d8b8b0'];
const TINT = ['#ffffff', '#e9eee0', '#ece8ee', '#efe8dc'];
const materials = (kind, seed) => {
  const skin = kind === 'dead' && seed % 2 ? 'dead2' : { butcher: 'boss', ninja: 'monk', villager: 'monk' }[kind] || kind, dead = skin !== 'monk';
  const wet = soften(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: dead ? 0.3 : 0.16, side: THREE.DoubleSide }), 0.35, [1, 0.8, 0.7], 0.3, dead ? 0 : 0.5, { paint: 0.3, glow: dead ? 1 : 0 }), hair = soften(new THREE.MeshStandardMaterial({ map: tex.fabric, vertexColors: true, roughness: 0.5, side: THREE.DoubleSide, color: '#ffffff' }), 0.4, [1, 0.9, 0.8], 0.4); hair.visible = seed % 4 !== 3;
  return [
    soften(new THREE.MeshStandardMaterial({ map: tex[skin], normalMap: tex[skin + '_n'], normalScale: new THREE.Vector2(1, 1), vertexColors: true, roughness: dead ? 0.6 : 0.56, shadowSide: THREE.BackSide, color: dead ? new THREE.Color(kind === 'dead' ? TINT[seed % 4] : '#ffffff').multiply(new THREE.Color(1.05, 1.08, 1.05)) : new THREE.Color(0.94, 1.02, 1.22) }), 0.45, dead ? [0.7, 0.55, 0.5] : [1, 0.56, 0.42], dead ? 0.9 : 0.75, 0, { crisp: dead ? 0 : 1 }),
    soften(new THREE.MeshStandardMaterial({ map: tex.fabric, normalMap: tex.fabric_n, normalScale: new THREE.Vector2(0.22, 0.22), vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, shadowSide: THREE.BackSide, color: kind === 'dead' ? new THREE.Color(CLOTH[(seed * 3) % 7]).multiply(new THREE.Color(1.95, 2.15, 1.35)) : kind === 'boss' ? new THREE.Color(1.35, 1.35, 1.35) : kind === 'villager' ? PEASANT[seed % PEASANT.length] : '#ffffff' }), 0.3, [1, 0.85, 0.75], 0.9, 0, { crisp: dead ? 0 : 1 }), wet, hair];
};
const CLOTH = ['#ffffff', '#e2dff0', '#fff1ee', '#d6d2dc', '#f2ecff', '#ffffff', '#e8e2e2'];

// The ink line: the same body, a hair larger, seen from inside. Its width is set on the screen, so far figures are not swallowed by it.
const NONE = new THREE.MeshBasicMaterial({ visible: false }); export const INK = new THREE.MeshBasicMaterial({ color: '#1a1016', side: THREE.BackSide, fog: true });
INK.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <skinnormal_vertex>', '').replace('#include <project_vertex>', `
  vec3 inkN = normal; { mat4 sm = skinWeight.x * boneMatX + skinWeight.y * boneMatY + skinWeight.z * boneMatZ + skinWeight.w * boneMatW; inkN = normalize((bindMatrixInverse * (sm * (bindMatrix * vec4(normal, 0.)))).xyz); }
  float inkD = -(modelViewMatrix * vec4(transformed, 1.)).z; transformed += inkN * clamp(inkD * .00105, .0008, .009);
  #include <project_vertex>`); };

const vcol = (g, f) => { const p = g.attributes.position, c = [], k = new THREE.Color(); for (let i = 0; i < p.count; i++) { k.set(f(p.getX(i), p.getY(i), p.getZ(i))); c.push(k.r, k.g, k.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; };
const prop = (g, rough, metal = 0) => { const m = new THREE.Mesh(g, soften(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal, side: THREE.DoubleSide }), 0.2, [1, 0.8, 0.6], 0.5, 0, { paint: 0.5 })); m.castShadow = true; return m; };
const blade = (pts, depth, bevel) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 1.6, bevelSegments: 1 }); g.translate(0, 0, -depth / 2); return g; };
const inFist = (parts, s = -1) => { const o = new THREE.Group(); for (const m of parts) o.add(m); o.rotation.x = Math.PI / 2; o.position.set(PALM[0] * -s * 0.4, PALM[1], PALM[2]); return o; }; // y of the weapon runs out of the fist, forward
/** A broad chopper on a short handle, notched and stained. */
function cleaver() {
  const b = blade([[-0.03, 0.10], [-0.035, 0.18], [-0.04, 0.60], [0.02, 0.63], [0.19, 0.60], [0.21, 0.42], [0.20, 0.35], [0.205, 0.28], [0.19, 0.17], [0.06, 0.13], [0.03, 0.10]], 0.008, 0.004); vcol(b, (x, y) => { const n = Math.sin(x * 60 + y * 31) * Math.sin(y * 47 - x * 22); return x > 0.165 ? '#c9ccc8' : n > 0.35 && y > 0.3 ? '#4d1712' : n > 0 ? '#7d8080' : '#6a6b69'; });
  const h = new THREE.CylinderGeometry(0.019, 0.023, 0.26, 10); vcol(h, (x, y) => Math.abs(y % 0.05) < 0.02 ? '#3b2417' : '#54361f'); return inFist([prop(b, 0.35, 0.6), prop(h, 0.8)]);
}
function dagger() {
  const b = blade([[-0.014, 0.075], [-0.017, 0.20], [-0.006, 0.36], [0.012, 0.40], [0.017, 0.30], [0.015, 0.075]], 0.004, 0.003); vcol(b, x => x > 0.008 ? '#dfe5e8' : '#8b939a'); const h = new THREE.CylinderGeometry(0.014, 0.016, 0.14, 8), g = new THREE.CylinderGeometry(0.034, 0.034, 0.012, 14); g.translate(0, 0.074, 0); vcol(h, (x, y) => Math.abs(y % 0.028) < 0.012 ? '#1c1c20' : '#5e1118'); vcol(g, () => '#8c7340'); return inFist([prop(b, 0.25, 0.7), prop(h, 0.8), prop(g, 0.5, 0.5)]);
}
function strawHat() { const g = new THREE.ConeGeometry(0.27, 0.15, 40, 8, true); vcol(g, (x, y, z) => { const a = Math.atan2(x, z), r = Math.hypot(x, z); return Math.sin(a * 60) * Math.sin(r * 130) > 0.1 ? '#c9a766' : r > 0.255 ? '#8a6a38' : '#b18d50'; }); const o = new THREE.Group(), m = prop(g, 0.9); m.position.set(0, 0.205, 0.0); m.rotation.x = -0.1; o.add(m); return o; }

/** Long steering oar, held one-handed near the middle. */
function oar() { const h = new THREE.CylinderGeometry(0.026, 0.03, 2.1, 10); h.translate(0, 0.45, 0); vcol(h, (x, y) => Math.sin(y * 37 + x * 90) > 0.4 ? '#4a3826' : '#6a5138'); const b = blade([[-0.05, 1.4], [-0.13, 1.6], [-0.14, 2.1], [-0.09, 2.2], [0.09, 2.2], [0.14, 2.08], [0.13, 1.6], [0.05, 1.4]], 0.018, 0.008); vcol(b, (x, y) => Math.sin(x * 50 + y * 9) > 0.3 ? '#43433a' : '#5c5743'); return inFist([prop(h, 0.85), prop(b, 0.8)]); }
/** A gravedigger's stone maul. */
function maul() { const h = new THREE.CylinderGeometry(0.022, 0.026, 1.15, 10); h.translate(0, 0.3, 0); vcol(h, () => '#4d3a28'); const k = new THREE.CylinderGeometry(0.15, 0.15, 0.44, 12); k.rotateZ(Math.PI / 2); k.translate(0, 0.88, 0); vcol(k, (x, y, z) => Math.sin(x * 40 + z * 33) * Math.sin(y * 45) > 0.25 ? '#6d6a62' : '#8b877c'); const b = new THREE.CylinderGeometry(0.158, 0.158, 0.05, 12); b.rotateZ(Math.PI / 2); b.translate(0.14, 0.88, 0); vcol(b, () => '#3d3a36'); const c = b.clone(); c.translate(-0.28, 0, 0); return inFist([prop(h, 0.85), prop(k, 0.8), prop(b, 0.5, 0.5), prop(c, 0.5, 0.5)]); }
/** Long white beard, moustache and brows for a very old man: many thin tapering locks. */
function beard() {
  const o = new THREE.Group(), parts = [], lock = (x, y, z, l, w, sx, fw) => { const g = new THREE.ConeGeometry(w, l, 6, 6); g.rotateX(Math.PI); g.translate(0, -l / 2, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = -p.getY(i) / l; p.setXYZ(i, p.getX(i) + sx * t + Math.sin(t * 5 + x * 60) * 0.006 * t, p.getY(i), p.getZ(i) * 0.6 + fw * Math.sin(t * 2.4)); } g.translate(x, y, z); vcol(g, (a, b, c) => Math.sin(a * 420 + c * 300 + b * 20) > 0.2 ? '#f1eee6' : '#c9c6be'); parts.push(prop(g, 0.95)); };
  for (let i = -6; i <= 6; i++) { const a = i / 6, c = Math.cos(a * 1.25); lock(Math.sin(a * 1.25) * 0.062, 0.012 + 0.030 * a * a, 0.028 + 0.070 * c, 0.09 + 0.15 * c * c, 0.017, -a * 0.030, 0.018 * c); lock(Math.sin(a * 1.1) * 0.050, 0.004 + 0.022 * a * a, 0.020 + 0.066 * c, 0.08 + 0.17 * c * c, 0.016, -a * 0.022, 0.008); }
  for (const s of [-1, 1]) { lock(s * 0.010, 0.054, 0.134, 0.12, 0.012, s * 0.036, -0.004); lock(s * 0.020, 0.052, 0.128, 0.10, 0.011, s * 0.038, -0.006); }
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const g = new THREE.SphereGeometry(1, 8, 6); g.scale(0.012, 0.0080, 0.007); g.rotateZ(s * (0.35 - i * 0.16)); g.translate(s * (0.016 + i * 0.0085), 0.114 + 0.005 * Math.sin(i * 0.8), 0.134 - i * i * 0.0013); vcol(g, () => '#eceae2'); parts.push(prop(g, 0.95)); }
  o.add(...parts); return o;
}
/** An anchor, for a man who means to stay. */
function anchor() { const h = new THREE.CylinderGeometry(0.03, 0.035, 1.35, 10); h.translate(0, 0.38, 0); vcol(h, (x, y) => Math.sin(y * 30) > 0.6 ? '#3d3a36' : '#5a5650'); const b = new THREE.TorusGeometry(0.34, 0.045, 8, 22, Math.PI); b.rotateZ(Math.PI); b.translate(0, 1.3, 0); b.rotateX(Math.PI); b.translate(0, 2.35, 0); vcol(b, (x, y, z) => Math.sin(x * 30 + z * 22) > 0.3 ? '#4d5a54' : '#66635c'); const l = [-1, 1].map(s => { const f = new THREE.ConeGeometry(0.1, 0.24, 4); f.translate(s * 0.34, 1.0, 0); vcol(f, () => '#7a7870'); return prop(f, 0.6, 0.4); }), k = new THREE.CylinderGeometry(0.025, 0.025, 0.6, 8); k.rotateZ(Math.PI / 2); k.translate(0, -0.2, 0); vcol(k, () => '#54361f'); return inFist([prop(h, 0.6, 0.4), prop(b, 0.6, 0.4), prop(k, 0.8), ...l]); }
/** A crown of beaten gold. */
function crown() { const o = new THREE.Group(), r = new THREE.CylinderGeometry(0.125, 0.115, 0.07, 24, 1, true); vcol(r, () => '#d8a83a'); const l = [prop(r, 0.35, 0.6)]; for (let i = 0; i < 7; i++) { const c = new THREE.ConeGeometry(0.026, 0.13, 5), a = i / 7 * 6.283; c.translate(Math.sin(a) * 0.12, 0.09, Math.cos(a) * 0.12); vcol(c, () => i % 2 ? '#e8c45a' : '#c8922a'); l.push(prop(c, 0.35, 0.6)); } o.add(...l); o.position.set(0, 0.215, 0.01); o.rotation.x = -0.08; return o; }
/** Clothes and arms that tell the leading figures apart. */
export function dress(rig, kind) {
  const swap = m => { rig.props[0].visible = false; rig.hold(14, m); }, tint = (skin, cloth) => { rig.mats[0].color.multiply(new THREE.Color(...skin)); rig.mats[1].color.set(1, 1, 1).multiply(new THREE.Color(...cloth)); };
  if (kind === 'ferry') { swap(oar()); const h = strawHat(); h.scale.setScalar(1.15); rig.hold(4, h); tint([0.62, 0.80, 0.78], [0.42, 0.58, 0.60]); } if (kind === 'elder') { swap(maul()); tint([0.86, 0.84, 0.80], [0.50, 0.46, 0.44]); } if (kind === 'younger') tint([0.80, 0.86, 0.92], [0.60, 0.36, 0.32]);
  if (kind === 'sand') { tint([1.25, 1.0, 0.66], [1.9, 1.35, 0.55]); const c = crown(); c.scale.setScalar(1.12); rig.hold(4, c); } if (kind === 'admiral') { swap(anchor()); const h = strawHat(); h.scale.set(0.95, 1.5, 0.95); rig.hold(4, h); tint([0.55, 0.76, 0.84], [0.34, 0.46, 0.78]); } if (kind === 'puppeteer') tint([1, 1, 1], [2.4, 0.7, 0.7]); if (kind === 'smith') { swap(maul()); tint([1.7, 0.72, 0.42], [0.5, 0.34, 0.3]); } if (kind === 'echo') { tint([0.42, 0.46, 0.95], [0.30, 0.34, 1.25]); rig.setStaff(3); }
  if (kind === 'thief') tint([1, 1, 1], [1.5, 1.25, 1.0]); if (kind === 'master') { tint([0.80, 0.84, 0.92], [0.48, 0.86, 1.9]); rig.hold(4, beard()); rig.setStaff(1); }
}
let staffGeo; const looks = [];
/** The staff he has earned: 0 waxed oak, 1 iron-shod, 2 gold. Same shape, so every grip still fits. */
function staffLook(tier) {
  if (!tier) return staffGeo; if (looks[tier]) return looks[tier]; const g = staffGeo.clone(), p = g.attributes.position, c = [], k = new THREE.Color(); looks[tier] = g;
  for (let i = 0; i < p.count; i++) { const z = Math.abs(p.getZ(i)), a = Math.atan2(p.getY(i), p.getX(i)), n = Math.sin(a * 3 + z * 17) * 0.5 + Math.sin(z * 90) * 0.3, cap = z > 0.80, band = Math.abs(z - 0.50) < 0.03; k.set(tier === 3 ? (cap || band ? '#d8b25a' : '#4f8f78') : tier === 1 ? (cap || band ? '#b9b3a8' : '#5a534b') : (cap || band ? '#5c3026' : '#b08a48')).multiplyScalar(0.88 + 0.16 * n); c.push(k.r, k.g, k.b); if (cap) { p.setX(i, p.getX(i) * 1.18); p.setY(i, p.getY(i) * 1.18); } }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g;
}
function makeStaff() {
  if (!staffGeo) { staffGeo = new THREE.CylinderGeometry(0.0175, 0.0205, 2.1, 14, 40); staffGeo.rotateX(Math.PI / 2); const p = staffGeo.attributes.position, c = [], k = new THREE.Color(), w = new THREE.Color(); for (let i = 0; i < p.count; i++) { const z = p.getZ(i), a = Math.atan2(p.getY(i), p.getX(i)); p.setX(i, p.getX(i) + Math.sin(z * 5) * 0.0022); k.set('#cf9450').lerp(w.set('#9a6430'), 0.5 + 0.5 * Math.sin(a * 5 + Math.sin(z * 7) * 1.4 + z * 3)); if (Math.abs(z) > 0.97) k.set('#6b4526'); if (Math.abs(z) < 0.42) k.multiplyScalar(0.9); c.push(k.r, k.g, k.b); } staffGeo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); }
  const m = new THREE.Mesh(staffGeo, soften(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42 }), 0.2, [1, 0.8, 0.6], 0.6)); m.castShadow = true; return m;
}

// ---------- the rig ----------
const Q = () => new THREE.Quaternion(), q1 = Q(), q2 = Q(), hq = Q(), fq = Q(), e1 = new THREE.Euler(0, 0, 0, 'YXZ'), m4 = new THREE.Matrix4(), ID = Q();
const S0 = V(), C0 = V(), T = V(), T2 = V(), AX = V(), AT = V(), GP = V(), W = V(), Zr = V(), dir = V(), X = V(), Y = V(), Zz = V(), J = V(), E = V(), off = V(), P1 = V(), P2 = V(), D1 = V();
const place = (b, from, i, j) => b.position.copy(BIND[i]).sub(BIND[j]).applyQuaternion(from.quaternion).add(from.position);

/** Room for any pose about the body, so figures behind the camera or outside the shadow are not drawn. */
/** The villagers were modelled without hands: their arms end with the sleeve. For one seen close, the monk's own wrists and hands on the same bones. */
let hands; export function giveHands(rig) {
  if (!hands) {
    const g = lib.monk, X = g.attributes.position, src = g.index ? g.index.array : Array.from({ length: X.count }, (_, n) => n), far = v => Math.abs(X.getX(v)) > CUFF, skin = g.groups.find(q => q.materialIndex === 0), map = new Map(), from = [], idx = [];
    for (let n = skin.start; n < skin.start + skin.count; n += 3) if (far(src[n]) && far(src[n + 1]) && far(src[n + 2])) for (let k = 0; k < 3; k++) { const v = src[n + k]; if (!map.has(v)) { map.set(v, from.length); from.push(v); } idx.push(map.get(v)); }
    hands = new THREE.BufferGeometry(); for (const k in g.attributes) { const t = g.attributes[k], o = new THREE.BufferAttribute(new (k === 'skinIndex' ? Uint16Array : Float32Array)(from.length * t.itemSize), t.itemSize); from.forEach((v, n) => { for (let c = 0; c < t.itemSize; c++) o.setComponent(n, c, t.getComponent(v, c)); }); hands.setAttribute(k, o); } hands.setIndex(idx);
  }
  const m = new THREE.SkinnedMesh(hands, rig.mats[0]); m.boundingSphere = REACH; m.castShadow = m.receiveShadow = true; rig.body.add(m); m.bind(rig.mesh.skeleton, rig.mesh.bindMatrix);
}
const CUFF = 0.6; // metres from the middle, arms out
const REACH = new THREE.Sphere(V(0, 1, 0), 2.4);

export class Rig {
  constructor(kind, seed = 0) {
    this.kind = kind; this.root = new THREE.Group(); this.tilt = new THREE.Group(); this.turn = new THREE.Group(); this.body = new THREE.Group(); // place > slope > yaw > tumble
    this.root.add(this.tilt); this.tilt.add(this.turn); this.turn.add(this.body);
    this.bones = BIND.map(b => { const o = new THREE.Bone(); o.position.copy(b); this.body.add(o); return o; });
    this.mats = materials(kind, seed); this.mesh = new THREE.SkinnedMesh(lib[kind], this.mats); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.boundingSphere = REACH; this.mesh.renderOrder = -1; // nearest things first, so what they hide is never shaded
   
    this.body.add(this.mesh); this.mesh.bind(new THREE.Skeleton(this.bones, INVERSE), new THREE.Matrix4());
    this.line = new THREE.SkinnedMesh(lib[kind], [INK, INK, NONE, NONE]); this.line.boundingSphere = REACH; this.body.add(this.line); this.line.bind(this.mesh.skeleton, this.mesh.bindMatrix);
    if (kind === 'monk') { this.staff = makeStaff(); this.body.add(this.staff); }
    if (kind === 'butcher') this.hold(14, cleaver()); if (kind === 'ninja') { this.hold(14, dagger()); this.hold(9, dagger()); } if (kind === 'villager' && seed % 2) this.hold(4, strawHat());
    this.p = new Float32Array(N); this.from = new Float32Array(N); this.fade = 1; this.fadeLen = 0.1; this.sway = V(); this.swayV = V(); this.shiver = 0; this.time = Math.random() * 9; this.flip = { L: 1, R: 1 }; this.swing = { L: 0, R: 0 }; this.grip = { L: 0, R: 0 }; this.turned = { L: 1, R: 1 }; this.hand = { L: V(0.2, 0.5, -0.8), R: V(-0.2, 0.5, -0.8) }; this.dt = 1 / 60; this.pole = { L: V(-0.5, 0.65, 0.55), R: V(0.5, 0.65, 0.55) }; this.dir = V(0, 0, 1);
    this.p.set((kind === 'monk' ? M : D).idle); this.apply();
  }
  setStaff(tier) { this.staff.geometry = staffLook(tier); this.staff.material.roughness = tier ? 0.3 : 0.42; }
  /** Fix a thing to a bone: hands 9 and 14, head 4. */
  hold(bone, mesh) { this.bones[bone].add(mesh); (this.props ||= []).push(mesh); return mesh; }
  blend(sec = 0.1) { this.from.set(this.p); this.fade = 0; this.fadeLen = sec; }
  /** Play a target pose, cross-fading from wherever the body was at the last blend(). */
  set(target, dt) {
    this.dt = dt; this.time += dt; this.fade = Math.min(1, this.fade + dt / this.fadeLen); const k = this.fade * this.fade * (3 - 2 * this.fade);
    if (k >= 1) this.p.set(target); else mix(this.from, target, k, this.p);
    this.p[1] += Math.sin(this.time * 2.4) * 0.004;
    if (this.shiver) for (let i = 7; i < 21; i++) this.p[i] += (Math.random() - 0.5) * this.shiver * (i < 15 ? 0.5 : 1);
    this.apply();
  }
  /** Crumble: 0 whole, 1 gone. */
  ash(k) { if (k === this.ashed) return; this.ashed = k; this.root.traverse(o => { if (!o.isMesh) return; if (o.material === INK || [o.material].flat().includes(INK)) { if (k > 0) { o.userData.inked ??= o.visible; o.visible = false; } else if (o.userData.inked !== undefined) { o.visible = o.userData.inked; delete o.userData.inked; } return; } for (const m of [o.material].flat()) if (m.userData.ash) m.userData.ash.value = k; o.userData.cast ??= o.castShadow; o.castShadow = o.userData.cast && k < 0.45; }); }
  glow(r, g, b) { for (const m of this.mats) m.emissive.setRGB(r, g, b); }
  /** Two bone reach. Leaves the joint in J and the end in E. */
  limb(S, target, len, zref, s, A, B) {
    dir.subVectors(target, S); const [a, b] = len, L = clamp(dir.length(), 0.12, (a + b) * 0.998); dir.normalize();
    Zz.copy(zref).addScaledVector(dir, -zref.dot(dir)).normalize(); X.crossVectors(Zz, dir).normalize(); // plane normal shared by both segments
    const cs = clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1), sn = Math.sqrt(1 - cs * cs);
    J.copy(S).addScaledVector(dir, a * cs).addScaledVector(Zz, s * a * sn); E.copy(S).addScaledVector(dir, L); this.aim(A, S, J); this.aim(B, J, E);
  }
  aim(bone, from, to) { Y.subVectors(from, to).normalize(); T2.crossVectors(X, Y); m4.makeBasis(X, Y, T2); bone.position.copy(from); bone.quaternion.setFromRotationMatrix(m4); }
  arm(L, s, p, h, oi, dead) {
    const pe = SLOT['e' + L];
    const B = this.bones, [c, a, e, t, w] = ['c', 'a', 'e', 't', 'h'].map(k => B[I[k + L]]), chest = B[2], free = this.staff ? p[oi] : 1;
    T.set(p[h], p[h + 1], p[h + 2]).applyQuaternion(chest.quaternion).add(C0); W.copy(T);
    if (free < 1) { GP.copy(AT).addScaledVector(AX, this.grip[L]); W.lerpVectors(GP, T, free); }
    place(c, chest, I['c' + L], 2); dir.subVectors(W, c.position).normalize().applyQuaternion(q1.copy(chest.quaternion).invert()); // the shoulder girdle follows the reach
    c.quaternion.copy(chest.quaternion).multiply(q1.setFromEuler(e1.set(0, -s * clamp(dir.z * 0.38, -0.2, 0.4), s * clamp((dir.y + 0.35) * 0.32, -0.08, 0.34)))); S0.copy(BIND[I['a' + L]]).sub(BIND[I['c' + L]]).applyQuaternion(c.quaternion).add(c.position);
    // elbows swing over, never snap
    const pole = Zr.copy(this.pole[L].lerp(Zr.set(p[pe], p[pe + 1], p[pe + 2]), 0.4)).applyQuaternion(chest.quaternion); off.set(PALM[0] * -s, PALM[1], PALM[2]);
    if (free >= 1) this.limb(S0, W, ARM, pole, -1, a, e);
    else { // the fist can only roll round the wood (`roll`) and the elbow only swing about the reach (`sw`): find the pair that strains the arm least, and glide there from where they were
      AX.normalize(); UP.set(0, 1, 0).applyQuaternion(chest.quaternion); const dt = this.dt, mem = this.hand[L];
      HY.copy(mem).applyQuaternion(chest.quaternion); HY.addScaledVector(AX, -HY.dot(AX)); if (HY.lengthSq() < 0.02) { HY.subVectors(S0, GP); HY.addScaledVector(AX, -HY.dot(AX)); } HY.normalize();
      const fist = (roll, f) => { Y.copy(HY).applyAxisAngle(AX, roll); T2.copy(AX).multiplyScalar(f); X.crossVectors(Y, T2); m4.makeBasis(X, Y, T2); H0.setFromRotationMatrix(m4); hq.copy(H0); wrist(); };
      const wrist = () => { W.copy(off).applyQuaternion(hq).negate().add(GP); if (free > 0) W.lerp(T, free); };
      const elbow = sw => { P1.copy(pole).applyAxisAngle(T2.subVectors(GP, S0).normalize(), sw * s * (1 - free)); this.limb(S0, W, ARM, P1, -1, a, e); };
      const inside = p => { D1.copy(p).sub(chest.position).applyQuaternion(q2.copy(chest.quaternion).invert()); return 10 * Math.max(0, 0.16 - D1.z) * clamp((0.24 - Math.abs(D1.x)) * 10, 0, 1) * clamp((0.36 - Math.abs(D1.y)) * 8, 0, 1) * clamp((D1.z + 0.2) * 8, 0, 1); }; // a wrist has no place in the ribs
      const strain = sw => { elbow(sw); const bent = Y.set(0, -1, 0).applyQuaternion(hq).angleTo(D1.subVectors(E, J)); return Math.max(0, bent - 0.4) + 0.22 * Math.abs(sw) + E.distanceTo(W) * 20 + Math.max(0, D1.subVectors(J, S0).dot(UP) + 0.03) * LOW + inside(E) + inside(P2.lerpVectors(J, E, 0.5)) + Math.max(0, FLARE - s * D1.copy(J).sub(chest.position).dot(P2.set(1, 0, 0).applyQuaternion(chest.quaternion))) * 5; };
      const look = f => { let c = 1e9; for (let i = -6; i < 6; i++) { fist(i * Math.PI / 6, f); let q = 1e9; for (let j = -3; j <= 3; j++) q = Math.min(q, strain(j * 0.4)); COST[i + 6] = q += 0.03 * Math.abs(i); if (q < c) { c = q; BEST[0] = i; } } const i = BEST[0] + 6, l = COST[(i + 11) % 12], r = COST[(i + 1) % 12], d = l + r - 2 * c; BEST[0] = (BEST[0] + (d > 1e-5 ? clamp((l - r) / (2 * d), -0.5, 0.5) : 0)) * Math.PI / 6; return c; };
      let f = this.flip[L]; const c0 = look(f); let to = BEST[0]; if (c0 > 1 && this.turned[L] >= 1 && look(-f) < c0 - 0.8) { to = BEST[0]; f = this.flip[L] = -f; this.turned[L] = 0; }
      const roll = clamp(to * (1 - Math.exp(-dt * 20)), -dt * 13, dt * 13); fist(roll, f); mem.copy(HY).applyAxisAngle(AX, roll).applyQuaternion(q1.copy(chest.quaternion).invert());
      let c = 1e9, at = 0; for (let j = -4; j <= 4; j++) { const q = SW[j + 4] = strain(j * 0.3); if (q < c) { c = q; at = j; } } if (at > -4 && at < 4) { const l = SW[at + 3], r = SW[at + 5], d = l + r - 2 * c; if (d > 1e-5) at += clamp((l - r) / (2 * d), -0.5, 0.5); }
      const sw = this.swing[L] += clamp((at * 0.3 - this.swing[L]) * (1 - Math.exp(-dt * 14)), -dt * 7, dt * 7), u = this.turned[L] = Math.min(1, this.turned[L] + dt / 0.1);
      if (u < 1) H0.slerp(q2.copy(H0).multiply(q1.set(0, 1, 0, 0)), 1 - u * u * (3 - 2 * u)); // the fist rolls over, never snaps
      for (let i = 0; i < 8; i++) { hq.copy(H0); if (i) { Y.set(0, -1, 0).applyQuaternion(H0); D1.subVectors(E, J).normalize(); const bend = Y.angleTo(D1), give = Math.max(Math.min(0.42, bend - 0.6), bend - WRIST); GIVE[0] = i > 1 ? GIVE[0] + (Math.max(0, give) - GIVE[0]) * 0.6 : Math.max(0, give); if (GIVE[0] > 0) hq.premultiply(q1.setFromAxisAngle(P2.crossVectors(Y, D1).normalize(), GIVE[0])); } wrist(); elbow(sw); } // a tight wrist lets the wood slant through the fist
      Y.set(0, -1, 0).applyQuaternion(hq); D1.subVectors(E, J).normalize(); const over = Y.angleTo(D1) - WRIST; if (over > 0) hq.premultiply(q1.setFromAxisAngle(P2.crossVectors(Y, D1).normalize(), over));
    }
    w.position.copy(E); fq.copy(e.quaternion); if (dead) fq.multiply(q1.setFromAxisAngle(Y.set(0, 1, 0), -s * 0.95)); // the dead reach palms down
    if (free < 1) w.quaternion.copy(hq).slerp(fq, free); else w.quaternion.copy(fq);
    q2.copy(e.quaternion).invert().multiply(w.quaternion); const n = Math.hypot(q2.y, q2.w) || 1; q2.set(0, q2.y / n, 0, q2.w / n); if (q2.w < 0) q2.set(0, -q2.y, 0, -q2.w);
    t.position.copy(e.position); t.quaternion.copy(e.quaternion).multiply(q1.copy(ID).slerp(q2, 0.7)); e.quaternion.multiply(q1.copy(ID).slerp(q2, 0.2));
  }
  apply() {
    const p = this.p, B = this.bones, [hips, spine, chest, neck, head] = B, dead = this.kind === 'dead' || this.kind === 'boss' || this.kind === 'butcher';
    hips.position.set(p[0], p[1] + 0.05, p[2]); hips.quaternion.fromArray(p, 3).normalize(); chest.quaternion.fromArray(p, 7).normalize(); head.quaternion.fromArray(p, 11).normalize();
    C0.set(0, 0.1, 0).applyQuaternion(hips.quaternion).add(hips.position); // arm targets are given from here
    place(spine, hips, 1, 0); spine.quaternion.slerpQuaternions(hips.quaternion, chest.quaternion, 0.5); place(chest, spine, 2, 1); place(neck, chest, 3, 2); neck.quaternion.slerpQuaternions(chest.quaternion, head.quaternion, 0.45); place(head, neck, 4, 3);
    if (this.staff) {
      AX.set(p[50], p[51], p[52]).normalize(); AT.set(p[47], p[48], p[49]);
      for (const e of [p[57] + 1.05, p[57] - 1.05]) { const y = AT.y + AX.y * e; if (y < 0.03 && this.root.visible && AT.y > 0.2) { AX.y = (0.03 - AT.y) / e; const l = Math.hypot(AX.x, AX.z) || 1, r = Math.sqrt(Math.max(0, 1 - AX.y * AX.y)) / l; AX.x *= r; AX.z *= r; } } // the ends rest on the floor, never in it
      this.grip.L = p[54]; this.grip.R = p[53];
      for (let n = 0; n < 4; n++) for (const [L, g, o] of [['L', 54, 55], ['R', 53, 56]]) if (p[o] < 1) { // keep the staff clear of his chest, and where both fists can hold it
        P1.copy(AT).addScaledVector(AX, p[g]).sub(chest.position).applyQuaternion(q1.copy(chest.quaternion).invert()); const room = Math.sqrt(Math.max(0, FRONT * FRONT - (P1.x / 1.35) ** 2)) - P1.z;
        if (room > 0) AT.addScaledVector(P2.set(0, 0, 1).applyQuaternion(chest.quaternion), room * (1 - p[o]) * clamp((P1.z + 0.12) * 8, 0, 1) * clamp((0.18 - Math.abs(P1.x)) * 8, 0, 1) * clamp((0.42 - Math.abs(P1.y - 0.05)) * 6, 0, 1));
        P1.copy(BIND[I['a' + L]]).sub(BIND[2]).applyQuaternion(chest.quaternion).add(chest.position); P2.copy(AT).addScaledVector(AX, p[g]).sub(P1); const d = P2.length(), over = d - 0.585; if (over > 0) AT.addScaledVector(P2, -over / d * (1 - p[o]));
      }
      for (const [L, o] of [['L', 55], ['R', 56]]) if (p[o] < 1) { // still out of reach: that hand slides along the wood
        P1.copy(BIND[I['a' + L]]).sub(BIND[2]).applyQuaternion(chest.quaternion).add(chest.position).sub(AT); const near = P1.dot(AX), gap2 = P1.lengthSq() - near * near, room = Math.sqrt(Math.max(0, 0.342 - gap2)); this.grip[L] = clamp(this.grip[L], near - room, near + room);
      }
      this.staff.position.copy(AT).addScaledVector(AX, p[57]); this.staff.quaternion.setFromUnitVectors(T.set(0, 0, 1), AX); this.dir.copy(AX);
    }
    this.rider?.bear(p); this.arm('L', 1, p, 15, 55, dead); this.arm('R', -1, p, 18, 56, dead);
    for (const [L, f, t, kn] of [['L', 21, 24, 35], ['R', 28, 31, 38]]) {
      const l = B[I['l' + L]], k = B[I['k' + L]], ft = B[I['f' + L]], o = B[I['o' + L]]; S0.copy(BIND[I['l' + L]]).sub(BIND[0]).applyQuaternion(hips.quaternion).add(hips.position);
      ft.quaternion.fromArray(p, t).normalize(); T.set(p[f], p[f + 1] + 0.025, p[f + 2]); Zr.set(p[kn], p[kn + 1], p[kn + 2]); this.limb(S0, T, LEG, Zr, 1, l, k); ft.position.copy(E);
      const up = T.set(0, 0, 1).applyQuaternion(ft.quaternion).y, bend = clamp(-up * 1.1, 0, 0.75) * clamp((0.42 - p[f + 1]) * 5, 0.2, 1); // toes stay on the ground as the heel lifts
      place(o, ft, I['o' + L], I['f' + L]); o.quaternion.copy(ft.quaternion).multiply(q1.setFromEuler(e1.set(-bend * 0.85, 0, 0)));
    }
    const sash = B[I.sash]; place(sash, hips, I.sash, 0); sash.quaternion.copy(hips.quaternion).slerp(q1.setFromEuler(e1.set(0, Math.atan2(2 * (p[4] * p[6] + p[3] * p[5]), 1 - 2 * (p[3] * p[3] + p[4] * p[4])), 0)), 0.8).multiply(q2.setFromEuler(e1.set(this.sway.z, 0, this.sway.x)));
    this.rider?.sit(this.dt);
  }
  /** Spring the sash against the body's velocity, given in model space. */
  cloth(vx, vz, dt) { const s = this.sway, v = this.swayV; for (const [k, t] of [['x', clamp(-vx * 0.12, -0.8, 0.8)], ['z', clamp(vz * 0.13 - 0.12, -0.35, 0.95)]]) { v[k] += ((t - s[k]) * 90 - v[k] * 9) * dt; s[k] += v[k] * dt; } }
  /** Head to toe rotation about a pivot height, used for rolls, falls and flights. */
  tumble(angle, pivot = 0.6, lift = 0) { this.body.rotation.x = angle; this.body.position.set(0, pivot - pivot * Math.cos(angle) + lift, -pivot * Math.sin(angle)); }
}
