"""BETA M280: THE STILLWYRM's game rig. Not the quadruped plan (it has no legs): a SPINE CHAIN off the sculpt's own spine list
(sculpt_stillwyrm.SP). An anchor bone `body` where the body meets the ground; a chain forward and up the raised neck to the head
(c1..c4, n1..n4, head) and a chain back down the body and out the tail (t1..t9); plus the two pectoral ribbon fins (pf_l / pf_r)
and the frond crest (crest). Skin = rigcore's capsule-then-relax weights along the chain.
Clip names keep the Mana'mal contract (manamal-models.ts MANAMAL_CLIPS: the companion + the gallery pick by name):
  idle = afloat in place: the neck sways, the head looks round, the fins and the tail fin drift
  walk = the GLIDE: a slow travelling S-wave down the body, the neck held high (on land canon gives it no legs; it carries on a wave)
  run  = the SWIM: a fast, deep wave, the neck stretched out low and forward, the fins and the tail fin beating
  sit  = coiled: the tail wrapped round to its left, the neck drawn into a swan's S
  lie  = asleep: the neck laid down along the ground in a curve, the head resting, the tail wrapped round
    python rig_stillwyrm.py -> ../stillwyrm-rigged.glb + ../stillwyrm-metrics.json"""
import sys, os, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../../rig-2026-11-24/tools')); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
import numpy as np, rigcore as K
from rigcore import Pose
import sculpt_stillwyrm as SW
H = 1.6                                   # world m per glb unit (manamal-models.ts h)
SP = [np.array(p[:3], float) for p in SW.SP]; R = [p[3] for p in SW.SP]
FWD = ['c1', 'c2', 'c3', 'c4', 'n1', 'n2', 'n3', 'n4', 'head']          # SP[8] .. SP[0]
TAIL = ['t%d' % k for k in range(1, 10)]                                # SP[10] .. SP[18]
SK = {'root': (None, (0, 0, 0)), 'body': ('root', tuple(SP[9]))}
par = 'body'
for i, b in enumerate(FWD): SK[b] = (par, tuple(SP[8 - i])); par = b
par = 'body'
for i, b in enumerate(TAIL): SK[b] = (par, tuple(SP[10 + i])); par = b
for s, x in (('l', 1), ('r', -1)): SK['pf_' + s] = ('n1', (x * .050, .455, .010))
SK['crest'] = ('head', (0, .922, .030))
nb = list(SK)
# ── skin ──
live = K.Glb(os.path.join(HERE, '../stillwyrm.glb')).meshes(); m = live['body']; V0 = m['POSITION'].astype(float)
tubeD = SW.tube(V0); headD = SW.head(V0); finD = SW.fins(V0); crestD = SW.crest(V0)
pect = lambda x: (lambda V: (finD < tubeD) & (V[:, 0] * x > .03) & (V[:, 1] > .22) & (V[:, 1] < .48) & (V[:, 2] > -.03))
cr = lambda V: (crestD < np.minimum(tubeD, headD) + .002) & ((V[:, 1] > .912) | (np.abs(V[:, 0]) > .044))
nopect = lambda V: ~pect(1)(V) & ~pect(-1)(V) & ~cr(V)
B = [('body', SP[10], SP[8], R[9] * 1.25, nopect)]
for i, b in enumerate(FWD[:-1]): B.append((b, SP[8 - i], SP[7 - i], R[8 - i] * 1.25, nopect))
B.append(('head', SP[0] + (0, -.01, -.01), (0, .887, .130), .060, nopect))
for i, b in enumerate(TAIL):
    a = SP[10 + i]; e = SP[11 + i] if 11 + i < len(SP) else SP[-1] + (SP[-1] - SP[-2]) * 8
    B.append((b, a, e, max(R[10 + i] * 1.3, .05 if i == len(TAIL) - 1 else 0), nopect))
for s, x in (('l', 1), ('r', -1)): B.append(('pf_' + s, (x * .050, .455, .010), (x * .070, .270, .030), .06, pect(x)))
B.append(('crest', (0, .930, .030), (0, .985, -.030), .09, cr))
nm = [b[0] for b in B]
w = K.skin_weights(V0, m['F'], B, 6); W = np.zeros((len(V0), len(nb)))
for i, n in enumerate(nm): W[:, nb.index(n)] += w[:, i]
W = K.four(W); parts = dict(body=dict(m, W=W)); e = np.zeros((len(live['eyes']['POSITION']), len(nb))); e[:, nb.index('head')] = 1; parts['eyes'] = dict(live['eyes'], W=e)
TAU = 2 * np.pi; rx, ry, rz = K.rx, K.ry, K.rz; sm = K.smooth
def low(p, M=None):
    M = np.ones(len(V0), bool) if M is None else M; return K.skin(V0[M], W[M], SK, p)[:, 1].min()

# ── clip builders ──
def wave(p, ph, amp, lam, grow=.10, front=.0):
    """the travelling S-wave: yaw on each ground bone, phase running head -> tail"""
    for k, b in enumerate(['body'] + TAIL):
        a = amp * (1 + grow * k) * (.55 if k == 0 else 1); p.rot(b, ry(a * np.sin(TAU * ph - lam * (k + 1))))
    p.rot('c1', ry(-front * amp * np.sin(TAU * ph)))
def fins(p, ph, beat, lift=0.):
    p.rot('pf_l', rz(-lift - beat * np.sin(TAU * ph)), rx(.5 * beat * np.cos(TAU * ph))); p.rot('pf_r', rz(lift + beat * np.sin(TAU * ph)), rx(.5 * beat * np.cos(TAU * ph)))
def tailfin(p, ph, a): p.rot('t9', ry(a * np.sin(TAU * ph - 2.2)))
def crest(p, ph, a): p.rot('crest', rx(-a * (.5 + .5 * np.sin(TAU * ph - 1.0))))
def idle(n=48):
    out = []
    for i in range(n + 1):
        u = (i % n) / n; p = Pose(SK); br = np.sin(TAU * u * 2)
        p.rot('c2', rz(.025 * np.sin(TAU * u)), rx(.012 * br)); p.rot('n1', rz(-.035 * np.sin(TAU * u - .6)), rx(-.015 * br)); p.rot('n3', rz(.03 * np.sin(TAU * u - 1.2)))
        look = .5 * (sm(.14, .22, u) - sm(.42, .50, u)) - .4 * (sm(.58, .66, u) - sm(.84, .92, u))
        p.rot('n4', ry(look * .25)); p.rot('head', ry(look * .45), rx(.04 * np.sin(TAU * u * 2 + .5)))
        for k, b in enumerate(TAIL[4:]): p.rot(b, ry(.06 * np.sin(TAU * u - .7 * k)))
        fins(p, u * 2, .10, .05); tailfin(p, u * 2, .12); crest(p, u * 2, .10); out.append(p)
    return out
def glide(n=36):
    out = []
    for i in range(n + 1):
        ph = (i % n) / n; p = Pose(SK); wave(p, ph, .15, .9, front=.6)
        p.rot('c3', rz(.03 * np.sin(TAU * ph - .4))); p.rot('n2', rz(-.04 * np.sin(TAU * ph - .9))); p.rot('head', rz(.02 * np.sin(TAU * ph - 1.3)), ry(.03 * np.sin(TAU * ph - 1.5)))
        fins(p, ph, .18, .10); tailfin(p, ph, .25); crest(p, ph, .12); out.append(p)
    return out
def swim(n=28):
    out = []
    for i in range(n + 1):
        ph = (i % n) / n; p = Pose(SK); wave(p, ph, .22, .8, grow=.08, front=.4)
        p.rot('c2', rx(.42)); p.rot('c4', rx(.30)); p.rot('n2', rx(.22)); p.rot('n4', rx(-.30)); p.rot('head', rx(-.36 + .04 * np.sin(TAU * ph * 2)), ry(-.06 * np.sin(TAU * ph - 1.0)))
        p.rot('n1', ry(.06 * np.sin(TAU * ph - .6)))
        fins(p, ph * 2, .45, .55); tailfin(p, ph, .5); crest(p, ph * 2, .35); out.append(p)
    return out
COIL = [0, -.28, -.34, -.38, -.40, -.42, -.44, -.46, -.48]        # yaw per tail bone (t1..t9): the tail wraps round to its left (+x; ry(+) swings a -z tail to -x)
def coil(p, s=1.):
    for b, a in zip(TAIL, COIL): p.rot(b, ry(a * s))
SITK = 1.
def sitpose(u):
    p = Pose(SK); br = np.sin(TAU * u * 2); coil(p)
    p.rot('c1', rx(.12 * SITK)); p.rot('c3', rx(.25 * SITK)); p.rot('n1', rx(-.18 * SITK)); p.rot('n3', rx(-.30 * SITK + .015 * br)); p.rot('head', rx(.12 * SITK))
    look = .4 * (sm(.2, .28, u) - sm(.5, .58, u)); p.rot('head', ry(look)); fins(p, u * 2, .06, -.2); tailfin(p, u, .15); crest(p, u * 2, .08); return p
LIEK = 1.
LIEA = [.30, .28, .26, .22, .18, .12, .02, -.12, -.20]    # pitch per neck bone c1 .. head, scaled by LIEK: the neck lies down in a curve
def liepose(u):
    p = Pose(SK); br = np.sin(TAU * u); coil(p, 1.15); p.T['root'] = np.array([0, -.004, 0])
    for b, a in zip(FWD, LIEA): p.rot(b, rx(a * LIEK))
    p.rot('c2', ry(.35)); p.rot('n2', ry(.30));   # the laid neck curls toward +x too: the head comes round to meet the tail
    p.rot('c4', rx(.006 * br)); fins(p, u, .04, -.4); tailfin(p, u, .08); crest(p, u, .05); return p
def solve(f, a, b):
    for _ in range(24):
        c = (a + b) / 2; a, b = (a, c) if f(c) > 0 else (c, b)
    return b
NECK = W[:, [nb.index(b) for b in FWD[1:] + ['crest']]].sum(1) > .5
def _lk(v): global LIEK; LIEK = v; return low(liepose(0), NECK) - .006
LIEK = solve(lambda v: -_lk(v), .5, 3.0)
print('lie neck scale', round(LIEK, 3), 'lowest neck', round(low(liepose(0), NECK), 4), 'all', round(low(liepose(0)), 4))
def rest(fn, n):
    return [fn((i % n) / n) for i in range(n + 1)]
clips = dict(idle=idle(), walk=glide(), run=swim(), sit=rest(sitpose, 48), lie=rest(liepose, 48))
T = dict(idle=4.8, walk=1.8, run=0.92, sit=5.0, lie=6.0)
path = os.path.join(HERE, '../stillwyrm-rigged.glb'); K.write(path, parts, SK, clips, {c: (len(v) - 1) / T[c] for c, v in clips.items()})
# ── metrics ──
P = K.Player(path); pos = P.m['body']['POSITION']; F = P.m['body']['F']; ww = P.m['body']['WEIGHTS_0'] / 255.
M = dict(bones=len(nb), body_tris=int(len(F)), glb_bytes=os.path.getsize(path), weights_bad=int((~np.isfinite(ww)).sum()), h_m=H,
         rest_height_m=round(float(pos[:, 1].max()) * H, 3), rest_len_z_m=round(float(np.ptp(pos[:, 2])) * H, 3),
         spine_len_m=round(float(sum(np.linalg.norm(SP[i + 1] - SP[i]) for i in range(len(SP) - 1))) * H, 3))
E = K.edges(F); l0 = np.linalg.norm(pos[E[:, 0]] - pos[E[:, 1]], axis=1); ok = l0 > .006
for c in clips:
    N = 40; fr = [P.verts('body', P.globals(c, T[c] * k / N)) for k in range(N)]
    q = np.array([np.percentile(np.linalg.norm(f[E[ok, 0]] - f[E[ok, 1]], axis=1) / l0[ok], [99, 100]) for f in fr])
    M[c] = dict(dur_s=T[c], lowest_m=round(min(f[:, 1].min() for f in fr) * H, 4), height_m=round(float(np.mean([f[:, 1].max() for f in fr])) * H, 3),
                edge_stretch_p99=round(float(q[:, 0].max()), 2), edge_stretch_max=round(float(q[:, 1].max()), 2))
M['walk']['wave'] = 'glide: wavelength ~1.8 m a 1.8 s cycle -> plays 1:1 at ~1.0 m/s'; M['run']['wave'] = 'swim: wavelength ~2.0 m a 0.92 s cycle -> 1:1 at ~2.2 m/s'
json.dump(M, open(os.path.join(HERE, '../stillwyrm-metrics.json'), 'w'), indent=1); print(json.dumps(M))
