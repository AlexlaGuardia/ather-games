"""M244 s29 slice 2: the rig side of body_grown.py, spliced into rig_lep's run of the base rig by rig_lepnixaw.py.
  AWPATCH(src)  the base rig source: the ear / mane masks read the lifted heights, GROW runs right after the skin capsules are built
                (upper capsules + joints lifted by S.LIFT, the leg capsules + joints = the grown legs, the thigh bone takes the whole
                upper hind leg), hoof0 = the grown hoof
  rear(AW)      the per-form idle, spliced after trot_lepnix.py (art #121-124):
     maraya     stands, then REARS up onto ONE hind hoof (u .30-.70), the other hind hoof lifted, forelegs tucked, head up, eyes shut
     lepnithar  rears and SITS BACK on her haunches (hind legs folded), forelegs up and pawing
     lepnivex   a low poised racer's stance (chest + head down, legs set fore + aft)
     lepnixeth  stands tall and still (the base idle)"""
GROW = '''
LIFT = S.LIFT; LG = S.LEGS; UP = np.array([0, LIFT, 0]); NEWJ, HOOF, LEGB = {}, {}, {}
def _lj(s, fore, k): v = np.array(LG['fore' if fore else 'hind'][k], float); v[0] *= 1 if s == 'l' else -1; return v
for s_ in ('l', 'r'):
    NEWJ['arm_' + s_], NEWJ['paw_' + s_], NEWJ['thigh_' + s_], NEWJ['foot_' + s_] = _lj(s_, True, 0), _lj(s_, True, 1), _lj(s_, False, 0), _lj(s_, False, 1)
    HOOF[(s_, True)], HOOF[(s_, False)] = _lj(s_, True, 3), _lj(s_, False, 3)
    LEGB['arm_' + s_] = (NEWJ['arm_' + s_], NEWJ['paw_' + s_]); LEGB['paw_' + s_] = (NEWJ['paw_' + s_], HOOF[(s_, True)])
    LEGB['thigh_' + s_] = (NEWJ['thigh_' + s_], NEWJ['foot_' + s_]); LEGB['foot_' + s_] = (NEWJ['foot_' + s_], HOOF[(s_, False)])
def _thm(x):
    m = (bod | ft) & (V0[:, 0] * x > 0); return lambda V: m
B = [(b[0],) + (LEGB[b[0]] if b[0] in LEGB else (np.asarray(b[1], float) + UP, np.asarray(b[2], float) + UP)) + (b[3], _thm(1 if b[0][-1] == 'l' else -1) if b[0].startswith('thigh_') else b[4]) + tuple(b[5:]) for b in B]
SK = {k: (p_, tuple(NEWJ[k]) if k in NEWJ else (v if k == 'root' else tuple(np.asarray(v, float) + UP))) for k, (p_, v) in SK.items()}
'''

def AWPATCH(src):
    for a, b in (("isp(ER) & (V0[:, 1] > .62)", "isp(ER) & (V0[:, 1] > .62 + S.LIFT)"), ("& (V0[:, 1] < .66)),", "& (V0[:, 1] < .66 + S.LIFT)),"),
                 ("nm = [b[0] for b in B]", GROW + "nm = [b[0] for b in B]"),
                 ("def hoof0(s, fore): return J(('paw_' if fore else 'foot_') + s) + ((0, -.14, .01) if fore else (0, -.12, .03))", "def hoof0(s, fore): return HOOF[(s, fore)]")):
        assert src.count(a) == 1, a; src = src.replace(a, b)
    return src

def rear(AW):
    return '''
AW = %r
_idle_stand = idle
REARP = dict(maraya=(-.86, 0., True), lepnithar=(-.82, -.03, False)).get(AW)
def idle(u):
    if AW == 'lepnivex':
        p = _idle_stand(u); p.T['root'] = p.T['root'] + np.array([0, -.03, 0]); p.R['root'] = rx(.07) @ p.R['root']; p.rot('neck', rx(.06))
        for s, f in LEGS: q = hoof0(s, f); leg2(p, s, f, (q[0], .03, q[2] + (.02 if f else -.02)))
        return ground(p, 0)
    if REARP is None: return _idle_stand(u)
    r = pulse(u, .28, .40, .60, .72)
    if r < 1e-4:
        p = _idle_stand(u)
        if AW == 'maraya': lids(p, 1)
        return p
    a0, drop, one = REARP; p = _idle_stand(u); a = a0 * r; Rr = rx(a)
    pz = hoof0('r', False)[2] if one else (hoof0('l', False)[2] + hoof0('r', False)[2]) / 2; c = np.array([0, .03, pz])
    p.R['root'] = Rr; p.T['root'] = c - Rr @ c + np.array([0, drop * r, 0])
    p.rot('neck', rx(-a * .45)); p.rot('head', rx(-a * .30)); p.rot('tail', rx(.95 * r))
    for s in ('l', 'r'):
        q = hoof0(s, False); lift = one and s == 'l'
        leg2(p, s, False, (q[0], .03 + (.09 * r if lift else 0), q[2] + (.11 if lift else .05) * r))
        A = p.glob('arm_' + s)[1]; q = hoof0(s, True); pw = 0 if one else .035 * np.sin(TAU * u * 5 + (0 if s == 'l' else np.pi))
        leg2(p, s, True, (1 - r) * np.array([q[0], .03, q[2]]) + r * (A + np.array([0, -.13 + pw, .09])))
    if AW == 'maraya': lids(p, 1)
    return ground(p, 0)
''' % AW
