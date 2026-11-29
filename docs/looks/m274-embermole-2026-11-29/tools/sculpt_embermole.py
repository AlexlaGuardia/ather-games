"""BETA M274: EMBERMOLE, the Prospecting @100 Mana'mal (Gemsense; now and then a gem), sculpted in code off the LOCKED concept
/root/athernyx/assets/manamals/locked/embermole.png (athernyx be3d47f; looked at, not traced, never uploaded) and canon (world/manamals.md:
"Mole, small, fur radiates warmth, leaves warm tunnels"; companion.ts: "a mole whose fur radiates warmth"): a small round hunched mole on
four short legs, spiky charcoal fur flecked all over with glowing ember spots, a tan chin and chest, a pointed pink nose, big shiny black
eyes with an amber rim, small pointed ears (pink inside), big pink-clawed paws, a long thin tail lying along the ground.
The Vulnyx v2 machinery (vulnyx-2026-11-24/tools/sculpt_v2.py). glb: y 0..~1 (1 = the ear tips / fur top), +z = its face, +x = its left,
raw sRGB bytes in COLOR_0. The `eyes` part (unlit) = the eyes, catchlights AND the ember spots (unlit orange, hot-yellow at the centre,
so they read aglow: the Tuskroot-tusk trick).
    python sculpt_embermole.py <out.glb> [tris]
"""
import sys, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../../vulnyx-2026-11-24/tools'))
import sculpt_v2 as S
from marching import surface
from sculpt_v2 import cone, ell, su, ss, V3, cut, glb, normals
TRIS = 5200

# ── landmarks (rig_embermole.py reads these) ──
BODY_C, BODY_R = V3(0, .400, -.060), V3(.360, .340, .400)
HEAD_C, HEAD_R = V3(0, .600, .200), V3(.240, .210, .220)
SNOUT_A, SNOUT_B = V3(0, .550, .360), V3(0, .530, .520)
NOSE = V3(0, .532, .530)
EYE = V3(.112, .652)                                         # eye centre (x, y) on the face
EAR_A, EAR_T = V3(.165, .770, .110), V3(.250, .880, .070)    # the ear: root, tip
SHOULDER, FPAW = V3(.200, .290, .200), V3(.220, .045, .320)  # front leg: top, paw centre
HIP, HPAW = V3(.250, .170, -.120), V3(.270, .040, -.010)     # hind leg: top, paw centre
TAIL = [V3(0, .160, -.420), V3(.060, .070, -.580), V3(.220, .040, -.720), V3(.420, .035, -.740), V3(.560, .040, -.680)]
TAIL_RAD = [.050, .040, .030, .024, .016]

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
EAR_HALF = lambda t: .058 * np.clip(1 - t, 0, 1) ** .8 * np.clip(t * 3 + .6, 0, 1)
EAR_D = (.30, .10, 1.)

_rng = np.random.default_rng(2741)
def _sphere(n):
    v = _rng.normal(size=(n, 3)); return v / np.linalg.norm(v, axis=1, keepdims=True)
def _spikes():
    """spiky fur tufts over the back, sides and crown (not the tan chest / face), swept back and a little down"""
    out = []
    for nrm in _sphere(400):
        if nrm[1] < -.10 or nrm[2] > .30 or len(out) >= 78: continue
        base = BODY_C + BODY_R * nrm * .93; d = nrm + V3(0, .10, -.40); d /= np.linalg.norm(d)
        out.append((base, base + d * _rng.uniform(.06, .12), _rng.uniform(.024, .032)))
    k = 0
    for nrm in _sphere(400):
        if nrm[1] < .15 or nrm[2] > .05 or k >= 18: continue
        base = HEAD_C + HEAD_R * nrm * .92; d = nrm + V3(0, .15, -.45); d /= np.linalg.norm(d)
        out.append((base, base + d * _rng.uniform(.05, .09), _rng.uniform(.022, .028))); k += 1
    return out
SPIKES = _spikes()
def spikef(P):
    d = 1e9
    for a, b, r in SPIKES: d = np.minimum(d, cone(P, a, b, r, .007))
    return d

def headf(P):
    M = mirror(P)
    d = ell(P, HEAD_C, HEAD_R)
    d = su(d, ell(M, (.110, .560, .300), (.090, .070, .080)), .05)                           # cheeks
    d = su(d, cone(P, SNOUT_A, SNOUT_B, .080, .040), .05)                                     # the pointed snout
    d = su(d, ell(P, NOSE, (.050, .042, .040)), .015)                                         # the nose tip
    return d
def earf(P):
    e, sc = blade(mirror(P), EAR_A, EAR_T, EAR_D, EAR_HALF, .016, 1)
    return ss(e, sc, .005)
def _claws(M, paw, z0, z1, y1):
    d = 1e9
    for dx in (-.045, -.015, .015, .045): d = np.minimum(d, cone(M, paw + V3(dx, -.005, z0), paw + V3(dx * 1.25, y1, z1), .016, .004))
    return d
def clawf(P):
    M = mirror(P)
    return np.minimum(_claws(M, FPAW, .060, .135, -.033), _claws(M, HPAW, .070, .130, -.030))
def flegf(P):
    M = mirror(P)
    d = su(cone(M, SHOULDER, FPAW + V3(0, .02, -.01), .080, .060), ell(M, FPAW, (.075, .040, .085)), .03)
    return su(d, _claws(M, FPAW, .060, .135, -.033), .01)
def hlegf(P):
    M = mirror(P)
    d = su(cone(M, HIP, HPAW + V3(0, .02, -.02), .075, .058), ell(M, HPAW, (.070, .036, .095)), .03)
    return su(d, _claws(M, HPAW, .070, .130, -.030), .01)
def bodyf(P):
    M = mirror(P)
    d = ell(P, BODY_C, BODY_R)
    d = su(d, ell(M, (.240, .220, -.160), (.150, .170, .190)), .06)                          # haunches
    d = su(d, ell(P, (0, .300, .150), (.250, .240, .200)), .06)                               # the round chest
    return d
def tailf(P):
    d = 1e9
    for k in range(len(TAIL) - 1): d = su(d, cone(P, TAIL[k], TAIL[k + 1], TAIL_RAD[k], TAIL_RAD[k + 1]), .02) if k else cone(P, TAIL[0], TAIL[1], TAIL_RAD[0], TAIL_RAD[1])
    return d

def field(P):
    b = bodyf(P); b = su(b, hlegf(P), .04); b = su(b, flegf(P), .04); b = su(b, tailf(P), .03)
    b = su(b, headf(P), .08); b = su(b, earf(P), .02)
    return su(b, spikef(P), .018)
COMP = [bodyf, flegf, hlegf, tailf, headf, earf, spikef]   # the rig sorts each vertex to the part whose field it sits on

# ── colours ──
hx = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)])
FUR, TAN, NOSEC, EARIN, CLAW, TAILC = [hx(s) for s in ('#22222a', '#c8955a', '#ee8f98', '#b8707c', '#d08a98', '#4a3a42')]
def classes(V):
    """later classes win (cut order)"""
    M = mirror(V); out = []
    out.append(-ell(V, (0, .290, .310), (.170, .230, .120)))                                 # the tan chest
    out.append(-ell(V, (0, .520, .360), (.200, .085, .120)))                                 # the tan chin / lower cheeks
    out.append(.004 - tailf(V))                                                              # the tail (bare, mauve-brown)
    out.append(-ell(V, NOSE + V3(0, 0, .005), (.058, .050, .050)))                           # the pink nose
    ax = EAR_T - EAR_A; ln = np.linalg.norm(ax); u = ax / ln; q = M - EAR_A; tt = (q @ u) / ln
    dd = V3(*EAR_D); dd -= (dd @ u) * u; dd /= np.linalg.norm(dd); ww = np.cross(u, dd)
    out.append(np.minimum.reduce([EAR_HALF(np.clip(tt, 0, 1)) * .62 - np.abs(q @ ww), (q @ dd) + .002, (tt - .12) * ln, (.80 - tt) * ln]))   # ear insides
    out.append(.005 - clawf(V))                                                              # pink claws
    return out
PAL = [TAN, TAN, TAILC, NOSEC, EARIN, CLAW]

def _grad(P, e=1e-3):
    g = np.stack([field(P + np.eye(3)[i] * e) - field(P - np.eye(3)[i] * e) for i in range(3)], -1); return g / np.linalg.norm(g, axis=-1, keepdims=True)
def _project(P, iters=60):
    for _ in range(iters): P = P - _grad(P) * np.clip(field(P), -.03, .03)[:, None]
    return P

def eyes():
    """big shiny black eyes with an amber rim and a catchlight, and the glowing ember spots all over the fur"""
    parts = []
    def zsurf(X, Y):
        z = np.full(len(X), .70)
        for _ in range(140): z -= np.clip(field(np.stack([X, Y, z], -1)), -.02, .02) * .8
        return z
    def patch(pts, col, dz, rings=3):
        pts = np.array(pts); c = pts.mean(0); n = len(pts); X = [c]
        for r in range(1, rings + 1): X += list(c + (pts - c) * r / rings)
        X = np.array(X); P = np.c_[X, zsurf(X[:, 0], X[:, 1])]; g = _grad(P); P = P + g * dz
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
        patch(disc(.0360, EYE, 1.08, 22), (26, 18, 16), .003)                                     # the big dark eye
        patch(disc(.0300, EYE + (0, -.001)), (178, 84, 24), .0042)                                # the amber rim
        patch(disc(.0240, EYE + (0, .001)), (10, 8, 8), .0052)                                    # pupil
        patch(disc(.0085, EYE + (-.010, .012), 1, 10), (255, 255, 250), .0062, 1)                # catchlight
        patch(disc(.0040, EYE + (.010, -.012), 1, 8), (255, 190, 120), .0062, 1)                 # a warm low glint
    # the ember spots: small streaks laid on the surface (spiky fur included), hot-yellow core to orange rim, unlit
    cand = []
    for nrm in _sphere(900):
        if nrm[1] < -.35 or (nrm[2] > .25 and nrm[1] < .45): continue                             # not the belly / tan chest
        cand.append(BODY_C + BODY_R * nrm * 1.25)
    for nrm in _sphere(300):
        if nrm[2] > .20 or nrm[1] < -.1: continue                                                  # the crown and the back of the head
        cand.append(HEAD_C + HEAD_R * nrm * 1.3)
    for s in (1, -1):
        for _ in range(7): q = _rng.uniform(.2, .8); cand.append(np.array([s, 1, 1]) * (HIP * (1 - q) + HPAW * q + V3(.09, .03, -.02)))
        for _ in range(5): q = _rng.uniform(.15, .6); cand.append(np.array([s, 1, 1]) * (SHOULDER * (1 - q) + FPAW * q + V3(.08, .03, 0)))
    C = np.array(cand); P = _project(C); ok = np.abs(field(P)) < 2e-3
    ok &= (headf(P) > .02) | (P[:, 2] < .32)                                                       # never on the face
    ok &= (tailf(P) > .01) & (clawf(P) > .02) & (earf(P) > .01) & (ell(P, (0, .290, .310), (.170, .230, .120)) > .01)
    P = P[ok]; keep = []
    for p in P:                                                                                    # spread them out
        if all(np.linalg.norm(p - q) > .045 for q in keep): keep.append(p)
        if len(keep) >= 120: break
    P = np.array(keep); G = _grad(P)
    for p, g in zip(P, G):
        down = V3(0, -1, -.4); down -= (down @ g) * g; down /= max(np.linalg.norm(down), 1e-6); side = np.cross(g, down)
        L, W = _rng.uniform(.020, .034), _rng.uniform(.009, .013); n = 8
        th = np.linspace(0, 2 * np.pi, n, endpoint=False)
        rim = p + g * .0045 + np.outer(np.cos(th) * L, down) + np.outer(np.sin(th) * W, side)
        Vs = np.vstack([p + g * .0055, rim]); F = np.array([(0, 1 + i, 1 + (i + 1) % n) for i in range(n)])
        nn = np.cross(Vs[F[:, 1]] - Vs[F[:, 0]], Vs[F[:, 2]] - Vs[F[:, 0]])
        if (nn @ g).sum() < 0: F = F[:, ::-1]
        hot = _rng.uniform(0, 1)
        parts.append((Vs, F, [np.array([255, 214, 110]) * hot + np.array([255, 170, 60]) * (1 - hot)] + [np.array([238, 104, 26])] * n))
    print('ember spots', len(P))
    V, F, Cs, o = [], [], [], 0
    for P_, f, cols in parts:
        V.append(P_); F.append(f + o); o += len(P_)
        Cs.append(np.c_[np.round(255 * (np.array(cols, float) / 255.) ** 2.2), np.full(len(P_), 255)])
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
    for col, lo_, hi_ in ((FUR, (20, 20, 27), (46, 44, 54)), (TAN, (176, 124, 66), (218, 170, 104)), (TAILC, (62, 48, 56), (96, 76, 84))):
        g = (key[:, 1:] == col).all(1); CC[g, :3] = np.array(lo_) * (1 - sh[g]) + np.array(hi_) * sh[g]
    g = (key[:, 1:] == FUR).all(1)                                                            # spike tips catch a warm ember tint
    if g.any():
        tip = np.clip((ell(VV[g], BODY_C, BODY_R) - .01) / .08, 0, 1) * (spikef(VV[g]) < .01); CC[g, :3] = CC[g, :3] * (1 - .35 * tip[:, None]) + np.array([120, 62, 30]) * .35 * tip[:, None]
    eV, eF, eC = eye
    glb(path, dict(body=(VV, FF, CC, NN), eyes=(eV, eF, eC, normals(eV, eF)))); print('body tris', len(FF), 'verts', len(VV), 'eyes tris', len(eF))

if __name__ == '__main__':
    OUT = sys.argv[1]; TRIS = int(sys.argv[2]) if len(sys.argv) > 2 else TRIS
    import trimesh
    S.field = field
    lo, hi, h = V3(-.46, -.03, -.84), V3(.64, 1.06, .62), float(os.environ.get("MARCH", ".0085"))
    V, F = surface(field, lo, hi, h); m = trimesh.Trimesh(V, F, process=False); print('raw', len(F), 'closed', m.is_watertight, 'parts', m.body_count)
    sp = m.split(only_watertight=False); print('part faces', sorted([len(c.faces) for c in sp])[::-1][:10]); k = max(sp, key=lambda c: len(c.faces)); V, F = k.vertices, k.faces
    t = decimate(V, F, TRIS); print('dec', len(t.faces), 'closed', t.is_watertight, 'parts', t.body_count, t.bounds.round(3).tolist())
    finish(np.array(t.vertices), np.array(t.faces), OUT, eyes())
