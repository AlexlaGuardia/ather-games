"""M267 slice 1 (SHEET ONLY, Magii RULED-AFK #19363): Luminore's four awakened forms, each re-built from PREHISTORIC PARTS, a different mix each.
    python sculpt_dino.py <orebrak|lumoraya|lumorvex|lumorun> <out.glb>
Quick sculpt for Alex's yay / nay, NOT wired into the game, NOT rigged. Starts from the LIVE Luminore sculpt (m202-luminara-line tools/
sculpt_luminore.py, imported, never edited: her warm brown stone + flecks, tan face, amber eyes, the amber lamp, the amber crystal crown) and
re-shapes her BY NAME into a long-bodied creature: S.head / thorax (torso + neck + tail) / abdomen (the firefly segment) / legs / arms.
Kept from Luminore on every form: the glowing FIREFLY abdomen (segment bands of light + her lamp under it), WING-CASES (two stone elytra over
that abdomen) or wings, the earth palette, amber crystals = the element as energy. Gone: every egg-shell piece, the hatch line, the plate seams.
Branch read (BETA M267): Orebrak heavy + armoured / Lumoraya showy frill + sail / Lumorvex light + fast / Lumorun strange + ancient (pale glow).
No single Earth species: each mixes 3-4 parts (tail, back plates / spines, frill, long neck, beak / crest)."""
import sys, os, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(HERE, '../../m202-luminara-line-2026-11-27/tools'))
FORM = sys.argv[1]
import lum_common as C
import sculpt_luminore as L
from lum_common import cone, ell, su, V3
from marching import surface
S = L.S; S.ANT = False
nz = lambda v: np.asarray(v, float) / np.linalg.norm(v)
AMBER, AMBERHI, MOSS, MOSS2 = L.AMBER, L.AMBERHI, L.MOSS, L.MOSS2
GLOW, GLOWHI = (255, 196, 84), (255, 232, 150)
CASE, CASERIM, MEMB, VEIN = (150, 98, 54), (196, 128, 56), (236, 176, 96), (150, 92, 44)
LINE = (60, 30, 14)
T = {}                                   # the form's landmarks (filled per form below)

def limb(M, pts, r0, r1, foot):
    d = 9.
    for i in range(len(pts) - 1):
        a = r0 + (r1 - r0) * i / (len(pts) - 1); b = r0 + (r1 - r0) * (i + 1) / (len(pts) - 1); d = su(d, cone(M, pts[i], pts[i + 1], a, b), .02) if i else cone(M, pts[i], pts[i + 1], a, b)
    return su(d, ell(M, *foot), .02) if foot else d
def chain(M, pts, rs, k=.03):
    d = 9.
    for i in range(len(pts) - 1): c = cone(M, pts[i], pts[i + 1], rs[i], rs[i + 1]); d = c if i == 0 else su(d, c, k)
    return d
def head(M): return T['head'](M)
def thorax(M): return T['thorax'](M)
def abdomen(M): return ell(M, S.AC, S.AR_)
def legs(M): return T['legs'](M)
def arms(M): return T['arms'](M) if 'arms' in T else np.full(np.shape(M)[:-1], 9.)
def field(P):
    M = np.stack([np.abs(P[..., 0]), P[..., 1], P[..., 2]], -1)
    d = su(abdomen(M), thorax(M), .10); d = su(d, head(M), .06); d = su(d, legs(M), .05); return su(d, arms(M), .04)
S.head, S.thorax, S.abdomen, S.legs, S.arms, S.field = head, thorax, abdomen, legs, arms, field
FLECK, CHIP, SEAM, FACE, LIMB = S.PAL
def classes(V):
    M, ab, hd, tx, ar, lg = C.regions(S, V); core = np.minimum(np.minimum(ab, hd), tx)
    n1 = np.sin(V[:, 0] * 41 + 1.3) * np.sin(V[:, 1] * 37 + .4) * np.sin(V[:, 2] * 43 + 2.1); n2 = np.sin(V[:, 0] * 23 - .7) * np.sin(V[:, 1] * 29 + 1.9) * np.sin(V[:, 2] * 19 + .3)
    body = core < np.minimum(ar, lg) - .004; face = (hd < np.minimum(ab, tx) - .002) & (V[:, 2] > S.HC[2] + S.HR[2] * .15) & (V[:, 1] < S.HC[1] + S.HR[1] * .45)
    zl = (V[:, 2] - S.AC[2]) / S.AR_[2]; fire = (ab < np.minimum(hd, tx) + .07) & (np.abs(zl) < 1.0)                  # the firefly segments: stripes of light
    stripe = np.where(fire, np.clip(.02 * (np.cos(zl * np.pi * S.STRIPES) + .25), -.05, .05), -.05)
    return [np.where(body, np.clip(n1 - .45, -.05, .05), -.05), np.where(body, np.clip(n2 - .55, -.05, .05), -.05), stripe,
            np.where(face, .02, -.05), np.where(np.minimum(ar, lg) < core - .002, .02, -.05)]
S.classes = classes; S.STRIPES = 2.5; S.PAL = [FLECK, CHIP, (255, 206, 96), FACE, LIMB]

# ── parts ──
def two_faced(P, F, col): return [(P, F, col), (P, F[:, ::-1], col)]
def crown(scale, n=7, cols=(AMBER, AMBERHI)):
    out = []
    for k, (az, el, s) in enumerate(((0, 1.45, 1.4), (.55, 1.2, 1.0), (-.55, 1.2, 1.0), (1.05, .95, .85), (-1.05, .95, .85), (2.6, 1.05, .8), (-2.6, 1.05, .8))[:n]):
        u = V3(np.sin(az) * np.cos(el), np.sin(el), np.cos(az) * np.cos(el)); p = S.ray(S.HC, u[None], .6)[0]; m = S.grad(p[None], 3e-3)[0]
        out.append(C.crystal(p - m * .015, m * .6 + V3(0, .7, -.25), .045 * s * scale, .13 * s * scale, cols[k % 2], 4, .03, tw=az))
    return out
def bands(col, zs, wd=.016):
    """the firefly abdomen: rings of light round her rear segment"""
    out = []
    for z in zs:
        a = np.linspace(0, 2 * np.pi, 49)[:-1]; c = V3(0, S.AC[1], S.AC[2] + z * S.AR_[2]); U = np.c_[np.sin(a), np.cos(a), np.zeros_like(a)]
        Q = S.ray(c, U, .8); keep = np.r_[True, np.linalg.norm(np.diff(Q, axis=0), axis=1) > 1e-3]; Q = Q[keep]
        if len(Q) > 8: out.append(S.strip(Q, col, wd, .004, closed=True))
    return out
def wing_cases(splay=.22, gap=.05, col=CASE, rim=CASERIM):
    """two stone elytra over the firefly segment, parted a little down the middle (the light shows through)"""
    out = []
    for sx in (1, -1):
        c = V3(sx * (S.AR_[0] * .42 + gap), S.AC[1] + S.AR_[1] * .80, S.AC[2] + .02); r = V3(S.AR_[0] * .62, .05, S.AR_[2] * 1.05)
        P, F, _ = S.ball(V3(0, 0, 0), r, col, 8, 16); a = -sx * splay; R = np.array([[np.cos(a), -np.sin(a), 0], [np.sin(a), np.cos(a), 0], [0, 0, 1]])
        P = P @ R.T + c; out.append((P, F, col))
        Q = c + (np.c_[np.cos(np.linspace(0, 2 * np.pi, 33)[:-1]) * r[0] * 1.01, np.zeros(32), np.sin(np.linspace(0, 2 * np.pi, 33)[:-1]) * r[2] * 1.01]) @ R.T
        out.append(C.tube(np.vstack([Q, Q[:1]]), .008, .008, rim, 5))
    return out
def membrane(base, tip, col, vein, rim=None):
    """a two-faced membrane between a base polyline and a tip polyline (same length), veins along each rib"""
    base, tip = np.asarray(base, float), np.asarray(tip, float); n = len(base); P = np.vstack([base, tip])
    F = np.array([f for i in range(n - 1) for f in ((i, i + 1, n + i + 1), (i, n + i + 1, n + i))]); out = two_faced(P, F, col)
    for i in range(0, n, 2): out.append(C.tube(np.linspace(base[i], tip[i], 6), .007, .004, vein, 5))
    if rim: out.append(C.tube(tip, .010, .010, rim, 6))
    return out
def mirror(parts): return parts + [(P * V3(-1, 1, 1), F[:, ::-1], c) for P, F, c in parts]
def eyes_closed():
    EYE = {tuple(S.REMAP[C.EYE_LIT[k]]) for k in ('rim', 'iris', 'pupil')} | {(255, 253, 244), (255, 236, 200)}; E, n = S.eye_normal(); out = []
    for sx in (1, -1):
        Q = np.array([E + V3(x, -.014 * (1 - (x / .045) ** 2) + .003, 0) for x in np.linspace(-.045, .045, 11)]) * V3(sx, 1, 1)
        Q = C.onsurf(S, S.HC, Q); out.append(C.tube(Q + S.grad(Q, 3e-3) * .004, .0065, .0065, LINE, 6))
    return EYE, out

if FORM == 'orebrak':
    # HEAVY + ARMOURED, four-legged: a wide low barrel, short thick neck, a blunt BEAKED head under a heavy brow, a double row of amber
    # crystal BACK PLATES, a heavy balancing TAIL ending in a crystal-studded club, stone wing-cases over a glowing firefly rear.
    S.TRIS = 13000; S.BOUNDS = (V3(-.62, -.40, -1.50), V3(.62, 1.05, 1.05))
    S.AC, S.AR_ = V3(0, .30, -.42), V3(.30, .25, .30); S.HC, S.HR = V3(0, .42, .64), V3(.20, .17, .20)
    S.EBC, S.EN = V3(.11, .48, .72), nz(V3(.75, .10, .65)); S.RE = .050; S.KE = S.RE / .066
    T['thorax'] = lambda M: su(su(ell(M, (0, .32, -.02), (.36, .27, .46)), cone(M, (0, .38, .30), (0, .42, .52), .19, .15), .08),
                              chain(M, [(0, .30, -.66), (0, .26, -.98), (0, .22, -1.22)], [.18, .11, .07]), .08)
    T['head'] = lambda M: su(su(ell(M, S.HC, S.HR), cone(M, (0, .38, .76), (0, .31, .94), .11, .04), .04), ell(M, (0, .54, .66), (.15, .045, .10)), .03)
    T['legs'] = lambda M: np.minimum(limb(M, [(.22, .26, .26), (.25, .06, .30), (.25, -.10, .31)], .12, .095, ((.25, -.15, .34), (.11, .05, .13))),
                                     limb(M, [(.22, .26, -.40), (.26, .06, -.44), (.26, -.10, -.41)], .13, .10, ((.26, -.15, -.38), (.12, .05, .13))))
    S.LAMP_U = V3(0, -1, -.4); S.LAMP_R = .16
    def deco():
        out = crown(.55, 5)
        for k in range(7):                                                                                   # the double row of back plates
            z = .30 - k * .17; y = .50 + .10 * np.exp(-((z + .2) / .45) ** 2)
            for sx in (1, -1):
                p = C.onsurf(S, V3(0, .25, z), [V3(sx * .10, y + .3, z)])[0]; m = S.grad(p[None], 3e-3)[0]
                P, F, _ = C.crystal(p - m * .02, m + V3(sx * .2, .6, 0), .055 - .004 * abs(k - 3), .17 - .012 * abs(k - 3), AMBER if (k + (sx > 0)) % 2 else AMBERHI, 4, .03, tw=.78)
                out.append((P * V3(1, 1, 1) + V3(0, 0, 0), F, _))
        for a in np.linspace(0, 2 * np.pi, 8)[:-1]:                                                          # the tail club's crystal studs
            u = V3(np.cos(a), np.sin(a) * .8 + .2, -.3); p = S.ray(V3(0, .22, -1.22), nz(u)[None], .4)[0]; out.append(C.crystal(p, u, .03, .09, AMBERHI, 4, .02, tw=a))
        for sx in (1, -1):                                                                                   # brow horns
            p = S.ray(S.HC, nz(V3(sx * .7, .5, .4))[None], .4)[0]; out.append(C.crystal(p, V3(sx * .6, .5, -.2), .03, .10, AMBER, 4, .02))
        return out + wing_cases(.25, .03)
    S.deco = deco

elif FORM == 'lumoraya':
    # SHOWY: up on two legs, leaning forward over a long balancing TAIL, a big fan FRILL behind her head (glowing rim), a SAIL down her back
    # (the old wings turned into a fin of membrane with amber ribs), a crested snout, arms held up and out like a dancer.
    S.TRIS = 12000; S.BOUNDS = (V3(-.60, -.38, -1.45), V3(.60, 1.30, 1.00))
    S.AC, S.AR_ = V3(0, .50, -.30), V3(.20, .20, .22); S.HC, S.HR = V3(0, .90, .47), V3(.13, .12, .14)
    S.EBC, S.EN = V3(.07, .94, .52), nz(V3(.70, .10, .70)); S.RE = .040; S.KE = S.RE / .066
    T['thorax'] = lambda M: su(chain(M, [(0, .52, -.22), (0, .60, .10), (0, .66, .26)], [.21, .19, .14]),
                              su(chain(M, [(0, .66, .24), (0, .80, .36), (0, .88, .44)], [.12, .095, .085]), chain(M, [(0, .50, -.40), (0, .44, -.78), (0, .40, -1.18)], [.16, .07, .015]), .05), .06)
    T['head'] = lambda M: su(ell(M, S.HC, S.HR), cone(M, (0, .87, .55), (0, .83, .70), .075, .035), .04)
    T['legs'] = lambda M: limb(M, [(.14, .44, -.14), (.18, .18, .02), (.16, -.12, -.08), (.16, -.24, .04)], .11, .05, ((.16, -.27, .09), (.06, .035, .10)))
    T['arms'] = lambda M: limb(M, [(.15, .60, .20), (.27, .66, .30), (.33, .80, .38)], .05, .035, ((.34, .83, .40), (.04, .04, .04)))
    S.LAMP_U = V3(0, -1, -.3); S.LAMP_R = .12
    def deco():
        out = crown(.45, 5)
        # the frill: a fan behind the head, ribbed, a glowing rim
        o = S.HC + V3(0, .02, -.04); A = np.linspace(-.15 * np.pi, 1.15 * np.pi, 15)
        base = np.array([o + V3(np.cos(a) * .12, np.sin(a) * .11, -.02) for a in A]); tip = np.array([o + V3(np.cos(a) * .36, np.sin(a) * .32 + .05, -.14) for a in A])
        out += membrane(base, tip, MEMB, VEIN, GLOW)
        # the sail down her back: base on her spine, tip an arch
        zs = np.linspace(.18, -.55, 12); base = np.array([S.ray(V3(0, .45, z), V3(0, 1, 0)[None], .6)[0] - V3(0, .02, 0) for z in zs])
        tip = base + np.array([V3(0, .10 + .34 * np.sin(np.pi * (i + .6) / 12.6), -.04) for i in range(12)])
        out += membrane(base, tip, MEMB, VEIN, GLOW)
        return out + wing_cases(.30, .02)
    S.deco = deco

elif FORM == 'lumorvex':
    # LIGHT + FAST: a slim runner on long legs, a LONG NECK, a small BEAKED head with a swept-back blade CREST, a long thin whip of a tail for
    # balance, and her wings kept as narrow vanes along her arms; a small glowing firefly rear.
    S.TRIS = 11000; S.BOUNDS = (V3(-.62, -.40, -1.50), V3(.62, 1.40, 1.05))
    S.AC, S.AR_ = V3(0, .56, -.24), V3(.14, .14, .17); S.HC, S.HR = V3(0, 1.02, .50), V3(.095, .085, .11)
    S.EBC, S.EN = V3(.05, 1.05, .54), nz(V3(.75, .15, .65)); S.RE = .032; S.KE = S.RE / .066
    T['thorax'] = lambda M: su(ell(M, (0, .58, .02), (.15, .16, .25)),
                              su(chain(M, [(0, .62, .18), (0, .80, .30), (0, .97, .44)], [.085, .065, .055]), chain(M, [(0, .56, -.36), (0, .60, -.78), (0, .63, -1.25)], [.09, .04, .008]), .04), .06)
    T['head'] = lambda M: su(ell(M, S.HC, S.HR), cone(M, (0, .99, .58), (0, .94, .78), .05, .010), .03)
    T['legs'] = lambda M: limb(M, [(.10, .50, -.06), (.13, .26, .10), (.12, -.08, -.08), (.12, -.25, .05)], .075, .035, ((.12, -.28, .10), (.045, .03, .08)))
    T['arms'] = lambda M: limb(M, [(.11, .62, .16), (.20, .55, .08), (.23, .50, .20)], .042, .028, None)
    S.LAMP_U = V3(0, -.8, -.6); S.LAMP_R = .09
    def deco():
        out = []
        for k in range(5):                                                                                   # the swept-back blade crest
            p = S.ray(S.HC, nz(V3(0, 1, .2 - .25 * k))[None], .4)[0]; out.append(C.crystal(p, V3(0, .45 - .05 * k, -1), .022, .20 - .02 * k, AMBER if k % 2 else AMBERHI, 4, .02))
        vane = []
        for sx in (1,):                                                                                      # the arm vanes (her wings, narrow + swept)
            base = np.array([V3(.11, .62, .16), V3(.20, .55, .08), V3(.23, .50, .20)]); base = np.vstack([np.linspace(base[0], base[1], 4), np.linspace(base[1], base[2], 4)[1:]])
            tip = base + np.array([V3(.10 + .02 * i, -.05 - .03 * i, -.28 - .03 * i) for i in range(len(base))]); vane += membrane(base, tip, MEMB, VEIN, GLOW)
        out += mirror(vane)
        tail = np.array([V3(0, .60, -.78), V3(0, .62, -1.0), V3(0, .63, -1.24)])                              # the tail-tip vane (a balance fin)
        out += membrane(tail, tail + np.array([V3(0, .10, -.02), V3(0, .14, -.06), V3(0, .06, -.10)]), MEMB, VEIN, GLOW)
        out += membrane(tail, tail + np.array([V3(0, -.08, -.02), V3(0, -.11, -.06), V3(0, -.05, -.10)]), MEMB, VEIN, GLOW)
        return out + wing_cases(.30, .02)
    S.deco = deco

elif FORM == 'lumorun':
    # STRANGE + ANCIENT (pure Mana, so her light is pale, not amber): low and sprawled on four bowed legs like something older than the rest,
    # a long swan NECK that arches up and then hangs her head low (eyes closed, as today), a big helmet CREST over a hooked BEAK, a line of
    # thin pale SPINES down neck and back, moss on her shoulders, a short curled tail, and her wing-cases parted over a big glowing rear.
    S.TRIS = 13000; S.BOUNDS = (V3(-.70, -.40, -1.25), V3(.70, 1.20, 1.35))
    S.AC, S.AR_ = V3(0, .36, -.42), V3(.25, .23, .27); S.HC, S.HR = V3(0, .66, .90), V3(.11, .10, .13)
    S.EBC, S.EN = V3(.06, .69, .95), nz(V3(.70, .05, .70)); S.RE = .036; S.KE = S.RE / .066
    T['thorax'] = lambda M: su(ell(M, (0, .28, -.04), (.27, .18, .40)),
                              su(chain(M, [(0, .34, .28), (0, .64, .44), (0, .86, .62), (0, .80, .80)], [.13, .085, .07, .065]), chain(M, [(0, .34, -.66), (0, .22, -.84), (0, .10, -.82)], [.10, .05, .02]), .04), .07)
    T['head'] = lambda M: su(su(ell(M, S.HC, S.HR), cone(M, (0, .62, .99), (0, .50, 1.10), .06, .012), .03), ell(M, (0, .78, .88), (.04, .09, .14)), .03)
    T['legs'] = lambda M: np.minimum(limb(M, [(.20, .26, .26), (.40, .18, .30), (.42, -.18, .32)], .085, .06, ((.44, -.22, .35), (.08, .04, .09))),
                                     limb(M, [(.20, .26, -.32), (.40, .18, -.36), (.42, -.18, -.36)], .09, .065, ((.44, -.22, -.33), (.08, .04, .09))))
    S.LAMP_U = V3(0, -.6, -.8); S.LAMP_R = .15; S.LAMP_COLS = ((240, 232, 200), (252, 246, 222), (255, 254, 244))
    PALE, PALEHI = (238, 232, 206), (255, 252, 236); S.PAL[2] = (250, 244, 214); S.STRIPES = 3.5
    EYE, shut = eyes_closed(); base_eyes = C.eyes; C.eyes = lambda S_: [p for p in base_eyes(S_) if tuple(int(x) for x in p[2]) not in EYE]
    def deco():
        out = shut + crown(.35, 3, (PALE, PALEHI))
        Q = np.array([V3(0, .36, .28), V3(0, .66, .44), V3(0, .88, .62), V3(0, .40, .10), V3(0, .40, -.10), V3(0, .42, -.28), V3(0, .40, -.60)])
        for k, z in enumerate(np.r_[np.linspace(.30, .70, 5), np.linspace(.12, -.62, 7)]):                 # thin spines: up the neck, then the back
            y = np.interp(z, [.28, .44, .62, .70], [.40, .66, .86, .88]) if z > .25 else .40
            p = S.ray(V3(0, y - .15, z), V3(0, 1, 0)[None], .6)[0]; out.append(C.crystal(p - V3(0, .01, 0), V3(0, 1, -.35), .016, .16 - .07 * (z > .25) + .04 * np.sin(k), PALE if k % 2 else PALEHI, 4, .02))
        rng = np.random.default_rng(4)
        for k in range(26):                                                                                  # moss on her shoulders + hips (old)
            p = C.onsurf(S, V3(0, .28, -.04), [V3(rng.choice([-1, 1]) * rng.uniform(.12, .28), .48, rng.uniform(-.40, .30))])[0]; out.append(C.blob(S, p, rng.uniform(.018, .03), MOSS if k % 3 else MOSS2, 5, 8, k))
        return out + wing_cases(.42, .07, CASE, (210, 200, 170))
    S.deco = deco
else:
    raise SystemExit('form?')

def build(out):
    import trimesh
    lo, hi = S.BOUNDS; V, F = surface(S.field, lo, hi, .0085); m = trimesh.Trimesh(V, F, process=False); k = max(m.split(only_watertight=False), key=lambda c: len(c.faces))
    print('raw', len(F), 'bounds', k.bounds.round(3).tolist()); assert np.all(k.bounds[0] > lo + .005) and np.all(k.bounds[1] < hi - .005), 'surface touches BOUNDS'
    t = S.decimate(k.vertices, k.faces, S.TRIS); X = np.array(t.vertices)
    for _ in range(3): X = X - S.grad(X, 3e-3) * np.clip(S.field(X), -.004, .004)[:, None] * .6
    E, n = S.eye_normal(); print('eye at', E.round(3))
    bad = [i for i, p in enumerate(C.eyes(S)) if not np.all(np.isfinite(p[0]))]; print('non-finite parts dropped', bad)
    eye = [p for p in C.eyes(S) if np.all(np.isfinite(p[0])) and not (tuple(int(x) for x in p[2]) == tuple(S.SEAMLIN) and np.linalg.norm(p[0].mean(0) * V3(0, 1, 1) - E * V3(0, 1, 1)) > .12)]   # drop the egg's smile
    C.finish(S, X, np.array(t.faces), out, eye)
build(sys.argv[2])
