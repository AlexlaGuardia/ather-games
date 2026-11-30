import json,struct,numpy as np
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}
NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def read(p):
    b=open(p,'rb').read(); jl=struct.unpack('<I',b[12:16])[0]; g=json.loads(b[20:20+jl])
    o=20+jl; bl=struct.unpack('<I',b[o:o+4])[0]; bin_=b[o+8:o+8+bl]; return g,bin_
def acc(g,bin_,i):
    a=g['accessors'][i]; bv=g['bufferViews'][a['bufferView']]; dt=CT[a['componentType']]; n=NC[a['type']]
    off=bv.get('byteOffset',0)+a.get('byteOffset',0); st=bv.get('byteStride',0); isz=np.dtype(dt).itemsize*n
    if st and st!=isz:
        raw=np.frombuffer(bin_,np.uint8,count=st*(a['count']-1)+isz,offset=off)
        arr=np.lib.stride_tricks.as_strided(raw,(a['count'],isz),(st,1)).copy().view(dt).reshape(a['count'],n)
    else: arr=np.frombuffer(bin_,dt,count=a['count']*n,offset=off).reshape(a['count'],n).copy()
    return arr, a
def components(F,nv):
    par=np.arange(nv)
    def find(x):
        r=x
        while par[r]!=r: r=par[r]
        while par[x]!=r: par[x],x=r,par[x]
        return r
    for a,b,c in F:
        ra,rb,rc=find(a),find(b),find(c)
        par[rb]=ra; par[find(rc)]=ra
    return np.array([find(i) for i in range(nv)])
