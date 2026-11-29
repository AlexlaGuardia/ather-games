"""M270 (world, 11-28): CROAKORELLE rebuilt to her NEW locked art (athernyx assets/stage3/038-croakorelle.png, Magii #19477, athernyx 83e51e4;
PRIVATE, read for shape + colour, never copied here). The mud princess: a great sitting toad whose LURES ARE WORN LIKE HAIR, a crown of long
dark strands springing from the top of her head, arching up and out and drooping down round her like hair, each ending in a hanging glowing
bulb. No single central lure, no crystal ball (the pre-M270 art's). Amber crystal sprouts round her on the ground stay (the new art has them).
    python sculpt_croakorelle.py <out.glb> [tris]
Body = sheet 12's Croakorelle (m244-croakore tools/sculpt_croakorew.py, imported with CROAKOREW_FORM=croakorelle, never edited) with the lure
dropped, a greener coat, a bigger head. Hair = the AURA part (unlit, glows): STRANDS (dark stalks) + BULBS; rig_croakorelle.py skins each strand
to its own two-bone chain off the head, so the hair sways (baked springs + a slow sway), never a solid prop."""
import sys, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(HERE, '../../m244-croakore-2026-11-28/tools'))
os.environ['CROAKOREW_FORM'] = 'croakorelle'
import sculpt_croakorew as F
from sculpt_croakorew import V3, nz, crystal, icosphere, tube, facet
S = F.S
S.LURE = False                                                                       # her lures are her hair now (aura), not the base's one stalk
S.SKIN, S.BELLY, S.PAD = map(S.C8, ('#8e9c44', '#d8cf68', '#b4ac52')); S.HEADC = S.SKIN   # the new art's green toad on a yellow-green belly
S.BOUNDS = (V3(-.74, -.033, -.46), V3(.74, .92, .60))
STALK, BULB, CAP = (82, 72, 64), (255, 204, 100), (214, 128, 44)
AMBER_HI, AMBER_D = F.AMBER_HI, F.AMBER_D
AURA_ROOT = F.AURA_ROOT = (AMBER_HI, AMBER_D); AURA_LURE = (); D = F.D                  # the ground crystals ride the ground bone (rig reads these)
# each strand: (root x, root z, azimuth (0 = straight out to her side, + = toward her front), rise, reach, end height, bulb r)
H = S.HC[1] + S.HR[1] - .02                                                           # her crown
HAIR = [(.06, .02, .55, .30, .50, .55, .052), (.10, -.02, .10, .34, .60, .42, .056), (.12, -.07, -.35, .26, .62, .30, .054), (.08, -.11, -.85, .22, .52, .40, .050),
        (.03, .06, .95, .36, .40, .74, .048), (.04, -.13, -1.30, .30, .40, .62, .046)]
HAIR = HAIR + [(-x, z, np.pi - a, r * (1.06 if i % 2 else .94), R * (.96 if i % 2 else 1.05), e + (.05 if i % 2 else -.04), b) for i, (x, z, a, r, R, e, b) in enumerate(HAIR)]
def strand(k):
    """strand k's centre line (root -> tip) and the tip; a cubic: up out of her crown, over and out, then hanging down"""
    x, z, a, rise, reach, end, br = HAIR[k]; rise, reach, br = rise * 1.2, reach * 1.15, br * 1.35; out = V3(np.cos(a), 0, np.sin(a))   # the art's long hair, big bulbs
    p0 = V3(x, H, z + .06); p1 = p0 + V3(0, rise, 0) + out * reach * .25; p2 = p0 + out * reach * .95 + V3(0, rise * .75, 0); p3 = p0 + out * reach + V3(0, end - H, 0)
    t = np.linspace(0, 1, 26)[:, None]; Q = (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t * t * p2 + t ** 3 * p3
    return Q, br
STRANDS = [strand(k) for k in range(len(HAIR))]
def aura_parts():
    out = []; rng = np.random.default_rng(38)
    for Q, br in STRANDS:
        P, Fc, col = tube(Q, .013, .008, STALK, 6); out.append(facet(P, Fc, col))
        tip = Q[-1]; out.append(icosphere(tip + V3(0, -br * 1.05, 0), br, BULB, 1, (.86, 1.08, .86)))        # the hanging bulb, a teardrop
        out.append(icosphere(tip + V3(0, -br * .12, 0), br * .42, CAP, 1, (1, .7, 1)))                     # its dark cap where the strand meets it
    for c, n_, s in ((V3(.66, 0, .30), 4, 1.3), (V3(-.68, 0, .16), 3, 1.1), (V3(.46, 0, .74), 2, .85), (V3(-.40, 0, .76), 3, 1.0), (V3(.70, 0, -.20), 2, .9)):
        for i in range(n_):   # amber sprouts on the ground round her
            tilt = V3(rng.normal(0, .35), 1, rng.normal(0, .35)); off = V3(rng.normal(0, .045), 0, rng.normal(0, .045)) if i else V3(0, 0, 0)
            out.append(crystal(c + off, tilt, (.028 if i == 0 else .018) * s, (.20 if i == 0 else .11 + .05 * rng.random()) * s, AMBER_HI if i % 2 else AMBER_D, floor=.0015))
    return out
F.aura_parts = aura_parts
if __name__ == '__main__': F.C.build(S, sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 6000)
