"""M244 sheet 35 (copy of sheet 30's): the line sheet (OUR renders only) + gallery icons + the private side-by-side against the locked art.
    python3 sheet.py <frames dir>   (frames from render_lepauraw.py: <name>-three-{0,1,2}.png = idle, idle mid-cycle , run; <name>-side-0.png)
line-sheet.jpg: the live Lepaura then the four (same ortho scale, glb units), rows: three-quarter idle / mid-idle / run, side mid-idle.
Icons: the idle frame cropped square to 160 px into public/open/spirits/<name>-icon.png. The private sheet goes into athernyx, never this public repo."""
import sys, os
from PIL import Image, ImageDraw, ImageChops
D = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); PUB = os.path.join(HERE, '../../../../public/open/spirits')
NAMES = ['lepaura', 'lepaurok', 'lepaurelle', 'lepauris', 'aurun']
def col(n):
    ims = [Image.open(f'{D}/{n}-three-{k}.png').convert('RGB') for k in range(3)] + [Image.open(f'{D}/{n}-side-0.png').convert('RGB')]
    c = Image.new('RGB', (ims[0].width, sum(i.height for i in ims)), 'white'); y = 0
    for i in ims: c.paste(i, (0, y)); y += i.height
    return c.resize((c.width // 2, c.height // 2))
cols = [col(n) for n in NAMES]; w, h = cols[0].size
s = Image.new('RGB', (w * len(cols), h + 24), (238, 234, 226)); d = ImageDraw.Draw(s)
for i, (n, c) in enumerate(zip(NAMES, cols)): s.paste(c, (i * w, 24)); d.text((i * w + 8, 6), n + (' (live 2nd form)' if i == 0 else ''), fill=(40, 30, 20))
s.save(os.path.join(HERE, '../line-sheet.jpg'), quality=88)
for n in (os.environ['ICONS'].split(',') if os.environ.get('ICONS') else NAMES[1:]):   # v2: ICONS=lepaurok,lepaurelle re-cuts only those
    a = Image.open(f'{D}/{n}-three-0.png').convert('RGB'); bg = Image.new('RGB', a.size, a.getpixel((2, 2))); x0, y0, x1, y1 = ImageChops.difference(a, bg).point(lambda v: 255 if v > 12 else 0).getbbox()
    cx, cy, r = (x0 + x1) // 2, (y0 + y1) // 2, max(x1 - x0, y1 - y0) // 2 + 8; a.crop((cx - r, cy - r, cx + r, cy + r)).resize((160, 160), Image.LANCZOS).save(f'{PUB}/{n}-icon.png')
ART = dict(lepaurok='097-lepaurok', lepaurelle='098-lepaurelle', lepauris='099-lepauris', aurun='100-aurun'); rows = []
for n, f in ART.items():
    a = Image.open(f'/root/athernyx/assets/stage3/{f}.png').convert('RGB').resize((400, 400)); r = Image.open(f'{D}/{n}-three-1.png').convert('RGB').resize((336, 400))
    row = Image.new('RGB', (736, 400), 'white'); row.paste(a, (0, 0)); row.paste(r, (400, 0)); rows.append(row)
p = Image.new('RGB', (1472, 800), 'white')
for i, r in enumerate(rows): p.paste(r, ((i % 2) * 736, (i // 2) * 400))
os.makedirs('/root/athernyx/assets/stage3/sheets', exist_ok=True); p.save('/root/athernyx/assets/stage3/sheets/m244-lepaura-awakened-vs-locked.jpg', quality=85)
print('ok', s.size)
