"""BETA M383: one look sheet. Top: the REAL Wilds map (each tile's plate from ather/plate.ts atherPlatePixels, dumped by
plates.mts at 10 m/px) with the baked trails + settlements (network-s1.json) and the candidate spots. Bottom: the four
blockouts (concept.py) as game camera + top-down.
  python3 tools/art/m383/sheet.py <plates_dir> <renders_dir> <out.jpg>"""
import json, sys, math, os
from PIL import Image, ImageDraw, ImageFont
PL, RD, OUT = sys.argv[1:4]
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..')
B = f'{ROOT}/public/open/wilds'; T = json.load(open(f'{B}/tiles.json')); N = json.load(open(f'{B}/network-s1.json'))
F = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'; FB = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
f14, f18, f24 = ImageFont.truetype(F, 14), ImageFont.truetype(FB, 18), ImageFont.truetype(FB, 24)
MPP, TX0, TY0, TX1, TY1 = 10, -8, -5, 3, 3
mw, mh = (TX1 - TX0 + 1) * 100, (TY1 - TY0 + 1) * 100
M = Image.new('RGB', (mw, mh), (92, 112, 178))   # the Atlas Ather water, as AreaView fills it
for t in T['tiles']:
    meta = json.load(open(f"{PL}/{t['tx']}_{t['ty']}.json"))
    im = Image.frombytes('RGBA', (meta['w'], meta['h']), open(f"{PL}/{t['tx']}_{t['ty']}.rgba", 'rb').read()).convert('RGB')
    M.paste(im.resize((100, 100)), ((t['tx'] - TX0) * 100, (t['ty'] - TY0) * 100))
d = ImageDraw.Draw(M)
P = lambda x, z: ((x + 500) / MPP - TX0 * 100, (z + 500) / MPP - TY0 * 100)
for t in T['tiles']:   # the caverns zone (rock, the Spine) = the deep folds' stand-in on this map
    for n in t['nodes']:
        if n['zone'] == 'caverns': x, y = P(t['tx'] * 1000 + n['x'], t['ty'] * 1000 + n['z']); d.rectangle((x - 5, y - 5, x + 5, y + 5), outline=(110, 90, 150), width=2)
for p in N['paths']: d.line([P(q[0], q[1]) for q in p['pts']], fill=(120, 84, 48), width=3)
pin = lambda x, z, col, r=6: d.ellipse((P(x, z)[0] - r, P(x, z)[1] - r, P(x, z)[0] + r, P(x, z)[1] + r), fill=col, outline=(26, 20, 16), width=2)
for s in N['settlements']:
    pin(s['x'], s['z'], (217, 195, 154)); x, y = P(s['x'], s['z']); d.text((x + 8, y - 7), s['name'], font=f14, fill=(20, 16, 12), stroke_width=2, stroke_fill=(250, 246, 236))
pin(-300, 300, (255, 255, 255), 7); x, y = P(-300, 300); d.text((x + 9, y + 2), 'Greg waymark (spawn)', font=f14, fill=(20, 16, 12), stroke_width=2, stroke_fill=(250, 246, 236))
x, y = P(-223, 236); d.rectangle((x - 6, y - 6, x + 6, y + 6), outline=(60, 60, 60), width=2); d.text((x - 10, y - 24), 'stand-in today', font=f14, fill=(40, 40, 40), stroke_width=2, stroke_fill=(250, 246, 236))
CAND = {'1': (-1670, 620), '2': (-1700, -1260), '3': (-3890, -1500)}
for k, (cx, cz) in CAND.items():
    x, y = P(cx, cz); d.ellipse((x - 16, y - 16, x + 16, y + 16), outline=(217, 160, 40), width=4); d.text((x - 7, y - 13), k, font=f24, fill=(150, 90, 10))
    d.line([P(-300, 300), (x, y)], fill=(217, 160, 40), width=1)
d.text((10, mh - 26), 'Wilds map (plate.ts, 10 m/px, N up) · brown = trails · sand pins = settlements · purple = caverns (deep-fold stand-in) · dark = Deep Woods · gold = spots 1-3', font=f14, fill=(255, 255, 255))
W = 1440; H = 900 + 60 + 4 * 0
cols = [('ref', "A KEEPER'S GARDEN (reference)"), ('a', 'A  CLOCK SQUARE'), ('b', 'B  MARKET BEDS'), ('c', 'C  WALLED CROSSING')]
cw = W // 2; tile_h = 300
S = Image.new('RGB', (W, 60 + 900 + 2 * (tile_h + 34)), (246, 242, 232)); D = ImageDraw.Draw(S)
D.text((14, 14), 'M383 · Lingston as the ATC garden (look only) · pick: a spot 1/2/3 + a direction A/B/C + the sell currency', font=f24, fill=(40, 30, 20))
S.paste(M, ((W - mw) // 2, 60))
for i, (nm, title) in enumerate(cols):
    x0, y0 = (i % 2) * cw, 60 + 900 + (i // 2) * (tile_h + 34)
    D.text((x0 + 10, y0 + 8), title, font=f18, fill=(40, 30, 20))
    g = Image.open(f'{RD}/{nm}-game.png').convert('RGB'); t = Image.open(f'{RD}/{nm}-top.png').convert('RGB')
    gw = int(g.width * tile_h / g.height); ts = cw - gw - 4; S.paste(g.resize((gw, tile_h)), (x0, y0 + 34)); S.paste(t.resize((ts, ts)), (x0 + gw + 4, y0 + 34 + (tile_h - ts) // 2))
S.save(OUT, quality=80, optimize=True); print(OUT, S.size, os.path.getsize(OUT))
