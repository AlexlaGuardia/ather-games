"""BETA M384 (look only): ABANDONED CARNIVAL SITES, one look sheet (1280 wide). Top: the REAL Ather Wilds map (the one map
template: each tile's plate from ather/plate.ts atherPlatePixels via tools/art/m383/plates.mts, the m383 sheet's legend)
with the trails, settlements, Lingston, Greg's waymark (+ the M360 tower city), the old roving pitches and the site picks
(abandoned_sites.py). The three options nest: C = sites 1-3, B = 1-5 (lean), A = 1-9. Bottom: the three ruin kinds.
  python3 tools/art/m384/abandoned_sheet.py <plates_dir> <sites.json> <renders_dir> <out.jpg>"""
import json, sys, os
from PIL import Image, ImageDraw, ImageFont
PL, SJ, RD, OUT = sys.argv[1:5]
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..')
B = f'{ROOT}/public/open/wilds'; T = json.load(open(f'{B}/tiles.json')); N = json.load(open(f'{B}/network-s1.json')); SI = json.load(open(SJ))
F = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'; FB = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
f13, f15, f18, f22 = ImageFont.truetype(F, 12), ImageFont.truetype(F, 15), ImageFont.truetype(FB, 18), ImageFont.truetype(FB, 22)
MPP, TX0, TY0, TX1, TY1 = 10, -8, -5, 3, 3
mw, mh = (TX1 - TX0 + 1) * 100, (TY1 - TY0 + 1) * 100
M = Image.new('RGB', (mw, mh), (92, 112, 178))
for t in T['tiles']:
    meta = json.load(open(f"{PL}/{t['tx']}_{t['ty']}.json"))
    im = Image.frombytes('RGBA', (meta['w'], meta['h']), open(f"{PL}/{t['tx']}_{t['ty']}.rgba", 'rb').read()).convert('RGB')
    M.paste(im.resize((100, 100)), ((t['tx'] - TX0) * 100, (t['ty'] - TY0) * 100))
d = ImageDraw.Draw(M)
P = lambda x, z: ((x + 500) / MPP - TX0 * 100, (z + 500) / MPP - TY0 * 100)
lab = lambda x, y, s, f=f13, c=(20, 16, 12): d.text((x, y), s, font=f, fill=c, stroke_width=2, stroke_fill=(250, 246, 236))
for t in T['tiles']:
    for n in t['nodes']:
        if n['zone'] == 'caverns': x, y = P(t['tx'] * 1000 + n['x'], t['ty'] * 1000 + n['z']); d.rectangle((x - 5, y - 5, x + 5, y + 5), outline=(110, 90, 150), width=2)
for p in N['paths']: d.line([P(q[0], q[1]) for q in p['pts']], fill=(120, 84, 48), width=3)
def pin(x, z, col, r=6):
    px, py = P(x, z); d.ellipse((px - r, py - r, px + r, py + r), fill=col, outline=(26, 20, 16), width=2); return px, py
for s in N['settlements']: x, y = pin(s['x'], s['z'], (217, 195, 154)); lab(x + 8, y - 7, s['name'])
for tn in N['tents']: x, y = P(tn['x'], tn['z']); d.polygon([(x, y - 6), (x - 5, y + 4), (x + 5, y + 4)], fill=(200, 120, 90), outline=(60, 30, 20))
x, y = pin(-300, 300, (255, 255, 255), 7); lab(x + 9, y + 2, 'Greg waymark + tower city (M360)')
x, y = P(-1700, -1260); d.rectangle((x - 15, y - 15, x + 15, y + 15), outline=(217, 160, 40), width=3); lab(x - 30, y + 18, 'LINGSTON (carnival)', f15, (120, 70, 0))
five = SI['five']; nine = SI['nine']
for k, c in enumerate(nine):
    x, y = P(c['x'], c['z'])
    if k < 3: d.ellipse((x - 17, y - 17, x + 17, y + 17), outline=(150, 40, 40), width=3)
    if k < 5: d.ellipse((x - 12, y - 12, x + 12, y + 12), fill=(250, 236, 200), outline=(200, 130, 20), width=4)
    else: d.ellipse((x - 9, y - 9, x + 9, y + 9), fill=(236, 236, 236), outline=(90, 90, 90), width=2)
    d.text((x - (5 if k < 9 else 8), y - 9), str(k + 1), font=f15 if k >= 5 else f18, fill=(20, 16, 12))
lab(8, mh - 44, 'REAL Wilds map (plate.ts, 10 m/px, N up) · brown = trails · sand = settlements · salmon = old roving Fair pitches · purple = caverns · gold square = Lingston', f13, (20, 16, 12))
lab(8, mh - 24, 'sites: red ring = C (3 great ruins) · gold = B (5 lost grounds, LEAN) · grey 6-9 = A adds (9 small) · each on a zone-square centre, >=220 m off trails', f13, (20, 16, 12))
W = 1280; mws = 1000; mhs = int(mh * mws / mw)
side = [('WHERE (B, lean)', ''),] + [(f"{k + 1}  ({c['x']}, {c['z']})", f"{c['zone']} · {c['road']} m off trail · Lingston {c['lingston'] / 1000:.1f} km") for k, c in enumerate(five)]
S = Image.new('RGB', (W, 56 + mhs + 300), (246, 242, 232)); D = ImageDraw.Draw(S)
D.text((14, 12), 'M384 · ABANDONED CARNIVAL SITES in the Wilds (look only) · pick A/B/C + contents', font=f22, fill=(40, 30, 20))
S.paste(M.resize((mws, mhs)), (0, 50))
y = 56
for a, b in side:
    D.text((mws + 10, y), a, font=f15 if b else f18, fill=(40, 30, 20)); y += 20
    if b: D.text((mws + 14, y), b, font=f13, fill=(90, 70, 50)); y += 22
y += 10
for line in ['RULED (Magii c4d30b9): sites exist,', 'placement + contents ours.', 'OPEN: who left them (lean:', "the Fair's roving years).", '',
             'Each site, B lean:', '- one ride ruin (wheel / spinner /', '  big top) of troupe wood + cord,', '  canvas rag, DEAD mana cells', '- a relic case: 1 per keeper,',
             '  bring it to Lingston -> the', "  carnival's lost-grounds board", '- WAKE: feed the dead cell, the', '  ride turns once (20 s)', '- Hollows nest in 2 (far ones)']:
    D.text((mws + 10, y), line, font=f13, fill=(40, 30, 20)); y += 17
y0 = 50 + mhs + 6; tw = W // 3
for i, (k, title) in enumerate([('w', '1 THE WHEEL GROUND · toppled ride-1 wheel, tent stakes, rags'), ('s', '2 THE SPINNER GROUND · leaning spinner, Hollow nest'), ('t', '3 THE BIG TOP GROUND · ribs, snapped pole, stopped clock?')]):
    D.text((i * tw + 8, y0), title, font=f13, fill=(40, 30, 20))
    g = Image.open(f'{RD}/{k}-game.png').convert('RGB'); gh = int(g.height * (tw - 6) / g.width); S.paste(g.resize((tw - 6, gh)), (i * tw + 3, y0 + 20))
S = S.crop((0, 0, W, y0 + 20 + gh + 6)); S.save(OUT, quality=85, optimize=True); print(OUT, S.size, os.path.getsize(OUT))
