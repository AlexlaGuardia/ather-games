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
if SA.BIPED: GS, GLIFT = 1., 0.   # v2 standing forms: the aura rides full size in every clip, kept off the floor by gait_lepauraw.aura_keep
GLOW = "SK['glow'] = ('root', (0, .17, -.03))\n"   # her aura bone (SA.GLOWJ), a root child: no body weight
IDLE = f"""
BIPED = {SA.BIPED!r}
STAND, PIVOT, HOVER, AW, GS, GLIFT = {SA.STAND!r}, np.array({tuple(float(v) for v in SA.PIVOT)!r}), {SA.HOVER!r}, {AW!r}, {GS!r}, {GLIFT!r}
def idle(u):
    '''M244 sheet 36 v2: her own pose (the locked art): Terrok stands tall, arms wide, claws out; Leporelle dances on one leg, an arm out;
    Leporis mid-leap; Lepormyr sits cross-legged on her stump, eyes shut'''
    p = Pose(SK); br = np.sin(TAU * u * 3); sw = 0.; bob = 0.; pitch = 0.
    if AW == 'leporelle': sw = .22 * np.sin(TAU * u * 2)
    if AW == 'terrok': bob = .010 * abs(np.sin(TAU * u * 2))
    if AW == 'leporis': bob = .030 * np.sin(TAU * u * 2); pitch = .06 * np.sin(TAU * u * 2 + .6)
    Rr = ry(sw) @ rx(STAND + pitch); p.R['root'] = Rr; p.T['root'] = PIVOT - Rr @ PIVOT; p.R['glow'] = rx(-STAND - pitch) @ ry(-sw); breathe(p, br * (.5 if AW == 'lepormyr' else 1))
    if BIPED: p.T['root'] = p.T['root'] - np.array([0, 1.5 * bob, 0]); bob = 0.   # she sinks on her knees, feet planted
    hk = -STAND * .45 if AW != 'leporis' else -STAND * .75
    lk = pulse(u, .14, .20, .34, .40) * (AW != 'lepormyr'); p.rot('neck', rx(hk), ry(.12 * lk)); p.rot('head', rx(hk + .01 * br), ry(.18 * lk))
    el = pulse(u, .22, .26, .36, .40); ears(p, .25 * el, -.15 * el, 0, .05 * np.sin(TAU * u * 2))
    twitch(p, max(pulse(u, .03, .05, .30, .33), .3), u); lids(p, 1 if AW == 'lepormyr' else blink(u, .09, .40, .62))
    for s, x in (('l', 1), ('r', -1)):
        if AW == 'terrok':                                                                 # a brawler's stance: arms held out wide, claws forward
            p.rot('arm_' + s, rx(-.10 + .05 * np.sin(TAU * u * 2)), rz(x * .32)); p.rot('paw_' + s, rx(-.35))
        elif AW == 'leporelle':                                                            # a dancer: her left arm out to the side, the right swept back low
            if s == 'l': p.rot('arm_l', rx(-.25), rz(1.30 + .12 * np.sin(TAU * u * 2))); p.rot('paw_l', rz(.3 * np.sin(TAU * u * 4)))
            else: p.rot('arm_r', rx(.65), rz(-.85 - .10 * np.sin(TAU * u * 2))); p.rot('paw_r', rz(-.3))
        elif AW == 'leporis':                                                              # mid-leap: forepaws tucked forward under her chin
            p.rot('arm_' + s, rx(-1.0 + .15 * np.sin(TAU * u * 2))); p.rot('paw_' + s, rx(.6)); ears(p, -.70, -.70, .25)
    if AW == 'leporis':                                                                    # hind legs stretched back behind her
        for s in ('l', 'r'): foot(p, s, -.16, .06, 0, rx(1.1))
    elif AW == 'terrok': foot(p, 'l', 0, 0, .025); foot(p, 'r', 0, 0, .025)               # planted wide
    elif AW == 'leporelle': foot(p, 'l', 0, 0, .004); foot(p, 'r', -.08, .10, .02, rx(.75))   # on her left leg, the right lifted behind her
    else: foot(p, 'l'); foot(p, 'r')                                                      # Lepormyr: her crossed legs at rest
    p.rot('tail', ry(.12 * np.sin(TAU * u * 2)))
    return ground(p, HOVER + bob)
def _glow(fn):
    '''the other clips (her live hops / grooming / loaf): the aura drawn round her stood-up pose rides smaller (GS) and lifted (GLIFT) clear of the ground'''
    def g(u):
        p = fn(u); p.S['glow'] = GS; p.T['glow'] = np.array([0, GLIFT, 0])
        l = low(p)
        if l < 0: p.T['root'] = p.T['root'] + np.array([0, -l, 0])
        return p
    return g
def _seat(fn):
    '''Lepormyr off her stump (walk / run / sit / lie): the stump + sprigs are her seat, not part of her: the aura folds away into her (scale ~0)'''
    def g(u):
        p = fn(u); p.S['glow'] = 1e-3; return p
    return g
if AW == 'lepormyr': walk, run, sit, lie = _seat(walk), _seat(run), _seat(sit), _seat(lie)
elif not BIPED: walk, run, sit, lie = _glow(walk), _glow(run), _glow(sit), _glow(lie)
"""
for a, b in (("FORM = sys.argv[1]; F = importlib.import_module('sculpt_' + FORM); S = F.S", "FORM = 'lepore'; S = SA.S"),
             ("D = os.path.join(HERE, '..'); ", "src = BIPFIX(src); src = src.replace('clips, T, R = {}, {}, {}', IDLE + '\\nclips, T, R = {}, {}, {}'); assert IDLE in src; src = src.replace('J = lambda b: np.array(SK[b][1]); nb = list(SK)', GLOW + 'J = lambda b: np.array(SK[b][1]); nb = list(SK)'); assert GLOW in src; D = OUTD; "),
             ("GLB_IN=os.path.join(D, f'{FORM}.glb'), GLB_OUT=os.path.join(D, f'{FORM}-rigged.glb'), MET_OUT=os.path.join(D, f'{FORM}-metrics.json'))",
              "GLB_IN=GIN, GLB_OUT=GOUT, MET_OUT=MOUT)")):
    assert src.count(a) == 1, a; src = src.replace(a, b)
import ast
for _n in ast.parse(open(os.path.join(SA.LEPAURA_TOOLS, 'rig_lepauraw.py')).read()).body:   # Lepaura v2's BIPFIX (61b0503d), imported, never edited: reads SA.BIP + gait_lepauraw.py
    if isinstance(_n, ast.FunctionDef) and _n.name == 'BIPFIX': exec(compile(ast.Module([_n], []), 'rig_lepauraw.py', 'exec'), globals())
HERE = SA.LEPAURA_TOOLS   # BIPFIX opens os.path.join(HERE, 'gait_lepauraw.py')
STATS = {}
_write = K.write
def write(path, parts, sk, clips, fps):
    nb = list(sk); A = K.Glb(GIN).meshes()['aura']; aP = A['POSITION'].astype(float); aw = np.zeros((len(aP), len(nb))); o = 0
    for n, bone in json.load(open(GIN.replace('.glb', '-aura.json'))): aw[o:o + n, nb.index(bone)] = 1; STATS[bone] = STATS.get(bone, 0) + n; o += n
    assert o == len(aP) and (aw.sum(1) > .99).all(), 'every aura vertex on a bone'
    return _write(path, dict(parts, aura=dict(A, W=aw)), sk, clips, fps)
K.write = write
sys.argv = [RL, 'lepore']
exec(compile(src, RL, 'exec'), dict(__name__='rig_lep', __file__=RL, SA=SA, OUTD=OUTD, GIN=GIN, GOUT=GOUT, MOUT=MOUT, IDLE=IDLE, GLOW=GLOW, BIPFIX=BIPFIX))
P = K.Player(GOUT); M = json.load(open(MOUT)); pos = P.m['body']['POSITION']; lo, tops, ilo, hy, th = 9., [], 9., [], []; hb = P.names.index('head'); tb = P.names.index('thigh_l'); TH0 = np.r_[np.array(SA.BIP['HIP'] if SA.BIPED else (.15, .13, -.03), float), 1.]
for c in P.clips:
    d = P.dur(c)
    for k in range(48):
        g = P.globals(c, d * k / 48); l_ = min(P.verts(q, g)[:, 1].min() for q in ('body', 'eyes', 'aura')); lo = min(lo, l_)
        if c == 'idle': tops.append(P.verts('body', g)[:, 1].max()); ilo = min(ilo, l_); hy.append(float((np.asarray(g[hb]) @ np.array([0, .48, .05, 1.]))[1])); th.append(float((np.asarray(g[tb]) @ TH0)[1]))   # the head joint (rest (0, .48, .05)) in the pose
M.update(form=AW, aura_tris=int(len(P.m['aura']['F'])), aura_bones=STATS, body_verts=int(len(pos)), glb_long=round(float(np.ptp(pos[:, 2])), 4), glb_tall=round(float(pos[:, 1].max()), 4),
         span_glb=round(float(np.ptp(pos[:, 0])), 4), idle_top_max=round(float(max(tops)), 4), idle_top_mean=round(float(np.mean(tops)), 4), idle_head_y_min=round(min(hy), 4), idle_lowest=round(float(ilo), 4),
         all_lowest_with_aura_glb=round(float(lo), 4), idle_hip_y=round(float(np.mean(th)), 4), idle_hip_frac=round(float(np.mean(th) / np.mean(tops)), 4), biped=SA.BIPED, stand=SA.STAND, hover=SA.HOVER, glow_scale=GS, glow_lift=GLIFT)
json.dump(M, open(MOUT, 'w'), indent=1); print('AW', AW, {k: M[k] for k in ('bones', 'aura_tris', 'glb_long', 'glb_tall', 'body_mean_top', 'idle_top_mean', 'idle_head_y_min', 'idle_lowest', 'all_lowest_with_aura_glb', 'idle_hip_frac', 'body_verts')})
