"""M270 (world): Croakorelle + Croakoris before / after (OUR renders only), their gallery icons, and the private side-by-side against the new art.
    python3 sheet_elle_oris.py <frames dir>     (frames: old-<name>-three-0.png = the pre-M270 live glb, <name>-three-0.png / <name>-run-0.png = the M270 glb)
sheet.jpg (this folder): a row each: before (sheet 12, idle), after idle, after run. Icons: the after idle cropped square to 160 px into
public/open/spirits/<name>-icon.png. The private sheet (new locked art | before | after) goes to athernyx, never this public repo."""
import sys, os
from PIL import Image, ImageDraw, ImageChops
D = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); PUB = os.environ.get('ICON_DIR', os.path.join(HERE, '../../../../public/open/spirits'))
NAMES = {'croakorelle': 'elle', 'croakoris': 'oris'}
def img(p, h=520):
    a = Image.open(p).convert('RGB'); return a.resize((int(a.width * h / a.height), h))
rows = []
for n, k in NAMES.items():
    ims = [img(f'{D}/old-{n}-three-0.png'), img(f'{D}/{k}-three-0.png'), img(f'{D}/{k}-run-0.png')]
    r = Image.new('RGB', (sum(i.width for i in ims), 520 + 30), (238, 234, 226)); d = ImageDraw.Draw(r); x = 0
    for i, lab in zip(ims, ('before (sheet 12)', 'M270 idle', 'M270 run')): r.paste(i, (x, 30)); d.text((x + 10, 8), f'{n}: {lab}', fill=(40, 30, 20)); x += i.width
    rows.append(r)
s = Image.new('RGB', (max(r.width for r in rows), sum(r.height for r in rows)), (238, 234, 226)); y = 0
for r in rows: s.paste(r, (0, y)); y += r.height
s.save(os.path.join(HERE, '../sheet.jpg'), quality=86)
for n, k in NAMES.items():
    a = Image.open(f'{D}/{k}-three-0.png').convert('RGB'); bg = Image.new('RGB', a.size, a.getpixel((2, 2))); x0, y0, x1, y1 = ImageChops.difference(a, bg).point(lambda v: 255 if v > 12 else 0).getbbox()
    cx, cy, r = (x0 + x1) // 2, (y0 + y1) // 2, max(x1 - x0, y1 - y0) // 2 + 8; a.crop((cx - r, cy - r, cx + r, cy + r)).resize((160, 160), Image.LANCZOS).save(f'{PUB}/{n}-icon.png')
ART = dict(croakorelle='038-croakorelle', croakoris='039-croakoris'); pr = []
for n, f in ART.items():
    ims = [Image.open(f'/root/athernyx/assets/stage3/{f}.png').convert('RGB').resize((520, 520)), img(f'{D}/old-{n}-three-0.png'), img(f'{D}/{NAMES[n]}-three-0.png')]
    r = Image.new('RGB', (sum(i.width for i in ims), 520), 'white'); x = 0
    for i in ims: r.paste(i, (x, 0)); x += i.width
    pr.append(r)
p = Image.new('RGB', (max(r.width for r in pr), 1040), 'white'); p.paste(pr[0], (0, 0)); p.paste(pr[1], (0, 520))
os.makedirs('/root/athernyx/assets/stage3/sheets', exist_ok=True); p.save('/root/athernyx/assets/stage3/sheets/m270-croakorelle-croakoris-vs-locked.jpg', quality=85)
print('ok', s.size, p.size)
