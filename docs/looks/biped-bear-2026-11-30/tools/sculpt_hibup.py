"""BIPED BEAR s2 (2026-11-30): HIBERNYX re-sculpted UPRIGHT against her locked art (athernyx assets/stage3/094-hibernyx: she stands on
two short legs, a big round head with big blue eyes and a small smile, arms hung at her sides, a body of pale facets with one flame-
shaped swirl rising up her belly, snowflakes round her shoulders). s1 baked her quad sculpt up onto its hind legs and her chest rose
over her chin; this builds the upright body itself, in the same number space (0.70 m a glb unit) and the same machinery as sheet 31
(m244-tidebear-2026-11-30/tools/sculpt_tidebaw.py: its finish_tb facets, palette, eyes and flakes are reused, only the body is new).
Her biped landmarks (LM below) are the rig's joints (rig_hibup.py).
    uv run --no-project --with numpy,scipy,trimesh,fast_simplification,networkx python sculpt_hibup.py <out.glb> [tris]"""
import sys, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../../m244-tidebear-2026-11-30/tools'))
import sculpt_tidebaw as TB
from sculpt_tidebaw import LW, BC, Geo, eyes, su, ss, ell, cone, mir, rotz, dpal, ICE_PAW, flake

HY, HZ, HR = 1.12, .05, .25                      # her head: the art's big round head, a third of her height
G = dict(TB.G2, ty=.60, head=(HY, HZ), hr=HR)   # (quad keys kept so make()'s unused quad landmarks still compute)
LM = dict(pelvis=(0, .40, -.02), spine=(0, .62, -.02), chest=(0, .84, 0), neck=(0, .98, .02), head=(0, 1.08, .04),
          ear=(HR * .72, HY + HR * .78, HZ - HR * .15),
          arm=[(.31, .88, .02), (.39, .68, .07), (.44, .48, .12)],
          leg=[(.17, .38, 0), (.18, .21, .03), (.19, .075, -.03), (.19, .025, .17)],
          tail=[(0, .36, -.25), (0, .36, -.29), (0, .36, -.32), (0, .36, -.35)])
SMILE = (0, HY - HR * .38, HZ + HR * 1.20)

def f_up(P):
    M = mir(P)
    b = ell(P, (0, .60, -.02), (.36, .40, .30))                                                                   # the round trunk
    b = su(b, ell(P, (0, .50, .04), (.35, .33, .31)), .08)                                                         # the belly
    b = su(b, ell(P, (0, .82, 0), (.32, .20, .26)), .08)                                                           # shoulders
    b = su(b, ell(P, (0, .98, .02), (.22, .12, .20)), .06)                                                         # neck
    b = su(b, ell(P, (0, HY, HZ), (HR * 1.05, HR * .95, HR)), .06)                                                 # head
    b = su(b, ell(P, (0, HY - HR * .28, HZ + HR * .82), (HR * .48, HR * .36, HR * .45)), .05)                       # muzzle
    e = ell(M, (HR * .72, HY + HR * .78, HZ - HR * .15), (G['ear'], G['ear'] * .95, G['ear'] * .5), rotz(-.4))
    b = su(b, ss(e, ell(M, (HR * .74, HY + HR * .80, HZ - HR * .15 + G['ear'] * .4), (G['ear'] * .6, G['ear'] * .58, G['ear'] * .3), rotz(-.4)), .01), .03)
    a = LM['arm']
    b = su(b, cone(M, a[0], a[1], .105, .095), .06); b = su(b, cone(M, a[1], a[2], .095, .085), .03)               # arms hung at her sides
    b = su(b, ell(M, np.add(a[2], (.005, -.05, .02)), (.085, .08, .09)), .03)                                    # paws
    g = LM['leg']; b = su(b, cone(M, g[0], (.19, .08, .03), .15, .13), .07)                                       # short thick legs
    b = su(b, ell(M, (.19, .05, .07), (.12, .05, .13)), .04)                                                       # feet
    b = su(b, ell(P, (0, .36, -.30), (.07, .07, .06)), .04)                                                        # tail nub
    return ss(b, ell(P, SMILE, (.05, .016, .03)), .006)                                                           # the small smile

def flame(V):
    """the belly swirl: ONE flame-shaped patch rising up her front and curling (no stripes)"""
    x, y, z = V.T; t = np.clip((y - .20) / .58, 0, 1); w = np.where(t < .3, .16 * np.sqrt(t / .3), .16 * ((1 - t) / .7) ** 1.4)
    return (np.abs(x - .06 * np.sin(t * 4.5) * t) < w) & (y > .20) & (y < .78) & (z > .14)
def c_up(V):
    return [np.where(flame(V), 1., -1.), np.where(ell(V, SMILE, (.06, .025, .04)) < 0, 1., -1.), np.where(V[:, 1] < .07, 1., -1.)]
RNG = np.random.default_rng(94); SITES = RNG.uniform((-.46, .06, -.34), (.46, 1.0, .38), (110, 3))
def facet_mask(V): return (V[:, 1] > .09) & (V[:, 1] < .98) & (np.linalg.norm(V - (0, HY, HZ), axis=1) > HR * 1.15)
def d_up(): D = Geo(f_up); eyes(D, f_up, G, (60, 150, 232), .055); return D.mesh()
def a_up():
    A = Geo(f_up); rng = np.random.default_rng(940)
    for x, y, z, r in ((.60, 1.18, .05, .055), (-.62, 1.08, .10, .045), (.64, .86, .12, .04), (-.54, 1.34, -.02, .04), (.42, 1.44, -.04, .035), (-.68, .80, .02, .035)):
        flake(A, np.array([x, y, z]), r, rng.uniform(0, 1))                                                       # snowflakes round her shoulders
    return A.mesh()
TB.FORMS['hibernyx'] = dict(TB.FORMS['hibernyx'], g=G, field=f_up, classes=c_up, deco=d_up, aura=a_up, LO=(-.64, -.08, -.46), HI=(.64, 1.46, .52),
                            facet=dict(sites=SITES, mask=facet_mask, tones=(-.18, 0., .16, .32, .08)))

if __name__ == '__main__':
    LW.FORMS = TB.FORMS; LW._finish = TB.finish_tb; BC.finish = LW.finish
    BC.build(TB.make('hibernyx'), sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 9000)
