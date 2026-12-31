// The story, mission by mission: where it happens, what must be done, and what each star asks for.
import * as THREE from 'three';
import { Rig, gait, stepLength, D } from './fighter.js';
import { ground, here } from './places.js';
import { DOORS, RIVER, WELL } from './village.js';
import { LANTERNS, SPAN, CLEAR, mid } from './forest.js';
import { TOP, STAIR } from './world.js';
import { Cart } from './ox.js';
import { Kit } from './kit.js';
import { play, setIntensity } from './audio.js';
import { pose } from './poses.js';
import { Brother, shareOut } from './brothers.js';
import { Barricade } from './barricade.js';
import { Secrets } from './secrets.js';
import { clamp, lerp } from './art.js';
import { NORTH } from './north.js';
import { FAR } from './far.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a), G = {}, gone = (o, scene) => { scene.remove(o); };
const clock = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`, far = (g, x, z) => Math.hypot(g.pl.p.x - x, g.pl.p.z - z);

export const CHAPTERS = ['The Burning Village', 'The Bamboo Forest', 'The Mountain Temple', 'The Black River', 'Under the Mountain', 'The White Pass', 'The Red Desert', 'The Drowned Harbour', 'The Night Market', 'The Fire Mountain', 'The Palace Above the Clouds'];
/** What stars bring, in order. */
export const GIFTS = [
  { n: 3, name: 'Strong heart', text: 'More health' }, { n: 6, name: 'Iron staff', text: 'Every blow hits harder' }, { n: 9, name: 'Falling Mountain', text: 'Jump, then strike: a higher leap and a far wider crash' }, { n: 13, name: 'Iron body', text: 'Even more health' },
  { n: 17, name: 'Echo Strike', text: 'The fourth blow runs on through the ground' }, { n: 22, name: 'Golden staff', text: 'Harder still, and chi fills faster' }, { n: 28, name: 'Dragon chi', text: 'Releasing chi heals you' },
  { n: 36, name: 'Winter heart', text: 'More health again' }, { n: 44, name: 'Jade staff', text: 'The hardest blows of all' }, { n: 53, name: 'Second breath', text: 'Once in every mission, you get up again' }, { n: 62, name: 'Quiet mind', text: 'Chi fills twice as fast' },
  { n: 72, name: 'Desert heart', text: 'The sun gave you more health' }, { n: 82, name: 'Swift feet', text: 'You run faster' }, { n: 93, name: 'Sea staff', text: 'Every blow lands with the weight of a wave' }, { n: 105, name: 'Thunder block', text: 'Turning a blow aside throws back everyone near' }, { n: 118, name: 'Burning staff', text: 'Blows that throw the dead can set them alight' }, { n: 132, name: 'Heart of the sky', text: 'More health than any monk before you' },
];
export const perks = n => ({ hp: n >= 132 ? 240 : n >= 72 ? 210 : n >= 36 ? 180 : n >= 13 ? 150 : n >= 3 ? 125 : 100, dmg: n >= 93 ? 1.7 : n >= 44 ? 1.5 : n >= 22 ? 1.3 : n >= 6 ? 1.15 : 1, staff: n >= 44 ? 3 : n >= 22 ? 2 : n >= 6 ? 1 : 0, dive: n >= 9, echo: n >= 17, breath: n >= 53, chi: n >= 62 ? 2 : n >= 22 ? 1.4 : 1, mend: n >= 28 ? 35 : 0, speed: n >= 82 ? 1.1 : 1, ring: n >= 105, fire: n >= 118 });

/** What each leading figure of the first three chapters leaves him: a move he can use from then on. i: the mission. */
export const LEARNED = [
  { i: 3, id: 'quake', name: 'The Butcher’s Weight', text: 'Jump, then Kick: come down so hard that the ground breaks' }, { i: 7, id: 'veil', name: 'The Masked Step', text: 'Roll, then Block at once: vanish, and strike from behind' }, { i: 11, id: 'toll', name: 'The Abbot’s Bell', text: 'Your great blow ends in a bell stroke that throws everyone down' },
];
export const learned = stars => Object.fromEntries(LEARNED.map(l => [l.id, !!stars[l.i]?.[0]]));

const loose = o => pose({ off: [1, 1], ...o }), RIDE = loose({ hip: [0, 0.5, 0], hr: [0.15, 0, 0], ch: [0.3, 0, 0], hd: [-0.1, 0.35, 0.1], hL: [0.17, 0.12, 0.42], hR: [-0.17, 0.12, 0.42], fL: [0.36, 0.3, 0.42, 0.5], fR: [-0.36, 0.3, 0.42, 0.5] }), COWER = loose({ hip: [0, 0.52, -0.05], hr: [0.2, 0, 0], ch: [0.55, 0, 0], hd: [-0.5, 0, 0.05], hL: [0.1, 0.18, 0.26], hR: [-0.1, 0.18, 0.26], fL: [0.14, 0.08, 0.1, 0.2], fR: [-0.14, 0.08, -0.06, 0.4] });

/** A frightened villager who runs along a path and is gone. */
class Folk {
  constructor(scene, seed, size = 1) { this.scene = scene; this.rig = new Rig('villager', seed); this.p = V(); this.yaw = 0; this.phase = 0; this.path = null; this.rig.root.visible = false; this.rig.root.scale.setScalar(size); scene.add(this.rig.root); }
  /** Kept still in one pose, wherever he is. */
  hold(p, dt) { this.rig.root.position.copy(this.p); this.rig.turn.rotation.y = this.yaw; this.rig.set(p, dt); }
  go(x, z, path) { this.p.set(x, ground(x, z, G).y, z); this.path = path.slice(); this.rig.root.visible = true; }
  update(dt) {
    if (!this.path) return; const [x, z] = this.path[0], dx = x - this.p.x, dz = z - this.p.z, d = Math.hypot(dx, dz), sp = 4.3; if (d < 0.5) { this.path.shift(); if (!this.path.length) { this.path = null; this.rig.root.visible = false; } return; }
    this.p.x += dx / d * sp * dt; this.p.z += dz / d * sp * dt; this.p.y = lerp(this.p.y, ground(this.p.x, this.p.z, G).y, Math.min(1, dt * 12)); const a = Math.atan2(dx, dz) - this.yaw; this.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 7); this.phase += sp / stepLength('walk', 'run', 1) * dt;
    this.rig.root.position.copy(this.p); this.rig.turn.rotation.y = this.yaw; this.rig.set(gait('walk', 'run', 1, this.phase), dt);
  }
}

const M = (chapter, title, sub, place, mood, at, star, tale, shots, make) => ({ chapter, title, sub, place, mood, at, star, tale, shots, make });
export const MISSIONS = [
  M(0, 'First Night', 'Reach the village square', 'village', 'night', [0, 12], 'Land 15 blows in one combo', 'A cursed bell rang on the mountain, and the graves answered. The village below is burning.',
    [{ at: [3, 7, 20], at2: [1.5, 5, 12], to: [0, 2, -14], sec: 4.6, say: 'Three nights ago the old bell rang by itself.' }, { at: [-2.5, 1.1, -8], at2: [-1.5, 1.5, -11], to: [6.5, 2.6, -15], sec: 3.8, say: 'Since then, the dead do not stay in the ground.' }, { at: [1.8, 1.3, 8.6], at2: [1.2, 1.5, 9.4], to: [0, 1.4, 12], sec: 3.4, say: 'One monk came down the road to meet them.' }],
    (g, s) => { g.world.burn(1); g.tokens = 2; const B = g.bring('butcher'), burst = l => { for (const [x, z] of l) { const f = g.put('walker', x, z, Math.atan2(g.pl.p.x - x, g.pl.p.z - z)); if (!f) continue; f.go('dig', 0.01); f.t = rnd(-0.25, 0.25); f.p.y -= 1.6; g.fx.dust(x, f.p.y + 1.6, z, 12, 1.4, '#7a6248'); g.fx.ring(x, f.p.y + 1.6, z, 1.6, 0.4, '#d8b890'); g.say('stone', { x, z, scale: 1 }, { rate: 0.7 }); } setIntensity(1); play('groan', { far: 5 }); }; return {
      *run() {
        // the first half minute: a house comes down beside him, and the ground opens
        const h = DOORS[1]; g.ui.goal('Go up the street'); g.ui.tip('move'); yield () => g.pl.p.z < 2.4; g.bounds = [-6, 14]; g.cam.gaze = { x: h.x, z: h.z, t: 2.4 }; play('wood', { rate: 0.6 }); g.shake(0.3); yield 0.55; g.world.crash(); play('heavy', { rate: 0.7 }); play('wood', { rate: 0.75, delay: 0.1 }); g.shake(0.5); yield 0.5;
        play('slam', { rate: 0.7, gain: 1.3 }); play('stone', { rate: 0.8 }); g.shake(0.9); for (let i = 0; i < 26; i++) g.fx.one(h.x + rnd(-0.5, 2.4), rnd(0.2, 2.6), h.z + rnd(-3, 3), rnd(2, 7), rnd(0.5, 4), rnd(-1.5, 1.5), rnd(0.8, 1.7), rnd(0.9, 1.7), i % 2 ? '#4a423c' : '#6d6052', { grow: 2.2, drag: 1.8, al: 0.55 }); for (let i = 0; i < 40; i++) g.fx.one(h.x + rnd(-0.4, 0.8), rnd(0.4, 3), h.z + rnd(-3, 3), rnd(2, 9), rnd(1, 6), rnd(-2, 2), rnd(0.05, 0.13), rnd(0.8, 1.6), i % 3 ? '#ff8a2c' : '#ffd977', { kind: 2, grav: 5, drag: 1, al: 1 }); const v = V(1.4, 1.6, 1.4); for (let i = 0; i < 12; i++) g.world.props.planks.toss(h.x + 0.3, rnd(0.6, 2.4), h.z + rnd(-2.6, 2.6), rnd(1.5, 5.5), rnd(1, 4), rnd(-1, 1), v, i % 2 ? '#3a302a' : '#5b4a40', 9);
        yield 0.9; g.ui.goal('Put them down'); burst([[-2.3, -2.6], [1.5, -3.2], [-0.4, -5.0]]); g.shake(0.4); yield 0.6; yield () => g.clear;
        g.bounds = [-20, 14]; g.ui.goal('Go up the street'); yield () => g.pl.p.z < -8; g.ui.tip('kick'); g.ui.goal('Put them down'); g.send([['roof', 'walker', 2], ['earth', 'walker', 2]]); yield () => g.clear;
        g.bounds = [-34, 14]; g.ui.goal('Go up the street'); yield () => g.pl.p.z < -22; g.grabs = true; g.ui.tip('hold'); g.ui.goal('Put them down'); g.send([['roof', 'leaper', 2], ['earth', 'walker', 3]]); yield () => g.clear;
        g.bounds = [-61, 14]; g.ui.goal('Reach the square'); yield () => g.pl.p.z < -42; g.heal(30); g.bounds = [-61, -40]; g.ui.goal('Clear the square'); g.tokens = 3; g.send([['earth', 'walker', 4], ['roof', 'leaper', 2]]); yield () => g.clear; g.send([['earth', 'walker', 3], ['behind', 'brute', 1]], 2); yield () => g.clear;
        // someone was watching from the bridge
        g.ui.goal(null); setIntensity(0); yield 0.8; const f = g.put('butcher', 0, -64.6, 0, { state: 'patrol', route: [[0, -64.6], [0, -84]], leg: 0, pause: -1.9 }) || B; play('roar', { rate: 0.8, far: 12 }); let over = false; g.playCut([{ at: [2.4, 0.75, -59.2], at2: [1.8, 0.8, -60.9], to: [0, 1.6, -64.6], sec: 3.3, say: 'On the bridge stood one the fire did not trouble.' }, { at: [-1.5, 1.4, -60.8], at2: [-1.2, 1.4, -60.2], to: [0, 1.6, -65], to2: [0, 1.3, -68], sec: 3.1, say: 'He looked at the monk as a man looks at meat. Then he went to wait.' }], () => { over = true; }); yield () => over; f.alive = f.used = false; f.state = 'gone'; f.rig.root.visible = false; yield 0.3;
      }, mark: () => g.clear && !g.ended && g.pl.p.z > -42 && !(g.world.down > 0 && g.kills < 3) ? [0, 1.2, Math.max(-46, g.pl.p.z - 12)] : null, extra: () => g.best >= 15 }; }),
  M(0, 'Trapped', 'Five people are still inside', 'village', 'night', [0, 11], 'Save all five with 45 seconds left', 'The fire is quicker than the dead. Break the doors before the roofs come down.',
    [{ at: [-1, 2.2, -4], at2: [1, 1.8, -7], to: [-7, 1.6, -8], sec: 4.2, say: 'Behind the burning doors, someone is still calling.' }, { at: [2, 6, 13], at2: [0, 4.5, 8], to: [0, 1, -20], sec: 3.8, say: 'Five of them. And very little time.' }],
    (g, s) => {
      g.world.burn(2); g.grabs = true; s.time = 140; s.saved = 0; s.out = 0; s.next = 4; const KEEP = [0, 10.4], doors = DOORS.filter(d => d.burnt), what = ['roof', 'child', 'plain', 'dead', 'barred'], folk = doors.map((d, i) => new Folk(g.scene, what[i] === 'child' ? 4 : i + 1, what[i] === 'child' ? 0.6 : 1)), child = folk[1]; doors.forEach((d, i) => { d.kind = what[i]; d.folk = folk[i]; if (d.kind === 'barred') d.hp = 5; });
      const goal = () => g.ui.goal(child.mode === 'ride' ? `Carry the child back down the street   ${clock(s.time)}` : child.mode === 'wait' && s.saved >= 4 ? `Pick the child up   ${clock(s.time)}` : `Break the doors  ${s.saved}/5   ${clock(s.time)}`), run = d => d.folk.go(d.folk.p.x || d.x + d.s, d.folk.p.x ? d.folk.p.z : d.z, [[d.x - d.s * 1.6, d.z], [d.s * 1.5, d.z + 3], [d.s * 0.8, 12], [0, 25]]);
      const safe = () => { s.saved++; g.ui.pop(s.saved < 5 ? 'Run!' : 'All five'); play('good'); g.heal(8); }, more = () => { if (++s.out < 5) g.send([['earth', 'walker', 2], ...(s.out > 2 ? [['roof', 'leaper', 1]] : [])]); };
      const kid = dt => { // on his back until something hits him
        const P = g.pl, c = child; if (c.mode === 'ride') { if (['hurt', 'held', 'dead'].includes(P.state)) { c.mode = 'wait'; P.burden = 1; c.sore = 0.8; c.p.set(P.p.x - Math.sin(P.yaw) * 0.5, P.p.y, P.p.z - Math.cos(P.yaw) * 0.5); g.ui.pop('The child fell'); g.say('gasp', { ...c.p, scale: 1 }, { rate: 1.6, gain: 1.4 }); } else if (Math.hypot(P.p.x - KEEP[0], P.p.z - KEEP[1]) < 2) { c.mode = null; P.burden = 1; c.go(P.p.x, P.p.z, [[0, 13], [0, 25]]); safe(); } }
        else if (c.mode === 'wait' && (c.sore = (c.sore || 0) - dt) <= 0 && far(g, c.p.x, c.p.z) < 1.1 && !P.air && P.state === 'move' && !P.load) { c.mode = 'ride'; P.burden = 0.84; c.rig.blend(0.2); g.ui.pop('Hold on'); g.say('cloth', P.p); g.ui.tip('child'); }
        if (c.mode === 'ride') { const r = P.state === 'dodge' ? 0.05 : 0.24, a = P.yaw + P.spin; c.p.set(P.p.x - Math.sin(a) * r, P.p.y + (P.state === 'dodge' ? 0.25 : 0.62), P.p.z - Math.cos(a) * r); c.yaw = a; c.hold(RIDE, dt); } else if (c.mode === 'wait') { c.yaw = Math.atan2(P.p.x - c.p.x, P.p.z - c.p.z); c.hold(COWER, dt); if ((c.cry = (c.cry || 0) - dt) <= 0) { c.cry = 2.4; g.say('gasp', { ...c.p, scale: 1 }, { rate: 1.6 }); } }
      };
      const open = d => {
        d.open = true; if (d.kind === 'child') { child.p.set(d.x - d.s * 0.9, 0, d.z); child.p.y = ground(child.p.x, child.p.z, G).y; child.mode = 'wait'; child.rig.root.visible = true; g.ui.pop('A child!'); more(); return; }
        if (d.kind === 'dead') { g.ui.pop('Not him!'); play('shriek'); g.shake(0.3); d.f = g.put('brute', d.x - d.s * 0.7, d.z, -d.s * Math.PI / 2, { cool: 0.1 }); if (d.f) d.f.go('wind', 0.01); else { run(d); safe(); } more(); return; }
        run(d); safe(); more(); if (d.kind === 'roof') { s.fall = 1.9; g.ui.pop('The roof! Get back!'); play('wood', { rate: 0.6 }); g.shake(0.3); }
      };
      return {
        *run() { g.ui.tip('door'); g.send([['ahead', 'walker', 2]]); yield () => s.saved >= 5; g.ui.goal('Everyone is out'); yield 1.6; },
        tick(dt) {
          folk.forEach(f => f.update(dt)); kid(dt); const D = doors[0], P = g.pl; if (s.fall > 0) { if (Math.random() < dt * 20) g.fx.one(D.x + rnd(-0.4, 0.8), 2.8, D.z + rnd(-2, 2), rnd(0, 1.5), -1, 0, rnd(0.05, 0.12), 0.9, '#ff8a2c', { kind: 2, grav: 6, al: 1 }); if ((s.fall -= dt) <= 0) { g.world.crash(); play('heavy', { rate: 0.7 }); } }
          if (g.world.down >= 0.5 && !s.fell) { s.fell = true; play('slam', { rate: 0.7, gain: 1.3 }); g.shake(0.8); for (let i = 0; i < 24; i++) g.fx.one(D.x + rnd(-0.4, 1.6), rnd(0.2, 2.4), D.z + rnd(-2.6, 2.6), rnd(1, 5), rnd(0.5, 3), rnd(-1, 1), rnd(0.8, 1.6), rnd(0.8, 1.5), i % 2 ? '#4a423c' : '#6d6052', { grow: 2.2, drag: 1.8, al: 0.55 }); const v = V(1.4, 1.6, 1.4); for (let i = 0; i < 10; i++) g.world.props.planks.toss(D.x + 0.3, rnd(0.6, 2.2), D.z + rnd(-2.4, 2.4), rnd(1, 4), rnd(1, 3), rnd(-1, 1), v, '#4a3c33', 9); if (P.p.x < -2.9 && Math.abs(P.p.z - D.z) < 3.4) g.hurt(20, { x: D.x, z: D.z }, { kb: 9 }); for (const f of g.foes) if (f.alive && !HIDE[f.state] && f.p.x < -2.7 && Math.abs(f.p.z - D.z) < 3.4) g.strike(f, 60, 1, 0, 7, { fling: true, up: 4, noChi: true, big: true }); }
          const H = doors[3]; if (H.f && !H.f.alive) { H.f = null; run(H); safe(); }
          if (s.saved >= 5) return; s.time -= dt; goal(); if (s.time <= 0) return g.fail('The roofs came down. Be quicker, and leave the dead behind you.'); s.next -= dt; if (s.next <= 0 && g.alive < 4) { s.next = 7; g.load([[Math.random() < 0.5 ? 'roof' : 'earth', Math.random() < 0.3 ? 'leaper' : 'walker', 2]]); }
          const d = doors.find(q => !q.open && far(g, q.x, q.z) < 7); if (d && (s.cry = (s.cry || 0) - dt) <= 0) { s.cry = 2.6; if (d.kind === 'dead') g.say('groan', { x: d.x, z: d.z, scale: 1 }, { gain: 1.4, rate: 1.2 }); else g.say('gasp', { x: d.x, z: d.z, scale: 1 }, { gain: 1.5, rate: d.kind === 'child' ? 1.6 : 1.25 }); if (d.kind === 'barred' && !s.told) { s.told = true; g.ui.tip('barred'); } }
        },
        after(dt) { folk.forEach(f => f.update(dt)); kid(dt); },
        contact(m, fx, fz) {
          let n = 0; for (const d of doors) { if (d.open || far(g, d.x, d.z) > Math.max(2, m.range - 0.3) || (d.x - g.pl.p.x) * fx + (d.z - g.pl.p.z) * fz < 0.25) continue; n++; g.fx.wood(d.x - d.s * 0.2, 0.4, d.z); play('wood'); play('heavy'); g.shake(0.25); const foot = m.kick || m.up === 5.2; if ((d.hp -= d.kind === 'barred' ? (foot ? 2.6 : 0.6) : m.dmg / 14) <= 0) open(d); } return n; },
        mark() { if (child.mode === 'ride') return [KEEP[0], 1.2, KEEP[1]]; const l = [...doors.filter(d => !d.open), ...(child.mode === 'wait' ? [child.p] : [])].sort((a, b) => far(g, a.x, a.z) - far(g, b.x, b.z)); return l[0] ? [l[0].x, 1.4, l[0].z] : null; }, leave() { folk.forEach(f => gone(f.rig.root, g.scene)); g.pl.burden = 1; }, extra: () => s.time >= 45 };
    }),
  M(0, 'The Ox Cart', 'Bring it over the bridge', 'village', 'dawn', [2.6, 9.5], 'Keep the cart above 70% health', 'The last families leave at dawn, on one cart, behind one tired ox.',
    [{ at: [4.6, 1.5, 1.5], at2: [3.6, 1.3, 3.2], to: [0, 1.2, 7], sec: 4.2, say: 'At first light the last cart was loaded.' }, { at: [7, 5, -60], at2: [5, 4, -62], to: [0, 0.5, -72], sec: 3.6, say: 'Over the river they would be safe. If they got that far.' }],
    (g, s) => {
      g.world.burn(0); g.grabs = true; const cart = new Cart(g.scene), P = V(0, 0, 7.6), body = [0, 1, 2].map(() => ({ x: 0, z: 0, r: 1, h: 1.6 })); here.solids.push(...body); s.hp = 100; s.sp = 0;
      const aim = { p: V(), r: 1.35, hurt(dmg, f) { if (g.ended) return; s.hp -= dmg * 0.26; cart.shake = 1; g.fx.wood(f.p.x + Math.sin(f.yaw) * 0.9, 0.7, f.p.z + Math.cos(f.yaw) * 0.9); g.say('wood', f.p); g.ui.bar('The cart', s.hp / 100); if (s.hp <= 0) g.fail('The cart is broken. Stay close, and pull the dead away from it.'); } };
      const xAt = z => 4.2 * Math.exp(-(((z - WELL.z) / 5.5) ** 2)); const lay = dt => { P.x = xAt(P.z); const yaw = Math.atan2(xAt(P.z - 1) - P.x, -1); P.y = lerp(P.y, ground(P.x, P.z, G).y, Math.min(1, dt * 6)); cart.root.position.copy(P); cart.root.rotation.y = yaw; const fx = Math.sin(yaw), fz = Math.cos(yaw), front = ground(P.x + fx * 1.8, P.z + fz * 1.8, G).y, back = ground(P.x - fx * 1.3, P.z - fz * 1.3, G).y; cart.root.rotation.x = -Math.atan2(front - back, 3.1); [-1.35, 0.6, 1.9].forEach((o, i) => { body[i].x = P.x + fx * o; body[i].z = P.z + fz * o; body[i].r = i ? 0.55 : 1.05; }); aim.p.set(P.x + fx * 0.2, P.y, P.z + fz * 0.2); cart.update(dt, s.sp); g.world.cart = aim.p; }; cart.root.rotation.order = 'YXZ'; P.y = ground(0, 7.6, G).y; lay(0.016);
      const both = (w, a, b, heat) => { g.send([[w, 'walker', a]], heat, { aim }); if (b) g.load([[w === 'behind' ? 'roof' : w, 'leaper', b]]); };
      return {
        *run() {
          g.ui.bar('The cart', 1); g.ui.goal('Stay near the cart'); g.ui.tip('cart'); yield () => P.z < 1; both('roof', 3, 0); yield () => P.z < -13; both('ahead', 3, 1); yield () => P.z < -25; both('roof', 3, 2); yield () => P.z < -36; both('behind', 3, 0); g.load([['ahead', 'brute', 1]], { aim }); yield () => P.z < -50; both('earth', 4, 2, 2); yield () => P.z < -61; both('far', 4, 0, 2); g.load([['behind', 'walker', 2]]); yield () => P.z < -80; },
        tick(dt) { const block = g.foes.some(f => f.alive && !HIDE[f.state] && Math.hypot(f.p.x - aim.p.x, f.p.z - aim.p.z) < 2.9), near = far(g, aim.p.x, aim.p.z) < 9.5; s.sp = lerp(s.sp, block || !near ? 0 : 1.45, Math.min(1, dt * 2.5)); P.z -= s.sp * dt; lay(dt); const want = block ? 'They are on the cart!' : near ? 'Bring the cart over the bridge' : 'Go back to the cart'; if (want !== s.say) { s.say = want; g.ui.goal(want); } },
        idle(dt) { lay(dt); }, mark: () => far(g, aim.p.x, aim.p.z) > 7 ? [aim.p.x, 1.6, aim.p.z] : null, leave() { gone(cart.root, g.scene); here.solids.splice(here.solids.indexOf(body[0]), 3); g.ui.bar(null); }, extra: () => s.hp >= 70 };
    }),
  M(0, 'The Butcher', 'Only stone can stop him', 'village', 'night', [0, -42.5], 'Run him into stone 3 times', 'He fed this village for thirty years. The bell woke his appetite, not his heart.',
    [{ at: [4, 0.8, -52.6], at2: [3, 1.0, -54.4], to: [0, 1.6, -58.4], sec: 4.2, say: 'The butcher was buried with his cleaver.' }, { at: [-3.2, 1.5, -40.2], at2: [-2.4, 1.7, -40.6], to: [0, 1.3, -50], sec: 3.6, say: 'When he runs, he does not look where.' }],
    (g, s) => { g.world.burn(1); g.bring('butcher'); const f = g.put('butcher', 0, -58.4, 0); f.cool = 3; g.bounds = [-61, -40.8]; g.grabs = true; s.n = 0; return {
      *run() { g.meet(f); g.ui.banner('The Butcher', 'Make him charge into the pillars or the well'); g.ui.goal('Defeat the Butcher'); g.ui.tip('butcher'); yield () => !f.alive; g.ui.goal(null); yield 2.4; }, crash() { s.n++; }, extra: () => s.n >= 3 }; }),

  M(1, 'Four Lanterns', 'The dead hate the light', 'forest', 'deep', [mid(11), 11], 'Put down 8 dead in lantern light', 'The road goes on under the bamboo, where even noon is dark.',
    [{ at: [mid(6) + 1, 5, 12], at2: [mid(2), 3, 6], to: [mid(-12), 1, -12], sec: 4.4, say: 'Travellers once kept four lanterns burning here.' }, { at: [LANTERNS[0].x - 2.6, 1.3, LANTERNS[0].z + 2.6], at2: [LANTERNS[0].x - 2, 1.5, LANTERNS[0].z + 2.2], to: [LANTERNS[0].x, 1.4, LANTERNS[0].z], sec: 3.6, say: 'In their light the dead are slow, and weak.' }],
    (g, s) => { s.n = 0; s.k = 0; s.i = 0; g.grabs = true; g.tokens = 3; const L = LANTERNS; return {
      *run() {
        g.ui.tip('light'); for (let i = 0; i < 4; i++) { const l = L[i]; s.i = i; g.bounds = [l.z - 7, 13]; g.ui.goal(`Light the lanterns  ${i}/4`); yield () => far(g, l.x, l.z) < 9; g.send([['earth', 'walker', 2 + (i > 1 ? 1 : 0)], ['ahead', 'leaper', i > 0 ? 1 : 0]]); yield () => l.lit; g.heal(10); g.ui.goal('Fight them in the light'); g.load([['earth', 'walker', 2 + i - (i > 1 ? 1 : 0)], ['ahead', 'shield', i > 1 ? 1 : 0], ['ahead', 'leaper', i > 1 ? 2 : 0], ['ahead', 'brute', i === 3 ? 1 : 0]]); yield 1; yield () => g.clear; } g.ui.goal('The road is lit'); yield 0.8; },
      tick(dt) { for (const f of g.foes) f.lit = f.alive && L.some(l => l.lit && Math.hypot(f.p.x - l.x, f.p.z - l.z) < 6.5); const l = L[s.i], on = !l.lit && far(g, l.x, l.z) < 2.1 && g.pl.state !== 'hurt' && g.pl.state !== 'held'; if (l.lit) return; s.k = clamp(s.k + (on ? dt / 2.6 : -dt / 5), 0, 1); g.ui.bar(s.k > 0 ? 'Lighting the lantern' : null, s.k); if (on && Math.random() < dt * 14) g.fx.hit(l.x, l.y + 1.45, l.z, 0.3); if (s.k >= 1) { s.k = 0; l.lit = true; g.world.light(); g.ui.bar(null); g.ui.pop('Light!'); play('good'); g.fx.ring(l.x, l.y, l.z, 6.5, 0.8, '#ffc46a'); for (const f of g.foes) if (f.alive && Math.hypot(f.p.x - l.x, f.p.z - l.z) < 6.5) g.strike(f, 8, f.p.x - l.x, f.p.z - l.z, 5, { fling: true, up: 3.6, noChi: true }); } },
      killed(f) { if (f.lit) s.n++; }, mark: () => !L[s.i].lit ? [L[s.i].x, 1.6, L[s.i].z] : null, leave() { g.ui.bar(null); }, extra: () => s.n >= 8 }; }),
  M(1, 'The Sleeping Horde', 'Do not wake them', 'forest', 'mist', [mid(11), 11.5], 'Wake no one at all', 'Past the last lantern they lie by the dozen, waiting for the next stroke of the bell.',
    [{ at: [mid(-6) + 2.6, 0.7, -3.5], at2: [mid(-10) + 1.8, 0.8, -6.5], to: [mid(-14), 0.6, -14], sec: 4.6, say: 'So many. All asleep.' }, { at: [mid(-26), 4.5, -20], at2: [mid(-30), 4, -25], to: [mid(-44), 0.6, -44], sec: 3.8, say: 'Walk softly. Keep out of their sight.' }],
    (g, s) => {
      g.sneak = true; g.grabs = true; s.woke = 0; s.near = null; const cones = [], cone = () => { const c = new THREE.Mesh(new THREE.CircleGeometry(6.5, 20, Math.PI / 2 - 0.55, 1.1).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff5a3c', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide })); c.renderOrder = 3; g.scene.add(c); cones.push(c); return c; };
      for (const [o, z, lying] of [[-1.6, -6, 1], [1.9, -13, 0], [-2.3, -19, 0], [0.4, -29, 1], [2.4, -34, 0], [-2.0, -40, 1], [1.2, -49, 0], [-1.9, -54, 0], [1.4, -65, 1]]) g.put('walker', mid(z) + o, z, rnd(0, 6), { state: 'sleep', lying: !!lying, scale: 1 });
      for (const [z, w] of [[-24, 3.2], [-44, 3], [-59, 2.8]]) { const f = g.put('walker', mid(z) - w, z, 0, { state: 'patrol', route: [[mid(z) + w, z], [mid(z) - w, z]] }); if (f) f.cone = cone(); }
      const wake = f => { if (!f.alive || (f.state !== 'sleep' && f.state !== 'patrol')) return; s.woke++; if (f.lying) { f.lying = false; f.go('rise', 0.45); } else f.go('walk', 0.25); f.cool = 0.9; if (f.cone) f.cone.visible = false; g.say('shriek', f.p); if (s.woke === 1) { g.sneak = false; g.ui.pop('Awake!'); } if (s.woke === 4) { g.ui.pop('They are all awake!'); play('roar'); g.foes.forEach(wake); } };
      const noise = r => { for (const f of g.foes) if (f.used && far(g, f.p.x, f.p.z) < r) wake(f); };
      const see = dt => { for (const f of g.foes) if (f.cone) { f.cone.position.set(f.p.x, f.p.y + 0.12, f.p.z); f.cone.rotation.y = f.yaw; f.cone.visible = f.alive && f.state === 'patrol'; } };
      return {
        *run() { g.ui.goal('Reach the rope bridge'); g.ui.tip('sneak'); yield () => g.pl.p.z < -70.5; },
        tick(dt) { see(dt); const P = g.pl; for (const f of g.foes) { if (!f.alive) continue; const d = far(g, f.p.x, f.p.z); if (f.state === 'sleep' && d < (f.lying ? 1.15 : 1.35)) wake(f); else if (f.state === 'patrol') { const a = Math.atan2(P.p.x - f.p.x, P.p.z - f.p.z) - f.yaw; if (d < 1.2 || (d < 6.4 && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.55)) wake(f); } } if (s.woke && !g.sneak && !g.foes.some(f => f.alive && f.state !== 'sleep' && f.state !== 'patrol')) g.sneak = true; },
        idle: see, noise(k) { noise(k === 'dodge' ? 3.4 : 5.5); }, strike(f) { wake(f); }, mark: () => [0, 1.3, -72], leave() { cones.forEach(c => gone(c, g.scene)); for (const f of g.foes) f.cone = null; }, extra: () => s.woke === 0 };
    }),
  M(1, 'The Falling Bridge', 'Run', 'forest', 'mist', [0, -70], 'Send 5 dead into the gorge', 'The ropes are older than the temple, and something is cutting them.',
    [{ at: [9, 5, -78], at2: [6, 3.5, -82], to: [0, -2.5, -115], sec: 4.6, say: 'One bridge crosses the gorge.' }, { at: [1.6, 1.6, -66.5], at2: [1.2, 1.8, -67.5], to: [0, 0.6, -80], sec: 3.2, say: 'It will not carry him twice.' }],
    (g, s) => { g.tokens = 2; s.on = false; const W = g.world; return {
      *run() {
        g.ui.goal('Cross the gorge'); for (const [z, k] of [[-86, 'walker'], [-93, 'walker'], [-94, 'walker'], [-104, 'leaper'], [-112, 'walker'], [-113, 'walker'], [-123, 'brute'], [-134, 'leaper'], [-136, 'walker']]) g.put(k, rnd(-0.5, 0.5), z, 0); yield () => g.pl.p.z < SPAN.z0 - 4; s.on = true; W.fall = SPAN.z0 + 4; g.ui.banner('Run!', 'The bridge is falling'); g.ui.tip('bridge'); g.shake(0.6); play('wood'); play('slam'); g.send([], 2); yield () => g.pl.p.z < SPAN.z1 - 1.5; g.ui.goal('Safe ground'); yield 1.2; },
      tick(dt) { if (!s.on || W.fall < SPAN.z1 - 1) return; const gap = W.fall - g.pl.p.z; W.fall -= dt * (gap > 13 ? 6.5 : gap > 8 ? 3.4 : 2.35); if ((s.c = (s.c || 0) - dt) < 0) { s.c = 0.32; g.say('wood', { x: 0, z: W.fall }, { gain: 0.7, rate: rnd(0.7, 1) }); g.shake(gap < 6 ? 0.22 : 0.08); } },
      mark: () => [0, 1.2, SPAN.z1 - 2], extra: () => g.ringouts >= 5 }; }),
  M(1, 'The Masked One', 'He strikes from behind', 'forest', 'deep', [0, -170.5], 'Throw him off balance 3 times', 'The Abbot’s best student wears a mask now, so the dead do not see him weep.',
    [{ at: [3.4, 1.1, -182.6], at2: [2.6, 1.3, -184], to: [0, 1.35, -187], sec: 4.2, say: 'Who cut the ropes?' }, { at: [-2.4, 1.6, -167.4], at2: [-1.8, 1.7, -167.8], to: [0, 1.3, -180], sec: 3.6, say: 'Someone who learned the staff from the same master.' }],
    (g, s) => { for (const k of ['ninja', 'shade', 'shade2']) g.bring(k); const f = g.put('ninja', 0, -187, 0); f.cool = 2; f.vanish = 4; g.bounds = [-194.2, -168.6]; s.n = 0; g.world.extra = [[-7.5, -176], [7.5, -177], [-8, -188], [7.8, -189]].map(([x, z]) => ({ x, y: ground(x, z, G).y + 0.12, z, s: 0.75, small: true, smoke: 0, light: 46 })); g.world.light(); return {
      *run() { g.meet(f); g.ui.banner('The Masked One', 'When he vanishes, roll. A miss leaves him open.'); g.ui.goal('Defeat the Masked One'); g.ui.tip('mask'); yield () => !f.alive; g.ui.goal(null); yield 2.4; }, crash() { s.n++; }, extra: () => s.n >= 3 }; }),

  M(2, 'The Courtyard', 'They come from every side', 'temple', 'dusk', [0, 6], 'Knock 3 dead into the pond', 'Home. The gate hangs open, and nobody has swept the courtyard.',
    [{ at: [9, 6, 14], at2: [5, 4.5, 11], to: [0, 1.5, -8], sec: 4.4, say: 'The temple where he learned to walk.' }, { at: [6, 1.2, -3], at2: [6.6, 1.4, -4], to: [10.4, 0, -7.5], sec: 3.2, say: 'He would take it back stone by stone.' }],
    (g, s) => { g.grabs = true; g.world.gateTarget = 1; g.bounds = [-11.6, 14.6]; const all = [[-7.6, -4.6, 0.7], [7.4, 1.4, -1.2], [-6.4, 5.2, 1.9]].map(([x, z, yaw], i) => new Brother(g, i + 1, x, z, yaw)), left = () => all.filter(b => b.tied).length, mates = dt => { for (const b of all) b.update(dt, all); }, goal = t => g.ui.goal(left() ? `Cut your brothers loose  ${3 - left()}/3` : t); return {
      *run() {
        g.ui.tip('brothers'); g.tokens = 3; g.send([['wall', 'walker', 4], ['wall', 'leaper', 1]]); yield () => g.clear; g.tokens = 4; g.send([['gate', 'walker', 3], ['gate', 'archer', 1], ['wall', 'leaper', 2], ['gate', 'brute', 1]]); yield () => g.clear; yield () => !left(); g.heal(20); g.ui.banner('Four against the gate', 'Your brothers fight beside you'); yield 1.2;
        g.tokens = 5; g.send([['top', 'walker', 3], ['gate', 'walker', 3], ['gate', 'shield', 1], ['wall', 'bomber', 1], ['wall', 'leaper', 3]], 2); yield () => g.clear; g.send([['gate', 'brute', 2], ['top', 'brute', 1], ['wall', 'walker', 5], ['wall', 'leaper', 2]], 2); yield () => g.clear; g.ui.goal('The courtyard is theirs again'); yield 1.4; },
      tick(dt) { mates(dt); shareOut(g, all); if (!(g.clear && !left() && g.kills > 14)) goal('Retake the courtyard'); }, idle: mates, after: mates, contact(m, fx, fz) { let n = 0; for (const b of all) n += b.struck(g.pl.p, fx, fz, m.range); return n; },
      bot() { const b = all.filter(b => b.tied).sort((a, c) => far(g, a.p.x, a.p.z) - far(g, c.p.x, c.p.z))[0]; return b && g.alive < 3 ? [b.p.x, b.p.z, 'hit'] : null; }, mark() { const b = all.filter(b => b.tied).sort((a, c) => far(g, a.p.x, a.p.z) - far(g, c.p.x, c.p.z))[0]; return b ? [b.p.x, b.p.y + 1.7, b.p.z] : null; }, leave() { all.forEach(b => b.leave()); }, extra: () => g.ringouts >= 3 }; }),
  M(2, 'Hold the Gate', 'Two minutes', 'temple', 'dusk', [0, 6.5], 'Let not one of them inside', 'The young monks are carrying the scrolls out. They need two minutes.',
    [{ at: [3, 2.2, 7], at2: [1.6, 2, 9], to: [0, 1.6, 17], sec: 4, say: 'The gate would not close.' }, { at: [2.6, 3.2, -16], at2: [1.6, 2.6, -13.5], to: [0, 1, 8], sec: 3.4, say: 'So he stood in it.' }],
    (g, s) => {
      g.world.gateTarget = 1; g.tokens = 4; g.grabs = true; s.time = 120; s.leak = 0; s.next = 0.5; const aim = { p: V(0, TOP, -33), r: 0, hurt() {} }, walls = [-3.3, 0, 3.3].map((x, i) => new Barricade(g, x, 9.2, 21 + i)); g.bounds = [-11.6, 14.6];
      const LULL = [[120, 111], [84, 74], [48, 38]], calm = () => LULL.some(([a, b]) => s.time <= a && s.time > b), last = () => s.time <= 20, raid = (k, n) => ['gate', k, n], bare = () => walls.filter(b => !b.up).sort((a, b) => far(g, a.p.x, a.p.z) - far(g, b.p.x, b.p.z))[0];
      return {
        *run() { g.ui.tip('gate'); play('gate'); yield () => s.time <= 0; g.ui.goal('The scrolls are safe'); yield 0.4; },
        tick(dt) {
          if (s.time <= 0) return; s.time -= dt; const u = 1 - s.time / 120, quiet = calm(); g.ui.goal(`${quiet && bare() ? 'Raise the barricades' : last() ? 'Do not let go' : 'Hold the gate'}  ${clock(s.time)}   Let in ${s.leak}/3`); let k = 0; for (const b of walls) { k = Math.max(k, b.build(dt)); b.update(dt); } g.ui.bar(k > 0 ? 'Raising the barricade' : null, k);
          if (quiet !== s.quiet) { s.quiet = quiet; if (quiet) { g.ui.banner(s.time > 100 ? 'They are coming' : 'A moment’s quiet', 'Stand by the timber to raise it'); s.next = 0; } else { play('roar', { gain: 0.6, far: 14 }); setIntensity(1); } }
          if (last() && !s.all) { s.all = true; s.next = 0.6; g.tokens = 5; g.heal(25); g.ui.banner('All of them', 'Twenty seconds'); play('gong', { rate: 0.7 }); play('roar'); g.shake(0.6); setIntensity(2); }
          s.next -= dt; if (!quiet && s.next <= 0 && s.time > 3 && g.alive < (s.all ? 10 : 9)) { const o = { aim, run: true, raid: true }, z = Math.random(); g.say('groan', { x: 0, z: 16, scale: 1 });
            if (s.all) { s.next = 2.6; g.load([raid('walker', 2), raid(z < 0.35 ? 'brute' : z < 0.6 ? 'bomber' : 'leaper', 1)], o); } else { s.next = lerp(5.8, 4.2, u); g.load([raid('walker', 1 + (u > 0.5 ? 1 : 0)), raid(z < 0.4 ? 'leaper' : 'walker', 1)], o); g.load([raid(u > 0.45 && Math.random() < 0.3 ? 'brute' : 'walker', 1)]); } }
          for (const f of g.foes) if (f.alive && f.raid) {
            if (f.mad > 0) f.mad = Math.min(f.mad, 1.6); const b = f.in || f.p.z < 8.4 ? null : walls.filter(b => b.up).sort((a, b) => Math.abs(a.p.x - f.p.x) - Math.abs(b.p.x - f.p.x))[0]; f.aim = b || aim; f.run = !b; // whatever stands in the way comes down first
            if (!f.in && f.p.z < -13) { f.in = true; s.leak++; g.ui.pop('One got inside'); play('hurt'); if (s.leak >= 3) g.fail('Three of them reached the scrolls. Stay between the gate and the stairs.'); } if (f.in && f.p.z < -29) { f.alive = f.used = false; f.rig.root.visible = false; } }
        },
        burst(p) { for (const b of walls) if (b.up && Math.hypot(b.p.x - p.x, b.p.z - p.z) < 3) b.hurt(60); }, bot() { const b = calm() && bare(); return b ? [b.p.x, b.p.z - 1.1] : null; },
        mark: () => { const b = calm() && bare(); if (b) return [b.p.x, 1.4, b.p.z]; const f = g.foes.filter(f => f.alive && f.run && !f.in && f.p.z < 9).sort((a, b) => a.p.z - b.p.z)[0]; return f ? [f.p.x, f.p.y + 1.2, f.p.z] : null; }, leave() { walls.forEach(b => b.leave()); g.ui.bar(null); }, extra: () => s.leak === 0 };
    }),
  M(2, 'The Great Stairs', 'Mind the stones', 'temple', 'dusk', [0, -8], 'Never be hit by a boulder', 'Two hundred steps. Something heavy is waiting at the top of them.',
    [{ at: [3, 0.8, -7], at2: [2, 1.0, -9.5], to: [0, 7, -28], sec: 4.2, say: 'The stairs had never seemed so long.' }, { at: [4, TOP + 2.2, -34], at2: [3, TOP + 1.8, -33], to: [0, TOP - 3, -22], sec: 3.4, say: 'Up there, they were pushing the old stones loose.' }],
    (g, s) => {
      s.hits = 0; s.next = 2.2; s.go = false; const K = new Kit(12), rocks = [0, 1, 2, 3, 4, 5].map(i => { K.rock(0, 0, 0, 0.72, 0.68, 0.74, ['#8d8a80', '#7d7a72', '#98948a'][i % 3]); const m = K.mesh(); m.visible = false; g.scene.add(m); return { m, on: false, p: V(), v: V(), q: new THREE.Quaternion() }; }), ax = V(), dq = new THREE.Quaternion(); g.world.rocks = rocks;
      const roll = dt => { for (const b of rocks) { if (!b.on) continue; b.t += dt; const down = b.p.z < STAIR.z0 && b.p.z > STAIR.z1; b.v.z += (down ? 5.2 : -2.4) * dt; b.v.z = clamp(b.v.z, 0, 9.5); b.v.y -= 20 * dt; b.p.addScaledVector(b.v, dt); if (Math.abs(b.p.x) > 3.5) { b.v.x *= -1; b.p.x = Math.sign(b.p.x) * 3.5; } const y = ground(b.p.x, b.p.z, G).y + 0.66; if (b.p.y < y) { b.p.y = y; if (b.v.y < -3) { g.fx.dust(b.p.x, y - 0.6, b.p.z, 5, 1); g.say('stone', b.p, { gain: 0.8 }); } b.v.y = down ? rnd(0.5, 2.6) : 0; } b.q.premultiply(dq.setFromAxisAngle(ax.set(b.v.z, 0, -b.v.x).normalize(), Math.hypot(b.v.x, b.v.z) / 0.7 * dt)); b.m.position.copy(b.p); b.m.quaternion.copy(b.q);
        const P = g.pl; if (!b.hit && Math.hypot(P.p.x - b.p.x, P.p.z - b.p.z) < 1.0 && P.p.y < b.p.y + 0.45 && b.v.z > 1.5) { if (g.hurt(14, b.p, { kb: 9 })) { b.hit = true; s.hits++; play('heavy'); } } for (const f of g.foes) if (f.alive && f.state !== 'fly' && f.state !== 'down' && b.v.z > 2 && Math.hypot(f.p.x - b.p.x, f.p.z - b.p.z) < 1.0 && Math.abs(f.p.y - b.p.y) < 1.6) g.strike(f, 22, b.v.x, b.v.z, 8, { fling: true, up: 4.5, big: true, noChi: true }); if (b.p.z > 7 || (b.t > 1 && b.v.z < 0.4)) { b.on = false; b.m.visible = false; g.fx.dust(b.p.x, b.p.y - 0.5, b.p.z, 16, 1.4); g.fx.wood(b.p.x, b.p.y - 0.5, b.p.z); g.say('stone', b.p); } } };
      return {
        *run() { g.tokens = 4; g.ui.goal('Climb the stairs'); g.ui.tip('rocks'); s.go = true; g.send([['top', 'walker', 4]]); yield () => g.pl.p.z < -16; g.load([['top', 'walker', 2], ['top', 'leaper', 1]]); yield () => g.pl.p.z < -23; g.load([['top', 'leaper', 2]]); yield () => g.pl.p.z < -29.6; s.go = false; g.bounds = [-50, -30.6]; g.ui.goal('Silence the stone pushers'); g.heal(20); g.send([['rail', 'brute', 3], ['rail', 'walker', 3], ['rail', 'leaper', 2]], 2); yield () => g.clear; },
        tick(dt) { roll(dt); if (!s.go || g.pl.p.z < STAIR.z1 + 3) return; s.next -= dt; if (s.next <= 0) { s.next = rnd(1.6, 2.3); const b = rocks.find(r => !r.on); if (b) { Object.assign(b, { on: true, hit: false, t: 0 }); b.p.set(Math.random() < 0.45 ? clamp(g.pl.p.x, -3.2, 3.2) : rnd(-3.2, 3.2), TOP + 0.7, STAIR.z1 - 0.8); b.v.set(rnd(-0.6, 0.6), 0, 3.4); b.m.visible = true; g.say('stone', b.p, { gain: 1.4, rate: 0.75 }); } } },
        mark: () => g.pl.p.z > -30 ? [0, TOP + 1, -31.5] : null, leave() { rocks.forEach(r => gone(r.m, g.scene)); }, extra: () => s.hits === 0 };
    }),
  M(2, 'The Last Bell', 'The Hollow Abbot', 'temple', 'blood', [0, -31.5], 'Ring the bell 4 times', 'He rang it to bring back one student. It brought back everyone but her.',
    [{ at: [5, TOP + 2.4, -36], at2: [3.4, TOP + 2, -37.5], to: [0, TOP + 2.6, -44], sec: 4.6, say: 'There it hung. The bell that would not let the dead rest.' }, { at: [2.2, TOP + 1.2, -34.4], at2: [1.7, TOP + 1.4, -34], to: [0, TOP + 1.5, -31.5], sec: 3.6, say: '“Master. It is time to stop.”' }],
    (g, s) => { s.n = 0; g.grabs = true; g.tokens = 3; g.world.gateTarget = 1; g.bounds = [-52, -30.4]; return {
      *run() { g.ui.banner('The Hollow Abbot', 'Only the bell can stagger him'); g.ui.goal('Ring the bell, then strike'); g.ui.tip('log'); g.send([['boss', 'boss', 1]], 2); yield () => g.boss; yield () => !g.boss.alive; g.ui.goal(null); yield 3; }, bell(p) { if (p >= 1) s.n++; }, extra: () => s.n >= 4 }; }),
  ...NORTH,
  ...FAR,
];
const HIDE = { perch: 1, smoke: 1, dig: 1, fly: 1, down: 1, rise: 1 };

/** One attempt at a mission: feeds the game's events to the script above. */
export class Mission {
  constructor(i) { this.i = i; this.def = MISSIONS[i]; for (const k of ['contact', 'killed', 'noise', 'strike', 'crash', 'bell', 'fell', 'parried', 'burst']) this[k] = (g, ...a) => this.h[k]?.(...a); this.contact = (g, ...a) => (this.h.contact?.(...a) || 0) + (this.hidden?.contact(...a) || 0); }
  place(g) { const [x, z, yaw = Math.PI] = this.def.at; g.pl.p.set(x, 0, z); g.pl.yaw = g.cam.yaw = yaw; this.s = {}; this.it = null; this.w = 0; this.h = this.def.make(g, this.s); this.hidden = new Secrets(g, this.i); }
  begin(g) { g.ui.banner(this.def.title, this.def.sub); }
  step(g, dt) { this.h.tick?.(dt); this.hidden?.update(dt); if (g.ended || g.fin) return; this.it ||= this.h.run(); const w = this.w; if (typeof w === 'number') { if ((this.w -= dt) > 0) return; } else if (!w()) return; const r = this.it.next(); if (r.done) g.win(); else this.w = r.value; }
  idle(g, dt) { this.h.idle?.(dt); }
  mark(g) { return g.ended || g.cut ? null : this.h.mark?.() || null; }
  leave() { this.h?.leave?.(); this.hidden?.leave(); }
  /** Which stars this attempt earned. */
  stars(g) { return [1, g.pl.hp >= g.pl.max / 2 ? 1 : 0, this.h.extra() ? 1 : 0]; }
  get asks() { return ['Complete the mission', 'Finish with half your health or more', this.def.star]; }
}
