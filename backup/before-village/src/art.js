// Surfaces, textures and the geometry collector.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// shadows fade out near the edge of the shadow map instead of stopping at a line
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace('return mix( 1.0, shadow, shadowIntensity );', 'vec2 sEdge = abs( shadowCoord.xy - 0.5 ); return mix( 1.0, shadow, shadowIntensity * smoothstep( 0.5, 0.40, max( sEdge.x, sEdge.y ) ) );');
// Soft shadow edges need 17 looks at the map, but most of the picture is plainly lit or plainly shaded: look at the four corners and the middle first, and take the other 12 only where those disagree.
{ const P = 'shadowmap_pars_fragment', src = THREE.ShaderChunk[P], a = src.indexOf('shadow = (', src.indexOf('defined( SHADOWMAP_TYPE_PCF )')), z = src.indexOf('( 1.0 / 17.0 );', a), taps = src.slice(a, z).match(/texture2DCompare\([^;+]*(?:\+ vec2\([^)]*\))?, shadowCoord\.z \)/g) || [];
  const first = taps.filter(t => !/vec2/.test(t) || /dx[01], dy[01] /.test(t)), rest = taps.filter(t => !first.includes(t)); if (first.length !== 5 || rest.length !== 12) throw Error('three.js changed its shadow shader');
  THREE.ShaderChunk[P] = src.slice(0, a) + `shadow = ${first.join(' + ')};
			if ( shadow > 0.5 && shadow < 4.5 ) shadow = ( shadow + ${rest.join(' + ')} ) / 17.0; else shadow *= 0.2;` + src.slice(z + '( 1.0 / 17.0 );'.length); }
// One sun, two shadow maps: light 0 carries the moving things in fine detail and follows the player, light 1 holds the temple, drawn once.
{ const map = i => `getShadow( directionalShadowMap[ ${i} ], directionalLightShadows[ ${i} ].shadowMapSize, directionalLightShadows[ ${i} ].shadowIntensity, directionalLightShadows[ ${i} ].shadowBias, directionalLightShadows[ ${i} ].shadowRadius, vDirectionalShadowCoord[ ${i} ] )`, k = 'lights_fragment_begin', src = THREE.ShaderChunk[k], a = src.indexOf('directionalLight = directionalLights[ i ];'), z = src.indexOf('#pragma unroll_loop_end', a);
  THREE.ShaderChunk[k] = src.slice(0, a) + `
		#if UNROLLED_LOOP_INDEX == 0
		directionalLight = directionalLights[ 0 ]; getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
		if ( receiveShadow && dot( geometryNormal, directLight.direction ) > 0.0 ) { float lit = ${map(0)}; if ( lit > 0.0 ) lit = min( lit, ${map(1)} ); directLight.color *= lit; } // faces turned from the sun get none of it either way
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
		#endif
	}
	` + src.slice(z); }
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function texture(c, srgb = true, repeat = true) {
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

export const wind = { value: 0 };
const T = {};
export const worldTex = T;
/** Everything photographic about the temple is baked ahead of time, see tools/world_textures.py. */
export async function loadWorld(renderer) {
  const l = new THREE.TextureLoader(), an = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  await Promise.all([['floor', 1, 1], ['floor_n', 0, 1], ['wall', 1, 1], ['wall_n', 0, 1], ['detail', 0, 1], ['leaf', 1, 0], ['valley', 1, 0]].map(async ([n, srgb, tile]) => { const t = await l.loadAsync(`${import.meta.env.BASE_URL}world/${n}.webp`); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (tile) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = an; T[n] = t; }));
}
/** The village's and forest's own textures, fetched the first time one of them is visited. */
export async function loadMore(renderer) {
  if (T.dirt) return; const l = new THREE.TextureLoader(), an = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  await Promise.all(['dirt', 'litter', 'thatch', 'planks', 'plaster'].flatMap(n => [[n, 1, 1], [n + '_n', 0, 1]]).concat([['bamboo', 1, 0]]).map(async ([n, srgb, tile]) => { const t = await l.loadAsync(`${import.meta.env.BASE_URL}world/${n}.webp`); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (tile) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = an; T[n] = t; }));
}
/** Coloured surfaces with baked grain projected from three sides: `grain` picks streaks (wood, tile) over speckle (stone). */
export function surface({ scale = 0.5, bump = 0.5, grain = 0.35, sway = 0, amount = 1, rough = 0, leaf = false, ...opts } = {}) { // only give `rough` to things that should catch the light; the rest use the cheap matte model
  const m = rough ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, ...opts }) : new THREE.MeshLambertMaterial({ vertexColors: true, ...opts }), f = n => n.toFixed(4);
  if (opts.alphaToCoverage) Object.assign(m, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); // the picture itself stays opaque, or the page shines through the edge of every leaf
  amount *= 0.55; bump = 0; // grain stays quiet: strong noise crawls as the camera moves
  m.onBeforeCompile = s => {
    s.uniforms.uDetail = { value: T.detail }; s.uniforms.uWind = wind;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPp; varying vec3 vPn; uniform float uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvPp = position * ${f(scale)}; vPn = normal;` + (sway ? `\ntransformed.xz += sin(uWind * 1.6 + position.x * .7 + position.z * .9 + position.y * 1.3) * ${f(sway)} * vec2(1., .6);` : ''));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPp; varying vec3 vPn; uniform sampler2D uDetail; float dGrey;')
      .replace('#include <color_fragment>', !amount ? '#include <color_fragment>' : `#include <color_fragment>
        vec3 an = abs(vPn); vec2 dv = an.y > an.x && an.y > an.z ? vPp.xz : an.x > an.z ? vPp.zy : vPp.xy, gx = max(max(abs(dFdx(vPp)), abs(dFdy(vPp))).xz, abs(vec2(dFdx(vPp.y), dFdy(vPp.y))));
        vec3 br = textureGrad(uDetail, dv, vec2(max(gx.x, gx.y), 0.), vec2(0., max(gx.x, gx.y))).rgb;
        dGrey = mix(br.r, br.g, ${f(grain)}); float bl = br.b - .5;
        diffuseColor.rgb *= 1. + ${f(amount)} * ((dGrey - .5) * 1.5 + bl * .8);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.62, .58, .50), clamp(bl * 1.6, 0., .5) * ${f(amount)});`)
      .replace('#include <normal_fragment_maps>', !bump ? '#include <normal_fragment_maps>' : `#include <normal_fragment_maps>
        { vec3 dx = dFdx(vViewPosition), dy = dFdy(vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1), h = dGrey * ${f(bump * 0.03)}; vec3 gr = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); normal = normalize(abs(det) * normal + gr); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (.5 - dGrey) * .5, .2, 1.);');
    if (leaf) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;') // a leaf card is lit as part of its crown, whichever side faces us
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        { float thru = pow(max(0., dot(normalize(-vViewPosition), directionalLights[0].direction)) , 3.) * .55 + .10; reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * vec3(1.05, 1., .45) * thru * .32; } // sun glowing through the leaves
        #endif`);
  };
  m.customProgramCacheKey = () => ['surface', scale, bump, grain, sway, amount, !!rough, leaf].join(); return m;
}

export const zoning = { fn: null }; // each place cuts itself up its own way
export const zone = (x, z) => zoning.fn ? zoning.fn(x, z) : (x < -5 ? 0 : x > 5 ? 2 : 1) + 3 * (z > 6 ? 0 : z > -12.3 ? 1 : z > -30 ? 2 : 3);
const col = new THREE.Color();
/** Collects coloured geometry and merges it into a single mesh. */
export class Collector {
  constructor(seed = 1) { this.list = []; this.r = rng(seed); }
  add(g, color, m, jitter = 0.05) {
    g = g.index ? g.toNonIndexed() : g.clone(); if (m) g.applyMatrix4(m);
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const n = g.attributes.position.count, a = new Float32Array(n * 3), p = g.attributes.position;
    const j = 1 + (this.r() - 0.5) * 2 * jitter; if (typeof color !== 'function') col.set(color);
    for (let i = 0; i < n; i++) { if (typeof color === 'function') col.set(color(p.getX(i), p.getY(i), p.getZ(i))); a[i * 3] = col.r * j; a[i * 3 + 1] = col.g * j; a[i * 3 + 2] = col.b * j; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); this.list.push(g); return this;
  }
  box(w, h, d, x, y, z, color, ry = 0, rx = 0, rz = 0, jitter) { return this.add(new THREE.BoxGeometry(w, h, d), color, mat(x, y, z, rx, ry, rz), jitter); }
  cyl(r1, r2, h, x, y, z, color, seg = 14, rx = 0, rz = 0) { return this.add(new THREE.CylinderGeometry(r1, r2, h, seg), color, mat(x, y, z, rx, 0, rz)); }
  ball(rx, ry, rz, x, y, z, color, seg = 12) { return this.add(new THREE.SphereGeometry(1, seg, Math.ceil(seg * 0.7)), color, mat(x, y, z, 0, 0, 0, rx, ry, rz)); }
  geometry(list = this.list) { const g = mergeVertices(mergeGeometries(list), 1e-3); if (list === this.list) this.list = []; return g; }
  /** One mesh per area of the map, so whatever is off screen or outside the shadow box is skipped. */
  chunks(material) {
    const map = new Map(), box = new THREE.Box3(); for (const g of this.list) { box.setFromBufferAttribute(g.attributes.position); const k = zone((box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2); map.has(k) ? map.get(k).push(g) : map.set(k, [g]); }
    this.list = []; return [...map.values()].map(l => { const m = new THREE.Mesh(this.geometry(l), material); m.castShadow = m.receiveShadow = true; return m; });
  }
  mesh(material, cast = true, receive = true) { const m = new THREE.Mesh(this.geometry(), material); m.castShadow = cast; m.receiveShadow = receive; return m; }
}
export function mat(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz));
}

export function puffTexture() {
  const [c, g] = canvas(128, 128), r = rng(5);
  for (let i = 0; i < 26; i++) { const a = r() * 6.283, d = r() * 32, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, s = 12 + r() * 16, q = g.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, 'rgba(255,255,255,.5)'); q.addColorStop(0.7, 'rgba(255,255,255,.35)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }
  return texture(c, true, false);
}
