"""BIPED BEAR s1 (2026-11-30, proof, NOT wired): the upright awakened Tidebears on the biped plan (rig-2026-11-24/tools/plans/biped.py).
No re-sculpt. The line's own quadruped rig (m244-tidebear-2026-11-30/tools/rig_tidebaw.py, run unedited in a namespace) poses the
shipped sculpt UP onto her hind legs (REAR: the root turned about her hips, the hind legs turned back to vertical, the forelegs hung
as arms, the neck + head turned back level, the tail turned back), and that pose is BAKED as the new rest mesh (body, eyes, aura,
normals). The biped skeleton's joints are the baked quad joints (shoulder = foreleg top, elbow, wrist; hip, knee; hock + ball set
under the hind paw), and the biped weights are the quad weights MAPPED bone for bone (fl_* -> arm_l_*/hand_l, hl_* -> leg_l_*,
hind paw split into hock / ball by its depth), so the skinning is the line's own, already checked. Then Plan(...).clips() = idle /
walk / run / sit / lie, the same clip names the game plays.
    /opt/blender/blender -b -P rig_bipbear.py -- <form> <in.glb (sculpt)> <out-rigged.glb> <metrics.json> <scratch dir>"""
import sys, os, json
HERE = os.path.dirname(os.path.abspath(__file__)); LOOKS = os.path.abspath(os.path.join(HERE, '../..')); sys.dont_write_bytecode = True
TBT = os.path.join(LOOKS, 'm244-tidebear-2026-11-30/tools'); sys.path.insert(0, os.path.join(LOOKS, 'rig-2026-11-24/tools'))
import numpy as np, rigcore as K
from rigcore import Pose, rx, ry, rz
from plans import biped as B
ARGS = sys.argv[sys.argv.index('--') + 1:]; FORM = ARGS[0]; IN, OUT, MET, TMP = [os.path.abspath(x) for x in ARGS[1:5]]
os.makedirs(TMP, exist_ok=True)
# ── 1. the line's quad rig, unedited, written to scratch: gives SK, W (quad), V0, parts ──
RT = os.path.join(TBT, 'rig_tidebaw.py'); sys.argv = [RT, '--', FORM, IN, os.path.join(TMP, FORM + '-quad.glb'), os.path.join(TMP, FORM + '-quad.json')]
Q = dict(__name__='rig_tidebaw', __file__=RT); exec(compile(open(RT).read(), RT, 'exec'), Q)
QSK, QW, V0, parts, qnb = Q['SK'], Q['W'], Q['V0'], Q['parts'], Q['nb']
# ── 2. REAR: her own pose dials (the locked art: Tidebrok + Hibernyx stand tall, Tidebvex leans into a stride) ──
REAR = dict(tidebrok=dict(a=1.10, back=.25, arm=1.0, out=.45, elbow=.5, neck=.59, head=.41, tail=.8),
            hibernyx=dict(a=1.25, back=.25, arm=1.0, out=.35, elbow=.3, neck=.95, head=.05, nT=(0, .05, .12), tail=.8),
            tidebvex=dict(a=.95, back=.20, arm=1.0, out=.40, elbow=.6, neck=.25, head=.75, tail=.7))[FORM]
A = REAR['a']; piv = np.array([0., *QSK['hl_up'][1][1:]])
p = Pose(QSK); Rr = rx(-A); p.R['root'] = Rr; p.T['root'] = piv - Rr @ piv
for s, x in (('l', 1), ('r', -1)):
    p.rot(f'h{s}_up', rx(A + REAR.get('back', 0.))); p.rot(f'h{s}_paw', rx(-REAR.get('back', 0.))); p.rot(f'f{s}_up', rx(A * REAR['arm']), rz(x * REAR['out'])); p.rot(f'f{s}_lo', rx(-REAR.get('elbow', 0.))); p.rot(f'f{s}_paw', rx(REAR.get('paw', .3)))
p.T['neck'] = p.glob('chest')[0].T @ np.array(REAR.get('nT', (0, 0, 0)), float); p.rot('neck', rx(A * REAR['neck'])); p.rot('head', rx(A * REAR['head'])); p.rot('tail1', rx(A * REAR['tail']))
for s in 'lr':   # her 'ear' bones (the quad plan's name; on this line they sit on her crown) ride the head whole
    Rc, pc = p.glob('chest'); Rh, ph = p.glob('head'); je, jc, jh = (np.array(QSK[b][1]) for b in ('ear_' + s, 'chest', 'head'))
    p.R['ear_' + s] = Rc.T @ Rh; p.T['ear_' + s] = Rc.T @ (ph + Rh @ (je - jh) - pc) - (je - jc)
def bake(m):
    W = m['W']; Vb = K.skin(m['POSITION'].astype(float), W, QSK, p); out = dict(m, POSITION=Vb.astype(np.float32))
    if 'NORMAL' in m:
        N = np.zeros_like(Vb)
        for i, b in enumerate(QSK):
            if W[:, i].any(): N += W[:, i:i + 1] * (m['NORMAL'].astype(float) @ p.glob(b)[0].T)
        out['NORMAL'] = (N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)).astype(np.float32)
    return out
def rigid(m):
    '''aura (snowflakes, motes, glow): each loose piece rides ONE bone whole (its nearest-vertex weights blended across a joint smear it)'''
    F = m['F']; lab = np.arange(len(m['POSITION']))
    while True:
        mn = lab[F].min(1); new = lab.copy(); np.minimum.at(new, F.reshape(-1), np.repeat(mn, 3)); new = new[new]
        if (new == lab).all(): break
        lab = new
    W = m['W']; Wr = np.zeros_like(W)
    for c in np.unique(lab): k = lab == c; Wr[k, W[k].sum(0).argmax()] = 1.
    return dict(m, W=Wr)
parts['aura'] = rigid(parts['aura'])
BP = {k: bake(m) for k, m in parts.items()}
jp = {b: p.glob(b)[1] for b in QSK}
lift = -min(float(BP[k]['POSITION'][:, 1].min()) for k in BP)   # the lowest of her onto the floor
# (no clamp: her soles go back ON the ground either way, a lower part lifts her, a raised foot drops her)
SHZ = -float(jp['hl_paw'][2]) - .02   # her feet (now under her hips) back under the model origin, where the game stands her
for k in BP: BP[k]['POSITION'] = (BP[k]['POSITION'] + np.float32([0, lift, SHZ]))
jp = {b: v + (0, lift, SHZ) for b, v in jp.items()}
Vb = BP['body']['POSITION'].astype(float)
E = K.edges(parts['body']['F']); l0 = np.linalg.norm(V0[E[:, 0]] - V0[E[:, 1]], axis=1); ok = l0 > .006; lb = np.linalg.norm(Vb[E[:, 0]] - Vb[E[:, 1]], axis=1)
bake_stretch = np.percentile(lb[ok] / l0[ok], [1, 99]).round(2).tolist()
_hs = ok & ((lb / np.maximum(l0, 1e-9) > 3) | (lb / np.maximum(l0, 1e-9) < .33)); _bn = np.array(qnb)[QW[E[_hs, 0]].argmax(1)]
print('BAKE_BAD', int(_hs.sum()), 'of', int(ok.sum()), {b_: int((_bn == b_).sum()) for b_ in set(_bn)})
# ── 3. the biped skeleton off the baked joints ──
pz = jp['hl_paw'][2]; py0 = 0.
hk = np.array([jp['hl_paw'][0], py0 + .075, pz - .035]); ball = np.array([jp['hl_paw'][0], py0 + .025, pz + .05])
paw_dir = jp['fl_paw'] - jp['fl_lo']; paw_dir /= np.linalg.norm(paw_dir)
ear = jp['ear_l']
TPb = [jp[f'tail{i}'] for i in range(1, 5)]
L = dict(pelvis=jp['pelvis'], spine=jp['spine'], chest=jp['chest'], neck=jp['neck'], head=jp['head'], ear=ear,
         arm=[jp['fl_up'], jp['fl_lo'], jp['fl_paw']], leg=[jp['hl_up'], jp['hl_lo'], hk, ball], tail=TPb)
SK = B.skeleton(L); nb = list(SK)
# ── 4. weights: the quad weights mapped bone for bone ──
MAP = dict(root='root', pelvis='pelvis', spine='spine', chest='chest', neck='neck', head='head', ear_l='ear_l', ear_r='ear_r',
           tail1='tail1', tail2='tail2', tail3='tail3', tail4='tail4')
for s in 'lr': MAP |= {f'f{s}_up': f'arm_{s}_up', f'f{s}_lo': f'arm_{s}_lo', f'f{s}_paw': f'hand_{s}', f'h{s}_up': f'leg_{s}_up', f'h{s}_lo': f'leg_{s}_lo'}
def remap(Wq, V):
    Wn = np.zeros((len(Wq), len(nb)))
    for i, b in enumerate(qnb):
        if b in MAP: Wn[:, nb.index(MAP[b])] += Wq[:, i]
        else:   # h?_paw: the heel half to the hock bone, the toes to the ball
            s = b[1]; k = K.smooth(ball[2] - .07, ball[2] - .01, V[:, 2]); Wn[:, nb.index(f'leg_{s}_mt')] += Wq[:, i] * (1 - k); Wn[:, nb.index(f'leg_{s}_paw')] += Wq[:, i] * k
    return Wn
PARTS = {k: dict(BP[k], W=remap(parts[k]['W'], BP[k]['POSITION'].astype(float))) for k in BP}
W = PARTS['body']['W']; bw = lambda names: W[:, [nb.index(b) for b in names]].sum(1)
TB = bw(['tail1', 'tail2', 'tail3', 'tail4']) > .5
MASKS = dict(tail=TB, rump=bw(['pelvis']) > .5, belly=bw(['pelvis', 'spine', 'chest']) > .5, free=~TB & (bw(['leg_l_mt', 'leg_l_paw', 'leg_r_mt', 'leg_r_paw']) < .3))
low = lambda q, M: K.skin(Vb[M], W[M], SK, q)[:, 1].min()
# ── 5. gaits: a short-legged heavy bear (her hip is ~0.4 glb up), the waddle rolls over the planted foot ──
G = dict(walk=dict(v=.42, duty=.62, reach=.07, lift=.035, heel=.25, bob=.010, dy=-.010, yaw=.06, roll=.06, arm=.28, elbow=.20, lean=.03, n=24),
         run=dict(plant=.0, v=1.15, duty=.40, reach=.12, lift=.07, heel=.45, bob=.02, dy=-.022, yaw=.08, roll=.05, arm=.55, elbow=.60, lean=.14, n=24),
         armout=.16, sitreach=.16, tailidle=(-.05, .05, .05, .03))
plan = B.Plan(SK, G, low=low, masks=MASKS); H = .70
C, T, ST, FEET, SOLVED = plan.clips(H)
for c in ('sit', 'lie', 'idle'):   # whole-mesh floor: lift a clip by its own measured deficit (no part of her under the ground)
    lo = min(min(K.skin(PARTS[k]['POSITION'].astype(float), PARTS[k]['W'], SK, q)[:, 1].min() for k in PARTS) for q in C[c][::4])
    if lo < .001:
        for q in C[c]: q.T['root'] = q.T['root'] + np.array([0, .001 - lo, 0])
        SOLVED.setdefault(c, {})['floor_lift'] = round(float(.001 - lo), 4)
K.write(OUT, PARTS, SK, C, {c: (len(v) - 1) / T[c] for c, v in C.items()})
# ── 6. metrics: read the FILE back ──
P = K.Player(OUT); pos = P.m['body']['POSITION']; ww, JJ = P.m['body']['WEIGHTS_0'] / 255., P.m['body']['JOINTS_0']
bwf = lambda b: (ww * (JJ == P.names.index(b))).sum(1); F = P.m['body']['F']; Ef = K.edges(F); l0f = np.linalg.norm(pos[Ef[:, 0]] - pos[Ef[:, 1]], axis=1); okf = l0f > .006
import tris as TR
M = dict(form=FORM, bones=len(nb), glb_bytes=os.path.getsize(OUT), tris=TR.tris(OUT), rear=REAR, lift=round(lift, 4), bake_edge_stretch_p1_p99=bake_stretch,
         rest_height_m=round(float(max(PARTS[k]['POSITION'][:, 1].max() for k in ('body', 'eyes'))) * H, 3), hip_y_glb=round(float(jp['hl_up'][1]), 3), solved=SOLVED,
         weights_bad=int((~np.isfinite(ww)).sum()), com_minus_feet_z=round(float(Vb[:, 2].mean() - (jp['hl_paw'][2] + .02)), 3))
for c in C:
    N = 60; d = dict(dur_s=round(T[c], 3)); lo = 9.; fr = []
    for k in range(N):
        Mx = P.globals(c, T[c] * k / N); fr.append(P.verts('body', Mx)); lo = min(lo, min(P.verts(q, Mx)[:, 1].min() for q in ('body', 'eyes', 'aura')))
    d['lowest_m'] = round(lo * H, 4)
    q = np.array([np.percentile(np.linalg.norm(x[Ef[okf, 0]] - x[Ef[okf, 1]], axis=1) / l0f[okf], [99, 100]) for x in fr]); d['edge_stretch_p99'], d['edge_stretch_max'] = [round(float(v), 2) for v in q.max(0)]
    if c in ST: d['leg_reach_ratio_max'] = round(float(ST[c]), 2)
    if c in ('walk', 'run'):
        g = G[c]; dr = 0.; lz = []
        for sd, off in (('l', 0.), ('r', .5)):
            so = ((bwf(f'leg_{sd}_paw') + bwf(f'leg_{sd}_mt')) > .99) & (pos[:, 1] < .03)
            ks = sorted((i for i in range(N) if ((i / N + off) % 1) < g['duty'] * .9), key=lambda i: (i / N + off) % 1)
            Ap = np.array([fr[i][so] for i in ks]) * H; Ap[:, :, 2] += (g['v'] * np.array([((i / N + off) % 1) * T[c] for i in ks]))[:, None]
            dr = max(dr, float(np.linalg.norm((Ap - Ap[0])[:, :, [0, 2]], axis=2).max()))
        d['planted_foot_drift_max_m'] = round(dr, 4); d['stride_m'] = round(g['v'] * T[c], 3); d['plays_1to1_at_mps'] = g['v']
    M[c] = d
json.dump(M, open(MET, 'w'), indent=1); print('BIPED', json.dumps(M))
