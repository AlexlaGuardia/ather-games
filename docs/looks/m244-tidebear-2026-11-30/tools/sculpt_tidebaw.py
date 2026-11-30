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
# ---- COLOUR (polish 11-30, hub look: the first renders read flat slate-GREY against the art's pale ICE-CYAN). The game (three.js) and
# Blender both read a glb's COLOR_0 as LINEAR and show it through the sRGB transfer, so a byte written as the hex you want to SEE comes out
# lighter and greyer. PAL below is written in DISPLAY hex (what the art shows) and disp() turns it into the linear byte to store.
def disp(h):
    c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.
    l = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
    return '#%02x%02x%02x' % tuple(int(round(v * 255)) for v in l)
def dpal(**k): return {a: disp(b) for a, b in k.items()}
ICE_LO, ICE_HI, ICE_PAW, ICE_PALE, ICE_CLEAR = '#2ea4bd', '#bdeff5', '#4fb8cc', '#d8f8fb', '#c4f5fd'   # deep-teal crease .. frost-white top

# ---- Tidebrok (Champion): the frost bruiser ----
G = dict(ty=.50, tr=(.38, .34, .40), head=(.86, .38), hr=.20, neck=.18, ear=.07, sx=.26, zf=.22, zh=-.22, leg=.12,
         tail=((0, .46, -.36), (0, .42, -.44), .06, .04))
SH = [((.05, .98, .32), (.08, 1.22, .27), .05), ((.12, .96, .26), (.20, 1.14, .20), .04),                         # crown spikes on her head
      ((.30, .80, .16), (.44, 1.06, .10), .08), ((.37, .72, .04), (.56, .92, -.02), .07),                         # the shoulder cluster: two big
      ((.27, .85, .25), (.36, 1.02, .33), .045), ((.37, .70, .19), (.52, .80, .29), .045), ((.25, .86, .06), (.31, 1.06, -.01), .05),   # + three round them
      ((.07, .82, -.04), (.11, 1.14, -.12), .075), ((.13, .78, -.22), (.20, 1.06, -.34), .065), ((.20, .68, -.32), (.36, .88, -.46), .055),   # up her back
      ((.30, .30, .22), (.43, .44, .26), .045), ((.29, .38, .19), (.40, .56, .21), .04), ((.31, .26, .28), (.38, .34, .41), .035),             # forearm cluster
      ((.31, .20, .24), (.42, .28, .30), .035), ((.30, .28, -.20), (.43, .40, -.26), .045), ((.31, .22, -.16), (.40, .30, -.08), .035)]      # paw cuff + hind shin
def pauld(P): M = mir(P); return su(ell(M, (.27, .68, .17), (.15, .12, .17)), ell(M, (.29, .26, .22), (.11, .07, .11)), .02)
CHV = .075                                                                                                        # chevron layer pitch
def chev_v(P): return P[..., 1] - .8 * np.abs(P[..., 0])                                                          # V opening upward, vein on the centre line
def chest_w(P):
    return np.clip((.02 - ell(P, (0, .58, .40), (.22, .24, .18))) / .04, 0, 1) * np.clip((P[..., 2] - .30) / .06, 0, 1)
def f_brok(P):
    b = bear(P, G); b = su(b, ell(P, (0, .60, .30), (.30, .26, .24)), .08)                                            # the barrel chest
    b = b - .004 * chest_w(P) * (.5 + .5 * np.sin(np.pi * 2 * chev_v(P) / CHV))                                   # layered ice chevrons: a soft ridge per plate
    b = su(b, pauld(P), .03); b = su(b, ell(mir(P), (.29, .24, -.22), (.11, .07, .11)), .02)                     # pauldrons + cuffs
    return np.minimum(b, cones(P, SH))
def c_brok(V):
    x, y, z = V.T; chest = (ell(V, (0, .58, .40), (.21, .23, .15)) < .01) & (z > .36)
    return [np.where(chest, 1., -1.), np.where(chest, np.sin(np.pi * 2 * chev_v(V) / CHV) - .55, -1.),                  # pale chest, every other plate a teal chevron
            np.where((cones(V, SH) < .006) | (pauld(V) < .006) | (ell(mir(V), (.29, .24, -.22), (.11, .07, .11)) < .006), 1., -1.), np.where(y < .07, 1., -1.)]
def d_brok(): D = Geo(f_brok); eyes(D, f_brok, G, (110, 200, 240), .048); return D.mesh()
def a_brok():
    A = Geo(f_brok)
    for s in (1, -1):
        for a, b, r in SH: A.path([(s * a[0], a[1], a[2]), (s * (a[0] * .7 + b[0] * .3), a[1] * .7 + b[1] * .3, a[2] * .7 + b[2] * .3)], .018, ICE, 6)   # light where the ice breaks out
    return A.mesh()
FORMS['tidebrok'] = dict(g=G, field=f_brok, classes=c_brok, deco=d_brok, aura=a_brok, LO=(-.72, -.03, -.66), HI=(.72, 1.32, .74), crownz=.22,
    PAL=dpal(lo=ICE_LO, hi=ICE_HI, chest=ICE_PALE, chev='#58bfd2', crystal=ICE_CLEAR, paw=ICE_PAW), ORDER=('chest', 'chev', 'crystal', 'paw'))

# ---- Hibernyx (Virtuoso, pure): the ice-titan, a body of cut crystal facets ----
G2 = dict(ty=.54, tr=(.34, .36, .37), head=(.98, .31), hr=.235, neck=.20, ear=.085, sx=.22, zf=.20, zh=-.21, leg=.125,
          tail=((0, .48, -.36), (0, .44, -.44), .06, .04))
RNG_F = np.random.default_rng(94); SITES = RNG_F.uniform((-.42, .06, -.46), (.42, .80, .58), (110, 3))           # facet cells (the body below her head)
def f_hib(P):
    b = bear(P, G2); b = su(b, ell(P, (0, .50, .16), (.33, .30, .30)), .08)                                           # the round belly
    return ss(b, ell(P, (0, .89, .565), (.05, .016, .03)), .006)                                                  # a small smile under the nose
def flame(V):
    """the belly swirl: ONE flame-shaped patch rising and curling (no stripes)"""
    x, y, z = V.T; t = np.clip((y - .24) / .48, 0, 1); w = np.where(t < .3, .15 * np.sqrt(t / .3), .15 * ((1 - t) / .7) ** 1.4)
    return (np.abs(x - .06 * np.sin(t * 4.5) * t) < w) & (y > .24) & (y < .72) & (z > .24)
def c_hib(V):
    x, y, z = V.T
    return [np.where(flame(V), 1., -1.), np.where((ell(V, (0, .89, .565), (.06, .025, .04)) < 0), 1., -1.), np.where(y < .07, 1., -1.)]
def facet_mask(V):
    return (V[:, 1] > .09) & (V[:, 1] < .80) & (np.linalg.norm(V - (0, G2['head'][0], G2['head'][1]), axis=1) > G2['hr'] * 1.15)
def d_hib(): D = Geo(f_hib); eyes(D, f_hib, G2, (60, 150, 232), .05); return D.mesh()
def flake(A, c, r, n0):
    for k in range(6):
        a = np.pi / 3 * k + n0; d = np.array([np.cos(a), np.sin(a), 0]); e = np.array([-d[1], d[0], 0]); N = np.tile([0, 0, 1.], (2, 1))
        A.ribbon(np.array([c, c + d * r]), N, r * .16, FROST, 0)
        for t in (.55,): A.ribbon(np.array([c + d * r * t, c + d * r * t * 1.25 + e * r * .28]), N, r * .1, FROST, 0); A.ribbon(np.array([c + d * r * t, c + d * r * t * 1.25 - e * r * .28]), N, r * .1, FROST, 0)
def a_hib():
    A = Geo(f_hib); rng = np.random.default_rng(940)
    for i, (x, y, z, r) in enumerate(((.46, 1.10, .05, .055), (-.48, 1.02, .10, .045), (.52, .82, .16, .04), (-.40, 1.26, -.02, .04), (.30, 1.32, -.04, .035), (-.54, .74, .02, .035))):
        flake(A, np.array([x, y, z]), r, rng.uniform(0, 1))                                                       # snowflakes hanging round her shoulders
    return A.mesh()
FORMS['hibernyx'] = dict(g=G2, field=f_hib, classes=c_hib, deco=d_hib, aura=a_hib, LO=(-.62, -.03, -.62), HI=(.62, 1.38, .76), crownz=.16,
    PAL=dpal(lo='#38acc4', hi='#c4f2f7', flame='#d4fbff', mouth='#2a3c52', paw=ICE_PAW), ORDER=('flame', 'mouth', 'paw'),
    facet=dict(sites=SITES, mask=facet_mask, tones=(-.18, 0., .16, .32, .08)))

# ---- Tidebvex (Ace): the sprinter, a fan of ice shards down her back ----
G3 = dict(ty=.47, tr=(.30, .29, .40), head=(.66, .46), hr=.19, neck=.16, ear=.07, sx=.20, zf=.24, zh=-.24, leg=.095,
          tail=((0, .44, -.38), (0, .42, -.46), .055, .035))
def mane_list():
    L = []
    for i in range(10):                                                                                            # rows from behind her ears down her back,
        z0 = .32 - i * .074; ln = .30 + .16 * np.sin(np.pi * (i + 1) / 11); up = .86 - .05 * i                       # the rear ones swept flat back
        for x0, k in ((0., 1.), (.07, .84), (.13, .64)):
            d = np.array([x0 * 2.0, up, -np.sqrt(1 - up * up)]); d /= np.linalg.norm(d); base = np.array([x0, .70 - .012 * i, z0])
            L.append((tuple(base), tuple(base + d * ln * k), .066 - .016 * (x0 > .1)))
    return L
MANE = mane_list()
def f_bvex(P):
    b = bear(P, G3); b = su(b, ell(P, (0, .60, .18), (.26, .22, .24)), .06)                                          # the shoulder hump under the fan
    return np.minimum(ss(b, ell(P, (0, .56, .625), (.07, .03, .05)), .012), cones(P, MANE))                      # the grin
def c_bvex(V):
    x, y, z = V.T; return [np.where(cones(V, MANE) < .006, 1., -1.), np.where((ell(V, (0, .58, .63), (.10, .07, .09)) < .006) & (z > .5), 1., -1.), np.where(y < .07, 1., -1.)]
def d_bvex(): D = Geo(f_bvex); eyes_shut(D, f_bvex, G3, .012, (238, 214, 150)); return D.mesh()
def a_bvex():
    A = Geo(f_bvex)
    for s in (1, -1):
        for a, b, r in MANE: A.path([(s * a[0], a[1], a[2]), (s * (a[0] * .3 + b[0] * .7), a[1] * .3 + b[1] * .7, a[2] * .3 + b[2] * .7)], .012, ICE, 6)   # light up each shard
    return A.mesh()
FORMS['tidebvex'] = dict(g=G3, field=f_bvex, classes=c_bvex, deco=d_bvex, aura=a_bvex, LO=(-.60, -.03, -.70), HI=(.60, 1.10, .82), crownz=.30,
    PAL=dpal(lo=ICE_LO, hi=ICE_HI, mane=ICE_CLEAR, muzzle=ICE_PALE, paw=ICE_PAW), ORDER=('mane', 'muzzle', 'paw'))

# ---- Tidebmyr (Enigma): calm, four legs, a tall SPIRE crest of ice crystals ----
G4 = dict(ty=.50, tr=(.36, .32, .44), head=(.72, .44), hr=.19, neck=.17, ear=.07, sx=.25, zf=.25, zh=-.25, leg=.115,
          tail=((0, .46, -.40), (0, .42, -.48), .06, .04))
CREST = [((0, .74, .16), (0, 1.00, .12), .07), ((0, .78, .04), (0, 1.18, -.02), .085), ((0, .80, -.08), (0, 1.34, -.12), .09), ((0, .78, -.20), (0, 1.20, -.26), .08),
         ((0, .74, -.32), (0, 1.00, -.40), .065),
         ((.06, .78, .10), (.08, 1.08, .07), .065), ((.06, .80, -.02), (.09, 1.25, -.06), .075), ((.06, .80, -.14), (.09, 1.27, -.18), .075), ((.06, .76, -.26), (.09, 1.10, -.32), .065),
         ((.09, .76, -.02), (.16, 1.08, -.06), .06), ((.09, .76, -.16), (.17, 1.12, -.22), .06), ((.08, .72, -.30), (.15, .94, -.38), .05),
         ((.13, .72, .08), (.20, .94, .05), .05), ((.15, .70, -.10), (.24, .90, -.13), .045), ((.14, .66, -.40), (.21, .84, -.47), .045)]
def f_myr(P):
    b = bear(P, G4); b = su(b, ell(P, (0, .50, 0), (.36, .30, .40)), .08)                                             # heavy and low
    return np.minimum(b, cones(P, CREST))
def c_myr(V):
    x, y, z = V.T; return [np.where(cones(V, CREST) < .006, 1., -1.), np.where((ell(V, (0, .64, .64), (.10, .075, .09)) < .006) & (z > .55), 1., -1.), np.where(y < .07, 1., -1.)]
def d_myr(): D = Geo(f_myr); eyes_shut(D, f_myr, G4, .011, (240, 196, 170)); return D.mesh()
def a_myr():
    A = Geo(f_myr)
    for s in (1, -1):
        for a, b, r in CREST: A.path([(s * a[0], a[1] + .04, a[2]), (s * (a[0] * .25 + b[0] * .75), a[1] * .25 + b[1] * .75, a[2] * .25 + b[2] * .75)], .014, ICE, 6)   # the crest lit from inside
    for p in ((.10, 1.46, -.10), (-.14, 1.40, -.20), (.04, 1.30, .08), (-.06, 1.52, -.02)): A.lens(np.array(p), .018, 1., (0, 1, 0), FROST, 1)   # motes over it
    return A.mesh()
FORMS['tidebmyr'] = dict(g=G4, field=f_myr, classes=c_myr, deco=d_myr, aura=a_myr, LO=(-.66, -.03, -.72), HI=(.66, 1.40, .80), crownz=.24,
    PAL=dpal(lo=ICE_LO, hi=ICE_HI, crystal=ICE_CLEAR, muzzle=ICE_PALE, paw=ICE_PAW), ORDER=('crystal', 'muzzle', 'paw'))

def finish_tb(SM, V, Fa, path):
    """bear_common.finish (cut the colour classes, gradient lo->hi by normal) + Hibernyx's FACETS: the body below her head is split into
    cells, each cell's vertices pressed onto one plane and drawn flat-shaded, a few cells lifted to lighter facet tones (an ice sculpture)"""
    S = BC.S; C = BC.C; F = FORMS[SM.NAME]; fc = F.get('facet')
    V = V.copy(); V[:, 1] = np.maximum(V[:, 1], 0); lab = np.full(len(Fa), -1); pal = [C(SM.PAL[k]) for k in SM.ORDER]
    for k in range(len(SM.ORDER)):
        V, Fa, lab, side = S.cut(V, Fa, lab, SM.classes(V)[k]); lab = np.where(side, k, lab)
    ep = .004; N = np.stack([SM.field(V + np.eye(3)[i] * ep) - SM.field(V - np.eye(3)[i] * ep) for i in range(3)], -1); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    fcell = np.full(len(Fa), -1); PN = {}
    if fc:
        m = fc['mask'](V); cell = np.argmin(((V[:, None] - fc['sites'][None]) ** 2).sum(-1), 1); cell[~m] = -1
        for c in np.unique(cell[cell >= 0]):
            idx = np.where(cell == c)[0]
            if len(idx) < 6: cell[idx] = -1; continue
            P = V[idx]; o = P.mean(0); n = np.linalg.eigh(np.cov((P - o).T))[1][:, 0]; n = n if n @ N[idx].mean(0) > 0 else -n
            d = np.clip((P - o) @ n, -.014, .014); V[idx] = P - d[:, None] * n; PN[c] = n
        fc_ = cell[Fa]; same = (fc_[:, 0] >= 0) & (fc_[:, 0] == fc_[:, 1]) & (fc_[:, 0] == fc_[:, 2]); fcell = np.where(same & (lab < 0), fc_[:, 0], -1)
    base = np.array([1, 2, 3]); cols = np.array([pal[k] if k >= 0 else base for k in lab])
    key, inv = np.unique(np.c_[Fa.ravel(), np.repeat(cols, 3, 0), np.repeat(fcell, 3)], axis=0, return_inverse=True)
    VV, NN, CC = V[key[:, 0]], N[key[:, 0]].copy(), np.c_[key[:, 1:4], np.full(len(key), 255)].astype(float); FF = inv.reshape(-1, 3); kc = key[:, 4]
    for c, n in PN.items(): NN[kc == c] = n
    g = (key[:, 1:4] == base).all(1); sh = np.clip(.5 + .5 * NN[:, 1], 0, 1)[:, None]; CC[g, :3] = C(SM.PAL['lo']) * (1 - sh[g]) + C(SM.PAL['hi']) * sh[g]
    if fc:
        lift = np.array(fc['tones'])[(kc * 7 + 3) % len(fc['tones'])][:, None]; f = g & (kc >= 0); tgt = np.where(lift < 0, C(SM.PAL['lo']), C(SM.PAL['hi']))
        CC[f, :3] = CC[f, :3] * (1 - np.abs(lift[f])) + tgt[f] * np.abs(lift[f])
    eV, eF, eC = SM.deco(); S.glb(path, dict(body=(VV, FF, CC.astype(np.uint8), NN), eyes=(eV, eF, eC, S.normals(eV, eF))))
    print(SM.NAME, 'body tris', len(FF), 'verts', len(VV), 'eyes tris', len(eF), 'facets', len(PN), 'bounds', VV.min(0).round(3).tolist(), VV.max(0).round(3).tolist())

def make(name):
    LW.FORMS = FORMS   # sculpt_lumaw.make reads its module FORMS: hand it ours (same machinery, unedited)
    return LW.make(name)

if __name__ == '__main__':
    LW.FORMS = FORMS; LW._finish = finish_tb; BC.finish = LW.finish
    BC.build(make(sys.argv[1]), sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 9000)
