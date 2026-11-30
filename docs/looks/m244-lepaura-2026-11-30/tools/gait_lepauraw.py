"""M244 sheet 35 v2 (11-30, hub look: Lepaurok + Lepaurelle read as a round hare sat up on stub legs; the art draws long-legged STANDING
figures): THEIR OWN STANDING CLIPS. rig_lepauraw.py splices this file into the base Lepara rig (after its pose helpers, before its clip
loop, before her own idle) for the two BIPED forms only, with `BIP = {...}` (the sculpt's leg joints) written above it. The base's
stub `foot` (one bone drawn out up to 2.7x) is replaced by a TWO-BONE leg, NO stretch: thigh_ (hip) -> shin_ (knee, bends forward) ->
foot_ (ankle) + a long flat hare foot. Bind space: her soles rest on y = FL (below the old floor); every clip grounds her (root up).
  walk  an upright walk, feet alternating (each planted for `duty`), a small bob, arms swinging against the legs
  run   the same, longer stride, a float between steps, leaning in, ears back
  sit   sat down on her rump, knees up, feet out in front, paws on her knees, looks about, blinks
  lie   asleep sat down, slumped forward over her knees, ears laid back, lids shut
Her idle (rig_lepauraw IDLE) calls this `foot` too, and `ground` here also keeps her aura (glow bone) off the floor."""
FL = BIP['FL']
def foot(p, s, z=0, y=0, x=0, R=np.eye(3)):
    """the ankle to its rest spot + (x, y, z) in the world (y raised so the turned sole stays on her floor), the foot turned R, knee forward"""
    f, t, sh = 'foot_' + s, 'thigh_' + s, 'shin_' + s; j = J(f); sx = 1 if s == 'l' else -1
    c = max(0., SOLE[s][:, 1].min() - (SOLE[s] @ R.T)[:, 1].min()); T = np.array([j[0] + sx * x, j[1] + max(y, c), j[2] + z])
    A = p.glob(t)[1]; L = np.linalg.norm(J(sh) - J(t)) + np.linalg.norm(j - J(sh)); D = np.linalg.norm(T - A); ST.append(D / L)
    if D > .995 * L: T = A + (T - A) * (.995 * L / D)                                     # past her reach: the foot stops short (no stretch)
    p.leg(t, sh, f, T, R, bend=(0, 0, 1), maxstretch=1.0)
_AJ = json.load(open(GLB_IN.replace('.glb', '-aura.json'))); _AP = K.Glb(GLB_IN).meshes()['aura']['POSITION'].astype(float); _o = 0; _GA = []
for _n, _b in _AJ:
    if _b == 'glow': _GA.append(_AP[_o:_o + _n])
    _o += _n
_GA = np.vstack(_GA) if _GA else np.zeros((0, 3))
def aura_keep(p, floor=.004):
    if len(_GA):
        R, A = p.glob('glow'); y = ((_GA - J('glow')) @ R.T + A)[:, 1].min()
        if y < floor: p.T['glow'] = p.T['glow'] + p.glob('root')[0].T @ np.array([0, floor - y, 0])
    return p
_ground = ground
def ground(p, aim=0): return aura_keep(_ground(p, aim))
WALK = dict(v=.6, duty=.62, reach=.075, n=32, lift=.050, drop=.014, bob=.008, start={'foot_l': 0., 'foot_r': .5})
RUN = dict(v=2.8, duty=.38, reach=.125, n=30, lift=.085, drop=.040, bob=.018, start={'foot_l': 0., 'foot_r': .5})
def gait(u, G, lean, earb, arm):
    """each foot on its own half of the cycle: planted for `duty` (sliding back +reach -> -reach under her), then lifted and swung forward"""
    p = Pose(SK); k = u % 1; d = G['duty']; r = G['reach']
    p.T['root'] = np.array([0, -G['drop'] - G['bob'] * np.cos(TAU * 2 * k), 0]); p.R['root'] = rx(lean) @ rz(.025 * np.sin(TAU * k))
    p.rot('chest', ry(-.10 * np.sin(TAU * k))); p.rot('neck', rx(-lean * .5), ry(.05 * np.sin(TAU * k))); p.rot('head', rx(-lean * .4 + .03 * np.sin(TAU * 2 * k)))
    ears(p, -earb, -earb, .3 * earb, .03); p.rot('tail', ry(.15 * np.sin(TAU * k)), rx(.05 * np.cos(TAU * 2 * k)))
    for s, x in (('l', 1), ('r', -1)):
        q = (k - G['start']['foot_' + s]) % 1
        if q < d: foot(p, s, r * (1 - 2 * q / d), 0, .004)
        else: w = (q - d) / (1 - d); foot(p, s, -r + 2 * r * sm(0, 1, w), G['lift'] * np.sin(np.pi * w), .004, rx(.45 * np.sin(np.pi * w)))
        p.rot('arm_' + s, rx(x * arm * np.cos(TAU * k)), rz(x * .12)); p.rot('paw_' + s, rx(-.25))
    p.T['root'] = p.T['root'] + np.array([0, -FL, 0])                                      # up onto the floor (rotations only above: feet move with her)
    l = low(p)
    if l < 0: p.T['root'] = p.T['root'] + np.array([0, -l, 0])
    return aura_keep(p)
walk = lambda u: gait(u, WALK, .03, .08, .35)
run = lambda u: gait(u, RUN, .16, .55, .75)
DROP = (BIP['HIP'][1] - FL) * .80
def sit(u):
    """sat down on her rump, knees up, feet out in front, paws on her knees; looks about, an ear flick, blinks"""
    p = Pose(SK); br = np.sin(TAU * u * 2); p.T['root'] = np.array([0, -DROP, -.03]); p.R['root'] = rx(-.10); breathe(p, br)
    lk = pulse(u, .20, .28, .50, .58); p.rot('chest', rx(.06)); p.rot('neck', rx(.04), ry(.20 * lk)); p.rot('head', rx(.06 + .02 * br), ry(.24 * lk), rz(.10 * pulse(u, .62, .66, .74, .78)))
    ears(p, .20 * pulse(u, .66, .70, .76, .80), -.05, 0, .05 * np.sin(TAU * u)); lids(p, blink(u, .12, .45, .86)); twitch(p, .35, u, 22)
    for s, x in (('l', 1), ('r', -1)): p.rot('arm_' + s, rx(-.85), rz(-x * .10)); p.rot('paw_' + s, rx(.35)); foot(p, s, .15, 0, .01)
    p.rot('tail', ry(.25 + .05 * np.sin(TAU * u * 2)))
    return ground(p, 0)
def lie(u):
    """asleep sat down: slumped forward over her knees, head low, ears laid back down her back, lids shut, a slow breath"""
    p = Pose(SK); br = np.sin(TAU * u); p.T['root'] = np.array([0, -DROP * 1.04, -.03]); p.R['root'] = rx(-.06); p.T['chest'] = np.array([0, .004 * br, 0])
    p.rot('chest', rx(.22)); p.rot('neck', rx(.30)); p.rot('head', rx(.20 + .01 * br), rz(.06)); ears(p, -1.6, -1.55, .4, -.1); lids(p, 1)
    for s, x in (('l', 1), ('r', -1)): p.rot('arm_' + s, rx(-.55), rz(-x * .15)); p.rot('paw_' + s, rx(.4)); foot(p, s, .17, 0, .015)
    p.rot('tail', ry(.40))
    return ground(p, 0)
