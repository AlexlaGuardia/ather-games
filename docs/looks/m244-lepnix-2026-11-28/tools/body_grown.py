"""M244 sheet 29 slice 2 (hub 11-29 on the head sheet: "heads a big step; the WINGS read as flat planks / paddles, mostly one wing visible;
the BODIES are still the stubby foal (short legs, barrel trunk), so all four still look alike"). Looked at, never traced: athernyx #121-124.
GROWN BODIES: every form stands on LONG grown legs. Everything above the legs (trunk, neck, head, ears, tail, mane, eyes, aura, wings) is the
sculpt as written, lifted by LIFT[form]; the legs are drawn fresh in the final space (shoulder / hip = the lifted foal joint, a knee + a
fetlock at horse heights, the hoof on the ground where the foal's was). So a part SDF is called through one of two doors:
  upper part (body / head / ears / bill / tail, the colour classes, the eyes) -> its own coords = final - LIFT
  leg part (arms / feet)                                                       -> the final coords
DEPTH keeps a nested call (classes -> body, eyes -> field) from shifting twice: inside an upper call the coords are already upper-space, so
a leg part adds LIFT back. The rig (rig_lepnixaw) reads the same LIFT + LEGS for its joints.
  lepnithar  the heavy war-steed: thick legs, the shortest lift, big hooves (she rears + sits back in her idle, rig)
  maraya     the dancer: long slender legs (rears onto ONE hind hoof in her idle, rig)
  lepnivex   the racer: long legs set wide fore + aft under a longer trunk (a low poised stance in her idle, rig)
  lepnixeth  the tallest: the longest legs, standing tall + still
WINGS (v2): a real feathered PAIR spread across her shoulders and facing forward (the v1 blades lay in a plane that faced sideways, so from
the gallery's three-quarter view one wing was edge-on and the other read as a comb). Each wing = a curved arm (root at the withers ->
elbow -> wrist), 10 primaries fanning off the hand (long, splayed tips), 11 secondaries along the forearm, a row of greater + lesser
coverts over the roots and a thick leading edge; every row a hair in front of the one behind (the layering reads), colours root -> tip.
Per form from the art: Lepnithar + Lepnixeth large and raised, Maraya swept back, Lepnivex low and back."""
import numpy as np
from lep_common import cone, ell, su, V3

LIFT = dict(lepnithar=.105, maraya=.150, lepnivex=.130, lepnixeth=.185)
# final-space leg joints (M = |x|): fore = shoulder, knee, fetlock, hoof; hind = hip, stifle-free hock, fetlock, hoof
def legs(form):
    L = LIFT[form]; zf, zh = dict(lepnivex=(.045, -.045)).get(form, (0, 0))       # the racer's legs set wider fore + aft
    sh = V3(.085, .330 + L, -.020); kn = V3(.082, .030 + (sh[1] - .030) * .44, .012 + zf); fe = V3(.082, .080, .016 + zf); fh = V3(.082, .030, .010 + zf)
    hp = V3(.095, .300 + L, -.300); hk = V3(.090, .030 + (hp[1] - .030) * .40, -.355 + zh); he = V3(.088, .080, -.305 + zh); hh = V3(.088, .030, -.300 + zh)
    return dict(fore=(sh, kn, fe, fh), hind=(hp, hk, he, hh))

ST = dict(depth=0, lift=0.)
def _up(P): return P - np.array([0, ST['lift'], 0]) if ST['depth'] == 0 else P
def _fin(P): return P + np.array([0, ST['lift'], 0]) if ST['depth'] > 0 else P
def upper(f):
    def g(P, *a):
        if ST['depth']: return f(P, *a)
        ST['depth'] += 1
        try: return f(P - np.array([0, ST['lift'], 0]), *a)
        finally: ST['depth'] -= 1
    g._orig = f; return g
def leg_part(f):
    def g(P, *a): return f(_fin(P), *a)
    g._orig = f; return g

def leg_sdf(M, J, r, hoof):
    """one grown leg: upper cone, cannon, a fetlock knob, the hoof; r = (top, knee, fetlock) radii"""
    a, b, c, h = J; d = cone(M, a, b, r[0], r[1]); d = su(d, cone(M, b, c, r[1] * .86, r[2]), .018)
    d = su(d, ell(M, c, (r[2] * 1.18, r[2] * 1.1, r[2] * 1.2)), .01); d = su(d, cone(M, c, h, r[2], r[2] * .95), .01)
    return su(d, ell(M, (h[0], .026, h[2] + .008), hoof), .015)

def install(F, S, form, fore_r, hind_r, hip_r, hoof):
    """after the form's set_body: lift the upper parts, give her grown legs (in the final space), wrap classes / eyes / refine"""
    L = LIFT[form]; ST['lift'] = L; J = legs(form); S.LEGS = J; S.LIFT = L
    fr = fore_r; hr = (hip_r, hind_r[0], hind_r[1])
    S.arms = leg_part(lambda M: leg_sdf(M, J['fore'], fr, hoof))
    S.feet = leg_part(lambda M: leg_sdf(M, J['hind'], hr, hoof))
    for n in ('body', 'head', 'ears', 'bill', 'tail'): setattr(S, n, upper(getattr(S, n)))
    _cls = S.classes
    def classes(V):
        out = upper(_cls)(V); hoofk = 7                                         # PAL[7] = HOOF (sculpt_lepnix): the hooves in the FINAL space
        out[hoofk] = np.where(V[:, 1] < .062, .05, -.05); return out
    S.classes = classes
    _eyes = S.eyes
    def eyes():
        ST['depth'] += 1
        try: parts = _eyes()
        finally: ST['depth'] -= 1
        return [(np.asarray(p[0], float) + [0, L, 0],) + tuple(p[1:]) for p in parts]
    S.eyes = eyes
    _ref = S.refine; S.refine = lambda V, Fc, pred, h: _ref(V, Fc, lambda V: pred(V - [0, L, 0]), h)
    lo, hi = S.BOUNDS; S.BOUNDS = (lo, hi + V3(0, L, 0))

# ---------------------------------------------------------------- wings v2
WING = dict(   # sweep back (deg), roll (deg: + raises the wing), size, root colour, mid, tip, primary tip
    lepnithar=(8, 10, 1.30, '#9fd8f4', '#4f9ee0', '#2f5cb8'),     # big war wings, raised, indigo tips (art #121)
    maraya=(18, 4, 1.10, '#e8f6fd', '#b4e2f6', '#7cc4ea'),        # pale, swept back (art #122)
    lepnivex=(62, -42, 1.02, '#9ff0f0', '#5cccd8', '#3aa8c0'),    # low + back, the racer (art #123)
    lepnixeth=(6, 6, 1.30, '#5ab4c8', '#3c94b0', '#2a7898'))     # wide, raised, glassy (art #124: drawn in the ADDITIVE energy part, so dark glass: pale went white-hot on prod)

def wings(form):
    sweep, roll, sc, c0, c1, c2 = WING[form]; C8 = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)], float)
    c0, c1, c2 = C8(c0), C8(c1), C8(c2); P, Fs, Cs = [], [], []
    def blade(a, d, L, w, nrm, ca, cb, th=.006, k=5, tipw=.25):
        d = d / np.linalg.norm(d); s = np.cross(d, nrm); s /= np.linalg.norm(s); t = np.linspace(0, 1, k + 2)[1:-1]
        wid = w * np.sin(np.pi * np.clip(t * (1 - tipw) + tipw * t ** 2, 0, 1)) ** .7
        bend = [nrm * (-.08 * L) * tt * tt for tt in t]                                         # each feather curls back a little toward its tip
        ring = [a + d * L * tt + s * ww + bb for tt, ww, bb in zip(t, wid, bend)] + [a + d * L * tt - s * ww + bb for tt, ww, bb in zip(t[::-1], wid[::-1], bend[::-1])]
        m = 2 * k; top = [p + nrm * th for p in ring]; bot = [p - nrm * th for p in ring]
        V = np.array([a, a + d * L + nrm * (-.08 * L)] + top + bot); o = sum(len(v) for v in P); f = []
        for i in range(m): j = (i + 1) % m; f += [(2 + i, 2 + j, 2 + m + j), (2 + i, 2 + m + j, 2 + m + i)]
        ct, cbn = len(V), len(V) + 1; mid = a + d * L * .5 + nrm * (-.02 * L); V = np.vstack([V, mid + nrm * th * 1.5, mid - nrm * th * 1.5])
        for i in range(m): j = (i + 1) % m; f += [(ct, 2 + j, 2 + i), (cbn, 2 + m + i, 2 + m + j)]
        f = np.array(f); tt = np.clip(((V - a) @ d) / L, 0, 1)[:, None]; col = ca * (1 - tt) + cb * tt
        P.append(V); Fs.append(f + o); Cs.append(col)
    for x in (1, -1):
        b = np.radians(sweep); r = np.radians(roll)
        eo = V3(x * np.cos(b), 0, -np.sin(b)); eu = V3(0, 1, 0)                # the wing plane: out (swept back) + up
        eo, eu = eo * np.cos(r) + eu * np.sin(r), eu * np.cos(r) - eo * np.sin(r)   # roll: + lifts the wing up, - lowers it out-back
        nrm = np.cross(eo, eu) * x; nrm /= np.linalg.norm(nrm)                   # faces forward (+z)
        if nrm[2] < 0: nrm = -nrm
        W = lambda u, v: R + (eo * u + eu * v) * sc
        R = V3(x * .060, .455, -.110)                                            # the root at her withers
        arm = [W(0, 0), W(.10, .09), W(.20, .25), W(.255, .36)]                   # root, elbow, wrist, hand tip
        def along(t):                                                            # a point along the arm, t 0..3
            i = min(int(t), 2); f = t - i; return arm[i] * (1 - f) + arm[i + 1] * f
        dirw = lambda deg: eo * np.cos(np.radians(deg)) + eu * np.sin(np.radians(deg))
        lay = lambda k: nrm * (.0045 * k)
        for i in range(11):                                                      # secondaries: along the forearm, pointing out + down
            u = i / 10; a = along(.25 + 1.75 * u); ang = -50 + 36 * u
            blade(a + lay(0), dirw(ang), (.20 + .05 * u) * sc, .040 * sc, nrm, c1 * .6 + c0 * .4, c1 * .4 + c2 * .6)
        for i in range(10):                                                      # primaries: off the hand, fanning out + up, splayed
            u = i / 9; a = along(2 + u); ang = -18 + 92 * u
            blade(a + lay(-1), dirw(ang), (.27 + .12 * np.sin(np.pi * (.25 + .6 * u))) * sc, .034 * sc, nrm, c1, c2, tipw=.45)
        for i in range(10):                                                      # greater coverts over the feather roots
            u = i / 9; a = along(.3 + 2.4 * u); ang = -55 + 95 * u
            blade(a + lay(1), dirw(ang), .12 * sc, .036 * sc, nrm, c0 * .8 + c1 * .2, c1 * .7 + c0 * .3)
        for i in range(8):                                                       # lesser coverts, the pale shoulder of the wing
            u = i / 7; a = along(.15 + 2.3 * u); ang = -40 + 85 * u
            blade(a + lay(2), dirw(ang), .075 * sc, .032 * sc, nrm, c0, c0 * .7 + c1 * .3)
        for i in range(3):                                                       # the leading edge: fat short blades along the arm
            a, e = arm[i], arm[i + 1]; d = e - a; L = np.linalg.norm(d)
            blade(a + lay(2.5) - d / L * .012, d, L * 1.25, .024 * sc, nrm, c0, c0 * .9 + c1 * .1, th=.011)
    V = np.vstack(P); Fc = np.vstack(Fs); C = np.vstack(Cs)
    return V, Fc, np.c_[np.round(np.clip(C, 0, 255)), np.full(len(V), 255)]
