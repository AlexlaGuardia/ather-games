"""BETA M274 s1: DRIFTHORN, the young fawn (Forestry @15 Mana'mal), sculpted in code off the LOCKED concept
/root/athernyx/assets/manamals/locked/drifthorn.png (athernyx be3d47f; looked at, not traced, never uploaded).
The Vulnyx v2 machinery (vulnyx-2026-11-24/tools/sculpt_v2.py: smooth-union SDF -> marching tets -> closed decimation ->
crisp colour cuts -> glb with nodes `body` + `eyes`), a new field. glb: y 0..1 (1 = the antler tips), +z = her face, +x = her left,
raw sRGB bytes in COLOR_0. The antler-tip beads are in the UNLIT `eyes` part (the canon glow: "antler tips glow faintly").
    python sculpt_drifthorn.py <out.glb> [tris]
"""
import sys, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../../vulnyx-2026-11-24/tools'))
import sculpt_v2 as S
from marching import surface
from sculpt_v2 import cone, ell, su, ss, V3, cut, glb, normals, decimate
TRIS = 6000

# ── landmarks (rig_drifthorn.py reads these) ──
L = dict(head=(0, .70, .20), chest=(0, .43, .12), pelvis=(0, .44, -.17),
         f=[(.062, .40, .135), (.064, .17, .14), (.064, .022, .15)],                          # shoulder, knee (carpus), hoof
         h=[(.064, .42, -.17), (.074, .29, -.125), (.068, .16, -.215), (.066, .022, -.19)])   # hip, stifle, hock, hoof
EAR_A, EAR_T = V3(.080, .755, .195), V3(.265, .835, .165)
# antlers: twigs (a, b, ra, rb) on her left, mirrored; the bead sits on every tip
ANT = [((.040, .790, .195), (.072, .880, .185), .019, .014), ((.072, .880, .185), (.100, .985, .160), .014, .008),
       ((.072, .880, .185), (.150, .935, .175), .012, .007), ((.088, .935, .172), (.055, .985, .195), .010, .006),
       ((.115, .910, .180), (.140, .985, .165), .009, .006)]
TIPS = [(.100, .985, .160), (.150, .935, .175), (.055, .985, .195), (.140, .985, .165)]

def ear(P):
    """a big soft leaf held out to the side, its front face scooped (pink inside)"""
    ax = EAR_T - EAR_A; ln = np.linalg.norm(ax); u = ax / ln; q = P - EAR_A
    d = V3(0, .25, 1.); d -= (d @ u) * u; d /= np.linalg.norm(d); w = np.cross(u, d)        # d = the ear's face (front-up), w = across
    t = (q @ u) / ln; x, z = q @ w, q @ d; tc = np.clip(t, 0, 1)
    half = .068 * np.sin(np.pi * np.clip(tc * .92 + .08, 0, 1)) ** .75 + .006; dep = .020 + .006 * (1 - tc)
    k = np.sqrt((x / half) ** 2 + (z / dep) ** 2); body = (k - 1) * np.minimum(half, dep) * .9
    body = np.maximum(body, np.maximum(t - 1.0, -.15 - t) * ln)
    s = np.sqrt((x / np.maximum(half * .72, .004)) ** 2 + ((z - dep * 1.05) / np.maximum(dep * 1.0, .004)) ** 2)
    sc = np.maximum((s - 1) * dep, np.maximum(.14 - t, t - .90) * ln)
    return body, sc

def head(P):
    M = np.stack([np.abs(P[..., 0]), P[..., 1], P[..., 2]], -1)
    d = ell(M, (0, .705, .200), (.112, .105, .098))                                          # big round cranium
    d = su(d, ell(M, (0, .640, .232), (.098, .072, .086)), .06)                              # full cheeks
    d = su(d, cone(M, (0, .628, .282), (0, .598, .338), .052, .030), .05)                    # short muzzle
    d = su(d, ell(M, (0, .600, .352), (.020, .015, .014)), .008)                             # nose
    for a, b, r in (((0, .78, .205), (0, .865, .215), .030), ((.02, .78, .20), (.045, .85, .23), .022), ((-.02, .78, .20), (-.045, .85, .23), .022), ((0, .78, .215), (0, .835, .255), .022)):
        d = su(d, cone(P, a, b, r, .003), .02)                                               # the crown tuft
    e, sc = ear(M); d = su(d, e, .025); d = ss(d, sc, .008)
    for a, b, ra, rb in ANT: d = su(d, cone(M, a, b, ra, rb), .012)
    return d

def legs(P):
    M = np.stack([np.abs(P[..., 0]), P[..., 1], P[..., 2]], -1); f, h = L['f'], L['h']
    d = cone(M, f[0], f[1], .040, .024); d = su(d, cone(M, f[1], f[2], .024, .020), .02)
    d = su(d, ell(M, (.064, .030, .158), (.025, .030, .032)), .015)                          # hoof
    t = ell(M, (.064, .38, -.165), (.058, .085, .085), S.rx(-.2))                            # haunch
    t = su(t, cone(M, h[0], h[1], .050, .036), .04); t = su(t, cone(M, h[1], h[2], .032, .021), .025)
    t = su(t, cone(M, h[2], h[3], .021, .020), .015); t = su(t, ell(M, (.066, .030, -.182), (.025, .030, .032)), .015)
    return d, t

def tail(P):
    d = cone(P, (0, .475, -.235), (0, .515, -.285), .030, .028)
    for a, b in (((0, .5, -.27), (0, .56, -.315)), ((.02, .5, -.27), (.045, .545, -.31)), ((-.02, .5, -.27), (-.045, .545, -.31)), ((0, .49, -.27), (0, .50, -.33))):
        d = su(d, cone(P, a, b, .026, .003), .02)
    return d

def field(P):
    M = np.stack([np.abs(P[..., 0]), P[..., 1], P[..., 2]], -1)
    b = cone(P, (0, .435, .105), (0, .445, -.170), .088, .084)                               # small trunk
    b = su(b, ell(P, (0, .425, .120), (.074, .098, .082)), .05)                              # chest
    b = ss(b, ell(P, (0, .275, -.03), (.3, .055, .14)), .05)                                 # belly tucked up
    b = su(b, cone(P, (0, .47, .15), (0, .63, .195), .056, .047), .05)                       # neck
    for a, bb, r in (((0, .45, .19), (0, .40, .235), .04), ((.03, .47, .18), (.04, .42, .225), .032)):
        b = su(b, cone(M, a, bb, r, .004), .02)                                              # chest fluff
    f, h = legs(P); b = su(b, f, .035); b = su(b, h, .04)
    b = su(b, tail(P), .03); return su(b, head(P), .03)

# ── colours: one scalar line per class (positive inside), cut crisp into the mesh ──
hx = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)])
TAN, CREAM, WHITE, PINK, HOOF, ANTL, DARK, BLUSH = [hx(s) for s in ('#d8913e', '#f5e9d4', '#fbf6ec', '#eba6a1', '#26304a', '#6e4527', '#3a2a22', '#f0a99a')]
rng = np.random.default_rng(274)
SPOTS = []
for _ in range(400):                                    # white dots over the back and flanks (both sides mirrored by |x|)
    z, y = rng.uniform(-.20, .04), rng.uniform(.43, .53)
    if all(np.hypot(z - a, y - b) > .034 for _, b, a, _r in SPOTS): SPOTS.append((0, y, z, rng.uniform(.010, .016)))
    if len(SPOTS) > 26: break
def classes(V):
    x, y, z = V.T; A = np.abs(x); out = []
    # cream: throat + chest + belly + inner legs, the face mask round the eyes and muzzle
    chest = np.minimum.reduce([.060 - A + .4 * np.clip(.45 - y, 0, .1), z - .07, .60 - y, y - .34])
    belly = np.minimum.reduce([.36 - y + .3 * np.clip(.04 - A, -.2, 0) * 0, .055 - A * .6, z + .12, .12 - z])
    face = np.minimum.reduce([z - .24, .655 - y + .25 * np.clip(.07 - A, 0, .07), y - .55])
    mask = np.minimum(.032 - np.hypot((A - .072) * .9, (y - .652) * 1.05) , z - .20)
    out += [np.maximum.reduce([chest, belly, face, mask])]
    # white spots (on her back and flanks)
    s = np.full(len(V), -1.)
    for _, sy, sz, r in SPOTS: s = np.maximum(s, r - np.hypot(np.maximum(.04 - A, 0) * .0 + (y - sy), z - sz) - 2.5 * np.maximum(.045 - A, 0) * (y < .5))
    out.append(np.where(A > .02, s, -1.))
    # ear insides (pink) + a dark rim at the tip
    ax = EAR_T - EAR_A; ln = np.linalg.norm(ax); u = ax / ln; q = np.c_[A, y, z] - EAR_A; t = (q @ u) / ln
    dd = V3(0, .25, 1.); dd -= (dd @ u) * u; dd /= np.linalg.norm(dd); ww = np.cross(u, dd); half = .068 * np.sin(np.pi * np.clip(np.clip(t, 0, 1) * .92 + .08, 0, 1)) ** .75
    out.append(np.minimum.reduce([half * .70 - np.abs(q @ ww), (q @ dd) + .004, (t - .16) * ln, (.88 - t) * ln]))
    out.append(np.minimum((t - .90) * ln, .30 - y + 1))
    # blush on the cheeks
    out.append(.022 - np.hypot(A - .085, (y - .612) * 1.2) - np.maximum(.2 - z, 0))
    # hooves
    out.append(.052 - y)
    # antlers (above the crown, off the tuft)
    out.append(np.minimum(y - .80, A - .028))
    # nose
    out.append(.020 - np.sqrt(A ** 2 + ((y - .603) * 1.2) ** 2 + (z - .356) ** 2))
    return out
PAL = [CREAM, WHITE, PINK, DARK, BLUSH, HOOF, ANTL, BLUSH]

def eyes():
    """big glossy eyes on the face: a dark lid with a lash flick, near-black eye, a teal ring low, a white catchlight; then the
    antler beads (the glow) and a dark nose button"""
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
    th = np.linspace(0, 2 * np.pi, 22, endpoint=False)
    for s in (1, -1):
        c = V3(.064, .655)
        def disc(r, dx, dy, ry=1.1, n=18):
            t = np.linspace(0, 2 * np.pi, n, endpoint=False); p = np.c_[np.cos(t) * r, np.sin(t) * r * ry] + c + (dx, dy); p[:, 0] *= s; return p
        patch(disc(.046, 0, .002, 1.05, 22), (40, 26, 22), .003)                                   # lid line
        lash = np.array([(.022, .034), (.036, .036), (.044, .050), (.042, .024), (.030, .026)]) + c; lash[:, 0] *= s; patch(lash, (40, 26, 22), .0032, 2)
        patch(disc(.040, 0, 0), (52, 168, 178), .0045)                                             # teal iris
        patch(disc(.034, 0, .006), (16, 14, 18), .0058)                                            # the dark of the eye, teal showing low
        patch(disc(.011, -.012 * s * s, .018, 1, 10) * 1 + 0, (255, 255, 252), .0072, 1)          # catchlight
        patch(disc(.0055, .012, -.012, 1, 8), (240, 250, 255), .0074, 1)
    V, F, C, o = [], [], [], 0
    for P, f, col in parts: V.append(P); F.append(f + o); C.append(np.tile((*np.round(255 * (np.array(col) / 255.) ** 2.2), 255), (len(P), 1))); o += len(P)
    # antler beads: small icospheres-ish (UV spheres), pale cyan, on every tip (both sides)
    def ball(c, r, col, nr=5, ns=10):
        global_v, f = [], []
        for a in range(nr + 1):
            for b in range(ns): t, u = np.pi * a / nr, 2 * np.pi * b / ns; global_v.append((c[0] + np.sin(t) * np.cos(u) * r, c[1] + np.cos(t) * r, c[2] + np.sin(t) * np.sin(u) * r))
        for a in range(nr):
            for b in range(ns): p, q = a * ns + b, a * ns + (b + 1) % ns; f += ([] if a == 0 else [(p, q, p + ns)]) + ([] if a == nr - 1 else [(q, q + ns, p + ns)])
        return np.array(global_v), np.array(f), np.tile((*np.round(255 * (np.array(col) / 255.) ** 2.2), 255), (len(global_v), 1))
    beads = [ball((sx * x, y, z), .016, (150, 248, 255)) for x, y, z in TIPS for sx in (1, -1)] + [ball((0, .603, .362), .017, (52, 30, 30))]
    for bv, bf, bc in beads:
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
    cols = np.array([PAL[k] if k >= 0 else TAN for k in lab]); key, inv = np.unique(np.c_[F.ravel(), np.repeat(cols, 3, 0)], axis=0, return_inverse=True)
    VV, NN, CC = V[key[:, 0]], N[key[:, 0]], np.c_[key[:, 1:], np.full(len(key), 255)]; FF = inv.reshape(-1, 3)
    g = (key[:, 1:] == TAN).all(1); sh = np.clip(.5 + .5 * NN[:, 1], 0, 1)[:, None]                  # tan: warmer on top, deeper under
    CC[g, :3] = np.array([196, 120, 48]) * (1 - sh[g]) + np.array([232, 160, 74]) * sh[g]
    lg = g & (VV[:, 1] < .30); CC[lg, :3] = (CC[lg, :3] * .82 + np.array([120, 84, 60]) * .18)       # the legs a little browner, as the art
    eV, eF, eC = eye
    glb(path, dict(body=(VV, FF, CC, NN), eyes=(eV, eF, eC, normals(eV, eF)))); print('body tris', len(FF), 'verts', len(VV), 'eyes tris', len(eF))

if __name__ == '__main__':
    OUT = sys.argv[1]; TRIS = int(sys.argv[2]) if len(sys.argv) > 2 else TRIS
    import trimesh
    S.field = field
    lo, hi, h = V3(-.30, -.03, -.36), V3(.30, 1.01, .40), .0052
    V, F = surface(field, lo, hi, h); m = trimesh.Trimesh(V, F, process=False); print('raw', len(F), 'closed', m.is_watertight, 'parts', m.body_count)
    k = max(m.split(only_watertight=False), key=lambda c: len(c.faces)); V, F = k.vertices, k.faces
    t = decimate(V, F, TRIS); print('dec', len(t.faces), 'closed', t.is_watertight, 'parts', t.body_count, t.bounds.round(3).tolist())
    finish(np.array(t.vertices), np.array(t.faces), OUT, eyes())
