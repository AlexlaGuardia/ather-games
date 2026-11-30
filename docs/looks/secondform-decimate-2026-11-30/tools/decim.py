# blender --background --python decim.py -- <in.glb> <out.glb> <report.json> [target]
import sys,os,json,struct,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from glb import read,acc,components
import bpy
argv=sys.argv[sys.argv.index('--')+1:]; IN,OUT,REP=argv[:3]; T=int(argv[3]) if len(argv)>3 else 15000
FLOOR=0.35; DOT_MIN=60; LARGE=100; THIN_MAX=700; RT=float(os.environ.get("RT","0.6"))
g,b=read(IN); jn=[g['nodes'][j]['name'] for j in g['skins'][0]['joints']]; HEAD=jn.index('b_head'); FACE=[i for i,n in enumerate(jn) if n=='b_head' or n.startswith('b_lid')]; NECK=jn.index('b_neck') if 'b_neck' in jn else -1   # eyes ride the head; Croakgulp's lids ride their own bones
def round_(P):
    return len(P)==42   # an 80-tri icosphere bead (42 verts), squashed or not: glyph dot / mote; bolt segments have other counts
parts={}
for mi,m in enumerate(g['meshes']):
    assert len(m['primitives'])==1; pr=m['primitives'][0]; A=pr['attributes']
    d={k:acc(g,b,A[k])[0] for k in ('POSITION','NORMAL','COLOR_0','JOINTS_0','WEIGHTS_0')}
    F=acc(g,b,pr['indices'])[0].reshape(-1,3).astype(np.int64); c=components(F,len(d['POSITION']))
    fc=c[F[:,0]]; u,cnt=np.unique(fc,return_counts=True); size=dict(zip(u,cnt))
    cls={}  # comp -> keep|dot|large|small
    for ci,n in size.items():
        vs=np.where(c==ci)[0]; headpure=bool((np.isin(d['JOINTS_0'][vs,0],FACE)&(d['WEIGHTS_0'][vs,0]>250)).all())
        neckball=bool(np.isin(d['JOINTS_0'][vs,0],FACE+[NECK]).all())   # 11-30 second forms: Lumebear's eyeballs + pupils are smooth-weighted head+neck
        if m['name']=='eyes' and (headpure or neckball) and n>=LARGE: cls[ci]='keep'
        elif m['name']=='eyes' and n>LARGE and n<=THIN_MAX: cls[ci]='small'   # 11-30 second forms: a face-mesh bead / lure bulb (Croakrill's lure) stays verbatim; it facets at 0.6
        elif n>LARGE and n<=THIN_MAX and n<max(size.values()): cls[ci]='thin'   # a bolt / spine / tube piece: collapses to shards below ~0.5
        elif n>LARGE: cls[ci]='large'
        elif n>=DOT_MIN and round_(d['POSITION'][vs]) and n==80: cls[ci]='hdot' if headpure else 'dot'   # a round bead (glyph dot / mote), never a bolt segment
        else: cls[ci]='small'
    parts[mi]=dict(name=m['name'],d=d,F=F,c=c,fc=fc,cls=cls,size=size)
def tot(kind): return sum(n for p in parts.values() for ci,n in p['size'].items() if p['cls'][ci]==kind)
keep,small,dot,hdot,large=tot('keep'),tot('small'),tot('dot'),tot('hdot'),tot('large'); thin=tot('thin')
RH=0.25   # face/head marks (smile, brow, head glyph dots): an 80-tri bead -> a 20-tri bead, still round
rd=0.25
if keep+small+hdot*RH+dot*rd+thin*RT+large*FLOOR>T: rd=0.1
if os.environ.get('RD'): rd=float(os.environ['RD'])   # 11-30 Aurlotl: body glyph dots as round as the head ones (her gold panels keep their body:head share)
laura=sum(n for p in parts.values() if p['name']=='aura' for ci,n in p['size'].items() if p['cls'][ci]=='large')
RA=0.7   # the aura motif is thin tubes / ribbons (bolts, rings): it breaks into shards below ~0.6, so it keeps 70%
r=min(1.0,max(FLOOR,(T-keep-small-hdot*RH-dot*rd-laura*RA-thin*RT)/max(1,large-laura)))
print('BUDGET',dict(thin=thin,keep=keep,small=small,dot=dot,hdot=hdot,large=large,rd=rd,r=r))
def decimate(P,F,cid,ratio):
    me=bpy.data.meshes.new('t'); me.from_pydata(P.tolist(),[],F.tolist()); me.update()
    at=me.attributes.new('cid','FLOAT','POINT'); at.data.foreach_set('value',cid.astype(np.float32))
    ob=bpy.data.objects.new('t',me); bpy.context.scene.collection.objects.link(ob)
    # protect the extremes (nose/tail/top/sides) and the soles (lowest 2 mm) so the rest extents + ground stay exact
    ext=set(np.argmin(P,0).tolist()+np.argmax(P,0).tolist())|set(np.where(P[:,1]<P[:,1].min()+0.002)[0].tolist())
    vg=ob.vertex_groups.new(name='w'); vg.add(list(range(len(P))),1.0,'REPLACE'); vg.add(sorted(ext),0.0,'REPLACE')
    md=ob.modifiers.new('d','DECIMATE'); md.decimate_type='COLLAPSE'; md.ratio=ratio; md.use_collapse_triangulate=True
    md.vertex_group='w'; md.vertex_group_factor=1000.0
    dg=bpy.context.evaluated_depsgraph_get(); ev=ob.evaluated_get(dg); m2=ev.to_mesh()
    nv=len(m2.vertices); co=np.zeros(nv*3,np.float32); m2.vertices.foreach_get('co',co); co=co.reshape(-1,3)
    lt=np.zeros(len(m2.polygons),np.int32); m2.polygons.foreach_get('loop_total',lt); assert (lt==3).all(),'non-tri'
    vi=np.zeros(len(m2.loops),np.int32); m2.loops.foreach_get('vertex_index',vi); F2=vi.reshape(-1,3)
    cv=np.zeros(nv,np.float32); m2.attributes['cid'].data.foreach_get('value',cv)
    ev.to_mesh_clear(); bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
    return co,F2,cv
rep=dict(src=os.path.basename(IN),target=T,rd=rd,rh=RH,ra=RA,r=r,meshes={})
new={}
for mi,p in parts.items():
    d,F,c,fc,cls=p['d'],p['F'],p['c'],p['fc'],p['cls']
    outP=[];outF=[];outI=[]  # outI = source vertex index for attributes
    base=0
    # keep + small verbatim
    keepf=np.array([cls[x] in ('keep','small') for x in fc],bool)
    if keepf.any():
        Fk=F[keepf]; vs=np.unique(Fk); remap=-np.ones(len(c),np.int64); remap[vs]=np.arange(len(vs))
        outP.append(d['POSITION'][vs]); outF.append(remap[Fk]); outI.append(vs); base=len(vs)
    for kind,ratio in (('hdot',RH),('dot',rd),('thin',max(r,RT if p['name']!='aura' else RA)),('large',max(r,RA) if p['name']=='aura' else r)):
        sel=np.array([cls[x]==kind for x in fc],bool)
        if not sel.any(): continue
        Fs=F[sel]; vs=np.unique(Fs); remap=-np.ones(len(c),np.int64); remap[vs]=np.arange(len(vs))
        if ratio>=0.999:
            outP.append(d['POSITION'][vs]); outF.append(remap[Fs]+base); outI.append(vs); base+=len(vs); continue
        cmp_ids,cidl=np.unique(c[vs],return_inverse=True); cidv=cidl.astype(np.float64)   # compact ids: float32-exact
        co,F2,cv=decimate(d['POSITION'][vs],remap[Fs],cidv,ratio)
        cvi=cmp_ids[np.rint(cv).astype(np.int64)]; assert np.abs(cv-np.rint(cv)).max()<0.05,'cid interp %f'%np.abs(cv-np.rint(cv)).max()
        src=np.zeros(len(co),np.int64)
        for ci in np.unique(cvi):
            nv=np.where(cvi==ci)[0]; ov=vs[c[vs]==ci]; assert len(ov),'cid lost'
            OP=d['POSITION'][ov].astype(np.float64)
            for k in range(0,len(nv),2048):
                q=co[nv[k:k+2048]].astype(np.float64); dd=((q[:,None,:]-OP[None,:,:])**2).sum(-1); src[nv[k:k+2048]]=ov[dd.argmin(1)]
        co=d['POSITION'][src].astype(np.float32)   # snap: every kept vertex sits on an original vertex (no new extents)
        outP.append(co); outF.append(F2+base); outI.append(src); base+=len(co)
    P2=np.vstack(outP).astype(np.float32); F2=np.vstack(outF).astype(np.uint32); I=np.concatenate(outI)
    # drop degenerate tris
    ok=(F2[:,0]!=F2[:,1])&(F2[:,1]!=F2[:,2])&(F2[:,0]!=F2[:,2]); F2=F2[ok]
    new[mi]=dict(POSITION=P2,NORMAL=d['NORMAL'][I],COLOR_0=d['COLOR_0'][I],JOINTS_0=d['JOINTS_0'][I],WEIGHTS_0=d['WEIGHTS_0'][I],F=F2)
    keptv=d['POSITION'][np.unique(F[np.array([cls[x]=='keep' for x in fc],bool)])] if any(v=='keep' for v in cls.values()) else None
    rep['meshes'][p['name']]=dict(tris_before=len(F),tris_after=len(F2),verts_before=len(c),verts_after=len(P2),
        kept_eye_tris=int(sum(n for ci,n in p['size'].items() if cls[ci]=='keep')),
        ext_before=[d['POSITION'].min(0).round(4).tolist(),d['POSITION'].max(0).round(4).tolist()],ext_after=[P2.min(0).round(4).tolist(),P2.max(0).round(4).tolist()])
# ---- rebuild glb: every accessor gets a fresh tight bufferView
CTI={np.dtype(np.float32):5126,np.dtype(np.uint8):5121,np.dtype(np.uint16):5123,np.dtype(np.uint32):5125,np.dtype(np.int16):5122,np.dtype(np.int8):5120}
TY={1:'SCALAR',2:'VEC2',3:'VEC3',4:'VEC4',16:'MAT4'}
blob=bytearray(); views=[]; accs=[]
def add(arr,meta,target=None):
    while len(blob)%4: blob.append(0)
    raw=np.ascontiguousarray(arr).tobytes(); bv=dict(buffer=0,byteOffset=len(blob),byteLength=len(raw))
    if target: bv['target']=target
    views.append(bv); blob.extend(raw); a=dict(meta); a['bufferView']=len(views)-1; a.pop('byteOffset',None); accs.append(a); return len(accs)-1
amap={}
def old(i):
    if i in amap: return amap[i]
    arr,a=acc(g,b,i); amap[i]=add(arr,a); return amap[i]
for s in g.get('skins',[]):
    if 'inverseBindMatrices' in s: s['inverseBindMatrices']=old(s['inverseBindMatrices'])
for an in g.get('animations',[]):
    for sm in an['samplers']: sm['input']=old(sm['input']); sm['output']=old(sm['output'])
for mi,m in enumerate(g['meshes']):
    pr=m['primitives'][0]; n=new[mi]; A=pr['attributes']
    for k in ('POSITION','NORMAL','COLOR_0','JOINTS_0','WEIGHTS_0'):
        oa=g['accessors'][A[k]]; arr=n[k]; meta={kk:vv for kk,vv in oa.items() if kk not in('bufferView','byteOffset','min','max','count')}
        meta['count']=len(arr)
        if k=='POSITION': meta['min']=arr.min(0).astype(float).tolist(); meta['max']=arr.max(0).astype(float).tolist()
        A[k]=add(arr.astype(np.dtype(arr.dtype)),meta,34962)
    Fi=n['F']; ct=5123 if Fi.max()<65535 else 5125; Fi=Fi.astype(np.uint16 if ct==5123 else np.uint32).reshape(-1)
    pr['indices']=add(Fi,dict(componentType=ct,count=len(Fi),type='SCALAR'),34963)
g['accessors']=accs; g['bufferViews']=views
while len(blob)%4: blob.append(0)
g['buffers']=[dict(byteLength=len(blob))]
js=json.dumps(g,separators=(',',':')).encode();
while len(js)%4: js+=b' '
out=struct.pack('<III',0x46546C67,2,12+8+len(js)+8+len(blob))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(blob),0x004E4942)+bytes(blob)
open(OUT,'wb').write(out)
rep['tris_before']=sum(v['tris_before'] for v in rep['meshes'].values()); rep['tris_after']=sum(v['tris_after'] for v in rep['meshes'].values()); rep['bytes_before']=os.path.getsize(IN); rep['bytes_after']=len(out)
json.dump(rep,open(REP,'w'),indent=1); print('DONE',json.dumps({k:rep[k] for k in('src','tris_before','tris_after','bytes_before','bytes_after')}))
