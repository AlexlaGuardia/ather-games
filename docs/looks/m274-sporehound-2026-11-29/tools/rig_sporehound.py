"""BETA M274: SPOREHOUND's game rig, the Drifthorn's quadruped rig (vulnyx v2 plan) re-fit to the hound's long legs, tall ears and a
three-bone tail that hangs low.   python rig_sporehound.py (numpy) -> ../sporehound-rigged.glb + ../sporehound-metrics.json.
Clips: idle, walk, run, sit, lie (the game's names) + a SIXTH clip `dance` (outside the contract, played by name: the workroom idler
on each potion craft): a play-bow with a wagging tail, a bounce up, then a hopping spin."""
import sys, os, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../../rig-2026-11-24/tools')); sys.dont_write_bytecode = True
import numpy as np, rigcore as K
from plans import quadruped as Q
from rigcore import Pose
H = .72; SK = {'root': (None, (0, 0, 0)), 'pelvis': ('root', (0, .65, -.19)), 'spine': ('pelvis', (0, .66, -.04)), 'chest': ('spine', (0, .66, .10)), 'neck': ('chest', (0, .70, .19)), 'head': ('neck', (0, .83, .29))}
for s, x in (('l', 1), ('r', -1)):
    SK |= {'ear_' + s: ('head', (x * .034, .895, .29)), 'f%s_up' % s: ('chest', (x * .050, .60, .15)), 'f%s_lo' % s: ('f%s_up' % s, (x * .052, .17, .165)), 'f%s_paw' % s: ('f%s_lo' % s, (x * .052, .022, .185)),
           'h%s_up' % s: ('pelvis', (x * .056, .62, -.215)), 'h%s_lo' % s: ('h%s_up' % s, (x * .062, .29, -.205)), 'h%s_paw' % s: ('h%s_lo' % s, (x * .056, .022, -.25))}
TP = [(0, .645, -.275), (0, .50, -.335), (0, .33, -.365), (0, .175, -.52)]
for i in range(3): SK['tail%d' % (i + 1)] = ('tail%d' % i if i else 'pelvis', TP[i])
J = lambda b: SK[b][1]
tail = lambda V: (np.abs(V[:, 0]) < .034) & (V[:, 2] < -.29) & (V[:, 1] < .635)
body = lambda V: ~tail(V) & (V[:, 1] < .82); hd = lambda V: (V[:, 1] > .79) & (V[:, 2] > .23)
B = [('pelvis', (0, .65, -.30), (0, .655, -.10), .10, body), ('spine', J('spine'), (0, .66, .05), .095, body), ('chest', (0, .64, .08), (0, .62, .17), .10, body),
     ('neck', (0, .69, .19), (0, .80, .27), .07, lambda V: V[:, 2] > .10), ('head', (0, .86, .30), (0, .83, .46), .15, hd)]
for s, x in (('l', 1), ('r', -1)):
    fore = lambda V, x=x: (V[:, 0] * x > .006) & (V[:, 2] > .05) & (V[:, 1] < .60); hind = lambda V, x=x: (V[:, 0] * x > .006) & (V[:, 2] < -.08) & ~tail(V) & (V[:, 1] < .62)
    B += [('ear_' + s, (x * .040, .92, .285), (x * .058, .995, .268), .05, lambda V, x=x: (V[:, 1] > .912) & (V[:, 0] * x > .012)),
          ('f%s_up' % s, (x * .050, .56, .15), J('f%s_lo' % s), .045, fore), ('f%s_lo' % s, J('f%s_lo' % s), J('f%s_paw' % s), .03, fore), ('f%s_paw' % s, (x * .052, .01, .17), (x * .052, .01, .22), .03, fore),
          ('h%s_up' % s, (x * .056, .60, -.21), J('h%s_lo' % s), .06, hind), ('h%s_lo' % s, J('h%s_lo' % s), (x * .056, .08, -.26), .035, hind), ('h%s_paw' % s, (x * .056, .01, -.27), (x * .056, .01, -.22), .03, hind)]
B += [('tail%d' % (i + 1), TP[i], TP[i + 1], .06, tail) for i in range(3)]
nb = list(SK); nm = [b[0] for b in B]
RIG = [(nm.index(a + s + '_paw'), (lambda V, x=x, a=a: (V[:, 1] < .045) & (V[:, 0] * x > 0) & ((V[:, 2] > -.03) == (a == 'f')))) for a in 'fh' for s, x in (('l', 1), ('r', -1))]
TAU = 2 * np.pi; sm = K.smooth
D = dict(pitch=0, neck=.5, tail=['tail1', 'tail2', 'tail3'], idletail=[0, 0, 0], idlelift=[0, 0, 0], drop={}, stance={p + s: (x * w, z) for s, x in (('l', 1), ('r', -1)) for p, w, z in (('f', .052, .185), ('h', .056, -.25))})
WALK = dict(v=.90, duty=.6, reach=.24, lift=.07, toe=.5, phase=dict(hl=0, fl=.75, hr=.5, fr=.25), beats=2, bob0=.4, bob=.006, dy=-.02, n=24, over=.25)
# the gallop: a low chest and a spine that opens and closes buy the reach, short contacts buy the air. Stride 1.21 m
RUN = dict(v=3.0, duty=.2, reach=.26, lift=.10, toe=.8, phase=dict(hl=0, hr=.925, fl=.5, fr=.425), beats=1, n=40, over=.06)
live = K.Glb(os.path.join(HERE, '../sporehound.glb')).meshes(); parts = {}; m = live['body']; V0 = m['POSITION'].astype(float)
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
    for i, b in enumerate(D['tail']): p.rot(b, rx(lift[i]), K.ry(side[i] + sw * np.sin(TAU * ph - i * .9) * (.5 + i * .35)))   # the hound's three tail bones take the first three of each list
def walk(g):
    out, st = [], []
    for i in range(g['n'] + 1):
        ph = (i % g['n']) / g['n']; c = np.cos(TAU * 2 * ph + g['bob0']); s = np.sin(TAU * ph); p = Q.stand(SK, D, 0, g['dy'] + g['bob'] * c, 0)
        p.rot('spine', K.ry(.06 * s)); p.rot('chest', K.ry(-.06 * s)); p.rot('head', rx(.02 * c)); p.rot('pelvis', K.rz(.04 * s)); Q.ears(p, .05 * np.sin(TAU * ph * 2 - .8), .04 * s)
        tail(p, [0, -.05, -.05, -.05], .10, ph); st.append(feet(p, ph, g)); out.append(p)
    return out, max(st)
def run(g):
    """hind pair pushes 0..0.275, flight (stretched), fore pair 0.5..0.775, flight (gathered). close = +1 gathered, -1 stretched"""
    out, st = [], []
    for i in range(g['n'] + 1):
        ph = (i % g['n']) / g['n']; cl = np.cos(TAU * (ph - .955)); rock = np.sin(TAU * (ph - .14)); air = np.cos(TAU * 2 * (ph - .39))
        p = Pose(SK); hindlow = .5 - .5 * np.cos(TAU * (ph - .62)); frontlow = 1 - hindlow
        p.T['root'] = np.array([0, -.062 + .012 * air, .012 * -cl]); p.R['pelvis'] = rx(.02 + .07 * rock + .09 * cl)
        p.rot('spine', rx(-.09 * cl)); p.rot('chest', rx(-.08 * cl)); p.rot('neck', rx(.10 - .04 * rock)); p.rot('head', rx(-.08 - .03 * rock + .06 * cl)); p.rot('pelvis', K.rz(.02 * np.sin(TAU * ph)))
        Q.ears(p, -.28 + .10 * np.sin(TAU * ph - .8), .03 * np.sin(TAU * ph)); tail(p, [.02 + .08 * rock, -.22 + .08 * np.sin(TAU * ph - 1.6), -.32 + .09 * np.sin(TAU * ph - 2.4), -.26 + .10 * np.sin(TAU * ph - 3.2)], .05, ph)
        st.append(feet(p, ph, g)); out.append(p)
    return out, max(st)
PB = W[:, [nb.index(b) for b in nb if b in ('tail2',) or b[-3:] in ('_lo', 'paw') or b[0] == 'f']].sum(1) < .25; TB = W[:, [nb.index(b) for b in D['tail']]].sum(1) > .5
def low(p, M): return K.skin(V0[M], W[M], SK, p)[:, 1].min()
def rest(kind, n, pose):
    out, st = [], []
    for i in range(n + 1):
        u = (i % n) / n; br = np.sin(TAU * u * 2); e = sm(0, .10, u) * (1 - sm(.90, 1, u)); look = .5 * (sm(.14, .19, u) - sm(.40, .45, u)) - .45 * (sm(.56, .61, u) - sm(.80, .85, u))
        p = pose(br); p.rot('neck', K.ry(look * .35)); p.rot('head', K.ry(look * .6), K.rz(-.14 * look)); p.rot('chest', rx(.010 * br))
        fl = np.sin(np.pi * np.clip((u - .48) / .05, 0, 1)); p.rot('ear_l', K.rz(-.35 * fl)); p.rot('ear_r', K.rz(.22 * np.sin(np.pi * np.clip((u - .9) / .05, 0, 1))))
        st.append(POST[kind](p, u)); out.append(p)
    return out, max(st)
# sit: on her haunches, forelegs straight under the chest, brush laid round her left side with its tip up
def sitpose(br):
    p = Pose(SK); a = SITA; ch, pv = np.array(SK['chest'][1]), np.array(SK['pelvis'][1]); R = rx(-a); d = ch + np.array([0, SITY, -.035]) - R @ (ch - pv)
    p.R['pelvis'] = R; p.T['pelvis'] = d - pv; p.rot('spine', rx(.16)); p.rot('chest', rx(.16)); p.rot('neck', rx(.30)); p.rot('head', rx(.24)); return p
def sitpost(p, u):
    st = [setleg(p, f, -.035, 0) for f in ('fl', 'fr')] + [setleg(p, f, .15, 0, x=.10 * (1 if f == 'hl' else -1), bend=(.35 if f == 'hl' else -.35, .9, .7)) for f in ('hl', 'hr')]
    sw = .05 * np.sin(TAU * u); tail(p, [SITT[0], SITT[1], SITT[2], SITT[3] + .04 * np.sin(TAU * u * 2)], 0, 0, (.30 + sw * .2, .26 + sw * .6, .22 + sw, .10 + sw)); return max(st)
def liepose(br):
    p = Pose(SK); p.T['root'] = np.array([0, LIEY + .002 * br, 0]); p.R['pelvis'] = rx(.0); p.rot('spine', rx(-.06)); p.rot('chest', rx(-.05)); p.rot('neck', rx(.06)); p.rot('head', rx(.04)); return p
def liepost(p, u):
    st = [setleg(p, f, .30, 0, x=.070 * s, bend=(s * .9, .5, -.6)) for f, s in (('fl', 1), ('fr', -1))] + [setleg(p, f, .22, 0, x=.130 * s, bend=(s * .7, .9, .4)) for f, s in (('hl', 1), ('hr', -1))]
    sw = .04 * np.sin(TAU * u); tail(p, [LIET, -.10, -.30, -.28 + .03 * np.sin(TAU * u * 2)], 0, 0, (.40 + sw * .2, .55 + sw * .5, .55 + sw, .45 + sw)); return max(st)
POST = dict(sit=sitpost, lie=liepost)
# numbers the ground decides: solved, not guessed (rump / belly / brush just touch)
def solve(f, a, b):
    for _ in range(22):
        c = (a + b) / 2; a, b = (a, c) if f(c) > 0 else (c, b)
    return b
SITA = .70; SITY = -.03; SITT = [0, -.12, -.05, 0]; LIEY = -.2; LIET = 0
SITY = -.06; SITA = 1.0
RUMP = W[:, [nb.index('pelvis'), nb.index('spine')]].sum(1) > .5
def _sy(v): global SITY; SITY = v; p = sitpose(0); sitpost(p, 0); return low(p, RUMP) - .002
SITY = solve(_sy, -.6, 0)                                 # the hound's long legs: the rump has to come down to the ground, solved
def _st(v): global SITT; SITT = [v, -.12, -.05, 0]; return min(low((lambda p: (sitpost(p, u), p)[1])(sitpose(0)), TB) for u in (.25, .75)) - .003
_st(solve(_st, -.3, -1.0))
BODY = W[:, [nb.index(b) for b in ('pelvis', 'spine', 'chest')]].sum(1) > .6
def _ly(v): global LIEY; LIEY = v; p = liepose(-1); liepost(p, 0); return low(p, BODY) - .002
LIEY = solve(_ly, -.62, 0)
def _lt(v): global LIET; LIET = v; return min(low((lambda p: (liepost(p, u), p)[1])(liepose(-1)), TB) for u in (.25, .75)) - .003
_lt(solve(_lt, -.6, 1.6)); p = sitpose(0); sitpost(p, 0); print('rump', low(p, W[:, [nb.index('pelvis'), nb.index('spine')]].sum(1) > .5)); print('solved', SITY, SITT, LIEY, LIET)
def dance(n=48):
    """four beats (2.4 s): a play-bow, chest down, rump up, tail wagging hard; a bounce up out of it; then a full spin over two
    beats in small hops. Feet are solved in the spinning root's frame."""
    out = []
    for i in range(n + 1):
        u = (i % n) / n; bt = u * 4; k = int(bt) % 4; f = bt - int(bt); p = Pose(SK); hop = 0.; spin = 0.
        if k < 2:
            bow = np.sin(np.pi * np.clip(bt / 1.6, 0, 1)) ** .7 if bt < 1.6 else 0.
            if bt >= 1.5: hop = .07 * np.sin(np.pi * np.clip((bt - 1.5) / .5, 0, 1))
            p = Q.stand(SK, D, .38 * bow, -.13 * bow + hop, 0); p.rot('neck', rx(-.30 * bow)); p.rot('head', rx(.10 * bow), K.rz(.18 * bow * np.sin(TAU * bt)))
            Q.ears(p, .10 * bow, .05 * np.sin(TAU * 2 * bt)); tail(p, [-.5 * bow, -.3 * bow, -.2 * bow, 0], 0, 0, tuple(.5 * bow * np.sin(TAU * 3 * bt - j * .8) for j in range(4)))
            fz, fy = .14 * bow, hop
        else:
            spin = sm(0, 1, (bt - 2) / 2); hop = .055 * np.sin(np.pi * f) ** 1.2
            p = Q.stand(SK, D, .04 * np.sin(np.pi * f), hop, 0); p.R['root'] = K.ry(TAU * spin); p.rot('head', rx(-.12 * np.sin(np.pi * f)))
            Q.ears(p, -.15 * np.sin(np.pi * f), 0); tail(p, [-.3, -.2, -.1, 0], 0, 0, (.4 * np.sin(TAU * f), .3, .2, 0)); fz, fy = 0., hop
        Rr = p.R['root']
        for ft in ('fl', 'fr', 'hl', 'hr'):
            hx, hz = D['stance'][ft]; t = np.array([hx, SK[ft + '_paw'][1][1] + fy + (.02 * np.sin(np.pi * f) if k >= 2 else 0), hz + (fz if ft[0] == 'f' else 0)])
            p.leg(ft + '_up', ft + '_lo', ft + '_paw', Rr @ t, Rr, bend=Rr @ np.array((0, 0, -1) if ft[0] == 'f' else (0, .25, 1)), maxstretch=1.3)
        out.append(p)
    out[-1] = out[0]
    return out
clips, T, st = {}, {}, {}
for n, g, fn in (('walk', WALK, walk), ('run', RUN, run)): T[n] = 2 * g['reach'] * H / g['duty'] / g['v']; clips[n], st[n] = fn(g)
clips['idle'] = Q.idle(SK, D, 48); T['idle'] = 4.8; clips['sit'], st['sit'] = rest('sit', 48, sitpose); T['sit'] = 5.; clips['lie'], st['lie'] = rest('lie', 48, liepose); T['lie'] = 5.6; clips['dance'] = dance(); T['dance'] = 2.4
path = os.path.join(HERE, '../sporehound-rigged.glb'); K.write(path, parts, SK, clips, {c: (len(v) - 1) / T[c] for c, v in clips.items()})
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
json.dump(M, open(os.path.join(HERE, '../sporehound-metrics.json'), 'w'), indent=1); print(json.dumps(M))
