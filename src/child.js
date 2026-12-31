// A child out of a grown villager: the same head pressed into a younger one, and the face painted again.
import * as THREE from 'three';

const MID = -0.0022, step = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, bell = (x, y, z, c, s) => Math.exp(-(((x - c[0]) / s[0]) ** 2 + ((y - c[1]) / s[1]) ** 2 + ((z - c[2]) / s[2]) ** 2) / 2);
const EYE = [0.0308, 1.6977, 0.112], out = [0, 0, 0];
/** Where a point of the grown head goes. Metres, in the pose the body was modelled in. */
function young(px, y, z) {
  const s = px < MID ? -1 : 1; let x = Math.abs(px - MID); const ox = x, oy = y, oz = z, front = step(0.02, 0.08, oz);
  { const k = bell(ox, oy, oz, [0, 1.655, 0.152], [0.014, 0.014, 0.022]), b = bell(ox, oy, oz, [0, 1.682, 0.138], [0.010, 0.016, 0.02]); z -= 0.0085 * k + 0.003 * b; y += 0.0045 * k; x *= 1 - 0.12 * k; } // a button of a nose
  { const k = bell(ox, oy, oz, [0.046, 1.645, 0.092], [0.019, 0.019, 0.035]); x += 0.0055 * k; z += 0.0065 * k; } // round cheeks
  { const k = bell(ox, oy, oz, [0.055, 1.612, 0.05], [0.022, 0.022, 0.05]); x -= 0.006 * k; const c = bell(ox, oy, oz, [0, 1.59, 0.12], [0.026, 0.014, 0.03]); z -= 0.002 * c; } // a soft jaw, a small chin
  { const k = bell(ox, oy, oz, [0, 1.6262, 0.13], [0.026, 0.011, 0.03]); x *= 1 - 0.14 * k; y += (oy - 1.6262) * 0.15 * k; z -= 0.0065 * bell(ox, oy, oz, [0, 1.63, 0.13], [0.026, 0.02, 0.04]); } // a small full mouth
  { const d = Math.hypot(ox - EYE[0], (oy - EYE[1]) * 1.05), k = (1 - step(0.012, 0.047, d)) * step(0.05, 0.08, oz) * step(0, 0.014, ox); x += (ox - EYE[0]) * 0.34 * k; y += (oy - EYE[1]) * 0.44 * k; z += Math.max(-0.02, Math.min(oz - EYE[2], 0.004)) * 0.34 * k; } // big eyes, eased out wide so that the skin never folds
  y += oy > 1.69 ? (oy - 1.69) * 0.09 : (1.69 - Math.max(oy, 1.585)) * 0.17 * step(1.5, 1.585, oy); // a high skull over a short face
  const big = step(1.66, 1.74, oy); x *= 1 + 0.05 * big; z += (oz - 0.01) * 0.04 * big; const neck = 1 - step(1.55, 1.61, oy - 0.25 * Math.max(0, oz - 0.03) * front); x *= 1 - 0.14 * neck; z += (-0.03 - oz) * 0.12 * neck;
  out[0] = MID + s * x; out[1] = y; out[2] = z; return out;
}
let shape;
function geometry(g) {
  if (shape) return shape; shape = g.clone(); const P = shape.attributes.position, S = g.attributes.skinIndex, W = g.attributes.skinWeight, n = P.count, sum = new Map(), key = v => `${Math.round(g.attributes.position.getX(v) * 2e4)},${Math.round(g.attributes.position.getY(v) * 2e4)},${Math.round(g.attributes.position.getZ(v) * 2e4)}`, N = new Float32Array(n * 3), moved = new Uint8Array(n);
  shape.setAttribute('grown', new THREE.BufferAttribute(new Float32Array(g.attributes.position.array), 3));
  for (let v = 0; v < n; v++) { N[v * 3] = g.attributes.normal.getX(v); N[v * 3 + 1] = g.attributes.normal.getY(v); N[v * 3 + 2] = g.attributes.normal.getZ(v); let w = 0; for (let k = 0; k < 4; k++) if (S.getComponent(v, k) === 3 || S.getComponent(v, k) === 4) w += W.getComponent(v, k); if (w < 0.02) continue; moved[v] = 1; const x = P.getX(v), y = P.getY(v), z = P.getZ(v), q = young(x, y, z); w = Math.min(1, w * 1.3); P.setXYZ(v, x + (q[0] - x) * w, y + (q[1] - y) * w, z + (q[2] - z) * w); }
  const I = shape.index.array, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); // light has to follow the new shape, across the seams of the skin too
  for (let i = 0; i < I.length; i += 3) { if (!moved[I[i]] && !moved[I[i + 1]] && !moved[I[i + 2]]) continue; a.fromBufferAttribute(P, I[i]); b.fromBufferAttribute(P, I[i + 1]).sub(a); c.fromBufferAttribute(P, I[i + 2]).sub(a); b.cross(c); for (let k = 0; k < 3; k++) { const q = key(I[i + k]), t = sum.get(q); if (t) t.add(b); else sum.set(q, b.clone()); } }
  for (let v = 0; v < n; v++) if (moved[v]) { const t = sum.get(key(v)); if (t && t.lengthSq() > 0) { a.copy(t).normalize(); b.set(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]); if (a.dot(b) > 0.2) a.toArray(N, v * 3); } }
  shape.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return shape;
}
/** Make this villager a child. */
export function makeChild(rig) {
  rig.mesh.geometry = rig.line.geometry = geometry(rig.mesh.geometry); const m = rig.mats[0], was = m.onBeforeCompile, name = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    was(s, r); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 grown; varying vec3 vGrown;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGrown = grown;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGrown;').replace('#include <map_fragment>', `#include <map_fragment>
      if (vGrown.y > 1.56 && vGrown.z > .03) { // no heavy brows, no shadow of a beard: smooth skin, warm cheeks, two light strokes over the eyes
        float x = abs(vGrown.x + .0022), y = vGrown.y; vec3 skin = diffuse * vec3(.79, .335, .135);
        float eye = 1. - smoothstep(.75, 1.15, length(vec2((x - .031) / .0175, (y - 1.6972) / .0066))), lip = 1. - smoothstep(.7, 1.15, length(vec2(x / .027, (y - 1.6262) / .0105)));
        diffuseColor.rgb = mix(diffuseColor.rgb, skin, .86 * (1. - eye) * (1. - lip) * smoothstep(.03, .06, vGrown.z));
        float by = 1.7125 + .0055 * smoothstep(.012, .032, x) - .006 * smoothstep(.036, .054, x), brow = smoothstep(.012, .019, x) * (1. - smoothstep(.044, .054, x)) * exp(-pow((y - by) / .0026, 2.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.09, .035, .018), brow * .8);
        float blush = exp(-pow((x - .045) / .015, 2.) - pow((y - 1.655) / .013, 2.)) + .6 * exp(-pow(x / .010, 2.) - pow((y - 1.655) / .009, 2.)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * vec3(.85, .20, .11), min(.42, blush * .42));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * vec3(.70, .17, .11), lip * .45);
      }`);
  };
  m.customProgramCacheKey = () => name + 'child'; m.normalScale.setScalar(0.3); m.needsUpdate = true;
}
