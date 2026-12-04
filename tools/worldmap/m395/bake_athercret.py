# M395 s1: bake the EAST band's athercret paving (plan docs/plans/m395-whole-map-plan.md §2b) into a small game raster:
# public/open/wilds/athercret-s1.json, on the SAME 64 m grid as bands.json (bake_bands.py). Run from the repo root:
#   tools/coord.sh memgate 1200 900 'sculpt athercret' && python3 tools/worldmap/m395/bake_athercret.py
# Alex 12-04 (LOCKED): East band first; the other bands stay unpaved until their slice.
# Per cell (one char a cell):  '0' not East / no land  ·  'c' East coast fringe (< 30% land: never counted, never paved)
#   'n' East land, a nature pocket  ·  'f' East land, a FORCED pocket (never paved)  ·  'p' East land, PAVED athercret
# Paving = the 60% of the East land cells ('n'+'f'+'p') with the lowest nature score (sketch.py's score exactly: woods/rock share
# x2 + slope x0.6 + seeded smoothed noise x3, smoothed again so pockets come out as blobs), never a forced pocket:
#   the Glade r520 (Greg's arrival inside it), every baked settlement r200, Lingston r260 (a kept hold + the carnival).
import json,numpy as np
from scipy import ndimage as nd
W='public/open/wilds/'
BJ=json.load(open(W+'bands.json'))
T=json.load(open(W+'tiles.json'))['tiles']
x0=min(t['tx'] for t in T);y0=min(t['ty'] for t in T)
gx,gy,C=BJ['nx'],BJ['nz'],8
assert BJ['cell']==64 and BJ['x0']==(x0-0.5)*1000 and BJ['z0']==(y0-0.5)*1000
nx,ny=gx*C,gy*C
B=np.zeros((ny,nx),np.uint8);H=np.zeros((ny,nx),np.float32)
for t in T:
  b=np.fromfile(W+t['name']+'.biome',np.uint8).reshape(250,250)[::2,::2]
  raw=np.fromfile(W+t['name']+'.bin',np.uint8)
  hh=np.frombuffer(raw[:251*251*2].tobytes(),np.int16).reshape(251,251)[:250:2,:250:2]/10.0
  i=(t['ty']-y0)*125;j=(t['tx']-x0)*125;B[i:i+125,j:j+125]=b;H[i:i+125,j:j+125]=hh
land=B>0
blk=lambda a:a.reshape(gy,C,gx,C).mean((1,3))
lc=blk(land.astype(np.float32));bc=blk(np.isin(B,[3,4]).astype(np.float32))
slope=blk(np.hypot(*np.gradient(nd.gaussian_filter(H,3))))
band=np.array([[int(ch) for ch in r] for r in BJ['rows']])
rng=np.random.default_rng(395)
score=bc*2+slope*0.6+nd.gaussian_filter(rng.random((gy,gx)),2.5)*3   # high = nature
score=nd.gaussian_filter(score,1.2)
yy,xx=np.mgrid[0:gy,0:gx];WX=BJ['x0']+xx*64+32;WZ=BJ['z0']+yy*64+32
net=json.load(open(W+'network-s1.json'))
pockets=[{'id':'glade','x':-75,'z':140-30.75,'r':520},{'id':'lingston','x':-1700,'z':-1260,'r':260}]+[{'id':s['id'],'x':s['x'],'z':s['z'],'r':200} for s in net['settlements']]
forced=np.zeros((gy,gx),bool)
for p in pockets: forced|=np.hypot(WX-p['x'],WZ-p['z'])<p['r']
east=band==5;cells=east&(lc>0.3);n=int(cells.sum());want=int(round(0.6*n))
cand=cells&~forced;order=np.argsort(np.where(cand,score,1e9),axis=None)[:want]
paved=np.zeros(gy*gx,bool);paved[order]=True;paved=paved.reshape(gy,gx)&cand
G=np.full((gy,gx),'0');G[east]='c';G[cells]='n';G[cells&forced]='f';G[paved]='p'
out={'v':1,'band':5,'cell':64,'x0':BJ['x0'],'z0':BJ['z0'],'nx':gx,'nz':gy,'share':0.6,'rows':[''.join(r) for r in G],'pockets':pockets,
     'src':'tools/worldmap/m395/bake_athercret.py (M395 plan 2b, East band; score = sketch.py)'}
s=json.dumps(out,separators=(',',':'))
open(W+'athercret-s1.json','w').write(s)
print('east land',n,'paved',int(paved.sum()),'share',round(paved.sum()/n,4),'forced',int((cells&forced).sum()),'km2 paved',round(paved.sum()*64*64/1e6,2),'bytes',len(s))
