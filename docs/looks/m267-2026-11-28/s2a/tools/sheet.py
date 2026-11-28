"""M267 s2a sheet: Orebrak + Lumorun, our renders only (three-quarter at the art's angle + side, idle / walk / sit / lie) ->
../../s2a-sheet.jpg; the gallery icons -> public/open/spirits/<name>-icon.png; the side-by-side against the LOCKED art is written into
athernyx (assets/stage3/sheets/m267-s2a-vs-locked.jpg), never this public repo (the art is private).
    python3 sheet.py <render dir>      (render_cmp.py outputs r-<form>-<clip>-<view>.png)"""
import sys, os
from PIL import Image, ImageDraw, ImageChops
D = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); PUB = os.path.join(HERE, '../../../../../public/open/spirits')
NAMES = ['orebrak', 'lumorun']; CLIPS = ['idle', 'walk', 'sit', 'lie']; T = 350
im = lambda n, c, v: Image.open(f'{D}/r-{n}-{c}-{v}.png').convert('RGB')
s = Image.new('RGB', (T * (1 + len(CLIPS)), T * 2 * len(NAMES) // 1 + 30), (238, 234, 226)); d = ImageDraw.Draw(s)
for i, n in enumerate(NAMES):
    y = 30 + i * 2 * T; d.text((8, y - 22 if i == 0 else y + 4), n, fill=(40, 30, 20))
    s.paste(im(n, 'idle', 'art').resize((2 * T, 2 * T)), (0, y))
    for j, c in enumerate(CLIPS):
        s.paste(im(n, c, 'side').resize((T, T)), (2 * T + (j % 2) * T, y + 0)) if j < 2 else s.paste(im(n, c, 'art').resize((T, T)), (2 * T + (j % 2) * T, y + T))
        d.text((2 * T + (j % 2) * T + 6, y + (j // 2) * T + 6), c, fill=(40, 30, 20))
s = s.crop((0, 0, 4 * T, s.height)); s.save(os.path.join(HERE, '../../s2a-sheet.jpg'), quality=88)
for n in NAMES:
    a = im(n, 'idle', 'art'); bg = Image.new('RGB', a.size, a.getpixel((2, 2))); x0, y0, x1, y1 = ImageChops.difference(a, bg).point(lambda v: 255 if v > 12 else 0).getbbox()
    cx, cy, r = (x0 + x1) // 2, (y0 + y1) // 2, max(x1 - x0, y1 - y0) // 2 + 8; a.crop((cx - r, cy - r, cx + r, cy + r)).resize((160, 160), Image.LANCZOS).save(f'{PUB}/{n}-icon.png')
ART = dict(orebrak='029-orebrak', lumorun='032-lumorun'); A = '/root/athernyx/assets/stage3'
p = Image.new('RGB', (3 * 600, 600 * len(NAMES)), (238, 234, 226))
for i, n in enumerate(NAMES):
    p.paste(Image.open(f'{A}/{ART[n]}.png').convert('RGB').resize((600, 600)), (0, i * 600)); p.paste(im(n, 'idle', 'art').resize((600, 600)), (600, i * 600)); p.paste(im(n, 'idle', 'side').resize((600, 600)), (1200, i * 600))
os.makedirs(f'{A}/sheets', exist_ok=True); p.save(f'{A}/sheets/m267-s2a-vs-locked.jpg', quality=88); print('sheets + icons written')
