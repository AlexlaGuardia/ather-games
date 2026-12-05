"""BETA M396 s1 (redo, Alex 12-04 15:5x: ather-map-v2.png IS the map): bake the v2 Ather landmass into real Wilds tiles.

Source = land.py (seed 396, plan art for docs/looks/m396-2026-12-03/ather-map-v2.png): its 25 m land mask, 6-region raster and
per-region relief. This script runs land.py in a scratch dir (so the plan art is not rewritten in the tree), then:
  * coast: the 25 m signed coast distance, bilinear to the 4 m vertex grid + a little fine noise, so the coast is smooth, not stepped
  * height: land.py's region relief (gentle: Meadows 18 +- 10 m ... caverns 70 +- 45, smoothed, faded to the coast) + a fine
    +-1.5 m wrinkle; a short beach ramp; sea floor beyond. Greg's stone + the Glade sit on a soft 18.5 m plateau, Lingston/ATC on a
    5 m one (lingston.ts ATC_LEVEL_Y), so the fixed places need no step.
  * biome per 4 m cell from the region: woods share by region (Thicket closed, Meadows open, the caverns rock, the Scald rock patches)
  * regions.json: the 6 regions on 64 m cells (bands.ts format + names/rgb/places), for the ground tint, minimap, fold map + builder
Writes public/open/ather2/: <tile>.bin (int16 dm, 251x251), <tile>.biome (uint8 250x250), <tile>.json, tiles.json (nodes are
placed by index_ather2.ts after this), regions.json, outline.json (stats). Same tile grid/names as v1 (tile (tx,ty) centred at
(tx*1000, ty*1000), (0,0) = first-wilds), so every v1 reader works unchanged.

Run (memgated):  tools/coord.sh memgate 1200 900 'sculpt ather2' && python3 tools/worldmap/m396/bake_ather2.py \
                 && npx tsx tools/worldmap/m396/index_ather2.ts
"""
import os, sys, json, math, runpy, tempfile, numpy as np
from scipy import ndimage as nd

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '../../../public/open/ather2'))
CELL, TILE = 4.0, 1000.0
NV = int(TILE / CELL) + 1  # 251
WATER, SHORE, MEADOW, WOODS, ROCK = 0, 1, 2, 3, 4
BEACH = 36.0
# region ids in regions.json (digit) <- land.py REG order (meadows, thicket, trails, springs, arid, caverns)
LAND_ORDER = ['meadows', 'thicket', 'trails', 'springs', 'arid', 'caverns']
RID = {'meadows': 1, 'trails': 2, 'springs': 3, 'arid': 4, 'thicket': 5, 'caverns': 6}
# on-screen names: the region (zone) names + each region's city, canon glossary.md (Magii 9c2f59b, Alex 12-04 pm: all six city names
# restored); ather2-land.test reads the glossary and checks every one. Only Brightstead's spot is fixed (450,-950, placement A); the
# other five cities sit at land.py's plan spots (cities.json, snapped inside their region) until each gets its own slice.
NAME = {'meadows': 'Spirit Meadows', 'thicket': 'Twilight Thicket', 'springs': 'Mana Springs', 'trails': 'Wooded Trails', 'arid': 'Arid Fields', 'caverns': 'the caverns'}
CITY_NAME = {'meadows': 'Brightstead', 'springs': 'Wellspire', 'thicket': 'Duskmarch', 'arid': 'Sunreach', 'caverns': 'Glintvault', 'trails': 'Fernwick'}
RGB = {'meadows': [196, 214, 120], 'thicket': [78, 92, 140], 'trails': [92, 150, 88], 'springs': [96, 178, 196], 'arid': [214, 176, 112], 'caverns': [150, 132, 140]}
# woods: a cell is woods where the region's noise beats this (higher = fewer trees); rock likewise (None = never)
WOODS_T = {'meadows': 1.05, 'thicket': -0.55, 'trails': 0.0, 'springs': 0.65, 'arid': None, 'caverns': None}
ROCK_T = {'meadows': None, 'thicket': None, 'trails': 1.7, 'springs': None, 'arid': 1.0, 'caverns': -0.35}
GREG, GLADE, LING, BRIGHT = (-300.0, 300.0), (-75.0, 140.0), (-1700.0, -1260.0), (450.0, -950.0)
# M438 s1 (Alex 12-05): Brightstead moved into his painted city: the map place = its plaza (settlement-gates BRIGHTSTEAD_AT);
# BRIGHT stays the road hub (the network's old 'brightstead' crossroads) so a re-bake keeps the roads.
BRIGHT_PLAZA = (-425.0, -7.0)
FLATS = [  # (x, z, inner r, outer r, level m)
    (GLADE[0], GLADE[1], 380.0, 640.0, 18.5),
    (GREG[0], GREG[1], 120.0, 300.0, 18.5),
    (LING[0], LING[1], 300.0, 520.0, 5.0),
    (BRIGHT[0], BRIGHT[1], 240.0, 520.0, 18.0),   # Brightstead's core site (city later): an even floor
]
CLEAR = [(GLADE, 560.0), (GREG, 160.0), (LING, 320.0), (BRIGHT, 300.0)]   # no woods / rock here (open ground round the places)

# ---- 1. land.py, run in a scratch dir (writes land.npz + its sketch there, never in the tree) ----
tmp = tempfile.mkdtemp(prefix='ather2-')
cwd = os.getcwd(); os.chdir(tmp)
try:
    import io, contextlib
    with contextlib.redirect_stdout(io.StringIO()): runpy.run_path(os.path.join(HERE, 'land.py'), run_name='__main__')
finally:
    os.chdir(cwd)
L = np.load(os.path.join(tmp, 'land.npz'))
land25, R25, H25 = L['land'], L['R'], L['H']
X0s, Z0s, C = float(L['X0']), float(L['Z0']), float(L['C'])
nz25, nx25 = land25.shape
print('land.py land km2', round(float(land25.sum()) * C * C / 1e6, 2))

# ---- 2. the 4 m vertex grid over every tile the frame touches ----
tx0, tx1 = int(math.floor((X0s + 500) / TILE)), int(math.floor((X0s + nx25 * C - 1 + 500) / TILE))
ty0, ty1 = int(math.floor((Z0s + 500) / TILE)), int(math.floor((Z0s + nz25 * C - 1 + 500) / TILE))
GX0, GZ0 = tx0 * TILE - 500, ty0 * TILE - 500
nx, nz = (tx1 - tx0 + 1) * 250 + 1, (ty1 - ty0 + 1) * 250 + 1
xs = GX0 + np.arange(nx) * CELL; zs = GZ0 + np.arange(nz) * CELL
# fractional 25 m-raster coords of each vertex (cell centres at X0s + (i + .5) C)
fi = (xs - X0s) / C - 0.5; fj = (zs - Z0s) / C - 0.5
FJ, FI = np.meshgrid(fj, fi, indexing='ij')
def up(a, order=1, cval=0.0):
    return nd.map_coordinates(a.astype(np.float32), [FJ, FI], order=order, mode='constant', cval=cval)

rng = np.random.default_rng(39602)
def noise25(sigma):
    n = nd.gaussian_filter(rng.standard_normal((nz25, nx25)), sigma, mode='reflect'); return (n - n.mean()) / n.std()

sd25 = (nd.distance_transform_edt(land25) - nd.distance_transform_edt(~land25)) * C   # + = land, metres
sd = up(sd25, cval=-500.0) + 6.0 * up(noise25(1.5))
land = sd > 0
coastd = np.maximum(sd, 0)
Hl = up(H25) + 1.5 * up(noise25(2.0))
Hl = np.maximum(Hl, 0.6)
t = np.clip(sd / BEACH, 0, 1); t = t * t * (3 - 2 * t)
h = np.where(land, 0.4 + (Hl - 0.4) * t, -1.2 - np.minimum(-sd, 60) * 0.25).astype(np.float32)
XX, ZZ = np.meshgrid(xs, zs)
for (ax, az, r0, r1, lv) in FLATS:
    d = np.hypot(XX - ax, ZZ - az)
    w = np.clip((r1 - d) / (r1 - r0), 0, 1); w = w * w * (3 - 2 * w)
    h = np.where(land, h * (1 - w) + lv * w, h)
# region per vertex (nearest 25 m cell; sea cells take their nearest land cell's region, for the shore)
idx = nd.distance_transform_edt(R25 < 0, return_distances=False, return_indices=True)
Rfill = R25[idx[0], idx[1]]
Rv = nd.map_coordinates(Rfill, [FJ, FI], order=0, mode='nearest').astype(np.int8)

# ---- 3. biome per 4 m cell (cell = the 4 corners' mean) ----
hc = (h[:-1, :-1] + h[1:, :-1] + h[:-1, 1:] + h[1:, 1:]) / 4
Rc = Rv[:-1, :-1]
nzc, nxc = hc.shape
nw = (FJ[:-1, :-1], FI[:-1, :-1])
wn = nd.map_coordinates(noise25(3.0).astype(np.float32), list(nw), order=1, mode='nearest') + 0.35 * nd.map_coordinates(noise25(0.8).astype(np.float32), list(nw), order=1, mode='nearest')
rn = nd.map_coordinates(noise25(2.5).astype(np.float32), list(nw), order=1, mode='nearest')
biome = np.full(hc.shape, MEADOW, np.uint8)
XC, ZC = XX[:-1, :-1] + CELL / 2, ZZ[:-1, :-1] + CELL / 2
openm = np.zeros(hc.shape, bool)
for (p, r) in CLEAR: openm |= np.hypot(XC - p[0], ZC - p[1]) < r
for k, name in enumerate(LAND_ORDER):
    m = (Rc == k) & ~openm
    if WOODS_T[name] is not None: biome[m & (wn > WOODS_T[name])] = WOODS
    if ROCK_T[name] is not None: biome[m & (rn > ROCK_T[name])] = ROCK
shore_h = np.where(Rc == LAND_ORDER.index('springs'), 2.4, 1.6)
biome[hc < shore_h] = SHORE
biome[hc < 0] = WATER

# ---- 4. tiles ----
os.makedirs(OUT, exist_ok=True)
for f in os.listdir(OUT):
    if f.endswith(('.bin', '.biome')) or (f.endswith('.json') and (f.startswith('w') or f.startswith('first-wilds'))): os.remove(os.path.join(OUT, f))
tiles = []
for ty in range(ty0, ty1 + 1):
    for tx in range(tx0, tx1 + 1):
        i0, j0 = (tx - tx0) * 250, (ty - ty0) * 250
        th, tb = h[j0:j0 + NV, i0:i0 + NV], biome[j0:j0 + NV - 1, i0:i0 + NV - 1]
        if not (th > 0).any(): continue   # any land vertex keeps the tile (a dropped sliver = a cliff at the next tile)
        name = 'first-wilds' if (tx, ty) == (0, 0) else f'w{tx}_{ty}'
        np.clip(np.round(th * 10), -32768, 32767).astype('<i2').tofile(f'{OUT}/{name}.bin')
        tb.astype(np.uint8).tofile(f'{OUT}/{name}.biome')
        counts = {k: int((tb == v).sum()) for k, v in dict(water=WATER, shore=SHORE, meadow=MEADOW, woods=WOODS, rock=ROCK).items()}
        sx, sy = 770 + 100 * tx, 420 + 100 * ty
        meta = dict(name=name, cell=CELL, nx=NV, nz=NV, sizeX=TILE, sizeZ=TILE, waterY=0.0,
                    source=dict(x0=sx, y0=sy, x1=sx + 100, y1=sy + 100, mPerPx=10.0), biomes=counts, tx=tx, ty=ty,
                    note='M396 s1 ather2: the v2 Ather landmass (tools/worldmap/m396/bake_ather2.py from land.py, seed 396).')
        with open(f'{OUT}/{name}.json', 'w') as f: json.dump(meta, f, indent=1)
        tiles.append(dict(name=name, tx=tx, ty=ty, land=round(float((tb != WATER).mean()), 3), nodes=[]))
with open(f'{OUT}/tiles.json', 'w') as f: json.dump(dict(v=1, tileM=1000, anchor=dict(x0=770, y0=420), tiles=tiles), f)

# ---- 5. regions.json: 64 m cells over the tile grid, digit = region (0 = sea) ----
G = 64.0
gx0, gz0 = GX0, GZ0
gnx, gnz = int(math.ceil((nx - 1) * CELL / G)), int(math.ceil((nz - 1) * CELL / G))
cx = gx0 + (np.arange(gnx) + 0.5) * G; cz = gz0 + (np.arange(gnz) + 0.5) * G
CJ, CI = np.meshgrid((cz - Z0s) / C - 0.5, (cx - X0s) / C - 0.5, indexing='ij')
lg = nd.map_coordinates(sd25.astype(np.float32), [CJ, CI], order=1, mode='constant', cval=-500.0) > 0
rg = nd.map_coordinates(Rfill, [CJ, CI], order=0, mode='nearest')
digits = np.where(lg, np.vectorize(lambda k: RID[LAND_ORDER[k]])(rg), 0)
rows = [''.join(chr(48 + int(v)) for v in r) for r in digits]
labels, areas = {}, {}
for name, d in RID.items():
    m = digits == d
    areas[name] = round(float(m.sum()) * G * G / 1e6, 2)
    core = nd.binary_erosion(m, iterations=3) if nd.binary_erosion(m, iterations=3).any() else m
    jj, ii = nd.center_of_mass(m); cand = np.argwhere(core)
    j, i = cand[np.argmin(np.hypot(cand[:, 0] - jj, cand[:, 1] - ii))]
    labels[str(d)] = [round(float(cx[i]), 1), round(float(cz[j]), 1)]
CITY = json.load(open(os.path.join(tmp, 'cities.json'))); CITY['meadows'] = list(BRIGHT)
places = [dict(id='glade', name='Moonwell Glade', x=GLADE[0], z=GLADE[1]), dict(id='brightstead', name='Brightstead', x=BRIGHT_PLAZA[0], z=BRIGHT_PLAZA[1]),
          dict(id='lingston', name='Lingston', x=LING[0], z=LING[1])]
places += [dict(id=f'city-{k}', name=CITY_NAME[k], x=round(float(CITY[k][0]), 1), z=round(float(CITY[k][1]), 1)) for k in ('springs', 'thicket', 'arid', 'caverns', 'trails')]
reg = dict(note='M396 s1: the v2 map zone regions (bake_ather2.py); 64 m cells, digit = region, 0 = sea', cell=G, x0=gx0, z0=gz0, nx=gnx, nz=gnz,
           names={str(RID[k]): NAME[k] for k in RID}, cities={str(RID[k]): CITY_NAME[k] for k in RID}, rgb={str(RID[k]): RGB[k] for k in RID}, zones={str(RID[k]): k for k in RID},
           labels=labels, places=places, rows=rows)
with open(f'{OUT}/regions.json', 'w') as f: json.dump(reg, f, separators=(',', ':'))

def hgt(x, z):
    i, j = int(round((x - GX0) / CELL)), int(round((z - GZ0) / CELL)); return float(h[j, i])
land_km2 = round(float((hc > 0).sum()) * CELL * CELL / 1e6, 2)
lx, lz = XC[hc > 0], ZC[hc > 0]
stats = dict(note='M396 s1 ather2 bake stats', land_km2=land_km2, region_km2_64m=areas, tiles=len(tiles), tx=[tx0, tx1], ty=[ty0, ty1],
             bbox_km=[round(float(lx.max() - lx.min()) / 1000, 1), round(float(lz.max() - lz.min()) / 1000, 1)],
             h_max=round(float(h.max()), 1), anchors={k: dict(x=p[0], z=p[1], y=round(hgt(*p), 2), coast_m=round(float(coastd[int(round((p[1] - GZ0) / CELL)), int(round((p[0] - GX0) / CELL))]), 1))
                                                       for k, p in dict(greg=GREG, glade=GLADE, lingston=LING, brightstead=BRIGHT).items()},
             woods_pct=round(float((biome == WOODS).sum()) / max(1, int((biome != WATER).sum())) * 100, 1))
with open(f'{OUT}/outline.json', 'w') as f: json.dump(stats, f, indent=1)
print(json.dumps(stats))
