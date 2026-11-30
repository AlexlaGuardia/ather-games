"""tri counts per mesh node of a glb (body / eyes / aura), off the index accessors.  python3 tris.py <a.glb> [...] -> json"""
import sys, json, struct
def tris(p):
    b = open(p, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); out = {}
    for nd in j['nodes']:
        if 'mesh' not in nd: continue
        t = sum(j['accessors'][pr['indices']]['count'] // 3 for pr in j['meshes'][nd['mesh']]['primitives'])
        out[nd.get('name', '?')] = out.get(nd.get('name', '?'), 0) + t
    return out
if __name__ == '__main__': print(json.dumps({p.split('/')[-1]: tris(p) for p in sys.argv[1:]}))
