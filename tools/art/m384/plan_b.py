"""BETA M384 re-plan B (Alex 12-03): the Fair as PLOTS joined to a CENTRE hub. The hub holds the three default tents
(CLASH / DASH / SMASH); spoke paths run out to plots; 3 RESERVED plots take the weekly special events (one dressed for an
example week, two fenced 'coming'). Top-down on the real ground (ground.json from ground.py), ATC frame, +z (the Green's
front, toward spawn) drawn DOWN the page.   python3 tools/art/m384/plan_b.py <work_dir> <out.png>
All numbers are ATC-local metres and match design.md §B1 (the build slice reads that table)."""
import json, math, sys
from PIL import Image, ImageDraw, ImageFont
W = sys.argv[1]; g = json.load(open(f'{W}/ground.json')); R, G = g['R'], g['G']
PX = 2.4; SZ = int(2 * R * PX)
F = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'; FB = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
f12, f14, f16 = ImageFont.truetype(F, 12), ImageFont.truetype(FB, 14), ImageFont.truetype(FB, 16)
P = lambda x, z: ((x + R) * PX, (z + R) * PX)
im = Image.new('RGB', (SZ, SZ)); d = ImageDraw.Draw(im)
COL = {0: (92, 112, 178), 1: (150, 160, 120), 2: (156, 184, 106), 255: (60, 60, 60)}
for j, row in enumerate(g['grid']):
    for i, (h, b) in enumerate(row):
        x, z = -R + i * G, -R + j * G; inside = abs(x) <= 150 and abs(z) <= 150
        c = COL.get(b, (120, 140, 90)); k = 1.0 if inside or b == 0 else .86
        if b != 0: k *= 1 + max(-.12, min(.12, (h - 5) / 60))
        x0, y0 = P(x - G / 2, z - G / 2); d.rectangle((x0, y0, x0 + G * PX, y0 + G * PX), fill=tuple(int(v * k) for v in c))
for p in g['paths']: d.line([P(a, b) for a, b in p], fill=(181, 154, 114), width=int(3.2 * PX))
GOLD, LAMP, INK, WHITE, PATHC = (217, 176, 74), (255, 224, 138), (36, 28, 22), (250, 246, 236), (214, 190, 150)
d.rectangle((*P(-150, -150), *P(150, 150)), outline=GOLD, width=3)
for t in range(10):
    v = -150 + t * 30
    for (x, z) in ((v, -150), (150, v), (-v, 150), (-150, -v)): px, py = P(x, z); d.ellipse((px - 3, py - 3, px + 3, py + 3), fill=LAMP, outline=INK)
def disc(x, z, r, fill, outline=INK, w=2): a, b = P(x - r, z - r), P(x + r, z + r); d.ellipse((*a, *b), fill=fill, outline=outline, width=w)
def rect(x, z, hw, hd, fill, outline=INK, w=2): a, b = P(x - hw, z - hd), P(x + hw, z + hd); d.rectangle((*a, *b), fill=fill, outline=outline, width=w)
def label(x, z, s, f=f12, col=INK): px, py = P(x, z); d.text((px, py), s, font=f, fill=col, anchor='mm', align='center', stroke_width=2, stroke_fill=INK if sum(col) > 600 else WHITE)
def dashed(x, z, hw, hd, col, n=10):   # a fenced 'coming' plot: dashed picket line
    pts = [(x - hw, z - hd), (x + hw, z - hd), (x + hw, z + hd), (x - hw, z + hd), (x - hw, z - hd)]
    for a, b in zip(pts, pts[1:]):
        for k in range(n):
            if k % 2: continue
            t0, t1 = k / n, (k + 1) / n
            d.line([P(a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0), P(a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1)], fill=col, width=4)
# ── fixed (M383): the Green, hall + counter, clock, kit houses = trade stays BEHIND the Green
disc(0, 0, 11, (110, 160, 80), GOLD, 3); label(0, 0, 'GREEN', f14)
rect(0, -35, 9, 5, (185, 173, 151)); label(0, -35, 'hall + counter', f12)
rect(12, -40, 1.7, 1.7, (143, 132, 111)); label(24, -46, 'clock', f12)
for (x, z) in ((-16, -26), (16, -26), (-11, -46)): rect(x, z, 6.7, 4.2, (216, 199, 166))
label(0, -70, 'TRADE (behind the Green, unchanged)', f14)
# ── the plan: hub + plots (same numbers as design.md §B1)
HUB = (0, 84); HR = 34
CL = dict(clash=(63, 110, 156), dash=(201, 129, 40), smash=(140, 70, 140), ev=(190, 150, 40), ride=(60, 140, 140), camp=(120, 100, 70))
PLOTS = [  # (key, x, z, half, kind, label)
    ('gate', 0, 36, 10, 'gate', 'GATE\n(off the Green)'),
    ('ride1', -72, 50, 16, 'ride', 'ride plot 1\n(wheel, OPTIONAL\nMagii ruling)'),
    ('ride2', 72, 50, 16, 'ride', 'ride plot 2\n(spinner, OPTIONAL\nMagii ruling)'),
    ('ev1', -110, 92, 24, 'ev_live', 'EVENT PLOT 1\nthis week:\nexample = a\ntougher Dash'),
    ('ev2', 110, 92, 24, 'ev_soon', 'EVENT PLOT 2\nfenced\n"coming"'),
    ('ev3', 72, 128, 18, 'ev_soon', 'EVENT PLOT 3\nfenced\n"coming"'),
    ('stalls', -72, 128, 18, 'stalls', 'troupe stalls\n(food, prizes,\nfair wares)'),
    ('camp', 0, 138, 10, 'camp', 'keeper camp\n+ boards'),
]
for k, x, z, h, kind, _ in PLOTS:   # spoke paths, drawn first so plots sit on top
    a = math.atan2(z - HUB[1], x - HUB[0]); sx, sz = HUB[0] + HR * math.cos(a), HUB[1] + HR * math.sin(a)
    d.line([P(sx, sz), P(x, z)], fill=PATHC, width=int(4 * PX))
d.line([P(0, 11), P(0, 36)], fill=PATHC, width=int(4 * PX))
disc(*HUB, HR, PATHC, GOLD, 4); label(HUB[0], HUB[1] - 2, 'centre', f12)
for i, (nm, col) in enumerate((('CLASH', CL['clash']), ('DASH', CL['dash']), ('SMASH', CL['smash']))):
    a = [math.radians(210), math.radians(330), math.radians(90)][i]
    tx, tz = HUB[0] + 20 * math.cos(a), HUB[1] + 20 * math.sin(a); disc(tx, tz, 10, col); label(tx, tz, f'{nm}\ntent', f12, WHITE)
for k, x, z, h, kind, lab in PLOTS:
    if kind == 'gate': rect(x, z, 6, 1, GOLD); label(x + 22, z - 4, 'carnival gate', f12); continue
    if kind == 'ev_soon':
        rect(x, z, h, h, (196, 210, 160), None); dashed(x, z, h, h, (120, 90, 50)); label(x, z, lab, f12)
        continue
    fill = dict(ride=CL['ride'], ev_live=CL['ev'], stalls=(232, 214, 168), camp=(220, 200, 160))[kind]
    rect(x, z, h, h, fill, GOLD, 3); label(x, z, lab, f12, WHITE if kind in ('ride', 'ev_live') else INK)
label(-110, 62, 'this week', f12, (150, 30, 30))
for t in g['tents']:   # the old season-1 tent (history; retires)
    px, py = P(t['lx'], t['lz']); d.line((px - 8, py - 8, px + 8, py + 8), fill=(200, 0, 0), width=3); d.line((px - 8, py + 8, px + 8, py - 8), fill=(200, 0, 0), width=3)
label(-24, -16, 's1 tent (retires)', f12, (170, 0, 0))
label(0, -141, 'gold kerb + 40 always-lit lanterns (the 300 m kept square)', f12)
label(0, 172, 'to spawn (2.1 km) / front of the Green', f12)
d.line([P(-180, -180), P(-130, -180)], fill=INK, width=3); label(-155, -172, '50 m', f12)
c0 = int((R - 190) * PX); im = im.crop((c0, c0, SZ - c0, SZ - c0)); im.save(sys.argv[2]); print(sys.argv[2], im.size)
