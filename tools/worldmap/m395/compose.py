# M395 whole-map plan SKETCH (docs/plans/m395-whole-map-plan.md). Plan art, not game data. Run from an empty scratch dir,
# in order: python3 compose.py && python3 bands.py && python3 sketch.py  (writes bands-sketch.png there).
# compose = 8 m composite of every Wilds tile; bands = the 5 climate bands; sketch = 60% paving, paths, trails, places.
import json,numpy as np
W='/root/ather-games/public/open/wilds/'
d=json.load(open(W+'tiles.json'));T=d['tiles']
x0=min(t['tx'] for t in T);x1=max(t['tx'] for t in T);y0=min(t['ty'] for t in T);y1=max(t['ty'] for t in T)
S=125 # 8 m px
nx=(x1-x0+1)*S;ny=(y1-y0+1)*S
B=np.zeros((ny,nx),np.uint8);H=np.zeros((ny,nx),np.float32)
for t in T:
  b=np.fromfile(W+t['name']+'.biome',np.uint8).reshape(250,250)[::2,::2]
  h=np.fromfile(W+t['name']+'.bin',np.int16)[1:].reshape(251,251)[:250:2,:250:2]/10.0 if False else None
  raw=np.fromfile(W+t['name']+'.bin',np.uint8)
  hh=np.frombuffer(raw[:251*251*2].tobytes(),np.int16).reshape(251,251)[:250:2,:250:2]/10.0
  i=(t['ty']-y0)*S;j=(t['tx']-x0)*S
  B[i:i+S,j:j+S]=b;H[i:i+S,j:j+S]=hh
np.save('B.npy',B);np.save('H.npy',H)
json.dump({'x0':x0,'y0':y0,'S':S,'m':8},open('frame.json','w'))
land=B>0
print('grid',B.shape,'land km2',land.sum()*64/1e6, 'biome counts',np.bincount(B.ravel()))
print('H range',H[land].min(),H[land].max(), 'p50',np.median(H[land]))
# world coords: tile (tx,ty) centred at tx*1000 -> pixel col j: x = (x0-0.5)*1000 + j*8
ys,xs=np.nonzero(land);X=(x0-0.5)*1000+xs*8;Z=(y0-0.5)*1000+ys*8
print('land bbox x',X.min(),X.max(),'z',Z.min(),Z.max(),'centroid',X.mean(),Z.mean())
# height by coarse 1km cell
for r in range(ny//125):
  print(' '.join(f"{(H[r*125:(r+1)*125,c*125:(c+1)*125][land[r*125:(r+1)*125,c*125:(c+1)*125]].mean() if land[r*125:(r+1)*125,c*125:(c+1)*125].sum()>800 else 0):4.0f}" for c in range(nx//125)))
