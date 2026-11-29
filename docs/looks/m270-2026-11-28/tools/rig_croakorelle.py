"""M270 (world, 11-28): CROAKORELLE's rig = sheet 12's rig_croakorew.py (copied; m244-croakore tools) on her M270 sculpt (sculpt_croakorelle.py):
    python rig_croakorelle.py <in.glb> <out-rigged.glb> <metrics.json>
The live Croakore frog rig (the BASE Croakling's 19 bones + five clips, m174 rig_croakling.py read and run, never edited) + the GROUND bone, and
her HAIR: each of her lure strands rides its own two-bone chain off the head (hair<k>a at the root on her crown, hair<k>b half way along), the
strand's verts weighted along it, the bulb on the outer bone. The chains carry baked springs (the head's acceleration, the m244-quality pass c
spring, a slower one than the lure's: hair is heavier) plus a slow sway, phase-shifted strand to strand, so her hair moves in every clip.
The base lure chain stays in the skeleton (empty: her lure is gone) so the clips run as written. The ground crystals ride the ground bone."""
import sys, os, json, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.dont_write_bytecode = True; sys.path.insert(0, HERE)
FORM = 'croakorelle'; GLB_IN, GLB_OUT, MET_OUT = sys.argv[1:4]
import sculpt_croakorelle as F; S = F.S
import croak_common as C
from scipy.spatial import cKDTree
src = open(os.path.join(C.BASE, 'rig_croakling.py')).read()
for a, b in (("os.path.join(HERE, '../croakling.glb')", "GLB_IN"), ("os.path.join(HERE, '../croakling-rigged.glb')", "GLB_OUT"),
             ("os.path.join(HERE, '../croakling-metrics.json')", "MET_OUT"),
             ("parts['eyes'] = dict(live['eyes'], W=K.four(e));", "parts['eyes'] = dict(live['eyes'], W=K.four(e)); aP, aw = HOOK_AURA(parts, live, W, V0, nb);"),
             ("def low(p): return min(K.skin(V0, W, SK, p)[:, 1].min(), K.skin(eP, e, SK, p)[:, 1].min())",
              "def low(p): return min(K.skin(V0, W, SK, p)[:, 1].min(), K.skin(eP, e, SK, p)[:, 1].min(), K.skin(aP, aw, SK, p)[:, 1].min())"),
             ("path = GLB_OUT; K.write(", "HOOK_SPRING(clips, T, SK, ground); path = GLB_OUT; K.write("),
             # sheet 12: a GROUND bone under the root, posed every frame to undo the root's lean + hop, so what lies on the ground stays flat on it
             ("'lure3': ('lure2', tuple(S.L2))}", "'lure3': ('lure2', tuple(S.L2)), 'ground': ('root', (0, 0, 0)), **HAIR_SK}"),
             ("import numpy as np, rigcore as K, sculpt_croakling as S", "import numpy as np, rigcore as K"),
             # her head rides higher (sculpt lift(): DY), so the neck / head / throat joints, the head + lid masks and the head segment follow it
             ("'neck': ('chest', (0, .40, .05)), 'head': ('neck', (0, .48, .06))", "'neck': ('chest', (0, .40 + DY * .6, .05)), 'head': ('neck', (0, .48 + DY, .06 + DZ))"),
             ("'throat': ('chest', (0, .40, .24))", "'throat': ('chest', (0, .40 + DY, .24 + DZ))"),
             ("hed = isp(HD) & (V0[:, 1] > .43) & ~arm; thr = isp(TH) & ~arm & ~hed & (V0[:, 1] < .43)", "hed = isp(HD) & (V0[:, 1] > .43 + DY) & ~arm; thr = isp(TH) & ~arm & ~hed & (V0[:, 1] < .43 + DY)"),
             ("('neck', (0, .40, .05), (0, .46, .06), .14, g(bod | hed)),", "('neck', (0, .40 + DY * .6, .05), (0, .46 + DY, .06 + DZ), .14, g(bod | hed)),"),
             ("('head', (0, .50, .06), (0, .62, .12), .30, g(hed)), ('throat', (0, .39, .22), (0, .39, .32), .085, g(thr))",
              "('head', (0, .50 + DY, .06 + DZ), (0, .62 + DY, .12 + DZ), .30, g(hed)), ('throat', (0, .39 + DY, .22 + DZ), (0, .39 + DY, .32 + DZ), .085, g(thr))"),
             ("lid = isc(tuple(S.HEADC), S.MOUTH) & (eP[:, 1] > .60)", "lid = isc(tuple(S.HEADC), S.MOUTH) & (eP[:, 1] > .60 + DY + .02)")):
    assert a in src, a; src = src.replace(a, b)
lin = lambda c: np.round(255 * (np.array(c) / 255.) ** 2.2)
def hook_aura(parts, live, W, V0, nb):
    aP = live['aura']['POSITION'].astype(float); aC = live['aura']['COLOR_0'][:, :3].astype(int); ix = nb.index
    isc = lambda cs: np.zeros(len(aP), bool) if not cs else np.min([np.abs(aC - lin(c)).max(1) for c in cs], 0) <= 1
    aw = W[cKDTree(V0).query(aP)[1]].copy(); lu, ro = isc(F.AURA_LURE), isc(F.AURA_ROOT)
    aw[lu] = 0; aw[lu, ix('lure3')] = 1; aw[ro] = 0; aw[ro, ix('ground')] = 1
    # her hair: each vert to its nearest strand, weighted along it (root -> hair<k>a, outer half -> hair<k>b); the bulb + cap on the outer bone
    hv = np.where(~ro)[0]; best = np.full(len(hv), 9.); kk = np.zeros(len(hv), int); tt = np.zeros(len(hv))
    for k, (Q, br) in enumerate(F.STRANDS):
        d, j = cKDTree(Q).query(aP[hv]); t = j / (len(Q) - 1); bulb = np.linalg.norm(aP[hv] - (Q[-1] - V3(0, br, 0)), axis=1) < br * 1.6
        d = np.where(bulb, 0, d); t = np.where(bulb, 1., t); w_ = d < best; best[w_], kk[w_], tt[w_] = d[w_], k, t[w_]
    aw[hv] = 0; sm = ns['K'].smooth; k2 = sm(.35, .65, tt)
    aw[hv, [ix('hair%da' % k) for k in kk]] = 1 - k2; aw[hv, [ix('hair%db' % k) for k in kk]] += k2
    globals()['HAIR_FAR'] = round(float(best.max()), 4); print('hair verts', len(hv), 'farthest from its strand', HAIR_FAR)
    aw = ns['K'].four(aw); parts['aura'] = dict(live['aura'], W=aw); print('aura verts', len(aP), 'on the lure', int(lu.sum()), 'on the ground', int(ro.sum()))
    return (aP[~ro], aw[~ro]) if (~ro).any() else (V0[:1], ns['K'].four(W[:1].copy()))   # all on the ground: low() sees one body vertex for it
def hook_spring(clips, T, SK, ground):
    """the m244-quality pass c springs on the lure chain, driven by the lure base's acceleration (in the head's frame)"""
    K = ns['K']; rx, rz = K.rx, K.rz
    def spring(u, dt, w0, z, loops=4, sub=8):
        n = len(u); th = np.zeros(2); out = np.zeros((n, 2)); h = dt / sub
        for L in range(loops):
            for k in range(n):
                a0, a1 = u[k], u[(k + 1) % n]
                for j in range(sub):
                    f = a0 + (a1 - a0) * j / sub; acc = -w0 * w0 * th[0] - 2 * z * w0 * th[1] + f; th = np.array([th[0] + h * (th[1] + h * acc), th[1] + h * acc])
                if L == loops - 1: out[k] = th
        return out[:, 0]
    fps = {c: (len(v) - 1) / T[c] for c, v in clips.items()}; raw = {}
    for c, poses in clips.items():
        R, P = [], []
        for p in poses[:-1]: Ra, pa = p.glob('lure'); R.append(Ra); P.append(pa)
        P = np.array(P); a = (np.roll(P, -1, 0) - 2 * P + np.roll(P, 1, 0)) * fps[c] ** 2; a = (np.roll(a, -1, 0) + 2 * a + np.roll(a, 1, 0)) / 4; a = np.einsum('kji,kj->ki', np.array(R), a)
        raw[c] = np.c_[spring(a[:, 2], 1 / fps[c], 14, .28), spring(-a[:, 0], 1 / fps[c], 14, .28)]
    gain = .16 / max(np.abs(raw['walk']).max(), 1e-6); JIG = {}
    for c, th in raw.items():
        th = np.clip(th * gain, -.26, .26); n = len(th); JIG[c] = round(float(np.abs(th).max()), 3)
        for k in range(n): clips[c][k].rot('lure2', rx(.5 * th[k, 0]), rz(.5 * th[k, 1])); clips[c][k].rot('lure3', rx(th[(k - 1) % n, 0]), rz(th[(k - 1) % n, 1]))
        clips[c][-1].R['lure2'], clips[c][-1].R['lure3'] = clips[c][0].R['lure2'].copy(), clips[c][0].R['lure3'].copy()
        if c in ('sit', 'lie'): clips[c] = [ground(p, 0) for p in clips[c]]
    # her hair: the head's acceleration (in the head's frame) through a slower spring + a slow sway, each strand its own phase
    hraw = {}
    for c, poses in clips.items():
        R, P = [], []
        for p in poses[:-1]: Ra, pa = p.glob('head'); R.append(Ra); P.append(pa)
        P = np.array(P); a = (np.roll(P, -1, 0) - 2 * P + np.roll(P, 1, 0)) * fps[c] ** 2; a = (np.roll(a, -1, 0) + 2 * a + np.roll(a, 1, 0)) / 4; a = np.einsum('kji,kj->ki', np.array(R), a)
        hraw[c] = np.c_[spring(a[:, 2], 1 / fps[c], 9, .30), spring(-a[:, 0], 1 / fps[c], 9, .30), spring(-a[:, 1], 1 / fps[c], 9, .30)]
    hg = .22 / max(np.abs(hraw['walk']).max(), 1e-6); HJ = {}
    for c, th in hraw.items():
        th = np.clip(th * hg, -.32, .32); n = len(th); peak = 0.
        for k in range(n):
            u = k / n
            for h, (Q, br) in enumerate(F.STRANDS):
                o = Q[-1] - Q[0]; o[1] = 0; o = o / max(np.linalg.norm(o), 1e-6); ph = 1.7 * h; amb = .07 * np.sin(TAU * 2 * u + ph)
                # the droop answers a vertical jolt (tip swings round the axis across the strand), fore/aft + side follow the head
                ax = np.cross(V3(0, 1, 0), o); dro = th[k, 2] + amb
                clips[c][k].rot('hair%da' % h, _axrot(ax, .5 * dro), rx(.4 * th[k, 0]), rz(.4 * th[k, 1]))
                kb = (k - 1) % n; drob = th[kb, 2] + .07 * np.sin(TAU * 2 * (kb / n) + ph - .8)
                clips[c][k].rot('hair%db' % h, _axrot(ax, drob), rx(.6 * th[kb, 0]), rz(.6 * th[kb, 1])); peak = max(peak, abs(dro), abs(drob))
        for h in range(len(F.STRANDS)): clips[c][-1].R['hair%da' % h], clips[c][-1].R['hair%db' % h] = clips[c][0].R['hair%da' % h].copy(), clips[c][0].R['hair%db' % h].copy()
        HJ[c] = round(peak, 3)
        if c in ('sit', 'lie'): clips[c] = [ground(p, 0) for p in clips[c]]
    globals()['HAIR_JIG'] = HJ; print('hair sway peak rad', HJ)
    for c in ('idle', 'walk', 'run'):   # a strand swung low in a hop / landing: lift her just clear (never pulls her down, so the hops stay)
        for p in clips[c]:
            l = ns['low'](p)
            if l < .003: p.T['root'] = p.T['root'] + np.array([0, .003 - l, 0]) if l < 0 else p.T['root']   # a hair of margin for the frames between keys
    for c in clips:
        for p in clips[c]: Rr = p.R['root']; p.R['ground'] = Rr.T.copy(); p.T['ground'] = Rr.T @ np.array([0, -p.T['root'][1], 0])
    globals()['JIG'] = JIG; print('lure spring peak rad', JIG)
def _axrot(ax, a):
    ax = np.asarray(ax, float); ax = ax / np.linalg.norm(ax); x, y, z = ax; c, s_, C_ = np.cos(a), np.sin(a), 1 - np.cos(a)
    return np.array([[c + x * x * C_, x * y * C_ - z * s_, x * z * C_ + y * s_], [y * x * C_ + z * s_, c + y * y * C_, y * z * C_ - x * s_], [z * x * C_ - y * s_, z * y * C_ + x * s_, c + z * z * C_]])
TAU = 2 * np.pi; V3 = lambda *a: np.array(a, float)
HAIR_SK = {}
for k, (Q, br) in enumerate(F.STRANDS): HAIR_SK['hair%da' % k] = ('head', tuple(np.round(Q[0], 4))); HAIR_SK['hair%db' % k] = ('hair%da' % k, tuple(np.round(Q[len(Q) // 2], 4)))
ns = dict(HAIR_SK=HAIR_SK, DY=float(F.D[1]), DZ=float(F.D[2]), __name__='rig', __file__=os.path.join(C.BASE, 'rig_croakling.py'), S=S, GLB_IN=GLB_IN, GLB_OUT=GLB_OUT, MET_OUT=MET_OUT, HOOK_AURA=hook_aura, HOOK_SPRING=hook_spring)
sys.modules['sculpt_croakling'] = S
exec(compile(src, 'rig_croakling(' + FORM + ')', 'exec'), ns)
P, T = ns['P'], ns['T']; tops = [P.verts('body', P.globals('idle', T['idle'] * k / 110)) for k in range(110)]
M = json.load(open(MET_OUT)); M['body_mean_top'] = round(float(np.mean([x[:, 1].max() - x[:, 1].min() for x in tops])), 3); M['jiggle_peak_rad'] = JIG
gl = [(c, P.globals(c, T[c] * k / 60)) for c in T for k in range(60)]; M['aura_lowest_glb'] = round(float(min(P.verts('aura', g)[:, 1].min() for c, g in gl)), 4)
M['hair'] = dict(strands=len(F.STRANDS), bones=2 * len(F.STRANDS), sway_peak_rad=HAIR_JIG, farthest_vert=HAIR_FAR); M['glbLen'] = round(float(np.ptp(P.m['body']['POSITION'][:, 2])), 3); M['tris']['aura'] = len(P.m['aura']['F']); M['verts'] = dict(body=len(P.m['body']['POSITION']), aura=len(P.m['aura']['POSITION']))
M['aura_box'] = [np.round(P.m['aura']['POSITION'].min(0), 3).tolist(), np.round(P.m['aura']['POSITION'].max(0), 3).tolist()]; M['body_box'] = [np.round(P.m['body']['POSITION'].min(0), 3).tolist(), np.round(P.m['body']['POSITION'].max(0), 3).tolist()]
json.dump(M, open(MET_OUT, 'w'), indent=1); print('body_mean_top', M['body_mean_top'], 'aura lowest', M['aura_lowest_glb'], 'glbLen', M['glbLen'])
