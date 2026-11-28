"""M267 s2b: LUMORAYA + LUMORVEX on the TAILED BIPED plan (rig-2026-11-24/tools/plans/tailbiped.py = biped.py + neck2 / frill / sail),
the worked example of that plan: landmarks from sculpt_dinob.py -> skeleton(); skin capsules + gates; rigid element parts (Lumoraya's
frill on its bone, her sail on its bone; Lumorvex's crest on head, ear vanes on the ears, arm vanes on the upper arms, tail fin on tail4);
Plan(...).clips(); write; metrics read back from the file.
    DINO_FORM=<form> /tmp/vulnyx-spike/venv/bin/python rig_dinob.py <in.glb> <out-rigged.glb> <metrics.json>"""
import sys, os, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../../../rig-2026-11-24/tools')); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
import numpy as np, rigcore as K
import sculpt_dinob as SD
from plans import tailbiped as TB
IN, OUT, MET = [os.path.abspath(x) for x in sys.argv[1:4]]
RAY = SD.RAY; L = dict(SD.L); H = .70
TP = [tuple(p) for p in L['tail']]
LM = dict(pelvis=L['pelvis'], spine=L['spine'], chest=L['chest'], neck=L['neck'], head=L['head'], ear=L['ear'], arm=L['arm'][:3], leg=L['leg'], tail=TP)
if RAY: LM |= dict(head=(0, .95, .02), frill=(0, 1.0, -.07), sail=(0, .62, -.15))
else:   LM |= dict(neck2=L['neck2'])
SK = TB.skeleton(LM); nb = list(SK); J = {b: np.array(j) for b, (_, j) in SK.items()}
live = K.Glb(IN).meshes(); m = live['body']; V0 = m['POSITION'].astype(float)
ax = lambda V: np.abs(V[:, 0]); hipy = L['leg'][0][1]; shx = L['arm'][0][0]
# gates from the SCULPT's own part fields: a vertex may go to a part whose surface it is (nearly) nearest (the first try gated arms by
# |x| and the belly's sides went up with the dancer's arms)
_PF = dict(trunk=SD.trunk, head=SD.head, leg=SD.legs, arm=SD.arms, tail=SD.tail); _pd = {}
def _gate(name, mg=.03):
    def g(V):
        k = V.tobytes()
        if k not in _pd: _pd[k] = {n: f(V) for n, f in _PF.items()}
        D = _pd[k]; return D[name] < np.minimum.reduce(list(D.values())) + mg
    return g
tail, leg, arm, head = _gate('tail'), _gate('leg'), _gate('arm'), _gate('head', .05)
_tr = _gate('trunk', .04); trunk = lambda V: _tr(V) | head(V) & (V[:, 1] < L['neck'][1] + .08)
HC = np.array(SD.HEAD_C)
CAPS = [('pelvis', (0, hipy - .02, -.03), (0, L['spine'][1], -.03), .20 if RAY else .16, trunk), ('spine', L['spine'], L['chest'], .20 if RAY else .16, trunk),
        ('chest', L['chest'], L['neck'], .17 if RAY else .14, trunk)]
if RAY: CAPS += [('neck', L['neck'], (0, .96, .02), .11, lambda V: trunk(V) & (V[:, 1] > .85)), ('head', HC - (0, .05, 0), HC + (0, .06, .06), .19, head)]
else:   CAPS += [('neck', L['neck'], L['neck2'], .09, lambda V: trunk(V) & (V[:, 1] > .82)), ('neck2', L['neck2'], L['head'], .09, lambda V: trunk(V) & (V[:, 1] > .88)),
                 ('head', HC - (0, .02, .02), HC + (0, 0, .30), .16, head)]
A, Lg = L['arm'], L['leg']
for s, x in TB.SIDES:
    X = lambda p, x=x: np.array((x * p[0], p[1], p[2])); side = lambda V, x=x: V[:, 0] * x > .01
    CAPS += [('ear_' + s, X(L['ear']), X(L['ear']) + (x * .08, .06, -.05), .06, lambda V, x=x: head(V) & (V[:, 0] * x > .06) & (V[:, 1] > L['ear'][1] - .02)),
             (f'arm_{s}_up', X(A[0]), X(A[1]), .075, lambda V, s=side: arm(V) & s(V)), (f'arm_{s}_lo', X(A[1]), X(A[2]), .065, lambda V, s=side: arm(V) & s(V)),
             (f'hand_{s}', X(A[2]), X(A[3]) + (0, -.03, .03), .06, lambda V, s=side: arm(V) & s(V)),
             (f'leg_{s}_up', X(Lg[0]), X(Lg[1]), .12 if RAY else .09, lambda V, s=side: leg(V) & s(V)), (f'leg_{s}_lo', X(Lg[1]), X(Lg[2]), .08 if RAY else .065, lambda V, s=side: leg(V) & s(V)),
             (f'leg_{s}_mt', X(Lg[2]), X(Lg[3]) + (0, .02, 0), .06, lambda V, s=side: leg(V) & s(V)), (f'leg_{s}_paw', X(Lg[3]) + (0, -.01, -.02), X(Lg[3]) + (0, -.02, .12), .06, lambda V, s=side: leg(V) & s(V))]
CAPS += [(f'tail{i + 1}', TP[i], TP[i + 1], .12, tail) for i in range(4)]
nm = [c[0] for c in CAPS]
RIG = [(nm.index(f'leg_{s}_paw'), (lambda V, x=x: (V[:, 1] < .05) & (V[:, 0] * x > 0) & ~tail(V) & (V[:, 2] > Lg[2][2] - .02))) for s, x in TB.SIDES]
w = K.skin_weights(V0, m['F'], CAPS, 7, RIG); W = np.zeros((len(V0), len(nb)))
for i, n in enumerate(nm): W[:, nb.index(n)] += w[:, i]
# ── the element parts ride their bone rigidly ──
def rigid(mask, b): W[mask] = 0; W[mask, nb.index(b)] = 1; print('rigid', b, int(mask.sum()))
core = SD.core(V0)
if RAY:
    rigid((SD.frill(V0) < .006) & (core > .004), 'frill')
    rigid((SD.sail(V0) < .006) & (core > .004), 'sail')
else:
    M = SD.mir(V0); cr = np.minimum(SD.leaf(V0, (0, 1.13, .16), (0, 1.36, -.24), .12, .018, (1, 0, 0), .5), SD.leaf(V0, (0, 1.14, .21), (0, 1.27, .21), .042, .014, (1, 0, 0), .5))
    rigid((cr < .006) & (core > .004), 'head')
    for s, x in TB.SIDES:
        ev = SD.leaf(M, (.11, 1.08, .09), (.27, 1.17, -.06), .06, .013, SD.nz((.25, .9, .1)), .5); rigid((ev < .006) & (core > .004) & (V0[:, 0] * x > 0), 'ear_' + s)
        a = [SD.V3(*p) for p in A]; av = SD.leaf(M, a[0] + (a[1] - a[0]) * .55 + SD.V3(.03, 0, -.03), a[0] + SD.V3(.16, .14, -.26), .075, .014, (.2, .6, -.3), .5)
        rigid((av < .006) & (core > .004) & (V0[:, 0] * x > 0), f'arm_{s}_up')
    T = SD.V3(*L['tail'][-1]); fin = (V0[:, 2] < T[2] + .06) & (core > .004) & (V0[:, 1] > .3); rigid(fin, 'tail4')
W = K.four(W)
bw = lambda names: W[:, [nb.index(b) for b in names]].sum(1)
TBm = bw(['tail1', 'tail2', 'tail3', 'tail4']) > .5
MASKS = dict(tail=TBm, rump=bw(['pelvis']) > .5, belly=bw(['pelvis', 'spine', 'chest']) > .5, free=~TBm & (bw(['leg_l_mt', 'leg_l_paw', 'leg_r_mt', 'leg_r_paw']) < .3))
low = lambda p, Mk: K.skin(V0[Mk], W[Mk], SK, p)[:, 1].min()
DIALS = dict(dance=1.55, frill=.12, sail=.14, walk=dict(n=32), run=dict(n=64)) if RAY else dict(neckshare=.5, walk=dict(lean=.12, reach=.17, v=.62, n=32), run=dict(lean=.42, reach=.30, v=3.0, arm=.95, n=64))
# n: keys per gait cycle; at the plan's 24 / 32 the glb's linear blend between keys dipped a fast foot 2 mm under the ground
plan = TB.Plan(SK, DIALS, low=low, masks=MASKS)
C, T_, ST, FEET, SOLVED = plan.clips(H); print('solved', SOLVED, 'reach', ST)
aura = dict(live['aura'], W=np.zeros((len(live['aura']['POSITION']), len(nb)))); aura['W'][:, nb.index('spine')] = 1
AV = live['aura']['POSITION'].astype(float)
LIFT = {}
for c in C:   # every frame lifted by its OWN deficit (the extras / neck share move things after the plan's solve): nothing under the ground
    mx = 0.
    for p in C[c]:
        lo = min(K.skin(V0, W, SK, p)[:, 1].min(), K.skin(AV, aura['W'], SK, p)[:, 1].min())   # the belly crack too (prod: under the ground in the lie)
        if lo < .0018: p.T['root'] = p.T['root'] + np.array([0, .0018 - lo, 0]); mx = max(mx, .0018 - lo)
    LIFT[c] = round(float(mx), 4)
print('lift', LIFT)
e = np.zeros((len(live['eyes']['POSITION']), len(nb))); e[:, nb.index('head')] = 1
K.write(OUT, {'body': dict(m, W=W), 'eyes': dict(live['eyes'], W=e), 'aura': aura}, SK, C, {c: (len(v) - 1) / T_[c] for c, v in C.items()})
# ── metrics: read the FILE back (three's way) ──
P = K.Player(OUT)
Mt = dict(lift=LIFT, form=SD.FORM, bones=len(nb), glb_bytes=os.path.getsize(OUT), solved=SOLVED, dials={k: v for k, v in DIALS.items()}, H=H,
          clipV_glb={g: round(plan.D[g]['v'] / H, 4) for g in ('walk', 'run')})
def bone_at(Mx, b): return (Mx[P.names.index(b)] @ np.r_[J[b], 1])[:3]
for c in C:
    N = 60; d = dict(dur_s=round(T_[c], 3)); lo, hi, ln = 9, 0, 0; fl, fr = [], []; top = 0; blm = -9
    for k in range(N):
        Mx = P.globals(c, T_[c] * k / N); b = P.verts('body', Mx); ey = P.verts('eyes', Mx); lo = min(lo, b[:, 1].min()); blm = max(blm, b[:, 1].min()); hi += max(b[:, 1].max(), ey[:, 1].max()) / N
        top = max(top, b[:, 1].max()); ln += (b[:, 2].max() - b[:, 2].min()) / N; fl.append(bone_at(Mx, 'leg_l_paw')); fr.append(bone_at(Mx, 'leg_r_paw'))
    fl, fr = np.array(fl), np.array(fr)
    d |= dict(lowest_glb=round(float(lo), 4), lowest_m=round(lo * H, 4), mean_top_glb=round(hi, 3), top_glb=round(float(top), 3), length_glb=round(ln, 3),
              feet_alternate=bool((fl[:, 2] - fr[:, 2]).max() > .05 and (fl[:, 2] - fr[:, 2]).min() < -.05))
    d['body_lowest_max_glb'] = round(float(blm), 4)
    if c in ST: d['leg_reach_ratio_max'] = round(float(ST[c]), 2)
    Mt[c] = d
Mt['glb_long'] = Mt['idle']['length_glb']
json.dump(Mt, open(MET, 'w'), indent=1); print(json.dumps({c: Mt[c] for c in C}))
