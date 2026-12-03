"""BETA M384: the real ground round Lingston's square in the ATC frame (lingston.ts toLocal(ATC)): raw height + biome on a
4 m grid over +-230 m, plus the baked trails (network-s1.json) and the season-1 tents. Writes <out>/ground.json.
  python3 tools/art/m384/ground.py <out_dir>"""
import json, math, os, sys, struct
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..'); B = f'{ROOT}/public/open/wilds'
AX, AZ = -1700, -1260; YAW = math.atan2(1700, 1260); C, S = math.cos(YAW), math.sin(YAW)
loc = lambda x, z: ((x - AX) * C - (z - AZ) * S, (x - AX) * S + (z - AZ) * C)
wor = lambda lx, lz: (AX + lx * C + lz * S, AZ - lx * S + lz * C)
T = {(t['tx'], t['ty']): t for t in json.load(open(f'{B}/tiles.json'))['tiles']}; cache = {}
def tile(tx, ty):
    if (tx, ty) not in cache:
        t = T.get((tx, ty))
        if not t: cache[(tx, ty)] = None
        else:
            m = json.load(open(f"{B}/{t['name']}.json")); raw = open(f"{B}/{t['name']}.bin", 'rb').read()
            cache[(tx, ty)] = (m['nx'], m['cell'], struct.unpack(f'<{len(raw)//2}h', raw), open(f"{B}/{t['name']}.biome", 'rb').read())
    return cache[(tx, ty)]
def sample(x, z):
    tx, ty = math.floor((x + 500) / 1000), math.floor((z + 500) / 1000); t = tile(tx, ty)
    if not t: return None
    nx, cell, h, b = t; i = min(nx - 2, max(0, int((x - tx * 1000 + 500) / cell))); j = min(nx - 2, max(0, int((z - ty * 1000 + 500) / cell)))
    return h[j * nx + i] / 10, b[j * (nx - 1) + i]
R, G = 230, 4; grid = []
for j in range(-R, R + 1, G):
    row = []
    for i in range(-R, R + 1, G): s = sample(*wor(i, j)); row.append(s if s else (0, 255))
    grid.append(row)
N = json.load(open(f'{B}/network-s1.json'))
paths = [[loc(*q[:2]) for q in p['pts']] for p in N['paths']]
paths = [[(round(a, 1), round(b, 1)) for a, b in p] for p in paths if any(abs(a) < R and abs(b) < R for a, b in p)]
tents = [dict(t, lx=round(loc(t['x'], t['z'])[0], 1), lz=round(loc(t['x'], t['z'])[1], 1)) for t in N['tents']]
setl = [dict(name=s['name'], d=round(math.hypot(s['x'] - AX, s['z'] - AZ)), l=[round(v) for v in loc(s['x'], s['z'])]) for s in N['settlements']]
os.makedirs(sys.argv[1], exist_ok=True)
json.dump(dict(R=R, G=G, grid=grid, paths=paths, tents=[t for t in tents if abs(t['lx']) < R and abs(t['lz']) < R],
               near=sorted(setl, key=lambda s: s['d'])[:4]), open(f'{sys.argv[1]}/ground.json', 'w'))
print(len(paths), 'paths', [t for t in tents if abs(t['lx']) < R and abs(t['lz']) < R], sorted(setl, key=lambda s: s['d'])[:4])
