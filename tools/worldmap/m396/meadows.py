# M396 PLAN ART: SPIRIT MEADOWS up close (docs/plans/m395-ather-map-v2.md part B). Plan art, not game data.
# Run after land.py in the same scratch dir:  python3 meadows.py  -> spirit-meadows.png + meadows-stats.json
# Paving = 64 m cells over the Meadows region, 60% paved: Brightstead's core always paved, forced pockets never paved,
# the rest filled by lowest nature score (seeded noise, smoothed so pockets come out as blobs). Same rule as the M395 plan.
import json, math, numpy as np
from scipy import ndimage as nd
from PIL import Image, ImageDraw, ImageFont

Z = np.load('land.npz'); land, R, H = Z['land'], Z['R'], Z['H']; X0, Z0, C = float(Z['X0']), float(Z['Z0']), float(Z['C'])
CITY = json.load(open('cities.json')); TR = json.load(open('trunk.json'))
BS = tuple(CITY['meadows'])                               # BRIGHTSTEAD (Alex 12-03 13:2x)
GREG, GLADE, LING = (-300, 300), (-75, 109), (-1700, -1260)
mead = R == 0
# crop to the Meadows + 300 m
jj, ii = np.where(mead); pad = 12
j0, j1, i0, i1 = jj.min() - pad, jj.max() + pad, ii.min() - pad, ii.max() + pad
cx0, cz0 = X0 + i0 * C, Z0 + j0 * C
# 64 m paving cells (snap the grid to world multiples of 64)
G = 64.0
gx0, gz0 = math.floor(cx0 / G) * G, math.floor(cz0 / G) * G
gnx, gnz = int((X0 + i1 * C - gx0) / G) + 1, int((Z0 + j1 * C - gz0) / G) + 1
cxw = gx0 + (np.arange(gnx) + 0.5) * G; czw = gz0 + (np.arange(gnz) + 0.5) * G
CX, CZ = np.meshgrid(cxw, czw)
def sample(a, x, z):
    i = np.clip(((x - X0) / C).astype(int), 0, a.shape[1] - 1); j = np.clip(((z - Z0) / C).astype(int), 0, a.shape[0] - 1)
    return a[j, i]
cm = sample(mead & land, CX, CZ)
rng = np.random.default_rng(3960)
# pockets: designed (name = working label, kind, centre, radius m)
POCK = [
  ('Moonwell Glade (front door)', 'glade', GLADE, 520),
  ('Lingston / ATC + carnival (kept)', 'kept', LING, 260),
  ('west meadow (Goldwood + Violet)', 'big', (-950, -350), 380),
  ('north bowl', 'mid', (-650, -1750), 300),
  ('south slopes', 'mid', (-1250, 950), 340),
  ('east copse (Goldwood + Violet)', 'mid', (900, -150), 240),
]
# snap every designed pocket so it sits on Meadows land (centre >= 0.6 r from the region's edge); asserts the anchors kept theirs
inside = nd.distance_transform_edt(mead & land) * C
for k, (name, kind, (px, pz), r) in enumerate(POCK):
    if kind in ('glade', 'kept'): continue
    if sample(inside, np.array([px]), np.array([pz]))[0] >= 0.6 * r: continue
    cand = np.argwhere(inside >= 0.6 * r); dd = np.hypot(X0 + cand[:, 1] * C - px, Z0 + cand[:, 0] * C - pz)
    j_, i_ = cand[np.argmin(dd)]; POCK[k] = (name, kind, (float(X0 + i_ * C), float(Z0 + j_ * C)), r); print('snapped', name, POCK[k][2])
forced = np.zeros_like(cm)
for _, _, (px, pz), r in POCK: forced |= np.hypot(CX - px, CZ - pz) < r
core = np.hypot(CX - BS[0], CZ - BS[1]) < 650
score = nd.gaussian_filter(rng.random(cm.shape), 1.6) * 3 + sample(H, CX, CZ) * 0.01     # high = nature
score = np.where(core, -9, np.where(forced, 9, score))
n_land = int(cm.sum()); want = round(0.60 * n_land)
order = np.argsort(np.where(cm, score, 99), axis=None)
paved = np.zeros(cm.size, bool); paved[order[:want]] = True; paved = paved.reshape(cm.shape) & cm
# free-Moglin settlements: at the heart of the three big/mid pockets that are not kept/glade, plus none in the city
SETT = [(f'free-Moglin settlement {n + 1}', (q[2][0] - 50, q[2][1] + 100)) for n, q in enumerate(x for x in POCK if x[1] in ('big', 'mid') and 'copse' not in x[0])]
for _, (sx_, sz_) in SETT: assert sample(mead & land, np.array([sx_]), np.array([sz_]))[0], 'settlement off Meadows land'
json.dump({'pockets': POCK, 'settlements': SETT}, open('meadows-places.json', 'w'))
# nodes: clusters at trail ends; Raw everywhere, Violet only in the deeper pockets (canon gaps :162 Meadows = Raw + Violet)
NODES = []
for name, kind, (px, pz), r in POCK:
    if kind in ('glade',): continue
    nr = {'kept': 0, 'big': 9, 'mid': 6}[kind]; nv = {'kept': 0, 'big': 4, 'mid': 2 if 'Violet' in name else 0}[kind]
    for k in range(nr + nv):
        a = rng.random() * 6.283; d = r * (0.25 + 0.5 * rng.random())
        NODES.append(('violet' if k < nv else 'raw', px + d * math.cos(a), pz + d * math.sin(a)))
TREES = []
for name, kind, (px, pz), r in POCK:
    nt = {'glade': 10, 'kept': 0, 'big': 26, 'mid': 12}[kind]
    for k in range(nt):
        a = rng.random() * 6.283; d = r * math.sqrt(rng.random()) * 0.9
        TREES.append((px + d * math.cos(a), pz + d * math.sin(a)))
st = {'meadows_land_cells_64m': n_land, 'paved_cells': int(paved.sum()), 'paved_pct': round(100 * paved.sum() / n_land, 1),
      'paved_km2': round(float(paved.sum()) * G * G / 1e6, 2), 'pockets_km2': round(float((cm & ~paved).sum()) * G * G / 1e6, 2),
      'nodes_raw': sum(1 for n in NODES if n[0] == 'raw'), 'nodes_violet': sum(1 for n in NODES if n[0] == 'violet'), 'goldwood': len(TREES),
      'brightstead_to_greg_m': round(math.dist(BS, GREG)), 'brightstead_to_lingston_m': round(math.dist(BS, LING))}
json.dump(st, open('meadows-stats.json', 'w'), indent=1); print(st)

# ---------------- draw (1 px = 2.5 m) ----------------
PX = 2.5
Wd, Hd = int((X0 + i1 * C - cx0) / PX), int((Z0 + j1 * C - cz0) / PX)
P = lambda x, z: ((x - cx0) / PX, (z - cz0) / PX)
crop = lambda a: a[j0:j1, i0:i1]
col = np.zeros(crop(land).shape + (3,)); col[:] = (38, 62, 92)
pal = {0: (170, 204, 110), 1: (78, 92, 140), 2: (92, 150, 88), 3: (96, 178, 196), 4: (214, 176, 112), 5: (150, 132, 140)}
for k, c in pal.items(): col[crop(R) == k] = c
other = crop(land) & (crop(R) != 0); col[other] = col[other] * 0.55 + 40
sh = crop(np.clip(1 + 0.03 * nd.sobel(H, 1) - 0.03 * nd.sobel(H, 0), 0.8, 1.2))
col = np.where(crop(land)[..., None], col * sh[..., None], col)
img = Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)).resize((Wd, Hd), Image.BILINEAR)
d = ImageDraw.Draw(img, 'RGBA')
F = lambda s, b=False: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf' % ('-Bold' if b else ''), s)
T = lambda xy, t, s=18, c=(255, 255, 255), b=True: d.text(xy, t, fill=c, font=F(s, b), stroke_width=3, stroke_fill=(0, 0, 0))
# athercret blocks: each paved 64 m cell = 2x2 blocks with 8 m street gaps; the core's blocks taller (darker)
ang = math.radians(-8)
for j in range(gnz):
    for i in range(gnx):
        if not paved[j, i]: continue
        x, z = gx0 + i * G, gz0 + j * G; a, b = P(x, z); e = G / PX
        d.rectangle([a, b, a + e, b + e], fill=(150, 150, 156, 255))                      # street surface
        inner = core[j, i]
        for (u, v) in ((0, 0), (0.5, 0), (0, 0.5), (0.5, 0.5)):
            g = 4 / PX
            d.rectangle([a + u * e + g, b + v * e + g, a + (u + 0.5) * e - g, b + (v + 0.5) * e - g],
                        fill=(96, 98, 108, 255) if inner else (124, 126, 134, 255))
# main paths (the trunk), athercret road over paved cells, earth path in pockets
for pts in TR['routes']:
    for p, q in zip(pts, pts[1:]):
        mx, mz = (p[0] + q[0]) / 2, (p[1] + q[1]) / 2
        gi, gj = int((mx - gx0) / G), int((mz - gz0) / G)
        on = 0 <= gi < gnx and 0 <= gj < gnz and paved[gj, gi]
        d.line([P(*p), P(*q)], fill=(40, 40, 46, 255) if on else (90, 60, 30, 255), width=14 if on else 10)
        d.line([P(*p), P(*q)], fill=(214, 214, 220, 255) if on else (230, 190, 120, 255), width=8 if on else 5)
# pockets: outline + label
for name, kind, (px, pz), r in POCK:
    x, y = P(px, pz); rr = r / PX
    colr = {'glade': (60, 200, 80, 255), 'kept': (240, 90, 160, 255)}.get(kind, (40, 120, 50, 200))
    d.ellipse([x - rr, y - rr, x + rr, y + rr], outline=colr, width=3)
# trails into pockets: from the nearest paved cell to the pocket's heart (dashed)
pc = np.argwhere(paved); pw = np.stack([gx0 + (pc[:, 1] + 0.5) * G, gz0 + (pc[:, 0] + 0.5) * G], 1)
for name, kind, (px, pz), r in POCK:
    if kind == 'kept': continue
    k = np.argmin(np.hypot(pw[:, 0] - px, pw[:, 1] - pz)); sx, sz = pw[k]
    n = int(math.dist((sx, sz), (px, pz)) / 18)
    for t in range(n):
        if t % 2: continue
        a = (sx + (px - sx) * t / n, sz + (pz - sz) * t / n); b = (sx + (px - sx) * (t + 1) / n, sz + (pz - sz) * (t + 1) / n)
        d.line([P(*a), P(*b)], fill=(120, 80, 30, 255), width=5)
for x, z in TREES:
    a, b = P(x, z); d.ellipse([a - 6, b - 6, a + 6, b + 6], fill=(232, 186, 40, 255), outline=(90, 60, 0, 255), width=2)
for kind, x, z in NODES:
    a, b = P(x, z); c = (186, 110, 255, 255) if kind == 'violet' else (240, 240, 240, 255)
    d.polygon([(a, b - 8), (a + 7, b), (a, b + 8), (a - 7, b)], fill=c, outline=(0, 0, 0, 255))
for name, (sx, sz) in SETT:
    a, b = P(sx, sz)
    for dx, dy in ((-14, -6), (6, -12), (2, 8)):
        d.polygon([(a + dx - 8, b + dy + 6), (a + dx, b + dy - 8), (a + dx + 8, b + dy + 6)], fill=(205, 140, 90, 255), outline=(0, 0, 0, 255))
    T((a + 22, b - 12), name, 16)
# Brightstead districts (working labels, functional)
DIST = [('PLAZA + the tower (landmark)', BS, (-40, 30)), ('Gate Ward', (BS[0] - 330, BS[1] + 470), (0, 0)),
        ('Terraces', (BS[0] + 420, BS[1] - 200), (0, 0)), ('the Works (cloud intake)', (BS[0] - 50, BS[1] - 520), (0, 0)),
        ('Market Rows', (BS[0] - 560, BS[1] - 60), (0, 0)), ('lost ground (plaza)', (BS[0] + 380, BS[1] + 330), (0, 0))]
x, y = P(*BS); rr = 650 / PX
d.ellipse([x - rr, y - rr, x + rr, y + rr], outline=(255, 255, 255, 200), width=3)
d.polygon([(x, y - 26), (x + 8, y - 8), (x + 26, y - 8), (x + 12, y + 4), (x + 18, y + 24), (x, y + 12), (x - 18, y + 24), (x - 12, y + 4), (x - 26, y - 8), (x - 8, y - 8)], fill=(255, 220, 60, 255), outline=(0, 0, 0, 255))
T((x - 150, y - 70), 'BRIGHTSTEAD', 30)
for name, p, o in DIST:
    a, b = P(*p); T((a - 60 + o[0], b + o[1]), name, 17, (255, 240, 200))
# Hollows in the streets (the cities hold Hollows, glossary :212)
for k in range(7):
    a_ = rng.random() * 6.283; r_ = 200 + 350 * rng.random(); hx, hz = BS[0] + r_ * math.cos(a_), BS[1] + r_ * math.sin(a_)
    a, b = P(hx, hz); d.line([a - 7, b - 7, a + 7, b + 7], fill=(230, 40, 40), width=4); d.line([a - 7, b + 7, a + 7, b - 7], fill=(230, 40, 40), width=4)
# places
for p, t in ((GREG, "Greg's stone"), (LING, 'Lingston / ATC + carnival')):
    a, b = P(*p); d.ellipse([a - 10, b - 10, a + 10, b + 10], fill=(60, 200, 80, 255) if p == GREG else (240, 90, 160, 255), outline=(0, 0, 0, 255), width=2)
    T((a + 14, b - 10), t, 18)
a, b = P(*GLADE); T((a - 150, b + 150), 'MOONWELL GLADE (green front door)', 18, (200, 255, 200))
# paths out (where each trunk path leaves the Meadows)
OUT = {'thicket': 'to Twilight Thicket city', 'arid': 'to Arid Fields city', 'springs': 'to Mana Springs city', 'trails': 'to Wooded Trails city'}
for k, lab in OUT.items():
    cxk, czk = CITY[k]; best = None
    for pts in TR['routes']:
        for p in pts:
            if math.dist(p, (cxk, czk)) < 1: pass
    # place the arrow on the Meadows edge toward that city
    v = np.array([cxk - BS[0], czk - BS[1]]); v /= np.linalg.norm(v)
    for s_ in range(0, 6000, 25):
        px_, pz_ = BS[0] + v[0] * s_, BS[1] + v[1] * s_
        if not sample(mead, np.array([px_]), np.array([pz_]))[0]: break
    a, b = P(px_, pz_); a = min(max(a, 20), Wd - 260); b = min(max(b, 40), Hd - 40)
    T((a, b), '> ' + lab, 18, (255, 225, 150))
# first 10 minutes
TEN = [(GREG, '1'), ((-120, -150), '2'), ((BS[0] - 160, BS[1] + 560), '3'), ((BS[0] - 100, BS[1] + 250), '4'), (BS, '5'), ((900, -150), '6')]
for (p, n) in TEN:
    a, b = P(*p); a += 28; b -= 28
    d.ellipse([a - 15, b - 15, a + 15, b + 15], fill=(255, 255, 255, 255), outline=(200, 30, 30, 255), width=4)
    d.text((a - 6, b - 12), n, fill=(200, 30, 30), font=F(20, True))
# header + legend
d.rectangle([0, 0, Wd, 56], fill=(0, 0, 0, 180))
d.text((16, 12), f"SPIRIT MEADOWS up close (M396): {st['paved_pct']}% athercret ({st['paved_km2']} km2 of Brightstead), {st['pockets_km2']} km2 pockets  -  PLAN ART",
       fill=(255, 255, 255), font=F(22, True))
lx, ly = Wd - 576, Hd - 330
d.rectangle([lx, ly, lx + 560, Hd - 12], fill=(0, 0, 0, 185))
items = [((214, 214, 220), 'main path (athercret road where paved)'), ((230, 190, 120), 'main path in a pocket'), ((120, 80, 30), 'trail into a pocket (dashed)'),
         ((124, 126, 134), 'athercret blocks, 64 m cells (core darker)'), ((232, 186, 40), 'Goldwood'), ((240, 240, 240), 'Raw crystal node'),
         ((186, 110, 255), 'Violet crystal node'), ((205, 140, 90), 'free-Moglin settlement (name from the pool)'), ((230, 40, 40), 'Hollows in the streets'),
         ((255, 255, 255), 'first 10 minutes, steps 1-6 (plan B5)')]
for k, (c, t) in enumerate(items):
    yy = ly + 14 + k * 31; d.rectangle([lx + 14, yy + 2, lx + 44, yy + 20], fill=c + (255,), outline=(0, 0, 0)); d.text((lx + 56, yy), t, fill=(255, 255, 255), font=F(17))
bx, by = 26, 100
d.rectangle([bx - 10, by - 34, bx + 220, by + 24], fill=(0, 0, 0, 170))
d.rectangle([bx, by, bx + 200, by + 10], fill=(255, 255, 255)); d.text((bx, by - 28), '500 m   (N = up)', fill=(255, 255, 255), font=F(17))
img.save('spirit-meadows.png'); print('saved', img.size)
