"""M267 s2b sheet: Lumoraya + Lumorvex, OUR renders only (front + three-quarter idle, walk / run side, sit / lie) -> ../../s2b-sheet.jpg;
the gallery icons -> public/open/spirits/<name>-icon.png; the side-by-side against the LOCKED art goes into athernyx
(assets/stage3/sheets/m267-s2b-vs-locked.jpg), never this public repo (the art is private).
    python3 sheet.py <render dir>      (look.py outputs r-<form>-<clip>-<view>.png, views front / art / side / back)"""
import sys, os
from PIL import Image, ImageDraw, ImageChops
D = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); PUB = os.path.join(HERE, '../../../../../public/open/spirits')
NAMES = ['lumoraya', 'lumorvex']; T = 400
im = lambda n, c, v: Image.open(f'{D}/r-{n}-{c}-{v}.png').convert('RGB')
CELLS = [('idle', 'front'), ('idle', 'art'), ('idle', 'side'), ('walk', 'side'), ('run', 'side'), ('sit', 'art'), ('lie', 'art')]
s = Image.new('RGB', (T * len(CELLS), (T + 24) * len(NAMES)), (238, 234, 226)); d = ImageDraw.Draw(s)
for i, n in enumerate(NAMES):
    y = i * (T + 24); d.text((8, y + 6), n, fill=(40, 30, 20))
    for j, (c, v) in enumerate(CELLS): s.paste(im(n, c, v).resize((T, T)), (j * T, y + 24)); d.text((j * T + 8, y + 30), f'{c} {v}', fill=(60, 50, 40))
s.save(os.path.join(HERE, '../../s2b-sheet.jpg'), quality=86)
for n in NAMES:
    a = im(n, 'idle', 'art'); bg = Image.new('RGB', a.size, a.getpixel((2, 2))); x0, y0, x1, y1 = ImageChops.difference(a, bg).point(lambda v: 255 if v > 12 else 0).getbbox()
    cx, cy, r = (x0 + x1) // 2, (y0 + y1) // 2, max(x1 - x0, y1 - y0) // 2 + 8; a.crop((cx - r, cy - r, cx + r, cy + r)).resize((160, 160), Image.LANCZOS).save(f'{PUB}/{n}-icon.png')
ART = dict(lumoraya='030-lumoraya', lumorvex='031-lumorvex'); A = '/root/athernyx/assets/stage3'
p = Image.new('RGB', (4 * 600, 600 * len(NAMES)), (238, 234, 226))
for i, n in enumerate(NAMES):
    p.paste(Image.open(f'{A}/{ART[n]}.png').convert('RGB').resize((600, 600)), (0, i * 600))
    for j, (c, v) in enumerate((('idle', 'art'), ('idle', 'side'), ('run', 'side'))): p.paste(im(n, c, v).resize((600, 600)), (600 * (j + 1), i * 600))
os.makedirs(f'{A}/sheets', exist_ok=True); p.save(f'{A}/sheets/m267-s2b-vs-locked.jpg', quality=88); print('sheets + icons written')
