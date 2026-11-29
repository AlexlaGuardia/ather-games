"""M244 sheet 29: LEPNIX's four AWAKENED forms (canon spirits-species.md 'Named, the Lepara line': Lepnithar . Maraya (Virtuoso, pure) .
Lepnivex . Lepnixeth; art LOCKED athernyx #121-124, Magii #19149; Lepnixeth = the 'grown, still on dark water' pick). Lepnix has no
break-out rule in canon, so her awakening is a RE-SHAPE: the live Lepnix (docs/looks/m202-lepara-line-2026-11-27, sculpt_lepnix.py, loaded
fresh, never edited) re-shaped by name, the canon foal kept in all four (hooves, spiral horn, water-mane, chest drop; never a plain rabbit).
Leg joints stay where the live Lepnix has them, so her own four-legged rig + clips (rig_lep.py FOAL + trot_lepnix.py) carry over.
  lepnithar  Champion   the heavy one: thick legs + big hooves, a broad trunk and chest, a huge bushy mane flaring out, a big chest
                         drop; aura = a crown of water drops over her head + a water ring round her shoulders (energy)
  maraya     Virtuoso   slender, dense bubble rings, a long flowing mane and a big plume tail; she REARS in her idle (art #122: up
                         on her hind legs, forelegs tucked; the pose, not a prop); aura = a water ribbon looping round her + drops
  lepnivex   Ace        lean, long horn angled forward, mane + tail swept straight back (art #123 mid-skip); aura = speed streaks
                         along her flanks + a spray off her tail
  lepnixeth  Enigma     grown and still: slim, tall ears, a tall horn, a long mane hanging down her chest, wave stripes, pale glowing
                         eyes (art #124); aura = still teardrops hanging round her + a faint ring behind her head
Her MOTIF is a separate 'aura' part (unlit, energy), each piece on one bone (written to <out>-aura.json for the rig).
    /tmp/vulnyx-spike/venv/bin/python sculpt_lepnixaw.py <form> <out.glb>"""
import sys, os, json, importlib.util, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.dont_write_bytecode = True
M202 = os.path.join(HERE, '../../m202-lepara-line-2026-11-27/tools'); sys.path.insert(0, M202)
FORM = os.environ.get('LEPNIXAW_FORM') or sys.argv[1]
spec = importlib.util.spec_from_file_location('sculpt_lepnix', os.path.join(M202, 'sculpt_lepnix.py')); F = importlib.util.module_from_spec(spec)
sys.modules['sculpt_lepnix'] = F; spec.loader.exec_module(F)
S, C = F.S, F.C
from lep_common import cone, ell, su, ss, V3
from sculpt_v2 import normals
rng = np.random.default_rng({'lepnithar': 121, 'maraya': 122, 'lepnivex': 123, 'lepnixeth': 124}[FORM])
AURA = []                                                                                   # (P, F, col, bone)
WATER, FOAM, DEEP = (120, 236, 255), (220, 252, 255), (90, 200, 240)

def sphere(c, r, col, bone, stretch=(1, 1, 1), sub=1):
    import trimesh; t = trimesh.creation.icosphere(subdivisions=sub); AURA.append((np.asarray(c, float) + np.array(t.vertices) * r * np.asarray(stretch), np.array(t.faces), col, bone))
def drop(c, r, col, bone):
    """a teardrop: a sphere pulled up into a point"""
    import trimesh; t = trimesh.creation.icosphere(subdivisions=2); v = np.array(t.vertices) * r; up = np.clip(v[:, 1] / r, 0, 1); v[:, 0] *= 1 - .8 * up; v[:, 2] *= 1 - .8 * up; v[:, 1] += up * r * 1.2
    AURA.append((np.asarray(c, float) + v, np.array(t.faces), col, bone))
def tube(Q, r0, r1, col, bone, k=6, closed=False):
    Q = np.asarray(Q, float); n = len(Q); T = np.gradient(Q, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
    a = np.cross(T[0], V3(0, 1, 0) if abs(T[0][1]) < .9 else V3(1, 0, 0)); a /= np.linalg.norm(a); P = []
    for i in range(n):
        a = a - T[i] * (a @ T[i]); a /= np.linalg.norm(a); b = np.cross(T[i], a); r = r0 + (r1 - r0) * i / (n - 1); an = np.arange(k) / k * 2 * np.pi
        P += list(Q[i] + r * (np.cos(an)[:, None] * a + np.sin(an)[:, None] * b))
    P = np.array(P); Fc = []
    for i in range(n - 1):
        for j in range(k): p0, p1, q0, q1 = i * k + j, i * k + (j + 1) % k, (i + 1) * k + j, (i + 1) * k + (j + 1) % k; Fc += [(p0, q1, p1), (p0, q0, q1)]
    if not closed:
        P = np.vstack([P, Q[0] - T[0] * r0 * .3, Q[-1] + T[-1] * max(r1, .002)]); s0, s1 = n * k, n * k + 1
        Fc += [(s0, j, (j + 1) % k) for j in range(k)] + [(s1, (n - 1) * k + (j + 1) % k, (n - 1) * k + j) for j in range(k)]
    AURA.append((P, np.array(Fc), col, bone))
def ring(c, r, th, col, bone, axis='y', n=40):
    a = np.linspace(0, 2 * np.pi, n + 1)[:-1]; ca, sa = np.cos(a) * r, np.sin(a) * r
    Q = {'y': np.c_[ca, np.zeros(n), sa], 'z': np.c_[ca, sa, np.zeros(n)]}[axis] + np.asarray(c, float)
    Q = np.vstack([Q, Q[:1]]); tube(Q, th, th, col, bone, 6, closed=True)

def leg(M, P, r, hoof):
    d = cone(M, P[0], P[1], r[0], r[1]); d = su(d, cone(M, P[1], P[2], r[1], r[2]), .02)
    return su(d, ell(M, (P[2][0], .026, P[2][2] + .008), hoof), .015)
def set_body(trunk, chest, thigh, hip_r, fore_r, hind_r, hoof, gem=(.034, .022)):
    F.CHEST = ((0, .335, .095), (0, 1, -.1), (0, .1, 1), gem[0], gem[1])
    S.arms = lambda M: leg(M, F.FL, fore_r, hoof)
    S.feet = lambda M: su(cone(M, F.HL[1], F.HL[2], *hind_r), ell(M, (F.HL[2][0], .026, F.HL[2][2] + .008), hoof), .015)
    def body(M):
        d = ell(M, (0, .350, -.160), trunk); d = su(d, ell(M, (0, .345, -.020), chest), .06)
        d = su(d, cone(M, (0, .380, -.030), (0, .490, .020), .085, .075), .05); d = su(d, ell(M, (.085, .310, -.290), thigh), .04)
        return su(d, C.gem(M, *F.CHEST), .004)                                      # slice 2: the upper hind leg is drawn with the grown leg (body_grown)
    S.body = body; BODY_ARGS.update(form=FORM, fore_r=fore_r, hind_r=hind_r, hip_r=hip_r, hoof=hoof)
def recolour_eyes(rim, iris):
    src = S._eyes_src
    for a, b in (('(26, 70, 96)', rim), ('(70, 150, 190)', iris)): assert a in src, a; src = src.replace(a, str(tuple(b)))
    S._eyes_src = src; exec(compile(src, 'lep_eyes', 'exec'), S.__dict__)
EXTRA_CLS, EXTRA_PAL = [], []
BODY_ARGS = {}
# 11-29 FIX + Magii's re-lock (winged + horned crosses): the grown head + the wings for all four (head_grown.py)
import head_grown as HG
WING_SRGB = None
_tw, _twc = HG.apply(F, S, FORM); EXTRA_CLS.append(_tw); EXTRA_PAL.append(_twc)
import body_grown as BG                                                                     # slice 2: grown legs + wings v2
WINGS = BG.wings(FORM); GLASSY = FORM == 'lepnixeth'                                       # art #124: her wings are glass (drawn in the energy part)

if FORM == 'lepnithar':
    set_body((.165, .135, .240), (.152, .132, .125), (.076, .108, .096), .064, (.062, .048, .042), (.048, .042), (.046, .034, .050), gem=(.046, .030))
    F.MANE = F.MANE + [((x * .040, .780, -.060), (x * .140, .640, -.120), .060, .020) for x in (1, -1)] + [((x * .045, .660, -.090), (x * .150, .520, -.150), .060, .018) for x in (1, -1)] \
        + [((x * .040, .540, -.110), (x * .130, .400, -.150), .054, .016) for x in (1, -1)]
    RUFF = S.C8('#eef4ee')                                                                   # art #121: the white ruff down her throat + chest
    EXTRA_CLS.append(lambda V: np.where((V[:, 2] > -.02) & (V[:, 1] > .26) & (V[:, 1] < .62), np.clip(.105 - np.linalg.norm((np.c_[np.abs(V[:, 0]), V[:, 1:]] - V3(0, .44, .10)) * V3(1.1, .55, 1), axis=1), -.05, .05) * .3, -.05))
    EXTRA_PAL.append(RUFF)
    F.TR = [.060, .080, .086, .072, .036]
    for k in range(7):                                                                       # a crown of drops over her head
        a = np.pi * (.15 + .7 * k / 6); drop((np.cos(a) * .22, 1.00 + np.sin(a) * .10, .02 + .02 * np.sin(a)), .020, WATER if k % 2 else FOAM, 'head')
    ring((0, .42, -.06), .20, .010, WATER, 'chest'); ring((0, .44, -.06), .175, .006, FOAM, 'chest')
elif FORM == 'maraya':
    set_body((.118, .112, .228), (.118, .112, .108), (.058, .094, .084), .050, (.044, .034, .030), (.034, .030), (.035, .029, .039))
    F.MANE = [((0, .800, -.060), (.080, .600, -.190), .054, .018), ((0, .700, -.085), (.085, .500, -.230), .056, .016), ((0, .600, -.100), (.075, .420, -.250), .054, .014),
              ((0, .500, -.120), (.060, .360, -.260), .048, .012)]
    # art #122: a WHITE dancer with an ice-blue mane + wings (her coat, head, muzzle, mane; HEADC is also the lid colour the rig finds)
    S.CREAM, S.HEADC, S.BELLY, S.BILLC = map(S.C8, ('#e6f2f8', '#eef6fb', '#f6fbff', '#f4f9fc')); S.PAL[0], S.PAL[1], S.PAL[3], S.PAL[4], S.PAL[5] = S.BELLY, S.HEADC, S.HEADC, S.BILLC, S.C8('#94cdec')
    S.PAL[7] = S.C8('#7ea8c8')
    F.TP = [V3(0, .400, -.370), V3(0, .450, -.440), V3(0, .430, -.540), V3(0, .350, -.610), V3(0, .260, -.620)]; F.TR = [.052, .078, .090, .080, .040]
    for k in range(5): drop((.20 * np.cos(k * 1.3), 1.02 + .05 * k % .12, .12 * np.sin(k * 1.3)), .018, FOAM if k % 2 else WATER, 'head')
    t = np.linspace(0, 1, 60); Q = np.c_[np.cos(t * 3.4 * np.pi) * (.20 + .04 * t), .30 + .26 * t, -.17 + np.sin(t * 3.4 * np.pi) * (.26 + .04 * t)]   # a water ribbon spiralling up round her
    tube(Q, .006, .013, WATER, 'hips', 6)
elif FORM == 'lepnivex':
    set_body((.116, .108, .266), (.120, .110, .108), (.058, .092, .082), .048, (.042, .032, .028), (.032, .028), (.034, .028, .038))   # slice 2: a longer racer's trunk
    # slice 2: the mane FLOWS back + down the crest in broad locks (it read as a crest of spikes): fat roots, soft ends falling onto the neck
    F.MANE = [((0, .810, -.050), (.070, .700, -.250), .060, .026), ((0, .740, -.080), (.080, .620, -.290), .062, .026), ((0, .660, -.095), (.075, .540, -.310), .060, .024),
              ((0, .580, -.110), (.060, .470, -.310), .054, .020), ((0, .500, -.125), (.045, .420, -.300), .048, .018)]
    F.TP = [V3(0, .400, -.370), V3(0, .440, -.450), V3(0, .450, -.540), V3(0, .430, -.630), V3(0, .400, -.690)]; F.TR = [.048, .062, .066, .052, .022]
    for x in (1, -1):                                                                        # speed streaks along her flanks, swept back
        for k in range(3):
            y = .30 + .07 * k; tube(np.c_[np.full(8, x * (.150 + .01 * k)), np.full(8, y) + np.linspace(0, .02, 8), np.linspace(-.02 - .04 * k, -.38 - .04 * k, 8)], .007, .002, WATER if k % 2 else FOAM, 'hips')
    for k in range(6): sphere((rng.normal(0, .05), .40 + rng.uniform(0, .08), -.72 - .05 * k), .020 - .002 * k, FOAM if k % 2 else WATER, 'tail')
elif FORM == 'lepnixeth':
    set_body((.124, .118, .226), (.122, .114, .108), (.060, .096, .084), .050, (.044, .034, .030), (.034, .030), (.036, .030, .040), gem=(.040, .026))
    F.MANE = F.MANE + [((x * .050, .740, -.030), (x * .075, .420, .060), .044, .012) for x in (1, -1)] + [((x * .060, .700, -.070), (x * .095, .380, -.010), .044, .010) for x in (1, -1)]
    STRIPE = S.C8('#4cb4bc')
    def stripes(V):
        M = np.c_[np.abs(V[:, 0]), V[:, 1:]]; X, Y, Z = M.T
        w = np.sin(Z * 38 + np.sin(Y * 22) * 1.4); return np.where((S.body(M) < .004) & (Z < -.04) & (Y > .14), np.clip(.22 - np.abs(w), -.05, .05) * .1, -.05)
    EXTRA_CLS.append(stripes); EXTRA_PAL.append(STRIPE)
    recolour_eyes((150, 220, 228), (214, 250, 250))
    for x, y, z in ((.30, .70, .05), (-.28, .78, -.05), (.26, .52, -.25), (-.30, .55, -.22), (.20, .88, -.10), (-.18, .95, .02)):
        drop((x, y, z), .022, WATER, 'chest')
    ring((0, .90, -.20), .17, .006, FOAM, 'head', axis='z')
else: raise SystemExit('form? lepnithar | maraya | lepnivex | lepnixeth')

S.BOUNDS = (V3(-.36, -.033, -.78), V3(.36, 1.22, .42))                               # her longer tails / horns fit
if EXTRA_CLS:
    _cls = S.classes
    S.classes = lambda V: _cls(V) + [f(V) for f in EXTRA_CLS]; S.PAL = S.PAL + EXTRA_PAL
BG.install(F, S, **BODY_ARGS)                                                                # the upper parts lifted, the grown legs in the final space
if GLASSY:                                                                                  # her glass wings ride the chest bone in the aura (see-through, additive)
    AURA.append((WINGS[0], WINGS[1], None, 'chest')); WING_SRGB = WINGS[2]
_glb = S.glb
def glb_with_aura(path, parts):
    V, Fs, Cc, bones, o = [], [], [], [], 0
    for P, f, col, bone in AURA:
        lin = (np.asarray(WING_SRGB[:, :3], float) if col is None else np.broadcast_to(np.array(col, float), (len(P), 3)))
        V.append(P + [0, BG.LIFT[FORM], 0]); Fs.append(f + o); Cc.append(np.c_[np.round(255 * (lin / 255.) ** 2.2), np.full(len(P), 255)]); bones.append([len(P), bone]); o += len(P)
    V, Fs, Cc = np.vstack(V), np.vstack(Fs), np.vstack(Cc); print('aura tris', len(Fs), 'verts', len(V), 'lowest', V[:, 1].min().round(3))
    json.dump(bones, open(path.replace('.glb', '-aura.json'), 'w'))
    wV, wF, wC = WINGS; wV = wV + [0, BG.LIFT[FORM], 0]; print('wing tris', len(wF), 'verts', len(wV), 'lowest', wV[:, 1].min().round(3), 'span', np.ptp(wV[:, 0]).round(3), 'top', wV[:, 1].max().round(3))
    json.dump(dict(glassy=GLASSY, verts=int(len(wV)), tris=int(len(wF)), top=float(wV[:, 1].max()), span=float(np.ptp(wV[:, 0]))), open(path.replace('.glb', '-wings.json'), 'w'))
    out = dict(parts, aura=(V, Fs, Cc, normals(V, Fs)))
    if not GLASSY: out['wings'] = (wV, wF, wC, normals(wV, wF))
    return _glb(path, out)
S.glb = glb_with_aura
if __name__ == '__main__': C.build(S, sys.argv[2], 8400 if FORM == 'lepnixeth' else 8000)   # 8400 (was 10000): room under the 9.8k vertex budget for the wings (Lepnixeth's wave stripes split more verts: 7200)
