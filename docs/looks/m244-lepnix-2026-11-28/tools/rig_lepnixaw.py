"""M244 sheet 29: rig Lepnix's awakened forms on THE LIVE LEPNIX'S OWN RIG: m202 rig_lep.py (the base Lepara's 20 bones with the FOAL joints
+ her four-legged clips, trot_lepnix.py), read and run with only its sculpt + file paths swapped. Steps in at rigcore.write:
  (1) her AURA part (motif, energy) rides the bone the sculpt named for each piece (<form>-aura.json, in vertex order)
  (2) MARAYA REARS (art #122, the pose over a prop): her idle rises onto her hind legs mid-cycle (pivot at the hind hooves, forelegs
      tucked, head held up, tail lifted clear), then settles back to four hooves; grounded every key like the live idle
Metrics add aura_tris / body_verts / glb_long / glb_tall / idle_top_max / all_lowest_with_aura_glb (every clip, body + eyes + aura).
    /tmp/vulnyx-spike/venv/bin/python rig_lepnixaw.py <form>     -> ../<form>-rigged.glb + ../<form>-metrics.json"""
import sys, os, json, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.dont_write_bytecode = True
AW = sys.argv[1]; os.environ['LEPNIXAW_FORM'] = AW; sys.path.insert(0, HERE)
import sculpt_lepnixaw as SA
import rigcore as K
OUTD = os.path.abspath(os.path.join(HERE, '..')); GIN = os.path.join(OUTD, f'{AW}.glb'); GOUT = os.path.join(OUTD, f'{AW}-rigged.glb'); MOUT = os.path.join(OUTD, f'{AW}-metrics.json')
RL = os.path.join(SA.M202, 'rig_lep.py'); src = open(RL).read()
REAR = '''
_idle_stand = idle
def idle(u):
    """MARAYA (M244 sheet 29): stands, then REARS onto her hind legs (u .30-.70), forelegs tucked, head up, tail lifted; settles back"""
    r = pulse(u, .28, .40, .60, .72)
    if r < 1e-4: return _idle_stand(u)
    p = _idle_stand(u); a = -.78 * r; Rr = rx(a); c = np.array([0, .03, -.30]); p.R['root'] = Rr; p.T['root'] = c - Rr @ c
    p.rot('neck', rx(-a * .45)); p.rot('head', rx(-a * .30)); p.rot('tail', rx(.95 * r))
    for s in ('l', 'r'):
        q = hoof0(s, False); leg2(p, s, False, (q[0], .03, q[2] + .05 * r))
        A = p.glob('arm_' + s)[1]; q = hoof0(s, True); leg2(p, s, True, (1 - r) * np.array([q[0], .03, q[2]]) + r * (A + np.array([0, -.12, .07])))
    return ground(p, 0)
''' if AW == 'maraya' else ''
for a, b in (("FORM = sys.argv[1]; F = importlib.import_module('sculpt_' + FORM); S = F.S", "FORM = 'lepnix'; S = SA.S"),
             ("open(os.path.join(HERE, 'trot_lepnix.py')).read() + \"\\nclips", "open(os.path.join(HERE, 'trot_lepnix.py')).read() + REAR + \"\\nclips"),
             ("D = os.path.join(HERE, '..'); ", "D = OUTD; "),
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
sys.argv = [RL, 'lepnix']
exec(compile(src, RL, 'exec'), dict(__name__='rig_lep', __file__=RL, SA=SA, OUTD=OUTD, GIN=GIN, GOUT=GOUT, MOUT=MOUT, REAR=REAR))
P = K.Player(GOUT); M = json.load(open(MOUT)); pos = P.m['body']['POSITION']; lo, tops = 9., []
for c in P.clips:
    d = P.dur(c)
    for k in range(48):
        g = P.globals(c, d * k / 48); lo = min(lo, min(P.verts(q, g)[:, 1].min() for q in ('body', 'eyes', 'aura')))
        if c == 'idle': tops.append(P.verts('body', g)[:, 1].max())
M.update(form=AW, aura_tris=int(len(P.m['aura']['F'])), aura_bones=STATS, body_verts=int(len(pos)), glb_long=round(float(np.ptp(pos[:, 2])), 4), glb_tall=round(float(pos[:, 1].max()), 4),
         span_glb=round(float(np.ptp(pos[:, 0])), 4), idle_top_max=round(float(max(tops)), 4), all_lowest_with_aura_glb=round(float(lo), 4))
json.dump(M, open(MOUT, 'w'), indent=1); print('AW', AW, {k: M[k] for k in ('bones', 'aura_tris', 'glb_long', 'glb_tall', 'body_mean_top', 'idle_top_max', 'all_lowest_with_aura_glb', 'body_verts')})
