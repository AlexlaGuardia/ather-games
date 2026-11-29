"""BETA M274: SPORELING's game rig. Not a leg rig: a mushroom on two little round feet, so everything is FK. Bones: root, base (the
swollen foot of the stalk), stalk, head (the face block), cap, and two feet parented to the root (so a planted foot stays planted
while the body rocks above it). The body is lifted per frame until its lowest point clears the ground; sit / lie / the hop are solved
against the ground, not guessed. Clips (the MANAMAL_CLIPS contract): idle (breath, a slow look, the cap easing, a foot tap), walk = a
jaunty waddle (one foot down at a time, the body rolling over it), run = little bounding hops, both feet together, the cap lagging,
sit = a plop, feet out in front, lie = tipped over on its side, asleep under its cap. Plus a SIXTH clip `dance` (outside the contract,
played by name: the workroom idler dances on each potion craft): two side-step sways with a hop on each beat, then a spin with hops.
python rig_sporeling.py -> ../sporeling-rigged.glb + ../sporeling-metrics.json. Units: the glb's (1 = the cap crown); H m per unit."""
import sys, os, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../../rig-2026-11-24/tools')); sys.dont_write_bytecode = True
import numpy as np, rigcore as K
from rigcore import Pose
sys.path.insert(0, HERE); import sculpt_sporeling as SP
H = .30; TAU = 2 * np.pi; sm = K.smooth; rx, ry, rz = K.rx, K.ry, K.rz
FT = tuple(SP.FOOT)
SK = {'root': (None, (0, 0, 0)), 'base': ('root', (0, .10, 0)), 'stalk': ('base', (0, .30, 0)), 'head': ('stalk', (0, .48, .03)), 'cap': ('head', (0, .70, 0)),
      'foot_l': ('root', FT), 'foot_r': ('root', (-FT[0], FT[1], FT[2]))}
nb = list(SK)
live = K.Glb(os.path.join(HERE, '../sporeling.glb')).meshes(); parts = {}; m = live['body']; V0 = m['POSITION'].astype(float)
capm = lambda V: (np.minimum(SP.stalkf(V), SP.headf(V)) - SP.capf(V)) > 0
def footm(x):
    return lambda V: (V[:, 0] * x > .055) & (V[:, 1] < .095) & (V[:, 2] > .035) & (np.hypot((np.abs(V[:, 0]) - FT[0]) / .085, (V[:, 2] - FT[2]) / .10) < 1)
headm = lambda V: ~capm(V) & (V[:, 1] > .45)
bodym = lambda V: ~capm(V) & ~footm(1)(V) & ~footm(-1)(V)
B = [('base', (0, 0, 0), (0, .22, 0), .20, lambda V: bodym(V) & (V[:, 1] < .40)), ('stalk', (0, .22, 0), (0, .45, .01), .13, lambda V: bodym(V) & (V[:, 1] < .52)),
     ('head', (0, .47, .05), (0, .70, .05), .26, headm), ('cap', (0, .74, 0), (0, .95, 0), .50, capm),
     ('foot_l', (FT[0], .04, .02), (FT[0], .04, .19), .075, footm(1)), ('foot_r', (-FT[0], .04, .02), (-FT[0], .04, .19), .075, footm(-1))]
nm = [b[0] for b in B]
RIG = [(nm.index('foot_' + s), (lambda V, x=x: footm(x)(V) & (V[:, 1] < .03) & (V[:, 2] > FT[2] - .02))) for s, x in (('l', 1), ('r', -1))]
w = K.skin_weights(V0, m['F'], B, 4, RIG); W = np.zeros((len(V0), len(nb)))
for i, n in enumerate(nm): W[:, nb.index(n)] += w[:, i]
W = K.four(W); parts['body'] = dict(m, W=W); e = np.zeros((len(live['eyes']['POSITION']), len(nb))); e[:, nb.index('head')] = 1; parts['eyes'] = dict(live['eyes'], W=e)
FOOTW = W[:, [nb.index('foot_l'), nb.index('foot_r')]].sum(1); BODY = np.flatnonzero(FOOTW < .3)[::2]; ALL = np.arange(0, len(V0), 2)
def low(p, idx): return K.skin(V0[idx], W[idx], SK, p)[:, 1].min()
def lift(p, extra=0.0):
    """the body (not the feet) rises until its lowest point clears the ground"""
    d = -low(p, BODY) + extra
    if d > 0: p.T['base'] = p.T['base'] + np.array([0, d, 0])
    return p
def ground(p, extra=0.0): p.T['root'] = p.T['root'] + np.array([0, -low(p, ALL) + extra, 0]); return p
def foot(p, s, dz=0.0, dy=0.0, dx=0.0, R=np.eye(3)): p.T['foot_' + s] = np.array([dx, dy, dz]); p.R['foot_' + s] = R
def follow(p, s, R=np.eye(3), off=(0, 0, 0)):
    """the foot rides the body (sit / lie): where the base carries its rest spot, minus the root's own offset"""
    Rb, pb = p.glob('base'); j = np.array(SK['foot_' + s][1]); want = pb + Rb @ (j - np.array(SK['base'][1]) + np.array(off))
    p.T['foot_' + s] = want - j - p.T['root']; p.R['foot_' + s] = Rb @ R

WALK = dict(v=.35 / H, reach=.11, duty=.5, lift=.055, n=24)    # a waddle: one foot down at a time, the body rolling over it
RUN = dict(v=1.1 / H, reach=.15, duty=.36, hop=.085, n=24)      # little bounding hops, both feet together
def swing(u, r):
    """the swinging foot: back (-r) to front (+r), eased"""
    return -r + 2 * r * (3 * u * u - 2 * u ** 3)
def walk(g):
    out = []
    for i in range(g['n'] + 1):
        ph = (i % g['n']) / g['n']; p = Pose(SK); s1 = np.sin(TAU * ph)
        for s, off in (('l', 0), ('r', .5)):
            u = (ph + off) % 1
            if u < g['duty']: foot(p, s, g['reach'] * (1 - 2 * u / g['duty']))
            else: v = (u - g['duty']) / (1 - g['duty']); foot(p, s, swing(v, g['reach']), g['lift'] * np.sin(np.pi * v), R=rx(-.35 * np.sin(np.pi * v)))
        b = np.cos(TAU * 2 * ph)                                 # two bobs a cycle: up as each foot passes under
        p.T['base'] = np.array([0, .018 + .012 * b, .01]); p.rot('base', rz(-.13 * s1), ry(.10 * s1), rx(.05))   # roll over the planted foot, a little yaw
        p.rot('stalk', rz(.05 * s1)); p.rot('head', rz(.05 * s1), rx(-.04)); p.rot('cap', rz(.06 * np.sin(TAU * ph - .9)), rx(-.02 * b))
        out.append(lift(p))
    return out
def run(g):
    out = []
    for i in range(g['n'] + 1):
        ph = (i % g['n']) / g['n']; p = Pose(SK); d = g['duty']
        if ph < d: z = g['reach'] * (1 - 2 * ph / d); y = 0; sq = np.sin(np.pi * ph / d)
        else: v = (ph - d) / (1 - d); z = swing(v, g['reach']); y = g['hop'] * 4 * v * (1 - v); sq = 0
        for s in 'lr': foot(p, s, z, 0, R=rx(-.4 * np.sin(np.pi * max(0, (ph - d) / (1 - d)))) if ph >= d else np.eye(3))
        p.T['root'] = np.array([0, y, 0]); p.T['base'] = np.array([0, .02 - .015 * sq, .02])
        p.rot('base', rx(.20 + .06 * sq)); p.rot('stalk', rx(.05 * sq)); p.rot('head', rx(-.16 - .05 * sq))
        p.rot('cap', rx(-.10 + .14 * np.sin(TAU * ph - 1.2)), rz(.04 * np.sin(TAU * ph)))   # the cap lags the hop
        out.append(lift(p))
    return out
def idle(n=48):
    out = []
    for i in range(n + 1):
        u = (i % n) / n; br = np.sin(TAU * u * 2); p = Pose(SK)
        look = .5 * (sm(.14, .20, u) - sm(.40, .46, u)) - .45 * (sm(.56, .62, u) - sm(.80, .86, u))
        p.rot('stalk', rx(.015 * br)); p.rot('head', ry(.40 * look), rz(-.10 * look), rx(-.01 * br)); p.rot('cap', rz(.03 * np.sin(TAU * u * 2 - 1)), rx(.02 * br))
        p.rot('base', ry(.12 * look))
        tap = np.sin(np.pi * np.clip((u - .88) / .06, 0, 1)); foot(p, 'l', 0, .03 * tap, R=rx(-.4 * tap))   # a little foot tap
        out.append(lift(p))
    return out
SIT = dict(tilt=-.22, y=0.0)
def sitpose(br, u=0):
    p = Pose(SK); p.T['base'] = np.array([0, SIT['y'], -.02]); p.rot('base', rx(SIT['tilt'])); p.rot('stalk', rx(.06 + .012 * br)); p.rot('head', rx(.14))
    look = .45 * (sm(.20, .26, u) - sm(.50, .56, u)); p.rot('head', ry(.35 * look)); p.rot('cap', rz(.03 * np.sin(TAU * u * 2)), rx(.015 * br))
    for s, x in (('l', 1), ('r', -1)): foot(p, s, .11, .03 + .006 * np.sin(TAU * u + x), dx=x * .015, R=rx(-1.0) @ rz(-.2 * x))   # feet out in front, soles up
    return p
def _sit(y): SIT['y'] = y; return low(sitpose(0), BODY) - .002
lo_, hi_ = -.2, .2
for _ in range(24): c = (lo_ + hi_) / 2; lo_, hi_ = (lo_, c) if _sit(c) > 0 else (c, hi_)
SIT['y'] = hi_
LIE = dict(a=1.32)
def liepose(br, u=0):
    p = Pose(SK); p.rot('base', rz(LIE['a'])); p.rot('stalk', rz(-.05), rx(.008 * br)); p.rot('head', rz(-.12), rx(.04)); p.rot('cap', rz(.10 + .012 * br))
    follow(p, 'l', rx(.3)); follow(p, 'r', rx(-.2) @ rz(.2)); return ground(p)
def sit(n=48): return [sitpose(np.sin(TAU * (i % n) / n * 2), (i % n) / n) for i in range(n + 1)]
def lie(n=48): return [liepose(np.sin(TAU * (i % n) / n * 2), (i % n) / n) for i in range(n + 1)]
def dance(n=48):
    """four beats: sway-step left, sway-step right (a hop on each), then a full spin over two beats, hopping"""
    out = []
    for i in range(n + 1):
        u = (i % n) / n; bt = u * 4; k = int(bt) % 4; f = bt - int(bt); p = Pose(SK)
        hop = .07 * np.sin(np.pi * f) ** 1.5                                  # a hop on every beat
        if k < 2:
            sd = 1 if k == 0 else -1; e = np.sin(np.pi * f)
            p.T['root'] = np.array([sd * .05 * e, hop, 0]); p.rot('base', rz(-sd * .30 * e)); p.rot('stalk', rz(-sd * .10 * e)); p.rot('head', rz(sd * .22 * e), ry(sd * .20 * e))
            p.rot('cap', rz(sd * .18 * np.sin(np.pi * f - .6)))
            foot(p, 'l' if sd < 0 else 'r', 0, .06 * e, dx=-sd * .02 * e, R=rz(sd * .5 * e)); foot(p, 'r' if sd < 0 else 'l', 0, 0)
        else:
            sp = sm(0, 1, (bt - 2) / 2); p.T['root'] = np.array([0, hop, 0]); p.R['root'] = ry(TAU * sp)
            p.rot('base', rx(-.10 * np.sin(np.pi * f))); p.rot('head', rx(-.18 * np.sin(np.pi * f))); p.rot('cap', rx(.16 * np.sin(np.pi * f - .7)), rz(.10 * np.sin(TAU * f)))
            for s in 'lr': foot(p, s, 0, .02 * np.sin(np.pi * f), R=rx(-.3 * np.sin(np.pi * f)))
        out.append(lift(p))
    out[-1] = out[0]
    return out
clips, T = {}, {}
for c, g, fn in (('walk', WALK, walk), ('run', RUN, run)): T[c] = 2 * g['reach'] / g['duty'] / g['v']; clips[c] = fn(g)
clips['idle'] = idle(); T['idle'] = 4.8; clips['sit'] = sit(); T['sit'] = 5.0; clips['lie'] = lie(); T['lie'] = 5.6; clips['dance'] = dance(); T['dance'] = 2.4
path = os.path.join(HERE, '../sporeling-rigged.glb'); K.write(path, parts, SK, clips, {c: (len(v) - 1) / T[c] for c, v in clips.items()})
P = K.Player(path); pos = P.m['body']['POSITION']; F = P.m['body']['F']; ww, JJ = P.m['body']['WEIGHTS_0'] / 255., P.m['body']['JOINTS_0']
M = dict(bones=len(nb), glb_bytes=os.path.getsize(path), body_tris=int(len(F)), eye_tris=int(len(P.m['eyes']['F'])), weights_bad=int((~np.isfinite(ww)).sum()), h_m=H)
E = K.edges(F); l0 = np.linalg.norm(pos[E[:, 0]] - pos[E[:, 1]], axis=1); ok = l0 > .006
for c in clips:
    N = 60; fr = [P.verts('body', P.globals(c, T[c] * k / N)) for k in range(N)]
    d = dict(dur_s=round(T[c], 3), lowest_m=round(min(f[:, 1].min() for f in fr) * H, 4), height_m=round(float(np.mean([f[:, 1].max() for f in fr])) * H, 3))
    q = np.array([np.percentile(np.linalg.norm(f[E[ok, 0]] - f[E[ok, 1]], axis=1) / l0[ok], [99, 100]) for f in fr]); d['edge_stretch_p99'], d['edge_stretch_max'] = [round(float(x), 2) for x in q.max(0)]
    if c in ('walk', 'run'):
        g = dict(walk=WALK, run=RUN)[c]; d['plays_1to1_at_mps'] = round(g['v'] * H, 3); d['stride_m'] = round(g['v'] * T[c] * H, 3)
    M[c] = d
json.dump(M, open(os.path.join(HERE, '../sporeling-metrics.json'), 'w'), indent=1); print(json.dumps(M))
