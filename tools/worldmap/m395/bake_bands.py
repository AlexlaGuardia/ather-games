# M395 s0: bake the 5 climate bands (the SAME rules as bands.py + sketch.py's sliver clean-up) into a small game raster:
# public/open/wilds/bands.json, 64 m cells over the Wilds tile grid. Run from the repo root:
#   tools/coord.sh memgate 1200 900 'sculpt bands' && python3 tools/worldmap/m395/bake_bands.py
# Each cell = the most common band among its 8 m pixels that are land (0 = no land in the cell).
# band ids: 1 South, 2 The Spine, 3 Northwest, 4 Northeast, 5 East. Labels = each band's biggest blob's interior point.
import json,numpy as np
from scipy import ndimage as nd
W='public/open/wilds/'
T=json.load(open(W+'tiles.json'))['tiles']
x0=min(t['tx'] for t in T);x1=max(t['tx'] for t in T);y0=min(t['ty'] for t in T);y1=max(t['ty'] for t in T)
S=125;nx=(x1-x0+1)*S;ny=(y1-y0+1)*S
B=np.zeros((ny,nx),np.uint8);H=np.zeros((ny,nx),np.float32)
for t in T:
  b=np.fromfile(W+t['name']+'.biome',np.uint8).reshape(250,250)[::2,::2]
  raw=np.fromfile(W+t['name']+'.bin',np.uint8)
  hh=np.frombuffer(raw[:251*251*2].tobytes(),np.int16).reshape(251,251)[:250:2,:250:2]/10.0
  i=(t['ty']-y0)*S;j=(t['tx']-x0)*S;B[i:i+S,j:j+S]=b;H[i:i+S,j:j+S]=hh
land=B>0
jj,ii=np.meshgrid(np.arange(nx),np.arange(ny))
X=(x0-0.5)*1000+jj*8+4;Z=(y0-0.5)*1000+ii*8+4;cx=820+X/10;cy=470+Z/10
Hs=nd.gaussian_filter(np.where(land,H,0),sigma=25)
lab,n=nd.label(land);sizes=nd.sum(land,lab,range(1,n+1));main=lab==(1+int(np.argmax(sizes)))
spine=main&(Hs>40)&~((cx>690)&(cy>560))
spine=nd.binary_erosion(nd.binary_opening(spine,iterations=6),iterations=10);spine=nd.binary_closing(spine,iterations=10)&land
L=np.zeros_like(B)
seeds={1:[(788,659),(600,690),(900,640)],3:[(318,107),(332,368),(150,220),(250,300)],5:[(900,450),(941,393),(733,472),(608,150),(700,120)],4:[(943,101)]}
best=np.full(B.shape,1e9)
for k,pts in seeds.items():
  for (sx,sy) in pts:
    d=np.hypot(cx-sx,cy-sy);m=d<best;best[m]=d[m];L[m]=k
L[(~main)&land&(cx>840)&(cy<260)]=4
L[main&(cx>745)&(cy<335)&(cy>220)]=4
L[spine]=2;L[~land]=0
L2=L.copy()
for k in range(1,6):
  lb,n=nd.label(L==k)
  if n>1:
    s=nd.sum(np.ones_like(L),lb,range(1,n+1))
    for i,sz in enumerate(s):
      if sz<1500 and k!=4: L2[lb==i+1]=0
idx=nd.distance_transform_edt(~((L2>0)&land),return_distances=False,return_indices=True)
L=np.where(land,L2[idx[0],idx[1]],0)
C=8;gy=-(-ny//C);gx=-(-nx//C)
P=np.zeros((gy*C,gx*C),np.uint8);P[:ny,:nx]=L
blk=P.reshape(gy,C,gx,C).transpose(0,2,1,3).reshape(gy,gx,C*C)
cnt=np.stack([(blk==k).sum(-1) for k in range(6)],-1);cnt[...,0]=0
G=np.where(cnt.sum(-1)>0,cnt.argmax(-1),0).astype(np.uint8)
labels={}
for k in range(1,6):
  m=L==k;lb,n=nd.label(m)
  if not n: continue
  s=nd.sum(m,lb,range(1,n+1));big=lb==(1+int(np.argmax(s)))
  dt=nd.distance_transform_edt(big);i,j=np.unravel_index(np.argmax(dt),dt.shape)
  labels[str(k)]=[round(float(X[i,j])),round(float(Z[i,j]))]
out={'v':1,'cell':64,'x0':(x0-0.5)*1000,'z0':(y0-0.5)*1000,'nx':int(gx),'nz':int(gy),'rows':[''.join(str(int(v)) for v in r) for r in G],'labels':labels,
     'src':'tools/worldmap/m395/bake_bands.py (rules: bands.py + sketch.py, M395 plan 2a)'}
json.dump(out,open(W+'bands.json','w'),separators=(',',':'))
print('grid',gx,gy,'cells by band',{k:int((G==k).sum()) for k in range(6)},'km2',{k:round((L==k).sum()*64/1e6,2) for k in range(1,6)},'labels',labels)
