"""BETA M274: SPOREHOUND, the Alchemy @100 Mana'mal that roams round the alchemy table, sculpted in code off the LOCKED concept
/root/athernyx/assets/manamals/locked/sporehound.png (athernyx be3d47f; looked at, not traced, never uploaded): a lean, long-legged
scavenger hound, cream with tan patches, a long narrow muzzle, tall pointed ears pink inside, a thin ragged tail hanging low, and a
crust of mushrooms down its back (cream puffballs, blue-grey caps on stalks above them).
The Vulnyx v2 machinery (vulnyx-2026-11-24/tools/sculpt_v2.py), the Drifthorn's file re-fit. glb: y 0..1 (1 = the ear tips),
+z = its face, +x = its left, raw sRGB bytes in COLOR_0. The `eyes` part (unlit) = the dark eyes, catchlights and the nose.
    python sculpt_sporehound.py <out.glb> [tris]
"""
import sys, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../../vulnyx-2026-11-24/tools'))
import sculpt_v2 as S
from marching import surface
from sculpt_v2 import cone, ell, su, ss, V3, cut, glb, normals
TRIS = 5000

# ── landmarks (rig_sporehound.py reads these) ──
L = dict(head=(0, .86, .31), chest=(0, .64, .14), pelvis=(0, .65, -.21),
         f=[(.050, .60, .150), (.052, .17, .165), (.052, .022, .185)],                         # shoulder, carpus, paw
         h=[(.056, .62, -.215), (.066, .40, -.150), (.058, .17, -.275), (.056, .022, -.250)])  # hip, stifle, hock, paw
EAR_A, EAR_T = V3(.030, .885, .292), V3(.058, .995, .268)
NOSE = (0, .826, .478)
TAILP = [(0, .645, -.275), (0, .50, -.335), (0, .33, -.365), (0, .20, -.43), (0, .175, -.52)]

def backline(z):
    """the top of the back (no mushrooms) along z: withers high, a dip, the croup"""
    return np.interp(z, [-.33, -.24, -.10, .05, .16, .24, .30], [.64, .705, .71, .725, .745, .79, .835])

rng = np.random.default_rng(int(os.environ.get("SEED", "2742")))
PUFF, CAPS = [], []                                    # puffballs (x, y, z, r) and stalked caps (base, top, r)
for _ in range(900):
    z = rng.uniform(-.32, .27); x = rng.uniform(-.055, .055) * (1 - .4 * (z > .2)); r = rng.uniform(.016, .031) * (1.15 - .45 * abs(x) / .055)
    y = backline(z) - 2.2 * x * x / .06 + r * .55
    if all(np.sqrt((x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2) > (r + rr) * .80 for a, b, c, rr in PUFF): PUFF.append((x, y, z, r))
    if len(PUFF) >= 60: break
for _ in range(600):
    z = rng.uniform(-.30, .24); x = rng.uniform(-.045, .045); y0 = backline(z) - 2.2 * x * x / .06 + .012; hgt = rng.uniform(.050, .080)
    top = (x * 1.5, y0 + hgt, z + rng.uniform(-.01, .01)); r = rng.uniform(.020, .028)
    if all(np.hypot(top[0] - t[0], top[2] - t[2]) > .046 for _, t, _r in CAPS): CAPS.append(((x, y0, z), top, r))
    if len(CAPS) >= 14: break

def decimate(V, F, n):
    """sculpt_v2.decimate, plus a repair: the mushroom crust leaves a pinch or two the decimator folds, so a nearly-closed result
    loses the faces on its bad edges, has the holes filled and the winding fixed, and is taken only if then closed + one piece"""
    import trimesh, fast_simplification as fs
    for agg in (3, 4, 5, 6, 7):
        for k in (1, .95, .9, 1.05, .85, 1.1):
            v, f = fs.simplify(np.asarray(V, np.float32), np.asarray(F, np.int32), target_count=int(n * k), agg=agg); t = trimesh.Trimesh(v, f, process=False); t.merge_vertices()
            E = np.sort(t.edges, 1); u, c = np.unique(E, axis=0, return_counts=True); bad = u[c != 2]
            if 0 < len(bad) < 40:
                kill = np.isin(t.faces, np.unique(bad)).any(1); t = trimesh.Trimesh(t.vertices, t.faces[~kill], process=False); t.remove_unreferenced_vertices(); trimesh.repair.fill_holes(t)
            trimesh.repair.fix_winding(t)
            if len(t.faces) < n * 1.4 and t.is_watertight and t.is_winding_consistent and t.body_count == 1: print('agg', agg, k, 'bad', len(bad)); return t
    raise SystemExit('no closed decimation')

def ear(P):
    """a tall pointed ear, held up, its front face scooped (pink inside)"""
    ax = EAR_T - EAR_A; ln = np.linalg.norm(ax); u = ax / ln; q = P - EAR_A
    d = V3(.45, 0, 1.); d -= (d @ u) * u; d /= np.linalg.norm(d); w = np.cross(u, d)
    t = (q @ u) / ln; x, z = q @ w, q @ d; tc = np.clip(t, 0, 1)
    half = .031 * np.clip(1 - tc, 0, 1) ** .85 * np.clip(tc * 2.5 + .45, 0, 1) + .0035; dep = .010 + .006 * (1 - tc)
    k = np.sqrt((x / half) ** 2 + (z / dep) ** 2); body = (k - 1) * np.minimum(half, dep) * .9
    body = np.maximum(body, np.maximum(t - 1.0, -.25 - t) * ln)
    s = np.sqrt((x / np.maximum(half * .66, .003)) ** 2 + ((z - dep * 1.1) / np.maximum(dep * .95, .003)) ** 2)
    sc = np.maximum((s - 1) * dep, np.maximum(.12 - t, t - .86) * ln)
    return body, sc

def head(P):
    M = np.stack([np.abs(P[..., 0]), P[..., 1], P[..., 2]], -1)
    d = ell(M, (0, .862, .305), (.050, .050, .060))                                           # narrow skull
    d = su(d, ell(M, (0, .838, .335), (.044, .036, .050)), .03)                               # cheeks
    d = su(d, cone(M, (0, .852, .350), (0, .832, .468), .034, .014), .03)                    # the long muzzle
    d = su(d, cone(M, (0, .818, .345), (0, .812, .450), .024, .010), .02)                    # lower jaw
    d = su(d, ell(M, NOSE, (.014, .011, .010)), .006)                                        # nose
    e, sc = ear(M); d = su(d, e, .016); d = ss(d, sc, .006)
    return d

def legs(P):
    M = np.stack([np.abs(P[..., 0]), P[..., 1], P[..., 2]], -1); f, h = L['f'], L['h']
    d = ell(M, (.052, .55, .145), (.040, .085, .055))                                         # shoulder
    d = su(d, cone(M, f[0], f[1], .032, .018), .03); d = su(d, cone(M, f[1], f[2], .018, .016), .015)
    d = su(d, ell(M, (.052, .020, .196), (.020, .019, .030)), .012)                           # paw
    t = ell(M, (.058, .56, -.195), (.050, .100, .072), S.rx(-.15))                            # thigh
    t = su(t, cone(M, h[0], h[1], .046, .030), .035); t = su(t, cone(M, h[1], h[2], .026, .016), .02)
    t = su(t, cone(M, h[2], h[3], .016, .016), .012); t = su(t, ell(M, (.056, .020, -.240), (.020, .019, .030)), .012)
    return d, t

def tail(P):
    d = 1.
    for i in range(len(TAILP) - 1):
        r0, r1 = .020 - .003 * i, .017 - .003 * i
        d = np.minimum(d, cone(P, TAILP[i], TAILP[i + 1], r0, r1)) if i else cone(P, TAILP[i], TAILP[i + 1], r0, r1)
    for a, b in (((0, .30, -.37), (.018, .28, -.40)), ((0, .24, -.40), (-.016, .22, -.43))):
        d = su(d, cone(P, a, b, .009, .0045), .008)                                           # ragged hairs
    return d

def shrooms(P):
    d = 1.
    for x, y, z, r in PUFF: d = np.minimum(d, ell(P, (x, y, z), (r, r * .88, r)))
    for b, t, r in CAPS:
        d = np.minimum(d, cone(P, b, t, .0085, .0075))
        d = np.minimum(d, ell(P, (t[0], t[1] + .004, t[2]), (r, r * .68, r)))
    return d

def field(P):
    b = cone(P, (0, .655, .135), (0, .650, -.215), .070, .060)                                # lean trunk
    b = su(b, ell(P, (0, .600, .130), (.064, .105, .080)), .05)                               # deep chest
    b = ss(b, ell(P, (0, .46, -.07), (.3, .065, .15)), .05)                                  # belly tucked up high
    b = su(b, cone(P, (0, .68, .17), (0, .82, .285), .050, .038), .04)                       # neck
    f, h = legs(P); b = su(b, f, .03); b = su(b, h, .035)
    b = su(b, tail(P), .022); b = su(b, head(P), .025)
    return su(b, shrooms(P), .013)

# ── colours: one scalar line per class (positive inside), cut crisp into the mesh ──
hx = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)])
CREAM, TAN, PUFFC, CAPC, STALK, PINK, NOSEC, PAW, CRUST = [hx(s) for s in ('#efe5d0', '#b0825a', '#f6f1df', '#56809f', '#d9ddd0', '#e8a7a2', '#2a2224', '#d8cdb8', '#8f8466')]
BLOBS = [((.030, .885, .290), .036), ((0, .862, .405), .028), ((0, .80, .250), .045), ((.030, .76, .220), .040), ((.068, .68, .100), .048),
         ((.068, .615, -.035), .052), ((.062, .64, -.200), .050), ((.072, .50, -.215), .040), ((.055, .40, .150), .028), ((.055, .10, .175), .022),
         ((.060, .23, -.265), .030), ((.040, .69, .03), .035)]
def classes(V):
    x, y, z = V.T; A = np.abs(x); M = np.c_[A, y, z]; out = []
    t = np.full(len(V), -1.)
    for c, r in BLOBS: t = np.maximum(t, r - np.linalg.norm(M - np.array(c), axis=1))
    out.append(np.minimum(t, np.where((z > .40) & (y < .84), -1., 1.)))                        # tan patches (not the muzzle's underside)
    out.append(.040 - y)                                                                     # pale paws
    out.append(np.minimum.reduce([y - backline(z) + .012, .070 - A, .27 - z, z + .335]))                                  # the crust under the mushrooms
    p = np.full(len(V), -1.)
    for px, py, pz, r in PUFF: p = np.maximum(p, r + .004 - np.linalg.norm(V - np.array((px, py, pz)), axis=1))
    out.append(np.minimum(p, y - backline(z) + .006))                                         # the puffballs
    s = np.full(len(V), -1.); c = np.full(len(V), -1.)
    for b, tp, r in CAPS:
        b, tp = np.array(b), np.array(tp); ax = tp - b; tt = np.clip(((V - b) @ ax) / (ax @ ax), 0, 1)
        s = np.maximum(s, .012 - np.linalg.norm(V - (b + tt[:, None] * ax), axis=1))
        c = np.maximum(c, np.minimum(r + .004 - np.linalg.norm((V - tp)[:, [0, 2]], axis=1), y - tp[1] + .001))
    out.append(np.minimum(s, y - backline(z) - .010)); out.append(c)                          # stalks, then the blue caps over them
    ax = EAR_T - EAR_A; ln = np.linalg.norm(ax); u = ax / ln; q = M - EAR_A; tt = (q @ u) / ln
    dd = V3(.45, 0, 1.); dd -= (dd @ u) * u; dd /= np.linalg.norm(dd); ww = np.cross(u, dd); half = .031 * np.clip(1 - np.clip(tt, 0, 1), 0, 1) ** .85
    out.append(np.minimum.reduce([half * .72 - np.abs(q @ ww), (q @ dd) + .002, (tt - .12) * ln, (.84 - tt) * ln]))   # ear insides
    out.append(.016 - np.sqrt(A ** 2 + ((y - NOSE[1]) * 1.2) ** 2 + (z - NOSE[2]) ** 2))       # nose
    return out
PAL = [TAN, PAW, CRUST, PUFFC, STALK, CAPC, PINK, NOSEC]

def surf_x(y, z):
    """march in from +x to the skin at (y, z)"""
    x = np.array([.2])
    for _ in range(80): x = x - np.clip(field(np.array([[x[0], y, z]]))[0], -.01, .01) * .9
    return float(x[0])

def eyes():
    """small dark almond eyes set on the sides of the skull, each with a catchlight"""
    def ball(c, r, col, sq=(1, 1, 1), nr=5, ns=10):
        v, f = [], []
        for a in range(nr + 1):
            for b in range(ns): t, u = np.pi * a / nr, 2 * np.pi * b / ns; v.append((c[0] + np.sin(t) * np.cos(u) * r * sq[0], c[1] + np.cos(t) * r * sq[1], c[2] + np.sin(t) * np.sin(u) * r * sq[2]))
        for a in range(nr):
            for b in range(ns): p, q = a * ns + b, a * ns + (b + 1) % ns; f += ([] if a == 0 else [(p, q, p + ns)]) + ([] if a == nr - 1 else [(q, q + ns, p + ns)])
        v, f = np.array(v), np.array(f); nn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); bad = ((v[f].mean(1) - v.mean(0)) * nn).sum(1) < 0; f[bad] = f[bad][:, ::-1]
        return v, f, np.tile((*np.round(255 * (np.array(col) / 255.) ** 2.2), 255), (len(v), 1))
    ey, ez = .872, .352; ex = surf_x(ey, ez); parts = []
    for s in (1, -1):
        parts.append(ball((s * (ex - .004), ey, ez), .0105, (22, 18, 20), (.55, .85, 1.2)))
        parts.append(ball((s * (ex + .0005), ey + .004, ez + .004), .0030, (250, 250, 246)))
    parts.append(ball((0, NOSE[1] + .002, NOSE[2] + .004), .0125, (40, 32, 34), (1.1, .85, .8)))
    V, F, C, o = [], [], [], 0
    for v, f, c in parts: V.append(v); F.append(f + o); C.append(c); o += len(v)
    return np.vstack(V), np.vstack(F), np.vstack(C)

def finish(V, F, path, eye):
    V = V.copy(); V[:, 1] = np.maximum(V[:, 1], 0)
    lab = np.full(len(F), -1)
    for k in range(len(PAL)):
        V, F, lab, side = cut(V, F, lab, classes(V)[k]); lab = np.where(side, k, lab)
    ep = .003
    N = np.stack([field(V + np.eye(3)[i] * ep) - field(V - np.eye(3)[i] * ep) for i in range(3)], -1); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    cols = np.array([PAL[k] if k >= 0 else CREAM for k in lab]); key, inv = np.unique(np.c_[F.ravel(), np.repeat(cols, 3, 0)], axis=0, return_inverse=True)
    VV, NN, CC = V[key[:, 0]], N[key[:, 0]], np.c_[key[:, 1:], np.full(len(key), 255)]; FF = inv.reshape(-1, 3)
    sh = np.clip(.5 + .5 * NN[:, 1], 0, 1)[:, None]
    for col, lo_, hi_ in ((CREAM, (214, 200, 176), (244, 236, 218)), (TAN, (160, 112, 72), (196, 150, 104)), (PUFFC, (214, 208, 186), (250, 247, 234))):
        g = (key[:, 1:] == col).all(1); CC[g, :3] = np.array(lo_) * (1 - sh[g]) + np.array(hi_) * sh[g]
    g = (key[:, 1:] == PUFFC).all(1)
    if g.any():                                                                              # each puffball darker low, where it sits in the crust
        P = np.array([q[:3] for q in PUFF]); r = np.array([q[3] for q in PUFF]); i = np.linalg.norm(VV[g][:, None] - P[None], axis=2).argmin(1)
        hgt = np.clip((VV[g][:, 1] - P[i, 1]) / r[i], -1, 1)[:, None]; CC[g, :3] = (CC[g, :3] * (.78 + .22 * (hgt + 1) / 2)).astype(int)
    eV, eF, eC = eye
    glb(path, dict(body=(VV, FF, CC, NN), eyes=(eV, eF, eC, normals(eV, eF)))); print('body tris', len(FF), 'verts', len(VV), 'eyes tris', len(eF))

if __name__ == '__main__':
    OUT = sys.argv[1]; TRIS = int(sys.argv[2]) if len(sys.argv) > 2 else TRIS
    import trimesh
    S.field = field
    print('puffs', len(PUFF), 'caps', len(CAPS))
    lo, hi, h = V3(-.16, -.03, -.58), V3(.16, 1.02, .52), float(os.environ.get("MARCH", ".0062"))
    V, F = surface(field, lo, hi, h); m = trimesh.Trimesh(V, F, process=False); print('raw', len(F), 'closed', m.is_watertight, 'parts', m.body_count)
    k = max(m.split(only_watertight=False), key=lambda c: len(c.faces)); V, F = k.vertices, k.faces
    t = decimate(V, F, TRIS); print('dec', len(t.faces), 'closed', t.is_watertight, 'parts', t.body_count, t.bounds.round(3).tolist())
    finish(np.array(t.vertices), np.array(t.faces), OUT, eyes())
