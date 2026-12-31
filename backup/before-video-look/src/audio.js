// Everything you hear is synthesised here; there are no audio files.
let ctx, master, sfx, music, noiseBuf, timer, step = 0, next = 0;
export const vol = { sfx: 0.8, music: 0.5 };
let intensity = 0;

export function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC(); master = ctx.createDynamicsCompressor(); master.connect(ctx.destination);
  sfx = ctx.createGain(); music = ctx.createGain(); sfx.connect(master); music.connect(master); setVolumes();
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  next = ctx.currentTime + 0.1; timer = setInterval(tick, 60);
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
const bank = {
  swing: () => noise(rnd(500, 700), rnd(1500, 2100), 1.6, 0.16, 0.35, 'bandpass', undefined, undefined, 0.05),
  heavy: () => noise(260, 1500, 1.2, 0.28, 0.5, 'bandpass', undefined, undefined, 0.09),
  hit: () => { tone(rnd(210, 260), 70, 0.13, 0.7, 'triangle'); noise(1900, 500, 1, 0.07, 0.55); tone(rnd(780, 900), 420, 0.05, 0.25, 'square'); },
  slam: () => { tone(130, 36, 0.4, 1); noise(900, 120, 0.7, 0.3, 0.7, 'lowpass'); },
  kick: () => { tone(170, 48, 0.2, 0.9); noise(1200, 250, 0.8, 0.11, 0.5, 'lowpass'); },
  thud: () => { tone(95, 40, 0.18, 0.5); noise(420, 120, 0.7, 0.16, 0.35, 'lowpass'); },
  wood: () => { for (let i = 0; i < 4; i++) noise(rnd(900, 2600), 500, 3, 0.09, 0.5, 'bandpass', ctx.currentTime + i * 0.03); tone(260, 90, 0.16, 0.5, 'square'); },
  splash: () => { noise(700, 2600, 0.6, 0.5, 0.6, 'bandpass', undefined, undefined, 0.02); noise(2800, 900, 0.8, 0.9, 0.2, 'bandpass', ctx.currentTime + 0.12); },
  dodge: () => noise(900, 300, 0.9, 0.24, 0.3, 'bandpass', undefined, undefined, 0.04),
  jump: () => noise(400, 900, 1, 0.13, 0.2),
  hurt: () => { tone(190, 80, 0.22, 0.6, 'sawtooth'); noise(700, 200, 0.8, 0.16, 0.5, 'lowpass'); },
  groan: () => { const f = rnd(65, 105), t = ctx.currentTime, o = ctx.createOscillator(), m = ctx.createOscillator(), mg = ctx.createGain(), b = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * rnd(0.65, 1.3), t + 0.8); m.frequency.value = rnd(17, 28); mg.gain.value = f * 0.25; m.connect(mg).connect(o.frequency); b.type = 'bandpass'; b.frequency.value = rnd(320, 640); b.Q.value = 2.4; env(g, t, 0.16, 0.4, 0.75); o.connect(b).connect(g).connect(sfx); o.start(t); m.start(t); o.stop(t + 1); m.stop(t + 1); },
  roar: () => { for (const f of [52, 71, 97]) tone(f * 1.5, f, 1.3, 0.35, 'sawtooth', undefined, undefined, 0.12); noise(500, 160, 0.9, 1.3, 0.5, 'lowpass', undefined, undefined, 0.1); },
  gong: () => { [[82, 5, 0.7], [131, 4.2, 0.4], [197, 3.4, 0.3], [223, 2.8, 0.2], [331, 2, 0.16], [467, 1.3, 0.1], [702, 0.8, 0.07]].forEach(([f, d, p]) => { tone(f, f * 0.995, d, p); tone(f * 1.006, f, d * 0.8, p * 0.5); }); noise(1500, 300, 0.7, 0.16, 0.5); },
  chi: () => { [220, 330, 440, 660].forEach((f, i) => tone(f, f * 1.5, 0.6, 0.16, 'triangle', ctx.currentTime + i * 0.05)); noise(300, 3000, 1, 0.7, 0.4, 'bandpass', undefined, undefined, 0.2); },
  gate: () => { bank.slam(); bank.wood(); tone(90, 60, 0.8, 0.3, 'sawtooth'); },
  good: () => [523, 659, 784].forEach((f, i) => tone(f, f, 0.5, 0.16, 'triangle', ctx.currentTime + i * 0.09)),
};
export function play(name) { if (ctx && ctx.state === 'running' && vol.sfx > 0) bank[name]?.(); }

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
