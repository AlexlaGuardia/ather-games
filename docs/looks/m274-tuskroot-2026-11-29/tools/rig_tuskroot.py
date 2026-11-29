"""BETA M274: TUSKROOT's game rig. An upright chunky boar on two stubby legs, so FK with the feet on the root (a planted foot stays planted
while the body rocks above it). Bones: root, hips (belly, haunches, low mane), chest (shoulders, mid mane), head (snout, high mane; the
tusks ride the eyes part, all head), two ears, two arms, two feet (the stubby legs), the tail. The body is lowered per frame until its
lowest point sits on the ground (`ground`); sit / lie are solved against the ground the same way.
Each vertex is sorted to the sculpt PART whose field it sits on (sculpt_tuskroot.COMP: body / foot / tail / arm / head / ear / mane), so an
ear never takes the cheek and an arm never takes the belly; the mane goes to hips / chest / head by height.
Clips (the MANAMAL_CLIPS contract): idle (breath, a look round, a sniff with the snout up, the ears flick, the tail swishes), walk = a heavy
side-to-side waddle 1:1 at 0.5 m/s (the Farm idler's stroll, workroom-idlers IDLE.walk.tuskroot.v), run = a leaning trot with a bounce,
arms pumping, sit = it plops back onto its rump, feet out in front, lie = a belly-down loaf, chin on the ground.
python rig_tuskroot.py -> ../tuskroot-rigged.glb + ../tuskroot-metrics.json. Units: the glb's (~1 = the mane top); H m per unit."""
import sys, os, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../../rig-2026-11-24/tools')); sys.dont_write_bytecode = True
import numpy as np, rigcore as K
from rigcore import Pose
sys.path.insert(0, HERE); import sculpt_tuskroot as TR
live = K.Glb(os.path.join(HERE, '../tuskroot.glb')).meshes(); parts = {}; m = live['body']; V0 = m['POSITION'].astype(float)
TOP = float(V0[:, 1].max()); H = .72 / TOP                  # 0.72 m to the mane top
TAU = 2 * np.pi; sm = K.smooth; rx, ry, rz = K.rx, K.ry, K.rz
t3 = lambda v: tuple(float(a) for a in v)
mx = lambda v: (-v[0], v[1], v[2])
ANKLE = (TR.FOOT[0], .10, .02)
SK = {'root': (None, (0, 0, 0)), 'hips': ('root', (0, .22, 0)), 'chest': ('hips', (0, .46, 0)), 'head': ('chest', (0, .64, .04)), 'tail': ('hips', t3(TR.TAIL_A))}
for s, f in (('l', lambda v: v), ('r', mx)):
    SK |= {'ear_' + s: ('head', f(t3(TR.EAR_A))), 'arm_' + s: ('chest', f(t3(TR.ARM_A))), 'foot_' + s: ('root', f(ANKLE))}
nb = list(SK)
part = np.argmin(np.stack([np.abs(f(V0)) for f in TR.COMP], 1), 1)
y0 = V0[:, 1]
gate = lambda k, x=0: (lambda V: (part == k) & ((V[:, 0] * x > -.01) if x else True))
mane = lambda lo_, hi_: (part == 6) & (y0 >= lo_) & (y0 < hi_)
B = [('hips', (0, .10, 0), (0, .36, 0), .28, lambda V: ((part == 0) & (y0 < .48)) | mane(0, .46)),
     ('chest', (0, .42, 0), (0, .62, 0), .25, lambda V: ((part == 0) & (y0 > .34)) | mane(.40, .74)),
     ('head', (0, .62, .06), (0, .80, .06), .24, lambda V: (part == 4) | mane(.68, 9)),
     ('tail', TR.TAIL_A, TR.TAIL_T, .07, gate(2))]
for s, x in (('l', 1), ('r', -1)):
    S_ = lambda v: (x * v[0], v[1], v[2])
    B += [('ear_' + s, S_(TR.EAR_A), S_(TR.EAR_T), .07, gate(5, x)), ('arm_' + s, S_(TR.ARM_A), S_(TR.ARM_B), .08, gate(3, x)),
          ('foot_' + s, S_((TR.FOOT[0], .16, .0)), S_((TR.FOOT[0], .03, .08)), .11, gate(1, x))]
assert len(V0) == len(part)
nm = [b[0] for b in B]
RIG = [(nm.index('foot_' + s), (lambda V, x=x: (part == 1) & (V[:, 0] * x > 0) & (V[:, 1] < .06))) for s, x in (('l', 1), ('r', -1))]
w = K.skin_weights(V0, m['F'], B, 3, RIG); W = np.zeros((len(V0), len(nb)))
for i, n in enumerate(nm): W[:, nb.index(n)] += w[:, i]
W = K.four(W); parts['body'] = dict(m, W=W); e = np.zeros((len(live['eyes']['POSITION']), len(nb))); e[:, nb.index('head')] = 1; parts['eyes'] = dict(live['eyes'], W=e)
ALL = np.arange(0, len(V0), 2)
def low(p, idx): return K.skin(V0[idx], W[idx], SK, p)[:, 1].min()
def ground(p, extra=0.0): p.T['root'] = p.T['root'] + np.array([0, -low(p, ALL) + extra, 0]); return p
def follow(p, s, R=np.eye(3), off=(0, 0, 0)):
    """the foot rides the hips (sit / lie): where the hips carry its rest spot, minus the root's own offset"""
    Rb, pb = p.glob('hips'); j = np.array(SK['foot_' + s][1]); want = pb + Rb @ (j - np.array(SK['hips'][1]) + np.array(off))
    p.T['foot_' + s] = want - j - p.T['root']; p.R['foot_' + s] = Rb @ R
def ears(p, a, tw=(0, 0)):
    """a = laid back (+) / pricked (-); tw = per-ear flick"""
    p.rot('ear_l', rx(-a - tw[0]), rz(.2 * tw[0])); p.rot('ear_r', rx(-a - tw[1]), rz(-.2 * tw[1]))

WALK = dict(v=.5, reach=.11, duty=.60, lift=.045, sway=.075, lean=.06, hop=0., arm=.25)    # v in m/s; the heavy waddle
RUN = dict(v=1.8, reach=.17, duty=.38, lift=.075, sway=.05, lean=.28, hop=.04, arm=.75)    # the leaning trot
def gait(g, n=24):
    vu = g['v'] / H; T = 2 * g['reach'] / (g['duty'] * vu); out = []
    for i in range(n + 1):
        ph = (i % n) / n; p = Pose(SK); d = g['duty']; lifts = []
        for s, off in (('l', 0), ('r', .5)):
            q = (ph - off) % 1
            if q < d: z = g['reach'] * (1 - 2 * q / d); y = 0; pit = 0
            else: v = (q - d) / (1 - d); z = -g['reach'] + 2 * g['reach'] * (3 * v * v - 2 * v ** 3); y = g['lift'] * np.sin(np.pi * v); pit = np.sin(np.pi * v)
            p.T['foot_' + s] = np.array([0, y, z]); p.R['foot_' + s] = rx(-.35 * pit * (1 if z < 0 else .4)); lifts.append(y)
        st = np.cos(TAU * ph)                                    # +1 = the left foot under it, -1 = the right
        bob = abs(np.sin(TAU * ph))
        p.rot('hips', rz(g['sway'] * st), rx(g['lean'] + .03 * bob)); p.T['hips'] = np.array([.012 * st, -.012 * (1 - bob), 0])
        p.rot('chest', rz(-.5 * g['sway'] * st), ry(.06 * st))
        p.rot('head', rz(-.4 * g['sway'] * st), rx(-g['lean'] * .9 + .03 * (1 - bob)))
        ears(p, .10 + .25 * g['lean'] + .08 * np.sin(TAU * 2 * ph))
        p.rot('arm_l', rx(g['arm'] * np.sin(TAU * ph)), rz(-.08)); p.rot('arm_r', rx(-g['arm'] * np.sin(TAU * ph)), rz(.08))
        p.rot('tail', ry(.35 * np.sin(TAU * ph)), rx(.1 * bob))
        q0 = ph % .5; fl = g['hop'] * np.sin(np.pi * (q0 - d + .5) / (1 - d)) if (g['hop'] and q0 > d - .5 and d < .5) else 0
        out.append(ground(p, max(fl, 0)))
    return out, T
def idle(n=48):
    out = []
    for i in range(n + 1):
        u = (i % n) / n; br = np.sin(TAU * u * 2); p = Pose(SK)
        look = .45 * (sm(.08, .15, u) - sm(.32, .40, u)) - .40 * (sm(.62, .69, u) - sm(.84, .92, u))
        sniff = sm(.42, .47, u) - sm(.56, .61, u); snf = .04 * np.sin(TAU * 8 * u) * sniff
        tw = (.5 * np.sin(np.pi * np.clip((u - .30) / .04, 0, 1)), .5 * np.sin(np.pi * np.clip((u - .76) / .04, 0, 1)))
        p.T['hips'] = np.array([0, .004 * br, 0]); p.rot('chest', rx(.015 * br)); p.rot('hips', ry(.08 * look))
        p.rot('head', ry(.40 * look), rz(-.06 * look), rx(-.22 * sniff + snf - .01 * br))
        ears(p, .02 * br, tw)
        for s, x in (('l', 1), ('r', -1)): p.rot('arm_' + s, rx(.03 * br), rz(-x * .02 * br))
        p.rot('tail', ry(.45 * np.sin(TAU * 3 * u) * (sm(.70, .74, u) - sm(.90, .95, u))))
        out.append(ground(p))
    return out
def sitpose(br, u=0):
    """it plops back onto its rump: hips tip back, feet out in front, soles to you, head up"""
    p = Pose(SK); A = .42; p.rot('hips', rx(-A)); p.rot('chest', rx(.18 + .012 * br)); p.rot('head', rx(A - .22 + .015 * br))
    look = .40 * (sm(.20, .27, u) - sm(.52, .59, u)); p.rot('head', ry(.35 * look))
    ears(p, .08 + .02 * br, (0, .45 * np.sin(np.pi * np.clip((u - .72) / .04, 0, 1))))
    for s, x in (('l', 1), ('r', -1)): p.rot('arm_' + s, rx(-.35), rz(-x * .05)); follow(p, s, rx(-1.0), (0, .03, .08))
    p.rot('tail', ry(.3 * np.sin(TAU * 2 * u) * sm(.4, .45, u) * (1 - sm(.55, .6, u))))
    return ground(p)
def liepose(br, u=0):
    p = Pose(SK); p.rot('hips', rx(1.32)); p.rot('chest', rx(.06 + .012 * br)); p.rot('head', rx(-1.18))
    ears(p, .35 + .02 * br, (.4 * np.sin(np.pi * np.clip((u - .6) / .04, 0, 1)), 0))
    for s, x in (('l', 1), ('r', -1)): p.rot('arm_' + s, rx(-1.25), rz(-x * .15))
    follow(p, 'l', rx(-1.0)); follow(p, 'r', rx(-1.0)); return ground(p)
def sit(n=48): return [sitpose(np.sin(TAU * (i % n) / n * 2), (i % n) / n) for i in range(n + 1)]
def lie(n=48): return [liepose(np.sin(TAU * (i % n) / n * 2), (i % n) / n) for i in range(n + 1)]
clips, T = {}, {}
for c, g in (('walk', WALK), ('run', RUN)): clips[c], T[c] = gait(g)
clips['idle'] = idle(); T['idle'] = 5.2; clips['sit'] = sit(); T['sit'] = 5.0; clips['lie'] = lie(); T['lie'] = 6.0
if __name__ == '__main__':
    path = os.path.join(HERE, '../tuskroot-rigged.glb'); K.write(path, parts, SK, clips, {c: (len(v) - 1) / T[c] for c, v in clips.items()})
    P = K.Player(path); pos = P.m['body']['POSITION']; F = P.m['body']['F']; ww = P.m['body']['WEIGHTS_0'] / 255.
    M = dict(bones=len(nb), glb_bytes=os.path.getsize(path), body_tris=int(len(F)), eye_tris=int(len(P.m['eyes']['F'])), weights_bad=int((~np.isfinite(ww)).sum()), h_m=round(TOP * H, 3), m_per_unit=round(H, 4))
    E = K.edges(F); l0 = np.linalg.norm(pos[E[:, 0]] - pos[E[:, 1]], axis=1); ok = l0 > .006
    for c in clips:
        N = 60; fr = [P.verts('body', P.globals(c, T[c] * k / N)) for k in range(N)]
        d = dict(dur_s=round(T[c], 3), lowest_m=round(min(f[:, 1].min() for f in fr) * H, 4), height_m=round(float(np.mean([f[:, 1].max() for f in fr])) * H, 3))
        q = np.array([np.percentile(np.linalg.norm(f[E[ok, 0]] - f[E[ok, 1]], axis=1) / l0[ok], [99, 100]) for f in fr]); d['edge_stretch_p99'], d['edge_stretch_max'] = [round(float(x), 2) for x in q.max(0)]
        if c in ('walk', 'run'):
            g = dict(walk=WALK, run=RUN)[c]; d['plays_1to1_at_mps'] = g['v']; d['stride_m'] = round(g['v'] * T[c], 3)
        M[c] = d
    json.dump(M, open(os.path.join(HERE, '../tuskroot-metrics.json'), 'w'), indent=1); print(json.dumps(M))
