"""BETA M384: the carnival-in-Lingston LAYOUT PLAN, top-down on the real ground (ground.json from ground.py), in the ATC
frame (+z = the Green's front, toward spawn; drawn DOWN the page so the keeper walks in from the bottom).
  python3 tools/art/m384/plan.py <work_dir> <out.png>
Everything placed here is a proposal in ATC-local metres (design.md lists the same numbers for the build slice)."""
import json, math, sys
from PIL import Image, ImageDraw, ImageFont
W = sys.argv[1]; g = json.load(open(f'{W}/ground.json')); R, G = g['R'], g['G']
PX = 2.4; SZ = int(2 * R * PX)
F = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'; FB = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
f12, f14, f16 = ImageFont.truetype(F, 12), ImageFont.truetype(FB, 14), ImageFont.truetype(FB, 16)
P = lambda x, z: ((x + R) * PX, (z + R) * PX)          # +z (front, toward spawn) = down the page
im = Image.new('RGB', (SZ, SZ)); d = ImageDraw.Draw(im)
COL = {0: (92, 112, 178), 1: (150, 160, 120), 2: (156, 184, 106), 255: (60, 60, 60)}
for j, row in enumerate(g['grid']):
    for i, (h, b) in enumerate(row):
        x, z = -R + i * G, -R + j * G; inside = abs(x) <= 150 and abs(z) <= 150
        c = COL.get(b, (120, 140, 90)); k = 1.0 if inside or b == 0 else .86
        if b != 0: k *= 1 + max(-.12, min(.12, (h - 5) / 60))
        x0, y0 = P(x - G / 2, z - G / 2); d.rectangle((x0, y0, x0 + G * PX, y0 + G * PX), fill=tuple(int(v * k) for v in c))
for p in g['paths']: d.line([P(a, b) for a, b in p], fill=(181, 154, 114), width=int(3.2 * PX))
GOLD, LAMP, INK = (217, 176, 74), (255, 224, 138), (36, 28, 22)
d.rectangle((*P(-150, -150), *P(150, 150)), outline=GOLD, width=3)
for t in range(10):
    v = -150 + t * 30
    for (x, z) in ((v, -150), (150, v), (-v, 150), (-150, -v)): px, py = P(x, z); d.ellipse((px - 3, py - 3, px + 3, py + 3), fill=LAMP, outline=INK)
def disc(x, z, r, fill, outline=INK, w=2): a, b = P(x - r, z - r), P(x + r, z + r); d.ellipse((*a, *b), fill=fill, outline=outline, width=w)
def rect(x, z, hw, hd, fill, outline=INK): a, b = P(x - hw, z - hd), P(x + hw, z + hd); d.rectangle((*a, *b), fill=fill, outline=outline, width=2)
def label(x, z, s, f=f12, col=INK): px, py = P(x, z); d.text((px, py), s, font=f, fill=col, anchor='mm', align='center', stroke_width=2, stroke_fill=INK if sum(col) > 600 else (250, 246, 236))
# ── what M383 put there (fixed)
disc(0, 0, 11, (110, 160, 80), GOLD, 3); label(0, 0, 'GREEN', f14)
rect(0, -35, 9, 5, (185, 173, 151)); label(0, -35, 'hall + counter', f12)
rect(12, -40, 1.7, 1.7, (143, 132, 111)); label(22, -46, 'clock', f12)
for (x, z) in ((-16, -26), (16, -26), (-11, -46)): rect(x, z, 6.7, 4.2, (216, 199, 166))
# ── PROPOSAL: the carnival ring road (a 4 m loop path off the Green's front) and the midway
CAR = (205, 85, 61); CL = dict(clash=(63, 110, 156), dash=(201, 129, 40), smash=(140, 70, 140))
ring = [(42 * math.cos(a / 48 * math.tau), 60 + 36 * math.sin(a / 48 * math.tau)) for a in range(49)]
d.line([P(*q) for q in ring], fill=(214, 190, 150), width=int(4 * PX))
d.line([P(0, 11), P(0, 24)], fill=(214, 190, 150), width=int(4 * PX))
# the gate: a lantern arch where the midway leaves the Green
rect(0, 21, 5, .8, GOLD); label(0, 14.5, 'carnival gate', f12)
# midway stalls along the ring's inner path (troupe stalls)
for k in range(10):
    a = (k + .5) / 10 * math.tau
    if abs(math.sin(a) + 1) < .35: continue
    x, z = 32 * math.cos(a), 60 + 27 * math.sin(a); rect(x, z, 3, 2, (232, 214, 168))
label(0, 36, 'MIDWAY', f14)
# contest grounds on the ring
disc(-80, 62, 20, CL['clash'] + (0,)); label(-80, 62, 'CLASH\nbig top\n(bracket ring)', f14, (250, 246, 236))
rect(82, 62, 16, 30, CL['dash']); label(82, 62, 'DASH\ncourse\n5 lanes', f14, (250, 246, 236))
for lane in range(5): d.line([P(70 + lane * 6, 34), P(70 + lane * 6, 90)], fill=(250, 230, 190), width=1)
disc(0, 60, 9, CL['smash']); label(0, 60, 'SMASH\nbell', f14, (250, 246, 236))
# rides
RIDE = (60, 140, 140)
disc(-28, 112, 10, RIDE); label(-28, 112, '1 wheel', f12, (250, 246, 236))
disc(28, 110, 8, RIDE); label(28, 110, '2 spinner', f12, (250, 246, 236))
label(0, 136, 'keeper camp (benches, the season board)', f12)
rect(-110, -40, 20, 6, RIDE); label(-110, -40, '3 glide line (over the stream)', f12, (250, 246, 236))
d.line([P(-130, -40), P(-125, 10)], fill=RIDE, width=3)
# the old season-1 tent (history)
for t in g['tents']:
    px, py = P(t['lx'], t['lz']); d.line((px - 8, py - 8, px + 8, py + 8), fill=(200, 0, 0), width=3); d.line((px - 8, py + 8, px + 8, py - 8), fill=(200, 0, 0), width=3)
label(-24, -16, 's1 tent (retires)', f12, (170, 0, 0))
label(0, -150 + 9, 'gold kerb + 40 always-lit lanterns (the 300 m kept square)', f12)
label(0, 175, 'to spawn (2.1 km) / front of the Green', f12)
# scale + key
d.line([P(-180, -180), P(-130, -180)], fill=INK, width=3); label(-155, -172, '50 m', f12)
c0 = int((R - 190) * PX); im = im.crop((c0, c0, SZ - c0, SZ - c0)); im.save(sys.argv[2]); print(sys.argv[2], im.size)
