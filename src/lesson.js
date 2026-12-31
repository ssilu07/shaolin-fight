// Training in the courtyard: one move at a time, and each step waits until the hand has done it.
import { Mission } from './missions.js';
import { play } from './audio.js';
import { input } from './input.js';
import { clamp } from './art.js';

const far = (g, x, z) => Math.hypot(g.pl.p.x - x, g.pl.p.z - z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/** Each step: its name, what to do, the keys for it, the words for a phone, and the button that is new. */
const STEPS = [
  { id: 'move', title: 'Walk', text: 'Go to the arrow', keys: ['W', 'A', 'S', 'D'], touch: 'Drag your left thumb', need: 1 },
  { id: 'look', title: 'Look around', text: 'Turn the view', keys: ['Mouse'], touch: 'Drag your right thumb', need: 1 },
  { id: 'attack', title: 'Strike', text: 'Break a wooden post', keys: ['Click', 'J'], touch: 'Tap Strike', need: 3, pad: 'attack' },
  { id: 'kick', title: 'Kick', text: 'Send him flying', keys: ['Right click', 'K'], touch: 'Tap Kick', need: 2, pad: 'kick' },
  { id: 'dodge', title: 'Roll', text: 'He glows red before he hits. Roll away', keys: ['Shift'], touch: 'Tap Roll', need: 2, pad: 'dodge' },
  { id: 'guard', title: 'Block and counter', text: 'Block just as he swings, then strike', keys: ['Q', 'Click'], touch: 'Tap Block, then Strike', need: 2, pad: 'guard' },
  { id: 'dive', title: 'Jump strike', text: 'Jump, then strike in the air', keys: ['Space', 'Click'], touch: 'Tap Jump, then Strike', need: 1, pad: 'jump' },
  { id: 'grab', title: 'Break free', text: 'When one holds you, strike fast', keys: ['Click', 'J'], touch: 'Tap Strike fast', need: 1, pad: 'attack' },
  { id: 'chi', title: 'Chi', text: 'The second bar is full. Let it out', keys: ['E'], touch: 'Tap Chi', need: 1, pad: 'chi' },
  { id: 'fight', title: 'Fight', text: 'Put them all down', keys: [], touch: '', need: 1 },
];

function make(g, s) {
  const P = g.pl, posts = g.world.dummies, foes = () => g.foes.filter(f => f.alive); let step = null; Object.assign(s, { n: 0, i: -1, look: 0, yaw: g.cam.yaw, f: null, spot: null, was: '', held: false, turn: null, known: [] });
  /** A dead man a few steps in front of the camera; or, with a wall there, out in the open yard, and the view turns to him. */
  const bring = (side = 0, d = 5) => { let a = g.cam.yaw + side; const inside = () => Math.abs(P.p.x + Math.sin(a) * d) < 9.5 && Math.abs(P.p.z + Math.cos(a) * d - 3) < 8; if (!inside()) { a = Math.atan2(-P.p.x, 3 - P.p.z) + side * 0.3; if (!side) s.turn = a - 0.3; /* a little to one side, so the monk does not hide him */ } const x = clamp(P.p.x + Math.sin(a) * d, -10, 10), z = clamp(P.p.z + Math.cos(a) * d, -5, 11), f = g.put('walker', x, z, Math.atan2(P.p.x - x, P.p.z - z)); if (f) { f.cool = 99; f.grabCool = 99; g.puff(f.p); g.say('groan', f.p); } return f; };
  const show = () => g.ui.lesson({ ...step, i: s.i, of: STEPS.length, n: Math.min(s.n, step.need), known: s.known });
  const did = () => { s.n++; play('good'); show(); }, begin = i => { s.i = i; s.n = 0; step = STEPS[i]; if (step.pad && !s.known.includes(step.pad)) s.known.push(step.pad); show(); }, done = () => s.n >= step.need, praise = () => { g.ui.pop('Good'); };
  const dismiss = () => { for (const f of foes()) { g.puff(f.p); f.alive = f.used = false; f.rig.root.visible = false; } if (P.by) g.free(false); s.f = null; };
  return {
    *run() {
      begin(0); s.spot = [0, 1.6, 3.5]; yield done; s.spot = null; praise(); yield 0.8;
      begin(1); s.yaw = g.cam.yaw; yield done; praise(); yield 0.8;
      begin(2); yield done; praise(); yield 1.2;
      begin(3); s.f = bring(); yield done; praise(); yield 1.6; dismiss();
      begin(4); s.f = bring(); yield done; praise(); yield 1; dismiss();
      begin(5); s.f = bring(); yield done; praise(); yield 1.6; dismiss();
      begin(6); s.f = bring(0, 4); yield done; praise(); yield 1.4; dismiss();
      begin(7); s.f = bring(Math.PI, 2.6); yield done; praise(); yield 1.4; dismiss();
      begin(8); for (const a of [0.5, -0.5, 1.7, -1.7]) bring(a, 4); P.chi = 100; g.ui.hud(g); yield done; yield 1.2;
      begin(9); for (const f of foes()) { f.cool = 1 + Math.random() * 2; } for (const a of [0.3, -0.3, 2.8]) { const f = bring(a, 6.5); if (f) f.cool = 1.5 + Math.random(); } yield () => g.clear; did(); g.ui.lesson(null); yield 0.4;
    },
    tick(dt) {
      if (!step) return; if (P.hp < P.max * 0.5) { P.hp = P.max; g.ui.hud(g); } // nobody falls in training
      if (s.turn !== null) { const a = wrap(s.turn - g.cam.yaw); g.cam.yaw += a * Math.min(1, dt * 5); if (Math.abs(a) < 0.05) s.turn = null; }
      if (s.f && !s.f.alive && !done()) s.f = bring(step.id === 'grab' ? Math.PI : 0, step.id === 'grab' ? 2.6 : 5); // a strong monk may put him down for good: send another
      const id = step.id, f = s.f, was = s.was; s.was = P.state; if (id !== 'fight') for (const e of foes()) e.hp = e.max; if (done()) return;
      if (id === 'move') { if (far(g, s.spot[0], s.spot[2]) < 1.6) did(); }
      else if (id === 'look') { s.look += Math.abs(wrap(g.cam.yaw - s.yaw)); s.yaw = g.cam.yaw; if (s.look > 1.3 && (input.touch || s.look > 1.6)) did(); }
      else if (id === 'dodge' && f?.alive) {
        const hits = f.state === 'wind' || f.state === 'claw', d = far(g, f.p.x, f.p.z); if (f.state === 'walk') f.cool = d < 2.4 ? Math.min(f.cool, 0.5) : 99; // comes on at an easy pace
        if (f.state === 'wind' && P.state !== 'dodge' && !s.n) { f.t = Math.min(f.t, 0.3); f.warn = 0.3; } // the first time he waits, arm raised, until the roll is found
        else if (f.state === 'wind' && P.state !== 'dodge') g.slow = 0.1; // the second time he only slows
        if (P.state === 'dodge' && was !== 'dodge') { if (hits) { did(); g.ui.pop(s.n < step.need ? 'Once more' : 'Good'); } else g.ui.pop('Wait for the red glow'); } else if (P.state === 'hurt' && was !== 'hurt') g.ui.pop('Roll sooner');
      } else if (id === 'guard' && f?.alive) {
        const d = far(g, f.p.x, f.p.z), swings = f.state === 'wind' || f.state === 'claw'; if (f.state === 'walk') f.cool = d < 2.4 ? Math.min(f.cool, 0.5) : 99;
        if (f.state === 'wind' && P.state !== 'guard' && !s.n && f.t > 0.36) { f.t = 0.36; f.warn = 0.3; } else if (f.state === 'wind' && P.state !== 'guard' && f.t > 0.36) g.slow = 0.1; // held at the top of the swing until the first block; after that only slowed
        if (P.state === 'guard' && was !== 'guard') { if (!swings || (f.state === 'wind' && f.t < 0.18)) g.ui.pop('Wait for the swing'); else if (f.state === 'wind') f.t = Math.max(f.t, 0.45); } else if (P.state === 'hurt' && was !== 'hurt') g.ui.pop('Block sooner');
      } else if (id === 'dive') { if (P.state === 'slam' && was !== 'slam') did(); }
      else if (id === 'grab' && f?.alive) {
        if (P.by === f) { s.held = true; if (P.state === 'held') P.t = Math.min(P.t, 1.6); } else if (s.held && (P.state === 'twist' || P.state === 'burst' || P.state === 'attack' || P.state === 'move')) { s.held = false; did(); }
        else if (f.state === 'walk' && far(g, f.p.x, f.p.z) < 1.55 && !P.air && P.state === 'move') { f.go('reach', 0.4); f.warn = 0.5; }
      } else if (id === 'chi') { if (P.state === 'chi') did(); else if (P.chi < 100) { P.chi = 100; g.ui.hud(g); } }
    },
    strike(q) { if (step?.id === 'kick' && P.state === 'kick' && q === s.f && !done()) did(); else if (step?.id === 'grab' && !s.held && P.by !== q && !done()) return false; },
    contact() { if (step?.id !== 'attack' || done()) return 0; const d = posts.find(d => d.wob === 1 && far(g, d.solid.x, d.solid.z) < 3); if (d) { did(); if (!done()) d.hp = Math.max(d.hp, 2); else if (!d.solid.off) g.breakDummy(d); } return 0; },
    parried() { if (step?.id === 'guard' && !done()) did(); },
    fell: () => step?.id !== 'fight', extra: () => true,
    mark() {
      if (s.spot) return s.spot; if (step?.id !== 'attack' || done()) return null;
      const d = posts.filter(d => !d.solid.off).sort((a, b) => far(g, a.solid.x, a.solid.z) - far(g, b.solid.x, b.solid.z))[0]; return d ? [d.solid.x, 1.7, d.solid.z] : null;
    },
    leave() { g.ui.lesson(null); },
  };
}
export class Lesson extends Mission {
  begin() {} // the card says it all
  constructor() { super(-1); this.lesson = true; this.def = { title: 'Tutorial', sub: 'Learn the staff before the night comes', at: [0, 9.5], make, star: '' }; }
}
