"""BIPED BEAR s2 (2026-11-30): the UPRIGHT Hibernyx (sculpt_hibup.py) on the biped plan (rig-2026-11-24/tools/plans/biped.py, 26 bones),
the same plan + bear gait dials as the baked Tidebrok / Tidebvex (rig_bipbear.py), so the three walk alike. Her skeleton is her sculpt's
own landmarks (sculpt_hibup.LM); weights = skin capsules + gates (as m244-vulnara-2026-11-27/tools/rig_biped.py): arm / leg by which
chain a vertex is nearer, relaxed over the mesh's own edges, her soles rigid. Eyes ride their nearest body vertex; each snowflake rides
her chest whole.
    /opt/blender/blender -b -P rig_hibup.py -- <in.glb (sculpt)> <out-rigged.glb> <metrics.json>"""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); LOOKS = os.path.abspath(os.path.join(HERE, '../..')); sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(LOOKS, 'rig-2026-11-24/tools')); sys.path.insert(0, os.path.join(LOOKS, 'm244-tidebear-2026-11-30/tools')); sys.path.insert(0, HERE)
import numpy as np, rigcore as K
from plans import biped as B
import bipmetrics
ARGS = sys.argv[sys.argv.index('--') + 1:]; IN, OUT, MET = [os.path.abspath(x) for x in ARGS[:3]]
from sculpt_hibup import LM, HY, HZ, HR   # her landmarks = the sculpt's own numbers
SK = B.skeleton(LM); nb = list(SK); H = .70
live = K.Glb(IN).meshes(); m = live['body']; V0 = m['POSITION'].astype(float)
ax = lambda V: np.abs(V[:, 0])
def segd(V, pts):
    M = np.c_[ax(V), V[:, 1], V[:, 2]]; d = np.full(len(V), 9.)
    for p0, p1 in zip(pts[:-1], pts[1:]):
        p0, p1 = np.array(p0, float), np.array(p1, float); ab = p1 - p0; t = np.clip(((M - p0) @ ab) / (ab @ ab), 0, 1); d = np.minimum(d, np.linalg.norm(M - p0 - t[:, None] * ab, axis=1))
    return d
A = LM['arm'] + [tuple(np.add(LM['arm'][2], (.005, -.10, .02)))]; Lg = LM['leg']; TRK = [(0, .30, -.02), (0, .95, 0)]
tail = lambda V: (V[:, 2] < -.25) & (V[:, 1] < .48) & (V[:, 1] > .22) & (ax(V) < .12)
arm = lambda V: (V[:, 1] > .36) & (V[:, 1] < .98) & ~tail(V) & (segd(V, A) / .10 < segd(V, TRK) / .36)
leg = lambda V: (V[:, 1] < .40) & ~tail(V) & ~arm(V) & (segd(V, Lg[:2] + [(.19, .08, .03)]) / .15 < segd(V, TRK) / .36)
trunk = lambda V: ~tail(V) & ~arm(V) & ~leg(V)
J = {b: np.array(j) for b, (_, j) in SK.items()}
CAPS = [('pelvis', (0, .30, -.02), (0, .52, -.02), .36, trunk), ('spine', (0, .52, -.02), (0, .72, -.01), .36, trunk), ('chest', (0, .72, 0), (0, .92, 0), .33, trunk),
        ('neck', (0, .92, .02), (0, 1.02, .03), .30, lambda V: trunk(V) & (V[:, 1] > .88)), ('head', (0, 1.05, .04), (0, 1.20, .10), .30, lambda V: trunk(V) & (V[:, 1] > .98))]
for s, x in B.SIDES:
    X = lambda p, x=x: np.array((x * p[0], p[1], p[2])); side = lambda V, x=x: V[:, 0] * x > .01
    CAPS += [('ear_' + s, X(LM['ear']), X(LM['ear']) + (0, .08, 0), .09, lambda V, x=x: (V[:, 1] > HY + HR * .55) & (V[:, 0] * x > .1)),
             (f'arm_{s}_up', X(A[0]), X(A[1]), .11, lambda V, s=side: arm(V) & s(V)), (f'arm_{s}_lo', X(A[1]), X(A[2]), .10, lambda V, s=side: arm(V) & s(V)),
             (f'hand_{s}', X(A[2]), X(A[3]), .10, lambda V, s=side: arm(V) & s(V)),
             (f'leg_{s}_up', X(Lg[0]), X(Lg[1]), .15, lambda V, s=side: leg(V) & s(V)), (f'leg_{s}_lo', X(Lg[1]), X(Lg[2]), .14, lambda V, s=side: leg(V) & s(V)),
             (f'leg_{s}_mt', X(Lg[2]), X(Lg[3]), .12, lambda V, s=side: leg(V) & s(V)), (f'leg_{s}_paw', X(Lg[3]) + (0, -.01, -.04), X(Lg[3]) + (0, -.02, .10), .12, lambda V, s=side: leg(V) & s(V))]
CAPS += [(f'tail{i + 1}', LM['tail'][i], LM['tail'][i + 1] if i < 3 else np.add(LM['tail'][3], (0, 0, -.04)), .10, tail) for i in range(4)]
nm = [c[0] for c in CAPS]
BZ = Lg[3][2] - .06   # the sole: toes (ahead of the ball) one solid piece on the paw bone, the heel one solid piece on the hock (s1's split)
RIG = [(nm.index(f'leg_{s}_{b}'), (lambda V, x=x, h=h: (V[:, 1] < .055) & (V[:, 0] * x > 0) & ~tail(V) & ((V[:, 2] > BZ) == h))) for s, x in B.SIDES for b, h in (('paw', True), ('mt', False))]
w = K.skin_weights(V0, m['F'], CAPS, 7, RIG); W = np.zeros((len(V0), len(nb)))
for i, n in enumerate(nm): W[:, nb.index(n)] += w[:, i]
W = K.four(W)
PARTS = {'body': dict(m, W=W)}
EP = live['eyes']['POSITION'].astype(float); nn = np.concatenate([np.argmin(((EP[i:i + 512, None] - V0[None]) ** 2).sum(-1), 1) for i in range(0, len(EP), 512)])
PARTS['eyes'] = dict(live['eyes'], W=W[nn])
Wa = np.zeros((len(live['aura']['POSITION']), len(nb))); Wa[:, nb.index('chest')] = 1; PARTS['aura'] = dict(live['aura'], W=Wa)
bw = lambda names: W[:, [nb.index(b) for b in names]].sum(1)
TB = bw(['tail1', 'tail2', 'tail3', 'tail4']) > .5
MASKS = dict(tail=TB, rump=bw(['pelvis']) > .5, belly=bw(['pelvis', 'spine', 'chest']) > .5, free=~TB & (bw(['leg_l_mt', 'leg_l_paw', 'leg_r_mt', 'leg_r_paw']) < .3))
low = lambda q, Mk: K.skin(V0[Mk], W[Mk], SK, q)[:, 1].min()
G = dict(walk=dict(v=.42, duty=.62, reach=.07, lift=.035, heel=.12, bob=.010, dy=-.010, yaw=.06, roll=.06, arm=.28, elbow=.20, lean=.03, n=24),
         run=dict(plant=.0, v=1.15, duty=.40, reach=.12, lift=.07, heel=.45, bob=.02, dy=-.022, yaw=.08, roll=.05, arm=.55, elbow=.60, lean=.14, n=24),
         armout=.16, sitreach=.16, tailidle=(-.05, .05, .05, .03))   # = rig_bipbear.G (the line walks alike) but a lower heel roll: her long flat sole
plan = B.Plan(SK, G, low=low, masks=MASKS)
C, T, ST, FEET, SOLVED = plan.clips(H)
for c in ('sit', 'lie', 'idle'):
    lo = min(min(K.skin(PARTS[k]['POSITION'].astype(float), PARTS[k]['W'], SK, q)[:, 1].min() for k in PARTS) for q in C[c][::4])
    if lo < .001:
        for q in C[c]: q.T['root'] = q.T['root'] + np.array([0, .001 - lo, 0])
        SOLVED.setdefault(c, {})['floor_lift'] = round(float(.001 - lo), 4)
K.write(OUT, PARTS, SK, C, {c: (len(v) - 1) / T[c] for c, v in C.items()})
bipmetrics.write(OUT, MET, SK, C, T, ST, G, H, dict(form='hibernyx', sculpt='upright (sculpt_hibup.py)', landmarks=LM, solved=SOLVED,
                 weights_by_bone={b: int((W.argmax(1) == i).sum()) for i, b in enumerate(nb)}))
