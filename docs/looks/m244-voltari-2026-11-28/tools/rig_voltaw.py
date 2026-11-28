"""M244 sheet 22: rig Voltari's awakened forms (copy of sheet 19's rig_lumaw.py) on the HOVARI LINE'S OWN hover rig (m202-hovari-redo tools/rig_hov.py, read and run, never edited:
24 bones, b_hover unkeyed, six clips idle / walk drift / run dart / sit / lie / glance) with checked text swaps only:
  (1) HOVER = 0.90 x 3.75 / her grow, so grown past Lumari (3.75) she still hangs at Lumari's height in the world;
  (2) her AURA part (motif) rides the bone the sculpt named for each piece (<form>-aura.json, in vertex order);
  (3) VOLTARELLE DIVES (her art: nose-down through her hoop): every clip pitches her pelvis (and so her whole body) nose-down about x,
      re-centred on her body, the clip's own motion laid over it; her hoop rides the unpitched hover bone.
Metrics add body_mean_top, hover_low / top, glb_long, all_lowest_with_aura_glb and the culling over every clip (body, eyes, shimmer, aura).
    python rig_voltaw.py <form>  -> ../<form>-rigged.glb + ../<form>-metrics.json"""
import sys, os, json, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.dont_write_bytecode = True; sys.path.insert(0, HERE)
FORM = sys.argv[1]; os.environ['VOLTAW_FORM'] = FORM
import sculpt_voltaw as F; S = F.S
LINE = F.LINE
for p in ('../../vulnyx-2026-11-24/tools', '../../rig-2026-11-24/tools', '../../hovari-2026-11-24/tools'): sys.path.insert(0, os.path.join(LINE, p))
import rigcore as K
GROW = dict(voltarok=4.9, voltarelle=4.6, fulvex=4.4, voltareth=4.5)[FORM]
D = os.path.join(HERE, '..'); GIN, GOUT, MOUT = (os.path.join(D, f'{FORM}{x}') for x in ('.glb', '-rigged.glb', '-metrics.json'))
_write = K.write
def write(path, parts, sk, clips, fps):
    nb = list(sk); ix = nb.index
    A = K.Glb(GIN).meshes()['aura']; aP = A['POSITION'].astype(float); aw = np.zeros((len(aP), len(nb))); o = 0
    for n, bone in json.load(open(GIN.replace('.glb', '-aura.json'))): aw[o:o + n, ix(bone)] = 1; o += n
    assert o == len(aP) and (aw.sum(1) > .99).all(), 'every aura vertex on a bone'
    parts = dict(parts, aura=dict(A, POSITION=(aP + np.array(sk['hover'][1])).astype(np.float32), W=aw))      # the hover plan's UP, as the body
    if FORM == 'voltarelle':
        a = DIVE; jy = sk['pelvis'][1][1]; d = np.array((0, .20, 0))                # pitch about her body's middle (.20 over the pelvis joint)
        for c, poses in clips.items():
            for p in poses: p.R['pelvis'] = p.R['pelvis'] @ K.rx(a); p.T['pelvis'] = p.T['pelvis'] + d - K.rx(a) @ d
    return _write(path, parts, sk, clips, fps)
DIVE = .75
K.write = write
src = open(os.path.join(LINE, 'rig_hov.py')).read()
for a, b in (("H = .219; HOVER = .90;", "H = .219; HOVER = .90 * 3.75 / GROW;"), ("S = importlib.import_module('sculpt_' + FORM)", "S = SMOD"),
             ("FORM, SRC, OUT, MET = sys.argv[1:5];", "FORM, SRC, OUT, MET = FORM_, GIN, GOUT, MOUT;")):
    assert src.count(a) == 1, a; src = src.replace(a, b)
ns = dict(__name__='rig', __file__=os.path.join(LINE, 'rig_hov.py'), GROW=GROW, SMOD=S, FORM_=FORM, GIN=GIN, GOUT=GOUT, MOUT=MOUT)
exec(compile(src, 'rig_hov(' + FORM + ')', 'exec'), ns)
P, T, clips = K.Player(GOUT), ns['T'], ns['clips']
tops = [np.ptp(P.verts('body', P.globals('idle', T['idle'] * k / 120))[:, 1]) for k in range(120)]
lo, hi = np.full(3, 9.), np.full(3, -9.); il, it = 9., -9.; alow = 9.
for c in clips:
    for k in range(60):
        g = P.globals(c, T[c] * k / 60); X = np.vstack([P.verts(q, g) for q in ('body', 'eyes', 'shimmer', 'aura')]); lo = np.minimum(lo, X.min(0)); hi = np.maximum(hi, X.max(0)); alow = min(alow, X[:, 1].min())
        if c == 'idle': il, it = min(il, X[:, 1].min()), max(it, X[:, 1].max())
ctr = (lo + hi) / 2; M = json.load(open(MOUT)); bv = P.m['body']['POSITION']
M.update(form=FORM, grow=GROW, body_mean_top=round(float(np.mean(tops)), 3), hover_low=round(float(il), 3), hover_top=round(float(it), 3), all_lowest_with_aura_glb=round(float(alow), 3),
         glb_long=round(float(np.ptp(bv[:, 2])), 4), body_verts=int(len(bv)), aura_tris=len(P.m['aura']['F']), extent_lo=lo.round(3).tolist(), extent_hi=hi.round(3).tolist(),
         cull=dict(c=[round(float(x), 2) for x in ctr], r=round(float(np.linalg.norm(hi - ctr)) + .12, 2), min=[round(float(x) - .12, 2) for x in lo], max=[round(float(x) + .12, 2) for x in hi]))
uy = M['hover_m'] / M['unit_m']; X0 = P.verts('body', P.globals('idle', 0)); hd, tl = bv[:, 1] - uy > .75, bv[:, 1] - uy < .25
M.update(dive=DIVE if FORM == 'voltarelle' else 0, head_below_tail=bool(X0[hd, 1].mean() < X0[tl, 1].mean()))
json.dump(M, open(MOUT, 'w'), indent=1); print('grow', GROW, 'top', M['body_mean_top'], 'hover', M['hover_low'], M['hover_top'], 'lowest+aura', M['all_lowest_with_aura_glb'], 'cull', M['cull'], 'glb_long', M['glb_long'], 'verts', len(bv))
