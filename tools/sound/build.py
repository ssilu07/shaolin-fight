"""Every sound in the game, made from scratch: python build.py -> public/snd/bank.bin (16 bit; each name has its own rate).
Rules: all but the throats (voices/, needs ffmpeg) is computed; sounds are stored dry (the game adds one shared room); all takes of a name are matched in loudness;
nothing is driven into distortion. The mix itself (how loud, how often) is in src/audio.js."""
import numpy as np, scipy.signal as sg, json, os, subprocess, sys
H = os.path.dirname(os.path.abspath(__file__)); SR = 48000; R = np.random.default_rng(23)
BANK = {}; RATE = {}; NOTE = {}
T = lambda d: np.arange(int(d * SR)) / SR
ramp = lambda pts, n: np.interp(np.linspace(0, 1, n), *zip(*pts))
def lp(x, f, o=2): return sg.sosfilt(sg.butter(o, f, fs=SR, output='sos'), x)
def hp(x, f, o=2): return sg.sosfilt(sg.butter(o, f, 'high', fs=SR, output='sos'), x)
def bp(x, a, b, o=2): return sg.sosfilt(sg.butter(o, [a, b], 'band', fs=SR, output='sos'), x)
def bell(x, f, db, q=1.):
    A = 10 ** (db / 40); w = 2 * np.pi * f / SR; al = np.sin(w) / 2 / q; c = -2 * np.cos(w); a0 = 1 + al / A
    return sg.lfilter([(1 + al * A) / a0, c / a0, (1 - al * A) / a0], [1, c / a0, (1 - al / A) / a0], x)
norm = lambda x: x / (abs(x).max() + 1e-12)
soft = lambda x, k: np.tanh(norm(x) * k) / np.tanh(k)
def mix(*ps):
    n = max(int(o * SR) + len(x) for x, g, o in ps); y = np.zeros(n)
    for x, g, o in ps: i = int(o * SR); y[i:i + len(x)] += x * g
    return y
_K = np.vstack([sg.butter(2, 60, 'high', fs=SR, output='sos')])
def loud(x):
    """Loudest 60 ms as the ear weighs it, in dB."""
    y = _K_shelf(sg.sosfilt(_K, np.concatenate([x, np.zeros(SR // 10)]))); m = int(.06 * SR); c = np.concatenate([[0], np.cumsum(y * y)]); return 10 * np.log10((c[m:] - c[:-m]).max() / m + 1e-12)
def _K_shelf(x): return x + .58 * sg.sosfilt(sg.butter(1, 1600, 'high', fs=SR, output='sos'), x)
def add(name, x, rate=32000, level=-17., fade=.03, top=.89):
    x = np.asarray(x, float); e = np.where(abs(x) > abs(x).max() * .003)[0][-1] + 1; x = x[:e].copy(); k = min(len(x) // 2, int(fade * SR)); x[-k:] *= np.cos(np.linspace(0, np.pi / 2, k)) ** 2
    x *= 10 ** ((level - loud(x)) / 20); pk = abs(x).max()
    if pk > top: x = hold(x, top)
    BANK.setdefault(name, []).append(sg.resample_poly(x, rate, SR)); RATE[name] = rate
def hold(x, top):
    """Look-ahead limiter: turns the few loudest instants down smoothly, no clipping."""
    m = int(.0015 * SR); need = np.minimum(1, top / (abs(x) + 1e-9)); g = -np.max(np.lib.stride_tricks.sliding_window_view(np.pad(-need, m, constant_values=-1), 2 * m + 1), axis=1); w = np.hanning(2 * m + 1); w /= w.sum(); return x * np.minimum(need, np.convolve(np.pad(g, m, mode='edge'), w, 'valid'))

# ---------- a throat ----------
OS = 4
def folds(f0, jit, shim, sub, oq, ta):
    """Air pulses of the vocal folds (flow derivative), four times oversampled so high voices stay clean."""
    n = len(f0); S = SR * OS; y = np.zeros(n * OS + 8); opened = np.zeros(n * OS + 8); t = 0.; k = 0; drift = 0.
    while t < n * OS - 8:
        drift = drift * .8 + R.normal() * .6; T0 = S / f0[min(n - 1, int(t / OS))] * (1 + jit * drift); i = np.arange(int(np.ceil(t)), min(len(y), int(np.ceil(t + T0)))); u = (i - t) / T0
        A = max(.05, 1 + shim * R.normal()) * (1 - sub * (k % 2)); tp = oq * .74; end = np.exp(4 * oq) * np.sin(np.pi * oq / tp)
        y[i] = np.where(u < oq, np.exp(4 * np.minimum(u, oq)) * np.sin(np.pi * np.minimum(u, oq) / tp), end * np.exp(-(u - oq) / ta)) / -end * A; opened[i] = np.where(u < oq, np.sin(np.pi * u / oq), 0); t += T0; k += 1
    return sg.resample_poly(y[:n * OS], 1, OS), np.clip(sg.resample_poly(opened[:n * OS], 1, OS), 0, 1)
VOW = dict(a=(820, 1280, 2650, 3500, 4400), A=(700, 1120, 2500, 3400, 4300), i=(320, 2200, 2950, 3600, 4500), e=(540, 1780, 2600, 3500, 4400), o=(500, 880, 2450, 3300, 4200), u=(360, 800, 2300, 3200, 4100), x=(560, 1450, 2450, 3350, 4300))
def tract(x, vow, size, wide, blk=64):
    """Mouth and throat: a chain of resonances that glide from vowel to vowel."""
    n = len(x); F = np.array([ramp([(p, VOW[v][k] * size) for p, v in vow], n) for k in range(5)]); hi = [f * size for f in range(5400, 12600, 1050)]; Bw = [85, 105, 160, 240, 320] + [500 + 60 * i for i in range(len(hi))]; y = np.zeros(n); z = np.zeros((len(Bw), 2))
    for i in range(0, n, blk):
        f = np.concatenate([F[:, i], hi]); r = np.exp(-np.pi * np.array(Bw) * wide / SR); B = 2 * r * np.cos(2 * np.pi * f / SR); C = -r * r; sos = np.zeros((len(f), 6)); sos[:, 0] = 1 - B - C; sos[:, 3] = 1; sos[:, 4] = -B; sos[:, 5] = -C; y[i:i + blk], z = sg.sosfilt(sos, x[i:i + blk], zi=z)
    return y
def voice(d, f0, vow, amp, h=.03, breath=.05, jit=.004, shim=.04, sub=0., oq=.55, ta=.008, size=1., wide=1., tail=.0):
    """h: breath before the voice catches. tail: breath left over at the end."""
    n = int(d * SR); F0 = ramp(f0, n); w = lp(R.normal(size=n + SR // 4), 9)[SR // 4:]; F0 = F0 * (1 + .012 * w / (w.std() + 1e-9)); s, o = folds(F0, jit, shim, sub, oq, ta); t = np.arange(n) / SR
    on = np.clip((t - h * .6) / (.012 + h * .5), 0, 1) ** 1.5; air = hp(R.normal(size=n), 400) * .05; a = ramp(amp, n); src = s * on * a + air * (breath * 20 * (.25 + .9 * o) * a + 9 * np.clip(1 - t / max(h, 1e-3), 0, 1) ** .7 * (h > .012) + tail * 8 * ramp([(0, 0), (.55, 0), (.75, 1), (1, 0)], n))
    return hp(tract(lp(src, 9000, 1), vow, size, wide), 90)
def shine(x, mud=-2, bite=6, air=3): return bell(bell(bell(x, 320, mud, .9), 3000, bite, .8), 6500, air, .9)
# ---------- the monk: a grown man's shout, short, from the belly ----------
K = [(0, .3), (.1, .95), (.45, 1), (.75, .6), (1, 0)]
for d, f, v, h in ((.30, [(0, 215), (.16, 318), (.5, 296), (1, 205)], [(0, 'a'), (1, 'A')], .045),   # HAA
                   (.33, [(0, 190), (.3, 290), (.6, 325), (1, 225)], [(0, 'i'), (.2, 'e'), (.4, 'a'), (1, 'a')], .01),  # YAA
                   (.20, [(0, 250), (.25, 305), (1, 190)], [(0, 'x'), (.4, 'A'), (1, 'o')], .035),   # HUH
                   (.25, [(0, 220), (.3, 330), (.7, 300), (1, 215)], [(0, 'i'), (.25, 'a'), (1, 'A')], .03),   # HYA
                   (.36, [(0, 270), (.2, 310), (.6, 260), (1, 165)], [(0, 'a'), (.6, 'A'), (1, 'o')], .05),  # HAAH
                   (.19, [(0, 260), (.4, 292), (1, 215)], [(0, 'e'), (1, 'x')], .035),   # HEH
                   (.27, [(0, 205), (.35, 322), (1, 230)], [(0, 'u'), (.28, 'a'), (1, 'a')], .01),  # WAH
                   (.24, [(0, 235), (.25, 280), (1, 175)], [(0, 'o'), (.4, 'o'), (1, 'u')], .04)):   # HOH
    add('kiai', soft(shine(voice(d + .05, f, v, K, h=h, breath=.13, jit=.008, sub=.07, ta=.005, tail=.16)), 1.1), 44100)
for d, f, v in ((.62, [(0, 200), (.15, 300), (.5, 372), (.8, 350), (1, 225)], [(0, 'i'), (.1, 'e'), (.22, 'a'), (1, 'a')]), (.55, [(0, 240), (.25, 352), (.65, 335), (1, 190)], [(0, 'a'), (.7, 'a'), (1, 'A')]), (.7, [(0, 210), (.2, 330), (.6, 345), (1, 180)], [(0, 'u'), (.18, 'a'), (.8, 'a'), (1, 'o')])):
    add('kiaiBig', soft(shine(voice(d, f, v, [(0, .25), (.08, .85), (.4, 1), (.75, .85), (1, 0)], h=.03, breath=.16, jit=.009, shim=.07, sub=.14, ta=.004, tail=.18)), 1.2), 44100)
for d, f, v in ((.24, [(0, 200), (.2, 238), (1, 135)], 'A'), (.20, [(0, 185), (.3, 205), (1, 120)], 'o'), (.28, [(0, 225), (.15, 262), (1, 140)], 'x'), (.22, [(0, 170), (.2, 220), (1, 125)], 'e')): add('pain', shine(voice(d, f, [(0, v), (1, 'o')], [(0, .6), (.08, 1), (.4, .55), (1, 0)], h=.012, breath=.12, jit=.012, shim=.10, tail=.3), -3, 2, 1), 44100)
for d, a, b in ((.7, 125, 158), (.8, 140, 170)): add('strain', shine(voice(d, [(0, a), (.5, b), (1, a * .95)], [(0, 'u'), (.5, 'x'), (1, 'x')], [(0, 0), (.12, .8), (.6, 1), (1, 0)], h=.01, breath=.12, jit=.02, shim=.14, sub=.18), -3, 1, 0))
add('fallen', shine(voice(1.0, [(0, 230), (.15, 262), (.5, 190), (1, 95)], [(0, 'a'), (.5, 'A'), (1, 'o')], [(0, .5), (.06, 1), (.45, .6), (1, 0)], h=.03, breath=.16, jit=.012, shim=.10, tail=.5), -3, 2, 1), 44100)
# ---------- the dead: a slack throat, single slow pulses, more air than voice ----------
def corpse(d, f, vow, amp, size=.9, jit=.07, shim=.28, sub=.35, breath=.35, rattle=.35, **k):
    x = voice(d, f, vow, amp, h=.0, breath=breath, jit=jit, shim=shim, sub=sub, oq=.62, ta=.02, size=size, wide=1.5, **k); n = len(x); g = lp(R.normal(size=n), 14); wob = 1 + .22 * g / (g.std() + 1e-9); y = norm(x) * np.clip(wob, .3, 1.7)
    fl = np.zeros(n); t = 0
    while t < n: fl[int(t)] = R.uniform(.3, 1); t += SR / R.uniform(16, 34)
    q = np.arange(int(.03 * SR)) / SR; wet = bp(np.convolve(fl, (q / .005) * np.exp(1 - q / .005))[:n] * R.normal(size=n), 350, 1500, 3) * ramp(amp, n); return bell(y + rattle * norm(wet), 260, -3, .8)
for d, a, b, v in ((1.0, 78, 96, 'uoA'), (1.3, 88, 70, 'xoo'), (.8, 92, 118, 'Axo'), (1.15, 72, 84, 'ouo'), (1.5, 82, 100, 'uAo'), (.7, 105, 90, 'Aoo'), (1.2, 66, 78, 'oxu'), (.9, 98, 74, 'xAo')): add('groan', corpse(d, [(0, a), (.5, b), (1, a * .82)], [(0, v[0]), (.5, v[1]), (1, v[2])], [(0, 0), (.2, .75), (.55, 1), (.8, .6), (1, 0)]), level=-19)
for d, p in ((.55, 330), (.46, 290), (.65, 375), (.5, 410)): add('shriek', shine(corpse(d, [(0, p * .7), (.2, p), (.6, p * .88), (1, p * .5)], [(0, 'e'), (.3, 'a'), (1, 'A')], [(0, .2), (.12, .85), (.55, 1), (1, 0)], size=.97, jit=.03, shim=.2, sub=.3, breath=.5, rattle=.15), -3, 1, 1), level=-18)
for d, p, v in ((.24, 150, 'xo'), (.20, 125, 'Ao'), (.28, 170, 'ax'), (.22, 135, 'ou'), (.26, 115, 'xu'), (.21, 160, 'Ax')): add('gasp', corpse(d, [(0, p * 1.15), (.15, p * 1.25), (1, p * .62)], [(0, v[0]), (1, v[1])], [(0, .75), (.08, 1), (.4, .5), (1, 0)], jit=.035, shim=.18, sub=.2, breath=.45, rattle=.2), level=-18)
for d, p in ((.9, 165), (1.15, 128), (.8, 190), (1.0, 145), (1.3, 112)): add('die', corpse(d, [(0, p), (.12, p * 1.2), (.45, p * .78), (1, p * .4)], [(0, 'a'), (.45, 'A'), (1, 'u')], [(0, .6), (.06, 1), (.35, .65), (.7, .3), (1, 0)], jit=.05, breath=.5, rattle=.3), level=-18)
# ---------- the bosses: the same slack throat in a chest twice the size, with weight under it ----------
def beast(d, f, vow, amp, size=.72):
    a = norm(corpse(d, f, vow, amp, size=size, jit=.03, shim=.16, sub=.4, breath=.3, rattle=.25)); b = norm(corpse(d, [(p, q * .5) for p, q in f], vow, amp, size=size * .9, jit=.05, rattle=.4)); n = min(len(a), len(b)); under = norm(lp(R.normal(size=n), 130)) * ramp(amp, n); return a[:n] + .7 * b[:n] + .35 * under
for d, f in ((1.6, [(0, 95), (.18, 150), (.55, 162), (1, 62)]), (1.3, [(0, 130), (.25, 158), (.7, 118), (1, 60)]), (1.8, [(0, 85), (.3, 138), (.6, 146), (1, 58)])): add('roar', shine(beast(d, f, [(0, 'o'), (.18, 'a'), (.65, 'A'), (1, 'o')], [(0, .15), (.1, .9), (.5, 1), (.8, .5), (1, 0)]), -2, 2, 0), rate=24000, level=-15)
for d, f in ((.7, 72), (.55, 88), (.85, 64), (.6, 80)): add('snarl', beast(d, [(0, f), (.5, f * 1.3), (1, f * .8)], [(0, 'x'), (.5, 'e'), (1, 'A')], [(0, .15), (.2, .9), (.65, 1), (1, 0)], .76), 24000, level=-18)
# ---------- blows: snap, wood, flesh and weight, each its own layer ----------
decay = lambda t, k, a=.0004: np.exp(-t / k) * np.clip(t / a, 0, 1)
def drop(d, f0, f1, k, sw=.03): t = T(d); return np.sin(2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t / sw)) / SR) * decay(t, k, .0015)
def nz(d, a, b, k, at=.0004): t = T(d); return norm(bp(R.normal(size=len(t)), a, b) * decay(t, k, at))
def modes(d, fs, ks, gs): t = T(d); return norm(sum(np.sin(2 * np.pi * f * t + R.random() * 6) * np.exp(-t / k) * g for f, k, g in zip(fs, ks, gs)))
def staff(p=1.): f = R.uniform(.9, 1.12) * p; return modes(.16, [540 * f, 1240 * f, 2210 * f, 3480 * f, 5100 * f], [.026, .018, .012, .008, .005], [1, .9, .7, .5, .35])
def flesh(k=1.): return norm(mix((nz(.14, 220, 1300, .024 * k, .001), 1, 0), (nz(.06, 900, 3800, .010, .0005), .7, .001), (nz(.05, 500, 2200, .012), .4, .012 + .006 * R.random())))
for j in range(8): u = R.uniform; add('hit', mix((nz(.03, 2200, 13000, .0045), u(.75, .95), 0), (staff(), u(.45, .65), .0005), (flesh(), .85, .001), (drop(.18, 210 * u(.9, 1.1), 92, .038), .60, .001)), 44100, -16)
for j in range(5): u = R.uniform; add('heavy', mix((nz(.04, 1800, 13000, .007), .85, 0), (staff(.8), .45, .0005), (flesh(1.5), 1, .001), (drop(.36, 165 * u(.92, 1.08), 52, .085), .95, .001), (nz(.10, 1200, 5200, .018), .30, .016)), 44100, -14)
for j in range(5): u = R.uniform; add('kick', mix((nz(.03, 1500, 9000, .006), .6, 0), (flesh(1.4), 1, .001), (drop(.28, 150 * u(.9, 1.1), 60, .065), .95, .001), (nz(.08, 700, 3000, .014), .35, .010)), 44100, -15)
for j in range(5): u = R.uniform; add('thud', mix((drop(.26, 112 * u(.9, 1.1), 50, .06), 1, 0), (nz(.16, 120, 900, .032, .001), .9, .001), (nz(.22, 1100, 6500, .045, .006), .16, .012), (nz(.08, 160, 1100, .02), .40, .07 + .025 * u())), level=-18)
def whoosh(d, f, wide, peak=.55):
    n = int(d * SR); u = np.arange(n) / n; c = np.exp(-((u - peak) / .19) ** 2); x = R.normal(size=n); y = np.zeros(n); z = np.zeros((2, 2))
    for i in range(0, n, 96): fc = f * (.40 + .85 * c[i]); s = sg.butter(2, [fc / wide, min(fc * wide, 21000)], 'band', fs=SR, output='sos'); y[i:i + 96], z = sg.sosfilt(s, x[i:i + 96], zi=z)
    return norm(y * c ** 1.5 * np.sin(np.pi * u) ** .5)
for f, d in ((1500, .19), (1850, .17), (1250, .22), (2100, .16), (1650, .20), (1400, .18)): add('swing', mix((whoosh(d, f, 1.9), 1, 0), (whoosh(d, f * .38, 1.9), .55, 0), (whoosh(d, f * 2.8, 1.7, .6), .28, 0)), 44100, -22)
for f, d in ((800, .34), (950, .30), (700, .37), (1050, .28)): add('sweep', mix((whoosh(d, f, 2.1, .6), 1, 0), (whoosh(d, f * .33, 1.9, .6), .85, 0), (whoosh(d, f * 3.4, 1.8, .63), .30, 0)), 44100, -20)
for q in (1, 1.12): add('twirl', mix(*[(whoosh(.10, f * q, 1.7, .5), g, o * q) for o, f, g in ((0, 1500, .6), (.10, 1850, .8), (.20, 1400, .75), (.30, 1750, 1), (.41, 1950, .85), (.51, 1500, .6))]), 44100, -23)
for j in range(4): t = T(.2); m = lp(R.normal(size=len(t)), 45); add('cloth', bp(R.normal(size=len(t)), 500, 6000) * np.exp(-((t - .06) / .035) ** 2) * np.clip(1 + .8 * m / m.std(), .1, 3), 32000, -26)
def crack(): return [(nz(.03, 1500, 12000, .004), R.uniform(.25, .8), R.random() ** 2 * .18) for _ in range(14)] + [(modes(.12, [520 * f, 1230 * f, 2300 * f, 3700 * f], [.022, .015, .010, .006], [1, .8, .6, .3]), R.uniform(.25, .65), R.random() ** 1.4 * .38) for f in R.uniform(.8, 1.7, 10)]
for j in range(3): add('wood', mix((drop(.26, 210, 78, .05), .9, 0), (nz(.10, 400, 2600, .02), .8, 0), *crack()), 44100, -16)
def splash():
    p = [(nz(.5, 180, 1500, .10, .008), 1, 0), (nz(1.0, 1200, 11000, .24, .03), .5, .02), (drop(.26, 140, 58, .07), .7, 0)]
    for _ in range(70): f = R.uniform(420, 2300); t = T(.06); p.append((np.sin(2 * np.pi * (f * t + f * 3.2 * t * t)) * np.exp(-t / .014) * np.clip(t / .002, 0, 1), R.uniform(.03, .15), .07 + R.random() ** 1.6 * .95))
    return mix(*p)
for j in range(2): add('splash', splash(), 44100, -17)
def rubble(): return [(nz(.05, R.uniform(500, 1500), R.uniform(3000, 9000), .008), R.uniform(.06, .3), .03 + R.random() ** 1.5 * .5) for _ in range(22)]
for j in range(3): add('stone', mix((drop(.42, 105 * R.uniform(.92, 1.08), 38, .11), 1.1, 0), (nz(.3, 90, 900, .055), 1, 0), (nz(.05, 1500, 11000, .008), .55, 0), *rubble()), 44100, -15)
# ---------- feet ----------
def foot(low, a, b, grit, k=.016): p = [(drop(.09, low, low * .6, .016), .7, 0), (nz(.09, a, b, k, .002), 1, 0)] + [(nz(.02, 1800, 9000, .003), R.uniform(.05, .25) * grit, R.random() * .09) for _ in range(9)] + [(nz(.05, a * 1.4, b * 1.3, .010, .003), .45, .045 + .015 * R.random())]; return mix(*p)
_t=0
for j in range(6): add('stepDirt', foot(95, 180, 1500, 1.2, .022), level=-24); add('stepStone', foot(130, 450, 4200, .7, .010), level=-24)
for j in range(5): add('stepWood', mix((foot(140, 250, 1800, .2, .012), .7, 0), (modes(.16, [185 * R.uniform(.9, 1.1), 410, 760, 1290], [.040, .026, .016, .01], [1, .7, .4, .2]), .8, 0)), level=-23)
# ---------- the great bell ----------
t = T(6.0); P = [(61, .30, 5), (105, .40, 6), (136, .5, 6), (174, 1, 3.4), (246, .45, 4), (323, .24, 2.4), (410, .24, 3), (431, .3, 2.6), (542, .6, 3.2), (626, .33, 2.4), (791, .31, 1.8), (1113, .22, 1.2), (1174, .26, 1.2), (1330, .2, .9), (1720, .16, .6), (2240, .12, .4), (3110, .08, .25)]
g = sum(a * np.exp(-t * 3.2 / d) * (np.sin(2 * np.pi * f * t) + .7 * np.sin(2 * np.pi * (f + .6) * t + 1)) for f, a, d in P); g[:int(.006 * SR)] *= np.linspace(0, 1, int(.006 * SR)); add('gong', mix((norm(g), 1, 0), (nz(.10, 500, 6000, .015), .35, 0), (drop(.35, 120, 60, .08), .5, 0)), 16000, -15, .8)
# ---------- places: loops with no seam (made in a circle) ----------
def ring(sec, shape):
    n = int(sec * SR); f = np.fft.rfftfreq(n, 1 / SR); return np.fft.irfft(np.exp(2j * np.pi * R.random(len(f))) * np.where(f > 0, shape(np.maximum(f, .01)), 0), n)
band = lambda a, b, s=1.: (lambda f: 1 / np.sqrt(1 + (a / f) ** 4) / np.sqrt(1 + (f / b) ** 4) / f ** (s / 2))
def slow(sec, hz, lo, hi): x = ring(sec, lambda f: (f <= hz) * 1. * (f >= 1 / sec)); x = (x - x.min()) / (np.ptp(x)); return lo + (hi - lo) * x
def wrap(y, x, at): i = (int(at * SR) + np.arange(len(x))) % len(y); np.add.at(y, i, x)
def loop(name, y, level, rate=24000): y = y / y.std() * 10 ** (level / 20); BANK[name] = [sg.resample(y, int(len(y) * rate / SR))]; RATE[name] = rate
unit = lambda x: x / x.std()
def fire(sec=6.):
    y = unit(ring(sec, band(70, 420, 1))) * .5 * slow(sec, 3, .6, 1.3) + unit(ring(sec, band(900, 5000, 1))) * .12 * slow(sec, 5, .4, 1.4)
    for _ in range(int(sec * 16)): wrap(y, nz(.03, R.uniform(900, 3000), R.uniform(5000, 14000), R.uniform(.001, .005)) * R.random() ** 2.5 * 5, R.random() * sec)
    return hold(y, 4.5)
def night(sec=8.):
    y = unit(ring(sec, band(110, 500, 1.2))) * .35 * slow(sec, .6, .4, 1.2)
    for f, per, off, g, n in ((4350, .8, .1, .30, 3), (4720, 1.0, .5, .20, 4), (3950, 1.6, .9, .13, 5), (5150, .667, .3, .10, 2)):
        for k in range(int(round(sec / per))):
            for m in range(n): t = T(.022); wrap(y, np.sin(2 * np.pi * f * t) * np.sin(np.pi * t / .022) ** 2 * g * R.uniform(.7, 1), off + k * per + m * .034)
    return y
def wind(sec=9.): return unit(ring(sec, band(140, 520, 1.4))) * slow(sec, .5, .35, 1.3) + unit(ring(sec, band(1800, 6000, 1))) * .22 * slow(sec, .8, .1, 1.3)
def river(sec=6.):
    y = unit(ring(sec, band(260, 2600, 1.2))) * slow(sec, 2, .8, 1.15)
    for _ in range(int(sec * 45)): f = R.uniform(350, 1500); t = T(.05); wrap(y, np.sin(2 * np.pi * (f * t + f * 2.5 * t * t)) * np.exp(-t / .012) * np.clip(t / .003, 0, 1) * R.uniform(.2, .9), R.random() * sec)
    return y
def birds(sec=11.):
    y = unit(ring(sec, band(150, 600, 1.3))) * .10 * slow(sec, .5, .4, 1.2)
    for at, f, n, up, g in ((.6, 3300, 3, 1.18, .5), (3.1, 4100, 5, .9, .28), (5.2, 2750, 2, 1.3, .45), (7.4, 3600, 4, 1.08, .3), (9.3, 4500, 6, .95, .2)):
        for k in range(n): d = .085; t = T(d); ph = 2 * np.pi * np.cumsum(f * (1 + (up - 1) * t / d) * (1 + .02 * np.sin(2 * np.pi * 42 * t))) / SR; wrap(y, np.sin(ph) * np.sin(np.pi * t / d) ** 1.5 * g * R.uniform(.7, 1), at + k * .135)
    return y
loop('fire', fire(), -26, 32000); loop('night', night(), -30); loop('wind', wind(), -27); loop('river', river(), -27); loop('birds', birds(), -30)
# ---------- instruments ----------
def pluck(f, d=2.4, bright=5200):
    """A silk string on a wooden box (Karplus-Strong): plucked near the bridge, two strings a hair apart."""
    y = 0
    for det in (0, 1):
        N = int(round(SR / f - .5)) + det * (f < 200); m = N * 2; x = np.zeros(int(d * SR)); b = lp(R.uniform(-1, 1, size=m), bright, 1); x[:N] = b[:N] - b.mean(); k = max(2, int(N * .13)); x[k:] -= .9 * x[:-k]; a = np.zeros(N + 2); a[0] = 1; g = .001 ** (1 / (f * d * 1.05)); a[N] = -.5 * g; a[N + 1] = -.5 * g; y = y + sg.lfilter([1], a, x) * (1, .5)[det]
    y = norm(y); y = y + .25 * bp(y, 180, 420, 1) + .2 * bp(y, 900, 1600, 1); y = hp(y, 70) + .12 * np.concatenate([nz(.02, 1500, 7000, .003), np.zeros(len(y) - int(.02 * SR))]); return y, SR / (int(round(SR / f - .5)) + .5)
for f in (73.4, 110, 146.8, 220, 293.7, 440): y, true = pluck(f); add('string', y, 32000, -19, .3); NOTE.setdefault('string', []).append(round(true, 3))
def drum(f, k, hard, d=1.1): t = T(d); return mix((drop(d, f * 1.5, f, k, .022), 1, 0), (modes(d, [f * 1.59, f * 2.14, f * 2.65, f * 3.5], [k * .5, k * .35, k * .25, k * .15], [.5, .35, .25, .15]), .45, 0), (nz(.10, 200, 1400, .016), .4, 0), (nz(.02, 1500, 8000, .004), hard, 0))
for j in range(3): add('taiko', drum(62 * R.uniform(.985, 1.015), .30, .25, 1.3), 16000, -15, .2)
for j in range(3): add('tom', drum(118 * R.uniform(.985, 1.015), .16, .35, .8), 24000, -18, .1)
for j in range(3): add('rim', mix((modes(.1, [820, 1710, 2900, 4300], [.016, .011, .008, .005], [1, .8, .5, .3]), 1, 0), (nz(.02, 2500, 11000, .003), .4, 0)), 32000, -22)
for f in (293.7, 440.0):
    d = 2.6; t = T(d); e = np.clip(t / .16, 0, 1) ** 1.2 * np.clip((d - t) / .7, 0, 1); vib = 1 + .007 * np.sin(2 * np.pi * 4.8 * t) * np.clip((t - .6) / .8, 0, 1) - .02 * np.exp(-t / .05); ph = 2 * np.pi * np.cumsum(f * vib) / SR; w = R.normal(size=len(t)); y = sum(np.sin(ph * k) * g for k, g in ((1, 1), (2, .28), (3, .16), (4, .05), (5, .03))) + .9 * bp(w, f * .9, f * 1.1, 1) + .10 * bp(w, 1500, 5000); add('flute', y * e, 32000, -22, .3); NOTE.setdefault('flute', []).append(f)
sec = 8.; y = np.zeros(int(sec * SR)); t = T(sec)
for f, g in ((73.375, 1), (73.625, .7), (110.0, .55), (110.25, .4), (146.75, .35), (146.875, .3), (220, .12)): # whole numbers of turns in 8 s, so it joins up
    y += g * sum(np.sin(2 * np.pi * f * k * t + R.random() * 6) / k ** 1.6 for k in range(1, 7)) * (1 + .25 * np.sin(2 * np.pi * R.integers(1, 4) / sec * t + R.random() * 6))
loop('drone', y, -26, 16000)
# ---------- weight, wood on wood, a heart, and the menus (kept last, so that every sound above comes out as it always has) ----------
fat = lambda x, k: norm(np.tanh(norm(x) * k)) # a small speaker cannot sound 50 Hz, but it can sound what 50 Hz leaves behind
for j in range(3): u = R.uniform; add('punch', mix((lp(fat(drop(.42, 190 * u(.94, 1.06), 47, .10, .035), 2.6), 900), 1, 0), (nz(.05, 160, 900, .012), .35, 0)), 32000, -14, .06)
for j in range(3): u = R.uniform; add('clack', mix((nz(.02, 2600, 14000, .0025), .8, 0), (modes(.24, [1180 * u(.96, 1.04), 2050, 3370, 4900, 7100], [.045, .032, .020, .012, .007], [1, .85, .6, .4, .25]), 1, .0003), (drop(.12, 260, 130, .028), .5, 0)), 44100, -15)
for j, f in enumerate((1174.7, 1568.0)): add('ring', mix((modes(1.5, [f, f * 1.003, f * 2.76, f * 5.4], [.42, .40, .20, .08], [1, .6, .35, .15]), 1, 0), (nz(.02, 3000, 12000, .002), .12, 0)), 32000, -21, .3)
add('heart', mix((lp(fat(drop(.20, 92, 50, .050, .03), 3), 420), 1, 0), (lp(fat(drop(.18, 110, 62, .036, .03), 3), 480), .62, .19)), 16000, -17, .05)
for j in range(3): u = R.uniform; add('tick', mix((modes(.07, [900 * u(.97, 1.03), 1880, 3050], [.013, .008, .005], [1, .5, .25]), 1, 0), (nz(.01, 2500, 9000, .0015), .25, 0)), 32000, -23)
for j in range(3): u = R.uniform; f = 2450 * u(.97, 1.03); add('coin', mix((modes(.5, [f, f * 1.47, f * 2.09, f * 2.56], [.07, .055, .04, .02], [1, .7, .5, .3]), .7, 0), (modes(.5, [f * 1.19, f * 1.75, f * 2.49], [.11, .07, .04], [1, .6, .4]), 1, .062)), 44100, -21, .1)
# ---------- recorded throats ----------
# Made with ElevenLabs sound effects (Starter plan, December 2026) and kept in voices/. They take the place of the synthetic throats above, which stay as a fallback.
# name: loudness, rate, then [file, start, seconds] for each take
TAKES = dict(
    kiai=(-17, 44100, [('kiai_a', a, d) for a, d in ((1.14, .34), (2.29, .33), (3.50, .32), (4.12, .20), (5.75, .28), (6.96, .30), (8.09, .28), (8.70, .20))]),
    kiaiBig=(-17, 44100, [('kiaiBig_1', .16, .72), ('kiaiBig_2', .23, .72), ('kiaiBig_3', .21, .72), ('kiaiBig_4', .14, .74)]),
    pain=(-17, 44100, [('pain_a', a, d) for a, d in ((.23, .36), (1.49, .30), (2.77, .38), (3.70, .29), (5.19, .32), (6.57, .46))]),
    strain=(-17, 32000, [('strain_a', 1.71, .34), ('strain_a', 2.77, .60), ('strain_a', 4.37, .62)]), fallen=(-17, 44100, [('fallen_b', 0, 1.9)]),
    groan=(-19, 32000, [('groan_a', .54, 1.6), ('groan_a', 3.60, 1.45), ('groan_a', 6.41, 1.05), ('groan_a', 8.33, 1.5), ('groan_b', .45, 1.6), ('groan_b', 4.47, 1.5), ('groan_b', 7.89, 1.6)]),
    shriek=(-18, 32000, [(f'shriek_{i}', 0, .8) for i in (1, 2, 3, 4)]), gasp=(-18, 32000, [('gasp_b', 1.07, .40), ('gasp_b', 1.88, .28), ('gasp_b', 2.75, .36), ('gasp_b', 3.79, .28), ('gasp_a', .85, .28), ('gasp_a', 6.94, .40)]),
    die=(-18, 32000, [('die_1', 0, 1.15), ('die_2', .15, 1.2), ('die_3', 0, 1.15), ('die_4', 0, 1.25)]), roar=(-15, 32000, [('roar_a', .35, 1.65), ('roar_b', .17, 1.9)]), snarl=(-18, 32000, [('snarl_1', 0, .82), ('snarl_2', 0, .78), ('snarl_3', 0, .82), ('snarl_4', .13, .72)]))
def recorded(f): r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{H}/voices/{f}.mp3', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True); return np.frombuffer(r.stdout, '<f4').astype(float)
for name, (level, rate, cuts) in TAKES.items():
    BANK[name] = []
    for f, at, d in cuts: x = recorded(f)[max(0, int((at - .012) * SR)):int((at + d) * SR)].copy(); k = int(.005 * SR); x[:k] *= np.linspace(0, 1, k); add(name, hp(x, 70), rate, level, min(.25, d * .3))
# ---------- pack ----------
if __name__ == '__main__':
    d = (sys.argv[1] if len(sys.argv) > 1 else H + '/../../public/snd') + '/'; os.makedirs(d, exist_ok=True); head = {}; blob = []; at = 0
    for k, L in BANK.items():
        head[k] = []
        for x in L: s = (np.clip(x, -1, 1) * 32767).astype('<i2'); head[k].append([at, len(s)]); blob.append(s); at += len(s)
    j = json.dumps(dict(rate=RATE, note=NOTE, snd=head), separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(d + 'bank.bin', 'wb').write(len(j).to_bytes(4, 'little') + j + np.concatenate(blob).tobytes()); print(round(at * 2 / 1024), 'KB')
