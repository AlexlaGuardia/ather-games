"""IDLE-PROPS M314 roll-out #2: Luminthar's idle_forks (her stripped lightning forks summoned, crackled, put away), written to the live glb.
    python3 build_idle_forks_luminthar.py [<rigged.glb in>] [<out.glb>]
Same pattern as build_idle_bolts_s2.py (Voltowrak): the prop (docs/looks/prop-library-2026-11-29/luminthar-lightning-forks.glb, her own
seven forks + a branch each, in her frame) rides seven new bones b_fork0..6, children of b_hips (the forks were rigid on her hips), REST
scale 1e-3 so every other clip keeps them away; the forks are merged INTO her 'aura' mesh (the game draws body / eyes / the glow part only),
her aura's old vertices (her lamp) first and unchanged. Clip `idle_forks` = TWO loops of her live idle (2 x 2.4 s, every channel resampled
on her own idle keys, so outside the pose window it is the idle to the float) with the pose on top:
  POSE (pose over prop): she draws UP and back (hips rise, chest arches, arms + antennae lift) 0.9 -> 1.3 s, then THROWS the forks down on the
  strike (chest + head bow to look down at them, arms flung down and out, wings flared wide), a kick on the re-strike, and settles as the forks
  are drawn back up into her (3.0 -> 4.2 s). A hoverer: no feet to plant.
  FLOOR: at full strike every fork tip lands ON her gallery floor (her hover low, +4 mm): each fork's y scale is solved per frame from where
  her hips are (bob + pose), so the strike touches the floor and never goes through it.
src = her live stripped glb at the echo-strip commit (git show 878eaa04:public/open/spirits/luminthar-rigged.glb), old BIN = byte prefix."""
import sys, os, json, struct, subprocess, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(HERE, '..'); R = os.path.abspath(os.path.join(HERE, '../../../..'))
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(R, 'public/open/spirits/luminthar-rigged.glb')
SRC_BYTES = open(sys.argv[1], 'rb').read() if len(sys.argv) > 1 else subprocess.run(['git', '-C', R, 'show', '878eaa04:public/open/spirits/luminthar-rigged.glb'], capture_output=True, check=True).stdout
PROP = os.path.join(R, 'docs/looks/prop-library-2026-11-29/luminthar-lightning-forks.glb')
FPS, LOW, REST, NF = 30, 1.792, 1e-3, 7
FLOOR = LOW + 0.004
RNG = np.random.default_rng(71)
# pose dials (glb units / radians)
RISE, ARCH, BOW, HEAD, ARM_DN, ARM_OUT, WING, ANT, ABD = 0.06, 0.22, 0.20, 0.22, 0.75, 0.30, 0.55, 0.35, 0.18

def rdb(b):
    jl = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + jl]); o = 20 + jl
    bl = struct.unpack('<I', b[o:o + 4])[0]; return j, bytearray(b[o + 8:o + 8 + bl])
def acc(j, bin_, i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
    dt = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}[a['componentType']]
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0); return np.frombuffer(bin_, dt, a['count'] * n, o).reshape(a['count'], n).copy()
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

J, BIN = rdb(SRC_BYTES); B0 = bytes(BIN); PJ, PB = rdb(open(PROP, 'rb').read())
NI = {n.get('name'): i for i, n in enumerate(J['nodes'])}
assert not any(a['name'].startswith('idle_') for a in J['animations']), 'src already has an idle variant'
pp = PJ['meshes'][0]['primitives'][0]; P = acc(PJ, PB, pp['attributes']['POSITION']); C = acc(PJ, PB, pp['attributes']['COLOR_0']); F = acc(PJ, PB, pp['indices']).reshape(-1, 3)
assert not PJ['nodes'][0].get('translation') and not PJ['nodes'][0].get('rotation') and not PJ['nodes'][0].get('scale')
par = np.arange(len(P))
def f_(x):
    while par[x] != x: par[x] = par[par[x]]; x = par[x]
    return x
for a, b, c in F:
    for u, w in ((a, b), (b, c)):
        ru, rw = f_(u), f_(w)
        if ru != rw: par[ru] = rw
lab = np.array([f_(i) for i in range(len(P))]); comps = list(np.unique(lab))
size = sorted(comps, key=lambda c: -(lab == c).sum()); forks = size[:NF]; assert all((lab == c).sum() > (lab == size[NF]).sum() for c in forks) and len(comps) == 2 * NF
tops = [P[lab == c][np.argmax(P[lab == c][:, 1])] for c in forks]
fork_of = {}
for c in comps:   # a branch rides the fork its top sits nearest (it grew off that fork)
    if c in forks: fork_of[c] = forks.index(c); continue
    bt = P[lab == c][np.argmax(P[lab == c][:, 1])]
    fork_of[c] = int(np.argmin([np.linalg.norm(P[lab == f] - bt, axis=1).min() for f in forks]))
assert sorted(fork_of[c] for c in comps if c not in forks) == list(range(NF)), 'one branch per fork'
vb = np.array([fork_of[c] for c in lab])

sk = J['skins'][0]; ibm_i = sk['inverseBindMatrices']; IBM = acc(J, BIN, ibm_i).reshape(-1, 4, 4)
hips = NI['b_hips']; chain = [NI['b_root'], NI['b_hover'], hips]
for nd in chain: assert not J['nodes'][nd].get('rotation') and not J['nodes'][nd].get('scale')
HW = sum(np.array(J['nodes'][nd].get('translation', [0, 0, 0]), float) for nd in chain)   # her hips at rest (no rest rotations on the chain)
nb0 = len(J['nodes']); nj0 = len(sk['joints']); new_ibm = []
for k in range(NF):
    J['nodes'].append({'name': f'b_fork{k}', 'translation': [float(x) for x in tops[k] - HW], 'scale': [REST] * 3})
    J['nodes'][hips].setdefault('children', []).append(nb0 + k); sk['joints'].append(nb0 + k)
    m = np.eye(4, dtype=np.float32); m[:3, 3] = -tops[k]; new_ibm.append(m.T)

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

IBM2 = np.concatenate([acc(J, BIN, ibm_i).astype(np.float32), np.array(new_ibm, np.float32).reshape(NF, 16)])
sk['inverseBindMatrices'] = add_acc(IBM2, 5126, 'MAT4')
N = np.zeros_like(P); fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
for i in range(3): np.add.at(N, F[:, i], fn)
N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
am = J['meshes'][J['nodes'][NI['aura']]['mesh']]; ap = am['primitives'][0]; assert len(am['primitives']) == 1
A = {k: acc(J, BIN, v) for k, v in ap['attributes'].items()}; AI = acc(J, BIN, ap['indices']).reshape(-1); na = len(A['POSITION'])
JNT = np.zeros((len(P), 4), np.uint8); JNT[:, 0] = nj0 + vb; WGT = np.zeros((len(P), 4), np.uint8); WGT[:, 0] = 255
assert A['COLOR_0'].dtype == np.uint8 and A['COLOR_0'].shape[1] == 4 and C.dtype == np.uint8 and A['JOINTS_0'].dtype == np.uint8 and A['WEIGHTS_0'].dtype == np.uint8
ap['attributes'] = {'POSITION': add_acc(np.concatenate([A['POSITION'], P]).astype(np.float32), 5126, 'VEC3', 34962, mm=True),
                    'COLOR_0': add_acc(np.concatenate([A['COLOR_0'], C]), 5121, 'VEC4', 34962, norm=True),
                    'JOINTS_0': add_acc(np.concatenate([A['JOINTS_0'], JNT]), 5121, 'VEC4', 34962),
                    'WEIGHTS_0': add_acc(np.concatenate([A['WEIGHTS_0'], WGT]), 5121, 'VEC4', 34962, norm=True),
                    'NORMAL': add_acc(np.concatenate([A['NORMAL'], N]).astype(np.float32), 5126, 'VEC3', 34962)}
assert na + len(P) < 65535
ap['indices'] = add_acc(np.concatenate([AI.astype(np.uint16), (F.reshape(-1) + na).astype(np.uint16)]), 5123, 'SCALAR', 34963)

# ---- the clip: two idle loops, posed in the middle ----
idle = next(a for a in J['animations'] if a['name'] == 'idle'); T = float(J['accessors'][idle['samplers'][0]['input']]['max'][0]); TT = 2 * T
tr = {}
for c in idle['channels']:
    s = idle['samplers'][c['sampler']]; tr[(c['target']['node'], c['target']['path'])] = (acc(J, BIN, s['input'])[:, 0].astype(float), acc(J, BIN, s['output']).astype(float), s['input'])
ins = {v[2] for v in tr.values()}; assert len(ins) == 1, 'idle channels share one time accessor'
ti = next(iter(tr.values()))[0]; assert abs(ti[0]) < 1e-6 and abs(ti[-1] - T) < 1e-5
tt = np.concatenate([ti, ti[1:] + T])                          # her own idle keys, twice
ease = lambda x: 1 - (1 - np.clip(x, 0, 1)) ** 3
smooth = lambda x: (lambda c: c * c * (3 - 2 * c))(np.clip(x, 0, 1))
S_ON, S_GROW, RESTRIKE, S_OFF, S_PULL, STAG = 1.32, 0.10, 2.25, 3.05, 0.20, 0.045
WIN = (0.88, 4.25)
def gather(t): return smooth((t - 0.90) / 0.40) * (1 - smooth((t - 1.30) / 0.14))            # drawn up + back, released into the throw
def throw(t):
    up = ease((t - 1.26) / 0.14) * (1 - smooth((t - 3.00) / 1.20)); kick = 0.30 * np.exp(-((t - RESTRIKE) * 9) ** 2)
    return float(np.clip(up + kick * (up > 0.3), 0, 1.3))
def rise(t): return smooth((t - 0.90) / 0.45) * (1 - smooth((t - 3.05) / 1.15))
def local(node, path, t):
    tm = t - T if t > T + 1e-9 else t
    if (node, path) in tr: k = tr[(node, path)]; return sample(k[0], k[1], tm, path == 'rotation')
    n = J['nodes'][node]; return np.array(n.get('rotation', [0, 0, 0, 1]) if path == 'rotation' else n.get('translation', [0, 0, 0]), float)
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
chest, abd, neck, head = NI['b_chest'], NI['b_abd'], NI['b_neck'], NI['b_head']
def pose(t):
    g, f, r = float(gather(t)), throw(t), float(rise(t)); ov = {}
    ov[(hips, 'translation')] = local(hips, 'translation', t) + np.array([0, RISE * r, 0])
    ov[(hips, 'rotation')] = qmul(local(hips, 'rotation', t), qax(X, -0.10 * g + 0.06 * f))
    ov[(abd, 'rotation')] = qmul(local(abd, 'rotation', t), qax(X, ABD * f - 0.1 * g))     # her abdomen (lamp) swings under, toward the forks
    ov[(chest, 'rotation')] = qmul(local(chest, 'rotation', t), qax(X, -ARCH * g + BOW * f))
    ov[(neck, 'rotation')] = qmul(local(neck, 'rotation', t), qax(X, 0.4 * HEAD * f - 0.1 * g))
    ov[(head, 'rotation')] = qmul(local(head, 'rotation', t), qax(X, 0.6 * HEAD * f - 0.15 * g))
    for s, sg in (('l', 1), ('r', -1)):
        arm, fw, hw, ant = NI[f'b_arm_{s}'], NI[f'b_fw_{s}'], NI[f'b_hw_{s}'], NI[f'b_ant_{s}']
        ov[(arm, 'rotation')] = qmul(local(arm, 'rotation', t), qmul(qax(Z, sg * ARM_OUT * f + sg * 0.35 * g), qax(X, ARM_DN * f - 0.5 * g)))
        ov[(fw, 'rotation')] = qmul(local(fw, 'rotation', t), qmul(qax(Z, sg * WING * f + sg * 0.2 * g), qax(Y, -sg * 0.15 * f)))
        ov[(hw, 'rotation')] = qmul(local(hw, 'rotation', t), qax(Z, sg * 0.8 * WING * f + sg * 0.15 * g))
        ov[(ant, 'rotation')] = qmul(local(ant, 'rotation', t), qmul(qax(X, -ANT * (f + 0.6 * g)), qax(Z, sg * 0.15 * f)))
    return ov
POSED = sorted(pose(1.5).keys())
out = {k: [] for k in POSED}
for t in tt:
    ov = pose(t) if WIN[0] < t < WIN[1] else {}
    for k in POSED: out[k].append(ov[k] if k in ov else local(k[0], k[1], t))
an = {'name': 'idle_forks', 'channels': [], 'samplers': []}
tti = add_acc(tt.astype(np.float32), 5126, 'SCALAR', mm=True)
for (nd, path), (_, vals, _) in tr.items():                    # every idle channel, twice (posed ones carry the pose in the window)
    v = np.array(out[(nd, path)], np.float32) if (nd, path) in out else np.concatenate([vals, vals[1:]]).astype(np.float32)
    if path == 'rotation':
        for i in range(1, len(v)):
            if np.dot(v[i], v[i - 1]) < 0: v[i] = -v[i]
    an['samplers'].append({'input': tti, 'output': add_acc(v, 5126, {3: 'VEC3', 4: 'VEC4'}[v.shape[1]]), 'interpolation': 'LINEAR'})
    an['channels'].append({'sampler': len(an['samplers']) - 1, 'target': {'node': nd, 'path': path}})
for (nd, path) in POSED:                                     # a posed bone the idle never keys (her chest): its rest outside the window
    if (nd, path) in tr: continue
    v = np.array(out[(nd, path)], np.float32)
    if path == 'rotation':
        for i in range(1, len(v)):
            if np.dot(v[i], v[i - 1]) < 0: v[i] = -v[i]
    an['samplers'].append({'input': tti, 'output': add_acc(v, 5126, {3: 'VEC3', 4: 'VEC4'}[v.shape[1]]), 'interpolation': 'LINEAR'})
    an['channels'].append({'sampler': len(an['samplers']) - 1, 'target': {'node': nd, 'path': path}})

# ---- the forks: strike out of her one after another, crackle, re-strike, drawn back up; tips solved onto her floor ----
def hips_world(t, ov):
    q, p = np.array([0, 0, 0, 1.0]), np.zeros(3)
    for nd in chain:
        lt = ov.get((nd, 'translation'), local(nd, 'translation', t)); lr = ov.get((nd, 'rotation'), local(nd, 'rotation', t))
        p = p + qrot(q, lt); q = qmul(q, lr)
    return p, q
FV = [P[vb == k] - tops[k] for k in range(NF)]
def lowest(k, t, ov, s, ky, yaw):
    p, q = hips_world(t, ov); fq = qmul(q, qax(Y, yaw)); base = p + qrot(q, tops[k] - HW)
    return min(base[1] + qrot(fq, v * np.array([s, s * ky, s]))[1] for v in FV[k][::2])
tg = np.round(np.arange(0, TT * FPS + 1) / FPS, 6); tg[-1] = TT; tgi = add_acc(tg.astype(np.float32), 5126, 'SCALAR', mm=True)
order = RNG.permutation(NF); env_all, kys, tipmin = [], [], 9.0
for k in range(NF):
    on = S_ON + STAG * order[k]; off = S_OFF + STAG * order[k]
    g = ease((tg - on) / S_GROW) * (1 - ease((tg - off) / S_PULL))
    rs = 1 - .85 * np.exp(-((tg - (RESTRIKE + .025 * order[k])) * 30) ** 2)
    crack = np.where(g > .999, .9 + .1 * RNG.random(len(tg)), 1.0)
    s = np.maximum(g * rs * crack, REST); s[0] = s[-1] = REST; env_all.append(s)
    yaw = np.where(g > .02, RNG.uniform(-.12, .12, len(tg)), 0.0); yaw[0] = yaw[-1] = 0
    sc = np.zeros((len(tg), 3), np.float32)
    for i, t in enumerate(tg):
        ov = pose(t) if WIN[0] < t < WIN[1] else {}
        if s[i] <= 2 * REST: sc[i] = REST; continue
        lo, hi = 0.05, 2.0                                       # the y scale at which her full-length fork (s = 1) just meets the floor
        for _ in range(30):
            mid = (lo + hi) / 2
            if lowest(k, t, ov, 1.0, mid, yaw[i]) > FLOOR: lo = mid
            else: hi = mid
        ky = lo; kys.append(ky); sc[i] = (s[i], s[i] * ky, s[i]); tipmin = min(tipmin, lowest(k, t, ov, s[i], ky, yaw[i]))
    rot = np.stack([0 * yaw, np.sin(yaw / 2), 0 * yaw, np.cos(yaw / 2)], 1).astype(np.float32)
    for path, arr in (('scale', sc), ('rotation', rot)):
        an['samplers'].append({'input': tgi, 'output': add_acc(arr, 5126, 'VEC3' if path == 'scale' else 'VEC4'), 'interpolation': 'LINEAR'})
        an['channels'].append({'sampler': len(an['samplers']) - 1, 'target': {'node': nb0 + k, 'path': path}})
J['animations'].append(an)

J['buffers'][0]['byteLength'] = len(BIN)
while len(BIN) % 4: BIN.append(0)
js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
blob = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(BIN)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(BIN), 0x004E4942) + bytes(BIN)
assert bytes(BIN[:len(B0)]) == B0, 'old BIN changed'
open(OUT, 'wb').write(blob)
meta = dict(src='git 878eaa04:public/open/spirits/luminthar-rigged.glb', out=os.path.relpath(OUT, R), clip='idle_forks', dur_s=TT, idle_s=T, forks_in='aura',
            aura_verts=[na, na + len(P)], prop_tris=int(len(F)), bones_before=nj0, bones_after=len(sk['joints']), glb_bytes=len(blob), src_bytes=len(SRC_BYTES),
            pose_window_s=list(WIN), floor_glb=FLOOR, lowest_tip_glb=round(tipmin, 5), y_scale_range=[round(min(kys), 3), round(max(kys), 3)],
            dials=dict(rise=RISE, arch=ARCH, bow=BOW, head=HEAD, arm_dn=ARM_DN, arm_out=ARM_OUT, wing=WING, ant=ANT, abd=ABD),
            posed=sorted(J['nodes'][k[0]]['name'] + '.' + k[1] for k in POSED), visible_frac=round(float(np.mean(np.max(env_all, 0) > .02)), 3))
json.dump(meta, open(os.path.join(D, 'luminthar-idle-forks.json'), 'w'), indent=1); print(json.dumps(meta))
