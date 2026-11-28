"""BODY PLAN: TAILED BIPED (M267 s2b, Luminore's Lumoraya + Lumorvex; built on plans/biped.py, Vulnarok's). The biped's bones and clips
(idle / walk / run / sit / lie, same names, same speed convention: a planted foot moves back at v / H glb units a second, H = 0.70), so
spirit-model.tsx plays it unchanged, PLUS optional extra bones a dino-parts body needs:
  neck2  (L['neck2']) a second neck bone between neck and head (a longer neck: Lumorvex); it takes a share of every neck / head turn
  frill  (L['frill']) a fan behind the head, child of head: it flares on the idle's beat and folds back a little in the run (Lumoraya)
  sail   (L['sail'])  a back sail, child of spine: it sways against the walk's yaw (Lumoraya)
Any part that rides a bone rigidly (a crest on head, vanes on the arms, a fin on tail4) needs no bone of its own: give it weight 1 there.

REUSE: skeleton(L) with the biped's landmarks + any of neck2 / frill / sail; Plan(SK, dials, low, masks).clips() exactly as biped.
Extra dials (DEFAULTS_X): dance (the idle lifts the arms into a dancer's pose, rad, 0 = off), frill (flare amplitude), sail (sway),
neckshare (how much of a neck / head turn neck2 takes), walk / run 'lean' (pelvis pitch forward) as in biped."""
import numpy as np
from rigcore import rx, ry, rz, smooth
from plans import biped as B
TAU, SIDES = B.TAU, B.SIDES

def skeleton(L):
    SK = B.skeleton(L); v = lambda p: tuple(float(c) for c in p)
    if 'neck2' in L:
        SK['neck2'] = ('neck', v(L['neck2'])); SK['head'] = ('neck2', SK['head'][1])
    if 'frill' in L: SK['frill'] = ('head', v(L['frill']))
    if 'sail' in L: SK['sail'] = ('spine', v(L['sail']))
    # keep parents before children (the writer walks the dict in order)
    order, seen = [], set()
    def add(b):
        if b in seen: return
        par = SK[b][0]
        if par: add(par)
        seen.add(b); order.append(b)
    for b in SK: add(b)
    return {b: SK[b] for b in order}

DEFAULTS_X = dict(dance=0., frill=.10, sail=.12, neckshare=.45)

class Plan(B.Plan):
    def __init__(s, SK, dials=None, low=None, masks=None):
        d = dict(dials or {}); x = {k: d.pop(k, v) for k, v in DEFAULTS_X.items()}
        for g in ('walk', 'run'):
            if g in d: d[g] = {**B.DEFAULTS[g], **d[g]}
        super().__init__(SK, d, low, masks); s.X = x
    def _share(s, p):
        """neck2 takes a share of the neck + head turn the biped plan put on them (so a long neck bends along its length)"""
        if 'neck2' not in s.SK: return
        k = s.X['neckshare']
        from scipy.spatial.transform import Rotation as Ro
        rv = Ro.from_matrix(p.R['neck']).as_rotvec(); hv = Ro.from_matrix(p.R['head']).as_rotvec()
        p.R['neck'] = Ro.from_rotvec(rv * (1 - k * .5)).as_matrix(); p.R['neck2'] = Ro.from_rotvec(rv * k * .5 + hv * k * .5).as_matrix() @ p.R['neck2']
        p.R['head'] = Ro.from_rotvec(hv * (1 - k * .5)).as_matrix()
    def _extras(s, p, u, kind):
        fr, sa = s.X['frill'], s.X['sail']
        if 'frill' in s.SK:
            if kind == 'idle': p.rot('frill', rx(-fr * smooth(0, .5, (np.sin(TAU * u * 2) + 1) / 2)))   # flares forward on the beat
            elif kind == 'run': p.rot('frill', rx(.25 + .04 * np.sin(TAU * u * 2)))                    # folds back in the wind
            elif kind == 'walk': p.rot('frill', rx(.04 * np.sin(TAU * u * 2)))
            else: p.rot('frill', rx(.12))
        if 'sail' in s.SK:
            p.rot('sail', rz(sa * np.sin(TAU * u - .6) * (1. if kind in ('walk', 'run') else .4)))
        s._share(p)
    def idle(s, n=48):
        out = super().idle(n); dn = s.X['dance']
        for i, p in enumerate(out):
            u = (i % n) / n; br = np.sin(TAU * u * 2)
            if dn:   # the dancer: both arms up and out, elbows bent, hands swaying over her head on the beat (the art's pose)
                for sd, x in SIDES:
                    p.R[f'arm_{sd}_up'] = rz(x * (dn + .06 * np.sin(TAU * u + (0 if x > 0 else np.pi)))) @ rx(-.15)
                    p.R[f'arm_{sd}_lo'] = rz(x * .45) @ rx(-.35 - .08 * br); p.R[f'hand_{sd}'] = rz(x * .2)
                p.rot('pelvis', rz(.03 * np.sin(TAU * u))); p.rot('chest', rz(-.04 * np.sin(TAU * u)))
            s._extras(p, u, 'idle')
        return out
    def gait(s, name):
        out, st, feet = super().gait(name); n = len(out) - 1
        for i, p in enumerate(out): s._extras(p, (i % n) / n, name)
        return out, st, feet
    def rest(s, kind, n=48):
        out, st, sol = super().rest(kind, n)
        for i, p in enumerate(out): s._extras(p, (i % n) / n, kind)
        return out, st, sol
