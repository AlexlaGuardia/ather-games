"""BIPED BEAR s3 (2026-12-01): TIDEBROK + TIDEBVEX re-sculpted UPRIGHT, the path that worked for Hibernyx in s2 (../../biped-bear-2026-11-30/
tools/sculpt_hibup.py). Alex 11-30 on the s2 sheet: "the top and bottom set look like they are malformed" = the two BAKED forms (their quad
sculpt posed up and frozen: torn sliver triangles where the spikes and pauldrons stretched, forelegs hung as arms with the pads forward,
the belly fold). Here each body is built standing, read from her own locked art (athernyx assets/stage3/093 + 095, looked at, never traced),
in sheet 31's number space (0.70 m a glb unit) with sheet 31's finish (sculpt_tidebaw.finish_tb: colour classes, lo -> hi gradient), palette,
eyes and aura machinery. Every spike is a cone in the SPIKES list, so the rig (rig_up.py) can hold each one rigid on its root.
  tidebrok  the frost bruiser: broad shoulders under big crystal pauldrons, long arms with clawed hands hung out at her sides, short thick
            legs with crystal shin cuffs, a pale chevron chest, ice shards on her crown and up her back
  tidebvex  the sprinter: leaner, chest and head carried forward, eyes shut in a grin with a blush, a frost MANE of spikes off the back of
            her head and down her back, swept back and up
Her biped landmarks (FORMS[form]['LM']) are the rig's joints.
    uv run --no-project --with numpy,scipy,trimesh,fast_simplification,networkx python sculpt_up.py <form> <out.glb> [tris]"""
import sys, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../../m244-tidebear-2026-11-30/tools'))
import sculpt_tidebaw as TB
from sculpt_tidebaw import LW, BC, Geo, eyes, eyes_shut, su, ss, ell, cone, mir, rotz, cones, ICE

UP = {}
TIP = .30   # a crystal's tip radius / its root radius: chunky ice crystals like the art, not sheet 31's needles (tip .008)
def kcones(P, L, mirror=True):
    Q = mir(P) if mirror else P; d = np.full(P.shape[:-1], 9.)
    for a, b, r in L: d = np.minimum(d, cone(Q, a, b, r, r * TIP))
    return d

# ---- Tidebrok (Champion) upright ----
HY, HZ, HR = 1.10, .08, .20
Gb = dict(TB.G, ty=.60, head=(HY, HZ), hr=HR)
LMb = dict(pelvis=(0, .40, -.02), spine=(0, .62, -.02), chest=(0, .84, 0), neck=(0, .98, .03), head=(0, 1.06, .06),
           ear=(HR * .72, HY + HR * .78, HZ - HR * .15),
           arm=[(.40, .86, 0), (.52, .63, .04), (.57, .42, .09)],
           leg=[(.19, .38, 0), (.21, .21, .03), (.22, .075, -.03), (.22, .025, .17)],
           tail=[(0, .34, -.27), (0, .34, -.31), (0, .34, -.34), (0, .34, -.37)])
HAND_B = (.585, .33, .12)
SHb = [((.03, 1.20, .02), (.03, 1.44, -.04), .06), ((.11, 1.19, .00), (.18, 1.37, -.05), .045), ((.16, 1.13, -.04), (.27, 1.25, -.09), .038),   # crown
       ((.40, .93, .03), (.48, 1.17, .01), .07), ((.49, .89, -.03), (.64, 1.05, -.06), .06), ((.33, .95, -.07), (.38, 1.15, -.14), .05),         # pauldron cluster
       ((.47, .86, .11), (.58, .99, .19), .045),
       ((.09, .92, -.20), (.13, 1.16, -.36), .07), ((.19, .80, -.24), (.27, 1.00, -.42), .062), ((.08, .66, -.28), (.13, .86, -.46), .055),     # up her back
       ((.20, .56, -.26), (.29, .70, -.42), .045),
       ((.60, .55, .04), (.73, .67, .04), .045), ((.61, .47, .09), (.74, .53, .15), .04), ((.58, .61, -.02), (.69, .76, -.06), .04),           # forearm cluster
       ((.30, .19, .07), (.40, .31, .10), .045), ((.24, .19, .16), (.29, .33, .24), .04), ((.30, .17, -.05), (.39, .27, -.11), .035)]           # shin cuff
CLAWb = [((.55 + .035 * k, .28, .16 + .015 * k), (.56 + .045 * k, .22, .22 + .02 * k), .018) for k in range(3)]
def pauld_b(P): M = mir(P); return su(ell(M, (.42, .87, .02), (.18, .13, .19)), ell(M, (.58, .50, .06), (.10, .10, .11)), .02)   # pauldron + forearm crystal cuff
def cuff_b(P): return ell(mir(P), (.215, .19, .04), (.165, .07, .165))
CHV = .075
def chev_v(P): return P[..., 1] - .8 * np.abs(P[..., 0])
CHEST_C = (0, .62, .36)
def chest_w(P): return np.clip((.02 - ell(P, CHEST_C, (.22, .26, .18))) / .04, 0, 1) * np.clip((P[..., 2] - .26) / .06, 0, 1)
def f_brokup(P):
    M = mir(P)
    b = ell(P, (0, .60, -.02), (.36, .40, .30))                                                                   # the trunk
    b = su(b, ell(P, (0, .52, .05), (.32, .32, .30)), .08)                                                         # belly
    b = su(b, ell(P, (0, .74, .08), (.38, .24, .28)), .08)                                                         # the barrel chest
    b = su(b, ell(P, (0, .86, -.02), (.44, .17, .26)), .08)                                                        # broad shoulders
    b = su(b, ell(P, (0, .98, .03), (.22, .12, .20)), .06)                                                         # neck
    b = su(b, ell(P, (0, HY, HZ), (HR * 1.08, HR * .95, HR)), .06)                                                 # head
    b = su(b, ell(P, (0, HY - HR * .28, HZ + HR * .82), (HR * .50, HR * .36, HR * .45)), .05)                       # muzzle
    e = ell(M, LMb['ear'], (TB.G['ear'], TB.G['ear'] * .95, TB.G['ear'] * .5), rotz(-.4))
    b = su(b, ss(e, ell(M, np.add(LMb['ear'], (.002, .002, TB.G['ear'] * .4)), (TB.G['ear'] * .6, TB.G['ear'] * .58, TB.G['ear'] * .3), rotz(-.4)), .01), .03)
    a = LMb['arm']
    b = su(b, cone(M, a[0], a[1], .125, .105), .07); b = su(b, cone(M, a[1], a[2], .105, .10), .03)              # long arms hung out at her sides
    b = su(b, ell(M, HAND_B, (.105, .095, .105)), .03)                                                            # big hands
    b = su(b, np.minimum(cones(P, CLAWb), 9.), .01)                                                                # claws
    g = LMb['leg']; b = su(b, cone(M, g[0], (.21, .08, .03), .16, .14), .07)                                      # short thick legs
    b = su(b, ell(M, (.22, .05, .07), (.13, .05, .14)), .04)                                                       # feet
    b = su(b, ell(P, (0, .34, -.30), (.07, .07, .06)), .04)                                                        # tail nub
    b = b - .004 * chest_w(P) * (.5 + .5 * np.sin(np.pi * 2 * chev_v(P) / CHV))                                   # layered ice chevrons
    b = su(b, pauld_b(P), .03); b = su(b, cuff_b(P), .02)
    return np.minimum(b, kcones(P, SHb))
def c_brokup(V):
    x, y, z = V.T; chest = (ell(V, CHEST_C, (.21, .25, .16)) < .01) & (z > .30)
    return [np.where(chest, 1., -1.), np.where(chest, np.sin(np.pi * 2 * chev_v(V) / CHV) - .55, -1.),
            np.where((kcones(V, SHb) < .006) | (pauld_b(V) < .006) | (cuff_b(V) < .006) | (cones(V, CLAWb) < .004), 1., -1.), np.where(y < .07, 1., -1.)]
def d_brokup(): D = Geo(f_brokup); eyes(D, f_brokup, Gb, (110, 200, 240), .046); return D.mesh()
def a_brokup():
    A = Geo(f_brokup)
    for s in (1, -1):
        for a, b, r in SHb: A.path([(s * a[0], a[1], a[2]), (s * (a[0] * .7 + b[0] * .3), a[1] * .7 + b[1] * .3, a[2] * .7 + b[2] * .3)], .018, ICE, 6)
    return A.mesh()
TB.FORMS['tidebrok'] = dict(TB.FORMS['tidebrok'], g=Gb, field=f_brokup, classes=c_brokup, deco=d_brokup, aura=a_brokup, LO=(-.80, -.09, -.56), HI=(.80, 1.50, .50))
UP['tidebrok'] = dict(LM=LMb, SPIKES=SHb + CLAWb, HAND=HAND_B, hr=HR, hy=HY, tip=TIP)

# ---- Tidebvex (Ace) upright, carried forward ----
VY, VZ, VR = 1.10, .16, .20
Gv = dict(TB.G3, ty=.58, head=(VY, VZ), hr=VR)
LMv = dict(pelvis=(0, .40, -.04), spine=(0, .60, -.03), chest=(0, .82, .02), neck=(0, .97, .07), head=(0, 1.06, .12),
           ear=(VR * .72, VY + VR * .78, VZ - VR * .15),
           arm=[(.31, .84, .06), (.39, .64, .14), (.43, .46, .22)],
           leg=[(.16, .38, -.02), (.17, .21, .02), (.18, .075, -.04), (.18, .025, .15)],
           tail=[(0, .34, -.29), (0, .34, -.33), (0, .34, -.36), (0, .34, -.39)])
HAND_V = (.445, .39, .25)
def mane_up():
    L = []; ys = np.array([.52, .66, .80, .92, 1.04, 1.16]); zs = np.array([-.24, -.26, -.26, -.20, -.10, -.03])
    for i in range(10):                                                                                            # rows from behind her ears down her back
        t = i / 9; y0 = 1.17 - .59 * t; z0 = float(np.interp(y0, ys, zs)); up = .80 - .52 * t                          # top rows rise over her head, the lower ones sweep back
        ln = .28 + .12 * np.sin(np.pi * (i + 1) / 11)
        for x0, k in ((0., 1.), (.07, .84), (.13, .64)):
            d = np.array([x0 * 1.6, up, -np.sqrt(1 - up * up)]); d /= np.linalg.norm(d); base = np.array([x0, y0, z0])
            L.append((tuple(base), tuple(base + d * ln * k), .062 - .016 * (x0 > .1)))
    for th in (-.7, -.2, .3):                                                                                      # the ruff: shards off the sides of her neck
        c, sn = np.cos(th), np.sin(th); base = np.array([.15 * c, .95, .06 + .14 * sn]); d = np.array([c, .25, sn * .8]); d /= np.linalg.norm(d)
        L.append((tuple(base), tuple(base + d * .17), .045))
    return L
MANE = mane_up()
CLAWv = [((.42 + .03 * k, .33, .29 + .012 * k), (.43 + .04 * k, .29, .34 + .015 * k), .015) for k in range(3)]
GRIN = (0, VY - VR * .62, VZ + VR * 1.18)
def f_bvexup(P):
    M = mir(P)
    b = ell(P, (0, .58, -.03), (.31, .36, .27))                                                                   # lean trunk
    b = su(b, ell(P, (0, .50, .03), (.30, .28, .27)), .08)                                                         # belly
    b = su(b, ell(P, (0, .78, .06), (.31, .20, .25)), .12)                                                         # chest, carried forward
    b = su(b, ell(P, (0, .90, -.04), (.27, .16, .24)), .07)                                                        # the hump under the mane
    b = su(b, ell(P, (0, .98, .08), (.19, .11, .18)), .06)                                                         # neck
    b = su(b, ell(P, (0, VY, VZ), (VR * 1.02, VR * .92, VR * .98)), .06)                                           # head
    b = su(b, ell(P, (0, VY - VR * .32, VZ + VR * .86), (VR * .46, VR * .34, VR * .52)), .05)                       # muzzle (longer)
    e = ell(M, LMv['ear'], (TB.G3['ear'], TB.G3['ear'] * .95, TB.G3['ear'] * .5), rotz(-.4))
    b = su(b, ss(e, ell(M, np.add(LMv['ear'], (.002, .002, TB.G3['ear'] * .4)), (TB.G3['ear'] * .6, TB.G3['ear'] * .58, TB.G3['ear'] * .3), rotz(-.4)), .01), .03)
    a = LMv['arm']
    b = su(b, cone(M, a[0], a[1], .10, .09), .06); b = su(b, cone(M, a[1], a[2], .09, .08), .03)                  # arms a little forward
    b = su(b, ell(M, HAND_V, (.08, .075, .085)), .03); b = su(b, cones(P, CLAWv), .008)
    g = LMv['leg']; b = su(b, cone(M, g[0], (.17, .08, .02), .14, .12), .07)                                      # legs
    b = su(b, ell(M, (.18, .05, .06), (.11, .05, .13)), .04)                                                       # feet
    b = su(b, ell(P, (0, .34, -.30), (.06, .06, .05)), .04)                                                        # tail nub
    b = ss(b, ell(P, GRIN, (.07, .03, .05)), .012)                                                                 # the grin
    return np.minimum(b, kcones(P, MANE))
def c_bvexup(V):
    x, y, z = V.T
    return [np.where(kcones(V, MANE) < .006, 1., -1.), np.where((ell(V, (0, VY - VR * .32, VZ + VR * .9), (.10, .07, .09)) < .006) & (z > VZ + VR * .6), 1., -1.), np.where(y < .07, 1., -1.)]
def d_bvexup(): D = Geo(f_bvexup); eyes_shut(D, f_bvexup, Gv, .012, (238, 214, 150)); return D.mesh()
def a_bvexup():
    A = Geo(f_bvexup)
    for s in (1, -1):
        for a, b, r in MANE: A.path([(s * a[0], a[1], a[2]), (s * (a[0] * .3 + b[0] * .7), a[1] * .3 + b[1] * .7, a[2] * .3 + b[2] * .7)], .012, ICE, 6)
    return A.mesh()
TB.FORMS['tidebvex'] = dict(TB.FORMS['tidebvex'], g=Gv, field=f_bvexup, classes=c_bvexup, deco=d_bvexup, aura=a_bvexup, LO=(-.62, -.09, -.66), HI=(.62, 1.56, .56))
UP['tidebvex'] = dict(LM=LMv, SPIKES=MANE + CLAWv, HAND=HAND_V, hr=VR, hy=VY, tip=TIP)

if __name__ == '__main__':
    LW.FORMS = TB.FORMS; LW._finish = TB.finish_tb; BC.finish = LW.finish
    BC.build(TB.make(sys.argv[1]), sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 9000)
