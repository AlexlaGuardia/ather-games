"""M244 sheet 36: rig Lepore's awakened forms on THE LIVE LEPARA LINE'S OWN RIG (m202 rig_lep.py: the base Lepara's 20 bones + her five
clips), copy of sheet 35's rig_lepauraw.py with only the sculpt module and HER OWN IDLE swapped (the art's pose, M250: a pose over a prop):
  terrok     stands up on her hind feet (root turned STAND about her rump), a bruiser's stance: arms hung wide, claws out, a heavy slow bob
  leporelle  stands up on one toe, one arm up, one out, swaying (the dancer)
  leporis    tipped forward mid-LEAP, forepaws tucked, hind legs stretched back, airborne (HOVER)
  lepormyr   sits, eyes SHUT, paws resting on her belly, a slow breath
walk / run / sit / lie stay the live Lepore's (hops, bounds, grooming, the loaf); the aura rides the glow bone, smaller (GS) and lifted (GLIFT)
clear of the ground in those clips.
    uv run --no-project --with numpy,scipy,trimesh,fast_simplification,networkx python rig_loreaw.py <form>  -> ../build/<form>-rigged.glb + metrics"""
import sys, os, json, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.dont_write_bytecode = True
AW = sys.argv[1]; os.environ['LOREAW_FORM'] = AW; sys.path.insert(0, HERE)
import sculpt_loreaw as SA
import rigcore as K
OUTD = os.path.abspath(os.path.join(HERE, '../build')); GIN = os.path.join(OUTD, f'{AW}.glb'); GOUT = os.path.join(OUTD, f'{AW}-rigged.glb'); MOUT = os.path.join(OUTD, f'{AW}-metrics.json')
RL = os.path.join(SA.M202, 'rig_lep.py'); src = open(RL).read()
GS = .7; amin = min(float(P_[:, 1].min()) for P_, *_ in SA.AURA); GLIFT = round(max(0., .05 - SA.GLOWJ[1] - GS * (amin - SA.GLOWJ[1])), 4)
GLOW = "SK['glow'] = ('root', (0, .17, -.03))\n"   # her aura bone (SA.GLOWJ), a root child: no body weight
IDLE = f'''
STAND, PIVOT, HOVER, AW, GS, GLIFT = {SA.STAND!r}, np.array({tuple(float(v) for v in SA.PIVOT)!r}), {SA.HOVER!r}, {AW!r}, {GS!r}, {GLIFT!r}
def idle(u):
    """M244 sheet 35: her own pose (the locked art's): Lepaurok's guard, Lepaurelle's dance, Lepauris's leap, Aurun sat in her moon"""
    p = Pose(SK); br = np.sin(TAU * u * 3); sw = 0.; bob = 0.; pitch = 0.
    if AW == 'leporelle': sw = .30 * np.sin(TAU * u * 2)
    if AW == 'terrok': bob = .008 * abs(np.sin(TAU * u * 2)); sw = .06 * np.sin(TAU * u * 2)
    if AW == 'lepormyr': bob = 0.
    if AW == 'leporis': bob = .030 * np.sin(TAU * u * 2); pitch = .06 * np.sin(TAU * u * 2 + .6)
    Rr = ry(sw) @ rx(STAND + pitch); p.R['root'] = Rr; p.T['root'] = PIVOT - Rr @ PIVOT; p.R['glow'] = rx(-STAND - pitch) @ ry(-sw) if AW != 'leporelle' else rx(-STAND - pitch); breathe(p, br * (.5 if AW == 'lepormyr' else 1))
    hk = -STAND * .45 if AW != 'leporis' else -STAND * .75
    lk = pulse(u, .14, .20, .34, .40); p.rot('neck', rx(hk), ry(.12 * lk)); p.rot('head', rx(hk + .01 * br), ry(.18 * lk))
    el = pulse(u, .22, .26, .36, .40); ears(p, .25 * el, -.15 * el, 0, .05 * np.sin(TAU * u * 2))
    twitch(p, max(pulse(u, .03, .05, .30, .33), .3), u); lids(p, 1 if AW == 'lepormyr' else blink(u, .09, .40, .62))
    for s, x in (('l', 1), ('r', -1)):
        if AW == 'terrok':                                                                 # a bruiser's stance: arms hung wide, claws out
            p.rot('arm_' + s, rx(.25 + .06 * np.sin(TAU * u * 2)), rz(x * .50)); p.rot('paw_' + s, rx(.35))
        elif AW == 'leporelle':                                                            # a dancer: one arm up, one out, a slow wave through them
            up = (s == 'r'); p.rot('arm_' + s, rx(.3 if up else .8), rz(x * ((2.0 if up else 1.30) + .18 * np.sin(TAU * u * 2 + x)))); p.rot('paw_' + s, rz(x * .4 * np.sin(TAU * u * 4)))
        elif AW == 'leporis':                                                              # mid-leap: forepaws tucked forward under her chin
            p.rot('arm_' + s, rx(-1.0 + .15 * np.sin(TAU * u * 2))); p.rot('paw_' + s, rx(.6)); ears(p, -.70, -.70, .25)
        else:                                                                              # Lepormyr: paws resting on her belly, calm
            p.rot('arm_' + s, rx(.25), rz(-x * .18)); p.rot('paw_' + s, rx(-.2))
    if AW == 'leporis':                                                                    # hind legs stretched back behind her
        for s in ('l', 'r'): foot(p, s, -.16, .06, 0, rx(1.1))
    else:
        foot(p, 'l', -.08 if STAND else 0); foot(p, 'r', -.08 if STAND else 0)
    if AW == 'leporelle': foot(p, 'l', -.04, .05, .02, rx(-.4))                         # up on one toe, the other foot lifted
    if AW == 'terrok': foot(p, 'l', -.08, 0, 0, rz(.12)); foot(p, 'r', -.08, 0, 0, rz(-.12))   # feet planted wide
    p.rot('tail', ry(.12 * np.sin(TAU * u * 2)))
    return ground(p, HOVER + bob)
def _glow(fn):
    """the other clips (her live hops / grooming / loaf): the aura drawn round her stood-up pose rides smaller (GS) and lifted (GLIFT) clear of the ground"""
    def g(u):
        p = fn(u); p.S['glow'] = GS; p.T['glow'] = np.array([0, GLIFT, 0])
        l = low(p)
        if l < 0: p.T['root'] = p.T['root'] + np.array([0, -l, 0])   # her heavier / skirted body: a landing frame that would sink is lifted onto the ground (airborne frames untouched)
        return p
    return g
walk, run, sit, lie = _glow(walk), _glow(run), _glow(sit), _glow(lie)
'''
for a, b in (("FORM = sys.argv[1]; F = importlib.import_module('sculpt_' + FORM); S = F.S", "FORM = 'lepore'; S = SA.S"),
             ("D = os.path.join(HERE, '..'); ", "src = src.replace('clips, T, R = {}, {}, {}', IDLE + '\\nclips, T, R = {}, {}, {}'); assert IDLE in src; src = src.replace('J = lambda b: np.array(SK[b][1]); nb = list(SK)', GLOW + 'J = lambda b: np.array(SK[b][1]); nb = list(SK)'); assert GLOW in src; D = OUTD; "),
             ("GLB_IN=os.path.join(D, f'{FORM}.glb'), GLB_OUT=os.path.join(D, f'{FORM}-rigged.glb'), MET_OUT=os.path.join(D, f'{FORM}-metrics.json'))",
              "GLB_IN=GIN, GLB_OUT=GOUT, MET_OUT=MOUT)")):
    assert src.count(a) == 1, a; src = src.replace(a, b)
STATS = {}
_write = K.write
def write(path, parts, sk, clips, fps):
    nb = list(sk); A = K.Glb(GIN).meshes()['aura']; aP = A['POSITION'].astype(float); aw = np.zeros((len(aP), len(nb))); o = 0
    for n, bone in json.load(open(GIN.replace('.glb', '-aura.json'))): aw[o:o + n, nb.index(bone)] = 1; STATS[bone] = STATS.get(bone, 0) + n; o += n
    assert o == len(aP) and (aw.sum(1) > .99).all(), 'every aura vertex on a bone'
    return _write(path, dict(parts, aura=dict(A, W=aw)), sk, clips, fps)
K.write = write
sys.argv = [RL, 'lepore']
exec(compile(src, RL, 'exec'), dict(__name__='rig_lep', __file__=RL, SA=SA, OUTD=OUTD, GIN=GIN, GOUT=GOUT, MOUT=MOUT, IDLE=IDLE, GLOW=GLOW))
P = K.Player(GOUT); M = json.load(open(MOUT)); pos = P.m['body']['POSITION']; lo, tops, ilo, hy = 9., [], 9., []; hb = P.names.index('head')
for c in P.clips:
    d = P.dur(c)
    for k in range(48):
        g = P.globals(c, d * k / 48); l_ = min(P.verts(q, g)[:, 1].min() for q in ('body', 'eyes', 'aura')); lo = min(lo, l_)
        if c == 'idle': tops.append(P.verts('body', g)[:, 1].max()); ilo = min(ilo, l_); hy.append(float((np.asarray(g[hb]) @ np.array([0, .48, .05, 1.]))[1]))   # the head joint (rest (0, .48, .05)) in the pose
M.update(form=AW, aura_tris=int(len(P.m['aura']['F'])), aura_bones=STATS, body_verts=int(len(pos)), glb_long=round(float(np.ptp(pos[:, 2])), 4), glb_tall=round(float(pos[:, 1].max()), 4),
         span_glb=round(float(np.ptp(pos[:, 0])), 4), idle_top_max=round(float(max(tops)), 4), idle_top_mean=round(float(np.mean(tops)), 4), idle_head_y_min=round(min(hy), 4), idle_lowest=round(float(ilo), 4),
         all_lowest_with_aura_glb=round(float(lo), 4), stand=SA.STAND, hover=SA.HOVER, glow_scale=GS, glow_lift=GLIFT)
json.dump(M, open(MOUT, 'w'), indent=1); print('AW', AW, {k: M[k] for k in ('bones', 'aura_tris', 'glb_long', 'glb_tall', 'body_mean_top', 'idle_top_mean', 'idle_head_y_min', 'idle_lowest', 'all_lowest_with_aura_glb', 'body_verts')})
