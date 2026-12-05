"""M429 s1 contact sheet: full strip (stretch edges marked in the margin), 8 per-stretch crops at 2x, the node set,
and a MOCK of the desktop road (Roadmap.tsx geometry: col 760 css, rows 62 + r*184.6, lanes 0.32/0.5 | 0.5/0.68,
single 0.4|0.6, finish at y = 62 + 8*184.6 - 16) with the nodes and the trail drawn over the picture.
  python3 sheet.py STRIP_2X NODES_DIR OUTDIR"""
import sys, os, math
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(__file__))
from road_gen import ROW0, GAP, CSS_H
strip, nd, out = sys.argv[1:4]; os.makedirs(out, exist_ok=True)
im = Image.open(strip).convert("RGB"); W2, H2 = im.size  # 1520 x 3314 = 2x css
ZONE_LEVELS = [[0, 1], [2, 3], [4, 5], [6], [7, 8], [9, 10], [11, 12], [13]]
NAMES = ["Still Waters", "Clear Skies", "First Bloom", "Snap the Collar", "Ather Rising / The Deep", "Deep Roots / Heart's Match", "Wild Mana / The Warren", "Stormfront"]
edges = [0] + [(ROW0 + GAP * (r - 0.5)) * 2 for r in range(1, 8)] + [H2]
try: F = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 22); FS = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 16)
except Exception: F = FS = ImageFont.load_default()
# per-stretch crops at full 2x
for i in range(8):
    im.crop((0, round(edges[i]), W2, round(edges[i + 1]))).save(f"{out}/stretch-{i+1}.jpg", quality=90)
# mock road at 2x
mock = im.copy().convert("RGBA"); d = ImageDraw.Draw(mock)
nodes = []
for r, lv in enumerate(ZONE_LEVELS):
    side = r % 2; y = (ROW0 + GAP * r) * 2
    lanes = ([0.6] if side else [0.4]) if len(lv) == 1 else ([0.5, 0.68] if side else [0.32, 0.5])
    for j, li in enumerate(lv): nodes.append((li, lanes[j] * W2, y))
nodes.sort(); fin = (W2 * 0.5, (ROW0 + GAP * 8 - 16) * 2)
cur = 7; stars = {0: 3, 1: 3, 2: 2, 3: 3, 4: 1, 5: 2, 6: 3}
def bez(p, q, n=40):
    my = (p[1] + q[1]) / 2
    return [((1-t)**3*p[0] + 3*(1-t)**2*t*p[0] + 3*(1-t)*t*t*q[0] + t**3*q[0], (1-t)**3*p[1] + 3*(1-t)**2*t*my + 3*(1-t)*t*t*my + t**3*q[1]) for t in [k/n for k in range(n+1)]]
pts = [(x, y) for _, x, y in nodes] + [fin]
for k in range(1, len(pts)):
    seg = bez(pts[k-1], pts[k]); trav = k <= cur
    if trav: d.line(seg, fill=(255, 216, 132, 230), width=12, joint="curve")
    else:
        for a in seg[::3]: d.ellipse((a[0]-4, a[1]-4, a[0]+4, a[1]+4), fill=(230, 220, 255, 150))
for li, x, y in nodes:
    key = "here" if li == cur else "locked" if li > cur else f"cleared-{stars.get(li, 0)}"
    t = Image.open(f"{nd}/node-{key}.png"); mock.alpha_composite(t, (round(x - 110), round(y - 110 + 28)))
    d = ImageDraw.Draw(mock); lab = str(li + 1)
    d.text((x, y), lab, font=F, fill=(70, 46, 12) if li <= cur else (180, 172, 210), anchor="mm")
mock = mock.convert("RGB"); mock.save(f"{out}/mock-road-2x.jpg", quality=88)
# contact sheet: [full strip | mock] at 1x css, then 8 crops at 0.5, then nodes row
full = im.resize((760, round(H2 / 2))); mk = mock.resize((760, round(H2 / 2)))
M = 260; sheet = Image.new("RGB", (M + 760 + 40 + 760 + 40, full.height + 120), (18, 14, 26)); sd = ImageDraw.Draw(sheet)
sd.text((20, 30), "M429 s1 · Mana'nana Story Road · 'a small spirit's first day with mana' (athernyx dbc5b5a)", font=F, fill=(240, 230, 210))
sd.text((M, 70), "the picture (760 x 1657 css)", font=FS, fill=(200, 190, 220)); sd.text((M + 800, 70), "mock: desktop road over it (level 8 current)", font=FS, fill=(200, 190, 220))
sheet.paste(full, (M, 100)); sheet.paste(mk, (M + 800, 100))
for i in range(8):
    y0 = 100 + edges[i] / 2; y1 = 100 + edges[i + 1] / 2
    sd.line((M - 14, y0, M - 4, y0), fill=(255, 216, 132), width=2); sd.line((M - 9, y0, M - 9, y1), fill=(120, 110, 150), width=1)
    sd.text((M - 20, (y0 + y1) / 2), f"{i+1}. {NAMES[i]}", font=FS, fill=(240, 230, 210), anchor="rm")
    sd.text((M - 20, (y0 + y1) / 2 + 20), "lv " + "-".join(str(l + 1) for l in (ZONE_LEVELS[i][0], ZONE_LEVELS[i][-1])) if len(ZONE_LEVELS[i]) > 1 else f"lv {ZONE_LEVELS[i][0]+1}", font=FS, fill=(160, 150, 190), anchor="rm")
sheet.save(f"{out}/contact-sheet.jpg", quality=88)
# crops sheet: 8 stretches stacked at 1x with labels
cs = Image.new("RGB", (760 + 300, sum(round((edges[i+1]-edges[i]) / 2) + 16 for i in range(8)) + 20), (18, 14, 26)); cd = ImageDraw.Draw(cs); y = 10
for i in range(8):
    c = Image.open(f"{out}/stretch-{i+1}.jpg"); c = c.resize((760, round(c.height / 2))); cs.paste(c, (290, y))
    cd.text((10, y + 10), f"{i+1}. {NAMES[i]}", font=FS, fill=(240, 230, 210)); y += c.height + 16
cs.save(f"{out}/stretches-sheet.jpg", quality=88)
nodes_row = Image.new("RGBA", (220 * 6, 220), (46, 62, 48, 255))
for i, k in enumerate(["locked", "here", "cleared-0", "cleared-1", "cleared-2", "cleared-3"]): nodes_row.alpha_composite(Image.open(f"{nd}/node-{k}.png"), (220 * i, 0))
nodes_row.convert("RGB").save(f"{out}/nodes.jpg", quality=92)
print("ok", out)
