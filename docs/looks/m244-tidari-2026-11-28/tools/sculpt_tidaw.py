"""M244 sheet 24 (world, 2026-11-28): TIDARI's four awakened forms, OWNER PREVIEW. Canon spirits-species.md 'Tidari (Water): Tidarok ·
Nimbelle (Virtuoso, pure) · Tidarvex · Tidareth'; ledger stage3 #141-#144 (LOCKED, Magii #19164; looked at, never traced, never in this repo).
Canon looks: change the BODY, not the colour (Champion heavier + armoured, Virtuoso a long trailing tail, Ace a thin dart, Enigma strange);
no machine body; pose over prop (11-28); the element reads as ENERGY (M250). Copy of sheet 22's sculpt_voltaw.py on the live Tidari.
    python sculpt_tidaw.py <form> <out.glb>        form = tidarok | nimbelle | tidarvex | tidareth
Starts from the LIVE Tidari (m202-hovari-redo tools/sculpt_tidari.py, read and run, never edited: teal coat, ripple rings, the water drop on
her crown, fine beak, the fledgling Grow) and re-shapes her BY NAME (checked text swaps: egg radii, wing blades FE, tail TF / TD, beak BK,
legs, eyes, coat). Her MOTIF is a separate 'aura' part (each piece on one bone, <out>-aura.json for the rig):
  TIDAROK  (Champion)  the heaviest: a big egg, short broad wings, thick legs, a long heavy down-curved beak, a darker coat; the SPLASH she
                       stands in (her art) as a ring of water spikes under her + flung droplets (she hovers over it).
  NIMBELLE (Virtuoso)  slim, long wide pale wings, a long narrow trailing tail; she rides on MIST (her art's cloud) as soft puffs below her.
  TIDARVEX (Ace)       a fast round bullet (her art: round, beak wide): compact egg, long straight beak, big eyes; a wake of droplets streams
                       off her tail and two swirl trails behind.
  TIDARETH (Enigma)    small and slim, a long tail fan; water DRIPS off her (strange): drips hanging under her, a falling drop below, ripple
                       rings on the air beneath her where it lands (her art: the drip into a puddle)."""
import sys, os, json, types, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.dont_write_bytecode = True
LINE = os.path.join(HERE, '../../m202-hovari-redo-2026-11-27/tools'); sys.path.insert(0, LINE)
FORM = sys.argv[1] if __name__ == '__main__' else os.environ['TIDAW_FORM']
import hov_common as H
from hov_common import V3
from sculpt_v2 import normals
src = open(os.path.join(LINE, 'sculpt_tidari.py')).read()
D = dict(  # per form: egg radii scale, wing fn, tail fn, tail dir, beak fn, thigh radii, eye scale, wing colours, coat
    tidarok=dict(egg=(1.20, 1.12, 1.16), fe=lambda FE: [(a, tuple(np.array(a) + (np.array(b) - np.array(a)) * .74 - (0, .04)), w * 1.28) for a, b, w in FE],
                 tf=lambda TF: [(r, (t[0] * 1.2, t[1] * .78), w * 1.25) for r, t, w in TF], td=None,
                 bk=lambda BK: [V3(0, .792, .140), V3(0, .805, .330), V3(0, .700, .760)], thigh='0.0740, 0.0290', er=.90, wing=None,
                 coat=('#084a5a', '#107e8c', '#36aeb0')),
    nimbelle=dict(egg=(.86, .96, 1.02), fe=lambda FE: [(a, tuple(np.array(a) + (np.array(b) - np.array(a)) * 1.14), w * 1.0) for a, b, w in FE],
                  tf=lambda TF: [((.0, .0), (.0, .840), .044), ((.022, .0), (.035, .815), .046), ((.04, .01), (.07, .760), .044)], td=(0, -.24, -.34),
                  bk=lambda BK: [BK[0], V3(0, .797, .290), V3(0, .820, .720)], thigh='0.0420, 0.0160', er=1.0,
                  wing=('#5cbcc4', '#9ee0dc', '#d0f4ee', '#f0fcf8'), coat=None),
    tidarvex=dict(egg=(1.16, 1.10, 1.06), fe=lambda FE: [(a, tuple(np.array(a) + (np.array(b) - np.array(a)) * .80), w * 1.0) for a, b, w in FE],
                  tf=lambda TF: [(r, (t[0] * .8, t[1] * .7), w * .9) for r, t, w in TF], td=(0, -.22, -.32),
                  bk=lambda BK: [BK[0], V3(0, .800, .300), V3(0, .820, .800)], thigh='0.0460, 0.0170', er=1.22, wing=None,
                  coat=('#0c6878', '#1ca4b0', '#56d2cc')),
    tidareth=dict(egg=(.93, .96, .98), fe=lambda FE: [(a, tuple(np.array(a) + (np.array(b) - np.array(a)) * .80), w * 1.0) for a, b, w in FE],
                  tf=lambda TF: [(r, (t[0] * 1.15, t[1] * 1.14), w * 1.05) for r, t, w in TF], td=None,
                  bk=None, thigh='0.0400, 0.0150', er=1.05, wing=('#2aa4ae', '#70d0cc', '#b4ece6', '#e4faf6'), coat=None),
)[FORM]
def swap(a, b):
    global src; assert src.count(a) == 1, a; src = src.replace(a, b)
swap("b = ell(M, (0, .465, .025), (.190, .210, .185))", "b = ell(M, (0, .465, .025), tuple(np.array((.190, .210, .185)) * AW['egg']))")
swap("FE = [(a, b, w * 1.15) for a, b, w in FE]", "FE = AW['fe']([(a, b, w * 1.15) for a, b, w in FE])")
swap("TF = [((.0, .0), (.0, .640), .040), ((.03, .0), (.090, .610), .040), ((.05, .01), (.165, .530), .036)]",
     "TF = AW['tf']([((.0, .0), (.0, .640), .040), ((.03, .0), (.090, .610), .040), ((.05, .01), (.165, .530), .036)])")
swap("TD = V3(0, -.330, -.250)", "TD = V3(*(AW['td'] or (0, -.330, -.250)))")
swap("BK = [V3(0, .792, .130), V3(0, .797, .270), V3(0, .812, .600)]", "BK = (AW['bk'] or (lambda b: b))([V3(0, .792, .130), V3(0, .797, .270), V3(0, .812, .600)])")
if D['thigh']: swap("0.0500, 0.0187", D['thigh'])
swap("YAW, EY, ER = np.radians(42), .792, V3(.0590, .0630)", "YAW, EY, ER = np.radians(42), .792, V3(.0590, .0630) * AW['er']")
if D['wing']: swap("WING = hexes('#1f97a2', '#62c8c6', '#a8e6e0', '#d8f6f0')", "WING = hexes(*AW['wing'])")
if D['coat']: swap("TEAL = hexes('#0a5868', '#14909c', '#42c2c0')", "TEAL = hexes(*AW['coat'])")
swap("if __name__ == '__main__': H.build(", "if False: H.build(")
S = types.ModuleType('sculpt_' + FORM); S.__file__ = os.path.join(HERE, 'sculpt_tidaw.py'); S.AW = D
exec(compile(src, 'sculpt_tidari(' + FORM + ')', 'exec'), S.__dict__)
sys.modules['sculpt_' + FORM] = S
B = H.B

# ── the aura: free pieces, each (P, F, colour, bone) ──
AURA = []
def tube(pts, r0, r1, col, bone, n=6):
    P, F = H.tube(pts, list(np.linspace(r0, r1, len(pts) - 1)), n); AURA.append((P, F, col, bone))
def blob(c, r, col, bone, k=(1, 1, 1)):
    import trimesh; s = trimesh.creation.icosphere(1, 1.0); AURA.append((np.array(s.vertices) * r * np.asarray(k, float) + np.asarray(c, float), np.array(s.faces), col, bone))
def drop(tip, r, col, bone, up=True):
    """a water drop: a ball with a cone point (point up = falling drop, point down = a hanging drip's tail)"""
    import trimesh; s = trimesh.creation.icosphere(2, 1.0); P = np.array(s.vertices); y = P[:, 1]
    sgn = 1 if up else -1; m = sgn * y > 0; P[m, 0] *= 1 - sgn * y[m] * .85; P[m, 2] *= 1 - sgn * y[m] * .85; P[m, 1] *= 1.9
    AURA.append((P * r + np.asarray(tip, float) - (0, sgn * 1.9 * r, 0), np.array(s.faces), col, bone))
def ring(c, u, v, r, rt, col, bone, k=40):
    t = np.linspace(0, 2 * np.pi, k + 1); u, v = np.asarray(u, float), np.asarray(v, float); Q = np.asarray(c, float) + r * (np.cos(t)[:, None] * u + np.sin(t)[:, None] * v)
    tube(np.vstack([Q, Q[1:3]]), rt, rt, col, bone, 5)
PALE, AQUA, FOAM, WHITE = (190, 240, 245), (120, 210, 240), (225, 250, 250), (240, 252, 255)
rng = np.random.default_rng(141)
if FORM == 'tidarok':
    for k in range(9):                                                                                               # the splash: a crown of water spikes under her
        a = k / 9 * 2 * np.pi + .2; r0 = .20; c = np.array([r0 * np.cos(a), .06, .02 + r0 * np.sin(a)]); o = np.array([np.cos(a), 0, np.sin(a)])
        h = .16 + .07 * (k % 3); tube(np.array([c, c + o * .06 + (0, h * .55, 0), c + o * .13 + (0, h, 0)]), .030, .006, FOAM if k % 2 else AQUA, 'hover', 6)
        if k % 2 == 0: blob(c + o * .20 + (0, h + .08, 0), .022, WHITE, 'hover')
    ring((0, .05, .02), (1, 0, 0), (0, 0, 1), .21, .018, AQUA, 'hover')
elif FORM == 'nimbelle':
    for k, (x, z, r) in enumerate([(0, .02, .17), (.18, -.08, .13), (-.18, -.06, .13), (.10, .16, .11), (-.12, .15, .11), (.30, .08, .09), (-.30, .10, .09), (0, -.24, .11)]):
        blob((x, -.02 + .03 * (k % 2), z), r, FOAM if k % 2 else PALE, 'hover', (1, .55, 1))                            # the mist she rides
    for k in range(5): blob((rng.uniform(-.35, .35), rng.uniform(.30, .95), rng.uniform(-.2, .3)), .014, AQUA, 'hover')   # a few droplets
elif FORM == 'tidarvex':
    for k in range(8):                                                                                               # a wake of droplets off her tail
        t = k / 7; blob((rng.uniform(-.05, .05) + .03 * np.sin(k), .38 - .10 * t + rng.uniform(-.03, .03), -.30 - .66 * t), .028 - .014 * t, AQUA if k % 2 else WHITE, 'hover')
    for s in (1, -1):                                                                                                # two swirl trails
        t = np.linspace(0, 1, 14); P = np.c_[s * (.16 + .05 * np.sin(t * 9)), .52 + .06 * np.cos(t * 9), -.18 - .70 * t]; tube(P, .012, .003, PALE, 'hover', 5)
elif FORM == 'tidareth':
    for x, z, h in ((.05, .10, .07), (-.06, .06, .05), (.0, -.04, .06)): drop((x, .18 - h, z), .020, AQUA, 'chest', up=False)   # drips hanging under her
    drop((.0, -.02, .04), .042, PALE, 'hover', up=True)                                                              # the drop falling
    for r, y in ((.14, -.13), (.24, -.135), (.34, -.14)): ring((0, y, .04), (1, 0, 0), (0, 0, 1), r, .010, PALE if r < .3 else AQUA, 'hover')   # ripples where it lands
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
    b = bsrc[a0:a1].replace("lo, hi, h = V3(-.9512, -.46, -.92), V3(.9512, 1.20, .56), .0058", f"lo, hi, h = V3(-.9512, {-.62 if FORM in ('nimbelle', 'tidareth') else -.46}, {-1.30 if FORM in ('nimbelle', 'tidareth') else -.92}), V3(.9512, 1.20, .56), .0058")
    assert b != bsrc[a0:a1]; exec(compile(b, 'build', 'exec'), H.__dict__); H.build(sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 2500)
