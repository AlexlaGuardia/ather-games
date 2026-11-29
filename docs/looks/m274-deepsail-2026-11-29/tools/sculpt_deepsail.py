"""BETA M274: DEEPSAIL (Rinning @100 Mana'mal, canon glossary: "a large Mana'mal that took to the water, flat-backed with wide
sail-like flippers ... A bonded Deepsail carries its keeper through the water"; CANON_GAPS 11-29: broad flat-backed glider, wide
wing-like flippers, deep teal with pale glowing edges, a living raft), sculpted in code off the LOCKED concept
/root/athernyx/assets/manamals/locked/deepsail.png (looked at, not traced, never uploaded). The Wakepup recipe (sculpt_wakepup.py on
the Vulnyx v2 machinery), a new field: a broad flat ray-and-turtle body with a FLAT DECK (the raft a keeper sits on), the big round
pale face as the body's front, two wide wing-flippers swept back (drooped to the ground on land), two smaller rear flippers, a raked
dorsal fin set BEHIND the deck (a backrest, not in the seat), a thin tail with a small fluke, nodules down the tail ridge; cream
spots over the back and flippers, a pale rim on every flipper. Big pale eyes with a dark ring (unlit = their glow) + a small mouth.
glb: y 0..1 (1 = the dorsal fin tip, ~1 m), +z = its face, +x = its left, raw sRGB bytes in COLOR_0. Units are metres.
    python sculpt_deepsail.py <out.glb> [tris]
"""
import sys, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../../vulnyx-2026-11-24/tools'))
import sculpt_v2 as S
from marching import surface
from sculpt_v2 import cone, ell, su, ss, V3, cut, glb, normals, decimate
TRIS = 12000
def ry(a): c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
DECK = .68                                            # the flat raft deck height (m): a keeper sits astride it

def frame(u, c=(0, 0, 1)):
    """columns: span (u), thickness (n), chord (c orthogonalised): ell's (P - c) @ R takes P into (span, thick, chord)"""
    u = np.array(u, float); u /= np.linalg.norm(u); c = np.array(c, float); c = c - (c @ u) * u; c /= np.linalg.norm(c); n = np.cross(c, u)
    return np.stack([u, n, c], 1)
# ── flippers: flattened ellipsoids in a frame (landmarks: rig_deepsail.py reads FL / HL) ──
FL = [(.50, .40, .50), (.92, .23, .32), (1.30, .035, .08)]          # shoulder, mid, tip (left; mirrored)
HL = [(.40, .36, -.52), (.66, .17, -.80), (.88, .035, -1.00)]       # hip, mid, tip
FR_F = frame(np.subtract(FL[2], FL[0]), (0, 0, 1)); FR_H = frame(np.subtract(HL[2], HL[0]), (0, 0, 1))
FLIPS = [((.70, .335, .42), (.34, .07, .27), FR_F), ((.98, .215, .29), (.30, .05, .20), FR_F), ((1.17, .105, .17), (.18, .032, .10), FR_F),
         ((.54, .285, -.65), (.22, .052, .16), FR_H), ((.74, .130, -.85), (.16, .034, .10), FR_H)]
TAIL = [(0, .42, -.80), (0, .43, -1.10), (0, .45, -1.38)]
FIN = dict(c=(0, .79, -.42), r=(.045, .24, .20), R=S.rx(-.62))
rng = np.random.default_rng(19746)

def flippers(M):
    d = 9.
    for c, r, R in FLIPS: d = su(d, ell(M, c, r, R), .07)
    return d

def head(P):
    M = np.stack([np.abs(P[..., 0]), P[..., 1], P[..., 2]], -1)
    d = ell(P, (0, .45, .98), (.42, .265, .34))                                             # the big round face-front
    d = su(d, ell(M, (.16, .52, 1.12), (.14, .10, .14)), .06)                               # brow pads round the eyes
    d = su(d, ell(P, (0, .34, 1.08), (.26, .12, .20)), .08)                                 # soft chin / jaw
    return d

def field(P):
    M = np.stack([np.abs(P[..., 0]), P[..., 1], P[..., 2]], -1)
    b = ell(P, (0, .43, .12), (.72, .28, .80))                                               # broad trunk
    q = P.copy(); q[..., 1] = .45 + (P[..., 1] - .45) / .62; b = su(b, cone(q, (0, .45, -.05), (0, .46, -.92), .40, .13) * .62, .18)                   # tapering to the tail (the art's wedge)
    b = ss(b, -(P[..., 1] - DECK), .10)                                                      # the flat deck: cut level at DECK, soft edge
    b = su(b, ell(P, (0, .30, .02), (.62, .14, .78)), .10)                                   # a full belly plate
    b = su(b, head(P), .16)
    b = su(b, flippers(M), .08)
    t = cone(P, TAIL[0], TAIL[1], .15, .09); t = su(t, cone(P, TAIL[1], TAIL[2], .09, .045), .04)
    for s in (1, -1):                                                                        # the small fluke, swept back
        t = su(t, ell(P, (s * .11, .45, -1.46), (.14, .024, .055), ry(s * .55)), .04)
    for z, y, r in ((-.68, .64, .035), (-.82, .58, .03), (-.96, .53, .027), (-1.10, .50, .024), (-1.23, .48, .02)):
        t = su(t, ell(P, (0, y, z), (r, r * 1.1, r * 1.4)), .03)                             # nodules down the ridge
    b = su(b, t, .10)
    f = ell(P, FIN['c'], FIN['r'], FIN['R']); f = su(f, ell(P, (0, .66, -.40), (.06, .07, .26)), .06)   # raked dorsal fin + its base
    return su(b, f, .06)

# ── colours ──
hx = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)])
TEAL, BELLY, FACE, EDGE, SPOT = [hx(s) for s in ('#2f7894', '#a9d7cc', '#cfe7c4', '#e8ecc9', '#f2ecc6')]
SPOTS = None
def planform(V):
    """min over the flipper ellipsoids of the planform radius^2 (span, chord): < 1 inside a flipper's outline"""
    M = np.c_[np.abs(V[:, 0]), V[:, 1], V[:, 2]]; k = np.full(len(V), 9.)
    for c, r, R in FLIPS:
        q = (M - V3(*c)) @ R; k = np.minimum(k, (q[:, 0] / r[0]) ** 2 + (q[:, 2] / r[2]) ** 2)
    return k
def classes(V):
    global SPOTS
    x, y, z = V.T; A = np.abs(x); out = []
    if SPOTS is None:                                 # cream spots: picked once off the first surface, on the back + the flipper tops
        up = (y > .50) & (z < .85) & (z > -1.2) | ((A > .60) & (y > .10) & (planform(V) < .75))
        idx = rng.choice(np.flatnonzero(up), 70, replace=False); SPOTS = [(V[i].copy(), rng.uniform(.022, .045)) for i in idx]
    out.append(np.minimum(.24 - y, .55 - A * .9))                                                   # pale belly
    q = np.c_[A / .37, (y - .45) / .25, (z - 1.32) / .42]; out.append(1 - np.linalg.norm(q, axis=1))   # pale face-front
    k = planform(V); fA = np.where(z > -.3, .60, .44)
    out.append(np.where((A > fA) & (y < .46), np.minimum(k - .80, 1.25 - k), -1.))                 # pale flipper rims
    sp = np.full(len(V), -1.)
    for c, r in SPOTS: sp = np.maximum(sp, r - np.linalg.norm(V - c, axis=1))
    out.append(sp)
    return out
PAL = [BELLY, FACE, EDGE, SPOT]

def eyes():
    """big pale round eyes (the art's: cream discs ringed dark, no pupil; unlit, so they glow) + a small wavering mouth line"""
    parts = []
    def zsurf(X, Y):
        z = np.full(len(X), 1.6)
        for _ in range(120): z -= np.clip(field(np.stack([X, Y, z], -1)), -.02, .02) * .8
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
        c = V3(.165, .525)
        def disc(r, ry=1.0, n=26):
            t = np.linspace(0, 2 * np.pi, n, endpoint=False); p = np.c_[np.cos(t) * r, np.sin(t) * r * ry] + c; p[:, 0] *= s; return p
        patch(disc(.074, 1.02), (34, 58, 66), .004)                                               # dark ring
        patch(disc(.062), (252, 248, 222), .0062)                                                 # the pale eye
    for a, b in (((-.075, .385), (-.025, .395)), ((-.025, .395), (.025, .388)), ((.025, .388), (.075, .398))):   # mouth: 3 short strokes
        a, b = V3(*a), V3(*b); d = b - a; nrm = V3(-d[1], d[0]) / np.linalg.norm(d) * .0045
        patch([a - nrm, a + nrm, b + nrm, b - nrm], (30, 44, 50), .004, 1)
    V, F, C, o = [], [], [], 0
    for P, f, col in parts: V.append(P); F.append(f + o); C.append(np.tile((*np.round(255 * (np.array(col) / 255.) ** 2.2), 255), (len(P), 1))); o += len(P)
    return np.vstack(V), np.vstack(F), np.vstack(C)

def finish(V, F, path, eye):
    V = V.copy(); V[:, 1] = np.maximum(V[:, 1], 0)
    lab = np.full(len(F), -1)
    for k in range(len(PAL)):
        V, F, lab, side = cut(V, F, lab, classes(V)[k]); lab = np.where(side, k, lab)
    ep = .006
    N = np.stack([field(V + np.eye(3)[i] * ep) - field(V - np.eye(3)[i] * ep) for i in range(3)], -1); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    cols = np.array([PAL[k] if k >= 0 else TEAL for k in lab]); key, inv = np.unique(np.c_[F.ravel(), np.repeat(cols, 3, 0)], axis=0, return_inverse=True)
    VV, NN, CC = V[key[:, 0]], N[key[:, 0]], np.c_[key[:, 1:], np.full(len(key), 255)]; FF = inv.reshape(-1, 3)
    g = (key[:, 1:] == TEAL).all(1); sh = np.clip(.5 + .5 * NN[:, 1], 0, 1)[:, None]              # teal: deep on top, lighter beneath (the art)
    CC[g, :3] = np.array([72, 146, 168]) * (1 - sh[g]) + np.array([38, 104, 134]) * sh[g]
    eV, eF, eC = eye
    glb(path, dict(body=(VV, FF, CC, NN), eyes=(eV, eF, eC, normals(eV, eF)))); print('body tris', len(FF), 'verts', len(VV), 'eyes tris', len(eF), 'top', VV[:, 1].max().round(3))

if __name__ == '__main__':
    OUT = sys.argv[1]; TRIS = int(sys.argv[2]) if len(sys.argv) > 2 else TRIS
    import trimesh
    S.field = field
    lo, hi, h = V3(-1.34, -.03, -1.64), V3(1.34, 1.06, 1.38), float(os.environ.get('DS_H', '.012'))
    V, F = surface(field, lo, hi, h); m = trimesh.Trimesh(V, F, process=False); print('raw', len(F), 'closed', m.is_watertight, 'parts', m.body_count)
    k = max(m.split(only_watertight=False), key=lambda c: len(c.faces)); V, F = k.vertices, k.faces
    t = decimate(V, F, TRIS); print('dec', len(t.faces), 'closed', t.is_watertight, 'parts', t.body_count, t.bounds.round(3).tolist())
    finish(np.array(t.vertices), np.array(t.faces), OUT, eyes())
