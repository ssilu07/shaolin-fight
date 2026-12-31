// Sound: the music is played here note by note; voices and blows come from public/snd/bank.bin.
let ctx, master, sfx, music, noiseBuf, timer, step = 0, next = 0;
export const vol = { sfx: 0.8, music: 0.5 };
let intensity = 0;

export function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC(); master = ctx.createDynamicsCompressor(); master.connect(ctx.destination);
  sfx = ctx.createGain(); music = ctx.createGain(); sfx.connect(master); music.connect(master); setVolumes();
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  next = ctx.currentTime + 0.1; timer = setInterval(tick, 60); loadBank();
}
export function setVolumes() { if (ctx) { sfx.gain.value = vol.sfx; music.gain.value = vol.music * 0.55; } }
export function setIntensity(v) { intensity = v; }
export function suspend(on) { if (ctx) on ? ctx.suspend() : ctx.resume(); }

function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function tone(f0, f1, dur, peak, type = 'sine', t = ctx.currentTime, out = sfx, a = 0.004) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  env(g, t, a, peak, dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + a + 0.05);
}
function noise(f0, f1, q, dur, peak, type = 'bandpass', t = ctx.currentTime, out = sfx, a = 0.004) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); env(g, t, a, peak, dur); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + dur + a + 0.05);
}
const rnd = (a, b) => a + Math.random() * (b - a);

// ---------- voices and blows: rendered by tools/sound/build.py ----------
const raw = fetch(import.meta.env.BASE_URL + 'snd/bank.bin').then(r => { if (!r.ok) throw Error('bank'); return r.arrayBuffer(); }).catch(() => null); let bank = null;
async function loadBank() {
  const buf = await raw; if (!buf) return; const n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), pcm = new Int16Array(buf, 4 + n), out = {};
  for (const k in h.snd) out[k] = h.snd[k].map(([at, len]) => { const b = ctx.createBuffer(1, len, h.rate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = pcm[at + i] / 32768; return b; }); bank = out;
}
// gain, pitch spread, how many at once, seconds between two, and who is speaking (one throat makes one sound at a time)
const HOW = {
  kiai: [0.85, 0.035, 1, 0.16, 'monk'], kiaiBig: [0.95, 0.03, 1, 0.3, 'monk'], pain: [0.85, 0.05, 1, 0.2, 'monk'], strain: [0.7, 0.04, 1, 0.8, 'monk'], fallen: [0.95, 0.02, 1, 1, 'monk'],
  groan: [0.5, 0.13, 3, 0.28], shriek: [0.62, 0.1, 2, 0.2], gasp: [0.5, 0.12, 3, 0.05], die: [0.55, 0.12, 2, 0.12], roar: [1, 0.03, 1, 0.6, 'abbot'], snarl: [0.85, 0.06, 1, 0.3, 'abbot'],
  hit: [0.75, 0.07, 4, 0.025], heavy: [0.95, 0.06, 3, 0.04], kick: [0.85, 0.07, 3, 0.03], thud: [0.55, 0.12, 4, 0.04], swing: [0.55, 0.1, 2, 0.05], sweep: [0.75, 0.06, 2, 0.05], twirl: [0.5, 0.06, 1, 0.3], cloth: [0.35, 0.12, 2, 0.08], wood: [0.8, 0.08, 2, 0.08], splash: [0.85, 0.08, 2, 0.08], stone: [0.9, 0.06, 2, 0.08], gong: [1, 0, 1, 0.6],
};
const live = {}, lastAt = {}, lastN = {}, throat = {};
/** Play one of the recorded sounds. o: gain, pan -1..1, rate, delay in seconds, duck (how far the music steps back). */
function sample(name, o = {}) {
  const set = bank?.[name], how = HOW[name]; if (!set) return; const [gain, spread, most, gap, who] = how, t = ctx.currentTime + (o.delay || 0); if (t - (lastAt[name] ?? -9) < gap || (live[name] || 0) >= most) return; lastAt[name] = t;
  let n = Math.floor(Math.random() * set.length); if (set.length > 1 && n === lastN[name]) n = (n + 1) % set.length; if (o.take !== undefined) n = o.take % set.length; lastN[name] = n; // never the same take twice running
  const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner?.(); s.buffer = set[n]; s.playbackRate.value = (o.rate || 1) * (1 + rnd(-spread, spread)); g.gain.value = gain * (o.gain ?? 1);
  if (who) { const was = throat[who]; if (was) { try { was.gain.setTargetAtTime(0, t, 0.018); } catch { /* already gone */ } } throat[who] = g; }
  s.connect(g); if (p) { p.pan.value = o.pan || 0; g.connect(p).connect(sfx); } else g.connect(sfx); live[name] = (live[name] || 0) + 1; s.onended = () => { live[name]--; if (throat[who] === g) throat[who] = null; }; s.start(t);
  if (o.duck) { const m = music.gain, v = vol.music * 0.55; m.cancelScheduledValues(t); m.setTargetAtTime(v * (1 - o.duck), t, 0.02); m.setTargetAtTime(v, t + 0.35, 0.35); }
}
const extra = { // short game signals that are not part of the scene
  slam: o => sample('stone', o), gate: o => { sample('stone', o); sample('wood', o); }, dodge: o => { sample('cloth', { gain: 1.8, ...o }); sample('swing', { gain: 0.5, rate: 0.75, ...o }); }, jump: o => sample('cloth', { gain: 1.5, ...o }), hurt: o => { sample('kick', { gain: 0.8, ...o }); sample('pain', o); },
  chi: () => { [220, 330, 440, 660].forEach((f, i) => tone(f, f * 1.5, 0.6, 0.12, 'triangle', ctx.currentTime + i * 0.05)); sample('kiaiBig', { take: 0, rate: 0.94, duck: 0.5 }); },
  good: () => [523, 659, 784].forEach((f, i) => tone(f, f, 0.5, 0.16, 'triangle', ctx.currentTime + i * 0.09)),
};
export function play(name, o) { if (!ctx || ctx.state !== 'running' || vol.sfx <= 0) return; heard[name] = (heard[name] || 0) + 1; if (extra[name]) extra[name](o); else sample(name, o); }
export const heard = {}, ready = () => !!bank;

// Music: a big drum pattern that thickens as the fight heats up, with a plucked pentatonic line.
const scale = [146.8, 174.6, 196, 220, 261.6, 293.7, 349.2, 392];
const riff = [0, -1, 3, -1, 4, 3, -1, 1, 2, -1, 1, -1, 0, -1, -1, -1, 5, -1, 4, -1, 3, 4, -1, 2, 3, -1, 1, -1, 2, 1, 0, -1];
function drum(t, f, p) { tone(f, f * 0.45, 0.3, p, 'sine', t, music); noise(500, 120, 0.7, 0.08, p * 0.5, 'lowpass', t, music); }
function pluck(t, f, p) { tone(f, f * 0.998, 0.75, p, 'triangle', t, music, 0.003); tone(f * 2.01, f * 2, 0.3, p * 0.35, 'sine', t, music, 0.003); }
function tick() {
  if (ctx.state !== 'running') return;
  if (next < ctx.currentTime - 0.5) next = ctx.currentTime + 0.05;
  while (next < ctx.currentTime + 0.2) {
    const s = step % 16, n = riff[step % 32], len = 60 / (intensity > 0 ? 116 : 84) / 2;
    if (vol.music > 0) {
      if (n >= 0) pluck(next, scale[n], 0.22);
      if (intensity > 0) { if (s === 0 || s === 6 || s === 8) drum(next, 105, 0.75); if (s === 3 || s === 11 || s === 14) drum(next, 175, 0.35); if (intensity > 1 && s % 2) drum(next, 230, 0.22); if (s % 4 === 2) noise(5200, 4200, 1, 0.05, 0.1, 'highpass', next, music); }
      else if (s === 0) { drum(next, 82, 0.45); tone(73.4, 73.4, 3, 0.1, 'sine', next, music, 0.6); }
    }
    next += len; step++;
  }
}
