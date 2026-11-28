"""M244 sheet 22 (assets, 2026-11-28): VOLTARI's four awakened forms, OWNER PREVIEW. Canon spirits-species.md 'Voltari (Storm): Voltarok ·
Voltarelle · Fulvex (Ace, pure) · Voltareth'; ledger stage3 #133-#136 (LOCKED, Magii #19164; looked at, never traced, never in this repo).
Canon looks: change the BODY, not the colour (Champion heavier + armoured, Virtuoso a long trailing tail, Ace a thin dart, Enigma strange);
no machine body; pose over prop (11-28); the element reads as ENERGY (M250). Copy of sheet 19's sculpt_lumaw.py on the live Voltari.
    python sculpt_voltaw.py <form> <out.glb>        form = voltarok | voltarelle | fulvex | voltareth
Starts from the LIVE Voltari (m202-hovari-redo tools/sculpt_voltari.py, read and run, never edited: slate-blue coat, lightning veins, the violet
crown crystal, needle beak, the fledgling Grow) and re-shapes her BY NAME (checked text swaps: egg radii, wing blades FE, tail TF / TD, beak BK,
legs, eyes, coat). Her MOTIF is a separate 'aura' part (each piece on one bone, <out>-aura.json for the rig):
  VOLTAROK  (Champion)  the heaviest: a big egg, short broad wings, thick legs, a heavy down-curved beak; two forked lightning FEELERS off her
                        crown (the art's antennae as energy) + two shard plates on her shoulders.
  VOLTARELLE (Virtuoso) a long narrow trailing tail; she DIVES nose-down (rig_voltaw.py pitches her body) inside a pale energy hoop, one spark.
  FULVEX    (Ace)       a thin dart: slim egg, long narrow wings, a long straight needle beak; two ghost after-images of her flank her.
  VOLTARETH (Enigma)    a round puff: big egg, stubby wings, a tiny tail, the needle beak pointing UP, paler frosted coat; sparks drift round her."""
import sys, os, json, types, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.dont_write_bytecode = True
LINE = os.path.join(HERE, '../../m202-hovari-redo-2026-11-27/tools'); sys.path.insert(0, LINE)
FORM = sys.argv[1] if __name__ == '__main__' else os.environ['VOLTAW_FORM']
import hov_common as H
from hov_common import V3
from sculpt_v2 import normals
src = open(os.path.join(LINE, 'sculpt_voltari.py')).read()
D = dict(  # per form: egg radii scale, wing fn, tail fn, tail dir, beak fn, thigh radii, eye scale, wing colours, coat
    voltarok=dict(egg=(1.18, 1.12, 1.14), fe=lambda FE: [(a, tuple(np.array(a) + (np.array(b) - np.array(a)) * .72 - (0, .04)), w * 1.25) for a, b, w in FE],
                  tf=lambda TF: [(r, (t[0] * .9, t[1] * .82), w * 1.15) for r, t, w in TF], td=None,
                  bk=lambda BK: [BK[0], V3(0, .795, .320), V3(0, .700, .720)], thigh='0.0720, 0.0280', er=.92, wing=None, coat=('#26405f', '#42658a', '#7193b2')),
    voltarelle=dict(egg=(.96, 1.0, 1.02), fe=lambda FE: FE,
                    tf=lambda TF: [((.0, .0), (.0, .800), .056), ((.025, .0), (.045, .770), .054), ((.04, .01), (.085, .700), .050)], td=(0, -.28, -.32),
                    bk=None, thigh=None, er=1.0, wing=('#6e98b8', '#a8cede', '#d6ecea', '#eef8f4'), coat=None),
    fulvex=dict(egg=(.80, .92, 1.0), fe=lambda FE: [(a, tuple(np.array(a) + (np.array(b) - np.array(a)) * 1.12), w * .62) for a, b, w in FE],
                tf=lambda TF: [(r, (t[0] * .55, t[1] * .9), w * .7) for r, t, w in TF], td=(0, -.20, -.32),
                bk=lambda BK: [BK[0], V3(0, .800, .330), V3(0, .815, 1.020)], thigh='0.0420, 0.0160', er=.95, wing=None, coat=None),
    voltareth=dict(egg=(1.26, 1.18, 1.22), fe=lambda FE: [(a, tuple(np.array(a) + (np.array(b) - np.array(a)) * .55), w * 1.0) for a, b, w in FE],
                   tf=lambda TF: [(r, (t[0] * .5, t[1] * .45), w) for r, t, w in TF], td=None,
                   bk=lambda BK: [V3(0, .805, .150), V3(0, .860, .250), V3(0, 1.120, .420)], thigh='0.0480, 0.0180', er=1.12,
                   wing=('#8eaee0', '#b6ccef', '#dce8fa', '#f2f6ff'), coat=('#5a78b4', '#8ca8dc', '#c6d8f4')),
)[FORM]
def swap(a, b):
    global src; assert src.count(a) == 1, a; src = src.replace(a, b)
swap("b = ell(M, (0, .470, .020), (.205, .215, .200))", "b = ell(M, (0, .470, .020), tuple(np.array((.205, .215, .200)) * AW['egg']))")
swap("FE = [(a, b, w * 1.15) for a, b, w in FE]", "FE = AW['fe']([(a, b, w * 1.15) for a, b, w in FE])")
swap("TF = [((.0, .0), (.0, .560), .050), ((.03, .0), (.105, .530), .048), ((.05, .01), (.200, .470), .046), ((.07, .02), (.285, .385), .040)]",
     "TF = AW['tf']([((.0, .0), (.0, .560), .050), ((.03, .0), (.105, .530), .048), ((.05, .01), (.200, .470), .046), ((.07, .02), (.285, .385), .040)])")
swap("TD = V3(0, -.300, -.240)", "TD = V3(*(AW['td'] or (0, -.300, -.240)))")
swap("BK = [V3(0, .792, .140), V3(0, .800, .300), V3(0, .835, .760)]", "BK = (AW['bk'] or (lambda b: b))([V3(0, .792, .140), V3(0, .800, .300), V3(0, .835, .760)])")
if D['thigh']: swap("0.0537, 0.0200", D['thigh'])
swap("YAW, EY, ER = np.radians(42), .797, V3(.0620, .0660)", "YAW, EY, ER = np.radians(42), .797, V3(.0620, .0660) * AW['er']")
if D['wing']: swap("WING = hexes('#5d87a8', '#9cc4d2', '#cfe6e4', '#e8f4ee')", "WING = hexes(*AW['wing'])")
if D['coat']: swap("SLATE = hexes('#2c4a6e', '#4a6f96', '#7d9fbe')", "SLATE = hexes(*AW['coat'])")
swap("if __name__ == '__main__': H.build(", "if False: H.build(")
S = types.ModuleType('sculpt_' + FORM); S.__file__ = os.path.join(HERE, 'sculpt_voltaw.py'); S.AW = D
exec(compile(src, 'sculpt_voltari(' + FORM + ')', 'exec'), S.__dict__)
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
PALE, ICE, VIO, WHITE = (214, 240, 255), (168, 214, 255), (190, 160, 255), (240, 250, 255)
rng = np.random.default_rng(133)
def bolt(p0, p1, n, amp, r0, r1, col, bone):
    t = np.linspace(0, 1, n); P = np.asarray(p0, float) + t[:, None] * (np.asarray(p1, float) - np.asarray(p0, float))
    P[1:-1] += rng.uniform(-amp, amp, (n - 2, 3)); tube(P, r0, r1, col, bone, 5); return P
if FORM == 'voltarok':
    for s in (1, -1):                                                                                                # two forked lightning feelers
        P = bolt((.05 * s, .98, .00), (.20 * s, 1.30, -.06), 6, .025, .012, .006, PALE, 'head')
        bolt(P[3], P[3] + (.09 * s, .07, .04), 3, .012, .007, .004, ICE, 'head')
        sphere((.205 * s, .66, -.01), .045, ICE, 'chest'); sphere((.235 * s, .62, -.06), .032, PALE, 'chest')          # shard plates on her shoulders
elif FORM == 'voltarelle':
    ring((0, .50, .02), (1, 0, 0), (0, 1, 0), .74, .010, PALE, 'hover')                                              # the hoop she dives through
    sphere((.52, 1.06, .02), .030, WHITE, 'hover'); bolt((.52, 1.06, .02), (.62, 1.16, .02), 3, .01, .008, .003, ICE, 'hover')
elif FORM == 'fulvex':
    for s in (1, -1):                                                                                                # two ghost after-images of her
        c = np.array([.62 * s, .48, -.42]); import trimesh
        e = trimesh.creation.icosphere(1, 1.0); P = np.array(e.vertices) * (.085, .085, .16) + c; AURA.append((P, np.array(e.faces), PALE, 'hover'))
        sphere(c + (0, .07, .14), .060, PALE, 'hover'); tube(np.array([c + (0, .07, .19), c + (0, .07, .40)]), .012, .003, PALE, 'hover', 5)
        for w in (1, -1):
            u, v = np.meshgrid(np.linspace(0, 1, 6), np.linspace(-1, 1, 4)); r0 = c + (.05 * w, .04, .02)
            G = np.stack([r0[0] + w * u * .30, r0[1] + u * .22 + .02 * v, r0[2] + .05 * v - .04 * u], -1); sheet(G, ICE, 'hover', .003)
elif FORM == 'voltareth':
    for k in range(9):                                                                                               # sparks drifting round her
        a = k / 9 * 2 * np.pi + .4; r = .42 + .08 * (k % 3); sphere((r * np.cos(a), .45 + .28 * np.sin(2.3 * a), r * np.sin(a)), .016 + .008 * (k % 2), WHITE if k % 2 else ICE, 'chest')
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
    b = bsrc[a0:a1].replace("lo, hi, h = V3(-.9512, -.46, -.92), V3(.9512, 1.20, .56), .0058", f"lo, hi, h = V3(-.9512, -.46, {-1.30 if FORM == 'voltarelle' else -.92}), V3(.9512, 1.20, .56), .0058")
    assert b != bsrc[a0:a1]; exec(compile(b, 'build', 'exec'), H.__dict__); H.build(sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 2500)
