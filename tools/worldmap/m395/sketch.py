# M395 whole-map plan SKETCH (docs/plans/m395-whole-map-plan.md). Plan art, not game data. Run from an empty scratch dir,
# in order: python3 compose.py && python3 bands.py && python3 sketch.py  (writes bands-sketch.png there).
# compose = 8 m composite of every Wilds tile; bands = the 5 climate bands; sketch = 60% paving, paths, trails, places.
import json,math,numpy as np
from scipy import ndimage as nd
from PIL import Image,ImageDraw,ImageFont
B=np.load('B.npy');H=np.load('H.npy');L=np.load('L.npy');f=json.load(open('frame.json'))
land=B>0;ny,nx=B.shape
# drop tiny band slivers into neighbour: mode filter
L2=L.copy()
for k in range(1,6):
  lab,n=nd.label(L==k)
  if n>1:
    s=nd.sum(np.ones_like(L),lab,range(1,n+1))
    for i,sz in enumerate(s):
      if sz<1500 and k!=4: L2[lab==i+1]=0
# fill zeros on land from nearest band
idx=nd.distance_transform_edt(~((L2>0)&land),return_distances=False,return_indices=True)
L2=np.where(land,L2[idx[0],idx[1]],0);L=L2;np.save('L2.npy',L)
w2p=lambda x,z:((x-(f['x0']-0.5)*1000)/8,(z-(f['y0']-0.5)*1000)/8)
net=json.load(open('/root/ather-games/public/open/wilds/network-s1.json'))
S=[(s['id'],s['x'],s['z']) for s in net['settlements']]
GLADE=(-75,140-30.75);GREG=(-300,300);LING=(-1700,-1260)
# paving at 64 m cells
C=8;gy,gx=ny//C,nx//C
lc=land[:gy*C,:gx*C].reshape(gy,C,gx,C).mean((1,3))
bc=np.isin(B,[3,4])[:gy*C,:gx*C].reshape(gy,C,gx,C).mean((1,3))
slope=np.hypot(*np.gradient(nd.gaussian_filter(H,3)))[:gy*C,:gx*C].reshape(gy,C,gx,C).mean((1,3))
band=np.zeros((gy,gx),int)
for k in range(1,6):
  m=(L==k)[:gy*C,:gx*C].reshape(gy,C,gx,C).mean((1,3));band[m>0.5]=k
rng=np.random.default_rng(395)
score=bc*2+slope*0.6+nd.gaussian_filter(rng.random((gy,gx)),2.5)*3   # high = nature
score=nd.gaussian_filter(score,1.2)
yy,xx=np.mgrid[0:gy,0:gx];WX=(f['x0']-0.5)*1000+xx*64+32;WZ=(f['y0']-0.5)*1000+yy*64+32
forced=np.zeros((gy,gx),bool)
for _,x,z in S: forced|=np.hypot(WX-x,WZ-z)<200
forced|=np.hypot(WX-GLADE[0],WZ-GLADE[1])<520
forced|=np.hypot(WX-LING[0],WZ-LING[1])<260
paved=np.zeros((gy,gx),bool);stats={}
for k in range(1,6):
  cells=(band==k)&(lc>0.3);n=cells.sum();want=int(round(0.6*n))
  cand=cells&~forced;order=np.argsort(np.where(cand,score,1e9),axis=None)[:want]
  pk=np.zeros(gy*gx,bool);pk[order]=True;pk=pk.reshape(gy,gx)&cand;paved|=pk;stats[k]=(n*64*64/1e6,pk.sum()/max(n,1))
print({k:(round(a,2),round(b,3)) for k,(a,b) in stats.items()})
np.save('paved.npy',paved);np.save('band.npy',band)
# render
pal={0:(34,58,92),1:(214,190,120),2:(150,115,165),3:(110,160,200),4:(70,190,120),5:(55,125,70)}
img=np.zeros((ny,nx,3),np.uint8)
for k,c in pal.items(): img[L==k]=c
pv=np.kron(paved,np.ones((C,C),bool));pvf=np.zeros_like(land);pvf[:gy*C,:gx*C]=pv;pvf&=land
grey=np.array([150,150,145]);
for k in range(1,6):
  m=pvf&(L==k);img[m]=(0.78*grey+0.22*np.array(pal[k])).astype(np.uint8)
# city street grid per band (angle per band)
ang={1:12,2:35,3:-20,4:0,5:-8}
Y,X=np.mgrid[0:ny,0:nx]
street=np.zeros_like(land)
for k,a in ang.items():
  r=math.radians(a);u=X*math.cos(r)+Y*math.sin(r);v=-X*math.sin(r)+Y*math.cos(r)
  g=((u%24)<1.6)|((v%24)<1.6)
  street|=g&pvf&(L==k)
img[street]=(img[street]*0.75).astype(np.uint8)
im=Image.fromarray(img);d=ImageDraw.Draw(im)
try: F=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',26);Fs=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',15)
except: F=Fs=ImageFont.load_default()
# trails into pockets: from pocket centroids to nearest paved cell
pock=(~paved)&(band>0)&(lc>0.3)
lab,n=nd.label(pock)
for i in range(1,n+1):
  m=lab==i
  if m.sum()<6: continue
  cy_,cx_=nd.center_of_mass(m)
  dist,ind=nd.distance_transform_edt(~paved,return_indices=True)
  py,px=ind[0][int(cy_),int(cx_)],ind[1][int(cy_),int(cx_)]
  a=(cx_*C+4,cy_*C+4);b=(px*C+4,py*C+4)
  L_=math.dist(a,b);steps=int(L_/10)+1
  for s in range(0,steps,2):
    p=(a[0]+(b[0]-a[0])*s/steps,a[1]+(b[1]-a[1])*s/steps);q=(a[0]+(b[0]-a[0])*(s+1)/steps,a[1]+(b[1]-a[1])*(s+1)/steps)
    d.line([p,q],fill=(240,225,160),width=3)
  d.ellipse([a[0]-5,a[1]-5,a[0]+5,a[1]+5],fill=(255,240,120),outline=(60,50,10))
# existing baked main paths
for p in net['paths']:
  pts=[w2p(q[0],q[1]) for q in p['pts']]
  d.line(pts,fill=(40,30,25),width=9);d.line(pts,fill=(250,245,235),width=5)
# planned new links: every settlement >=2 links + loops
nodes={sid:(x,z) for sid,x,z in S};nodes['greg']=GREG;nodes['lingston']=LING
deg={k:0 for k in nodes}
for p in net['paths']: deg[p['a']]+=1;deg[p['b']]+=1
have={(p['a'],p['b']) for p in net['paths']}|{(p['b'],p['a']) for p in net['paths']}
new=[]
def nearest(k,excl):
  return sorted([o for o in nodes if o!=k and o not in excl and (k,o) not in have],key=lambda o:math.dist(nodes[k],nodes[o]))[0]
for k in list(nodes):
  if deg[k]<2:
    o=nearest(k,set());new.append((k,o));have|={(k,o),(o,k)};deg[k]+=1;deg[o]+=1
print('new links',new)
for a_,b_ in new:
  pa,pb=w2p(*nodes[a_]),w2p(*nodes[b_]);Ln=math.dist(pa,pb);st=int(Ln/14)+1
  for s in range(0,st,2):
    p=(pa[0]+(pb[0]-pa[0])*s/st,pa[1]+(pb[1]-pa[1])*s/st);q=(pa[0]+(pb[0]-pa[0])*(s+1)/st,pa[1]+(pb[1]-pa[1])*(s+1)/st)
    d.line([p,q],fill=(255,120,60),width=6)
# settlements
for sid,x,z in S:
  px,py=w2p(x,z);d.ellipse([px-11,py-11,px+11,py+11],fill=(255,255,255),outline=(20,20,20),width=3)
gx_,gz_=w2p(*GLADE);d.ellipse([gx_-48,gz_-48,gx_+48,gz_+48],outline=(150,255,150),width=5)
d.ellipse([gx_-14,gz_-14,gx_+14,gz_+14],fill=(120,240,120),outline=(10,60,10),width=3)
d.text((gx_+52,gz_-10),'Moonwell Glade (green front door) + Greg',font=Fs,fill=(220,255,220),stroke_width=3,stroke_fill=(0,0,0))
lx,lz=w2p(*LING);d.rectangle([lx-12,lz-12,lx+12,lz+12],fill=(255,200,80),outline=(30,20,0),width=3)
d.text((lx+16,lz-12),'Lingston (kept: carnival)',font=Fs,fill=(255,230,170),stroke_width=3,stroke_fill=(0,0,0))
# band labels
lbl={1:('SOUTH  Mediterranean',(1080,960)),2:('THE SPINE  Alpine',(560,560)),3:('NORTHWEST  temperate coast',(120,250)),4:('NORTHEAST  tropical',(1080,110)),5:('EAST  temperate forest',(1060,640))}
for k,(t,(x,y)) in lbl.items(): d.text((x,y),t,font=F,fill=(255,255,255),stroke_width=4,stroke_fill=(0,0,0))
# legend
LX,LY=8,850
d.rectangle([LX,LY,LX+478,LY+268],fill=(20,30,50),outline=(200,200,200),width=2)
items=[('grey wash + grid = athercret city (60% of each band)',(150,150,145),'box'),('band colour showing = unpaved nature pocket',(55,125,70),'box'),('white = main path (baked today, s1 network)',(250,245,235),'line'),('orange dashed = new main link (every place 2+ links)',(255,120,60),'line'),('yellow dotted + dot = trail to a node pocket',(240,225,160),'line'),('white dot = free-Moglin settlement (in a pocket)',(255,255,255),'dot')]
d.text((LX+12,LY+8),'M395 whole-map sketch (plan, not art)',font=Fs,fill=(255,255,255))
for i,(t,c,kind) in enumerate(items):
  y=LY+40+i*34
  if kind=='box': d.rectangle([LX+12,y,LX+40,y+22],fill=c)
  elif kind=='line': d.line([LX+12,y+11,LX+40,y+11],fill=c,width=6)
  else: d.ellipse([LX+16,y+2,LX+36,y+22],fill=c,outline=(0,0,0))
  d.text((LX+50,y+1),t,font=Fs,fill=(235,235,235))
d.text((LX+12,LY+244),'1 px = 8 m; island ~11 x 8 km, 36 km2 land',font=Fs,fill=(180,180,180))
# first city district: nearest paved East cell to Greg beyond the Glade pocket
cand=[(math.hypot(WX[i,j]-GREG[0],WZ[i,j]-GREG[1]),i,j) for i,j in zip(*np.nonzero(paved&(band==5))) if math.hypot(WX[i,j]-GLADE[0],WZ[i,j]-GLADE[1])>600]
_,ti,tj=min(cand);tx_,tz_=WX[ti,tj],WZ[ti,tj];print('tower site',tx_,tz_)
px,py=w2p(tx_,tz_);d.polygon([(px,py-16),(px+14,py+12),(px-14,py+12)],fill=(255,80,80),outline=(0,0,0))
d.text((px-20,py+14),'tower city (M360) = first district',font=Fs,fill=(255,200,200),stroke_width=3,stroke_fill=(0,0,0))
im.save('bands-sketch.png');print(im.size)
