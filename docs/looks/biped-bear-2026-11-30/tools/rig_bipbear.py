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
SMOD = Q['sculpt_tidebaw']; SMQ = Q['SM']; S2 = {}
# ── 1b. s2 CORRECTIVE WEIGHTS: the bake bends her ~60-70 deg at the hips and the neck, and the quad weights change over a few edges there,
#    so s1's bake folded the crotch + neck (edge stretch p99 3.5-5x). Relax the weights over the mesh's own edges inside those two joint
#    zones (the soles held), so each bend spreads over a band of the mesh instead of a crease. Eyes + aura re-take their nearest body vertex.
def relax_zone(W, V, F, zone, iters):
    _, w = np.unique(np.round(V, 5), axis=0, return_inverse=True); w = w.ravel(); n = w.max() + 1
    S = np.zeros((n, W.shape[1])); c = np.zeros(n); np.add.at(S, w, W); np.add.at(c, w, 1); S /= c[:, None]
    z = np.zeros(n, bool); z[w[zone]] = True
    E = K.edges(w[F]); E = E[E[:, 0] != E[:, 1]]; deg = np.zeros(n); np.add.at(deg, E.ravel(), 1); deg = np.maximum(deg, 1)
    for _ in range(iters):
        N = np.zeros_like(S); np.add.at(N, E[:, 0], S[E[:, 1]]); np.add.at(N, E[:, 1], S[E[:, 0]]); S[z] = (.5 * S + .5 * N / deg[:, None])[z]
    return K.four(S[w] / S[w].sum(1, keepdims=True))
RELAX = dict(hip=.22, neck=.20, iters=24)
_J = lambda b: np.array(QSK[b][1], float)
_paw = QW[:, [qnb.index(b) for b in ('fl_paw', 'fr_paw', 'hl_paw', 'hr_paw')]].sum(1) > .5
_zone = ((np.linalg.norm(V0 - _J('hl_up'), axis=1) < RELAX['hip']) | (np.linalg.norm(V0 - _J('hr_up'), axis=1) < RELAX['hip']) | (np.linalg.norm(V0 - _J('neck'), axis=1) < RELAX['neck'])) & ~_paw
QW = relax_zone(QW, V0, parts['body']['F'], _zone, RELAX['iters']); parts['body']['W'] = QW; S2['relaxed_verts'] = int(_zone.sum())
for k in ('eyes', 'aura'):
    PP = parts[k]['POSITION'].astype(float); nn = np.concatenate([np.argmin(((PP[i:i + 512, None] - V0[None]) ** 2).sum(-1), 1) for i in range(0, len(PP), 512)]); parts[k]['W'] = QW[nn]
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
REAIM = dict(tidebrok=(SMOD.SH, .30), tidebvex=(SMOD.MANE, .50)).get(FORM)
def _rod(ax_, a):
    k = np.array([[0, -ax_[2], ax_[1]], [ax_[2], 0, -ax_[0]], [-ax_[1], ax_[0], 0]]); return np.eye(3) + np.sin(a) * k + (1 - np.cos(a)) * k @ k
if REAIM:
    _L, KEEP = REAIM; _seg = {}
    for a_, b_, r_ in _L:
        for sx in (1, -1): A_, B_ = np.array((sx * a_[0], a_[1], a_[2])), np.array((sx * b_[0], b_[1], b_[2])); _seg[tuple(np.round(np.r_[A_, B_], 4))] = (A_, B_, r_)
    _seg = list(_seg.values()); _who = {}; _tt = {}
    for k in ('body', 'aura'):
        Vq = parts[k]['POSITION'].astype(float); best = np.full(len(Vq), 9.); who = np.full(len(Vq), -1); tt = np.zeros(len(Vq))
        for i, (A_, B_, r_) in enumerate(_seg):
            ab = B_ - A_; t = ((Vq - A_) @ ab) / (ab @ ab); tc = np.clip(t, 0, 1); d = np.linalg.norm(Vq - A_ - tc[:, None] * ab, axis=1) / (r_ * (1 - tc) + .008 * tc + .014)
            mk = (d < 1) & (t > 0) & (t < 1.15) & (d < best); best[mk] = d[mk]; who[mk] = i; tt[mk] = t[mk]
        _who[k], _tt[k] = who, tt
    # each spike rides WHOLE: up the spike its weights blend to the mean of its own root (the s1 bake smeared a back spike across the
    # pelvis / leg / spine bones, the worst stretch of the bake: p99 5x on the back shards, not the crotch)
    for i in range(len(_seg)):
        for k in ('body', 'aura'):
            mk = _who[k] == i
            if not mk.any(): continue
            rootw = parts['body']['W'][(_who['body'] == i) & (_tt['body'] < .25)]
            if not len(rootw): continue
            wr = rootw.mean(0); kk = K.smooth(0, .25, _tt[k][mk])[:, None]; parts[k]['W'][mk] = parts[k]['W'][mk] * (1 - kk) + wr * kk
    QW = parts['body']['W']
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
# ── 2b. s2 RE-COLOUR: the sculpt shades her body lo -> hi by the normal's height (finish_tb), baked into COLOR_0 on four legs, so after the
#    bake her old belly (dark, it faced the ground) faced forward and the crotch fold read dark. The plain body vertices (the colour the
#    sculpt's gradient gives their OLD normal) are re-shaded off the BAKED normal; chest plates, crystals, paws keep their class colours.
_lo, _hi = SMOD.BC.C(SMQ.PAL['lo']).astype(float), SMOD.BC.C(SMQ.PAL['hi']).astype(float)
_col = parts['body']['COLOR_0'].astype(float); _sc = 255. if _col.max() <= 1.001 else 1.
_g = lambda N: _lo * (1 - np.clip(.5 + .5 * N[:, 1:2], 0, 1)) + _hi * np.clip(.5 + .5 * N[:, 1:2], 0, 1)
_base = np.abs(_g(parts['body']['NORMAL'].astype(float)) - _col[:, :3] * _sc).max(1) <= 2.5
_new = _col.copy(); _new[_base, :3] = np.round(_g(BP['body']['NORMAL'].astype(float))[_base]) / _sc
BP['body']['COLOR_0'] = _new.astype(parts['body']['COLOR_0'].dtype); S2['recoloured_verts'] = int(_base.sum())
# ── 2c. s2 SPIKES: they sat on her back, so the bake turned them with her trunk and they pointed BACKWARD (s1). Each spike (the sculpt's own
#    cone list, mirrored) is turned about its baked base back toward the direction it had on four legs (the locked art: Tidebrok's shards
#    stand UP off her shoulders + back; Tidebvex's frost mane sweeps up-and-back), keeping KEEP of the baked lean; the turn fades in up the
#    spike (none at its root, all by 45% up), so the root stays on her. Her aura light on each spike turns with it.
if REAIM:
    ang = []
    for i, (A_, B_, r_) in enumerate(_seg):
        mk = _who['body'] == i
        if mk.sum() < 3: continue
        wm = QW[mk].mean(0, keepdims=True); ab_ = K.skin(np.array([A_, B_]), np.repeat(wm, 2, 0), QSK, p)
        d0 = (B_ - A_) / np.linalg.norm(B_ - A_); d1 = (ab_[1] - ab_[0]) / np.linalg.norm(ab_[1] - ab_[0]); tg = (1 - KEEP) * d0 + KEEP * d1; tg /= np.linalg.norm(tg)
        v_ = np.cross(d1, tg); sn = np.linalg.norm(v_)
        if sn < 1e-6: continue
        ax_, an = v_ / sn, float(np.arctan2(sn, d1 @ tg)); ang.append(round(np.degrees(an), 1))
        for k in ('body', 'aura'):
            sel = np.where(_who[k] == i)[0]
            for j in sel:
                Rk = _rod(ax_, an * K.smooth(.08, .45, _tt[k][j])); BP[k]['POSITION'][j] = (ab_[0] + Rk @ (BP[k]['POSITION'][j].astype(float) - ab_[0])).astype(np.float32)
                if 'NORMAL' in BP[k]: BP[k]['NORMAL'][j] = (Rk @ BP[k]['NORMAL'][j].astype(float)).astype(np.float32)
    S2['reaim'] = dict(keep_baked=KEEP, spikes=len(ang), turned_deg_mean=round(float(np.mean(ang)), 1) if ang else 0, turned_deg_max=max(ang) if ang else 0,
                       verts=int((_who['body'] >= 0).sum()), aura_verts=int((_who['aura'] >= 0).sum()))
print('S2', S2)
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
_hv = V0[E[_hs, 0]]; print('BAKE_WHERE', np.histogram2d(_hv[:, 1], _hv[:, 2], bins=(np.arange(0, 1.4, .2), np.arange(-.6, .8, .2)))[0].astype(int).tolist(), 'ratio_p50_bad', float(np.median((lb / np.maximum(l0, 1e-9))[_hs])))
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
# ── 6. metrics: read the FILE back (bipmetrics.py, shared with rig_hibup.py) ──
sys.path.insert(0, HERE); import bipmetrics
bipmetrics.write(OUT, MET, SK, C, T, ST, G, H, dict(form=FORM, rear=REAR, lift=round(lift, 4), bake_edge_stretch_p1_p99=bake_stretch, hip_y_glb=round(float(jp['hl_up'][1]), 3),
                 solved=SOLVED, com_minus_feet_z=round(float(Vb[:, 2].mean() - (jp['hl_paw'][2] + .02)), 3), s2=S2, relax=RELAX))
