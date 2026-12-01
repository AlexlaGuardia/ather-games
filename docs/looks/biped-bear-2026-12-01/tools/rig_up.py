"""BIPED BEAR s3 (2026-12-01): the UPRIGHT Tidebrok / Tidebvex (sculpt_up.py) on the biped plan (rig-2026-11-24/tools/plans/biped.py, 26
bones) = rig_hibup.py (s2, Hibernyx) generalised to her sculpt's own landmarks (sculpt_up.UP[form]['LM']), the same bear gait dials so the
line walks alike. Weights = skin capsules + gates (arm / leg by which chain a vertex is nearer, relaxed over the mesh's own edges, soles
rigid), then EVERY SPIKE RIGID: each cone of the sculpt's own list (mirrored) takes the mean weights of its own root, faded in up the
spike, so a shard never smears across two bones (s1/s2's bake tore them into slivers). Eyes ride their nearest body vertex; each aura piece
rides one bone whole.
    /opt/blender/blender -b -P rig_up.py -- <form> <in.glb (sculpt)> <out-rigged.glb> <metrics.json>"""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); LOOKS = os.path.abspath(os.path.join(HERE, '../..')); sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(LOOKS, 'rig-2026-11-24/tools')); sys.path.insert(0, os.path.join(LOOKS, 'm244-tidebear-2026-11-30/tools'))
sys.path.insert(0, os.path.join(LOOKS, 'biped-bear-2026-11-30/tools')); sys.path.insert(0, HERE)
import numpy as np, rigcore as K
from plans import biped as B
import bipmetrics
ARGS = sys.argv[sys.argv.index('--') + 1:]; FORM = ARGS[0]; IN, OUT, MET = [os.path.abspath(x) for x in ARGS[1:4]]
import importlib.util
_sp = importlib.util.spec_from_file_location('sculpt_up_lm', os.path.join(HERE, 'sculpt_up.py'))
try:
    SU = importlib.util.module_from_spec(_sp); _sp.loader.exec_module(SU); U = SU.UP[FORM]
except ImportError:   # Blender's python may lack the sculpt's deps: read the landmark block by hand
    raise
LM, SPK, HAND, HR, HY = U['LM'], U['SPIKES'], np.array(U['HAND']), U['hr'], U['hy']
SK = B.skeleton(LM); nb = list(SK); H = .70
live = K.Glb(IN).meshes(); m = live['body']; V0 = m['POSITION'].astype(float)
ax = lambda V: np.abs(V[:, 0])
def segd(V, pts):
    M = np.c_[ax(V), V[:, 1], V[:, 2]]; d = np.full(len(V), 9.)
    for p0, p1 in zip(pts[:-1], pts[1:]):
        p0, p1 = np.array(p0, float), np.array(p1, float); ab = p1 - p0; t = np.clip(((M - p0) @ ab) / (ab @ ab), 0, 1); d = np.minimum(d, np.linalg.norm(M - p0 - t[:, None] * ab, axis=1))
    return d
a2 = np.array(LM['arm'][2]); HEND = tuple(a2 + 2 * (HAND - a2))
A = LM['arm'] + [HEND]; Lg = LM['leg']; TRK = [(0, .30, -.02), (0, .95, 0)]; NY = LM['neck'][1]; T0 = LM['tail'][0]; HIPY = Lg[0][1]
tail = lambda V: (V[:, 2] < T0[2] + .03) & (V[:, 1] < T0[1] + .12) & (V[:, 1] > T0[1] - .12) & (ax(V) < .12)
arm = lambda V: (V[:, 1] > HEND[1] - .08) & (V[:, 1] < NY) & ~tail(V) & (segd(V, A) / .11 < segd(V, TRK) / .36)
leg = lambda V: (V[:, 1] < HIPY + .02) & ~tail(V) & ~arm(V) & (segd(V, Lg[:2] + [(Lg[1][0], .08, Lg[1][2])]) / .15 < segd(V, TRK) / .36)
trunk = lambda V: ~tail(V) & ~arm(V) & ~leg(V)
P0 = np.array(LM['pelvis']); HD = np.array(LM['head'])
CAPS = [('pelvis', (0, .30, P0[2]), (0, .52, P0[2]), .36, trunk), ('spine', (0, .52, P0[2]), (0, .72, LM['spine'][2]), .36, trunk), ('chest', (0, .72, LM['spine'][2]), (0, NY - .06, LM['chest'][2]), .33, trunk),
        ('neck', (0, NY - .06, LM['chest'][2]), tuple(np.array(LM['neck']) + (0, .04, 0)), .30, lambda V: trunk(V) & (V[:, 1] > NY - .10)),
        ('head', tuple(HD - (0, .01, 0)), tuple(HD + (0, .14, .06)), .30, lambda V: trunk(V) & (V[:, 1] > NY))]
for s, x in B.SIDES:
    X = lambda p, x=x: np.array((x * p[0], p[1], p[2])); side = lambda V, x=x: V[:, 0] * x > .01
    CAPS += [('ear_' + s, X(LM['ear']), X(LM['ear']) + (0, .08, 0), .09, lambda V, x=x: (V[:, 1] > HY + HR * .55) & (V[:, 0] * x > .1)),
             (f'arm_{s}_up', X(A[0]), X(A[1]), .12, lambda V, s=side: arm(V) & s(V)), (f'arm_{s}_lo', X(A[1]), X(A[2]), .11, lambda V, s=side: arm(V) & s(V)),
             (f'hand_{s}', X(A[2]), X(A[3]), .11, lambda V, s=side: arm(V) & s(V)),
             (f'leg_{s}_up', X(Lg[0]), X(Lg[1]), .16, lambda V, s=side: leg(V) & s(V)), (f'leg_{s}_lo', X(Lg[1]), X(Lg[2]), .15, lambda V, s=side: leg(V) & s(V)),
             (f'leg_{s}_mt', X(Lg[2]), X(Lg[3]), .13, lambda V, s=side: leg(V) & s(V)), (f'leg_{s}_paw', X(Lg[3]) + (0, -.01, -.04), X(Lg[3]) + (0, -.02, .10), .13, lambda V, s=side: leg(V) & s(V))]
CAPS += [(f'tail{i + 1}', LM['tail'][i], LM['tail'][i + 1] if i < 3 else np.add(LM['tail'][3], (0, 0, -.04)), .10, tail) for i in range(4)]
nm = [c[0] for c in CAPS]
BZ = Lg[3][2] - .06
RIG = [(nm.index(f'leg_{s}_{b}'), (lambda V, x=x, h=h: (V[:, 1] < .055) & (V[:, 0] * x > 0) & ~tail(V) & ((V[:, 2] > BZ) == h))) for s, x in B.SIDES for b, h in (('paw', True), ('mt', False))]
w = K.skin_weights(V0, m['F'], CAPS, 7, RIG); W = np.zeros((len(V0), len(nb)))
for i, n in enumerate(nm): W[:, nb.index(n)] += w[:, i]
W = K.four(W)
# ── every spike rigid on its own root (the sculpt's cone list, mirrored) ──
seg = {}
for a_, b_, r_ in SPK:
    for sx in (1, -1): A_, B_ = np.array((sx * a_[0], a_[1], a_[2])), np.array((sx * b_[0], b_[1], b_[2])); seg[tuple(np.round(np.r_[A_, B_], 4))] = (A_, B_, r_)
seg = list(seg.values()); best = np.full(len(V0), 9.); who = np.full(len(V0), -1); tt = np.zeros(len(V0))
for i, (A_, B_, r_) in enumerate(seg):
    ab = B_ - A_; t = ((V0 - A_) @ ab) / (ab @ ab); tc = np.clip(t, 0, 1); d = np.linalg.norm(V0 - A_ - tc[:, None] * ab, axis=1) / (r_ * (1 - tc) + max(.008, r_ * U.get('tip', 0)) * tc + .014)
    mk = (d < 1) & (t > 0) & (t < 1.15) & (d < best); best[mk] = d[mk]; who[mk] = i; tt[mk] = t[mk]
nrig = 0
for i in range(len(seg)):
    mk = who == i; root = mk & (tt < .25)
    if not root.any(): continue
    wr = W[root].mean(0); kk = K.smooth(0, .25, tt[mk])[:, None]; W[mk] = W[mk] * (1 - kk) + wr * kk; nrig += 1
W = K.four(W / W.sum(1, keepdims=True))
PARTS = {'body': dict(m, W=W)}
EP = live['eyes']['POSITION'].astype(float); nn = np.concatenate([np.argmin(((EP[i:i + 512, None] - V0[None]) ** 2).sum(-1), 1) for i in range(0, len(EP), 512)])
PARTS['eyes'] = dict(live['eyes'], W=W[nn])
au = live['aura']; AP = au['POSITION'].astype(float); nn = np.concatenate([np.argmin(((AP[i:i + 512, None] - V0[None]) ** 2).sum(-1), 1) for i in range(0, len(AP), 512)])
F = au['F']; lab = np.arange(len(AP))
while True:
    mn = lab[F].min(1); new = lab.copy(); np.minimum.at(new, F.reshape(-1), np.repeat(mn, 3)); new = new[new]
    if (new == lab).all(): break
    lab = new
Wa0 = W[nn]; Wa = np.zeros_like(Wa0)
for c in np.unique(lab): k = lab == c; Wa[k, Wa0[k].sum(0).argmax()] = 1.
PARTS['aura'] = dict(au, W=Wa)
bw = lambda names: W[:, [nb.index(b) for b in names]].sum(1)
TB = bw(['tail1', 'tail2', 'tail3', 'tail4']) > .5
MASKS = dict(tail=TB, rump=bw(['pelvis']) > .5, belly=bw(['pelvis', 'spine', 'chest']) > .5, free=~TB & (bw(['leg_l_mt', 'leg_l_paw', 'leg_r_mt', 'leg_r_paw']) < .3))
low = lambda q, Mk: K.skin(V0[Mk], W[Mk], SK, q)[:, 1].min()
G = dict(walk=dict(v=.42, duty=.62, reach=.07, lift=.035, heel=.12, bob=.010, dy=-.010, yaw=.06, roll=.06, arm=.28, elbow=.20, lean=.03, n=24),
         run=dict(plant=.0, v=1.15, duty=.40, reach=.12, lift=.07, heel=.45, bob=.02, dy=-.022, yaw=.08, roll=.05, arm=.55, elbow=.60, lean=.14, n=24),
         armout=.16, sitreach=.16, tailidle=(-.05, .05, .05, .03))   # = rig_hibup.G (s2): the line walks alike, the low heel roll of her long flat upright sole
plan = B.Plan(SK, G, low=low, masks=MASKS)
C, T, ST, FEET, SOLVED = plan.clips(H)
for c in ('sit', 'lie', 'idle'):
    lo = min(min(K.skin(PARTS[k]['POSITION'].astype(float), PARTS[k]['W'], SK, q)[:, 1].min() for k in PARTS) for q in C[c][::4])
    if lo < .001:
        for q in C[c]: q.T['root'] = q.T['root'] + np.array([0, .001 - lo, 0])
        SOLVED.setdefault(c, {})['floor_lift'] = round(float(.001 - lo), 4)
K.write(OUT, PARTS, SK, C, {c: (len(v) - 1) / T[c] for c, v in C.items()})
bipmetrics.write(OUT, MET, SK, C, T, ST, G, H, dict(form=FORM, sculpt='upright (s3 sculpt_up.py)', landmarks=LM, solved=SOLVED, rigid_spikes=nrig,
                 weights_by_bone={b: int((W.argmax(1) == i).sum()) for i, b in enumerate(nb)}))
