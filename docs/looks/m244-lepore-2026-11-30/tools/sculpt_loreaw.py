"""M244 sheet 36: LEPORE's four AWAKENED forms (canon spirits-species.md 'Named, the Lepara line': Terrok (Champion, pure) . Leporelle
(Virtuoso) . Leporis (Ace) . Lepormyr (Enigma); art LOCKED athernyx #109-112, Alex 'yes x 24' ad52199). Canon: 'Lepore's four carry the
growth-aura moss'; no clover / dice / mortar props, no drill or machine body. Her awakening is a RE-SHAPE of the live Lepore
(docs/looks/m202-lepara-line-2026-11-27/tools/sculpt_lepore.py, loaded fresh, never edited), on the same route as Lepaura's sheet 35
(sculpt_lepauraw.py: pose STAND / PIVOT / HOVER read by rig_loreaw.py, aura parts on bones, palette in DISPLAY hex stored through disp()).
Each form is its own creature, by the art:
  terrok      Champion  an armoured bruiser stood up: a broad barrel trunk, heavy arms + big clawed paws, thick legs; real STONE ARMOUR (grey
                         plates with moss) on shoulders, forearms, thighs and shins, a GOLD BLAZE down the chest; aura = a ring of amber cut
                         crystal prisms (the burrow ring) floating round her feet
  leporelle   Virtuoso  a slender dancer up on one toe, arms out: a LEAF SKIRT round her hips + a leaf collar (geometry), an amber heart
                         gem; aura = gold earth ribbons swirling round her + floating cut stones
  leporis     Ace       a lean racer on all fours, mid-LEAP: long hind feet, ears swept back, a big cream cotton tail, raised MOSS patches on
                         her neck and haunch; aura = soil clods + dust streaks thrown behind her
  lepormyr    Enigma    the elder: round and wide, full cheeks, eyes shut, dark ear tips, a big brow diamond; a LEAF-STONE MANTLE over her
                         shoulders (gold rim, teal gems); sits; aura = green growth sprigs rising round her + leaf motes
    uv run --no-project --with numpy,scipy,trimesh,fast_simplification,networkx python sculpt_loreaw.py <form> <out.glb>"""
import sys, os, json, importlib.util, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.dont_write_bytecode = True
M202 = os.path.join(HERE, '../../m202-lepara-line-2026-11-27/tools'); sys.path.insert(0, M202)
FORM = os.environ.get('LOREAW_FORM') or sys.argv[1]
spec = importlib.util.spec_from_file_location('sculpt_lepore', os.path.join(M202, 'sculpt_lepore.py')); F = importlib.util.module_from_spec(spec)
sys.modules['sculpt_lepore'] = F; spec.loader.exec_module(F)
S, C = F.S, F.C
from lep_common import cone, ell, su, ss, V3
from sculpt_v2 import normals

def disp(h):
    """a DISPLAY hex (what the art shows) -> the linear byte triple COLOR_0 must hold so it is SEEN as that hex"""
    c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.
    return np.round(255 * np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)).astype(int)
if os.environ.get('LOREAW_NO_DISP'): disp = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)])   # the colour-assert mutation: raw hex, no conversion

STAND = {'terrok': -.78, 'leporelle': -.82, 'leporis': .50, 'lepormyr': -.50}[FORM]   # lepormyr sits UP straight (art #112; the awakened check wants her head up)
PIVOT = V3(0, .03, -.16) if FORM != 'leporis' else V3(0, .22, -.02)
HOVER = {'leporis': .15}.get(FORM, 0.)
GLOWJ = V3(0, .17, -.03)
def _R(a): return np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])
def to_rest(Q, lift=0.):
    """a point drawn in the STOOD-UP world (her idle pose) -> the glb rest space of the glow bone (which counter-rotates)"""
    Wg = _R(STAND) @ (GLOWJ - PIVOT) + PIVOT
    return np.asarray(Q, float) - V3(0, lift, 0) - Wg + GLOWJ
def stood(M):
    """rest-space points -> where her idle's root turn puts them (body geometry drawn in the stood world)"""
    return (np.asarray(M, float) - PIVOT) @ _R(STAND).T + PIVOT
AURA = []                                                                                   # (P, F, col, bone)
rng = np.random.default_rng({'terrok': 109, 'leporelle': 110, 'leporis': 111, 'lepormyr': 112}[FORM])

def tube(Q, r, col, bone='glow', k=6, closed=False):
    Q = np.asarray(Q, float); n = len(Q); r = np.broadcast_to(np.asarray(r, float), (n,)); T = np.gradient(Q, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
    a = np.cross(T[0], V3(0, 1, 0) if abs(T[0][1]) < .9 else V3(1, 0, 0)); a /= np.linalg.norm(a); P = []
    for i in range(n):
        a = a - T[i] * (a @ T[i]); a /= np.linalg.norm(a); b = np.cross(T[i], a); an = np.arange(k) / k * 2 * np.pi
        P += list(Q[i] + r[i] * (np.cos(an)[:, None] * a + np.sin(an)[:, None] * b))
    P = np.array(P); Fc = []
    for i in range(n - 1):
        for j in range(k): p0, p1, q0, q1 = i * k + j, i * k + (j + 1) % k, (i + 1) * k + j, (i + 1) * k + (j + 1) % k; Fc += [(p0, q1, p1), (p0, q0, q1)]
    if not closed:
        P = np.vstack([P, Q[0] - T[0] * r[0] * .3, Q[-1] + T[-1] * max(r[-1], .002)]); s0, s1 = n * k, n * k + 1
        Fc += [(s0, j, (j + 1) % k) for j in range(k)] + [(s1, (n - 1) * k + (j + 1) % k, (n - 1) * k + j) for j in range(k)]
    AURA.append((P, np.array(Fc), col, bone))
def prism(base, axis, ln, r, col, k=6, lift=0.):
    """a CUT crystal: a k-sided prism with a pointed cap (flat facets, not a round cone), drawn in the stood world"""
    base, axis = np.asarray(base, float), np.asarray(axis, float) / np.linalg.norm(axis)
    Q = np.array([base, base + axis * ln * .08, base + axis * ln * .72, base + axis * ln])
    tube(to_rest(Q, lift), [r * .55, r, r, r * .02], col, k=k)
def ball(c, r, col, bone='glow', sub=1, lift=0., squash=(1, 1, 1)):
    import trimesh; t = trimesh.creation.icosphere(subdivisions=sub); P = np.asarray(c, float) + np.array(t.vertices) * r * np.asarray(squash, float)
    AURA.append((to_rest(P, lift), np.array(t.faces), col, bone))
def leaf(c, d, ln, w, col, lift=0.):
    """a flat leaf card (a pointed diamond, two-sided) from c along d"""
    c, d = np.asarray(c, float), np.asarray(d, float) / np.linalg.norm(d); s = np.cross(d, V3(0, 0, 1) if abs(d[2]) < .9 else V3(1, 0, 0)); s /= np.linalg.norm(s)
    n = np.cross(d, s) * .004
    P = np.array([c, c + d * ln * .45 + s * w, c + d * ln, c + d * ln * .45 - s * w]); P = np.vstack([P + n, P - n])
    AURA.append((to_rest(P, lift), np.array([(0, 1, 2), (0, 2, 3), (4, 6, 5), (4, 7, 6)]), col, 'glow'))
def mirror(M):
    M = np.array(M, float, copy=True); M[..., 0] = np.abs(M[..., 0]); return M
def scaled(fn, c, s):
    c, s = V3(*c), V3(*s); return lambda M: fn(c + (M - c) / s) * s.min()
FAR = lambda M: np.full(np.shape(M)[:-1], .5)
def eyes_to(iris, rim=None):
    src = S._eyes_src; src = src.replace('(120, 76, 40)', str(tuple(iris)))
    if rim: src = src.replace('(70, 44, 26)', str(tuple(rim)))
    S._eyes_src = src; exec(compile(src, 'lep_eyes', 'exec'), S.__dict__)

RAW_BODY, RAW_PLATES, _feet, _arms, _ears, _head, _tail = F.body, F.plates, S.feet, S.arms, S.ears, S.head, S.tail
AMBERA, GOLDA, PALEG = (255, 176, 64), (255, 214, 92), (255, 240, 170)
EXTRA_CLS, EXTRA_PAL = [], []
OFF = []                                                                                     # lepore classes off: 0 rim, 1 plate moss, 2 ear tip, 3 vines, 4 pads, 5 amber
D8 = disp
INEAR, BLUSH, BILL = '#f0a080', '#e8a878', '#f4e0c0'
RIMC, MOSSC, TIPC, VINEC, PADC, AMBERC = '#c9a23a', '#6f8a2c', '#5a3a22', '#5f8a3a', '#e89a84', '#f2b030'

if FORM == 'terrok':
    COAT, HEAD, FRONT = '#c98d4c', '#d29955', '#f4c058'
    RIMC, MOSSC = '#6e6458', '#8c8274'                                                       # her armour: dark stone edge, grey stone plate
    F.body = scaled(RAW_BODY, (0, -.02, -.01), (1.24, 1.10, 1.16))   # scaled about the floor: her belly stays clear of the bounds
    def armour(M):
        """stone plates (raised shells) on shoulders + forearms (Lepore's, grown) and on thighs + shins (new), x >= 0 mirrored"""
        R = _R(0.); Rz = np.array([[np.cos(.55), -np.sin(.55), 0], [np.sin(.55), np.cos(.55), 0], [0, 0, 1]])
        d = ss(ell(M, (.250, .405, .045), (.150, .060, .150), Rz), -ell(M, (.225, .355, .045), (.140, .060, .140), Rz), .012)   # big pauldron
        d = np.minimum(d, ell(M, (.200, .290, .130), (.080, .060, .085)))                                                          # forearm bracer
        d = np.minimum(d, ss(ell(M, (.245, .150, -.040), (.120, .125, .150)), -ell(M, (.215, .150, -.040), (.110, .115, .140)), .01))  # thigh greave (haunch shell)
        return np.minimum(d, ell(M, (.160, .060, .110), (.070, .055, .100)))                                                     # shin / foot greave
    F.plates = scaled(lambda M: armour(mirror(M)), (0, -.02, -.01), (1.24, 1.10, 1.16))   # the plates grow with her trunk (else her bigger body swallows them)
    S.arms = lambda M: su(scaled(_arms, (.17, .30, .10), (1.35, 1.25, 1.35))(M), ell(mirror(M), (.175, .215, .235), (.075, .055, .065)), .03)   # heavy arms, big paws
    def feet(M):
        Mm = mirror(M); d = scaled(_feet, (.135, .04, .17), (1.30, 1.15, 1.25))(M)
        for dx in (-.05, 0, .05): d = su(d, cone(Mm, V3(.135 + dx, .030, .260), V3(.135 + dx * 1.2, .012, .320), .020, .004), .008)   # claws
        return d
    S.feet = feet
    F.CHEST = ((0, .380, .215), (0, 1, -.2), (0, .2, 1), .040, .026)
    def blaze(V):                                                                           # the gold blaze down her chest + belly (fur colour)
        M = mirror(V); X, Y, Z = M.T; w = .055 + .05 * np.clip((Y - .12) / .25, 0, 1)
        return np.where((Z > .16) & (Y > .10) & (Y < .44) & (X < w) & (F.body(V) < S.arms(V)) & (F.plates(V) > F.body(V)), .02, -.05)
    def moss(V):                                                                            # moss on the armour (noise patches on the plate shells)
        M = mirror(V); X, Y, Z = M.T; n = np.sin(31 * X + 7) * np.sin(27 * Y + 3) + np.sin(23 * Z + 1) * .6
        return np.where((F.plates(V) < F.body(V) + .002) & (n > .55) & (Y > .2), .02, -.05)
    EXTRA_CLS += [blaze, moss]; EXTRA_PAL += [D8('#f6c04a'), D8('#7a8c2c')]
    eyes_to((214, 132, 40), (80, 48, 20))
    for k in range(14):                                                                     # the burrow ring: amber cut prisms floating round her feet
        a = 2 * np.pi * (k + .3 * rng.uniform()) / 14; rr = .40 + .05 * rng.uniform(); c = V3(rr * np.cos(a), -.10 + .02 * (k % 3), rr * np.sin(a) - .16)
        tilt = V3(np.cos(a) * .35, 1, np.sin(a) * .35); prism(c, tilt, .10 + .10 * rng.uniform() + .06 * (k % 2), .028 + .012 * rng.uniform(), AMBERA if k % 3 else GOLDA)
elif FORM == 'leporelle':
    COAT, HEAD, FRONT = '#b57f46', '#bd874c', '#ecc890'
    F.body = scaled(RAW_BODY, (0, -.02, -.01), (.84, 1.06, .90))
    F.plates = FAR
    S.feet = lambda M: su(scaled(_feet, (.135, .04, .17), (.75, .9, 1.05))(M), ell(mirror(M), (.120, .030, .190), (.045, .028, .085)), .02)
    S.arms = scaled(_arms, (.17, .30, .10), (.80, 1.0, .85))
    F.CHEST = ((0, .372, .168), (0, 1, -.2), (0, .2, 1), .036, .024)
    def section(ys):
        """her trunk's cross-section at stood height ys: (centre z, radius), read off her own body field"""
        g = np.linspace(-.45, .45, 91); X, Z = np.meshgrid(g, g - .16); P = np.c_[X.ravel(), np.full(X.size, ys), Z.ravel()]
        m = F.body((P - PIVOT) @ _R(STAND) + PIVOT) < 0; return (float(P[m, 2].mean()), float(np.sqrt(m.sum() * (g[1] - g[0]) ** 2 / np.pi))) if m.any() else (-.16, .05)
    NECK = section(.47); print('neck', NECK)
    YT, YB = .30, .12; (ZT, RT), (ZB, RB) = section(YT), section(.20); print('skirt sections', round(ZT, 3), round(RT, 3), round(ZB, 3), round(RB, 3))
    def leaves(M):
        """the LEAF SKIRT, one solid flared piece (no loose blades: one closed body): from her waist out + down, lobed like overlapping
        leaves round its rim, a scalloped hem; and a lobed leaf COLLAR disc round her neck (both drawn in the stood world)"""
        Ms = stood(M); X, Y, Z = Ms[..., 0], Ms[..., 1], Ms[..., 2]; t = np.clip((YT - Y) / (YT - YB), 0, 1); zc = ZT + (ZB - ZT) * t
        th = np.arctan2(Z - zc, X); lob = np.abs(np.cos(5.5 * th)); rr = (RT + .035 + (RB + .14 - RT - .035) * t ** .8) * (1 + .10 * lob)
        rad = np.hypot(X, (Z - zc) * 1.08); hem = YB - .035 * lob
        d = np.maximum.reduce([rad - rr, hem - Y, Y - YT])
        ZN, RN = NECK; rc = (RN + .07) * (1 + .12 * np.abs(np.cos(4.5 * np.arctan2(Z - ZN, X))))
        cz = (np.sqrt((X / rc) ** 2 + ((Y - .455) / .022) ** 2 + ((Z - ZN) / (rc * .95)) ** 2) - 1) * .022
        return np.minimum(d, cz)
    S.body = (lambda b: (lambda M: su(b(M), leaves(M), .006)))(S.body)
    LEAFC = D8('#6f9038')
    EXTRA_CLS.append(lambda V: np.where(leaves(V) < F.body(V) + .003, np.clip(-leaves(V) + .004, -.05, .05), -.05)); EXTRA_PAL.append(LEAFC)
    OFF = [3]
    eyes_to((150, 96, 40))
    t = np.linspace(0, 1, 44)
    for x, ph, h0 in ((1, 0, .02), (-1, 1.9, .10), (1, 3.3, .32), (-1, 4.6, .38)):          # gold earth ribbons swirling round her
        Q = np.c_[x * (.32 + .07 * np.sin(t * 7 + ph)), h0 + .72 * t, -.16 + .26 * np.cos(t * 8 + ph)]
        tube(to_rest(Q), .016 * (1 - .6 * t) + .003, GOLDA if ph < 3 else PALEG, k=5)
    import trimesh
    for k, (x, y, z, r) in enumerate(((-.36, .82, -.10, .040), (.30, .95, -.25, .034), (.46, .55, -.05, .028), (-.44, .40, -.30, .030), (.18, 1.05, -.05, .022))):
        t_ = trimesh.creation.icosphere(subdivisions=0); P = np.array(t_.vertices) * r * np.array([1.2, .9, 1.0]) @ _R(k).T + V3(x, y, z)   # cut stones (20 facets)
        AURA.append((to_rest(P), np.array(t_.faces), (196, 160, 116), 'glow'))
elif FORM == 'leporis':
    COAT, HEAD, FRONT = '#c8894a', '#d0924f', '#f0d6a8'
    F.body = scaled(RAW_BODY, (0, .20, -.01), (.86, .96, 1.04))
    F.plates = FAR
    S.feet = lambda M: su(scaled(_feet, (.135, .04, .17), (.85, .9, 1.0))(M), ell(mirror(M), (.130, .034, .230), (.056, .034, .130)), .02)   # long racing feet
    S.arms = scaled(_arms, (.17, .30, .10), (.85, 1.0, .9))
    S.tail = scaled(_tail, (0, .10, -.24), (1.9, 1.8, 1.8))                                  # the big cotton tail
    TAILC = D8('#f4e6cc')
    MOSSP = [((.150, .300, .080), (.075, .060, .070)), ((.200, .190, -.110), (.085, .075, .090)), ((.090, .420, .060), (.060, .045, .055))]
    def moss_p(M): return np.min([ell(mirror(M), c, r) for c, r in MOSSP], axis=0)
    S.body = (lambda b: (lambda M: su(b(M), np.maximum(moss_p(M), -F.body(M) - .012), .004)))(S.body)   # raised moss patches (a thin cap over the coat)
    OFF = [3, 5]
    F.CHEST = ((0, 3., 3.), (0, 1, 0), (0, 0, 1), .01, .01)                                  # the chest crystal goes (art: lost); the brow one stays faint
    EXTRA_CLS += [lambda V: np.where(moss_p(V) < .004, np.clip(-moss_p(V) + .004, -.05, .05), -.05),
                  lambda V: np.where(S.tail(V) < F.body(V), .02, -.05)]
    EXTRA_PAL += [D8('#6e8a34'), TAILC]
    eyes_to((110, 66, 30))
    for k in range(12):                                                                     # soil clods thrown behind her (leap world)
        c = V3(rng.uniform(-.18, .18), rng.uniform(.02, .30), rng.uniform(-.85, -.40)); ball(c, rng.uniform(.018, .034), (130, 92, 58), sub=1, lift=HOVER, squash=(1, .8, 1.1))
    for k in range(7):                                                                      # dust streaks
        y0 = .06 + .05 * k; x0 = rng.uniform(-.14, .14); ln = rng.uniform(.25, .45)
        Q = np.c_[np.full(8, x0), y0 + np.linspace(0, -.04, 8), np.linspace(-.32, -.32 - ln, 8)]; tube(to_rest(Q, HOVER), np.linspace(.014, .003, 8), (232, 206, 160), k=5)
elif FORM == 'lepormyr':
    COAT, HEAD, FRONT = '#b6874f', '#bf9058', '#e2c890'
    TIPC = '#2e2018'
    F.body = scaled(RAW_BODY, (0, .20, -.01), (1.16, 1.0, 1.12))
    S.head = lambda M: su(_head(M), ell(mirror(M), S.HC + V3(.150, -.100, .040), (.115, .095, .100)), .05)    # round full cheeks
    def mantle(M):
        """the leaf-stone mantle: a thick curved shell over shoulders + upper back, open at the chest, scalloped hem; teal gems at the shoulders"""
        Mm = mirror(M); X, Y, Z = Mm[..., 0], Mm[..., 1], Mm[..., 2]
        d = ss(ell(Mm, (0, .400, -.020), (.375, .170, .335)), -ell(Mm, (0, .362, -.020), (.352, .170, .312)), .012)
        d = np.maximum(d, -(Y - .285 - .024 * np.cos(X * 34)))                                # a scalloped hem
        d = np.maximum(d, Z - .17 + .5 * np.maximum(0, .07 - X))                               # open over her chest
        d = np.minimum(d, C.gem(Mm, (.290, .420, .110), (0, 1, .2), (1, .3, .6), .034, .022))
        return d
    F.plates = mantle
    F.CHEST = ((0, .330, .228), (0, 1, -.2), (0, .2, 1), .036, .024)
    def head(M):
        return su(_head(M), C.gem(M, S.HC + V3(0, .118, .190), (0, 1, .3), (0, -.3, 1), .054, .034), .004)      # the bigger brow diamond
    S.head = (lambda h: (lambda M: su(h(M), ell(mirror(M), S.HC + V3(.150, -.100, .040), (.115, .095, .100)), .05)))(head)
    RIMC, MOSSC = '#c9a23a', '#5f7f44'
    TEAL = D8('#8fd6c8')
    EXTRA_CLS.append(lambda V: np.clip(-C.gem(mirror(V), (.290, .420, .110), (0, 1, .2), (1, .3, .6), .034, .022) + .002, -.05, .05)); EXTRA_PAL.append(TEAL)
    OFF = [3]
    eyes_to((120, 76, 40))
    SPR = D8('#6f9a48')
    for x in (-1, 1):                                                                       # growth sprigs rising round her (energy green)
        for j, (dx, h) in enumerate(((.40, .85), (.50, .62))):
            t = np.linspace(0, 1, 14); Q = np.c_[x * (dx + .03 * np.sin(t * 6 + j)), .02 + h * t, -.02 + .04 * np.sin(t * 4)]
            tube(to_rest(Q), .010 * (1 - .7 * t) + .002, (130, 190, 90), k=5)
            for i in range(2, 14, 2): q = Q[i]; leaf(q, V3(x * (.6 + .3 * (i % 4 == 0)), .9, .1 * (-1) ** i), .055 - .002 * i, .018, (150, 210, 100))
    for k in range(8): ball(V3(rng.uniform(-.45, .45), rng.uniform(.30, .95), rng.uniform(-.35, .25)), rng.uniform(.008, .014), (190, 240, 140), sub=1)
else: raise SystemExit('form? terrok | leporelle | leporis | lepormyr')

S.CREAM, S.HEADC = D8(COAT), D8(HEAD)
S.BELLY, S.EARIN, S.BILLC, S.BLUSH = D8(FRONT), D8(INEAR), D8(BILL), D8(BLUSH)
S.BOUNDS = (V3(-.52, -.033 if FORM != 'leporelle' else -.20, -.70), V3(.52, 1.30, .52))   # Leporelle's skirt, drawn stood up, reaches under the rest floor
_cls = F.classes
def classes(V):
    out = _cls(V)
    for i in OFF: out[5 + i] = np.full(len(V), -.05)
    return out + [f(V) for f in EXTRA_CLS]
S.classes = classes
S.PAL = [S.BELLY, S.HEADC, S.EARIN, S.BLUSH, S.BILLC] + [D8(h) for h in (RIMC, MOSSC, TIPC, VINEC, PADC, AMBERC)] + EXTRA_PAL
_glb = S.glb
def glb_with_aura(path, parts):
    V, Fs, Cc, bones, o = [], [], [], [], 0
    for P, f, col, bone in AURA:
        V.append(P); Fs.append(f + o); Cc.append(np.c_[np.broadcast_to(np.round(255 * (np.array(col, float) / 255.) ** 2.2), (len(P), 3)), np.full(len(P), 255)]); bones.append([len(P), bone]); o += len(P)
    V, Fs, Cc = np.vstack(V), np.vstack(Fs), np.vstack(Cc); print('aura tris', len(Fs), 'verts', len(V), 'lowest', V[:, 1].min().round(3))
    json.dump(bones, open(path.replace('.glb', '-aura.json'), 'w'))
    return _glb(path, dict(parts, aura=(V, Fs, Cc, normals(V, Fs))))
S.glb = glb_with_aura
if __name__ == '__main__': C.build(S, sys.argv[2], 10000)
