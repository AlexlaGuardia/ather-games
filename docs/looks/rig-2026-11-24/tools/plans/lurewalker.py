"""BODY PLAN: LURE WALKER (M270, Croakormyr: a round tangle hanging between FOUR long lure legs that curl at the tips). Same clip names as the
quadruped / biped plans (idle / walk / run / sit / lie) and the same speed convention (a clip's planted foot moves back at v / H glb units a
second), so spirit-model.tsx plays it unchanged. The LEGS are the locomotion: walk / run = the four legs stepping in diagonal pairs (fl + hr,
then fr + hl), the tangle carried between them; idle = the tangle hangs and sways between four planted feet, the curled tips breathing.

Bones (4 + 4 x 5 = 24): root, body (the HANG / SWAY bone at the tangle's middle: every leg's hip rides it, so a sway moves the hips and
the legs re-solve to their planted feet), neck + head (both at the tangle's middle: a turn of the head swings the face round the ball, which
is how a face peeking out of a tangle looks about), and per leg f in fl / fr / hl / hr a chain lg_f_0 (hip, inside the tangle) -> lg_f_1
(knee: the arch) -> lg_f_2 (the FOOT: where the leg meets the ground) -> lg_f_3 (curl) -> lg_f_4 (curl tip). hip -> knee -> foot is two-bone
IK (the knee bent up and out, its rest side); the curl rides the foot and rolls up tighter when the foot is lifted.

REUSE: skeleton(L) with L = body (joint), head (joint, default = body), legs = {f: five joints, hip .. curl tip} for f in LEGS (any leg
plane: each leg's own (x, z) direction is read off its hip -> foot). Plan(SK, dials, low, masks).clips(); `low(pose, mask)` = the lowest
skinned y of a vertex mask (masks['ball'] = the hanging body's underside), used to SOLVE the sit / lie drop. Dials in DEFAULTS."""
import numpy as np
from rigcore import Pose, rx, ry, rz, smooth
TAU = 2 * np.pi
LEGS = ('fl', 'fr', 'hl', 'hr')

def rax(axis, a):
    """rotation by a about a unit axis (Rodrigues)"""
    k = np.asarray(axis, float); k = k / np.linalg.norm(k); K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K

def skeleton(L):
    v = lambda p: tuple(float(c) for c in p)
    SK = {'root': (None, (0., 0., 0.)), 'body': ('root', v(L['body'])), 'neck': ('body', v(L['body'])), 'head': ('neck', v(L.get('head', L['body'])))}
    for f in LEGS:
        J = L['legs'][f]; assert len(J) == 5, f
        for k in range(5): SK[f'lg_{f}_{k}'] = (f'lg_{f}_{k - 1}' if k else 'body', v(J[k]))
    return SK

DEFAULTS = dict(
    walk=dict(v=.55, duty=.62, reach=.11, lift=.075, curl=.55, toe=.35, bob=.012, dy=-.012, sway=.016, roll=.05, pitch=.06, twist=.05, n=24, phase=dict(fl=0., hr=0., fr=.5, hl=.5)),
    run=dict(v=2.4, duty=.42, reach=.19, lift=.12, curl=.85, toe=.5, bob=.026, dy=-.035, sway=.010, roll=.035, pitch=.14, twist=.04, n=24, phase=dict(fl=0., hr=.06, fr=.5, hl=.56)),
    idle=dict(sway=.024, roll=.07, bob=.006, curl=.22, n=48), sitout=.05, lieout=.15, plant=.006, sitclear=.010, lieclear=.003, H=.4034)

class Plan:
    def __init__(s, SK, dials=None, low=None, masks=None):
        d = {**DEFAULTS, **(dials or {})}
        for g in ('walk', 'run', 'idle'): d[g] = {**DEFAULTS[g], **(dials or {}).get(g, {})}
        s.SK, s.D, s.low, s.M = SK, d, low, masks or {}
        s.J = {b: np.array(j) for b, (_, j) in SK.items()}
        s.DIR, s.CURL, s.BEND = {}, {}, {}
        for f in LEGS:
            h, k, ft = s.J[f'lg_{f}_0'], s.J[f'lg_{f}_1'], s.J[f'lg_{f}_2']
            d2 = (ft - h) * [1, 0, 1]; d2 /= np.linalg.norm(d2); s.DIR[f] = d2
            s.CURL[f] = np.cross(d2, [0, 1, 0])                     # + about this rolls the tip up and in (out -> up)
            u = (ft - h) / np.linalg.norm(ft - h); n = (k - h) - ((k - h) @ u) * u; s.BEND[f] = n / np.linalg.norm(n)   # the knee's rest side

    # ── limbs ──
    def foot(s, p, f, off=(0., 0., 0.), toe=0., curl=0.):
        """put leg f's foot at its rest place + off (model space), the foot rolled by `toe` (+ = the tip up), the curl rolled up by `curl`"""
        t = s.J[f'lg_{f}_2'] + np.asarray(off, float) + [0, s.D['plant'], 0]; a = s.CURL[f]   # plant: a hair up, so a bent leg's tube never dips under
        r = p.leg(f'lg_{f}_0', f'lg_{f}_1', f'lg_{f}_2', t, rax(a, toe), bend=s.BEND[f], maxstretch=1.3)
        p.R[f'lg_{f}_3'] = rax(a, curl * .6); p.R[f'lg_{f}_4'] = rax(a, curl); return r
    def carry(s, p, x, y, z, pitch=0., roll=0., twist=0.):
        """the tangle (body bone): moved by (x, y, z) and turned; the legs hang off it"""
        p.T['body'] = np.array([x, y, z]); p.R['body'] = rx(pitch) @ rz(roll) @ ry(twist)
    def look(s, p, u, k=1.):
        lk = .55 * (smooth(.12, .16, u) - smooth(.38, .42, u)) - .5 * (smooth(.55, .59, u) - smooth(.82, .86, u))
        p.R['head'] = ry(lk * .45 * k) @ rz(-.10 * lk * k)

    # ── gaits ──
    def step(s, ph, g):
        """(z, y, toe, curl, planted) of one foot at gait phase ph; planted runs z +reach -> -reach at the ground's own speed"""
        u = ph % 1; r, du = g['reach'], g['duty']
        if u < du: k = u / du; return r * (1 - 2 * k), 0., 0., 0., True
        u = (u - du) / (1 - du); m = -2 * r * (1 - du) / du * .3
        z = (2*u**3 - 3*u**2 + 1) * -r + (u**3 - 2*u**2 + u) * m + (3*u**2 - 2*u**3) * r + (u**3 - u**2) * m
        e = np.sin(np.pi * u); return z, g['lift'] * e ** 1.1, g['toe'] * e, g['curl'] * e, False
    def gait(s, name):
        g = s.D[name]; out, st, feet = [], [], []
        for i in range(g['n'] + 1):
            ph = (i % g['n']) / g['n']; c2 = np.cos(TAU * 2 * ph); s1 = np.sin(TAU * ph); p = Pose(s.SK)
            s.carry(p, g['sway'] * s1, g['dy'] - g['bob'] * c2, 0, g['pitch'] + .02 * c2, g['roll'] * s1, g['twist'] * np.cos(TAU * ph))
            p.R['head'] = rx(-g['pitch'] * .5)
            fz = {}
            for f in LEGS:
                z, y, toe, cu, pl = s.step(ph + g['phase'][f], g); st.append(s.foot(p, f, (0, y, z), toe, cu)); fz[f] = (z, y, pl)
            out.append(p); feet.append(fz)
        return out, max(st), feet

    def idle(s):
        g = s.D['idle']; n = g['n']; out = []
        for i in range(n + 1):
            u = (i % n) / n; s1 = np.sin(TAU * u); br = np.sin(TAU * u * 2); p = Pose(s.SK)
            # the tangle hangs and SWAYS between the four planted feet: a slow side-to-side swing with a roll into it, a breath
            s.carry(p, g['sway'] * s1, g['bob'] * br, .006 * np.sin(TAU * u + 1), .02 * br, -g['roll'] * s1, .05 * np.sin(TAU * u + .5))
            s.look(p, u)
            for k, f in enumerate(LEGS): s.foot(p, f, curl=g['curl'] * np.sin(TAU * u + k * 1.6))
            out.append(p)
        return out

    def solve(s, f, a, b):
        for _ in range(24):
            c = (a + b) / 2; a, b = (a, c) if f(c) > 0 else (c, b)
        return b
    def rest(s, kind, n=48):
        """sit = the tangle let down nearly to the ground between the legs, feet a little out; lie = down on the ground, legs sprawled out.
        The drop is SOLVED off masks['ball'] (its underside sitclear / lieclear off the ground), never guessed."""
        out_ = s.D['sitout' if kind == 'sit' else 'lieout']; clear = s.D['sitclear' if kind == 'sit' else 'lieclear']
        def P(drop, br=0., u=0.):
            p = Pose(s.SK); s.carry(p, 0, drop + .004 * br, 0, .02 * br, 0, 0); st = []
            for k, f in enumerate(LEGS): st.append(s.foot(p, f, s.DIR[f] * out_, curl=(.1 if kind == 'sit' else -.15) + .08 * np.sin(TAU * u + k * 1.6)))
            return p, max(st)
        drop = s.solve(lambda d: s.low(P(d)[0], s.M['ball']) - clear, -1.0, .2)
        out, st = [], []
        for i in range(n + 1):
            u = (i % n) / n; p, r = P(drop, np.sin(TAU * u * 2), u); st.append(r); s.look(p, u, .8 if kind == 'sit' else .4); out.append(p)
        return out, max(st), dict(drop=drop)

    def clips(s):
        H = s.D['H']; C, T, ST, FEET, SOLVED = {}, {}, {}, {}, {}
        for n in ('walk', 'run'):
            g = s.D[n]; T[n] = 2 * g['reach'] * H / g['duty'] / g['v']; C[n], ST[n], FEET[n] = s.gait(n)
        C['idle'] = s.idle(); T['idle'] = 4.8
        for k, t in (('sit', 5.), ('lie', 5.6)): C[k], ST[k], SOLVED[k] = s.rest(k); T[k] = t
        return C, T, ST, FEET, SOLVED
