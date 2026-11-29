"""M270 CROAKORMYR (Croakore line, Enigma, awakened), rebuilt to her NEW locked art (athernyx assets/stage3/040-croakormyr.png, Magii #19480)
and Alex's own doodle (sheets/m270-croakormyr-doodle.jpg). PRIVATE art: read for shape + colour, never copied here.
    python sculpt_croakormyr.py <out.glb> [tris]
The look (BETA M270): a ROUND TANGLE of glowing-tipped lures with a cheeky frog face peeking out of it (little teeth); only about half of her
shows, dangling in the tangle; she stands and walks on EXACTLY FOUR long lure legs that curl at the tips (the art drew six, the doodle and
Alex say four). A signed-distance sculpt (the croak route: marching.surface, sculpt_v2 helpers), glb y up, +z = her face, +x = her left.
Parts: body (the tangle, the face, the four legs; sRGB bytes), eyes (unlit: eyes, mouth, teeth), aura (unlit, glows: the lure bulbs on the
tangle's spines + one on each leg's curled tip). The rig (rig_croakormyr.py, plans/lurewalker.py) imports the landmarks below."""
import sys, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.dont_write_bytecode = True
TOOLS = os.path.join(HERE, '../../vulnyx-2026-11-24/tools'); sys.path.insert(0, TOOLS)
from sculpt_v2 import cone, ell, su, cut, glb, normals, V3
nz = lambda v: np.asarray(v, float) / np.linalg.norm(v)

# ── landmarks (glb units, the croak unit space: the old Croakormyr stood ~1.0 tall to her lure's top; the tangle's spines reach the same) ──
C, R = V3(0, .62, 0), .27                                    # the tangle: a ball hanging between the legs
FACE_C, FACE_R = V3(0, .585, .165), V3(.175, .125, .135)     # the frog face peeking out at the front, a little low (she dangles in it)
LEG_DIR = {'fl': nz((.64, .77)), 'fr': nz((-.64, .77)), 'hl': nz((.64, -.77)), 'hr': nz((-.64, -.77))}   # (x, z) of each leg's plane
# each leg's centreline in its plane, (r out from the middle, y): hip (inside the tangle), knee (the arch), foot (on the ground), the curl
LEG_RY = [(.10, .46), (.36, .50), (.50, .040), (.585, .046), (.635, .110), (.605, .165)]
LEG_RAD = [.050, .040, .032, .028, .022, .016]
LEG_JOINTS = 5                                               # bones per leg: hip, knee, foot, curl, curl tip (the last point is the tip end)
def leg_pts(f, ry=LEG_RY):
    d = LEG_DIR[f]; return np.array([V3(d[0] * r, y, d[1] * r) for r, y in ry])
def spline(P, n=8):
    """catmull-rom through P (ends doubled), n samples a span"""
    P = np.vstack([P[:1], P, P[-1:]]); out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1:i + 3]
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    out.append(P[-2]); return np.array(out)
def leg_curve(f):
    P = leg_pts(f); Q = spline(P); r = np.interp(np.linspace(0, len(P) - 1, len(Q)), np.arange(len(P)), LEG_RAD); return Q, r

# spines: the tangle's lure ends sticking out all round (none straight down, where the legs hang); the longest on top carry the bulbs
def _spines():
    rng = np.random.default_rng(270); n = 74; k = np.arange(n) + .5; ph = np.arccos(1 - 2 * k / n); th = np.pi * (1 + 5 ** .5) * k
    U = np.c_[np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)] + rng.normal(0, .06, (n, 3)); U /= np.linalg.norm(U, axis=1, keepdims=True)
    keep = (U[:, 1] > -.55) & ~((U[:, 2] > .40) & (np.abs(U[:, 0]) < .62) & (U[:, 1] < .62) & (U[:, 1] > -.45))   # not under her, not over the face
    U = U[keep]; L = .06 + .09 * rng.random(len(U)) + .04 * np.clip(U[:, 1], 0, 1); return U, L
SPINE_U, SPINE_L = _spines()
BULB = np.argsort(-(SPINE_L + .08 * SPINE_U[:, 1]))[:18]        # the bulb-tipped lures (the art: glowing beads on the longest spines, mostly up top)

def tangle(P):
    d = np.linalg.norm(P - C, axis=-1) - R
    # a lumpy, knotted surface: a few low bumps so it reads as a ball of wound lures, not a smooth sphere
    q = (P - C) / R; d = d - .012 * np.sin(9 * q[..., 0] + 2) * np.sin(8 * q[..., 1] + 1) * np.sin(7 * q[..., 2] + 3)
    return d
def spines(P):
    d = np.full(P.shape[:-1], 9.)
    for u, L in zip(SPINE_U, SPINE_L):
        a = C + u * (R - .04); b = C + u * (R + L)
        d = np.minimum(d, cone(P, a, b, .032, .011))
    return d
def face(P): return ell(P, FACE_C, FACE_R)
def legs(P):
    d = np.full(P.shape[:-1], 9.)
    for f in LEG_DIR:
        Q, r = leg_curve(f)
        for i in range(len(Q) - 1): d = np.minimum(d, cone(P, Q[i], Q[i + 1], r[i], r[i + 1]))
    return d
def field(P):
    d = su(tangle(P), face(P), .05); d = su(d, spines(P), .02); return su(d, legs(P), .045)
def grad(P, e=2e-3):
    g = np.stack([field(P + np.eye(3)[i] * e) - field(P - np.eye(3)[i] * e) for i in range(3)], -1); return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
def ray(p, u, hi=.6):
    p, u = np.broadcast_arrays(np.atleast_2d(np.asarray(p, float)), np.atleast_2d(np.asarray(u, float))); lo, hi = np.zeros(len(p)), np.full(len(p), hi)
    for _ in range(30): m = (lo + hi) / 2; f = field(p + u * m[:, None]) < 0; lo, hi = np.where(f, m, lo), np.where(f, hi, m)
    return p + u * lo[:, None]

C8 = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)])
GOLD, LEGC, FACEC, STRAND = map(C8, ('#e6b848', '#ecc66e', '#f0cf78', '#b07e2c'))   # the art: warm yellow-gold tangle, paler legs + face, darker wound lines
BULBC, BULBHI = (255, 214, 100), (255, 238, 170)
EYE_RIM, EYE_IRIS, EYE_PUP, EYE_HI, MOUTH, TOOTH = (226, 196, 120), (78, 56, 34), (14, 11, 10), (255, 253, 244), (112, 30, 42), (252, 248, 236)

def classes(V):
    """colour classes (positive inside): wound lines on the tangle, the paler legs, the paler face"""
    q = (V - C) / R; on = np.linalg.norm(V - C, axis=1) < R + .05
    fl = np.minimum(legs(V), 9) - np.minimum(np.minimum(tangle(V), face(V)), spines(V)); fc = np.minimum(np.minimum(tangle(V), spines(V)), legs(V)) - face(V)
    w = np.minimum(np.abs(np.sin(11 * (q[:, 0] * .8 + q[:, 1] * .5) + 3 * q[:, 2])), np.abs(np.sin(10 * (q[:, 2] * .7 - q[:, 1] * .6) + 2.5 * q[:, 0])))
    w = np.minimum(w, np.abs(np.sin(9 * (q[:, 0] * .5 - q[:, 2] * .7 + q[:, 1] * .4) + 1)))
    strand = np.where(on & (fl < 0) & (fc < -.004), np.clip(.13 - w, -.05, .05), -.05)
    return [np.clip(fl + .004, -.05, .05), np.clip(fc + .002, -.05, .05), strand]
PAL = [LEGC, FACEC, STRAND]

def frame(p, n):
    t1 = np.cross(n, V3(0, 1, 0)) if abs(n[1]) < .95 else np.cross(n, V3(1, 0, 0)); t1 = nz(t1); return t1, np.cross(n, t1)
def patch(c, n, rx_, ry_, col, lift, k=20, dome=0.):
    """a flat oval laid on the surface at c (normal n): x along the surface's horizontal, y up it"""
    t1, t2 = frame(c, n); a = np.arange(k) / k * 2 * np.pi
    P = [c + n * (lift + dome)] + [c + n * lift + rx_ * np.cos(x) * t1 + ry_ * np.sin(x) * t2 for x in a]
    F = np.array([(0, 1 + i, 1 + (i + 1) % k) for i in range(k)]); P = np.array(P)
    if (np.cross(P[F[0, 1]] - P[F[0, 0]], P[F[0, 2]] - P[F[0, 0]]) @ n) < 0: F = F[:, ::-1]
    return P, F, col
def icosphere(c, r, col, sub=1):
    t = (1 + 5 ** .5) / 2; V = np.array([(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t), (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)], float)
    F = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    V = list(V / np.linalg.norm(V, axis=1, keepdims=True))
    for _ in range(sub):
        mid = {}; F2 = []
        def m(a, b):
            k = (min(a, b), max(a, b))
            if k not in mid: v = V[a] + V[b]; V.append(v / np.linalg.norm(v)); mid[k] = len(V) - 1
            return mid[k]
        for a, b, c_ in F: ab, bc, ca = m(a, b), m(b, c_), m(c_, a); F2 += [(a, ab, ca), (b, bc, ab), (c_, ca, bc), (ab, bc, ca)]
        F = F2
    return np.array(V) * r + c, np.array(F), col

EYE_X, EYE_Y, EYE_R = .072, .650, .046
def eye_spots():
    out = []
    for s in (1, -1):
        u = nz(V3(s * .36, .18, 1)); p = ray(FACE_C + V3(s * EYE_X * .4, EYE_Y - FACE_C[1], 0), u)[0]; out.append((p, grad(p[None], 2e-3)[0]))
    return out
def eyes():
    parts = []
    for p, n in eye_spots():                                 # big round dark eyes with a pale rim and a catchlight (the art)
        t1, t2 = frame(p, n); s = 1 if p[0] > 0 else -1
        parts.append(patch(p, n, EYE_R, EYE_R, EYE_RIM, .004, 24, .010)); parts.append(patch(p, n, EYE_R * .78, EYE_R * .78, EYE_IRIS, .007, 24, .010))
        parts.append(patch(p, n, EYE_R * .50, EYE_R * .56, EYE_PUP, .010, 20, .010))
        parts.append(patch(p + t1 * -s * .012 + t2 * .014, n, .010, .010, EYE_HI, .016, 10, .006))
    # the cheeky open grin, low on the face, and the little teeth hanging off its top lip (two fangs + two small ones)
    mp = ray(FACE_C + V3(0, -.045, 0), nz(V3(0, -.12, 1)))[0]; mn = grad(mp[None], 2e-3)[0]; t1, t2 = frame(mp, mn)
    xs = np.linspace(-1, 1, 17); top = np.array([ray(FACE_C + V3(0, -.045, 0), nz(V3(x * .68, -.10 + .16 * x * x, 1)))[0] for x in xs]); bot = np.array([ray(FACE_C + V3(0, -.045, 0), nz(V3(x * .58, -.38 + .34 * x * x, 1)))[0] for x in xs])
    N = grad(np.vstack([top, bot]), 2e-3); P = np.vstack([top, bot]) + N * .004; k = len(xs)
    F = np.array([f for i in range(k - 1) for f in ((i, k + i, k + i + 1), (i, k + i + 1, i + 1))])
    if (np.cross(P[F[0, 1]] - P[F[0, 0]], P[F[0, 2]] - P[F[0, 0]]) @ mn) < 0: F = F[:, ::-1]
    parts.append((P, F, MOUTH))
    for x, L, w in ((-.60, .026, .012), (-.26, .044, .017), (.26, .044, .017), (.60, .026, .012)):
        i = int(round((x + 1) / 2 * (k - 1))); a = top[i] + N[i] * .006; dn = nz(bot[i] - top[i]); side = nz(np.cross(dn, N[i]))
        Pt = np.array([a - side * w, a + side * w, a + dn * L, a + N[i] * .004]); Ft = np.array([(0, 1, 2), (0, 2, 3), (1, 3, 2), (0, 3, 1)])
        parts.append((Pt + N[i] * .002, Ft if (np.cross(Pt[1] - Pt[0], Pt[2] - Pt[0]) @ N[i]) > 0 else Ft[:, [0, 2, 1]], TOOTH))
    return parts
def aura():
    """the glowing lure bulbs: one on each long spine's tip + one on each leg's curled tip. Returns parts + which leg each tip bulb is on"""
    parts, tag = [], []
    for j, i in enumerate(BULB):
        u, L = SPINE_U[i], SPINE_L[i]; parts.append(icosphere(C + u * (R + L + .012), .022 + .006 * (j % 3 == 0), BULBC if j % 4 else BULBHI, 1)); tag.append('')
    for f in LEG_DIR:
        p = leg_pts(f)[-1]; parts.append(icosphere(p + V3(0, .012, 0), .024, BULBHI, 1)); tag.append(f)
    return parts, tag

def join(parts):
    V, F, Cc, o = [], [], [], 0
    for P, f, col in parts: V.append(P); F.append(f + o); Cc.append(np.c_[np.broadcast_to(np.round(255 * (np.array(col, float) / 255.) ** 2.2), (len(P), 3)), np.full(len(P), 255)]); o += len(P)
    return np.vstack(V), np.vstack(F), np.vstack(Cc)
def decimate(V, F, n):
    import trimesh, fast_simplification as fs; best = None
    for mid, a1 in ((60000, 4), (40000, 5), (30000, 3)):
        v0, f0 = fs.simplify(np.asarray(V, np.float32), np.asarray(F, np.int32), target_count=mid, agg=a1); tm = trimesh.Trimesh(v0, f0, process=False); tm.merge_vertices()
        for agg in (.5, 1, 2, 3, 4, 5):
            v, f = fs.simplify(np.asarray(tm.vertices, np.float32), np.asarray(tm.faces, np.int32), target_count=n, agg=agg); t = trimesh.Trimesh(v, f, process=False); t.merge_vertices(); bs = t.split(only_watertight=False)
            if len(bs) > 1 and sum(len(b.faces) for b in bs) - max(len(b.faces) for b in bs) < .01 * len(t.faces): t = max(bs, key=lambda b: len(b.faces))   # a pinched-off spine tip crumb
            trimesh.repair.fix_winding(t)
            ok = t.is_watertight and t.is_winding_consistent and t.body_count == 1 and t.euler_number <= 2; print('agg', agg, len(t.faces), ok, t.euler_number)
            if ok and (best is None or abs(len(t.faces) - n) < abs(len(best.faces) - n)): best = t
            if best is not None and len(best.faces) < n * 1.05: return best
    return best
def finish(V, F, path):
    V = V.copy(); V[:, 1] = np.maximum(V[:, 1], 0); lab = np.full(len(F), -1)
    for k in range(len(PAL)): V, F, lab, side = cut(V, F, lab, classes(V)[k]); lab = np.where(side & (lab < 0), k, lab)
    N = grad(V, .006); cols = np.array([PAL[k] if k >= 0 else GOLD for k in lab]); key, inv = np.unique(np.c_[F.ravel(), np.repeat(cols, 3, 0)], axis=0, return_inverse=True)
    VV, NN = V[key[:, 0]], N[key[:, 0]]; CC = np.c_[key[:, 1:], np.full(len(key), 255)].astype(float); FF = inv.reshape(-1, 3)
    sh = np.clip(.5 + .5 * NN[:, 1], 0, 1) * np.clip(.35 + VV[:, 1] * 1.2, .35, 1); CC[:, :3] = CC[:, :3] * (.84 + .16 * sh[:, None])   # soft top light, deeper underneath
    eV, eF, eC = join(eyes()); ap, _ = aura(); aV, aF, aC = join(ap)
    glb(path, dict(body=(VV, FF, np.round(CC), NN), eyes=(eV, eF, eC, normals(eV, eF)), aura=(aV, aF, aC, normals(aV, aF))))
    print('body tris', len(FF), 'verts', len(VV), 'eyes tris', len(eF), 'aura tris', len(aF), 'verts', len(aV))

if __name__ == '__main__':
    OUT = sys.argv[1]; TRIS = int(sys.argv[2]) if len(sys.argv) > 2 else 8000
    import trimesh
    from marching import surface
    lo, hi, h = V3(-.74, -.03, -.74), V3(.74, 1.12, .74), .0075
    V, F = surface(field, lo, hi, h); m = trimesh.Trimesh(V, F, process=False); ps = m.split(only_watertight=False); print('raw', len(F), 'parts', [len(p.faces) for p in ps])
    k = max(ps, key=lambda c: len(c.faces)); print('euler', k.euler_number, 'bounds', k.bounds.round(3).tolist())
    t = decimate(k.vertices, k.faces, TRIS); X = np.array(t.vertices)
    for _ in range(3): X = X - grad(X, 3e-3) * np.clip(field(X), -.004, .004)[:, None] * .6
    t = trimesh.Trimesh(X, np.array(t.faces), process=False); print('dec', len(t.faces), 'closed', t.is_watertight, 'parts', t.body_count, t.bounds.round(3).tolist())
    finish(np.array(t.vertices), np.array(t.faces), OUT)
