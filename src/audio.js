// Sound: one mixing desk. Takes and instruments come from public/snd/bank.bin (made by tools/sound/build.py), stored dry and matched in loudness.
// Everything -> its bus -> gentle glue -> limiter -> soft ceiling, with headroom to spare, so a crowd never distorts.
let D = null, timer, step = 0, next = 0, bar = 0;
export const vol = { sfx: 0.8, music: 0.5 };
let intensity = 0, place = 'temple', hour = 'day';
const rnd = (a, b) => a + Math.random() * (b - a), now = () => D.at ?? D.ctx.currentTime;

// ---------- the desk ----------
function desk(ctx) {
  const g = v => { const n = ctx.createGain(); n.gain.value = v; return n; }, squash = (threshold, knee, ratio, attack, release) => { const c = ctx.createDynamicsCompressor(); for (const [k, v] of Object.entries({ threshold, knee, ratio, attack, release })) c[k].value = v; return c; };
  const d = { ctx, sfx: g(0), music: g(0), duck: g(1), amb: g(0), room: ctx.createConvolver(), wet: g(1), sum: g(0.9), beds: {}, veil: ctx.createBiquadFilter() }; d.veil.type = 'lowpass'; d.veil.Q.value = 0.5; d.veil.frequency.value = 18000; // music and weather pass through a veil that closes when time slows or he is near his end; blows never do
  const glue = squash(-16, 14, 2.2, 0.012, 0.22), limit = squash(-5, 2, 20, 0.002, 0.09), trim = g(0.72), top = ctx.createWaveShaper(), n = 2049, c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1) * 2, a = Math.abs(x); c[i] = Math.sign(x) * (a < 0.75 ? a : 0.75 + 0.2 * Math.tanh((a - 0.75) / 0.2)); } top.curve = c; // straight up to 0.75, then it bends and never passes 0.95
  d.sfx.connect(d.sum); d.amb.connect(d.veil); d.room.connect(d.wet).connect(d.sfx); d.veil.connect(d.sum); d.music.connect(d.duck).connect(d.veil); d.sum.connect(glue).connect(limit).connect(trim); const half = g(0.5); trim.connect(half).connect(top).connect(ctx.destination); return d;
}
/** The room everything stands in: seconds of tail, how dark it is, how much of it. */
const ROOMS = { village: [0.55, 0.30, 0.30], forest: [0.8, 0.18, 0.34], temple: [1.15, 0.36, 0.36], river: [0.7, 0.26, 0.30], cave: [1.9, 0.30, 0.55], snow: [0.5, 0.16, 0.22], desert: [0.5, 0.2, 0.2], harbour: [0.7, 0.26, 0.28], market: [0.75, 0.34, 0.34], forge: [1.5, 0.28, 0.46], sky: [1.3, 0.3, 0.36] };
function room() {
  const [sec, open, wet] = ROOMS[place], sr = D.ctx.sampleRate, n = Math.floor(sec * 1.2 * sr), b = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: sr });
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let y = 0, e = 0; for (let i = Math.floor(0.011 * sr); i < n; i++) { const t = i / sr, k = open * Math.exp(-t * 2.2 / sec); y += (Math.random() * 2 - 1 - y) * k; d[i] = y * Math.exp(-6.9 * t / sec); e += d[i] * d[i]; } const s = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) d[i] *= s; }
  D.room.normalize = false; D.room.buffer = b; D.wet.gain.value = wet;
}
export function unlock() {
  if (D) { if (D.ctx.state === 'suspended') D.ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  D = desk(new AC({ latencyHint: 'interactive' })); room(); setVolumes(); next = D.ctx.currentTime + 0.1; timer = setInterval(tick, 60); loadBank().then(beds);
}
export function setVolumes() { if (!D) return; const t = now(); D.sfx.gain.setTargetAtTime(vol.sfx * 1.25, t, 0.03); D.amb.gain.setTargetAtTime(vol.sfx * 1.25, t, 0.03); D.music.gain.setTargetAtTime(vol.music * 1.1, t, 0.03); }
let dim = 0;
/** 0: the world as it is. 1: heard through a wall. */
export function veil(v) { if (!D || Math.abs(v - dim) < 0.04 && (v || !dim)) return; dim = v; D.veil.frequency.setTargetAtTime(18000 * Math.pow(0.036, v), now(), v ? 0.05 : 0.25); }
export function setIntensity(v) { if ((v > 0) !== (intensity > 0)) { step = 0; bar = 0; } intensity = v; }
export function suspend(on) { if (D) on ? D.ctx.suspend() : D.ctx.resume(); }

// ---------- the bank ----------
const raw = fetch(import.meta.env.BASE_URL + 'snd/bank.bin?v=4').then(r => { if (!r.ok) throw Error('bank'); return r.arrayBuffer(); }).catch(() => null); let bank = null, tuned = {};
/** A clay jar breaking: one dull knock, a spray of cracks, then pieces ticking on the ground. */
function pot(take) {
  const sr = 32000, n = Math.floor(sr * 0.8), b = new AudioBuffer({ length: n, sampleRate: sr }), d = b.getChannelData(0), ring = (at, amp, f, fall) => { const s = Math.floor(at * sr), p = Math.random() * 6; for (let i = s; i < n; i++) { const t = (i - s) / sr, e = Math.exp(-t * fall); if (e < 0.002) break; d[i] += amp * e * Math.sin(6.283 * f * t + p) * Math.min(1, t * 3000); } };
  ring(0, 0.5, 190 + take * 25, 38); let y = 0; for (let i = 0; i < n; i++) { const t = i / sr, w = Math.random() * 2 - 1; y += (w - y) * 0.55; d[i] += (w - y * 0.4) * 0.55 * Math.exp(-t * 42) + y * 0.12 * Math.exp(-t * 11); }
  for (let i = 0; i < 26; i++) { const at = i < 9 ? Math.random() * 0.03 : 0.04 + Math.random() ** 1.5 * 0.5, k = i < 9 ? 0.16 : 0.13 * Math.exp(-at * 3.5), f = 900 + Math.random() * 2600; ring(at, k, f, 55 + Math.random() * 50); ring(at, k * 0.55, f * 2.63, 90); }
  let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); for (let i = 0; i < n; i++) d[i] *= 0.85 / m; return b;
}
async function loadBank() {
  const buf = await raw; if (!buf || bank) return; const n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), pcm = new Int16Array(buf, 4 + n), out = {};
  for (const k in h.snd) out[k] = h.snd[k].map(([at, len]) => { const b = new AudioBuffer({ length: len, sampleRate: h.rate[k] }), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = pcm[at + i] / 32768; return b; }); tuned = h.note; out.clay = [0, 1, 2].map(pot); bank = out;
}
// loudness, pitch spread, how many at once, seconds between two, share sent to the room, and who is speaking (one throat makes one sound at a time)
const HOW = {
  kiai: [0.95, 0.03, 1, 1.1, 0.5, 'monk'], kiaiBig: [1.1, 0.025, 1, 0.8, 0.7, 'monk'], pain: [0.9, 0.04, 1, 0.3, 0.4, 'monk'], strain: [0.7, 0.03, 1, 0.95, 0.3, 'monk'], fallen: [1.05, 0.02, 1, 1, 0.9, 'monk'],
  groan: [0.62, 0.09, 2, 0.7, 0.8], shriek: [0.7, 0.06, 2, 0.9, 0.8], gasp: [0.55, 0.08, 2, 0.12, 0.5], die: [0.62, 0.08, 2, 0.22, 0.8], roar: [1.1, 0.03, 1, 0.9, 0.9, 'boss'], snarl: [0.85, 0.05, 1, 0.5, 0.7, 'boss'],
  hit: [1, 0.05, 3, 0.035, 0.35], heavy: [1.05, 0.04, 2, 0.06, 0.55], kick: [1, 0.05, 2, 0.05, 0.4], thud: [0.8, 0.08, 2, 0.11, 0.4], swing: [0.8, 0.07, 2, 0.06, 0.2], sweep: [0.9, 0.05, 2, 0.08, 0.25], twirl: [0.75, 0.04, 1, 0.4, 0.2], cloth: [0.7, 0.08, 2, 0.08, 0.15],
  punch: [0.9, 0.05, 2, 0.07, 0.12], clack: [0.85, 0.05, 2, 0.06, 0.45], ring: [0.6, 0, 6, 0.03, 0.7], heart: [1, 0.01, 1, 0.3, 0.05], tick: [0.6, 0.03, 2, 0.03, 0.05], coin: [0.6, 0.02, 4, 0.05, 0.2],
  clay: [0.8, 0.09, 3, 0.04, 0.35], wood: [0.95, 0.06, 2, 0.1, 0.5], splash: [0.9, 0.06, 2, 0.12, 0.5], stone: [1, 0.05, 2, 0.12, 0.6], gong: [1.15, 0, 1, 0.8, 0.9], stepDirt: [0.75, 0.08, 2, 0.12, 0.15], stepStone: [0.7, 0.08, 2, 0.12, 0.35], stepWood: [0.75, 0.07, 2, 0.12, 0.3],
};
let busy = {}, lastAt = {}, lastN = {}, throat = {}, crowd = [];
function take(name) { const set = bank[name]; let n = Math.floor(Math.random() * set.length); if (set.length > 1 && n === lastN[name]) n = (n + 1) % set.length; lastN[name] = n; return n; } // never the same take twice running
/** Play one sound. o: gain, pan -1..1, rate, take, far (metres away), delay in seconds, duck (how far the music steps back). */
function sample(name, o = {}) {
  const set = bank?.[name], how = HOW[name]; if (!set) return; const { ctx } = D, [gain, spread, most, gap, send, who] = how, t = now() + (o.delay || 0), here = busy[name] = (busy[name] || []).filter(e => e > t); if (t - (lastAt[name] ?? -9) < gap || here.length >= most) return; lastAt[name] = t;
  crowd = crowd.filter(q => q > t - 0.05); const thick = 1 / Math.sqrt(1 + crowd.length * 0.35); crowd.push(t); // blows that land together share the space instead of piling up
  const s = ctx.createBufferSource(), g = ctx.createGain(), far = o.far || 0; s.buffer = set[o.take ?? take(name)]; s.playbackRate.value = (o.rate || 1) * (1 + rnd(-spread, spread)); g.gain.value = gain * (o.gain ?? 1) * thick; const len = s.buffer.duration / s.playbackRate.value; here.push(t + len);
  if (who) { const was = throat[who]; if (was && was.end > t) was.g.gain.setTargetAtTime(0, t, 0.035); throat[who] = { g, end: t + len }; }
  let out = s; if (far > 5) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.value = Math.max(1600, 15000 * Math.exp(-(far - 5) / 9)); out = s.connect(f); } // air takes the edge off what is far away
  const p = ctx.createStereoPanner?.(); out.connect(g); if (p) { p.pan.value = o.pan || 0; g.connect(p).connect(D.sfx); } else g.connect(D.sfx); const w = ctx.createGain(); w.gain.value = send * (1 + Math.min(1, far / 14)); g.connect(w).connect(D.room); s.start(t);
  if (o.duck) { const m = D.duck.gain; m.cancelScheduledValues(t); m.setTargetAtTime(1 - o.duck, t, 0.04); m.setTargetAtTime(1, t + 0.5, 0.5); }
}
const extra = { // sounds built of several
  slam: o => { sample('stone', o); sample('punch', o); }, parry: () => { sample('clack', { rate: 1.05, duck: 0.35 }); sample('ring', { take: 0, gain: 0.8 }); sample('punch', { gain: 0.6, rate: 1.3 }); }, final: () => { sample('punch', { gain: 1.25, rate: 0.8, duck: 0.6 }); sample('clack', { rate: 0.8 }); }, star: o => sample('ring', { take: 0, ...o }), paid: () => [0, 1, 2, 3].forEach(i => sample('coin', { delay: i * 0.075, rate: 1 + i * 0.05, gain: 0.75 + i * 0.08 })), gate: o => { sample('stone', o); sample('wood', o); }, dodge: o => { sample('cloth', { gain: 1.5, ...o }); sample('swing', { gain: 0.55, rate: 0.72, ...o }); }, jump: o => sample('cloth', { gain: 1.4, ...o }), hurt: o => { sample('kick', { gain: 0.85, ...o }); sample('punch', { gain: 0.8, ...o }); sample('pain', { delay: 0.05, ...o }); },
  chi: () => { [146.8, 220, 293.7, 440, 587.3].forEach((f, i) => string(now() + i * 0.045, f, 0.9, D.sfx)); sample('gong', { rate: 1.5, gain: 0.45 }); sample('kiaiBig', { take: 0, duck: 0.5 }); },
  good: () => [293.7, 440, 587.3].forEach((f, i) => string(now() + i * 0.11, f, 1.1, D.sfx)),
};
export function play(name, o) { tap.fn?.(name, o); if (!D || (D.at === undefined && D.ctx.state !== 'running') || !bank || vol.sfx <= 0) return; heard[name] = (heard[name] || 0) + 1; if (extra[name]) extra[name](o); else sample(name, o); }
export const heard = {}, tap = { fn: null }, ready = () => !!bank;

// ---------- the place around you ----------
/** Which beds of sound lie under a place at an hour, and how loud. */
function around() {
  const n = hour === 'night' || hour === 'deep', b = {};
  if (n) b.night = 0.8; if (hour === 'dusk') b.night = 0.35; if (hour === 'day' || hour === 'dawn') b.birds = 0.8; b.wind = { day: 0.4, dawn: 0.45, dusk: 0.6, night: 0.35, deep: 0.6, mist: 0.8, blood: 1, river: 0.45, cave: 0.18, white: 0.6, storm: 1.15, first: 0.7, sand: 0.7, dust: 1.2, dune: 0.5, sea: 0.7, tide: 0.6, squall: 1.1, lantern: 0.2, hush: 0.35, ember: 0.4, molten: 0.35, heaven: 0.7, gloam: 0.6, stars: 0.6 }[hour] ?? 0.5;
  if (place === 'village') { b.river = 0.35; if (hour === 'night') b.fire = 0.9; } if (hour === 'blood') b.fire = 0.5; if (place === 'river') { b.river = 1.1; b.birds = 0.25; } if (place === 'cave') { b.river = 0.1; b.fire = 0.25; } if (place === 'harbour') b.river = 0.8; if (place === 'forge') b.fire = 0.9; if (place === 'market') { b.fire = 0.3; b.night = 0.35; } if (hour === 'dune' || hour === 'tide' || hour === 'stars') b.night = 0.5; if (hour === 'heaven') b.birds = 0.35; return b;
}
function beds() {
  if (!D || !bank) return; const want = around(), t = now(), { ctx } = D;
  for (const k of new Set([...Object.keys(want), ...Object.keys(D.beds)])) {
    let b = D.beds[k]; if (!b) { b = D.beds[k] = ctx.createGain(); b.gain.value = 0; b.connect(D.amb); for (const side of [-0.8, 0.8]) { const s = ctx.createBufferSource(), p = ctx.createStereoPanner?.(); s.buffer = bank[k][0]; s.loop = true; if (p) { p.pan.value = side; s.connect(p).connect(b); } else s.connect(b); s.start(t, side < 0 ? 0 : s.buffer.duration * 0.43); } }
    b.gain.setTargetAtTime(want[k] || 0, t, 0.7);
  }
}
/** The game has moved: name of the place, hour of the day. */
export function scene(name, mood) { const moved = name !== place; place = name; hour = mood; if (D) { if (moved) room(); beds(); } }

// ---------- music: silk strings, bamboo flute and war drums, in D ----------
function note(set, t, f, g, out) { const list = tuned[set]; let n = 0; for (let i = 1; i < list.length; i++) if (Math.abs(Math.log(f / list[i])) < Math.abs(Math.log(f / list[n]))) n = i; hitAt(set, n, t, g, f / list[n], out); }
function hitAt(name, n, t, g, rate = 1, out = D.music, send = 0.35) { const s = D.ctx.createBufferSource(), v = D.ctx.createGain(), w = D.ctx.createGain(); s.buffer = bank[name][n]; s.playbackRate.value = rate; v.gain.value = g; w.gain.value = send * (out === D.music ? vol.music : 1); s.connect(v).connect(out); v.connect(w).connect(D.room); s.start(Math.max(t, 0)); }
const string = (t, f, g, out) => note('string', t, f, g, out), beat = (name, t, g) => hitAt(name, Math.floor(Math.random() * bank[name].length), t + rnd(0, 0.006), g * rnd(0.88, 1.08), rnd(0.985, 1.015), D.music, 0.25);
const PENTA = [146.83, 174.61, 196, 220, 261.63, 293.66, 349.23, 392, 440]; // D F G A C
const CALM = [[0, , , 3, , , 5, , , , 4, , 3, , , ], [2, , , 3, , , 1, , , , 0, , , , , ], [5, , , 7, , , 6, , 5, , , , 3, , 4, ], [3, , 2, , 1, , , , 0, , , , , , , ]]; // one row a bar, eighths of a slow count
const TUNE = [[5, , , 5, , 4, 3, , 5, , , , , , , ], [3, , , 3, , 2, 1, , 0, , , , , , , ], [5, , 6, , 7, , , 6, 5, , 4, , 3, , , ], [4, , 3, , 2, , 3, , 1, , , , 0, , , ]], ROOT = [73.42, 73.42, 87.31, 65.41];
const LOW = [1, 0, 0, .35, 0, 0, .7, 0, .9, 0, 0, 0, .55, 0, .4, 0], MID = [0, 0, .5, 0, .8, 0, 0, .4, 0, 0, .5, 0, .85, 0, .35, .5], RUN = [1, 0, .7, 0, .85, 0, .6, .6, .9, 0, .7, 0, .85, 0, .7, 0];
function count(t) { // one sixteenth
  const s = step % 16, hot = intensity > 0;
  if (!hot) { const row = CALM[bar % 4], n = bar % 8 < 6 ? row[s] : undefined; if (n !== undefined) string(t + rnd(0, 0.012), PENTA[n], rnd(0.55, 0.75)); if (s === 0 && bar % 4 === 1) note('flute', t, 440, 0.55); if (s === 8 && bar % 4 === 3) note('flute', t, bar % 8 === 3 ? 293.7 : 349.2, 0.55); if (s === 0 && bar % 2 === 0) { beat('taiko', t, 0.28); string(t, 73.42, 0.5); } return; }
  const fill = bar % 4 === 3 && s >= 12, up = intensity > 1; if (LOW[s]) beat('taiko', t, LOW[s] * 0.8); if (MID[s] && (up || s % 4 === 0)) beat('tom', t, MID[s] * (up ? 0.65 : 0.5)); if (fill) beat('tom', t, 0.45 + (s - 12) * 0.13); if (s % 4 === 2) beat('rim', t, 0.4); else if (up && s % 2) beat('rim', t, 0.18);
  if (RUN[s]) string(t, ROOT[bar % 4] * (s === 6 || s === 14 ? 1.5 : 1), RUN[s] * 0.62); const n = bar % 8 >= 4 || up ? TUNE[bar % 4][s] : undefined; if (n !== undefined) string(t + rnd(0, 0.006), PENTA[n], 0.72); if (s === 0 && bar % 8 === 4) note('flute', t, 440, 0.45);
}
function tick() {
  if (!D || !bank || D.ctx.state !== 'running') return; if (next < D.ctx.currentTime - 0.4) next = D.ctx.currentTime + 0.05; while (next < D.ctx.currentTime + 0.22) advance();
}
function advance() { if (vol.music > 0) count(next); next += intensity > 0 ? 60 / 108 / 4 : 60 / 66 / 4; if (++step % 16 === 0) bar++; }

/** For checking the mix: play a list of [seconds, name, options] and, if asked, the music into a buffer, faster than real time. */
export async function bounce(list, sec, { heat = 0, where = place, mood = hour, music = true, loud = vol } = {}) {
  const was = { D, busy, lastAt, throat, crowd, step, bar, next, intensity, place, hour, vol: { ...vol } }; await loadBank(); Object.assign(vol, loud); const ctx = new OfflineAudioContext(2, Math.ceil(sec * 44100), 44100);
  D = desk(ctx); D.at = 0; busy = {}; lastAt = {}; throat = {}; crowd = []; step = bar = next = 0; intensity = heat; place = where; hour = mood; let out;
  try { room(); setVolumes(); beds(); while (music && next < sec) advance(); for (const [t, name, o] of list) { D.at = t; play(name, o); } out = ctx.startRendering(); } finally { ({ D, busy, lastAt, throat, crowd, step, bar, next, intensity, place, hour } = was); Object.assign(vol, was.vol); } return out;
}
