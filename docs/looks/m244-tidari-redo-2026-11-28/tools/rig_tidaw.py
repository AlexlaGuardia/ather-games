"""REDO 2026-11-29 (Alex 11-28 'too alike'): each form HOLDS her art's pose in idle / glance (IDLE_POSE: the wing stance, the beat count,
the body's pitch, the head's counter), so the four read apart at a glance; walk / run / sit / lie stay the line's flight:
  TIDAROK  wings RAISED high and wide in a V (her art's spread), a slow heavy beat; chest up.
  NIMBELLE wings spread FLAT and long in a glide, a slow shallow flutter; her body tipped up, beak to the sky.
  TIDARVEX a fast lopsided beat (near wing up, far wing down), tipped forward into her dash, head level.
  TIDARETH wings FOLDED to her sides (the line's sleep fold): she hangs still and upright, the strange one.
M244 sheet 24: rig Tidari's awakened forms (copy of sheet 22's rig_voltaw.py) on the HOVARI LINE'S OWN hover rig (m202-hovari-redo tools/rig_hov.py, read and run, never edited:
24 bones, b_hover unkeyed, six clips idle / walk drift / run dart / sit / lie / glance) with checked text swaps only:
  (1) HOVER = 0.90 x 3.75 / her grow, so grown past Lumari (3.75) she still hangs at Lumari's height in the world;
  (2) her AURA part (motif) rides the bone the sculpt named for each piece (<form>-aura.json, in vertex order);
  (3) (sheet 22's Voltarelle dive is not used: no Tidari form dives.)
Metrics add body_mean_top, hover_low / top, glb_long, all_lowest_with_aura_glb and the culling over every clip (body, eyes, shimmer, aura).
    python rig_voltaw.py <form>  -> ../<form>-rigged.glb + ../<form>-metrics.json"""
import sys, os, json, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.dont_write_bytecode = True; sys.path.insert(0, HERE)
FORM = sys.argv[1]; os.environ['TIDAW_FORM'] = FORM
import sculpt_tidaw as F; S = F.S
LINE = F.LINE
for p in ('../../vulnyx-2026-11-24/tools', '../../rig-2026-11-24/tools', '../../hovari-2026-11-24/tools'): sys.path.insert(0, os.path.join(LINE, p))
import rigcore as K
GROW = dict(tidarok=4.9, nimbelle=4.6, tidarvex=4.4, tidareth=4.5)[FORM]
D = os.path.join(HERE, '..'); GIN, GOUT, MOUT = (os.path.join(D, f'{FORM}{x}') for x in ('.glb', '-rigged.glb', '-metrics.json'))
_write = K.write
def write(path, parts, sk, clips, fps):
    nb = list(sk); ix = nb.index
    live = K.Glb(GIN).meshes()
    if 'aura' not in live: return _write(path, parts, sk, clips, fps)                    # PROP-STRIP 11-29: Tidarok ships no aura part
    A = live['aura']; aP = A['POSITION'].astype(float); aw = np.zeros((len(aP), len(nb))); o = 0
    for n, bone in json.load(open(GIN.replace('.glb', '-aura.json'))): aw[o:o + n, ix(bone)] = 1; o += n
    assert o == len(aP) and (aw.sum(1) > .99).all(), 'every aura vertex on a bone'
    parts = dict(parts, aura=dict(A, POSITION=(aP + np.array(sk['hover'][1]) + (0, AURA_DY, 0)).astype(np.float32), W=aw))      # the hover plan's UP, as the body
    if FORM == 'voltarelle':   # sheet 22 only: no Tidari form dives (kept so the copy stays a checked diff)
        a = DIVE; jy = sk['pelvis'][1][1]; d = np.array((0, .20, 0))                # pitch about her body's middle (.20 over the pelvis joint)
        for c, poses in clips.items():
            for p in poses: p.R['pelvis'] = p.R['pelvis'] @ K.rx(a); p.T['pelvis'] = p.T['pelvis'] + d - K.rx(a) @ d
    return _write(path, parts, sk, clips, fps)
DIVE = .75
AURA_DY = dict(tidarvex=-.22).get(FORM, 0.)   # REDO: Tidarvex's wake trails a little lower, so the still wake (not her beating toes) is what meets the gallery floor
# PROP-STRIP 11-29: Tidarok's splash, Nimbelle's mist and Tidareth's ripple rings were never her lowest point (her hanging body is, in every
# clip), so stripping them leaves hover_low / extents / cull as they were: no floor point needed, her hover does not move.
IDLE_POSE = dict(   # wings() kwargs for the hover stance, beats per idle cycle, pelvis pitch (+ = nose down), head counter
    tidarok=dict(w=dict(base=-.02, amp=.22, back=-.30, sweep=.12, pitch=-.10, tip=.14), beats=12, pitch=-.16, head=.10),
    nimbelle=dict(w=dict(base=-.62, amp=.09, back=-.16, sweep=.05, pitch=-.06, tip=.06, lag=(.3, .6)), beats=6, pitch=-.42, head=-.10),
    tidarvex=dict(w=dict(base=-.10, amp=.55, back=.20, sweep=.30, dl=.38, dr=-.46), beats=22, pitch=.16, head=-.16),
    tidareth=dict(w=dict(base=-1.30, amp=.03, back=1.50, sweep=.03, pitch=.10, tip=.04, bend=.16, lag=(.3, .6), petals=0), beats=4, pitch=-.06, head=.0,
                  feet=-.12))[FORM]   # RING 11-29: her feet hold still, curled round the ring's bar in every clip (the ring rides her pelvis)
K.write = write
src = open(os.path.join(LINE, 'rig_hov.py')).read()
for a, b in (("H = .219; HOVER = .90;", "H = .219; HOVER = .90 * 3.75 / GROW;"), ("S = importlib.import_module('sculpt_' + FORM)", "S = SMOD"),
             ("FORM, SRC, OUT, MET = sys.argv[1:5];", "FORM, SRC, OUT, MET = FORM_, GIN, GOUT, MOUT;"),
             ("def hov(u, p=None, beats=20):", "def hov(u, p=None, beats=IP['beats']):"),
             ("p = p or Pose(SK); t = TAU * u; wings(p, TAU * beats * u);", "p = p or Pose(SK); t = TAU * u; wings(p, TAU * beats * u, **IP['w']);"),
             ("p.R['chest'] = rx(.015 * np.sin(2 * t)); tail(p, -.10", "p.R['pelvis'] = rx(IP['pitch']) @ p.R['pelvis']; p.rot('head', rx(IP['head'])); p.R['chest'] = rx(.015 * np.sin(2 * t)); tail(p, -.10"),
             ("p = hov(u, beats=16);", "p = hov(u, beats=IP['beats'] * 4 // 5);"),
             ("def feet(p, k): [p.rot('foot_' + s, rx(k)) for s in 'lr']", "def feet(p, k): [p.rot('foot_' + s, rx(IP.get('feet', k))) for s in 'lr']")):
    assert src.count(a) == 1, a; src = src.replace(a, b)
ns = dict(IP=IDLE_POSE, __name__='rig', __file__=os.path.join(LINE, 'rig_hov.py'), GROW=GROW, SMOD=S, FORM_=FORM, GIN=GIN, GOUT=GOUT, MOUT=MOUT)
exec(compile(src, 'rig_hov(' + FORM + ')', 'exec'), ns)
P, T, clips = K.Player(GOUT), ns['T'], ns['clips']
tops = [np.ptp(P.verts('body', P.globals('idle', T['idle'] * k / 120))[:, 1]) for k in range(120)]
lo, hi = np.full(3, 9.), np.full(3, -9.); il, it = 9., -9.; alow = 9.
for c in clips:
    for k in range(60):
        g = P.globals(c, T[c] * k / 60); X = np.vstack([P.verts(q, g) for q in ('body', 'eyes', 'shimmer', 'aura') if q in P.m]); lo = np.minimum(lo, X.min(0)); hi = np.maximum(hi, X.max(0)); alow = min(alow, X[:, 1].min())
        if c == 'idle': il, it = min(il, X[:, 1].min()), max(it, X[:, 1].max())
ctr = (lo + hi) / 2; M = json.load(open(MOUT)); bv = P.m['body']['POSITION']
M.update(form=FORM, grow=GROW, body_mean_top=round(float(np.mean(tops)), 3), hover_low=round(float(il), 3), hover_top=round(float(it), 3), all_lowest_with_aura_glb=round(float(alow), 3),
         glb_long=round(float(np.ptp(bv[:, 2])), 4), body_verts=int(len(bv)), aura_tris=len(P.m['aura']['F']) if 'aura' in P.m else 0, extent_lo=lo.round(3).tolist(), extent_hi=hi.round(3).tolist(),
         cull=dict(c=[round(float(x), 2) for x in ctr], r=round(float(np.linalg.norm(hi - ctr)) + .12, 2), min=[round(float(x) - .12, 2) for x in lo], max=[round(float(x) + .12, 2) for x in hi]))
uy = M['hover_m'] / M['unit_m']; X0 = P.verts('body', P.globals('idle', 0)); hd, tl = bv[:, 1] - uy > .75, bv[:, 1] - uy < .25
M.update(dive=0, head_below_tail=bool(X0[hd, 1].mean() < X0[tl, 1].mean()))
json.dump(M, open(MOUT, 'w'), indent=1); print('grow', GROW, 'top', M['body_mean_top'], 'hover', M['hover_low'], M['hover_top'], 'lowest+aura', M['all_lowest_with_aura_glb'], 'cull', M['cull'], 'glb_long', M['glb_long'], 'verts', len(bv))
