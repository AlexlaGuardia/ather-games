"""BETA M131 Rootwalkers: MODEL CONCEPTS (look sheet only, no game wiring). Canon: athernyx CANON_GAPS 'The unknowns' (RULED a357565,
name 463f21c): walking GROUND, gardens nobody kept, come walking. Bodies of earth, roots and broken garden stone, some carrying a
piece of the garden they were. NEVER people, folk or spirits; never a face; 'zombie' / 'golem' are design words only, so no
head-on-shoulders, no arms-at-shoulders: every silhouette here is ground first (a mound, a cairn, an upturned root ball).
Five bodies, all static (the rig is the wiring slice's):
  mound   A  a heaped mound of loam on six arched root legs, dead turf on top, a fence post driven in its back, a root arm curled in front
  cairn   B  broken flagstones stacked off-true, a cracked birdbath bowl, a sundial shard on top, all held by roots that are its legs
  tangle  C  an upturned root ball: a clod of soil, roots everywhere (legs below, a crown above), carrying its cracked planter
  vine       VINE variant in C's style: a smaller root ball trailing long leafy vines (the link), a trellis piece caught in it
  roller     ROLLER variant: a curled bramble ball, thorns, earth clods, pale seed pods (it bursts; the seeds scatter)
Built the house way: one distance field per body (smooth unions of tapered roots, lumps, slabs), meshed once (marching cubes),
decimated to the horde budget, vertex colour per part. Colours are DISPLAY hex stored linear (glb COLOR_0 is read linear).
Units metres, +y up, +z its front, feet on y = 0. The keeper stand-in is 1.75 m (champion-body.test KEEPER).
    tools/coord.sh memgate 1200 900 'sculpt m131' && uv run --no-project --with numpy,scipy,scikit-image,trimesh,fast_simplification \\
        python tools/art/m131/sculpt.py <name|all> <out_dir>"""
import sys, os, json
import numpy as np

H = 0.018                                   # grid step (m)
BUDGET = dict(mound=5000, cairn=5000, tangle=5000, vine=5000, roller=4000, keeper=1500)
PAL = dict(                                 # display hex
    loam='#6a523e', loam2='#7e6650', root='#54423a', root2='#76604e', stone='#9c958a', stone2='#7e786f', moss='#6f7a48',
    turf='#8f8460', wood='#7a6f62', clay='#a8745a', leaf='#68744a', thorn='#3e342c', seed='#d8d0b8', keeper='#7fa6c8', skin='#e4c6a8')
CLS = list(PAL.keys())
def C(n): return CLS.index(n)
def lin(hexs): c = np.array([int(hexs[i:i + 2], 16) for i in (1, 3, 5)], float); return np.round(255 * (c / 255.) ** 2.2)

def rot(yaw=0., pitch=0., roll=0.):
    cy, sy, cp, sp, cr, sr = np.cos(yaw), np.sin(yaw), np.cos(pitch), np.sin(pitch), np.cos(roll), np.sin(roll)
    Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]); Rx = np.array([[1, 0, 0], [0, cp, -sp], [0, sp, cp]]); Rz = np.array([[cr, -sr, 0], [sr, cr, 0], [0, 0, 1]])
    return Ry @ Rx @ Rz

class Field:
    """a distance field on a grid; each primitive is evaluated only inside its own box (+ margin)"""
    def __init__(s, lo, hi, seed):
        s.lo = np.array(lo, float); n = np.ceil((np.array(hi, float) - s.lo) / H).astype(int) + 1
        s.d = np.full(n, 9., np.float32); s.c = np.full(n, -1, np.int16); s.rng = np.random.default_rng(seed)
        s.ph = s.rng.uniform(0, 6.3, (6,)); s.kv = s.rng.normal(0, 1, (6, 3)) * 9
    def noise(s, P, amp):
        return amp * sum(np.sin(P @ s.kv[i] + s.ph[i]) for i in range(6)) / 3.
    def sub(s, lo, hi):
        i0 = np.clip(np.floor((np.array(lo) - s.lo) / H).astype(int), 0, None); i1 = np.minimum(np.ceil((np.array(hi) - s.lo) / H).astype(int) + 1, s.d.shape)
        if np.any(i1 <= i0): return None, None
        ax = [s.lo[k] + H * np.arange(i0[k], i1[k]) for k in range(3)]
        P = np.stack(np.meshgrid(*ax, indexing='ij'), -1); return (slice(i0[0], i1[0]), slice(i0[1], i1[1]), slice(i0[2], i1[2])), P
    def add(s, f, lo, hi, cls, k=0.04, mode='smooth'):
        m = k + 0.03; sl, P = s.sub(np.array(lo) - m, np.array(hi) + m)
        if sl is None: return
        p = f(P).astype(np.float32); d = s.d[sl]
        if mode == 'cut': s.d[sl] = np.maximum(d, -p); return
        take = p < d
        if mode == 'smooth' and k > 0:
            h = np.clip(0.5 + 0.5 * (d - p) / k, 0, 1); nd = d * (1 - h) + p * h - k * h * (1 - h)
        else: nd = np.minimum(d, p)
        s.d[sl] = nd; cc = s.c[sl]; cc[take] = cls; s.c[sl] = cc

# ---- primitives (P: (..., 3)) ----
def capsule(a, b, ra, rb):
    a, b = np.asarray(a, float), np.asarray(b, float); ab = b - a; L2 = max(ab @ ab, 1e-9)
    def f(P):
        t = np.clip(((P - a) @ ab) / L2, 0, 1); return np.linalg.norm(P - (a + t[..., None] * ab), axis=-1) - (ra + (rb - ra) * t)
    lo = np.minimum(a, b) - max(ra, rb); hi = np.maximum(a, b) + max(ra, rb); return f, lo, hi
def ellip(c, r, R=None):
    c, r = np.asarray(c, float), np.asarray(r, float); Ri = np.eye(3) if R is None else R
    def f(P):
        Q = (P - c) @ Ri; k0 = np.linalg.norm(Q / r, axis=-1); k1 = np.linalg.norm(Q / (r * r), axis=-1); return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
    e = r.max(); return f, c - e, c + e
def rbox(c, half, R=None, rr=0.02):
    c, half = np.asarray(c, float), np.asarray(half, float); Ri = np.eye(3) if R is None else R
    def f(P):
        q = np.abs((P - c) @ Ri) - (half - rr); return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - rr
    e = np.linalg.norm(half); return f, c - e, c + e
def plane_cut(c, n):
    """the half-space in front of plane (c, n): use with mode='cut' to break a slab"""
    c, n = np.asarray(c, float), np.asarray(n, float) / np.linalg.norm(n); return lambda P: -((P - c) @ n)   # the SDF of the removed side

def root_path(rng, pts, r0, r1, wob=0.04, n=10):
    """a wobbly tapered root through control points: a list of capsules"""
    pts = np.asarray(pts, float); t = np.linspace(0, len(pts) - 1, n + 1)
    Q = np.stack([np.interp(t, np.arange(len(pts)), pts[:, i]) for i in range(3)], -1)
    Q[1:-1] += rng.normal(0, wob, (len(Q) - 2, 3)); out = []
    for i in range(n): out.append(capsule(Q[i], Q[i + 1], r0 + (r1 - r0) * i / n, r0 + (r1 - r0) * (i + 1) / n))
    return out, Q
def add_root(F, pts, r0, r1, cls='root', k=0.03, wob=0.04, n=10):
    caps, Q = root_path(F.rng, pts, r0, r1, wob, n)
    for f, lo, hi in caps: F.add(f, lo, hi, C(cls), k)
    return Q

def lumpy(F, c, r, amp, cls, k=0.06, R=None):
    f, lo, hi = ellip(c, r, R); F.add(lambda P: f(P) + F.noise(P, amp), lo - amp, hi + amp, C(cls), k)

def turf(F, c, n, spread, h, rng):
    for _ in range(n):
        a = rng.uniform(0, 6.28); rr = rng.uniform(0, spread); b = np.array(c) + [np.cos(a) * rr, 0, np.sin(a) * rr]
        tip = b + [rng.normal(0, .05), h * rng.uniform(.6, 1.1), rng.normal(0, .05)]; f, lo, hi = capsule(b, tip, .028, .012); F.add(f, lo, hi, C('turf'), .01)

def legs_ring(F, n, y0, r0, r1, rr, phase=0., front_gap=0.):
    """n arched root legs from under a body: out, up a little, down to the ground"""
    rng = F.rng
    for i in range(n):
        a = phase + 2 * np.pi * i / n
        if front_gap and abs(np.cos(a - np.pi / 2)) < 0: continue
        d = np.array([np.sin(a), 0, np.cos(a)]); s = np.array([0, y0, 0]) + d * r0
        m = s + d * (r1 - r0) * .55 + [0, .18, 0]; e = d * r1 + [0, .03, 0]
        add_root(F, [s, m, e], rr, rr * .42, wob=.025)
        for _ in range(2):                                                                                     # rootlets at the foot
            side = np.cross(d, [0, 1, 0]) * rng.uniform(-1, 1); add_root(F, [e + [0, .05, 0], e + d * .14 + side * .12 + [0, -.02, 0]], rr * .35, rr * .15, wob=.01, n=3)

# ---- the five ----
def mound():
    F = Field((-1.25, -.05, -1.25), (1.25, 2.05, 1.3), 131)
    lumpy(F, (0, .86, 0), (.86, .52, .78), .06, 'loam', .1)                                                     # the heap
    for c, r in (((.32, 1.24, -.12), (.34, .22, .30)), ((-.28, 1.18, .18), (.30, .20, .28)), ((.05, 1.30, .30), (.24, .16, .2)), ((-.1, 1.28, -.38), (.3, .2, .24))):
        lumpy(F, c, r, .04, 'loam2', .1)                                                                     # turned clods on top
    for c in ((.5, .80, .42), (-.62, .86, -.2), (.2, .66, -.62)):                                               # stones half-sunk in it
        f, lo, hi = ellip(c, (.15, .1, .13), rot(F.rng.uniform(0, 3))); F.add(f, lo, hi, C('stone'), .02)
    lumpy(F, (-.2, 1.27, .05), (.36, .08, .32), .02, 'moss', .05)                                               # a mat of moss
    legs_ring(F, 6, .55, .5, 1.0, .13, phase=.5)
    add_root(F, [(.1, .8, .66), (.25, .6, .98), (.18, .32, 1.14), (0, .24, 1.0), (-.04, .36, .92)], .085, .03, wob=.02, n=14)  # the snatch arm, curled
    f, lo, hi = rbox((-.25, 1.5, -.42), (.06, .55, .06), rot(.3, -.35, .2), .01); F.add(f, lo, hi, C('wood'), 0, 'hard')        # the fence post driven in
    turf(F, (.2, 1.30, .0), 18, .35, .16, F.rng); turf(F, (-.3, 1.24, .3), 10, .2, .14, F.rng)
    return F
def cairn():
    F = Field((-1.1, -.05, -1.1), (1.1, 2.35, 1.15), 232); rng = F.rng
    for i, (x, z) in enumerate(((.42, .40), (-.48, .34), (.44, -.42), (-.40, -.46))):                          # four thick root legs
        add_root(F, [(x * .4, .95, z * .4), (x * .95, .7, z * .95), (x * 1.25, .35, z * 1.2), (x * 1.3, .03, z * 1.3)], .12, .06, wob=.03)
    lumpy(F, (0, .95, 0), (.42, .24, .38), .04, 'loam', .08)                                                    # packed earth under the stack
    slabs = [((0, 1.18, 0), (.52, .07, .42), rot(.2, .06, -.05)), ((.08, 1.38, -.03), (.46, .065, .38), rot(-.35, -.08, .1)),
             ((-.05, 1.6, .05), (.40, .06, .34), rot(.6, .12, -.06)), ((.04, 1.80, -.02), (.30, .055, .26), rot(-.2, -.1, .14))]
    for c, h, R in slabs:
        f, lo, hi = rbox(c, h, R, .025); n = rng.normal(0, 1, 3); n[1] = 0; n /= np.linalg.norm(n); g = plane_cut(np.array(c) + n * h[0] * .7, n)
        F.add(lambda P, f=f, g=g: np.maximum(f(P) + F.noise(P, .01), -g(P)), lo, hi, C('stone'), 0, 'hard')   # a slab, one corner broken off
        lumpy(F, np.array(c) + [0, -h[1] - .02, 0], (h[0] * .8, .05, h[2] * .8), .02, 'loam2', .03)               # earth in the joints
    f, lo, hi = ellip((0, 2.0, 0), (.34, .16, .34)); F.add(f, lo, hi, C('stone2'), .02)                           # the birdbath bowl
    f, lo, hi = ellip((0, 2.08, 0), (.29, .12, .29)); F.add(f, lo, hi, 0, 0, 'cut')
    F.add(plane_cut((.12, 2.0, 0), (1, .2, .4)), (-.4, 1.97, -.4), (.4, 2.2, .4), 0, 0, 'cut')                    # its broken lip
    f, lo, hi = rbox((-.08, 2.08, -.02), (.18, .025, .14), rot(.4, .25, .1), .01); F.add(f, lo, hi, C('stone'), 0, 'hard')  # the sundial shard
    f, lo, hi = rbox((-.06, 2.17, -.02), (.012, .09, .08), rot(.4, .25, .1), .004); F.add(f, lo, hi, C('wood'), 0, 'hard')   # its gnomon
    for k in range(7):                                                                                          # roots wrapping the stack
        a = rng.uniform(0, 6.28); pts = [(np.sin(a + t) * (.46 - t * .05), .9 + t * .42, np.cos(a + t) * (.40 - t * .05)) for t in np.linspace(0, 2.2, 6)]
        add_root(F, pts, .045, .02, wob=.015, n=12)
    add_root(F, [(.2, 1.4, .3), (.4, 1.15, .55), (.45, .8, .7), (.38, .55, .72)], .075, .035, wob=.02)          # the hanging slam root
    for c in ((.3, 1.48, .25), (-.32, 1.7, -.1)): lumpy(F, c, (.14, .05, .1), .02, 'moss', .03)
    return F
def tangle(F=None, scale=1., carry=True, seed=343):
    F = F or Field((-1.3, -.05, -1.3), (1.3, 2.5, 1.35), seed); rng = F.rng; s = scale
    core = np.array([0, 1.25 * s, 0]); lumpy(F, core, (.46 * s, .40 * s, .42 * s), .05 * s, 'loam', .1)
    lumpy(F, core + [.1 * s, -.25 * s, .05 * s], (.3 * s, .22 * s, .3 * s), .04 * s, 'loam2', .1)
    for i in range(9):                                                                                          # roots down to the ground: its legs
        a = 2 * np.pi * i / 9 + rng.uniform(-.2, .2); d = np.array([np.sin(a), 0, np.cos(a)]); R = rng.uniform(.75, 1.15) * s
        add_root(F, [core + d * .3 * s + [0, -.2 * s, 0], core + d * .62 * R + [0, -.45 * s, 0], d * R + [0, .25 * s, 0], d * R * 1.12 + [0, .02, 0]],
                 .09 * s, .03 * s, wob=.04 * s)
    for i in range(7):                                                                                          # the crown: roots up and out, torn
        a = 2 * np.pi * i / 7 + .3; d = np.array([np.sin(a), 0, np.cos(a)])
        add_root(F, [core + d * .25 * s + [0, .25 * s, 0], core + d * .55 * s + [0, .55 * s, 0], core + d * rng.uniform(.7, .95) * s + [0, rng.uniform(.75, 1.0) * s, 0]],
                 .055 * s, .024, wob=.05 * s, n=8)
    for x in (.22, -.22):                                                                                       # two heavy roots forward: the slam
        add_root(F, [core + [x * s, -.05 * s, .3 * s], core + [x * 1.4 * s, -.2 * s, .7 * s], [x * 1.3 * s, .35 * s, 1.0 * s], [x * 1.1 * s, .05, 1.08 * s]], .1 * s, .045 * s, wob=.03 * s)
    for _ in range(6):                                                                                          # clods stuck in it
        p = core + rng.normal(0, .35 * s, 3); p[1] = max(p[1], .5 * s); lumpy(F, p, (.09 * s, .07 * s, .08 * s), .015, 'loam2', .03)
    if carry:                                                                                                   # its cracked planter, carried in the crown
        pc = core + [-.1 * s, .55 * s, -.05 * s]; R = rot(.3, .12, -.1)
        f, lo, hi = capsule(pc, pc + R @ [0, .38 * s, 0], .2 * s, .27 * s); F.add(f, lo, hi, C('clay'), .01)
        f, lo, hi = capsule(pc + R @ [0, .1 * s, 0], pc + R @ [0, .5 * s, 0], .16 * s, .23 * s); F.add(f, lo, hi, 0, 0, 'cut')
        g = plane_cut(pc + R @ [.12 * s, .3 * s, 0], R @ [1, .5, .3]); bf, _, _ = ellip(pc + R @ [0, .22 * s, 0], (.32 * s, .3 * s, .32 * s))
        F.add(lambda P: np.maximum(g(P), bf(P)), pc - .5 * s, pc + .6 * s, 0, 0, 'cut')    # a broken side
        lumpy(F, pc + R @ [0, .3 * s, 0], (.2 * s, .06 * s, .2 * s), .01, 'loam', .02)
        add_root(F, [pc + R @ [0, .3 * s, 0], pc + R @ [.05, .7 * s, .02], pc + R @ [.18, .95 * s, -.05]], .032 * s, .022, 'wood', .01, .03, 6)  # its dead shrub
        add_root(F, [pc + R @ [0, .5 * s, 0], pc + R @ [-.15, .8 * s, .1]], .025 * s, .02, 'wood', .01, .02, 4)
    return F
def vine():
    F = Field((-2.2, -.05, -2.2), (2.2, 2.2, 2.2), 454); rng = F.rng
    tangle(F, .82, carry=False, seed=454); core = np.array([0, 1.25 * .82, 0])
    for i, a in enumerate((.4, 2.2, 3.9, 5.3)):                                                                 # long leafy vines: the link
        d = np.array([np.sin(a), 0, np.cos(a)]); side = np.cross(d, [0, 1, 0])
        pts = [core + d * .3 + [0, .1, 0]] + [core + d * (.3 + .38 * k) + side * .18 * np.sin(k * 1.7) + [0, .1 - .1 * k + .12 * np.sin(k * 1.3), 0] for k in range(1, 6)]
        Q = add_root(F, pts, .065, .026, 'root2', .02, .02, 16)
        for j in range(2, len(Q) - 1, 2):                                                                       # leaves along it
            n = rng.normal(0, 1, 3); n /= np.linalg.norm(n); c = Q[j] + n * .06
            f, lo, hi = ellip(c, (.13, .022, .07), rot(rng.uniform(0, 6.3), rng.uniform(-.6, .6), rng.uniform(-.6, .6))); F.add(f, lo, hi, C('leaf'), .01)
    lumpy(F, core + [0, .32, 0], (.3, .1, .28), .03, 'leaf', .06)                                               # a leafy cap
    R = rot(.5, .0, .35); o = core + [.18, .35, -.2]                                                            # a trellis piece caught in it
    for u in (-.22, 0, .22):
        f, lo, hi = rbox(o + R @ [u, 0, 0], (.018, .38, .012), R, .004); F.add(f, lo, hi, C('wood'), 0, 'hard')
    for v in (-.25, 0, .25):
        f, lo, hi = rbox(o + R @ [0, v, -.02], (.3, .016, .01), R, .004); F.add(f, lo, hi, C('wood'), 0, 'hard')
    return F
def roller():
    F = Field((-.8, -.05, -.8), (.8, 1.45, .8), 565); rng = F.rng; c = np.array([0, .62, 0])
    lumpy(F, c, (.44, .42, .44), .06, 'loam', .05)
    for k in range(30):                                                                                         # brambles wound round it
        ax = rng.normal(0, 1, 3); ax /= np.linalg.norm(ax); u = np.cross(ax, rng.normal(0, 1, 3)); u /= np.linalg.norm(u); w = np.cross(ax, u)
        t0 = rng.uniform(0, 6.3); r = rng.uniform(.5, .6)
        pts = [c + (u * np.cos(t0 + t) + w * np.sin(t0 + t)) * r for t in np.linspace(0, rng.uniform(2.2, 3.4), 7)]
        Q = add_root(F, pts, .05, .03, 'root' if k % 3 else 'root2', .02, .02, 14)
        for j in range(1, len(Q) - 1, 3):                                                                       # thorns
            n = (Q[j] - c) / np.linalg.norm(Q[j] - c); f, lo, hi = capsule(Q[j], Q[j] + n * .1 + rng.normal(0, .02, 3), .022, .004); F.add(f, lo, hi, C('thorn'), .005)
    for _ in range(9):                                                                                          # pale seed pods in the weave
        n = rng.normal(0, 1, 3); n /= np.linalg.norm(n); f, lo, hi = ellip(c + n * .55, (.06, .06, .08), rot(rng.uniform(0, 6))); F.add(f, lo, hi, C('seed'), .01)
    for _ in range(4):
        n = rng.normal(0, 1, 3); n /= np.linalg.norm(n); lumpy(F, c + n * .5, (.1, .08, .1), .015, 'loam2', .03)
    return F
def keeper():
    """a plain stand-in at keeper height (1.75 m), only for scale"""
    F = Field((-.5, -.05, -.35), (.5, 1.85, .35), 1)
    for x in (.1, -.1): f, lo, hi = capsule((x, .06, 0), (x, .82, 0), .075, .085); F.add(f, lo, hi, C('keeper'), .03)
    f, lo, hi = capsule((0, .92, 0), (0, 1.36, 0), .19, .2); F.add(f, lo, hi, C('keeper'), .06)
    for x in (.27, -.27): f, lo, hi = capsule((x, 1.38, 0), (x * 1.15, .86, .02), .06, .05); F.add(f, lo, hi, C('keeper'), .04)
    f, lo, hi = ellip((0, 1.6, .01), (.14, .15, .14)); F.add(f, lo, hi, C('skin'), .03)
    return F
BODIES = dict(mound=mound, cairn=cairn, tangle=tangle, vine=vine, roller=roller, keeper=keeper)

def mesh(F, target, grey=0.22):
    from skimage.measure import marching_cubes
    import fast_simplification as fs
    d = F.d.copy(); d[0], d[-1], d[:, 0], d[:, -1], d[:, :, 0], d[:, :, -1] = 1, 1, 1, 1, 1, 1
    V, Fa, _, _ = marching_cubes(d, 0, spacing=(H, H, H)); V = V + F.lo; Fa = Fa[:, ::-1]
    if len(Fa) > target: V, Fa = fs.simplify(V.astype(np.float32), Fa.astype(np.int32), target_reduction=1 - target / len(Fa))
    V = np.asarray(V, float); idx = np.clip(np.round((V - F.lo) / H).astype(int), 0, np.array(F.c.shape) - 1)
    cl = F.c[idx[:, 0], idx[:, 1], idx[:, 2]]
    if (cl < 0).any():                                                                                          # a vertex off every part: nearest classed node
        from scipy.ndimage import distance_transform_edt
        _, ind = distance_transform_edt(F.c < 0, return_indices=True); j = idx[cl < 0]; cl[cl < 0] = F.c[ind[0][tuple(j.T)], ind[1][tuple(j.T)], ind[2][tuple(j.T)]]
    disp = np.array([[int(PAL[n][i:i + 2], 16) for i in (1, 3, 5)] for n in CLS], float)[cl]
    n = F.noise(V, 1.0); disp *= (1 + .10 * n)[:, None]                                                         # mottle
    if grey:                                                                                                    # the greying: patches gone to grey
        g = np.clip(F.noise(V * .7 + 3.1, 1.0) * 1.4 - .1, 0, 1)[:, None] * grey * (cl[:, None] != C('keeper')) * (cl[:, None] != C('skin'))
        disp = disp * (1 - g) + disp.mean(1, keepdims=True) * g
    col = np.round(255 * (np.clip(disp, 0, 255) / 255.) ** 2.2)
    return V, np.asarray(Fa), np.hstack([col, np.full((len(col), 1), 255)]).astype(np.uint8)

if __name__ == '__main__':
    import trimesh
    which, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True); stats = {}
    for name in (BODIES if which == 'all' else which.split(',')):
        F = BODIES[name](); V, Fa, Cc = mesh(F, BUDGET[name], grey=0 if name == 'keeper' else .4)
        m = trimesh.Trimesh(V, Fa, vertex_colors=Cc, process=False); m.export(os.path.join(out, f'{name}.glb'))
        stats[name] = dict(tris=int(len(Fa)), verts=int(len(V)), height=round(float(V[:, 1].max()), 3), width=round(float(np.ptp(V[:, 0])), 3), depth=round(float(np.ptp(V[:, 2])), 3))
        print(name, stats[name], flush=True)
    p = os.path.join(out, 'stats.json'); old = json.load(open(p)) if os.path.exists(p) else {}; old.update(stats)
    txt = json.dumps(old, indent=1); open(p, 'w').write(txt)
