# M396 / M395-v2 PLAN ART: the Ather's OWN landmass (Alex 12-03 13:0x: drop the Nyx map, same scale, 6 zone regions).
# Plan art, not game data. Run from an empty scratch dir:  python3 land.py  (writes land.npz + ather-map-v2.png there)
# then python3 meadows.py (reads land.npz). World frame = today's: +x east, +z south, metres; Greg/Glade/Lingston keep
# their coords (anchor invariants, plan §A3), so the build's moonwell.ts / waymarks.ts / lingston.ts never move.
import json, math, numpy as np
from scipy import ndimage as nd
from PIL import Image, ImageDraw, ImageFont

C = 25.0                                  # metres per cell
X0, X1, Z0, Z1 = -6500.0, 5500.0, -5500.0, 3000.0
nx, nz = int((X1 - X0) / C), int((Z1 - Z0) / C)
xs = X0 + (np.arange(nx) + 0.5) * C; zs = Z0 + (np.arange(nz) + 0.5) * C
WX, WZ = np.meshgrid(xs, zs)
rng = np.random.default_rng(396)

def fbm(oct=5, base=48.0):
    out = np.zeros((nz, nx)); amp = 1.0; tot = 0
    for o in range(oct):
        s = base / 2 ** o
        out += amp * nd.gaussian_filter(rng.standard_normal((nz, nx)), s, mode='reflect') * s ** 0.9
        tot += amp; amp *= 0.55
    return (out - out.mean()) / out.std()

GREG, GLADE, LING = (-300, 300), (-75, 109), (-1700, -1260)
# region seeds (x, z) and land targets (km2). keys = internal ids; names shown are canon zone names
REG = [
  ('meadows', 'Spirit Meadows', (-600, -700), 8.0, (196, 214, 120)),
  ('thicket', 'Twilight Thicket', (2500, -300), 5.5, (78, 92, 140)),
  ('trails', 'Wooded Trails', (-3800, 300), 6.5, (92, 150, 88)),
  ('springs', 'Mana Springs', (-3700, -2700), 5.5, (96, 178, 196)),
  ('arid', 'Arid Fields (the dry zone)', (200, -3200), 6.0, (214, 176, 112)),
  ('caverns', 'the caverns', (3200, -3000), 4.5, (150, 132, 140)),
]
# island = blobs under each region + a south shore under the Glade, broken up by fbm
blob = np.zeros((nz, nx))
for _, _, (sx, sz), km, _ in REG:
    s = 1150 * math.sqrt(km / 6)
    blob += np.exp(-((WX - sx) ** 2 + (WZ - sz) ** 2) / (2 * s * s))
for (bx, bz, s) in [(-250, 500, 800), (900, -1500, 1000), (-2100, -1300, 900), (1400, -2400, 900)]:
    blob += 0.8 * np.exp(-((WX - bx) ** 2 + (WZ - bz) ** 2) / (2 * s * s))
edgef = np.clip(np.minimum.reduce([WX - X0, X1 - WX, WZ - Z0, Z1 - WZ]) / 900, 0, 1)   # sea round the frame
f = (blob + 0.33 * fbm()) * edgef
target = 36.0e6 / (C * C)
lo, hi = 0.0, 2.0
for _ in range(40):
    t = (lo + hi) / 2; m = f > t
    lab, n = nd.label(m); sz = nd.sum(m, lab, range(1, n + 1))
    keep = np.isin(lab, 1 + np.where(sz >= 400)[0])          # drop specks (< 0.25 km2)
    if keep.sum() > target: lo = t
    else: hi = t
land = nd.binary_opening(keep, iterations=1)
land = nd.binary_fill_holes(land)
# regions: noise-warped weighted Voronoi, weights tuned to the targets
warp = fbm(4, 60)
w = np.ones(len(REG))
for it in range(60):
    d = np.stack([np.hypot(WX - sx, WZ - sz) * (1 + 0.18 * warp) / w[i] for i, (_, _, (sx, sz), _, _) in enumerate(REG)])
    R = np.argmin(d, 0)
    for i, r in enumerate(REG):
        a = ((R == i) & land).sum() * C * C / 1e6
        w[i] *= (r[3] / max(a, 0.1)) ** 0.25
R = np.where(land, R, -1)
def at(p): return int((p[1] - Z0) / C), int((p[0] - X0) / C)
for p in (GREG, GLADE, LING):
    j, i = at(p); assert land[j, i] and R[j, i] == 0, ('anchor not in Meadows land', p, land[j, i], R[j, i])
# coast distance (m) for the Glade check
coast = nd.distance_transform_edt(land) * C
areas = {r[0]: round(float(((R == i)).sum() * C * C / 1e6), 2) for i, r in enumerate(REG)}
# height for shading only: per-region character
base = {'meadows': 18, 'thicket': 30, 'trails': 26, 'springs': 10, 'arid': 34, 'caverns': 70}
rough = {'meadows': 10, 'thicket': 14, 'trails': 16, 'springs': 6, 'arid': 5, 'caverns': 45}
H = np.zeros((nz, nx)); n2 = fbm(4, 24)
for i, r in enumerate(REG):
    H = np.where(R == i, base[r[0]] + rough[r[0]] * n2, H)
H = nd.gaussian_filter(H, 6) * np.clip(coast / 400, 0, 1)
np.savez_compressed('land.npz', land=land, R=R, H=H, coast=coast, X0=X0, Z0=Z0, C=C)
json.dump({'areas': areas, 'land_km2': round(float(land.sum() * C * C / 1e6), 2),
           'glade_coast_m': float(coast[at(GLADE)]), 'greg_coast_m': float(coast[at(GREG)]),
           'bbox_km': [round((WX[land].max() - WX[land].min()) / 1000, 1), round((WZ[land].max() - WZ[land].min()) / 1000, 1)]},
          open('stats.json', 'w'), indent=1)
print(open('stats.json').read())

# ---------------- draw ather-map-v2.png (1 px = 10 m) ----------------
S = 4.0                                   # px per cell (1 px = 6.25 m)
W_, H_ = int(nx * S), int(nz * S)
col = np.zeros((nz, nx, 3))
col[:] = (38, 62, 92)                     # sea
for i, r in enumerate(REG):
    col[R == i] = r[4]
shade = np.clip(1 + 0.025 * nd.sobel(H, 1) - 0.025 * nd.sobel(H, 0), 0.75, 1.2)
col = np.where(land[..., None], col * shade[..., None], col)
img = Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)).resize((W_, H_), Image.NEAREST)
d = ImageDraw.Draw(img, 'RGBA')
F = lambda s, b=False: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf' % ('-Bold' if b else ''), s)
P = lambda x, z: ((x - X0) / C * S, (z - Z0) / C * S)
# v1 (Nyx-derived) tiles, faint, for scale
try:
    T = json.load(open('/root/ather-games/public/open/wilds/tiles.json'))['tiles']
    for t in T:
        a = P(t['tx'] * 1000 - 500, t['ty'] * 1000 - 500); b = P(t['tx'] * 1000 + 500, t['ty'] * 1000 + 500)
        d.rectangle([a, b], outline=(255, 255, 255, 40))
except Exception as e: print('no v1 tiles', e)
# region borders
edge = np.zeros_like(R, bool)
edge[:, 1:] |= R[:, 1:] != R[:, :-1]; edge[1:, :] |= R[1:, :] != R[:-1, :]
edge &= land
for j, i in zip(*np.where(edge)):
    d.rectangle([i * S, j * S, i * S + S, j * S + S], fill=(30, 30, 30, 150))
# coast line
ce = land ^ nd.binary_erosion(land)
for j, i in zip(*np.where(ce)):
    d.rectangle([i * S, j * S, i * S + S, j * S + S], fill=(250, 245, 225, 220))
CITY = {'meadows': (450, -950), 'thicket': (2700, 100), 'trails': (-3900, 700), 'springs': (-3600, -2900),
        'arid': (200, -3300), 'caverns': (3000, -2650)}
def snap(p, ri, inset=8):                 # nearest cell of region ri at least `inset` cells inside it
    core = nd.binary_erosion(R == ri, iterations=inset); cand = np.argwhere(core)
    dd = np.hypot(X0 + cand[:, 1] * C - p[0], Z0 + cand[:, 0] * C - p[1]); jj, ii = cand[np.argmin(dd)]
    return (float(X0 + ii * C), float(Z0 + jj * C))
for k in CITY: CITY[k] = snap(CITY[k], [r[0] for r in REG].index(k), 20 if k == 'meadows' else 10)
json.dump(CITY, open('cities.json', 'w'))
# the sealed door: the caverns' cell farthest from the Meadows city, 6 cells in from the coast = the endgame corner
cand = np.argwhere(nd.binary_erosion(R == 5, iterations=6))
dd = np.hypot(X0 + cand[:, 1] * C - CITY['meadows'][0], Z0 + cand[:, 0] * C - CITY['meadows'][1])
jj, ii = cand[np.argmax(dd)]; DOOR = (float(X0 + ii * C), float(Z0 + jj * C))
# THE PATH NETWORK trunk (main paths; each is a polyline of waypoints)
TRUNK = [
  [GREG, CITY['meadows']],                                   # the front-door path: Glade -> city
  [CITY['meadows'], LING],                                 # city -> Lingston
  [LING, CITY['springs']],
  [CITY['springs'], CITY['trails']],
  [CITY['trails'], GREG],                      # south-coast path back to the Glade
  [CITY['meadows'], CITY['arid']],
  [CITY['arid'], CITY['caverns']],
  [CITY['caverns'], DOOR],                                                # the last trail: the sealed door
  [CITY['meadows'], CITY['thicket']],
  [CITY['thicket'], CITY['caverns']],
  [CITY['arid'], CITY['springs']],
]
import heapq
G = 4                                      # route on 100 m cells (the real bake is A* on 20 m)
gl = land[:nz // G * G, :nx // G * G].reshape(nz // G, G, nx // G, G).mean((1, 3)) > 0.6
gh = H[:nz // G * G, :nx // G * G].reshape(nz // G, G, nx // G, G).mean((1, 3))
def route(a, b):
    sa = (int((a[1] - Z0) / C) // G, int((a[0] - X0) / C) // G); sb = (int((b[1] - Z0) / C) // G, int((b[0] - X0) / C) // G)
    dist = {sa: 0.0}; prev = {}; q = [(0.0, sa)]
    while q:
        c, u = heapq.heappop(q)
        if u == sb: break
        if c > dist[u]: continue
        for dj in (-1, 0, 1):
            for di in (-1, 0, 1):
                v = (u[0] + dj, u[1] + di)
                if (dj or di) and 0 <= v[0] < gl.shape[0] and 0 <= v[1] < gl.shape[1]:
                    nc = c + math.hypot(dj, di) * ((1 + abs(gh[v] - gh[u]) * 0.15) if gl[v] else 40)   # sea = a bridge, dear
                    if nc < dist.get(v, 1e18): dist[v] = nc; prev[v] = u; heapq.heappush(q, (nc, v))
    path = [sb]
    while path[-1] != sa: path.append(prev[path[-1]])
    pts = [(X0 + (i + 0.5) * G * C, Z0 + (j + 0.5) * G * C) for j, i in path[::-1]]
    pts[0], pts[-1] = a, b
    for _ in range(2):   # chaikin smoothing
        pts = [pts[0]] + [q for k in range(len(pts) - 1) for q in ((0.75 * pts[k][0] + 0.25 * pts[k + 1][0], 0.75 * pts[k][1] + 0.25 * pts[k + 1][1]), (0.25 * pts[k][0] + 0.75 * pts[k + 1][0], 0.25 * pts[k][1] + 0.75 * pts[k + 1][1]))] + [pts[-1]]
    return pts
ROUTES = []; trunk_km = 0
for seg in TRUNK:
    pts = []
    for a, b in zip(seg, seg[1:]): pts += route(a, b)
    ROUTES.append(pts); trunk_km += sum(math.dist(p, q) for p, q in zip(pts, pts[1:])) / 1000
json.dump({'routes': ROUTES, 'door': DOOR, 'trunk_km': trunk_km}, open('trunk.json', 'w'))
print('trunk km', round(trunk_km, 1))
for pts in ROUTES:
    pts = [P(*p) for p in pts]
    d.line(pts, fill=(40, 28, 20, 255), width=9, joint='curve'); d.line(pts, fill=(250, 210, 120, 255), width=5, joint='curve')
for k, p in CITY.items():
    x, y = P(*p); r = 16 if k == 'meadows' else 11
    d.rectangle([x - r, y - r, x + r, y + r], fill=(70, 70, 78, 255), outline=(255, 255, 255, 255), width=3)
    d.text((x + r + 5, y - 12), 'BRIGHTSTEAD (main city)' if k == 'meadows' else 'city', fill=(255, 255, 255, 255), font=F(17, True), stroke_width=3, stroke_fill=(0, 0, 0))
# places
def mark(p, txt, fill, r=10, dy=-10):
    x, y = P(*p); d.ellipse([x - r, y - r, x + r, y + r], fill=fill, outline=(0, 0, 0, 255), width=2)
    d.text((x + r + 5, y + dy), txt, fill=(255, 255, 255, 255), font=F(17, True), stroke_width=3, stroke_fill=(0, 0, 0))
x, y = P(*GLADE); gr = 520 / C * S
d.ellipse([x - gr, y - gr, x + gr, y + gr], outline=(30, 120, 40, 255), width=4, fill=(60, 170, 70, 110))
mark(GREG, "Greg + Moonwell Glade", (60, 200, 80, 255), 10, 8)
x, y = P(*LING); lr = 260 / C * S
d.ellipse([x - lr, y - lr, x + lr, y + lr], outline=(240, 90, 160, 255), width=4)
mark(LING, 'Lingston / ATC + carnival (kept)', (240, 90, 160, 255), 9)
x, y = P(*DOOR); d.ellipse([x - 10, y - 10, x + 10, y + 10], fill=(20, 20, 20, 255), outline=(255, 255, 255, 255), width=2)
d.text((x - 150, y + 14), 'the sealed door', fill=(255, 255, 255, 255), font=F(17, True), stroke_width=3, stroke_fill=(0, 0, 0))
# region labels
for i, r in enumerate(REG):
    cy, cx = nd.center_of_mass(R == i)
    off = {'meadows': (-260, -60), 'thicket': (-40, -120), 'trails': (-60, 80), 'springs': (-60, -40), 'arid': (-120, -20), 'caverns': (-60, -60)}[r[0]]
    lab_xy = (cx * S + off[0], cy * S + off[1])
    d.text(lab_xy, f"{r[1]}\n{areas[r[0]]} km2", fill=(20, 20, 20, 255), font=F(24, True), stroke_width=4, stroke_fill=(255, 255, 255), spacing=2)
# frame: title, scale bar, legend, north
d.rectangle([0, 0, W_, 56], fill=(0, 0, 0, 170))
d.text((16, 12), f"THE ATHER, v2 (M395 redirect / M396): own landmass, {json.load(open('stats.json'))['land_km2']} km2 land, 6 zone regions  -  PLAN ART",
       fill=(255, 255, 255), font=F(24, True))
bx, by = 40, H_ - 60
d.rectangle([bx - 10, by - 40, bx + 670, by + 30], fill=(0, 0, 0, 160))
for k in range(4):
    d.rectangle([bx + k * 160, by, bx + k * 160 + 160, by + 12], fill=(255, 255, 255) if k % 2 == 0 else (60, 60, 60), outline=(255, 255, 255))
d.text((bx, by - 32), '0             1 km             2 km             3 km             4 km    (N = up)', fill=(255, 255, 255), font=F(18))
lx, ly = W_ - 640, H_ - 200
d.rectangle([lx, ly, W_ - 12, H_ - 12], fill=(0, 0, 0, 170))
d.line([(lx + 14, ly + 26), (lx + 64, ly + 26)], fill=(250, 210, 120), width=6)
d.text((lx + 76, ly + 14), 'the path network trunk (main paths)', fill=(255, 255, 255), font=F(18))
d.rectangle([lx + 28, ly + 52, lx + 48, ly + 72], fill=(70, 70, 78), outline=(255, 255, 255), width=2)
d.text((lx + 76, ly + 50), 'one main city per region (Brightstead named; rest: Magii)', fill=(255, 255, 255), font=F(18))
d.rectangle([lx + 14, ly + 92, lx + 64, ly + 112], outline=(255, 255, 255, 90))
d.text((lx + 76, ly + 88), 'faint squares = v1 (Nyx) 1 km tiles, same scale', fill=(255, 255, 255), font=F(18))
d.text((lx + 14, ly + 128), 'each region: ~60% athercret city, 40% pockets\n(paving drawn only in spirit-meadows.png)', fill=(255, 255, 255), font=F(18))
img.save('ather-map-v2.png')
print('saved', img.size)
