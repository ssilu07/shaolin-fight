# Stick figure strips of the raw clips, side and front.
import numpy as np, sys, os
from PIL import Image, ImageDraw
d = np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), '_raw.npz')); J = list(d['joints']); I = {j: i for i, j in enumerate(J)}
ch = [['Hips','Spine','Spine1','Spine2','Neck','Head','HeadTop_End'], ['Spine2','LeftShoulder','LeftArm','LeftForeArm','LeftHand','LeftHandMiddle1'], ['Spine2','RightShoulder','RightArm','RightForeArm','RightHand','RightHandMiddle1'], ['Hips','LeftUpLeg','LeftLeg','LeftFoot','LeftToeBase','LeftToe_End'], ['Hips','RightUpLeg','RightLeg','RightFoot','RightToeBase','RightToe_End']]; col = ['#ddd','#6cf','#f96','#38f','#f33']
names = sys.argv[2].split(','); n = 14; W, H = 118, 130; im = Image.new('RGB', (W * n, H * 2 * len(names)), '#111'); g = ImageDraw.Draw(im)
for r, nm in enumerate(names):
    P = d[nm + '_p']; F = np.linspace(0, len(P) - 1, n).round().astype(int)
    for c, f in enumerate(F):
        for v, (ax, s) in enumerate([(2, 1), (0, 1)]):
            o = P[f, 0, ax]; oy = (2 * r + v) * H
            for k, b in zip(col, ch): g.line([(c * W + W / 2 + s * (P[f, I[j], ax] - o) * 58, oy + H - 8 - P[f, I[j], 1] * 58) for j in b], fill=k, width=2)
            if v == 0: g.text((c * W + 3, oy + 2), f'{nm if c == 0 else ""} {f} z{P[f,0,2]:.1f} x{P[f,0,0]:.1f}', fill='#ff0')
im.save(sys.argv[1])
