"""M267 s2b: LUMORAYA (Virtuoso) + LUMORVEX (Ace), Luminore's awakened forms, built FRESH as TAILED BIPEDS to the LOCKED art
(athernyx assets/stage3/030-lumoraya.png + 031-lumorvex.png; read for shape + colour, never copied here). The s1 reshape of the egg was
rejected (tube legs, no feet, tiny heads), so: signed-distance parts -> march -> one closed decimated body, in the Manalotl line's machinery
(m202 lotl_common.py), the same route world-M267s2a took for Orebrak + Lumorun (s2a/tools/sculpt_dinoq.py).
  Lumoraya: upright dancer, a pear body with a big amber glow on the belly (a crack of light down it), chunky legs on big flat
            three-toed feet, a big round head (amber eyes, a short tan beak), a huge ribbed amber FAN FRILL behind the head, moss on
            the crown + a moss collar, a long curling tail; + (Alex) a ribbed amber BACK SAIL down her back. Arms rest out + down (the
            rig's idle lifts them into the dancer's pose of the art).
  Lumorvex: a slim runner leaning forward, long legs on round feet, a big head on a short neck with a long straight tan bill, a
            swept gold blade crest + a front spike, gold ear vanes, a moss ruff, gold VANES on the arms, a tail ending in a gold fin.
Both keep the line: earth palette, gold / amber as the element, the amber belly glow (+ the 'aura' crack). Landmarks L are the
tailed-biped rig's joints (rig_dinob.py reads them).
    DINO_FORM=lumoraya|lumorvex python sculpt_dinob.py <out.glb> [tris]      (DINO_STEP=.011 = a quick look)"""
import sys, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../../../m202-manalotl-line-2026-11-26/tools'))
import lotl_common as LC
from lotl_common import V3, su, ell, cone, mir, box, polyline, project
S = LC.S
FORM = os.environ.get('DINO_FORM', 'lumoraya'); RAY = FORM == 'lumoraya'
DY = 0.
def nz(v): v = np.asarray(v, float); return v / np.linalg.norm(v)

# ── landmarks (glb units; +z forward, y up, +x her left, ground y = 0); arm / leg = her LEFT side ───────────────────────────────
if RAY:
    L = dict(pelvis=(0, .46, -.03), spine=(0, .62, -.03), chest=(0, .78, -.02), neck=(0, .90, .0), head=(0, 1.00, .03),
             ear=(.10, 1.10, -.02),
             arm=[(.17, .83, -.01), (.30, .68, .03), (.38, .54, .07), (.42, .46, .10)],
             leg=[(.12, .44, -.02), (.15, .26, .06), (.15, .085, -.03), (.15, .035, .09)],
             tail=[(0, .38, -.17), (0, .30, -.35), (0, .27, -.54), (0, .33, -.70), (0, .47, -.77)], tailr=[.10, .075, .055, .042, .032])
    HEAD_C, HEAD_R = (0, 1.02, .04), (.185, .165, .16)
else:
    L = dict(pelvis=(0, .50, -.05), spine=(0, .63, -.02), chest=(0, .76, .02), neck=(0, .86, .07), neck2=(0, .93, .11), head=(0, 1.00, .15),
             ear=(.10, 1.07, .08),
             arm=[(.15, .80, .03), (.25, .66, .02), (.30, .54, .08), (.32, .47, .12)],
             leg=[(.11, .48, -.05), (.13, .29, .07), (.13, .095, -.05), (.13, .035, .08)],
             tail=[(0, .46, -.17), (0, .40, -.35), (0, .38, -.53), (0, .44, -.68), (0, .55, -.78)], tailr=[.085, .062, .045, .034, .026])
    HEAD_C, HEAD_R = (0, 1.03, .15), (.15, .145, .15)
BOUNDS = ((-.50, -.033, -.92), (.50, 1.50, .62)) if RAY else ((-.50, -.033, -.92), (.50, 1.40, .66))

# ── body ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────
def trunk(P):
    if RAY:
        b = ell(P, (0, .58, .0), (.215, .25, .195))                                        # the pear: a round low belly
        b = su(b, ell(P, (0, .79, -.02), (.165, .14, .14)), .10)                            # narrower chest + shoulders
        b = su(b, ell(P, (0, .46, -.06), (.19, .14, .17)), .08)                             # hips
        return su(b, cone(P, V3(0, .84, -.01), V3(0, .94, .02), .11, .10), .06)            # short neck
    R = np.array([[1, 0, 0], [0, np.cos(.30), -np.sin(.30)], [0, np.sin(.30), np.cos(.30)]])   # the runner's egg body, leaning forward
    b = ell(P, (0, .65, .0), (.165, .225, .165), R)
    b = su(b, ell(P, (0, .50, -.06), (.15, .12, .14)), .08)
    for a, c, ra, rb in ((L['chest'], L['neck'], .10, .085), (L['neck'], L['neck2'], .085, .08), (L['neck2'], L['head'], .08, .09)):
        b = su(b, cone(P, V3(*a), V3(*c), ra, rb), .05)
    return b
def head(P):
    M = mir(P)
    h = ell(P, HEAD_C, HEAD_R)
    if RAY:
        h = su(h, ell(M, (.075, .965, .10), (.075, .07, .07)), .05)                         # round cheeks
        q = P - V3(0, .965, .15)                                                             # the short tan beak: blunt, a little hooked
        beak = su(ell(q, (0, .012, .05), (.062, .036, .065)), ell(q, (0, -.03, .035), (.05, .026, .05)), .02)
        return su(h, beak, .03)
    h = su(h, ell(P, (0, .975, .22), (.085, .07, .08)), .05)                                # the snout base
    a = V3(0, .975, .25); u = nz((0, -.10, 1.)); q = P - a; t = q @ u                       # the long straight bill, tapering to a point
    lat = q - t[..., None] * u; tt = np.clip(t / .27, 0, 1); r = .055 * (1 - tt) + .006
    bill = np.maximum(np.sqrt((lat[..., 0] / 1.15) ** 2 + (lat[..., 1] / .8) ** 2) - r, np.maximum(-t, t - .27))
    return su(h, bill, .03)
def legs(P):
    M = mir(P); g = [V3(*x) for x in L['leg']]; d = np.full(P.shape[:-1], 9.)
    th = (.115, .085, .062) if RAY else (.085, .062, .048)
    d = su(cone(M, g[0], g[1], th[0], th[1]), cone(M, g[1], g[2], th[1], th[2]), .04)    # thigh + shin, the knee forward
    d = su(d, ell(M, g[0] + V3(.0, -.04, .0), (th[0] * 1.05, th[0] * 1.6, th[0] * 1.2)), .05)   # the heavy thigh
    fc = (g[2] + g[3]) * .5 + V3(0, -.02, .01)                                               # the flat foot from heel to ball
    d = su(d, ell(M, fc, (.075, .042, .12) if RAY else (.06, .036, .095)), .04)
    toes = np.radians([-30, 0, 30]) if RAY else np.radians([-25, 0, 25])
    for ang in toes:                                                                         # three big toes, claw-tipped
        u = nz((np.sin(ang), 0, np.cos(ang))); t0 = g[3] + V3(0, -.005, -.01)
        d = su(d, cone(M, t0, t0 + u * (.11 if RAY else .085) + V3(0, -.012, 0), .036 if RAY else .028, .026 if RAY else .02), .02)
    return d
def toes_tip(V):
    M = mir(V); g3 = V3(*L['leg'][3]); best = np.full(len(V), 9.)
    for ang in (np.radians([-30, 0, 30]) if RAY else np.radians([-25, 0, 25])):
        u = nz((np.sin(ang), 0, np.cos(ang))); best = np.minimum(best, np.linalg.norm(M - (g3 + u * ((.11 if RAY else .085) + .03) + V3(0, -.012, 0)), axis=-1))
    return best
def arms(P):
    M = mir(P); a = [V3(*x) for x in L['arm']]
    th = (.075, .058, .05) if RAY else (.058, .046, .04)
    d = su(cone(M, a[0], a[1], th[0], th[1]), cone(M, a[1], a[2], th[1], th[2]), .03)
    hand = ell(M, a[2] + (a[3] - a[2]) * .4, (.05, .055, .045) if RAY else (.042, .046, .04))
    for k, off in enumerate((-.03, -.01, .01, .03)):                                         # four short fingers (the art's open hand)
        b0 = a[2] + (a[3] - a[2]) * .6 + V3(0, 0, off); d2 = cone(M, b0, b0 + nz(a[3] - a[2]) * (.06 if RAY else .045) + V3(.01, 0, off * .6), .018, .014)
        hand = su(hand, d2, .012)
    return su(d, hand, .025)
def tail(P):
    pts = list(zip(L['tail'], L['tailr'])); d = np.full(P.shape[:-1], 9.)
    for (a, ra), (b, rb) in zip(pts[:-1], pts[1:]): d = np.minimum(d, cone(P, V3(*a), V3(*b), ra, rb))
    return d
def core(P): return su(su(su(trunk(P), head(P), .05), tail(P), .07), np.minimum(box(legs, P, V3(-.4, -.05, -.25), V3(.4, .62, .36)), box(arms, P, V3(-.55, .35, -.2), V3(.55, .95, .3))), .04)

# ── the element: Lumoraya's FAN FRILL + BACK SAIL, Lumorvex's crest, ear vanes, arm vanes + tail fin (all gold / amber) ──────────
def leaf(P, a, b, w, th, n, shape=.7):
    """a thin pointed blade from a to b, widest near its base, in the plane with normal n"""
    a, b = V3(*a), V3(*b); L_ = np.linalg.norm(b - a); u = (b - a) / L_; n = nz(np.asarray(n) - (np.asarray(n) @ u) * u); s = np.cross(n, u)
    q = P - a; t = q @ u; tt = np.clip(t / L_, 0, 1); wid = w * np.sin(np.pi * np.clip(tt, 0, 1) ** shape) + .004
    return np.maximum.reduce([np.abs(q @ n) - (th * (1 - .5 * tt) + .002), np.abs(q @ s) - wid, -t, t - L_])
def frill(P):
    """the big ribbed fan behind the head: a scalloped half-disc of radial ribs, tilted back a little"""
    c = V3(0, 1.02, -.07); n = nz((0, .22, 1.)); up = nz(np.cross(np.cross(n, (0, 1, 0)), n)); xh = V3(1, 0, 0)
    q = P - c; u = q @ xh; v = q @ up; w = q @ n; r = np.sqrt(u * u + v * v); ang = np.arctan2(u, v)
    NR = 11; rib = np.cos(ang * NR / 2 * 2) ** 2                                             # 11 ribs over the fan
    R = .40 * (1 - .07 * np.abs(np.sin(ang * NR / 2 * 2 + np.pi / 2))) * (1 - .10 * (np.abs(ang) / 1.95) ** 2)
    th = .012 + .012 * rib ** 6 * np.clip(1 - r / .45, .3, 1)
    bend = .06 * (r / .40) ** 2                                                              # the fan cups forward at its rim
    return np.maximum.reduce([np.abs(w - bend) - th, r - R, (np.abs(ang) - 1.95) * np.maximum(r, .05), .09 - r])
def sail(P):
    """(Alex: ADD the back sail) a ribbed amber membrane down her back, from the shoulders to the root of the tail"""
    q = P - V3(0, .62, -.16); y, z = q[..., 1], q[..., 2]
    shape = np.sqrt((y / .27) ** 2 + ((z + .02) / .17) ** 2) - 1                              # an oval in the y-z plane, mostly inside the body
    ang = np.arctan2(y, -z); rib = np.cos(ang * 4.5) ** 2; edge = .02 * np.abs(np.sin(ang * 4.5))
    th = .010 + .009 * rib ** 6
    return np.maximum.reduce([np.abs(P[..., 0]) - th, shape * .17 + edge, z + .02])
def crest(P):
    M = mir(P)
    if RAY: return frill(P)
    d = leaf(P, (0, 1.13, .16), (0, 1.36, -.24), .12, .018, (1, 0, 0), .5)                  # the swept blade crest
    d = np.minimum(d, leaf(P, (0, 1.14, .21), (0, 1.27, .21), .042, .014, (1, 0, 0), .5))    # the small front spike
    d = np.minimum(d, leaf(M, (.11, 1.08, .09), (.27, 1.17, -.06), .06, .013, nz((.25, .9, .1)), .5))   # ear vanes, out + back
    return d
def vanes(P):
    M = mir(P)
    if RAY: return sail(P)
    a = [V3(*x) for x in L['arm']]
    d = leaf(M, a[0] + (a[1] - a[0]) * .55 + V3(.03, .0, -.03), a[0] + V3(.16, .14, -.26), .075, .014, (.2, .6, -.3), .5)   # arm vane off the upper arm, back + up
    T = V3(*L['tail'][-1])
    d = np.minimum(d, leaf(P, T + V3(0, -.02, .03), T + V3(0, .17, -.10), .06, .012, (1, 0, 0), .55))   # the tail fin: two blades
    d = np.minimum(d, leaf(P, T + V3(0, -.02, .02), T + V3(0, .03, -.17), .045, .012, (1, 0, 0), .55))
    return d
def element(P): return np.minimum(box(crest, P, V3(-.5, .9, -.5), V3(.5, 1.5, .3)), box(vanes, P, V3(-.5, .2, -.95), V3(.5, 1.05, .2)))
def body(P): return core(P)
def field(P): return su(core(P), element(P), .012)
def gills(P): return crest(P)
GILLS = []

# ── colour ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────
PAL = dict(lo='#4a2412', hi='#7a4424', belly='#a8622c', glow='#ffa834', glowhot='#ffe08a', moss='#6d8a2e', mossd='#4f6a22', gold='#d0a03c',
           goldhi='#efc762', inner='#e8906a', muzzle='#d6a456', claw='#3e2210', blush='#c0603e')
def _noise(V): x, y, z = V.T; return np.sin(x * 23 + 1.3) * np.sin(z * 19 + .7) + .6 * np.sin(x * 41 - z * 37 + y * 13)
def _n(V):
    ep = .004; N = np.stack([field(V + np.eye(3)[i] * ep) - field(V - np.eye(3)[i] * ep) for i in range(3)], -1); return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
def classes(V):
    x, y, z = V.T; A = np.abs(x); N = _n(V); nn = _noise(V); out = []; el = element(V)
    bc = (0, .58, .17) if RAY else (0, .62, .13)
    g = 1 - np.sqrt((A / (.15 if RAY else .11)) ** 2 + ((y - bc[1]) / (.19 if RAY else .15)) ** 2) - (N[:, 2] < .25) * 2
    out.append(np.where(el > .01, g + .22, -1.))                                              # warm belly round the glow
    out.append(np.where(el > .01, g + .08, -1.))                                              # the amber glow
    out.append(np.where(el > .01, g - .55, -1.))                                              # its hot heart
    crown = (y > (1.10 if RAY else 1.06)) & (N[:, 1] > .2) & (z < (.12 if RAY else .14)) & (z > -.08)
    collar = (y > (.84 if RAY else .88)) & (y < (.93 if RAY else 1.0)) & (z < .08) & (z > -.14) & (A < .16)
    spots = (A > .10) & (y > .45) & (y < .70) & (np.abs(N[:, 0]) > .7) & (nn > .9)
    mo = crown | collar | spots
    out.append(np.where(mo & (el > .01), nn * .6 + .5, -1.)); out.append(np.where(mo & (el > .01), nn - .4, -1.))
    out.append(.006 - el)                                                                     # gold / amber element parts
    out.append(np.where(el < .006, np.sin(x * 11 + y * 13 + z * 5) * .5 + (N[:, 1] > .3) * .7 - .4, -1.))   # their lit facets
    if not RAY:                                                                               # the salmon inside of the ear vanes
        M = mir(V); ev = leaf(M, (.12, 1.085, .085), (.24, 1.15, -.03), .028, .02, nz((.25, .9, .1)), .5)
        out.append(np.where((ev < .004) & (N[:, 1] > 0), 1., -1.))
    else: out.append(np.full(len(V), -1.))
    if RAY: mz = (z > .165) & (y < .995) & (y > .915) & (A < .07)                                   # the tan beak
    else:   mz = (z > .25) & (y < 1.03) & (y > .90)                                             # the tan bill
    out.append(np.where(mz & (el > .006), 1., -1.))
    out.append(.022 - toes_tip(V))
    out.append(.03 - np.sqrt(((A - (.115 if RAY else .085)) * .9) ** 2 + ((y - (.955 if RAY else .975)) * 1.5) ** 2 + ((z - (.10 if RAY else .16)) * .7) ** 2))   # blush
    return out
ORDER = ('belly', 'glow', 'glowhot', 'moss', 'mossd', 'gold', 'goldhi', 'inner', 'muzzle', 'claw', 'blush')

# ── face (Alex: FIX the face on Lumoraya: big clean amber eyes high on the head, a small closed beak, a soft smile) ─────────────
if RAY:
    EYE, EYE_R, IRIS, SHINE = (.074, 1.055), .043, (236, 162, 40), (255, 248, 226)
    SMILE_W, SMILE, SMILE_COL = .035, (lambda x: .935 + 4 * x * x), (60, 26, 10)
else:
    EYE, EYE_R, IRIS, SHINE = (.08, 1.055), .038, (30, 18, 10), (255, 250, 236)
    SMILE_W, SMILE, SMILE_COL = .0001, (lambda x: 1.0), (70, 36, 14)                            # one dot: the nostril on the bill

# ── the aura: the glow as ENERGY, a crack of light down the belly (the art's), skinned with the body under it ────────────────
def aura_mesh():
    import trimesh, fast_simplification as fs
    from marching import surface
    pts = []
    for t in np.linspace(0, 1, 8):
        q = (.025 * np.sin(t * 7) - .01, (.75 - .30 * t) if RAY else (.74 - .24 * t)); pts.append(project(lambda Q: core(Q), (q[0], q[1], .95), 2, 160))
    def crack(P):
        d = np.full(P.shape[:-1], 9.)
        for a, b in zip(pts[:-1], pts[1:]):
            na, nb = LC.grad(core, a), LC.grad(core, b); d = np.minimum(d, cone(P, a + na * .004, b + nb * .004, .012, .010))
        return d
    Vr, Fr = surface(crack, V3(-.2, .3, -.1), V3(.2, .9, .5), .005); Vr, Fr = fs.simplify(np.asarray(Vr, np.float32), np.asarray(Fr, np.int32), target_count=min(1600, len(Fr) - 2))
    m = trimesh.Trimesh(Vr, Fr, process=True); V, F = np.array(m.vertices), np.array(m.faces)
    C = np.tile([255, 236, 170, 255], (len(V), 1)); C[:, :3] = np.round(255 * (C[:, :3] / 255.) ** 2.2); print('aura tris', len(F))
    return V, F, C.astype(np.uint8), S.normals(V, F)

if __name__ == '__main__':
    import marching; _surf = marching.surface
    marching.surface = lambda f, lo, hi, step: _surf(f, lo, hi, float(os.environ.get('DINO_STEP', step)))
    _glb = S.glb
    def glb(path, parts):
        parts = dict(parts); V, F, C, N = parts['body']; C = C.copy(); C[:, :3] = np.round(255 * (C[:, :3] / 255.) ** 2.2)   # glTF vertex colours are LINEAR
        parts['body'] = (V, F, C, N); parts['aura'] = aura_mesh(); return _glb(path, parts)
    S.glb = glb
    LC.run(sys.modules[__name__], FORM)
