"""M244 sheet 34 (Cragbear's four; sheet 31's sheet.py re-pointed; sheet 27's sheet.py re-pointed, + tri counts under each): the line sheet (OUR renders only), the gallery icons, and the private side-by-side against the locked art.
    python3 sheet.py <frames dir>      (frames: <name>-three-0.png / <name>-front-0.png from render_lum.py, all at ortho 2.0)
line-sheet.jpg: the live Cragbear (dial 2.25), then the four, three-quarter idle over front idle, each scaled by her dial / 4.0 = true
relative size. Icons: the idle frame cropped square to 160 px into public/open/spirits/<name>-icon.png. The private sheet (locked art vs our
render) is written into athernyx, never this public repo."""
import sys, os
from PIL import Image, ImageDraw, ImageChops
D = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); PUB = os.environ.get('ICON_DIR', os.path.join(HERE, '../../../../public/open/spirits'))
DIAL = dict(cragbear=2.25, cragmok=4.0, cragbelle=3.3, cragbris=2.9, cragbeth=3.6)
def col(n):
    a = Image.open(f'{D}/{n}-three-0.png').convert('RGB'); b = Image.open(f'{D}/{n}-front-0.png').convert('RGB'); k = DIAL[n] / 4.0
    c = Image.new('RGB', (a.width, a.height * 2), a.getpixel((2, 2)))
    for i, im in enumerate((a, b)):
        s = im.resize((int(im.width * k), int(im.height * k)), Image.LANCZOS); c.paste(s, ((a.width - s.width) // 2, a.height * (i + 1) - s.height))
    return c
cols = [col(n) for n in DIAL]; w, h = cols[0].size
s = Image.new('RGB', (w * len(cols), h + 30), (238, 234, 226)); d = ImageDraw.Draw(s)
import tris as TR
def tri_label(n):
    g = os.path.join(HERE, f'../build/{n}-rigged.glb') if n != 'cragbear' else os.path.join(PUB, 'cragbear-rigged.glb'); t = TR.tris(g)
    return f"{n}  body {t.get('body', 0)} + aura {t.get('aura', 0)} tris (eyes {t.get('eyes', 0)})"
for i, (n, c) in enumerate(zip(DIAL, cols)): s.paste(c, (i * w, 30)); d.text((i * w + 10, 8), tri_label(n), fill=(40, 30, 20))
s.save(os.path.join(HERE, '../line-sheet.jpg'), quality=88)
for n in list(DIAL)[1:]:
    a = Image.open(f'{D}/{n}-three-0.png').convert('RGB'); bg = Image.new('RGB', a.size, a.getpixel((2, 2))); x0, y0, x1, y1 = ImageChops.difference(a, bg).point(lambda v: 255 if v > 12 else 0).getbbox()
    cx, cy, r = (x0 + x1) // 2, (y0 + y1) // 2, max(x1 - x0, y1 - y0) // 2 + 8; a.crop((cx - r, cy - r, cx + r, cy + r)).resize((160, 160), Image.LANCZOS).save(f'{PUB}/{n}-icon.png')
ART = dict(cragmok='105-cragmok', cragbelle='106-cragbelle', cragbris='107-cragbris', cragbeth='108-cragbeth')
out = Image.new('RGB', (1040, 520 * len(ART)), 'white')
for i, (n, f) in enumerate(ART.items()):
    out.paste(Image.open(f'/root/athernyx/assets/stage3/{f}.png').convert('RGB').resize((520, 520)), (0, i * 520))
    out.paste(Image.open(f'{D}/{n}-front-0.png').convert('RGB').resize((436, 520)), (560, i * 520))
os.makedirs('/root/athernyx/assets/stage3/sheets', exist_ok=True); out.save('/root/athernyx/assets/stage3/sheets/m244-cragbear-awakened-vs-locked.jpg', quality=85)
print('sheet', s.size)
