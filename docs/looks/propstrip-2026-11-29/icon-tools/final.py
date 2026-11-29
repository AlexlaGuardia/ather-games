"""sheet.py's icon crop (bbox of the idle frame vs its corner colour, square r = half the long side + 8, LANCZOS to 160), except that a
square running past the frame is filled with the backdrop colour, not black. Writes the 22 icons + the before|after contact sheet."""
import json
from PIL import Image, ImageChops, ImageDraw
R = '/root/ather-games'; W = 'work'
res = {l.split()[0]: eval(l.split(' ', 1)[1]) for l in open('run.log') if '{' in l}
def crop(p):
    a = Image.open(p).convert('RGB'); bgc = a.getpixel((2, 2)); x0, y0, x1, y1 = ImageChops.difference(a, Image.new('RGB', a.size, bgc)).point(lambda v: 255 if v > 12 else 0).getbbox()
    cx, cy, r = (x0 + x1) // 2, (y0 + y1) // 2, max(x1 - x0, y1 - y0) // 2 + 8
    big = Image.new('RGB', (a.width + 4 * r, a.height + 4 * r), bgc); big.paste(a, (2 * r, 2 * r))
    return big.crop((cx + r, cy + r, cx + 3 * r, cy + 3 * r)).resize((160, 160), Image.LANCZOS)
names = list(res); cols = 4; rows = (len(names) + cols - 1) // cols
S = Image.new('RGB', (cols * 340 + 10, rows * 190 + 40), (238, 234, 226)); d = ImageDraw.Draw(S)
d.text((10, 10), 'PROP-STRIP 2026-11-29 gallery icons: shipped (left) | re-rendered from the HEAD glb (right)', fill=(40, 30, 20))
for k, n in enumerate(names):
    after = crop(f"{W}/{n}-new-{res[n]['ortho']:.3f}.png"); after.save(f'{R}/public/open/spirits/{n}-icon.png', optimize=True)
    x, y = 10 + (k % cols) * 340, 40 + (k // cols) * 190
    S.paste(Image.open(f'{W}/{n}-icon-before.png'), (x, y + 16)); S.paste(after, (x + 165, y + 16)); d.text((x, y + 2), n, fill=(40, 30, 20))
import os; os.makedirs(f'{R}/docs/looks/propstrip-2026-11-29', exist_ok=True); S.save(f'{R}/docs/looks/propstrip-2026-11-29/icons-before-after.png', optimize=True); print('ok', S.size)
