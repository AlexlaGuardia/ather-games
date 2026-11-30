"""IDLE-PROPS s2 (M314, WIRED): Voltowrak's idle_bolts with a POSE on the strike, written to the live glb.
    python3 build_idle_bolts_s2.py [<rigged.glb in>] [<out.glb>]
s1 (build_idle_prop.py) proved the prop: her stripped ground lightning on five bolt bones b_bolt0..4 (rest scale 1e-3 = away in every
other clip), summoned at 2.3 s, re-struck at 3.55 s, drawn back up by 5.1 s. s2 changes three things:
  1 POSE (Alex 11-30 "a crouch or wing-flare on the strike, pose over prop"): she gathers (1.9 -> 2.3 s: pelvis drops, chest + head dip),
    FLARES on the strike (wings thrown up and out, tips flicked, tail up), pulses on the re-strike, and settles back as the bolts are drawn
    away (4.6 -> 5.7 s). Her feet stay where the idle puts them: the legs are solved (2-bone pitch IK on hip + shin, foot re-aimed to the
    idle's world rotation) every key, so a crouch bends her knees instead of sinking her soles.
  2 the bolts are merged INTO her 'aura' mesh (the game draws body / eyes / the glow part only, spirit-rig-body makeRigBody), so they wear
    her aura's glow material; her aura's old vertices come first and unchanged.
  3 written straight to public/open/spirits/voltowrak-rigged.glb (src = the m244 sheet-10 glb): the old BIN is kept as a byte prefix.
Outside the pose window every bone is the live idle exactly (modified bones keep idle's own key times + the 30 fps grid, slerp-sampled)."""
import sys, os, json, struct, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(HERE, '..'); R = os.path.join(HERE, '../../../..')
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(R, 'docs/looks/m244-voltowl-2026-11-28/voltowrak-rigged.glb')
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(R, 'public/open/spirits/voltowrak-rigged.glb')
PROP = os.path.join(R, 'docs/looks/prop-library-2026-11-29/voltowrak-ground-lightning.glb')
FPS, GROUND, REST = 30, 0.006, 1e-3
RNG = np.random.default_rng(127)
# pose dials (glb units / radians)
DROP, HUNCH, CHEST, HEAD, FLARE, SWEEP, TIP, TAIL = 0.034, 0.10, 0.10, 0.22, 0.50, 0.16, 0.35, 0.22

def rd(p):
    b = open(p, 'rb').read(); jl = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + jl]); o = 20 + jl
    bl = struct.unpack('<I', b[o:o + 4])[0]; return j, bytearray(b[o + 8:o + 8 + bl])
def acc(j, bin_, i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
    dt = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}[a['componentType']]
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0); return np.frombuffer(bin_, dt, a['count'] * n, o).reshape(a['count'], n).copy()

# ---- quaternions (x, y, z, w) ----
def qmul(a, b):
    ax, ay, az, aw = a; bx, by, bz, bw = b
    return np.array([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz])
def qinv(a): return np.array([-a[0], -a[1], -a[2], a[3]])
def qrot(q, v): return qmul(qmul(q, np.array([*v, 0.0])), qinv(q))[:3]
def qax(axis, ang): axis = np.asarray(axis, float); return np.array([*(axis * np.sin(ang / 2)), np.cos(ang / 2)])
def slerp(a, b, u):
    d = np.dot(a, b)
    if d < 0: b, d = -b, -d
    if d > 0.9995: q = a + u * (b - a); return q / np.linalg.norm(q)
    th = np.arccos(d); return (np.sin((1 - u) * th) * a + np.sin(u * th) * b) / np.sin(th)
def sample(times, vals, t, rot):
    k = int(np.clip(np.searchsorted(times, t, 'right') - 1, 0, len(times) - 2)); u = float(np.clip((t - times[k]) / (times[k + 1] - times[k]), 0, 1))
    return slerp(vals[k], vals[k + 1], u) if rot else vals[k] + u * (vals[k + 1] - vals[k])

J, BIN = rd(SRC); PJ, PB = rd(PROP)
NI = {n.get('name'): i for i, n in enumerate(J['nodes'])}
pp = PJ['meshes'][0]['primitives'][0]; P = acc(PJ, PB, pp['attributes']['POSITION']); C = acc(PJ, PB, pp['attributes']['COLOR_0']); F = acc(PJ, PB, pp['indices']).reshape(-1, 3)
par = np.arange(len(P))
def f_(x):
    while par[x] != x: par[x] = par[par[x]]; x = par[x]
    return x
for a, b, c in F:
    for u, w in ((a, b), (b, c)):
        ru, rw = f_(u), f_(w)
        if ru != rw: par[ru] = rw
lab = np.array([f_(i) for i in range(len(P))]); comps = np.unique(lab)
cent = {c: P[lab == c].mean(0) for c in comps}; ang = {c: np.arctan2(cent[c][2], cent[c][0]) for c in comps}
size = sorted(comps, key=lambda c: -np.ptp(P[lab == c], 0).max()); mains = size[:5]
def adist(a, b): d = abs(a - b) % (2 * np.pi); return min(d, 2 * np.pi - d)
bolt_of = {c: min(range(5), key=lambda k: adist(ang[c], ang[mains[k]])) for c in comps}
vb = np.array([bolt_of[c] for c in lab])

sk = J['skins'][0]; ibm_i = sk['inverseBindMatrices']; IBM = acc(J, BIN, ibm_i).reshape(-1, 4, 4)
root = NI['b_root']; assert sk['joints'][0] == root and not J['nodes'][root].get('rotation') and np.allclose(IBM[0], np.eye(4), atol=1e-6)
tops, bots = [], []
for k in range(5):
    q = P[vb == k]; t = q[np.argmax(q[:, 1])].copy(); tops.append(t); bots.append(q[:, 1].min())
nb0 = len(J['nodes']); nj0 = len(sk['joints']); new_ibm = []
for k in range(5):
    J['nodes'].append({'name': f'b_bolt{k}', 'translation': [float(x) for x in tops[k]], 'scale': [REST] * 3})
    J['nodes'][root].setdefault('children', []).append(nb0 + k); sk['joints'].append(nb0 + k)
    m = np.eye(4, dtype=np.float32); m[:3, 3] = -tops[k]; new_ibm.append(m.T)
SY = [(tops[k][1] - GROUND) / (tops[k][1] - bots[k]) for k in range(5)]

def put(arr, target=None):
    global BIN
    while len(BIN) % 4: BIN.append(0)
    o = len(BIN); BIN += arr.tobytes(); v = {'buffer': 0, 'byteOffset': o, 'byteLength': arr.nbytes}
    if target: v['target'] = target
    J['bufferViews'].append(v); return len(J['bufferViews']) - 1
def add_acc(arr, ctype, typ, target=None, norm=False, mm=False):
    a = {'bufferView': put(arr, target), 'componentType': ctype, 'count': len(arr), 'type': typ}
    if norm: a['normalized'] = True
    if mm: a['min'] = [float(x) for x in arr.reshape(len(arr), -1).min(0)]; a['max'] = [float(x) for x in arr.reshape(len(arr), -1).max(0)]
    J['accessors'].append(a); return len(J['accessors']) - 1

IBM2 = np.concatenate([acc(J, BIN, ibm_i).astype(np.float32), np.array(new_ibm, np.float32).reshape(5, 16)])
sk['inverseBindMatrices'] = add_acc(IBM2, 5126, 'MAT4')
N = np.zeros_like(P); fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
for i in range(3): np.add.at(N, F[:, i], fn)
N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
# ---- merge the bolts into her aura mesh (her aura first, unchanged) ----
am = J['meshes'][J['nodes'][NI['aura']]['mesh']]; ap = am['primitives'][0]; assert len(am['primitives']) == 1
A = {k: acc(J, BIN, v) for k, v in ap['attributes'].items()}; AI = acc(J, BIN, ap['indices']).reshape(-1); na = len(A['POSITION'])
JNT = np.zeros((len(P), 4), np.uint8); JNT[:, 0] = nj0 + vb; WGT = np.zeros((len(P), 4), np.uint8); WGT[:, 0] = 255
assert A['COLOR_0'].dtype == np.uint8 and A['COLOR_0'].shape[1] == 4 and A['JOINTS_0'].dtype == np.uint8 and A['WEIGHTS_0'].dtype == np.uint8
ap['attributes'] = {'POSITION': add_acc(np.concatenate([A['POSITION'], P]).astype(np.float32), 5126, 'VEC3', 34962, mm=True),
                    'COLOR_0': add_acc(np.concatenate([A['COLOR_0'], C.astype(np.uint8)]), 5121, 'VEC4', 34962, norm=True),
                    'JOINTS_0': add_acc(np.concatenate([A['JOINTS_0'], JNT]), 5121, 'VEC4', 34962),
                    'WEIGHTS_0': add_acc(np.concatenate([A['WEIGHTS_0'], WGT]), 5121, 'VEC4', 34962, norm=True),
                    'NORMAL': add_acc(np.concatenate([A['NORMAL'], N]).astype(np.float32), 5126, 'VEC3', 34962)}
assert na + len(P) < 65535
ap['indices'] = add_acc(np.concatenate([AI.astype(np.uint16), (F.reshape(-1) + na).astype(np.uint16)]), 5123, 'SCALAR', 34963)

# ---- the clip ----
idle = next(a for a in J['animations'] if a['name'] == 'idle'); T = float(J['accessors'][idle['samplers'][0]['input']]['max'][0])
tg = np.round(np.arange(0, T * FPS + 1) / FPS, 6); tg[-1] = T
ease = lambda x: 1 - (1 - np.clip(x, 0, 1)) ** 3
smooth = lambda x: (lambda c: c * c * (3 - 2 * c))(np.clip(x, 0, 1))
S_ON, S_GROW, RESTRIKE, S_OFF, S_PULL = 2.30, 0.12, 3.55, 4.70, 0.22
def crouch(t): return smooth((t - 1.90) / 0.40) * (1 - smooth((t - 4.60) / 1.10))                 # gather before the strike, settle as they go
def flare(t):                                                                                     # thrown open on the strike, a kick on the re-strike
    up = ease((t - 2.22) / 0.20) * (1 - smooth((t - 4.55) / 1.15)); kick = 0.25 * np.exp(-((t - RESTRIKE) * 9) ** 2)
    return np.clip(up * (0.9 + 0.1 * np.cos((t - 2.42) * 5.0) * (t > 2.42) * (t < 4.5)) + kick * (up > 0.3), 0, 1.25)
WIN = (1.85, 5.80)
# idle tracks per (bone, path)
tr = {}
for c in idle['channels']:
    s = idle['samplers'][c['sampler']]; tr[(c['target']['node'], c['target']['path'])] = (acc(J, BIN, s['input'])[:, 0].astype(float), acc(J, BIN, s['output']).astype(float))
ti_idle = next(iter(tr.values()))[0]
tt = np.unique(np.round(np.concatenate([ti_idle, tg]), 6))       # idle's own keys + the 30 fps grid
def local(node, path, t):
    if (node, path) in tr: return sample(*tr[(node, path)], t, path == 'rotation')
    n = J['nodes'][node]; return np.array(n.get('rotation', [0, 0, 0, 1]) if path == 'rotation' else n.get('translation', [0, 0, 0]), float)
def world(chain, t, over):
    q, p = np.array([0, 0, 0, 1.0]), np.zeros(3)
    for nd in chain:
        lt = over.get((nd, 'translation'), local(nd, 'translation', t)); lr = over.get((nd, 'rotation'), local(nd, 'rotation', t))
        p = p + qrot(q, lt); q = qmul(q, lr)
    return p, q
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
pel, chest, neck, head, tail = NI['b_pelvis'], NI['b_chest'], NI['b_neck'], NI['b_head'], NI['b_tail1']
out = {}   # (node, path) -> list of values over tt
def push(k, v): out.setdefault(k, []).append(np.asarray(v, float))
ik_err = 0.0
for t in tt:
    c, f = float(crouch(t)), float(flare(t)); ov = {}
    pt = np.array(J['nodes'][pel]['translation'], float) + np.array([0, -DROP * c, 0.010 * c])
    ov[(pel, 'translation')] = pt; ov[(pel, 'rotation')] = qax(X, HUNCH * c)
    ov[(chest, 'rotation')] = qmul(local(chest, 'rotation', t), qax(X, CHEST * c - 0.05 * f))
    ov[(neck, 'rotation')] = qmul(local(neck, 'rotation', t), qax(X, 0.4 * HEAD * c))
    ov[(head, 'rotation')] = qmul(local(head, 'rotation', t), qax(X, 0.6 * HEAD * c + 0.08 * f))
    ov[(tail, 'rotation')] = qmul(local(tail, 'rotation', t), qax(X, -TAIL * f))
    for s, sg in (('l', 1), ('r', -1)):
        w1, w4 = NI[f'b_wing1_{s}'], NI[f'b_wing4_{s}']
        ov[(w1, 'rotation')] = qmul(local(w1, 'rotation', t), qmul(qax(Z, sg * FLARE * f), qax(Y, -sg * SWEEP * f)))
        ov[(w4, 'rotation')] = qmul(local(w4, 'rotation', t), qax(Z, sg * TIP * f))
        lg, sh, ft = NI[f'b_leg_{s}'], NI[f'b_shin_{s}'], NI[f'b_foot_{s}']; ch = [root, pel, lg, sh, ft]
        tp, tq = world(ch, t, {})                                           # where the live idle puts her foot, and how it is turned
        base = {k: v for k, v in ov.items() if k[0] in (pel,)}
        def fk(ab):
            o = dict(base); o[(lg, 'rotation')] = qmul(local(lg, 'rotation', t), qax(X, ab[0])); o[(sh, 'rotation')] = qmul(local(sh, 'rotation', t), qax(X, ab[1])); return o
        ab = np.array([-0.3, 0.6]) if c > 1e-6 else np.zeros(2)          # knee forward (her shin hangs forward of the hip); a straight leg is singular
        res = lambda x: world(ch, t, fk(x))[0] - tp
        for _ in range(60):                                                 # damped Gauss-Newton on hip + shin pitch, with backtracking
            r = res(ab); e0 = np.linalg.norm(r)
            if e0 < 1e-7: break
            Jm = np.stack([(res(ab + d) - r) / 1e-6 for d in (np.array([1e-6, 0]), np.array([0, 1e-6]))], 1)
            step = np.linalg.solve(Jm.T @ Jm + 1e-6 * np.eye(2), Jm.T @ r); lam = 1.0
            while lam > 1e-3 and np.linalg.norm(res(ab - lam * step)) >= e0: lam /= 2
            ab = ab - lam * step
        o = fk(ab); ik_err = max(ik_err, float(np.linalg.norm(world(ch, t, o)[0] - tp)))
        ov[(lg, 'rotation')] = o[(lg, 'rotation')]; ov[(sh, 'rotation')] = o[(sh, 'rotation')]
        _, sq = world([root, pel, lg, sh], t, o); ov[(ft, 'rotation')] = qmul(qinv(sq), tq)   # the foot keeps the idle's world turn
    for k, v in ov.items(): push(k, v)
inwin = (tt > WIN[0]) & (tt < WIN[1])
an = {'name': 'idle_bolts', 'channels': [], 'samplers': []}
tti = add_acc(tt.astype(np.float32), 5126, 'SCALAR', mm=True)
for c in idle['channels']:                                              # untouched bones: the live idle's own accessors
    key = (c['target']['node'], c['target']['path'])
    if key in out: continue
    an['samplers'].append(dict(idle['samplers'][c['sampler']])); an['channels'].append({'sampler': len(an['samplers']) - 1, 'target': dict(c['target'])})
for (nd, path), vals in out.items():
    v = np.array(vals, np.float32)
    if path == 'rotation':
        for i in range(1, len(v)):
            if np.dot(v[i], v[i - 1]) < 0: v[i] = -v[i]
    an['samplers'].append({'input': tti, 'output': add_acc(v, 5126, 'VEC4' if path == 'rotation' else 'VEC3'), 'interpolation': 'LINEAR'})
    an['channels'].append({'sampler': len(an['samplers']) - 1, 'target': {'node': nd, 'path': path}})
# bolts (as s1)
t = tg.astype(np.float32); ti = add_acc(t, 5126, 'SCALAR', mm=True); order = RNG.permutation(5); env_all = []
for k in range(5):
    on = S_ON + .07 * order[k]; off = S_OFF + .06 * order[k]
    g = ease((t - on) / S_GROW) * (1 - ease((t - off) / S_PULL))
    rs = 1 - .85 * np.exp(-((t - (RESTRIKE + .03 * order[k])) * 30) ** 2)
    crack = np.where(g > .999, .9 + .1 * RNG.random(len(t)), 1.0)
    s = g * rs * crack; s = np.maximum(s, REST); s[0] = s[-1] = REST; env_all.append(s)
    sc = np.stack([s, s * SY[k], s], 1).astype(np.float32)
    yaw = np.where(g > .02, RNG.uniform(-.14, .14, len(t)), 0.0); yaw[0] = yaw[-1] = 0
    rot = np.stack([0 * yaw, np.sin(yaw / 2), 0 * yaw, np.cos(yaw / 2)], 1).astype(np.float32)
    for path, arr in (('scale', sc), ('rotation', rot)):
        an['samplers'].append({'input': ti, 'output': add_acc(arr, 5126, 'VEC3' if path == 'scale' else 'VEC4'), 'interpolation': 'LINEAR'})
        an['channels'].append({'sampler': len(an['samplers']) - 1, 'target': {'node': nb0 + k, 'path': path}})
J['animations'].append(an)

J['buffers'][0]['byteLength'] = len(BIN)
while len(BIN) % 4: BIN.append(0)
js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
blob = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(BIN)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(BIN), 0x004E4942) + bytes(BIN)
open(OUT, 'wb').write(blob)
J0, B0 = rd(SRC); assert BIN[:len(B0)] == B0, 'old BIN changed'
meta = dict(src=os.path.relpath(SRC, R), out=os.path.relpath(OUT, R), clip='idle_bolts', dur_s=T, bolts_in='aura', aura_verts=[na, na + len(P)], prop_tris=int(len(F)),
            bones_before=nj0, bones_after=len(sk['joints']), glb_bytes=len(blob), src_bytes=os.path.getsize(SRC), pose_window_s=list(WIN), ik_err_glb=ik_err,
            dials=dict(drop=DROP, hunch=HUNCH, chest=CHEST, head=HEAD, flare=FLARE, sweep=SWEEP, tip=TIP, tail=TAIL), posed=sorted(J['nodes'][k[0]]['name'] + '.' + k[1] for k in out),
            outside_window_keys=int((~inwin).sum()), y_stretch=[round(float(x), 3) for x in SY], visible_frac=round(float(np.mean(np.max(env_all, 0) > .02)), 3))
json.dump(meta, open(os.path.join(D, 'voltowrak-idle-bolts-s2.json'), 'w'), indent=1); print(json.dumps(meta))
