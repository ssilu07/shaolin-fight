// Reasons to come back: a gift each day, three challenges, coins, and the strength they buy.
const $ = id => document.getElementById(id), GIFT = [15, 20, 25, 30, 40, 50, 100], PRICE = [150, 350, 700, 1300, 2500], BONUS = 40;
/** What a fight pays. The first time through a mission pays best, and more the further he has come. Everything that can be done again and again
 *  (old missions, lost ones, endless waves) shares one small purse a day, so that coins cannot be ground out. */
const PAY = { clear: 20, step: 1, chapter: 50, star: 15, kills: 3, most: 20, again: 5, wave: 3, daily: 100 };
/** One from each row every day. top: the best single try counts, not the sum. */
const TASKS = [
  [{ id: 'kill', n: 40, text: 'Put down 40 of the dead', pay: 20 }, { id: 'chi', n: 3, text: 'Release your chi 3 times', pay: 20 }, { id: 'won', n: 2, text: 'Complete 2 missions, new or old', pay: 20 }],
  [{ id: 'parry', n: 6, text: 'Turn aside 6 blows with Block', pay: 30 }, { id: 'throw', n: 5, text: 'Hit the dead 5 times with thrown jars or logs', pay: 30 }, { id: 'final', n: 3, text: 'Land 3 final blows', pay: 30 }, { id: 'dodge', n: 4, text: 'Make 4 perfect dodges', pay: 30 }],
  [{ id: 'combo', n: 20, top: true, text: 'Land 20 blows in one combo', pay: 40 }, { id: 'wave', n: 5, top: true, text: 'Reach wave 5 in Endless waves', pay: 40 }, { id: 'gone', n: 4, text: 'Knock 4 of the dead into water or over an edge', pay: 40 }],
];
const UPS = [
  { id: 'hp', name: 'Body', text: '10 more health' }, { id: 'dmg', name: 'Staff', text: 'Blows hit 5% harder' }, { id: 'chi', name: 'Breath', text: 'Chi fills 10% faster' },
  { id: 'block', name: 'Eye', text: 'More time to turn a blow aside' }, { id: 'thrown', name: 'Arm', text: 'Thrown things hit 15% harder' },
];
const key = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const coins = n => { const e = make('span', 'coins', n.toLocaleString('en')); e.prepend(make('i')); return e; };

export class Daily {
  /** save: the player's own record; say(text): a line on the screen during play; changed(): new strength. */
  constructor(save, store, { say, changed, chime, clink }) {
    Object.assign(this, { save, store, say, changed, chime, clink }); save.coins = Math.max(0, Math.floor(save.coins) || 0); save.up = { hp: 0, dmg: 0, chi: 0, block: 0, thrown: 0, ...save.up }; save.gift = { n: 0, on: '', ...save.gift }; for (const u of UPS) save.up[u.id] = Math.min(PRICE.length, Math.max(0, Math.floor(save.up[u.id]) || 0));
    const d = save.day; if (!/^\d{4}-\d\d-\d\d$/.test(d?.key)) save.day = null; else save.day = { key: d.key, had: { ...d.had }, paid: Array.isArray(d.paid) ? d.paid : [0, 0, 0], bonus: d.bonus || 0, again: Math.max(0, +d.again || 0) }; this.roll(); // a damaged record must not keep the game from starting
  }
  /** Today's tasks. They follow from the date, so nothing need be fetched. */
  get tasks() { const [y, m, d] = this.save.day.key.split('-').map(Number), n = Math.round(Date.UTC(y, m - 1, d) / 864e5); return TASKS.map(row => row[n % row.length]); }
  /** A new day? A clock set back brings nothing new. What was earned but not collected is paid all the same. */
  roll() {
    const s = this.save, now = key(new Date()); if (s.day?.key && s.day.key >= now) return false;
    if (s.day?.key) { this.tasks.forEach((t, i) => { if (this.done(t) && !s.day.paid[i]) s.coins += t.pay; }); if (this.all && !s.day.bonus) s.coins += BONUS; }
    s.day = { key: now, had: {}, paid: [0, 0, 0], bonus: 0, again: 0 }; this.store(); return true;
  }
  have(t) { return Math.min(t.n, this.save.day.had[t.id] || 0); }
  done(t) { return this.have(t) >= t.n; }
  get all() { return this.tasks.every(t => this.done(t)); }
  get giftReady() { return this.save.gift.on < this.save.day.key; }
  /** Is anything waiting to be collected? */
  get waiting() { const d = this.save.day; return this.giftReady || this.tasks.some((t, i) => this.done(t) && !d.paid[i]) || (this.all && !d.bonus); }
  get affords() { return UPS.some(u => this.save.up[u.id] < PRICE.length && this.save.coins >= PRICE[this.save.up[u.id]]); }
  /** Something was done in play. */
  count(id, n = 1) {
    this.roll(); const t = this.tasks.find(t => t.id === id); if (!t || this.done(t)) return; const h = this.save.day.had; h[id] = t.top ? Math.max(h[id] || 0, n) : (h[id] || 0) + n; if (this.done(t)) { this.store(); this.say(`Challenge done: ${t.text}`); this.chime(); }
  }
  /** Coins for a fight just ended. first: the mission's number, if it was won for the first time; last: it closes a chapter; stars: new ones, beyond the one for winning. */
  earn({ kills, won, first = 0, last = false, stars = 0, wave = 0 }) {
    this.roll(); const d = this.save.day, k = Math.min(PAY.most, Math.floor(kills / PAY.kills)); let n = stars * PAY.star, full = false;
    if (first) n += PAY.clear + first * PAY.step + (last ? PAY.chapter : 0) + k;
    else { const want = (wave ? Math.floor(kills / PAY.kills) + wave * PAY.wave : k) + (won ? PAY.again : 0), got = Math.min(want, Math.max(0, PAY.daily - d.again)); d.again += got; n += got; full = d.again >= PAY.daily; }
    this.save.coins += n; this.store(); return { n, full };
  }
  get strength() { const u = this.save.up; return { hp: u.hp * 10, dmg: 1 + u.dmg * 0.05, chi: 1 + u.chi * 0.1, block: u.block * 0.02, thrown: 1 + u.thrown * 0.15 }; }

  take(n) { this.save.coins += n; this.store(); this.clink(); this.today(); }
  today() {
    this.roll(); const s = this.save, d = s.day, ready = this.giftReady, at = ready ? s.gift.n % 7 : (s.gift.n + 6) % 7, week = $('t-week'), list = $('t-list'); this.purse(); week.innerHTML = list.innerHTML = '';
    GIFT.forEach((n, i) => { const li = make('li', i < at || (i === at && !ready) ? 'had' : i === at ? 'now' : ''); li.append(make('small', '', `Day ${i + 1}`), coins(n)); week.append(li); });
    const b = $('t-gift'); b.disabled = !ready; b.textContent = ready ? `Collect ${GIFT[at]} coins` : 'Come back tomorrow'; b.onclick = () => { if (!this.giftReady) return; s.gift.on = d.key; s.gift.n++; this.take(GIFT[at]); };
    const row = (text, have, need, pay, paid, collect) => {
      const li = make('li', paid ? 'paid' : have >= need ? 'done' : ''), bar = make('div', 'bar'), fill = make('i'), side = make('div', 'side'); fill.style.transform = `scaleX(${have / need})`; bar.append(fill); const main = make('div', 'main_'); main.append(make('span', '', text), bar); li.append(main, side);
      if (paid) side.append(make('b', '', 'Collected')); else if (have >= need) { const c = make('button', '', 'Collect '); c.append(coins(pay)); c.onclick = collect; side.append(c); } else side.append(make('b', '', `${have} of ${need}`), coins(pay)); list.append(li);
    };
    this.tasks.forEach((t, i) => row(t.text, this.have(t), t.n, t.pay, d.paid[i], () => { if (d.paid[i]) return; d.paid[i] = 1; this.take(t.pay); }));
    row('Finish all three', this.tasks.filter(t => this.done(t)).length, 3, BONUS, d.bonus, () => { if (d.bonus) return; d.bonus = 1; this.take(BONUS); });
    const now = new Date(), left = Math.max(1, Math.ceil((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now) / 6e4)); $('t-left').textContent = `New challenges in ${left >= 60 ? Math.floor(left / 60) + ' h ' : ''}${left % 60} min`;
  }
  upgrades() {
    const s = this.save, list = $('u-list'); this.purse(); list.innerHTML = '';
    for (const u of UPS) {
      const n = s.up[u.id], price = PRICE[n], li = make('li'), main = make('div', 'main_'), side = make('div', 'side'), pips = make('div', 'pips'), b = make('button', '', price ? '' : 'Full'); PRICE.forEach((_, i) => pips.append(make('i', i < n ? 'got' : '')));
      main.append(make('b', '', u.name), make('span', '', u.text), pips); if (price) { b.append(coins(price)); b.setAttribute('aria-label', `Improve ${u.name} for ${price} coins`); } b.disabled = !price || s.coins < price; b.dataset.up = u.id;
      b.onclick = () => { const p = PRICE[s.up[u.id]]; if (!p || s.coins < p) return; s.coins -= p; s.up[u.id]++; this.store(); this.changed(); this.chime(); this.upgrades(); document.querySelector(`[data-up=${u.id}]`)?.focus({ preventScroll: true }); }; side.append(b); li.append(main, side); list.append(li);
    }
  }
  purse() { for (const e of document.querySelectorAll('[data-purse]')) e.replaceChildren(coins(this.save.coins)); }
  /** Marks on the menu: a dot where something waits. */
  marks() { this.roll(); this.purse(); $('b-today').classList.toggle('dot', this.waiting); for (const b of document.querySelectorAll('[data-ups]')) b.classList.toggle('dot', this.affords); }
}
