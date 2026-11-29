"""BETA M274: WAKEPUP's game rig, Rootback's (m274-wakepup-2026-11-29/tools/rig_wakepup.py, on the Vulnyx v2 quadruped plan) re-fit
to the otter-shaped swimmer: a long low trunk on short legs, the head raised on a thick neck, a FOUR-bone rudder tail. Walk = its land
waddle, run = an otter's bound (back arching), sit = up on its haunches (hind feet forward, tail flat behind), lie = belly down, legs
out. Plus a sixth clip SWIM (outside the 5-clip contract, for the M273 tow: the body level, forepaws paddling, hind feet kicking,
the tail sculling). python rig_wakepup.py -> ../wakepup-rigged.glb + ../wakepup-metrics.json."""
import sys, os, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../../rig-2026-11-24/tools')); sys.dont_write_bytecode = True
import numpy as np, rigcore as K
from plans import quadruped as Q
from rigcore import Pose
H = .42; SK = {'root': (None, (0, 0, 0)), 'pelvis': ('root', (0, .34, -.36)), 'spine': ('pelvis', (0, .35, -.02)), 'chest': ('spine', (0, .36, .34)), 'neck': ('chest', (0, .44, .48)), 'head': ('neck', (0, .70, .64))}
for s, x in (('l', 1), ('r', -1)):
    SK |= {'ear_' + s: ('head', (x * .110, .910, .640)), 'f%s_up' % s: ('chest', (x * .135, .30, .46)), 'f%s_lo' % s: ('f%s_up' % s, (x * .145, .15, .50)), 'f%s_paw' % s: ('f%s_lo' % s, (x * .150, .035, .56)),
           'h%s_up' % s: ('pelvis', (x * .150, .30, -.42)), 'h%s_lo' % s: ('h%s_up' % s, (x * .165, .16, -.38)), 'h%s_paw' % s: ('h%s_lo' % s, (x * .170, .035, -.46))}
TP = [(0, .36, -.62), (0, .33, -.90), (0, .31, -1.16), (0, .31, -1.40), (0, .34, -1.74)]
for i in range(4): SK['tail%d' % (i + 1)] = ('tail%d' % i if i else 'pelvis', TP[i])
J = lambda b: SK[b][1]; tail = lambda V: (V[:, 2] < -.60) & (V[:, 1] > .15); body = lambda V: ~tail(V) & (V[:, 2] < .56) & (V[:, 1] < .60); hd = lambda V: ((V[:, 1] > .60) & (V[:, 2] > .52)) | (V[:, 1] > .80)
B = [('pelvis', (0, .34, -.58), (0, .34, -.25), .21, body), ('spine', (0, .35, -.25), (0, .35, .15), .20, body), ('chest', (0, .36, .15), (0, .37, .46), .20, body), ('neck', (0, .44, .48), (0, .66, .62), .15, lambda V: V[:, 2] > .30), ('head', (0, .80, .68), (0, .74, .90), .20, hd)]
for s, x in (('l', 1), ('r', -1)):
    fore = lambda V, x=x: (V[:, 0] * x > .03) & (V[:, 2] > .30) & (V[:, 1] < .26); hind = lambda V, x=x: (V[:, 0] * x > .03) & (V[:, 2] < -.22) & ~tail(V) & (V[:, 1] < .28)
    B += [('ear_' + s, (x * .115, .91, .64), (x * .15, .96, .64), .04, lambda V, x=x: (V[:, 1] > .88) & (V[:, 0] * x > .085) & (V[:, 2] < .70)),
          ('f%s_up' % s, (x * .135, .27, .46), J('f%s_lo' % s), .066, fore), ('f%s_lo' % s, J('f%s_lo' % s), J('f%s_paw' % s), .055, fore), ('f%s_paw' % s, (x * .150, .012, .53), (x * .150, .012, .68), .055, fore),
          ('h%s_up' % s, (x * .150, .28, -.42), J('h%s_lo' % s), .085, hind), ('h%s_lo' % s, J('h%s_lo' % s), (x * .170, .07, -.46), .060, hind), ('h%s_paw' % s, (x * .170, .012, -.54), (x * .170, .012, -.32), .060, hind)]
B += [('tail%d' % (i + 1), TP[i], TP[i + 1], .16 - .03 * i, tail) for i in range(4)]
nb = list(SK); nm = [b[0] for b in B]
RIG = [(nm.index(a + s + '_paw'), (lambda V, x=x, a=a: (V[:, 1] < .05) & (V[:, 0] * x > 0) & ((V[:, 2] > -.02) == (a == 'f')))) for a in 'fh' for s, x in (('l', 1), ('r', -1))]
TAU = 2 * np.pi; sm = K.smooth
D = dict(pitch=0, neck=.5, tail=['tail1', 'tail2', 'tail3', 'tail4'], idletail=[0, 0, 0, 0], idlelift=[0, 0, 0, 0], drop={}, stance={p + s: (x * w, z) for s, x in (('l', 1), ('r', -1)) for p, w, z in (('f', .150, .56), ('h', .170, -.46))})
WALK = dict(v=.50, duty=.65, reach=.12, lift=.04, toe=.35, phase=dict(hl=0, fl=.75, hr=.5, fr=.25), beats=2, bob0=.4, bob=.006, dy=-.010, n=24, over=.25)   # the low waddle
# the otter's bound: the hind pair lands together where the fore pair left, the back arching up between
RUN = dict(v=2.0, duty=.26, reach=.15, lift=.06, toe=.5, phase=dict(hl=0, hr=.95, fl=.5, fr=.45), beats=1, n=40, over=.06)
live = K.Glb(os.path.join(HERE, '../wakepup.glb')).meshes(); parts = {}; m = live['body']; V0 = m['POSITION'].astype(float)
w = K.skin_weights(V0, m['F'], B, 7, RIG); W = np.zeros((len(V0), len(nb)))
for i, n in enumerate(nm): W[:, nb.index(n)] += w[:, i]
W = K.four(W); parts['body'] = dict(m, W=W); e = np.zeros((len(live['eyes']['POSITION']), len(nb))); e[:, nb.index('head')] = 1; parts['eyes'] = dict(live['eyes'], W=e)
LEGS = ('fl', 'fr', 'hl', 'hr'); SOLE = {f: V0[(W[:, nb.index(f + '_paw')] > .5) & (V0[:, 1] < .10)] - np.array(SK[f + '_paw'][1]) for f in LEGS}
LEN = {f: sum(np.linalg.norm(np.array(SK[f + a][1]) - np.array(SK[f + b][1])) for a, b in (('_up', '_lo'), ('_lo', '_paw'))) for f in LEGS}
def clear(f, R):
    """how far the paw joint must rise so a turned paw stays above the ground"""
    return max(0, SK[f + '_paw'][1][1] * -1 - (SOLE[f] @ R.T)[:, 1].min() + .0) if f else 0
def setleg(p, f, z, y, R=np.eye(3), planted=True, x=None, bend=None, cap=1.0):
    hx, hz = D['stance'][f]; t = np.array([hx if x is None else x, SK[f + '_paw'][1][1] + max(y, clear(f, R)), hz + z]); A = p.glob(f + '_up')[1]
    if not planted:                                  # a swinging paw is pulled in to the leg's reach, never the leg out to the paw
        d = t - A; k = np.linalg.norm(d) / (cap * .99 * LEN[f])
        if k > 1: t = A + d / k; t[1] = max(t[1], SK[f + '_paw'][1][1] + clear(f, R))
    return p.leg(f + '_up', f + '_lo', f + '_paw', t, R, bend=bend or ((0, 0, -1) if f[0] == 'f' else (0, .25, 1)), maxstretch=2)
def feet(p, ph, g):
    st = []
    for f, off in g['phase'].items():
        u = (ph + off) % 1
        if u < g['duty'] - 1e-9: st.append(setleg(p, f, g['reach'] * (1 - 2 * u / g['duty']), 0)); continue
        u = (u - g['duty']) / (1 - g['duty']); r = g['reach']; mm = -2 * r * (1 - g['duty']) / g['duty'] * g['over']
        z = (2*u**3 - 3*u**2 + 1) * -r + (u**3 - 2*u**2 + u) * mm + (3*u**2 - 2*u**3) * r + (u**3 - u**2) * mm
        st.append(setleg(p, f, z, g['lift'] * max(0, np.sin(np.pi * u)) ** 1.2, rx(g['toe'] * np.sin(np.pi * u) * (1 - u) * 2), False))
    return max(st)
def rx(a): return K.rx(a)
def tail(p, lift, sw, ph, side=(0, 0, 0, 0)):
    for i, b in enumerate(D['tail']): p.rot(b, rx(lift[i]), K.ry(side[i] + sw * np.sin(TAU * ph - i * .9) * (.5 + i * .35)))   # the fawn's two tail bones take the first two of each list
def walk(g):
    out, st = [], []
    for i in range(g['n'] + 1):
        ph = (i % g['n']) / g['n']; c = np.cos(TAU * 2 * ph + g['bob0']); s = np.sin(TAU * ph); p = Q.stand(SK, D, 0, g['dy'] + g['bob'] * c, 0)
        p.rot('spine', K.ry(.06 * s)); p.rot('chest', K.ry(-.06 * s)); p.rot('head', rx(.02 * c)); p.rot('pelvis', K.rz(.07 * s)); p.rot('chest', K.rz(-.05 * s)); Q.ears(p, .05 * np.sin(TAU * ph * 2 - .8), .04 * s)
        tail(p, [0, -.05, -.05, -.05], .10, ph); st.append(feet(p, ph, g)); out.append(p)
    return out, max(st)
def run(g):
    """hind pair pushes 0..0.275, flight (stretched), fore pair 0.5..0.775, flight (gathered). close = +1 gathered, -1 stretched"""
    out, st = [], []
    for i in range(g['n'] + 1):
        ph = (i % g['n']) / g['n']; cl = np.cos(TAU * (ph - .955)); rock = np.sin(TAU * (ph - .14)); air = np.cos(TAU * 2 * (ph - .39))
        p = Pose(SK); hindlow = .5 - .5 * np.cos(TAU * (ph - .62)); frontlow = 1 - hindlow
        p.T['root'] = np.array([0, -.040 + .014 * air, .010 * -cl]); p.R['pelvis'] = rx(.02 + .07 * rock + .09 * cl)
        p.rot('spine', rx(-.15 * cl)); p.rot('chest', rx(-.12 * cl)); p.rot('neck', rx(.10 - .04 * rock)); p.rot('head', rx(-.08 - .03 * rock + .06 * cl)); p.rot('pelvis', K.rz(.02 * np.sin(TAU * ph)))
        Q.ears(p, -.28 + .10 * np.sin(TAU * ph - .8), .03 * np.sin(TAU * ph)); tail(p, [-.06 - .07 * rock - .09 * cl, -.03 + .05 * np.sin(TAU * ph - 1.6), .02 + .05 * np.sin(TAU * ph - 2.4), .02 + .05 * np.sin(TAU * ph - 3.2)], .05, ph)   # level against the pelvis' pitch, a wave down it
        st.append(feet(p, ph, g)); out.append(p)
    return out, max(st)
PB = W[:, [nb.index(b) for b in nb if b in ('tail4',) or b[-3:] in ('_lo', 'paw') or b[0] == 'f']].sum(1) < .25; TB = W[:, [nb.index(b) for b in D['tail']]].sum(1) > .5
def low(p, M): return K.skin(V0[M], W[M], SK, p)[:, 1].min()
def rest(kind, n, pose):
    out, st = [], []
    for i in range(n + 1):
        u = (i % n) / n; br = np.sin(TAU * u * 2); e = sm(0, .10, u) * (1 - sm(.90, 1, u)); look = .5 * (sm(.14, .19, u) - sm(.40, .45, u)) - .45 * (sm(.56, .61, u) - sm(.80, .85, u))
        p = pose(br); p.rot('neck', K.ry(look * .35)); p.rot('head', K.ry(look * .6), K.rz(-.14 * look)); p.rot('chest', rx(.010 * br))
        fl = np.sin(np.pi * np.clip((u - .48) / .05, 0, 1)); p.rot('ear_l', K.rz(-.35 * fl)); p.rot('ear_r', K.rz(.22 * np.sin(np.pi * np.clip((u - .9) / .05, 0, 1))))
        st.append(POST[kind](p, u)); out.append(p)
    return out, max(st)
# sit: a bear's sit. Rump on the ground, trunk near upright, head levelled again; forelegs straight down from the shoulders,
# hind legs out in front, wide, the soles turned up toward the viewer; the brush laid out to its left with the tip curling up
def sitpose(br):
    p = Pose(SK); a = SITA; pv = np.array(SK['pelvis'][1]); p.R['pelvis'] = rx(-a); p.T['pelvis'] = np.array([0, SITY, SITZ])
    p.rot('spine', rx(-.05)); p.rot('chest', rx(.02 + .01 * br)); p.rot('neck', rx(.30)); p.rot('head', rx(.55)); return p
def sitpost(p, u):
    st = []
    for f, s in (('fl', 1), ('fr', -1)):
        A = p.glob(f + '_up')[1]; st.append(setleg(p, f, A[2] + .12 - D['stance'][f][1], A[1] - .22, rx(-.6), planted=False, x=.10 * s))   # paws held up at the chest, an otter's sit
    for f, s in (('hl', 1), ('hr', -1)):
        A = p.glob(f + '_up')[1]; st.append(setleg(p, f, A[2] + .23 - D['stance'][f][1], 0, rx(-1.15) @ K.ry(.35 * s), x=.175 * s, bend=(s * .6, .9, .3)))
    sw = .05 * np.sin(TAU * u); tail(p, [SITT[0], SITT[1], SITT[2], SITT[3] + .04 * np.sin(TAU * u * 2)], 0, 0, (.55 + sw * .2, .45 + sw * .6, .22 + sw, .10 + sw)); return max(st)
def liepose(br):
    p = Pose(SK); p.T['root'] = np.array([0, LIEY + .002 * br, 0]); p.R['pelvis'] = rx(.0); p.rot('spine', rx(-.06)); p.rot('chest', rx(-.05)); p.rot('neck', rx(.06)); p.rot('head', rx(.04)); return p
def liepost(p, u):
    st = [setleg(p, f, .16, 0, x=.125 * s, bend=(s * .9, .5, -.6)) for f, s in (('fl', 1), ('fr', -1))] + [setleg(p, f, -.07, 0, rx(.9), x=.160 * s, bend=(s * .5, .4, 1.0)) for f, s in (('hl', 1), ('hr', -1))]
    sw = .04 * np.sin(TAU * u); tail(p, [LIET, -.10, -.30, -.28 + .03 * np.sin(TAU * u * 2)], 0, 0, (.40 + sw * .2, .55 + sw * .5, .55 + sw, .45 + sw)); return max(st)
POST = dict(sit=sitpost, lie=liepost)
def swim(n):
    """the tow stroke: the trunk level and low, a slow side-to-side wave down the body, forepaws paddling in turn, hind feet kicking
    together with the soles back, the rudder tail sculling"""
    out, st = [], []
    for i in range(n + 1):
        ph = (i % n) / n; s = np.sin(TAU * ph); p = Q.stand(SK, D, 0, -.03 + .006 * np.sin(TAU * 2 * ph), 0)
        p.rot('pelvis', K.ry(.06 * s)); p.rot('spine', K.ry(-.07 * s)); p.rot('chest', K.ry(-.04 * s)); p.rot('neck', rx(.16), K.ry(.03 * s)); p.rot('head', rx(-.18)); Q.ears(p, -.15, 0)
        tail(p, [-.02, .03, .05, .06], .26, ph + .15)
        for f, o in (('fl', 0), ('fr', .5)):
            u = TAU * (ph + o); st.append(setleg(p, f, .06 + .10 * np.cos(u), .07 + .05 * np.sin(u), rx(-.5 + .4 * np.sin(u)), planted=False))
        for f in ('hl', 'hr'):
            u = TAU * ph; st.append(setleg(p, f, -.14 - .08 * np.cos(u), .09 + .03 * np.sin(u), rx(1.25), planted=False))
        out.append(p)
    return out, max(st)
# numbers the ground decides: solved, not guessed (rump / belly / brush just touch)
def solve(f, a, b):
    for _ in range(22):
        c = (a + b) / 2; a, b = (a, c) if f(c) > 0 else (c, b)
    return b
SITA = .70; SITY = -.15; SITZ = -.02; SITT = [0, -.12, -.05, 0]; LIEY = -.2; LIET = 0
RUMP = W[:, [nb.index('pelvis')]].sum(1) > .5
def _sy(v): global SITY; SITY = v; p = sitpose(0); sitpost(p, 0); return low(p, RUMP) - .004
SITY = solve(_sy, -.36, .1)
def _st(v): global SITT; SITT = [v, -.12, -.05, 0]; return min(low((lambda p: (sitpost(p, u), p)[1])(sitpose(0)), TB) for u in (.25, .75)) - .003
_st(solve(_st, -.3, 2.0))
BODY = W[:, [nb.index(b) for b in ('pelvis', 'spine', 'chest')]].sum(1) > .6
def _ly(v): global LIEY; LIEY = v; p = liepose(-1); liepost(p, 0); return low(p, BODY) - .002
LIEY = solve(_ly, -.36, 0)
def _lt(v): global LIET; LIET = v; return min(low((lambda p: (liepost(p, u), p)[1])(liepose(-1)), TB) for u in (.25, .75)) - .003
_lt(solve(_lt, -.6, 1.6)); p = sitpose(0); sitpost(p, 0); print('rump', low(p, W[:, [nb.index('pelvis'), nb.index('spine')]].sum(1) > .5)); print('solved', SITY, SITT, LIEY, LIET)
clips, T, st = {}, {}, {}
for n, g, fn in (('walk', WALK, walk), ('run', RUN, run)): T[n] = 2 * g['reach'] * H / g['duty'] / g['v']; clips[n], st[n] = fn(g)
clips['swim'], st['swim'] = swim(32); T['swim'] = 1.1; clips['idle'] = Q.idle(SK, D, 48); T['idle'] = 4.8; clips['sit'], st['sit'] = rest('sit', 48, sitpose); T['sit'] = 5.; clips['lie'], st['lie'] = rest('lie', 48, liepose); T['lie'] = 5.6
path = os.path.join(HERE, '../wakepup-rigged.glb'); K.write(path, parts, SK, clips, {c: (len(v) - 1) / T[c] for c, v in clips.items()})
P = K.Player(path); pos = P.m['body']['POSITION']; F = P.m['body']['F']; ww, JJ = P.m['body']['WEIGHTS_0'] / 255., P.m['body']['JOINTS_0']; bw = lambda b: (ww * (JJ == P.names.index(b))).sum(1); M = dict(bones=len(nb), glb_bytes=os.path.getsize(path), weights_bad=int((~np.isfinite(ww)).sum()))
E = K.edges(F); l0 = np.linalg.norm(pos[E[:, 0]] - pos[E[:, 1]], axis=1); ok = l0 > .006
for c in clips:
    N = 80; fr = [P.verts('body', P.globals(c, T[c] * k / N)) for k in range(N)]; d = dict(dur_s=round(T[c], 3), lowest_m=round(min(f[:, 1].min() for f in fr) * H, 4), rest_lowest_m=round(float(pos[:, 1].min()) * H, 4))
    q = np.array([np.percentile(np.linalg.norm(f[E[ok, 0]] - f[E[ok, 1]], axis=1) / l0[ok], [99, 100]) for f in fr]); d['edge_stretch_p99'], d['edge_stretch_max'] = [round(float(x), 2) for x in q.max(0)]
    if c in st: d['leg_reach_ratio_max'] = round(float(st[c]), 2)
    if c in ('walk', 'run'):
        g = dict(walk=WALK, run=RUN)[c]; dr = 0
        for f, off in g['phase'].items():
            so = (bw(f + '_paw') > .99) & (pos[:, 1] < .025); k = sorted((i for i in range(N) if ((i / N + off) % 1) < g['duty']), key=lambda i: (i / N + off) % 1); A = np.array([fr[i][so] for i in k]) * H; A[:, :, 2] += (g['v'] * np.array([((i / N + off) % 1) * T[c] for i in k]))[:, None]; x = np.linalg.norm((A - A[0])[:, :, [0, 2]], axis=2).max(1); dr = max(dr, x.max())
        d['stride_m'] = round(g['v'] * T[c], 3); d['plays_1to1_at_mps'] = g['v']; d['cadence_at_mps'] = {str(v): round(v / (g['v'] * T[c]), 2) for v in (.55, 1.15, 1.92, g['v'], 4.2, 6.5)}
        d['planted_foot_drift_max_m'] = round(float(dr), 4)
    h = [np.vstack([x, P.verts('eyes', P.globals(c, T[c] * k / N))]) for k, x in enumerate(fr) if k % 8 == 0]; d['length_m'], d['height_m'] = round(float(np.mean([x[:, 2].max() - x[:, 2].min() for x in h])) * H, 3), round(float(np.mean([x[:, 1].max() for x in h])) * H, 3)
    i = int(np.argmin([f[:, 1].min() for f in fr])); k = int(fr[i][:, 1].argmin()); d['lowest_bone'] = P.names[JJ[k][ww[k].argmax()]]
    M[c] = d
json.dump(M, open(os.path.join(HERE, '../wakepup-metrics.json'), 'w'), indent=1); print(json.dumps(M))
