"""M244 sheet 34: CRAGBEAR's four AWAKENED forms (canon spirits-species.md 'Named, the Dewbear line': Cragmok (Champion, pure) . Cragbelle .
Cragbris . Cragbeth; art LOCKED athernyx assets/stage3 105-108, Alex 'yes x 24' ad52199, Cragbeth's geode-shell motif judged + kept by Alex
11-29). The Dewbear's awakening is the COCOON'S BREAK-OUT: the moss-capped barrel (the live Cragbear, docs/looks/m202-cragbear-2026-11-26)
splits and an earth bear steps out. Same pipeline and number space as sheets 27 + 31 (../../m244-lumebear-2026-11-28/tools/sculpt_lumaw.py
bear(), eyes(), Geo, finish, make imported unedited; ../../m244-tidebear-2026-11-30/tools/sculpt_tidebaw.py disp(), eyes_shut(), cones()),
same 24-bone quadruped plan (rig_cragbaw.py = rig_tidebaw.py). Each body read from her own locked art (looked at, never traced), each its
OWN silhouette (hub lesson: never one body recoloured):
  cragmok   Champion  PURE. the colossus: hunched gorilla-heavy, head low between huge rock shoulders, forearms like boulders, long pale
                       claws, a grey rock MOUNTAIN PEAK on her back with an amber crystal at its tip, moss on the shoulders; her EARTH =
                       glowing amber CRACKS over her stone hide (aura, energy)
  cragbelle Virtuoso  the plain round bear: soft, a big round rump and belly, small smile, a MOSS MANTLE over her back with drips down her
                       flanks and small pink + cream wildflowers in it (deco; the flower hearts glow, aura). No butterflies, no tree.
  cragbris  Ace       the rolling BOULDER: one round stone ball, big worried eyes and an 'o' mouth on its front, moss patches, a RING of
                       amber crystal studs round its rim, stub feet under it, tiny ear nubs (the art has none: a nod to the bear, flag);
                       the studs lit from inside (aura). Dust + pebbles in the art are the roll (a move), not her.
  cragbeth  Enigma    the geode tortoise-bear: long, low, shaggy, short thick legs, big round amber eyes, a domed SHELL on her back with a
                       moss rim, a tall cluster of AMBER GEODE CRYSTALS out of its crown, a dark hollow in the shell's flank that a little
                       WATERFALL pours from (aura: the water + the crystals' inner light)
Colour law (hub 11-30, sheets 31 + 32 failed on it): glb COLOR_0 is read LINEAR and shown through sRGB, so PAL is DISPLAY hex (sampled off
each locked art) stored through disp(); spirit-cragbearaw.test measures the mean body colour back in display space (warm hue + saturation).
No ground props. Generic marks only, no canon glyphs.
    uv run --no-project --with numpy,scipy,trimesh,fast_simplification,networkx python sculpt_cragbaw.py <form> <out.glb> [tris]"""
import sys, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../../m244-lumebear-2026-11-28/tools'))
sys.path.insert(0, os.path.join(HERE, '../../m244-tidebear-2026-11-30/tools'))
import sculpt_lumaw as LW
from sculpt_lumaw import BC, Geo, bear, eyes, onsurf, su, ss, ell, cone, mir, rotz, rotx
from sculpt_tidebaw import disp, dpal, eyes_shut, cones
AMBER = (255, 168, 52); AMBER_HI = (255, 214, 120); WATER = (196, 238, 255)
FORMS = {}

def ball(P, c, r): return np.linalg.norm(P - np.asarray(c, float), axis=-1) - r

# ---- Cragmok (Champion, pure): the colossus ----
G = dict(ty=.54, tr=(.40, .36, .40), head=(.76, .50), hr=.19, neck=.20, ear=.065, sx=.31, zf=.27, zh=-.24, leg=.13,
         tail=((0, .50, -.38), (0, .46, -.46), .06, .04))
PEAK = [((0, .84, -.06), (0, 1.22, -.10), .25), ((.17, .82, -.16), (.22, 1.06, -.20), .15), ((-.13, .84, .04), (-.18, 1.04, .02), .13),
        ((.06, .80, -.30), (.08, .98, -.36), .13)]
CRYS = [((0, 1.08, -.10), (0, 1.40, -.11), .11), ((.06, 1.04, -.08), (.14, 1.24, -.06), .065)]
CLAW = [((x, .07, .38), (x * 1.04, .032, .48), .022) for x in (.24, .30, .36)]   # tips clear the floor in the run
def forearm(P): M = mir(P); return su(ell(M, (.32, .32, .27), (.15, .22, .15)), ell(M, (.31, .14, .30), (.14, .12, .15)), .05)
def shoulder(P): M = mir(P); return ell(M, (.27, .70, .20), (.21, .18, .21))
def peak(P):
    d = np.full(P.shape[:-1], 9.)
    for a, b, r in PEAK: d = np.minimum(d, cone(P, a, b, r, .012))
    return d
def f_mok(P):
    b = bear(P, G); b = su(b, ell(P, (0, .66, .14), (.36, .28, .30)), .08)                                          # the hunched chest
    b = su(b, shoulder(P), .06); b = su(b, forearm(P), .06)                                                         # boulder shoulders + forearms
    b = su(b, ss(ell(P, (0, .82, .50), (.20, .06, .08)), ell(P, (0, .86, .62), (.22, .07, .06)), .01), .03)         # the heavy brow
    b = su(b, peak(P), .05); b = np.minimum(b, cones(P, CRYS, mirror=False))                                     # the mountain + its crystal
    return np.minimum(b, cones(P, CLAW))
def moss_mok(V): M = mir(V); return (ell(M, (.27, .86, .16), (.20, .09, .22)) < 0) | ((peak(V) < .01) & (V[:, 1] < .90) & (V[:, 1] > .80))
def c_mok(V):
    x, y, z = V.T
    return [np.where(cones(V, CRYS, False) < .006, 1., -1.), np.where((peak(V) < .008) & (y > .86), 1., -1.), np.where(moss_mok(V), 1., -1.),
            np.where(cones(V, CLAW) < .006, 1., -1.), np.where((ell(V, (0, .70, .66), (.10, .07, .09)) < .006) & (z > .60), 1., -1.)]
def d_mok(): D = Geo(f_mok); eyes(D, f_mok, G, (246, 170, 60), .042); return D.mesh()
def a_mok():
    A = Geo(f_mok); rng = np.random.default_rng(105)
    for s in (1, -1):                                                                                               # glowing amber cracks over the stone hide
        for a, b in (((.08, .70, .42), (.20, .48, .38)), ((.18, .66, .34), (.32, .56, .26)), ((.26, .44, .32), (.38, .24, .34)), ((.30, .40, .22), (.42, .22, .20)),
                     ((.34, .76, .14), (.46, .60, .12)), ((.22, .80, .26), (.40, .70, .30)), ((.30, .36, -.20), (.34, .14, -.22)), ((.36, .58, -.06), (.40, .40, -.20)),
                     ((.10, .82, .58), (.17, .74, .56)), ((.02, .58, .46), (.10, .40, .40))):
            A.crack(rng, (s * a[0], a[1], a[2]), (s * b[0], b[1], b[2]), .013, AMBER, 5, .02)
    return A.mesh()
FORMS['cragmok'] = dict(g=G, field=f_mok, classes=c_mok, deco=d_mok, aura=a_mok, LO=(-.70, -.06, -.72), HI=(.70, 1.46, .84), crownz=.30,
    PAL=dpal(lo='#8a4e2c', hi='#ec9a44', crystal='#f5b434', rock='#9c9088', moss='#8c9e3c', claw='#f2e2bc', muzzle='#7a5a46'),
    ORDER=('crystal', 'rock', 'moss', 'claw', 'muzzle'))

# ---- Cragbelle (Virtuoso): the plain round bear under a moss mantle ----
G2 = dict(ty=.50, tr=(.36, .37, .44), head=(.92, .42), hr=.215, neck=.19, ear=.085, sx=.22, zf=.25, zh=-.25, leg=.115,
          tail=((0, .48, -.42), (0, .46, -.50), .06, .04))
def mantle(P): return ell(P, (0, .62, -.10), (.38, .33, .40))
def f_belle(P):
    b = bear(P, G2); b = su(b, ell(P, (0, .46, -.18), (.37, .35, .36)), .08)                                        # the big round rump + belly
    m = np.maximum(mantle(P) - .012, .66 - P[..., 1] - .05 * np.cos(P[..., 2] * 9) * np.cos(P[..., 0] * 7))         # moss mantle, a wavy hem
    for x, z, ln in ((.33, -.02, .16), (.36, -.20, .20), (.28, -.38, .14), (.20, .10, .10)):                       # drips down her flanks
        m = np.minimum(m, cone(mir(P), (x, .62, z), (x + .03, .62 - ln, z), .035, .012))
    b = su(b, m, .02)
    return ss(b, ell(P, (0, .80, .66), (.06, .015, .03)), .006)                                                   # a small smile
def moss_belle(V):
    hem = .66 - V[:, 1] - .05 * np.cos(V[:, 2] * 9) * np.cos(V[:, 0] * 7)
    return ((mantle(V) < .015) & (hem < .02)) | ((np.abs(V[:, 0]) > .22) & (V[:, 1] > .38) & (V[:, 1] < .66) & (mantle(V) < .03) & (V[:, 2] < .14))
def c_belle(V):
    x, y, z = V.T
    return [np.where(moss_belle(V), 1., -1.), np.where((ell(V, (0, .82, .63), (.11, .08, .10)) < .006) & (z > .56), 1., -1.), np.where(y < .07, 1., -1.)]
FLOWERS = [(.10, .98, -.06, 'p'), (-.16, .94, -.22, 'c'), (.22, .86, -.30, 'p'), (-.04, .96, .06, 'c'), (.26, .84, .02, 'c'), (-.26, .80, -.10, 'p'),
           (.04, .90, -.38, 'p'), (-.20, .72, -.42, 'c'), (.30, .70, -.12, 'p')]
def d_belle():
    D = Geo(f_belle); eyes(D, f_belle, G2, (110, 60, 30), .04)
    for x, y, z, k in FLOWERS:                                                                                      # wildflowers in the moss: five petals each
        p, n = onsurf(f_belle, [(x, y, z)]); p, n = p[0], n[0]; t = np.cross(n, (0, 0, 1.)); t /= max(np.linalg.norm(t), 1e-6); u = np.cross(n, t)
        col = (246, 176, 196) if k == 'p' else (250, 236, 196)
        for i in range(5):
            a = 2 * np.pi * i / 5; D.lens(p + n * .006 + (t * np.cos(a) + u * np.sin(a)) * .018, .014, .35, n, col, 1)
    return D.mesh()
def a_belle():
    A = Geo(f_belle)
    for x, y, z, k in FLOWERS: p, n = onsurf(f_belle, [(x, y, z)]); A.lens(p[0] + n[0] * .011, .009, .6, n[0], (255, 222, 96), 1)   # each flower's heart
    return A.mesh()
FORMS['cragbelle'] = dict(g=G2, field=f_belle, classes=c_belle, deco=d_belle, aura=a_belle, LO=(-.64, -.03, -.72), HI=(.64, 1.30, .80), crownz=.26,
    PAL=dpal(lo='#94502a', hi='#dc9a58', moss='#86a83e', muzzle='#ecc690', paw='#a86434'), ORDER=('moss', 'muzzle', 'paw'))

# ---- Cragbris (Ace): the rolling boulder ----
BC_ = (0, .42, .02); BR = .38
G3 = dict(ty=.40, tr=(.34, .34, .34), head=(.50, .10), hr=.30, neck=.16, ear=.045, sx=.18, zf=.15, zh=-.15, leg=.085,
          tail=((0, .40, -.36), (0, .38, -.40), .04, .03))
def stud_list():
    L = []
    for k in range(13):
        th = np.pi / 2 + 2 * np.pi * k / 13                                                                       # round the rim (face-on ring)
        if np.sin(th) < -.55: continue                                                                             # none under her (she rolls)
        d = np.array([np.cos(th), np.sin(th), -.18]); d /= np.linalg.norm(d); c = np.array(BC_)
        L.append((tuple(c + d * BR * .84), tuple(c + d * BR * 1.22), .09))
    return L
STUDS = stud_list()
def f_bris(P):
    M = mir(P); b = ball(P, BC_, BR)
    b = su(b, ell(M, (.17, .06, .14), (.085, .06, .10)), .05); b = su(b, ell(M, (.17, .06, -.14), (.085, .06, .10)), .05)   # stub feet under the ball
    b = su(b, ball(M, (.20, .76, .06), .045), .03)                                                                # tiny ear nubs
    b = ss(b, ell(P, (0, .34, .40), (.035, .03, .04)), .01)                                                       # the 'o' mouth
    return np.minimum(b, cones(P, STUDS, mirror=False))
MOSS3 = [(.10, .78, -.06, .16), (-.22, .66, .12, .12), (.30, .52, -.12, .12), (-.18, .40, -.30, .14), (.06, .60, -.32, .14), (-.30, .50, .26, .08), (.24, .70, .22, .08)]
def moss_bris(V): return np.any([np.linalg.norm(V - (x, y, z), axis=1) < r for x, y, z, r in MOSS3], 0) & (cones(V, STUDS, False) > .01)
def c_bris(V):
    x, y, z = V.T
    return [np.where(cones(V, STUDS, False) < .006, 1., -1.), np.where(moss_bris(V), 1., -1.), np.where((ell(V, (0, .34, .40), (.05, .045, .06)) < 0), 1., -1.),
            np.where(y < .07, 1., -1.)]
def d_bris(): D = Geo(f_bris); eyes(D, f_bris, G3, (232, 138, 40), .068); return D.mesh()
def a_bris():
    A = Geo(f_bris)
    for a, b, r in STUDS: A.path([a, tuple(np.array(a) * .4 + np.array(b) * .6)], .014, AMBER_HI, 6)               # the studs lit from inside
    return A.mesh()
FORMS['cragbris'] = dict(g=G3, field=f_bris, classes=c_bris, deco=d_bris, aura=a_bris, LO=(-.60, -.03, -.50), HI=(.60, 1.00, .56), crownz=.10,
    PAL=dpal(lo='#7c5032', hi='#dcae7a', stud='#ee9420', moss='#8aa244', mouth='#4a2a1c', paw='#8a5c3a'), ORDER=('stud', 'moss', 'mouth', 'paw'))

# ---- Cragbeth (Enigma): the geode tortoise-bear ----
G4 = dict(ty=.40, tr=(.36, .26, .50), head=(.56, .50), hr=.20, neck=.18, ear=.06, sx=.28, zf=.30, zh=-.30, leg=.12,
          tail=((0, .40, -.48), (0, .36, -.56), .06, .04))
GEODE = [((0, .80, -.06), (0, 1.40, -.08), 0.128), ((.10, .78, .04), (.13, 1.22, .06), 0.105), ((-.10, .78, -.02), (-.14, 1.26, -.02), 0.112),
         ((.06, .76, -.20), (.08, 1.24, -.26), 0.112), ((-.08, .76, -.18), (-.12, 1.16, -.22), 0.098), ((.18, .72, -.10), (.26, 1.06, -.12), 0.090),
         ((-.18, .72, -.10), (-.27, 1.02, -.12), 0.083), ((0, .74, .16), (0, 1.04, .22), 0.090), ((.15, .70, -.30), (.20, .96, -.38), 0.075),
         ((-.14, .70, -.32), (-.18, .92, -.40), 0.075), ((0, .72, -.38), (0, 1.00, -.46), 0.083)]
def shell(P): return np.maximum(ell(P, (0, .44, -.06), (.46, .38, .56)), .30 - P[..., 1])
HOLLOW = (.40, .44, .16)
def f_beth(P):
    b = bear(P, G4); b = su(b, shell(P), .05)                                                                       # the domed shell over her back
    b = su(b, ell(P, (0, .44, .42), (.24, .18, .14)), .06)                                                         # the shaggy ruff under her chin
    b = ss(b, ell(mir(P), HOLLOW, (.06, .07, .08)), .02)                                                           # the hollow the water pours from
    return np.minimum(b, cones(P, GEODE, mirror=False))
def c_beth(V):
    x, y, z = V.T; rim = (shell(V) < .015) & (y > .66) & (cones(V, GEODE, False) > .01)
    return [np.where(cones(V, GEODE, False) < .006, 1., -1.), np.where(rim, 1., -1.), np.where((shell(V) < .012) & (y > .34) & (y <= .66), 1., -1.),
            np.where((ell(V, (0, .48, .70), (.09, .07, .08)) < .006) & (z > .64), 1., -1.), np.where(y < .07, 1., -1.)]
def d_beth():
    D = Geo(f_beth); eyes(D, f_beth, G4, (244, 178, 56), .064)
    D.lens(np.array((HOLLOW[0] + .035, HOLLOW[1], HOLLOW[2])), .05, .4, (1, 0, 0), (36, 24, 20), 2)                  # the hollow's dark mouth (her left side)
    return D.mesh()
def a_beth():
    A = Geo(f_beth); N = np.tile([1., 0, 0], (12, 1))
    for dz, w in ((-.02, .07), (.04, .05)):                                                                       # the waterfall: two strands off the hollow lip
        t = np.linspace(0, 1, 12); P = np.c_[HOLLOW[0] + .07 + .05 * np.sqrt(t), HOLLOW[1] - .03 - .34 * t ** 1.4, HOLLOW[2] + dz + .02 * t]
        A.ribbon(P, N, w, WATER, 0)
    for a, b, r in GEODE: A.path([a, tuple(np.array(a) * .3 + np.array(b) * .7)], .016, AMBER_HI, 6)               # the geode's inner light
    return A.mesh()
FORMS['cragbeth'] = dict(g=G4, field=f_beth, classes=c_beth, deco=d_beth, aura=a_beth, LO=(-.62, -.03, -.78), HI=(.62, 1.46, .80), crownz=.30,
    PAL=dpal(lo='#7e4c30', hi='#d28a4c', crystal='#f2b63c', moss='#8a9c48', shell='#93603c', muzzle='#d69860', paw='#a8683a'),
    ORDER=('crystal', 'moss', 'shell', 'muzzle', 'paw'))

def make(name):
    LW.FORMS = FORMS   # sculpt_lumaw.make reads its module FORMS: hand it ours (same machinery, unedited)
    return LW.make(name)

if __name__ == '__main__':
    LW.FORMS = FORMS; BC.finish = LW.finish
    BC.build(make(sys.argv[1]), sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 9000)
