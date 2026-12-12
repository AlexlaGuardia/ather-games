"""IDLE-PROPS M314 roll-out (Alex 11-30 'then Croakavis/Arcet (own rigs)'): Arcet's (#73) idle_copies on HER OWN rig (the Luminarc hover rig,
19 bones, a hoverer), written to the live glb. Adapted from build_idle_copies_croakavis.py; same move, same look:
    tools/coord.sh memgate 1200 900 'sculpt arcet copies' && \
    uv run --with fast_simplification --with scipy --with numpy python build_idle_copies_arcet.py [<rigged.glb in>] [<out.glb>]
- TWO copies (NC 2), the SAME size as her (S 1.0): her canon line form.arcet.seen (shimmer-lines 12-04d) 'two same-sized fading copies strung
  out behind it'. Her own vertex colours, drawn by the look's ghost glow (spirit-models ghosted()). Her wings + antennae are in her 'eyes' mesh,
  so a copy = her body AND her eyes mesh, each decimated, each vertex its source's colour / joints / weights.
- They FLY (her run clip: the wings beat by time, the run's hips bob) a lap round her at her height, the second on the same track a beat
  behind the first (strung out behind it), and each fades back into her. A hoverer: a copy scales about her middle (HC up), not the ground.
- POSE: she glances at them as they peel off (head up flinch), neck + head follow them round, her antennae lift + swish while they fly.
  Wings + arms hang off her chest, so they keep the idle's.
- The clip is TWO idle loops (her idle is 2.4 s; the foxes' ~5): her idle re-keyed over both.
src = her live echo-stripped glb at 878eaa04 (git show), old BIN = byte prefix (asserted), body / eyes / lamp / aura unchanged; the copies are
merged into her aura (her lamp) as a second primitive-free append: aura = lamp + 2 copies."""
import sys, os, json, struct, subprocess, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(HERE, '..'); R = os.path.abspath(os.path.join(HERE, '../../../..'))
SPIRIT = 'arcet'
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(R, f'public/open/spirits/{SPIRIT}-rigged.glb')
SRC_BYTES = open(sys.argv[1], 'rb').read() if len(sys.argv) > 1 and sys.argv[1] else subprocess.run(['git', '-C', R, 'show', f'878eaa04:public/open/spirits/{SPIRIT}-rigged.glb'], capture_output=True, check=True).stdout
FPS, REST, NC = 50, 1e-3, 2   # her idle is keyed at 50 fps (0.02 s): her re-keyed idle sits on its own keys (a 30 fps grid moved her body 12.6 mm off it)
TRIS = {'body': int(os.environ.get('TB', '5000')), 'eyes': int(os.environ.get('TE', '2500'))}   # M314 s2 12-12: 2600 / 1400 showed shards inside the see-through copy from behind (decimation holes); per copy: her body 12622 + her eyes (eyes, lids, wings, antennae) 4192 tris
COPY_FPS = int(os.environ.get('COPY_FPS', '50'))   # Arcet 12-12: a hoverer's copies have no floor to dip under, so they key on her own 50 fps grid (100 fps = +330 KB for nothing).   # M314 copydip 11-30: the copy channels keyed at 90 fps (her own posed bones stay on the 30 fps grid). A copy's legs play her run at ~2.3 run keys per 30 fps frame, so at 30 fps a paw dipped 12-17 mm under the floor BETWEEN keys (dense probe); 60 fps still -3.1 mm, 90 fps -0.5 mm (997 samples / loop)
assert COPY_FPS % FPS == 0
S = 1.0                                         # copy size vs her: canon 'same-sized'
A_, B_, ZC = float(os.environ.get('CA', '1.5')), float(os.environ.get('CB', '1.4')), -0.06   # the ellipse (x half, z half, centre z: her middle; body + wings x +-0.52, z -0.57 .. 0.46; a copy's own half width must clear her)
T0 = [0.5, 0.95]; DUR = 3.2; LAM_IN, LAM_OUT = 0.45, 0.55   # the second copy a beat (0.45 s) behind the first on the same track
LAPS = float(os.environ.get('LAPS', '1.15'))   # laps of the ellipse in DUR
HC = 2.7                                        # her middle (glb up: body + wings y 2.13 .. 3.43): a copy scales about it
GLANCE_T = 0.5
LIFT = HC                                       # a copy AWAY (scale 1e-3) rests inside her middle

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
def qax(axis, ang): axis = np.asarray(axis, float); return np.array([*(axis * np.sin(ang / 2)), np.cos(ang / 2)])
def slerp(a, b, u):
    d = np.dot(a, b)
    if d < 0: b, d = -b, -d
    if d > 0.9995: q = a + u * (b - a); return q / np.linalg.norm(q)
    th = np.arccos(d); return (np.sin((1 - u) * th) * a + np.sin(u * th) * b) / np.sin(th)
def sample(times, vals, t, rot):
    k = int(np.clip(np.searchsorted(times, t, 'right') - 1, 0, len(times) - 2)); u = float(np.clip((t - times[k]) / (times[k + 1] - times[k]), 0, 1))
    return slerp(vals[k], vals[k + 1], u) if rot else vals[k] + u * (vals[k + 1] - vals[k])
smooth = lambda x: (lambda c: c * c * (3 - 2 * c))(np.clip(x, 0, 1))

J, BIN = rdb(SRC_BYTES); B0 = bytes(BIN)
NI = {n.get('name'): i for i, n in enumerate(J['nodes'])}
assert not any(a['name'].startswith('idle_') for a in J['animations']), 'src already has an idle variant'
assert 'aura' in NI and not any(n and n[:3] == 'b_e' and n[3:4].isdigit() for n in NI), 'src already has copies (or lost her lamp aura)'
sk = J['skins'][0]; joints = list(sk['joints']); nj0 = len(joints); IBM = acc(J, BIN, sk['inverseBindMatrices'])
broot = NI['b_root']; assert joints[0] == broot and not J['nodes'][broot].get('translation', [0, 0, 0]) != [0, 0, 0] and not J['nodes'][broot].get('rotation')
par = {c: i for i, n in enumerate(J['nodes']) for c in n.get('children', [])}

# ---- the copy mesh: her body + her eyes mesh (eyes, lids, wings, antennae), each decimated ----
import fast_simplification as fs
from scipy.spatial import cKDTree
def part(name):
    pp = J['meshes'][J['nodes'][NI[name]]['mesh']]['primitives'][0]; at = pp['attributes']
    P = acc(J, BIN, at['POSITION']).astype(float); F = acc(J, BIN, pp['indices']).reshape(-1, 3)
    v, f = fs.simplify(P.astype(np.float32), F.astype(np.int32), target_count=TRIS[name]); v = np.asarray(v, float); f = np.asarray(f, np.int64)
    near = cKDTree(P).query(v)[1]   # her OWN colours (11-30b): the nearest source vertex's colour, joints + weights
    return v, f, acc(J, BIN, at['COLOR_0'])[near].astype(np.uint8), acc(J, BIN, at['JOINTS_0'])[near], acc(J, BIN, at['WEIGHTS_0'])[near], len(F)
vb, fb, cb, jb, wb, nbf = part('body'); ve, fe, ce, je, we, nef = part('eyes')
v = np.concatenate([vb, ve]); f = np.concatenate([fb, fe + len(vb)]); COL = np.concatenate([cb, ce]); CJ = np.concatenate([jb, je]); CW = np.concatenate([wb, we])
BF = np.zeros((nbf + nef, 3))   # the metrics' body_tris: body + eyes
N = np.zeros_like(v); fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
for i in range(3): np.add.at(N, f[:, i], fn)
N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)

# ---- the copy skeletons: b_e<k>_<bone>, the same rest locals, under b_e<k>_root (child of b_root), rest scale 1e-3 ----
nb0 = len(J['nodes']); cmap = []   # cmap[k][original node] = copy node
for k in range(NC):
    m = {}
    for jn in joints: m[jn] = nb0 + k * nj0 + joints.index(jn)
    cmap.append(m)
for k in range(NC):
    for jn in joints:
        src = J['nodes'][jn]; nd = {'name': f'b_e{k}_' + src['name'][2:]}
        for key in ('translation', 'rotation'):
            if key in src: nd[key] = list(src[key])
        if jn == broot: nd['scale'] = [REST] * 3; nd['translation'] = [0.0, LIFT, 0.0]
        kids = [cmap[k][c] for c in src.get('children', []) if c in cmap[k]]
        if kids: nd['children'] = kids
        J['nodes'].append(nd)
    J['nodes'][broot].setdefault('children', []).append(cmap[k][broot])
    sk['joints'] += [cmap[k][jn] for jn in joints]
assert [J['nodes'][x]['name'] for x in sk['joints'][nj0:2 * nj0]] == ['b_e0_' + J['nodes'][x]['name'][2:] for x in joints]
assert NI['b_fw_l'] in joints and NI['b_ant_l'] in joints and 'b_hover' in NI

def put(arr, target=None):
    global BIN
    while len(BIN) % 4: BIN.append(0)
    o = len(BIN); BIN += arr.tobytes(); vw = {'buffer': 0, 'byteOffset': o, 'byteLength': arr.nbytes}
    if target: vw['target'] = target
    J['bufferViews'].append(vw); return len(J['bufferViews']) - 1
def add_acc(arr, ctype, typ, target=None, norm=False, mm=False):
    a = {'bufferView': put(arr, target), 'componentType': ctype, 'count': len(arr), 'type': typ}
    if norm: a['normalized'] = True
    if mm: a['min'] = [float(x) for x in arr.reshape(len(arr), -1).min(0)]; a['max'] = [float(x) for x in arr.reshape(len(arr), -1).max(0)]
    J['accessors'].append(a); return len(J['accessors']) - 1

sk['inverseBindMatrices'] = add_acc(np.concatenate([IBM] * (1 + NC)).astype(np.float32), 5126, 'MAT4')   # a copy's bind = hers (b_root rest = identity)
# her aura = her lamp: the copies go FIRST (vertex k*NV .. (k+1)*NV = copy k, as the foxes'), her lamp after them, one primitive
ap = J['meshes'][J['nodes'][NI['aura']]['mesh']]['primitives'][0]; aat = ap['attributes']
LP = acc(J, BIN, aat['POSITION']); LF = acc(J, BIN, ap['indices']).reshape(-1).astype(np.int64)
LAMP = {k: acc(J, BIN, aat[k]) for k in ('COLOR_0', 'JOINTS_0', 'WEIGHTS_0', 'NORMAL')}
PP, CC, JJ, WW, NN, FF = [], [], [], [], [], []
for k in range(NC):
    PP.append(v); CC.append(COL); NN.append(N); WW.append(CW); FF.append(f.reshape(-1) + k * len(v))
    JJ.append((CJ.astype(int) + nj0 * (1 + k)).astype(np.uint8))
PP.append(LP); CC.append(LAMP['COLOR_0']); NN.append(LAMP['NORMAL']); WW.append(LAMP['WEIGHTS_0']); JJ.append(LAMP['JOINTS_0']); FF.append(LF + NC * len(v))
assert nj0 * (1 + NC) <= 255 and NC * len(v) + len(LP) < 65535
prim = {'attributes': {'POSITION': add_acc(np.concatenate(PP).astype(np.float32), 5126, 'VEC3', 34962, mm=True),
                       'COLOR_0': add_acc(np.concatenate(CC).astype(np.uint8), 5121, 'VEC4', 34962, norm=True),
                       'JOINTS_0': add_acc(np.concatenate(JJ).astype(np.uint8), 5121, 'VEC4', 34962),
                       'WEIGHTS_0': add_acc(np.concatenate(WW).astype(np.uint8), 5121, 'VEC4', 34962, norm=True),
                       'NORMAL': add_acc(np.concatenate(NN).astype(np.float32), 5126, 'VEC3', 34962)},
        'indices': add_acc(np.concatenate(FF).astype(np.uint16), 5123, 'SCALAR', 34963),
        # M314 s2 12-12: her LAMP stays her own solid glow, only the copies are the ghost: the copies' index count, read by spirit-rig-body prepare (GLTFLoader puts primitive extras on geometry.userData)
        'extras': {'ghostIndices': int(NC * len(f) * 3)}}
if 'material' in ap: prim['material'] = ap['material']
J['meshes'].append({'name': 'aura', 'primitives': [prim]}); J['nodes'][NI['aura']]['mesh'] = len(J['meshes']) - 1   # the old lamp-only aura mesh stays in the file, unreferenced (BIN prefix)

# ---- the clip: TWO idle loops + the copies + her glance ----
idle = next(a for a in J['animations'] if a['name'] == 'idle'); T1 = float(J['accessors'][idle['samplers'][0]['input']]['max'][0]); T = 2 * T1
run = next(a for a in J['animations'] if a['name'] == 'run'); RT = float(J['accessors'][run['samplers'][0]['input']]['max'][0])
def tracks(an):
    out = {}
    for c in an['channels']:
        s = an['samplers'][c['sampler']]; out[(c['target']['node'], c['target']['path'])] = (acc(J, BIN, s['input'])[:, 0].astype(float), acc(J, BIN, s['output']).astype(float))
    return out
TI, TR = tracks(idle), tracks(run)
assert (broot, 'translation') not in TR and (broot, 'rotation') not in TR and (NI['b_hover'], 'translation') not in TR, 'her run moves b_root / b_hover'
def local(trk, node, path, t):
    if (node, path) in trk: k = trk[(node, path)]; return sample(k[0], k[1], t, path == 'rotation')
    n = J['nodes'][node]; return np.array(n.get('rotation', [0, 0, 0, 1]) if path == 'rotation' else n.get('translation', [0, 0, 0]), float)
idl = lambda node, path, t: local(TI, node, path, t if t <= T1 + 1e-9 else t - T1)   # her idle, looped twice
tg = np.round(np.arange(0, T * FPS + 1) / FPS, 6); tg[-1] = T
CS = COPY_FPS // FPS; tgc = np.append(np.concatenate([tg[i] + (tg[i + 1] - tg[i]) * np.arange(CS) / CS for i in range(len(tg) - 1)]), tg[-1])   # the copies' own key grid: CS keys per key of hers, tgc[::CS] == tg
assert len(tgc[::CS]) == len(tg) and np.allclose(tgc[::CS], tg)

BANK = 0.3   # a racer leans into the turn (rad, toward her)
def ell(th): return np.array([A_ * np.cos(th), ZC + B_ * np.sin(th)])
def copy_path(k):
    """per frame: (x, z, yaw, scale, wing-beat phase 0..1, lam): both copies on ONE track, the second a beat behind the first"""
    t0 = T0[k]; t1 = t0 + DUR
    rows, prev, yaw = [], None, 0.0
    for t in tgc:
        u = t - t0
        if u <= 0 or t >= t1: rows.append((0, 0, 0, REST, 0, 0)); prev = None; continue
        lam = float(smooth(u / LAM_IN) * (1 - smooth((u - (DUR - LAM_OUT)) / LAM_OUT)))
        p = lam * ell(2 * np.pi * LAPS * u / DUR)
        if prev is not None:
            d = p - prev
            if float(np.linalg.norm(d)) > 1e-5: yaw = float(np.arctan2(d[0], d[1]))
        else: yaw = 0.0   # out of her facing her way, then round
        prev = p; sc = max(REST, S * float(smooth((lam - 0.15) / 0.8)))   # full size only once clear of her (the peel overlaps her, small)
        rows.append((p[0], p[1], yaw, sc, (u / RT) % 1, lam))   # wings beat by time (a hoverer's run: flapCycles)
    return np.array(rows)
PATHC = [copy_path(k) for k in range(NC)]   # on the copies' grid (tgc)
for P_ in PATHC:   # the yaw is continuous (no 2 pi jumps), so the slerp between keys never spins the long way
    P_[:, 2] = np.unwrap(P_[:, 2])
PATHS = [P_[::CS] for P_ in PATHC]   # on her 30 fps grid (tg): her glance + the metrics

# her glance: neck + head yaw toward the copy nearest her front (low-passed), a flinch up on the peel, antennae up + swish while they fly
neck, head, aL, aR = NI['b_neck'], NI['b_head'], NI['b_ant_l'], NI['b_ant_r']
HEAD_AT = np.array([0.0, 0.25])   # her head (x, z), glb
def glance_target(i):
    best, bw = 0.0, 0.0
    for P_ in PATHS:
        x, z, _, sc, _, lam = P_[i]
        if lam < 0.15: continue
        a = np.arctan2(x - HEAD_AT[0], z - HEAD_AT[1])
        if abs(a) < 1.9 and lam > bw: best, bw = float(np.clip(a, -1.0, 1.0)), lam
    return best
yt = np.array([glance_target(i) for i in range(len(tg))]); ys = np.zeros_like(yt); tau = 0.16
for i in range(1, len(tg)): ys[i] = ys[i - 1] + (yt[i] - ys[i - 1]) * (1 - np.exp(-(tg[i] - tg[i - 1]) / tau))
WIN = (0.35, 4.6)
env = smooth((tg - 0.45) / 0.25) * (1 - smooth((tg - 4.0) / 0.45))
ys *= env
flinch = 0.16 * np.exp(-((tg - (GLANCE_T + 0.12)) * 7) ** 2)
ant_up = 0.3 * smooth((tg - 0.5) / 0.35) * (1 - smooth((tg - 3.8) / 0.6))
swish = 0.25 * np.sin((tg - 0.5) * 2 * np.pi * 1.6) * ant_up / 0.3
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
def pose(i, node, path, t):
    q = idl(node, path, t)
    if node == neck: return qmul(q, qmul(qax(Y, 0.45 * ys[i]), qax(X, -0.5 * flinch[i])))
    if node == head: return qmul(q, qmul(qax(Y, 0.55 * ys[i]), qax(X, -flinch[i])))
    if node == aL: return qmul(q, qmul(qax(X, -ant_up[i]), qax(Z, swish[i])))
    if node == aR: return qmul(q, qmul(qax(X, -ant_up[i]), qax(Z, swish[i])))
    return q
POSED = [(neck, 'rotation'), (head, 'rotation'), (aL, 'rotation'), (aR, 'rotation')]
an = {'name': 'idle_copies', 'channels': [], 'samplers': []}
tgi = add_acc(tg.astype(np.float32), 5126, 'SCALAR', mm=True)
tgci = tgi if CS == 1 else add_acc(tgc.astype(np.float32), 5126, 'SCALAR', mm=True)
def chan(node, path, arr, inp=None, outp=None):
    if outp is None:
        arr = np.array(arr, np.float32)
        if path == 'rotation':
            for i in range(1, len(arr)):
                if np.dot(arr[i], arr[i - 1]) < 0: arr[i] = -arr[i]
        outp = add_acc(arr, 5126, {3: 'VEC3', 4: 'VEC4'}[arr.shape[1]])
    an['samplers'].append({'input': tgi if inp is None else inp, 'output': outp, 'interpolation': 'LINEAR'})
    an['channels'].append({'sampler': len(an['samplers']) - 1, 'target': {'node': node, 'path': path}})
for c in idle['channels']:   # her idle, re-keyed over both loops on the 30 fps grid (the posed bones posed in the window)
    key = (c['target']['node'], c['target']['path'])
    chan(key[0], key[1], [pose(i, *key, t) if key in POSED and WIN[0] < t < WIN[1] else idl(*key, t) for i, t in enumerate(tg)])
for key in POSED: assert key in TI, key
for k, P_ in enumerate(PATHC):
    m = cmap[k]
    RQ = [qmul(qax(Y, yw), qax(Z, BANK * lam)) for yw, lam in zip(P_[:, 2], P_[:, 5])]   # her heading, banked into the turn
    def qrot(q, vv): u = np.array(q[:3]); return vv + 2 * np.cross(u, np.cross(u, vv) + q[3] * vv)
    CV = np.array([0.0, HC, 0.0])   # turned + scaled about her middle (HC up), not b_root on the ground: t = p + C - sc R C
    chan(m[broot], 'translation', [list(np.array([x, 0.0, z]) + CV - sc * qrot(q, CV)) if sc > 2 * REST else [0, LIFT, 0] for (x, z, _, sc, _, _), q in zip(P_, RQ)], tgci)
    chan(m[broot], 'rotation', RQ, tgci)
    chan(m[broot], 'scale', [[sc] * 3 for sc in P_[:, 3]], tgci)
    for jn in joints:
        if jn == broot: continue
        for path in ('rotation', 'translation'):   # her run keys the hips' bob too
            if (jn, path) in TR: chan(m[jn], path, [local(TR, jn, path, ph * RT) for ph in P_[:, 4]], tgci)
J['animations'].append(an)

# metrics: how far apart the two copies fly while both are out, and how much of the loop they are out
both = (PATHS[0][:, 3] > 0.97 * S) & (PATHS[-1][:, 3] > 0.97 * S)
gap = float(np.min(np.hypot(PATHS[0][both, 0] - PATHS[1][both, 0], PATHS[0][both, 1] - PATHS[1][both, 1]))) if both.any() else 9.0
J['buffers'][0]['byteLength'] = len(BIN)
while len(BIN) % 4: BIN.append(0)
js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
blob = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(BIN)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(BIN), 0x004E4942) + bytes(BIN)
assert bytes(BIN[:len(B0)]) == B0, 'old BIN changed'
open(OUT, 'wb').write(blob)
meta = dict(spirit=SPIRIT, colour='her own (nearest body / eyes-mesh vertex COLOR_0), drawn as the ghost glow', src=f'git 878eaa04:public/open/spirits/{SPIRIT}-rigged.glb', out=os.path.relpath(OUT, R), clip='idle_copies', dur_s=T, idle_loops=2, copies=NC, copy_tris=int(len(f)),
            copy_verts=int(len(v)), copy_parts=['body', 'eyes'], lamp_verts=int(len(LP)), body_tris=int(len(BF)), tris_before=int(len(BF)) + int(len(LF) // 3),
            aura_tris=int(NC * len(f)), bones_before=nj0, bones_after=len(sk['joints']), glb_bytes=len(blob), src_bytes=len(SRC_BYTES), size=S, hover_mid_glb=HC,
            ellipse=dict(a=A_, b=B_, zc=ZC), laps=LAPS, starts_s=T0, dur_each_s=DUR, min_gap_glb=round(gap, 3), pose_window_s=list(WIN), fade='scale + slide into her middle (no shader)',
            out_frac=round(float(np.mean(np.max([P_[:, 3] for P_ in PATHS], 0) > 0.5 * S)), 3), max_glance_rad=round(float(np.max(np.abs(ys))), 3))
meta['tris_after'] = meta['tris_before'] + meta['aura_tris']
meta['copy_fps'] = COPY_FPS
meta['ghost_indices'] = int(NC * len(f) * 3); meta['tris_budget'] = TRIS
json.dump(meta, open(os.path.join(D, f'{SPIRIT}-idle-copies.json'), 'w'), indent=1); print(json.dumps(meta))
