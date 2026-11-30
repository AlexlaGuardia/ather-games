"""M244 sheet 34: rig Lepaura's awakened forms on THE LIVE LEPARC'S OWN RIG: m202 rig_lep.py (the base Lepara's 20 bones + her five clips),
read and run with only its sculpt + file paths swapped, and HER OWN IDLE spliced in (the art's pose, M250: a pose over a prop):
  leparkor   stands up on her hind feet (root turned STAND about her rump) in a fighter's guard, bouncing, one snap kick mid-cycle
  leparaya   stands up, arms spread wide, swaying side to side (the dancer)
  brontis    stands up leaning into a sprint, arms pumping, ears back
  leparceth  sits up with her eyes shut and her paws together, HOVERING (HOVER glb off the ground every key, a slow bob)
walk / run / sit / lie stay the live Leparc's (hops, bounds, grooming, the loaf). Steps in at rigcore.write: her AURA part (energy) rides
the bone the sculpt named for each piece (<form>-aura.json, in vertex order).
Metrics add aura_tris / body_verts / glb_long / glb_tall / idle_top_max / idle_head_y / idle_lowest / all_lowest_with_aura_glb.
    /tmp/vulnyx-spike/venv/bin/python rig_leparcaw.py <form>     -> ../<form>-rigged.glb + ../<form>-metrics.json"""
import sys, os, json, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.dont_write_bytecode = True
AW = sys.argv[1]; os.environ['LEPAURAW_FORM'] = AW; sys.path.insert(0, HERE)
import sculpt_lepauraw as SA
import rigcore as K
OUTD = os.path.abspath(os.path.join(HERE, '../build')); GIN = os.path.join(OUTD, f'{AW}.glb'); GOUT = os.path.join(OUTD, f'{AW}-rigged.glb'); MOUT = os.path.join(OUTD, f'{AW}-metrics.json')
RL = os.path.join(SA.M202, 'rig_lep.py'); src = open(RL).read()
GS = .7; amin = min(float(P_[:, 1].min()) for P_, *_ in SA.AURA); GLIFT = round(max(0., .03 - SA.GLOWJ[1] - GS * (amin - SA.GLOWJ[1])), 4)
if SA.BIPED: GS, GLIFT = 1., 0.   # v2 standing forms: their aura rides full size in every clip, kept off the floor by gait_lepauraw.aura_keep
GLOW = "SK['glow'] = ('root', (0, .17, -.03))\n"   # her aura bone (SA.GLOWJ), a root child: no body weight
IDLE = f'''
BIPED = {SA.BIPED!r}
STAND, PIVOT, HOVER, AW, GS, GLIFT = {SA.STAND!r}, np.array({tuple(float(v) for v in SA.PIVOT)!r}), {SA.HOVER!r}, {AW!r}, {GS!r}, {GLIFT!r}
def idle(u):
    """M244 sheet 35: her own pose (the locked art's): Lepaurok's guard, Lepaurelle's dance, Lepauris's leap, Aurun sat in her moon"""
    p = Pose(SK); br = np.sin(TAU * u * 3); sw = 0.; bob = 0.; pitch = 0.
    if AW == 'lepaurelle': sw = .30 * np.sin(TAU * u * 2)
    if AW == 'lepaurok': bob = .010 * abs(np.sin(TAU * u * 4))
    if AW == 'aurun': bob = .012 * np.sin(TAU * u * 2)
    if AW == 'lepauris': bob = .030 * np.sin(TAU * u * 2); pitch = .06 * np.sin(TAU * u * 2 + .6)
    Rr = ry(sw) @ rx(STAND + pitch); p.R['root'] = Rr; p.T['root'] = PIVOT - Rr @ PIVOT; p.R['glow'] = rx(-STAND - pitch); breathe(p, br)
    if BIPED: p.T['root'] = p.T['root'] - np.array([0, 1.5 * bob, 0]); bob = 0.   # v2: she bounces on her knees, feet planted
    hk = -STAND * .45 if AW != 'lepauris' else -STAND * .75
    lk = pulse(u, .14, .20, .34, .40); p.rot('neck', rx(hk), ry(.12 * lk)); p.rot('head', rx(hk + .01 * br), ry(.18 * lk))
    el = pulse(u, .22, .26, .36, .40); ears(p, .25 * el, -.15 * el, 0, .05 * np.sin(TAU * u * 2))
    twitch(p, max(pulse(u, .03, .05, .30, .33), .3), u); lids(p, blink(u, .09, .40, .62))
    kick = 0.
    for s, x in (('l', 1), ('r', -1)):
        if AW == 'lepaurok':                                                               # a brawler's guard: orbs held out to her sides
            pu = pulse(u, .30, .36, .46, .52) * (s == 'l'); p.rot('arm_' + s, rx((-.10 if BIPED else .35) - .5 * pu), rz(x * ((.80 if BIPED else .55) + .1 * np.sin(TAU * u * 2)))); p.rot('paw_' + s, *((rz(-x * .55), rx(-.5)) if BIPED else (rx(.3),)))
        elif AW == 'lepaurelle':                                                           # a dancer: one arm up, one out, a slow wave through them
            up = (s == 'l'); p.rot('arm_' + s, rx(.3 if up else .8), rz(x * ((2.1 if up else 1.25) + .18 * np.sin(TAU * u * 2 + x)))); p.rot('paw_' + s, rz(x * .4 * np.sin(TAU * u * 4)))
        elif AW == 'lepauris':                                                             # mid-leap: forepaws tucked forward under her chin
            p.rot('arm_' + s, rx(-1.0 + .15 * np.sin(TAU * u * 2))); p.rot('paw_' + s, rx(.6)); ears(p, -.70, -.70, .25)
        else:                                                                              # Aurun: paws down in front, calm
            p.rot('arm_' + s, rx(.10), rz(-x * .10))
    if AW == 'lepauris':                                                                   # hind legs stretched back behind her
        for s in ('l', 'r'): foot(p, s, -.16, .06, 0, rx(1.1))
    else:
        foot(p, 'l', -.08 if STAND else 0); foot(p, 'r', -.08 if STAND else 0)
    if AW == 'lepaurelle': foot(p, 'r', *((-.07, .07, .02, rx(.7)) if BIPED else (-.04, .05, .02, rx(-.4))))   # v2: the lifted foot pointed behind her                        # up on one toe, the other foot lifted
    p.rot('tail', ry(.12 * np.sin(TAU * u * 2)))
    return ground(p, HOVER + bob)
def _glow(fn):
    """the other clips (her live hops / grooming / loaf): the aura drawn round her stood-up pose rides smaller (GS) and lifted (GLIFT) clear of the ground"""
    def g(u):
        p = fn(u); p.S['glow'] = GS; p.T['glow'] = np.array([0, GLIFT, 0]); return p
    return g
if not BIPED: walk, run, sit, lie = _glow(walk), _glow(run), _glow(sit), _glow(lie)
'''
for a, b in (("FORM = sys.argv[1]; F = importlib.import_module('sculpt_' + FORM); S = F.S", "FORM = 'lepaura'; S = SA.S"),
             ("D = os.path.join(HERE, '..'); ", "src = BIPFIX(src); src = src.replace('clips, T, R = {}, {}, {}', IDLE + '\\nclips, T, R = {}, {}, {}'); assert IDLE in src; src = src.replace('J = lambda b: np.array(SK[b][1]); nb = list(SK)', GLOW + 'J = lambda b: np.array(SK[b][1]); nb = list(SK)'); assert GLOW in src; D = OUTD; "),
             ("GLB_IN=os.path.join(D, f'{FORM}.glb'), GLB_OUT=os.path.join(D, f'{FORM}-rigged.glb'), MET_OUT=os.path.join(D, f'{FORM}-metrics.json'))",
              "GLB_IN=GIN, GLB_OUT=GOUT, MET_OUT=MOUT)")):
    assert src.count(a) == 1, a; src = src.replace(a, b)
def BIPFIX(src):
    """v2 (11-30): the two STANDING forms get their own joints on the base Lepara rig source: hips / chest / neck / tail / arms moved onto
    the standing body, and each hind leg THREE bones (thigh_ hip -> shin_ knee -> foot_ ankle; + shin_l / shin_r = 23 bones with glow),
    the leg skinned on the sculpt's leg field; then her standing clips (gait_lepauraw.py) spliced in. Lepauris + Aurun: untouched."""
    if not SA.BIPED: return src
    B = SA.BIP; f = lambda v: '(%s)' % ', '.join('%.4f' % float(c) for c in v); xs = lambda v: '(x * %.4f, %.4f, %.4f)' % tuple(float(c) for c in v)
    toe = SA.V3(*B['FOOT'][0]) + SA.V3(0, -.6 * B['FOOT'][1][1], .9 * B['FOOT'][1][2])
    for a, b in (("'hips': ('root', (0, .17, -.03)), 'chest': ('hips', (0, .32, .01)), 'neck': ('chest', (0, .40, .03))",
                  "'hips': ('root', %s), 'chest': ('hips', %s), 'neck': ('chest', %s)" % (f(B['hips']), f(B['chest']), f(B['neck']))),
                 ("'tail': ('hips', (0, .10, -.22))}", "'tail': ('hips', %s)}" % f(B['tail'])),
                 ("SK['arm_' + s] = ('chest', (x * .165, .33, .07)); SK['paw_' + s] = ('arm_' + s, (x * .142, .24, .19))",
                  "SK['arm_' + s] = ('chest', %s); SK['paw_' + s] = ('arm_' + s, %s)" % (xs(B['SH']), xs(B['HAND']))),
                 ("SK['thigh_' + s] = ('hips', (x * .15, .13, -.03)); SK['foot_' + s] = ('thigh_' + s, (x * .13, .036, .12))",
                  "SK['thigh_' + s] = ('hips', %s); SK['shin_' + s] = ('thigh_' + s, %s); SK['foot_' + s] = ('shin_' + s, %s)" % (xs(B['HIP']), xs(B['KNEE']), xs(B['ANKLE']))),
                 ("('hips', (0, .04, -.03), (0, .22, -.03), .26, g(bod))", "('hips', %s, %s, %.3f, g(bod))" % (f(B['cap_hips'][0]), f(B['cap_hips'][1]), B['cap_hips'][2])),
                 ("('chest', (0, .28, .01), (0, .38, .03), .20, g(bod))", "('chest', %s, %s, %.3f, g(bod))" % ((f(B['cap_chest'][0]), f(B['cap_chest'][1]), B['cap_chest'][2]) if 'cap_chest' in B else ('(0, .28, .01)', '(0, .38, .03)', .20))),
                 ("('neck', (0, .39, .03), (0, .44, .05), .12, g(bod | hed))", "('neck', %s, %s, %.3f, g(bod | hed))" % ((f(B['cap_neck'][0]), f(B['cap_neck'][1]), B['cap_neck'][2]) if 'cap_neck' in B else ('(0, .39, .03)', '(0, .44, .05)', .12))),
                 ("('tail', J('tail'), (0, .085, -.43), .10, g(tl))", "('tail', J('tail'), J('tail') + (0, .10, -.26), .10, g(tl))"),
                 ("('thigh_' + s, J('thigh_' + s), J('thigh_' + s) + (0, -.05, .07), .12, g(bod & sd)), ('foot_' + s, J('foot_' + s), J('foot_' + s) + (0, 0, .14), .09, g(ft & sd))",
                  "('thigh_' + s, J('thigh_' + s), J('shin_' + s), %.3f, g(ft & sd)), ('shin_' + s, J('shin_' + s), J('foot_' + s), %.3f, g(ft & sd)), ('foot_' + s, J('foot_' + s), np.array(%s) * X, %.3f, g(ft & sd))"
                  % (B['RT'][0] * 1.1, B['RS'][0] * 1.1, f(toe), B['FOOT'][1][1] * 2.2)),
                 ("RIG.append((len(B) - 1, g(ft & sd & (V0[:, 1] < .035))))", "RIG.append((len(B) - 1, g(ft & sd & (V0[:, 1] < %.4f))))" % (B['FL'] + .035)),
                 ("so = np.where((pos[:, 1] < .03) &", "so = np.where((pos[:, 1] < pos[:, 1].min() + .03) &"),
                 ("for k in np.linspace(.002, G['duty'] - .002, 24): t = k * T[c]", "for k in np.linspace(.002, G['duty'] - .002, 24) + G['start']['foot_' + fs]: t = (k % 1) * T[c]"),
                 ("clips, T, R = {}, {}, {}", "BIP = {'FL': %r, 'HIP': %r}\n" % (float(B['FL']), tuple(float(c) for c in B['HIP']))
                  + open(os.path.join(HERE, 'gait_lepauraw.py')).read() + "\nclips, T, R = {}, {}, {}")):
        assert src.count(a) == 1, a; src = src.replace(a, b)
    return src
STATS = {}
_write = K.write
def write(path, parts, sk, clips, fps):
    nb = list(sk); A = K.Glb(GIN).meshes()['aura']; aP = A['POSITION'].astype(float); aw = np.zeros((len(aP), len(nb))); o = 0
    for n, bone in json.load(open(GIN.replace('.glb', '-aura.json'))): aw[o:o + n, nb.index(bone)] = 1; STATS[bone] = STATS.get(bone, 0) + n; o += n
    assert o == len(aP) and (aw.sum(1) > .99).all(), 'every aura vertex on a bone'
    return _write(path, dict(parts, aura=dict(A, W=aw)), sk, clips, fps)
K.write = write
sys.argv = [RL, 'lepaura']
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
