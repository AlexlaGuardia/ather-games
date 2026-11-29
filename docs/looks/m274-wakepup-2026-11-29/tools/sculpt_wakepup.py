"""BETA M274: WAKEPUP (Rinning @15 Mana'mal: "a small Mana'mal that took to the water, sleek and slate-blue... tows them through
the water"; CANON_GAPS 11-29: webbed forepaws, rudder tail, teal flank spots, tows by a rope in its teeth), sculpted in code off the
LOCKED concept /root/athernyx/assets/manamals/locked/wakepup.png (looked at, not traced, never uploaded). The Rootback recipe
(m274-rootback-2026-11-29/tools/sculpt_rootback.py on the Vulnyx v2 machinery), a new field: a long low otter body, a round head
raised on a thick neck, small round ears, big black eyes, a cream muzzle + throat + belly, short legs with wide webbed paws, a long
thick tail tapering to a flat feathered rudder; mint-teal spots over the back, flanks and tail. glb: y 0..1 (1 = the ear tops),
+z = its face, +x = its left, raw sRGB bytes in COLOR_0. No canon glow: the unlit `eyes` part is the eyes + the nose.
    python sculpt_wakepup.py <out.glb> [tris]
"""
import sys, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../../vulnyx-2026-11-24/tools'))
import sculpt_v2 as S
from marching import surface
from sculpt_v2 import cone, ell, su, ss, V3, cut, glb, normals, decimate
TRIS = 9000

# ── landmarks (rig_wakepup.py reads these) ──
L = dict(head=(0, .80, .72), chest=(0, .36, .40), pelvis=(0, .34, -.40),
         f=[(.135, .30, .46), (.145, .15, .50), (.150, .035, .56)],      # shoulder, elbow, paw
         h=[(.150, .30, -.42), (.165, .16, -.38), (.170, .035, -.46)])   # hip, knee, paw
TAIL = [(0, .36, -.62), (0, .33, -.90), (0, .31, -1.16), (0, .31, -1.40), (0, .34, -1.62)]
TAILR = [.165, .135, .100, .070, .035]
EAR = V3(.125, .925, .640)
rng = np.random.default_rng(19745)
SPOTS = []
for _ in range(85):                                   # mint spots: over the back + flanks + the tail (none on the belly / face)
    z = rng.uniform(-1.55, .55); a = rng.uniform(-1.2, 1.2)
    if z > .45 and abs(a) < .3: continue
    SPOTS.append((z, a, rng.uniform(.016, .034)))

def head(P):
    M = np.stack([np.abs(P[..., 0]), P[..., 1], P[..., 2]], -1)
    d = ell(M, (0, .800, .700), (.170, .140, .175))                                          # round cranium, a touch flat on top
    d = su(d, ell(M, (.055, .745, .785), (.110, .090, .110)), .05)                           # full cheeks
    d = su(d, ell(M, (0, .735, .885), (.085, .066, .085)), .04)                              # short blunt muzzle
    d = su(d, ell(M, (.034, .718, .925), (.040, .034, .036)), .02)                           # whisker pads
    d = su(d, ell(M, (0, .680, .835), (.060, .040, .060)), .03)                              # chin
    d = su(d, ell(M, (0, .770, .962), (.024, .016, .014)), .008)                             # nose
    e = ell(M, EAR, (.040, .040, .022), S.rz(-.55)); d = su(d, e, .02)                       # small round ears
    d = ss(d, ell(M, EAR + V3(.004, .002, .014), (.027, .027, .014), S.rz(-.55)), .006)    # scooped
    return d

def legs(P):
    M = np.stack([np.abs(P[..., 0]), P[..., 1], P[..., 2]], -1); f, h = L['f'], L['h']
    d = cone(M, f[0], f[1], .072, .055); d = su(d, cone(M, f[1], f[2], .055, .045), .03)
    d = su(d, ell(M, (.152, .030, .600), (.072, .028, .072)), .025)                          # wide webbed fore paw
    for k in (-1, 0, 1):
        d = su(d, cone(M, (.152, .03, .60), (.152 + k * .045, .022, .665 - abs(k) * .01), .020, .014), .02)   # toes
    t = ell(M, (.150, .32, -.42), (.115, .135, .150))                                         # haunch
    t = su(t, cone(M, h[0], h[1], .080, .060), .04); t = su(t, cone(M, h[1], h[2], .060, .048), .03)
    t = su(t, ell(M, (.172, .028, -.430), (.080, .028, .100)), .025)                         # bigger webbed hind paw
    for k in (-1, 0, 1):
        t = su(t, cone(M, (.172, .03, -.40), (.172 + k * .05, .022, -.335), .022, .015), .02)
    return d, t

def tail(P):
    q = P.copy(); q[..., 0] = q[..., 0] / 1.35                                               # flattened top-to-bottom: a rudder
    d = cone(q, TAIL[0], TAIL[1], TAILR[0], TAILR[1])
    for i in range(1, len(TAIL) - 1): d = su(d, cone(q, TAIL[i], TAIL[i + 1], TAILR[i], TAILR[i + 1]), .04)
    for a, b in (((0, .34, -1.56), (0, .40, -1.78)), ((.03, .335, -1.56), (.060, .37, -1.76)), ((-.03, .335, -1.56), (-.060, .37, -1.76)), ((0, .32, -1.54), (0, .33, -1.75))):
        d = su(d, cone(P, a, b, .028, .004), .02)                                            # the feathered tip
    return d

def field(P):
    M = np.stack([np.abs(P[..., 0]), P[..., 1], P[..., 2]], -1)
    b = cone(P, (0, .355, .380), (0, .345, -.420), .205, .220)                               # long sleek trunk
    b = su(b, ell(P, (0, .345, .380), (.195, .200, .210)), .06)                              # chest
    b = su(b, ell(P, (0, .350, -.420), (.225, .210, .240)), .06)                             # hips
    b = su(b, cone(P, (0, .40, .44), (0, .70, .64), .150, .135), .08)                        # thick neck, raised
    f, h = legs(P); b = su(b, f, .04); b = su(b, h, .05)
    b = su(b, tail(P), .05); return su(b, head(P), .04)

# ── colours: one scalar line per class (positive inside), cut crisp into the mesh ──
hx = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)])
SLATE, CREAM, EARIN, SPOT, PAD, DARK = [hx(s) for s in ('#4e6f7e', '#efe5cc', '#2f4651', '#b4f2da', '#3a5561', '#1c2226')]
def classes(V):
    x, y, z = V.T; A = np.abs(x); out = []
    # cream: the muzzle + chin + throat + chest, running thin along the belly
    face = np.minimum.reduce([.060 - np.sqrt((A * .8) ** 2 + ((y - .72) * 1.2) ** 2) + .4 * np.clip(z - .80, 0, .2), z - .76])
    throat = np.minimum.reduce([.090 - A + .4 * np.clip(.62 - y, -.1, .3), z - .30, .70 - y, y - .16, .90 - z])
    belly = np.minimum.reduce([.20 - y, .10 - A * .9, z + .60, .50 - z])
    out.append(np.maximum.reduce([face, throat, belly]))
    # ear insides
    q = np.c_[A, y, z] - EAR
    out.append(np.minimum(.022 - np.hypot(q[:, 0] * .95, q[:, 1] * .9), q[:, 2] + .003))
    # the mint spots: small discs on the upper body + tail (by the angle around the long axis)
    sp = np.full(len(V), -1.)
    for zz, a, r in SPOTS:
        cy = .35 if zz > -.6 else np.interp(-zz, [.6, 1.2, 1.7], [.36, .31, .33])
        rr = .215 if zz > -.6 else np.interp(-zz, [.6, .95, 1.6], [.18, .14, .05])
        c = V3(np.sin(a) * rr * (1.35 if zz < -.6 else 1), cy + np.cos(a) * rr, zz)
        sp = np.maximum(sp, r - np.linalg.norm(V - c, axis=1))
    out.append(np.where(y > .24, sp, -1.))
    # paws: a deeper slate on the paws + the webs
    out.append(.055 - y)
    # the nose
    out.append(.022 - np.sqrt(A ** 2 + ((y - .770) * 1.2) ** 2 + (z - .965) ** 2))
    return out
PAL = [CREAM, EARIN, SPOT, PAD, DARK]

def eyes():
    """big glossy black eyes (the art's): a near-black disc, a slate-dark rim, two catchlights; then a dark nose button"""
    parts = []
    def zsurf(X, Y):
        z = np.full(len(X), 1.15)
        for _ in range(80): z -= np.clip(field(np.stack([X, Y, z], -1)), -.02, .02) * .8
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
        c = V3(.078, .815)
        def disc(r, dx, dy, ry=1.1, n=18):
            t = np.linspace(0, 2 * np.pi, n, endpoint=False); p = np.c_[np.cos(t) * r, np.sin(t) * r * ry] + c + (dx, dy); p[:, 0] *= s; return p
        patch(disc(.040, 0, 0, 1.05, 22), (40, 56, 62), .003)                                      # slate-dark rim
        patch(disc(.034, 0, 0), (12, 12, 14), .0048)                                               # the big black eye
        patch(disc(.011, -.010, .013, 1, 10), (255, 255, 250), .0066, 1)                          # catchlight
        patch(disc(.005, .010, -.012, 1, 8), (220, 236, 240), .0068, 1)
    V, F, C, o = [], [], [], 0
    for P, f, col in parts: V.append(P); F.append(f + o); C.append(np.tile((*np.round(255 * (np.array(col) / 255.) ** 2.2), 255), (len(P), 1))); o += len(P)
    def ball(c, r, col, nr=5, ns=10):
        gv, f = [], []
        for a in range(nr + 1):
            for b in range(ns): t, u = np.pi * a / nr, 2 * np.pi * b / ns; gv.append((c[0] + np.sin(t) * np.cos(u) * r * 1.4, c[1] + np.cos(t) * r, c[2] + np.sin(t) * np.sin(u) * r))
        for a in range(nr):
            for b in range(ns): p, q = a * ns + b, a * ns + (b + 1) % ns; f += ([] if a == 0 else [(p, q, p + ns)]) + ([] if a == nr - 1 else [(q, q + ns, p + ns)])
        return np.array(gv), np.array(f), np.tile((*np.round(255 * (np.array(col) / 255.) ** 2.2), 255), (len(gv), 1))
    for bv, bf, bc in [ball((0, .772, .968), .017, (28, 30, 34))]:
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
    cols = np.array([PAL[k] if k >= 0 else SLATE for k in lab]); key, inv = np.unique(np.c_[F.ravel(), np.repeat(cols, 3, 0)], axis=0, return_inverse=True)
    VV, NN, CC = V[key[:, 0]], N[key[:, 0]], np.c_[key[:, 1:], np.full(len(key), 255)]; FF = inv.reshape(-1, 3)
    g = (key[:, 1:] == SLATE).all(1); sh = np.clip(.5 + .5 * NN[:, 1], 0, 1)[:, None]               # slate: lighter on top, deeper under
    CC[g, :3] = np.array([46, 80, 102]) * (1 - sh[g]) + np.array([84, 128, 154]) * sh[g]
    eV, eF, eC = eye
    glb(path, dict(body=(VV, FF, CC, NN), eyes=(eV, eF, eC, normals(eV, eF)))); print('body tris', len(FF), 'verts', len(VV), 'eyes tris', len(eF))

if __name__ == '__main__':
    OUT = sys.argv[1]; TRIS = int(sys.argv[2]) if len(sys.argv) > 2 else TRIS
    import trimesh
    S.field = field
    lo, hi, h = V3(-.36, -.03, -1.84), V3(.36, 1.03, 1.03), .0085
    V, F = surface(field, lo, hi, h); m = trimesh.Trimesh(V, F, process=False); print('raw', len(F), 'closed', m.is_watertight, 'parts', m.body_count)
    k = max(m.split(only_watertight=False), key=lambda c: len(c.faces)); V, F = k.vertices, k.faces
    t = decimate(V, F, TRIS); print('dec', len(t.faces), 'closed', t.is_watertight, 'parts', t.body_count, t.bounds.round(3).tolist())
    finish(np.array(t.vertices), np.array(t.faces), OUT, eyes())
