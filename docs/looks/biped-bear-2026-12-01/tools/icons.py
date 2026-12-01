"""M311 s3 icons: sheet.py's crop (bbox vs corner colour, square r = long side/2 + 8, LANCZOS 160) with final.py's backdrop fill."""
import sys
from PIL import Image, ImageChops, ImageStat, ImageDraw
S, R = sys.argv[1], '/root/ather-games'; write = '--write' in sys.argv
def crop(p):
    a = Image.open(p).convert('RGB'); bgc = a.getpixel((2, 2)); bb = ImageChops.difference(a, Image.new('RGB', a.size, bgc)).point(lambda v: 255 if v > 12 else 0).getbbox()
    x0, y0, x1, y1 = bb; cx, cy, r = (x0 + x1) // 2, (y0 + y1) // 2, max(x1 - x0, y1 - y0) // 2 + 8
    big = Image.new('RGB', (a.width + 4 * r, a.height + 4 * r), bgc); big.paste(a, (2 * r, 2 * r))
    return big.crop((cx + r, cy + r, cx + 3 * r, cy + 3 * r)).resize((160, 160), Image.LANCZOS), bb, a.size
def diff(a, b): return sum(ImageStat.Stat(ImageChops.difference(a, b)).mean) / 3
N = ['tidebrok', 'hibernyx', 'tidebvex']
sheet = Image.new('RGB', (3 * 360 + 10, 230), (238, 234, 226)); d = ImageDraw.Draw(sheet)
d.text((10, 8), 'M311 s3 gallery icons: shipped four-leg (left) | re-rendered from the live upright glb (right)', fill=(40, 30, 20))
for k, n in enumerate(N):
    before = Image.open(f'{S}/{n}-icon-before.png').convert('RGB'); old, obb, sz = crop(f'{S}/{n}-old-0.png'); new, nbb, sz = crop(f'{S}/{n}-new-0.png')
    clipped = nbb[0] <= 1 or nbb[1] <= 1 or nbb[2] >= sz[0] - 1 or nbb[3] >= sz[1] - 1
    print(n, 'old-render vs shipped icon', round(diff(old, before), 2), 'new bbox', nbb, 'clipped', clipped, 'new vs shipped', round(diff(new, before), 2))
    if write: new.save(f'{R}/public/open/spirits/{n}-icon.png', optimize=True)
    x = 10 + k * 360; d.text((x, 34), n, fill=(40, 30, 20)); sheet.paste(before, (x, 52)); sheet.paste(new, (x + 170, 52))
if write: sheet.save(f'{R}/docs/looks/biped-bear-2026-12-01/icons.png', optimize=True); print('sheet', sheet.size)
