"""BETA M274: EMBERMOLE's game rig. A small round mole on four stubby legs, so FK with all four paws on the root (a planted paw stays
planted while the body rolls above it). Bones: root, hips (rear body, haunches, back spikes), chest (front body, chest), head (snout, crown
spikes; the eyes AND the ember spots ride the eyes part: each spot goes to the bone of the body vertex nearest it), two ears, four legs
(fleg / hleg, on the root), a two-bone tail. The body is lowered per frame until its lowest point sits on the ground (`ground`).
Each vertex is sorted to the sculpt PART whose field it sits on (sculpt_embermole.COMP: body / fleg / hleg / tail / head / ear / spike).
Clips (the MANAMAL_CLIPS contract): idle (breath, a quick nose-twitch sniff, a look round, ear flicks, a tail swish), walk = a scurrying
4-beat waddle 1:1 at 0.4 m/s, run = a bounding scamper 1.4, sit = up on its haunches, forepaws lifted to the chest (the locked art's
hunch, taller), lie = a flat belly-down loaf, paws splayed, chin down.
python rig_embermole.py -> ../embermole-rigged.glb + ../embermole-metrics.json. Units: the glb's (~1 = the ear tips); H m per unit."""
import sys, os, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../../rig-2026-11-24/tools')); sys.dont_write_bytecode = True
import numpy as np, rigcore as K
from rigcore import Pose
sys.path.insert(0, HERE); import sculpt_embermole as EM
live = K.Glb(os.path.join(HERE, '../embermole.glb')).meshes(); parts = {}; m = live['body']; V0 = m['POSITION'].astype(float)
TOP = float(V0[:, 1].max()); H = .34 / TOP                  # 0.34 m to the ear tips: a small mole
TAU = 2 * np.pi; sm = K.smooth; rx, ry, rz = K.rx, K.ry, K.rz
t3 = lambda v: tuple(float(a) for a in v)
mx = lambda v: (-v[0], v[1], v[2])
T0, T2, T4 = EM.TAIL[0], EM.TAIL[2], EM.TAIL[4]
SK = {'root': (None, (0, 0, 0)), 'hips': ('root', (0, .30, -.12)), 'chest': ('hips', (0, .36, .08)), 'head': ('chest', (0, .54, .22)),
      'tail1': ('hips', t3(T0)), 'tail2': ('tail1', t3(T2))}
for s, f in (('l', lambda v: v), ('r', mx)):
    SK |= {'ear_' + s: ('head', f(t3(EM.EAR_A))), 'fleg_' + s: ('root', f(t3(EM.FPAW + EM.V3(0, .06, 0)))), 'hleg_' + s: ('root', f(t3(EM.HPAW + EM.V3(0, .06, 0))))}
nb = list(SK)
part = np.argmin(np.stack([np.abs(f(V0)) for f in EM.COMP], 1), 1)
y0, z0 = V0[:, 1], V0[:, 2]
gate = lambda k, x=0: (lambda V: (part == k) & ((V[:, 0] * x > -.01) if x else True))
bodyish = lambda V: (part == 0) | (part == 6)
B = [('hips', (0, .30, -.36), (0, .36, -.08), .36, lambda V: bodyish(V) & (z0 < .05)),
     ('chest', (0, .32, .00), (0, .42, .20), .30, lambda V: bodyish(V) & (z0 > -.20)),
     ('head', (0, .58, .16), (0, .56, .46), .25, lambda V: (part == 4) | ((part == 6) & (y0 > .60) & (z0 > .04))),
     ('tail1', T0, T2, .07, gate(3)), ('tail2', T2, T4, .05, gate(3))]
for s, x in (('l', 1), ('r', -1)):
    S_ = lambda v: (x * v[0], v[1], v[2])
    B += [('ear_' + s, S_(EM.EAR_A), S_(EM.EAR_T), .07, gate(5, x)),
          ('fleg_' + s, S_(EM.SHOULDER), S_(EM.FPAW), .10, gate(1, x)), ('hleg_' + s, S_(EM.HIP), S_(EM.HPAW), .10, gate(2, x))]
nm = [b[0] for b in B]
RIG = [(nm.index(l + '_' + s), (lambda V, x=x, k=k: (part == k) & (V[:, 0] * x > 0) & (V[:, 1] < .07))) for s, x in (('l', 1), ('r', -1)) for l, k in (('fleg', 1), ('hleg', 2))]
w = K.skin_weights(V0, m['F'], B, 3, RIG); W = np.zeros((len(V0), len(nb)))
for i, n in enumerate(nm): W[:, nb.index(n)] += w[:, i]
W = K.four(W); parts['body'] = dict(m, W=W)
eV = live['eyes']['POSITION'].astype(float)                  # each eye / spot vertex takes the weights of the nearest body vertex
near = np.array([np.argmin(((V0 - p) ** 2).sum(1)) for p in eV]); e = W[near].copy()
face = (eV[:, 2] > .30) & (eV[:, 1] > .55); e[face] = 0; e[face, nb.index('head')] = 1
parts['eyes'] = dict(live['eyes'], W=e)
ALL = np.arange(0, len(V0), 2)
def low(p, idx): return K.skin(V0[idx], W[idx], SK, p)[:, 1].min()
def ground(p, extra=0.0): p.T['root'] = p.T['root'] + np.array([0, -low(p, ALL) + extra, 0]); return p
def ears(p, a, tw=(0, 0)):
    p.rot('ear_l', rx(-a - tw[0]), rz(.2 * tw[0])); p.rot('ear_r', rx(-a - tw[1]), rz(-.2 * tw[1]))
LEGS = (('hleg_l', 0.), ('fleg_l', .25), ('hleg_r', .5), ('fleg_r', .75))   # the lateral-sequence walk

WALK = dict(v=.4, reach=.095, duty=.70, lift=.040, sway=.07, pitch=.03, hop=0., ph=None)
RUN = dict(v=1.4, reach=.13, duty=.40, lift=.070, sway=.03, pitch=.10, hop=.05, ph=dict(fleg_l=0., fleg_r=.08, hleg_l=.5, hleg_r=.58))   # a bounding scamper
def gait(g, n=24):
    vu = g['v'] / H; T = 2 * g['reach'] / (g['duty'] * vu); out = []
    for i in range(n + 1):
        ph = (i % n) / n; p = Pose(SK); d = g['duty']
        for b, off in LEGS:
            if g['ph']: off = g['ph'][b]
            q = (ph - off) % 1
            if q < d: z = g['reach'] * (1 - 2 * q / d); y = 0; pit = 0
            else: v = (q - d) / (1 - d); z = -g['reach'] + 2 * g['reach'] * (3 * v * v - 2 * v ** 3); y = g['lift'] * np.sin(np.pi * v); pit = np.sin(np.pi * v)
            p.T[b] = np.array([0, y, z]); p.R[b] = rx(-.4 * pit)
        st = np.cos(TAU * ph); rock = np.sin(TAU * ph)
        if g['ph']:                                              # the bound: the back arches as the hind legs reach, then stretches
            p.rot('hips', rx(g['pitch'] * rock)); p.rot('chest', rx(-g['pitch'] * rock)); p.rot('head', rx(.5 * g['pitch'] * rock))
            p.T['hips'] = np.array([0, .015 * abs(rock), 0])
        else:
            p.rot('hips', rz(g['sway'] * st), rx(g['pitch'] * abs(rock))); p.rot('chest', rz(-.4 * g['sway'] * st), ry(.05 * st))
            p.rot('head', rz(-.3 * g['sway'] * st), ry(-.06 * st), rx(.03 * np.sin(TAU * 2 * ph)))
        ears(p, .08 + .06 * np.sin(TAU * 2 * ph))
        p.rot('tail1', ry(.25 * np.sin(TAU * ph)), rx(-.05)); p.rot('tail2', ry(.30 * np.sin(TAU * ph - 1.0)))
        fl = g['hop'] * max(0, np.sin(TAU * ph * 2)) if g['hop'] else 0
        out.append(ground(p, fl))
    return out, T
def idle(n=48):
    out = []
    for i in range(n + 1):
        u = (i % n) / n; br = np.sin(TAU * u * 2); p = Pose(SK)
        look = .45 * (sm(.08, .15, u) - sm(.30, .38, u)) - .40 * (sm(.60, .67, u) - sm(.82, .90, u))
        sniff = sm(.40, .44, u) - sm(.54, .58, u); snf = .05 * np.sin(TAU * 12 * u) * sniff
        tw = (.6 * np.sin(np.pi * np.clip((u - .28) / .04, 0, 1)), .6 * np.sin(np.pi * np.clip((u - .74) / .04, 0, 1)))
        p.T['hips'] = np.array([0, .004 * br, 0]); p.rot('chest', rx(.02 * br)); p.rot('hips', ry(.06 * look))
        p.rot('head', ry(.45 * look), rz(-.08 * look), rx(-.18 * sniff + snf - .015 * br))
        ears(p, .02 * br, tw)
        sw = sm(.66, .70, u) - sm(.88, .94, u); p.rot('tail1', ry(.25 * np.sin(TAU * 3 * u) * sw)); p.rot('tail2', ry(.35 * np.sin(TAU * 3 * u - 1) * sw))
        out.append(ground(p))
    return out
def sitpose(br, u=0):
    """up on its haunches: hips tip back, front body rises, forepaws lifted to the chest, head level"""
    p = Pose(SK); A = .42; p.rot('hips', rx(-A)); p.rot('chest', rx(-.12 + .015 * br)); p.rot('head', rx(A * .9 + .015 * br))
    look = .40 * (sm(.20, .27, u) - sm(.52, .59, u)); p.rot('head', ry(.35 * look))
    ears(p, .05 + .02 * br, (0, .5 * np.sin(np.pi * np.clip((u - .72) / .04, 0, 1))))
    for s in ('l', 'r'):
        Rb, pb = p.glob('chest'); j = np.array(SK['fleg_' + s][1]); want = pb + Rb @ (j - np.array(SK['chest'][1])) + np.array([0, .02, -.03])
        p.T['fleg_' + s] = want - j; p.R['fleg_' + s] = Rb @ rx(-.6)
    p.rot('tail1', rx(A + .05), ry(.2 * np.sin(TAU * 2 * u) * sm(.4, .45, u) * (1 - sm(.55, .6, u))))   # the tail stays on the ground (else it props the rump up)
    return ground(p)
def liepose(br, u=0):
    """belly down: the four legs splay out sideways and up a little so the belly takes the ground, chin down"""
    p = Pose(SK); p.rot('hips', rx(.04)); p.rot('chest', rx(.06 + .012 * br)); p.rot('head', rx(.22 + .01 * br))
    ears(p, .30 + .02 * br, (.4 * np.sin(np.pi * np.clip((u - .6) / .04, 0, 1)), 0))
    for s, x in (('l', 1), ('r', -1)):
        p.T['fleg_' + s] = np.array([x * .07, .07, .05]); p.R['fleg_' + s] = rz(x * .5) @ rx(-.3)
        p.T['hleg_' + s] = np.array([x * .07, .07, -.06]); p.R['hleg_' + s] = rz(x * .5) @ rx(.5)
    p.rot('tail1', ry(.15 * np.sin(TAU * u)))
    return ground(p)
def sit(n=48): return [sitpose(np.sin(TAU * (i % n) / n * 2), (i % n) / n) for i in range(n + 1)]
def lie(n=48): return [liepose(np.sin(TAU * (i % n) / n * 2), (i % n) / n) for i in range(n + 1)]
clips, T = {}, {}
for c, g in (('walk', WALK), ('run', RUN)): clips[c], T[c] = gait(g)
clips['idle'] = idle(); T['idle'] = 5.2; clips['sit'] = sit(); T['sit'] = 5.0; clips['lie'] = lie(); T['lie'] = 6.0
if __name__ == '__main__':
    path = os.path.join(HERE, '../embermole-rigged.glb'); K.write(path, parts, SK, clips, {c: (len(v) - 1) / T[c] for c, v in clips.items()})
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
    json.dump(M, open(os.path.join(HERE, '../embermole-metrics.json'), 'w'), indent=1); print(json.dumps(M))
