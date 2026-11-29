"""BETA M274: DUSTWHISKER's game rig. An upright rabbit, so FK with the hind feet on the root (a planted foot stays planted while the
body rocks above it). Bones: root, hips (belly + haunches), chest, head, two upright ears, two lop ears, two forearms, the tail, two
hind feet. The body is lifted per frame until its lowest point clears the ground; sit / lie are solved against the ground.
Each vertex is sorted to the sculpt PART whose field it sits on (sculpt_dustwhisker's bodyf / headf / earf / lopf / armf / footf /
tailf), so an ear never takes the cheek and a lop never takes the arm.
Clips (the MANAMAL_CLIPS contract): idle (breath, a look round, the ears twitch toward something, a nose-wiggle nod, the lops sway),
walk = little bunny hops, both feet together, run = long leaping bounds, leaning in, ears laid back, sit = it settles down onto its
haunches, forepaws tucked, lie = a belly-down loaf, ears laid along its back, eyes on you.
python rig_dustwhisker.py -> ../dustwhisker-rigged.glb + ../dustwhisker-metrics.json. Units: the glb's (1 = the ear tips); H m per unit."""
import sys, os, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../../rig-2026-11-24/tools')); sys.dont_write_bytecode = True
import numpy as np, rigcore as K
from rigcore import Pose
sys.path.insert(0, HERE); import sculpt_dustwhisker as DW
H = .42; TAU = 2 * np.pi; sm = K.smooth; rx, ry, rz = K.rx, K.ry, K.rz
t3 = lambda v: tuple(float(a) for a in v)
mx = lambda v: (-v[0], v[1], v[2])
HEEL = (DW.FOOT[0], .045, -.045)
SK = {'root': (None, (0, 0, 0)), 'hips': ('root', (0, .20, 0)), 'chest': ('hips', (0, .36, .01)), 'head': ('chest', (0, .50, .03)), 'tail': ('hips', (0, .16, -.10))}
for s, f in (('l', lambda v: v), ('r', mx)):
    SK |= {'ear_' + s: ('head', f(t3(DW.EAR_A))), 'lop_' + s: ('head', f(t3(DW.LOP_A))), 'arm_' + s: ('chest', f(t3(DW.ARM_A))), 'foot_' + s: ('root', f(HEEL))}
nb = list(SK)
live = K.Glb(os.path.join(HERE, '../dustwhisker.glb')).meshes(); parts = {}; m = live['body']; V0 = m['POSITION'].astype(float)
COMP = [DW.bodyf, DW.footf, DW.tailf, DW.armf, DW.headf, DW.earf, DW.lopf]
part = np.argmin(np.stack([np.abs(f(V0)) for f in COMP], 1), 1)
gate = lambda k, x=0: (lambda V: (part == k) & ((V[:, 0] * x > -.01) if x else True))
B = [('hips', (0, .06, 0), (0, .30, 0), .17, gate(0)), ('chest', (0, .32, .01), (0, .48, .02), .13, gate(0)), ('head', (0, .52, .03), (0, .70, .03), .15, gate(4)),
     ('tail', DW.TAIL, DW.TAIL + DW.V3(0, 0, -.04), .08, gate(2))]
for s, x in (('l', 1), ('r', -1)):
    S_ = lambda v: (x * v[0], v[1], v[2])
    B += [('ear_' + s, S_(DW.EAR_A), S_(DW.EAR_T), .06, gate(5, x)), ('lop_' + s, S_(DW.LOP_A), S_(DW.LOP_T), .07, gate(6, x)),
          ('arm_' + s, S_(DW.ARM_A), S_(DW.ARM_B), .05, gate(3, x)), ('foot_' + s, S_((DW.FOOT[0], .03, -.07)), S_((DW.FOOT[0], .03, .14)), .07, gate(1, x))]
assert len(V0) == len(part)
# the order in V0 is the glb's; the gate closures read `part` by index, so they are only valid on V0 itself
nm = [b[0] for b in B]
RIG = [(nm.index('foot_' + s), (lambda V, x=x: (part == 1) & (V[:, 0] * x > 0) & (V[:, 1] < .02))) for s, x in (('l', 1), ('r', -1))]
w = K.skin_weights(V0, m['F'], B, 3, RIG); W = np.zeros((len(V0), len(nb)))
for i, n in enumerate(nm): W[:, nb.index(n)] += w[:, i]
W = K.four(W); parts['body'] = dict(m, W=W); e = np.zeros((len(live['eyes']['POSITION']), len(nb))); e[:, nb.index('head')] = 1; parts['eyes'] = dict(live['eyes'], W=e)
FOOTW = W[:, [nb.index('foot_l'), nb.index('foot_r')]].sum(1); BODY = np.flatnonzero(FOOTW < .3)[::2]; ALL = np.arange(0, len(V0), 2)
def low(p, idx): return K.skin(V0[idx], W[idx], SK, p)[:, 1].min()
def lift(p, extra=0.0):
    d = -low(p, BODY) + extra
    if d > 0: p.T['hips'] = p.T['hips'] + np.array([0, d, 0])
    return p
def ground(p, extra=0.0): p.T['root'] = p.T['root'] + np.array([0, -low(p, ALL) + extra, 0]); return p
def foot(p, s, dz=0.0, dy=0.0, dx=0.0, R=np.eye(3)): p.T['foot_' + s] = np.array([dx, dy, dz]); p.R['foot_' + s] = R
def follow(p, s, R=np.eye(3), off=(0, 0, 0)):
    """the foot rides the hips (lie): where the hips carry its rest spot, minus the root's own offset"""
    Rb, pb = p.glob('hips'); j = np.array(SK['foot_' + s][1]); want = pb + Rb @ (j - np.array(SK['hips'][1]) + np.array(off))
    p.T['foot_' + s] = want - j - p.T['root']; p.R['foot_' + s] = Rb @ R
def ears(p, a, b=0.0, tw=(0, 0)):
    """a = laid back (+) / pricked forward (-), b = splayed out, tw = per-ear twitch"""
    p.rot('ear_l', rx(-a - tw[0]), rz(-b)); p.rot('ear_r', rx(-a - tw[1]), rz(b))
def lops(p, a, b=0.0):
    """a = swing back (+), b = flare out"""
    p.rot('lop_l', rx(a), rz(b)); p.rot('lop_r', rx(a), rz(-b))

WALK = dict(v=.6 / H, reach=.045, duty=.16, hop=.06, n=24)      # little bunny hops (the Farm idler's 0.6 m/s)
RUN = dict(v=2.2 / H, reach=.07, duty=.12, hop=.12, n=25)      # long leaping bounds
def swing(u, r): return -r + 2 * r * (3 * u * u - 2 * u ** 3)
def hop(g, lean, earb):
    out = []
    for i in range(g['n'] + 1):
        ph = (i % g['n']) / g['n']; p = Pose(SK); d = g['duty']
        if ph < d: z = g['reach'] * (1 - 2 * ph / d); y = 0; sq = np.sin(np.pi * ph / d); fl = 0
        else: v = (ph - d) / (1 - d); z = swing(v, g['reach']); y = g['hop'] * 4 * v * (1 - v); sq = 0; fl = np.sin(np.pi * v)
        p.T['hips'] = np.array([0, -.03 * sq, 0]); p.rot('hips', rx(lean + .12 * sq - .06 * fl))
        for s in 'lr': follow(p, s, rx(-(lean + .12 * sq - .06 * fl) + .45 * fl)); p.T['foot_' + s] = p.T['foot_' + s] + np.array([0, .02 * fl, z])   # feet ride the haunches, then step
        p.rot('chest', rx(.04 * sq)); p.rot('head', rx(-lean * .8 - .05 * sq + .04 * fl))
        ears(p, earb + .25 * np.sin(TAU * ph - 1.0) * (lean + .3), .05); lops(p, .25 * np.sin(TAU * ph - 1.4) + lean * .6, .10 + .10 * fl)
        for s in 'lr': p.rot('arm_' + s, rx(-.10 * fl - .05 * lean))
        p.rot('tail', rx(.2 * sq))
        out.append(ground(p, y))
    return out
def walk(g): return hop(g, .22, .05)
def run(g): return hop(g, .62, .75)
def idle(n=48):
    out = []
    for i in range(n + 1):
        u = (i % n) / n; br = np.sin(TAU * u * 2); p = Pose(SK)
        look = .5 * (sm(.10, .16, u) - sm(.36, .42, u)) - .45 * (sm(.55, .61, u) - sm(.78, .84, u))
        tw = (.45 * np.sin(np.pi * np.clip((u - .46) / .05, 0, 1)), .45 * np.sin(np.pi * np.clip((u - .50) / .05, 0, 1)) + .4 * np.sin(np.pi * np.clip((u - .88) / .04, 0, 1)))   # ears twitch toward mana
        nod = .06 * np.sin(np.pi * np.clip((u - .24) / .08, 0, 1)) * np.sin(TAU * 3 * np.clip((u - .24) / .08, 0, 1))
        p.rot('chest', rx(.02 * br)); p.rot('head', ry(.45 * look), rz(-.08 * look), rx(nod - .01 * br)); p.rot('hips', ry(.10 * look))
        ears(p, .02 * br, .06, tw); lops(p, .04 * np.sin(TAU * u * 2 - 1), .03 + .02 * br)
        for s, x in (('l', 1), ('r', -1)): p.rot('arm_' + s, rx(.04 * br))
        p.rot('tail', ry(.3 * np.sin(np.pi * np.clip((u - .70) / .06, 0, 1)) * np.sin(TAU * 2 * u)))
        out.append(lift(p))
    return out
SIT = dict(a=.62)
def sitpose(br, u=0):
    """a rabbit's hunch: tipped forward onto its haunches, forepaws down in front, head up, ears relaxed"""
    p = Pose(SK); A = SIT['a']; p.rot('hips', rx(A)); p.rot('chest', rx(.22 + .015 * br)); p.rot('head', rx(-A - .30 + .02 * br))
    look = .45 * (sm(.20, .26, u) - sm(.50, .56, u)); p.rot('head', ry(.35 * look))
    ears(p, .30 + .02 * br, .12, (0, .35 * np.sin(np.pi * np.clip((u - .70) / .05, 0, 1)))); lops(p, -.15, .06)
    for s in 'lr': p.rot('arm_' + s, rx(-.20)); follow(p, s, rx(-A))
    return ground(p)
def liepose(br, u=0):
    p = Pose(SK); p.rot('hips', rx(1.30)); p.rot('chest', rx(-.40 + .012 * br)); p.rot('head', rx(-.78))
    ears(p, 1.50 + .02 * br, -.05); lops(p, -.30, .10)
    for s in 'lr': p.rot('arm_' + s, rx(-.15))
    follow(p, 'l', rx(-1.2)); follow(p, 'r', rx(-1.2)); return ground(p)
def sit(n=48): return [sitpose(np.sin(TAU * (i % n) / n * 2), (i % n) / n) for i in range(n + 1)]
def lie(n=48): return [liepose(np.sin(TAU * (i % n) / n * 2), (i % n) / n) for i in range(n + 1)]
clips, T = {}, {}
for c, g, fn in (('walk', WALK, walk), ('run', RUN, run)): T[c] = 2 * g['reach'] / g['duty'] / g['v']; clips[c] = fn(g)
clips['idle'] = idle(); T['idle'] = 4.8; clips['sit'] = sit(); T['sit'] = 5.0; clips['lie'] = lie(); T['lie'] = 5.6
path = os.path.join(HERE, '../dustwhisker-rigged.glb'); K.write(path, parts, SK, clips, {c: (len(v) - 1) / T[c] for c, v in clips.items()})
P = K.Player(path); pos = P.m['body']['POSITION']; F = P.m['body']['F']; ww = P.m['body']['WEIGHTS_0'] / 255.
M = dict(bones=len(nb), glb_bytes=os.path.getsize(path), body_tris=int(len(F)), eye_tris=int(len(P.m['eyes']['F'])), weights_bad=int((~np.isfinite(ww)).sum()), h_m=H)
E = K.edges(F); l0 = np.linalg.norm(pos[E[:, 0]] - pos[E[:, 1]], axis=1); ok = l0 > .006
for c in clips:
    N = 60; fr = [P.verts('body', P.globals(c, T[c] * k / N)) for k in range(N)]
    d = dict(dur_s=round(T[c], 3), lowest_m=round(min(f[:, 1].min() for f in fr) * H, 4), height_m=round(float(np.mean([f[:, 1].max() for f in fr])) * H, 3))
    q = np.array([np.percentile(np.linalg.norm(f[E[ok, 0]] - f[E[ok, 1]], axis=1) / l0[ok], [99, 100]) for f in fr]); d['edge_stretch_p99'], d['edge_stretch_max'] = [round(float(x), 2) for x in q.max(0)]
    if c in ('walk', 'run'):
        g = dict(walk=WALK, run=RUN)[c]; d['plays_1to1_at_mps'] = round(g['v'] * H, 3); d['stride_m'] = round(g['v'] * T[c] * H, 3)
    M[c] = d
json.dump(M, open(os.path.join(HERE, '../dustwhisker-metrics.json'), 'w'), indent=1); print(json.dumps(M))
