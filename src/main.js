import { Lesson } from './lesson.js';
import { bindPad } from './pad.js';
import { Daily } from './daily.js';
import { take, held as powers } from './powers.js';
import { buzz, tap, can, felt } from './buzz.js';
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
import { enter, setMood, here } from './places.js';
import { Mission, MISSIONS, CHAPTERS, GIFTS, LEARNED, learned, perks } from './missions.js';
import { SECRETS } from './secrets.js';
import { loadOx } from './ox.js';
import { drawMap, PAGES, pageOf } from './map.js';
import * as audio from './audio.js';

const $ = id => document.getElementById(id), KEY = 'last-bell';
const phone = matchMedia('(pointer: coarse)').matches; if (phone) { input.touch = true; document.body.classList.add('touch'); }
const save = Object.assign({ q: 1, hard: 1, sfx: 0.8, music: 0.5, sens: 1, buzz: 1, best: 0, wave: 0, tips: {}, stars: {}, secrets: {}, v: 2 }, (() => { try { const o = JSON.parse(localStorage.getItem(KEY)) || {}; if (o.v !== 2) { delete o.q; o.v = 2; } return o; } catch { return {}; } })());
const ones = n => { let k = 0; for (; n; n >>= 1) k += n & 1; return k; };
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ } };

const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#c4e2e2', 30, 190);
const camera = new THREE.PerspectiveCamera(55, 1, 0.08, 420);
const hemi = new THREE.HemisphereLight('#d6ecf7', '#c9b48c', 2.1); scene.add(hemi);
const SUN = '#ffeccd', sun = new THREE.DirectionalLight(SUN, 3.5), still = new THREE.DirectionalLight(SUN, 0.001); for (const l of [sun, still]) { l.castShadow = true; l.shadow.radius = 1.6; scene.add(l, l.target); }
Object.assign(sun.shadow.camera, { left: -8.5, right: 8.5, top: 8.5, bottom: -8.5, near: 8, far: 52 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.012;
still.shadow.bias = -0.0006; still.shadow.normalBias = 0.03; still.shadow.autoUpdate = false;
/** Fit the fixed shadow map round the place in use. */
function frameStill([x0, x1, y0, y1, z0, z1]) { still.target.position.set((x0 + x1) / 2, 4, (z0 + z1) / 2 - 1); still.position.set(-15, 24, 13).multiplyScalar(3.4).add(still.target.position); still.target.updateMatrixWorld(); const cam = still.shadow.camera, m = new THREE.Matrix4().lookAt(still.position, still.target.position, new THREE.Vector3(0, 1, 0)).setPosition(still.position).invert(), b = new THREE.Box3(), v = new THREE.Vector3(); for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) b.expandByPoint(v.set(x, y, z).applyMatrix4(m)); Object.assign(cam, { left: b.min.x, right: b.max.x, bottom: b.min.y, top: b.max.y, near: 1, far: -b.min.z + 2 }); cam.updateProjectionMatrix(); }
frameStill([-24, 24, -1, 15, -53, 27]);
/** In the cave all that lies past the dark is black on black: leave it out. */
let gone = []; const ball = new THREE.Sphere(), look = new THREE.Vector3(); function lost(all) {
  for (const o of gone) o.layers.mask = 1; gone.length = 0; if (all || here.name !== 'cave') return; camera.updateMatrixWorld(); camera.getWorldDirection(look); const far = scene.fog.far + look.dot(camera.position);
  world.group.traverse(o => { if (!o.isMesh || o.isInstancedMesh || !o.frustumCulled || o.isSkinnedMesh) return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); ball.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); if (look.dot(ball.center) - ball.radius > far) { o.layers.mask = 0; gone.push(o); } });
}
/** Draw the place's own shadows once; after that only moving things are drawn each frame. */
function bake() { lost(true); const moving = []; scene.traverse(o => { if (o.isMesh && o.castShadow && !world.still.includes(o)) { moving.push(o); o.castShadow = false; } }); for (const m of world.still) m.castShadow = true; const L = [world.leaves, world.leaves2].filter(Boolean), s = L.map(l => l.shade); for (const l of L) l.shade = 1; sun.shadow.autoUpdate = false; still.shadow.needsUpdate = renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera); L.forEach((l, i) => { l.shade = s[i]; }); sun.shadow.autoUpdate = true; for (const m of world.still) m.castShadow = false; for (const m of moving) m.castShadow = true; }

/** Draw every figure once behind the loading card, so shaders and textures are ready before one first steps into view. Other places stay hidden: their lamps would change every shader. */
function warm() { if (stale) { stale = false; bake(); }
  const hidden = [], loose = []; for (const o of [...game.foes.map(f => f.rig.root), ...fx.rings]) if (!o.visible) { hidden.push(o); o.visible = true; } scene.traverseVisible(o => { if (o.isMesh && o.frustumCulled) { loose.push(o); o.frustumCulled = false; } });
  renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera); for (const o of hidden) o.visible = false; for (const o of loose) o.frustumCulled = true;
  const gl = renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); seen = late = 0; probe = null; // wait for the chip to finish, and do not let this slow frame count against sharpness
}

// ---------- interface ----------
let popT, banT, tipT;
const show = (el, cls, ms, t) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); clearTimeout(t); return setTimeout(() => el.classList.remove(cls), ms); };
let hand = 'Block'; const TIPS = { lift: ['Jars and logs can be thrown. Press Q to lift one, then strike.', 'Jars and logs can be thrown. Tap Lift, then Throw.'], guard: ['Press Q as a blow lands to turn it aside, then strike.', 'Tap Block as a blow lands to turn it aside, then tap Strike.'], shield: ['The shield stops your staff. Kick it away.'], archer: ['An archer. Close in on him, or block as the arrow arrives to send it back.'], bomber: ['He carries black powder. Kick him into the others, and stand clear.'], move: ['WASD to move, click or J to strike. Shift rolls clear when they glow red.', 'Drag on the left to move. Roll clear when they glow red.'], kick: ['Right click or K kicks them away, into walls and into each other.', 'Kick sends them flying into walls and into each other.'], hold: ['If one grabs you, strike again and again to break free.', 'If one grabs you, tap Strike fast to break free.'], door: ['Hit the burning doors to break them in.'], cart: ['The ox walks only while you are near and nothing is on the cart.'], butcher: ['He charges when you stand back. Put a stone pillar between you, then roll aside.'],
  light: ['Stand beside a lantern to light it. In its light every blow counts nearly double.'], sneak: ['Keep your distance, and stay out of the red light. Fighting, rolling and jumping make noise.'], bridge: ['Do not stop for all of them. Kick them over the side and run.'], mask: ['He appears behind you. Roll as he strikes, then hit him while he staggers.'], pond: ['Kick them towards the pond.'], gate: ['Some will run past you for the stairs. Stop those first.'], rocks: ['Step aside or jump over the boulders. They crush the dead too.'], thief: ['Run him down. Do not stop for the dead.'], bucket: ['Stand at the well to fill the bucket, then run to a fire. Being hit spills it.'], raft: ['The raft goes where you stand. Walk left or right to steer round the stones.'], ferry: ['When he dives, watch for the splashing water, then move away from where you stand.'], lamp: ['Stand by a fire bowl to fill the lantern.'], seal: ['Stand on a seal to light it. The dead will try to put it out again.'], idol: ['Hit the clay idols. Until they are broken, the dead keep getting up.'], twins: ['Wear both of them down together, so the second falls soon after the first.'], ice: ['Cracked ice will not hold for long. Leave it for the dead.'], arrow: ['When the bows are drawn, stand in the marked shelter behind a stone.'], wind: ['Stay close to a standing stone while the wind blows.'], master: ['He turns aside most blows. After the last blow of his attack he is open.'],
  sand: ['Soft sand swallows whoever stands in it. Knock the dead into it, and keep out yourself.'], storm: ['The storm takes your breath. Stand by a dark fire to light it, and rest beside the ones that burn.'], powder: ['Only powder breaks the stones. Kill or knock a bomber down beside one.'], glass: ['Every kill puts three seconds back in the glass.'], king: ['When the King sinks, run. When the sand stops moving, he comes up there.'],
  pier: ['They climb up from the water. Kicks and heavy blows send them back.'], flame: ['Keep the dead away from the lamp. Stand beside it and it burns up again.'], rope: ['Strike the mooring posts to cut the ropes. You need not kill everyone.'], shell: ['A ring on the boards means fire from above. Leave it, and let the dead stand there.'], admiral: ['Stand behind a mast when he charges. He will not stop in time.'],
  cheer: ['Long combos, blocks and throws win the crowd. Standing still loses it.'], fire: ['Kick and throw the dead through the fires.'], watch: ['Stay out of the red light. Running and rolling make noise.'], singer: ['She follows you, and stops when the dead come close. Do not go too far ahead.'], puppet: ['Break all his puppets and he falls open. Then strike him.'],
  ash: ['Do not stop. Hit the slag walls to break through.'], floor: ['When the floor glows, stand on one of the grey stones.'], heart: ['Jump over each ring. After the last beat it rests: strike the anvil then.'], debts: ['Lead the Butcher into stone, and watch your back when the Masked One vanishes.'], smith: ['His iron skin turns blows aside. Stand behind a water vat and let him charge into it.'],
  light9: ['You jump much higher here. Stand under a light and jump.'], turn: ['Block just before a blow lands. Only then can he be hurt.'], forty: ['Your chi keeps filling. Use your great blows as often as you can.'], four: ['You know each of them. The second falls sooner than the first time.'], pieces: ['Walk to a piece to pick it up. Being hit makes you drop it.'], echo: ['It fights the way the First Monk did. Slip its last blow, and it stands open. Jump over the rings.'],
  child: ['Carry the child back to where you came in. A blow makes you drop it.'], barred: ['This door is barred. Kick it in with K or the right button.', 'This door is barred. Kick it in.'], brothers: ['Your brothers are tied to the posts. Strike the ropes, and they will fight beside you.'],
  quake: ['The Butcher’s Weight: jump with Space, then kick in the air.', 'The Butcher’s Weight: tap Jump, then Kick in the air.'], veil: ['The Masked Step: roll with Shift, then press Q at once.', 'The Masked Step: tap Roll, then Block at once.'], toll: ['The Abbot’s Bell: release your chi with E, and its last turn throws everyone down.', 'The Abbot’s Bell: tap Chi when it is full, and its last turn throws everyone down.'],
  log: ['Hit the hanging log. It smashes whatever is in front, then rings the bell.'] };
const ui = {
  hud(g) { const P = g.pl; $('hp').style.setProperty('--v', P.hp / P.max); $('hp').style.width = Math.round(Math.min(180, P.max * 0.8 + 20)) + '%'; $('hp').classList.toggle('low', P.hp < P.max * 0.3); $('chi').style.setProperty('--v', P.chi / 100); document.body.classList.toggle('ready', P.chi >= 100); $('score').textContent = g.score.toLocaleString('en'); const c = $('combo'); c.classList.toggle('on', P.combo > 1); if (P.combo > 1 && c.dataset.n !== String(P.combo)) { c.dataset.n = P.combo; c.firstElementChild.textContent = P.combo; c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); } },
  banner(a, b) { $('banner').innerHTML = ''; const h = document.createElement('b'), s = document.createElement('span'); h.textContent = a; s.textContent = b; $('banner').append(h, s); banT = show($('banner'), 'on', 2900, banT); },
  goal(t) { if (t !== $('goal').textContent) $('goal').textContent = t || ''; $('goal').classList.toggle('on', !!t); },
  bar(t, v = 1) { const b = $('ally'); b.classList.toggle('on', !!t); if (t) { b.firstElementChild.textContent = t; b.style.setProperty('--v', Math.max(0, v)); } },
  scene(on) { document.body.classList.toggle('scene', on); }, caption(t) { const c = $('caption'); c.textContent = t; c.classList.remove('on'); void c.offsetWidth; c.classList.add('on'); },
  pop(t) { $('pop').textContent = t; popT = show($('pop'), 'on', 1100, popT); },
  tip(k) { $('tip').textContent = (TIPS[k][input.touch ? 1 : 0] || TIPS[k][0]).replace('on the left', input.flip ? 'on the right' : 'on the left'); tipT = show($('tip'), 'on', 7500, tipT); },
  /** The training card: which step, what to do, how far along; and on a phone only the buttons met so far. */
  lesson(o) {
    const L = $('lesson'); document.body.classList.toggle('lesson', !!o); L.classList.toggle('on', !!o); $('swipe').className = o && input.touch && (o.id === 'move' || o.id === 'look') && !o.n ? 'on ' + o.id : '';
    for (const b of document.querySelectorAll('[data-act]')) { const k = b.dataset.act; b.classList.toggle('unmet', !!o && !o.known.includes(k)); b.classList.toggle('new', !!o && o.n < o.need && (o.pad === k || ((o.id === 'dive' || o.id === 'guard') && k === 'attack'))); } if (!o) return;
    const [step, title, text, keys, pips] = L.children; step.textContent = `Tutorial, ${o.i + 1} of ${o.of}`; title.textContent = o.title; text.textContent = o.text; keys.innerHTML = ''; pips.innerHTML = '';
    if (input.touch) keys.textContent = input.flip ? o.touch.replace('left thumb', 'RIGHT').replace('right thumb', 'left thumb').replace('RIGHT', 'right thumb') : o.touch; else for (const k of o.keys) { const e = document.createElement('kbd'); e.textContent = k; keys.append(e); } for (let i = 0; i < o.need; i++) { const e = document.createElement('i'); if (i < o.n) e.className = 'got'; pips.append(e); }
  },
  /** The block button lifts and throws when there is something to lift; with a keyboard a line below says so. */
  hand(t, foes) { if (t !== hand) { hand = t; document.querySelector('[data-act=guard]').textContent = t; $('hand').innerHTML = t === 'Lift' ? '<kbd>Q</kbd> lift' : t === 'Throw' ? '<kbd>Click</kbd> throw' : ''; } if (t === 'Lift' && foes) ui.meet('lift'); },
  /** Three powers, one choice. The cards wake a moment late, so a blow still being tapped picks nothing. */
  choose(g, three) {
    const L = $('k-list'); L.innerHTML = ''; three.forEach((p, i) => { const b = document.createElement('button'), n = g.run.got[p.id] || 0; for (const [tag, text] of [['b', p.name], ['span', p.text], ['small', n ? `Yours already, level ${n}` : p.max > 1 ? 'New' : 'New, once only']]) { const e = document.createElement(tag); e.textContent = text; b.append(e); } b.disabled = true; b.dataset.key = i + 1; b.onclick = () => { if (!g.choosing || state !== 'pick') return; take(g, p); audio.play('good'); screen('play'); grab(); ui.pop(p.name); }; L.append(b); });
    screen('pick'); audio.play('chi'); setTimeout(() => { for (const b of L.children) b.disabled = false; }, 650);
  },
  /** A deed that a daily challenge may be counting. Training does not count. */
  count(id, n) { if (id === 'wave' ? game.mode === 'endless' : state === 'play' && !game.mission?.lesson) daily.count(id, n); },
  /** Said once in a lifetime: how to deal with each new kind of enemy, and that blows can be turned. */
  meet(k) { if (save.tips[k]) return false; save.tips[k] = 1; store(); ui.tip(k); return true; }, hurtBy() { if (!game.mission?.lesson && (save.tips.blows = (save.tips.blows || 0) + 1) >= 3) ui.meet('guard'); }, parried() { save.tips.guard = 1; ui.count('parry'); },
  /** What he has found on the road: one bit for each secret of a mission. */
  found: i => save.secrets[i] || 0,
  secret(i, j, s) { save.secrets[i] = (save.secrets[i] || 0) | (1 << j); save.coins += s.pay; store(); audio.play('paid', { delay: 0.35 }); ui.pop(`Secret ${ones(save.secrets[i])}/${SECRETS[i].length}   +${s.pay} coins`); if (s.say) { $('tip').textContent = `“${s.say}”`; tipT = show($('tip'), 'on', 9000, tipT); } },
  mash(on) { $('mash').classList.toggle('on', on); },
  hit() { const h = $('hurt'); h.classList.remove('on'); void h.offsetWidth; h.classList.add('on'); },
  boss(name) { $('boss').classList.toggle('on', !!name); if (name) $('boss').firstElementChild.textContent = name; }, bossHp(v) { $('boss').style.setProperty('--v', Math.max(0, v)); },
  threat(i, a) { const e = $('threats').children[i]; if (a === null) { if (e.style.opacity !== '0') e.style.opacity = '0'; } else { e.style.opacity = '1'; e.style.transform = `translate(-50%,-50%) rotate(${a}rad) translateY(-31vmin)`; } },
  end(g, won) {
    if (state !== 'play') return; const m = g.mission; if (m?.lesson) return trained(); $('b-next').textContent = 'Next mission'; let rec = false; if (g.score > save.best) { save.best = g.score; rec = true; } if (!m && g.wave + 1 > save.wave) save.wave = g.wave + 1;
    const time = `${Math.floor(g.time / 60)}:${String(Math.floor(g.time % 60)).padStart(2, '0')}`; $('e-score').textContent = g.score.toLocaleString('en') + (rec ? ' (best)' : ''); $('e-kills').textContent = g.kills; $('e-combo').textContent = g.best; $('e-out').textContent = g.ringouts; $('e-time').textContent = time; $('e-stars').innerHTML = ''; $('e-gift').hidden = true; $('b-next').hidden = true; $('b-map2').hidden = !m; $('e-list').hidden = !!m; $('b-again').classList.toggle('main', !(m && won));
    if (!m) { $('e-title').textContent = `You held ${g.wave + 1} wave${g.wave ? 's' : ''}`; $('e-text').textContent = 'The mountain remembers.'; $('b-again').textContent = 'Play again'; again = () => endless(); store(); paid({ kills: g.kills, wave: g.wave }); return screen('end'); }
    const before = total(), old = save.stars[m.i] || [0, 0, 0], got = won ? m.stars(g) : [0, 0, 0]; if (won) save.stars[m.i] = old.map((v, i) => v || got[i]); store(); if (won) ui.count('won'); const now = total(), last = m.i === MISSIONS.length - 1;
    $('e-title').textContent = won ? (last ? 'Silence' : m.i === 23 ? 'Morning' : m.i === 11 ? 'The bell is quiet' : 'Mission complete') : 'The monk has fallen'; if (!won && g.why && g.pl.hp > 0) $('e-title').textContent = 'Mission failed'; $('e-text').textContent = won ? (last ? 'The note went out over the clouds, and this time nothing answered it. He took up a broom. There was a great deal of floor.' : m.i === 23 ? 'He laid the broom down, and thanked the monk, and was gone. But the bell had broken in five, and the pieces were far away.' : m.i === 11 ? 'For one night. By morning, its iron tongue is missing.' : m.def.title + ', ' + time) : g.why || 'Rise, and take the staff again.'; if (SECRETS[m.i]) $('e-text').textContent += `${$('e-text').textContent.endsWith('.') ? '' : '.'} Secrets ${ones(ui.found(m.i))}/${SECRETS[m.i].length}.`;
    m.asks.forEach((t, i) => { const li = document.createElement('li'); li.textContent = t; if (got[i]) li.className = 'got'; else if (old[i]) li.className = 'had'; li.style.animationDelay = 0.25 + i * 0.22 + 's'; if (got[i]) { const k = got.slice(0, i).filter(Boolean).length; audio.play('star', { delay: 0.3 + i * 0.22, rate: [1, 1.189, 1.498][k] }); setTimeout(() => tap('star'), 300 + i * 220); } $('e-stars').append(li); });
    const gift = [...LEARNED.filter(l => l.i === m.i && won && !old[0]), ...GIFTS.filter(q => q.n > before && q.n <= now)]; if (gift.length) { $('e-gift').hidden = false; $('e-gift').innerHTML = ''; for (const q of gift) { const b = document.createElement('b'), t = document.createElement('span'); b.textContent = 'New: ' + q.name; t.textContent = q.text; $('e-gift').append(b, t); } audio.play('good'); }
    if (won && !last) { $('b-next').hidden = false; $('b-next').onclick = () => play(m.i + 1); } $('b-again').textContent = 'Try again'; again = () => play(m.i); const first = won && !old[0]; paid({ kills: g.kills, won, first: first ? m.i + 1 : 0, last: MISSIONS[m.i + 1]?.chapter !== m.def.chapter, stars: now - before - (first ? 1 : 0) }); screen('end');
  },
};
await Promise.all([loadCharacters(renderer), loadWorld(renderer), loadOx()]).catch(e => { $('loading').textContent = 'Could not load the game files. Reload to try again.'; throw e; });
const temple = buildWorld(scene); let world = temple; const fx = new FX(scene), game = new Game(scene, camera, world, fx, sun, ui);

/** Coins, the daily gift and challenges, and what coins buy. */
const daily = new Daily(save, store, { say(t) { $('tip').textContent = t; tipT = show($('tip'), 'on', 4500, tipT); }, chime: () => audio.play('good'), clink: () => audio.play('paid'), changed: () => { game.gain = daily.strength; } }); game.gain = daily.strength;
const paid = o => { const { n, full } = daily.earn(o), p = $('e-coins'); if (n) setTimeout(() => { if (state === 'end') audio.play('paid'); }, 1050); p.hidden = !n && !full; p.textContent = (n ? `${n} coins earned, ${save.coins.toLocaleString('en')} in all` : '') + (full ? `${n ? '. ' : ''}No more coins today from old missions and waves. New missions still pay.` : ''); };
let state = 'menu', again = null, back = 'menu', lockedAt = 0;
function screen(name) { state = name; for (const s of document.querySelectorAll('.sheet')) s.hidden = s.id !== name; document.body.dataset.state = name; if (name === 'pause') { const l = !!game.mission?.lesson; $('b-leave2').hidden = !l; $('b-map').hidden = l; $('z-powers').textContent = game.mission ? '' : powers(game.run).join(', '); } input.active = name === 'play'; input.clear(); if (name !== 'play' && document.pointerLockElement) document.exitPointerLock(); if (name === 'menu' || name === 'map') daily.marks(); if (name === 'menu') { $('b-start').textContent = total() ? 'Continue' : 'Begin the story'; $('m-best').textContent = save.best ? `Best score ${save.best.toLocaleString('en')}` + (save.wave ? `, ${save.wave} waves` : '') + (total() ? `, ${total()} stars` : '') : ''; } const f = document.querySelector(`#${name} .main:not([hidden])`); if (f && !phone) f.focus(); }
const total = () => Object.values(save.stars).flat().reduce((a, b) => a + b, 0), open_ = i => i === 0 || !!save.stars[i - 1]?.[0];
let place = 'temple', busy = false;
/** Go to a place at an hour of the day. The first visit builds it, behind a short card. */
async function travel(name, hour) {
  if (name !== place || world.group.visible === false) { world = await enter(name, scene, renderer, temple); place = name; game.world = world; frameStill(here.box); applySettings(); } const m = setMood(hour, { scene, sun, hemi, sky: temple }); world.water?.material.uniforms?.sky?.value.set(m.fog).lerp(new THREE.Color(m.sky), 0.4); world.mist?.value.set(m.fog); world.tone?.(m); stale = true; sharpen(); audio.scene(name, hour);
}
let cards = 0; const loading = $('loading'), card = async (text, work) => { if (busy) return; busy = true; loading.textContent = text; loading.classList.add('on'); await new Promise(r => setTimeout(r, 60)); try { await work(); } catch (e) { console.error(e); game.world = world = temple; await travel('temple', 'day'); game.reset('title'); screen('menu'); } finally { busy = false; last = performance.now(); const mine = ++cards; for (let i = 0; i < 5; i++) await new Promise(requestAnimationFrame); if (mine === cards && !busy) loading.classList.remove('on'); } }; // the first pictures of a new place are slow to come: let them pass behind the card
function grab() { lockedAt = performance.now(); if (!input.touch) { try { renderer.domElement.requestPointerLock?.()?.catch?.(() => {}); } catch { /* drag to look instead */ } } }
function clean() { audio.unlock(); ui.boss(null); ui.goal(null); ui.bar(null); ui.mash(false); ui.scene(false); $('tip').classList.remove('on'); $('banner').classList.remove('on'); }
async function play(i, { quick } = {}) {
  clean(); const d = MISSIONS[i]; await card(d.title, async () => { await loadOx(); await travel(d.place, d.mood); game.perk = perks(total()); game.learned = learned(save.stars); game.reset('mission', new Mission(i)); await renderer.compileAsync(scene, camera); warm(); screen('play'); if (quick) game.mission.begin(game); else game.playCut(d.shots); }); if (state === 'play') grab();
}
/** Training. Offered by itself the first time, and from the menu whenever wanted. */
async function train() { clean(); await card('Tutorial', async () => { await travel('temple', 'day'); game.perk = perks(total()); game.learned = {}; game.reset('mission', new Lesson()); await renderer.compileAsync(scene, camera); warm(); screen('play'); game.mission.begin(game); }); if (state === 'play') grab(); }
function trained() {
  save.tut = 1; store(); $('e-title').textContent = 'You are ready'; $('e-text').textContent = 'You can play the tutorial again from the main menu.'; $('e-stars').innerHTML = ''; for (const id of ['e-gift', 'e-list', 'b-map2', 'e-coins']) $(id).hidden = true;
  $('b-next').hidden = false; $('b-next').textContent = total() ? 'Mountain map' : 'Begin the story'; $('b-next').onclick = async () => { await home(); map(); }; $('b-again').textContent = 'Tutorial again'; $('b-again').classList.remove('main'); again = () => train(); screen('end');
}
const leave = async () => { if (busy) return; save.tut = 1; store(); await home(); map(); };
async function endless() { clean(); await card('The courtyard', async () => { await travel('temple', 'day'); game.learned = learned(save.stars); game.reset('endless'); await renderer.compileAsync(scene, camera); warm(); screen('play'); }); grab(); }
async function home() { store(); audio.suspend(false); clean(); if (place !== 'temple') await card('Back to the mountain', async () => { await travel('temple', 'day'); game.reset('title'); }); else { await travel('temple', 'day'); game.reset('title'); } }
/** The mountain, with every mission on its road. */
let chosen = 0, shown = 0;
function map(pick, page) {
  const n = total(); chosen = pick ?? Math.max(0, MISSIONS.findIndex((m, i) => open_(i) && !save.stars[i]?.[0])); if (!open_(chosen)) chosen = 0;
  drawMap($('road'), MISSIONS, { stars: save.stars, open: open_, chosen, pick: i => map(i), page: page ??= pageOf(chosen) }); shown = page; for (const [id, k] of [['b-south', page - 1], ['b-north', page + 1]]) { const q = PAGES[k], b = $(id); b.hidden = !q; if (q) { b.querySelector('b').textContent = `${q.at + 1} to ${q.at + q.spots.length}`; b.querySelector('span').textContent = q.name; } } const d = MISSIONS[chosen], got = save.stars[chosen] || [0, 0, 0], next = GIFTS.find(g => g.n > n);
  $('p-title').textContent = d.title; $('p-num').textContent = `${CHAPTERS[d.chapter]}, mission ${chosen + 1}`; $('p-tale').textContent = d.tale; $('p-stars').innerHTML = ''; ['Complete the mission', 'Finish with half your health or more', d.star].forEach((t, i) => { const li = document.createElement('li'); li.textContent = t; if (got[i]) li.className = 'got'; $('p-stars').append(li); });
  { const q = SECRETS[chosen], e = $('p-secret'), l = LEARNED.find(l => l.i === chosen), f = ui.found(chosen); e.replaceChildren(); const add = (tag, t) => { const o = document.createElement(tag); o.textContent = t; e.append(o); }; if (l) add('b', `${got[0] ? 'Learned here' : 'Win to learn'}: ${l.name}`), add('span', l.text); if (q) { add('b', `Secrets ${ones(f)} of ${q.length}`); q.forEach((s, j) => { if (s.say && f & (1 << j)) add('q', s.say); }); } e.hidden = !e.childNodes.length; }
  $('p-total').textContent = `${n} of ${MISSIONS.length * 3} stars`; $('p-next').textContent = next ? `${next.name} at ${next.n}: ${next.text.toLowerCase()}` : 'Every gift is yours'; if (state !== 'map') screen('map');
}
function pause(why) { if (state === 'play' && !game.ended) { if (why === 'lock' && performance.now() - lockedAt < 400) return; screen('pause'); audio.suspend(true); } else if (state === 'pause' && why !== 'lock') resume(); }
function resume() { audio.suspend(false); screen('play'); lockedAt = performance.now(); if (!input.touch) { try { renderer.domElement.requestPointerLock?.()?.catch?.(() => {}); } catch { /* same as above */ } } }
bindInput(renderer.domElement, pause); document.addEventListener('visibilitychange', () => { if (document.hidden) { store(); pause(); audio.suspend(true); return; } if (!(state === 'pause' || ((state === 'settings' || state === 'layout') && back === 'pause'))) audio.suspend(false); if (state === 'menu') daily.marks(); else if (state === 'today') daily.today(); });
addEventListener('keydown', e => { if (e.code === 'KeyT' && !e.repeat && state === 'play' && document.body.classList.contains('lesson')) leave(); if (state === 'pick' && !e.repeat) document.querySelector(`#k-list [data-key="${e.key}"]`)?.click(); }); let from = 'menu'; $('b-today').onclick = () => { audio.unlock(); daily.today(); screen('today'); }; for (const b of document.querySelectorAll('[data-ups]')) b.onclick = () => { audio.unlock(); from = state; daily.upgrades(); screen('upgrades'); }; $('t-back').onclick = () => screen('menu'); $('u-back').onclick = () => screen(from);
for (const [id, by, other] of [['b-north', 1, 'b-south'], ['b-south', -1, 'b-north']]) $(id).onclick = () => { map(chosen, shown + by); $($(id).hidden ? other : id).focus({ preventScroll: true }); }; $('b-start').onclick = () => { audio.unlock(); if (save.tut || total()) map(); else train(); }; $('b-train').onclick = train; $('b-leave').onclick = $('b-leave2').onclick = leave; $('b-endless').onclick = endless; $('b-resume').onclick = resume; $('b-pause').onclick = () => pause(); $('b-again').onclick = () => again?.(); $('b-go').onclick = () => play(chosen); $('b-back').onclick = () => screen('menu'); $('b-skip').onclick = () => game.endCut();
$('b-restart').onclick = () => { audio.suspend(false); if (game.mission?.lesson) train(); else if (game.mission) play(game.mission.i, { quick: true }); else endless(); };
for (const id of ['b-map', 'b-map2']) $(id).onclick = async () => { const m = game.mission; await home(); map(m && save.stars[m.i]?.[0] && m.i < MISSIONS.length - 1 && !save.stars[m.i + 1]?.[0] ? m.i + 1 : m?.i); };
for (const b of document.querySelectorAll('[data-home]')) b.onclick = async () => { await home(); screen('menu'); };
for (const b of document.querySelectorAll('[data-settings]')) b.onclick = () => { back = state; screen('settings'); }; $('s-back').onclick = () => { store(); screen(back); };
const pad = bindPad(save, store); $('b-layout').onclick = () => screen('layout'); $('l-done').onclick = () => { pad.save(); screen('settings'); };
/** The phone's own back button: one step back from wherever this is. False from the main menu, where the app itself steps aside. */
window.lastBellBack = () => {
  if (busy || state === 'pick' || $('loading').classList.contains('on')) return true; const go = { play: 'b-pause', pause: 'b-resume', settings: 's-back', layout: 'l-done', map: 'b-back', today: 't-back', upgrades: 'u-back' }[state];
  if (go) $(go).click(); else if (state === 'end') (game.mission && !game.mission.lesson ? $('b-map2') : document.querySelector('#end [data-home]')).click(); else return false; return true;
};
function applySettings() { game.hard = save.hard; buzz.on = !!save.buzz; buzz.power = save.buzz === 2 ? 0.45 : 1; for (const b of document.querySelectorAll('[data-b]')) b.classList.toggle('sel', +b.dataset.b === save.buzz); for (const b of document.querySelectorAll('[data-h]')) b.classList.toggle('sel', +b.dataset.h === save.hard); audio.vol.sfx = save.sfx; audio.vol.music = save.music; audio.setVolumes(); input.sens = save.sens; const size = [1024, 2048, 2048][save.q], big = [2048, 4096, 4096][save.q]; for (const l of [world.leaves, world.leaves2]) if (l) { l.main = [0.72, 0.85, 1][save.q]; l.shade = [0.12, 0.2, 0.4][save.q]; } for (const [l, n] of [[sun, size], [still, big]]) if (l.shadow.mapSize.x !== n || !l.shadow.map) { l.shadow.mapSize.set(n, n); l.shadow.map?.dispose(); l.shadow.map = null; stale = true; } for (const b of document.querySelectorAll('[data-q]')) b.classList.toggle('sel', +b.dataset.q === save.q); resize(); }
$('r-buzz').hidden = !can(); audio.tap.fn = (name, o) => { if (state !== 'menu' && state !== 'map') felt(name, o); }; // behind the menu the title scene goes on, but not in the hand
addEventListener('click', e => { const b = e.target.closest?.('button'); if (b && !b.disabled && !b.dataset.act) { audio.play('tick'); tap('tick'); } }, true); for (const b of document.querySelectorAll('[data-b]')) b.onclick = () => { save.buzz = +b.dataset.b; applySettings(); tap('parry'); };
for (const k of ['sfx', 'music', 'sens']) { $('s-' + k).value = save[k]; $('s-' + k).oninput = e => { save[k] = +e.target.value; applySettings(); }; } for (const b of document.querySelectorAll('[data-h]')) b.onclick = () => { save.hard = +b.dataset.h; applySettings(); }; for (const b of document.querySelectorAll('[data-q]')) b.onclick = () => { save.q = +b.dataset.q; applySettings(); sharpen(); };
let scaleQ = 1, stale = true;
/** How sharp each place is drawn, learned while playing: smooth motion comes before fine dots. A place that ran without a hitch is tried one step sharper on the next visit. */
const START = { temple: 1, river: 0.78, village: 0.75, forest: 0.75, cave: 0.75, snow: 0.75, desert: 0.75, harbour: 0.75, market: 0.7, forge: 0.75, sky: 0.75 }, LOW = 0.62, spot = () => here.name + save.q;
function sharpen() { const k = (save.sharp ||= {})[spot()]; scaleQ = k ? k.s : phone ? START[here.name] ?? 0.8 : 1; if (k && k.n > 12 && k.l < 0.012 && scaleQ < (k.top ?? 1)) scaleQ = Math.min(k.top ?? 1, scaleQ * 1.1); save.sharp[spot()] = { s: scaleQ, l: 0, n: 0, top: k?.top ?? 1 }; probe = null; settled = false; seen = -90; late = 0; resize(); }
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt((phone ? [0.55e6, 0.95e6, 1.9e6] : [1.0e6, 2.3e6, 3.7e6])[save.q] / (w * h))) * scaleQ); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 68 : 55; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); applySettings();

// ---------- loop ----------
let last = 0, held = false, even = 1 / 60, probe = null, settled = false, seen = 0, late = 0; renderer.shadowMap.autoUpdate = false;
/** A small arrow over whatever the mission wants next, held at the edge when it is out of view. */
const at = new THREE.Vector3(); function mark() { const m = state === 'play' && game.mission?.mark(game), e = $('mark'); if (!m) { e.style.opacity = 0; return; } at.set(...m); const d = at.distanceTo(game.pl.p); at.y += 1.0; at.project(camera); const back = at.z > 1; let x = back ? -at.x : at.x, y = back ? -1 : at.y; const k = Math.max(Math.abs(x) / 0.88, Math.abs(y) / 0.72, back ? Math.abs(x) / 0.88 : 0), out = k > 1 || back; if (out) { const q = Math.max(k, 0.001); x /= q; y /= q; } e.style.opacity = d < 3 && !out ? 0 : 1; e.style.transform = `translate(${(x * 0.5 + 0.5) * innerWidth}px,${(0.5 - y * 0.5) * innerHeight}px)`; e.firstElementChild.style.transform = `rotate(${out ? Math.atan2(x * innerWidth, y * innerHeight) : Math.PI}rad)`; e.lastElementChild.textContent = Math.round(d) + ' m'; }
function frame(now) {
  requestAnimationFrame(frame); if (held) { last = now; return; } const raw = Math.max(0.001, (now - last) / 1000); /* a frame that began before the loading ended would run time backwards */ const slip = raw > even * 1.5 || raw < even * 0.6, dt0 = Math.min(0.05, raw); even = Math.max(1 / 125, even + (dt0 - even) * (slip ? 0.06 : 0.25)); const dt = slip ? dt0 : even; if (stale) { stale = false; bake(); } // even steps look smoother than jittery true ones, but a picture that came late must make up its whole step, or the motion limps
  last = now; if (state === 'pause' || state === 'pick' || ((state === 'settings' || state === 'layout') && back === 'pause')) { renderer.render(scene, camera); return; }
  if (busy) return; if (game.cut && ['attack', 'jump', 'dodge', 'kick'].some(k => input.take(k)) && game.cut.i + game.cut.t > 0.4) game.endCut(); game.update(dt); mark(); renderer.shadowMap.needsUpdate = true; lost(); renderer.render(scene, camera);
  if (state === 'play' && raw < 0.2) pace(raw > 0.022);
}
/** Every four seconds, once a place has settled in: if too many pictures came late, draw fewer dots. If that does not help, the limit lies elsewhere (battery saver), so go back. */
function pace(slow) {
  seen++; if (slow && seen > 0) late++; if (seen < 240) return; const f = late / seen, k = save.sharp?.[spot()]; seen = late = 0; if (k) { k.l = (k.l * k.n + f) / (k.n + 1); k.n++; if (k.n % 6 === 0) store(); } if (settled) return;
  if (f < 0.08) { probe = null; return; } if (probe && f > probe.f * 0.9 && ++probe.n >= 3) { scaleQ = probe.s; settled = true; } else { if (scaleQ <= LOW) return; probe ||= { f, s: scaleQ, n: 0 }; if (k) k.top = scaleQ * 0.95; scaleQ = Math.max(LOW, scaleQ * 0.9); }
  if (k) { k.s = scaleQ; if (settled) k.top = 1; k.l = k.n = 0; store(); } resize();
}
game.update(0.016); renderer.compile(scene, camera); for (const f of game.foes) f.rig.root.visible = false;
screen('menu'); loading.classList.remove('on'); requestAnimationFrame(frame);
if (import.meta.env.DEV) import('./debug.js').then(d => { window.__motion = () => d.motion(window.__lb); window.__strip = (...a) => d.strip(window.__lb, ...a); window.__sheet = (...a) => d.sheet(window.__lb, ...a); window.__quest = (i, o) => d.quest(window.__lb, i, o); window.__view = shots => d.sheet(window.__lb, shots, 3, 400, 280); window.__moves = (...a) => d.moves(window.__lb, ...a); import('./film.js').then(f => { window.__lb.guard = () => f.ready(0); }); import('./fighter.js').then(F => { window.__cast = (l, ...a) => d.cast(window.__lb, l, F, F.Rig, ...a); window.__poses = (l, ...a) => d.poses(window.__lb, l, F, ...a); window.__faces = (l, ...a) => d.faces(window.__lb, l, F, ...a); window.__clips = (l, ...a) => d.clips(window.__lb, l, F, ...a); }); });
if (import.meta.env.DEV) window.__lb = { audio, daily, ui, hold(v) { held = v; }, game, input, start(mode) { clean(); game.reset(mode); screen('play'); }, play, train, map, travel, MISSIONS, sky: c => temple.moveSky(c), get world() { return world; }, screen, renderer, scene, camera, save, step(sec, dt = 1 / 60) { for (let t = 0; t < sec; t += dt) game.update(dt); } };
