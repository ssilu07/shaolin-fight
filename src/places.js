// Where a fight happens. The game asks this file; the place in use answers.
import * as THREE from 'three';
import * as temple from './world.js';
import { village } from './village.js';
import { forest } from './forest.js';
import { river } from './river.js';
import { cave } from './cave.js';
import { snow } from './snow.js';
import { desert } from './desert.js';
import { harbour } from './harbour.js';
import { market } from './market.js';
import { forge } from './forge.js';
import { sky as heaven } from './sky.js';
import { clamp, zoning, loadMore, weld, veil, squares } from './art.js';
import { mood as figures } from './fighter.js';

const { STAIR, POND, TOP, BELL, LOG, inPond } = temple, rnd = (a, b) => a + Math.random() * (b - a), G = {};
const Temple = {
  name: 'temple', ground: temple.ground, confine: temple.confine, camHits: temple.camHits, solids: temple.solids, box: [-24, 24, -1, 15, -53, 27], waterY: -0.4, water: 'Into the pond', air: 'Off the mountain',
  way(f, P) { const zone = z => z > STAIR.z0 ? 0 : z > STAIR.z1 ? 1 : 2, a = zone(f.p.z), b = zone(P.z); if (a === 0 && b > 0 && f.p.z > -11) return [clamp(f.p.x, -2.5, 2.5), -11.4]; if (a === 2 && b < 2 && f.p.z < -30.9) return [clamp(f.p.x, -2.5, 2.5), -30.4]; if (f.gate && f.p.z > 14) return [clamp(f.p.x, -1.6, 1.6), 12]; return [P.x, P.z]; },
  around(f, go) { if (f.p.y < 1 && f.p.z > -12 && inPond(f.p.x, f.p.z, 1.7)) go(POND.x, POND.z, 9, true); },
  hit(o, p, W) { if (o.z > STAIR.z0) { if (Math.abs(p.x) > 15.4 && p.y < 2.7) return 'x'; if (p.z > 15.4 && p.y < 2.7 && !(Math.abs(p.x) < 2.6 && W.gateOpen > 0.5)) return 'z'; if (p.z < STAIR.z0 && Math.abs(p.x) > 4.8 && p.y < 4) return 'z'; } return null; },
  spot(where, P) {
    const s = Math.random() < 0.5 ? -1 : 1; let from, to = null;
    if (where === 'wall') { const z = clamp(P.z + rnd(-7, 7), -9, 13); from = [s * 16, 3.75, z]; to = [s * rnd(10.5, 12.5), z + rnd(-1, 1)]; if (inPond(to[0], to[1], 1.6)) to = [5.2, z]; }
    else if (where === 'gate') from = [rnd(-1.7, 1.7), 0, rnd(19, 23)]; else if (where === 'top') from = [rnd(-3.4, 3.4), TOP, rnd(-34, -32)]; else if (where === 'up') from = [rnd(-3, 3), temple.ground(0, -17, G).y, -17 + rnd(-2, 2)];
    else if (where === 'rail') { const z = rnd(-48, -33); from = [s * 14.9, TOP + 1, z]; to = [s * rnd(9, 11), z]; } else { from = [0, TOP + 7.4, -33]; to = [0, -34.5]; }
    if (where === 'top' && P.z < -29) from = [rnd(-3, 3), 0, -9]; return { from, to };
  },
};
export const PLACES = { temple: Temple, village, forest, river, cave, snow, desert, harbour, market, forge, sky: heaven };
export let here = Temple, solids = temple.solids;
export const ground = (x, z, o) => here.ground(x, z, o), confine = (p, pz, r) => here.confine(p, pz, r), camHits = (x, y, z) => here.camHits(x, y, z), lensHits = (x, y, z) => (here.lensHits || here.camHits)(x, y, z);

/** Hours of the day. fig: how the painted figures take the light (deepest shade, lift, share of the light's own colour). */
export const MOODS = {
  day: { sun: '#ffeccd', si: 3.5, top: '#d6ecf7', low: '#c9b48c', hi: 2.1, fog: '#c4e2e2', near: 30, far: 190, sky: '#ffffff', fig: [0.4, 1, 0] },
  dawn: { sun: '#ffbd86', si: 3.1, top: '#c2c9e0', low: '#9a7f6a', hi: 2.0, fog: '#d6b09c', near: 18, far: 135, sky: '#ffc4a8', fig: [0.3, 1.1, 0.4], dim: 0.8 },
  dusk: { sun: '#ff9a5c', si: 2.7, top: '#a0a2c6', low: '#86685a', hi: 1.75, fog: '#bf8468', near: 26, far: 150, sky: '#f09a7c', fig: [0.26, 1.2, 0.45], dim: 0.85 },
  night: { sun: '#b4c6f0', si: 2.1, top: '#7f94c4', low: '#5c5148', hi: 1.9, fog: '#1c2a42', near: 14, far: 125, sky: '#31466e', fig: [0.2, 1.35, 0.5], dark: true, haze: 0.45 },
  deep: { sun: '#c6d2dc', si: 2.3, top: '#8d99a2', low: '#55564a', hi: 2.6, fog: '#1d2c33', near: 9, far: 62, sky: '#26404c', fig: [0.15, 1.6, 0.5], dark: true, haze: 1 },
  mist: { sun: '#cfe0e0', si: 1.6, top: '#9fb8bc', low: '#62695c', hi: 1.8, fog: '#92a8a8', near: 8, far: 70, sky: '#a4b8bb', fig: [0.24, 1.15, 0.25], haze: 1 },
  river: { sun: '#e8c9a4', si: 2.2, top: '#a9b6bd', low: '#6c6a58', hi: 1.9, fog: '#a39a8a', near: 16, far: 118, sky: '#c3ae98', fig: [0.26, 1.2, 0.35], haze: 0.8 },
  cave: { sun: '#a8b4c4', si: 0.35, top: '#6a7484', low: '#5c5856', hi: 4.4, fog: '#0d0d10', near: 10, far: 52, sky: '#0d0d10', fig: [0.17, 1.5, 0.55], dark: true, haze: 1 },
  white: { sun: '#fff1dc', si: 2.7, top: '#cfdff0', low: '#a9b4c2', hi: 1.75, fog: '#cbd8e4', near: 24, far: 165, sky: '#dfe9f4', fig: [0.40, 1.15, 0.15], haze: 0.62 },
  storm: { sun: '#c9d6e6', si: 1.5, top: '#a4b4c6', low: '#7d8894', hi: 1.7, fog: '#9fb0c0', near: 9, far: 82, sky: '#a9b9c8', fig: [0.34, 1.2, 0.2], haze: 1 },
  first: { sun: '#ffb27e', si: 2.7, top: '#93a5d6', low: '#7d7f98', hi: 1.55, fog: '#c39a96', near: 24, far: 150, sky: '#f2b8a2', fig: [0.26, 1.15, 0.4], dim: 0.8 },
  sand: { sun: '#ffdca0', si: 3.7, top: '#f0d8b8', low: '#c08050', hi: 1.9, fog: '#e2b07c', near: 26, far: 165, sky: '#f0c89a', fig: [0.40, 1.05, 0.2], haze: 0.7 },
  dust: { sun: '#e8a868', si: 1.5, top: '#c89a6c', low: '#8a5a38', hi: 1.7, fog: '#b07a4a', near: 3, far: 34, sky: '#b9834f', fig: [0.28, 1.2, 0.3], haze: 1 },
  dune: { sun: '#b0c0f0', si: 2.3, top: '#8090c8', low: '#6a4c44', hi: 1.7, fog: '#2a2c4a', near: 18, far: 135, sky: '#3a4478', fig: [0.2, 1.3, 0.5], dark: true, haze: 0.5 },
  sea: { sun: '#ffe2b8', si: 2.7, top: '#b4ccd4', low: '#5f7270', hi: 1.9, fog: '#9fb8bc', near: 18, far: 150, sky: '#b9ccd0', fig: [0.3, 1.1, 0.25], haze: 0.7 },
  tide: { sun: '#a4bce8', si: 2.0, top: '#7a94bc', low: '#40505a', hi: 1.9, fog: '#1a2b3a', near: 12, far: 105, sky: '#2c4660', fig: [0.2, 1.35, 0.5], dark: true, haze: 0.7 },
  squall: { sun: '#b8c8cc', si: 1.4, top: '#8fa4aa', low: '#52605f', hi: 1.9, fog: '#66797e', near: 9, far: 85, sky: '#728488', fig: [0.25, 1.25, 0.25], haze: 1 },
  lantern: { sun: '#93a4dc', si: 1.1, top: '#8878a8', low: '#8a5a40', hi: 2.7, fog: '#241c36', near: 14, far: 105, sky: '#3a2e58', fig: [0.22, 1.35, 0.5], dark: true, haze: 0.7 },
  hush: { sun: '#a8bce8', si: 1.9, top: '#6c80b0', low: '#4a4450', hi: 1.8, fog: '#1b2436', near: 9, far: 72, sky: '#2b3a58', fig: [0.2, 1.4, 0.5], dark: true, haze: 0.9 },
  ember: { sun: '#ffb080', si: 2.6, top: '#8a5a58', low: '#a04a2c', hi: 2.8, fog: '#4a201c', near: 16, far: 125, sky: '#7a3a2c', fig: [0.2, 1.3, 0.5], dark: true, haze: 0.9 },
  molten: { sun: '#ff9a70', si: 2.7, top: '#6a3a44', low: '#b8502a', hi: 3.0, fog: '#2c1016', near: 12, far: 98, sky: '#4a1a1c', fig: [0.18, 1.4, 0.6], dark: true, haze: 1 },
  heaven: { sun: '#fff0d0', si: 3.2, top: '#d4e6fa', low: '#d8c8c0', hi: 1.8, fog: '#d5e2f0', near: 34, far: 210, sky: '#dcecff', cloud: '#ffffff', fig: [0.42, 1.05, 0.1], haze: 0.45 },
  gloam: { sun: '#ffa890', si: 2.6, top: '#a898d8', low: '#a87890', hi: 1.8, fog: '#c890a0', near: 26, far: 180, sky: '#e8a0a8', cloud: '#f0b8b0', fig: [0.28, 1.15, 0.4], haze: 0.5 },
  stars: { sun: '#b8c8ff', si: 2.3, top: '#7a80c8', low: '#4c4a78', hi: 1.9, fog: '#1c2048', near: 22, far: 165, sky: '#2c3478', cloud: '#5a64a0', fig: [0.2, 1.35, 0.5], dark: true, haze: 0.5 },
  blood: { sun: '#ff9c84', si: 1.7, top: '#6a4a70', low: '#543636', hi: 1.5, fog: '#3a1820', near: 20, far: 130, sky: '#7a3038', fig: [0.17, 1.35, 0.6], dark: true },
};
export function setMood(name, { scene, sun, hemi, sky }) {
  const m = MOODS[name]; sun.color.set(m.sun); sun.intensity = m.si; hemi.color.set(m.top); hemi.groundColor.set(m.low); hemi.intensity = m.hi; scene.fog.color.set(m.fog); scene.fog.near = m.near; scene.fog.far = m.far; figures.value.set(...m.fig);
  sky.haze.value.set(scene.fog.color.r, scene.fog.color.g, scene.fog.color.b, m.haze || 0); sky.sky.material.color.set(m.sky); const plain = name === 'day'; sky.skyCaps[0].color.set(plain ? '#96c2d5' : m.sky); sky.skyCaps[1].color.set(plain ? '#c9d8d8' : m.fog); if (!plain) sky.skyCaps[0].color.multiplyScalar(0.62); return m;
}
const built = {};
/** Step into a place, building it if this is the first visit. */
export async function enter(name, scene, renderer, templeWorld) {
  built.temple = templeWorld; await loadMore(renderer); if (!built[name]) { zoning.fn = (x, z) => (x < 0 ? 0 : 1) + 2 * Math.floor((40 - z) / 24); built[name] = PLACES[name].build(scene, templeWorld); zoning.fn = null; const done = new Set(); built[name].group.traverse(o => { const g = o.geometry; if (o.isMesh && !Array.isArray(o.material) && !g.isInstancedBufferGeometry && !done.has(g)) { done.add(g); weld(g, !o.material.alphaToCoverage); } }); const firm = []; built[name].group.traverse(o => { if (o.isMesh && (o.userData.ground || built[name].still.includes(o)) && !o.material.alphaToCoverage && !o.material.transparent) firm.push(o); }); if (name !== 'river') for (const m of firm.filter(o => o.userData.ground && o.parent === built[name].group)) { firm.splice(firm.indexOf(m), 1); const n = m.parent.children.length; squares(m); firm.push(...built[name].group.children.slice(n - 1)); } veil(firm); } // leaf cards keep their shuffled order
  here = PLACES[name]; solids = here.solids; for (const k in built) built[k].group.visible = k === name; return built[name];
}
