"""M270 Croakormyr's rig: python rig_croakormyr.py <in.glb> <out-rigged.glb> <metrics.json>   (the venv python: numpy + scipy)
Her NEW body (sculpt_croakormyr.py: a tangle on four curled lure legs) on the NEW lure-walker plan (docs/looks/rig-2026-11-24/tools/plans/
lurewalker.py, 24 bones: root, body = the hang / sway bone, neck + head at the tangle's middle, four 5-bone leg chains). Skin: capsules down
each leg's own centreline (gated to that leg), the tangle on the body bone, the face on the head (so a head turn swings the face round the
ball), relaxed over the mesh's own edges. Eyes / mouth / teeth take their nearest face vertex's weights; the spine bulbs (aura) take their nearest body vertex's
weights, each leg's tip bulb rides its curl tip. Metrics read the WRITTEN file back (rigcore.Player): ground per clip, feet alternating."""
import sys, os, json, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.dont_write_bytecode = True
sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, '../../rig-2026-11-24/tools'))
import rigcore as K
from plans import lurewalker as LW
import sculpt_croakormyr as S
from sculpt_v2 import cone
from scipy.spatial import cKDTree
GIN, GOUT, MET = sys.argv[1:4]
m = K.Glb(GIN).meshes(); body, eyes, aura = m['body'], m['eyes'], m['aura']; V0 = body['POSITION'].astype(float); F = body['F']
L = dict(body=S.C, head=S.C, legs={f: S.leg_pts(f)[:5] for f in LW.LEGS}); SK = LW.skeleton(L); names = list(SK); ix = names.index
def leg_sdf(P, f):
    Q, r = S.leg_curve(f); return np.min([cone(P, Q[i], Q[i + 1], r[i], r[i + 1]) for i in range(len(Q) - 1)], 0)
LD = {f: leg_sdf(V0, f) for f in LW.LEGS}; dc = np.linalg.norm(V0 - S.C, axis=1)
onleg = {f: (LD[f] < .02) & (dc > S.R - .03) for f in LW.LEGS}; anyleg = np.any([onleg[f] & (LD[f] < .008) & (dc > S.R + .005) for f in LW.LEGS], 0)
idx = lambda g: (lambda V: g)   # gates are precomputed on V0 (skin_weights calls gate(V) with V0)
face = (np.linalg.norm((V0 - S.FACE_C) / (S.FACE_R * 1.25), axis=1) < 1) & (V0[:, 2] > .08) & ~np.any(list(onleg.values()), 0)   # the face bulge + its rim
bones = [('body', S.C, S.C + [0, .001, 0], S.R + .10, idx(~anyleg)), ('head', S.FACE_C, S.FACE_C + [0, 0, .06], .15, idx(face))]
for f in LW.LEGS:
    P = S.leg_pts(f)
    for k in range(5): bones.append((f'lg_{f}_{k}', P[k], P[k + 1], S.LEG_RAD[k] + .045, idx(onleg[f])))
Wb = K.skin_weights(V0, F, [(n, a, b, r, g) for n, a, b, r, g in bones], 10)
W = np.zeros((len(V0), len(names))); W[:, [ix(n) for n, *_ in bones]] = Wb; W = K.four(W)
legw = W[:, [ix(f'lg_{f}_{k}') for f in LW.LEGS for k in range(5)]].sum(1)
print('verts', len(V0), 'leg', int((legw > .5).sum()), 'face', int((W[:, ix('head')] > .5).sum()))
We = K.four(W[cKDTree(V0).query(eyes['POSITION'].astype(float))[1]].copy())   # eyes / grin / teeth take their nearest face vertex's weights: they stay on the skin as it turns
aP = aura['POSITION'].astype(float); parts_, tag = S.aura(); cnt = [len(p[0]) for p in parts_]; assert sum(cnt) == len(aP), (sum(cnt), len(aP))
Wa = W[cKDTree(V0).query(aP)[1]].copy(); o = 0
for c, t in zip(cnt, tag):
    if t: Wa[o:o + c] = 0; Wa[o:o + c, ix(f'lg_{t}_4')] = 1
    o += c
Wa = K.four(Wa)
ball = (dc < S.R + .05) & (V0[:, 1] < S.C[1]) & (legw < .3)
def low(p, mask): return K.skin(V0[mask], W[mask], SK, p)[:, 1].min()
plan = LW.Plan(SK, low=low, masks=dict(ball=ball)); C, T, ST, FEET, SOLVED = plan.clips()
fps = {c: (len(v) - 1) / T[c] for c, v in C.items()}
parts = dict(body=dict(body, W=W), eyes=dict(eyes, W=We), aura=dict(aura, W=Wa))
nb, _ = K.write(GOUT, parts, SK, C, fps); print('wrote', GOUT, nb, 'B; T', {c: round(t, 3) for c, t in T.items()}, 'solved', SOLVED)

# ── metrics off the written file ──
Pl = K.Player(GOUT); H = plan.D['H']; J = {n: np.array(SK[n][1]) for n in names}
def bone(Ms, n): return (Ms[Pl.names.index(n)] @ np.r_[J[n], 1])[:3]
M = dict(bones=len(names), glb_bytes=os.path.getsize(GOUT), tris={k: len(v['F']) for k, v in m.items()}, verts={k: len(v['POSITION']) for k, v in m.items()}, height_m=H,
         plan='lurewalker', legs=4, leg_bones=sum(1 for n in names if n.startswith('lg_')))
for c in T:
    d = Pl.dur(c); fr = [Pl.globals(c, d * k / 60) for k in range(60)]
    lo = min(min(Pl.verts(p, g)[:, 1].min() for p in ('body', 'eyes', 'aura')) for g in fr); blo = [Pl.verts('body', g)[:, 1].min() for g in fr]
    bb = [Pl.verts('body', g)[ball][:, 1].min() for g in fr]
    M[c] = dict(dur_s=round(d, 3), lowest_glb=round(float(lo), 4), lowest_m=round(float(lo * H), 4), body_lowest_max_glb=round(float(max(blo)), 4),
                ball_bottom_glb=[round(float(min(bb)), 3), round(float(max(bb)), 3)], leg_reach_ratio_max=round(float(ST[c]), 3) if c in ST else None)
    if c in ('walk', 'run', 'idle'):
        ft = {f: np.array([bone(g, f'lg_{f}_2') for g in fr]) for f in LW.LEGS}; bd = np.array([bone(g, 'body') for g in fr])
        M[c]['lead_fl_minus_fr'] = [round(float((ft['fl'][:, 2] - ft['fr'][:, 2]).min()), 3), round(float((ft['fl'][:, 2] - ft['fr'][:, 2]).max()), 3)]
        M[c]['lead_hl_minus_hr'] = [round(float((ft['hl'][:, 2] - ft['hr'][:, 2]).min()), 3), round(float((ft['hl'][:, 2] - ft['hr'][:, 2]).max()), 3)]
        M[c]['foot_lift_max'] = round(float(max(ft[f][:, 1].max() - ft[f][:, 1].min() for f in LW.LEGS)), 3)
        M[c]['body_sway_x'] = round(float(np.ptp(bd[:, 0])), 3)
M['glbLen'] = round(float(np.ptp(V0[:, 2])), 3); M['body_box'] = [np.round(V0.min(0), 3).tolist(), np.round(V0.max(0), 3).tolist()]
M['aura_box'] = [np.round(aP.min(0), 3).tolist(), np.round(aP.max(0), 3).tolist()]
M['aura_lowest_glb'] = round(float(min(Pl.verts('aura', Pl.globals(c, Pl.dur(c) * k / 30))[:, 1].min() for c in T for k in range(30))), 4)
tops = [Pl.verts('body', Pl.globals('idle', Pl.dur('idle') * k / 40))[:, 1].max() for k in range(40)]; M['body_mean_top'] = round(float(np.mean(tops)), 3)
json.dump(M, open(MET, 'w'), indent=1); print(json.dumps({k: M[k] for k in ('bones', 'glbLen', 'walk', 'idle', 'sit', 'lie', 'run')}, indent=None)[:1800])
