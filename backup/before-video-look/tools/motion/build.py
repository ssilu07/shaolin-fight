# Turns the recorded clips (_raw.npz) into the game's pose vectors: public/char/motion.bin.  Layout matches SLOT in src/poses.js.
import numpy as np, json, os
from scipy.spatial.transform import Rotation as Rot
from scipy.ndimage import gaussian_filter1d
from scipy.interpolate import PchipInterpolator
H = os.path.dirname(os.path.abspath(__file__)); raw = np.load(H + '/_raw.npz'); J = list(raw['joints']); I = {j: i for i, j in enumerate(J)}
S = dict(hip=0, hr=3, ch=7, hd=11, hL=15, hR=18, fL=21, tL=24, fR=28, tR=31, kL=35, kR=38, eL=41, eR=44, st=47, ax=50, g=53, off=55, so=57); N = 58
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-6)
ap = lambda R, v: np.einsum('nij,...j->ni', R, np.asarray(v, float)) if np.ndim(v) == 1 else np.einsum('nij,nj->ni', R, v)
E = lambda x, y, z: Rot.from_euler('YXZ', np.stack(np.broadcast_arrays(y, x, z), -1)).as_matrix()  # same order as the rig
def quat(R):
    q = Rot.from_matrix(R).as_quat()
    for i in range(1, len(q)):
        if q[i] @ q[i - 1] < 0: q[i] *= -1
    return q
def load(name, mirror=False):
    P = raw[name + '_p'].astype(float); R = raw[name + '_r'].astype(float)
    if mirror:
        sw = [I[('Right' + j[4:]) if j.startswith('Left') else ('Left' + j[5:]) if j.startswith('Right') else j] for j in J]; F = np.diag([-1., 1, 1]); P = P[:, sw] * [-1, 1, 1]; R = F @ R[:, sw] @ F
    return P, R
def bones(hp, Rh, Rc):  # where the rig will put chest, arm origin and shoulders
    q = Rot.from_matrix(Rh); mid = np.array([(Rot.from_quat(a) if a @ b > 0 else Rot.from_quat(-a)).as_quat() for a, b in zip(q.as_quat(), Rot.from_matrix(Rc).as_quat())]); b = Rot.from_matrix(Rc).as_quat(); b = b * np.sign((mid * b).sum(1, keepdims=True)); Rm = Rot.from_quat(mid + b).as_matrix()
    C0 = hp + ap(Rh, [0, .1, 0]); chest = C0 + ap(Rh, [0, 0, -.01]) + ap(Rm, [0, .12, -.01]); return C0, {'L': chest + ap(Rc, [.1876, .2357, -.0417]), 'R': chest + ap(Rc, [-.1876, .2357, -.0417])}
def convert(name, lo=0, hi=None, mirror=False, staff=None, loop=False, so=.1, spread=.17, smooth=4, legs=1.):
    P, R = load(name, mirror); T = lambda j: P[:, I[j]]; n = len(P); out = np.zeros((n, N)); Rh, Rc = R[:, I['Hips']], R[:, I['Spine2']]
    hp = (T('LeftUpLeg') + T('RightUpLeg')) / 2 + ap(Rh, [0, .0486, 0]); root = hp.copy(); root[:, 1] = 0
    root = np.repeat(root.mean(0, keepdims=True), n, 0) if loop else gaussian_filter1d(root, smooth, axis=0, mode='nearest')
    hq = hp - root; out[:, 0:3] = hq - [0, .05, 0]; out[:, S['hr']:S['hr'] + 4] = quat(Rh); out[:, S['ch']:S['ch'] + 4] = quat(Rc); out[:, S['hd']:S['hd'] + 4] = quat(R[:, I['Head']]); C0, sh = bones(hq, Rh, Rc); CT = np.transpose(Rc, (0, 2, 1)); wrist = {}
    for s, w in (('L', 'Left'), ('R', 'Right')):
        wrist[s] = sh[s] + T(w + 'Hand') - T(w + 'Arm'); out[:, S['h' + s]:S['h' + s] + 3] = ap(CT, wrist[s] - C0)
        a, e, h = T(w + 'Arm'), T(w + 'ForeArm'), T(w + 'Hand'); d = unit(h - a); el = (e - a) - ((e - a) * d).sum(1, keepdims=True) * d; k = np.clip(np.linalg.norm(el, axis=1, keepdims=True) / .06 - .5, 0, 1); pole = -unit(el) * k + ap(R[:, I[w + 'Arm']], [0, 0, 1]) * (1 - k); out[:, S['e' + s]:S['e' + s] + 3] = gaussian_filter1d(unit(ap(CT, pole)), 1, axis=0)
        out[:, S['f' + s]:S['f' + s] + 3] = T(w + 'Foot') - root - [0, .025, 0]; out[:, S['t' + s]:S['t' + s] + 4] = quat(R[:, I[w + 'Foot']])
        a, e, h = T(w + 'UpLeg'), T(w + 'Leg'), T(w + 'Foot'); d = unit(h - a); kn = (e - a) - ((e - a) * d).sum(1, keepdims=True) * d; k = np.clip(np.linalg.norm(kn, axis=1, keepdims=True) / .06 - .5, 0, 1); out[:, S['k' + s]:S['k' + s] + 3] = gaussian_filter1d(unit(unit(kn) * k + ap(R[:, I[w + 'UpLeg']], [0, 0, 1]) * (1 - k)), 1, axis=0)
    out[:, S['off']:S['off'] + 2] = 1; out[:, S['ax'] + 2] = 1; out[:, S['st']:S['st'] + 3] = hq + [0, .1, .3]
    fist = {s: wrist[s] + (T(w + 'HandMiddle1') - T(w + 'Hand')) * .95 for s, w in (('L', 'Left'), ('R', 'Right'))}
    across = lambda w: unit(T(w + 'HandIndex1') - T(w + 'HandPinky1'))
    if staff == 'grip':  # both hands on one handle: the recorded weapon direction, hands slid apart for a long staff
        ax = unit(gaussian_filter1d(unit(across('Left') + across('Right')) + unit(fist['L'] - fist['R']), .6, axis=0)); c = (fist['L'] + fist['R']) / 2; g = (-spread, spread); off = (0, 0)
    elif staff == 'line':  # guard: the staff runs from the rear fist through the front one
        v = gaussian_filter1d(fist['L'] - fist['R'], 1.5, axis=0); ax = unit(v); c = (fist['L'] + fist['R']) / 2; h = np.linalg.norm(v, axis=1) / 2; g = (-h, h); off = (0, 0)
    elif staff == 'right': ax = unit(gaussian_filter1d(across('Right'), 1.5, axis=0)); c = fist['R']; g = (0, .3); off = (1, 0)
    if staff:
        out[:, 47:50] = c; out[:, 50:53] = ax; out[:, 53] = g[0]; out[:, 54] = g[1]; out[:, 55:57] = off; out[:, 57] = so
    hi = n if hi is None else hi + 1; return out[lo:hi], (root - root[lo])[lo:hi, 2]
def chestbound(out, ref):  # staff keeps its place against the chest, as in the reference pose
    Rc = Rot.from_quat(out[:, 7:11]).as_matrix(); r = Rot.from_quat(ref[7:11]).as_matrix(); C = lambda o: o[..., 0:3] + [0, .15, 0]
    out[:, 47:50] = C(out) + ap(Rc, r.T @ (ref[47:50] - C(ref))); out[:, 50:53] = ap(Rc, r.T @ ref[50:53]); out[:, 53:58] = ref[53:58]; return out
def cyc(x, keys): k = np.array(keys, float); t = np.r_[k[:, 0] - 1, k[:, 0], k[:, 0] + 1]; return PchipInterpolator(t, np.tile(k[:, 1:], (3, 1)))(x % 1)

def runner(kind, n=28):
    """Running stride from textbook gait timing: 28% contact, a flight phase, heel to seat, pelvis and shoulders countering."""
    u = np.arange(n) / n; o = np.zeros((n, N)); w = 2 * np.pi * u; dead = kind == 'dead'
    foot = [[0, .33, .09, -.12], [.05, .17, .085, 0], [.2, -.30, .10, .22], [.28, -.46, .215, .85], [.38, -.60, .44, 1.45], [.49, -.47, .56, 1.45], [.62, -.06, .47, .85], [.76, .36, .33, .25], [.88, .46, .19, -.18]]
    if dead: foot = [[a, z * .9, y if a < .3 else .1 + (y - .1) * .72, p] for a, z, y, p in foot]
    o[:, 1] = (.845 if not dead else .82) - .034 * np.cos(2 * (w - .12 * 2 * np.pi)); o[:, 0] = .018 * np.cos(w - .75); o[:, 2] = 0
    hy = -.17 * np.cos(w); Rh = E((.16 if dead else .09) + .03 * np.cos(2 * w), hy, .05 * np.sin(w - .75)); cy = .24 * np.cos(w - .15) - (0 if dead else .1); Rc = E((.13 if not dead else .62) + .035 * np.cos(2 * w - 1), cy, -.04 * np.sin(w - .75) + (.08 * np.sin(w) if dead else 0))
    o[:, 3:7] = quat(Rh); o[:, 7:11] = quat(Rc); o[:, 11:15] = quat(E(.02 * np.cos(2 * w) + (.05 if not dead else -.02), .06 * np.cos(w), .0 * w + (.16 * np.sin(w + 1) if dead else 0)))
    for s, sg, d in (('L', 1, 0), ('R', -1, .5)):
        f = cyc(u + d, foot); a = S['f' + s]; o[:, a] = sg * (.075 if not dead else .11); o[:, a + 1] = f[:, 1] - .003; o[:, a + 2] = f[:, 0] + (.02 if dead else 0); o[:, S['t' + s]:S['t' + s] + 4] = quat(E(f[:, 2], sg * .1, 0 * u)); o[:, S['k' + s]:S['k' + s] + 3] = unit(np.stack([sg * .1 + hy * .5, .15 + 0 * u, 1 + 0 * u], -1)); o[:, S['e' + s]:S['e' + s] + 3] = unit(np.array([-.45 * sg, .45, .8]))
        arm = -np.cos(w + 2 * np.pi * d - .1)  # opposite the leg
        if dead: o[:, S['h' + s]:S['h' + s] + 3] = np.stack([sg * .22 + 0 * u, .16 + .07 * arm, .42 + .1 * arm], -1)
        else: o[:, S['h' + s]:S['h' + s] + 3] = np.stack([sg * (.27 - .09 * np.clip(arm, 0, 1)), .03 + .13 * arm, .1 + .25 * arm], -1)
    o[:, 55:57] = 1
    if not dead: o[:, 47:50] = np.stack([-.35 + .015 * np.cos(w), o[:, 1] + .075 + .02 * np.cos(2 * w), .03 + .07 * np.cos(w)], -1); o[:, 50:53] = unit(np.stack([.13 + .05 * np.cos(w), .1 + .04 * np.cos(2 * w), 1 + 0 * u], -1)); o[:, 53:58] = [0, .3, 1, 0, .1]
    return o, (.33 + .30) / .2 * (.9 if dead else 1)
def walker(n=36, S_=1.32):
    """An upright, unhurried stride: heel first, roll over the ball, toe off at 62%. The staff hangs at the right side, the left arm swings."""
    u = np.arange(n) / n; o = np.zeros((n, N)); w = 2 * np.pi * u; top = .375; A0 = .083
    def foot(t):  # ankle z, y and pitch (heel up is positive)
        t = t % 1
        if t <= .62:
            p = -.26 * (1 - t / .08) if t < .08 else 0 if t < .38 else 1.02 * ((t - .38) / .24) ** 1.7; z = top - S_ * t
            if p < 0: return z, A0 - .055 * np.sin(p) * .5, p
            b = .115; return z + b * (1 - np.cos(p)) + .06 * np.sin(p), A0 + b * np.sin(p) - .06 * (1 - np.cos(p)), p
        return None
    T = np.arange(200) / 200; K = [(t, *foot(t)) for t in np.r_[0:.62:26j]]; K += [(.70, -.265, A0 + .125, 1.02), (.78, -.02, A0 + .085, .55), (.87, .245, A0 + .045, .02), (.95, .375, A0 + .032, -.25)]
    o[:, 1] = .868 - .017 * np.cos(2 * (w - .06 * 2 * np.pi)); o[:, 0] = .020 * np.cos(w - .31 * 2 * np.pi); hy = -.085 * np.cos(w)
    o[:, 3:7] = quat(E(.02 + 0 * u, hy, .035 * np.cos(w - .25 * 2 * np.pi))); o[:, 7:11] = quat(E(-.035 + .012 * np.cos(2 * w), .085 * np.cos(w - .1), -.02 * np.cos(w - .25 * 2 * np.pi))); o[:, 11:15] = quat(E(.01 * np.cos(2 * w), .02 * np.cos(w), 0 * w))
    for s, sg, d in (('L', 1, 0), ('R', -1, .5)):
        f = cyc(u + d, K); a = S['f' + s]; o[:, a] = sg * (.095 - .012 * np.sin(2 * np.pi * (u + d))); o[:, a + 1] = f[:, 1]; o[:, a + 2] = f[:, 0]; o[:, S['t' + s]:S['t' + s] + 4] = quat(E(f[:, 2], sg * .13, 0 * u)); o[:, S['k' + s]:S['k' + s] + 3] = unit(np.stack([sg * .13 + hy * .5, .1 + 0 * u, 1 + 0 * u], -1)); o[:, S['e' + s]:S['e' + s] + 3] = unit(np.array([-.30 * sg, .15, 1.]))
        arm = -np.cos(w + 2 * np.pi * d - .15); o[:, S['h' + s]:S['h' + s] + 3] = np.stack([sg * (.275 - .03 * np.clip(arm, 0, 1)), -.150 + .045 * np.clip(arm, 0, 1) ** 2, .05 + .17 * arm], -1)
    o[:, 55] = 1; o[:, 47:50] = np.stack([-.285 + o[:, 0], .765 + .010 * np.cos(2 * w), .05 + .065 * np.cos(w - .15)], -1); o[:, 50:53] = unit(np.stack([.10 + .02 * np.cos(w), .24 + .02 * np.cos(2 * w), 1 + 0 * u], -1)); o[:, 53:58] = [0, .3, 1, 0, .1]; return o, S_
def tall(r, chest=.4, hips=.4, lift=0., lean=0.):
    """Straighten the trunk of a recorded clip: keep its turns, take most of the stoop out, stand higher on the legs."""
    o = r[0].copy()
    for a, k, b in ((7, chest, lean), (3, hips, 0)): y, p, z = Rot.from_quat(o[:, a:a + 4]).as_euler('YXZ').T; o[:, a:a + 4] = quat(E(np.where(p > 0, p * k, p) + b, y, z * .7))
    o[:, 1] += lift; o[:, 48] += lift; return (o,) + tuple(r[1:])
clips = {}; add = lambda k, r, **m: clips.__setitem__(k, (r[0], r[1], m))
guard = convert('Idle', staff='line', loop=True, so=.12); print('guard chest', Rot.from_quat(guard[0][0, 7:11]).as_euler('YXZ').round(2), 'hips', Rot.from_quat(guard[0][0, 3:7]).as_euler('YXZ').round(2), guard[0][0, :3].round(2), 'feet', guard[0][0, 21:24].round(2), guard[0][0, 28:31].round(2)); add('guard', tall(guard, .12, .3, .045, -.03), loop=1); G0 = guard[0][0]
def strike_foot(o): z = o[:, S['fL'] + 2] - 0; return int(np.argmax(o[:, S['fL'] + 2] - .8 * (o[:, S['fL'] + 1])))
w, _ = convert('WalkForward', staff='line', loop=True, so=.12); w = w[:-1]; k = strike_foot(w); w = np.roll(w, -k, 0); add('walk', walker(), loop=1, cycle=1)
# the shamble: recorded steps shortened, one leg dragged, trunk folded forward and swaying over the feet
z = w.copy(); u = 2 * np.pi * np.arange(len(z)) / len(z); z[:, S['fL'] + 2] *= .74; z[:, S['fR'] + 2] = z[:, S['fR'] + 2] * .62 - .05; z[:, S['fL']] += .05; z[:, S['fR']] -= .07; r = S['fR'] + 1; z[:, r] = z[:, r].min() + (z[:, r] - z[:, r].min()) * .5; z[:, 1] -= .035; z[:, 0] += .045 * np.sin(u + .6)
z[:, S['tR']:S['tR'] + 4] = quat(E(0, -.4, 0)[None] @ Rot.from_quat(z[:, S['tR']:S['tR'] + 4]).as_matrix()); z[:, 7:11] = quat(E(.5 + .07 * np.cos(2 * u), .16 * np.cos(u), .14 * np.sin(u + .4))); z[:, 11:15] = quat(E(.12 + .06 * np.cos(2 * u - 1), .1 * np.sin(u), .24 + .12 * np.sin(u - .7)))
for s, sg, p in (('L', 1, 0), ('R', -1, 2.4)): z[:, S['h' + s]:S['h' + s] + 3] = np.stack([sg * .27 + .03 * np.sin(u + p), (.05 if sg > 0 else -.12) + .05 * np.cos(u + p), (.36 if sg > 0 else .24) + .06 * np.sin(u + p)], -1); z[:, S['e' + s]:S['e' + s] + 3] = unit(np.array([-.5 * sg, .65, .55]))
z[:, 55:57] = 1; add('shamble', (z, 1.8 * .68), loop=1, cycle=1)
add('run', runner('monk'), loop=1, cycle=1); add('chase', runner('dead'), loop=1, cycle=1)
add('slashA', tall(convert('WeaponSlash', 14, 42, True, 'grip', so=.56), .5,.5,.02)); add('slashB', tall(convert('WeaponSlash', 44, 66, True, 'grip', so=.56), .5,.5,.02)); add('slashC', tall(convert('WeaponSlash', 70, 92, True, 'grip', so=.56), .5,.5,.02)); add('smash', tall(convert('GadaSmash', 18, 56, True, 'grip', so=.56), .6,.6,.01))
add('thrust', tall(convert('StaffThrust', 10, 56, True, 'line', so=.55), .45,.5,.02)); add('kick', convert('Kick', 10, 62, staff='right', so=.1)); add('spinkick', convert('SpinKick', 6, 50, staff='right', so=.1))
h, r = convert('HitStun'); add('flinch', (chestbound(h.copy(), G0), r)); add('reel', (h, r)); add('air', convert('Jump', 18, 52, staff='right', so=.1)); add('leap', convert('Jump', 14, 52))
add('fall', convert('Knockdown', 8, 84, smooth=3)); add('swipe', convert('CrossPunch', 6, 58)); add('hook', convert('Uppercut', 2, 38)); add('hammer', convert('GadaSmash', 14, 56)); add('squat', convert('Crouch', loop=True), loop=1)
head = {}; blob = b''; n = 0
for k, (o, r, m) in clips.items():
    assert np.isfinite(o).all(), k; f = len(o); head[k] = dict(at=n, n=f, **m, **({'stride': round(float(r), 3)} if np.ndim(r) == 0 else {'z': [round(float(x), 3) for x in r]})); blob += np.clip(np.round(o * 8000), -32767, 32767).astype('<i2').tobytes(); n += f
if 'guard' in head: head['guard'].pop('z', None); head['squat'].pop('z', None)
t = json.dumps(dict(N=N, clips=head), separators=(',', ':')).encode(); t += b' ' * (-(len(t) + 4) % 4); open(H + '/../../public/char/motion.bin', 'wb').write(len(t).to_bytes(4, 'little') + t + blob)
print({k: (v['n'], v.get('stride')) for k, v in head.items()}, 'bytes', len(blob) + len(t))
