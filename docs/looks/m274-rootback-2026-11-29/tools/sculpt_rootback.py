"""BETA M274 s2: ROOTBACK, the young cub (Forestry @100 Mana'mal, "a bear, moss on its back"), sculpted in code off the LOCKED
concept /root/athernyx/assets/manamals/locked/rootback.png (looked at, not traced, never uploaded). The Drifthorn recipe
(m274-drifthorn-2026-11-29/tools/sculpt_drifthorn.py on the Vulnyx v2 machinery), a new field: a chubby golden cub, big round
head, wide cheek ruff, short thick plantigrade legs, a fluffy brush curling up; the moss cap on the crown with three mushrooms
and a leaf sprig (the art), the moss running on down the nape and back (the canon line). glb: y 0..1 (1 = the tall mushroom's
cap), +z = its face, +x = its left, raw sRGB bytes in COLOR_0. No canon glow: the unlit `eyes` part is the eyes + the nose.
    python sculpt_rootback.py <out.glb> [tris]
"""
import sys, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../../vulnyx-2026-11-24/tools'))
import sculpt_v2 as S
from marching import surface
from sculpt_v2 import cone, ell, su, ss, V3, cut, glb, normals, decimate
TRIS = 7000

# ── landmarks (rig_rootback.py reads these) ──
L = dict(head=(0, .66, .19), chest=(0, .36, .10), pelvis=(0, .37, -.18),
         f=[(.095, .32, .11), (.100, .17, .13), (.100, .035, .15)],      # shoulder, elbow, paw
         h=[(.105, .33, -.20), (.110, .19, -.16), (.110, .035, -.19)])   # hip, knee, paw (plantigrade: the hock sits in the paw)
EAR = V3(.146, .800, .140)
MUSH = [((-.052, .815, .150), (-.062, .895, .150), .014, (-.062, .902, .150), (.034, .016, .034)),      # small, on its right... the art's left
        ((-.010, .825, .130), (-.016, .915, .128), .014, (-.016, .922, .128), (.031, .015, .031)),
        ((.032, .825, .120), (.050, .968, .108), .016, (.050, .976, .108), (.050, .022, .050))]       # the tall one, cap top at 1.0
SPRIG = [(.085, .815, .120), (.115, .875, .112), (.140, .935, .100)]
LEAVES = [((.112, .872, .112), (.150, .885, .112)), ((.128, .905, .106), (.098, .925, .110)), ((.140, .935, .100), (.172, .952, .098)), ((.136, .930, .100), (.122, .968, .100))]
rng = np.random.default_rng(2742)
LUMPS = [(rng.uniform(-.09, .09), rng.uniform(.0, 1.), rng.uniform(.012, .022)) for _ in range(26)]

def moss_d(P):
    """the moss cap: a lumpy pad on the crown, its fringe hanging over the brow, with tufts"""
    M = np.stack([np.abs(P[..., 0]), P[..., 1], P[..., 2]], -1)
    d = ell(P, (0, .790, .150), (.118, .050, .122))
    for x, t, r in LUMPS:
        z = .06 + .19 * (t - .5); y = .805 + .03 * np.cos((x / .118) * 1.5) - .02 * abs(t - .5)
        d = su(d, ell(P, (x, y, z), (r * 1.3, r * .8, r * 1.3)), .012)
    d = su(d, ell(M, (.095, .785, .215), (.030, .022, .024)), .015)                       # fringe tufts over the brow
    return d

def head(P):
    M = np.stack([np.abs(P[..., 0]), P[..., 1], P[..., 2]], -1)
    d = ell(M, (0, .660, .190), (.174, .152, .148))                                          # big round cranium
    d = su(d, ell(M, (.064, .595, .212), (.122, .102, .116)), .06)                           # full cheeks
    d = su(d, ell(M, (.135, .610, .170), (.050, .055, .050)), .05)                           # the cheek ruff, fluffed out to the side
    for a, b in (((.15, .63, .17), (.205, .615, .16)), ((.15, .59, .17), (.195, .565, .17)), ((.14, .66, .16), (.19, .67, .14))):
        d = su(d, cone(M, a, b, .028, .004), .02)                                            # ruff tufts
    d = su(d, ell(M, (0, .585, .315), (.058, .044, .050)), .04)                              # short muzzle
    d = su(d, ell(M, (0, .607, .358), (.022, .016, .014)), .008)                             # nose
    e = ell(M, EAR, (.052, .056, .026), S.rz(-.45)); d = su(d, e, .02)                       # small round ears
    d = ss(d, ell(M, EAR + V3(.004, .004, .018), (.036, .039, .017), S.rz(-.45)), .006)    # scooped (pink inside)
    d = su(d, moss_d(P), .02)
    for a, b, r, c, cr in MUSH: d = su(d, su(cone(P, a, b, r, r * .85), ell(P, c, cr), .008), .008)
    s = cone(P, SPRIG[0], SPRIG[1], .010, .009); s = su(s, cone(P, SPRIG[1], SPRIG[2], .009, .007), .005)
    for a, b in LEAVES: s = su(s, cone(P, a, b, .012, .005), .004)
    return su(d, s, .006)

def legs(P):
    M = np.stack([np.abs(P[..., 0]), P[..., 1], P[..., 2]], -1); f, h = L['f'], L['h']
    d = cone(M, f[0], f[1], .078, .064); d = su(d, cone(M, f[1], f[2], .064, .058), .03)
    d = su(d, ell(M, (.100, .042, .170), (.063, .042, .068)), .02)                           # round fore paw
    t = ell(M, (.105, .31, -.190), (.098, .130, .122))                                       # haunch
    t = su(t, cone(M, h[0], h[1], .082, .066), .04); t = su(t, cone(M, h[1], h[2], .066, .060), .03)
    t = su(t, ell(M, (.110, .042, -.172), (.065, .042, .076)), .02)                          # hind paw
    return d, t

def tail(P):
    d = cone(P, (0, .385, -.285), (0, .455, -.360), .048, .062)
    d = su(d, ell(P, (0, .505, -.372), (.058, .078, .058)), .03)
    for a, b in (((0, .53, -.37), (0, .615, -.345)), ((.025, .53, -.37), (.05, .59, -.35)), ((-.025, .53, -.37), (-.05, .59, -.35)), ((0, .52, -.40), (0, .56, -.43))):
        d = su(d, cone(P, a, b, .036, .004), .02)
    return d

def field(P):
    M = np.stack([np.abs(P[..., 0]), P[..., 1], P[..., 2]], -1)
    b = cone(P, (0, .350, .080), (0, .360, -.180), .166, .170)                               # round trunk
    b = su(b, ell(P, (0, .345, .100), (.158, .165, .142)), .05)                              # chest
    b = su(b, ell(P, (0, .355, -.180), (.168, .165, .142)), .05)                             # rump
    b = su(b, cone(P, (0, .42, .12), (0, .56, .17), .115, .105), .06)                        # short thick neck
    for a, bb, r in (((0, .40, .20), (0, .34, .245), .045), ((.04, .42, .19), (.05, .36, .235), .036)):
        b = su(b, cone(M, a, bb, r, .004), .02)                                              # chest fluff
    for z in (-.10, .0, -.20):
        b = su(b, ell(P, (0, .515 + .01 * (z == 0), z), (.08, .028, .06)), .03)               # moss saddle lumps on the back
    f, h = legs(P); b = su(b, f, .04); b = su(b, h, .045)
    b = su(b, tail(P), .03); return su(b, head(P), .03)

# ── colours: one scalar line per class (positive inside), cut crisp into the mesh ──
hx = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)])
GOLD, CREAM, PINK, MOSS, CAP, STEM, LEAF, PAD, DARK, BLUSH = [hx(s) for s in ('#d99a45', '#f3dfb4', '#c8726a', '#7fa83c', '#d98f3c', '#f0dcb4', '#6f9a3a', '#6b3f34', '#3a2622', '#f0a090')]
def classes(V):
    x, y, z = V.T; A = np.abs(x); out = []
    # cream: chest + belly + the muzzle
    chest = np.minimum.reduce([.075 - A + .5 * np.clip(.40 - y, 0, .15), z - .08, .52 - y, y - .14])
    belly = np.minimum.reduce([.25 - y, .07 - A * .7, z + .14, .14 - z])
    muzzle = np.minimum(.040 - np.sqrt((A * .9) ** 2 + ((y - .585) * 1.1) ** 2 + ((z - .325) * .6) ** 2), z - .28) + .012
    out += [np.maximum.reduce([chest, belly, muzzle])]
    # ear insides
    q = np.c_[A, y, z] - EAR
    out.append(np.minimum(.030 - np.hypot(q[:, 0] * .95, q[:, 1] * .9), q[:, 2] + .003))
    # moss: the crown pad + the nape and saddle down the back
    crown = np.minimum.reduce([y - .770, z - .035, .30 - z, .128 - A])
    back = np.minimum.reduce([y - .500 - .25 * np.clip(A - .04, 0, 1), .025 - z, z + .27, .575 - y])
    out.append(np.where(y < .845, np.maximum(crown, back), -1.))
    # mushroom caps, then stems (above the moss)
    cap = np.full(len(V), -1.)
    for a, b, r, c, cr in MUSH: cap = np.maximum(cap, 1 - np.sqrt((((V - c) / (np.array(cr) + .006)) ** 2).sum(1)))
    out.append(cap)
    stem = np.full(len(V), -1.)
    for a, b, r, c, cr in MUSH:
        ab = np.array(b) - np.array(a); t = np.clip(((V - a) @ ab) / (ab @ ab), 0, 1); stem = np.maximum(stem, r + .006 - np.linalg.norm(V - (np.array(a) + t[:, None] * ab), axis=1))
    out.append(np.where(y > .835, stem, -1.))
    # the leaf sprig
    out.append(np.minimum.reduce([y - .82, x - .075, .20 - A]))
    # paw pads (the soles) + the blush + the nose
    out.append(.016 - y)
    out.append(.026 - np.hypot(A - .110, (y - .600) * 1.2) - np.maximum(.22 - z, 0))
    out.append(.022 - np.sqrt(A ** 2 + ((y - .607) * 1.2) ** 2 + (z - .360) ** 2))
    return out
PAL = [CREAM, PINK, MOSS, CAP, STEM, LEAF, PAD, BLUSH, DARK]

def eyes():
    """big glossy amber eyes: a dark rim, the amber, a near-black pupil, two catchlights; then a dark nose button"""
    parts = []
    def zsurf(X, Y):
        z = np.full(len(X), .45)
        for _ in range(60): z -= np.clip(field(np.stack([X, Y, z], -1)), -.02, .02) * .8
        return z
    def patch(pts, col, dz, rings=3):
        pts = np.array(pts); c = pts.mean(0); n = len(pts); X = [c]
        for r in range(1, rings + 1): X += list(c + (pts - c) * r / rings)
        X = np.array(X); P = np.c_[X, zsurf(X[:, 0], X[:, 1])]
        e = 1e-3; g = np.stack([field(P + np.eye(3)[i] * e) - field(P - np.eye(3)[i] * e) for i in range(3)], -1); g /= np.linalg.norm(g, axis=1, keepdims=True); P = P + g * dz
        F = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)]
        for r in range(rings - 1):
            a, b = 1 + r * n, 1 + (r + 1) * n
            for i in range(n): j = (i + 1) % n; F += [(a + i, b + i, b + j), (a + i, b + j, a + j)]
        F = np.array(F); nn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
        if (nn * g[F[:, 0]]).sum() < 0: F = F[:, ::-1]
        parts.append((P, F, col))
    for s in (1, -1):
        c = V3(.074, .646)
        def disc(r, dx, dy, ry=1.1, n=18):
            t = np.linspace(0, 2 * np.pi, n, endpoint=False); p = np.c_[np.cos(t) * r, np.sin(t) * r * ry] + c + (dx, dy); p[:, 0] *= s; return p
        patch(disc(.043, 0, 0, 1.05, 22), (34, 20, 14), .003)                                      # dark rim
        patch(disc(.038, 0, 0), (232, 150, 38), .0045)                                             # amber
        patch(disc(.024, 0, .002), (16, 10, 8), .0058)                                             # pupil
        patch(disc(.010, -.010, .016, 1, 10), (255, 255, 250), .0072, 1)                          # catchlight
        patch(disc(.005, .011, -.013, 1, 8), (255, 236, 200), .0074, 1)
    V, F, C, o = [], [], [], 0
    for P, f, col in parts: V.append(P); F.append(f + o); C.append(np.tile((*np.round(255 * (np.array(col) / 255.) ** 2.2), 255), (len(P), 1))); o += len(P)
    def ball(c, r, col, nr=5, ns=10):
        gv, f = [], []
        for a in range(nr + 1):
            for b in range(ns): t, u = np.pi * a / nr, 2 * np.pi * b / ns; gv.append((c[0] + np.sin(t) * np.cos(u) * r * 1.3, c[1] + np.cos(t) * r, c[2] + np.sin(t) * np.sin(u) * r))
        for a in range(nr):
            for b in range(ns): p, q = a * ns + b, a * ns + (b + 1) % ns; f += ([] if a == 0 else [(p, q, p + ns)]) + ([] if a == nr - 1 else [(q, q + ns, p + ns)])
        return np.array(gv), np.array(f), np.tile((*np.round(255 * (np.array(col) / 255.) ** 2.2), 255), (len(gv), 1))
    for bv, bf, bc in [ball((0, .609, .366), .016, (52, 30, 28))]:
        nn = np.cross(bv[bf[:, 1]] - bv[bf[:, 0]], bv[bf[:, 2]] - bv[bf[:, 0]]); out = ((bv[bf].mean(1) - bv.mean(0)) * nn).sum(1) < 0; bf[out] = bf[out][:, ::-1]
        V.append(bv); F.append(bf + o); C.append(bc); o += len(bv)
    return np.vstack(V), np.vstack(F), np.vstack(C)

def finish(V, F, path, eye):
    V = V.copy(); V[:, 1] = np.maximum(V[:, 1], 0)
    lab = np.full(len(F), -1)
    for k in range(len(PAL)):
        V, F, lab, side = cut(V, F, lab, classes(V)[k]); lab = np.where(side, k, lab)
    ep = .004
    N = np.stack([field(V + np.eye(3)[i] * ep) - field(V - np.eye(3)[i] * ep) for i in range(3)], -1); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    cols = np.array([PAL[k] if k >= 0 else GOLD for k in lab]); key, inv = np.unique(np.c_[F.ravel(), np.repeat(cols, 3, 0)], axis=0, return_inverse=True)
    VV, NN, CC = V[key[:, 0]], N[key[:, 0]], np.c_[key[:, 1:], np.full(len(key), 255)]; FF = inv.reshape(-1, 3)
    g = (key[:, 1:] == GOLD).all(1); sh = np.clip(.5 + .5 * NN[:, 1], 0, 1)[:, None]                 # gold: warmer on top, deeper under
    CC[g, :3] = np.array([190, 122, 50]) * (1 - sh[g]) + np.array([236, 176, 90]) * sh[g]
    lg = g & (VV[:, 1] < .22); CC[lg, :3] = (CC[lg, :3] * .85 + np.array([150, 92, 50]) * .15)       # the legs a touch deeper, as the art
    m = (key[:, 1:] == MOSS).all(1); n = np.sin(VV[:, 0] * 90) * np.sin(VV[:, 2] * 80 + VV[:, 1] * 60)  # moss: a mottle of two greens
    CC[m, :3] = np.where((n[m] > .2)[:, None], np.array([104, 150, 52]), np.array([127, 168, 60]))
    eV, eF, eC = eye
    glb(path, dict(body=(VV, FF, CC, NN), eyes=(eV, eF, eC, normals(eV, eF)))); print('body tris', len(FF), 'verts', len(VV), 'eyes tris', len(eF))

if __name__ == '__main__':
    OUT = sys.argv[1]; TRIS = int(sys.argv[2]) if len(sys.argv) > 2 else TRIS
    import trimesh
    S.field = field
    lo, hi, h = V3(-.30, -.03, -.50), V3(.30, 1.01, .42), .0050
    V, F = surface(field, lo, hi, h); m = trimesh.Trimesh(V, F, process=False); print('raw', len(F), 'closed', m.is_watertight, 'parts', m.body_count)
    k = max(m.split(only_watertight=False), key=lambda c: len(c.faces)); V, F = k.vertices, k.faces
    t = decimate(V, F, TRIS); print('dec', len(t.faces), 'closed', t.is_watertight, 'parts', t.body_count, t.bounds.round(3).tolist())
    finish(np.array(t.vertices), np.array(t.faces), OUT, eyes())
