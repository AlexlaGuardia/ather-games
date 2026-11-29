"""M244 sheet 23 (play, 2026-11-28): OBSIDARI's four awakened forms, OWNER PREVIEW. Canon spirits-species.md 'Obsidari (Earth): Geothar
(Champion, pure) · Obsidaya · Obsidis · Obsidmyr'; ledger stage3 #137-#140 (LOCKED, Magii #19164; looked at, never traced, never in this repo).
Canon looks: change the BODY, not the colour (Champion heavier + armoured, Virtuoso a long trailing tail, Ace a thin dart, Enigma strange);
no machine body; pose over prop (11-28); the element reads as ENERGY (M250). Copy of sheet 22's sculpt_voltaw.py on the live Obsidari.
    python sculpt_obsaw.py <form> <out.glb>        form = geothar | obsidaya | obsidis | obsidmyr
Starts from the LIVE Obsidari (m202-hovari-redo tools/sculpt_obsidari.py, read and run, never edited: amber stone-chip feathers, the gem collar,
flank stones in moss, the chip ridge on her crown, the fledgling Grow) and re-shapes her BY NAME (checked text swaps: egg radii, wing blades FE,
tail TF / TD, beak BK, legs, eyes, coat). Every form's art has a long needle beak, so all four get a longer beak than Obsidari's short one.
Her MOTIF is a separate 'aura' part (each piece on one bone, <out>-aura.json for the rig):
  GEOTHAR  (Champion)  the heaviest: a big egg, short broad wings, thick legs; obsidian ARMOUR shards on her chest + shoulders set with green
                       gems (the art's black plate armour as energy-lit stone, on her body, not a held prop).
  OBSIDAYA (Virtuoso)  round and settled, a long narrow trailing tail; green crystals sprouting at her back (PROP-STRIP 11-29: the
                       cradle of energy rings under her, the art's moss bowl, is gone).
  OBSIDIS  (Ace)       a thin dart: slim egg, long narrow wings, a long straight needle beak; a PRISM wing (three bands of light) behind each
                       wing, on the wing's own bone so it beats with her; green gem flecks on her breast.
  OBSIDMYR (Enigma)    a round puff: big egg, stubby wings, a tiny tail, a mottled moss-green coat; gems FLOAT in a loose crown over her head."""
import sys, os, json, types, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.dont_write_bytecode = True
LINE = os.path.join(HERE, '../../m202-hovari-redo-2026-11-27/tools'); sys.path.insert(0, LINE)
FORM = sys.argv[1] if __name__ == '__main__' else os.environ['OBSAW_FORM']
import hov_common as H
from hov_common import V3
from sculpt_v2 import normals
src = open(os.path.join(LINE, 'sculpt_obsidari.py')).read()
D = dict(  # per form: egg radii scale, wing fn, tail fn, tail dir, beak fn, thigh radii, eye scale, wing colours, coat, belly
    geothar=dict(egg=(1.18, 1.12, 1.14), fe=lambda FE: [(a, tuple(np.array(a) + (np.array(b) - np.array(a)) * .80 - (0, .03)), w * 1.15) for a, b, w in FE],
                 tf=lambda TF: [(r, (t[0] * .95, t[1] * .9), w * 1.1) for r, t, w in TF], td=None,
                 bk=lambda BK: [BK[0], V3(0, .815, .320), V3(0, .860, .800)], thigh='0.0740, 0.0280', er=.92, wing=None, coat=None, belly=None),
    obsidaya=dict(egg=(1.10, 1.06, 1.10), fe=lambda FE: FE,
                  tf=lambda TF: [((.0, .0), (.0, .800), .056), ((.025, .0), (.045, .770), .054), ((.04, .01), (.085, .700), .050)], td=(0, -.28, -.32),
                  bk=lambda BK: [BK[0], V3(0, .812, .320), V3(0, .850, .780)], thigh=None, er=1.0, wing=None, coat=None, belly=('#f0cc84',)),
    obsidis=dict(egg=(.80, .92, 1.0), fe=lambda FE: [(a, tuple(np.array(a) + (np.array(b) - np.array(a)) * 1.10), w * .80) for a, b, w in FE],   # w .62 closed a handle (11-28)
                 tf=lambda TF: [(r, (t[0] * .55, t[1] * .9), w * .8) for r, t, w in TF], td=(0, -.20, -.32),
                 bk=lambda BK: [BK[0], V3(0, .808, .330), V3(0, .825, .900)], thigh='0.0420, 0.0160', er=.95, wing=None, coat=None, belly=None),
    obsidmyr=dict(egg=(1.26, 1.18, 1.22), fe=lambda FE: [(a, tuple(np.array(a) + (np.array(b) - np.array(a)) * .55), w * 1.0) for a, b, w in FE],
                  tf=lambda TF: [(r, (t[0] * .5, t[1] * .5), w) for r, t, w in TF], td=None,
                  bk=lambda BK: [BK[0], V3(0, .830, .320), V3(0, .930, .700)], thigh='0.0480, 0.0180', er=1.12,
                  wing=('#6a6428', '#8c8a3c', '#a8a85a', '#c4c07a'), coat=('#4a4420', '#76703a', '#9c9458'), belly=('#a89a62',)),
)[FORM]
def swap(a, b):
    global src; assert src.count(a) == 1, a; src = src.replace(a, b)
swap("b = ell(M, (0, .450, .020), (.250, .245, .240))", "b = ell(M, (0, .450, .020), tuple(np.array((.250, .245, .240)) * AW['egg']))")
swap("FE = [(a, b, w * 1.15) for a, b, w in FE]", "FE = AW['fe']([(a, b, w * 1.15) for a, b, w in FE])")
swap("TF = [((.0, .0), (.0, .440), .066), ((.04, .0), (.140, .420), .064), ((.07, .02), (.240, .360), .058), ((.08, .03), (.235, .300), .050)]",
     "TF = AW['tf']([((.0, .0), (.0, .440), .066), ((.04, .0), (.140, .420), .064), ((.07, .02), (.240, .360), .058), ((.08, .03), (.235, .300), .050)])")
swap("TD = V3(0, -.310, -.215)", "TD = V3(*(AW['td'] or (0, -.310, -.215)))")
swap("BK = [V3(0, .800, .175), V3(0, .815, .300), V3(0, .875, .640)]", "BK = (AW['bk'] or (lambda b: b))([V3(0, .800, .175), V3(0, .815, .300), V3(0, .875, .640)])")
if D['thigh']: swap("0.0600, 0.0225", D['thigh'])
swap("YAW, EY, ER = np.radians(42), .805, V3(.0680, .0720)", "YAW, EY, ER = np.radians(42), .805, V3(.0680, .0720) * AW['er']")
if D['wing']: swap("WING = hexes('#b0681e', '#d89a40', '#ecbe68', '#f4d48a')", "WING = hexes(*AW['wing'])")
if D['coat']: swap("AMB = hexes('#6e3c10', '#a8641c', '#d89a3c')", "AMB = hexes(*AW['coat'])")
if D['belly']: swap("BELLY = C8('#e8b45a') / 255.", "BELLY = C8(AW['belly'][0]) / 255.")
swap("if __name__ == '__main__': H.build(", "if False: H.build(")
S = types.ModuleType('sculpt_' + FORM); S.__file__ = os.path.join(HERE, 'sculpt_obsaw.py'); S.AW = D
exec(compile(src, 'sculpt_obsidari(' + FORM + ')', 'exec'), S.__dict__)
sys.modules['sculpt_' + FORM] = S
B = H.B

# ── the aura: free pieces, each (P, F, colour, bone) ──
AURA = []
import trimesh
def tube(pts, r0, r1, col, bone, n=6):
    P, F = H.tube(pts, list(np.linspace(r0, r1, len(pts) - 1)), n); AURA.append((P, F, col, bone))
def sphere(c, r, col, bone):
    s = trimesh.creation.icosphere(1, r); AURA.append((np.array(s.vertices) + np.asarray(c, float), np.array(s.faces), col, bone))
def shard(c, sc, col, bone, tilt=0.):
    """a faceted stone / crystal: an icosahedron stretched by sc (x, y, z), tilted about z"""
    s = trimesh.creation.icosphere(0, 1.0); P = np.array(s.vertices) * np.asarray(sc, float); ct, st = np.cos(tilt), np.sin(tilt)
    P = P @ np.array([[ct, st, 0], [-st, ct, 0], [0, 0, 1]]); AURA.append((P + np.asarray(c, float), np.array(s.faces), col, bone))
def sheet(G, col, bone, th=.004):
    """a thin two-sided sheet over a grid of points G[i, j]"""
    a, b = G.shape[:2]; P = G.reshape(-1, 3); idx = lambda i, j: i * b + j
    F = [f for i in range(a - 1) for j in range(b - 1) for f in ((idx(i, j), idx(i + 1, j), idx(i + 1, j + 1)), (idx(i, j), idx(i + 1, j + 1), idx(i, j + 1)))]
    F = np.array(F); n = len(P); Nn = np.zeros_like(P); v = P[F]; fn = np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0])
    for k in range(3): np.add.at(Nn, F[:, k], fn)
    Nn /= np.maximum(np.linalg.norm(Nn, axis=1, keepdims=True), 1e-9)
    AURA.append((np.vstack([P + Nn * th, P - Nn * th]), np.vstack([F, F[:, ::-1] + n]), col, bone))
def ring(c, u, v, r, rt, col, bone, k=40):
    t = np.linspace(0, 2 * np.pi, k + 1); u, v = np.asarray(u, float), np.asarray(v, float); Q = np.asarray(c, float) + r * (np.cos(t)[:, None] * u + np.sin(t)[:, None] * v)
    tube(np.vstack([Q, Q[1:3]]), rt, rt, col, bone, 5)
def surf(c0, d, out=.0):
    """the body's surface along the ray c0 + t d (bisection on the sculpt's own field), pushed out by `out`"""
    c0, d = np.asarray(c0, float), np.asarray(d, float) / np.linalg.norm(d); f = lambda t: float(S.field((c0 + t * d)[None])[0])
    lo, hi = 0., .8
    if f(lo) > 0 or f(hi) < 0: return c0 + .3 * d
    for _ in range(30):
        m = (lo + hi) / 2; lo, hi = (m, hi) if f(m) < 0 else (lo, m)
    return c0 + (lo + out) * d
OBS, GEM, MOSSG, PALEG, WHITE = (36, 42, 40), (70, 230, 130), (130, 210, 90), (200, 250, 190), (240, 250, 240)
PRISM = [(255, 196, 228), (180, 236, 255), (236, 255, 190)]
if FORM == 'geothar':
    C0 = (0, .52, .02)
    for d, sc, tl in (((1, .55, .25), (.085, .060, .050), .5), ((1, .25, .55), (.075, .065, .050), .2), ((.45, .05, 1), (.070, .085, .045), .1), ((.5, -.35, 1), (.060, .070, .045), -.2)):
        for s in (1, -1):                                                                                       # obsidian armour: shoulder + chest shards
            p = surf(C0, (d[0] * s, d[1], d[2]), .010); shard(p, (sc[0] * 1.8, sc[1] * 1.7, sc[2] * .9), OBS, 'chest', tl * s)   # broad plates (11-28 first pass read as pebbles)
            sphere(surf(C0, (d[0] * s, d[1], d[2]), .050), .018, GEM, 'chest')                                     # a green gem set in each
    p = surf(C0, (0, -.15, 1), .012); shard(p, (.120, .150, .040), OBS, 'chest'); sphere(surf(C0, (0, -.15, 1), .05), .020, GEM, 'chest')
elif FORM == 'obsidaya':
    # PROP-STRIP 11-29 (Alex 11-28: nothing that is not part of her, so she moves normally): the CRADLE of three energy rings under her (the
    # art's moss bowl) was a ground prop and is gone; the green crystals at her back ride her chest and stay.
    C0 = (0, .55, .0)
    for d, sc, tl in (((.55, .8, -.35), (.030, .075, .030), -.4), ((.25, .9, -.6), (.026, .062, .026), -.15), ((.75, .45, -.5), (.024, .055, .024), -.7), ((-.4, .85, -.5), (.024, .058, .024), .35)):
        p = surf(C0, d, .03); shard(p, sc, GEM, 'chest', tl)                                                       # green crystals sprouting at her back
elif FORM == 'obsidis':
    WR = np.array(S.WR, float); tips = [np.array(b, float) for a, b, w in S.FE]; z = S.ZW - .03
    for side, bone in ((1, 'hand_l'), (-1, 'hand_r')):                                                          # a prism wing behind each wing: three bands
        for k, col in enumerate(PRISM):
            js = tips[2 * k:2 * k + 3] if k < 2 else tips[4:7]
            u = np.linspace(0, 1, 6); G = np.zeros((6, len(js), 3))
            for j, t in enumerate(js):
                end = WR + (t - WR) * 1.18 + (0, -.07 - .02 * k); G[:, j, 0] = side * (WR[0] + u * (end[0] - WR[0])); G[:, j, 1] = WR[1] + u * (end[1] - WR[1]); G[:, j, 2] = z - .006 * k
            sheet(G, col, bone, .003)
    C0 = (0, .55, .02)
    for d in ((.35, .2, 1), (-.35, .2, 1), (.55, -.1, .9), (-.55, -.1, .9), (0, .05, 1)):                       # green gem flecks on her breast
        sphere(surf(C0, d, .006), .016, GEM, 'chest')
elif FORM == 'obsidmyr':
    for k, (x, y, z, r, col) in enumerate(((-.16, 1.30, .05, .055, (200, 240, 90)), (.10, 1.38, .02, .045, (150, 230, 230)), (.24, 1.26, .10, .040, (120, 220, 160)),
                                            (-.28, 1.22, -.04, .032, (250, 190, 210)), (.0, 1.24, -.14, .030, (230, 250, 150)), (.18, 1.46, -.06, .028, (250, 200, 220)),
                                            (-.06, 1.50, .10, .022, (190, 240, 240)))):        # gems floating in a loose crown over her head
        shard((x, y, z), (r * .8, r * 1.5, r * .8), col, 'hover', .3 * (k % 3 - 1))
    for k in range(6):
        a = k / 6 * 2 * np.pi + .3; sphere((.30 * np.cos(a), 1.18 + .05 * np.sin(3 * a), .30 * np.sin(a)), .010, WHITE, 'hover')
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
    b = bsrc[a0:a1].replace("lo, hi, h = V3(-.9512, -.46, -.92), V3(.9512, 1.20, .56), .0058", f"lo, hi, h = V3(-.9512, -.46, {-1.30 if FORM == 'obsidaya' else -.92}), V3(.9512, 1.20, .56), .0058")
    assert b != bsrc[a0:a1]; exec(compile(b, 'build', 'exec'), H.__dict__); H.build(sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 2500)
