"""M244 sheet 35: LEPAURA's four AWAKENED forms (canon spirits-species.md 'Named, the Lepara line': Lepaurok (Champion) . Lepaurelle
(Virtuoso) . Lepauris (Ace) . Aurun (Enigma, pure); art LOCKED athernyx #097-100, Alex 'yes x 24' ad52199). Canon names no break-out for
Lepaura, so her awakening is a RE-SHAPE of the live Lepaura (docs/looks/m202-lepara-line-2026-11-27, sculpt_lepaura.py, loaded fresh, never
edited): the moon hare kept (tall ears, gold brow crescent; canon: 'Lepaura keeps her crescent moon'; no clover / dice / mortar props).
Each form is its own body, by the art:
  lepaurok    Champion  a heavy brawler: broad barrel trunk, thick haunches + big hind feet, heavy fists; raised GOLD DIAMOND PLATES (real
                         geometry) over chest, belly, shoulders, haunches; stands in a guard; aura = a glowing gold orb in each fist (rides
                         the paw bones) with a pale rose swirl round each
  lepaurelle  Virtuoso  slender dancer, long legs, a big fluffy plume tail swept out, gold necklace + diamond; stands with her arms up and
                         sways; aura = a gold sun disc behind her + gold ribbons swirling round her
  lepauris    Ace       dark INDIGO, lean racer with long racing feet and swept ears, a gold YOKE over the shoulders + a gold crown point
                         on her brow (geometry); idle = mid-LEAP, stretched out, airborne; aura = gold spark streaks trailing behind + sparks
  aurun       Enigma    pure: round, soft grey-lavender, teal eyes, no gold marks (the pure form drops the base's ribbons + necklace); sits
                         IN a faceted violet crystal CRESCENT MOON that floats with her (aura) + a small gold crescent beside her
COLOUR (Tidebear lesson): the base finish() writes PAL bytes straight into COLOR_0, which three.js + Blender read as LINEAR, so every body
colour here is written in DISPLAY hex (sampled from the locked art) and stored through disp(). Aura + eye colours already go through ^2.2.
    uv run --no-project --with numpy,scipy,trimesh,fast_simplification,networkx python sculpt_lepauraw.py <form> <out.glb>"""
import sys, os, json, importlib.util, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.dont_write_bytecode = True
M202 = os.path.join(HERE, '../../m202-lepara-line-2026-11-27/tools'); sys.path.insert(0, M202)
FORM = os.environ.get('LEPAURAW_FORM') or sys.argv[1]
spec = importlib.util.spec_from_file_location('sculpt_lepaura', os.path.join(M202, 'sculpt_lepaura.py')); F = importlib.util.module_from_spec(spec)
sys.modules['sculpt_lepaura'] = F; spec.loader.exec_module(F)
S, C = F.S, F.C
from lep_common import cone, ell, su, ss, V3
from sculpt_v2 import normals

def disp(h):
    """a DISPLAY hex (what the art shows) -> the linear byte triple COLOR_0 must hold so it is SEEN as that hex"""
    c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.
    return np.round(255 * np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)).astype(int)

# the pose (rig_lepauraw.py reads these): root turned STAND rad about x round PIVOT; HOVER = lift off the ground in glb
BIPED = FORM in ('lepaurok', 'lepaurelle')                                                  # v2 (11-30 hub look): long two-bone hind legs, built standing
STAND = {'lepaurok': 0., 'lepaurelle': 0., 'lepauris': .55, 'aurun': 0.}[FORM]   # lepauris: tipped FORWARD into a leap
PIVOT = V3(0, .03, -.16) if FORM != 'lepauris' else V3(0, .22, -.02)
HOVER = {'lepauris': .16, 'aurun': .07}.get(FORM, 0.)
GLOWJ = V3(0, .17, -.03)
def to_rest(Q, lift=0.):
    a = STAND; R = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]]); Wg = R @ (GLOWJ - PIVOT) + PIVOT
    return np.asarray(Q, float) - V3(0, lift, 0) - Wg + GLOWJ
AURA = []                                                                                   # (P, F, col, bone)
GOLDA, PALEG, ROSE = (255, 214, 92), (255, 240, 170), (240, 190, 230)
rng = np.random.default_rng({'lepaurok': 97, 'lepaurelle': 98, 'lepauris': 99, 'aurun': 100}[FORM])

def tube(Q, r, col, bone='glow', k=6, closed=False):
    """a tube along Q with radius r (scalar, or one per point)"""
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
def ring(c, r, th, col, axis='z', n=48, lift=0.):
    a = np.linspace(0, 2 * np.pi, n + 1)[:-1]; ca, sa = np.cos(a) * r, np.sin(a) * r
    Q = {'y': np.c_[ca, np.zeros(n), sa], 'z': np.c_[ca, sa, np.zeros(n)]}[axis] + np.asarray(c, float); Q = np.vstack([Q, Q[:1]])
    tube(to_rest(Q, lift), th, col, k=6, closed=True)
def ball(c, r, col, bone='glow', sub=2, rest=False, lift=0.):
    import trimesh; t = trimesh.creation.icosphere(subdivisions=sub); P = np.asarray(c, float) + np.array(t.vertices) * r
    AURA.append((P if rest else to_rest(P, lift), np.array(t.faces), col, bone))
def mirror(M):
    M = np.array(M, float, copy=True); M[..., 0] = np.abs(M[..., 0]); return M
def scaled(fn, c, s):
    c, s = V3(*c), V3(*s); return lambda M: fn(c + (M - c) / s) * s.min()

D8 = lambda h: disp(h)
RAW_BODY = F._body                                                                           # the live Lepaura's body WITHOUT the pendant
GOLD = D8('#e8c25a'); GOLDHI = D8('#f6dc84')
OFF = []                                                                                     # base gold classes switched off: 0 ribbons, 1 necklace, 2 brow crescent, 3 pendant
EXTRA_CLS, EXTRA_PAL, GEMS = [], [], []
_feet, _arms, _ears, _head, _tail = S.feet, S.arms, S.ears, S.head, S.tail
def eyes_to(iris, rim=None):
    src = S._eyes_src; src = src.replace('(116, 156, 214)', str(tuple(iris)))
    if rim: src = src.replace('(40, 52, 96)', str(tuple(rim)))
    S._eyes_src = src; exec(compile(src, 'lep_eyes', 'exec'), S.__dict__)

def onto(fld, a, d, sink=.004):
    """the point where a ray from a (inside) along d leaves the surface fld, pulled back `sink`"""
    a, d = V3(*a), V3(*d); d = d / np.linalg.norm(d); lo, hi = 0., .6
    for _ in range(40): m = (lo + hi) / 2; lo, hi = (m, hi) if fld(mirror((a + d * m)[None]))[0] < 0 else (lo, m)
    return a + d * (lo - sink)
def leg_field(B):
    """v2 STANDING LEGS (x >= 0, mirrored): thigh (hip -> knee, knee forward), shin (knee -> ankle), a long flat hare foot with three toes"""
    def legs(M):
        d = su(cone(M, B['HIP'], B['KNEE'], *B['RT']), cone(M, B['KNEE'], B['ANKLE'], *B['RS']), .03)
        if 'MUS' in B: d = su(d, ell(M, *B['MUS']), .05)                                       # the thigh muscle
        c, r = B['FOOT']; d = su(d, ell(M, c, r), .035)
        for dx in (-.30, 0, .30): d = su(d, ell(M, c + V3(dx * r[0] * 1.6, -.15 * r[1], .80 * r[2]), (.30 * r[0], .70 * r[1], .30 * r[2])), .012)
        return d
    return legs
def flat_band(Q, w, nrm, col, bone='glow'):
    """a FLAT ribbon (both faces) along Q: width w (per point) across the unit vectors nrm x tangent"""
    Q = np.asarray(Q, float); n = len(Q); T = np.gradient(Q, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
    A = np.cross(nrm, T); A /= np.linalg.norm(A, axis=1, keepdims=True); N = np.cross(T, A); w = np.broadcast_to(np.asarray(w, float), (n,))[:, None]
    for sgn in (1, -1):
        P = np.vstack([Q + A * w / 2 + sgn * .002 * N, Q - A * w / 2 + sgn * .002 * N]); Fc = []
        for i in range(n - 1): Fc += [(i, n + i, n + i + 1), (i, n + i + 1, i + 1)] if sgn > 0 else [(i, n + i + 1, n + i), (i, i + 1, n + i + 1)]
        AURA.append((P, np.array(Fc), col, bone))
def disc(c, r, z, col, n=56, rings=4):
    """a FILLED disc facing +z (both faces), centre c"""
    a = np.arange(n) / n * 2 * np.pi; P = [V3(*c)]
    for k in range(1, rings + 1): P += [V3(*c) + V3(r * k / rings * np.cos(t), r * k / rings * np.sin(t), 0) for t in a]
    P = np.array(P); Fc = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)]
    for k in range(rings - 1):
        p, q = 1 + k * n, 1 + (k + 1) * n; Fc += [f for i in range(n) for f in ((p + i, q + i, q + (i + 1) % n), (p + i, q + (i + 1) % n, p + (i + 1) % n))]
    Fc = np.array(Fc); m = len(P); P2 = P - V3(0, 0, z)
    AURA.append((np.vstack([P, P2]), np.vstack([Fc, Fc[:, ::-1] + m]), col, 'glow'))

if FORM == 'lepaurok':
    COAT, HEAD, FRONT = '#8e81b8', '#9285bc', '#ada2cc'
    # v2: a STANDING brawler on long legs: a broad chest over a narrow waist, a strong pelvis, thick two-bone hind legs, big feet
    BIP = dict(FL=-.40, HIP=V3(.115, .02, -.02), KNEE=V3(.135, -.19, .06), ANKLE=V3(.135, -.343, -.03), RT=(.100, .072), RS=(.066, .050),
               MUS=(V3(.130, -.065, .005), (.095, .130, .105)), FOOT=(V3(.135, -.362, .065), V3(.074, .036, .125)),
               SH=V3(.225, .365, .020), HAND=V3(.268, .195, .075), hips=(0, .10, -.02), chest=(0, .26, .01), neck=(0, .40, .03), tail=(0, .06, -.19),
               cap_hips=((0, -.03, -.02), (0, .20, -.02), .26))
    def body0(M):
        d = ell(M, (0, .320, .020), (.235, .140, .170)); d = su(d, ell(M, (0, .180, 0), (.135, .090, .125)), .07)
        return su(d, ell(M, (0, .060, -.020), (.175, .100, .140)), .07)
    S.feet = leg_field(BIP)
    S.arms = lambda M: su(cone(M, BIP['SH'], BIP['HAND'], .062, .052), ell(M, BIP['HAND'] + V3(.006, -.022, .012), (.060, .056, .060)), .03)   # heavy arms + fists
    # raised gold diamond plates, each set ON her surface (a ray from inside out): pecs, shoulders, belly centre, lower belly, thighs (x >= 0, mirrored)
    tor = lambda M: np.minimum(body0(M), S.arms(M))
    GEMS = []
    for fld, a, d, up, ga, gb in ((tor, (.07, .345, 0), (.28, 0, 1), (0, 1, -.1), .052, .036), (tor, (.18, .390, 0), (1, .1, .45), (.15, 1, 0), .048, .034),
                                  (body0, (0, .225, 0), (0, 0, 1), (0, 1, 0), .052, .038), (body0, (.06, .110, 0), (.35, 0, 1), (0, 1, 0), .042, .030),
                                  (S.feet, (.125, -.080, 0), (.55, 0, 1), (0, 1, .1), .050, .034)):
        c = onto(fld, a, d); GEMS.append((tuple(c), up, tuple(V3(*d) / np.linalg.norm(d)), ga * 1.35, gb * 1.35))
    gemf = lambda M: np.min([C.gem(mirror(M), *g) for g in GEMS], axis=0)
    S.tail = lambda M: scaled(_tail, (0, .10, -.24), (.60, .55, .60))(M - V3(0, -.03, .045))
    S.body = lambda M: su(body0(M), gemf(M), .004)
    OFF = [0, 1, 3]
    EXTRA_CLS.append(lambda V: np.clip(-gemf(V) + .002, -.05, .05)); EXTRA_PAL.append(GOLD)
    eyes_to((96, 84, 110), (40, 34, 52))
    for x, s in ((1, 'l'), (-1, 'r')):                                                       # a gold orb in each fist, on the paw bone (rest space)
        c = BIP['HAND'] * V3(x, 1, 1) + V3(x * .030, -.010, .110); ball(c, .080, GOLDA, 'paw_' + s, 2, rest=True); ball(c, .050, PALEG, 'paw_' + s, 1, rest=True)
        t = np.linspace(0, 2 * np.pi * 1.25, 30); Q = c + np.c_[x * .105 * np.cos(t), .105 * np.sin(t), .02 * np.sin(3 * t)]
        tube(Q, .006, ROSE, 'paw_' + s, 5)
elif FORM == 'lepaurelle':
    COAT, HEAD, FRONT = '#8d6ea8', '#9274ad', '#c4acd8'
    # v2: a SLENDER dancer standing tall: a slim chest set low under a long neck, a narrow waist, long two-bone legs, light feet
    BIP = dict(FL=-.44, HIP=V3(.075, -.07, -.02), KNEE=V3(.085, -.245, .055), ANKLE=V3(.085, -.39, -.03), RT=(.068, .046), RS=(.044, .030),
               MUS=(V3(.085, -.130, .000), (.062, .085, .068)), FOOT=(V3(.085, -.410, .050), V3(.048, .028, .100)),
               SH=V3(.125, .290, .030), HAND=V3(.180, .075, .075), hips=(0, -.02, -.02), chest=(0, .17, .01), neck=(0, .31, .03), tail=(0, -.04, -.15),
               cap_hips=((0, -.12, -.02), (0, .10, -.01), .20), cap_chest=((0, .14, .01), (0, .29, .03), .16), cap_neck=((0, .30, .03), (0, .43, .05), .10))
    PEND = ((0, .262, .118), (0, 1, -.2), (0, .1, 1), .034, .023); F.PEND = PEND
    def body0(M):
        d = ell(M, (0, .200, .020), (.135, .105, .115)); d = su(d, cone(M, (0, .250, .025), (0, .440, .050), .068, .060), .05)   # the long neck
        d = su(d, ell(M, (0, .080, 0), (.095, .080, .085)), .06)
        return su(d, ell(M, (0, -.040, -.020), (.125, .085, .105)), .06)
    S.body = lambda M: su(body0(M), C.gem(M, *PEND), .004)
    S.feet = leg_field(BIP)
    S.arms = lambda M: su(cone(M, BIP['SH'], BIP['HAND'], .040, .028), ell(M, BIP['HAND'] + V3(.004, -.020, .010), (.032, .038, .030)), .02)   # long slender arms
    S.tail = lambda M: scaled(_tail, (0, .10, -.24), (1.15, .90, 1.50))(M - V3(0, -.135, .075))   # the big plume tail, from her rump
    OFF = [0, 1]
    def necklace(V):                                                                         # a gold band round the BASE of the long neck, dipping to the pendant
        M = mirror(V); X, Y, Z = M.T; yy = .335 - .065 * np.clip(Z / .12, 0, 1) ** 2
        return np.where((Y > .22) & (Y < .40) & (Z > -.08) & (S.head(M) > .01), np.clip(.009 - np.abs(Y - yy), -.05, .05), -.05)
    EXTRA_CLS.append(necklace); EXTRA_PAL.append(GOLD)
    eyes_to((92, 150, 220))
    # her sun: a FILLED gold disc behind her head (a paler core) + two FLAT gold ribbons swirling up either side of her
    disc((0, .72, -.30), .31, .010, GOLDA); disc((0, .72, -.288), .25, .006, PALEG)
    t = np.linspace(0, 1, 48)
    for x, ph, y0, y1, w0 in ((1, 0., -.30, 1.05, .055), (-1, 1.9, -.26, 1.10, .055), (1, 3.4, .10, .95, .036), (-1, 4.6, .14, .98, .036)):
        Q = np.c_[x * (.37 + .07 * np.sin(t * 7 + ph) + .03 * (w0 < .05)), y0 + (y1 - y0) * t, .09 * np.cos(t * 6 + ph) - .06 - .10 * (w0 < .05)]
        tw = t * 2.6 * np.pi + ph; nrm = np.c_[np.cos(tw), np.zeros_like(tw), np.sin(tw)]
        flat_band(Q, w0 * np.sin(np.pi * np.clip(t * 1.1, 0, 1)) ** .5 + .004, nrm, GOLDA if w0 > .05 else PALEG)
elif FORM == 'lepauris':
    COAT, HEAD, FRONT = '#5e5984', '#625c8a', '#8a82a8'
    S.body = scaled(RAW_BODY, (0, .20, -.01), (.86, 1.0, .96))
    S.feet = lambda M: su(_feet(M), ell(mirror(M), (.130, .036, .220), (.058, .036, .120)), .02)   # long racing feet
    def head(M):
        d = _head(M); return su(d, cone(M, S.HC + V3(0, .145, .12), S.HC + V3(0, .235, .085), .030, .004), .012)   # the gold crown point on her brow
    S.head = head
    OFF = [0, 3]
    eyes_to((70, 160, 200))
    def yoke(V):
        M = mirror(V); X, Y, Z = M.T; lowr = .30 + .11 * np.clip(X / .16, 0, 1)                 # a V pointing down at the front
        return np.where((Y > lowr) & (Y < .43) & (Z > -.10) & (RAW_BODY(M) < .006) & (S.head(M) > .01), .02, -.05)
    def crown(V):
        M = mirror(V); X, Y, Z = M.T; return np.where((Y > S.HC[1] + .16) & (Z > .06) & (X < .03) & (S.ears(M) > .005), .02, -.05)
    def stars(V):                                                                            # gold glyph-free sparkle dots on haunch + feet
        M = mirror(V); out = np.full(len(M), -.05)
        for c in ((.20, .14, .02), (.17, .06, .16), (.22, .22, -.10), (.13, .03, .26)): out = np.maximum(out, .016 - np.linalg.norm(M - V3(*c), axis=1))
        return np.clip(out, -.05, .05)
    EXTRA_CLS += [yoke, crown, stars]; EXTRA_PAL += [GOLD, GOLDHI, GOLD]
    for k in range(9):                                                                       # gold spark streaks trailing behind her (leap world)
        y0 = .10 + .045 * k + rng.uniform(-.02, .02); x0 = rng.uniform(-.14, .14); ln = rng.uniform(.30, .55)
        Q = np.c_[np.full(8, x0), y0 + np.linspace(0, -.05, 8), np.linspace(-.30, -.30 - ln, 8)]; tube(to_rest(Q, HOVER), np.linspace(.012, .002, 8), GOLDA if k % 2 else PALEG, k=5)
    for k in range(10): ball(V3(rng.uniform(-.30, .30), rng.uniform(.05, .60), rng.uniform(-.80, -.25)), rng.uniform(.010, .018), GOLDA, sub=1, lift=HOVER)
elif FORM == 'aurun':
    COAT, HEAD, FRONT = '#8a80b0', '#8e84b4', '#b8aed0'
    S.body = scaled(RAW_BODY, (0, .20, -.01), (1.12, 1.0, 1.10))
    S.head = lambda M: su(_head(M), ell(mirror(M), S.HC + V3(.135, -.095, .035), (.100, .085, .095)), .05)   # round full cheeks
    S.tail = scaled(_tail, (0, .10, -.24), (.70, .62, .70))                                  # a small soft tail
    OFF = [0, 1, 2, 3]
    eyes_to((40, 170, 180), (30, 60, 80))
    # the crystal crescent moon she sits in: faceted (4-sided), thick on her left, thin tips; tilted so its foot comes under her
    a = np.radians(np.linspace(92, 322, 60)); R0, cy = .46, .53; prof = np.sin(np.clip((a - a[0]) / (a[-1] - a[0]), 0, 1) * np.pi) ** .8
    Y = cy + R0 * np.sin(a); Q = np.c_[R0 * np.cos(a) - .02, Y, -.04 - .26 * (Y - .30)]
    tube(to_rest(Q, HOVER), .010 + .075 * prof, (176, 140, 236), k=4)
    tube(to_rest(Q + V3(.012, .010, .03), HOVER), .006 + .040 * prof, (214, 190, 250), k=4)
    t = np.radians(np.linspace(-60, 200, 24)); Q = V3(.40, .92, .02) + np.c_[.075 * np.cos(t), .075 * np.sin(t), np.zeros(24)]
    tube(to_rest(Q, HOVER), .014 * np.sin(np.linspace(0, np.pi, 24)) + .002, GOLDA, k=5)     # the small gold crescent beside her
    for x, y, z in ((-.42, .30, .05), (.36, .40, .10), (-.30, .95, -.10), (.44, .20, -.05)): ball((x, y, z), .010, (200, 170, 245), sub=1, lift=HOVER)
else: raise SystemExit('form? lepaurok | lepaurelle | lepauris | aurun')

S.CREAM, S.HEADC = D8(COAT), D8(HEAD)
S.BELLY, S.EARIN, S.BILLC, S.BLUSH = D8(FRONT), D8('#f0a0a8'), D8('#f2ecf6'), D8('#d8a0c8')
S.BOUNDS = (V3(-.48, -.033, -.70), V3(.48, 1.30, .48))
if BIPED:                                                                                    # her legs reach below the old floor: y >= FL (the rig grounds her)
    import inspect
    S.BOUNDS = (V3(-.48, BIP['FL'] - .033, -.70), V3(.48, 1.30, .48)); S.FLOOR = BIP['FL']
    _src = inspect.getsource(F._fin); _a = 'V[:, 1] = np.maximum(V[:, 1], 0)'; assert _src.count(_a) == 1
    _keep = S.finish; exec(compile(_src.replace(_a, 'V[:, 1] = np.maximum(V[:, 1], FLOOR)'), 'lep_fin_biped', 'exec'), S.__dict__); F._fin = S.finish; S.finish = _keep
else: BIP = None
_cls = F.classes
def classes(V):
    out = _cls(V)
    for i in OFF: out[5 + i] = np.full(len(V), -.05)
    return out + [f(V) for f in EXTRA_CLS]
S.classes = classes
S.PAL = [S.BELLY, S.HEADC, S.EARIN, S.BLUSH, S.BILLC, GOLD, GOLD, GOLD, GOLDHI] + EXTRA_PAL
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
