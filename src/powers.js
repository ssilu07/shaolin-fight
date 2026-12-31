// Endless waves: after every second wave he chooses one of three powers, and keeps it until he falls.
export const plain = () => ({ dmg: 1, chi: 1, speed: 1, thrown: 1, hp: 0, mend: 0, leech: 0, dive: false, echo: false, breath: false, fire: false, ring: false, got: {} });
/** max: how often it can be taken. */
export const POWERS = [
  { id: 'staff', name: 'Heavy staff', text: 'Every blow hits 20% harder', max: 4, take: r => { r.dmg += 0.2; } },
  { id: 'body', name: 'Iron body', text: '25 more health, and wounds close', max: 4, take: (r, g) => { r.hp += 25; g.pl.max += 25; g.heal(60); } },
  { id: 'chi', name: 'Deep breath', text: 'Chi fills 35% faster', max: 3, take: r => { r.chi += 0.35; } },
  { id: 'leech', name: 'Blood price', text: 'Each of the dead you put down heals you a little', max: 3, take: r => { r.leech += 2; } },
  { id: 'feet', name: 'Swift feet', text: 'You run 12% faster', max: 2, take: r => { r.speed += 0.12; } },
  { id: 'fire', name: 'Burning staff', text: 'Blows that throw the dead can set them alight', max: 1, take: r => { r.fire = true; } },
  { id: 'ring', name: 'Thunder block', text: 'Turning a blow aside throws back everyone near', max: 1, take: r => { r.ring = true; } },
  { id: 'echo', name: 'Echo strike', text: 'The fourth blow runs on through the ground', max: 1, take: r => { r.echo = true; } },
  { id: 'dive', name: 'Falling mountain', text: 'Jump, then strike: a far wider crash', max: 1, take: r => { r.dive = true; } },
  { id: 'mend', name: 'Dragon chi', text: 'Releasing chi heals you', max: 2, take: r => { r.mend += 25; } },
  { id: 'arm', name: 'Potter’s arm', text: 'Jars stand whole again, and thrown things hit harder', max: 3, take: (r, g) => { r.thrown += 0.5; g.world.props?.reset(); } },
  { id: 'rise', name: 'Second breath', text: 'Once, when you fall, you get up again', max: 1, take: r => { r.breath = true; } },
];
/** Three different ones he can still take. */
export function offer(run) { const L = POWERS.filter(p => (run.got[p.id] || 0) < p.max); for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L.slice(0, 3); }
export function take(g, p) { g.run.got[p.id] = (g.run.got[p.id] || 0) + 1; p.take(g.run, g); g.choosing = false; g.ui.hud(g); }
export const held = run => POWERS.filter(p => run.got[p.id]).map(p => p.name + (run.got[p.id] > 1 ? ` ${run.got[p.id]}` : ''));
