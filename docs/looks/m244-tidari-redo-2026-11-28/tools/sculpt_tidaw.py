"""REDO 2026-11-29 (Alex 11-28 'too alike'): each form now differs in SILHOUETTE as her art does, not only in dials:
  TIDAROK a spiky crest (no crown drop), the biggest egg; NIMBELLE no crown piece, the longest blades (her rig: the wings spread flat in a glide,
  body tipped up); TIDARVEX a near-round ball, the beak OPEN with the tongue out (a static lower jaw + tongue on the head) and pink blush;
  TIDARETH a long level tail fan (her rig: wings FOLDED, she hangs still, dripping). Rig poses: rig_tidaw.py IDLE_POSE.
M244 sheet 24 (world, 2026-11-28): TIDARI's four awakened forms, OWNER PREVIEW. Canon spirits-species.md 'Tidari (Water): Tidarok ·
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
    tidarok=dict(egg=(1.26, 1.16, 1.16), fe=lambda FE: [(a, tuple(np.array(a) + (np.array(b) - np.array(a)) * 1.08 - (0, .02)), w * 1.30) for a, b, w in FE],
                 tf=lambda TF: [(r, (t[0] * 1.3, t[1] * .52), w * 1.30) for r, t, w in TF], td=None,
                 bk=lambda BK: [V3(0, .792, .140), V3(0, .805, .330), V3(0, .700, .760)], thigh='0.0740, 0.0290', er=.90, wing=None,
                 coat=('#084a5a', '#107e8c', '#36aeb0')),
    nimbelle=dict(egg=(.80, .92, 1.04), fe=lambda FE: [(a, tuple(np.array(a) + (np.array(b) - np.array(a)) * 1.30), w * .92) for a, b, w in FE],
                  tf=lambda TF: [((.0, .0), (.0, .820), .050), ((.03, .0), (.12, .780), .050), ((.05, .01), (.23, .700), .046)], td=(0, -.24, -.34),
                  bk=lambda BK: [BK[0], V3(0, .797, .290), V3(0, .820, .720)], thigh='0.0420, 0.0160', er=1.0,
                  wing=('#5cbcc4', '#9ee0dc', '#d0f4ee', '#f0fcf8'), coat=None),
    tidarvex=dict(egg=(1.30, 1.24, 1.02), fe=lambda FE: [(a, tuple(np.array(a) + (np.array(b) - np.array(a)) * .80), w * 1.0) for a, b, w in FE],
                  tf=lambda TF: [(r, (t[0] * 1.5, t[1] * .62), w * 1.15) for r, t, w in TF], td=(0, -.12, -.36),
                  bk=lambda BK: [BK[0], V3(0, .800, .300), V3(0, .820, .800)], thigh='0.0460, 0.0170', er=1.22, wing=None,
                  coat=('#0c6878', '#1ca4b0', '#56d2cc')),
    tidareth=dict(egg=(.93, .96, .98), fe=lambda FE: [(a, tuple(np.array(a) + (np.array(b) - np.array(a)) * .80), w * 1.0) for a, b, w in FE],
                  tf=lambda TF: [(r, (t[0] * 1.18, t[1] * 1.12), w * 1.05) for r, t, w in TF], td=(0, -.24, -.34),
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
# REDO: her own crown / face pieces (the crown drop is the line's; Tidarok wears a spiky crest instead, Nimbelle nothing)
if FORM in ('tidarok', 'nimbelle'): swap("def extra():", "def extra_line():")
if FORM == 'tidarok': swap("G.face(globals());", "extra = AW_CREST; G.face(globals());")
if FORM == 'tidarvex':
    swap("blush=(40, 140, 150)", "blush=(226, 120, 140)"); swap("G.face(globals());", "G.face(globals()); AW_MOUTH(globals());")
def AW_CREST():
    """Tidarok's crest: swept-back spiky feathers on her crown (her art), each rooted on the line's head ball (face() drops each onto the smaller head)"""
    out = []; HC0, R0 = np.array((0, .805, .030)), .168
    for k, (ax, el, ln) in enumerate([(0, 70, .17), (0, 48, .19), (0, 26, .17), (0, 6, .13), (24, 58, .15), (-24, 58, .15), (30, 30, .13), (-30, 30, .13)]):
        d = np.array((np.sin(np.radians(ax)) * np.cos(np.radians(el)) * .6, np.sin(np.radians(el)), -np.cos(np.radians(el)) * .4 + .25)); d /= np.linalg.norm(d)
        root = HC0 + d * R0 * .80; up = np.array((d[0] * .5, .80, -.75)); up /= np.linalg.norm(up)
        P, F = H.tube([root, root + up * ln * .5 + d * .02, root + up * ln], [.034, .020], 6); out.append((P, F, (36, 150, 162) if k % 2 else (84, 200, 204)))
    return out
def AW_MOUTH(g):
    """Tidarvex's open beak (her art): a lower jaw dropped open under the line's beak, a pink tongue curling out; static on her head bone"""
    ex = g['extra']; b0 = np.array(g['BK'][0]); tip = np.array(g['BK'][2])
    def extra():
        out = list(ex()); j0 = b0 + (0, -.040, .010); jt = j0 + (0, -.17, .36)
        P, F = H.tube([j0, j0 + (jt - j0) * .5, jt], [.036, .020], 8); out.append((P, F, (52, 56, 62)))
        P, F = H.tube([b0 + (0, -.028, .03), b0 + (0, -.06, .16), b0 + (0, -.10, .28)], [.030, .022], 8); out.append((P, F, (140, 44, 58)))                     # the open mouth
        P, F = H.tube([b0 + (0, -.050, .08), b0 + (0, -.090, .26), b0 + (0, -.160, .38), b0 + (0, -.270, .40)], [.024, .026, .020], 8); out.append((P, F, (232, 126, 146)))   # the tongue out
        return out
    g['extra'] = extra
S = types.ModuleType('sculpt_' + FORM); S.__file__ = os.path.join(HERE, 'sculpt_tidaw.py'); S.AW = D; S.AW_CREST = AW_CREST; S.AW_MOUTH = AW_MOUTH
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
# PROP-STRIP 11-29 (Alex 11-28: nothing that is not part of her): the ground props are gone: Tidarok's splash crown of water spikes, its ring
# and the flung drops (her WHOLE aura: she ships no aura part), Nimbelle's mist puffs below her, Tidareth's falling drop + the ripple rings
# beneath her. Kept: Nimbelle's few droplets in the air round her, Tidareth's drips hanging on her chest, Tidarvex untouched.
if FORM == 'tidarok':
    pass
elif FORM == 'nimbelle':
    for k in range(5): blob((rng.uniform(-.35, .35), rng.uniform(.30, .95), rng.uniform(-.2, .3)), .014, AQUA, 'hover')   # a few droplets
elif FORM == 'tidarvex':
    for k in range(8):                                                                                               # a wake of droplets off her tail
        t = k / 7; blob((rng.uniform(-.05, .05) + .03 * np.sin(k), .38 - .10 * t + rng.uniform(-.03, .03), -.30 - .66 * t), .028 - .014 * t, AQUA if k % 2 else WHITE, 'hover')
    for s in (1, -1):                                                                                                # two swirl trails
        t = np.linspace(0, 1, 14); P = np.c_[s * (.16 + .05 * np.sin(t * 9)), .52 + .06 * np.cos(t * 9), -.18 - .70 * t]; tube(P, .012, .003, PALE, 'hover', 5)
elif FORM == 'tidareth':
    for x, z, h in ((.05, .10, .07), (-.06, .06, .05), (.0, -.04, .06)): drop((x, .18 - h, z), .020, AQUA, 'chest', up=False)   # drips hanging under her
    # RING 11-29 (Alex: 'a floating ring she sits in / holds onto, since she is not flapping her wings'): an upright hoop of water round her,
    # its bottom bar under her gripping feet (feet at y ~.22, z ~.09 in the sculpt), so she sits in it like a perch; on her PELVIS bone, so it
    # bobs, settles (sit / lie) and drifts with her and is never on the ground. A pale strand winds round the hoop so it reads as moving water.
    RC, RR = np.array((0., .64, .09)), .44                                                                          # centre / radius: bottom bar y .20, top 1.08
    ring(RC, (1, 0, 0), (0, 1, 0), RR, .026, AQUA, 'pelvis', 48)
    t = np.linspace(0, 2 * np.pi, 193); a = 11 * t; e = np.c_[np.cos(t), np.sin(t), 0 * t]                             # the strand: 11 turns round the hoop
    Q = RC + RR * e + .034 * (np.cos(a)[:, None] * e + np.sin(a)[:, None] * np.array((0, 0, 1.)))
    tube(Q, .010, .010, PALE, 'pelvis', 5)
    for k, x in enumerate((-.22, .05, .27)): drop((x, .20 - .02 - .014 * k, .09), .016, WHITE if k % 2 else AQUA, 'pelvis', up=False)   # drips off the bar
else: raise SystemExit('form?')
S.AURA = AURA
_glb = B.glb
def glb_with_aura(path, parts):
    if not AURA:                                                                                                     # PROP-STRIP 11-29: Tidarok has no aura part left
        print('aura none'); json.dump([], open(path.replace('.glb', '-aura.json'), 'w')); return _glb(path, parts)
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
