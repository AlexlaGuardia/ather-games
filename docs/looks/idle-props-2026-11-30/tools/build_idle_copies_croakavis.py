"""IDLE-PROPS M314 roll-out (Alex 11-30 'then Croakavis/Arcet (own rigs)'): Croakavis's (#93) idle_copies on HER OWN rig (the live Croakara frog
rig, 19 bones), written to the live glb. Adapted from build_idle_copies_vulnavex.py (the fox forms); same move, same look:
    tools/coord.sh memgate 1200 900 'sculpt croakavis copies' && \
    uv run --offline --with fast_simplification --with scipy --with numpy python build_idle_copies_croakavis.py [<rigged.glb in>] [<out.glb>]
- ONE copy (NC 1): her canon motif is one see-through copy of herself (form.croakavis.seen, shimmer-lines 12-04d; her 11-28 aura was one ghost
  copy behind her, stripped at 878eaa04 as a move). Her own vertex colours, drawn by the look's ghost glow (spirit-models ghosted()).
- The copy rides its own copy of her skeleton (b_e0_<bone>, rest scale 1e-3 on b_e0_root, a child of b_root, 0.4 up inside her) and HOPS a lap
  round her on her RUN clip (rotation AND translation tracks: the frog's run keys paw / foot / throat / lid translations, and a pitching root
  rotation, composed under the copy's heading). Fade = scale + slide out of / back into her, as the foxes.
- LURE (M314 s2, Alex 12-12): the copy carries her lure too (taken whole from the eyes mesh: it is 100% lure-weighted there), so it is all of her.
- POSE: she glances at it as it peels off (head up flinch), neck + head follow it round, her lure lifts + swishes while it hops (the frog has no
  tail). Arms + legs hang off chest / hips, so her paws keep the idle's.
src = her live echo-stripped glb at 878eaa04 (git show), old BIN = byte prefix (asserted), body / eyes unchanged."""
import sys, os, json, struct, subprocess, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(HERE, '..'); R = os.path.abspath(os.path.join(HERE, '../../../..'))
SPIRIT = 'croakavis'
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(R, f'public/open/spirits/{SPIRIT}-rigged.glb')
SRC_BYTES = open(sys.argv[1], 'rb').read() if len(sys.argv) > 1 and sys.argv[1] else subprocess.run(['git', '-C', R, 'show', f'878eaa04:public/open/spirits/{SPIRIT}-rigged.glb'], capture_output=True, check=True).stdout
FPS, REST, NC, TRIS = 30, 1e-3, 1, 3500
COPY_FPS = int(os.environ.get('COPY_FPS', '90'))   # M314 copydip 11-30: the copy channels keyed at 90 fps (her own posed bones stay on the 30 fps grid). A copy's legs play her run at ~2.3 run keys per 30 fps frame, so at 30 fps a paw dipped 12-17 mm under the floor BETWEEN keys (dense probe); 60 fps still -3.1 mm, 90 fps -0.5 mm (997 samples / loop)
assert COPY_FPS % FPS == 0
CLIPV_RUN = 2.4 / 0.3864                        # her look's clipV.run (croakForm: 2.4 m/s / hRig 0.3864, glb/s)
S = 0.86                                        # copy size vs her
A_, B_, ZC = float(os.environ.get('CA', '1.4')), float(os.environ.get('CB', '1.25')), 0.1   # the ellipse (x half, z half, centre z: her body's middle, z -0.33 .. 0.53, x +-0.64; the copy's half width 0.55 must clear her)
T0 = [0.9]; DUR = 3.6; LAM_IN, LAM_OUT = 0.45, 0.55   # her idle loop is 8 s (the foxes' ~5): a longer run keeps the copy out ~40% of it
GLANCE_T = 0.9
FOOT = float(os.environ.get('FOOT', '0.004'))                                    # a running copy rides 4 mm up: the resampled run (30 fps keys) dipped a paw 2.4 mm under the floor (prod check 11-30b)
LIFT = 0.4                                      # a copy AWAY (scale 1e-3) rests 0.4 glb up inside her, not on b_root's origin: her lie / run drop b_root 0.29 / 0.07
                                                # under the floor, and the collapsed copies read as a vertex under the ground (Arcvex prod check 11-30b)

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
assert 'aura' not in NI and not any(n and n[:3] == 'b_e' and n[3:4].isdigit() for n in NI), 'src already has copies / an aura'
sk = J['skins'][0]; joints = list(sk['joints']); nj0 = len(joints); IBM = acc(J, BIN, sk['inverseBindMatrices'])
broot = NI['b_root']; assert joints[0] == broot and not J['nodes'][broot].get('translation', [0, 0, 0]) != [0, 0, 0] and not J['nodes'][broot].get('rotation')
par = {c: i for i, n in enumerate(J['nodes']) for c in n.get('children', [])}

# ---- the copy mesh: her body, decimated ----
import fast_simplification as fs
from scipy.spatial import cKDTree
bp = J['meshes'][J['nodes'][NI['body']]['mesh']]['primitives'][0]
BP = acc(J, BIN, bp['attributes']['POSITION']).astype(float); BF = acc(J, BIN, bp['indices']).reshape(-1, 3)
BC = acc(J, BIN, bp['attributes']['COLOR_0']); BJ = acc(J, BIN, bp['attributes']['JOINTS_0']); BW = acc(J, BIN, bp['attributes']['WEIGHTS_0'])
v, f = fs.simplify(BP.astype(np.float32), BF.astype(np.int32), target_count=TRIS); v = np.asarray(v, float); f = np.asarray(f, np.int64)
near = cKDTree(BP).query(v)[1]
COL = BC[near].astype(np.uint8)   # her OWN colours (11-30b): the nearest body vertex's, alpha as hers
N = np.zeros_like(v); fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
for i in range(3): np.add.at(N, f[:, i], fn)
N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
# M314 s2 (Alex 12-12 'the copy carries her LURE too'): her lure lives in the EYES mesh (every vertex weighted 100% to b_lure / b_lure2 / b_lure3,
# none mixed with the eyes), so the decimated body alone had none. The copy takes the lure's triangles whole (not decimated: a thin stalk shards)
NB = len(v)
ep = J['meshes'][J['nodes'][NI['eyes']]['mesh']]['primitives'][0]
EP = acc(J, BIN, ep['attributes']['POSITION']).astype(float); EF = acc(J, BIN, ep['indices']).reshape(-1, 3); EJ = acc(J, BIN, ep['attributes']['JOINTS_0']); EW = acc(J, BIN, ep['attributes']['WEIGHTS_0'])
LJ = [sk['joints'].index(NI[b]) for b in ('b_lure', 'b_lure2', 'b_lure3')]
lw = sum(((EJ.astype(int) == j) * (EW / 255.0)).sum(1) for j in LJ)
LT = (lw[EF] > 0.5).all(1); LV = np.unique(EF[LT]); assert ((lw > 0.99) | (lw < 0.01)).all() and len(LV) > 0, 'the lure is not a clean part of the eyes mesh'
remap = -np.ones(len(EP), np.int64); remap[LV] = np.arange(len(LV)) + NB
v = np.concatenate([v, EP[LV]]); f = np.concatenate([f, remap[EF[LT]]])
COL = np.concatenate([COL, acc(J, BIN, ep['attributes']['COLOR_0'])[LV].astype(np.uint8)]); N = np.concatenate([N, acc(J, BIN, ep['attributes']['NORMAL'])[LV].astype(float)])
LURE_TRIS = int(LT.sum())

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
assert NI['b_paw_l'] in joints and 'b_tail1' not in NI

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
PP, CC, JJ, WW, NN, FF = [], [], [], [], [], []
for k in range(NC):
    PP.append(v); CC.append(COL); NN.append(N); WW.append(np.concatenate([BW[near], EW[LV]])); FF.append(f + k * len(v))
    JJ.append((np.concatenate([BJ[near], EJ[LV]]).astype(int) + nj0 * (1 + k)).astype(np.uint8))
assert nj0 * (1 + NC) <= 255 and NC * len(v) < 65535
prim = {'attributes': {'POSITION': add_acc(np.concatenate(PP).astype(np.float32), 5126, 'VEC3', 34962, mm=True),
                       'COLOR_0': add_acc(np.concatenate(CC), 5121, 'VEC4', 34962, norm=True),
                       'JOINTS_0': add_acc(np.concatenate(JJ), 5121, 'VEC4', 34962),
                       'WEIGHTS_0': add_acc(np.concatenate(WW), 5121, 'VEC4', 34962, norm=True),
                       'NORMAL': add_acc(np.concatenate(NN).astype(np.float32), 5126, 'VEC3', 34962)},
        'indices': add_acc(np.concatenate(FF).reshape(-1).astype(np.uint16), 5123, 'SCALAR', 34963)}
if 'material' in bp: prim['material'] = bp['material']
J['meshes'].append({'name': 'aura', 'primitives': [prim]})
J['nodes'].append({'name': 'aura', 'mesh': len(J['meshes']) - 1, 'skin': 0}); J['scenes'][0]['nodes'].append(len(J['nodes']) - 1)

# ---- the clip: one idle loop + the copies + her glance ----
idle = next(a for a in J['animations'] if a['name'] == 'idle'); T = float(J['accessors'][idle['samplers'][0]['input']]['max'][0])
run = next(a for a in J['animations'] if a['name'] == 'run'); RT = float(J['accessors'][run['samplers'][0]['input']]['max'][0])
def tracks(an):
    out = {}
    for c in an['channels']:
        s = an['samplers'][c['sampler']]; out[(c['target']['node'], c['target']['path'])] = (acc(J, BIN, s['input'])[:, 0].astype(float), acc(J, BIN, s['output']).astype(float))
    return out
TI, TR = tracks(idle), tracks(run)
def local(trk, node, path, t):
    if (node, path) in trk: k = trk[(node, path)]; return sample(k[0], k[1], t, path == 'rotation')
    n = J['nodes'][node]; return np.array(n.get('rotation', [0, 0, 0, 1]) if path == 'rotation' else n.get('translation', [0, 0, 0]), float)
tg = np.round(np.arange(0, T * FPS + 1) / FPS, 6); tg[-1] = T
CS = COPY_FPS // FPS; tgc = np.append(np.concatenate([tg[i] + (tg[i + 1] - tg[i]) * np.arange(CS) / CS for i in range(len(tg) - 1)]), tg[-1])   # the copies' own key grid: CS keys per key of hers, tgc[::CS] == tg
assert len(tgc[::CS]) == len(tg) and np.allclose(tgc[::CS], tg)

def ell(th, sx): return np.array([sx * A_ * np.cos(th), ZC + sx * B_ * np.sin(th)])   # copy 1 = copy 0 turned half way round her: they chase, never meet
def copy_path(k):
    """per frame: (x, z, yaw, scale, run phase 0..1, lam)"""
    sx = 1 if k == 0 else -1; t0 = T0[k]; t1 = t0 + DUR; per = 2 * np.pi * np.sqrt((A_ ** 2 + B_ ** 2) / 2)
    rows, ph, prev, yaw = [], 0.0, None, 0.0
    for t in tgc:
        u = t - t0
        if u <= 0 or t >= t1: rows.append((0, 0, 0, REST, 0, 0)); prev = None; continue
        lam = float(smooth(u / LAM_IN) * (1 - smooth((u - (DUR - LAM_OUT)) / LAM_OUT)))
        th = (CLIPV_RUN * S * u) / per * 2 * np.pi
        p = lam * ell(th, sx)
        if prev is not None:
            d = p - prev; dist = float(np.linalg.norm(d))
            if dist > 1e-5: yaw = float(np.arctan2(d[0], d[1]))
            ph = (ph + dist / (CLIPV_RUN * RT * S)) % 1
        else: yaw = float(np.arctan2(sx, 0.0)) * 0.5   # out of her, turned half to her side
        prev = p; sc = max(REST, S * float(smooth((lam - 0.15) / 0.8)))   # full size only once she is clear of her (the peel overlaps her, small)
        rows.append((p[0], p[1], yaw, sc, ph, lam))
    return np.array(rows)
PATHC = [copy_path(k) for k in range(NC)]   # on the copies' grid (tgc)
for P_ in PATHC:   # the yaw is continuous (no 2 pi jumps), so the slerp between keys never spins the long way
    P_[:, 2] = np.unwrap(P_[:, 2])
PATHS = [P_[::CS] for P_ in PATHC]   # on her 30 fps grid (tg): her glance + the metrics

# her glance: neck + head yaw toward the copy nearest her front (low-passed), a flinch up on the peel, tail up + swish while they run
neck, head, t1_, t2_ = NI['b_neck'], NI['b_head'], NI['b_lure'], NI['b_lure2']   # the frog has no tail: her lure lifts + swishes
HEAD_AT = np.array([0.0, 0.3])   # her head (x, z), glb (eyes z 0.18 .. 0.4)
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
WIN = (0.6, 5.4)
env = smooth((tg - 0.7) / 0.25) * (1 - smooth((tg - 4.75) / 0.5))
ys *= env
flinch = 0.16 * np.exp(-((tg - (GLANCE_T + 0.12)) * 7) ** 2)
tail_up = 0.22 * smooth((tg - 0.85) / 0.35) * (1 - smooth((tg - 4.5) / 0.7))
swish = 0.22 * np.sin((tg - 0.85) * 2 * np.pi * 1.6) * tail_up / 0.22
X, Y = (1, 0, 0), (0, 1, 0)
def pose(i, node, path, t):
    q = local(TI, node, path, t)
    if node == neck: return qmul(q, qmul(qax(Y, 0.45 * ys[i]), qax(X, -0.5 * flinch[i])))
    if node == head: return qmul(q, qmul(qax(Y, 0.55 * ys[i]), qax(X, -flinch[i])))
    if node == t1_: return qmul(q, qmul(qax(X, -tail_up[i]), qax(Y, swish[i])))
    if node == t2_: return qmul(q, qax(Y, 0.8 * swish[i]))
    return q
POSED = [(neck, 'rotation'), (head, 'rotation'), (t1_, 'rotation'), (t2_, 'rotation')]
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
for c in idle['channels']:   # her idle: the same accessors (identical to the float), the posed bones re-keyed on the 30 fps grid
    key = (c['target']['node'], c['target']['path'])
    if key in POSED: continue
    s = idle['samplers'][c['sampler']]; chan(key[0], key[1], None, s['input'], s['output'])
for (nd, path) in POSED:
    chan(nd, path, [pose(i, nd, path, t) if WIN[0] < t < WIN[1] else local(TI, nd, path, t) for i, t in enumerate(tg)])
for k, P_ in enumerate(PATHC):
    m = cmap[k]
    bounce = np.array([local(TR, broot, 'translation', ph * RT) for ph in P_[:, 4]])
    chan(m[broot], 'translation', [[x + sc * bo[0], sc * bo[1] + FOOT, z + sc * bo[2]] if sc > 2 * REST else [0, LIFT, 0] for (x, z, _, sc, _, _), bo in zip(P_, bounce)], tgci)
    chan(m[broot], 'rotation', [qmul(qax(Y, yw), local(TR, broot, 'rotation', ph * RT)) for yw, ph in zip(P_[:, 2], P_[:, 4])], tgci)   # her heading, then the run's own pitch
    chan(m[broot], 'scale', [[sc] * 3 for sc in P_[:, 3]], tgci)
    for jn in joints:
        if jn == broot: continue
        for path in ('rotation', 'translation'):   # the frog's run keys paw / foot / throat / lid translations too
            if (jn, path) in TR: chan(m[jn], path, [local(TR, jn, path, ph * RT) for ph in P_[:, 4]], tgci)
J['animations'].append(an)

WALK_LIFT = 0.0   # glb; her walk's lowest body vertex -1.66 -> ~+0.3 mm (offline, 240 samples / loop)
if WALK_LIFT:
    walk = next(a for a in J['animations'] if a['name'] == 'walk'); pel = NI['b_pelvis']
    assert pel in J['nodes'][broot].get('children', []) and not J['nodes'][broot].get('scale')
    wc = [c for c in walk['channels'] if c['target']['path'] == 'translation' and c['target']['node'] in (broot, pel)]
    wc = [c for c in wc if c['target']['node'] == broot] or wc; assert len(wc) == 1, wc   # b_root's own track if she has one, else the pelvis (b_root's child, identity parent)
    ws = walk['samplers'][wc[0]['sampler']]; wv = acc(J, BIN, ws['output']).astype(np.float32).reshape(-1, 3).copy(); wv[:, 1] += WALK_LIFT
    ws['output'] = add_acc(wv, 5126, 'VEC3')

# metrics: how close the two copies come while both are out, and how much of the loop they are out
both = (PATHS[0][:, 5] > 0.5) & (PATHS[-1][:, 5] > 0.5) & (NC > 1)
gap = 9.0
J['buffers'][0]['byteLength'] = len(BIN)
while len(BIN) % 4: BIN.append(0)
js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
blob = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(BIN)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(BIN), 0x004E4942) + bytes(BIN)
assert bytes(BIN[:len(B0)]) == B0, 'old BIN changed'
open(OUT, 'wb').write(blob)
meta = dict(spirit=SPIRIT, colour='her own (nearest body vertex COLOR_0), drawn as the ghost glow', src=f'git 878eaa04:public/open/spirits/{SPIRIT}-rigged.glb', out=os.path.relpath(OUT, R), clip='idle_copies', dur_s=T, copies=NC, copy_tris=int(len(f)),
            copy_verts=int(len(v)), body_tris=int(len(BF)), tris_before=int(len(BF)) + int(J['accessors'][J['meshes'][1]['primitives'][0]['indices']]['count'] // 3),
            aura_tris=int(NC * len(f)), bones_before=nj0, bones_after=len(sk['joints']), glb_bytes=len(blob), src_bytes=len(SRC_BYTES), size=S,
            ellipse=dict(a=A_, b=B_, zc=ZC), starts_s=T0, dur_each_s=DUR, min_gap_glb=round(gap, 3), pose_window_s=list(WIN), fade='scale + slide into her (no shader)',
            out_frac=round(float(np.mean(np.max([P_[:, 3] for P_ in PATHS], 0) > 0.5 * S)), 3), max_glance_rad=round(float(np.max(np.abs(ys))), 3))
meta['tris_after'] = meta['tris_before'] + meta['aura_tris']
if WALK_LIFT: meta['walk_lift_glb'] = WALK_LIFT
meta['copy_fps'] = COPY_FPS
meta['lure_tris'] = LURE_TRIS; meta['lure_verts'] = int(len(LV)); meta['copy_body_tris'] = int(len(f)) - LURE_TRIS
json.dump(meta, open(os.path.join(D, f'{SPIRIT}-idle-copies.json'), 'w'), indent=1); print(json.dumps(meta))
