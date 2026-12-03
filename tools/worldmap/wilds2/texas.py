"""BETA M396 s1 (Alex 12-03): THE SPIRIT MEADOWS as one FLAT PLANE IN THE SHAPE OF TEXAS, sea all round, for the new Ather map
(docs/plans/m395-ather-map-v2.md). Alex sculpts the relief himself in the owner terrain editor (map 'wilds2'); this bake is
only the outline: flat land at LAND_Y, a short beach, a sea floor.

The outline is the state's border (lon/lat, hand-traced, ~70 points: panhandle, Red River, Sabine, Gulf coast, Rio Grande
with the Big Bend, the New Mexico line), projected equirectangular at 31 N, scaled to AREA_M2 and placed so the fixed
places sit on it (A2: Greg's stone, the Glade, Lingston/ATC keep their world coords; Brightstead's site 1.5 km NNE of Greg)
at least MIN_COAST m from the coast. Placement = the translation that maximises the smallest anchor-to-coast distance
(grid search, deterministic).

Writes public/open/wilds2/: <tile>.bin (int16 dm heights, 251x251), <tile>.biome (uint8, 250x250), <tile>.json, tiles.json
(no nodes yet), outline.json (the world polygon + anchors + their coast distances). Same tile grid and names as v1
(export_wilds_all.py: tile (tx,ty) centred at (tx*1000, ty*1000), (0,0) = first-wilds), so every v1 reader works unchanged.

Run (memgated):  tools/coord.sh memgate 1200 900 'sculpt wilds2' && python3 tools/worldmap/wilds2/texas.py
"""
import os, json, math, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../public/open/wilds2')
AREA_M2 = 8.0e6
MIN_COAST = 300.0
LAND_Y = 5.0              # = lingston.ts ATC_LEVEL_Y, so the kept square needs no step
BEACH = 24.0              # m of shore ramp inside the coast
CELL, TILE = 4.0, 1000.0
NV = int(TILE / CELL) + 1  # 251
WATER, SHORE, MEADOW = 0, 1, 2
ANCHORS = {'greg': (-300.0, 300.0), 'glade': (-75.0, 140.0), 'lingston': (-1700.0, -1260.0), 'brightstead': (450.0, -950.0)}

# lon, lat, clockwise from the panhandle's NW corner
TEXAS = [
    (-103.04, 36.50), (-100.00, 36.50), (-100.00, 34.56),
    (-99.60, 34.38), (-99.20, 34.21), (-98.60, 34.14), (-98.10, 34.13), (-97.60, 33.95), (-97.20, 33.85), (-96.80, 33.75),
    (-96.40, 33.70), (-95.90, 33.85), (-95.30, 33.88), (-94.90, 33.80), (-94.48, 33.64), (-94.04, 33.55),
    (-94.04, 33.02), (-94.04, 32.00), (-93.90, 31.85), (-93.80, 31.50), (-93.55, 31.00), (-93.70, 30.40), (-93.75, 30.00),
    (-93.85, 29.70), (-94.30, 29.62), (-94.75, 29.35), (-95.10, 29.10), (-95.50, 28.80), (-96.00, 28.60), (-96.50, 28.30),
    (-96.90, 28.05), (-97.20, 27.70), (-97.35, 27.30), (-97.40, 26.80), (-97.30, 26.30), (-97.15, 25.95),
    (-97.50, 25.90), (-98.00, 26.07), (-98.50, 26.20), (-99.10, 26.50), (-99.45, 27.00), (-99.50, 27.50), (-100.00, 28.10),
    (-100.40, 28.60), (-100.65, 29.10), (-101.00, 29.40), (-101.40, 29.77), (-102.00, 29.80), (-102.40, 29.75), (-102.70, 29.60),
    (-103.00, 29.00), (-103.30, 29.00), (-103.80, 29.25), (-104.40, 29.60), (-104.70, 30.20), (-105.00, 30.65), (-105.60, 31.10),
    (-106.20, 31.50), (-106.50, 31.78), (-106.62, 32.00), (-103.06, 32.00),
]

def shoelace(p):
    x, z = p[:, 0], p[:, 1]
    return 0.5 * abs(np.dot(x, np.roll(z, -1)) - np.dot(z, np.roll(x, -1)))

def seg_dist(px, pz, P):
    a, b = P, np.roll(P, -1, axis=0)
    d = b - a
    t = np.clip(((px - a[:, 0]) * d[:, 0] + (pz - a[:, 1]) * d[:, 1]) / (d ** 2).sum(1), 0, 1)
    return float(np.min(np.hypot(a[:, 0] + t * d[:, 0] - px, a[:, 1] + t * d[:, 1] - pz)))

def inside(px, pz, P):
    c, n = False, len(P)
    for i in range(n):
        x1, z1 = P[i]; x2, z2 = P[(i + 1) % n]
        if (z1 > pz) != (z2 > pz) and px < x1 + (pz - z1) * (x2 - x1) / (z2 - z1): c = not c
    return c

def signed(px, pz, P): return seg_dist(px, pz, P) * (1 if inside(px, pz, P) else -1)

# project (north = -z), scale to the area, centre on the centroid
ll = np.array(TEXAS)
lat0 = 31.0
xy = np.stack([ll[:, 0] * math.cos(math.radians(lat0)) * 111320.0, -ll[:, 1] * 110574.0], 1)
xy -= xy.mean(0)
xy *= math.sqrt(AREA_M2 / shoelace(xy))
# place: maximise the smallest anchor coast distance
best = None
for dx in np.arange(-1500, 1501, 25.0):
    for dz in np.arange(-1500, 1501, 25.0):
        P = xy + [dx, dz]
        m = min(signed(ax, az, P) for ax, az in ANCHORS.values())
        if best is None or m > best[0] + 1e-9: best = (m, dx, dz)
_, DX, DZ = best
P = xy + [DX, DZ]
P = np.round(P, 1)
dists = {k: round(signed(ax, az, P), 1) for k, (ax, az) in ANCHORS.items()}
assert min(dists.values()) >= MIN_COAST, dists
print('area m2', round(shoelace(P)), 'placement', DX, DZ, 'anchor coast m', dists)

# raster: vertex grid over the tiles that cover the outline + a sea margin
x0, z0 = P.min(0) - 200; x1, z1 = P.max(0) + 200
tx0, tx1 = int(math.floor((x0 + 500) / TILE)), int(math.floor((x1 + 500) / TILE))
ty0, ty1 = int(math.floor((z0 + 500) / TILE)), int(math.floor((z1 + 500) / TILE))
X0, Z0 = tx0 * TILE - 500, ty0 * TILE - 500
nx, nz = (tx1 - tx0 + 1) * 250 + 1, (ty1 - ty0 + 1) * 250 + 1
SS = 4  # supersample the fill for a clean coast
img = Image.new('L', (nx * SS, nz * SS), 0)
ImageDraw.Draw(img).polygon([((x - X0) / CELL * SS + SS / 2, (z - Z0) / CELL * SS + SS / 2) for x, z in P], fill=255)
mask = np.asarray(img.resize((nx, nz), Image.BOX)) >= 128
din = nd.distance_transform_edt(mask) * CELL
dout = nd.distance_transform_edt(~mask) * CELL
s = np.where(mask, din, -dout)                      # signed distance to the coast (m), + = land
t = np.clip(s / BEACH, 0, 1); t = t * t * (3 - 2 * t)
h = np.where(s > 0, 0.4 + (LAND_Y - 0.4) * t, -1.2 - np.minimum(-s, 60) * 0.25)
hc = (h[:-1, :-1] + h[1:, :-1] + h[:-1, 1:] + h[1:, 1:]) / 4
biome = np.full(hc.shape, MEADOW, np.uint8)
biome[hc < 1.6] = SHORE
biome[hc < 0] = WATER

os.makedirs(OUT, exist_ok=True)
tiles = []
for ty in range(ty0, ty1 + 1):
    for tx in range(tx0, tx1 + 1):
        i0, j0 = (tx - tx0) * 250, (ty - ty0) * 250
        th, tb = h[j0:j0 + NV, i0:i0 + NV], biome[j0:j0 + NV - 1, i0:i0 + NV - 1]
        land = float((tb != WATER).mean())
        if not (th > 0).any(): continue   # any land vertex keeps the tile (a dropped sliver = a cliff at the next tile)
        name = 'first-wilds' if (tx, ty) == (0, 0) else f'w{tx}_{ty}'
        np.clip(np.round(th * 10), -32768, 32767).astype('<i2').tofile(f'{OUT}/{name}.bin')
        tb.astype(np.uint8).tofile(f'{OUT}/{name}.biome')
        counts = {k: int((tb == v).sum()) for k, v in dict(water=WATER, shore=SHORE, meadow=MEADOW, woods=3, rock=4).items()}
        sx, sy = 770 + 100 * tx, 420 + 100 * ty
        meta = dict(name=name, cell=CELL, nx=NV, nz=NV, sizeX=TILE, sizeZ=TILE, waterY=0.0,
                    source=dict(x0=sx, y0=sy, x1=sx + 100, y1=sy + 100, mPerPx=10.0), biomes=counts, tx=tx, ty=ty,
                    note='M396 s1 wilds2: the Spirit Meadows as a flat Texas-shaped plane (tools/worldmap/wilds2/texas.py); Alex sculpts it.')
        with open(f'{OUT}/{name}.json', 'w') as f: json.dump(meta, f, indent=1)
        tiles.append(dict(name=name, tx=tx, ty=ty, land=round(land, 3), nodes=[]))
with open(f'{OUT}/tiles.json', 'w') as f: json.dump(dict(v=1, tileM=1000, anchor=dict(x0=770, y0=420), tiles=tiles), f)
with open(f'{OUT}/outline.json', 'w') as f:
    json.dump(dict(note='M396 s1: the Texas plane outline in world coords (x east, z south), metres', landY=LAND_Y, area=round(shoelace(P)),
                   placement=[DX, DZ], anchors={k: list(v) for k, v in ANCHORS.items()}, coast=dists, poly=P.tolist()), f)
print(len(tiles), 'tiles', f'tx {tx0}..{tx1} ty {ty0}..{ty1}', 'land km2', round(float((hc > 0).sum()) * CELL * CELL / 1e6, 3))
