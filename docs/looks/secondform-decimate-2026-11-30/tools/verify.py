import sys,numpy as np; sys.path.insert(0,'.'); from glb import *
bad=0
for n in sys.argv[1:]:
    g0,b0=read(f'/root/ather-games/docs/looks/secondform-decimate-2026-11-30/originals/{n}-rigged.glb') if len(sys.argv)>0 else None; g1,b1=read(f'/root/ather-games/public/open/spirits/{n}-rigged.glb')
    ok = g0['nodes']==g1['nodes'] and len(g0['animations'])==len(g1['animations'])
    for a0,a1 in zip(g0['animations'],g1['animations']):
        ok &= a0['channels']==a1['channels'] and a0['name']==a1['name']
        for s0,s1 in zip(a0['samplers'],a1['samplers']):
            ok &= np.array_equal(acc(g0,b0,s0['input'])[0],acc(g1,b1,s1['input'])[0]) and np.array_equal(acc(g0,b0,s0['output'])[0],acc(g1,b1,s1['output'])[0])
    ok &= np.array_equal(acc(g0,b0,g0['skins'][0]['inverseBindMatrices'])[0],acc(g1,b1,g1['skins'][0]['inverseBindMatrices'])[0]) and g0['skins'][0]['joints']==g1['skins'][0]['joints']
    eyes_ok=True
    for m0,m1 in zip(g0['meshes'],g1['meshes']):
        p1=m1['primitives'][0]; F=acc(g1,b1,p1['indices'])[0].reshape(-1,3); P=acc(g1,b1,p1['attributes']['POSITION'])[0]; W=acc(g1,b1,p1['attributes']['WEIGHTS_0'])[0].astype(int)
        ok &= F.max()<len(P) and m0['name']==m1['name'] and abs(W.sum(1)-255).max()<=3
        if m0['name']=='eyes':  # every original eyeball vertex (1280-tri head spheres) present bit-exact
            p0=m0['primitives'][0]; P0=acc(g0,b0,p0['attributes']['POSITION'])[0]; F0=acc(g0,b0,p0['indices'])[0].reshape(-1,3); c=components(F0,len(P0)); fc=c[F0[:,0]]
            u,cnt=np.unique(fc,return_counts=True); J0=acc(g0,b0,p0['attributes']['JOINTS_0'])[0]; jn=[g0['nodes'][j]['name'] for j in g0['skins'][0]['joints']]; big=[ci for ci,k in zip(u,cnt) if k>=100 and all(jn[x]=='b_head' or jn[x].startswith('b_lid') for x in np.unique(J0[c==ci,0]))]
            vs=np.where(np.isin(c,big))[0]; S=set(map(bytes,P.view(np.uint8).reshape(len(P),-1))); eyes_ok=all(bytes(P0[v].view(np.uint8)) in S for v in vs)
    print(n,'rig+clips identical' if ok else 'MISMATCH','eyes exact' if eyes_ok else 'EYES CHANGED'); bad+= (not ok) or (not eyes_ok)
sys.exit(bad)
