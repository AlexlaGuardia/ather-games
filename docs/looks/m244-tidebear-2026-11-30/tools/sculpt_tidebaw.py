"""M244 sheet 31: TIDEBEAR's four AWAKENED forms (canon spirits-species.md 'Named, the Dewbear line': Tidebrok . Hibernyx (Virtuoso,
pure; ruled 2026-07-05) . Tidebvex . Tidebmyr; art LOCKED athernyx assets/stage3 093-096, Alex 'yes x 24' ad52199). The Dewbear's
awakening is the COCOON'S BREAK-OUT: the slug column (the live Tidebear, docs/looks/m202-dewbear-line-2026-11-26 + M215) cracks and an
ice bear steps out. Same pipeline and number space as sheet 27 (Lumebear's four, ../../m244-lumebear-2026-11-28/tools/sculpt_lumaw.py:
its bear(), eyes(), Geo and finish are imported unedited), same 24-bone quadruped plan (rig_tidebaw.py = rig_lumaw.py). Each body read
from her own locked art (looked at, never traced):
  tidebrok  Champion   the frost bruiser: broad shoulders under crystal pauldrons, ice shards up her back + on her head, crystal cuffs on
                        all four legs, a pale chevron chest; her WATER = cold light where the crystal breaks out of her (aura, energy)
  hibernyx  Virtuoso   PURE, the ice-titan (canon: colossal, ancient, crystalline): the biggest, tall and round, a big round head with
                        big blue eyes and a small smile, a body of pale facets with a flame-shaped swirl on her belly; the swirl glows
                        and snowflakes hang round her shoulders (aura)
  tidebvex  Ace        the sprinter: head low and forward, eyes shut in a grin, a frost MANE of spikes swept back off her neck and down
                        her back; light along every spike and streaks over her (aura). The art's ice spray off the ground is a move, not her
  tidebmyr  Enigma     the calm one on four legs: heavy and low, eyes shut, a tall crest of ice crystals along her spine; the crest
                        glows from inside, a few motes over it (aura)
No ground props (Alex 11-28 prop-strip law; 11-29 echo-strip: breath / spray / copies are MOVES). Generic marks only, no canon glyphs.
    uv run --no-project --with numpy,scipy,trimesh,fast_simplification,networkx python sculpt_tidebaw.py <form> <out.glb> [tris]"""
import sys, os, types
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../../m244-lumebear-2026-11-28/tools'))
import sculpt_lumaw as LW
from sculpt_lumaw import BC, Geo, bear, landmarks, eyes, onsurf, su, ss, ell, cone, mir, rotz, lin
ICE = (150, 236, 255); FROST = (214, 250, 255)

def eyes_shut(D, f, g, w=.012, blush=None):
    """closed eyes: a dark arc each side (the art's calm / grinning shut eyes), the nose, and a blush under each"""
    hy, hz, hr = g['head'][0], g['head'][1], g['hr']
    for s in (1, -1):
        c = np.array([s * hr * .42, hy + hr * .12, hz + hr * .9]); dx = hr * .17
        D.path([c + (s * -dx, .004, 0), c + (0, -.012, .01), c + (s * dx, .004, 0)], w, (30, 40, 60), 6, .004)
        if blush: p, n = onsurf(f, [c + (s * .03, -hr * .3, 0)]); D.lens(p[0] + n[0] * .002, hr * .16, .3, n[0], blush, 2)
    p, n = onsurf(f, [(0, hy - hr * .12, hz + hr * 1.3)]); D.lens(p[0] + n[0] * .002, hr * .17, .55, n[0], (34, 30, 44), 2)

def cones(P, L, mirror=True):
    Q = mir(P) if mirror else P; d = np.full(P.shape[:-1], 9.)
    for a, b, r in L: d = np.minimum(d, cone(Q, a, b, r, .008))
    return d

FORMS = {}
# ---- Tidebrok (Champion): the frost bruiser ----
G = dict(ty=.50, tr=(.38, .34, .40), head=(.86, .38), hr=.20, neck=.18, ear=.07, sx=.26, zf=.22, zh=-.22, leg=.12,
         tail=((0, .46, -.36), (0, .42, -.44), .06, .04))
SH = [((.05, .98, .32), (.08, 1.22, .27), .05), ((.12, .96, .26), (.20, 1.14, .20), .04),                         # crown spikes on her head
      ((.30, .80, .16), (.44, 1.06, .10), .08), ((.37, .72, .04), (.56, .92, -.02), .07),                         # off the pauldrons
      ((.07, .82, -.04), (.11, 1.14, -.12), .075), ((.13, .78, -.22), (.20, 1.06, -.34), .065), ((.20, .68, -.32), (.36, .88, -.46), .055),   # up her back
      ((.30, .30, .22), (.43, .44, .26), .045), ((.30, .28, -.20), (.43, .40, -.26), .045), ((.31, .20, .24), (.42, .28, .30), .035)]          # leg cuffs
def pauld(P): M = mir(P); return su(ell(M, (.27, .68, .17), (.15, .12, .17)), ell(M, (.29, .26, .22), (.11, .07, .11)), .02)
def f_brok(P):
    b = bear(P, G); b = su(b, ell(P, (0, .60, .30), (.30, .26, .24)), .08)                                            # the barrel chest
    b = su(b, pauld(P), .03); b = su(b, ell(mir(P), (.29, .24, -.22), (.11, .07, .11)), .02)                     # pauldrons + cuffs
    return np.minimum(b, cones(P, SH))
def c_brok(V):
    x, y, z = V.T
    return [np.where((ell(V, (0, .58, .40), (.20, .22, .14)) < .01) & (z > .38), 1., -1.),                          # pale chest
            np.where((cones(V, SH) < .006) | (pauld(V) < .006) | (ell(mir(V), (.29, .24, -.22), (.11, .07, .11)) < .006), 1., -1.), np.where(y < .07, 1., -1.)]
def d_brok(): D = Geo(f_brok); eyes(D, f_brok, G, (110, 200, 240), .048); return D.mesh()
def a_brok():
    A = Geo(f_brok); rng = np.random.default_rng(93)
    for s in (1, -1):
        for a, b, r in SH: A.path([(s * a[0], a[1], a[2]), (s * (a[0] * .78 + b[0] * .22), a[1] * .78 + b[1] * .22, a[2] * .78 + b[2] * .22)], .02, ICE, 6)   # light where the ice breaks out
        for k in range(3): A.path([(s * .02, .70 - k * .09, .55 - k * .02), (s * .16, .64 - k * .09, .48 - k * .03)], .014, FROST, 6)           # the chest chevrons
        A.crack(rng, (s * .30, .58, .30), (s * .26, .36, .38), .012, ICE)
    return A.mesh()
FORMS['tidebrok'] = dict(g=G, field=f_brok, classes=c_brok, deco=d_brok, aura=a_brok, LO=(-.72, -.03, -.66), HI=(.72, 1.32, .74), crownz=.22,
    PAL=dict(lo='#3f86ac', hi='#9cd8ec', chest='#cdeef6', crystal='#d6f6ff', paw='#4e8eb0'), ORDER=('chest', 'crystal', 'paw'))

# ---- Hibernyx (Virtuoso, pure): the ice-titan ----
G2 = dict(ty=.54, tr=(.34, .36, .37), head=(.98, .31), hr=.235, neck=.20, ear=.085, sx=.22, zf=.20, zh=-.21, leg=.125,
          tail=((0, .48, -.36), (0, .44, -.44), .06, .04))
RNG_F = np.random.default_rng(94); SITES = RNG_F.uniform((-.5, 0, -.5), (.5, 1.3, .7), (90, 3))
def f_hib(P):
    b = bear(P, G2); b = su(b, ell(P, (0, .50, .16), (.33, .30, .30)), .08)                                           # the round belly
    return ss(b, ell(P, (0, .89, .565), (.05, .016, .03)), .006)                                                  # a small smile under the nose
def flame(V):
    """the belly swirl: a flame-shaped patch, three tongues rising"""
    x, y, z = V.T; t = np.clip((y - .28) / .42, 0, 1); w = .17 * (1 - t) ** .7 * (1 + .25 * np.cos(x / .06 * np.pi))
    return (np.abs(x + .04 * np.sin(t * 6)) < w) & (y > .28) & (y < .72) & (z > .28)
def c_hib(V):
    x, y, z = V.T; d = ((V[:, None, :] - SITES[None]) ** 2).sum(-1); cell = d.argmin(1)
    return [np.where(cell % 3 == 0, 1., -1.), np.where(flame(V), 1., -1.), np.where((ell(V, (0, .89, .565), (.06, .025, .04)) < 0), 1., -1.), np.where(y < .07, 1., -1.)]
def d_hib(): D = Geo(f_hib); eyes(D, f_hib, G2, (60, 150, 232), .05); return D.mesh()
def flake(A, c, r, n0):
    for k in range(6):
        a = np.pi / 3 * k + n0; d = np.array([np.cos(a), np.sin(a), 0]); e = np.array([-d[1], d[0], 0]); N = np.tile([0, 0, 1.], (2, 1))
        A.ribbon(np.array([c, c + d * r]), N, r * .16, FROST, 0)
        for t in (.55,): A.ribbon(np.array([c + d * r * t, c + d * r * t * 1.25 + e * r * .28]), N, r * .1, FROST, 0); A.ribbon(np.array([c + d * r * t, c + d * r * t * 1.25 - e * r * .28]), N, r * .1, FROST, 0)
def a_hib():
    A = Geo(f_hib); rng = np.random.default_rng(940)
    for k in range(3):                                                                                             # the swirl's three tongues
        x0 = (k - 1) * .07; A.path([(x0 * .6, .30, .47), (x0 + .03, .42, .47), (x0 - .02, .54, .44), (x0 * 1.4, .66, .40)], .02, ICE, 8)
    for i, (x, y, z, r) in enumerate(((.46, 1.10, .05, .055), (-.48, 1.02, .10, .045), (.52, .82, .16, .04), (-.40, 1.26, -.02, .04), (.30, 1.32, -.04, .035), (-.54, .74, .02, .035))):
        flake(A, np.array([x, y, z]), r, rng.uniform(0, 1))                                                       # snowflakes hanging round her shoulders
    return A.mesh()
FORMS['hibernyx'] = dict(g=G2, field=f_hib, classes=c_hib, deco=d_hib, aura=a_hib, LO=(-.62, -.03, -.62), HI=(.62, 1.38, .76), crownz=.16,
    PAL=dict(lo='#58aac8', hi='#bdeaf4', facet='#86cce0', flame='#c4f2fa', mouth='#2a3c52', paw='#62a8c4'), ORDER=('facet', 'flame', 'mouth', 'paw'))

# ---- Tidebvex (Ace): the sprinter, a frost mane ----
G3 = dict(ty=.47, tr=(.30, .29, .40), head=(.66, .46), hr=.19, neck=.16, ear=.07, sx=.20, zf=.24, zh=-.24, leg=.095,
          tail=((0, .44, -.38), (0, .42, -.46), .055, .035))
def mane_list():
    L = []
    for k in range(7):                                                                                             # a ring of spikes round her neck, swept back
        a = -.2 + k * .28; base = np.array([.10 * np.cos(a) + .04, .62 + .12 * np.sin(a), .24]); d = np.array([.5 * np.cos(a) + .25, .6 * np.sin(a) + .35, -.75]); d /= np.linalg.norm(d)
        L.append((tuple(base), tuple(base + d * (.24 + .05 * (k % 2))), .05))
    for k in range(5):                                                                                             # and down her back
        z = .10 - k * .12; L.append(((.05, .70 - k * .02, z), (.12 + .02 * k, .92 - k * .03, z - .18), .055 - k * .004))
    return L
MANE = mane_list()
def f_bvex(P):
    b = bear(P, G3); b = su(b, ell(P, (0, .60, .18), (.26, .22, .24)), .06)                                          # the shoulder hump under the mane
    return np.minimum(ss(b, ell(P, (0, .56, .625), (.07, .03, .05)), .012), cones(P, MANE))                      # the grin
def c_bvex(V):
    x, y, z = V.T; return [np.where(cones(V, MANE) < .006, 1., -1.), np.where((ell(V, (0, .58, .63), (.10, .07, .09)) < .006) & (z > .5), 1., -1.), np.where(y < .07, 1., -1.)]
def d_bvex(): D = Geo(f_bvex); eyes_shut(D, f_bvex, G3, .012, (238, 214, 150)); return D.mesh()
def a_bvex():
    A = Geo(f_bvex); rng = np.random.default_rng(95)
    for s in (1, -1):
        for a, b, r in MANE: A.path([(s * a[0], a[1], a[2]), (s * (a[0] * .3 + b[0] * .7), a[1] * .3 + b[1] * .7, a[2] * .3 + b[2] * .7)], .016, ICE, 6)   # light up each spike
        for a, b in (((.26, .52, .14), (.28, .36, -.16)), ((.24, .62, -.10), (.28, .44, -.38)), ((.18, .30, .26), (.22, .22, .06))):
            A.crack(rng, (s * a[0], a[1], a[2]), (s * b[0], b[1], b[2]), .022, FROST, 4, .015)
    return A.mesh()
FORMS['tidebvex'] = dict(g=G3, field=f_bvex, classes=c_bvex, deco=d_bvex, aura=a_bvex, LO=(-.60, -.03, -.70), HI=(.60, 1.10, .82), crownz=.30,
    PAL=dict(lo='#4c9cc4', hi='#aee4f2', mane='#d8f6ff', muzzle='#c8eef8', paw='#5aa0c4'), ORDER=('mane', 'muzzle', 'paw'))

# ---- Tidebmyr (Enigma): calm, four legs, a crest of ice crystals ----
G4 = dict(ty=.50, tr=(.36, .32, .44), head=(.72, .44), hr=.19, neck=.17, ear=.07, sx=.25, zf=.25, zh=-.25, leg=.115,
          tail=((0, .46, -.40), (0, .42, -.48), .06, .04))
CREST = [((0, .74, .16), (0, 1.00, .12), .07), ((0, .78, .04), (0, 1.18, -.02), .085), ((0, .80, -.08), (0, 1.34, -.12), .09), ((0, .78, -.20), (0, 1.20, -.26), .08),
         ((0, .74, -.32), (0, 1.00, -.40), .065), ((.09, .76, -.02), (.16, 1.08, -.06), .06), ((.09, .76, -.16), (.17, 1.12, -.22), .06), ((.08, .72, -.30), (.15, .94, -.38), .05)]
def f_myr(P):
    b = bear(P, G4); b = su(b, ell(P, (0, .50, 0), (.36, .30, .40)), .08)                                             # heavy and low
    return np.minimum(b, cones(P, CREST))
def c_myr(V):
    x, y, z = V.T; return [np.where(cones(V, CREST) < .006, 1., -1.), np.where((ell(V, (0, .64, .64), (.10, .075, .09)) < .006) & (z > .55), 1., -1.), np.where(y < .07, 1., -1.)]
def d_myr(): D = Geo(f_myr); eyes_shut(D, f_myr, G4, .011, (240, 196, 170)); return D.mesh()
def a_myr():
    A = Geo(f_myr)
    for s in (1, -1):
        for a, b, r in CREST: A.path([(s * a[0], a[1] + .04, a[2]), (s * (a[0] * .25 + b[0] * .75), a[1] * .25 + b[1] * .75, a[2] * .25 + b[2] * .75)], .018, ICE, 6)   # the crest lit from inside
    for p in ((.10, 1.46, -.10), (-.14, 1.40, -.20), (.04, 1.30, .08), (-.06, 1.52, -.02)): A.lens(np.array(p), .018, 1., (0, 1, 0), FROST, 1)   # motes over it
    return A.mesh()
FORMS['tidebmyr'] = dict(g=G4, field=f_myr, classes=c_myr, deco=d_myr, aura=a_myr, LO=(-.66, -.03, -.72), HI=(.66, 1.40, .80), crownz=.24,
    PAL=dict(lo='#4a9cc6', hi='#acdff0', crystal='#d2f4ff', muzzle='#c6ecf6', paw='#589ec2'), ORDER=('crystal', 'muzzle', 'paw'))

def make(name):
    LW.FORMS = FORMS   # sculpt_lumaw.make reads its module FORMS: hand it ours (same machinery, unedited)
    return LW.make(name)

if __name__ == '__main__':
    LW.FORMS = FORMS; BC.finish = LW.finish
    BC.build(make(sys.argv[1]), sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 9000)
