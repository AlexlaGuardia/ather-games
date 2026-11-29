"""BETA M274: DEEPSAIL's game rig. Not a leg rig: a flipper creature, so every flipper is driven FORWARD (FK about its root:
lift = about z, sweep = about y) and the ground decides the height (each frame the root drops until the lowest point touches).
Bones: root, pelvis/spine/chest/neck/head down the trunk, the dorsal fin, three bones per fore flipper (up/lo/tip), two per rear
flipper, a three-bone tail. Clips (the MANAMAL_CLIPS contract): idle (breath, a slow look, flippers easing), walk = a sea-turtle
crawl on land (diagonal pairs row back while planted, lift and swing forward), run = both fore flippers crutch together and the body
surges, sit = the belly settled on the ground, chest + head raised, lie = flat out, head down, flippers splayed. Plus a SIXTH clip
`swim` (outside the contract, for the M273 ride: the body level, the fore flippers beat in a slow figure-eight like wings, the rear
flippers steer, the tail sculls). python rig_deepsail.py -> ../deepsail-rigged.glb + ../deepsail-metrics.json. Units: metres."""
import sys, os, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../../rig-2026-11-24/tools')); sys.dont_write_bytecode = True
import numpy as np, rigcore as K
from rigcore import Pose
sys.path.insert(0, HERE); import sculpt_deepsail as SD
H = 1.0; TAU = 2 * np.pi; sm = K.smooth; rx, ry, rz = K.rx, K.ry, K.rz
FL, HL = SD.FL, SD.HL; FT = tuple((np.array(FL[1]) + np.array(FL[2])) / 2)
SK = {'root': (None, (0, 0, 0)), 'pelvis': ('root', (0, .44, -.45)), 'spine': ('pelvis', (0, .45, 0)), 'chest': ('spine', (0, .45, .45)),
      'neck': ('chest', (0, .45, .72)), 'head': ('neck', (0, .46, .92)), 'fin': ('spine', (0, .68, -.38))}
for s, x in (('l', 1), ('r', -1)):
    m = lambda p: (x * p[0], p[1], p[2])
    SK |= {'f%s_up' % s: ('chest', m(FL[0])), 'f%s_lo' % s: ('f%s_up' % s, m(FL[1])), 'f%s_tip' % s: ('f%s_lo' % s, m(FT)),
           'h%s_up' % s: ('pelvis', m(HL[0])), 'h%s_lo' % s: ('h%s_up' % s, m(HL[1]))}
TP = [(0, .43, -.80), (0, .44, -1.10), (0, .45, -1.38), (0, .45, -1.55)]
for i in range(3): SK['tail%d' % (i + 1)] = ('tail%d' % i if i else 'pelvis', TP[i])
J = lambda b: SK[b][1]
fore = lambda x: (lambda V: (V[:, 0] * x > .50) & (V[:, 2] > -.35))
hind = lambda x: (lambda V: (V[:, 0] * x > .36) & (V[:, 2] < -.35) & (V[:, 1] < .42))
tailm = lambda V: (V[:, 2] < -.82) & (np.abs(V[:, 0]) < .32)
finm = lambda V: (V[:, 1] > .69) & (V[:, 2] < -.12) & (V[:, 2] > -.75)
trunk = lambda V: (np.abs(V[:, 0]) < .64) & ~tailm(V) & ~finm(V)
B = [('pelvis', (0, .44, -.95), (0, .44, -.30), .45, trunk), ('spine', (0, .45, -.30), (0, .45, .25), .55, trunk), ('chest', (0, .45, .25), (0, .45, .70), .55, trunk),
     ('neck', (0, .45, .70), (0, .45, .86), .45, trunk), ('head', (0, .46, .92), (0, .46, 1.30), .45, lambda V: trunk(V) & (V[:, 2] > .70)),
     ('fin', (0, .70, -.30), (0, 1.0, -.60), .12, finm)]
for s, x in (('l', 1), ('r', -1)):
    m = lambda p: (x * p[0], p[1], p[2])
    B += [('f%s_up' % s, m(FL[0]), m(FL[1]), .26, fore(x)), ('f%s_lo' % s, m(FL[1]), m(FT), .20, fore(x)), ('f%s_tip' % s, m(FT), m(FL[2]), .14, fore(x)),
          ('h%s_up' % s, m(HL[0]), m(HL[1]), .18, hind(x)), ('h%s_lo' % s, m(HL[1]), m(HL[2]), .13, hind(x))]
B += [('tail%d' % (i + 1), TP[i], TP[i + 1], .16 - .03 * i, tailm) for i in range(3)]
nb = list(SK); nm = [b[0] for b in B]
live = K.Glb(os.path.join(HERE, '../deepsail.glb')).meshes(); parts = {}; m = live['body']; V0 = m['POSITION'].astype(float)
w = K.skin_weights(V0, m['F'], B, 6); W = np.zeros((len(V0), len(nb)))
for i, n in enumerate(nm): W[:, nb.index(n)] += w[:, i]
W = K.four(W); parts['body'] = dict(m, W=W); e = np.zeros((len(live['eyes']['POSITION']), len(nb))); e[:, nb.index('head')] = 1; parts['eyes'] = dict(live['eyes'], W=e)
SUB = np.arange(0, len(V0), 3)                                               # the ground test reads every third vertex (fast, a mm at most)
BODYM = W[:, [nb.index(b) for b in ('pelvis', 'spine', 'chest', 'neck', 'head')]].sum(1) > .6
FLIPM = {f: W[:, [nb.index(b) for b in nb if b.startswith(f + '_')]].sum(1) > .5 for f in ('fl', 'fr', 'hl', 'hr')}
def low(p, M=None): idx = SUB if M is None else np.flatnonzero(M)[::2]; return K.skin(V0[idx], W[idx], SK, p)[:, 1].min()
def ground(p, extra=0.0): p.T['root'] = p.T['root'] + np.array([0, -low(p) + extra, 0]); return p
def sgn(f): return 1 if f[1] == 'l' else -1
def flip(p, f, lift=0.0, sweep=0.0, curl=0.0, feather=0.0):
    """lift > 0 raises the tip, sweep > 0 swings it BACK, curl bends the outer bones (fore: lo + tip, rear: lo) the same way as lift"""
    s = sgn(f); p.rot(f + '_up', ry(s * sweep), rz(s * lift), rx(feather))
    for b in ((f + '_lo', f + '_tip') if f[0] == 'f' else (f + '_lo',)): p.rot(b, rz(s * curl))
def tail(p, sw, ph, lift=(0, 0, 0)):
    for i in range(3): p.rot('tail%d' % (i + 1), rx(lift[i]), ry(sw * np.sin(TAU * ph - i * .9) * (.5 + i * .4)))
# the crawl: a planted flipper rows from +A (forward) to -A (back); swinging, it lifts and comes forward again
WALK = dict(v=.45, duty=.62, A=.24, Ah=.20, lift=.20, phase=dict(fl=0, hr=0, fr=.5, hl=.5), n=36)
RUN = dict(v=1.3, duty=.46, A=.36, Ah=.26, lift=.32, phase=dict(fl=0, fr=0, hl=.5, hr=.5), n=32)
def stroke(u, g, A):
    if u < g['duty']: return A * (2 * u / g['duty'] - 1), 0.0, True     # sweep: -A (forward) .. +A (back); no lift
    q = (u - g['duty']) / (1 - g['duty']); return A * np.cos(np.pi * q), np.sin(np.pi * q), False
def gait(g, surge, bob):
    out = []
    for i in range(g['n'] + 1):
        ph = (i % g['n']) / g['n']; p = Pose(SK); c2 = np.cos(TAU * 2 * ph); s1 = np.sin(TAU * ph)
        p.T['root'] = np.array([0, 0, surge * np.cos(TAU * ph * (1 if g is RUN else 2))])
        p.rot('pelvis', rx(bob * c2 * .5)); p.rot('spine', ry(.03 * s1)); p.rot('chest', ry(-.03 * s1), rx(-bob * c2)); p.rot('head', rx(.03 * c2), ry(-.04 * s1))
        tail(p, .10, ph); p.rot('fin', ry(-.03 * s1))
        for f, off in g['phase'].items():
            sw, lf, pl = stroke((ph + off) % 1, g, g['A'] if f[0] == 'f' else g['Ah'])
            flip(p, f, lift=g['lift'] * lf, sweep=sw, curl=(-.06 if pl else .10 * lf), feather=(.25 * lf if f[0] == 'f' else 0))
        out.append(ground(p))
    return out
def idle(n):
    out = []
    for i in range(n + 1):
        u = (i % n) / n; br = np.sin(TAU * u * 2); p = Pose(SK); look = .5 * (sm(.14, .20, u) - sm(.40, .46, u)) - .45 * (sm(.56, .62, u) - sm(.80, .86, u))
        p.rot('chest', rx(.012 * br)); p.rot('neck', ry(look * .25)); p.rot('head', ry(look * .45), rz(-.10 * look))
        for f in ('fl', 'fr'): flip(p, f, lift=.03 + .03 * np.sin(TAU * u + (0 if f == 'fl' else 1.4)), sweep=.03 * np.sin(TAU * u * 2), curl=.02 * br)
        for f in ('hl', 'hr'): flip(p, f, lift=.02 * np.sin(TAU * u * 2 + 1))
        tail(p, .10, u); out.append(ground(p))
    return out
def solve(fn, a, b):
    for _ in range(22):
        c = (a + b) / 2; a, b = (a, c) if fn(c) > 0 else (c, b)
    return b
def settled(chest, head, sl):
    """the belly laid on the ground (the drop and each flipper's lift solved, not guessed): chest pitch, head pitch, flipper splay"""
    def pose(drop, fa, ha):
        p = Pose(SK); p.T['root'] = np.array([0, drop, 0]); p.rot('chest', rx(chest)); p.rot('head', rx(head))
        for f in ('fl', 'fr'): flip(p, f, lift=fa, sweep=-sl, curl=-.05)
        for f in ('hl', 'hr'): flip(p, f, lift=ha, sweep=sl * .5)
        return p
    drop = solve(lambda d: low(pose(d, .6, .6), BODYM) - .004, -.4, .1)
    fa = solve(lambda a: (min(low(pose(drop, a, .6), FLIPM['fl']), low(pose(drop, a, .6), FLIPM['fr'])) - .002), -.4, .9)
    ha = solve(lambda a: (min(low(pose(drop, fa, a), FLIPM['hl']), low(pose(drop, fa, a), FLIPM['hr'])) - .002), -.4, .9)
    return drop, fa, ha, pose
def rest(n, chest, head, sl, wake):
    drop, fa, ha, pose = settled(chest, head, sl); out = []
    for i in range(n + 1):
        u = (i % n) / n; br = np.sin(TAU * u * 2); p = pose(drop, fa, ha); p.rot('chest', rx(.012 * br * wake + .006 * br)); look = .45 * (sm(.15, .21, u) - sm(.42, .48, u)) - .4 * (sm(.58, .64, u) - sm(.82, .88, u))
        p.rot('head', ry(look * .4 * wake), rz(-.08 * look * wake)); tail(p, .06 + .04 * wake, u, (0, -.04, -.06))
        p.T['root'] = p.T['root'] + np.array([0, .003 * br, 0]); out.append(p)
    return out, (drop, fa, ha)
def swim(n):
    out = []
    for i in range(n + 1):
        ph = (i % n) / n; s = np.sin(TAU * ph); c = np.cos(TAU * ph); p = Pose(SK); p.T['root'] = np.array([0, .02 * np.sin(TAU * ph - 1.2), 0])
        p.rot('pelvis', rx(-.03 * s)); p.rot('chest', rx(.04 * s)); p.rot('head', rx(-.05 * s))
        for f in ('fl', 'fr'): flip(p, f, lift=.15 + .42 * s, sweep=.20 * c, curl=.12 * s, feather=.35 * c)
        for f in ('hl', 'hr'): flip(p, f, lift=.10 + .10 * np.sin(TAU * ph + 1.6), sweep=.06 * c)
        tail(p, .14, ph); out.append(p)
    return out
clips, T = {}, {}
for nme, g in (('walk', WALK), ('run', RUN)):
    def travel(cl, f):
        tv = np.flatnonzero(W[:, nb.index(f + ('_tip' if f[0] == 'f' else '_lo'))] > .9); off = g['phase'][f]; n = g['n']; i0 = int(round((-off % 1) * n)) % n; i1 = (i0 + int(round(g['duty'] * n))) % n
        return K.skin(V0[tv], W[tv], SK, cl[i0])[:, 2].mean() - K.skin(V0[tv], W[tv], SK, cl[i1])[:, 2].mean()
    g['Ah'] = g['A']; cl = gait(g, 0, 0); g['Ah'] = g['A'] * travel(cl, 'fl') / travel(cl, 'hl')     # each planted tip rows back at the SAME speed
    clips[nme] = gait(g, 0, .012 if g is WALK else .04); print(nme, 'Ah', round(g['Ah'], 3))
    tv = np.flatnonzero(W[:, nb.index('fl_tip')] > .9); z = [K.skin(V0[tv], W[tv], SK, p)[:, 2].mean() for p in clips[nme]]
    T[nme] = (z[0] - z[int(round(g['duty'] * g['n']))]) / (g['duty'] * g['v'])      # measured: the planted tip rows back at the clip's speed
clips['idle'] = idle(48); T['idle'] = 5.0
clips['sit'], SITN = rest(48, -.10, -.22, .10, 1); T['sit'] = 5.0
clips['lie'], LIEN = rest(48, .04, .14, .22, 0); T['lie'] = 6.0
clips['swim'] = swim(32); T['swim'] = 2.2
print('sit', np.round(SITN, 3), 'lie', np.round(LIEN, 3), 'T', {k: round(v, 3) for k, v in T.items()})
path = os.path.join(HERE, '../deepsail-rigged.glb'); K.write(path, parts, SK, clips, {c: (len(v) - 1) / T[c] for c, v in clips.items()})
P = K.Player(path); pos = P.m['body']['POSITION']; F = P.m['body']['F']; ww = P.m['body']['WEIGHTS_0'] / 255.
M = dict(bones=len(nb), glb_bytes=os.path.getsize(path), weights_bad=int((~np.isfinite(ww)).sum()), body_tris=int(len(F)))
E = K.edges(F); l0 = np.linalg.norm(pos[E[:, 0]] - pos[E[:, 1]], axis=1); ok = l0 > .006
TIP = {f: np.flatnonzero((W[:, nb.index(f + ('_tip' if f[0] == 'f' else '_lo'))] > .9)) for f in ('fl', 'fr', 'hl', 'hr')}
for c in clips:
    N = 72; fr = [P.verts('body', P.globals(c, T[c] * k / N)) for k in range(N)]; d = dict(dur_s=round(T[c], 3), lowest_m=round(min(f[:, 1].min() for f in fr) * H, 4))
    q = np.array([np.percentile(np.linalg.norm(f[E[ok, 0]] - f[E[ok, 1]], axis=1) / l0[ok], [99, 100]) for f in fr]); d['edge_stretch_p99'], d['edge_stretch_max'] = [round(float(x), 2) for x in q.max(0)]
    if c in ('walk', 'run'):
        g = dict(walk=WALK, run=RUN)[c]; dr = 0
        for f, off in g['phase'].items():                 # a planted tip, carried back at v, should stay put on the ground
            k = [i for i in range(N) if ((i / N + off) % 1) < g['duty'] * .9]; tv = TIP[f]
            A = np.array([fr[i][tv].mean(0) for i in k]); A[:, 2] += g['v'] * np.array([((i / N + off) % 1) * T[c] for i in k])
            dr = max(dr, float(np.ptp(A[:, 2])))
        d['stride_m'] = round(g['v'] * T[c], 3); d['plays_1to1_at_mps'] = g['v']; d['planted_tip_drift_m'] = round(dr, 3)
    h = [np.vstack([x, P.verts('eyes', P.globals(c, T[c] * k / N))]) for k, x in enumerate(fr) if k % 8 == 0]
    d['length_m'], d['height_m'], d['span_m'] = [round(float(np.mean([x[:, a].max() - x[:, a].min() if a != 1 else x[:, 1].max() for x in h])) * H, 3) for a in (2, 1, 0)]
    M[c] = d
M['deck_m'] = SD.DECK; M['keeper_m'] = 1.74
json.dump(M, open(os.path.join(HERE, '../deepsail-metrics.json'), 'w'), indent=1); print(json.dumps(M))
