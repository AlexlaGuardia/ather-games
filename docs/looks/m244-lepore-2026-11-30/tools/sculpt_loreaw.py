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

STAND = {'terrok': 0., 'leporelle': 0., 'leporis': .50, 'lepormyr': 0.}[FORM]   # v2: terrok + leporelle are BUILT standing (BIPED), lepormyr built sitting on her stump
PIVOT = V3(0, .03, -.16) if FORM != 'leporis' else V3(0, .22, -.02)
HOVER = {'leporis': .15, 'lepormyr': .15}.get(FORM, 0.)                             # lepormyr: the stump's height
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
import ast
LEPAURA_TOOLS = os.path.abspath(os.path.join(HERE, '../../m244-lepaura-2026-11-30/tools'))
def _import_defs(path, names, ns):
    """import named functions from a peer's tool WITHOUT running its module code (that needs its own form): exec only those defs, here"""
    for n in ast.parse(open(path).read()).body:
        if isinstance(n, ast.FunctionDef) and n.name in names: exec(compile(ast.Module([n], []), path, 'exec'), ns)
_import_defs(os.path.join(LEPAURA_TOOLS, 'sculpt_lepauraw.py'), ('leg_field', 'flat_band'), globals())   # Lepaura v2's standing legs (61b0503d) + flat ribbons
BIPED = FORM in ('terrok', 'leporelle'); BIP = None                                        # v2: two-bone hind legs, built standing (rig: rig_lepauraw.BIPFIX)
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
    # v2 (11-30 hub look: she read hunched + the armour a lump): STANDS TALL on Lepaura v2's two-bone hind legs (BIP, rig = rig_lepauraw.BIPFIX),
    # an upright armoured brawler: broad chest, clean stone plates (pauldrons, forearm bracers, knee + shin greaves, thigh plates), moss on the
    # stone, a glowing GOLD chest + belly, claws on paws + feet; the amber cut-prism ring round her feet (kept)
    COAT, HEAD, FRONT = '#e4aa64', '#e8b06a', '#f8cc78'
    RIMC, MOSSC = '#6c645c', '#9a9286'                                                       # pauldron: dark stone rim, grey stone plate
    BIP = dict(FL=-.40, HIP=V3(.118, .02, -.02), KNEE=V3(.138, -.19, .06), ANKLE=V3(.138, -.343, -.03), RT=(.104, .076), RS=(.070, .054),
               MUS=(V3(.132, -.065, .005), (.098, .130, .108)), FOOT=(V3(.138, -.362, .065), V3(.080, .036, .128)),
               SH=V3(.235, .370, .020), HAND=V3(.285, .175, .080), hips=(0, .10, -.02), chest=(0, .26, .01), neck=(0, .40, .03), tail=(0, .06, -.19),
               cap_hips=((0, -.03, -.02), (0, .20, -.02), .26))
    def body0(M):
        d = ell(M, (0, .325, .020), (.245, .145, .175)); d = su(d, ell(M, (0, .185, .005), (.150, .095, .130)), .07)
        return su(d, ell(M, (0, .065, -.020), (.180, .100, .140)), .07)
    F.body = body0
    SH, HD, K_, A_, MC = BIP['SH'], BIP['HAND'], BIP['KNEE'], BIP['ANKLE'], BIP['MUS'][0]
    def armcore(M):
        d = su(cone(M, SH, HD, .066, .056), ell(M, HD + V3(.006, -.026, .014), (.064, .058, .064)), .03)
        for dx in (-.030, 0, .030): d = su(d, cone(M, HD + V3(dx, -.050, .045), HD + V3(dx * 1.3, -.100, .080), .017, .007), .008)   # claws
        return d
    def bracer(M): a = SH + .42 * (HD - SH); return cone(M, a, HD + (HD - SH) * .03, .084, .075)
    S.arms = lambda M: su(armcore(M), bracer(M), .004)
    legs0 = leg_field(BIP)
    def legcore(M):
        d = legs0(M); c = BIP['FOOT'][0]
        for dx in (-.030, 0, .030): d = su(d, cone(M, c + V3(dx, -.008, .110), c + V3(dx * 1.2, -.018, .155), .016, .007), .007)   # foot claws (>= 1.5 cm off her floor)
        return d
    def greave(M):
        d = cone(M, K_ + .14 * (A_ - K_), A_ - .06 * (A_ - K_), .090, .072)                  # shin greave
        d = np.minimum(d, ell(M, K_ + V3(0, 0, .048), (.068, .060, .050)))                   # knee cop
        return np.minimum(d, ell(M, MC + V3(.016, .012, .020), (.114, .096, .116)))           # thigh plate
    S.feet = lambda M: su(legcore(M), greave(M), .004)
    def pauldron(M):
        c = SH + V3(.005, .045, 0); Y = M[..., 1]
        d = np.maximum(ell(M, c, (.118, .088, .118)), (c[1] - .040) - Y)                     # solid domes (a hollow shell tears in the decimate)
        c2 = c - V3(-.022, .050, 0)
        d2 = np.maximum(ell(M, c2, (.112, .062, .112)), (c2[1] - .030) - Y)   # a second lame under it
        return np.minimum(d, d2)
    F.plates = pauldron
    F.CHEST = ((0, .345, .205), (0, 1, -.2), (0, .2, 1), .040, .028)
    stone = lambda M: np.minimum(np.minimum(bracer(M), greave(M)), pauldron(M))
    def limbstone(V):                                                                       # the bracers + greaves (raised over the fur): grey stone
        M = mirror(V); return np.where(np.minimum(bracer(M), greave(M)) < np.minimum(armcore(M), legcore(M)) - .001, .03, -.05)
    def blaze(V):                                                                           # the glowing gold chest + belly
        M = mirror(V); X, Y, Z = M.T; w = .07 + .09 * np.clip((Y - .04) / .30, 0, 1)
        return np.where((Z > .08) & (Y > .03) & (Y < .44) & (X < w) & (stone(M) > .004) & (armcore(M) > .004), .03, -.05)
    def moss(V):                                                                            # moss on the stone (noise patches)
        M = mirror(V); X, Y, Z = M.T; n = np.sin(31 * X + 7) * np.sin(27 * Y + 3) + np.sin(23 * Z + 1) * .6
        return np.where((stone(M) < .003) & (n > .95) & (Y > .0), .04, -.05)
    def claws(V):
        M = mirror(V); X, Y, Z = M.T; return np.where((armcore(M) < .004) & ((M - HD) @ V3(0, -.6, .8) > .05) | (legcore(M) < .004) & (Z > BIP['FOOT'][0][2] + .095), .05, -.05)
    EXTRA_CLS += [blaze, limbstone, moss, claws]; EXTRA_PAL += [D8('#ffd04e'), D8('#9a9286'), D8('#78a030'), D8('#f2e2c4')]
    OFF = [3]
    eyes_to((214, 132, 40), (80, 48, 20))
    for k in range(14):                                                                     # the burrow ring: amber cut prisms round her feet, on her floor
        a = 2 * np.pi * (k + .3 * rng.uniform()) / 14; rr = .40 + .06 * rng.uniform(); c = V3(rr * np.cos(a), BIP['FL'] + .006 + .02 * (k % 3), rr * np.sin(a) + .02)
        tilt = V3(np.cos(a) * .35, 1, np.sin(a) * .35); prism(c, tilt, .10 + .10 * rng.uniform() + .06 * (k % 2), .028 + .012 * rng.uniform(), AMBERA if k % 3 else GOLDA)
elif FORM == 'leporelle':
    # v2 (11-30 hub look: the skirt a chunky lump, she sat): a SLIM DANCER standing tall on Lepaura v2's two-bone legs (BIP, rig = BIPFIX), up on
    # one leg, arm out (the rig's idle); a short LAYERED LEAF skirt (two thin tiers of pointed leaves) + a pointed leaf collar, an amber heart gem;
    # aura = flat gold ribbons swirling round her + floating cut stones
    COAT, HEAD, FRONT = '#dea562', '#e2ab68', '#f6d6a0'
    BIP = dict(FL=-.44, HIP=V3(.075, -.07, -.02), KNEE=V3(.085, -.245, .055), ANKLE=V3(.085, -.39, -.03), RT=(.068, .046), RS=(.044, .030),
               MUS=(V3(.085, -.130, .000), (.062, .085, .068)), FOOT=(V3(.085, -.410, .050), V3(.048, .028, .100)),
               SH=V3(.125, .290, .030), HAND=V3(.180, .075, .075), hips=(0, -.02, -.02), chest=(0, .17, .01), neck=(0, .31, .03), tail=(0, -.04, -.15),
               cap_hips=((0, -.12, -.02), (0, .10, -.01), .20), cap_chest=((0, .14, .01), (0, .29, .03), .16), cap_neck=((0, .30, .03), (0, .43, .05), .10))
    def body0(M):
        d = ell(M, (0, .200, .020), (.130, .100, .110)); d = su(d, cone(M, (0, .250, .025), (0, .440, .050), .066, .058), .05)   # the long neck
        d = su(d, ell(M, (0, .080, 0), (.090, .080, .082)), .06)
        return su(d, ell(M, (0, -.040, -.020), (.120, .085, .100)), .06)
    F.plates = FAR
    S.feet = leg_field(BIP)
    S.arms = lambda M: su(cone(M, BIP['SH'], BIP['HAND'], .040, .028), ell(M, BIP['HAND'] + V3(.004, -.020, .010), (.032, .038, .030)), .02)
    S.tail = lambda M: scaled(_tail, (0, .10, -.24), (.75, .75, .75))(M - V3(0, -.140, .080))   # a small cotton tail at her rump
    F.CHEST = ((0, .215, .126), (0, 1, -.2), (0, .1, 1), .032, .022)                        # the amber heart gem
    def tier(M, y0, y1, r0, r1, nl, ph, th=.016):
        X, Y, Z = M[..., 0], M[..., 1], M[..., 2]; zc = -.012; t = np.clip((y0 - Y) / (y0 - y1), 0, 1); rr = r0 + (r1 - r0) * t ** .8
        a = np.arctan2(Z - zc, X); rad = np.hypot(X, Z - zc); hem = y1 - .045 * (1 - np.abs(np.sin(nl * a / 2 + ph))) ** 1.5   # pointed leaf tips (rounded enough to survive the decimate)
        return np.maximum.reduce([rad - rr, hem - Y, Y - y0])                             # SOLID tiers (thin shells tore in the decimate): the upper tier's lobes overhang the lower
    T1 = lambda M: tier(M, .085, -.005, .086, .152, 10, 0.)
    T2 = lambda M: tier(M, .000, -.080, .118, .178, 10, np.pi / 2)
    def collar(M):
        X, Y, Z = M[..., 0], M[..., 1], M[..., 2]; zc = .030; a = np.arctan2(Z - zc, X); rad = np.hypot(X, Z - zc)
        rmax = .100 + .035 * (1 - np.abs(np.sin(5 * a))) ** 1.5; yc = .350 - (rad - .055) * .35
        return np.maximum(np.abs(Y - yc) - .014, rad - rmax)                              # solid: her neck runs through it
    skirt = lambda M: np.minimum(np.minimum(T1(M), T2(M)), collar(M))
    F.body = lambda M: su(body0(M), skirt(M), .004)
    def leafc(fld):
        return lambda V: (lambda M: np.where((fld(M) < .002) & (fld(M) < body0(M) - .002), .04, -.05))(mirror(V))
    EXTRA_CLS += [leafc(T2), leafc(T1), leafc(collar)]; EXTRA_PAL += [D8('#4f7c30'), D8('#78a644'), D8('#6a9a3c')]
    OFF = [3]
    eyes_to((150, 96, 40))
    t = np.linspace(0, 1, 48)                                                               # flat gold ribbons swirling up round her
    for x, ph, y0, y1, w0 in ((1, 0., -.30, .95, .050), (-1, 1.9, -.20, 1.02, .050), (1, 3.4, .05, .90, .034), (-1, 4.6, .10, .92, .034)):
        Q = np.c_[x * (.36 + .07 * np.sin(t * 7 + ph)), y0 + (y1 - y0) * t, .22 * np.cos(t * 6.5 + ph) - .02]
        tw = t * 2.6 * np.pi + ph; nrm = np.c_[np.cos(tw), np.zeros_like(tw), np.sin(tw)]
        flat_band(Q, w0 * np.sin(np.pi * np.clip(t * 1.1, 0, 1)) ** .5 + .004, nrm, GOLDA if w0 > .04 else PALEG)
    import trimesh
    for k, (x, y, z, r) in enumerate(((-.40, .85, -.05, .042), (.34, 1.00, -.20, .036), (.48, .50, .02, .030), (-.46, .30, -.25, .032), (.20, 1.12, -.02, .024))):
        t_ = trimesh.creation.icosphere(subdivisions=0); P = np.array(t_.vertices) * r * np.array([1.2, .9, 1.0]) @ _R(k).T + V3(x, y, z)   # cut stones (20 facets)
        AURA.append((to_rest(P), np.array(t_.faces), (196, 160, 116), 'glow'))
elif FORM == 'leporis':
    COAT, HEAD, FRONT = '#dea25c', '#e2a862', '#f6dcae'                                     # v2: the art's golden tan (display space)
    F.body = scaled(RAW_BODY, (0, .20, -.01), (.86, .96, 1.04))
    F.plates = FAR
    S.feet = lambda M: su(scaled(_feet, (.135, .04, .17), (.85, .9, 1.0))(M), ell(mirror(M), (.130, .034, .230), (.056, .034, .130)), .02)   # long racing feet
    S.arms = scaled(_arms, (.17, .30, .10), (.85, 1.0, .9))
    _ct = scaled(_tail, (0, .10, -.24), (1.9, 1.8, 1.8))                                     # the big cotton tail, v2: tufted (fluffier)
    _tufts = [V3(*d) / np.linalg.norm(d) for d in ((0, 0, -1), (.6, .3, -.7), (0, .75, -.6), (0, -.5, -.8), (.55, -.4, -.7), (.35, .55, -.75))]
    _tc = V3(0, .105, -.300)
    S.tail = lambda M: su(_ct(M), np.min([ell(M, _tc + .085 * d, (.050, .050, .050)) for d in _tufts], axis=0), .025)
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
    # v2 (11-30 hub look: a blob of overlapping bodies): rebuilt CLEAN, by the art #112: she SITS CROSS-LEGGED ON A STUMP, round and calm, eyes
    # shut: one round pear body with a wide lap, the shins crossed in front with the soles turned up, paws resting on her knees; a green
    # leaf-stone MANTLE over her shoulders (gold rim) held by a pale DIAMOND CLASP at her throat, teal gems on the shoulders, a big gold brow
    # diamond, dark ear tips; aura = the STUMP under her (HOVER = its height) + green sprigs rising beside her + leaf motes
    COAT, HEAD, FRONT = '#e4b072', '#e8b678', '#f6e0b4'
    TIPC = '#3a2416'
    def body0(M):
        d = ell(M, (0, .215, -.010), (.230, .200, .200)); d = su(d, ell(M, (0, .105, .035), (.262, .105, .205)), .07)   # round pear + a wide lap
        return su(d, ell(M, (0, .355, .010), (.160, .100, .135)), .06)                     # shoulders under her head
    F.body = body0
    def feet(M):
        d = su(cone(M, V3(.205, .060, .050), V3(.040, .052, .200), .060, .048), ell(M, V3(.215, .065, .020), (.072, .058, .085)), .04)   # knee + shin crossing in front
        c = V3(.060, .078, .232); d = su(d, ell(M, c, (.052, .058, .030)), .02)          # the foot, sole turned up to us
        for dx in (-.026, 0, .026): d = su(d, ell(M, c + V3(dx, .052, .004), (.018, .018, .016)), .008)   # toes
        return d
    S.feet = feet
    AH = V3(.205, .150, .150)
    S.arms = lambda M: su(cone(M, V3(.165, .350, .050), AH, .052, .044), ell(M, AH + V3(.004, -.010, .020), (.050, .040, .050)), .02)   # paws resting on her knees
    BROW = (S.HC + V3(0, .120, .186), (0, 1, .3), (0, -.3, 1), .066, .042)                  # the big gold brow diamond
    S.head = (lambda h: (lambda M: su(su(h(M), ell(M, S.HC + V3(.150, -.100, .040), (.115, .095, .100)), .05), C.gem(M, *BROW), .004)))(_head)
    CLASP = ((0, .360, .170), (0, 1, .1), (0, .2, 1), .044, .032)
    SHG = ((.215, .385, .110), (0, 1, .2), (1, .3, .6), .030, .021)
    def mantle(M):
        X, Y, Z = M[..., 0], M[..., 1], M[..., 2]
        d = ss(ell(M, (0, .335, -.010), (.262, .135, .222)), -ell(M, (0, .310, -.010), (.240, .135, .200)), .010)   # a capelet ON her shoulders, down to her elbows
        d = np.maximum(d, (.225 + .022 * np.cos(X * 30 + 1.2)) - Y)                         # a scalloped hem
        d = np.maximum(d, Z - .105 - 1.4 * np.maximum(0, X - .035) - 2.5 * np.maximum(0, Y - .33))   # open below the clasp                         # open over her chest
        d = np.minimum(d, C.gem(M, *CLASP)); return np.minimum(d, C.gem(M, *SHG))
    F.plates = mantle
    F.CHEST = ((0, 3., 3.), (0, 1, 0), (0, 0, 1), .01, .01)                                 # (no chest crystal: the clasp is her chest stone)
    RIMC, MOSSC = '#c9a23a', '#5e8a44'
    gems = lambda M: np.minimum(C.gem(M, *CLASP), C.gem(M, *SHG))
    def eartip(V):
        M = mirror(V); q = (M - S.EC) @ S.ER; return np.where((q[:, 1] > .050) & (S.ears(M) < S.head(M)), .05, -.05)
    EXTRA_CLS += [lambda V: np.clip(-gems(mirror(V)) + .002, -.05, .05), lambda V: np.clip(-C.gem(mirror(V), *BROW) + .002, -.05, .05), eartip]
    EXTRA_PAL += [D8('#a8e4d8'), D8('#f2c23c'), D8(TIPC)]
    OFF = [3]
    eyes_to((120, 76, 40))
    import trimesh
    def cyl(y0, y1, r0, r1, col, n=16, top=None):                                          # a closed tapered cylinder (world y0 -> y1), lifted into rest
        a = np.arange(n) / n * 2 * np.pi; rim = lambda y, r: np.c_[r * np.cos(a) * (1 + .05 * np.sin(5 * a)), np.full(n, y), r * np.sin(a) * (1 + .05 * np.sin(5 * a)) - .02]
        P = np.vstack([rim(y0, r0), rim(y1, r1), [[0, y0, -.02], [0, y1, -.02]]]); Fc = []
        for i in range(n): j = (i + 1) % n; Fc += [(i, n + j, j), (i, n + i, n + j), (2 * n, i, j), (2 * n + 1, n + j, n + i)]
        AURA.append((to_rest(P, HOVER), np.array(Fc), col, 'glow'))
    cyl(.010, HOVER, .330, .300, (128, 88, 54)); cyl(HOVER - .004, HOVER + .006, .282, .282, (206, 168, 116))   # the stump + its cut top (rings)
    for k in range(6):                                                                      # roots flaring onto the ground
        a = 2 * np.pi * (k + .4) / 6; t = np.linspace(0, 1, 6); Q = np.c_[(.28 + .14 * t) * np.cos(a), .026 + (HOVER * .55) * (1 - t) ** 1.6, (.28 + .14 * t) * np.sin(a) - .02]
        tube(to_rest(Q, HOVER), .040 * (1 - .7 * t) + .010, (118, 80, 50), k=6)
    for k in range(9): a = rng.uniform(0, 2 * np.pi); ball(V3(.30 * np.cos(a), HOVER - .01, .30 * np.sin(a) - .02), rng.uniform(.018, .030), (110, 160, 70), sub=1, lift=HOVER)   # moss on the stump
    for x in (-1, 1):                                                                       # growth sprigs rising beside her (energy green), from the ground
        for j, (dx, h) in enumerate(((.46, .95), (.56, .70))):
            t = np.linspace(0, 1, 14); Q = np.c_[x * (dx + .03 * np.sin(t * 6 + j)), .01 + h * t, -.02 + .04 * np.sin(t * 4)]
            tube(to_rest(Q, HOVER), .010 * (1 - .7 * t) + .002, (130, 190, 90), k=5)
            for i in range(2, 14, 2): q = Q[i]; leaf(q, V3(x * (.6 + .3 * (i % 4 == 0)), .9, .1 * (-1) ** i), .060 - .002 * i, .020, (150, 210, 100), lift=HOVER)
    for k in range(8): ball(V3(rng.uniform(-.45, .45), rng.uniform(.35, 1.0), rng.uniform(-.35, .25)), rng.uniform(.008, .014), (190, 240, 140), sub=1, lift=HOVER)
else: raise SystemExit('form? terrok | leporelle | leporis | lepormyr')

S.CREAM, S.HEADC = D8(COAT), D8(HEAD)
S.BELLY, S.EARIN, S.BILLC, S.BLUSH = D8(FRONT), D8(INEAR), D8(BILL), D8(BLUSH)
S.BOUNDS = (V3(-.52, -.033, -.70), V3(.52, 1.30, .52))
if BIPED:                                                                                    # her legs reach below the old floor: y >= FL (the rig grounds her)
    import inspect
    S.BOUNDS = (V3(-.56, BIP['FL'] - .033, -.70), V3(.56, 1.30, .52)); S.FLOOR = BIP['FL']
    _src = inspect.getsource(S.finish); _a = 'V[:, 1] = np.maximum(V[:, 1], 0)'; assert _src.count(_a) == 1
    exec(compile(_src.replace(_a, 'V[:, 1] = np.maximum(V[:, 1], FLOOR)'), 'lep_fin_biped', 'exec'), S.__dict__)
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
