"""M244 sheet 19 (assets, 2026-11-28): LUMARI's four awakened forms, OWNER PREVIEW. Canon spirits-species.md 'Lumari (Mana): Lumarkor
(Champion) · Lumarelle (Virtuoso) · Lumaris (Ace) · Sylun (Enigma, pure)'; ledger stage3 #129-#132 (LOCKED, Alex 11-28, looked at, never traced,
never in this repo). Canon looks: change the BODY, not the colour (Champion heavier + armoured, Virtuoso a long trailing tail, Ace a thin
dart, Enigma strange: extra wings / see-through); no machine body; pose over prop (11-28); the element reads as ENERGY (M250).
    python sculpt_lumaw.py <form> <out.glb>        form = lumarkor | lumarelle | lumaris | sylun
Starts from the LIVE Lumari (m202-hovari-redo tools/sculpt_lumari.py, read and run, never edited: her violet palette, gold flowing pattern,
needle beak, the fledgling Grow) and re-shapes her BY NAME (checked text swaps: egg radii, wing blades FE, tail TF / TD, beak BK, legs, eyes).
Her MOTIF is a separate 'aura' part (each piece on one bone, <out>-aura.json for the rig):
  LUMARKOR (Champion)  the heaviest: a big round egg, thick legs, short broad wings held low like arms; a gold ENERGY MANTLE over her shoulders
                       (the art's cloak as light) + a gold ring on her chest.
  LUMARELLE (Virtuoso) a long trailing fan tail swept back + two gold song ribbons streaming off it, five little light orbs round her.
  LUMARIS  (Ace)       a thin dart: slim egg, narrow swept wings, a longer needle beak tipped down; a lilac-pink energy trail streaming behind.
  SYLUN    (Enigma)    hangs UPSIDE DOWN (the rig turns her body over, rig_lumaw.py), big round eyes, one long spike of a tail, pale wings
                       and a second, ghost pair of wings of light."""
import sys, os, json, types, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.dont_write_bytecode = True
LINE = os.path.join(HERE, '../../m202-hovari-redo-2026-11-27/tools'); sys.path.insert(0, LINE)
FORM = sys.argv[1] if __name__ == '__main__' else os.environ['LUMAW_FORM']
import hov_common as H
from hov_common import V3
from sculpt_v2 import normals
src = open(os.path.join(LINE, 'sculpt_lumari.py')).read()
D = dict(  # per form: egg radii scale (x, y, z), wing fn, tail fn, tail dir, beak fn, thigh radii, eye scale, wing / tail colours, coat
    lumarkor=dict(egg=(1.16, 1.12, 1.14), fe=lambda FE: [(a, tuple(np.array(a) + (np.array(b) - np.array(a)) * .74 - (0, .05)), w * 1.22) for a, b, w in FE],
                  tf=lambda TF: [(r, (t[0] * .9, t[1] * .8), w * 1.15) for r, t, w in TF], td=None, bk=None, thigh='0.0780, 0.0300', er=.92,
                  wing=None, coat=('#291650', '#4e2c88', '#7e52bc')),
    lumarelle=dict(egg=(1.0, 1.0, 1.02), fe=lambda FE: FE,
                   tf=lambda TF: [((.0, .0), (.0, .750), .060), ((.025, .0), (.045, .720), .058), ((.04, .01), (.085, .660), .054)], td=(0, -.30, -.30), bk=None,
                   thigh=None, er=1.0, wing=('#7a52bc', '#a07ad8', '#c8aeec', '#e6d8fa'), coat=None),
    lumaris=dict(egg=(.80, .92, 1.0), fe=lambda FE: [(a, tuple(np.array(a) + (np.array(b) - np.array(a)) * 1.12), w * .62) for a, b, w in FE],
                 tf=lambda TF: [(r, (t[0] * .55, t[1] * .9), w * .7) for r, t, w in TF], td=(0, -.20, -.32),
                 bk=lambda BK: [BK[0], V3(0, .800, .330), V3(0, .700, 1.080)], thigh='0.0480, 0.0170', er=.95, wing=None, coat=('#241a5a', '#3f2e8e', '#6a52c0')),
    sylun=dict(egg=(.96, 1.04, .96), fe=lambda FE: [(a, b, w * 1.10) for a, b, w in FE],
               tf=lambda TF: [((.0, .0), (.0, .520), .046), ((.04, .0), (.060, .250), .030), ((.05, .0), (.090, .180), .026)], td=(0, -.30, -.12), bk=None,
               thigh='0.0480, 0.0170', er=1.5, wing=('#8a70c8', '#b49ee2', '#d6c8f4', '#efe8fe'), coat=None),
)[FORM]
def swap(a, b):
    global src; assert src.count(a) == 1, a; src = src.replace(a, b)
swap("b = ell(M, (0, .440, .030), (.262, .255, .250))", "b = ell(M, (0, .440, .030), tuple(np.array((.262, .255, .250)) * AW['egg']))")
swap("FE = [(a, b, w * 1.15) for a, b, w in FE]", "FE = AW['fe']([(a, b, w * 1.15) for a, b, w in FE])")
swap("TF = [((.0, .0), (.0, .500), .056), ((.05, .0), (.150, .470), .054), ((.07, .02), (.215, .330), .044)]",
     "TF = AW['tf']([((.0, .0), (.0, .500), .056), ((.05, .0), (.150, .470), .054), ((.07, .02), (.215, .330), .044)])")
swap("TD = V3(0, -.340, -.200)", "TD = V3(*(AW['td'] or (0, -.340, -.200)))")
swap("BK = [V3(0, .800, .160), V3(0, .815, .320), V3(0, .905, .860)]", "BK = (AW['bk'] or (lambda b: b))([V3(0, .800, .160), V3(0, .815, .320), V3(0, .905, .860)])")
if D['thigh']: swap("0.0562, 0.0200", D['thigh'])
swap("ER = np.radians(42), .797, V3(.0660, .0700)", "ER = np.radians(42), .797, V3(.0660, .0700) * AW['er']")
if D['wing']: swap("WING = hexes('#5e3a9e', '#8a62c4', '#b394e0', '#d4c0f2')", "WING = hexes(*AW['wing'])")
if D['coat']: swap("VIO = hexes('#2f1b5e', '#5b3596', '#8c5cc8')", "VIO = hexes(*AW['coat'])")
swap("if __name__ == '__main__': H.build(", "if False: H.build(")
S = types.ModuleType('sculpt_' + FORM); S.__file__ = os.path.join(HERE, 'sculpt_lumaw.py'); S.AW = D
exec(compile(src, 'sculpt_lumari(' + FORM + ')', 'exec'), S.__dict__)
sys.modules['sculpt_' + FORM] = S
B = H.B

# ── the aura: free pieces, each (P, F, colour, bone) ──
AURA = []
def _out(P, F):
    c = P.mean(0); v = P[F]; n = np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0]); return F if (n * (v.mean(1) - c)).sum() > 0 else F[:, ::-1]
def tube(pts, r0, r1, col, bone, n=6):
    P, F = H.tube(pts, list(np.linspace(r0, r1, len(pts) - 1)), n); AURA.append((P, F, col, bone))
def sphere(c, r, col, bone):
    import trimesh; s = trimesh.creation.icosphere(1, r); AURA.append((np.array(s.vertices) + np.asarray(c, float), np.array(s.faces), col, bone))
def sheet(G, col, bone, th=.004):
    """a thin two-sided sheet over a grid of points G[i, j] (a slab: front + back + no rim needed at this thickness)"""
    a, b = G.shape[:2]; P = G.reshape(-1, 3); idx = lambda i, j: i * b + j
    F = [f for i in range(a - 1) for j in range(b - 1) for f in ((idx(i, j), idx(i + 1, j), idx(i + 1, j + 1)), (idx(i, j), idx(i + 1, j + 1), idx(i, j + 1)))]
    F = np.array(F); n = len(P); Nn = np.zeros_like(P); v = P[F]; fn = np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0])
    for k in range(3): np.add.at(Nn, F[:, k], fn)
    Nn /= np.maximum(np.linalg.norm(Nn, axis=1, keepdims=True), 1e-9)
    AURA.append((np.vstack([P + Nn * th, P - Nn * th]), np.vstack([F, F[:, ::-1] + n]), col, bone))
def ring(c, u, v, r, rt, col, bone, k=40):
    t = np.linspace(0, 2 * np.pi, k + 1); u, v = np.asarray(u, float), np.asarray(v, float); Q = np.asarray(c, float) + r * (np.cos(t)[:, None] * u + np.sin(t)[:, None] * v)
    tube(np.vstack([Q, Q[1:3]]), rt, rt, col, bone, 5)
GOLD, GOLD2, LIL, PINK = (255, 204, 84), (255, 226, 140), (220, 190, 255), (246, 176, 236)
rng = np.random.default_rng(129)
if FORM == 'lumarkor':
    u, v = np.meshgrid(np.linspace(-1, 1, 15), np.linspace(0, 1, 9)); a = u * 1.75; R = .27 + .13 * v           # the mantle: over her shoulders, down her back
    G = np.stack([R * np.sin(a) * (1 + .1 * v), .80 - .56 * v + .03 * np.cos(3 * a) * v, -R * np.cos(a) * .9 - .02 + .05 * v ** 2], -1); sheet(G, GOLD, 'chest', .005)
    ring((0, .50, .345), (1, 0, 0), (0, 1, -.15), .085, .012, GOLD2, 'chest'); sphere((0, .50, .350), .030, GOLD, 'chest')
    for s in (1, -1): sphere((.235 * s, .70, .00), .036, GOLD2, 'chest')                                               # the mantle's two clasps
elif FORM == 'lumarelle':
    for s in (1, -1):                                                                                                # two song ribbons off the fan tail
        t = np.linspace(0, 1, 26); P = np.c_[s * (.10 + .32 * t) + .05 * s * np.sin(9 * t), .30 - .32 * t + .07 * np.sin(7 * t + s), -.25 - .95 * t]
        tube(P, .014, .004, GOLD if s > 0 else GOLD2, 'tail')
    for k in range(5): a = k / 5 * 2 * np.pi + .3; sphere((.34 * np.cos(a), .66 + .10 * np.sin(2 * a), .10 + .30 * np.sin(a)), .020 + .006 * (k % 2), GOLD2, 'chest')
elif FORM == 'lumaris':
    for s, (dx, dy) in zip((0, 1, -1), ((0, 0), (.09, .05), (-.09, .05))):                                             # the energy trail
        t = np.linspace(0, 1, 28); P = np.c_[dx * (1 + 2 * t) + .03 * np.sin(11 * t + s), .40 + dy - .05 * t + .05 * np.sin(8 * t + 1.3 * s), -.18 - 1.25 * t]
        tube(P, .030 if s == 0 else .020, .004, PINK if s == 0 else LIL, 'hover')     # on the unpitched hover bone: it streams level behind her dart
elif FORM == 'sylun':
    for s in (1, -1):                                                                                                # the ghost wings, a second pair of light
        u, v = np.meshgrid(np.linspace(0, 1, 10), np.linspace(-1, 1, 7)); root = np.array([.17, .50, S.ZW - .05])
        L = .58 * (1 - .25 * np.abs(v)); ang = -.55 + .45 * v; G = np.stack([root[0] + u * L * np.cos(ang), root[1] + u * L * np.sin(ang), root[2] - .04 * u + 0 * v], -1); G[..., 0] *= s
        sheet(G, LIL, 'arm_' + ('l' if s > 0 else 'r'), .003)
else: raise SystemExit('form?')
S.AURA = AURA
_glb = B.glb
def glb_with_aura(path, parts):
    V, Fs, Cc, bones, o = [], [], [], [], 0
    for P, f, col, bone in AURA:
        V.append(P); Fs.append(f + o); Cc.append(np.c_[np.broadcast_to(np.round(255 * (np.array(col, float) / 255.) ** 2.2), (len(P), 3)), np.full(len(P), 255)]); bones.append([len(P), bone]); o += len(P)
    V, Fs, Cc = np.vstack(V), np.vstack(Fs), np.vstack(Cc); print('aura tris', len(Fs), 'verts', len(V)); json.dump(bones, open(path.replace('.glb', '-aura.json'), 'w'))
    return _glb(path, dict(parts, aura=(V, Fs, Cc, normals(V, Fs))))
B.glb = glb_with_aura
if __name__ == '__main__':
    bsrc = open(os.path.join(LINE, 'hov_common.py')).read(); a0 = bsrc.index('def build('); a1 = bsrc.index('def hexes(')
    b = bsrc[a0:a1].replace("lo, hi, h = V3(-.9512, -.46, -.92), V3(.9512, 1.20, .56), .0058", f"lo, hi, h = V3(-.9512, {-.72 if FORM == 'sylun' else -.46}, {-1.30 if FORM == 'lumarelle' else -.92}), V3(.9512, 1.20, .56), .0058")
    assert b != bsrc[a0:a1]; exec(compile(b, 'build', 'exec'), H.__dict__); H.build(sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 2500)
