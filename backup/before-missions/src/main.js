import * as THREE from 'three';
import '@fontsource/knewave/400.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/800.css';
import './style.css';
import { buildWorld } from './world.js';
import { FX } from './fx.js';
import { Game } from './game.js';
import { loadWorld } from './art.js';
import { loadCharacters } from './fighter.js';
import { bindInput, input } from './input.js';
import * as audio from './audio.js';

const $ = id => document.getElementById(id), KEY = 'last-bell';
const phone = matchMedia('(pointer: coarse)').matches; if (phone) { input.touch = true; document.body.classList.add('touch'); }
const save = Object.assign({ q: 1, sfx: 0.8, music: 0.5, sens: 1, stage: 0, best: 0, wave: 0, tips: {}, v: 2 }, (() => { try { const o = JSON.parse(localStorage.getItem(KEY)) || {}; if (o.v !== 2) { delete o.q; o.v = 2; } return o; } catch { return {}; } })());
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ } };

const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#c4e2e2', 30, 190);
const camera = new THREE.PerspectiveCamera(55, 1, 0.08, 420);
scene.add(new THREE.HemisphereLight('#d6ecf7', '#c9b48c', 2.1));
const SUN = '#ffeccd', sun = new THREE.DirectionalLight(SUN, 3.5), still = new THREE.DirectionalLight(SUN, 0.001); for (const l of [sun, still]) { l.castShadow = true; l.shadow.radius = 1.6; scene.add(l, l.target); }
Object.assign(sun.shadow.camera, { left: -8.5, right: 8.5, top: 8.5, bottom: -8.5, near: 8, far: 52 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.012;
{ still.target.position.set(0, 4, -14); still.position.set(-15, 24, 13).multiplyScalar(2.2).add(still.target.position); still.lookAt(0, 0, 0); const cam = still.shadow.camera, m = new THREE.Matrix4().lookAt(still.position, still.target.position, new THREE.Vector3(0, 1, 0)).setPosition(still.position).invert(), b = new THREE.Box3(), v = new THREE.Vector3(); for (const x of [-24, 24]) for (const y of [-1, 15]) for (const z of [-53, 27]) b.expandByPoint(v.set(x, y, z).applyMatrix4(m)); Object.assign(cam, { left: b.min.x, right: b.max.x, bottom: b.min.y, top: b.max.y, near: 1, far: -b.min.z + 2 }); still.shadow.bias = -0.0006; still.shadow.normalBias = 0.03; still.shadow.autoUpdate = false; }
/** Draw the temple's own shadows once; after that only moving things are drawn each frame. */
function bake() { const moving = []; scene.traverse(o => { if (o.isMesh && o.castShadow && !world.still.includes(o)) { moving.push(o); o.castShadow = false; } }); for (const m of world.still) m.castShadow = true; const L = world.leaves, s = L.shade; L.shade = 1; sun.shadow.autoUpdate = false; still.shadow.needsUpdate = renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera); L.shade = s; sun.shadow.autoUpdate = true; for (const m of world.still) m.castShadow = false; for (const m of moving) m.castShadow = true; }

// ---------- interface ----------
let popT, banT, tipT;
const show = (el, cls, ms, t) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); clearTimeout(t); return setTimeout(() => el.classList.remove(cls), ms); };
const TIPS = { move: ['WASD to move, click or J to strike. Shift rolls clear when they glow red.', 'Drag on the left to move. Roll clear when they glow red.'], kick: ['Right click or K kicks them away. Aim for the pond, the posts and each other.', 'Kick sends them flying. Aim for the pond, the posts and each other.'], log: ['Hit the hanging log. It smashes whatever is in front, then rings the bell.', 'Hit the hanging log. It smashes whatever is in front, then rings the bell.'] };
const ui = {
  hud(g) { const P = g.pl; $('hp').style.setProperty('--v', P.hp / 100); $('hp').classList.toggle('low', P.hp < 30); $('chi').style.setProperty('--v', P.chi / 100); document.body.classList.toggle('ready', P.chi >= 100); $('score').textContent = g.score.toLocaleString('en'); const c = $('combo'); c.classList.toggle('on', P.combo > 1); if (P.combo > 1 && c.dataset.n !== String(P.combo)) { c.dataset.n = P.combo; c.firstElementChild.textContent = P.combo; c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); } },
  banner(a, b) { $('banner').innerHTML = ''; const h = document.createElement('b'), s = document.createElement('span'); h.textContent = a; s.textContent = b; $('banner').append(h, s); banT = show($('banner'), 'on', 2900, banT); },
  goal(t) { $('goal').textContent = t || ''; $('goal').classList.toggle('on', !!t); },
  pop(t) { $('pop').textContent = t; popT = show($('pop'), 'on', 1100, popT); },
  tip(k) { $('tip').textContent = TIPS[k][input.touch ? 1 : 0]; tipT = show($('tip'), 'on', 7500, tipT); },
  mash(on) { $('mash').classList.toggle('on', on); },
  hit() { const h = $('hurt'); h.classList.remove('on'); void h.offsetWidth; h.classList.add('on'); },
  boss(f) { $('boss').classList.toggle('on', !!f); }, bossHp(v) { $('boss').style.setProperty('--v', Math.max(0, v)); },
  threat(i, a) { const e = $('threats').children[i]; if (a === null) { if (e.style.opacity !== '0') e.style.opacity = '0'; } else { e.style.opacity = '1'; e.style.transform = `translate(-50%,-50%) rotate(${a}rad) translateY(-31vmin)`; } },
  stage(n) { if (n > save.stage) { save.stage = n; store(); } },
  end(g, won) {
    if (state !== 'play') return; const endless = g.mode === 'endless'; let rec = false; if (g.score > save.best) { save.best = g.score; rec = true; } if (endless && g.wave + 1 > save.wave) save.wave = g.wave + 1; if (won) save.won = true; store();
    $('e-title').textContent = won ? 'The bell is quiet' : endless ? `You held ${g.wave + 1} wave${g.wave ? 's' : ''}` : 'The monk has fallen'; $('e-text').textContent = won ? 'Morning comes to the temple. Nothing else is climbing the stairs.' : endless ? 'The mountain remembers.' : 'Rise, and take the staff again.';
    const m = Math.floor(g.time / 60), s = String(Math.floor(g.time % 60)).padStart(2, '0'); $('e-score').textContent = g.score.toLocaleString('en') + (rec ? ' (best)' : ''); $('e-kills').textContent = g.kills; $('e-combo').textContent = g.best; $('e-out').textContent = g.ringouts; $('e-time').textContent = `${m}:${s}`;
    $('b-again').textContent = won || endless ? 'Play again' : 'Try this stage again'; again = () => start(g.mode, won || endless ? 0 : g.stageReached); screen('end');
  },
};
await Promise.all([loadCharacters(renderer), loadWorld(renderer)]).catch(e => { $('loading').textContent = 'Could not load the game files. Reload to try again.'; throw e; });
const world = buildWorld(scene), fx = new FX(scene), game = new Game(scene, camera, world, fx, sun, ui);

let state = 'menu', again = null, back = 'menu', lockedAt = 0;
function screen(name) { state = name; for (const s of document.querySelectorAll('.sheet')) s.hidden = s.id !== name; document.body.dataset.state = name; input.active = name === 'play'; input.clear(); if (name !== 'play' && document.pointerLockElement) document.exitPointerLock(); if (name === 'menu') { $('b-continue').hidden = !save.stage; $('m-best').textContent = save.best ? `Best score ${save.best.toLocaleString('en')}` + (save.wave ? `, ${save.wave} waves` : '') : ''; } const f = document.querySelector(`#${name} .main:not([hidden])`); if (f && !phone) f.focus(); }
function start(mode, stage = 0) { audio.unlock(); ui.boss(null); ui.goal(null); ui.mash(false); game.reset(mode, stage); screen('play'); lockedAt = performance.now(); if (!input.touch) { try { renderer.domElement.requestPointerLock?.()?.catch?.(() => {}); } catch { /* drag to look instead */ } } }
function pause(why) { if (state === 'play' && !game.ended) { if (why === 'lock' && performance.now() - lockedAt < 400) return; screen('pause'); audio.suspend(true); } else if (state === 'pause' && why !== 'lock') resume(); }
function resume() { audio.suspend(false); screen('play'); lockedAt = performance.now(); if (!input.touch) { try { renderer.domElement.requestPointerLock?.()?.catch?.(() => {}); } catch { /* same as above */ } } }
bindInput(renderer.domElement, pause); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
$('b-start').onclick = () => start('story'); $('b-continue').onclick = () => start('story', save.stage); $('b-endless').onclick = () => start('endless'); $('b-resume').onclick = resume; $('b-pause').onclick = () => pause(); $('b-again').onclick = () => again?.();
$('b-restart').onclick = () => { audio.suspend(false); start(game.mode, game.mode === 'story' ? Math.max(0, game.stageReached) : 0); };
for (const b of document.querySelectorAll('[data-home]')) b.onclick = () => { audio.suspend(false); ui.boss(null); ui.goal(null); game.reset('title'); screen('menu'); };
for (const b of document.querySelectorAll('[data-settings]')) b.onclick = () => { back = state; screen('settings'); }; $('s-back').onclick = () => { store(); screen(back); };
function applySettings() { audio.vol.sfx = save.sfx; audio.vol.music = save.music; audio.setVolumes(); input.sens = save.sens; const size = [1024, 2048, 2048][save.q], big = [2048, 4096, 4096][save.q]; world.leaves.main = [0.72, 0.85, 1][save.q]; world.leaves.shade = [0.12, 0.2, 0.4][save.q]; for (const [l, n] of [[sun, size], [still, big]]) if (l.shadow.mapSize.x !== n || !l.shadow.map) { l.shadow.mapSize.set(n, n); l.shadow.map?.dispose(); l.shadow.map = null; stale = true; } for (const b of document.querySelectorAll('[data-q]')) b.classList.toggle('sel', +b.dataset.q === save.q); resize(); }
for (const k of ['sfx', 'music', 'sens']) { $('s-' + k).value = save[k]; $('s-' + k).oninput = e => { save[k] = +e.target.value; applySettings(); }; } for (const b of document.querySelectorAll('[data-q]')) b.onclick = () => { save.q = +b.dataset.q; scaleQ = 1; settled = false; applySettings(); };
let scaleQ = 1, stale = true;
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt([1.0e6, 2.3e6, 3.7e6][save.q] / (w * h))) * scaleQ); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 68 : 55; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); applySettings();

// ---------- loop ----------
let last = 0, held = false, even = 1 / 60, probe = null, settled = false, seen = 0, sum = 0; renderer.shadowMap.autoUpdate = false;
function frame(now) {
  requestAnimationFrame(frame); if (held) { last = now; return; } const raw = (now - last) / 1000; even += (Math.min(0.05, raw) - even) * (raw > 0.1 ? 1 : 0.25); const dt = even; if (stale) { stale = false; bake(); } // even steps look smoother than jittery true ones
  last = now; if (state === 'pause' || (state === 'settings' && back === 'pause')) { renderer.render(scene, camera); return; }
  game.update(dt); renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera);
  if (state === 'play' && raw < 0.2 && !settled) { // sharpness is given up only when that really buys speed, never because the browser itself is capped
    seen++; sum += raw; if (sum > 2.5) { const t = sum / seen; seen = sum = 0; if (probe !== null) { if (t > probe * 0.9) { scaleQ = Math.min(1, scaleQ / 0.86); settled = true; resize(); } else if (t < 1 / 45 || scaleQ < 0.72) settled = true; probe = null; } else if (t > 1 / 45 && scaleQ > 0.7) { probe = t; scaleQ *= 0.86; resize(); } }
  }
}
game.update(0.016); renderer.compile(scene, camera); for (const f of game.foes) f.rig.root.visible = false;
screen('menu'); $('loading').remove(); requestAnimationFrame(frame);
if (import.meta.env.DEV) import('./debug.js').then(d => { window.__motion = () => d.motion(window.__lb); window.__strip = (...a) => d.strip(window.__lb, ...a); window.__sheet = (...a) => d.sheet(window.__lb, ...a); window.__bot = o => d.bot(window.__lb, o); window.__moves = (...a) => d.moves(window.__lb, ...a); import('./film.js').then(f => { window.__lb.guard = () => f.ready(0); }); import('./poses.js').then(F => { window.__poses = (l, ...a) => d.poses(window.__lb, l, F, ...a); window.__faces = (l, ...a) => d.faces(window.__lb, l, F, ...a); window.__clips = (l, ...a) => d.clips(window.__lb, l, F, ...a); }); });
if (import.meta.env.DEV) window.__lb = { hold(v) { held = v; }, game, input, start, screen, renderer, scene, camera, save, step(sec, dt = 1 / 60) { for (let t = 0; t < sec; t += dt) game.update(dt); } };
