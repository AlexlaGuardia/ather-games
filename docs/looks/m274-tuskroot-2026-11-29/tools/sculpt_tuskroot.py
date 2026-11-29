"""BETA M274: TUSKROOT, the Farming @100 Mana'mal that settles in the back-right corner of the Farm room, sculpted in code off the LOCKED
concept /root/athernyx/assets/manamals/locked/tuskroot.png (athernyx 174f340, sheet B: chunky, mossy green mane, big amber tusks; looked at,
not traced, never uploaded) and canon (companion.ts: "a boar, tusks aglow with earthy amber"): an upright chunky boar, grey-brown fur, a big
round cream belly, short thick legs, short arms hanging at its sides, a broad head with no neck, a big pink pig snout, small shiny dark eyes,
small pointed ears (pink inside), a shaggy grass-green mane from the brow down the back, two big curved amber tusks either side of the snout
pointing up, a thin tail with a tuft.
The Vulnyx v2 machinery (vulnyx-2026-11-24/tools/sculpt_v2.py). glb: y 0..~1 (1 = the mane top), +z = its face, +x = its left,
raw sRGB bytes in COLOR_0. The `eyes` part (unlit) = the eyes, catchlights, the nostrils AND the tusks (unlit amber, darker at the root,
so they read aglow).
    python sculpt_tuskroot.py <out.glb> [tris]
"""
import sys, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../../vulnyx-2026-11-24/tools'))
import sculpt_v2 as S
from marching import surface
from sculpt_v2 import cone, ell, su, ss, V3, cut, glb, normals
TRIS = 5000

# ── landmarks (rig_tuskroot.py reads these) ──
BELLY_C, BELLY_R = (0, .380, .020), (.255, .265, .235)
HEAD_C, HEAD_R = (0, .700, .055), (.200, .165, .180)
SNOUT_A, SNOUT_B, SNOUT_R = V3(0, .660, .170), V3(0, .650, .300), (.082, .066)
EYE = V3(.088, .752)                                         # eye centre (x, y) on the face
EAR_A, EAR_T = V3(.150, .810, .020), V3(.250, .855, -.010)   # the ear: root, tip
ARM_A, ARM_B = V3(.205, .560, .000), V3(.255, .345, .055)    # shoulder, paw
FOOT = V3(.115, .040, .045)                                  # the foot centre (x mirrored)
LEG_TOP = V3(.115, .190, .010)
TAIL_A, TAIL_M, TAIL_T = V3(0, .230, -.205), V3(-.040, .170, -.300), V3(-.075, .205, -.360)
TUSK = [V3(.068, .612, .265), V3(.150, .640, .320), V3(.175, .825, .285)]   # bezier: root (in the snout), control, tip

def mirror(P): return np.stack([np.abs(P[..., 0]), P[..., 1], P[..., 2]], -1)
def blade(P, A, T, dvec, half, dep, scoop=0.):
    """a flat ear blade from A to T, its flat side facing dvec (sculpt_dustwhisker.blade)"""
    ax = T - A; ln = np.linalg.norm(ax); u = ax / ln; q = P - A
    d = V3(*dvec); d = d - (d @ u) * u; d /= np.linalg.norm(d); w = np.cross(u, d)
    t = (q @ u) / ln; x, z = q @ w, q @ d; tc = np.clip(t, 0, 1); hw = half(tc) + .003
    k = np.sqrt((x / hw) ** 2 + (z / dep) ** 2); body = (k - 1) * np.minimum(hw, dep) * .9
    body = np.maximum(body, np.maximum(t - 1.0, -.25 - t) * ln)
    if not scoop: return body, None
    s = np.sqrt((x / np.maximum(hw * .62, .003)) ** 2 + ((z - dep * 1.1) / np.maximum(dep * .95, .003)) ** 2)
    return body, np.maximum((s - 1) * dep, np.maximum(.16 - t, t - .82) * ln)
EAR_HALF = lambda t: .052 * np.clip(1 - t, 0, 1) ** .8 * np.clip(t * 3 + .6, 0, 1)
EAR_D = (.25, .15, 1.)

# the mane: shaggy grass spikes along a path from the brow over the crown and down the spine to the hips, deterministic
_rng = np.random.default_rng(274)
MANE_PATH = np.array([(0, .835, .085), (0, .870, -.020), (0, .780, -.125), (0, .620, -.190), (0, .450, -.205), (0, .300, -.180)])
MANE_W = np.array([.10, .15, .17, .16, .12, .07])           # half-width across the path
def _path(u):
    """u 0..1 along the mane path -> point, tangent, outward normal, half-width"""
    x = u * (len(MANE_PATH) - 1); i = min(int(x), len(MANE_PATH) - 2); f = x - i
    p = MANE_PATH[i] * (1 - f) + MANE_PATH[i + 1] * f; t = MANE_PATH[i + 1] - MANE_PATH[i]; t /= np.linalg.norm(t)
    nrm = np.cross(np.array([1., 0, 0]), t); nrm /= np.linalg.norm(nrm)
    if nrm @ (p - np.array([0, .5, 0])) < 0: nrm = -nrm
    return p, t, nrm, MANE_W[i] * (1 - f) + MANE_W[i + 1] * f
def _spikes():
    out = []
    for i in range(96):
        u = (i + _rng.uniform(0, 1)) / 96; p, t, nrm, w = _path(u); a = _rng.uniform(-1, 1)
        ox = a * w; base = p + np.array([ox, 0, 0]) - nrm * 1.6 * ox * ox
        th = a * 1.05; d = nrm * np.cos(th) + np.array([np.sin(th), 0, 0]) + t * (.55 + .35 * u) + np.array([0, -.10, -.05]); d /= np.linalg.norm(d)
        L = _rng.uniform(.09, .19) * (1.1 - .45 * u) * (1 - .25 * abs(a)); out.append((base, base + d * L, _rng.uniform(.026, .036)))
    return out
SPIKES = _spikes()
def manef(P):
    d = 1e9
    for k in range(len(MANE_PATH) - 1):
        d = np.minimum(d, cone(P, MANE_PATH[k], MANE_PATH[k + 1], MANE_W[k] * .75, MANE_W[k + 1] * .75))
    for a, b, r in SPIKES: d = su(d, cone(P, a, b, r, .009), .014)
    return d

def headf(P):
    M = mirror(P)
    d = ell(M, HEAD_C, HEAD_R)
    d = su(d, ell(M, (.105, .655, .110), (.085, .070, .085)), .05)                           # jowls
    d = su(d, cone(P, SNOUT_A, SNOUT_B, .070, .074), .04)                                     # the snout
    d = su(d, ell(P, SNOUT_B, (SNOUT_R[0], SNOUT_R[1], .028)), .015)                          # the flat snout disc
    return d
def earf(P):
    e, sc = blade(mirror(P), EAR_A, EAR_T, EAR_D, EAR_HALF, .014, 1)
    return ss(e, sc, .005)
def armf(P): M = mirror(P); return su(cone(M, ARM_A, ARM_B, .060, .048), ell(M, ARM_B + V3(0, -.012, .010), (.050, .042, .050)), .03)
def footf(P):
    M = mirror(P)
    d = su(cone(M, LEG_TOP, FOOT + V3(0, .02, -.01), .085, .075), ell(M, FOOT, (.078, .042, .088)), .035)
    for dx in (-.030, .030): d = su(d, ell(M, FOOT + V3(dx, -.010, .072), (.030, .030, .030)), .012)   # two cloven toes
    return d
def bodyf(P):
    M = mirror(P)
    d = ell(P, BELLY_C, BELLY_R)
    d = su(d, ell(P, (0, .560, -.010), (.215, .170, .190)), .08)                             # chest / shoulders
    d = su(d, ell(M, (.110, .200, -.040), (.120, .120, .150)), .06)                           # haunches
    d = su(d, ell(P, (0, .350, .120), (.180, .190, .140)), .05)                               # the round belly front
    return d
def tailf(P):
    d = su(cone(P, TAIL_A, TAIL_M, .020, .015), cone(P, TAIL_M, TAIL_T, .015, .011), .01)
    for a, b in ((TAIL_T, TAIL_T + V3(-.030, .030, -.025)), (TAIL_T, TAIL_T + V3(-.045, -.005, -.020)), (TAIL_T, TAIL_T + V3(-.010, .040, -.040))):
        d = su(d, cone(P, a, b, .016, .004), .01)                                             # the tuft
    return d

def field(P):
    b = bodyf(P); b = su(b, footf(P), .04); b = su(b, tailf(P), .02); b = su(b, armf(P), .03)
    b = su(b, headf(P), .07); b = su(b, earf(P), .02)
    return su(b, manef(P), .02)
COMP = [bodyf, footf, tailf, armf, headf, earf, manef]      # the rig sorts each vertex to the part whose field it sits on

# ── colours ──
hx = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)])
FUR, BELLY, SNOUTC, PINK, HOOF, MANE, FACE = [hx(s) for s in ('#8b7c70', '#eadcb6', '#eea592', '#e69a8e', '#5d4c46', '#6d963a', '#a49384')]
def classes(V):
    """later classes win (cut order)"""
    M = mirror(V); x, y, z = V.T; out = []
    out.append(-ell(V, (0, .345, .145), (.200, .215, .150)))                                   # the cream belly
    out.append(-ell(M, (.080, .640, .150), (.090, .070, .060)))                                # the paler muzzle / cheeks round the snout
    out.append(-ell(V, SNOUT_A * .4 + SNOUT_B * .6, (.090, .074, .075)))                       # the snout
    out.append(np.where(y < .17, -ell(M, FOOT + V3(0, -.012, .010), (.080, .030, .100)), -1.))  # hooves
    ax = EAR_T - EAR_A; ln = np.linalg.norm(ax); u = ax / ln; q = M - EAR_A; tt = (q @ u) / ln
    dd = V3(*EAR_D); dd -= (dd @ u) * u; dd /= np.linalg.norm(dd); ww = np.cross(u, dd)
    out.append(np.minimum.reduce([EAR_HALF(np.clip(tt, 0, 1)) * .62 - np.abs(q @ ww), (q @ dd) + .002, (tt - .12) * ln, (.80 - tt) * ln]))   # ear insides
    out.append(.004 - manef(V))                                                                # the mane
    return out
PAL = [BELLY, FACE, SNOUTC, HOOF, PINK, MANE]

def eyes():
    """small shiny dark eyes with a catchlight, two dark nostrils on the snout disc, and the two amber tusks"""
    parts = []
    def zsurf(X, Y):
        z = np.full(len(X), .45)
        for _ in range(110): z -= np.clip(field(np.stack([X, Y, z], -1)), -.02, .02) * .8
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
        parts.append((P, F, [col] * len(P)))
    for s in (1, -1):
        def disc(r, c, ry=1.1, n=18):
            t = np.linspace(0, 2 * np.pi, n, endpoint=False); p = np.c_[np.cos(t) * r, np.sin(t) * r * ry] + c; p[:, 0] *= s; return p
        patch(disc(.0215, EYE, 1.1, 20), (30, 22, 20), .003)                                      # the dark eye
        patch(disc(.0150, EYE + (0, .001)), (52, 40, 34), .0042)                                  # a warm brown iris glint ring
        patch(disc(.0110, EYE + (0, .001)), (10, 8, 8), .0052)                                    # pupil
        patch(disc(.0060, EYE + (-.006, .008), 1, 10), (255, 255, 250), .0062, 1)                # catchlight
        patch(disc(.0160, V3(.030, .652), 1.35, 14), (92, 40, 40), .002)                          # nostril
    # the tusks: a bezier tube, unlit, dark amber at the root to pale gold at the tip
    for s in (1, -1):
        A, Cc, T = [np.array([s * p[0], p[1], p[2]]) for p in TUSK]; NS, NR = 14, 10
        ts = np.linspace(0, 1, NS + 1); C = [(1 - t) ** 2 * A + 2 * t * (1 - t) * Cc + t * t * T for t in ts]
        tg = [2 * (1 - t) * (Cc - A) + 2 * t * (T - Cc) for t in ts]
        Vt, Ct = [], []; up = np.array([0, 0, 1.])
        for i, t in enumerate(ts):
            g = tg[i] / np.linalg.norm(tg[i]); a = np.cross(g, up); a /= np.linalg.norm(a); b = np.cross(g, a); r = .040 * (1 - t) ** .85 + .002
            for k in range(NR):
                th = 2 * np.pi * k / NR; Vt.append(C[i] + r * (np.cos(th) * a + np.sin(th) * b))
                lit = .5 + .5 * np.cos(th - (.6 if s > 0 else 2.5)); Ct.append(np.array([196, 120, 30]) * (1 - t) + np.array([255, 214, 110]) * t + 26 * lit)
        Vt.append(C[-1] + tg[-1] / np.linalg.norm(tg[-1]) * .004); Ct.append(np.array([255, 236, 160]))
        Vt.append(C[0] - tg[0] / np.linalg.norm(tg[0]) * .004); Ct.append(np.array([150, 90, 20]))
        F = []
        for i in range(NS):
            for k in range(NR):
                a0, a1, b0, b1 = i * NR + k, i * NR + (k + 1) % NR, (i + 1) * NR + k, (i + 1) * NR + (k + 1) % NR; F += [(a0, b0, b1), (a0, b1, a1)]
        tip, root = len(Vt) - 2, len(Vt) - 1
        for k in range(NR): F += [(NS * NR + k, tip, NS * NR + (k + 1) % NR), (k, (k + 1) % NR, root)]
        Vt, F = np.array(Vt), np.array(F)
        cen = np.array(C); nn = np.cross(Vt[F[:, 1]] - Vt[F[:, 0]], Vt[F[:, 2]] - Vt[F[:, 0]]); mid = Vt[F].mean(1)
        near = cen[np.argmin(np.linalg.norm(mid[:, None] - cen[None], axis=2), 1)]
        if (nn * (mid - near)).sum() < 0: F = F[:, ::-1]
        parts.append((Vt, F, [np.clip(c, 0, 255) for c in Ct]))
    V, F, Cs, o = [], [], [], 0
    for P, f, cols in parts:
        V.append(P); F.append(f + o); o += len(P)
        Cs.append(np.c_[np.round(255 * (np.array(cols, float) / 255.) ** 2.2), np.full(len(P), 255)])
    return np.vstack(V), np.vstack(F), np.vstack(Cs)

def decimate(V, F, n):
    """sculpt_sporehound.decimate: a nearly-closed result loses the faces on its bad edges, holes filled, winding fixed"""
    import trimesh, fast_simplification as fs
    for agg in (3, 4, 5, 6, 7):
        for k in (1, .95, .9, 1.05, .85, 1.1):
            v, f = fs.simplify(np.asarray(V, np.float32), np.asarray(F, np.int32), target_count=int(n * k), agg=agg); t = trimesh.Trimesh(v, f, process=False); t.merge_vertices()
            E = np.sort(t.edges, 1); u, c = np.unique(E, axis=0, return_counts=True); bad = u[c != 2]
            if 0 < len(bad) < 40:
                kill = np.isin(t.faces, np.unique(bad)).any(1); t = trimesh.Trimesh(t.vertices, t.faces[~kill], process=False); t.remove_unreferenced_vertices(); trimesh.repair.fill_holes(t)
            trimesh.repair.fix_winding(t)
            if os.environ.get('DBG'): print(agg, k, len(t.faces), len(bad), t.is_watertight, t.body_count)
            if len(t.faces) < n * 1.4 and t.is_watertight and t.is_winding_consistent and t.body_count == 1: print('agg', agg, k, 'bad', len(bad)); return t
    raise SystemExit('no closed decimation')

def finish(V, F, path, eye):
    V = V.copy(); V[:, 1] = np.maximum(V[:, 1], 0)
    lab = np.full(len(F), -1)
    for k in range(len(PAL)):
        V, F, lab, side = cut(V, F, lab, classes(V)[k]); lab = np.where(side, k, lab)
    ep = .003
    N = np.stack([field(V + np.eye(3)[i] * ep) - field(V - np.eye(3)[i] * ep) for i in range(3)], -1); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    cols = np.array([PAL[k] if k >= 0 else FUR for k in lab]); key, inv = np.unique(np.c_[F.ravel(), np.repeat(cols, 3, 0)], axis=0, return_inverse=True)
    VV, NN, CC = V[key[:, 0]], N[key[:, 0]], np.c_[key[:, 1:], np.full(len(key), 255)]; FF = inv.reshape(-1, 3)
    sh = np.clip(.5 + .5 * NN[:, 1], 0, 1)[:, None]
    for col, lo_, hi_ in ((FUR, (122, 108, 98), (150, 136, 124)), (BELLY, (218, 204, 168), (242, 232, 200)), (FACE, (152, 136, 122), (178, 164, 148))):
        g = (key[:, 1:] == col).all(1); CC[g, :3] = np.array(lo_) * (1 - sh[g]) + np.array(hi_) * sh[g]
    g = (key[:, 1:] == MANE).all(1)
    if g.any():                                                                              # mane: darker at the roots, grass-bright at the tips
        core = np.min([cone(VV[g], MANE_PATH[k], MANE_PATH[k + 1], MANE_W[k] * .75, MANE_W[k + 1] * .75) for k in range(len(MANE_PATH) - 1)], 0); tipness = np.clip(core / .09, 0, 1)[:, None] ** .8
        CC[g, :3] = np.array([88, 124, 42]) * (1 - tipness) + np.array([172, 208, 96]) * tipness
    eV, eF, eC = eye
    glb(path, dict(body=(VV, FF, CC, NN), eyes=(eV, eF, eC, normals(eV, eF)))); print('body tris', len(FF), 'verts', len(VV), 'eyes tris', len(eF))

if __name__ == '__main__':
    OUT = sys.argv[1]; TRIS = int(sys.argv[2]) if len(sys.argv) > 2 else TRIS
    import trimesh
    S.field = field
    lo, hi, h = V3(-.36, -.03, -.50), V3(.36, 1.08, .40), float(os.environ.get("MARCH", ".0085"))
    V, F = surface(field, lo, hi, h); m = trimesh.Trimesh(V, F, process=False); print('raw', len(F), 'closed', m.is_watertight, 'parts', m.body_count)
    sp = m.split(only_watertight=False); print('part faces', sorted([len(c.faces) for c in sp])[::-1][:10]); k = max(sp, key=lambda c: len(c.faces)); V, F = k.vertices, k.faces
    t = decimate(V, F, TRIS); print('dec', len(t.faces), 'closed', t.is_watertight, 'parts', t.body_count, t.bounds.round(3).tolist())
    finish(np.array(t.vertices), np.array(t.faces), OUT, eyes())
