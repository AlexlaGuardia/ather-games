"""M244 sheet 27: LUMEBEAR's four AWAKENED forms (canon spirits-species.md 'Named, the Dewbear line': Lumebrak . Lumebaya . Lumebis .
Lumun, Enigma pure; art LOCKED athernyx #113-116, Magii #19149). The Dewbear's awakening is the COCOON'S BREAK-OUT: the rune vessel
(the live Lumebear, docs/looks/m202-dewbear-line-2026-11-26) opens and a bear steps out. Same pipeline, same number space (0.70 m a glb
unit at Lumebear's dial), same 24-bone quadruped plan (rig_bear.py's, via rig_lumaw.py); each body read from her own locked art:
  lumebrak  Champion   the brute: a huge belly, thick legs, a big snarling head, pale crystal shards bursting from her back (the
                        vessel's shell broken open); her MANA = gold cracks of light running over her (aura, energy)
  lumebaya  Virtuoso   slender and tall: a raised neck and head, big eyes, long legs, a long otter tail, the vessel's staves worn as a
                        skirt of plates round her middle; gold runes on the plates (aura)
  lumebis   Ace        the runner: round, smiling, head low and forward, long legs; gold streaks over her and a streaming gold trail
                        behind her (aura)
  lumun     Enigma     the vessel kept as a CLOAK: a rune-plated hood and cape over a sitting-heavy bear, only her face and paws out;
                        gold runes on every plate and a pale halo ring behind her head (aura)
Glyphs are generic marks drawn by code (as Lumebear's), not canon runes.
    /tmp/vulnyx-spike/venv/bin/python sculpt_lumaw.py <form> <out.glb> [tris]"""
import sys, os, types
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../../m202-dewbear-line-2026-11-26/tools'))
import bear_common as BC
from bear_common import V3, su, ss, ell, cone, mir, rotz, rotx, C, lin, S
GOLD = (255, 196, 70)

def grad(f, P):
    e = 1e-3; g = np.stack([f(P + np.eye(3)[i] * e) - f(P - np.eye(3)[i] * e) for i in range(3)], -1)
    return g / np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 1e-9)
def onsurf(f, P):
    P = np.atleast_2d(np.asarray(P, float)).copy()
    for _ in range(12): P = P - f(P)[:, None] * grad(f, P)
    return P, grad(f, P)

class Geo:
    """unlit geometry on her: lenses, ribbons projected onto her surface, raw meshes"""
    def __init__(s, f): s.f, s.V, s.F, s.C, s.o = f, [], [], [], 0
    def add(s, v, f, col): s.V.append(np.asarray(v, float)); s.F.append(np.asarray(f) + s.o); s.o += len(v); s.C.append(np.tile((*lin(col), 255), (len(v), 1)))
    def lens(s, p, r, flat, g, col, sub=2):
        import trimesh
        b = trimesh.creation.icosphere(subdivisions=sub, radius=r); v = b.vertices; g = np.asarray(g, float); v = v + np.outer(v @ g, g) * (flat - 1); s.add(v + p, b.faces, col)
    def ribbon(s, P, N, w, col, lift=.005):
        if len(P) < 2: return
        w = np.broadcast_to(np.asarray(w, float), (len(P),))
        T = np.gradient(P, axis=0); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9); Sd = np.cross(N, T); Sd /= np.maximum(np.linalg.norm(Sd, axis=1, keepdims=True), 1e-9)
        Q = P + N * lift; v = np.vstack([Q + Sd * w[:, None] / 2, Q - Sd * w[:, None] / 2]); n = len(P); f = []
        for i in range(n - 1): f += [(i, i + 1, n + i + 1), (i, n + i + 1, n + i)]
        f = np.array(f); s.add(v, np.vstack([f, f[:, ::-1]]), col)
    def path(s, pts, w, col, k=10, lift=.005):
        """a ribbon through 3D points pulled onto her surface"""
        pts = np.asarray(pts, float); t = np.linspace(0, len(pts) - 1, k * (len(pts) - 1) + 1)
        Q = np.stack([np.interp(t, np.arange(len(pts)), pts[:, i]) for i in range(3)], -1); P, N = onsurf(s.f, Q); s.ribbon(P, N, w, col, lift)
    def glyph(s, rng, p, sz, w, col):
        """a generic mark (stem + two or three branches) in her tangent plane at p"""
        P, N = onsurf(s.f, p); n = N[0]; up = np.array([0, 1., 0]) - n * n[1]
        if np.linalg.norm(up) < .2: up = np.array([0, 0, 1.]) - n * n[2]
        up /= np.linalg.norm(up); t = np.cross(up, n); c = P[0]
        s.path([c - up * sz / 2, c + up * sz / 2], w, col, 4)
        for _ in range(rng.integers(2, 4)):
            a = rng.uniform(-.4, .4) * sz; b = rng.choice([-1, 1]) * sz * .45; e = rng.uniform(-.35, .35) * sz
            s.path([c + up * a, c + up * (a + e) + t * b], w, col, 4)
    def crack(s, rng, a, b, w, col, n=5, j=.035):
        a, b = np.asarray(a, float), np.asarray(b, float); pts = [a + (b - a) * k / n + (rng.normal(0, j, 3) if 0 < k < n else 0) for k in range(n + 1)]; s.path(pts, w, col, 6)
    def mesh(s): return (np.vstack(s.V), np.vstack(s.F), np.vstack(s.C)) if s.V else (np.zeros((3, 3)), np.array([[0, 1, 2]]), np.zeros((3, 4)))

def bear(P, g):
    """a bear's body from her numbers g: trunk, chest, head, muzzle, ears, four legs + paws, tail nub (the sculpt's base; each form adds)"""
    M = mir(P); ty, (rx, ry, rz) = g['ty'], g['tr']; hx, hy, hz, hr = 0, g['head'][0], g['head'][1], g['hr']
    b = ell(P, (0, ty, 0), (rx, ry, rz))
    b = su(b, ell(P, (0, ty + .02, rz * .55), (rx * .85, ry * .9, rz * .5)), .08)                                  # chest
    b = su(b, cone(P, (0, ty + ry * .4, rz * .55), (0, hy - .02, hz - hr * .3), g['neck'], g['neck'] * .9), .08)   # neck
    b = su(b, ell(P, (0, hy, hz), (hr * 1.05, hr * .95, hr)), .06)                                                 # head
    b = su(b, ell(P, (0, hy - hr * .28, hz + hr * .82), (hr * .48, hr * .36, hr * .45)), .05)                     # muzzle
    e = ell(M, (hr * .72, hy + hr * .78, hz - hr * .15), (g['ear'], g['ear'] * .95, g['ear'] * .5), rotz(-.4))
    b = su(b, ss(e, ell(M, (hr * .74, hy + hr * .80, hz - hr * .15 + g['ear'] * .4), (g['ear'] * .6, g['ear'] * .58, g['ear'] * .3), rotz(-.4)), .01), .03)
    for (x, z) in ((g['sx'], g['zf']), (g['sx'], g['zh'])):
        b = su(b, cone(M, (x * .9, ty - ry * .25, z * .95), (x, .07, z), g['leg'], g['leg'] * .8), .07)
        b = su(b, ell(M, (x, .045, z + .03), (g['leg'] * .95, .05, g['leg'] * 1.25)), .04)                         # paw
    t = g['tail']; b = su(b, cone(P, t[0], t[1], t[2], t[3]), .04)
    return b

def landmarks(g):
    ty, ry = g['ty'], g['tr'][1]; x, zf, zh = g['sx'], g['zf'], g['zh']; leg = lambda z: [(x * .9, ty - ry * .3, z * .95), (x * .96, (ty - ry * .3) * .5, z), (x, .03, z + .02)]
    hy, hz, hr = g['head'][0], g['head'][1], g['hr']; t = g['tail']; tl = np.array(t[1]) - np.array(t[0])
    return dict(f=leg(zf), h=leg(zh), arm=[(hr * .72, hy + hr * .65, hz - hr * .15), (hr * .74, hy + hr * .85, hz - hr * .15), (hr * .76, hy + hr * 1.05, hz - hr * .15)],
                tail=[t[0], tuple(np.array(t[0]) + tl * .5), t[1]])

def eyes(D, f, g, col=(240, 164, 40), r=.05):
    hy, hz, hr = g['head'][0], g['head'][1], g['hr']
    for s in (1, -1):
        p, n = onsurf(f, [(s * hr * .42, hy + hr * .12, hz + hr * .9)]); p, n = p[0], n[0]
        D.lens(p + n * .002, r * 1.12, .45, n, (40, 20, 10), 3); D.lens(p + n * .008, r, .45, n, col, 3); D.lens(p + n * .015, r * .45, .45, n, (30, 15, 6), 3)
        D.lens(p + n * .024 + np.array([s * .006, .016, 0]), r * .26, .5, n, (255, 252, 240), 2)
    p, n = onsurf(f, [(0, hy - hr * .12, hz + hr * 1.3)]); D.lens(p[0] + n[0] * .002, hr * .17, .55, n[0], (34, 22, 40), 2)   # the nose

FORMS = {}
# ---- Lumebrak (Champion): the brute ----
G = dict(ty=.50, tr=(.37, .33, .40), head=(.84, .36), hr=.21, neck=.17, ear=.075, sx=.25, zf=.22, zh=-.22, leg=.115,
         tail=((0, .46, -.36), (0, .42, -.44), .06, .04))
def f_brak(P):
    b = bear(P, G); b = su(b, ell(P, (0, .40, .12), (.32, .27, .30)), .08)                                           # the belly
    b = ss(b, ell(P, (0, .73, .555), (.085, .045, .08)), .015)                                                   # the snarl: mouth open under the muzzle
    return np.minimum(b, shards(P))
SH = [((.10, .78, .05), (.20, 1.22, -.02), .075), ((.24, .70, -.05), (.44, 1.08, -.10), .07), ((.30, .58, -.18), (.56, .88, -.26), .06), ((.02, .76, -.12), (.06, 1.16, -.22), .065),
      ((.16, .72, -.24), (.30, 1.02, -.40), .06)]
def shards(P):
    M = mir(P); d = np.full(P.shape[:-1], 9.)
    for a, b, r in SH: d = np.minimum(d, cone(M, a, b, r, .008))                                                  # each shard a long cone, pointed at the tip
    return d
def c_brak(V):
    x, y, z = V.T; out = [np.where(shards(V) < .006, 1., -1.), np.where((ell(V, (0, .73, .555), (.095, .055, .09)) < .0) & (z > .45), 1., -1.),
                          np.where((ell(V, (0, .40, .12), (.24, .19, .22)) < .02) & (z > .2), 1., -1.), np.where(y < .07, 1., -1.)]
    return out
def d_brak():
    D = Geo(f_brak); eyes(D, f_brak, G, (232, 140, 30), .05)
    for s in (1, -1):                                                                                     # fangs in the snarl
        for k in (.035, .07): p = np.array([s * k, .745, .60]); D.lens(p, .016, 1.6, (0, 1, 0), (250, 246, 236), 1)
    return D.mesh()
def a_brak():
    A = Geo(f_brak); rng = np.random.default_rng(113)
    for s in (1, -1):
        for a, b in (((.34, .66, -.16), (.30, .34, .10)), ((.30, .55, .22), (.14, .30, .40)), ((.20, .78, -.02), (.36, .52, -.30)), ((.10, .62, .44), (.22, .44, .46)), ((.36, .40, -.20), (.26, .20, -.34))):
            A.crack(rng, (s * a[0], a[1], a[2]), (s * b[0], b[1], b[2]), .016, GOLD)
        for a, b, r in SH: A.path([(s * a[0], a[1], a[2]), (s * (a[0] * .8 + b[0] * .2), a[1] * .8 + b[1] * .2, a[2] * .8 + b[2] * .2)], .022, GOLD, 6)   # light where the shards break out
    for p in ((0, .52, .58), (.16, .42, .50), (-.16, .42, .50)): A.glyph(rng, p, .09, .016, GOLD)                  # marks on the chest + belly
    return A.mesh()
FORMS['lumebrak'] = dict(g=G, field=f_brak, classes=c_brak, deco=d_brak, aura=a_brak, LO=(-.70, -.03, -.62), HI=(.70, 1.30, .72), crownz=.18,
    PAL=dict(lo='#5c3ea6', hi='#a084e4', crystal='#b8c8d8', mouth='#3a1830', belly='#9a7ed8', paw='#7258b8'), ORDER=('crystal', 'mouth', 'belly', 'paw'))

# ---- Lumebaya (Virtuoso): slender, tall, the staves worn as a skirt ----
G2 = dict(ty=.52, tr=(.20, .19, .34), head=(.92, .30), hr=.15, neck=.11, ear=.068, sx=.15, zf=.22, zh=-.22, leg=.065,
          tail=((0, .48, -.30), (0, .30, -.70), .075, .035))
def skirt(P):
    band = ell(P, (0, .46, 0), (.25, .11, .39)); d = np.maximum(band, -(P[..., 1] - .37))
    for k in range(12):
        a = 2 * np.pi * (k + .5) / 12; c, sn = np.sin(a), np.cos(a); R0 = np.array([.24 * c, .40, .37 * sn]); d = np.minimum(d, cone(P, R0, R0 * np.array([1.12, 0, 1.08]) + np.array([0, .30, 0]), .045, .014))
    return d
def f_baya(P):
    b = bear(P, G2); b = su(b, cone(P, (0, .34, -.66), (0, .44, -.80), .04, .025), .04)                           # the tail tip curls up
    return su(b, skirt(P), .02)
def c_baya(V):
    x, y, z = V.T; return [np.where((skirt(V) < .006) & (y < .58), 1., -1.), np.where(ell(V, (0, .86, .40), (.07, .055, .06)) < .006, 1., -1.), np.where(y < .07, 1., -1.)]
def d_baya(): D = Geo(f_baya); eyes(D, f_baya, G2, (240, 160, 40), .045); return D.mesh()
def a_baya():
    A = Geo(f_baya); rng = np.random.default_rng(114)
    for k in range(12):
        a = 2 * np.pi * (k + .5) / 12; A.glyph(rng, (.27 * np.sin(a), .45, .41 * np.cos(a)), .08, .013, GOLD)
    for k in range(6):
        a = 2 * np.pi * k / 6; A.glyph(rng, (.34 * np.sin(a), .36, .48 * np.cos(a)), .045, .010, GOLD)
    return A.mesh()
FORMS['lumebaya'] = dict(g=G2, field=f_baya, classes=c_baya, deco=d_baya, aura=a_baya, LO=(-.45, -.03, -.92), HI=(.45, 1.20, .58), crownz=.16,
    PAL=dict(lo='#6446b0', hi='#ac90ea', skirt='#7a5cc6', muzzle='#c4b0f0', paw='#7a5cc0'), ORDER=('skirt', 'muzzle', 'paw'))

# ---- Lumebis (Ace): the runner, round and smiling, a gold trail ----
G3 = dict(ty=.47, tr=(.28, .28, .38), head=(.64, .42), hr=.20, neck=.15, ear=.07, sx=.19, zf=.24, zh=-.24, leg=.09,
          tail=((0, .44, -.36), (0, .42, -.44), .055, .035))
def f_bis(P):
    b = bear(P, G3); return ss(b, ell(P, (0, .54, .615), (.075, .04, .06)), .015)                                # the open smile
def c_bis(V):
    x, y, z = V.T; return [np.where((ell(V, (0, .54, .615), (.085, .05, .07)) < 0) & (z > .5), 1., -1.), np.where((ell(V, (0, .58, .62), (.10, .075, .09)) < .006) & (z > .5), 1., -1.), np.where(y < .07, 1., -1.)]
def d_bis():
    D = Geo(f_bis); eyes(D, f_bis, G3, (236, 156, 36), .055); D.lens(np.array([0, .535, .60]), .028, .5, (0, 0, 1), (236, 96, 120), 2); return D.mesh()   # the tongue
def a_bis():
    A = Geo(f_bis); rng = np.random.default_rng(115)
    for s in (1, -1):
        for a, b in (((.26, .66, .10), (.30, .34, -.18)), ((.22, .70, -.20), (.30, .40, -.40)), ((.18, .76, .30), (.28, .52, .10)), ((.12, .80, -.06), (.24, .62, -.30)), ((.24, .80, .44), (.30, .68, .30))):
            A.crack(rng, (s * a[0], a[1], a[2]), (s * b[0], b[1], b[2]), .03, GOLD, 4, .02)
    for k, (x0, y0) in enumerate(((0, .52), (.14, .44), (-.14, .44), (.08, .62), (-.08, .62), (0, .36))):      # the trail: tapering ribbons of light streaming back off her rump
        n = 22; t = np.linspace(0, 1, n); z = -.40 - .52 * t; y = y0 + .05 * np.sin(t * 7 + k) * t + .22 * t; x = x0 * (1 + .6 * t) + .04 * np.sin(t * 5 + k * 2) * t
        P = np.c_[x, y, z]; Nn = np.tile([0, 1., 0], (n, 1)) if k % 2 else np.tile([1., 0, 0], (n, 1)); A.ribbon(P, Nn, .09 * (1 - t) ** 1.2 + .006, (255, 214, 90) if k % 2 else GOLD, 0)
    return A.mesh()
FORMS['lumebis'] = dict(g=G3, field=f_bis, classes=c_bis, deco=d_bis, aura=a_bis, LO=(-.55, -.03, -.62), HI=(.55, 1.05, .78), crownz=.26,
    PAL=dict(lo='#6a50bc', hi='#b49cf0', mouth='#5a1a3a', muzzle='#cdbcf4', paw='#7c62c4'), ORDER=('mouth', 'muzzle', 'paw'))

# ---- Lumun (Enigma, pure): the vessel kept as a cloak, a halo behind ----
G4 = dict(ty=.48, tr=(.30, .30, .34), head=(.86, .26), hr=.18, neck=.15, ear=.06, sx=.20, zf=.19, zh=-.19, leg=.095,
          tail=((0, .42, -.32), (0, .38, -.38), .05, .03))
def cloak(P):
    hood = ss(ell(P, (0, .88, .17), (.25, .25, .24)), ell(P, (0, .82, .30), (.15, .135, .16)), .02)               # the hood, open at the face
    hood = su(hood, cone(P, (0, 1.08, .10), (0, 1.17, .02), .07, .01), .04)                                         # its peak
    cape = ell(P, (0, .52, -.02), (.38, .42, .40)); cape = np.maximum(cape, .17 - P[..., 1])                        # the cape over her back, hem at 17 cm
    cape = ss(cape, ell(P, (0, .55, .40), (.18, .40, .14)), .03)                                                   # open at her chest
    return su(hood, cape, .06)
def f_lumun(P): return su(bear(P, G4), cloak(P), .015)
def c_lumun(V):
    x, y, z = V.T; th = np.arctan2(x, z); g = np.abs(((th / (2 * np.pi) * 10 + .5) % 1) - .5); c = cloak(V) < .006
    return [np.where(c, 1., -1.), np.where(c & ((g < .02) | (np.abs(((y - .2) / .18 + .5) % 1 - .5) < .06)), 1., -1.), np.where(ell(V, (0, .80, .40), (.07, .055, .06)) < .006, 1., -1.), np.where(y < .07, 1., -1.)]
def d_lumun(): D = Geo(f_lumun); eyes(D, f_lumun, G4, (240, 168, 44), .045); return D.mesh()
def a_lumun():
    A = Geo(f_lumun); rng = np.random.default_rng(116)
    for k in range(10):
        a = 2 * np.pi * (k + .5) / 10
        if abs(np.sin(a / 2 + np.pi / 2)) > .97: continue                                                           # the front opening
        for y in (.28, .46, .64): A.glyph(rng, (.42 * np.sin(a), y, .44 * np.cos(a)), .07, .012, GOLD)
    for k in range(8): a = 2 * np.pi * (k + .5) / 8; A.glyph(rng, (.25 * np.sin(a), .95, .17 + .24 * np.cos(a)), .05, .010, GOLD)   # round the hood
    th = np.linspace(0, 2 * np.pi, 97); r = .40; P = np.c_[r * np.cos(th), .90 + r * np.sin(th), np.full_like(th, -.20)]          # the halo, a flat ring behind her head
    A.ribbon(P, np.tile([0, 0, 1.], (len(th), 1)), .035, (255, 236, 170), 0)
    return A.mesh()
FORMS['lumun'] = dict(g=G4, field=f_lumun, classes=c_lumun, deco=d_lumun, aura=a_lumun, LO=(-.50, -.03, -.55), HI=(.50, 1.24, .58), crownz=.05,
    PAL=dict(lo='#5e42aa', hi='#a088e4', cloak='#7e62c8', seam='#5a3f9e', muzzle='#c4b0f0', paw='#7458bc'), ORDER=('cloak', 'seam', 'muzzle', 'paw'))

def make(name):
    F = FORMS[name]; g = F['g']; L = landmarks(g); ty, ry = g['ty'], g['tr'][1]
    RIG = dict(spine=dict(pelvis=(0, ty - .02, -g['tr'][2] * .45), spine=(0, ty, -g['tr'][2] * .1), chest=(0, ty + .02, g['tr'][2] * .3), neck=(0, g['head'][0] - .12, g['head'][1] - .10), head=(0, g['head'][0], g['head'][1])),
               crown=g['head'][0] - g['hr'] * .9, crownz=F['crownz'], legy=ty - ry * .62, legx=(.04, g['sx'] + .14),
               arm=lambda V, a=L['arm'][0], e=g['ear']: (np.abs(V[:, 0]) > a[0] - e * .9) & (V[:, 1] > a[1] - e * .2) & (np.abs(V[:, 2] - a[2]) < e * 1.2),
               tailbox=(g['tail'][0][2] + .02, .12, g['tail'][1][1] - .12, g['tail'][0][1] + .10), stance=(g['sx'], g['zf'] + .02, g['zh'] + .02),
               walk=dict(roll=.05, yaw=.04, arm=.10), run=dict(roll=.07, yaw=.05, arm=.16))
    return types.SimpleNamespace(NAME=name, LO=F['LO'], HI=F['HI'], L=L, RIG=RIG, field=F['field'], PAL=F['PAL'], ORDER=F['ORDER'], classes=F['classes'], deco=F['deco'], aura=F['aura'])

def finish(SM, V, Fa, path):
    """bear_common.finish + her AURA node (her motif, drawn as energy by the game's glow)"""
    _glb = S.glb
    def glb3(p, parts): aV, aF, aC = SM.aura(); parts['aura'] = (aV, aF, aC.astype(np.uint8), S.normals(aV, aF)); return _glb(p, parts)
    S.glb = glb3
    try: _finish(SM, V, Fa, path)
    finally: S.glb = _glb
_finish = BC.finish

if __name__ == '__main__':
    BC.finish = finish
    BC.build(make(sys.argv[1]), sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 9000)
