# M395 whole-map plan SKETCH (docs/plans/m395-whole-map-plan.md). Plan art, not game data. Run from an empty scratch dir,
# in order: python3 compose.py && python3 bands.py && python3 sketch.py  (writes bands-sketch.png there).
# compose = 8 m composite of every Wilds tile; bands = the 5 climate bands; sketch = 60% paving, paths, trails, places.
import json,numpy as np
from scipy import ndimage as nd
B=np.load('B.npy');H=np.load('H.npy');f=json.load(open('frame.json'))
land=B>0;ny,nx=B.shape
jj,ii=np.meshgrid(np.arange(nx),np.arange(ny))
X=(f['x0']-0.5)*1000+jj*8+4;Z=(f['y0']-0.5)*1000+ii*8+4
cx=820+X/10;cy=470+Z/10
# spine: smoothed height
Hs=nd.gaussian_filter(np.where(land,H,0),sigma=25)
lab,n=nd.label(land);sizes=nd.sum(land,lab,range(1,n+1));main=lab==(1+int(np.argmax(sizes)))
spine=main&(Hs>40)&~((cx>690)&(cy>560))
spine=nd.binary_erosion(nd.binary_opening(spine,iterations=6),iterations=10);spine=nd.binary_closing(spine,iterations=10)&land
# label: 1 Med S,2 Alpine,3 NW coastal,4 Tropical NE,5 East forest
L=np.zeros_like(B)
seeds={1:[(788,659),(600,690),(900,640)],3:[(318,107),(332,368),(150,220),(250,300)],5:[(900,450),(941,393),(733,472),(608,150),(700,120)],4:[(943,101)]}
best=np.full(B.shape,1e9)
for k,pts in seeds.items():
  for (sx,sy) in pts:
    d=np.hypot(cx-sx,cy-sy);m=d<best;best[m]=d[m];L[m]=k
L[(~main)&land&(cx>840)&(cy<260)]=4
L[main&(cx>745)&(cy<335)&(cy>220)]=4   # NE coast strip (option B)
L[spine]=2
L[~land]=0
np.save('L.npy',L)
for k in range(1,6): print(k,round((L==k).sum()*64/1e6,2),'km2')
