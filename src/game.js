// Combat, enemies, bosses and camera. What must be done in each mission lives in missions.js.
import * as THREE from 'three';
import { Rig, dress, M, D, N, CLIP, play as clip, gait, pace, stepLength, track, mix, nudge } from './fighter.js';
import { TOP, BELL, LOG } from './world.js';
import { tap } from './buzz.js';
import { Fires } from './fire.js';
import { Walls } from './walls.js';
import { Tracks } from './tracks.js';
import { here, ground, confine, camHits, lensHits, solids } from './places.js';
import { clamp, lerp } from './art.js';
import { input } from './input.js';
import { play, setIntensity, veil } from './audio.js';
import { film, ready, wheel } from './film.js';
import { master, guarded, MASTERLY } from './master.js';
import { Gear, arrowMesh } from './gear.js';
import { plain, offer } from './powers.js';
import { finisher, watch, tend, frame } from './finish.js';
import { within, lift, heave, forget, carried, haul } from './carry.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), turn = (a, b, k) => a + wrap(b - a) * Math.min(1, k), G = {};
const SLOPE = Math.atan(0.5);

const MOVES = { // at = game seconds to frames of the recording; hit = moment of contact, next = when the following move may start
  s1: { film: 'right', hit: 0.165, next: 0.3, end: 0.5, range: 2.5, arc: 2.6, dmg: 11, kb: 2.6, sfx: 'swing' },
  s2: { film: 'left', hit: 0.165, next: 0.29, end: 0.48, range: 2.5, arc: 2.6, dmg: 11, kb: 2.6, side: 1, sfx: 'swing' },
  s2b: { film: 'rise', hit: 0.165, next: 0.29, end: 0.48, range: 2.5, arc: 2.6, dmg: 11, kb: 2.6, side: 1, sfx: 'swing' },
  s3: { clip: 'thrust', at: [[0, 8], [0.2, 17], [0.3, 20.5], [0.44, 24], [0.7, 34]], hit: 0.19, next: 0.36, end: 0.55, range: 3.1, arc: 1.0, dmg: 15, kb: 5, sfx: 'swing' },
  s4: { film: 'smash', hit: 0.285, next: 0.5, end: 0.66, range: 2.8, arc: 2.2, dmg: 24, kb: 6, up: 5, fling: true, sfx: 'sweep', hitSfx: 'heavy', slam: true },
  kick: { clip: 'kick', at: [[0, 9], [0.17, 17.5], [0.26, 20.5], [0.4, 28], [0.6, 38]], hit: 0.17, next: 0.36, end: 0.48, range: 2.0, arc: 1.7, dmg: 9, kb: 11.5, up: 5.2, fling: true, sfx: 'sweep', hitSfx: 'kick' },
  spin: { clip: 'spinkick', at: [[0, 8], [0.24, 22], [0.32, 25], [0.5, 34], [0.7, 42]], hit: 0.27, next: 0.44, end: 0.58, range: 2.1, arc: 3.2, dmg: 11, kb: 11.5, up: 5.2, fling: true, sfx: 'sweep', hitSfx: 'kick' },
  // the moves of the reference film; poses live in film.js
  sweep: { film: 'sweep', hit: 0.23, next: 0.46, end: 0.6, range: 2.75, arc: 3.7, dmg: 13, kb: 2.4, up: 4.9, fling: true, trip: true, sfx: 'sweep', cry: 'kiai' },
  lift: { film: 'lift', hit: 0.21, next: 0.44, end: 0.6, range: 2.8, arc: 1.7, dmg: 20, kb: 12.5, up: 5.6, fling: true, sfx: 'sweep', cry: 'kiaiBig', hitSfx: 'heavy' },
  crown: { film: 'crown', hit: 0.42, next: 0.66, end: 0.84, range: 3.0, arc: 5.4, dmg: 26, kb: 8.5, up: 4.6, fling: true, turn: [0.08, 0.41], sfx: 'twirl', cry: 'kiaiBig', cryAt: 0.27, hitSfx: 'heavy', big: true },
  pole: { film: 'pole', hit: 0.19, next: 0.44, end: 0.58, range: 2.35, arc: 1.5, dmg: 14, kb: 12.5, up: 4.8, fling: true, kick: true, sfx: 'swing', cry: 'kiai', hitSfx: 'kick' },
  spear: { film: 'spear', hit: 0.13, next: 0.36, end: 0.5, range: 3.3, arc: 1.3, dmg: 18, kb: 8, up: 4.2, fling: true, sfx: 'swing', cry: 'kiai' },
  backjab: { film: 'backjab', hit: 0.12, next: 0.3, end: 0.46, range: 2.6, arc: 1.5, dmg: 13, kb: 6, back: true, sfx: 'swing', cry: 'kiai' },
  stamp: { film: 'stamp', hit: 0.14, next: 0.34, end: 0.48, range: 2.2, arc: 2.4, dmg: 16, kb: 1, sfx: 'swing', cry: 'kiai', hitSfx: 'heavy' },
  shove: { film: 'shove', hit: 0.13, next: 0.34, end: 0.46, range: 2.1, arc: 2.2, dmg: 7, kb: 10.5, up: 3.4, fling: true, kick: true, sfx: 'cloth', cry: 'kiai', hitSfx: 'kick' },
  butt: { film: 'butt', hit: 0.12, next: 0.4, end: 0.55, range: 3.2, arc: 1.6, dmg: 26, kb: 4, up: 4.6, fling: true, sfx: 'swing', cry: 'kiaiBig', hitSfx: 'heavy' },
};
const BLOWS = { swipe: [[0, 3], [0.46, 16], [0.55, 25], [0.7, 30], [0.95, 42]], hook: [[0, 2], [0.46, 13], [0.55, 19], [0.7, 24], [0.95, 33]] }; // wind-up, contact, recovery
const pA = new Float32Array(N), travel = (name, f) => { const z = CLIP[name].z, n = z.length - 1, i = clamp(Math.floor(f), 0, n), j = Math.min(i + 1, n); return z[i] + (z[j] - z[i]) * clamp(f - i, 0, 1); };
const KIND = {
  walker: { hp: 34, speed: 1.75, dmg: 9 }, leaper: { hp: 24, speed: 3.1, dmg: 8 }, brute: { hp: 80, speed: 1.4, dmg: 16, scale: 1.18 }, boss: { hp: 680, speed: 2.1, dmg: 14, scale: 1.42 },
  butcher: { hp: 500, speed: 1.9, dmg: 12, scale: 1.34 }, ninja: { hp: 420, speed: 3.6, dmg: 8, scale: 1.02 }, shade: { hp: 1, speed: 3.4, dmg: 6, scale: 1 },
  shield: { hp: 44, speed: 1.55, dmg: 10, scale: 1.06 }, archer: { hp: 26, speed: 1.9, dmg: 9 }, bomber: { hp: 20, speed: 2.3, dmg: 20, scale: 1.02 },
  thief: { hp: 60, speed: 3, dmg: 0, scale: 0.98 }, ferry: { hp: 720, speed: 2.0, dmg: 14, scale: 1.36 }, elder: { hp: 560, speed: 1.9, dmg: 15, scale: 1.32 }, younger: { hp: 430, speed: 3.0, dmg: 9, scale: 1.12 }, master: { hp: 1150, speed: 3, dmg: 10, scale: 1 },
  sand: { hp: 900, speed: 2.1, dmg: 14, scale: 1.42 }, admiral: { hp: 900, speed: 2.0, dmg: 15, scale: 1.36 }, puppeteer: { hp: 620, speed: 3.4, dmg: 9, scale: 1.05 }, smith: { hp: 1250, speed: 1.9, dmg: 16, scale: 1.46 }, echo: { hp: 1500, speed: 3.1, dmg: 11, scale: 1 },
};
const PARRY = [0.3, 0.24, 0.2], NEWCOMER = { shield: 1, archer: 1, bomber: 1 }, LIMP = { stun: 1, hurt: 1, fly: 1, down: 1, rise: 1, wall: 1, dead: 1 }; // seconds in which a block turns the blow back
const LEAN = new Float32Array(N), AT = new THREE.Vector3(), LOOSE = new THREE.Vector3(), UPRIGHT = { cave: 1, snow: 1, desert: 1, forge: 1 };
const NAMES = { boss: 'The Hollow Abbot', butcher: 'The Butcher', ninja: 'The Masked One', ferry: 'The Drowned Ferryman', elder: 'The Elder Brother', master: 'The First Monk', sand: 'The King Under the Sand', admiral: 'The Drowned Admiral', puppeteer: 'The Puppet Master', smith: 'The Bell Smith', echo: 'The Last Note' }, HIDDEN = { perch: 1, smoke: 1, dig: 1, under: 1, sink: 1 }, BODY = { boss: 'boss', butcher: 'butcher', ferry: 'butcher', elder: 'butcher', younger: 'butcher', master: 'monk', sand: 'boss', admiral: 'butcher', smith: 'butcher', echo: 'monk' }, LEAD = { boss: 1, butcher: 1, ninja: 1, ferry: 1, elder: 1, younger: 1, master: 1, sand: 1, admiral: 1, puppeteer: 1, smith: 1, echo: 1 }, BRUTAL = { ferry: 1, elder: 1, younger: 1 }, PLAIN = { hp: 100, dmg: 1, dive: false, echo: false, chi: 1, mend: 0, staff: 0 };
/** What a leading figure can do besides strike: run blindly at you, vanish in smoke, go under and come up, fight as the monk does. */
const RAMS = { butcher: 1, admiral: 1, smith: 1 }, SMOKE = { ninja: 1, puppeteer: 1 }, DIVES = { ferry: 1, sand: 1 }, ADEPT = { master: 1, echo: 1 };

class Foe {
  constructor(seed, body = 'dead', boss = false) { this.rig = new Rig(body, seed); this.p = V(); this.v = V(); this.boss = boss; this.alive = false; this.rig.root.visible = false; this.gear = body === 'dead' ? new Gear(this.rig) : null; }
  spawn(kind, x, y, z, yaw) {
    const k = KIND[kind]; Object.assign(this, { kind, hp: k.hp, max: k.hp, speed: k.speed * rnd(0.88, 1.14), dmg: k.dmg, scale: k.scale || rnd(0.94, 1.04), alive: true, used: true, yaw, phase: rnd(0, 1), cool: rnd(0.4, 1.4), flash: 0, warn: 0, angle: 0, slope: 0, stunT: 0, flip: Math.random() < 0.5, prone: Math.random() < 0.4, blow: 'swipe', gate: false, gets: 1, grabCool: rnd(3, 9), orbit: rnd(-1, 1), summoned: false, bowl: false, aim: null, mad: 0, lit: false, lying: false, wall: null, ash: 0, burn: 0, route: null, vanish: rnd(3, 5), sneaky: false, second: false, hid: false, run: false, follow: null, raid: false, in: false, pickT: 0, safe: 0, took: 0, spin: 0, tuck: 0, away: 1, missed: false, chain: null, ended: false, shield: kind === 'shield' ? 4 : 0, fuse: 0, back: 0, sees: false, seeT: 0 });
    this.p.set(x, y, z); this.v.set(0, 0, 0); this.rig.root.visible = true; this.rig.ash(0); this.rig.root.scale.setScalar(this.scale); this.go('walk');
  }
  go(s, blend = 0.12) { this.state = s; this.t = 0; this.did = false; this.rig.blend(blend); }
}

export class Game {
  constructor(scene, camera, world, fx, light, ui) {
    Object.assign(this, { scene, camera, world, fx, light, ui }); this.rig = new Rig('monk'); scene.add(this.rig.root);
    this.tracks = new Tracks(scene); this.blaze = new Fires(24, 0); this.blaze.group.visible = false; scene.add(this.blaze.group); this.moves = MOVES; this.foes = []; for (let i = 0; i < 13; i++) { const f = new Foe(i); scene.add(f.rig.root); this.foes.push(f); } this.cast = {}; this.boss = null; this.perk = PLAIN; this.learned = {}; this.gain = { hp: 0, dmg: 1, chi: 1, block: 0, thrown: 1 }; this.hard = 1; this.knives = []; this.bring('boss');
    this.pl = { p: V(0, 0, 3), v: V(), yaw: Math.PI }; this.cam = { yaw: Math.PI, pitch: 0.2, dist: 5, pos: V(0, 2, 8), look: V(0, 1.3, 0), shake: 0, idle: 9 }; this.mode = 'title'; this.time = 0; this.slow = 0; this.stop = 0; this.reset('title');
  }
  /** Make sure a leading figure exists; bodies are only built when a mission first needs them. */
  bring(kind) { if (!this.cast[kind]) { const f = this.cast[kind] = new Foe(kind === 'shade2' ? 11 : 9, BODY[kind] || 'ninja', !!LEAD[kind]); dress(f.rig, kind); this.scene.add(f.rig.root); this.foes.push(f); f.star = true; } return this.cast[kind]; }
  reset(mode, mission = null) {
    forget(this); this.cam.gaze = null; if (this.cracks) this.cracks.visible = false; this.hinted = 9; this.run = plain(); this.choosing = false; this.chose = 0; this.fin = this.shot = this.reach = null; this.finished = 0; this.mission?.leave(this); this.mode = mode; this.mission = mission; this.boss = null; this.bounds = null; this.cut = null; this.sneak = false; this.grabs = mode === 'endless'; this.tokens = 2; for (const k of this.knives) this.scene.remove(k.mesh); this.knives = []; this.gone = false; this.why = null; if (this.world.props) this.world.props.host = this; this.world.reset(); this.tracks.clear(); if (mode !== 'title') this.walls(); this.fx.white = here.name === 'snow'; for (const f of this.foes) { f.alive = f.used = false; f.wall = null; f.ash = 0; f.rig.ash(0); f.rig.root.visible = false; }
    const max = (mode === 'mission' ? this.perk.hp : 100) + this.gain.hp; Object.assign(this.pl, { max, hp: max, chi: 0, state: mode === 'title' ? 'calm' : 'move', t: 0, combo: 0, comboT: 0, inv: 0, buffer: null, bufferT: 0, chain: 0, chainT: 0, phase: 0, air: false, spin: 0, roll: 0, mash: 0, kickCool: 0, guardCool: 0, riposte: 0, turned: false, foot: 0, speed: 0, saved: false, toss: false, burden: 1, stomp: false, quakeT: 0, veilT: 0, hid: false }); this.pl.v.set(0, 0, 0);
    this.pl.p.set(0, 0, 3); this.pl.yaw = this.cam.yaw = Math.PI; this.cam.pitch = 0.17; Object.assign(this, { score: 0, kills: 0, best: 0, ringouts: 0, time: 0, slow: 0, stop: 0, queue: [], wave: -1, wait: 1.2, ended: false, taken: 0 }); if (mission) mission.place(this); this.pl.p.y = ground(this.pl.p.x, this.pl.p.z, G).y;
    this.rig.root.visible = true; this.rig.setStaff(mode === 'mission' ? this.perk.staff : 0); this.rig.set(clip('guard', 0), 1); this.cam.look.copy(this.pl.p); this.cam.look.y += 1.4; this.cam.focus = 0; setIntensity(0);
    if (mode === 'title') { this.pl.p.set(0, 0, -4); this.pl.yaw = 0.35; } this.ui.hud(this);
  }
  /** Sound with a place: left or right of the camera, quieter with distance. */
  say(name, at, o = {}) { const dx = at.x - this.pl.p.x, dz = at.z - this.pl.p.z, d = Math.hypot(dx, dz), side = -(dx * Math.cos(this.cam.yaw) - dz * Math.sin(this.cam.yaw)); play(name, { ...o, pan: clamp(side / (d + 4), -0.75, 0.75), far: d, gain: (o.gain ?? 1) / (1 + Math.max(0, d - 3) * 0.12), rate: (o.rate || 1) * (at.scale > 1.1 && !at.boss ? 0.84 : 1) }); }
  /** What he has learned: from the stars in the story, from his choices in the endless waves. */
  get strong() { return this.mode === 'mission' ? this.perk : this.run; }
  get chiRate() { return this.strong.chi * this.gain.chi; }
  get alive() { let n = 0; for (const f of this.foes) if (f.alive) n++; return n; }

  // ---------- flow ----------
  flow(dt) {
    if (this.mode === 'title' || this.ended) return; this.time += dt; if (this.time > this.hinted && this.alive > 1 && !this.mission?.lesson) { this.hinted = this.time + 9; for (const k of ['quake', 'veil', 'toll']) if (this.learned[k] && this.ui.meet(k)) break; }
    if (this.queue.length) { this.queueT -= dt; if (this.queueT <= 0 && this.alive < 10) { if (this.spawn(this.queue[0])) this.queue.shift(); this.queueT = 0.38; } }
    if (this.mission) return this.mission.step(this, dt);
    if (this.queue.length || this.alive > 0 || this.fin || this.choosing) return; this.wait -= dt; if (this.wait > 0) return;
    if (this.wave % 2 === 1 && this.chose !== this.wave) { this.chose = this.wave; const three = offer(this.run); if (three.length) { this.choosing = true; this.ui.choose(this, three); return; } }
    this.nextWave();
  }
  get clear() { return !this.queue.length && this.alive === 0 && !this.fin; }
  nextWave() { // endless
    this.wait = 1.1; this.wave++; const n = this.wave + 1; this.ui.count('wave', n); this.ui.banner('Wave ' + n, n === 1 ? 'Last as long as you can' : ''); if (n > 1) this.heal(12); const top = this.pl.p.y > 5, a = top ? 'rail' : 'wall', b = top ? 'up' : 'gate'; this.world.gateTarget = 1; this.tokens = 2 + Math.min(2, Math.floor(this.wave / 3)); const S = Math.floor(n / 3), B = n < 4 ? 0 : 1 + Math.floor((n - 4) / 4), A = n < 5 ? 0 : 1 + Math.floor((n - 5) / 4); this.send([[b, 'shield', S], [a, 'bomber', B], [b, 'archer', A], [a, 'walker', Math.max(2, 2 + Math.floor(n * 0.8) - S)], [b, 'walker', Math.max(0, Math.floor(n * 0.7) - A - B)], [a, 'leaper', Math.floor(n / 2)], [b, 'brute', Math.floor(n / 3)]], n > 4 ? 2 : 1);
  }
  /** A new party of the dead, with a groan to announce them. o is copied onto each. */
  send(w, heat = 1, o) { this.load(w, o); setIntensity(heat); play('groan', { pan: -0.4, far: 6 }); play('groan', { delay: 1.1, pan: 0.5, far: 8, gain: 0.8 }); }
  load(w, o) { this.queue.push(...w.flatMap(([where, kind, n]) => Array.from({ length: n }, () => ({ where, kind, o })))); this.queue.sort(() => Math.random() - 0.5); this.queueT = 0.1; }
  spawn({ where, kind, o }) {
    const f = this.cast[kind] || this.foes.find(e => !e.used && !e.star) || this.foes.filter(e => !e.alive && !e.star && e.state === 'dead' && e.ash > 0.6).sort((a, b) => b.ash - a.ash)[0]; if (!f) return false;
    const P = this.pl.p, { from, to } = here.spot(where, P); f.spawn(kind, ...from, Math.atan2(P.x - from[0], P.z - from[2])); f.gate = where === 'gate'; if (o) Object.assign(f, o);
    if (this.mode === 'endless') { const e = 1 + Math.max(0, this.wave - 5) * 0.07; f.hp *= e; f.max *= e; f.dmg *= 1 + this.wave * 0.07; } // his powers grow, so do they
    else if (this.mission) { const n = this.mission.i, i = n < 24 ? 0 : 14.6 + (n - 23) * 0.12, e = f.boss ? [0.8, 1, 1.2][this.hard] : (1 + i * 0.035) * [0.9, 1, 1.15][this.hard]; f.hp *= e; f.max *= e; if (!f.boss) { f.dmg *= 1 + i * 0.06; f.speed *= 1 + i * 0.018; } } // the road grows harder as he grows stronger
    if (to && here.name === 'river') this.fx.splash(from[0], here.waterY, from[2]); if (to) { f.to = to; f.go('perch', 0.01); f.yaw = Math.atan2(to[0] - from[0], to[1] - from[2]); } else if (where === 'earth') { f.go('dig', 0.01); f.p.y -= 1.6; this.say('stone', f.p, { gain: 0.5, rate: 0.7 }); }
    if (f.boss) this.meet(f); if (NEWCOMER[kind]) this.ui.meet(kind); return true;
  }
  /** Put a foe exactly here. */
  put(kind, x, z, yaw = 0, o = {}) { const f = this.cast[kind] || this.foes.find(e => !e.used && !e.star); if (!f) return null; f.spawn(kind, x, ground(x, z, G).y, z, yaw); Object.assign(f, o); if (NEWCOMER[kind]) this.ui.meet(kind); return f; }
  meet(f) { this.boss = f; play('roar'); this.ui.boss(NAMES[f.kind]); this.cam.focus = 1.8; }
  /** Near his end the world grows dull and he hears his own heart, faster the less is left. The world dulls for a moment too when time slows. */
  pulse(real) {
    const P = this.pl, live = this.mode !== 'title' && !this.ended && !this.cut, low = live && P.hp > 0 ? clamp(1 - P.hp / P.max / 0.3, 0, 1) : 0; veil(Math.max(low ? 0.3 + low * 0.35 : 0, live && this.slow > 0 ? 0.75 : 0));
    if (!low) { this.beat = 0; return; } if ((this.beat = (this.beat || 0) - real) <= 0) { this.beat = 1.15 - low * 0.5; play('heart', { gain: 0.6 + low * 0.5 }); }
  }
  heal(n) { this.pl.hp = Math.min(this.pl.max, this.pl.hp + n); this.ui.hud(this); }
  win() { if (this.ended) return; this.ended = true; setIntensity(0); this.pl.state = 'calm'; this.pl.air = false; this.rig.blend(0.5); play('gong'); this.ui.boss(null); this.ui.mash(false); this.queue = []; for (const f of this.foes) if (f.alive && f.state !== 'sleep' && f.state !== 'patrol') this.kill(f, f.p.x - this.pl.p.x, f.p.z - this.pl.p.z, 3); const m = this.mission; setTimeout(() => { if (this.mission === m) this.ui.end(this, true); }, 2600); }
  /** Lost without falling: too late, or what he guarded is gone. */
  fail(why) { if (this.ended) return; this.ended = true; this.why = why; setIntensity(0); this.pl.state = 'calm'; this.rig.blend(0.5); play('fallen', { duck: 0.7 }); this.ui.mash(false); const m = this.mission; setTimeout(() => { if (this.mission === m) this.ui.end(this, false); }, 1700); }
  lose() { if (this.ended) return; if (this.strong.breath && !this.pl.saved) { const P = this.pl; P.saved = true; P.hp = P.max * 0.4; P.inv = 2; if (P.by) this.free(false); this.act('burst', 0.1); this.ui.pop('Second breath'); play('chi'); this.blast(P.p, 3.6, 10, 8); this.ui.hud(this); return; } this.ended = true; this.why = null; const P = this.pl, m = this.mission; P.state = 'dead'; P.t = 0; P.drop = this.rig.p.slice(47, 53); this.rig.blend(0.16); setIntensity(0); this.slow = 1; play('kick'); play('fallen', { duck: 0.7 }); setTimeout(() => { if (this.mission === m) this.ui.end(this, false); }, 1900); }
  /** Down between the planks. */
  drop() { this.lose(); this.why = 'The gorge keeps what it takes.'; this.gone = true; this.rig.root.visible = false; this.slow = 0; }

  // ---------- hits ----------
  shake(a) { if (a > 0.1 && a !== 0.12) tap(6 + a * 75, 0.3 + a); this.cam.shake = Math.max(this.cam.shake, a); }
  strike(f, dmg, dx, dz, kb, o = {}) {
    if (!f.alive || HIDDEN[f.state] || f.state === 'dive') return false; if (this.mission?.strike?.(this, f, o) === false) return false; if (ADEPT[f.kind] && guarded(this, f, o)) return true; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d; const P = this.pl, down = f.state === 'down' || f.state === 'rise';
    if (f.shield > 0 && o.arm && !LIMP[f.state] && Math.sin(f.yaw) * dx + Math.cos(f.yaw) * dz < -0.3) { this.shielded(f, dx, dz, dmg, o); return true; }
    dmg *= this.strong.dmg * this.gain.dmg; if (this.strong.fire && o.fling && !f.boss && !(f.burn > 0) && Math.random() < 0.4) { f.burn = 4; f.sear = 0; } if (f.lit) dmg *= 1.8; if (!o.ally) f.mad = 5; if (f.boss) dmg *= f.stunT > 0 ? 2 : f.kind === 'butcher' ? 0.4 : 0.55; else if (down || f.stunT > 0) dmg *= 1.6; if (!f.boss) f.stunT = 0; f.hp -= dmg; f.flash = 1; f.warn = 0;
    this.fx.hit(f.p.x - dx * 0.25, f.p.y + (down ? 0.35 : 1.2 * f.scale), f.p.z - dz * 0.25, o.fling ? 1.6 : 1); if (o.sfx !== null) this.say(o.sfx || 'hit', f.p, { rate: 1 + Math.min(P.combo, 24) * 0.008 }); if (f.boss) { if (Math.random() < 0.3) this.say('snarl', f.p, { delay: 0.06 }); } else if (f.hp > 0 && Math.random() < 0.35) this.say('gasp', { ...f.p, scale: f.scale }, { delay: 0.05 });
    if (!o.ally) { P.combo++; P.comboT = 2.6; this.best = Math.max(this.best, P.combo); this.ui.count('combo', P.combo); } if (!o.noChi) P.chi = Math.min(100, P.chi + 4 * this.chiRate); this.score += 10 + P.combo;
    if (f.hp <= 0 && this.mission?.fell?.(this, f)) { f.hp = 1; return true; } if (f.hp <= 0) { this.kill(f, dx, dz, Math.max(kb, 4.6), o); return true; }
    if (f.boss) { if (f.stunT <= 0 && f.state === 'walk') f.v.set(dx * 1.5, 0, dz * 1.5); return true; }
    if (P.state === 'held' && P.by === f) this.free(false);
    const heavy = f.kind === 'brute' && !o.big;
    if (o.fling && !heavy) { this.launch(f, dx * kb, o.up || 4, dz * kb, !o.trip); if (o.trip) f.trip = 1; } else if (f.state === 'fly') { f.v.x += dx * 2; f.v.z += dz * 2; f.v.y = Math.max(f.v.y, 2.5); }
    else if (down) f.t = Math.min(f.t, 0.5); else { f.wall = null; f.v.set(dx * kb * (heavy ? 0.5 : 1), 0, dz * kb * (heavy ? 0.5 : 1)); f.yaw = Math.atan2(-dx, -dz); f.side = o.side || 0; f.go('hurt', 0.09); }
    return true;
  }
  /** A blow on the shield: staffs wear it down slowly, a foot tears it away at once. */
  shielded(f, dx, dz, dmg, o) {
    const x = f.p.x - dx * 0.5, z = f.p.z - dz * 0.5; f.mad = 5; f.v.set(dx * 2.2, 0, dz * 2.2); this.say('wood', f.p); this.fx.hit(x, f.p.y + 1.15, z, 0.6); this.fx.chips(AT.set(x, f.p.y + 1.15, z), LOOSE.set(-dx, 0, -dz), 6);
    if (o.arm !== 'staff') { if (o.arm === 'kick') this.say('kick', f.p); this.bare(f, dx, dz); } else if ((f.shield -= dmg >= 20 ? 2 : 1) <= 0) this.bare(f, dx, dz); else this.ui.pop('Blocked');
  }
  /** The shield is gone, and for a moment so is his balance. */
  bare(f, dx, dz) { f.shield = 0; f.stunT = 1.5; f.warn = 0; f.v.set(dx * 4, 0, dz * 4); f.go('stun', 0.08); this.fx.wood(f.p.x, f.p.y + 0.3, f.p.z); play('wood', { rate: 0.85 }); this.score += 40; this.ui.pop('Shield down'); this.shake(0.2); }
  /** Turned aside in the very moment it lands: he reels, and the answer waits in the staff. */
  parry(f) {
    const P = this.pl, a = Math.atan2(f.p.x - P.p.x, f.p.z - P.p.z), dx = Math.sin(a), dz = Math.cos(a); P.yaw = a; P.inv = 0.5; P.riposte = 1.1; P.turned = true; P.chi = Math.min(100, P.chi + 15 * this.chiRate); this.score += 60; this.slow = 0.4; this.stop = 0.07; this.shake(0.2); play('parry'); play('hit'); this.fx.hit(P.p.x + dx * 0.6, P.p.y + 1.3, P.p.z + dz * 0.6, 1.5); this.fx.ring(P.p.x, P.p.y + 1, P.p.z, 1.5, 0.3, '#ffe2a0'); this.ui.pop('Parried'); this.ui.hud(this); this.ui.parried?.();
    f.warn = 0; if (ADEPT[f.kind]) { if (f.state === 'mstrike') { f.spin = 0; f.missed = false; f.stunT = 1.4; f.go('mopen', 0.15); } } else if (f.boss) { f.second = false; f.cool = 1.3; f.v.set(dx * 4, 0, dz * 4); f.go('walk', 0.2); }
    else if (f.state === 'pounce') this.launch(f, dx * 6, 3.6, dz * 6, true); else if (f.shield > 0) this.bare(f, dx, dz); else { f.stunT = 1.7; f.v.set(dx * 3.4, 0, dz * 3.4); f.go('stun', 0.07); } if (this.strong.ring) { this.fx.ring(P.p.x, P.p.y, P.p.z, 3.6, 0.4, '#ffd58a'); play('slam'); for (const e of this.foes) if (e !== f && e.alive && Math.abs(e.p.y - P.p.y) < 2) { const x = e.p.x - P.p.x, z = e.p.z - P.p.z; if (Math.hypot(x, z) < 3.4) this.strike(e, 14, x, z, 7, { fling: true, up: 4.4 }); } } this.mission?.parried?.(this, f);
  }
  /** Black powder. It asks nobody whose side they are on. */
  boom(f) {
    const p = f.p.clone(), P = this.pl; f.fuse = 0; if (f.alive) this.kill(f, 0, 0, 0, { boom: true }); f.used = false; f.wall = null; f.burn = 0; f.state = 'gone'; f.rig.root.visible = false;
    this.say('heavy', p, { gain: 1.5, rate: 0.7 }); this.say('slam', p, { rate: 0.75, gain: 1.3 }); this.say('clay', p); this.shake(p.distanceTo(P.p) < 9 ? 0.6 : 0.3); this.fx.one(p.x, p.y + 0.8, p.z, 0, 0, 0, 3.6, 0.13, '#fff0c0', { grow: 1.5, al: 1 }); for (let i = 0; i < 34; i++) { const a = rnd(0, 6.28), v = rnd(1.5, 6.5); this.fx.one(p.x, p.y + rnd(0.3, 1), p.z, Math.cos(a) * v, rnd(0.5, 5), Math.sin(a) * v, rnd(0.5, 1.1), rnd(0.25, 0.55), ['#ff6a16', '#ff9a2c', '#ffd977'][i % 3], { drag: 3.5, grow: 1.8, al: 0.95 }); } for (let i = 0; i < 12; i++) this.fx.one(p.x + rnd(-0.6, 0.6), p.y + rnd(0.4, 1.4), p.z + rnd(-0.6, 0.6), rnd(-1, 1), rnd(0.6, 2), rnd(-1, 1), rnd(0.9, 1.6), rnd(0.9, 1.6), '#3a3533', { grow: 2.4, drag: 1.4, al: 0.6 });
    this.mission?.burst?.(this, p); this.blast(p, 2.8, 40, 8.5, { noChi: true, sfx: null }); if (Math.abs(P.p.y - p.y) < 1.8 && Math.hypot(P.p.x - p.x, P.p.z - p.z) < 2.3) this.hurt(f.dmg, p, { kb: 8 });
  }
  /** Can an arrow get from him to the player? */
  sight(f) { const T = this.pl.p, d = Math.hypot(T.x - f.p.x, T.z - f.p.z), n = Math.ceil(d / 0.4); for (let i = 2; i < n - 1; i++) { const k = i / n; if (camHits(lerp(f.p.x, T.x, k), lerp(f.p.y, T.y, k) + 1.3, lerp(f.p.z, T.z, k))) return false; } return !this.bounds || (f.p.z > this.bounds[0] + 0.4 && f.p.z < this.bounds[1] - 0.4); } // and never from where the player may not follow
  launch(f, vx, vy, vz, bowl) { f.soft = f.wall = null; f.v.set(vx, vy, vz); f.yaw = Math.atan2(-vx, -vz); f.bowl = bowl; f.spinV = rnd(-1, 1) * 0.7; f.p.y += 0.05; f.air = clamp(vy / 9.5, 0.34, 1.1); f.roll = 0; f.trip = 0; f.flip = Math.random() < 0.5; f.prone = Math.random() < 0.4; f.go('fly', 0.12); }
  kill(f, dx, dz, kb, o = {}) {
    if (!f.alive) return; f.alive = false; f.hp = 0; if (!f.boss && Math.random() < 0.7) this.say('die', { ...f.p, scale: f.scale }, { delay: 0.04 }); this.kills++; tap('kill'); this.ui.count('kill'); if (this.strong.leech && this.pl.hp > 0) this.heal(this.strong.leech); if (o.gone) this.ui.count('gone'); const P = this.pl; this.score += Math.round(100 * (1 + P.combo * 0.05)); P.chi = Math.min(100, P.chi + 7 * this.chiRate); if (P.by === f) this.free(false); this.mission?.killed?.(this, f, o);
    if (f.kind === 'shade') { this.puff(f.p); f.rig.root.visible = false; f.used = false; f.state = 'gone'; this.ui.hud(this); return; }
    if (o.boom) { this.ui.hud(this); return; }
    if (o.gone) { f.rig.root.visible = false; f.used = false; f.state = 'gone'; this.ringouts++; this.score += 150; } else { this.launch(f, dx * kb, o.up || 2.9, dz * kb, !o.trip); if (o.trip) f.trip = 1; this.stop = Math.max(this.stop, 0.06); }
    if (f.boss) { this.launch(f, dx * 7.5, 7.4, dz * 7.5, false); this.slow = 2.2; if (f.p.distanceTo(P.p) < 7) watch(this, f, 4.6, 1.8); this.shake(0.8); play('roar'); for (const e of this.foes) if (e.alive) { const a = Math.atan2(e.p.x - f.p.x, e.p.z - f.p.z); this.kill(e, Math.sin(a), Math.cos(a), 5); } this.queue = []; }
    else if (!this.queue.length && this.alive === 0 && !this.ended) this.slow = 0.75; this.ui.hud(this);
  }
  hurt(dmg, from, o = {}) {
    const P = this.pl; if (P.state === 'guard' && !this.ended) {
      if (P.t < PARRY[this.hard] + this.gain.block && (o.by || o.shot)) { if (o.by) this.parry(o.by); else this.sendBack(o.shot); return false; }
      const soft = dmg * [0.6, 1, 1.4][this.hard] * 0.3; if (P.inv <= 0 && P.hp > soft) { P.hp -= soft; this.taken += soft; P.inv = 0.3; const a = Math.atan2(P.p.x - from.x, P.p.z - from.z); P.v.x = Math.sin(a) * 3.5; P.v.z = Math.cos(a) * 3.5; play('clack', { rate: 0.85 }); tap('guard'); this.shake(0.15); this.fx.hit(P.p.x - Math.sin(a) * 0.5, P.p.y + 1.2, P.p.z - Math.cos(a) * 0.5, 0.6); this.ui.hud(this); return true; } // late, but the staff takes most of it
    }
    if (P.inv > 0 || this.ended || P.state === 'chi') { if (P.state === 'dodge' && !P.perfect && P.t < 0.32) { P.perfect = true; this.slow = 0.45; P.chi = Math.min(100, P.chi + 12); this.ui.pop('Perfect dodge'); tap('dodge'); play('sweep', { rate: 0.6, gain: 0.7 }); this.ui.count('dodge'); } return false; }
    if (o.by) this.ui.hurtBy?.(); dmg *= [0.6, 1, 1.4][this.hard]; P.hp -= dmg; this.taken += dmg; P.inv = 0.75; P.combo = 0; this.ui.hit(); this.shake(0.35); this.stop = 0.05; play('hurt'); if (P.by) this.free(false);
    const a = Math.atan2(P.p.x - from.x, P.p.z - from.z), k = o.kb || 4; P.v.x = Math.sin(a) * k; P.v.z = Math.cos(a) * k; P.yaw = turn(P.yaw, a + Math.PI, P.hp <= 0 ? 1 : 0.5); P.flip = Math.random() < 0.5; if (P.hp <= 0) { P.hp = 0; this.lose(); if (this.ended) P.hp = 0; } else this.act('hurt', 0.09); this.ui.hud(this); return true;
  }
  free(burst) { const P = this.pl, f = P.by; P.by = null; this.ui.mash(false); if (P.state === 'held') this.act('move'); if (f?.alive && f.state === 'hold') { f.go('walk'); f.cool = 2; f.grabCool = 11; } if (burst) { P.inv = 0.95; P.yaw0_ = P.yaw; P.prey = f; this.act('twist', 0.06); play('kiai'); play('cloth'); if (f?.alive) { f.v.set(0, 0, 0); f.go('hurt', 0.08); f.t = -0.42; this.say('gasp', f.p, { delay: 0.1 }); } } }
  blast(p, R, dmg, kb, o = {}) { this.world.props?.blast(p, R); this.fx.ring(p.x, p.y, p.z, R * 1.15); this.fx.dust(p.x, p.y, p.z, 10, 1.1); for (const f of this.foes) { if (!f.alive || Math.abs(f.p.y - p.y) > 2) continue; const dx = f.p.x - p.x, dz = f.p.z - p.z; if (Math.hypot(dx, dz) < R + 0.3) this.strike(f, dmg, dx, dz, kb, { fling: true, up: 4.5, ...o }); } }
  /** One footfall, on whatever is underfoot. */
  step(gain) { const P = this.pl; P.left = !P.left; ground(P.p.x, P.p.z, G); play(G.wood || G.kind === 'rope' ? 'stepWood' : here.name === 'temple' || here.stone ? 'stepStone' : 'stepDirt', { gain: this.sneak ? gain * 0.5 : gain, pan: P.left ? -0.06 : 0.06 }); }
  breakDummy(d) { d.mesh.visible = false; d.solid.off = true; this.fx.wood(d.solid.x, 0.2, d.solid.z); play('wood'); this.shake(0.25); }

  // ---------- player ----------
  act(s, blend = 0.09) { this.pl.state = s; this.pl.t = 0; this.pl.did = false; this.rig.blend(blend); }
  target(range, ax, az) { let best = null, bs = 1e9; const P = this.pl; for (const f of this.foes) { if (!f.alive || HIDDEN[f.state]) continue; const dx = f.p.x - P.p.x, dz = f.p.z - P.p.z, d = Math.hypot(dx, dz); if (d > range || Math.abs(f.p.y - P.p.y) > 2.4) continue; const s = d - (d > 0.01 ? (dx * ax + dz * az) / d : 0) * 2.2 + (f.state === 'down' ? 1.6 : 0) - (f.stunT > 0 && P.riposte > 0 ? 3 : 0); if (s < bs) { bs = s; best = f; } } return best; }
  attack(name, mx, mz) {
    const P = this.pl, m = MOVES[name], dirIn = Math.hypot(mx, mz) > 0.3, ax = dirIn ? mx : Math.sin(P.yaw), az = dirIn ? mz : Math.cos(P.yaw), kick = m.up === 5.2 || m.kick, f = m.back ? null : this.target(kick ? 3.4 : 4.4, ax, az); let sp = dirIn ? 2.5 : 1.2;
    if (f) { const dx = f.p.x - P.p.x, dz = f.p.z - P.p.z, d = Math.hypot(dx, dz); P.yaw = Math.atan2(dx, dz); sp = clamp((d - (kick ? 1.15 : m.film === 'stamp' ? 0.75 : 1.5) * (f.boss ? 1.25 : 1)) / m.hit, -2, 15); }
    else if (m.back) sp = -1.5;
    else if (dirIn) P.yaw = Math.atan2(mx, mz); else { const l = this.logGap(); if (l) P.yaw = Math.atan2(l.x - P.p.x, l.z - P.p.z); }
    P.move = m; P.v.x = Math.sin(P.yaw) * sp; P.v.z = Math.cos(P.yaw) * sp; this.act(kick ? 'kick' : 'attack', m.film ? 0.085 : 0.15); play(m.sfx); P.spin = 0; P.cried = false; P.rolled = 0; if (kick) P.lastKick = 0.9; P.cry = m.cry || (name === 's3' || name === 's4' || name === 'kick' || name === 'spin' ? (Math.random() < 0.7 ? 'kiai' : null) : Math.random() < 0.2 ? 'kiai' : null);
  }
  /** Which move fits what is in front of him, as he chooses in the film. */
  choose(want, mx, mz) {
    const P = this.pl, dirIn = Math.hypot(mx, mz) > 0.3, ax = dirIn ? mx : Math.sin(P.yaw), az = dirIn ? mz : Math.cos(P.yaw), f = this.target(4.2, ax, az), d = f ? Math.hypot(f.p.x - P.p.x, f.p.z - P.p.z) : 9, n = this.crowd(2.7);
    if (want === 'kick') return n > 1 ? 'spin' : P.lastKick > 0 && d < 3 ? 'pole' : 'kick'; // always the leg: round through a crowd, and a second kick hangs on the staff
    if (P.riposte > 0 && f) { P.riposte = 0; return 'butt'; }
    if (f && (f.state === 'pounce' || (f.state === 'perch' && f.did)) && d < 3.6) return 'spear';
    if (P.rolled > 0) { P.chain = 2; return 'sweep'; }
    if (f && f.state === 'down' && d < 2 && n < 2) return 'stamp';
    if (!dirIn && (!f || ((f.p.x - P.p.x) * ax + (f.p.z - P.p.z) * az) / d < -0.55) && this.behind(2.2)) return 'backjab';
    if (P.chain === 4) return n >= 3 ? 'crown' : this.logGap() ? 's4' : Math.random() < 0.6 ? 'lift' : 's4';
    if (P.chain === 3 && n >= 3) return 'sweep'; return P.chain === 2 && Math.random() < 0.5 ? 's2b' : 's' + P.chain;
  }
  behind(R) { const P = this.pl; return this.foes.some(f => f.alive && !HIDDEN[f.state] && f.state !== 'sleep' && f.state !== 'down' && f.state !== 'fly' && Math.hypot(f.p.x - P.p.x, f.p.z - P.p.z) < R && (f.p.x - P.p.x) * Math.sin(P.yaw) + (f.p.z - P.p.z) * Math.cos(P.yaw) < -0.4 && Math.abs(f.p.y - P.p.y) < 1.5); }
  crowd(R) { let n = 0; for (const f of this.foes) if (f.alive && Math.hypot(f.p.x - this.pl.p.x, f.p.z - this.pl.p.z) < R) n++; return n; }
  logGap() { const P = this.pl.p; if (P.y < 5) return null; const z = clamp(P.z, LOG.z - 1.3, LOG.z + 1.3); return Math.hypot(P.x, P.z - z) < 2.4 ? { x: 0, z } : null; }
  contact(m) {
    const P = this.pl, b = m.back ? -1 : 1, fx = Math.sin(P.yaw) * b, fz = Math.cos(P.yaw) * b; let n = 0;
    for (const f of this.foes) { if (!f.alive || Math.abs(f.p.y - P.p.y) > 1.9) continue; const dx = f.p.x - P.p.x, dz = f.p.z - P.p.z, d = Math.hypot(dx, dz); if (d > m.range + (f.boss ? 0.5 : 0)) continue; if (d > 0.5 && Math.acos(clamp((dx * fx + dz * fz) / d, -1, 1)) > m.arc / 2) continue; const k = m.up === 5.2 || m.kick || m.film === 'lift' ? 0.85 : 0.5; if (m.film === 'stamp' && f.state !== 'down' && n) continue; if (this.strike(f, m.dmg, dx / (d || 1) * (1 - k) + fx * k, dz / (d || 1) * (1 - k) + fz * k, m.kb, { fling: m.fling, up: m.up, side: m.side, sfx: m.hitSfx, trip: m.trip, big: m.big, arm: m.up === 5.2 || m.kick ? 'kick' : 'staff' })) n++; }
    for (const d of this.world.dummies) { if (d.solid.off || P.p.y > 2) continue; const dx = d.solid.x - P.p.x, dz = d.solid.z - P.p.z, q = Math.hypot(dx, dz); if (q < m.range - 0.4 && (dx * fx + dz * fz) / q > 0.4) { d.wob = 1; play('hit'); this.fx.hit(d.solid.x - dx / q * 0.3, 1.3, d.solid.z - dz / q * 0.3); if ((d.hp -= m.dmg / 24) <= 0) this.breakDummy(d); } }
    if (this.world.props?.struck(P.p, fx, fz, m)) { this.stop = Math.max(this.stop, 0.03); this.shake(0.1); }
    const l = this.logGap(); if (l && ((l.x - P.p.x) * fx + (l.z - P.p.z) * fz > 0.2 || Math.hypot(P.p.x, l.z - P.p.z) < 1)) { const s = P.p.z < LOG.z ? -1 : 1; this.world.swingV = s * (s < 0 ? 2.15 : 2.35); play('wood'); play('slam'); this.shake(0.3); this.fx.hit(l.x, TOP + 1.3, l.z, 1.4); n++; }
    for (const k of this.knives) if (!k.done && !k.back && Math.hypot(k.p.x - P.p.x, k.p.z - P.p.z) < m.range) { k.v.set(fx * 12, 3, fz * 12); k.done = true; n++; play('wood'); this.fx.hit(k.p.x, k.p.y, k.p.z); }
    n += this.mission?.contact?.(this, m, fx, fz) || 0; if (this.strong.echo && P.chain === 4 && !m.kick && m.up !== 5.2 && !m.back) this.echo(fx, fz);
    if (m.slam) { const x = P.p.x + fx * 1.7, z = P.p.z + fz * 1.7; this.fx.ring(x, ground(x, z, G).y, z, 2.3, 0.4); this.fx.dust(x, G.y, z, 9); play('slam'); this.shake(0.28); }
    if (n) { tap(n >= 3 || P.combo % 10 === 0 ? 'many' : m.fling ? 'fling' : 'hit'); if (P.combo >= 10 && Math.floor(P.combo / 10) !== Math.floor((P.combo - n) / 10)) play('star', { rate: Math.min(1.5, 0.9 + P.combo / 100), gain: 0.5 }); if (m.fling) play('punch', { gain: 0.6, rate: 1.15 }); this.stop = Math.max(this.stop, m.fling ? 0.055 : 0.03); this.shake(m.fling ? 0.24 : 0.1); if (n >= 3) this.ui.pop(n + ' at once'); this.ui.hud(this); }
  }
  /** What the Butcher knew: come down with the whole body, and let the ground carry it. */
  quake() {
    const P = this.pl, p = P.p; P.quakeT = 5; this.blast(p, 5.4, 30, 8, { big: true }); this.fx.ring(p.x, p.y, p.z, 3, 0.35, '#ffd0a0'); play('slam', { rate: 0.8 }); play('stone'); play('heavy', { rate: 0.75 }); this.shake(0.75); this.stop = 0.09; tap('many'); ground(p.x, p.z, G);
    for (let i = 0; i < 30; i++) { const a = rnd(0, 6.28), r = rnd(0.4, 3.6); this.fx.one(p.x + Math.cos(a) * r, p.y + 0.1, p.z + Math.sin(a) * r, Math.cos(a) * rnd(0.5, 2), rnd(2, 6.5), Math.sin(a) * rnd(0.5, 2), rnd(0.07, 0.22), rnd(0.6, 1.1), i % 2 ? '#7a6248' : '#9a917e', { kind: 2, grav: 15, drag: 0.5, al: 1, spin: 12 }); } if (G.kind === 'stone' && !G.wood) this.crack(p.x, p.y, p.z);
  }
  crack(x, y, z) {
    if (!this.cracks) { const c = document.createElement('canvas'); c.width = c.height = 256; const q = c.getContext('2d'); q.strokeStyle = '#120c08'; q.lineCap = 'round'; const run = (x, y, a, w, n) => { for (let i = 0; i < n && w > 0.4; i++) { const l = rnd(9, 19), X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; q.lineWidth = w; q.beginPath(); q.moveTo(x, y); q.lineTo(X, Y); q.stroke(); if (Math.random() < 0.35) run(X, Y, a + rnd(0.5, 1) * (Math.random() < 0.5 ? -1 : 1), w * 0.6, 3); x = X; y = Y; a += rnd(-0.45, 0.45); w *= 0.82; } }; for (let i = 0; i < 9; i++) run(128, 128, i / 9 * 6.28 + rnd(-0.2, 0.2), 8, 8); const t = new THREE.CanvasTexture(c); this.cracks = new THREE.Mesh(new THREE.PlaneGeometry(7, 7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); this.cracks.renderOrder = 1; this.scene.add(this.cracks); }
    this.cracks.position.set(x, y + 0.035, z); this.cracks.rotation.y = rnd(0, 6.28); this.cracks.visible = true; this.cracks.t = 6;
  }
  /** What the Masked One knew: be gone, and be behind him. */
  step2(f) {
    const P = this.pl; P.veilT = 7; P.prey = f; P.hid = true; P.roll = 0; P.inv = 0.75; P.v.set(0, 0, 0); this.puff(P.p, 7); this.act('veil', 0.01); play('cloth', { rate: 1.3 }); play('sweep', { rate: 0.6, gain: 0.6 }); this.slow = 0.12;
  }
  /** Out of the smoke. Where there is no floor behind him, beside him will do. */
  appear() {
    const P = this.pl, f = P.prey; P.hid = false; P.prey = null; this.rig.root.visible = true; if (f?.alive && !HIDDEN[f.state]) for (const o of [Math.PI, 2.3, -2.3, 1.6, -1.6]) { const a = f.yaw + o, q = { x: f.p.x + Math.sin(a) * 1.45, y: f.p.y, z: f.p.z + Math.cos(a) * 1.45 }; confine(q, f.p.z, 0.4); if (this.bounds) q.z = clamp(q.z, ...this.bounds); ground(q.x, q.z, G); if (G.kind === 'abyss' || G.kind === 'water' || G.kind === 'bush' || Math.abs(G.y - f.p.y) > 1 || Math.hypot(q.x - f.p.x, q.z - f.p.z) < 0.8) continue; P.p.set(q.x, G.y, q.z); P.yaw = Math.atan2(f.p.x - q.x, f.p.z - q.z); f.warn = 0; break; }
    this.puff(P.p, 4); P.riposte = 0; P.chain = 2; P.chainT = 1; this.attack('spear', Math.sin(P.yaw), Math.cos(P.yaw)); P.move = { ...MOVES.spear, dmg: 44, big: true, hitSfx: 'heavy' }; P.cry = 'kiaiBig'; P.inv = 0.5; this.slow = 0.3; this.ui.pop('From behind');
  }
  /** What the Abbot knew: the last turn of the great blow rings, and whoever hears it falls. */
  toll() {
    const P = this.pl.p; play('gong'); this.shake(0.55); this.fx.ring(P.x, P.y + 0.1, P.z, 11, 0.9, '#ffe2a0'); this.fx.ring(P.x, P.y + 1.3, P.z, 8.5, 0.7, '#ffe2a0');
    for (const f of this.foes) { if (!f.alive || HIDDEN[f.state] || Math.abs(f.p.y - P.y) > 3) continue; const dx = f.p.x - P.x, dz = f.p.z - P.z; if (Math.hypot(dx, dz) > 10) continue; if (f.boss) { this.strike(f, 10, dx, dz, 3, { noChi: true, sfx: null }); if (f.alive && !ADEPT[f.kind] && f.state !== 'kneel' && f.state !== 'dive') { f.stunT = Math.max(f.stunT, 1.3); f.warn = 0; } } else this.strike(f, 12, dx, dz, 5, { fling: true, up: 4, sfx: null, noChi: true, big: true }); }
  }
  /** The fourth blow runs on through the ground. */
  echo(fx, fz) { const P = this.pl.p; play('slam'); this.shake(0.3); for (let i = 1; i <= 4; i++) { const x = P.x + fx * i * 1.7, z = P.z + fz * i * 1.7, y = ground(x, z, G).y; if (Math.abs(y - P.y) > 2) break; this.fx.ring(x, y, z, 1.2, 0.3 + i * 0.07, '#ffd58a'); this.fx.dust(x, y, z, 5, 0.9); } for (const f of this.foes) { if (!f.alive || Math.abs(f.p.y - P.y) > 2) continue; const dx = f.p.x - P.x, dz = f.p.z - P.z, a = dx * fx + dz * fz; if (a > 2.4 && a < 7.6 && Math.abs(dx * fz - dz * fx) < 1.1) this.strike(f, 16, fx, fz, 6, { fling: true, up: 4.4 }); } }
  puff(p, n = 16) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), v = rnd(0.4, 1.8); this.fx.one(p.x + Math.cos(a) * 0.2, p.y + rnd(0.1, 1.7), p.z + Math.sin(a) * 0.2, Math.cos(a) * v, rnd(0.2, 0.9), Math.sin(a) * v, rnd(0.7, 1.2), rnd(0.6, 1.1), i % 3 ? '#4a4652' : '#6e6a78', { grow: 2, drag: 2.5, al: 0.9 }); } this.say('cloth', p, { gain: 1.6, rate: 0.8 }); }
  player(dt) {
    if (this.gone) return; if (this.pl.hid && this.pl.state !== 'veil') { this.pl.hid = false; this.rig.root.visible = true; } if (this.cracks?.visible && !((this.cracks.material.opacity = Math.min(0.85, (this.cracks.t -= dt) * 0.4)) > 0)) this.cracks.visible = false;
    const P = this.pl, c = this.cam, sy = Math.sin(c.yaw), cy = Math.cos(c.yaw), play_ = this.mode !== 'title' && !this.ended && !this.cut; let mx = 0, mz = 0; P.t += dt; P.inv -= dt; P.kickCool -= dt; P.chainT -= dt; P.guardCool -= dt; P.riposte -= dt; P.quakeT -= dt; P.veilT -= dt; P.bufferT -= dt; P.lastKick -= dt; P.rolled -= dt;
    if (P.comboT > 0 && (P.comboT -= dt) <= 0) { P.combo = 0; this.ui.hud(this); }
    if (play_) { mx = sy * input.y - cy * input.x; mz = cy * input.y + sy * input.x; for (const k of ['attack', 'kick', 'jump', 'dodge', 'chi', 'guard']) if (input.take(k)) { P.buffer = k; P.bufferT = 0.3; if (P.state === 'held' || P.state === 'lock') { P.mash++; tap('mash'); } } }
    const mag = Math.min(1, Math.hypot(mx, mz)) * (this.sneak ? 0.36 : 1), want = P.bufferT > 0 ? P.buffer : null, used = () => { P.buffer = null; P.bufferT = 0; }, g = ground(P.p.x, P.p.z, G).y, m = P.move;
    const free = P.state === 'move' || (P.state === 'attack' && P.t > m.next) || (P.state === 'kick' && P.t > m.next) || (P.state === 'burst' && P.t > 0.3) || (P.state === 'guard' && P.turned) || (P.state === 'slam' && P.t > 0.35);
    if (P.load && play_ && !this.fin && (want === 'attack' || want === 'kick' || want === 'guard') && (P.state === 'move' || P.state === 'air')) { used(); heave(this, mx, mz); }
    else if (want === 'guard' && play_ && this.reach && P.state === 'move') { used(); lift(this, this.reach); }
    else if (want === 'guard' && play_ && !this.fin && this.learned.veil && P.state === 'dodge' && P.veilT <= 0 && this.target(9, Math.sin(P.yaw), Math.cos(P.yaw))) { used(); this.step2(this.target(9, Math.sin(P.yaw), Math.cos(P.yaw))); }
    else if (want === 'kick' && play_ && !this.fin && this.learned.quake && P.air && P.state === 'air') { used(); if (P.quakeT > 0) this.ui.pop('Not yet'); else { P.stomp = true; P.v.set(P.v.x * 0.3, -17, P.v.z * 0.3); this.act('dive', 0.1); play('sweep', { rate: 0.8 }); play('kiaiBig'); } }
    else if (want && play_ && !this.fin) {
      if (want === 'dodge' && !P.air && (free || (P.state === 'attack' && P.t < 0.08) || (P.state === 'attack' && P.did))) { used(); if (mag > 0.2) P.yaw = Math.atan2(mx, mz); P.v.x = Math.sin(P.yaw) * 9.5; P.v.z = Math.cos(P.yaw) * 9.5; P.inv = 0.42; P.perfect = false; this.act('dodge', 0.12); play('dodge'); P.rolled = 0.72; P.spin = 0; this.fx.dust(P.p.x, P.p.y, P.p.z, 5, 0.7); }
      else if (want === 'guard' && P.guardCool <= 0 && !P.air && (free || (P.state === 'attack' && P.t < 0.08) || (P.state === 'attack' && P.did))) {
        used(); let b = null, q = 4; for (const f of this.foes) if (f.alive && f.warn + (f.state === 'claw' || f.state === 'pounce' ? 1 : 0) > 0) { const d = f.p.distanceTo(P.p); if (d < q) { q = d; b = f; } } b ||= this.target(4, Math.sin(P.yaw), Math.cos(P.yaw)); if (b) P.yaw = Math.atan2(b.p.x - P.p.x, b.p.z - P.p.z); P.turned = false; P.guardCool = 0.62; P.spin = 0; this.act('guard', 0.05); play('swing', { gain: 0.5, rate: 1.3 }); }
      else if (P.air && P.state === 'air' && want === 'attack') { used(); P.v.y = -15; const f = this.target(4, Math.sin(P.yaw), Math.cos(P.yaw)); if (f) { P.v.x = (f.p.x - P.p.x) * 3; P.v.z = (f.p.z - P.p.z) * 3; P.yaw = Math.atan2(P.v.x, P.v.z); } this.act('dive', 0.12); play('sweep'); play('kiaiBig'); }
      else if (free && !P.air && want !== 'guard') {
        if (this.mission && want !== 'chi') this.mission.noise?.(this, want); if ((want === 'attack' || (want === 'kick' && P.kickCool <= 0)) && finisher(this, want, mx, mz, MOVES)) used(); else if (want === 'attack') { used(); P.chain = P.chainT > 0 ? P.chain % 4 + 1 : 1; this.attack(this.choose('attack', mx, mz), mx, mz); P.chainT = 0.95; }
        else if (want === 'kick' && P.kickCool <= 0) { used(); this.attack(this.choose('kick', mx, mz), mx, mz); P.kickCool = 0.5; }
        else if (want === 'jump') { used(); P.air = true; P.v.y = this.strong.dive ? 9 : 7.6; this.act('air', 0.1); play('jump'); }
        else if (want === 'chi') { used(); if (P.chi >= 100) { P.chi = 0; P.pulse = 0; if (this.strong.mend) this.heal(this.strong.mend); this.act('chi', 0.1); play('chi'); this.ui.count('chi'); this.slow = 0.25; this.ui.hud(this); } else this.ui.pop('Chi not ready'); }
      }
    }
    let pose = null, trail = false; const guard = () => ready(this.clock); const fr = k => { const e = Math.exp(-k * dt); P.v.x *= e; P.v.z *= e; };
    { let near = 99; for (const f of this.foes) if (f.alive && f.state !== 'sleep' && f.state !== 'patrol') near = Math.min(near, f.p.distanceTo(P.p)); const ready = near < (P.ready ? 10 : 8.5); if (ready !== P.ready) { P.ready = ready; if (P.speed < 0.35 && P.state === 'move') this.rig.blend(0.42); } }
    if (P.state === 'move') {
      // with nobody near he sets off walking, breaks into a jog, and works up to a run
      P.go = mag > 0.05 ? (P.go || 0) + dt : Math.max(0, (P.go || 0) - dt * 4); if (P.go > 2) P.go = 2; const u = P.ready ? 1 : clamp((P.go - 0.35) / 1.25, 0, 1), was = P.speed || 0, sp = Math.min(5.4 * mag, lerp(1.8, 5.4, u * u * (3 - 2 * u))) * (P.load ? 0.78 : 1) * P.burden * (this.strong.speed || 1), k = Math.min(1, dt * (P.ready ? 11 : 7)); P.v.x = lerp(P.v.x, mag > 0.05 ? mx / mag * sp : 0, k); P.v.z = lerp(P.v.z, mag > 0.05 ? mz / mag * sp : 0, k); P.speed = Math.hypot(P.v.x, P.v.z); if (mag > 0.1) P.yaw = turn(P.yaw, Math.atan2(mx, mz), dt * 10);
      const run = P.speed > 0.35; if (run !== P.run) { P.run = run; if (run) P.phase = 0.9; this.rig.blend(run ? 0.26 : 0.34); } if (P.landT > 0) P.landT -= dt;
      if (run) { const w = clamp((P.speed - 2.3) / 1.7, 0, 1), o = P.phase, [slow, fast, k] = pace(P.speed); P.phase += P.speed / stepLength(slow, fast, k) * dt; const fell = Math.floor(o * 2) !== Math.floor(P.phase * 2); if (fell) this.step(0.55 + w * 0.45); pose = gait(slow, fast, k, P.phase); if (fell && w > 0.4) this.fx.dust(P.p.x, P.p.y - 0.05, P.p.z, 1, 0.3 + w * 0.2);
        const tr = clamp(wrap(P.yaw - (P.yaw0 ?? P.yaw)) / Math.max(dt, 0.004) * 0.05 * Math.max(w, 0.3), -0.32, 0.32); P.lean = lerp(P.lean || 0, tr, Math.min(1, dt * 9)); nudge(pose, 'ch', 0, P.lean * 0.4, -P.lean); nudge(pose, 'hr', 0, 0, -P.lean * 0.7); nudge(pose, 'hd', 0, P.lean * 1.2, 0);
        P.push = lerp(P.push || 0, clamp((P.speed - was) / Math.max(dt, 0.004) * 0.016, -0.13, 0.13), Math.min(1, dt * 7)); nudge(pose, 'ch', P.push, 0, 0); nudge(pose, 'hr', P.push * 0.4, 0, 0); // into it as he gathers speed, back on his heels as he pulls up
        if (P.landT > 0) { const d = Math.sin(Math.min(1, P.landT / 0.34) ** 1.6 * Math.PI); pose[1] -= 0.16 * d; pose[48] -= 0.12 * d; nudge(pose, 'ch', 0.22 * d, 0, 0); } // the knees take a landing on the run
        if (this.sneak) { nudge(pose, 'ch', 0.2, 0, 0); nudge(pose, 'hd', -0.16, 0, 0); pose[1] -= 0.05; } }
      else { const n = this.target(7, Math.sin(P.yaw), Math.cos(P.yaw)); if (n) P.yaw = turn(P.yaw, Math.atan2(n.p.x - P.p.x, n.p.z - P.p.z), dt * 6); if (!P.ready) { pose = pA; pose.set(M.calm); const b = Math.sin(this.clock * 1.5); nudge(pose, 'ch', b * 0.012, 0, 0); pose[1] += b * 0.003; nudge(pose, 'hd', -b * 0.008, Math.sin(this.clock * 0.37) * 0.12, 0); } if (P.landT > 0) pose = clip('air', 34 - P.landT * 40); }
    } else if (P.state === 'attack' || P.state === 'kick') {
      const m = P.move, f = m.film ? 0 : track(m.at, P.t); pose = m.film ? film(m.film, P.t) : clip(m.clip, f); if (m.clip === 'kick') { pose[15] = Math.max(pose[15], 0.42); pose[17] = Math.max(pose[17], 0.12); } trail = !m.kick && m.up !== 5.2 && P.t > m.hit - (m.turn ? 0.3 : 0.1) && P.t < m.hit + 0.1; if (m.turn) { const k = clamp((P.t - m.turn[0]) / (m.turn[1] - m.turn[0]), 0, 1); P.spin = k >= 1 ? 0 : Math.PI * 2 * k * k * (3 - 2 * k); }
      if (P.cry && !P.cried && P.t >= (m.cryAt ?? Math.max(0, m.hit - 0.12))) { P.cried = true; play(P.cry); }
      if (P.t >= m.hit) { const go = m.film ? 0 : clamp((travel(m.clip, f) - travel(m.clip, track(m.at, P.t - dt))) / Math.max(dt, 1e-4), -1.5, 2.2), k = Math.min(1, dt * 22); P.v.x = lerp(P.v.x, Math.sin(P.yaw) * go, k); P.v.z = lerp(P.v.z, Math.cos(P.yaw) * go, k); if (!P.did) { P.did = true; this.contact(m); } } // the body's own drive carries the step
      if (P.t > m.end) this.act('move', 0.32);
    }
    else if (P.state === 'twist') { // 7.2-8.2 s of the film
      const k = clamp(P.t / 0.27, 0, 1); pose = film('twist', P.t); P.yaw = P.yaw0_ + Math.PI * k * k * (3 - 2 * k); fr(16); const f = P.prey; if (f?.alive && f.state === 'hurt') f.yaw = Math.atan2(P.p.x - f.p.x, P.p.z - f.p.z); if (P.t > 0.3) { P.chain = 3; P.chainT = 0.9; this.attack('spear', 0, 0); } }
    else if (P.state === 'lock') this.locked(dt), pose = P.state === 'lock' ? film('lock', 0) : film('butt', 0);
    else if (P.state === 'guard') { pose = film('lock', 0); fr(12); if (P.turned) P.guardCool = 0; if (P.t > 0.42) this.act('move', 0.16); }
    else if (P.state === 'dodge') { pose = M.tuck; P.roll = Math.min(1, P.t / 0.42) * Math.PI * 2; if (P.t > 0.3) fr(9); if (P.t > 0.44) { P.roll = 0; this.act('move', 0.1); } }
    else if (P.state === 'veil') { this.rig.root.visible = false; pose = M.tuck; P.v.set(0, 0, 0); if (P.t > 0.16) this.appear(); }
    else if (P.state === 'air') { pose = clip('air', 12.5 - P.v.y); if (!P.toss) { P.v.x = lerp(P.v.x, mx * 5, dt * 3); P.v.z = lerp(P.v.z, mz * 5, dt * 3); } if (mag > 0.1) P.yaw = turn(P.yaw, Math.atan2(mx, mz), dt * 7); }
    else if (P.state === 'dive') { pose = P.p.y - g > 0.9 ? M.s4a : M.s4b; trail = true; }
    else if (P.state === 'slam') { pose = M.s4b; fr(18); if (P.t > 0.42) this.act('move', 0.16); }
    else if (P.state === 'burst') { pose = M.burst; fr(12); if (P.t > 0.4) this.act('move', 0.15); }
    else if (P.state === 'chi') { P.v.x = mx * 3.6; P.v.z = mz * 3.6; if (P.t < 0.3) pose = M.burst; else { pose = wheel((P.t - 0.3) * 21, pA); trail = true; P.spin += dt * 9.7; if ((P.pulse -= dt) <= 0) { P.pulse = 0.22; play('twirl'); if (Math.random() < 0.3) play('kiai'); let n = 0; for (const f of this.foes) { if (!f.alive || Math.abs(f.p.y - P.p.y) > 2.2) continue; const dx = f.p.x - P.p.x, dz = f.p.z - P.p.z; if (Math.hypot(dx, dz) < 3.5) { this.strike(f, 14, dx, dz, 7, { fling: true, up: 5, noChi: true, big: true }); n++; } } if (n) { this.stop = 0.04; this.shake(0.25); } this.fx.ring(P.p.x, P.p.y + 0.8, P.p.z, 3.3, 0.35, '#ffcf6a'); } } if (P.t > 1.6) { P.spin = 0; P.inv = 0.4; if (this.learned.toll) this.toll(); this.act('move', 0.2); } }
    else if (P.state === 'hurt') { pose = clip('flinch', track([[0, 5], [0.13, 14], [0.42, 28]], P.t)); fr(7); if (P.t > 0.36) this.act('move', 0.22); }
    else if (P.state === 'held') { play('strain'); pose = M.held; fr(20); this.rig.shiver = 0.05; P.hp -= dt * 7; this.ui.hud(this); if (P.mash >= 5) this.free(true); else if (P.hp <= 0) { P.hp = 0; this.free(false); this.lose(); } }
    else if (P.state === 'calm') { pose = M.calm; fr(9); } else if (P.state === 'dead') { // knees go, then the back; the staff leaves the hands and clatters down
      const at = [[0, 6], [0.75, 28], [1.05, 36]], f = track(at, P.t), go = (travel('fall', f) - travel('fall', track(at, P.t - dt))) / Math.max(dt, 1e-4); pose = clip('fall', f, P.flip); P.v.x = Math.sin(P.yaw) * go; P.v.z = Math.cos(P.yaw) * go;
      const k = clamp(P.t / 0.6, 0, 1), e = k * k, end = [0.75, 0.035, 0.5, 0.45, 0, 0.9]; for (let i = 0; i < 6; i++) pose[47 + i] = lerp(P.drop[i], end[i], i === 1 ? e : k); pose[48] += Math.abs(Math.sin(clamp((P.t - 0.6) * 9, 0, Math.PI))) * 0.06; pose[50] ||= 0.01;
    }
    if (P.state !== 'held' && P.state !== 'lock') this.rig.shiver = 0;
    P.yaw0 = P.yaw; pose ||= guard(); pose = carried(this, pose); const pz = P.p.z; P.p.x += P.v.x * dt; P.p.z += P.v.z * dt; confine(P.p, pz, 0.4); if (this.bounds) P.p.z = clamp(P.p.z, this.bounds[0], this.bounds[1]); if (P.p.y > 5 && !P.air && Math.abs(this.world.swing) < 0.12 && Math.abs(P.p.x) < 0.8 && Math.abs(P.p.z - LOG.z) < 1.7) { if (Math.abs(pz - LOG.z) >= 1.65) P.p.z = LOG.z + Math.sign(pz - LOG.z) * 1.7; else P.p.x = (P.p.x < 0 ? -1 : 1) * 0.8; } const y = ground(P.p.x, P.p.z, G).y; if (G.kind === 'abyss') { if (!P.air) { P.air = true; P.v.y = Math.min(0, P.v.y); if (P.state !== 'dead') this.act('air', 0.15); play('pain'); } if (P.p.y < -7) return this.drop(); }
    for (const f of this.foes) if (f.alive && !(f.state === 'sleep' && f.lying) && !HIDDEN[f.state] && f.state !== 'fly' && f.state !== 'down' && f !== P.by && P.state !== 'dodge') { const dx = P.p.x - f.p.x, dz = P.p.z - f.p.z, d = Math.hypot(dx, dz), R = 0.75 * (f.boss ? 1.4 : 1); if (d < R && d > 0.01 && Math.abs(P.p.y - f.p.y) < 1.4) { P.p.x += dx / d * (R - d) * 0.5; P.p.z += dz / d * (R - d) * 0.5; } }
    if (P.air) { P.v.y -= 21 * dt; P.p.y += P.v.y * dt; if (P.p.y <= y && P.v.y < 0) { P.p.y = y; P.air = P.toss = false; P.v.y = 0; if (P.state === 'dive' && P.stomp) { P.stomp = false; this.act('slam', 0.04); this.quake(); } else if (P.state === 'dive') { this.act('slam', 0.04); const big = this.strong.dive; this.blast(P.p, big ? 4.4 : 3, big ? 34 : 20, big ? 9 : 7); play('slam'); this.shake(0.45); this.stop = 0.06; } else { P.landT = 0.34; this.act('move', 0.1); this.fx.dust(P.p.x, y, P.p.z, 4, 0.6); this.step(1.3); play('cloth'); } } }
    else P.p.y = lerp(P.p.y, y, Math.min(1, dt * 18));
    const R = this.rig, lie = P.state === 'dead' ? clamp(P.t - 0.3, 0, 0.6) / 0.6 : 0; R.root.position.copy(P.p); R.turn.rotation.y = P.yaw + P.spin; R.tilt.rotation.x = lie * (G.kind === 'stairs' ? SLOPE : 0);
    R.tumble(P.state === 'dodge' ? P.roll : 0, 0.52); const cs = Math.cos(P.yaw), sn = Math.sin(P.yaw); R.cloth(P.v.x * cs - P.v.z * sn, P.v.x * sn + P.v.z * cs, dt); R.set(pose, dt);
    R.root.updateMatrixWorld(true); this.tip ||= V(); this.mid ||= V(); R.staff.localToWorld(this.tip.set(0, 0, 1.03)); R.staff.localToWorld(this.mid.set(0, 0, 0.1)); this.fx.uT.value.set(P.state === 'chi' ? '#ffc14d' : '#fff3d8'); this.fx.staff(trail, this.mid, this.tip, dt); this.scrape(trail, dt); haul(this, dt);
  }

  // 23.2-24.9 s: the abbot drives him back against the bell, staff between them
  lock(f) { const P = this.pl; P.by = f; P.mash = 0; P.combo = 0; P.v.set(0, 0, 0); P.yaw = Math.atan2(f.p.x - P.p.x, f.p.z - P.p.z); this.act('lock', 0.08); f.go('press', 0.12); f.warn = 0; this.ui.mash(true); play('heavy'); play('roar', { duck: 0.5 }); this.shake(0.5); this.stop = 0.07; }
  locked(dt) {
    const P = this.pl, f = P.by; this.rig.shiver = 0.03; if (!f?.alive || f.state !== 'press') { P.by = null; this.ui.mash(false); this.act('move', 0.2); return; }
    const push = clamp(1.6 - P.mash * 0.28, -0.2, 1.6), s = Math.sin(P.yaw), c = Math.cos(P.yaw); P.v.x = -s * push; P.v.z = -c * push; f.p.x = P.p.x + s * 1.02; f.p.z = P.p.z + c * 1.02; f.yaw = P.yaw + Math.PI; if (Math.random() < dt * 1.6) this.say('snarl', f.p); if (P.t > 0.35) play('strain'); this.shake(0.12);
    if (P.mash >= 7) { P.by = null; this.ui.mash(false); f.go('stun', 0.1); f.stunT = 2.6; f.chin = 0.55; P.inv = 0.8; P.chain = 2; P.chainT = 1.2; this.attack('butt', 0, 0); this.ui.pop('Staff under the jaw'); }
    else if (P.t > 2.8) { P.by = null; this.ui.mash(false); f.cool = 1.2; f.go('walk', 0.2); P.inv = 0; P.state = 'move'; this.hurt(13, f.p, { kb: 9 }); play('heavy'); }
  }

  // ---------- the dead ----------
  way(f, T) { return f.follow ? f.follow(f) : here.way(f, T.p); }
  /** Bend a walking direction around pillars, lions and the pond. */
  around(f, ax, az) {
    const go = (x, z, r, open) => { const dx = x - f.p.x, dz = z - f.p.z, d = Math.hypot(dx, dz); if (d > r + 0.9 || dx * ax + dz * az < 0.1 * d) return; let tx = -dz / d, tz = dx / d; if (open ? tz < 0 : tx * ax + tz * az < 0) { tx = -tx; tz = -tz; } ax = tx - dx / d * 0.15; az = tz - dz / d * 0.15; const l = Math.hypot(ax, az); ax /= l; az /= l; };
    for (const s of solids) if (!s.off && (s.y > 1) === (f.p.y > 5)) go(s.x, s.z, s.r + 0.38, s.z === -10);
    here.around(f, go); return [ax, az];
  }
  foe(f, dt) {
    const P = this.pl, R = f.rig, T = f.aim && !(f.mad > 0) ? f.aim : P, own = T === P; f.mad -= dt; f.vanish -= dt; f.t += dt; f.cool -= dt; f.grabCool -= dt; f.flash = Math.max(0, f.flash - dt * 7); f.warn = Math.max(0, f.warn - dt); let pose = null, solid = true;
    const dx = T.p.x - f.p.x, dz = T.p.z - f.p.z, d = Math.max(0.01, Math.hypot(dx, dz) - (T.r || 0)), face = Math.atan2(dx, dz), dyT = T.p.y - f.p.y, near = Math.abs(dyT) < 1.7, fr = k => { const e = Math.exp(-k * dt); f.v.x *= e; f.v.z *= e; }, reach = f.boss ? 2.6 : 1.65;
    if (!HIDDEN[f.state] && f.state !== 'fly' && f.state !== 'gone' && f.state !== 'dive' && (ground(f.p.x, f.p.z, G).kind === 'abyss' || (G.kind === 'water' && here.ice)) && f.p.y > -4 && !f.boss && f.state !== 'pounce') { f.p.y += 0.02; this.launch(f, f.v.x, 0.4, f.v.z, false); }
    if (f.gate && f.p.z < 14) f.gate = false; f.p.gate = f.gate;
    if (f.stunT > 0 && (f.boss || f.state === 'stun')) { f.stunT -= dt; if (f.state !== 'stun' && f.alive && !ADEPT[f.kind] && f.state !== 'kneel') f.go('stun', 0.2); }
    if (ADEPT[f.kind] && f.alive && MASTERLY[f.state]) { if (f.stunT > 0 && f.state !== 'mopen') f.go('mopen', 0.15); pose = master(this, f, dt, { d, face, dx, dz }); } else switch (f.state) {
      case 'perch': { solid = false; pose = clip('squat', f.t * 30); const wait = f.boss ? 0.7 : 0.45; if (f.t > wait) { if (!f.did) { f.did = true; const T = f.boss ? 0.85 : 0.72, y = ground(f.to[0], f.to[1], G).y; f.v.set((f.to[0] - f.p.x) / T, (y - f.p.y + 9 * T * T) / T, (f.to[1] - f.p.z) / T); f.vy0 = Math.max(1, f.v.y); f.rig.blend(0.1); if (f.boss) this.say('roar', f.p); else if (Math.random() < 0.65) this.say('shriek', f.p); } pose = clip('leap', clamp(16 - f.v.y / f.vy0 * 9, 6, 24), f.flip); f.v.y -= 18 * dt; f.p.addScaledVector(f.v, dt); const y = ground(f.p.x, f.p.z, G).y; if (f.p.y <= y && f.v.y < 0) { f.p.y = y; f.v.set(0, 0, 0); f.go('land', 0.06); this.fx.dust(f.p.x, y, f.p.z, f.boss ? 22 : 6, f.boss ? 1.8 : 0.9); play(f.boss ? 'slam' : 'thud'); if (f.boss) { this.shake(0.7); this.fx.ring(f.p.x, y, f.p.z, 5, 0.6); if (DIVES[f.kind]) { if (f.kind === 'ferry') this.fx.splash(f.p.x, y, f.p.z); if (d < 2.5 && !P.air) this.hurt(15, f.p, { kb: 10 }); if (!(P.inv > 0.7)) { f.stunT = 3; this.ui.pop('Off balance'); this.mission?.crash?.(this, f); } } } } } break; }
      case 'dive': { solid = false; const s = f.away; if (f.t < 0.45) { pose = clip('squat', f.t * 40); fr(8); f.yaw = turn(f.yaw, s * Math.PI / 2, dt * 9); if (f.t + dt >= 0.45) { f.v.set(s * 6.4, 6.2, 0); this.say('roar', f.p, { gain: 0.6 }); } } else { pose = clip('leap', clamp(9 + (f.t - 0.45) * 22, 9, 24), f.flip); f.v.y -= 18 * dt; f.p.addScaledVector(f.v, dt); if (f.p.y < -0.6) { this.fx.splash(f.p.x, here.waterY, f.p.z); play('splash'); this.shake(0.4); R.root.visible = false; f.warn = 0; f.go('under'); f.wake = null; } } break; }
      case 'sink': { solid = false; f.warn = 0; f.v.set(0, 0, 0); pose = nudge(clip('squat', Math.min(30, f.t * 40)), 'ch', 0, Math.sin(f.t * 14) * 0.25, 0); f.p.y = ground(f.p.x, f.p.z, G).y - 2.7 * clamp(f.t / 0.9, 0, 1) ** 2; if (Math.random() < dt * 40) this.fx.dust(f.p.x + rnd(-0.6, 0.6), G.y, f.p.z + rnd(-0.6, 0.6), 2, 1.1, '#c48a56'); if (f.t > 0.9) { R.root.visible = false; f.go('under'); f.wake = null; } break; }
      case 'under': { solid = false; f.warn = 0; if (f.kind === 'sand') { // a furrow runs after the player, stops, and bursts
        const y = ground(f.p.x, f.p.z, G).y; if (f.t < 2) { const k = Math.min(1, dt * 2.4), q = { x: lerp(f.p.x, P.p.x, k), y: 0, z: lerp(f.p.z, P.p.z, k) }; confine(q, q.z, 0.8); f.p.x = q.x; f.p.z = q.z; } else if (!f.wake) f.wake = [f.p.x, f.p.z]; if (Math.random() < dt * (f.wake ? 45 : 26)) this.fx.dust(f.p.x + rnd(-0.5, 0.5), y, f.p.z + rnd(-0.5, 0.5), 2, f.wake ? 1.3 : 0.8, '#c48a56'); if (Math.random() < dt * 5) this.say('stone', f.p, { gain: 0.5, rate: 0.6 }); this.shake(0.06);
        if (f.t > 2.7) { f.to = [f.wake[0], f.wake[1]]; f.p.y = y - 1.4; f.yaw = Math.atan2(P.p.x - f.p.x, P.p.z - f.p.z); R.root.visible = true; f.vanish = rnd(7, 11) * (f.hp < f.max / 2 ? 0.7 : 1); f.go('perch', 0.01); f.t = 0.45; f.warn = 0.6; } break; } if (f.t > 1.5 && !f.wake) { const s = Math.random() < 0.5 ? -1 : 1; f.wake = [s * 5.3, clamp(P.p.z + rnd(-1.5, 1.5), -4.6, 4.6)]; } if (f.wake) { if (Math.random() < dt * 9) { this.fx.splash(f.wake[0], here.waterY, f.wake[1]); this.say('splash', { x: f.wake[0], z: f.wake[1] }, { gain: 0.5 }); } if (f.t > 2.7) { f.p.set(f.wake[0], -1.6, f.wake[1]); f.to = [clamp(P.p.x, -2.6, 2.6), clamp(P.p.z, -4.6, 4.6)]; f.yaw = Math.atan2(f.to[0] - f.p.x, f.to[1] - f.p.z); R.root.visible = true; f.vanish = rnd(8, 12) * (f.hp < f.max / 2 ? 0.7 : 1); f.go('perch', 0.01); f.warn = 0.9; } } break; }
      case 'kneel': pose = nudge(nudge(clip('squat', 30), 'ch', 0.42 + Math.sin(f.t * 2.2) * 0.05, 0, 0), 'hd', 0.45, 0, 0); fr(9); break;
      case 'land': if (this.clock - (f.cried || 0) > 6 && !f.boss) f.cried = this.clock; pose = clip('leap', 24 + Math.max(0, f.t) * (f.boss ? 17 : 26), f.flip); if (f.t > (f.boss ? 0.6 : 0.36)) f.go('walk', 0.3); break;
      case 'sleep': solid = false; f.v.set(0, 0, 0); if (f.lying) pose = clip('fall', f.prone ? 48 : 36, f.flip); else { pose = pA; pose.set(D.idle); const q = this.clock * 0.8 + f.orbit * 9; nudge(pose, 'ch', 0.34 + Math.sin(q) * 0.05, 0, Math.sin(q * 0.5) * 0.07); nudge(pose, 'hd', 0.55 + Math.sin(q) * 0.06, Math.sin(q * 0.3) * 0.15, 0.1); } break;
      case 'patrol': { const [x, z] = f.route[f.leg || 0], ax = x - f.p.x, az = z - f.p.z, l = Math.hypot(ax, az); if (l < 0.4) { f.pause = (f.pause || 0) + dt; f.v.x *= 0.8; f.v.z *= 0.8; if (f.pause > 1.6) { f.pause = 0; f.leg = 1 - (f.leg || 0); } } else { f.v.x = lerp(f.v.x, ax / l * 0.95, dt * 5); f.v.z = lerp(f.v.z, az / l * 0.95, dt * 5); f.yaw = turn(f.yaw, Math.atan2(ax, az), dt * 2.6); } const s = Math.hypot(f.v.x, f.v.z) / f.scale; f.phase += s / stepLength('shamble', 'chase', 0) * dt; pose = gait('shamble', 'chase', 0, f.phase, f.flip); if (s < 0.6) { mix(D.idle, pose, s / 0.6, pA); pose = pA; } nudge(pose, 'hd', 0, Math.sin(this.clock * 0.9) * 0.35, 0); break; }
      case 'dig': { solid = false; const k = clamp(f.t / 1.15, 0, 1); f.p.y = ground(f.p.x, f.p.z, G).y - 1.55 * (1 - k * k * (3 - 2 * k)); pose = nudge(clip('squat', 30 * k), 'ch', 0.3 * (1 - k), Math.sin(f.t * 13) * 0.2, 0); if (Math.random() < dt * 26) this.fx.dust(f.p.x, G.y, f.p.z, 2, 0.7, '#7a6248'); if (k >= 1) { f.go('walk', 0.35); this.say('groan', f.p); } break; }
      case 'smoke': { solid = false; if (f.t > 0.95 && !this.ended) { let a = P.yaw + Math.PI + rnd(-0.35, 0.35), x = P.p.x + Math.sin(a) * 1.55, z = P.p.z + Math.cos(a) * 1.55; const q = { x, y: P.p.y, z }; confine(q, q.z, 0.5); f.p.set(q.x, ground(q.x, q.z, G).y, q.z); f.v.set(0, 0, 0); f.yaw = Math.atan2(P.p.x - f.p.x, P.p.z - f.p.z); R.root.visible = true; this.puff(f.p); f.sneaky = true; f.vanish = rnd(4.5, 7) * (f.hp < f.max / 2 ? 0.7 : 1); f.blow = 'swipe'; f.go('wind', 0.05); f.warn = 0.5; this.say('snarl', f.p, { rate: 1.35 }); } break; }
      case 'throw': pose = clip('swipe', track([[0, 3], [0.34, 15], [0.46, 26], [0.8, 40]], f.t), f.flip); fr(12); f.yaw = turn(f.yaw, face, dt * 9); if (!f.did && f.t > 0.42) { f.did = true; for (const o of f.hp < f.max / 2 ? [-0.2, 0, 0.2] : [0]) this.knife(f, o); } if (f.t > 0.8) { f.cool = rnd(0.6, 1.2); f.go('walk', 0.2); } break;
      case 'walk': {
        if (Math.random() < dt * 0.16 && d < 14) this.say(f.boss ? 'snarl' : 'groan', { ...f.p, scale: f.scale }, { gain: 0.7 });
        const [tx, tz] = this.way(f, T), direct = !f.follow && tx === T.p.x && tz === T.p.z; let ax = tx - f.p.x, az = tz - f.p.z; const l = Math.hypot(ax, az) || 1; ax /= l; az /= l; let sp = f.speed * (f.boss && f.hp < f.max / 2 ? 1.35 : 1); if (!direct) sp *= 1.3; if (d > 5) sp *= 1.5; if (f.lit) sp *= 0.5; const shy = f.kind === 'archer' && own && direct && Math.abs(dyT) < 4, token = this.busy < this.tokens + this.hard - 1;
        if (f.kind === 'archer' && (f.seeT -= dt) <= 0) { f.seeT = 0.25; f.sees = this.sight(f); }
        if (shy && f.sees && d < 10.5 && (d > 5 || f.back < 1.8)) { if (d < 5) { f.back += dt; ax = -ax; az = -az; sp *= 1.2; } else { const s = Math.sign(f.orbit) || 1, x = ax; ax = -az * s; az = x * s; sp *= 0.4; } }
        else if (f.kind !== 'bomber' && own && direct && near && d < 3.1 && !token && !f.boss) { const s = Math.sign(f.orbit) || 1, k = d < 2.3 ? -0.8 : d > 2.8 ? 0.4 : 0; const bx = ax * k - az * s * 0.6, bz = az * k + ax * s * 0.6; ax = bx; az = bz; sp *= 0.6; } else if (d < reach * 0.72 && near && !f.follow) sp = 0;
        if (d > 1.6) [ax, az] = this.around(f, ax, az); const k = Math.min(1, dt * 7); f.v.x = lerp(f.v.x, ax * sp, k); f.v.z = lerp(f.v.z, az * sp, k); f.yaw = turn(f.yaw, (near && d < 4 && !f.follow) || (shy && f.sees) ? face : Math.atan2(ax, az), dt * (f.shield > 0 ? 2.6 : 5)); const s = Math.hypot(f.v.x, f.v.z) / f.scale, w = clamp((s - 2.1) / 1.2, 0, 1), back = Math.sin(f.yaw) * f.v.x + Math.cos(f.yaw) * f.v.z < -0.1; f.phase += (back ? -1 : 1) * s / stepLength('shamble', 'chase', w) * dt;
        pose = gait('shamble', 'chase', w, f.phase, f.flip); if (s < 0.6) { mix(D.idle, pose, s / 0.6, pA); pose = pA; } const q = this.clock * 0.9 + f.orbit * 9; nudge(pose, 'ch', Math.sin(q) * 0.05, Math.sin(q * 0.7) * 0.08, Math.sin(q * 1.3) * 0.05); nudge(pose, 'hd', Math.sin(q * 1.1) * 0.07, Math.sin(q * 0.8) * 0.14, Math.sin(q * 0.6) * 0.1); // no two of them sway alike
        if (f.kind === 'leaper') { nudge(pose, 'ch', 0.28, 0, 0); nudge(pose, 'hd', -0.35, 0, 0); pose[1] -= 0.07; }
        if (this.ended || P.state === 'dead') { if (d < 2.5) { f.v.x *= 0.5; f.v.z *= 0.5; } break; }
        if (this.cut || f.follow) break; if (f.kind === 'sand' && f.vanish <= 0) { f.warn = 0; f.go('sink', 0.2); play('roar', { gain: 0.6 }); break; } if (f.kind === 'ferry' && f.vanish <= 0) { f.away = f.p.x > 0 ? 1 : -1; f.go('dive', 0.15); break; } if (!own) { if (!f.run && near && d < reach * 0.8 && f.cool <= 0) { f.go('wind', 0.2); f.warn = 0; f.blow = Math.random() < 0.6 ? 'swipe' : 'hook'; f.flip = !f.flip; } break; }
        if (SMOKE[f.kind]) { if (f.vanish <= 0) { this.puff(f.p); R.root.visible = false; f.go('smoke'); f.warn = 0; if (f.hp < f.max * 0.6) for (const k of ['shade', 'shade2']) if (this.cast[k] && !this.cast[k].alive) { const a = rnd(0, 6.28), q = { x: P.p.x + Math.sin(a) * 3.4, y: P.p.y, z: P.p.z + Math.cos(a) * 3.4 }; confine(q, q.z, 0.5); const e = this.cast[k]; e.spawn('shade', q.x, ground(q.x, q.z, G).y, q.z, a + Math.PI); this.puff(e.p); } } else if (near && f.cool <= 0) { if (d < 2) { f.go('wind', 0.1); f.warn = 0.45; f.blow = Math.random() < 0.5 ? 'swipe' : 'hook'; } else if (d > 4.5) { f.go('throw', 0.12); f.warn = 0.42; } } }
        else if (f.boss) { if (f.hp < f.max * 0.5 && !f.summoned) { f.summoned = true; f.go('call', 0.15); play('roar'); } else if (near && f.cool <= 0) { if (d < 3 && Math.random() < 0.45) { f.go('slamA', 0.15); f.warn = 0.8; } else if (d < reach + 0.4) { f.go('wind', 0.12); f.warn = 0.5; this.say('snarl', f.p); } else if ((d > 4.2 && d < 11) || (f.kind !== 'butcher' && RAMS[f.kind] && (f.itch = (f.itch || 0) + dt) > 1.2)) { f.itch = 0; f.go('charge', 0.15); f.warn = 0.7; play('roar'); } } } // led round and round a mast, just out of reach, he loses patience
        else if (f.kind === 'bomber') { if (near && d < 2) { f.go('lit', 0.15); f.warn = 1; this.say('shriek', f.p, { rate: 1.25 }); } }
        else if (shy && d > 2.2) { if (f.cool <= 0 && f.sees && d < 13 && this.foes.reduce((n, e) => n + (e.alive && e.state === 'aim' ? 1 : 0), 0) < 2) { f.go('aim', 0.25); f.warn = 1.05; this.say('cloth', f.p, { rate: 0.7, gain: 1.4 }); } }
        else if (near && (token || (f.grabCool < 0 && d < reach)) && f.cool <= 0) { if (f.kind === 'leaper' && d > 2.6 && d < 5.2) { this.say('shriek', f.p, { delay: 0.25 }); f.go('crouch', 0.22); f.warn = 0.45; this.busy++; } else if (d < reach) { const behind = Math.sin(P.yaw) * -dx + Math.cos(P.yaw) * -dz < 0.3 * d; if (f.grabCool < 0 && behind && !P.by && (P.state === 'move' || P.state === 'attack') && f.kind === 'walker' && this.grabs) { f.go('reach', 0.4); f.warn = 0.5; } else { f.go('wind', 0.2); f.warn = 0.5; f.blow = Math.random() < 0.6 ? 'swipe' : 'hook'; f.flip = !f.flip; if (f.shield > 0) { f.blow = 'swipe'; f.flip = false; } /* with the hand that is free */ } this.busy++; if (Math.random() < 0.5) this.say(Math.random() < 0.45 ? 'shriek' : 'groan', { ...f.p, scale: f.scale }); } }
        break; }
      case 'wind': pose = nudge(clip(f.blow, track(BLOWS[f.blow], f.t), f.flip), 'ch', 0.16, 0, 0); fr(10); f.yaw = turn(f.yaw, face, dt * 6); if (f.t > (f.boss ? 0.42 : 0.46)) { f.go('claw', 0.09); const s = f.boss ? 6 : 4; f.v.set(Math.sin(f.yaw) * s, 0, Math.cos(f.yaw) * s); } break;
      case 'aim': { const k = clamp((f.t - 0.2) / 0.6, 0, 1); pose = mix(D.nock, D.draw, k * k * (3 - 2 * k), pA); fr(10); if (f.t < 0.9) f.yaw = turn(f.yaw, face, dt * 8); f.pull = f.did ? null : k; if (!f.did && f.t > 1.05) { f.did = true; this.knife(f, 0, true); } if (f.t > 1.4) { f.cool = rnd(1.5, 2.6); f.back = 0; f.go('walk', 0.3); } break; }
      case 'lit': pose = D.grab; f.yaw = turn(f.yaw, face, dt * 5); f.v.x = Math.sin(f.yaw) * 1.1; f.v.z = Math.cos(f.yaw) * 1.1; if (f.t > 1) f.fuse = 0.001; break;
      case 'claw': pose = nudge(clip(f.blow, track(BLOWS[f.blow], 0.46 + f.t), f.flip), 'ch', 0.22, 0, 0); fr(8); if (!f.did && f.t > 0.07) { f.did = true; const on = near && d < reach + 0.25 && Math.abs(wrap(face - f.yaw)) < 1; if (own) { const got = on && this.hurt(f.dmg, f.p, { by: f }); if (f.state === 'stun') break; if (f.sneaky && !got && f.alive) { f.sneaky = false; f.stunT = 2.4; f.second = false; this.ui.pop('Off balance'); this.mission?.crash?.(this, f); break; } } else if (on) T.hurt(f.dmg, f); f.sneaky = false; } if (f.t > 0.45) { if (f.boss && own && !f.second && Math.random() < 0.6) { f.second = true; f.flip = !f.flip; f.go('wind', 0.16); f.warn = 0.4; } else { f.second = false; f.cool = f.boss ? rnd(0.9, 1.7) : rnd(0.8, 1.8) * Math.max(0.42, 1 - (this.mission?.i || 0) * 0.05); f.go('walk', 0.25); } } break;
      case 'reach': pose = D.grab; fr(10); f.yaw = turn(f.yaw, face, dt * 6); if (f.t > 0.5) { f.grabCool = 9; if (near && d < 1.7 && P.state === 'guard' && P.t < PARRY[this.hard] + this.gain.block) this.parry(f); else if (near && d < 1.7 && P.inv <= 0 && !P.air && !P.by && P.state !== 'dodge' && P.state !== 'chi' && !this.ended) { P.by = f; P.mash = 0; this.act('held', 0.1); f.go('hold', 0.1); this.ui.mash(true); this.say('shriek', f.p, { rate: 0.9, duck: 0.4 }); P.combo = 0; } else f.go('claw', 0.1); } break;
      case 'hold': { pose = D.grab; solid = false; f.v.set(0, 0, 0); f.p.set(P.p.x - Math.sin(P.yaw) * 0.38, P.p.y, P.p.z - Math.cos(P.yaw) * 0.38); f.yaw = P.yaw; if (P.by !== f) f.go('walk'); break; }
      case 'crouch': pose = clip('squat', f.t * 30); fr(9); f.yaw = turn(f.yaw, face, dt * 8); if (f.t > 0.45) { f.go('pounce', 0.08); const T = 0.55; f.v.set(dx / T * 0.92, 4.9, dz / T * 0.92); f.p.y += 0.02; } break;
      case 'pounce': { pose = clip('leap', clamp(7 + f.t / 0.55 * 17, 7, 24), f.flip); f.v.y -= 18 * dt; f.p.y += f.v.y * dt; if (!f.did && d < 1.1 && Math.abs(f.p.y - P.p.y) < 1.5) { f.did = true; this.hurt(f.dmg, f.p, { by: f }); if (f.state !== 'pounce') break; } const y = ground(f.p.x, f.p.z, G).y; if (f.v.y < 0 && f.p.y <= y) { f.p.y = y; f.v.set(0, 0, 0); f.cool = rnd(1.5, 2.6); f.go('land', 0.08); f.t = -0.35; this.fx.dust(f.p.x, y, f.p.z, 5); } break; }
      case 'slamA': pose = clip('hammer', track([[0, 1], [0.6, 12], [0.8, 17]], f.t)); fr(9); f.yaw = turn(f.yaw, face, dt * 4); if (f.t > 0.8) { f.go('slamB', 0.08); } break;
      case 'slamB': pose = clip('hammer', track([[0, 17], [0.08, 21], [0.3, 25], [0.95, 34]], f.t)); fr(12); if (!f.did && f.t > 0.08) { f.did = true; const x = f.p.x + Math.sin(f.yaw) * 1.3, z = f.p.z + Math.cos(f.yaw) * 1.3; this.fx.ring(x, f.p.y, z, 4, 0.5, '#ff9a6a'); this.fx.dust(x, f.p.y, z, 18, 1.5); play('slam'); this.shake(0.6); if (Math.hypot(P.p.x - x, P.p.z - z) < 3.4 && near && !P.air) this.hurt(18, { x, z }, { kb: 8 }); } if (f.t > 0.95) { f.cool = rnd(0.8, 1.5); f.go('walk', 0.3); } break;
      case 'charge': { if (f.t < 0.7) { pose = clip('swipe', track([[0, 3], [0.7, 14]], f.t), f.flip); fr(9); f.yaw = turn(f.yaw, face, dt * 7); } else { f.v.set(Math.sin(f.yaw) * 10.5, 0, Math.cos(f.yaw) * 10.5); f.phase += dt * 2.3; pose = clip('chase', f.phase); nudge(pose, 'ch', 0.15, 0, 0); if (!f.did && d < 1.7 && near) { f.did = true; if (f.kind === 'boss' && (P.state === 'move' || P.state === 'attack' || P.state === 'kick') && !P.air && P.inv <= 0 && !P.by && !this.ended && Math.abs(wrap(P.yaw - f.yaw)) > 1.6) { this.lock(f); break; } this.hurt(17, f.p, { kb: 10 }); } const wall = RAMS[f.kind] && solids.find(s => !s.off && s.h > 1 && Math.hypot(f.p.x - s.x, f.p.z - s.z) < s.r + 1.05 && (s.x - f.p.x) * Math.sin(f.yaw) + (s.z - f.p.z) * Math.cos(f.yaw) > 0); if (wall) { f.stunT = 3.4; f.go('stun', 0.08); f.v.set(0, 0, 0); play('slam'); play('stone'); this.shake(0.8); this.stop = 0.08; this.fx.dust((f.p.x + wall.x) / 2, 0.6, (f.p.z + wall.z) / 2, 24, 1.6); this.fx.wood(wall.x, 1, wall.z); this.ui.pop('Stunned'); this.mission?.crash?.(this, f); break; }
        if (f.t > (RAMS[f.kind] ? 1.7 : 1.45) || (f.kind === 'boss' && Math.hypot(f.p.x - BELL.x, f.p.z - BELL.z) < 2.2)) { f.cool = rnd(1, 1.8); f.go('land', 0.15); } } break; }
      case 'call': pose = clip('hammer', track([[0, 1], [0.35, 12], [0.9, 13]], f.t)); fr(9); if (f.t > 0.9) { for (let i = 0; i < 3; i++) this.spawn({ where: f.kind === 'boss' ? 'rail' : 'roof', kind: i ? 'walker' : 'leaper' }); f.cool = 1; f.go('walk', 0.25); } break;
      case 'press': pose = f.pose ||= new Float32Array(N); pose.set(D.press); nudge(pose, 'hd', Math.sin(f.t * 9) * 0.05, Math.sin(f.t * 5) * 0.08, 0); f.v.set(0, 0, 0); solid = false; if (P.by !== f) f.go('walk', 0.25); break;
      case 'stun': if (f.chin > 0) { f.chin -= dt; fr(6); pose = nudge(nudge(clip('reel', 12), 'ch', -0.45, 0, 0), 'hd', -1.0, 0, 0); break; } pose = nudge(clip('reel', 16 + Math.sin(f.t * 2.2) * 6), 'ch', 0.15, 0, Math.sin(f.t * 1.7) * 0.12); fr(8); if (f.stunT <= 0) { f.cool = 0.8; f.go('walk', 0.3); } break;
      case 'hurt': pose = clip('reel', track([[0, 4], [0.12, 14], [0.46, 29]], f.t), !!f.side); fr(8); if (f.t > (f.kind === 'brute' ? 0.22 : 0.46)) { f.cool = Math.max(f.cool, 0.35); f.go('walk', 0.2); } break;
      case 'fly': solid = false; pose = clip('fall', 5 + Math.min(1.1, f.t / f.air) * 23, f.flip); this.fly(f, dt, ground(f.p.x, f.p.z, G)); break;
      case 'down': case 'dead': { if (f.wall && f.state === 'dead') { solid = false; pose = D.sit; f.v.set(0, 0, 0); f.p.y = f.floor; break; }  solid = f.state === 'down'; pose = clip('fall', track(solid ? [[0, 28], [0.24, 36], [0.7, 37], [1.5, 68]] : f.prone ? [[0, 28], [0.24, 36], [0.95, 48]] : [[0, 28], [0.26, 36]], f.t), f.flip); const s = Math.hypot(f.v.x, f.v.z); if (ground(f.p.x, f.p.z, G).kind === 'stairs' && s > 0.4) { f.v.z += 3 * dt; f.roll = (f.roll || 0) + dt * s * 1.4; f.slide = true; if (f.p.z > -13 || f.t > 2.2) f.v.z *= 0.5; } fr(G.kind === 'stairs' ? 1.2 : 6); if (!solid) { const z = f.p.z; f.p.x += f.v.x * dt; f.p.z += f.v.z * dt; confine(f.p, z, 0.3); } f.p.y = ground(f.p.x, f.p.z, G).y; if (f.state === 'down' && f.t > 1.5) { f.go('rise', 0.42); f.roll = 0; } break; }
      case 'wall': { solid = false; const e = 1 - Math.exp(-16 * dt), y = Math.atan2(f.wall.nx, f.wall.nz); f.yaw += Math.atan2(Math.sin(y - f.yaw), Math.cos(y - f.yaw)) * e; f.v.set(0, 0, 0); // held a moment by the blow, then down he goes
        if (f.t > 0.16) { f.fallV = Math.min(2.4, f.fallV + 7 * dt); f.p.y = Math.max(f.floor, f.p.y - f.fallV * dt); } const s = clamp((f.t - 0.2) / 0.62, 0, 1), k = s * s * (3 - 2 * s); pose = k < 0.5 ? mix(D.slam, D.sag, k * 2, LEAN) : mix(D.sag, D.sit, k * 2 - 1, LEAN); if (s >= 1 && !f.did) { f.did = true; this.say('cloth', f.p); this.fx.dust(f.p.x, f.floor, f.p.z, 4, 0.6); }
        if (f.t > 0.95 && f.p.y <= f.floor) { if (!f.alive) { f.go('dead', 0.01); } else if (f.t > 1.7) { f.v.set(f.wall.nx * 1.2, 0, f.wall.nz * 1.2); f.wall = null; f.go('rise', 0.42); } } break; }
      case 'rise': pose = clip('squat', f.t * 30); if (f.t > 0.42) { f.cool = rnd(0.5, 1.1); f.go('walk', 0.45); } break;
    }
    if (f.kind === 'bomber') { // a flame at the neck of the pot; thrown, struck or set alight, it goes off where he lands
      if (!f.fuse && (f.state === 'down' || f.state === 'dead' || f.state === 'wall' || f.burn > 0)) { f.fuse = 0.4; f.warn = 0.4; } if (f.fuse > 0 && (f.fuse -= dt) <= 0) return this.boom(f);
      if (!f.ash && Math.random() < dt * (f.fuse || f.state === 'lit' ? 40 : 9)) { const b = f.gear.pot.localToWorld(AT.set(0.04, 0.36, 0)); this.fx.flame(b.x, b.y, b.z, f.fuse || f.state === 'lit' ? 0.9 : 0.45); }
    }
    if (f.shield > 0 && f.kind === 'shield' && (f.state === 'walk' || f.state === 'wind' || f.state === 'claw')) { pose[15] = 0.06; pose[16] = -0.04; pose[17] = 0.44; if (f.state === 'walk') nudge(pose, 'ch', -0.2, 0, 0); }
    if (solid) {
      if (f.state !== 'down') for (const o of this.foes) if (o !== f && o.alive && o.state !== 'fly' && !HIDDEN[o.state] && o.state !== 'sleep') { const x = f.p.x - o.p.x, z = f.p.z - o.p.z, q = Math.hypot(x, z), r = 0.95; if (q < r && q > 0.01) { f.p.x += x / q * (r - q) * 0.25; f.p.z += z / q * (r - q) * 0.25; } }
      const z = f.p.z; f.p.x += f.v.x * dt; f.p.z += f.v.z * dt; confine(f.p, z, f.boss ? 0.7 : 0.38); if (f.state !== 'pounce') f.p.y = lerp(f.p.y, ground(f.p.x, f.p.z, G).y, Math.min(1, dt * 15));
    }
    // the recordings carry the body down; here it only follows the slope and rolls on stairs
    pose ||= D.idle; const flat = f.state === 'down' || f.state === 'dead',  st = flat && ground(f.p.x, f.p.z, G).kind === 'stairs'; f.slope = lerp(f.slope, st ? SLOPE : 0, Math.min(1, dt * 10));
    if (ADEPT[f.kind] && !f.alive) { for (const [i, v] of [0.75, 0.035, 0.5, 0.45, 0.01, 0.9].entries()) pose[47 + i] = v; } R.root.position.copy(f.p); R.tilt.rotation.x = f.slope; R.turn.rotation.y = f.yaw + (f.state === 'fly' ? f.spinV * f.t : f.spin); const ro = flat ? f.roll || 0 : 0; if (f.state === 'fly' && f.trip) { const k = clamp(f.t / Math.max(0.3, f.air), 0, 1); R.tumble(-0.55 * Math.sin(k * Math.PI), 0.9); } else if (R.body.rotation.x) R.tumble(0); R.body.rotation.z = ro; if (!(f.state === 'fly' && f.trip)) R.body.position.set(0.17 * Math.sin(ro), 0.17 * (1 - Math.cos(ro)), 0); if (f.tuck) R.tumble(f.tuck, 0.52); if (ADEPT[f.kind]) { const c = Math.cos(f.yaw), n = Math.sin(f.yaw); R.cloth(f.v.x * c - f.v.z * n, f.v.x * n + f.v.z * c, dt); } R.shiver = f.state === 'stun' ? 0.03 : f.warn > 0 ? 0.045 : 0; R.set(pose, dt);
    f.gear?.update(f, f.state === 'aim' ? f.pull ?? null : null);
    if (f.kind === 'bomber' && !(f.burn > 0) && f.flash <= 0.02 && !(f.warn > 0)) R.glow(0.05 + 0.02 * Math.sin(this.clock * 7), 0.016, 0.002); else if (f.burn > 0) { const k = Math.min(1, f.burn) * (0.8 + 0.2 * Math.sin(f.t * 31 + f.phase * 9)); R.glow(0.30 * k, 0.085 * k, 0.012 * k); } else if (f.flash > 0.02) R.glow(f.flash * 0.035, f.flash * 0.028, f.flash * 0.02); else if (f.warn > 0) { const k = 0.16 + Math.sin(f.t * 32) * 0.1; R.glow(k * 0.17, k * 0.014, 0); } else if (f.stunT > 0) R.glow(0.12, 0.1, 0.02); else R.glow(0, 0, 0);
  }
  /** Where the swinging staff runs through a wall it strikes sparks or splinters, and leaves a score behind it. */
  scrape(on, dt) {
    const P = this.pl, T = this.tip, L = this.scar ||= { at: V(), to: V(), n: V(), v: V(), was: V(), on: false, move: null }; L.v.subVectors(T, L.was).divideScalar(Math.max(dt, 0.004)); L.was.copy(T); if (!on || dt <= 0) { L.on = false; return; }
    const dx = T.x - P.p.x, dz = T.z - P.p.z, l = Math.hypot(dx, dz); if (l < 0.5) { L.on = false; return; } const w = this.walls(), d = w.cast(P.p.x, T.y, P.p.z, dx / l, dz / l, l); if (d === null || d < 0.3) { L.on = false; return; }
    const first = L.move !== P.move || P.t < L.t; L.to.set(P.p.x + dx / l * d, T.y, P.p.z + dz / l * d); L.n.copy(w.n).normalize(); if (L.v.length() > 24) L.v.setLength(24);
    if (first) { L.move = P.move; this.say(w.stone ? 'stone' : 'wood', L.to, { gain: w.stone ? 0.55 : 0.6, rate: w.stone ? rnd(1.5, 1.8) : rnd(1.1, 1.3) }); this.shake(0.12); tap('lift'); } L.t = P.t;
    if (first || Math.random() < dt * 45) w.stone ? this.fx.sparks(L.to, L.n, L.v, first ? 12 : 5) : this.fx.chips(L.to, L.n, first ? 9 : 3);
    if (!L.on) { L.on = true; L.at.copy(L.to); } else { const q = L.at.distanceTo(L.to); if (q > 0.9) L.at.copy(L.to); else if (q > 0.16) { this.tracks.score(L.at, L.to, L.n, w.stone); L.at.copy(L.to); } }
  }
  /** The dead burn well. Thrown through a flame one catches, and carries it until it falls or he does. */
  fire(dt) {
    const F = this.world.fires?.spots, L = []; for (const f of this.foes) {
      if (!f.used || f.boss || f.star) continue;
      if (F && !(f.burn > 0) && f.state === 'fly') for (const s of F) if (!s.cold && Math.hypot(s.x - f.p.x, s.z - f.p.z) < (s.small ? 0.95 : 0.5 + s.s * 0.4) && s.y - f.p.y > -0.6 && s.y - f.p.y < 2.2) { f.burn = 5; f.sear = 0; this.say('gasp', f.p, { rate: 1.2 }); this.ui.pop('Set alight'); this.score += 50; tap(25); for (let i = 0; i < 14; i++) this.fx.flame(f.p.x + rnd(-0.3, 0.3), f.p.y + rnd(0.3, 1.5), f.p.z + rnd(-0.3, 0.3), 1.6); break; }
      if (!(f.burn > 0)) continue; f.burn -= dt; if (f.ash > 0) f.burn = Math.min(f.burn, 1.1 - f.ash * 1.3); const k = clamp(f.burn, 0, 1);
      if (L.length < 24) for (const [b, s] of [[2, 0.95], [0, 0.7], [16, 0.5], [20, 0.5], [7, 0.45], [12, 0.45]]) { f.rig.bones[b].getWorldPosition(AT); L.push({ x: AT.x, y: AT.y - 0.12, z: AT.z, s: s * (0.15 + 0.85 * k), small: true, smoke: b === 2 ? 1 : 0 }); }
      if (Math.random() < dt * 14) { const b = f.rig.bones[Math.random() * 23 | 0].getWorldPosition(AT); this.fx.flame(b.x + rnd(-0.07, 0.07), b.y, b.z + rnd(-0.07, 0.07), 0.6 + 0.7 * k); }
      if (f.alive) { f.hp -= 9 * dt; if (f.hp <= 0) { if (this.mission?.fell?.(this, f)) { f.hp = 1; f.burn = 0; } else this.kill(f, Math.sin(f.yaw + 3.1), Math.cos(f.yaw + 3.1), 1.2, { up: 1.6, burnt: true }); } } else if (f.state === 'dead' && !f.ash && f.t > 0.8) f.ash = 0.001; // burnt through
    }
    if (L.length || this.blaze.group.visible) { this.blaze.set(L); this.blaze.group.visible = L.length > 0; this.blaze.update(dt, this.pl.p); }
  }
  /** The upright faces of this place; sorted once, while the loading card is up. */
  walls() { const W = this.world; return W.walls ||= new Walls(UPRIGHT[here.name] ? W.group.children.filter(m => m.isMesh && !m.material.transparent) : W.still || []); }
  /** Thrown hard into something upright: the back meets it, and he slides down to sit at its foot. */
  lean(f, o, dx, dz, v) {
    if (v < 3.2 || f.boss) return false; const g = ground(o.x, o.z, G).y; if (G.kind !== 'stone' || o.y - g > 1.9 || o.y < g - 0.1) return false;
    const w = this.walls().lean(o.x, g, o.z, dx, dz); if (!w) return false; const off = 0.20 * f.scale, x = w.x + w.nx * off, z = w.z + w.nz * off; if (Math.abs(ground(x, z, G).y - g) > 0.25 || G.kind !== 'stone') return false;
    if (this.foes.some(e => e !== f && e.used && e.wall && Math.hypot(e.p.x - x, e.p.z - z) < 0.55)) return false; // someone already sits there
    f.wall = w; f.yaw += f.spinV * f.t; f.p.set(x, Math.min(o.y, g + 1.1), z); f.fallV = 0; f.v.set(0, 0, 0); f.floor = g; f.trip = 0; f.go('wall', 0.07); this.fx.dust(w.x, f.p.y + 1.1, w.z, 6, 0.7); return true;
  }
  /** Lying bodies are left a good while, then crumble; the oldest go first when there are many or their places are needed. */
  corpses(dt) {
    let lying = 0, spare = 0, old = null; for (const f of this.foes) { if (!f.used) { if (!f.star) spare++; continue; } if (f.state !== 'dead') continue; if (f.ash > 0) { if (!f.star) spare++; continue; } if (f.t > 24) f.ash = 0.001; else { lying++; if (f.t > 1.5 && !f.star && (!old || f.t > old.t)) old = f; } }
    if (old && (lying > 6 || (spare < Math.min(4, this.queue.length)))) old.ash = 0.001;
    for (const f of this.foes) if (f.used && f.ash > 0) {
      f.ash += dt / 1.9; const k = f.ash, sit = f.wall; if (k >= 1) { f.used = false; f.ash = 0; f.wall = null; f.rig.root.visible = false; f.rig.ash(0); continue; } f.rig.ash(k);
      if (k < 0.85 && Math.random() < dt * 60) { const b = f.rig.bones[Math.random() * 23 | 0].getWorldPosition(AT); this.fx.one(b.x + rnd(-0.1, 0.1), b.y + rnd(-0.05, 0.1), b.z + rnd(-0.1, 0.1), rnd(-0.25, 0.45), rnd(0.3, 1.1), rnd(-0.3, 0.3), rnd(0.05, 0.16), rnd(0.8, 1.6), Math.random() < 0.25 ? '#ff9a4a' : Math.random() < 0.5 ? '#5d5852' : '#8b847a', { grav: -0.3, drag: 1.2, grow: 1.3, al: 0.75 }); }
    }
  }
  fly(f, dt, _) {
    f.v.y -= 19 * dt; const o = f.p.clone(), p = f.p; p.addScaledVector(f.v, dt); const g = ground(p.x, p.z, G), hitWall = (ax) => { f.v[ax] *= -0.3; p[ax] = o[ax]; this.fx.dust(p.x, p.y + 0.8, p.z, 7); this.say('thud', p); this.shake(0.12); if (f.alive) { f.hp -= 6; if (f.hp <= 0) { f.alive = false; f.hp = 0; this.kills++; this.score += 150; this.pl.chi = Math.min(100, this.pl.chi + 7); this.ui.hud(this); } } };
    const vx = f.v.x, vz = f.v.z, wall = here.hit(o, p, this.world); if (wall) { if (wall === 'x') this.world.props?.side(o); hitWall(wall); if (this.lean(f, o, wall === 'x' ? Math.sign(vx) : 0, wall === 'z' ? Math.sign(vz) : 0, Math.abs(wall === 'x' ? vx : vz))) return; }
    for (const s of solids) { if (s.off || (s.y > 1) !== (p.y > 6)) continue; if (Math.hypot(p.x - s.x, p.z - s.z) < s.r + 0.35 && p.y - (s.y > 1 ? TOP : 0) < 2.4) { if (s.prop) { if (f.soft === s) continue; const k = this.world.props.meet(s, f); if (k < 1) { f.v.x *= k; f.v.z *= k; if (!s.off) { f.soft = s; const a = Math.atan2(p.x - s.x, p.z - s.z); f.v.x += Math.sin(a) * 1.6; f.v.z += Math.cos(a) * 1.6; f.v.y *= 0.4; } } continue; } const D_ = this.world.dummies.find(d => d.solid === s); if (D_) { this.breakDummy(D_); f.v.multiplyScalar(0.45); if (f.alive && (f.hp -= 16) <= 0) { f.hp = 1; this.strike(f, 5, f.v.x, f.v.z, 4, { sfx: null }); } this.score += 50; } else { hitWall('x'); f.v.z *= -0.3; p.z = o.z; const l = Math.hypot(s.x - o.x, s.z - o.z) || 1, ax = (s.x - o.x) / l, az = (s.z - o.z) / l, bell = s.z === BELL.z; if (!bell && this.lean(f, o, ax, az, vx * ax + vz * az)) return; if (s.z === BELL.z && !this.world.ring) { this.gong(0.5); this.world.ring = 1; } } } }
    if (f.bowl && Math.hypot(f.v.x, f.v.z) > 4) for (const e of this.foes) if (e !== f && e.alive && e.state !== 'fly' && e.state !== 'perch' && e.state !== 'down' && !e.boss && e.p.distanceTo(p) < 1) { this.strike(e, 8, f.v.x, f.v.z, 5.5, { fling: true, up: 3.6, sfx: 'kick' }); if (f.kind === 'bomber') f.fuse ||= 0.05; f.v.x *= 0.6; f.v.z *= 0.6; }
    if (p.y <= G.y || p.y < -12) {
      if (G.kind === 'water') { this.fx.splash(p.x, here.waterY, p.z); play('splash'); this.out(f, here.water); }
      else if (G.kind === 'bush' || G.kind === 'abyss') { if (G.kind === 'bush') { this.fx.leaves(p.x, G.y, p.z); play('thud'); } this.out(f, here.air); }
      else { p.y = G.y; const v = -f.v.y; this.fx.dust(p.x, G.y, p.z, 7, 1); this.say('thud', p); this.world.props?.land(p.x, p.z, f.v.x, f.v.z); this.tracks.fall(p.x, p.z, f.yaw, this.fx); if (v > 9 && f.alive && !f.soft) { f.hp -= (v - 8) * 6; if (f.hp <= 0) { f.alive = false; this.kills++; this.score += 150; this.ui.hud(this); } } f.v.y = 0; f.v.x *= 0.5; f.v.z *= 0.5; if (G.kind === 'stairs') { f.v.z += 3; f.v.x *= 0.4; } f.roll = 0; f.go(f.alive ? 'down' : 'dead', 0.1); }
    }
  }
  /** Struck out of the air at the right moment, it goes home. */
  sendBack(k) { const f = k.by, P = this.pl.p, to = f?.used ? AT.copy(f.p).setY(f.p.y + 1.1) : AT.copy(k.p).addScaledVector(k.v, -1); k.v.subVectors(to, k.p).setLength(20); k.back = true; k.t = 0; this.pl.yaw = Math.atan2(k.v.x, k.v.z); this.pl.turned = true; this.pl.inv = 0.3; this.pl.chi = Math.min(100, this.pl.chi + 12 * this.chiRate); this.score += 60; this.slow = 0.3; play('parry'); this.fx.hit(k.p.x, k.p.y, k.p.z); this.ui.pop('Sent back'); this.ui.hud(this); this.ui.parried?.(); }
  knife(f, off, bolt) {
    if (!this.knifeGeo) { this.knifeGeo = new THREE.ConeGeometry(0.035, 0.34, 4); this.knifeGeo.rotateX(Math.PI / 2); this.knifeMat = new THREE.MeshStandardMaterial({ color: '#dfe6ea', roughness: 0.35 }); }
    const V0 = bolt ? 17 : 13, mesh = bolt ? arrowMesh() : new THREE.Mesh(this.knifeGeo, this.knifeMat), P = this.pl.p, a = f.yaw + off, p = V(f.p.x + Math.sin(a) * 0.6, f.p.y + 1.35, f.p.z + Math.cos(a) * 0.6), t = Math.max(0.2, Math.hypot(P.x - p.x, P.z - p.z) / V0); mesh.castShadow = true; this.scene.add(mesh); this.knives.push({ mesh, p, v: V(Math.sin(a) * V0, (P.y + 1.1 - p.y) / t, Math.cos(a) * V0), t: 0, by: f, bolt, dmg: bolt ? f.dmg : 9 }); this.say('swing', f.p, { rate: 1.5 });
  }
  fling(dt) { for (const k of this.knives) { k.t += dt; if (k.done) k.v.y -= 16 * dt; k.p.addScaledVector(k.v, dt); k.mesh.position.copy(k.p); k.mesh.lookAt(k.p.x + k.v.x, k.p.y + k.v.y, k.p.z + k.v.z); const P = this.pl.p; if (k.back) { for (const e of this.foes) if (e.alive && !HIDDEN[e.state] && Math.hypot(k.p.x - e.p.x, k.p.z - e.p.z) < 0.6 && k.p.y > e.p.y && k.p.y < e.p.y + 2) { this.strike(e, 30, k.v.x, k.v.z, 5, { noChi: true }); k.t = 9; break; } } else if (k.bolt && !k.done && camHits(k.p.x, k.p.y, k.p.z)) { k.t = 9; this.say('wood', k.p, { gain: 0.5, rate: 1.5 }); } else if (!k.done && Math.hypot(k.p.x - P.x, k.p.z - P.z) < 0.5 && k.p.y > P.y && k.p.y < P.y + 1.8) { if (this.hurt(k.dmg, { x: k.p.x - k.v.x, z: k.p.z - k.v.z }, { kb: 2.5, shot: k })) k.t = 9; } if (k.t > 2.5) this.scene.remove(k.mesh); } this.knives = this.knives.filter(k => k.t <= 2.5); }
  out(f, text) { if (f.alive) { this.kill(f, 0, 0, 0, { gone: true }); this.ui.pop(text); } else { this.ringouts++; this.score += 100; f.used = false; f.state = 'gone'; f.rig.root.visible = false; } f.used = false; f.rig.root.visible = false; }
  gong(power = 1) {
    this.mission?.bell?.(this, power); play('gong'); this.shake(0.7 * power); this.fx.ring(BELL.x, TOP + 0.1, BELL.z, 14, 0.9, '#ffe2a0'); this.fx.ring(BELL.x, TOP + 1.6, BELL.z, 11, 0.7, '#ffe2a0');
    for (const f of this.foes) if (f.alive && f.p.y > 6 && f.p.distanceTo(this.pl.p) < 40) { if (f.boss) { if (f.state !== 'perch') { f.stunT = 4.2 * power; f.warn = 0; this.ui.pop('Staggered'); } } else if (f.state !== 'perch') { const dx = f.p.x - BELL.x, dz = f.p.z - BELL.z; this.strike(f, 10 * power, dx, dz, 4.5, { fling: true, up: 4, sfx: null, noChi: true }); } }
  }
  logHits() {
    const W = this.world; if (Math.abs(W.swingV) < 0.7 || Math.abs(W.swing) > 0.75) return; const z = LOG.z - Math.sin(W.swing) * LOG.len, y = LOG.pivot - Math.cos(W.swing) * LOG.len, s = -Math.sign(W.swingV);
    for (const f of this.foes) if (f.alive && f.state !== 'fly' && f.state !== 'perch' && Math.abs(f.p.x) < 1 && Math.abs(f.p.z - z) < 1.8 && f.p.y < y && f.p.y > y - 2.4) { if (f.logT > this.clock) continue; f.logT = this.clock + 0.7; play('slam'); this.shake(0.4); this.stop = 0.07; if (f.boss) f.stunT = Math.max(f.stunT, 1.6); this.strike(f, 45, (Math.random() - 0.5) * 0.4, s, 14, { fling: true, up: 5.5, big: true }); }
  }

  // ---------- camera ----------
  camera_(dt) {
    const c = this.cam, P = this.pl, t = c.look;
    if (this.cut) { const S = this.cut, q = S.shots[S.i], k = clamp(S.t / q.sec, 0, 1), e = k * k * (3 - 2 * k) * 0.6 + k * 0.4, m = (a, b) => a.map((v, i) => lerp(v, (b || a)[i], e)), a = m(q.at, q.at2), b = m(q.to, q.to2); input.lookX = input.lookY = 0; this.camera.position.set(...a); this.camera.lookAt(...b); return; }
    if (this.mode === 'title') { const a = 0.35 + Math.sin(this.clock * 0.13) * 0.3; c.pos.set(P.p.x + Math.sin(a) * 5.4 + 0.6, 1.25, P.p.z + Math.cos(a) * 5.4); t.set(P.p.x + (this.camera.aspect > 1.9 ? -2.3 : this.camera.aspect > 1 ? -1.5 : 0), 1.85, P.p.z); this.camera.position.copy(c.pos); this.camera.lookAt(t); return; }
    if (input.lookX || input.lookY) { c.yaw -= input.lookX; c.pitch = clamp(c.pitch + input.lookY, -0.22, 0.95); input.lookX = input.lookY = 0; c.idle = 0; } else c.idle += dt;
    const sp = Math.hypot(P.v.x, P.v.z); if (c.idle > (input.touch ? 0.6 : 2.2) && P.state === 'move' && sp > 2) { const k = wrap(P.yaw - c.yaw); if (Math.abs(k) < 2.5) c.yaw += k * dt * 1.1; }
    if (c.focus > 0 && this.boss) { c.focus -= dt; c.yaw = turn(c.yaw, Math.atan2(this.boss.p.x - P.p.x, this.boss.p.z - P.p.z), dt * 4); }
    if (c.gaze) { if ((c.gaze.t -= dt) > 0) { c.yaw = turn(c.yaw, Math.atan2(c.gaze.x - P.p.x, c.gaze.z - P.p.z), dt * 5); c.idle = 0; } else c.gaze = null; } // something worth turning his head for
    if (P.state === 'dead' || (this.ended && P.state === 'calm')) c.yaw += dt * 0.25;
    const st = ground(P.p.x, P.p.z, G).kind === 'stairs' && !P.air ? 0.1 * Math.cos(c.yaw) : 0, pitch = clamp(c.pitch + st, -0.3, 1), wide = this.alive > 4 ? 0.8 : 0, fit = this.camera.aspect < 1 ? 1.35 : 1, bossOn = this.boss?.alive ? 1 : 0; c.dist = lerp(c.dist, (3.9 + wide + bossOn) * fit, dt * 2);
    const tx = P.p.x, ty = P.p.y + 1.42, tz = P.p.z; t.x = lerp(t.x, tx, Math.min(1, dt * 14)); t.y = lerp(t.y, ty, Math.min(1, dt * 9)); t.z = lerp(t.z, tz, Math.min(1, dt * 14)); if (t.distanceTo(P.p) > 9) t.set(tx, ty, tz);
    const cp = Math.cos(pitch), dx = -Math.sin(c.yaw) * cp, dy = Math.sin(pitch), dz = -Math.cos(c.yaw) * cp; let L = 0.6; while (L < c.dist && !lensHits(t.x + dx * (L + 0.25), t.y + dy * (L + 0.25), t.z + dz * (L + 0.25))) L += 0.12; c.len = c.len === undefined || L < c.len ? L : lerp(c.len, L, Math.min(1, dt * 4));
    if (this.gone) { t.y = Math.max(t.y - dt * 2, -8); }
    c.shake = Math.max(0, c.shake - dt * 1.9); const q = c.shake * c.shake * 0.34, n = () => (Math.random() - 0.5) * q; this.camera.position.set(t.x + dx * c.len + n(), t.y + dy * c.len + n(), t.z + dz * c.len + n()); this.camera.lookAt(t.x, t.y + 0.12, t.z); frame(this);
  }
  /** Story scene: a few slow shots with a line each. The world keeps moving. */
  playCut(shots, then) { this.cut = { shots, i: 0, t: 0, then }; this.ui.scene(true); this.ui.caption(shots[0].say); }
  endCut() { if (!this.cut) return; const then = this.cut.then; this.cut = null; this.ui.scene(false); input.clear(); const c = this.cam; c.len = undefined; c.look.copy(this.pl.p); c.look.y += 1.4; then ? then() : this.mission?.begin?.(this); }
  update(real) {
    this.clock = (this.clock || 0) + real; tend(this, real); this.pulse(real); let dt = real; if (this.slow > 0) { this.slow -= real; dt *= 0.32; } if (this.stop > 0) { this.stop -= real; dt *= 0.04; }
    if (this.cut && (this.cut.t += real) > this.cut.shots[this.cut.i].sec) { this.cut.t = 0; if (++this.cut.i >= this.cut.shots.length) this.endCut(); else this.ui.caption(this.cut.shots[this.cut.i].say); }
    this.dt = dt; if (this.ended) this.mission?.h?.after?.(dt); if (!this.cut) this.flow(dt); else this.mission?.idle?.(this, dt); this.busy = 0; for (const f of this.foes) if (f.alive && ['wind', 'claw', 'reach', 'hold', 'crouch', 'pounce'].includes(f.state)) this.busy++;
    this.player(dt); for (const f of this.foes) if (f.used) this.foe(f, dt); this.corpses(dt); this.fire(dt); if (this.knives.length) this.fling(dt); this.logHits(); if (this.world.update(dt, this.camera.position) === 'gong') this.gong(); this.world.props?.update(dt, this); this.tracks.update(dt, this); this.fx.update(dt); this.camera_(real); this.reach = within(this); this.ui.hand(this.pl.load ? 'Throw' : this.reach ? 'Lift' : 'Block', this.alive > 0);
    let n = 0; if (this.mode !== 'title') for (const f of this.foes) if (n < 3 && f.alive && f.warn > 0 && !this.cut) { const a = wrap(this.cam.yaw - Math.atan2(f.p.x - this.pl.p.x, f.p.z - this.pl.p.z)); if (Math.abs(a) > 0.75) this.ui.threat(n++, a); } while (n < 3) this.ui.threat(n++, null);
    if (this.boss) this.ui.bossHp(this.boss.hp / this.boss.max); const p = this.pl.p, L = this.light, s = 17 / L.shadow.mapSize.x, B = this.sunAxes ||= [V(13, 0, 15).normalize(), V(-15, 24, 13).cross(V(13, 0, 15)).normalize()], T = L.target.position.copy(p); T.y += 0.8; for (const a of B) { const d = T.dot(a); T.addScaledVector(a, Math.round(d / s) * s - d); } L.position.copy(T).add(this.sun ||= V(-15, 24, 13)); L.target.updateMatrixWorld(); // moves in whole shadow texels, so edges never crawl
  }
}
