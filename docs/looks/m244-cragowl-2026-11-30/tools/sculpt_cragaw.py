"""M244 sheet 32: CRAGOWL's four AWAKENED forms (Cragrend / Cragowenne / Cragowvex / Cragowun), PUBLIC like the passed lines.
    CRAGAW_FORM=<cragrend|cragowenne|cragowvex|cragowun> python sculpt_cragaw.py <out.glb> [tris]
Canon: CANON/world/spirits-species.md 'Named, the Athowl line' ('Cragowl (Earth): Cragrend (Champion, pure; the earthy griffin build) ·
Cragowenne · Cragowvex · Cragowun'); art LOCKED athernyx assets/stage3/069-072 (Alex 'yes x 24'; PRIVATE, read for shape + colour, never
copied here). Built exactly like sheet 10 (m244-voltowl-2026-11-28 tools/sculpt_voltaw.py): each starts from the LIVE Cragowl
(docs/looks/m202-athowl-redo-2026-11-27/tools/sculpt_cragowl.py, imported, never edited: her stocky brown barrel, layered scale feathers,
wide flat head, branching antlers, cheek ruff, moss, amber brow gem, amber eyes, heavy wings, square tail, dark talons) and re-shapes her
BY NAME. Parts: body, eyes (unlit: eyes, lids, claws, gem), AURA = her motif as living glow (each colour rides one bone, AURA_BONE;
'near' = skinned like the nearest body vertex; 'root' = rides the root)."""
import sys, os, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(HERE, '../../m202-athowl-redo-2026-11-27/tools'))
FORM = os.environ['CRAGAW_FORM']
import owl_common as C
import sculpt_cragowl as L
from owl_common import Wing, cone, ell, su, ss, V3, C8, yrot
from sculpt_v2 import normals
nz = lambda v: np.asarray(v, float) / np.linalg.norm(v)
L.FORM = FORM; L.AURA = []; L.AURA_BONE = {}
base_head = L.head
AMBER, AMBER_HI = (255, 176, 60), (255, 222, 140)
RNG = np.random.default_rng(69)
FLOOR = .085     # no aura under this (glb): the perch / sleep drop the root ~.06 and the hop dips it .03 (sheet 10's lesson)

def tube(Q, r0, r1, col, n=6):
    Q = np.asarray(Q, float); m = len(Q); T = np.gradient(Q, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); rr = np.linspace(r0, r1, m) if np.ndim(r0) == 0 else np.asarray(r0); P = []
    for i in range(m):
        a = nz(np.cross(T[i], V3(0, 1, 0) if abs(T[i][1]) < .9 else V3(1, 0, 0))); b = np.cross(T[i], a)
        P += [Q[i] + rr[i] * (np.cos(q) * a + np.sin(q) * b) for q in np.arange(n) / n * 2 * np.pi]
    P = np.array(P + [Q[0], Q[-1]]); F = [f for i in range(m - 1) for j in range(n) for f in ((i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n), (i * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n))]
    F += [(m * n, j, (j + 1) % n) for j in range(n)] + [(m * n + 1, (m - 1) * n + (j + 1) % n, (m - 1) * n + j) for j in range(n)]
    F = np.array(F); c = P[:m * n].reshape(m, n, 3).mean(1)
    if (np.cross(P[F[0][1]] - P[F[0][0]], P[F[0][2]] - P[F[0][0]]) @ (P[F[0][0]] - c[0])) < 0: F = F[:, ::-1]
    return P, F, col
def outward(P, F):
    F = np.asarray(F); c = P.mean(0); return np.array([f if (np.cross(P[f[1]] - P[f[0]], P[f[2]] - P[f[0]]) @ (P[f].mean(0) - c)) > 0 else f[::-1] for f in F])
def blob(p, ax, col, k=6):
    """a lens / stone: a k-gon double cone round axis ax (half sizes: (radius_u, radius_v, half_thickness)) at p"""
    p = V3(*p); u, v, n = ax[0], ax[1], ax[2]
    P = np.array([p + n] + [p + np.cos(q) * u + np.sin(q) * v for q in np.arange(k) / k * 2 * np.pi] + [p - n])
    F = [(0, 1 + i, 1 + (i + 1) % k) for i in range(k)] + [(k + 1, 1 + (i + 1) % k, 1 + i) for i in range(k)]
    return P, outward(P, F), col
def flower(p, n, r, col, eye):
    """a five-petal flower facing n (both faces) with a bright eye"""
    n = nz(n); a = nz(np.cross(n, V3(0, 1, 0) if abs(n[1]) < .9 else V3(1, 0, 0))); b = np.cross(n, a); out = []
    for i in range(5):
        q = i / 5 * 2 * np.pi; d = np.cos(q) * a + np.sin(q) * b; out.append(blob(p + d * r * .55, (d * r * .5, np.cross(n, d) * r * .3, n * r * .12), col, 5))
    out.append(blob(p + n * r * .05, (a * r * .25, b * r * .25, n * r * .2), eye, 5)); return out
def ribbon(Q, w, col, up=(0, 1, 0)):
    Q = np.asarray(Q, float); m = len(Q); T = np.gradient(Q, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); ww = np.full(m, w) if np.ndim(w) == 0 else np.asarray(w)
    S = np.cross(T, V3(*up)); S /= np.maximum(np.linalg.norm(S, axis=1, keepdims=True), 1e-9); P = np.vstack([Q + S * ww[:, None] / 2, Q - S * ww[:, None] / 2])
    F = np.array([f for i in range(m - 1) for f in ((i, m + i, m + i + 1), (i, m + i + 1, i + 1))]); return [(P, F, col), (P.copy(), F[:, ::-1], col)]
def on_barrel(x, y, lift=.008):
    """a point on the front of her barrel (+ lift out of it)"""
    (cx, cy, cz), (a, b, c) = L.BARREL; s = max(1 - (x / a) ** 2 - ((y - cy) / b) ** 2, .02); z = cz + c * np.sqrt(s)
    nrm = nz(V3(x / a ** 2, (y - cy) / b ** 2, (z - cz) / c ** 2)); return V3(x, y, z) + nrm * lift, nrm
def chevrons(rows, col, w=.016):
    """the amber chevron cracks down her breast (Cragrend's art): V strokes laid on the barrel"""
    out = []
    for y, half in rows:
        pts = [on_barrel(sg * x, y + .55 * x, .006)[0] for sg, x in [(-1, half), (-1, half * .5), (1, 0), (1, half * .5), (1, half)]]
        pts[0], pts[1] = pts[0], pts[1]; Q = np.array([pts[0], pts[1], pts[2], pts[3], pts[4]]); Q[2] = on_barrel(0, y, .006)[0]
        Q = np.vstack([np.linspace(Q[i], Q[i + 1], 4)[:-1] for i in range(4)] + [Q[-1:]])
        out.append(tube(Q, w * .5, w * .35, col, 5))
    return out
class CWing(Wing):
    """sheet 8: a SPREAD wing passes beside her head: the blade is cut back a clear gap from it"""
    def blade(s, M, grow=0): return np.maximum(Wing.blade(s, M, grow), .040 - L.head(M) - grow)
L.CWing = CWing
_field = C.Owl.field
def _cfield(s, P):
    """owl_common Owl.field with two changes for a SPREAD wing (CWing; a folded wing keeps the live field exactly):
    (1) outside the neck (R > .20) the body (trunk, shoulder, blade) is carved .025 clear of the head: the spread wing's shoulder rose
        above the neck groove and met the head, a second head-body join = a handle (decimation then fails);
    (2) the blade is put back in the groove band (R > .26): the groove slit the spread blade root into a through-hole."""
    F = s.F
    if not isinstance(F.WING, CWing): return _field(s, P)
    from owl_common import mirror, relief, scallop, plume_w
    M = mirror(P); b = F.trunk(P, M)
    if getattr(F, 'PLUME', None): b = b - F.PLUME[2] * relief(scallop(P, *F.PLUME[:2])) * plume_w(P, F) * np.clip((s.W.blade(M) - .035) / .03, 0, 1)
    c, r = F.WING_CUT
    b = ss(b, np.maximum(s.W.blade(M, .019), r - np.linalg.norm(M - V3(*c), axis=-1)), .006)
    b = su(b, cone(M, *F.SHOULDER), .018); b = su(b, s.W.blade(M), .010)
    h = F.head(M); R = np.sqrt(P[..., 0] ** 2 + P[..., 2] ** 2)
    b = np.where(R > .20, ss(b, h - .025, .006), b)                                                   # (1)
    g = np.sqrt(((R - F.GROOVE) / (F.GROOVE - F.NECK_R[0])) ** 2 + ((P[..., 1] - F.NECK_Y) / .017) ** 2)
    d = su(b, cone(P, (0, F.NECK_Y - .057, 0), (0, F.NECK_Y + .10, 0), F.NECK_R[0] + .015, F.NECK_R[0] + .015), .01); d = np.minimum(d, h)
    d = ss(d, np.maximum((g - 1) * .017, F.NECK_R[0] - R), .004)
    band = (R > .26) & (np.abs(P[..., 1] - F.NECK_Y) < .03)
    return np.where(band, np.minimum(d, ss(s.W.blade(M), h - .025, .006)), d)                       # (2)
C.Owl.field = _cfield
L.HEADX = .40                   # rig_cragaw: past this |x| nothing is head (Cragowl's head is .32 wide, ruff + antler tines to .35)
def add_aura(parts, bone):
    for P, F, col in parts:
        lin = lambda c: np.round(255 * (np.array(c) / 255.) ** 2.2)
        clash = [c for c, b in L.AURA_BONE.items() if b != bone and np.abs(lin(c) - lin(col)).max() <= 2]
        assert not clash, f'aura colour {col} ({bone}) is within 2 of {clash} ({L.AURA_BONE[clash[0]]}) in the stored colour: the rig picks the bone BY COLOUR'
        L.AURA.append((P, F, col)); L.AURA_BONE[tuple(col)] = bone
base_decals = L.decals
def spread(SH, TIP, ang, feath, cut, shoulder, up0, ymax, bounds, x0=.25, x1=.31, bow=.050, thick=(.054, .036)):
    L.WING = CWing(SH, TIP, ang, feath, bow=bow, thick=thick); L.WING_CUT = cut; L.SHOULDER = shoulder; L.WING_YMAX = ymax; L.BOUNDS = bounds
    L.LM = dict(L.LM, up0=up0, wing_x0=x0, wing_x1=x1)
def antlers(M, s=1.0, back=0.0):
    """Cragowl's antlers scaled (s) and swept back (back: z per unit up)"""
    d = 9.
    for a, b, ra, rb in (((.17, .86, .03), (.23, 1.00, .0), .046, .033), ((.23, 1.00, .0), (.27, 1.14, -.02), .033, .016),
                         ((.225, .985, .0), (.12, 1.07, .03), .026, .014), ((.245, 1.05, -.008), (.35, 1.10, -.01), .024, .013),
                         ((.255, 1.09, -.015), (.20, 1.20, -.02), .022, .010)):
        f = lambda p: V3(p[0] + (p[0] - .17) * (s - 1), .86 + (p[1] - .86) * s, p[2] - back * (p[1] - .86) * s)
        d = su(d, cone(M, f(a), f(b), ra * s ** .5, rb * s ** .5), .016)
    return d
def head_with(s, back):
    def head(M):
        d = ell(M, (0, .72, -.01), (.32, .21, .28)); DC = L.DC
        d = su(d, ell(M, DC, (.125, .122, .095), yrot(.30)), .035)
        d = ss(d, ell(M, V3(*DC) + V3(0, 0, .115) @ yrot(.30).T, (.105, .103, .035), yrot(.30)), .010)
        ruff = 9.
        for x, y in ((.27, .62), (.30, .70), (.24, .60), (.28, .78), (.21, .66)): ruff = su(ruff, cone(M, (x - .06, y, .12), (x + .07, y - .05, .10), .062, .007), .03)
        d = su(d, np.maximum(ruff, L.NECK_Y + .035 - M[..., 1]), .03)     # the ruff kept above the neck groove (across it, it closed a loop on the taller barrels)
        d = su(d, antlers(M, s, back), .016)
        b = cone(M, (0, .665, .290), (0, .600, .325), .032, .024); b = su(b, cone(M, (0, .605, .322), (0, .555, .322), .024, .004), .02)
        return su(d, b, .010)
    return head

# ── per form: silhouette + motif ──
if FORM == 'cragrend':
    # CHAMPION (pure, the earthy griffin build): a HEAVY broad barrel with a deep chest and thick feathered legs, wings SPREAD WIDE and raised,
    # big branching antlers, moss on her shoulders (base class), heavy dark talons. The art stands her on four legs: the owl rig carries two
    # (a four-legged griffin rig = its own slice, flagged). Aura: amber chevron cracks glowing down her breast (chest) + glowing amber seams
    # along her wing roots ('near').
    L.BARREL = ((0, .315, .0), (.380, .285, .340))     # top kept at Cragowl's .60: above the neck groove the barrel met the ruff (a handle)
    spread((.300, .520, .0), (.960, .930, -.080), 1.45, [(.34, 0, .40, .180, 0), (.88, .070, .27, .062, 1), (.88, .005, .31, .068, 1), (.82, -.060, .32, .066, 1),
           (.72, -.120, .31, .060, 1), (.60, -.165, .27, .054, 1), (.48, -.195, .23, .048, 1), (.36, -.205, .18, .042, 1), (.64, .085, .25, .048, 1)],
           ((.26, .50, .0), .085), ((.19, .48, .0), (.31, .53, .0), .068, .050), 1.05, 1.40, ((-1.06, -.03, -.46), (1.06, 1.30, .46)))
    L.head = head_with(1.25, 0.0)
    L.COAT = (C8('#8e5a30'), C8('#d0965a')); L.COAT_KEY = C8('#d0965a')      # the art's warm tan-brown (sampled #c58753 chest), lighter than Cragowl's
    def feet(M):
        d = cone(M, (.15, .17, .02), (.15, .075, .05), .098, .056)                                  # thick shaggy legs (the griffin's heavy hind)
        for x, z in ((-.07, .135), (0, .16), (.07, .135)): d = su(d, cone(M, (.15 + x * .5, .044, .06), (.15 + x * 1.1, .038, z), .040, .040), .008)
        return d
    L.feet = feet
    def decals(o, parts):
        GY = .845; o.put(parts, [(0, GY + .040), (.024, GY), (0, GY - .034), (-.024, GY), (0, GY)], [(4, 0, 1), (4, 1, 2), (4, 2, 3), (4, 3, 0)], (250, 190, 60), .007)
        for x, z in ((-.07, .135), (0, .16), (.07, .135)): o.claw(parts, (.15 + x * 1.1, .046, z + .026), (.15 + x * 1.15, .020, z + .060), .025, (34, 26, 20))
    L.decals = decals
    def aura():
        add_aura(chevrons([(.48, .085), (.40, .11), (.32, .12), (.24, .10)], AMBER, .020), 'chest')
        seams = []
        for sg in (1, -1):
            WG = L.WING; u = np.linspace(.06, .42, 14); Q = (WG.SH + WG.WU[None] * WG.WL * u[:, None] + WG.WW[None] * .05) * V3(sg, 1, 1) + WG.WN * V3(sg, 1, 1) * .05
            seams.append(tube(Q, .010, .004, AMBER_HI, 5))
        add_aura(seams, 'near')
    L.aura = aura

elif FORM == 'cragowenne':
    # VIRTUOSO: amber-gold, rounder and taller, her wings held OPEN and DOWN at her sides like a skirt of leaves, dressed in moss + flowers;
    # antlers with a sprig. Aura: the flowers on her wings glowing (near), a shimmer of iridescent scales on her breast (chest), and gold
    # petals drifting round her head (head).
    L.BARREL = ((0, .320, .0), (.330, .280, .300))     # top at .60 (the neck groove)
    spread((.300, .520, .020), (.860, .290, .110), .55, [(.40, 0, .47, .170, 0), (.82, .060, .26, .066, 1), (.84, .000, .29, .070, 1), (.80, -.060, .29, .068, 1),
           (.70, -.110, .27, .062, 1), (.58, -.140, .23, .056, 1), (.66, .100, .24, .054, 1)],
           ((.27, .46, .04), .20), ((.19, .48, .0), (.30, .53, .02), .065, .045), .58, .62, ((-.86, -.03, -.46), (.86, 1.24, .46)), bow=.060, thick=(.052, .034))
    L.head = head_with(1.12, 0.0)
    L.COAT = (C8('#a8701e'), C8('#e2a640')); L.COAT_KEY = C8('#e2a640')
    L.PAL = [C8('#7a4a10'), C8('#f0c06a'), C8('#8a5414'), C8('#7a4a12'), C8('#f0c070'), C8('#6f9a3a'), C8('#a07a4a'), L.BEAK, L.TOE]
    L.decals = base_decals
    def aura():
        fl = []
        WG = L.WING
        for sg in (1, -1):
            for t, w in ((.18, .02), (.30, -.06), (.42, .05), (.55, -.03), (.66, .07), (.36, .10)):
                p = (WG.SH + WG.WU * WG.WL * t + WG.WW * w); n = WG.WN
                for side in (1, -1): fl += [(P * V3(sg, 1, 1), F if sg > 0 else F[:, ::-1], c) for P, F, c in flower(p + n * side * .045, n * side, .034, (255, 190, 210), (255, 236, 150))]
        add_aura(fl, 'near')
        sc = []
        for y in np.linspace(.26, .50, 5):
            for x in np.linspace(-.12, .12, 4) + (.03 if int(y * 40) % 2 else 0):
                p, n = on_barrel(x, y, .010); a = nz(np.cross(n, V3(0, 1, 0))); sc.append(blob(p, (a * .020, np.cross(n, a) * .026, n * .006), (190, 240, 200), 4))
        add_aura(sc, 'chest')
        pt = []
        for k in range(9):
            q = k / 9 * 2 * np.pi; r = RNG.uniform(.42, .56); p = V3(r * np.cos(q), RNG.uniform(.78, 1.12), r * np.sin(q) * .7 - .02)
            d = nz(V3(RNG.uniform(-1, 1), RNG.uniform(-.4, .4), RNG.uniform(-1, 1))); pt.append(blob(p, (d * .028, nz(np.cross(d, V3(0, 1, 0))) * .014, V3(0, 1, 0) * .004), (255, 214, 110), 5))
        add_aura(pt, 'head')
    L.aura = aura

elif FORM == 'cragowvex':
    # ACE: the low fast flier: a lean teardrop body, a big head with the BIGGEST antlers, an open beak, long wings swept up + back at rest
    # (taking off), a longer tail. Her run is flight (the owl rig). Aura: a trail of dust + leaves streaming behind her (root, kept above the floor).
    L.BARREL = ((0, .335, -.02), (.270, .265, .320))
    spread((.225, .515, -.020), (.680, .980, -.520), 1.25, [(.34, 0, .40, .140, 0), (.90, .040, .32, .048, 1), (.84, -.010, .34, .050, 1), (.76, -.058, .32, .048, 1),
           (.64, -.096, .28, .044, 1), (.52, -.120, .22, .040, 1)],
           ((.20, .50, .0), .068), ((.13, .49, .0), (.225, .52, -.02), .055, .042), .95, 1.30, ((-.86, -.03, -.84), (.86, 1.34, .46)), x0=.18, x1=.225, bow=.044, thick=(.048, .034))
    L.head = head_with(1.38, .10)
    L.COAT = (C8('#8a5830'), C8('#cc945c')); L.COAT_KEY = C8('#cc945c')      # the art's warm brown (sampled), a pale tan belly kept
    def trunk(P, M):
        b = ell(M, *L.BARREL); b = su(b, ell(M, (0, .46, -.01), (.24, .15, .23)), .09)
        b = su(b, cone(P * V3(.7, 1, 1), (0, .21, -.26), (0, .15, -.48), .085, .020), .05)        # a longer tail
        return su(b, L.feet(M), .03)
    L.trunk = trunk
    L.LM = dict(L.LM, tail1=(0, .20, -.28), tail2=(0, .17, -.38), tailtip=(0, .15, -.48), tailmask=lambda V: (V[:, 2] < -.28) & (V[:, 1] < .26))
    L.decals = base_decals
    def aura():
        tr = []
        for k in range(6):                                                                             # dust streaks streaming back from under her wings
            y0 = .22 + .07 * k; x0 = (-1) ** k * (.10 + .03 * k); t = np.linspace(0, 1, 16)
            Q = np.c_[x0 * (1 + .6 * t), y0 + .06 * np.sin(t * 3 + k), -.30 - .60 * t]; tr.append(tube(Q, .022 * (1 - .7 * t) + .003, None, (232, 196, 130), 5))
        add_aura(tr, 'root')
        lv = []
        for k in range(5):
            p = V3(RNG.uniform(-.35, .35), RNG.uniform(.30, .80), RNG.uniform(-.95, -.55)); d = nz(V3(RNG.uniform(-1, 1), RNG.uniform(-.5, .5), 1))
            lv.append(blob(p, (d * .045, nz(np.cross(d, V3(0, 1, 0))) * .020, V3(0, 1, 0) * .004), (150, 220, 110), 6))
        add_aura(lv, 'tail1' if False else 'root')
    L.aura = aura

elif FORM == 'cragowun':
    # ENIGMA: Cragowl brown kept (the hub's note: the draft's grey body is not carried), wings folded (her base wing), a fuller rounder owl
    # with big ear tufts and the antlers swept BACK; aura: a ring of granite feather-stones floating round her, each with an amber glow at
    # its heart, and a pale amber halo disc behind her (root: the ring stays level round her whatever her body does).
    L.BARREL = ((0, .320, .0), (.350, .290, .315))
    L.head = head_with(1.15, .45)
    L.decals = base_decals
    def aura():
        st, core = [], []
        for k in range(10):
            q = np.radians(-80 + 160 * (k % 5) / 4); sg = 1 if k < 5 else -1; r = .78
            p = V3(sg * r * np.cos(q), .62 + r * np.sin(q) * .85, -.22)
            if p[1] < FLOOR + .08: p[1] = FLOOR + .08
            d = nz(V3(sg * np.cos(q), np.sin(q), 0)); w = nz(np.cross(d, V3(0, 0, 1)))
            st.append(blob(p, (d * .085, w * .042, V3(0, 0, 1) * .022), (132, 128, 120), 6))     # a granite feather-stone, pointing out of the ring
            core.append(blob(p + V3(0, 0, .02), (d * .040, w * .016, V3(0, 0, 1) * .010), AMBER_HI, 5))   # its glowing heart
        add_aura(st, 'root'); add_aura(core, 'root')
        t = np.linspace(0, 2 * np.pi, 49); Q = np.c_[.66 * np.cos(t), .62 + .60 * np.sin(t), np.full_like(t, -.30)]; Q[:, 1] = np.maximum(Q[:, 1], FLOOR + .02)
        add_aura(ribbon(Q, .060, (255, 214, 120), up=(0, 0, 1)), 'root')
    L.aura = aura

# antlers are scaled up per form (and a fifth tine added): the field box must clear them or the surface comes out OPEN at the box top
(_lo, _hi) = L.BOUNDS; L.BOUNDS = ((_lo[0] - .14, _lo[1], _lo[2] - .06), (_hi[0] + .14, 1.52, _hi[2] + .06))   # and the spread lobes reached the box side
# ── the aura part: built after the body, written with body + eyes ──
_glb = C.glb
def glb_with_aura(path, parts):
    L.aura(); V, Fs, Cc, o = [], [], [], 0
    L.AURA[:] = [(np.c_[P[:, 0], np.maximum(P[:, 1], FLOOR - .02), P[:, 2]], f, col) for P, f, col in L.AURA]
    for P, f, col in L.AURA: V.append(P); Fs.append(f + o); Cc.append(np.tile((*np.round(255 * (np.array(col) / 255.) ** 2.2), 255), (len(P), 1))); o += len(P)
    V, Fs, Cc = np.vstack(V), np.vstack(Fs), np.vstack(Cc); print('aura tris', len(Fs), 'verts', len(V))
    if isinstance(L.WING, CWing):
        # sheet 10's counter-shade under a SPREAD wing root (the lit top of the blade root reads as a pale stripe from the high camera)
        VV, FF, CC, NN = parts['body']; CC = CC.copy(); M = np.c_[np.abs(VV[:, 0]), VV[:, 1:]]; pal = np.array(L.PAL)
        coat = ~(np.abs(CC[:, None, :3].astype(int) - pal[None]).max(2) == 0).any(1); near = coat & (L.WING.blade(M) < .05) & (M[:, 0] > .18) & (L.WING.loc(M)[0] < .40)
        sh = np.clip(.42 - .30 * NN[:, 1], .05, 1)[near, None]; CC[near, :3] = np.round(L.COAT[0] * (1 - sh) + L.COAT[1] * sh)
        print('wing-root coat re-shaded', int(near.sum())); parts = dict(parts, body=(VV, FF, CC, NN))
    return _glb(path, dict(parts, aura=(V, Fs, Cc, normals(V, Fs))))
C.glb = glb_with_aura
sys.modules['sculpt_cragaw'] = L          # rig_owl.py imports 'sculpt_' + form: it gets the re-shaped Cragowl module

_dec = C.decimate
def decimate(V, F, n):
    try: return _dec(V, F, n)
    except SystemExit: pass
    import trimesh, fast_simplification as fs
    for k in (.75, 1.3, .6, 1.5):
        for agg in (3, 4, 5, 6, 7):
            v, f = fs.simplify(np.asarray(V, np.float32), np.asarray(F, np.int32), target_count=int(n * k), agg=agg); t = trimesh.Trimesh(v, f, process=False); t.merge_vertices()
            trimesh.repair.fix_winding(t); trimesh.repair.fill_holes(t)
            if t.is_watertight and t.is_winding_consistent and t.body_count == 1 and len(t.faces) < n * 1.25: print('cragaw dec', k, agg, len(t.faces)); return t
    raise SystemExit('no closed decimation near the target')
C.decimate = decimate

if __name__ == '__main__':
    C.Owl(L).run(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 6500)
