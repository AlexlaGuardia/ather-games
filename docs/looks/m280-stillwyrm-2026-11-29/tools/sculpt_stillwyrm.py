"""BETA M280: THE STILLWYRM, Alex's own dev Legendary (an unrecorded Rinn-kin of the Ather's calm deep, Magii #19813), sculpted in
code off the LOCKED concept /root/athernyx/assets/manamals/locked/stillwyrm.png (look A: pearl mist; looked at, not traced, never
uploaded). Canon (glossary.md): "a long limbless pearl-white water serpent with misty ribbon fins and teal light along its sides";
CANON_GAPS: "frond crest and barbels; no horn, no orbs, no wing-ears". The concept's two hanging arm-shapes are read as RIBBON FINS
(pectoral), so the body stays limbless as canon says.
The pose is the concept's: the neck raised upright, the body sweeping down to the ground and back, the tail curling to its left with
the feathered fin rising at the end. On the Mana'mal machinery (m274 Drifthorn / Rootback, vulnyx v2 helpers), but a SERPENT field:
a round tube swept down a catmull spine (SP, which rig_stillwyrm.py reads for its spine chain), ribbon fins as thin oriented
ellipsoids. glb: y 0..1 (1 = the crest tips), +z = its face, +x = its left, raw sRGB in COLOR_0; the unlit `eyes` part = the eyes.
    python sculpt_stillwyrm.py <out.glb> [tris]
"""
import sys, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../../vulnyx-2026-11-24/tools'))
import sculpt_v2 as S
from marching import surface
from sculpt_v2 import cone, ell, su, ss, V3, cut, glb, normals, decimate, catmull
TRIS = 9000

# ── the spine: (x, y, z, radius), head end first. rig_stillwyrm.py takes its joints off this list. ──
SP = [(0, .875, .035, .030), (0, .80, .005, .033), (0, .70, -.012, .039), (0, .58, -.020, .050), (0, .46, -.025, .064),
      (0, .34, -.040, .076), (0, .22, -.090, .083), (0, .13, -.180, .086), (0, .092, -.310, .088), (0, .086, -.460, .085),
      (.015, .080, -.620, .080), (.040, .072, -.780, .072), (.085, .064, -.930, .063), (.150, .055, -1.06, .053),
      (.230, .047, -1.16, .043), (.320, .042, -1.22, .034), (.410, .048, -1.245, .026), (.480, .072, -1.225, .019), (.530, .108, -1.185, .014)]
SC = catmull(SP, 4)                      # dense samples (x, y, z, r)
TAN = np.gradient(SC[:, :3], axis=0); TAN /= np.linalg.norm(TAN, axis=1, keepdims=True)
DOR = -np.cross(TAN, [1, 0, 0]); DOR /= np.maximum(np.linalg.norm(DOR, axis=1, keepdims=True), 1e-9)   # the back: -z up the neck, +y along the ground
LAT = np.cross(TAN, DOR)

def frame(u, v):
    u = np.array(u, float); u /= np.linalg.norm(u); v = np.array(v, float); v = v - (v @ u) * u; v /= np.linalg.norm(v); return np.stack([u, v, np.cross(u, v)], 1)
def ribbon(P, a, b, w, t, up):
    """a ribbon fin: an ellipsoid long along a->b, `w` wide toward `up`, `t` thin"""
    a, b = V3(*a), V3(*b); return ell(P, (a + b) / 2, (np.linalg.norm(b - a) / 2, w, t), frame(b - a, up))

def tube(P):
    d = np.full(P.shape[:-1], 1e9)
    for i in range(len(SC) - 1): d = np.minimum(d, cone(P, SC[i, :3], SC[i + 1, :3], SC[i, 3], SC[i + 1, 3]))
    return d

def head(P):
    M = np.stack([np.abs(P[..., 0]), P[..., 1], P[..., 2]], -1)
    d = ell(P, (0, .900, .050), (.038, .034, .048))                                   # small smooth cranium
    d = su(d, ell(P, (0, .887, .100), (.023, .019, .040)), .02)                        # the long gentle snout
    d = su(d, ell(M, (.020, .880, .060), (.020, .022, .030)), .02)                     # soft cheeks into the jaw
    return d

def crest(P):
    """the coral frond crest: tall tendrils swept up and back off the crown, finer fronds out to the sides"""
    M = np.stack([np.abs(P[..., 0]), P[..., 1], P[..., 2]], -1); d = np.full(P.shape[:-1], 1e9)
    for pts, r0, r1 in ((((.014, .925, .040), (.026, .960, .020), (.034, 1.000, .002)), .010, .006),
                        (((.024, .918, .022), (.046, .955, -.010), (.060, .985, -.030)), .009, .006),
                        (((.032, .905, .012), (.070, .925, -.025), (.098, .930, -.050)), .008, .006),
                        (((.034, .890, .010), (.068, .885, -.030), (.092, .872, -.058)), .008, .006),
                        (((.004, .930, .010), (.006, .965, -.025), (.010, .990, -.050)), .009, .006)):
        a, b, c = pts; rm = (r0 + r1) / 2; d = np.minimum(d, su(cone(M, a, b, r0, rm), cone(M, b, c, rm, r1), .006))
    return d

def barbels(P):
    M = np.stack([np.abs(P[..., 0]), P[..., 1], P[..., 2]], -1)
    d = cone(M, (.016, .882, .128), (.036, .862, .150), .0072, .0066); return su(d, cone(M, (.036, .862, .150), (.058, .818, .152), .0066, .0062), .004)

def fins(P):
    M = np.stack([np.abs(P[..., 0]), P[..., 1], P[..., 2]], -1)
    # pectoral ribbon fins, hanging down the chest where the concept draws its arm-shapes
    d = ribbon(M, (.050, .455, .010), (.066, .315, .052), .024, .0095, (0, 0, 1))
    d = su(d, ribbon(M, (.064, .350, .045), (.072, .262, .020), .016, .008, (0, 0, 1)), .01)
    # the dorsal ribbon: a low misty fin along the back, from the nape down the body and out the tail
    for i in range(10, len(SC) - 6, 2):
        c = SC[i, :3] + DOR[i] * SC[i, 3] * .82; e = SC[i + 2, :3] + DOR[i + 2] * SC[i + 2, 3] * .82
        h = .022 if i < 30 else .026 * (1 - (i - 30) / (len(SC) - 30)) + .010
        d = su(d, ribbon(P, c, e, h, .0068, DOR[i]), .008)
    # the feathered tail fin: a fan of ribbons off the tip, in the tip's own upright plane
    tip = SC[-1, :3]; t = TAN[-1]; up = np.array([0, 1., 0]); up = up - (up @ t) * t; up /= np.linalg.norm(up)
    for ang, ln, w in ((-.55, .11, .020), (-.15, .15, .024), (.25, .17, .026), (.65, .15, .022), (1.05, .11, .018)):
        dd = np.cos(ang) * t + np.sin(ang) * up; d = su(d, ribbon(P, tip - t * .01, tip + dd * ln, w, .0075, np.cross(dd, np.cross(t, up))), .012)
    return d

def field(P):
    b = su(tube(P), head(P), .03)
    b = su(b, crest(P), .010); b = su(b, barbels(P), .006); return su(b, fins(P), .010)

# ── colours ──
hx = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)])
PEARL, PEACH, MINT, CORAL, TEAL, DARK = [hx(s) for s in ('#f1eee6', '#f2dcc8', '#bfe4dc', '#df8a70', '#6cc8c0', '#3a3a3a')]
def near(V):
    """per vertex: the nearest spine sample, and the offset's share along the back / the side"""
    k = np.argmin(((V[:, None, :] - SC[None, :, :3]) ** 2).sum(-1), 1); o = V - SC[k, :3]; n = np.maximum(np.linalg.norm(o, axis=1), 1e-9)
    return k, (o * DOR[k]).sum(1) / n, (o * LAT[k]).sum(1) / n
def classes(V):
    k, cd, cl = near(V); body = np.minimum(tube(V), head(V)); out = []
    out.append(np.where((k > 4) & (k < 30), -cd - .55, -1.))                                          # a peach blush down the throat and chest (the art), the rest pearl
    out.append(.17 - np.abs(np.abs(cl) - .97) * 3 - np.maximum(0, np.abs(cd) - .26) * 4 + np.where((k > 14) & (k < len(SC) - 6), 0, -1))   # the teal light along its sides
    out.append(body - fins(V) - .0005)                                                              # the misty fins
    out.append(np.minimum(tube(V), body) - crest(V) - .0005)                                        # the coral crest
    out.append(body - barbels(V) - .0005)                                                           # coral barbels
    return out
PAL = [PEACH, TEAL, MINT, CORAL, CORAL]

def eyes():
    """half-lidded almond eyes on the front of the face: a dark lid line, the deep teal eye, one catchlight"""
    parts = []
    def zsurf(X, Y):
        z = np.full(len(X), .30)
        for _ in range(80): z -= np.clip(field(np.stack([X, Y, z], -1)), -.01, .01) * .8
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
        c = V3(.0235, .9075)
        def almond(rx, ry, dx=0, dy=0, n=20, tilt=.28):
            t = np.linspace(0, 2 * np.pi, n, endpoint=False); y = np.sin(t) * ry * np.where(np.sin(t) > 0, .55, 1.)     # flat-topped: half-lidded
            p = np.c_[np.cos(t) * rx, y]; R = np.array([[np.cos(tilt), -np.sin(tilt)], [np.sin(tilt), np.cos(tilt)]]); p = p @ R.T + c + (dx, dy); p[:, 0] *= s; return p
        patch(almond(.0125, .0085), (40, 44, 48), .0020)                                          # lid line
        patch(almond(.0100, .0065, 0, -.0006), (38, 92, 96), .0032)                               # deep teal eye
        patch(almond(.0055, .0045, .0012, -.0008), (14, 22, 26), .0042)                           # pupil
        patch(almond(.0020, .0020, -.0030, .0004, 8, 0), (250, 252, 248), .0052, 1)              # catchlight
    V, F, C, o = [], [], [], 0
    for P, f, col in parts: V.append(P); F.append(f + o); C.append(np.tile((*np.round(255 * (np.array(col) / 255.) ** 2.2), 255), (len(P), 1))); o += len(P)
    return np.vstack(V), np.vstack(F), np.vstack(C)

def finish(V, F, path, eye):
    V = V.copy(); V[:, 1] = np.maximum(V[:, 1], 0)
    lab = np.full(len(F), -1)
    for k in range(len(PAL)):
        V, F, lab, side = cut(V, F, lab, classes(V)[k]); lab = np.where(side, k, lab)
    ep = .003
    N = np.stack([field(V + np.eye(3)[i] * ep) - field(V - np.eye(3)[i] * ep) for i in range(3)], -1); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    cols = np.array([PAL[k] if k >= 0 else PEARL for k in lab]); key, inv = np.unique(np.c_[F.ravel(), np.repeat(cols, 3, 0)], axis=0, return_inverse=True)
    VV, NN, CC = V[key[:, 0]], N[key[:, 0]], np.c_[key[:, 1:], np.full(len(key), 255)]; FF = inv.reshape(-1, 3)
    g = (key[:, 1:] == PEARL).all(1); sh = np.clip(.5 + .5 * NN[:, 1], 0, 1)[:, None]                  # pearl: a cool blue-grey under, warm white on top
    CC[g, :3] = np.array([206, 216, 214]) * (1 - sh[g]) + np.array([248, 245, 236]) * sh[g]
    m = (key[:, 1:] == MINT).all(1); w = np.clip((VV[:, 1] - .05) * 3, 0, 1)                           # fins: mist-pale, a little deeper teal at the roots
    CC[m, :3] = (np.array([150, 205, 196]) * (1 - w[m, None] * 0) * .35 + np.array([206, 238, 230]) * .65).astype(int)
    eV, eF, eC = eye
    glb(path, dict(body=(VV, FF, CC, NN), eyes=(eV, eF, eC, normals(eV, eF)))); print('body tris', len(FF), 'verts', len(VV), 'eyes tris', len(eF))

def decimate_fins(V, F, n):
    """sculpt_v2.decimate, then (the thin ribbon fins pinch shut under hard decimation) the first one-piece result even if a fin
    edge is not closed: the rig + three.js need neither"""
    try: return decimate(V, F, n)
    except SystemExit: pass
    import trimesh, fast_simplification as fs
    for agg in (3, 4, 5):
        v, f = fs.simplify(np.asarray(V, np.float32), np.asarray(F, np.int32), target_count=n, agg=agg); t = trimesh.Trimesh(v, f, process=False); t.merge_vertices()
        print('try agg', agg, len(t.faces), 'closed', t.is_watertight, 'parts', t.body_count)
        if t.body_count == 1: return t
    raise SystemExit('no one-piece decimation')

if __name__ == '__main__':
    OUT = sys.argv[1]; TRIS = int(sys.argv[2]) if len(sys.argv) > 2 else TRIS
    import trimesh
    S.field = field
    lo, hi, h = V3(-.13, -.03, -1.42), V3(.70, 1.012, .20), .0058
    raw = os.environ.get('SW_RAW')                       # a cache of the marched surface (3-4 min): set it to re-colour / re-decimate fast
    if raw and os.path.exists(raw): z = np.load(raw); V, F = z['V'], z['F']
    else:
        V, F = surface(field, lo, hi, h)
        if raw: np.savez(raw, V=V, F=F)
    m = trimesh.Trimesh(V, F, process=False); print('raw', len(F), 'closed', m.is_watertight, 'parts', m.body_count)
    sp = m.split(only_watertight=False); print('pieces', sorted((len(c.faces) for c in sp), reverse=True)[:8])
    k = max(sp, key=lambda c: len(c.faces)); V, F = k.vertices, k.faces
    t = decimate_fins(V, F, TRIS); print('dec', len(t.faces), 'closed', t.is_watertight, 'parts', t.body_count, t.bounds.round(3).tolist())
    finish(np.array(t.vertices), np.array(t.faces), OUT, eyes())
