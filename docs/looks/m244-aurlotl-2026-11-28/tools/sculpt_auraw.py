"""M244 sheet 28: AURLOTL's four AWAKENED forms (Mana), OWNER PREVIEW.    AURAW_FORM=<lok|lysse|lis|eth> python sculpt_auraw.py <out.glb> [tris]
Art LOCKED athernyx assets/stage3/117-120 (PRIVATE, read for shape + colour). Aurlotl is not a cocoon line, so each form is the LIVE Aurlotl
re-shaped (m202-manalotl-line tools/sculpt_aurlotl.py, imported, never edited: her tall dome head, dark eyes, wide smile, blush, feathered
plume gills on dark stalks, the gold infusion-marking glyph panels of dbac3642 (the same trefoil-knot interlace, no sigil), her palette) BY NAME:
  lok   AURLOK (Champion)   STANDS UP (the ground biped): a stocky barrel on short thick legs, fists balled, gold pauldrons + gold gauntlets
                            (the art's armour, part of the body), bigger plumes, glyph panels on brow, chest and belly flanks.
                            Aura (root): a glowing glyph circle on the ground under her (her knot inside two rings).
  lysse AURLYSSE (Virtuoso) STANDS UP, slender: arms flung out level (her idle dances on one foot, the other knee lifted, as the art's leap),
                            a long tail with a feathered frill, the glyph panels. Aura (chest): wisps of mana looping round her.
  lis   AURLIS (Ace)        stays on four legs: long and low, plumes swept back, a big feathered plume tail curling up, glyph marks on brow,
                            flanks and legs. Aura (halo): mana streaks trailing behind her.
  eth   AURETH (Enigma,     STANDS UP, round and soft, arms loose: her plumes become big glassy CRYSTAL FRILLS (faceted blades, two tones +
        pure)               a pale ridge), an open grin, no glyphs, no crown (Alex 11-28). Aura (chest + head): the inner glow in her belly +
                            motes of light round the frills.
Exposes the names the rigs read: biped (rig_auraw.py = sheet 15's rig_arcaw.py): P_, HC, HS, TCU, trunk_up, head_up, legs_up, tail_up,
arm_side, AURA_BONE, AURA_DEFAULT; quadruped (rig_auraq.py = sheet 16's rig_cragq.py): L, GILLS, DY, gills, AURA_Q."""
import sys, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(HERE, '../../m202-manalotl-line-2026-11-26/tools'))
import sculpt_aurlotl as A
import lotl_common as LC
from lotl_common import V3, su, ell, cone, mir, box, polyline, seg_t, S
from sculpt_v2 import catmull
FORM = os.environ.get('AURAW_FORM', 'lok'); NAME = dict(lok='aurlok', lysse='aurlysse', lis='aurlis', eth='aureth')[FORM]
BIPED = FORM != 'lis'
nz = lambda v: np.asarray(v, float) / np.linalg.norm(v)
# ── the head + plumes: hers, lifted by D onto the standing body (biped) ──
D = dict(lok=V3(0, .44, -.20), lysse=V3(0, .52, -.22), eth=V3(0, .40, -.20), lis=V3(0, 0, 0))[FORM]
GK = dict(lok=1.25, lysse=1.12, lis=1.10, eth=1.0)[FORM]           # plume length
GSWEEP = dict(lok=0., lysse=.10, lis=.45, eth=0.)[FORM]             # plumes swept back (z per unit length)
def _xf(g):
    r = V3(*g[0]); return [tuple(r + (V3(*p) - r) * GK + V3(0, 0, -GSWEEP * np.linalg.norm((V3(*p) - r) * GK)) + D) for p in g]
GILLS = [_xf(g) for g in A.GILLS]
DY = -D[1]; EYE, EYE_R, IRIS, SHINE, SMILE_W, SMILE_COL, SMILE = A.EYE, A.EYE_R, A.IRIS, A.SHINE, A.SMILE_W, A.SMILE_COL, A.SMILE
if FORM == 'eth': IRIS = (120, 82, 34)                                 # her amber eyes (the art)
HC = V3(0, .490, .350) + D; HS = 1.0
def head0(P): return A.head(P - D)
# Aureth's crystal frills: flat faceted blades fanning out of each side of her head (plane ~ facing forward, thin in z)
BLADES = [(a, l, w) for a, l, w in ((-28, .30, .060), (-8, .40, .075), (14, .46, .085), (36, .48, .088), (58, .44, .080), (80, .34, .065))]
BROOT = V3(.200, .530, .300) + D
def _blade_frames():
    out = []
    for a, l, w in BLADES:
        t = np.radians(a); u = nz(V3(np.cos(t), np.sin(t), -.18)); th = nz(V3(0, 0, 1) - u * u[2]); v = np.cross(th, u)
        out.append((BROOT - u * .03, u, v, th, l, w))
    return out
BF = _blade_frames()
def blade_uv(M):
    """distance to the nearest blade + its across-coordinate (for the two facet tones)"""
    best = np.full(M.shape[:-1], 9.); vv = np.zeros(M.shape[:-1])
    for c, u, v, th, l, w in BF:
        Q = M - c; uc, vc, wc = Q @ u, Q @ v, Q @ th; s = np.clip(uc / l, 0, 1)
        prof = np.clip(np.minimum(.30 + s / .38 * .70, (1 - s) / .62), 0, 1)
        d = np.maximum.reduce([np.abs(wc) - .016 * (.4 + .6 * prof), np.abs(vc) - w * prof, -uc, uc - l])
        k = d < best; best = np.where(k, d, best); vv = np.where(k, vc, vv)
    return best, vv
if FORM == 'eth':
    GLO, GHI = V3(-.72, .28, .05) + V3(0, D[1], D[2]), V3(.72, 1.05, .45) + V3(0, D[1], D[2])
else:
    allp = np.array([p for g in GILLS for p in g]); GHI = V3(*(np.abs(allp).max(0) + .12)); GLO = V3(-GHI[0], allp[:, 1].min() - .12, allp[:, 2].min() - .12)
def _gills(P):
    M = mir(P)
    if FORM == 'eth': return blade_uv(M)[0]
    d = np.full(P.shape[:-1], 9.)
    for g in GILLS: d = np.minimum(d, A._gill(M, g))
    return d
def gills(P): return np.minimum(box(_gills, P, GLO, GHI), np.maximum(np.abs(P[..., 0]) - GHI[0], .25))
def gill_stalk(P):
    M = mir(P); best = np.full(P.shape[:-1], 9.); t = np.zeros(P.shape[:-1])
    for g in GILLS:
        d, tt = seg_t(M, g); w = d < best; best = np.where(w, d, best); t = np.where(w, tt, t)
    return best, t
def head_up(P): return su(head0(P), gills(P), .016)            # the rig's head term: her head + her plumes (they ride the head bone)
# ── the standing bodies (biped) ──
P_ = dict(
  lok=dict(HIP=V3(.150, .32, -.04), KNEE=V3(.200, .18, .04), ANK=V3(.215, .055, -.01), RL=(.100, .080),
           SHO=V3(.225, .70, .04), ELB=V3(.360, .58, .14), HND=V3(.420, .44, .24), RA=(.078, .066), FIST=.064,
           trunk=((0, .50, -.02), (.295, .32, .26)), belly=((0, .44, .08), (.265, .26, .22)), chest=((0, .68, .0), (.25, .14, .19)),
           tail=[(0, .32, -.20), (0, .22, -.36), (0, .14, -.50), (0, .10, -.62), (0, .10, -.72)], tr=[.12, .100, .080, .055, .030]),
  lysse=dict(HIP=V3(.120, .42, -.03), KNEE=V3(.165, .24, .06), ANK=V3(.150, .055, -.01), RL=(.075, .056),
             SHO=V3(.180, .80, .03), ELB=V3(.360, .84, .06), HND=V3(.540, .86, .09), RA=(.054, .044), FIST=.040,
             trunk=((0, .62, -.01), (.215, .29, .195)), belly=((0, .58, .05), (.195, .22, .17)), chest=((0, .78, .0), (.19, .12, .16)),
             tail=[(0, .44, -.16), (0, .32, -.32), (0, .22, -.50), (0, .16, -.68), (0, .15, -.84), (0, .17, -.98)], tr=[.10, .086, .068, .050, .032, .016]),
  eth=dict(HIP=V3(.130, .30, -.03), KNEE=V3(.150, .17, .03), ANK=V3(.150, .050, -.01), RL=(.090, .072),
           SHO=V3(.200, .62, .03), ELB=V3(.300, .47, .08), HND=V3(.355, .33, .13), RA=(.058, .048), FIST=.042,
           trunk=((0, .46, -.01), (.255, .28, .225)), belly=((0, .40, .06), (.245, .23, .205)), chest=((0, .62, .0), (.20, .12, .16)),
           tail=[(0, .30, -.18), (0, .20, -.30), (0, .12, -.42), (0, .08, -.52)], tr=[.10, .080, .050, .025]),
).get(FORM, {})
if BIPED:
    for k in ('SHO', 'ELB', 'HND'): P_.setdefault(k + '2', P_[k])
    TCU = catmull([(*a, r) for a, r in zip(P_['tail'], P_['tr'])], 8)
def trunk_up(P):
    (c, r), (c2, r2) = P_['trunk'], P_['belly']; d = su(ell(P, c, r), ell(P, c2, r2), .07)
    return su(d, cone(P, P_['chest'][0], HC - V3(0, .14, .06), .17, .16), .07)
def legs_up(P):
    M = mir(P); a, b, c = P_['HIP'], P_['KNEE'], P_['ANK']; r0, r1 = P_['RL']
    d = su(su(ell(M, a + V3(.02, 0, 0), (r0 * 1.5, r0 * 1.4, r0 * 1.5)), cone(M, a, b, r0, r1), .05), cone(M, b, c, r1, r1 * .80), .03)
    d = su(d, ell(M, c + V3(.01, -.028, .04), (.075, .028, .095)), .025)                              # a flat sole
    for a_ in (-.45, 0., .45):                                                                       # three toes, a dark claw each (hers)
        dirn = V3(np.sin(a_), 0, np.cos(a_)); p0 = c + V3(.01, -.030, .06); q = p0 + dirn * .09; q[1] = .022
        d = su(d, cone(M, p0, q, .024, .016), .012); d = su(d, cone(M, q, q + dirn * .045 + V3(0, -.006, 0), .014, .005), .006)
    return d
def armour(M, S_, E_, H_):
    """Aurlok's gold: a pauldron dome over the shoulder + a cuff round the forearm by the fist"""
    u = nz(H_ - E_); pad = ell(M, S_ + V3(.035, .055, 0), (.125, .075, .125))
    cuff = cone(M, E_ + (H_ - E_) * .35, E_ + (H_ - E_) * .85, P_['RA'][1] * 1.42, P_['RA'][1] * 1.45)
    return np.minimum(pad, cuff)
def arm_side(M, S_, E_, H_):
    r0, r1 = P_['RA']; d = su(cone(M, S_, E_, r0, r1), cone(M, E_, H_, r1, r1 * .85), .025)
    u = nz(H_ - E_); d = su(d, ell(M, H_ + u * .015, (P_['FIST'], P_['FIST'] * .8, P_['FIST'])), .02)
    w = nz(np.cross(u, V3(0, 1, 0)))
    if FORM == 'lok': return su(d, armour(M, S_, E_, H_), .012)                                       # balled fists, no spread fingers
    for a_ in (-.70, 0., .70):                                                                       # three clawed fingers spread
        q = H_ + u * .015 + (u * np.cos(a_) + w * np.sin(a_)) * (P_['FIST'] + .045)
        d = su(d, cone(M, H_ + u * .015, q, .017, .012), .010); d = su(d, cone(M, q, q + (u * np.cos(a_) + w * np.sin(a_)) * .035, .011, .004), .005)
    return d
def arms_up(P): return np.minimum(arm_side(P, P_['SHO'], P_['ELB'], P_['HND']), arm_side(P * V3(-1, 1, 1), P_['SHO2'], P_['ELB2'], P_['HND2']))
def tail_core(P):
    Q = P * V3(1.35, 1, 1); d = np.full(P.shape[:-1], 9.)
    for a, b in zip(TCU[:-1], TCU[1:]): d = np.minimum(d, cone(Q, a[:3] * V3(1.35, 1, 1), b[:3] * V3(1.35, 1, 1), a[3], b[3]))
    return d / 1.2
def tail_frill(P):
    """Aurlysse's feathered frill: fronds fanning up and down off her tail's back half (flat side to side)"""
    d = np.full(P.shape[:-1], 9.)
    for i in range(len(TCU) // 3, len(TCU) - 1, 2):
        p = TCU[i]; c = p[:3]; s = i / (len(TCU) - 1)
        for sg in (1, -1):
            tip = c + V3(0, sg * (.07 + .10 * s), -.05 - .03 * s); d = np.minimum(d, cone(P, c, tip, .016, .005))
    return d
def tail_up(P):
    d = tail_core(P)
    return su(d, tail_frill(P), .012) if FORM == 'lysse' else d
def biped_field(P):
    d = su(trunk_up(P), head0(P), .08); d = su(d, legs_up(P), .045); d = su(d, arms_up(P), .040); d = su(d, tail_up(P), .06)
    return su(d, gills(P), .016)
# ── Aurlis: her own four-legged runner, long + low, a plume tail curling up (the quadruped rig reads L) ──
L = dict(A.L, tail=[(0, .27, -.36), (0, .31, -.52), (0, .38, -.66), (0, .47, -.76), (0, .56, -.82)])
def lis_trunk(P):
    b = ell(P, (0, .280, -.070), (.215, .190, .330))                                  # long, low, no pear
    return su(b, ell(P, (0, .300, .110), (.190, .175, .200)), .08)
def lis_tail(P):
    pts = L['tail']; d = polyline(P * V3(1.3, 1, 1), [V3(*p) * V3(1.3, 1, 1) for p in pts], .105, .040) / 1.15
    fr = np.full(P.shape[:-1], 9.); Pp = [V3(*p) for p in pts]
    for i in range(len(Pp) - 1):
        u = nz(Pp[i + 1] - Pp[i])
        for k in range(4):
            s = (i + (k + .5) / 4) / (len(Pp) - 1); p0 = Pp[i] + (Pp[i + 1] - Pp[i]) * (k + .5) / 4; wd = .07 + .16 * s
            for sg in (1, -1):                                                            # plume fronds up and back, a fan widening to the tip
                q = p0 + V3(0, sg * wd * .8, 0) + u * wd * .55 - V3(0, 0, .03)
                fr = np.minimum(fr, cone(P * V3(1.6, 1, 1), p0 * V3(1.6, 1, 1), q * V3(1.6, 1, 1), .020, .006) / 1.3)
    return su(d, fr, .02)
def lis_body(P):
    b = su(lis_trunk(P), A.head(P), .08); b = su(b, np.minimum(box(A.legs, P, V3(-.40, -.05, -.36), V3(.40, .36, .36)), .3), .035)
    return su(b, lis_tail(P), .05)
def lis_field(P): return su(lis_body(P), gills(P), .016)
field = biped_field if BIPED else lis_field
BOUNDS = ((-.86, -.033, -1.0), (.86, 1.62, .80)) if BIPED else ((-.72, -.033, -1.12), (.72, 1.08, .72))
AURA_Q = 'halo'
# ── colour: hers (the art's bluer violet), Aurlok's gold armour, Aureth's crystal + glow ──
PAL = dict(A.PAL, lo='#5650b0', hi='#8c88dc', gold='#e2b64a', mouth='#a8487a')
if FORM == 'lok': PAL.update(belly='#e2b0dc')
if FORM == 'eth': PAL.update(lo='#7a76c4', hi='#b4b0ea', belly='#f6eccc', gill='#bcb4ec', gtip='#e2dcff', stalk='#f6f2ff', blush='#e2b2da')
ORDER = A.ORDER + ('gold', 'mouth')
def classes(V):
    x, y, z = V.T; Ax = np.abs(x); out = []; H = V - D; hx, hy, hz = H.T
    if BIPED:
        (c, r) = P_['belly']; qb = (x / (r[0] * .82)) ** 2 + ((y - c[1]) / (r[1] * 1.05)) ** 2
        tk = trunk_up(V); oth = np.minimum.reduce([arms_up(V), legs_up(V), tail_up(V), head0(V)])
        bel = (tk < oth - .004) & (z > .02); out.append(np.where(bel, np.clip(.04 * (1 - qb), -.05, .05), -.05))
    else: out.append(np.where((z > -.20) & (z < .30) & (y < .26), .12 - np.sqrt((x / 1.4) ** 2 + ((y - .14) / 1.3) ** 2), -1.))
    gf = gills(V)
    if FORM == 'eth':
        bd, bv = blade_uv(mir(V)); ing = gf < .006
        out += [np.where(ing, 1., -1.), np.where(ing & (bv > 0), 1., -1.), np.where(ing & (np.abs(bv) < .007), 1., -1.)]   # crystal, the lit facet, the ridge
    else:
        gd, gt = gill_stalk(V)
        out += [np.where(gf < .006, 1., -1.), np.where(gf < .006, gt - .70, -1.), np.where((gf < .006) & (gd < .018 * GK), 1., -1.)]  # plumes, paler tips, dark stalk
    if BIPED: out.append(np.where((y < .03) & (z > P_['ANK'][2] + .10), 1., -1.))                         # toe claws
    else: out.append(np.where((y < .03) & ((Ax > .22) | (z > .28)), 1., -1.))
    out.append(.028 - np.sqrt(((np.abs(hx) - .175) * .9) ** 2 + ((hy - .445) * 1.6) ** 2 + (hz - .52) ** 2 * .3))   # blush
    if FORM == 'lok':
        am = np.minimum(armour(V, P_['SHO'], P_['ELB'], P_['HND']), armour(V * V3(-1, 1, 1), P_['SHO2'], P_['ELB2'], P_['HND2']))
        hand = np.where((x >= 0)[:, None], P_['HND'], P_['HND2'] * V3(-1, 1, 1)); dh = np.linalg.norm(V - hand, axis=1)
        out.append(np.where((am < .008) | ((arms_up(V) < .004) & (dh < P_['FIST'] + .035)), 1., -1.))      # pauldrons, cuffs, gold gloves
    else: out.append(np.full(len(V), -1.))
    if FORM == 'eth': out.append(np.minimum.reduce([A.SMILE(hx) - .004 - hy, hy - (.352 + 1.0 * hx ** 2), .118 - np.abs(hx), np.where(hz > .40, 1., -1.)]))  # the open grin
    else: out.append(np.full(len(V), -1.))
    return out
def EXTRA_EYES(lens, project, grad):
    """her infusion markings (dbac3642's glyph panels, the same knot), as unlit gold geometry. Aurlis keeps the live set (the base's own
    placements land on her); the bipeds carry brow, chest and two belly-flank panels on the standing body; Aureth has none (the art)."""
    if FORM == 'lis': return A.EXTRA_EYES(lens, project, grad)
    if FORM == 'eth': return
    def dots(uv, put, r, axis, sub=1):
        for u, w in uv:
            q = project(put(u, w), axis); g = grad(q); lens(q + g * .001, r, .45, g, A.GOLD, sub)
    cy = P_['chest'][0][1] - .03; fy = P_['belly'][0][1] + .02
    dots(A.even(A.oval(.058, .034, 200), .0075), lambda u, w: (u, .640 + D[1] + w, .95), .0062, 2)              # brow outline
    dots(A.even(A.KNOT * [.040, .024], .0062), lambda u, w: (u, .640 + D[1] + w, .95), .0052, 2)                # brow knot
    dots(A.even(A.oval(.056, .056, 200), .0074), lambda u, w: (u, cy + w, .95), .0064, 2)                        # chest outline
    dots(A.even(A.KNOT * .037, .0062), lambda u, w: (u, cy + w, .95), .0054, 2)                                  # chest knot
    for sx in (1, -1):
        dots(A.even(A.KNOT[:, ::-1] * [.062, .056] * [sx, 1], .0070), lambda u, w, sx=sx: (sx * .150 + u, fy + w, .95), .0060, 2)   # belly-flank knots
# ── her motif: the aura part (unlit, glows in game) ──
lin = lambda c: np.round(255 * (np.array(c) / 255.) ** 2.2)
CIRC, WISP, STREAK, GLOW, MOTE = (255, 214, 120), (222, 196, 255), (214, 190, 255), (255, 236, 186), (236, 228, 255)
AURA_BONE = dict(lysse={WISP: 'chest'}, eth={GLOW: 'chest', MOTE: 'head'}).get(FORM, {}); AURA_DEFAULT = 'root'
def tube(Q, r0, r1, col, sides=6, closed=False):
    Q = np.asarray(Q, float); n = len(Q); t = np.gradient(Q, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); Pp, Fc = [], []
    a0 = nz(np.cross(t[0], V3(0, 1, 0) if abs(t[0][1]) < .9 else V3(1, 0, 0)))
    for i in range(n):
        u = nz(np.cross(np.cross(t[i], a0), t[i])); w = np.cross(t[i], u); r = r0 + (r1 - r0) * i / max(1, n - 1)
        for j in range(sides): a = 2 * np.pi * j / sides; Pp.append(Q[i] + r * (np.cos(a) * u + np.sin(a) * w))
    for i in range(n - (0 if closed else 1)):
        i2 = (i + 1) % n
        for j in range(sides):
            a, b, c_, d = i * sides + j, i * sides + (j + 1) % sides, i2 * sides + j, i2 * sides + (j + 1) % sides; Fc += [(a, c_, b), (b, c_, d)]
    return np.array(Pp), np.array(Fc), col
def blob(c, r, col, sc=(1, 1, 1), sub=2):
    import trimesh
    b = trimesh.creation.icosphere(subdivisions=sub, radius=r); return np.asarray(b.vertices) * sc + c, np.asarray(b.faces), col
def aura_parts():
    out = []
    if FORM == 'lok':                       # the glyph circle on the ground: two rings + her knot, flat
        for R in (.56, .48):
            t = np.linspace(0, 2 * np.pi, 96, endpoint=False); out.append(tube(np.c_[R * np.cos(t), np.full(96, .006), R * np.sin(t)], .007, .007, CIRC, 5, closed=True))
        k = A.knot(240) * .40; out.append(tube(np.c_[k[:, 0], np.full(len(k), .006), k[:, 1]], .006, .006, CIRC, 5, closed=True))
    elif FORM == 'lysse':                   # wisps of mana: three loose open loops sweeping round her, thinning at the ends
        for k, (y0, tilt, R, ph, sp) in enumerate(((.40, .25, .64, 0., 1.5), (.78, -.20, .74, 2.1, 1.6), (1.30, .22, .50, 4.0, 1.3))):
            t = np.linspace(0, sp * np.pi, 64); Q = np.stack([R * np.cos(t + ph), y0 + R * tilt * np.sin(t + ph) + .06 * np.sin(3 * t), R * .85 * np.sin(t + ph)], 1)
            h = len(Q) // 2; out.append(tube(Q[:h + 1], .003, .012, WISP, 6)); out.append(tube(Q[h:], .012, .003, WISP, 6))
    elif FORM == 'lis':                     # mana streaks trailing behind her, off her flanks, back and tail
        for x0, y0, z0, L_ in ((.20, .30, .05, .70), (-.20, .30, .05, .70), (.12, .48, -.10, .60), (-.12, .48, -.10, .60), (0, .66, -.70, .40), (.28, .14, -.10, .55), (-.28, .14, -.10, .55)):
            t = np.linspace(0, 1, 14); Q = np.c_[x0 * (1 + .25 * t), y0 + .03 * np.sin(4 * t), z0 - L_ * t]; out.append(tube(Q, .010, .002, STREAK, 6))
    elif FORM == 'eth':                     # the inner glow: a soft disc on her belly, + motes of light drifting round the frills
        (c, r) = P_['belly']; out.append(blob(V3(0, c[1] + .02, c[2] + r[2] - .008), .13, GLOW, (1, 1.1, .14), 3))
        rng = np.random.default_rng(5)
        for k in range(10):
            sx = 1 if k % 2 else -1; a = np.radians(rng.uniform(-20, 85)); R = rng.uniform(.45, .62)
            out.append(blob(BROOT * V3(sx, 1, 1) + V3(sx * R * np.cos(a), R * np.sin(a), rng.uniform(-.06, .10)), rng.uniform(.010, .017), MOTE))
    return out
_glb = S.glb
def glb_with_aura(path, parts):
    aV, aF, aC = [], [], []; o = 0
    for v, f, col in aura_parts(): aV.append(v); aF.append(f + o); o += len(v); aC.append(np.tile((*lin(col), 255), (len(v), 1)))
    aV, aF, aC = np.vstack(aV), np.vstack(aF), np.vstack(aC).astype(np.uint8)
    parts = dict(parts, aura=(aV, aF, aC, S.normals(aV, aF))); print('aura tris', len(aF), 'y', aV[:, 1].min().round(3), aV[:, 1].max().round(3)); return _glb(path, parts)
S.glb = glb_with_aura
if __name__ == '__main__': LC.run(sys.modules[__name__], NAME)
