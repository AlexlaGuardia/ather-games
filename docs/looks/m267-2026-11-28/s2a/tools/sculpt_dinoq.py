"""M267 s2a: OREBRAK (Champion) + LUMORUN (Enigma), Luminore's awakened forms, built FRESH (not reshaped from the egg: the s1
reshape gave tube legs, no feet, tiny heads) to the LOCKED art athernyx assets/stage3/029-orebrak.png + 032-lumorun.png:
  both: a heavy brown quadruped barrel, thick thighs, column legs on big round feet with four clawed toes, ONE row of faceted gold
        plates down the back rising out of a moss mantle, a warm amber glow under the belly, an amber crack glowing on the chest.
  Orebrak: a big bull head (blunt tan muzzle, small tusks, heavy angry brow, amber eyes), two brown horns + a gold spike crest,
           a short thick neck, a long tail that hooks up to an amber flame tuft.
  Lumorun: a swan neck that rises and hangs the head low, eyes SHUT, a long tan duck bill, a gold spike mane down the top of the
           neck + a gold cone on her crown, moss on head and shoulders, a short curled tail.
Built in the Manalotl line's machinery (m202-manalotl-line tools/lotl_common.py: SDF -> march -> closed decimation -> colour
classes) so the M132 quadruped rig (rig_lotl.py, here rig_dinoq.py) rigs it from L / GILLS. The 'aura' part = the glow as energy
(chest crack; Orebrak's tail flame), rigid on the body under it.
    python sculpt_orebrak.py <out.glb> [tris]     /     python sculpt_lumorun.py <out.glb> [tris]"""
import sys, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../../../m202-manalotl-line-2026-11-26/tools'))
import lotl_common as LC
from lotl_common import V3, su, ell, cone, mir, box, polyline, seg_t, project
S = LC.S
FORM = os.environ.get('DINO_FORM', 'orebrak'); ORE = FORM == 'orebrak'
DY = 0.

# ── landmarks (glb units; +z = forward, y up, ground y = 0) ─────────────────────────────────────────────────────────────
if ORE:
    L = dict(head=(0, .69, .60), chest=(0, .50, .22), pelvis=(0, .52, -.34),
             f=[(.20, .47, .24), (.225, .26, .27), (.235, .085, .285)],
             h=[(.20, .50, -.36), (.23, .27, -.31), (.235, .085, -.355)],
             tail=[(0, .50, -.56), (0, .38, -.74), (0, .30, -.88), (0, .34, -.99), (0, .46, -1.02)], tailr=[.13, .095, .066, .045, .032])
    NECK = [(0, .56, .30), (0, .64, .45)]; NECKR = [.22, .20]
else:
    L = dict(head=(0, .95, .58), chest=(0, .50, .22), pelvis=(0, .50, -.36),
             f=[(.20, .46, .24), (.27, .25, .32), (.29, .085, .36)],
             h=[(.20, .48, -.38), (.24, .26, -.33), (.25, .085, -.375)],
             tail=[(0, .46, -.58), (0, .34, -.73), (0, .27, -.86), (0, .32, -.96), (0, .41, -.94)], tailr=[.12, .085, .058, .040, .028])
    NECK = [(0, .55, .27), (0, .84, .25), (0, 1.10, .23), (0, 1.26, .30), (0, 1.29, .42), (0, 1.20, .52), (0, 1.03, .57)]; NECKR = [.16, .105, .085, .08, .08, .08, .085]
SITA = .18
FOOT = dict(r=(.10, .05, .115), toe=.055)
BOUNDS = ((-.50, -.033, -1.12), (.50, 1.16 if ORE else 1.45, .92))

# ── body ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
def trunk(P):
    b = ell(P, (0, .50, -.06), (.30, .27, .46) if ORE else (.27, .25, .46))            # the barrel
    b = su(b, ell(P, (0, .47, .20), (.29, .29, .26) if ORE else (.26, .26, .24)), .10)  # deep chest
    b = su(b, ell(P, (0, .52, -.33), (.27, .25, .24) if ORE else (.25, .24, .23)), .10) # rump
    return su(b, ell(P, (0, .36, -.04), (.24, .14, .34)), .10)                          # the belly hangs
def neck(P):
    d = np.full(P.shape[:-1], 9.)
    for i in range(len(NECK) - 1): d = np.minimum(d, cone(P, V3(*NECK[i]), V3(*NECK[i + 1]), NECKR[i], NECKR[i + 1]))
    return d
def head(P):
    M = mir(P)
    if ORE:
        h = ell(P, (0, .69, .56), (.20, .19, .19))                                     # the big skull
        h = su(h, ell(P, (0, .595, .72), (.155, .12, .12)), .05)                         # the blunt muzzle
        h = su(h, ell(P, (0, .54, .66), (.14, .07, .11)), .04)                           # heavy jaw
        h = su(h, ell(M, (.085, .765, .675), (.085, .04, .055)), .03)                    # the angry brow, low over the eyes
        for k in (0, 1):                                                                 # a cheek ruff of short points
            h = su(h, cone(M, V3(.15, .60 + k * .07, .50), V3(.215, .58 + k * .09, .44), .035, .006), .015)
        h = su(h, cone(M, V3(.115, .545, .78), V3(.13, .62, .80), .026, .007), .006)    # small tusks up at the mouth corners
        return h
    h = ell(P, (0, .95, .58), (.115, .115, .13))                                         # small domed head, hung low
    h = su(h, ell(P, (0, .905, .63), (.085, .075, .09)), .04)
    q = P - V3(0, .885, .65); a = q @ nz((0, -.62, .78)); t = np.clip(a / .25, 0, 1)    # the long tan bill, pointing down + forward
    w = .07 * (1 - .15 * t); th = .03 * (1 - .4 * t); lat = q - a[..., None] * nz((0, -.62, .78))
    bill = np.maximum.reduce([np.abs(lat[..., 0]) - w, np.abs(lat @ nz((0, .78, .62))) - th, -a, a - .25])
    return su(h, bill - .008, .03)
def nz(v): v = np.asarray(v, float); return v / np.linalg.norm(v)
def horns(P):
    M = mir(P)
    if ORE:
        pts = [(.11, .82, .53), (.17, .92, .52), (.175, 1.01, .57), (.14, 1.08, .63)]
        return polyline(M, pts, .052, .010)
    return cone(P, V3(0, 1.03, .55), V3(0, 1.17, .58), .05, .004)                      # her crown cone
def legs(P):
    M = mir(P); d = np.full(P.shape[:-1], 9.)
    for c, thick in ((L['f'], (.13, .11, .10) if ORE else (.115, .095, .09)), (L['h'], (.12, .105, .10) if ORE else (.11, .095, .09))):
        a, b, p = [V3(*x) for x in c]
        d = np.minimum(d, su(cone(M, a, b, thick[0], thick[1]), cone(M, b, p, thick[1], thick[2]), .04))
        fc = p + V3(0, -.04, .025); d = su(d, ell(M, fc, FOOT['r']), .05)              # the big round foot
        for k, ang in enumerate(np.radians([-38, -12, 14, 40])):                       # four toes, each with a claw
            u = nz((np.sin(ang), 0, np.cos(ang))); t0 = fc + u * .07 + V3(0, -.012, 0); d = su(d, cone(M, t0, t0 + u * .05 + V3(0, -.012, 0), .034, .028), .02)
    thigh = ell(M, (.19, .46, -.32), (.13, .19, .18) if ORE else (.11, .17, .16))     # the heavy haunch
    shoulder = ell(M, (.19, .45, .23), (.12, .17, .15) if ORE else (.10, .15, .13))
    return su(d, su(thigh, shoulder, .02), .05)
def toes_tip(V):
    """claw marks (colour): the front tip of each toe"""
    M = mir(V); best = np.full(len(V), 9.)
    for c in (L['f'], L['h']):
        fc = V3(*c[2]) + V3(0, -.04, .025)
        for ang in np.radians([-38, -12, 14, 40]):
            u = nz((np.sin(ang), 0, np.cos(ang))); best = np.minimum(best, np.linalg.norm(M - (fc + u * .135 + V3(0, -.03, 0)), axis=-1))
    return best
def tail(P):
    pts = list(zip(L['tail'], L['tailr'])); d = np.full(P.shape[:-1], 9.)
    for (a, ra), (b, rb) in zip(pts[:-1], pts[1:]): d = np.minimum(d, cone(P, V3(*a), V3(*b), ra, rb))
    return d
def core(P): return su(su(su(trunk(P), neck(P), .08), head(P), .06), tail(P), .07)

# ── the plates: one row of faceted gold pyramids (diamond section) down the back, out of the moss ─────────────────────────
def _back_y(z): return float(project(lambda Q: core(Q), (0, 1.6, z), axis=1, it=160)[1])   # the body + tail under the plate (trunk alone ran out past the rump)
if ORE: PL = [(.26, .17, .10), (.10, .32, .165), (-.08, .37, .175), (-.26, .32, .165), (-.43, .23, .13), (-.57, .13, .085)]
else:   PL = [(.10, .18, .11), (-.06, .30, .155), (-.23, .33, .165), (-.40, .26, .14), (-.55, .17, .10), (-.67, .09, .06)]
PLATES = [(V3(0, _back_y(z) - .03, z), h, bl) for z, h, bl in PL]
def plate1(P, c, h, bl, bt=None):
    bt = bt or bl * .80; q = P - c; t = np.clip(q[..., 1] / h, 0, 1)
    lean = q[..., 2] + .18 * q[..., 1] * (c[2] < -.1)                                    # the rear plates lean back a touch
    return np.maximum((np.abs(q[..., 0]) / bt + np.abs(lean) / bl - (1 - t)) * bt * .7, np.maximum(-q[..., 1] - .02, q[..., 1] - h))
def plates(P):
    d = np.full(P.shape[:-1], 9.)
    for c, h, bl in PLATES: d = np.minimum(d, plate1(P, c, h, bl))
    if ORE:                                                                              # the gold spike crest behind the horns
        M = mir(P)
        for x, y, z, hh in ((.0, .85, .47, .08), (.07, .84, .46, .065), (.13, .80, .44, .055), (.18, .75, .43, .045)):
            d = np.minimum(d, cone(M, V3(x, y - .02, z), V3(x * 1.2, y + hh, z - .05), .028, .003))
    else:                                                                                # her gold mane: spikes down the top of the neck
        O = V3(0, 1.10, .40)                                                             # the loop's centre: spikes point out from it
        for k in range(13):
            t = 1.2 + k * .36; i = int(t); f = t - i; c = V3(*NECK[i]) * (1 - f) + V3(*NECK[i + 1]) * f; r = NECKR[i] * (1 - f) + NECKR[i + 1] * f
            u = nz(c - O); u = nz(u + V3(0, 0, -.35)); p0 = c + u * r * .6; d = np.minimum(d, cone(P, p0, p0 + u * (.11 + .03 * (k % 2)), .03, .003))
    return d
def gills(P): return horns(P)                                                            # the rig's 'ear' bones carry the horns / crown cone
GILLS = [((.11, .82, .53), (.5, .8, .2), .26)] if ORE else [((.05, 1.03, .55), (0, 1, .2), .13)]
def body(P):
    b = su(core(P), np.minimum(box(legs, P, V3(-.48, -.05, -.62), V3(.48, .70, .52)), .3), .05)
    return su(b, plates(P), .012)
def field(P): return su(body(P), horns(P), .02)

# ── colour ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
PAL = dict(lo='#4a2412', hi='#7a4424', belly='#a8622c', glow='#f08a2a', moss='#6d8a2e', mossd='#4f6a22', plate='#b88a2e', platehi='#e2b84c',
           muzzle='#d2a048', horn='#6a3a1e', claw='#3e2210', blush='#b4583a')
def _noise(V): x, y, z = V.T; return np.sin(x * 23 + 1.3) * np.sin(z * 19 + .7) + .6 * np.sin(x * 41 - z * 37 + y * 13)
def _n(V):
    ep = .004; N = np.stack([field(V + np.eye(3)[i] * ep) - field(V - np.eye(3)[i] * ep) for i in range(3)], -1); return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
def classes(V):
    x, y, z = V.T; A = np.abs(x); N = _n(V); nz_ = _noise(V); out = []
    out.append(np.minimum.reduce([.30 - y, z + .50, .35 - z, .5 - np.abs(N[:, 0]) - .2]) + .02 * nz_)                                            # warm underside
    out.append(np.maximum(.06 - np.sqrt((A * .55) ** 2 + ((y - .24) * 1.4) ** 2 + ((z + .05) * .45) ** 2), .05 - np.sqrt(((A - .15) * .9) ** 2 + ((y - .42) * .9) ** 2 + ((z - .36) * 1.2) ** 2)))                       # the amber glow under the belly
    top = (N[:, 1] > .25) & (z < .38) & (z > -.72) & (y > .52)
    if not ORE: top = (top & (z < .16)) | ((N[:, 1] > .55) & (y > 1.02) & (z > .46) & (z < .64)) | ((y > .55) & (y < .80) & (z > .12) & (z < .30) & (N[:, 2] < .2) & (N[:, 1] > .1))
    out.append(np.where(top, nz_ * .6 + .35 + 2.0 * (y - .64 - .06 * (z < -.4)), -1.))                              # the moss mantle over the back
    out.append(np.where(top, nz_ - .55, -1.))                                                                        # darker moss heart
    pd = plates(V); out.append(.008 - pd)                                                                            # gold plates / spikes
    out.append(np.where(pd < .008, np.sin(x * 9 + z * 7 + y * 3) * .6 + (N[:, 0] * np.sign(x + 1e-9) > .2) * .8 - .5, -1.))   # their lit facets
    if ORE: out.append(np.where((z > .64) & (y < .68) & (y > .44) & (np.abs(N[:, 0]) < .8), 1., -1.))  # the tan muzzle
    else:   out.append(np.where((z > .64) & (y < .94) & (y > .6), 1., -1.))       # the tan bill
    out.append(.010 - horns(V) if ORE else np.full(len(V), -1.))                                                      # brown horns
    out.append(.022 - toes_tip(V))                                                                                    # dark claws
    out.append(.035 - np.sqrt(((A - .13) * .9) ** 2 + ((y - (.63 if ORE else .93)) * 1.5) ** 2 + ((z - (.66 if ORE else .63)) * .6) ** 2))   # blush
    return out
ORDER = ('belly', 'glow', 'moss', 'mossd', 'plate', 'platehi', 'muzzle', 'horn', 'claw', 'blush')

# ── face ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
if ORE:
    EYE, EYE_R, IRIS, SHINE = (.115, .725), .033, (232, 160, 40), (255, 246, 220)
    SMILE_W, SMILE, SMILE_COL = .11, (lambda x: .56 - 1.0 * x ** 2), (40, 18, 8)
    def EXTRA_EYES(lens, proj, grad):
        for s in (1, -1):                                                                # the angry brow line, slanting down to the nose
            for x in np.linspace(.06, .175, 13):
                p = proj((s * x, .77 - .30 * (x - .055) + .02, .95)); lens(p + grad(p) * .004, .007, .45, grad(p), (36, 16, 8), 1)
            for t in np.linspace(0, 1, 5):                                               # nostrils
                p = proj((s * .05, .615 + .012 * np.sin(t * 6.28), .95)); lens(p, .006, .45, grad(p), (60, 30, 12), 1)
else:
    EYE, EYE_R, IRIS = (.07, .965), .028, (40, 20, 10)
    SMILE_W, SMILE, SMILE_COL = .04, (lambda x: .855), (90, 50, 20)
    def closed_eyes(M):
        """Lumorun's eyes are SHUT: a dark lash arc each side (no open eye drawn) + the line of her bill"""
        import trimesh
        Vs, Fs, Cs, o = [], [], [], 0
        def lens(c, r, flat, g, col, sub):
            nonlocal o
            b = trimesh.creation.icosphere(subdivisions=sub, radius=r); v = b.vertices; v = v + np.outer(v @ g, g) * (flat - 1)
            Vs.append(v + c); Fs.append(b.faces + o); o += len(v); Cs.append(np.tile((*np.round(255 * (np.array(col) / 255.) ** 2.2), 255), (len(v), 1)))
        for s in (1, -1):
            for t in np.linspace(-1, 1, 15):
                p = LC.project(lambda Q: field(Q * V3(s, 1, 1)), (1.0, .965 - .014 * (1 - t * t), .60 + .036 * t), 0)
                p = p * V3(s, 1, 1); g = LC.grad(field, p); lens(p + g * .003, .0065, .45, g, (30, 14, 6), 1)
            for t in (-.7, 0, .7):                                                       # three lashes
                p = LC.project(lambda Q: field(Q * V3(s, 1, 1)), (1.0, .95, .60 + .03 * t), 0) * V3(s, 1, 1); g = LC.grad(field, p); lens(p + g * .006 + V3(0, -.012, 0), .005, .45, g, (30, 14, 6), 1)
        return np.vstack(Vs), np.vstack(Fs), np.vstack(Cs)

# ── the aura: the glow as ENERGY (a crack of light down the chest; Orebrak's amber flame tuft on her tail) ─────────────────
def aura_mesh():
    import trimesh
    from marching import surface
    pts = []
    for s in (1, -1):                                                                    # a zigzag crack down each side of the chest
        for t in np.linspace(0, 1, 7):
            q = (s * (.16 + .03 * np.sin(t * 9)), .58 - .30 * t, .30); p = LC.project(lambda Q: body(Q), (q[0], q[1], .95), 2, 160); pts.append((s, p))
    def crack(P):
        d = np.full(P.shape[:-1], 9.)
        for s in (1, -1):
            ps = [p for ss, p in pts if ss == s]
            for a, b in zip(ps[:-1], ps[1:]):
                na, nb = LC.grad(body, a), LC.grad(body, b); d = np.minimum(d, cone(P, a + na * .004, b + nb * .004, .016, .014))
        return d
    T = np.array(L['tail'][-1])
    def flame(P):
        d = ell(P, T + (0, .06, -.01), (.06, .085, .06))
        for k, (dx, dz, hh) in enumerate(((0, 0, .17), (.04, .02, .12), (-.04, .01, .12), (0, -.04, .11))):
            d = su(d, cone(P, V3(*(T + (dx * .5, .08, dz))), V3(*(T + (dx, .08 + hh, dz))), .045, .004), .03)
        return d
    fn = (lambda P: np.minimum(crack(P), flame(P))) if ORE else crack
    lo = np.array([-.34, .0, -1.15]); hi = np.array([.34, 1.4, .60])
    import fast_simplification as fs
    Vr, Fr = surface(fn, V3(*lo), V3(*hi), .006); Vr, Fr = fs.simplify(np.asarray(Vr, np.float32), np.asarray(Fr, np.int32), target_count=3600); m = trimesh.Trimesh(Vr, Fr, process=True)
    V, F = np.array(m.vertices), np.array(m.faces); y = V[:, 1]
    hot = np.array([255, 236, 160]); warm = np.array([255, 150, 40]); k = np.clip((y - T[1] - .05) / .2, 0, 1)[:, None] if ORE else np.zeros((len(V), 1))
    col = warm * (1 - k) + hot * k; inflame = (V[:, 2] < -.6)[:, None]
    col = np.where(inflame, col, np.array([255, 200, 90])); C = np.c_[np.round(255 * (col / 255.) ** 2.2), np.full(len(V), 255)].astype(np.uint8)
    print('aura tris', len(F)); return V, F, C, S.normals(V, F)

if __name__ == '__main__':
    import marching; _surf = marching.surface
    marching.surface = lambda f, lo, hi, step: _surf(f, lo, hi, float(os.environ.get('DINO_STEP', step)))   # DINO_STEP=.011: a quick look
    _glb = S.glb
    def glb(path, parts):
        parts = dict(parts); V, F, C, N = parts['body']; C = C.copy(); C[:, :3] = np.round(255 * (C[:, :3] / 255.) ** 2.2)   # glTF vertex colours are LINEAR (the eyes were already)
        parts['body'] = (V, F, C, N); parts['aura'] = aura_mesh(); return _glb(path, parts)
    S.glb = glb
    if not ORE: LC.eyes = closed_eyes
    LC.run(sys.modules[__name__], FORM)
