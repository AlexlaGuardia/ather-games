"""M244 sheet 29 FIX (Alex 11-28: "too alike but the head is too weird looking.. none even have wings"; Magii RE-LOCK 11-29 02:16 UTC:
athernyx #121-124 redrawn as winged + horned crosses, grown, spirits-species.md Lepnix 'Looks' AMENDED 2026-11-28). Looked at, never traced.
WHAT WAS WEIRD on the first pass: every form wore the BASE LEPARA RABBIT HEAD: a ball .52 wide on a .27 body (wider than her chest), a flat
manatee snout with pink pads + rabbit blush, eyes on the far sides of the ball, small ears set out sideways, a stub horn low on the brow,
the head sat straight on the shoulders with no neck. And no wings.
THE ART'S HEAD (all four): a grown horse head on a tall neck: a narrow skull, a long muzzle tapering forward + down to a soft nose, almond
eyes set on the sides, TALL rabbit ears (pink inside) standing up, a spiral horn off the brow, the water mane down the crest + a forelock.
    import head_grown as HG; HG.apply(F, S, form)    (F = the fresh sculpt_lepnix module, S = its base) BEFORE the form's body edits
    HG.wings(form) -> (V, F, C) the two wings (closed feather blades, sRGB bytes), a 'wings' node; rig_lepnixaw folds them into the body
Part NAMES stay (head = neck-top + skull + mane + horn, bill = the muzzle, ears) so rig_lep's masks hold; the base nose + mouth are re-aimed
at the new muzzle tip. Lids sink S.LID behind the eye (the rig moves them by S.LID)."""
import numpy as np
from lep_common import cone, ell, su, ss, V3

SK = V3(0, .700, .000)                                                          # skull centre
HORNS = dict(lepnithar=((0, .770, .070), (0, .945, .190)), maraya=((0, .770, .070), (0, .955, .175)),
             lepnivex=((0, .765, .080), (0, .875, .360)), lepnixeth=((0, .770, .070), (0, .960, .150)))
EARS = dict(lepnithar=(.054, .170, .028), maraya=(.048, .180, .025), lepnivex=(.046, .165, .024), lepnixeth=(.050, .215, .025))

def apply(F, S, form):
    def skull(M):
        d = ell(M, SK, (.098, .094, .108))
        d = su(d, cone(M, (0, .450, -.020), (0, .680, -.025), .080, .066), .04)          # the tall neck up into the skull
        return su(d, ell(M, SK + V3(.040, -.045, .040), (.058, .052, .070)), .04)        # cheek (jowl)
    def muzzle(M):
        d = cone(M, (0, .690, .070), (0, .565, .232), .076, .057)                       # the long muzzle, forward + down
        return su(d, ell(M, (0, .548, .250), (.056, .050, .056)), .03)                   # the soft nose end
    F._head = skull; S.bill = muzzle; F.HORN = HORNS[form]
    E = EARS[form]; S.EA = .13; S.EC = V3(.062, .760 + E[1] * .78, -.045); S.ER = np.c_[[np.cos(S.EA), -np.sin(S.EA), 0], [np.sin(S.EA), np.cos(S.EA), 0], [0, 0, 1]]
    def ears(M):                                                                         # tall rabbit ears, pointed tips, cupped front
        q = (M - S.EC) @ S.ER; tip = np.clip(q[..., 1] / E[1], 0, 1)
        d = ell(M, S.EC, E, S.ER) + np.abs(q[..., 0]) * tip * tip * .6
        return ss(d, -ell(M, S.EC + S.ER @ V3(0, .006, .018), (E[0] * .62, E[1] * .80, E[2] * .55), S.ER), .006)
    S.ears = ears
    F.MANE = [((.0, .800, -.060), (.055, .640, -.150), .052, .020), ((.0, .720, -.085), (.060, .560, -.180), .056, .020),
              ((.0, .630, -.095), (.060, .480, -.200), .056, .018), ((.0, .540, -.110), (.050, .400, -.220), .050, .016),
              ((.0, .460, -.130), (.040, .360, -.230), .046, .014)]
    def mane(M):
        d = np.full(M.shape[:-1], 9.)
        for a, b, ra, rb in F.MANE: d = np.minimum(d, cone(M, a, b, ra, rb))
        return su(d, cone(M, (.0, .800, .020), (.045, .745, .095), .034, .010), .02)   # the forelock, to one side of the horn
    F.mane = mane
    S.RE = .036; S.KE = S.RE / .066; S.LID = .036
    src = S._eyes_src
    for a_, b_ in (('o = V3(.090, .572, .060); n = V3(.42, .04, 1.)', 'o = V3(.040, .712, .040); n = V3(.80, .06, 1.)'),   # almond eyes on the sides
                   ('ray(V3(0, .505, .10)', 'ray(V3(0, .548, .20)'), ('ray(V3(side * x, y, .10)', 'ray(V3(side * x, y, .23)'),
                   ('((0, .486), (0, .468), (.012, .452), (.026, .449), (.036, .455))', '((0, .532), (0, .518), (.011, .507), (.022, .504), (.030, .509))')):
        assert src.count(a_) == 1, a_; src = src.replace(a_, b_)
    S._eyes_src = src; exec(compile(src, 'lep_eyes', 'exec'), S.__dict__)
    S.PAL[3] = S.HEADC                                                                  # no rabbit blush on the grown face
    _base = F._classes
    def base_classes(V):
        out = _base(V); M = np.c_[np.abs(V[:, 0]), V[:, 1:]]; q = (M - S.EC) @ S.ER; er, hd = S.ears(M), F._head(M)
        out[2] = np.where((q[:, 2] > -.004) & (er < hd), .80 - np.linalg.norm(q[:, :2] / V3(E[0] * .62, E[1] * .84, 1)[:2], axis=1), -.05)   # pink in her own ear
        out[3] = np.full(len(V), -.05); return out
    F._classes = base_classes
    def twist(V):                                                                        # the spiral band up the horn
        a, b = map(np.asarray, F.HORN); L = np.linalg.norm(b - a); ax = (b - a) / L; q = V - a; t = q @ ax; r = q - t[:, None] * ax
        u = np.cross(ax, V3(1, 0, 0)); u /= np.linalg.norm(u); w = np.cross(ax, u); ang = np.arctan2(r @ w, r @ u)
        on = (t > .012) & (t < L) & (np.linalg.norm(r, axis=1) < .034); ph = (t / .032 + ang / (2 * np.pi)) % 1
        return np.where(on, np.clip(.16 - np.abs(ph - .5), -.05, .05) * .2, -.05)
    return twist, S.C8('#c9b27a')

WING = dict(   # (shoulder, elbow, wrist, tip dir, scale, n feathers, base colour, tip colour)   from the art: spread up + back
    lepnithar=((.075, .470, -.040), (.230, .640, -.120), (.330, .860, -.170), (.55, .75, -.35), 1.15, 16, '#3f86c8', '#8fd0f0'),   # big dark-blue war wings
    maraya=((.065, .460, -.040), (.200, .600, -.130), (.300, .800, -.220), (.45, .80, -.40), 0.95, 14, '#a8dcf4', '#eaf8ff'),      # pale ice dancer's wings
    lepnivex=((.065, .450, -.060), (.220, .560, -.170), (.360, .660, -.300), (.55, .45, -.70), 0.95, 13, '#4cc4d0', '#b4f0f4'),    # swept back, low: the racer
    lepnixeth=((.070, .470, -.040), (.250, .600, -.080), (.390, .760, -.090), (.70, .55, -.20), 1.10, 16, '#7ce4f4', '#e6fdff'))   # wide glassy wings

def wings(form):
    sh, el, wr, td, sc, n, c0, c1 = WING[form]; C8 = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)], float)
    c0, c1 = C8(c0), C8(c1); P, Fs, Cs = [], [], []
    def blade(a, d, L, w, nrm, col_a, col_b, th=.007, k=5):
        """a closed lens-shaped feather: root a, along unit d, length L, half-width w, flat across nrm (thickness th)"""
        s = np.cross(d, nrm); s /= np.linalg.norm(s); t = np.linspace(0, 1, k + 2)[1:-1]; wid = w * np.sin(np.pi * t) ** .8 * (1 - .25 * t)
        ring = [a + d * L * tt + s * ww for tt, ww in zip(t, wid)] + [a + d * L * tt - s * ww for tt, ww in zip(t[::-1], wid[::-1])]
        top = [p + nrm * th * (1 - abs(2 * i / (2 * k - 1) - 1) * .3) for i, p in enumerate(ring)]; bot = [p - nrm * th for p in ring]
        V = np.array([a, a + d * L] + top + bot); m = 2 * k; o = sum(len(v) for v in P)
        f = []
        for i in range(m):
            j = (i + 1) % m; f += [(2 + i, 2 + j, 2 + m + j), (2 + i, 2 + m + j, 2 + m + i)]                      # the edge band
        # fan the two faces from the root and tip apexes (top face +nrm, bottom face -nrm)
        cen_t, cen_b = len(V), len(V) + 1; V = np.vstack([V, a + d * L * .5 + nrm * th * 1.4, a + d * L * .5 - nrm * th * 1.4])
        for i in range(m):
            j = (i + 1) % m; f += [(cen_t, 2 + j, 2 + i), (cen_b, 2 + m + i, 2 + m + j)]
        f = np.array(f); tt = np.clip(((V - a) @ d) / L, 0, 1)[:, None]; col = col_a * (1 - tt) + col_b * tt
        P.append(V); Fs.append(f + o); Cs.append(col)
    for x in (1, -1):
        X = V3(x, 1, 1); A, B, W = V3(*sh) * X, V3(*el) * X, V3(*wr) * X; T = V3(*td) * X; T /= np.linalg.norm(T)
        Dsec = V3(x * .55, -.30, -.78); Dsec /= np.linalg.norm(Dsec)                                                  # the inner feathers: out, back + a little down
        nrm = np.cross(T, Dsec); nrm /= np.linalg.norm(nrm); nrm = nrm if nrm[2] > 0 else -nrm                         # the wing's flat side faces forward (the art: spread)
        arm = lambda u: (A * (1 - u) ** 2 + B * 2 * u * (1 - u) + W * u * u) if u <= 1 else W
        for i in range(n):
            u = i / (n - 1); a = arm(u)
            d = Dsec * (1 - u ** 1.2) + T * u ** 1.2; d /= np.linalg.norm(d)                                               # fanning from the inner feathers to the tip
            L = (.16 + .26 * u ** 1.2) * sc; w = (.056 - .014 * u) * sc
            blade(a, d, L, w, nrm, c0, c1 * .75 + c0 * .25)
        for i in range(n - 1):                                                       # coverts: a short pale row over the feather roots
            u = (i + .5) / (n - 1); a = arm(u); d = Dsec * (1 - u) + T * u; d /= np.linalg.norm(d)
            blade(a + nrm * .010, d, .10 * sc, .040 * sc, nrm, c0 * .85 + c1 * .15, c1, th=.006)
        for u in np.linspace(0, 1, 7)[:-1]:                                          # the wing arm: a row of fat short blades along the leading edge
            a = arm(u); d = arm(u + 1 / 6) - a; L = np.linalg.norm(d) * 1.35; blade(a - d / L * .01, d / np.linalg.norm(d), L, .028 * sc, nrm, c0 * .9, c0, th=.012)
    V = np.vstack(P); Fc = np.vstack(Fs); C = np.vstack(Cs)
    return V, Fc, np.c_[np.round(np.clip(C, 0, 255)), np.full(len(V), 255)]
