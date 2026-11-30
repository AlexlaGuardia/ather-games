"""IDLE-PROPS s1 PROOF (not wired): Voltowrak (#127) gets one idle clip, 'idle_bolts', where her stripped ground lightning
(docs/looks/prop-library-2026-11-29/voltowrak-ground-lightning.glb, her frame) is SUMMONED, crackles, and is PUT AWAY again.
    python3 build_idle_prop.py [<rigged.glb in>] [<out.glb>]
Edits the shipped glb, never re-sculpts: every byte of the old BIN chunk is kept as a prefix (body / eyes / aura / clips unchanged),
the prop is appended as its own skinned mesh 'prop' on five new bones b_bolt0..4 (children of b_root, one per bolt), and the new clip
is the live idle's own channels (same accessors) + a scale + y-rotation track per bolt bone. Same 7.5 s as her idle, ends where it starts.
Each bolt bone sits at the bolt's top (under her belly); the strike grows it out of her to the ground (y stretched so the tip lands
GROUND_MM above the floor instead of the sculpt's .085 glb hover), it flickers, re-strikes once, and is drawn back up into her."""
import sys, os, json, struct, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(HERE, '..'); R = os.path.join(HERE, '../../../..')
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(R, 'docs/looks/m244-voltowl-2026-11-28/voltowrak-rigged.glb')
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(D, 'voltowrak-idle-bolts.glb')
PROP = os.path.join(R, 'docs/looks/prop-library-2026-11-29/voltowrak-ground-lightning.glb')
FPS, GROUND, REST = 30, 0.006, 1e-3   # prop keys per second; tip height (glb) at full strike, ~3 mm; bolt bones' rest scale (away, not 0: keeps the rest pose invertible for Blender's importer)
RNG = np.random.default_rng(127)

def rd(p):
    b = open(p, 'rb').read(); jl = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + jl]); o = 20 + jl
    bl = struct.unpack('<I', b[o:o + 4])[0]; return j, bytearray(b[o + 8:o + 8 + bl])
def acc(j, bin_, i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
    dt = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}[a['componentType']]
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0); return np.frombuffer(bin_, dt, a['count'] * n, o).reshape(a['count'], n).copy()

J, BIN = rd(SRC); PJ, PB = rd(PROP)
pp = PJ['meshes'][0]['primitives'][0]; P = acc(PJ, PB, pp['attributes']['POSITION']); C = acc(PJ, PB, pp['attributes']['COLOR_0']); F = acc(PJ, PB, pp['indices']).reshape(-1, 3)
# connected components (union-find over faces) -> group by angle round her into the five bolts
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
# seed the five on the longest comps (the main bolts), then hang each branch on the nearest-angle main bolt
size = sorted(comps, key=lambda c: -np.ptp(P[lab == c], 0).max()); mains = size[:5]
def adist(a, b): d = abs(a - b) % (2 * np.pi); return min(d, 2 * np.pi - d)
bolt_of = {c: min(range(5), key=lambda k: adist(ang[c], ang[mains[k]])) for c in comps}
vb = np.array([bolt_of[c] for c in lab])
print('prop', len(P), 'verts', len(F), 'tris', len(comps), 'components ->', [int((vb == k).sum()) for k in range(5)], 'verts per bolt')

# new bones: one per bolt at its top (b_root's bind is identity, so root-local = mesh space)
sk = J['skins'][0]; ibm_i = sk['inverseBindMatrices']; IBM = acc(J, BIN, ibm_i).reshape(-1, 4, 4)
root = next(i for i, n in enumerate(J['nodes']) if n.get('name') == 'b_root'); assert sk['joints'][0] == root and not J['nodes'][root].get('rotation')
assert np.allclose(IBM[0], np.eye(4), atol=1e-6), 'b_root bind is not identity: root-local != mesh space'   # her root may move (sit / lie): the bolts ride it, as the stripped prop did
tops, bots = [], []
for k in range(5):
    q = P[vb == k]; t = q[np.argmax(q[:, 1])].copy(); tops.append(t); bots.append(q[:, 1].min())
nb0 = len(J['nodes']); nj0 = len(sk['joints']); new_ibm = []
for k in range(5):
    J['nodes'].append({'name': f'b_bolt{k}', 'translation': [float(x) for x in tops[k]], 'scale': [REST] * 3})   # rest = put away: a clip without bolt tracks (idle, walk...) never shows them
    J['nodes'][root].setdefault('children', []).append(nb0 + k); sk['joints'].append(nb0 + k)
    m = np.eye(4, dtype=np.float32); m[:3, 3] = -tops[k]; new_ibm.append(m.T)      # glTF column-major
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

# IBM: rewrite the accessor to a new view = old matrices + five new (the old view's bytes stay where they were, unused by IBM now)
IBM2 = np.concatenate([acc(J, BIN, ibm_i).astype(np.float32), np.array(new_ibm, np.float32).reshape(5, 16)])
sk['inverseBindMatrices'] = add_acc(IBM2, 5126, 'MAT4')
# normals (area-weighted vertex normals; the body carries NORMAL too)
N = np.zeros_like(P); fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
for i in range(3): np.add.at(N, F[:, i], fn)
N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
JNT = np.zeros((len(P), 4), np.uint8); JNT[:, 0] = nj0 + vb; WGT = np.zeros((len(P), 4), np.uint8); WGT[:, 0] = 255
prim = {'attributes': {'POSITION': add_acc(P.astype(np.float32), 5126, 'VEC3', 34962, mm=True), 'COLOR_0': add_acc(C.astype(np.uint8), 5121, 'VEC4', 34962, norm=True),
                       'JOINTS_0': add_acc(JNT, 5121, 'VEC4', 34962), 'WEIGHTS_0': add_acc(WGT, 5121, 'VEC4', 34962, norm=True), 'NORMAL': add_acc(N.astype(np.float32), 5126, 'VEC3', 34962)},
        'indices': add_acc(F.reshape(-1).astype(np.uint16), 5123, 'SCALAR', 34963)}
J['meshes'].append({'name': 'prop', 'primitives': [prim]}); J['nodes'].append({'name': 'prop', 'mesh': len(J['meshes']) - 1, 'skin': 0})
J['scenes'][0]['nodes'].append(len(J['nodes']) - 1)

# the clip: idle's own channels + per-bolt scale / rotation
idle = next(a for a in J['animations'] if a['name'] == 'idle'); T = float(J['accessors'][idle['samplers'][0]['input']]['max'][0])
t = np.round(np.arange(0, T * FPS + 1) / FPS, 6).astype(np.float32); t[-1] = T; ti = add_acc(t, 5126, 'SCALAR', mm=True)
order = RNG.permutation(5)
def ease(x): x = np.clip(x, 0, 1); return 1 - (1 - x) ** 3
S_ON, S_GROW, RESTRIKE, S_OFF, S_PULL = 2.30, 0.12, 3.55, 4.70, 0.22
an = {'name': 'idle_bolts', 'channels': [dict(c) for c in idle['channels']], 'samplers': [dict(s) for s in idle['samplers']]}
env_all = []
for k in range(5):
    on = S_ON + .07 * order[k]; off = S_OFF + .06 * order[k]
    g = ease((t - on) / S_GROW) * (1 - ease((t - off) / S_PULL))                  # 0 -> 1 strike, 1 -> 0 drawn back up
    rs = 1 - .85 * np.exp(-((t - (RESTRIKE + .03 * order[k])) * 30) ** 2)           # one re-strike flash mid-way
    crack = np.where(g > .999, .9 + .1 * RNG.random(len(t)), 1.0)                  # flicker while held (never past full)
    s = g * rs * crack; s = np.maximum(s, REST); s[0] = s[-1] = REST; env_all.append(s)
    sc = np.stack([s, s * SY[k], s], 1).astype(np.float32)
    yaw = np.where(g > .02, RNG.uniform(-.14, .14, len(t)), 0.0); yaw[0] = yaw[-1] = 0
    rot = np.stack([0 * yaw, np.sin(yaw / 2), 0 * yaw, np.cos(yaw / 2)], 1).astype(np.float32)
    for path, arr in (('scale', sc), ('rotation', rot)):
        an['samplers'].append({'input': ti, 'output': add_acc(arr, 5126, 'VEC3' if path == 'scale' else 'VEC4'), 'interpolation': 'LINEAR'})
        an['channels'].append({'sampler': len(an['samplers']) - 1, 'target': {'node': nb0 + k, 'path': path}})
J['animations'].append(an)

# write: JSON + BIN; the old BIN is an untouched prefix of the new one
J['buffers'][0]['byteLength'] = len(BIN)
while len(BIN) % 4: BIN.append(0)
js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(BIN)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(BIN), 0x004E4942) + bytes(BIN)
open(OUT, 'wb').write(out)
J0, B0 = rd(SRC); assert BIN[:len(B0)] == B0, 'old BIN changed'
meta = dict(src=os.path.relpath(SRC, R), out=os.path.relpath(OUT, R), clip='idle_bolts', dur_s=T, fps_prop=FPS, prop_tris=int(len(F)), prop_verts=int(len(P)),
            bolts=5, bones_before=nj0, bones_after=len(sk['joints']), glb_bytes=len(out), src_bytes=os.path.getsize(SRC),
            strike_s=[round(S_ON, 2), round(S_ON + .28 + S_GROW, 2)], restrike_s=RESTRIKE, put_away_s=[S_OFF, round(S_OFF + .24 + S_PULL, 2)],
            y_stretch=[round(float(x), 3) for x in SY], visible_frac=round(float(np.mean(np.max(env_all, 0) > .02)), 3))
json.dump(meta, open(os.path.join(D, 'voltowrak-idle-bolts.json'), 'w'), indent=1); print(json.dumps(meta))
