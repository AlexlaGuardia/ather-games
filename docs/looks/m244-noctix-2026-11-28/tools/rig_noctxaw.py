"""M244 Noctix's awakened four (sheet 25, the sheet-21 rig wrapper re-pointed): rig on the LIVE Noctyx-line rig (m202-noctyx-line tools/rig_noct.py, run unchanged: the base's 32-bone flier
plan fitted to her landmarks, clips idle / walk (hop) / run (= FLY) / glide / sit / lie (= sleep) / hang) and step in at rigcore.write:
  (1) her AURA part rides one bone per colour (sculpt_noctaw AURA_BONE; 'near' = skinned like the nearest body vertex)
  (2) Noctithar HANGS his legs (he hovers: his wake, the aura under his feet, is his lowest point and sits on the water); Undelle points her toes in the idle
  (3) ground headroom: every grounded clip's lowest key >= 1 mm glb
    uv run --no-project --with numpy,scipy,trimesh,networkx python rig_noctaw.py <form>   (reads ../build/<form>.glb)
-> ../build/<form>-rigged.glb + ../<form>-metrics.json (rig_noct's metrics + aura lowest, body_mean_top, glb_long, aura_tris, dial)."""
import sys, os, runpy, json, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.dont_write_bytecode = True
FORM = sys.argv[1]; os.environ['NOCTXAW_FORM'] = FORM
LIVE = os.path.join(HERE, '../../m202-noctyx-line-2026-11-26/tools')
for p in (os.path.join(HERE, '../../vulnyx-2026-11-24/tools'), os.path.join(HERE, '../../rig-2026-11-24/tools'), LIVE, HERE): sys.path.insert(0, p)
import rigcore as K
import sculpt_noctxaw as S
D = os.path.join(HERE, '..'); GIN, GOUT, MOUT = os.path.join(D, 'build', f'{FORM}.glb'), os.path.join(D, 'build', f'{FORM}-rigged.glb'), os.path.join(D, f'{FORM}-metrics.json')
DIAL = dict(noctithar=3.0, undelle=2.6, noctivex=2.55, noctixeth=2.85)[FORM]
OPEN = dict(noctithar=(.10, .05, 0, .34), undelle=(.30, .10, 0, .30), noctivex=(.22, .05, .12, .34), noctixeth=(.0, .10, .05, .15))[FORM]   # flap, tip, sweep, spread
HANG = FORM == 'noctithar'       # Noctithar hovers: legs hanging; his wake (aura, under his feet) is what sits on the water, so his body floats ~7 cm glb up
TOES = False                     # (Undelle's pointed toes were tried: the game re-plants the bat's feet flat at runtime, so the idle floated 4.9 cm in the gallery; she stands flat in her rings)
HOVER = 0
# PROP-STRIP 11-29: Noctithar's wake (his lowest point, on the root bone, rest y -.1784 glb) is gone, but he still HOVERS at the height it held
# him: a point on the root at the wake's old lowest y stands in for it in the ground lift below, so his body + clips stay as they were.
FLOOR = -.1784 if FORM == 'noctithar' else None
STATS = {}
_write = K.write
def write(path, parts, sk, clips, fps):
    if not S.AURA_BONE: S.N.apply(FORM); S.aura()
    nb = list(sk); ix = nb.index; V0 = parts['body']['POSITION'].astype(float); W = parts['body']['W']
    live = K.Glb(GIN).meshes(); HAS = 'aura' in live                              # PROP-STRIP 11-29: Noctithar / Undelle / Noctivex ship no aura part
    A = live['aura'] if HAS else None; aP = A['POSITION'].astype(float) if HAS else np.zeros((0, 3)); aC = A['COLOR_0'][:, :3].astype(int) if HAS else np.zeros((0, 3), int); aw = np.zeros((len(aP), len(nb)))
    from scipy.spatial import cKDTree
    for col, bn in (S.AURA_BONE.items() if HAS else ()):
        k = np.abs(aC - S.lin(col)).max(1) <= 1
        if bn == 'near': aw[k] = W[cKDTree(V0).query(aP[k])[1]]
        else: aw[k] = 0; aw[k, ix(bn)] = 1
        STATS.setdefault('aura', {})[bn] = STATS.get('aura', {}).get(bn, 0) + int(k.sum())
    assert (aw.sum(1) > .99).all(), 'every aura vertex on a bone'
    if HAS: parts = dict(parts, aura=dict(A, W=aw))
    g = sys._getframe(1).f_globals                                                    # rig_noct's own pose helpers (write is called from inside it)
    n = len(clips['idle']) - 1                                                        # every awakened form's art holds her wings OPEN: the idle keeps them spread
    for i, p in enumerate(clips['idle']):                                             # (the live Noctara's idle wraps them round her as a cloak)
        u = (i % n) / n; br = np.sin(2 * np.pi * u * 3); k = g['pulse'](u, .40, .46, .50, .58)
        g['wings'](p, g['openw'](OPEN[0] + .03 * br + .10 * k, OPEN[1] + .03 * br, 0, 0, OPEN[2], OPEN[3]))
    STATS['idle_wings'] = 'open'
    if HANG or TOES:
        for c in ('idle', 'walk', 'sit', 'lie') if HANG else ('idle',):
            for p in clips[c]:
                for s in 'lr':
                    if HANG: p.rot('leg_' + s, K.rx(.20)); p.rot('shin_' + s, K.rx(.10)); p.rot('foot_' + s, K.rx(.55))
                    else: p.rot('foot_' + s, K.rx(.60))
        STATS['hang' if HANG else 'toes'] = True
    for c in ('idle', 'walk', 'sit', 'lie'):
        lo = min(min(K.skin(parts[q]['POSITION'].astype(float), parts[q]['W'], sk, p)[:, 1].min() for q in ('body', 'eyes', 'aura') if q in parts) for p in clips[c])
        if FLOOR is not None: lo = min(lo, min(K.skin(np.array([[0, FLOOR, 0]]), np.eye(len(nb))[[ix('root')]], sk, p)[0, 1] for p in clips[c]))
        STATS.setdefault('key_low', {})[c] = round(float(lo), 4)
        tgt = HOVER or .001                                                       # a hoverer floats with her lowest point HOVER over the ground (both ways)
        if lo < tgt or HOVER:
            for p in clips[c]: p.T['root'] = np.asarray(p.T['root'], float) + (0, tgt - lo, 0)
            STATS.setdefault('lift', {})[c] = round(float(tgt - lo), 4)
    print('NOCTAW', STATS); return _write(path, parts, sk, clips, fps)
K.write = write
sys.argv = [os.path.join(LIVE, 'rig_noct.py'), FORM, GIN, GOUT, MOUT]; runpy.run_path(sys.argv[0], run_name='__main__')

P = K.Player(GOUT); M = json.load(open(MOUT)); alow, lo, hi = 9., np.full(3, 9.), np.full(3, -9.); tall, lng = [], []
for c in ('idle', 'walk', 'run', 'glide', 'sit', 'lie'):
    T = M[c]['dur_s']
    for k in range(60):
        g = P.globals(c, T * k / 60); X = np.vstack([P.verts(q, g) for q in ('body', 'eyes', 'aura') if q in P.m]); alow = min(alow, X[:, 1].min()); lo, hi = np.minimum(lo, X.min(0)), np.maximum(hi, X.max(0))
        if c == 'idle': b = P.verts('body', g); tall.append(b[:, 1].max()); lng.append(np.ptp(b[:, 2]))
bv = P.m['body']['POSITION']
M.update(dial=DIAL, all_lowest_with_aura_glb=round(float(alow), 4), body_mean_top=round(float(np.mean(tall)), 3), glb_long=round(float(np.mean(lng)), 4),
         span_rest_glb=round(float(np.ptp(bv[:, 0])), 3), body_verts=int(len(bv)), aura_tris=len(P.m['aura']['F']) if 'aura' in P.m else 0, extent_lo=np.round(lo, 3).tolist(), extent_hi=np.round(hi, 3).tolist(), noctaw=STATS)
json.dump(M, open(MOUT, 'w'), indent=1); print('dial', DIAL, 'lowest+aura', M['all_lowest_with_aura_glb'], 'top', M['body_mean_top'], 'long', M['glb_long'], 'span', M['span_rest_glb'], 'verts', M['body_verts'])
