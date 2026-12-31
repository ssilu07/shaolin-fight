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
// A lamp that is out, or too far off to reach this spot, adds nothing: do not work it out.
{ const P = 'lights_pars_begin', k = 'lights_fragment_begin', info = /(void getPointLightInfo\([^{]*\{)([^}]*)\}/, call = 'RE_Direct( directLight, geometryPosition', src = THREE.ShaderChunk[k], a = src.indexOf('getPointLightInfo('), z = src.indexOf(call, a), e = src.indexOf(';', z) + 1; if (!info.test(THREE.ShaderChunk[P]) || a < 0 || z < 0) throw Error('three.js changed its lamp shader');
  THREE.ShaderChunk[P] = THREE.ShaderChunk[P].replace(info, (_, head, body) => `${head} light.visible = false; light.color = vec3( 0.0 ); light.direction = vec3( 0.0, 1.0, 0.0 ); vec3 lampTo = pointLight.position - geometryPosition; if ( pointLight.color != vec3( 0.0 ) && ( pointLight.distance <= 0.0 || dot( lampTo, lampTo ) < pointLight.distance * pointLight.distance ) ) { ${body} } }`);
  THREE.ShaderChunk[k] = src.slice(0, z) + 'if ( directLight.visible ) { ' + src.slice(z, e) + ' }' + src.slice(e); }
// Whatever the fog hides altogether is plain fog: no light, shadow or grain to work out.
THREE.ShaderChunk.alphatest_fragment += `
#if defined( USE_FOG ) && ! defined( FOG_EXP2 )
	if ( vFogDepth >= fogFar ) {
		#ifdef OPAQUE
		diffuseColor.a = 1.0;
		#endif
		gl_FragColor = vec4( fogColor, diffuseColor.a ); return;
	}
#endif`;
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** The same triangles in an order that lets the graphics chip reuse corners it has just worked out (Tipsify, Sander 2007). */
export function order(x, nv, size = 16) {
  const nt = x.length / 3, live = new Uint32Array(nv), at = new Uint32Array(nv + 1), near = new Uint32Array(x.length), stamp = new Uint32Array(nv), done = new Uint8Array(nt), out = new x.constructor(x.length), dead = [];
  for (const v of x) live[v]++; for (let v = 0; v < nv; v++) at[v + 1] = at[v] + live[v]; const put = at.slice(); for (let i = 0; i < x.length; i++) near[put[x[i]]++] = (i / 3) | 0;
  let time = size + 1, next = 0, n = 0, v = 0;
  while (v >= 0) {
    const ring = []; for (let j = at[v]; j < at[v + 1]; j++) { const t = near[j]; if (done[t]) continue; done[t] = 1; for (let k = 0; k < 3; k++) { const c = x[t * 3 + k]; out[n++] = c; dead.push(c); ring.push(c); live[c]--; if (time - stamp[c] > size) stamp[c] = time++; } }
    let best = -1, rank = -1; for (const c of ring) if (live[c]) { const age = time - stamp[c], r = age + 2 * live[c] <= size ? age : 0; if (r > rank) { rank = r; best = c; } }
    if (best < 0) while (dead.length) { const c = dead.pop(); if (live[c]) { best = c; break; } }
    if (best < 0) { while (next < nv && !live[next]) next++; best = next < nv ? next : -1; } v = best;
  }
  return out;
}
/** Corners that are exactly alike become one, so the graphics chip works each out once instead of three to six times. The picture does not change. `sort` also puts the triangles in a kinder order. */
export function weld(g, sort = true) {
  const A = Object.values(g.attributes), n = g.attributes.position.count; if (g.morphAttributes.position || A.some(a => a.isInterleavedBufferAttribute || a.isInstancedBufferAttribute || !(a.array instanceof Float32Array))) return g;
  let ix; if (g.index) ix = g.index.array; else {
    const bits = A.map(a => [new Uint32Array(a.array.buffer, a.array.byteOffset, a.array.length), a.itemSize]), size = 1 << Math.ceil(Math.log2(n * 2 + 2)), slot = new Int32Array(size).fill(-1), from = new Uint32Array(n); ix = new Uint32Array(n); let m = 0;
    for (let i = 0; i < n; i++) {
      let h = 2166136261; for (const [b, k] of bits) for (let c = i * k; c < i * k + k; c++) h = Math.imul(h ^ b[c], 16777619) ^ (h >>> 13); h &= size - 1;
      find: while (slot[h] >= 0) { const o = from[slot[h]]; for (const [b, k] of bits) for (let c = 0; c < k; c++) if (b[o * k + c] !== b[i * k + c]) { h = (h + 1) & (size - 1); continue find; } break; }
      if (slot[h] < 0) { slot[h] = m; from[m++] = i; } ix[i] = slot[h];
    }
    for (const k in g.attributes) { const a = g.attributes[k], s = a.itemSize, out = new Float32Array(m * s); for (let i = 0; i < m; i++) for (let c = 0; c < s; c++) out[i * s + c] = a.array[from[i] * s + c]; g.setAttribute(k, new THREE.BufferAttribute(out, s)); }
  }
  const nv = g.attributes.position.count; if (sort) ix = order(ix, nv); g.setIndex(new THREE.BufferAttribute(nv < 65536 ? Uint16Array.from(ix) : Uint32Array.from(ix), 1)); return g;
}
const veils = [], shape = new WeakMap(), PLAIN = new THREE.Matrix4();
/** Lay down only the depth of fixed, solid things before anything is coloured. Then each dot on the screen is lit once, for what is really seen there, and not again for all that stands behind it. Neighbours share one bare shape, so the whole layer takes a handful of draws. */
export function veil(list) {
  const sets = new Map(); for (const m of list) {
    m.updateMatrix(); if (m.isInstancedMesh || !m.geometry.index || !m.matrix.equals(PLAIN)) continue; // thin stems hide too little to be worth it
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); const c = m.geometry.boundingSphere.center, k = [m.parent.id, m.material.side, c.x < 0 ? 0 : 1, Math.floor((40 - c.z) / 24)].join(); sets.has(k) ? sets.get(k).push(m) : sets.set(k, [m]);
  }
  for (const l of sets.values()) {
    let g = shape.get(l[0].geometry); if (!g) { // copies of a tile share it
      const n = l.reduce((a, m) => a + m.geometry.attributes.position.count, 0), t = l.reduce((a, m) => a + m.geometry.index.count, 0), p = new Float32Array(n * 3), x = new Uint32Array(t); let v = 0, w = 0;
      for (const { geometry: q } of l) { p.set(q.attributes.position.array, v * 3); const ix = q.index.array; for (let i = 0; i < ix.length; i++) x[w++] = ix[i] + v; v += q.attributes.position.count; }
      const used = new Map(), at = new Int32Array(n).fill(-1), out = []; let m = 0; const b = new Uint32Array(p.buffer); for (let i = 0; i < x.length; i++) { const o = x[i]; if (at[o] < 0) { const k = b[o * 3] + '_' + b[o * 3 + 1] + '_' + b[o * 3 + 2]; let e = used.get(k); if (e === undefined) { e = m++; used.set(k, e); out.push(p[o * 3], p[o * 3 + 1], p[o * 3 + 2]); } at[o] = e; } x[i] = at[o]; }
      g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); g.setIndex(new THREE.BufferAttribute(order(m < 65536 ? new Uint16Array(x) : x, m), 1)); g.computeBoundingSphere(); shape.set(l[0].geometry, g);
    }
    const s = l[0].material.side, d = new THREE.Mesh(g, veils[s] ||= new THREE.MeshBasicMaterial({ colorWrite: false, fog: false, side: s, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })); d.renderOrder = -2; l[0].parent.add(d); // a hair further off, so the thing itself always passes
  }
}
/** Cut a wide ground into squares, so the part behind the camera is not worked out at all. The corners stay shared: no seams. */
export function squares(m, size = 34) {
  const g = m.geometry, P = g.attributes.position, x = g.index.array, sets = new Map(); for (let i = 0; i < x.length; i += 3) { const k = Math.floor(P.getX(x[i]) / size) * 1000 + Math.floor(P.getZ(x[i]) / size); let l = sets.get(k); if (!l) sets.set(k, l = []); l.push(x[i], x[i + 1], x[i + 2]); }
  const v = new THREE.Vector3(); for (const l of sets.values()) { const q = new THREE.BufferGeometry(), b = new THREE.Box3(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(new THREE.BufferAttribute(new x.constructor(l), 1)); for (const i of l) b.expandByPoint(v.fromBufferAttribute(P, i)); q.boundingBox = b; q.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); const o = m.clone(); o.geometry = q; m.parent.add(o); }
  m.removeFromParent();
}
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function texture(c, srgb = true, repeat = true) {
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

export const wind = { value: 0 };
/** Where feet are, for the grass: x, y, z and how hard it is pressed. */
export const tread = { value: Array.from({ length: 6 }, () => new THREE.Vector4()) };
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
export function surface({ scale = 0.5, bump = 0.5, grain = 0.35, sway = 0, amount = 1, rough = 0, leaf = false, trod = false, ...opts } = {}) { // only give `rough` to things that should catch the light; the rest use the cheap matte model
  const m = rough ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, ...opts }) : new THREE.MeshLambertMaterial({ vertexColors: true, ...opts }), f = n => n.toFixed(4);
  if (opts.alphaToCoverage) Object.assign(m, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); // the picture itself stays opaque, or the page shines through the edge of every leaf
  amount *= 0.55; bump = 0; // grain stays quiet: strong noise crawls as the camera moves
  m.onBeforeCompile = s => {
    s.uniforms.uDetail = { value: T.detail }; s.uniforms.uWind = wind; if (trod) s.uniforms.tread = tread;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPp; varying vec3 vPn; uniform float uWind;' + (trod ? ' uniform vec4 tread[6];' : ''))
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvPp = position * ${f(scale)}; vPn = normal;` + (sway ? `\ntransformed.xz += sin(uWind * 1.6 + position.x * .7 + position.z * .9 + position.y * 1.3) * ${f(sway)} * vec2(1., .6);` : '') + (trod ? `
if (position.y < tread[0].y + 1.7) for (int i = 0; i < 6; i++) { vec2 d = position.xz - tread[i].xz; float l = length(d), up = position.y - tread[i].y, k = tread[i].w * smoothstep(.85, .12, l) * clamp(up * 2.2 + .05, 0., 1.) * (1. - smoothstep(1.1, 1.6, up)); transformed.xz += d / max(l, .05) * k * .34; transformed.y -= k * min(.30, max(0., up) * .6); }` : ''));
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
  m.customProgramCacheKey = () => ['surface', scale, bump, grain, sway, amount, !!rough, leaf, trod].join(); return m;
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
