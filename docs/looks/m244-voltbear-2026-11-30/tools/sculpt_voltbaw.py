"""M244 sheet 33: VOLTBEAR's four AWAKENED forms (canon spirits.ts AWAKENED_NAMES.voltbear: Voltbrok . Voltbelle . Voltik . Voltbeth; art LOCKED
athernyx assets/stage3 101-104, Alex 'yes x 24' ad52199). The third Dewbear-line sheet, the same break-out as Tidebear's (sheet 31): the
slug cocoon cracks and a STORM bear steps out. Pipeline: sheet 31's sculpt_tidebaw.py (disp(), cones(), eyes_shut(), finish_tb) which
itself imports sheet 27's sculpt_lumaw.py (bear(), eyes(), Geo); rig_voltbaw.py = rig_tidebaw.py (24-bone quadruped plan). Each body read
from her own locked art (looked at, never traced). The art's bears are SKY-BLUE crystal hide (the yellow is the backdrop): body hue ~200-205,
display saturation ~.32-.41 (sampled), so PAL is written in DISPLAY hex and stored linear (disp(), the 11-30 colour lesson).
  voltbrok   Champion   the crystal-hide bruiser: a crown of spikes round her whole head, scowling brow, fangs, faceted crystal pauldrons
                         each with three spikes, chest plates parted by real grooves, raised LIGHTNING VEINS over chest and shoulders
  voltbelle  Virtuoso   the performer: plump and round, a big round head, open smile, blush, a spiky static-fur RUFF round her neck,
                         a fluffy spiked tail; sparks crackle in the air over her shoulders (aura)
  voltik     Ace        the heavy strider: long and low, head forward, TARDIGRADE BANDS ringing the torso (real ridges), a row of dorsal
                         spikes and a spiked tail, a bold forked lightning vein from shoulder to hind leg (raised)
  voltbeth   Enigma     the hushed one: deeper blue, heavy and calm, eyes HALF CLOSED under lids, small dorsal spikes, a spiked tail,
                         ONE thin lightning thread down her shoulder to her paw (raised + glowing)
No ground props (prop-strip law 11-28; echo-strip 11-29): Voltik's splash and Voltbeth's rain pool are the scene, not her. All four on FOUR
legs (the line's quadruped rig; the art stands Voltbrok + Voltbelle upright = the future Dewbear biped rig slice). Generic marks only.
    uv run --no-project --with numpy,scipy,trimesh,fast_simplification,networkx python sculpt_voltbaw.py <form> <out.glb> [tris]"""
import sys, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../../m244-tidebear-2026-11-30/tools'))
import sculpt_tidebaw as TB
from sculpt_tidebaw import LW, BC, Geo, bear, eyes, onsurf, su, ss, ell, cone, mir, rotz, disp, dpal, cones, eyes_shut
SPARK = (255, 244, 176); SPARK_HI = (255, 252, 226)          # lightning: white with a warm-yellow edge (the art's bolts)

# ---- raised lightning veins: zigzag polylines laid ON the base body, then swept as capsules (a ridge you can see in silhouette) ----
def bolt(rng, pts, j=.014, sub=3):
    out = [np.asarray(pts[0], float)]
    for a, b in zip(pts[:-1], pts[1:]):
        a, b = np.asarray(a, float), np.asarray(b, float)
        for k in range(1, sub + 1): out.append(a + (b - a) * k / sub + (rng.normal(0, j, 3) if k < sub else 0))
    return np.array(out)
def lay(f, L): return [onsurf(f, l)[0] for l in L]
def caps(P, L, r):
    """distance to a set of polylines minus r (vectorised; each segment only touches points in its own box)"""
    sh = P.shape[:-1]; Q = P.reshape(-1, 3); d = np.full(len(Q), 9.)
    for l in L:
        for a, b in zip(l[:-1], l[1:]):
            lo, hi = np.minimum(a, b) - r - .03, np.maximum(a, b) + r + .03; m = np.all((Q > lo) & (Q < hi), 1)
            if not m.any(): continue
            pa = Q[m] - a; ba = b - a; h = np.clip(pa @ ba / (ba @ ba), 0, 1); d[m] = np.minimum(d[m], np.linalg.norm(pa - h[:, None] * ba, axis=1) - r)
    return d.reshape(sh)
def glow(A, L, w=.010, col=SPARK, lift=.013):
    for l in L:
        P, N = onsurf(A.f, l); A.ribbon(P, N, w, col, lift)
def spark(A, rng, c, n, ln=.10, w=.008):
    """a zigzag spark hanging in the air (a ribbon facing the viewer)"""
    for _ in range(n):
        d = rng.normal(0, 1, 3); d[1] = abs(d[1]) * .6 + .3; d /= np.linalg.norm(d); P = bolt(rng, [c, np.asarray(c) + d * ln], .018, 4)
        A.ribbon(P, np.tile([0, 0, 1.], (len(P), 1)), w, SPARK_HI, 0)
def tail_spikes(t, n=5, ln=.11, r=.035):
    """a spiked tail tip: a fan of short cones off the tail nub (+x side; cones() mirrors)"""
    a, b = np.array(t[0]), np.array(t[1]); out = []
    for k in range(n):
        u = k / max(n - 1, 1); d = np.array([.25 + .5 * u * (k % 2), .9 - .9 * u, -.7]); d /= np.linalg.norm(d)
        p = a + (b - a) * (.5 + .5 * u); out.append((tuple(p), tuple(p + d * ln * (1 - .3 * u)), r))
    return out

BLUE_LO, BLUE_HI, BLUE_PAW, BLUE_MUZ, VEIN, CRYS = '#3a74b2', '#9cd3ee', '#4c80b8', '#94cae6', '#f4fbff', '#bce6fa'   # display hex; mean body sat ~.3 (art .32-.41)
FORMS = {}

# ---- Voltbrok (Champion): the crystal-hide bruiser ----
G = dict(ty=.50, tr=(.38, .34, .40), head=(.86, .38), hr=.21, neck=.18, ear=.065, sx=.26, zf=.22, zh=-.22, leg=.125,
         tail=((0, .46, -.36), (0, .42, -.44), .06, .04))
def crown_list(g, n=6):
    hy, hz, hr = g['head'][0], g['head'][1], g['hr']; L = [((0, hy + hr * .80, hz - hr * .25), (0, hy + hr * 1.55, hz - hr * .45), .055)]
    for k in range(1, n + 1):
        th = k * np.radians(118) / n; d = np.array([np.sin(th), np.cos(th), -.35]); d /= np.linalg.norm(d)
        base = np.array([0, hy, hz - hr * .25]) + np.array([np.sin(th), np.cos(th), 0]) * hr * .82
        L.append((tuple(base), tuple(base + d * (.15 - .03 * (k > 4))), .05))
    return L
CROWN = crown_list(G)
PAUL = [((.30, .78, .17), (.40, 1.00, .12), .07), ((.38, .72, .08), (.56, .88, .02), .065), ((.36, .70, .26), (.50, .82, .34), .05),   # three on each pauldron
        ((.10, .80, -.06), (.13, 1.02, -.14), .06), ((.15, .74, -.24), (.21, .94, -.34), .055)]                                         # + two up her back
def pauld(P): M = mir(P); return su(ell(M, (.28, .69, .18), (.16, .13, .17)), ell(M, (.29, .27, .22), (.115, .075, .115)), .02)
def brow(P): M = mir(P); hy, hz, hr = G['head'][0], G['head'][1], G['hr']; return ell(M, (hr * .40, hy + hr * .30, hz + hr * .86), (hr * .34, hr * .10, hr * .16), rotz(.45))
FANG = [((.035, .86 - .21 * .50, .38 + .21 * 1.12), (.031, .86 - .21 * .68, .38 + .21 * 1.15), .014)]
def f_brok0(P):
    b = bear(P, G); b = su(b, ell(P, (0, .60, .30), (.31, .27, .25)), .08)                                           # the barrel chest
    b = su(b, pauld(P), .03); b = su(b, ell(mir(P), (.29, .24, -.22), (.115, .075, .115)), .02)                     # pauldrons + rear cuffs
    b = su(b, brow(P), .02)                                                                                      # the scowl
    return ss(b, ell(P, (0, .86 - .21 * .50, .38 + .21 * 1.10), (.21 * .30, .21 * .08, .21 * .16)), .01)          # the snarl
RB = np.random.default_rng(101)
SEAM_B = lay(f_brok0, [bolt(RB, [(0, .78, .52), (0, .52, .58), (0, .30, .50)], .006, 3),                            # chest plate seams (grooves)
                       bolt(RB, [(0, .62, .57), (.17, .50, .52), (.26, .40, .40)], .006, 3), bolt(RB, [(0, .62, .57), (-.17, .50, .52), (-.26, .40, .40)], .006, 3),
                       bolt(RB, [(.12, .78, .50), (.24, .64, .44)], .006, 2), bolt(RB, [(-.12, .78, .50), (-.24, .64, .44)], .006, 2)])
VEIN_B = lay(f_brok0, [bolt(RB, [(.06, .72, .55), (.14, .58, .55), (.10, .44, .52), (.18, .34, .46)]),             # lightning veins: across the chest,
                       bolt(RB, [(-.08, .70, .55), (-.16, .56, .54), (-.24, .46, .45)]),
                       bolt(RB, [(.40, .62, .14), (.36, .44, .22), (.31, .30, .27)]), bolt(RB, [(-.40, .62, .10), (-.35, .46, .18), (-.30, .32, .24)]),   # down both forelegs,
                       bolt(RB, [(.30, .66, -.10), (.36, .52, -.18), (.30, .36, -.22)]), bolt(RB, [(-.32, .64, -.06), (-.36, .50, -.16)])])          # over the haunches
def f_brok(P):
    b = su(f_brok0(P), caps(P, VEIN_B, .011), .006)
    b = np.maximum(b, -caps(P, SEAM_B, .007))                                                                     # grooves part the plates
    return np.minimum(b, cones(P, CROWN + PAUL + FANG))
def c_brok(V):
    return [.004 - caps(V, VEIN_B, .011), np.where(cones(V, FANG) < .004, 1., -1.),
            np.where((cones(V, CROWN + PAUL) < .006) | (pauld(V) < .006), 1., -1.),
            np.where(ell(V, (0, .86 - .21 * .50, .38 + .21 * 1.10), (.21 * .34, .21 * .12, .21 * .2)) < 0, 1., -1.), np.where(V[:, 1] < .07, 1., -1.)]
def d_brok(): D = Geo(f_brok); eyes(D, f_brok, G, (96, 176, 232), .046); return D.mesh()
def a_brok():
    A = Geo(f_brok); glow(A, VEIN_B); rng = np.random.default_rng(1011)
    for s in (1, -1):
        for a, b, r in CROWN[1:] + PAUL[:3]: A.path([(s * a[0], a[1], a[2]), (s * (a[0] * .6 + b[0] * .4), a[1] * .6 + b[1] * .4, a[2] * .6 + b[2] * .4)], .014, SPARK, 6)
    return A.mesh()
FORMS['voltbrok'] = dict(g=G, field=f_brok, classes=c_brok, deco=d_brok, aura=a_brok, LO=(-.72, -.06, -.66), HI=(.72, 1.42, .76), crownz=.22,
    PAL=dpal(lo=BLUE_LO, hi=BLUE_HI, vein=VEIN, fang='#f6f8f4', crystal=CRYS, mouth='#283a58', paw=BLUE_PAW), ORDER=('vein', 'fang', 'crystal', 'mouth', 'paw'))

# ---- Voltbelle (Virtuoso): the plump performer with a static-fur ruff ----
G2 = dict(ty=.50, tr=(.37, .35, .37), head=(.96, .32), hr=.26, neck=.20, ear=.08, sx=.24, zf=.20, zh=-.21, leg=.12,
          tail=((0, .48, -.38), (0, .46, -.46), .065, .045))
def ruff_list(n=8):
    """the static-fur ruff: a collar of spikes ringing her neck under the chin, pointing out and a little forward (+x half; cones() mirrors)"""
    c = np.array([0, .74, .40]); L = []
    for k in range(n):
        th = np.radians(40) + k * np.radians(140) / (n - 1); d = np.array([np.sin(th), np.cos(th), .55]); d /= np.linalg.norm(d)
        base = c + np.array([np.sin(th) * .20, np.cos(th) * .17, -.02]); L.append((tuple(base), tuple(base + d * (.13 + .03 * (k % 2))), .05))
    return L
RUFF = ruff_list(); TAILB = tail_spikes(G2['tail'], 5, .12, .04)
def f_belle0(P):
    b = bear(P, G2); b = su(b, ell(P, (0, .46, .10), (.36, .34, .36)), .08)                                           # the round belly
    return ss(b, ell(P, (0, .96 - .26 * .50, .32 + .26 * 1.08), (.26 * .26, .26 * .10, .26 * .16)), .012)    # the open smile
def f_belle(P): return np.minimum(f_belle0(P), cones(P, RUFF + TAILB))
def c_belle(V):
    return [np.where(cones(V, RUFF + TAILB) < .006, 1., -1.), np.where(ell(V, (0, .96 - .26 * .50, .32 + .26 * 1.08), (.26 * .30, .26 * .13, .26 * .2)) < 0, 1., -1.),
            np.where((ell(V, (0, .42, .36), (.19, .19, .14)) < .006) & (V[:, 2] > .36), 1., -1.), np.where(V[:, 1] < .07, 1., -1.)]
def d_belle():
    D = Geo(f_belle); eyes(D, f_belle, G2, (80, 170, 226), .05); hy, hz, hr = G2['head'][0], G2['head'][1], G2['hr']
    for s in (1, -1): p, n = onsurf(f_belle, [(s * hr * .62, hy - hr * .18, hz + hr * .78)]); D.lens(p[0] + n[0] * .002, hr * .15, .3, n[0], (246, 196, 186), 2)   # blush
    return D.mesh()
def a_belle():
    A = Geo(f_belle); rng = np.random.default_rng(1022)
    for s in (1, -1):
        for a, b, r in RUFF[::2]: A.path([(s * (a[0] * .4 + b[0] * .6), a[1] * .4 + b[1] * .6, a[2] * .4 + b[2] * .6), (s * b[0], b[1], b[2])], .012, SPARK, 4)   # static on the ruff tips
    for c in ((.36, 1.14, .22), (-.38, 1.10, .18), (.46, .92, .10), (-.30, 1.30, .08)): spark(A, rng, c, 2, .12)                                               # sparks over her shoulders
    return A.mesh()
FORMS['voltbelle'] = dict(g=G2, field=f_belle, classes=c_belle, deco=d_belle, aura=a_belle, LO=(-.66, -.06, -.66), HI=(.66, 1.32, .72), crownz=.16,
    PAL=dpal(lo=BLUE_LO, hi='#a4d8f0', ruff='#e6e8de', mouth='#5a3044', belly='#acd8f0', paw=BLUE_PAW), ORDER=('ruff', 'mouth', 'belly', 'paw'))

# ---- Voltik (Ace): the heavy strider, tardigrade bands and a forked lightning vein ----
G3 = dict(ty=.48, tr=(.34, .32, .46), head=(.66, .52), hr=.19, neck=.17, ear=.065, sx=.24, zf=.26, zh=-.26, leg=.12,
          tail=((0, .46, -.44), (0, .44, -.54), .06, .04))
DORS = [((0, .76 - .01 * i, .22 - .085 * i), (0, .92 - .022 * i, .16 - .085 * i - .06), .052 - .002 * i) for i in range(8)]
TAIL3 = tail_spikes(G3['tail'], 5, .11, .035)
def bands(P):
    """the tardigrade bands: soft ridges ringing the torso, front to back"""
    w = np.clip((.02 - ell(P, (0, .48, -.02), (.36, .34, .44))) / .05, 0, 1) * np.clip((P[..., 1] - .22) / .1, 0, 1)
    return w * (.5 + .5 * np.cos(np.pi * 2 * (P[..., 2] + .30) / .115)) ** 3
def f_vik0(P):
    b = bear(P, G3); b = su(b, ell(P, (0, .54, .12), (.34, .30, .30)), .07)                                           # heavy shoulders
    b = su(b, ell(mir(P), (G3['hr'] * .40, .66 + .19 * .34, .52 + .19 * .80), (.19 * .28, .19 * .08, .19 * .13), rotz(.32)), .02)   # a hard brow
    return b + .022 * bands(P)
RV = np.random.default_rng(103)
VEIN_V = lay(f_vik0, [bolt(RV, [(.30, .70, .30), (.36, .56, .12), (.38, .48, -.06), (.34, .40, -.22), (.28, .22, -.27)], .028, 3),   # the big fork, shoulder to hind leg
                      bolt(RV, [(.37, .52, .04), (.34, .34, .14), (.28, .20, .24)], .02, 3), bolt(RV, [(.38, .46, -.10), (.30, .28, -.02)], .02, 2),
                      bolt(RV, [(-.30, .66, .26), (-.36, .50, .04), (-.30, .36, -.20)], .024, 3), bolt(RV, [(.0, .74, .34), (.10, .62, .44), (.06, .48, .48)], .018, 2)])
def f_vik(P): return np.minimum(su(f_vik0(P), caps(P, VEIN_V, .012), .006), cones(P, DORS + TAIL3))
def c_vik(V):
    return [.004 - caps(V, VEIN_V, .012), np.where(cones(V, DORS + TAIL3) < .006, 1., -1.), np.where((ell(V, (0, .58, .70), (.10, .07, .09)) < .006) & (V[:, 2] > .6), 1., -1.),
            np.where(V[:, 1] < .07, 1., -1.)]
def d_vik(): D = Geo(f_vik); eyes(D, f_vik, G3, (90, 176, 232), .044); return D.mesh()
def a_vik():
    A = Geo(f_vik); glow(A, VEIN_V, .012); return A.mesh()
FORMS['voltik'] = dict(g=G3, field=f_vik, classes=c_vik, deco=d_vik, aura=a_vik, LO=(-.66, -.06, -.80), HI=(.66, 1.05, .86), crownz=.30,
    PAL=dpal(lo=BLUE_LO, hi='#98cfea', vein=VEIN, spike=CRYS, muzzle=BLUE_MUZ, paw=BLUE_PAW), ORDER=('vein', 'spike', 'muzzle', 'paw'))

# ---- Voltbeth (Enigma): the hushed one, eyes half closed, one thin lightning thread ----
G4 = dict(ty=.50, tr=(.37, .33, .42), head=(.78, .42), hr=.22, neck=.18, ear=.072, sx=.25, zf=.23, zh=-.24, leg=.12,
          tail=((0, .46, -.40), (0, .44, -.48), .06, .04))
DORS4 = [((0, .80 - .02 * i, .10 - .09 * i), (0, .88 - .03 * i, .06 - .09 * i - .04), .034) for i in range(6)]
TAIL4 = tail_spikes(G4['tail'], 4, .09, .03)
def f_beth0(P): b = bear(P, G4); return su(b, ell(P, (0, .48, 0), (.37, .32, .42)), .08)                             # heavy and calm
RT = np.random.default_rng(104)
THREAD = lay(f_beth0, [bolt(RT, [(.16, .92, .36), (.26, .70, .32), (.30, .52, .28), (.28, .34, .26), (.26, .14, .27)], .016, 3)])   # the thread: crown to paw
def f_beth(P): return np.minimum(su(f_beth0(P), caps(P, THREAD, .008), .005), cones(P, DORS4 + TAIL4))
def c_beth(V):
    return [.003 - caps(V, THREAD, .008), np.where(cones(V, DORS4 + TAIL4) < .006, 1., -1.), np.where((ell(V, (0, .70, .66), (.10, .075, .09)) < .006) & (V[:, 2] > .58), 1., -1.),
            np.where(V[:, 1] < .07, 1., -1.)]
def d_beth():
    D = Geo(f_beth); g = G4; eyes(D, f_beth, g, (84, 168, 224), .046); hy, hz, hr = g['head'][0], g['head'][1], g['hr']
    for s in (1, -1):                                                                                             # heavy LIDS over the top half of each eye
        p, n = onsurf(f_beth, [(s * hr * .42, hy + hr * .12, hz + hr * .9)]); p, n = p[0], n[0]; up = np.array([0, 1., 0]) - n * n[1]; up /= np.linalg.norm(up)
        D.lens(p + n * .030 + up * .040, .050, .30, n, (88, 136, 186), 3)
        D.path([p + n * .034 - up * .006 - np.cross(up, n) * .048, p + n * .038 - up * .010, p + n * .034 - up * .006 + np.cross(up, n) * .048], .008, (28, 40, 64), 6, .0)
    return D.mesh()
def a_beth():
    A = Geo(f_beth); glow(A, THREAD, .010, SPARK_HI, .011); return A.mesh()
FORMS['voltbeth'] = dict(g=G4, field=f_beth, classes=c_beth, deco=d_beth, aura=a_beth, LO=(-.64, -.06, -.68), HI=(.64, 1.12, .78), crownz=.24,
    PAL=dpal(lo='#30629c', hi='#8cc2e2', vein=VEIN, spike='#b4d8ee', muzzle='#8cbcd8', paw='#52809f'), ORDER=('vein', 'spike', 'muzzle', 'paw'))

def make(name):
    LW.FORMS = FORMS; TB.FORMS = FORMS
    return LW.make(name)

if __name__ == '__main__':
    LW.FORMS = FORMS; TB.FORMS = FORMS; LW._finish = TB.finish_tb; BC.finish = LW.finish
    BC.build(make(sys.argv[1]), sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 12000)
