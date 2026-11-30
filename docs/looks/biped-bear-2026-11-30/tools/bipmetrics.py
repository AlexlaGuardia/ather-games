"""BIPED BEAR s2: the metrics both rigs write (rig_bipbear.py: the baked Tidebrok / Tidebvex; rig_hibup.py: the upright Hibernyx),
read back off the written FILE. The s1 numbers + the sheet-31 numbers the game rows and spirit-tidebearaw.test read (glb_long, glb_tall,
span_glb, body_verts, aura_tris, all_lowest_with_aura_glb, body_mean_top)."""
import os, json
import numpy as np, rigcore as K
import tris as TR

def write(OUT, MET, SK, C, T, ST, G, H, M):
    P = K.Player(OUT); pos = P.m['body']['POSITION']; ww, JJ = P.m['body']['WEIGHTS_0'] / 255., P.m['body']['JOINTS_0']
    bwf = lambda b: (ww * (JJ == P.names.index(b))).sum(1); F = P.m['body']['F']; Ef = K.edges(F); l0f = np.linalg.norm(pos[Ef[:, 0]] - pos[Ef[:, 1]], axis=1); okf = l0f > .006
    M |= dict(bones=len(SK), glb_bytes=os.path.getsize(OUT), tris=TR.tris(OUT), weights_bad=int((~np.isfinite(ww)).sum()))
    TW = sum(bwf(b) for b in ('tail1', 'tail2', 'tail3', 'tail4')) >= .5
    M['glb_long'] = round(float(pos[~TW, 2].max() - pos[~TW, 2].min()), 4); M['glb_tall'] = round(float(pos[:, 1].max()), 4)
    M['span_glb'] = round(float(pos[:, 0].max() - pos[:, 0].min()), 4); M['body_verts'] = int(len(pos)); M['aura_tris'] = int(len(P.m['aura']['F']))
    M['rest_height_m'] = round(float(max(P.m[k]['POSITION'][:, 1].max() for k in ('body', 'eyes'))) * H, 3)
    allo = 9.
    for c in C:
        N = 60; d = dict(dur_s=round(T[c], 3)); lo = 9.; fr = []
        for k in range(N):
            Mx = P.globals(c, T[c] * k / N); fr.append(P.verts('body', Mx)); lo = min(lo, min(P.verts(q, Mx)[:, 1].min() for q in ('body', 'eyes', 'aura')))
        allo = min(allo, lo); d['lowest_m'] = round(lo * H, 4)
        q = np.array([np.percentile(np.linalg.norm(x[Ef[okf, 0]] - x[Ef[okf, 1]], axis=1) / l0f[okf], [99, 100]) for x in fr]); d['edge_stretch_p99'], d['edge_stretch_max'] = [round(float(v), 2) for v in q.max(0)]
        if c in ST: d['leg_reach_ratio_max'] = round(float(ST[c]), 2)
        if c in ('walk', 'run'):
            g = G[c]; dr = 0.
            for sd, off in (('l', 0.), ('r', .5)):
                so = ((bwf(f'leg_{sd}_paw') + bwf(f'leg_{sd}_mt')) > .99) & (pos[:, 1] < .03)
                ks = sorted((i for i in range(N) if ((i / N + off) % 1) < g['duty'] * .9), key=lambda i: (i / N + off) % 1)
                Ap = np.array([fr[i][so] for i in ks]) * H; Ap[:, :, 2] += (g['v'] * np.array([((i / N + off) % 1) * T[c] for i in ks]))[:, None]
                dr = max(dr, float(np.linalg.norm((Ap - Ap[0])[:, :, [0, 2]], axis=2).max()))
            d['planted_foot_drift_max_m'] = round(dr, 4); d['stride_m'] = round(g['v'] * T[c], 3); d['plays_1to1_at_mps'] = g['v']
        M[c] = d
    M['all_lowest_with_aura_glb'] = round(float(allo), 4)
    M['body_mean_top'] = round(float(np.mean([P.verts('body', P.globals('idle', T['idle'] * k / 20))[:, 1].max() for k in range(20)])), 4)
    json.dump(M, open(MET, 'w'), indent=1); print('BIPED', json.dumps(M)); return M
