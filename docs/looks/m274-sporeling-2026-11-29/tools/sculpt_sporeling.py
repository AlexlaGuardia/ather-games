"""BETA M274: SPOREling (Alchemy @15 Mana'mal: canon "mushroom-bodied, mobile, follows people", "Tiny, no analog"; it settles by the
alchemy table and dances on a craft), sculpted in code off the LOCKED concept /root/athernyx/assets/manamals/locked/sporeling.png
(looked at, not traced, never uploaded). The Wakepup recipe on the Vulnyx v2 machinery, a new field: a broad domed cap (red-orange at
the crown fading to yellow and cream at the rim, white spots), pale gills under it, a wide soft face block tucked under the cap with
big black eyes set wide, pink blush and a tiny mouth, a stalk body that swells at the base, two little round feet peeking out in front.
glb: y 0..1 (1 = the cap crown), +z = its face, +x = its left, raw sRGB bytes in COLOR_0. No canon glow: the unlit `eyes` part is the
eyes + the mouth.
    python sculpt_sporeling.py <out.glb> [tris]
"""
import sys, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../../vulnyx-2026-11-24/tools'))
import sculpt_v2 as S
from marching import surface
from sculpt_v2 import cone, ell, su, ss, V3, cut, glb, normals, decimate
TRIS = 6000

# ── landmarks (rig_sporeling.py reads these) ──
CAP_C, CAP_R = V3(0, .67, 0), V3(.47, .33, .47)          # the dome (crown at 1.0, widest at the rim line)
RIM_Y = .610                                             # the dome is cut flat here; the rim lip hangs to it
HOL_C, HOL_R = V3(0, .610, 0), V3(.415, .125, .415)      # the scoop under the cap (the gills)
HEAD_C, HEAD_R = V3(0, .590, .045), V3(.250, .160, .215)
FOOT = V3(.118, .040, .105)                              # the two feet (x mirrored)
EYE = V3(.132, .552)                                     # eye centre (x, y) on the face
rng = np.random.default_rng(19746)
SPOTS = []                                               # white spots over the top of the cap (by the angle over the dome)
while len(SPOTS) < 58:
    u, a = rng.uniform(.10, 1.0), rng.uniform(0, 2 * np.pi)   # u = how far down from the crown (0) to the rim (1)
    th = u * np.pi / 2 * .93; d = V3(np.sin(th) * np.cos(a), np.cos(th), np.sin(th) * np.sin(a))
    c = CAP_C + d * CAP_R
    if all(np.linalg.norm(c - s[0]) > .078 for s in SPOTS): SPOTS.append((c, rng.uniform(.026, .046) * (1.15 - .35 * u)))

def capf(P):
    d = ell(P, CAP_C, CAP_R)
    d = ss(d, P[..., 1] - RIM_Y, .02)                    # flat under the rim line
    return ss(d, ell(P, HOL_C, HOL_R), .025)              # scooped underneath: the rim lip + the gill vault

def headf(P): return ell(P, HEAD_C, HEAD_R)

def stalkf(P):
    M = np.stack([np.abs(P[..., 0]), P[..., 1], P[..., 2]], -1)
    d = cone(P, (0, .10, -.01), (0, .47, .0), .150, .095)                   # the stalk, narrowing to the neck
    d = su(d, ell(P, (0, .150, -.01), (.180, .150, .172)), .07)              # the swelling base
    d = su(d, ell(M, FOOT, (.068, .044, .082)), .03)                        # little round feet, a toe-end forward
    return d

def field(P):
    d = su(stalkf(P), headf(P), .05)
    return np.maximum(su(d, capf(P), .025), -P[..., 1])        # standing flat on the ground

# ── colours: one scalar line per class (positive inside), cut crisp into the mesh ──
hx = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)])
CAPK, GILL, SPOT, BLUSH = [hx(s) for s in ('#ec8a3c', '#e8dcc6', '#fbf6ea', '#f2a59c')]
CREAM = hx('#f4efe4')
def classes(V):
    x, y, z = V.T; A = np.abs(x); out = []
    rest = np.minimum(stalkf(V), headf(V)); cd = capf(V); hol = ell(V, HOL_C, HOL_R)
    capm = rest - cd                                       # > 0: the vertex is the cap's
    out.append(capm)
    out.append(np.minimum(capm, .012 - hol))               # the gill vault + the inside of the lip
    sp = np.full(len(V), -1.)
    dv = (V - CAP_C) / CAP_R; dv /= np.maximum(np.linalg.norm(dv, axis=1, keepdims=True), 1e-9)       # round discs: by the angle over the dome
    for c, r in SPOTS: ds = (c - CAP_C) / CAP_R; ds /= np.linalg.norm(ds); sp = np.maximum(sp, (r - np.arccos(np.clip(dv @ ds, -1, 1)) * .47))
    out.append(np.minimum.reduce([sp, capm, hol - .02]))
    q = np.c_[A - .175, (y - .518) * 1.6, z - .21]          # blush, under + outside each eye
    out.append(np.minimum(.036 - np.hypot(q[:, 0], q[:, 1]), z - .12))
    return out
PAL = [CAPK, GILL, SPOT, BLUSH]

def eyes():
    """big glossy black eyes set wide (the art's), a dark ink rim, two catchlights; a tiny dark mouth"""
    parts = []
    def zsurf(X, Y):
        z = np.full(len(X), .36)          # start inside the cap's vault, in front of the face
        for _ in range(90): z -= np.clip(field(np.stack([X, Y, z], -1)), -.02, .02) * .8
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
        c = EYE.copy()
        def disc(r, dx, dy, ry=1.1, n=18):
            t = np.linspace(0, 2 * np.pi, n, endpoint=False); p = np.c_[np.cos(t) * r, np.sin(t) * r * ry] + c + (dx, dy); p[:, 0] *= s; return p
        patch(disc(.041, 0, 0, 1.08, 22), (52, 44, 40), .003)                                      # ink rim
        patch(disc(.035, 0, 0), (10, 10, 12), .0048)                                               # the big black eye
        patch(disc(.011, -.011 * s, .014, 1, 10), (255, 255, 250), .0066, 1)                      # catchlights (both up + outward)
        patch(disc(.005, .010 * s, -.012, 1, 8), (226, 232, 236), .0068, 1)
    t = np.linspace(0, 2 * np.pi, 14, endpoint=False)
    patch(np.c_[np.cos(t) * .016, np.sin(t) * .0045 + .500], (60, 44, 40), .0035, 2)              # the tiny mouth line
    V, F, C, o = [], [], [], 0
    for P, f, col in parts: V.append(P); F.append(f + o); C.append(np.tile((*np.round(255 * (np.array(col) / 255.) ** 2.2), 255), (len(P), 1))); o += len(P)
    return np.vstack(V), np.vstack(F), np.vstack(C)

def capgrad(y):
    """cream at the rim -> yellow -> orange -> red-orange at the crown"""
    t = np.clip((y - .61) / .39, 0, 1)
    st = np.array([0, .30, .62, 1.]); cs = np.array([[246, 228, 186], [244, 198, 96], [236, 132, 62], [222, 86, 50]], float)
    return np.stack([np.interp(t, st, cs[:, k]) for k in range(3)], -1)

def finish(V, F, path, eye):
    V = V.copy(); V[:, 1] = np.maximum(V[:, 1], 0)
    lab = np.full(len(F), -1)
    for k in range(len(PAL)):
        V, F, lab, side = cut(V, F, lab, classes(V)[k]); lab = np.where(side, k, lab)
    ep = .004
    N = np.stack([field(V + np.eye(3)[i] * ep) - field(V - np.eye(3)[i] * ep) for i in range(3)], -1); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    cols = np.array([PAL[k] if k >= 0 else CREAM for k in lab]); key, inv = np.unique(np.c_[F.ravel(), np.repeat(cols, 3, 0)], axis=0, return_inverse=True)
    VV, NN, CC = V[key[:, 0]], N[key[:, 0]], np.c_[key[:, 1:], np.full(len(key), 255)]; FF = inv.reshape(-1, 3)
    sh = np.clip(.5 + .5 * NN[:, 1], 0, 1)[:, None]
    g = (key[:, 1:] == CREAM).all(1); CC[g, :3] = np.array([214, 204, 186]) * (1 - sh[g]) + np.array([248, 244, 234]) * sh[g]     # body: paler on top
    g = (key[:, 1:] == CAPK).all(1); CC[g, :3] = capgrad(VV[g, 1])
    r = np.hypot(VV[:, 0], VV[:, 2])[:, None]; g = (key[:, 1:] == GILL).all(1)                                                   # gills: deeper toward the stalk
    CC[g, :3] = np.array([196, 184, 164]) * (1 - np.clip(r[g] / .42, 0, 1)) + np.array([236, 226, 204]) * np.clip(r[g] / .42, 0, 1)
    eV, eF, eC = eye
    glb(path, dict(body=(VV, FF, CC, NN), eyes=(eV, eF, eC, normals(eV, eF)))); print('body tris', len(FF), 'verts', len(VV), 'eyes tris', len(eF))

if __name__ == '__main__':
    OUT = sys.argv[1]; TRIS = int(sys.argv[2]) if len(sys.argv) > 2 else TRIS
    import trimesh
    S.field = field
    lo, hi, h = V3(-.50, -.03, -.50), V3(.50, 1.03, .50), .0095
    V, F = surface(field, lo, hi, h); m = trimesh.Trimesh(V, F, process=False); print('raw', len(F), 'closed', m.is_watertight, 'parts', m.body_count)
    k = max(m.split(only_watertight=False), key=lambda c: len(c.faces)); V, F = k.vertices, k.faces
    t = decimate(V, F, TRIS); print('dec', len(t.faces), 'closed', t.is_watertight, 'parts', t.body_count, t.bounds.round(3).tolist())
    finish(np.array(t.vertices), np.array(t.faces), OUT, eyes())
