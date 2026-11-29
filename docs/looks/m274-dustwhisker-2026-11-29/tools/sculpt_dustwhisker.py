"""BETA M274: DUSTWHISKER, the Farming @15 Mana'mal that settles in the back corner of the Farm room, sculpted in code off the LOCKED
concept /root/athernyx/assets/manamals/locked/dustwhisker.png (athernyx 174f340; looked at, not traced, never uploaded) and canon
(manamals.md: a small rabbit, ears twitch toward mana, faint iridescent fur): an upright fluffy rabbit, cream with a white front, a big
round head, big dark eyes, pink nose, blush cheeks, two short pointed tufted ears up top (pink inside) and two long lop ears hanging
to the hips whose lower half takes a rainbow sheen, forepaws held at the chest, long hind feet, a fluffy tail.
The Vulnyx v2 machinery (vulnyx-2026-11-24/tools/sculpt_v2.py). glb: y 0..1 (1 = the upright ear tips), +z = its face, +x = its left,
raw sRGB bytes in COLOR_0. The `eyes` part (unlit) = the eyes, catchlights and the mouth line.
    python sculpt_dustwhisker.py <out.glb> [tris]
"""
import sys, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../../vulnyx-2026-11-24/tools'))
import sculpt_v2 as S
from marching import surface
from sculpt_v2 import cone, ell, su, ss, V3, cut, glb, normals
TRIS = 5200

# ── landmarks (rig_dustwhisker.py reads these) ──
HEAD_C, HEAD_R = (0, .600, .030), (.134, .116, .120)
NOSE = V3(0, .574, .150)
EYE = V3(.056, .618)                                         # eye centre (x, y) on the face
EAR_A, EAR_T = V3(.052, .680, -.010), V3(.098, .998, -.035)  # the upright ear: root, tip
LOP_A, LOP_T = V3(.108, .640, .030), V3(.200, .250, .070)    # the lop ear: root, tip
ARM_A, ARM_B = V3(.080, .450, .060), V3(.056, .350, .132)    # shoulder, forepaw
FOOT = V3(.088, .030, .030)                                  # the hind foot centre (x mirrored)
TAIL = V3(0, .150, -.135)

def blade(P, A, T, dvec, half, dep, scoop=0.):
    """a flat ear blade from A to T, its flat side facing dvec; half(t) = the half-width, dep = the half-thickness.
    returns (body, scoop) distances (scoop < 0 = the cupped front, cut out by ss)"""
    ax = T - A; ln = np.linalg.norm(ax); u = ax / ln; q = P - A
    d = V3(*dvec); d = d - (d @ u) * u; d /= np.linalg.norm(d); w = np.cross(u, d)
    t = (q @ u) / ln; x, z = q @ w, q @ d; tc = np.clip(t, 0, 1); hw = half(tc) + .003
    k = np.sqrt((x / hw) ** 2 + (z / dep) ** 2); body = (k - 1) * np.minimum(hw, dep) * .9
    body = np.maximum(body, np.maximum(t - 1.0, -.20 - t) * ln)
    if not scoop: return body, None
    s = np.sqrt((x / np.maximum(hw * .64, .003)) ** 2 + ((z - dep * 1.1) / np.maximum(dep * .95, .003)) ** 2)
    return body, np.maximum((s - 1) * dep, np.maximum(.14 - t, t - .84) * ln)
EAR_HALF = lambda t: .046 * np.clip(1 - t, 0, 1) ** .9 * np.clip(t * 3 + .55, 0, 1)
LOP_HALF = lambda t: .024 + .038 * np.sin(np.pi * np.clip(t * .92, 0, 1)) ** .7 * np.clip(1.1 - t, 0, 1) ** .25 - .014 * np.clip((t - .9) / .1, 0, 1)
EAR_D, LOP_D = (.30, 0, 1.), (1., 0, .70)

def mirror(P): return np.stack([np.abs(P[..., 0]), P[..., 1], P[..., 2]], -1)
def earf(P):
    e, sc = blade(mirror(P), EAR_A, EAR_T, EAR_D, EAR_HALF, .011, 1)
    for a, b in (((.070, .955, -.026), (.092, 1.0, -.040)), ((.090, .94, -.030), (.112, .985, -.046))):
        e = su(e, cone(mirror(P), a, b, .008, .005), .007)                                    # the tufted tip
    return ss(e, sc, .005)
def lopf(P): return blade(mirror(P), LOP_A, LOP_T, LOP_D, LOP_HALF, .012)[0]
def headf(P):
    M = mirror(P)
    d = ell(M, HEAD_C, HEAD_R)
    d = su(d, ell(M, (.050, .565, .095), (.050, .042, .045)), .03)                           # cheek pads
    d = su(d, ell(M, (0, .560, .118), (.030, .028, .030)), .02)                               # the little muzzle
    for a, b in (((.105, .560, .060), (.150, .540, .060)), ((.108, .600, .040), (.150, .590, .030)), ((.010, .700, .050), (.020, .745, .065)), ((.030, .695, .030), (.050, .735, .030))):
        d = su(d, cone(M, a, b, .011, .005), .012)                                           # cheek + crown tufts
    return d
def armf(P): M = mirror(P); return su(cone(M, ARM_A, ARM_B, .032, .025), ell(M, ARM_B + V3(0, -.006, .006), (.028, .023, .027)), .012)
def footf(P):
    M = mirror(P)
    d = ell(M, FOOT, (.046, .034, .100))
    for dx in (-.022, 0, .022): d = su(d, ell(M, FOOT + V3(dx, -.008, .088), (.016, .018, .022)), .01)   # toes
    return d
def bodyf(P):
    M = mirror(P)
    d = ell(P, (0, .245, -.005), (.140, .165, .130))                                          # the round belly
    d = su(d, ell(P, (0, .400, .010), (.108, .120, .098)), .06)                              # chest
    d = su(d, ell(M, (.085, .135, -.020), (.072, .100, .110), S.rx(.20)), .05)                # haunches
    d = su(d, ell(P, (0, .330, .075), (.075, .110, .055)), .03)                               # fluffy front
    for a, b in (((.035, .300, .118), (.030, .255, .135)), ((0, .320, .124), (0, .270, .142)), ((.060, .350, .095), (.068, .305, .118))):
        d = su(d, cone(M, a, b, .013, .006), .012)                                            # chest fluff
    return d
def tailf(P):
    d = ell(P, TAIL, (.055, .050, .050))
    for a, b in (((0, .17, -.17), (0, .19, -.205)), ((.03, .14, -.16), (.05, .13, -.195)), ((-.03, .14, -.16), (-.05, .13, -.195))): d = su(d, cone(P, a, b, .013, .006), .012)
    return d

def field(P):
    b = bodyf(P); b = su(b, footf(P), .03); b = su(b, tailf(P), .02); b = su(b, armf(P), .018)
    b = su(b, headf(P), .045); b = su(b, earf(P), .016)
    return su(b, lopf(P), .012)

# ── colours ──
hx = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)])
CREAM, WHITE, PINK, LOPC, BLUSH, NOSEC, PAW = [hx(s) for s in ('#f1e1bc', '#fbf6e8', '#f0b4b8', '#fe01fe', '#f2a08e', '#e06f78', '#e6d2ac')]
def lop_t(V):
    """per point: (t along the lop ear 0..1, u across it -1..1) of the nearer lop"""
    M = mirror(V); ax = LOP_T - LOP_A; ln = np.linalg.norm(ax); u = ax / ln; q = M - LOP_A
    d = V3(*LOP_D); d = d - (d @ u) * u; d /= np.linalg.norm(d); w = np.cross(u, d); t = (q @ u) / ln
    return t, (q @ w) / (LOP_HALF(np.clip(t, 0, 1)) + .003)
_surf = {}
def surf_pt(c, dirn):
    """march from c along dirn to the skin"""
    p = np.array(c, float); dirn = np.array(dirn, float) / np.linalg.norm(dirn)
    for _ in range(90): p = p + dirn * np.clip(field(p[None])[0], -.01, .01) * .9
    return p
def classes(V):
    M = mirror(V); x, y, z = V.T; out = []
    out.append(np.maximum(-ell(V, (0, .310, .095), (.098, .190, .080)), -ell(M, (.024, .552, .126), (.052, .036, .050))))   # white front + muzzle
    out.append(np.minimum(.022 - y, .14 - z))                                                 # soles / toes
    out.append(np.where((y < ARM_B[1] + .03) & (z > ARM_B[2] - .02), -armf(V) - .002, -1.))                     # forepaw tips
    ax = EAR_T - EAR_A; ln = np.linalg.norm(ax); u = ax / ln; q = M - EAR_A; tt = (q @ u) / ln
    dd = V3(*EAR_D); dd -= (dd @ u) * u; dd /= np.linalg.norm(dd); ww = np.cross(u, dd)
    out.append(np.minimum.reduce([EAR_HALF(np.clip(tt, 0, 1)) * .66 - np.abs(q @ ww), (q @ dd) + .002, (tt - .14) * ln, (.80 - tt) * ln]))   # ear insides
    t, _ = lop_t(V); out.append(np.minimum(-lopf(V) + .004 + .0 * t, (t - .46) * .4))       # the rainbow lower half of the lops
    if 'b' not in _surf: _surf['b'] = surf_pt((.075, .572, 0), (0, 0, 1)); _surf['n'] = surf_pt((0, .574, .3), (0, 0, -1))
    out.append(.024 - np.linalg.norm((M - _surf['b']) * (1, 1.25, 1), axis=1))               # blush
    out.append(.012 - np.linalg.norm((M - _surf['n']) * (1, 1.35, 1), axis=1))               # nose
    return out
PAL = [WHITE, PAW, PAW, PINK, LOPC, BLUSH, NOSEC]
RAINBOW = np.array([[238, 120, 108], [246, 178, 102], [240, 226, 128], [150, 214, 150], [128, 182, 228], [184, 150, 222]], float)

def eyes():
    """big glossy dark eyes, a coloured iris ring, two catchlights; a tiny mouth under the nose"""
    parts = []
    def zsurf(X, Y):
        z = np.full(len(X), .30)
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
        def disc(r, dx, dy, ry=1.12, n=18):
            t = np.linspace(0, 2 * np.pi, n, endpoint=False); p = np.c_[np.cos(t) * r, np.sin(t) * r * ry] + EYE + (dx, dy); p[:, 0] *= s; return p
        patch(disc(.0300, 0, 0, 1.12, 22), (40, 32, 30), .003)                                     # ink rim
        patch(disc(.0255, 0, -.002), (70, 104, 100), .0042)                                        # the teal-brown iris
        patch(disc(.0185, 0, .002), (12, 12, 14), .0054)                                           # pupil
        patch(disc(.0075, -.008 * s, .011, 1, 10), (255, 255, 250), .0064, 1)                     # catchlights
        patch(disc(.0038, .008 * s, -.010, 1, 8), (222, 230, 232), .0066, 1)
    for s in (1, -1):
        t = np.linspace(0, 2 * np.pi, 10, endpoint=False)
        patch(np.c_[s * .007 + np.cos(t) * .0075, .551 + np.sin(t) * .0018 - .002 * np.abs(np.cos(t))], (120, 70, 66), .003, 2)   # the little w-mouth
    V, F, C, o = [], [], [], 0
    for P, f, col in parts: V.append(P); F.append(f + o); C.append(np.tile((*np.round(255 * (np.array(col) / 255.) ** 2.2), 255), (len(P), 1))); o += len(P)
    return np.vstack(V), np.vstack(F), np.vstack(C)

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
            if len(t.faces) < n * 1.4 and t.is_watertight and t.is_winding_consistent and t.body_count == 1: print('agg', agg, k, 'bad', len(bad)); return t
    raise SystemExit('no closed decimation')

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
    for col, lo_, hi_ in ((CREAM, (222, 200, 160), (248, 234, 202)), (WHITE, (232, 224, 206), (253, 250, 240))):
        g = (key[:, 1:] == col).all(1); CC[g, :3] = np.array(lo_) * (1 - sh[g]) + np.array(hi_) * sh[g]
    g = (key[:, 1:] == LOPC).all(1)
    if g.any():                                                                              # the rainbow sheen: hue across the lop, fading in down its length
        t, u = lop_t(VV[g]); s = np.where(VV[g][:, 0] > 0, 1, -1)
        h = np.clip((u * s * -1 + 1) / 2, 0, 1) * (len(RAINBOW) - 1); i = np.minimum(h.astype(int), len(RAINBOW) - 2); f = (h - i)[:, None]
        rb = RAINBOW[i] * (1 - f) + RAINBOW[i + 1] * f; m = np.clip((t - .46) / .30, 0, 1)[:, None] * .85
        CC[g, :3] = np.array([246, 232, 204]) * (1 - m) + rb * m
    eV, eF, eC = eye
    glb(path, dict(body=(VV, FF, CC, NN), eyes=(eV, eF, eC, normals(eV, eF)))); print('body tris', len(FF), 'verts', len(VV), 'eyes tris', len(eF))

if __name__ == '__main__':
    OUT = sys.argv[1]; TRIS = int(sys.argv[2]) if len(sys.argv) > 2 else TRIS
    import trimesh
    S.field = field
    lo, hi, h = V3(-.27, -.03, -.26), V3(.27, 1.03, .26), float(os.environ.get("MARCH", ".0065"))
    V, F = surface(field, lo, hi, h); m = trimesh.Trimesh(V, F, process=False); print('raw', len(F), 'closed', m.is_watertight, 'parts', m.body_count)
    k = max(m.split(only_watertight=False), key=lambda c: len(c.faces)); V, F = k.vertices, k.faces
    t = decimate(V, F, TRIS); print('dec', len(t.faces), 'closed', t.is_watertight, 'parts', t.body_count, t.bounds.round(3).tolist())
    finish(np.array(t.vertices), np.array(t.faces), OUT, eyes())
