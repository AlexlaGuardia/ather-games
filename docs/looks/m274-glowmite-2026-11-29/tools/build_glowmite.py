"""BETA M274: GLOWMITE, the Prospecting @15 Mana'mal, a SWARM. Built in code off the LOCKED concept
/root/athernyx/assets/manamals/locked/glowmite.png (athernyx be3d47f; looked at, not traced, never uploaded) and canon (world/manamals.md:
"Firefly, tiny (swarm), bioluminescent, patterns seem like language"; companion.ts: "a firefly, its light patterned like language"):
a handful of round teal beetle-mites with big black eyes, two antennae, six thin legs, pale veined wings, the abdomen flecked with gold
specks that glow (the specks ride the UNLIT `eyes` part, the Embermole-spot trick).

THE CHEAPEST HONEST SWARM: one glb, one skin, SEVEN mites, each mite a rigid group on its own bone (+ two wing bones), so the whole swarm is
two draw calls (`body` toon + `eyes` unlit) and plays through the same MANAMAL_CLIPS pipeline as every other Mana'mal (no new code path):
  idle = a loose hovering cloud, each mite wandering its own little loop, wings a blur (6 Hz, 4 keys a beat)
  walk = the cloud draws in tighter and trails a touch behind the root, bobbing, noses down
  run  = the cloud streams out into a ribbon behind the root, low and fast
  sit  = the swarm SETTLES: every mite lands in a loose ring on the ground, wings folded back, now and then one flutters
  lie  = a tight resting clump on the ground, wings folded flat, barely moving
python build_glowmite.py -> ../glowmite-rigged.glb + ../glowmite-metrics.json. Authored in metres, written with 1 unit = the swarm's top."""
import sys, os, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../../rig-2026-11-24/tools')); sys.dont_write_bytecode = True
import numpy as np, rigcore as K
from rigcore import Pose
TAU = 2 * np.pi; rx, ry, rz = K.rx, K.ry, K.rz
rng = np.random.default_rng(2747)

# ── colours (body: raw sRGB bytes, the game linearises; eyes part: pre-linearised, it is drawn unlit) ──
TEAL_LO, TEAL_HI = np.array([22, 138, 142]), np.array([58, 200, 196])
HEAD_LO, HEAD_HI = np.array([18, 120, 128]), np.array([44, 178, 182])
LEG = np.array([24, 104, 116]); WING = np.array([226, 238, 222]); VEIN = np.array([150, 196, 176])
lin = lambda c: np.round(255 * (np.array(c, float) / 255.) ** 2.2)
EYE, SHINE = lin([12, 12, 18]), lin([255, 255, 255])
GOLD_HOT, GOLD = lin([255, 226, 120]), lin([240, 176, 52])

def ellipsoid(c, r, nu=10, nv=8):
    """a closed UV ellipsoid, outward winding"""
    V = [np.array([0, -1., 0])]
    for j in range(1, nv):
        ph = -np.pi / 2 + np.pi * j / nv
        for i in range(nu): th = TAU * i / nu; V.append(np.array([np.cos(ph) * np.sin(th), np.sin(ph), np.cos(ph) * np.cos(th)]))
    V.append(np.array([0, 1., 0])); V = np.array(V); F = []; top = len(V) - 1
    for i in range(nu): F.append((0, 1 + (i + 1) % nu, 1 + i))
    for j in range(nv - 2):
        a, b = 1 + j * nu, 1 + (j + 1) * nu
        for i in range(nu): i2 = (i + 1) % nu; F += [(a + i, a + i2, b + i2), (a + i, b + i2, b + i)]
    a = 1 + (nv - 2) * nu
    for i in range(nu): F.append((top, a + i, a + (i + 1) % nu))
    return c + V * r, np.array(F), V          # V (unit) = the normal direction before scaling
def tube(a, b, r0, r1, n=5):
    """an open-ended tapered tube a -> b with an end cap at b"""
    a, b = np.array(a, float), np.array(b, float); u = (b - a) / np.linalg.norm(b - a); t = np.cross(u, [0, 1, 0])
    if np.linalg.norm(t) < 1e-3: t = np.cross(u, [1, 0, 0])
    t /= np.linalg.norm(t); w = np.cross(u, t); th = TAU * np.arange(n) / n; ring = np.outer(np.cos(th), t) + np.outer(np.sin(th), w)
    V = np.vstack([a + ring * r0, b + ring * r1, [b + u * r1]]); F = []
    for i in range(n): i2 = (i + 1) % n; F += [(i, i2, n + i2), (i, n + i2, n + i), (n + i, n + i2, 2 * n)]
    return V, np.array(F)
def normals(V, F):
    n = np.zeros_like(V); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    for k in range(3): np.add.at(n, F[:, k], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)

# ── one mite, local frame: origin = its body centre, +z = its face, +x = its left. Metres. ──
ABD_C, ABD_R = np.array([0, 0, -.008]), np.array([.020, .019, .026])
HEAD_C, HEAD_R = np.array([0, .006, .024]), np.array([.0135, .013, .012])
HINGE = np.array([.009, .016, .004])            # the left wing's root (mirror for the right)
FOOT_Y = -.030                                  # the feet: a landed mite's centre sits FOOT_Y above the ground
def mite(s, seed):
    """-> body parts [(V, F, C, N, tag)], eye parts [(V, F, C, tag)]: tag 0 = the mite, 1 = left wing, 2 = right wing"""
    r = np.random.default_rng(seed); body, eyes = [], []
    def shade(N, lo, hi): k = np.clip(.5 + .5 * N[:, 1], 0, 1)[:, None]; return lo * (1 - k) + hi * k
    V, F, U = ellipsoid(ABD_C, ABD_R, 11, 8); N = U / ABD_R; N /= np.linalg.norm(N, axis=1, keepdims=True); body.append((V, F, shade(N, TEAL_LO, TEAL_HI), N, 0))
    V, F, U = ellipsoid(HEAD_C, HEAD_R, 9, 7); N = U / HEAD_R; N /= np.linalg.norm(N, axis=1, keepdims=True); body.append((V, F, shade(N, HEAD_LO, HEAD_HI), N, 0))
    for x in (1, -1):
        for k, (sh, ft) in enumerate((((.011, -.008, .012), (.026, -.030, .030)), ((.013, -.010, -.002), (.032, -.030, -.004)), ((.011, -.009, -.016), (.026, -.030, -.036)))):
            kn = ((sh[0] + ft[0]) / 2 * 1.25, -.006, (sh[2] + ft[2]) / 2)            # a little knee, up and out
            for a, b in ((sh, kn), (kn, ft)):
                V, F = tube(np.array(a) * (x, 1, 1), np.array(b) * (x, 1, 1), .0018, .0013, 4); body.append((V, F, np.tile(LEG, (len(V), 1)), normals(V, F), 0))
        V, F = tube((x * .004, .016, .030), (x * .011, .033, .040), .0012, .0009, 4); body.append((V, F, np.tile(LEG, (len(V), 1)), normals(V, F), 0))
        V, F, U = ellipsoid(np.array([x * .011, .033, .040]), np.array([.0022] * 3), 5, 4); body.append((V, F, np.tile(LEG, (len(V), 1)), U, 0))
        # the wing: a thin veined blade from the hinge out, up and back; both faces drawn (it is a closed slab)
        L, W = .046 * (1 + .1 * r.uniform(-1, 1)), .020
        V, F, U = ellipsoid(np.zeros(3), np.array([L / 2, .0012, W / 2]), 10, 4)
        vein = np.abs(U[:, 2]) < .18                                                    # a darker midrib along the blade
        C = np.where(vein[:, None], VEIN, WING).astype(float) * (.92 + .08 * np.clip(U[:, 1], 0, 1))[:, None]
        R = rz(.38) @ ry(.30)                                                          # tilted up, swept back
        V = (V + [L / 2, 0, 0]) @ R.T; N = (U / [L / 2, .0012, W / 2]) @ R.T; N /= np.linalg.norm(N, axis=1, keepdims=True)
        if x < 0: V = V * [-1, 1, 1]; N = N * [-1, 1, 1]; F = F[:, ::-1]
        body.append((V + HINGE * (x, 1, 1), F, C, N, 1 if x > 0 else 2))
        # the eye: a big black dome + a catchlight
        V, F, U = ellipsoid(np.array([x * .0085, .010, .031]), np.array([.0068, .0068, .0060]), 8, 6); eyes.append((V, F, np.tile(EYE, (len(V), 1)), 0))
        V, F, U = ellipsoid(np.array([x * .0072, .0135, .0365]), np.array([.0018] * 3), 5, 4); eyes.append((V, F, np.tile(SHINE, (len(V), 1)), 0))
    # the gold specks: little glowing dashes over the abdomen's back and sides (not the belly), hot at the centre
    n = 0
    while n < 12:
        d = r.normal(size=3); d /= np.linalg.norm(d)
        if d[1] < -.25 or d[2] > .55: continue
        p = ABD_C + ABD_R * d * 1.03; g = d / ABD_R; g /= np.linalg.norm(g); t = np.cross(g, [0, 0, 1.]); t /= max(np.linalg.norm(t), 1e-6); w = np.cross(g, t)
        th = TAU * np.arange(6) / 6; a, b = r.uniform(.0030, .0046), r.uniform(.0015, .0022)
        V = np.vstack([p + g * .0004, p + np.outer(np.cos(th) * a, w) + np.outer(np.sin(th) * b, t)]); F = np.array([(0, 1 + i, 1 + (i + 1) % 6) for i in range(6)])
        nn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
        if (nn @ g).sum() < 0: F = F[:, ::-1]
        hot = r.uniform(.3, 1); eyes.append((V, F, np.vstack([GOLD_HOT * hot + GOLD * (1 - hot), np.tile(GOLD, (6, 1))]), 0)); n += 1
    sc = lambda P: [(V * s, F, C, N, t) for V, F, C, N, t in P] if len(P[0]) == 5 else [(V * s, F, C, t) for V, F, C, t in P]
    return sc(body), sc(eyes)

# ── the swarm: home positions (m) round the root, size of each mite ──
HOME = [((0.00, .42, .05), 1.15), ((-.16, .34, -.04), 1.0), ((.15, .36, -.06), 1.05), ((-.07, .50, -.12), .85),
        ((.09, .26, .10), .9), ((-.13, .22, .08), .8), ((.18, .47, .06), .9)]
HOME = [(h, s * 1.35) for h, s in HOME]          # readable at the game camera: a mite ~6 cm long, ~13 cm across the wings
NM = len(HOME)
SK = {'root': (None, (0, 0, 0))}
for i, (h, s) in enumerate(HOME):
    SK[f'm{i}'] = ('root', h); SK[f'wl{i}'] = (f'm{i}', tuple(np.array(h) + HINGE * s)); SK[f'wr{i}'] = (f'm{i}', tuple(np.array(h) + HINGE * (-1, 1, 1) * s))
nb = list(SK)
def assemble():
    bV, bF, bC, bN, bW, eV, eF, eC, eW = [], [], [], [], [], [], [], [], []
    for i, (h, s) in enumerate(HOME):
        body, eyes = mite(s, 100 + i); h = np.array(h)
        for V, F, C, N, t in body:
            o = sum(len(v) for v in bV); bV.append(V + h); bF.append(F + o); bC.append(C); bN.append(N)
            w = np.zeros((len(V), len(nb))); w[:, nb.index((f'm{i}', f'wl{i}', f'wr{i}')[t])] = 1; bW.append(w)
        for V, F, C, t in eyes:
            o = sum(len(v) for v in eV); eV.append(V + h); eF.append(F + o); eC.append(C)
            w = np.zeros((len(V), len(nb))); w[:, nb.index(f'm{i}')] = 1; eW.append(w)
    cat = lambda L: np.vstack(L)
    body = dict(POSITION=cat(bV), F=cat(bF), COLOR_0=np.c_[np.round(cat(bC)), np.full(len(cat(bV)), 255)], NORMAL=cat(bN), W=cat(bW))
    eV_ = cat(eV); eyes = dict(POSITION=eV_, F=cat(eF), COLOR_0=np.c_[cat(eC), np.full(len(eV_), 255)], NORMAL=normals(eV_, cat(eF)), W=cat(eW))
    return body, eyes
body, eyes = assemble()
TOP = float(max(body['POSITION'][:, 1].max(), eyes['POSITION'][:, 1].max()))     # metres: the swarm's top in its bind pose (the idle cloud)
U = 1 / TOP                                                                        # metres -> glb units (1 = the top)
for m in (body, eyes): m['POSITION'] = m['POSITION'] * U
SKU = {b: (p, tuple(np.array(j) * U)) for b, (p, j) in SK.items()}

# ── clips (offsets in metres, scaled to units on the way in) ──
PH = rng.uniform(0, TAU, (NM, 6))                    # per-mite phases
def flap(p, i, a, u, beats, open_=0.0):
    """wing beat: `beats` whole beats over the clip; a = amplitude (rad); open_ = the mean lift"""
    f = open_ + a * np.sin(TAU * beats * u + PH[i, 5]); p.rot(f'wl{i}', rz(f)); p.rot(f'wr{i}', rz(-f))
def fold(p, i, k=1.0, twitch=0.0):
    """wings folded back along the body (k = how far), twitch = a part-open flutter"""
    p.rot(f'wl{i}', ry(1.25 * k), rz(-.30 * k + twitch)); p.rot(f'wr{i}', ry(-1.25 * k), rz(.30 * k - twitch))
def put(p, i, off, R=np.eye(3)): p.T[f'm{i}'] = np.array(off) * U; p.R[f'm{i}'] = R
FPS = 24
def idle(T=4.0):
    n = int(T * FPS); out = []
    for k in range(n + 1):
        u = (k % n) / n; p = Pose(SKU)
        for i in range(NM):
            a, b, c = PH[i, :3]; ox = .045 * np.sin(TAU * u + a) + .015 * np.sin(TAU * 3 * u + b); oz = .045 * np.cos(TAU * u + a) + .012 * np.sin(TAU * 2 * u + c)
            oy = .028 * np.sin(TAU * 2 * u + b) + .010 * np.sin(TAU * 5 * u + c)
            yaw = np.arctan2(np.cos(TAU * u + a), -np.sin(TAU * u + a)) * .25 + PH[i, 3]   # turn a little into its loop, each its own heading
            put(p, i, (ox, oy, oz), ry(yaw) @ rx(.08 * np.sin(TAU * 2 * u + c)) @ rz(.10 * np.sin(TAU * u + b)))
            flap(p, i, .55, u, int(6 * T))
        out.append(p)
    return out, T
def travel(T, tight, back, lift, lean, bob, wig, ribbon=0.0):
    n = int(T * FPS); out = []; order = np.argsort([h[0][2] for h in HOME])[::-1]   # the ribbon: the front mite leads
    for k in range(n + 1):
        u = (k % n) / n; p = Pose(SKU)
        for r_, i in enumerate(order):
            h = np.array(HOME[i][0]); a, b, c = PH[i, :3]
            tgt = np.array([h[0] * tight, .10 + (h[1] - .10) * lift, h[2] * tight - back - ribbon * r_])
            if ribbon: tgt[0] *= .55
            o = tgt - h + [wig * np.sin(TAU * u + a), bob * np.sin(TAU * 2 * u + b), .5 * wig * np.sin(TAU * u + c)]
            put(p, i, o, rx(lean) @ rz(.12 * np.sin(TAU * u + a)))
            flap(p, i, .60, u, int(6 * T))
        out.append(p)
    return out, T
LAND = [(.10, .03), (-.12, .05), (.04, -.12), (-.05, -.08), (.15, -.05), (-.02, .13), (-.16, -.07)]   # where each lands (x, z), m
def ground_pose(u, ring, k_fold, flutter):
    p = Pose(SKU)
    for i, (h, s) in enumerate(HOME):
        x, z = np.array(LAND[i]) * ring; y = -FOOT_Y * s
        tw = flutter * max(0., np.sin(np.pi * np.clip((u * NM - i) / .8, 0, 1))) if flutter else 0.     # one mite at a time lifts its wings
        breath = .0015 * np.sin(TAU * 2 * u + PH[i, 1])
        put(p, i, (x - h[0], y - h[1] + breath, z - h[2]), ry(PH[i, 3]) @ rx(-.05 + .03 * np.sin(TAU * u + PH[i, 2])))
        fold(p, i, k_fold, tw * (.55 + .25 * np.sin(TAU * 24 * u)))
    return p
def sit(T=5.0): n = int(T * FPS); return [ground_pose((k % n) / n, 1.0, 1.0, 1.0) for k in range(n + 1)], T
def lie(T=6.0):
    n = int(T * 8); out = []
    for k in range(n + 1):
        u = (k % n) / n; p = ground_pose(u, .55, 1.08, 0.)
        for i, (h, s) in enumerate(HOME): p.T[f'm{i}'] = p.T[f'm{i}'] + np.array([0, -.006 * s, 0]) * U   # settled lower: legs tucked
        out.append(p)
    return out, T
clips, T, fps = {}, {}, {}
clips['idle'], T['idle'] = idle()
clips['walk'], T['walk'] = travel(2.0, .72, .05, .80, .16, .022, .020)
clips['run'], T['run'] = travel(1.0, .60, .10, .62, .32, .012, .030, ribbon=.065)
clips['sit'], T['sit'] = sit()
clips['lie'], T['lie'] = lie()
for c in clips: fps[c] = (len(clips[c]) - 1) / T[c]

if __name__ == '__main__':
    path = os.path.join(HERE, '../glowmite-rigged.glb'); K.write(path, dict(body=body, eyes=eyes), SKU, clips, fps)
    P = K.Player(path)
    M = dict(mites=NM, bones=len(nb), glb_bytes=os.path.getsize(path), body_tris=int(len(P.m['body']['F'])), eye_tris=int(len(P.m['eyes']['F'])), h_m=round(TOP, 3), m_per_unit=round(TOP, 4))
    M['tris'] = M['body_tris'] + M['eye_tris']
    for c in clips:
        N = 48; fr = [np.vstack([P.verts('body', P.globals(c, T[c] * k / N)), P.verts('eyes', P.globals(c, T[c] * k / N))]) for k in range(N)]
        M[c] = dict(dur_s=T[c], lowest_m=round(min(f[:, 1].min() for f in fr) * TOP, 4), top_m=round(float(np.mean([f[:, 1].max() for f in fr])) * TOP, 3),
                    spread_m=round(float(np.mean([np.ptp(f[:, 0]) for f in fr])) * TOP, 3), length_m=round(float(np.mean([np.ptp(f[:, 2]) for f in fr])) * TOP, 3))
    json.dump(M, open(os.path.join(HERE, '../glowmite-metrics.json'), 'w'), indent=1); print(json.dumps(M))
