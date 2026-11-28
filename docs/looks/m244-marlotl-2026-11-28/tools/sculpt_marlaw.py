"""M244 sheet 18: MARLOTL's four AWAKENED forms (Water), OWNER PREVIEW.    MARLAW_FORM=<thar|nami|vex|leth> python sculpt_marlaw.py <out.glb> [tris]
Art LOCKED athernyx assets/stage3/089-092 (PRIVATE, read for shape + colour; ledger src_draft champion_02 / virtuoso_02 / ace_01 / enigma_02).
Each starts from the LIVE Marlotl (m202-marlotl-v2 tools/sculpt_marlotl_v2.py, imported, never edited: her dome head, gentle smile, blue-ring
eyes, webbed gill frills, dorsal crest, paddle tail fin, sprawled webbed legs, pale spots, the teal palette) and re-shapes her BY NAME.
All four stay on four legs (the art: every one a sprawled axolotl on the ground) on the lotl quadruped + halo bone (rig_marlq.py = rig_cragq.py).
  thar  MARLOTHAR (Champion)      broader, gills bigger and raised (the tall spiky fin crest), a taller saw-tooth dorsal crest, an OPEN roaring
                                  mouth. Aura (halo): water surging round her feet (splash arcs + ripple rings on the ground).
  nami  MARNAMI (Virtuoso, pure)  the big-bellied water-dragon build: widest, a big round pale belly hanging low, a blunt snout, three dorsal
                                  sails, gills mostly lost, a small tail fin. Aura (halo): still ripple rings round her on the ground.
  vex   MARLIVEX (Ace)            slim and glassy: narrower, longer, gills long and swept back, pale rib bands across her belly, a brighter
                                  paler coat. Aura (head): light streaming off her frills.
  leth  MARLETH (Enigma)          long and fine: longer, long gills (the art's trailing tail threads are left off, see the README). Aura (head): long gill ribbons streaming down
                                  like rain.
Motifs are water as ENERGY (BETA M250): the aura part is unlit, see-through and additive in game, never an opaque prop in front of her.
Exposes for the rig: L, GILLS, DY, gills, SITA, AURA_Q; for lotl_common.run: field, body, classes, ORDER, PAL, DY, EYE, EYE_R, IRIS, SMILE_W,
SMILE, BOUNDS."""
import sys, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(HERE, '../../m202-manalotl-line-2026-11-26/tools'))
sys.path.insert(0, os.path.join(HERE, '../../m202-marlotl-v2-2026-11-26/tools'))
import sculpt_marlotl_v2 as M
import lotl_common as LC
from lotl_common import V3, su, ell, cone, mir, box, S
FORM = os.environ.get('MARLAW_FORM', 'thar'); NAME = dict(thar='marlothar', nami='marnami', vex='marlivex', leth='marleth')[FORM]
nz = lambda v: np.asarray(v, float) / np.linalg.norm(v)
DY = M.DY
SC = dict(thar=V3(1.08, 1, 1.0), nami=V3(1.20, 1, 1.02), vex=V3(.90, 1, 1.06), leth=V3(1.0, 1, 1.06))[FORM]
if os.environ.get('MARLAW_SCX'): SC[0] = float(os.environ['MARLAW_SCX'])                 # a width override for a rebuild (decimation retries)
fw = lambda p: tuple(V3(*p) * SC)
inv = lambda P: P / SC
smin = float(min(SC))
# ── landmarks for the rig (her own, read through the form's frame) ──
L = dict(head=fw(M.L['head']), chest=fw(M.L['chest']), pelvis=fw(M.L['pelvis']), f=[fw(p) for p in M.L['f']], h=[fw(p) for p in M.L['h']],
         tail=[fw(p) for p in M.L['tail']], tailr=M.L['tailr'])
SITA = dict(thar=.26, nami=.22, vex=.26, leth=.26)[FORM]
# ── gills: her three a side, re-sized and re-aimed by name (in her 'up' space, as M's) ──
GK = dict(thar=1.38, nami=.42, vex=1.30, leth=1.30)[FORM]
GLIFT = dict(thar=.22, nami=0., vex=.14, leth=.14)[FORM]
GSWEEP = dict(thar=.0, nami=.0, vex=.38, leth=.38)[FORM]
GILLS = [(fw(r), tuple(nz(V3(d[0], d[1] + GLIFT, d[2] - GSWEEP))), ln * GK) for r, d, ln in M.GILLS]
_tips = np.array([np.array(r) + np.array(d) * ln for r, d, ln in GILLS] + [np.array(r) for r, d, ln in GILLS])
GHI = _tips.max(0) + .09; GLO = _tips.min(0) - .09; GLO[0] = -GHI[0]
upP = lambda P: P + V3(0, DY, 0)
def _gills(P):
    Q = mir(upP(P)); d = np.full(P.shape[:-1], 9.)
    for g in GILLS: d = np.minimum(d, M.gill1(Q, *g)[0])
    return d
def gills(P): return np.minimum(box(_gills, P - V3(0, 0, 0), GLO - V3(0, DY, 0), GHI - V3(0, DY, 0)), np.maximum(np.abs(P[..., 0]) - GHI[0], .1))
def gill_t(P):
    Q = mir(upP(P)); best, t = np.full(P.shape[:-1], 9.), np.zeros(P.shape[:-1])
    for g in GILLS:
        d, tt, _ = M.gill1(Q, *g); w = d < best; best = np.where(w, d, best); t = np.where(w, tt, t)
    return best, t
# ── the body: her parts re-composed through the frame, + what each name adds ──
FINK = dict(thar=1.0, nami=.45, vex=1.0, leth=1.0)[FORM]
def fin(Q):
    """her paddle tail fin, its height scaled about the tail line (Marnami's small)"""
    if FINK == 1.0: return M.finshape(Q)
    ty = M._tail_y(Q[..., 2]) - DY; R = np.stack([Q[..., 0], ty + (Q[..., 1] - ty) / FINK, Q[..., 2]], -1); return M.finshape(R) * FINK
def crest_hi(P):
    """Marlothar's taller saw-tooth crest"""
    x, y, z = P[..., 0], P[..., 1] + DY, P[..., 2]
    top = np.interp(-z, [-.24, -.16, -.02, .14, .30, .44], [.47, .60, .63, .60, .54, .46]) + .035 * np.abs(np.sin(z * 26))
    return np.maximum.reduce([np.abs(x) - .011, y - top, .33 - y, z - .22, -.46 - z])
SAILS = [(.08, .15), (-.13, .17), (-.33, .13)]
BELLY = ((0, .245, -.04), (.305, .200, .410))
def sails(P):
    """Marnami's three dorsal sails: thin triangles standing on her crest line"""
    x, y, z = P[..., 0], P[..., 1], P[..., 2]; d = np.full(P.shape[:-1], 9.)
    for zc, h in SAILS:
        base = .47 if zc < .0 else .46; tri = np.maximum.reduce([np.abs(x) - .013, base - .02 - y, (y - base) / h + np.abs(z - zc + (y - base) * .5) / .085 - 1])
        d = np.minimum(d, tri * .5)
    return d
THREADS = [((sx * .5, .445, -1.20), (sx * 3.0, .30 + .03 * (k % 2), -1.50 - .015 * k)) for k, sx in enumerate((-.045, -.015, .015, .045))]
def threads(P):
    """Marleth's tail ends in trailing threads (her body, so they ride the tail bones)"""
    d = np.full(P.shape[:-1], 9.)
    for a, b in THREADS: d = np.minimum(d, cone(P, a, b, .022, .017))
    return d
def body(P):
    Q = inv(P)
    b = su(M.trunk(Q), M.head(Q), .07) * smin
    b = su(b, np.minimum(box(M.legs, Q, V3(-.42, -.05, -.62), V3(.42, .30, .52)), .3) * smin, .035)
    b = su(b, M.tail(Q) * smin, .05); b = su(b, fin(Q) * smin, .012)
    b = su(b, (crest_hi(Q) if FORM == 'thar' else M.crest(Q)) * smin, .014)
    if FORM == 'nami':
        b = su(b, ell(P, BELLY[0], BELLY[1]), .07)                                      # the big round belly, low
        b = su(b, ell(P, (0, .330, -.08), (.235, .165, .40)), .07)                      # the heavy back above it
        b = su(b, ell(P, (0, .300, .525), (.205, .120, .150)), .05)                     # the blunt snout
        b = su(b, sails(P), .012)
    # (Marleth's tail threads, threads() above, are left off: every decimation of them broke the closed one-piece body; known, README)
    return b
def field(P): return su(body(P), gills(P), .016)
lo, hi = np.array([-.62, -.033, -1.30]) * SC, np.array([.62, .86, .66]) * SC
lo = np.minimum(lo, GLO - V3(0, DY, 0)); hi = np.maximum(hi, GHI - V3(0, DY, 0)); lo[1] = -.033
BOUNDS = (tuple(lo), tuple(hi))
# ── face ──
EYE, EYE_R, IRIS = (M.EYE[0] * SC[0], M.EYE[1]), M.EYE_R, (30, 48, 74)
SMILE_W = M.SMILE_W * SC[0] * (1.35 if FORM == 'thar' else 1.15 if FORM == 'nami' else 1.)
SMILE = lambda x: M.SMILE(x / SC[0] * (M.SMILE_W * SC[0] / SMILE_W))
SMILE_COL = (23, 58, 66)
# ── colour: hers, by name ──
PAL = dict(M.PAL, mouth='#b8343a', tongue='#e87878', band='#e6fff8')
if FORM == 'nami': PAL.update(belly='#c4dc9c', lo='#2f8790', hi='#62c4bc')
if FORM == 'vex': PAL.update(lo='#3a9aa6', hi='#86e2dc', belly='#c6f4ee', fin='#a4ece4', gill='#56bcc0')
if FORM == 'thar': PAL.update(lo='#257884', hi='#58bab6')
ORDER = M.ORDER + ('band', 'tongue')
def classes(V):
    Q = inv(V); out = list(M.classes(Q)); I = ORDER.index; x, y, z = V.T; A = np.abs(x)
    if FORM == 'nami':                                                          # her belly: the big pale curve under her
        out[I('belly')] = np.maximum(out[I('belly')], np.where(ell(V, BELLY[0], BELLY[1]) < .012, .24 - y, -1.))
        out[I('fin')] = np.where(sails(V) < .006, 1., out[I('fin')])
    gd, gt = gill_t(V); g = gd < .007
    out[I('gill')] = np.where(g, 1., -1.); out[I('gtip')] = np.where(g, gt - .55 + .05 * np.sin(z * 90), -1.); out[I('groot')] = np.where(g, .09 - gt, -1.)
    out.append(np.full(len(V), -1.)); out.append(np.full(len(V), -1.))
    if FORM == 'vex':                                                           # pale rib bands across her belly + flanks
        out[I('band')] = np.where((out[I('belly')] > 0) | ((y < .25) & (z > -.30) & (z < .22)), .22 - np.abs(np.sin((z + .02) * 46)), -1.) * (z > -.32) * (z < .20) - (z <= -.32) - (z >= .20)
    if FORM == 'thar':                                                          # the open roaring mouth: dark red under the smile line, a tongue
        sm = SMILE(x) - DY; dep = .072 * np.clip(1 - (x / SMILE_W) ** 2, 0, 1)
        m = (z > .50) & (A < SMILE_W * .95) & (y < sm - .002) & (y > sm - .010 - dep)
        out[I('mouth')] = np.where(m, 1., -1.); out[I('tongue')] = np.where(m & (y < sm - .010 - dep * .45) & (A < SMILE_W * .55), 1., -1.)
    return out
# ── her motif: the aura part (unlit, energy in game) ──
lin = lambda c: np.round(255 * (np.array(c) / 255.) ** 2.2)
SPRAY, POOL, LIGHT, RAIN = (196, 246, 255), (170, 236, 246), (210, 255, 250), (180, 236, 255)
AURA_Q = dict(thar='halo', nami='halo', vex='head', leth='head')[FORM]
def tube(pts, r0, r1, col, sides=5, floor=True):
    pts = [np.asarray(p, float) for p in pts]; n = len(pts); P, F = [], []
    for i, p in enumerate(pts):
        t = nz(pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]); u = nz(np.cross(t, V3(0, 1, 0) if abs(t[1]) < .9 else V3(1, 0, 0))); w = np.cross(t, u); r = r0 + (r1 - r0) * i / (n - 1)
        for j in range(sides): a = 2 * np.pi * j / sides; P.append(p + r * (np.cos(a) * u + np.sin(a) * w))
    for i in range(n - 1):
        for j in range(sides):
            a, b, c, d = i * sides + j, i * sides + (j + 1) % sides, (i + 1) * sides + j, (i + 1) * sides + (j + 1) % sides; F += [(a, c, b), (b, c, d)]
    P = np.array(P)
    if floor: P[:, 1] = np.maximum(P[:, 1], .004)
    return P, np.array(F), col
def ring(c, R_, r, col, n=56):
    t = np.linspace(0, 2 * np.pi, n + 1); return tube([V3(c[0] + R_ * np.cos(a), c[1], c[2] + R_ * np.sin(a)) for a in t], r, r, col, 4)
def arc(p0, out, h, ln, col, r=.009):
    """a splash: up out of the ground, over, curling down"""
    t = np.linspace(0, 1, 9); return tube([p0 + out * ln * s + V3(0, h * np.sin(np.pi * s * .85), 0) for s in t], r, r * .35, col)
def aura_parts():
    out = []
    paws = [V3(sx * L[k][2][0], 0, L[k][2][2]) for k in ('f', 'h') for sx in (1, -1)]
    if FORM == 'thar':                      # water surging round her feet
        for i, p in enumerate(paws):
            for j, a in enumerate(np.radians([-50, -10, 30, 70])):
                sx = np.sign(p[0]); d = nz(V3(sx * np.cos(a), 0, np.sin(a) * (1 if p[2] > 0 else -1)))
                out.append(arc(p + d * .03 + V3(0, .004, 0), d, .10 + .05 * ((i + j) % 3), .14 + .03 * (j % 2), SPRAY))
        for R_ in (.50, .66): out.append(ring(V3(0, .006, -.05), R_, .008, SPRAY))
    elif FORM == 'nami':                    # still water round her: wide ripple rings on the ground
        for R_ in (.52, .68, .84): out.append(ring(V3(0, .006, -.06), R_, .008, POOL))
    elif FORM == 'vex':                     # light streaming back off each frill
        for r, d, ln in GILLS:
            for sx in (1, -1):
                tip = (V3(*r) + V3(*d) * ln) * V3(sx, 1, 1) - V3(0, DY, 0); s = np.linspace(0, 1, 8)
                out.append(tube([tip + V3(sx * .04 * q, .03 * np.sin(q * 5), -.32 * q) for q in s], .011, .003, LIGHT, floor=False))
    elif FORM == 'leth':                    # long gill ribbons streaming down like rain
        for r, d, ln in GILLS:
            for sx in (1, -1):
                for k, f in enumerate((.45, .75, 1.0)):
                    p0 = (V3(*r) + V3(*d) * ln * f) * V3(sx, 1, 1) - V3(0, DY, 0); drop = max(.06, p0[1] - .24); s = np.linspace(0, 1, 9)
                    out.append(tube([p0 + V3(sx * .02 * q, -drop * q, -.10 * q - .05 * q * q + .012 * np.sin(q * 6 + k)) for q in s], .008, .003, RAIN, floor=False))
    return out
_glb = S.glb
def glb_with_aura(path, parts):
    aV, aF, aC = [], [], []; o = 0
    for v, f, col in aura_parts(): aV.append(v); aF.append(f + o); o += len(v); aC.append(np.tile((*lin(col), 255), (len(v), 1)))
    aV, aF, aC = np.vstack(aV), np.vstack(aF), np.vstack(aC).astype(np.uint8)
    parts = dict(parts, aura=(aV, aF, aC, S.normals(aV, aF))); print('aura tris', len(aF), 'y', aV[:, 1].min().round(3), aV[:, 1].max().round(3)); return _glb(path, parts)
S.glb = glb_with_aura
if __name__ == '__main__': LC.run(sys.modules[__name__], NAME)
