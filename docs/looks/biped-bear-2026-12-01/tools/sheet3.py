"""BIPED BEAR s3 sheet.  python3 sheet3.py  ->  ../s3-sheet.jpg (OUR renders only, this public repo): per upright form, the s2 final
(three-quarter, front, side; ../../biped-bear-2026-11-30/build/s2/fr) | s3 (build/fr; Hibernyx is unchanged in s3, her s2 render
repeated) + the s3 numbers. Private vs-locked sheet -> athernyx assets/stage3/sheets/biped-bear-s3-vs-locked.jpg."""
import os, json
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(HERE, '..'); S2D = os.path.join(D, '../biped-bear-2026-11-30'); S2 = os.path.join(S2D, 'build/s2/fr'); S3 = os.path.join(D, 'build/fr'); W = 210
def im(p): a = Image.open(p).convert('RGB'); return a.resize((W, int(a.height * W / a.width)), Image.LANCZOS)
rows = []; NEW = ('tidebrok', 'tidebvex')
for f in ('tidebrok', 'hibernyx', 'tidebvex'):
    M = json.load(open(os.path.join(D, f'{f}-biped-metrics.json') if f in NEW else os.path.join(S2D, f'{f}-biped-metrics.json'))); t = M['tris']
    s3 = S3 if f in NEW else S2
    cells = [im(f'{S2}/{f}-{v}-0.png') for v in ('three', 'front', 'side')] + [None] + [im(f'{s3}/{f}-{v}-0.png') for v in ('three', 'front', 'side')]
    h = cells[0].height; r = Image.new('RGB', (W * 6 + 30, h + 40), (238, 234, 226)); d = ImageDraw.Draw(r); x = 0
    for c in cells:
        if c is None: d.rectangle((x + 13, 20, x + 16, h + 20), fill=(120, 110, 100)); x += 30; continue
        r.paste(c, (x, 20)); x += W
    d.text((6, 4), f'{f}: s2 (as Alex saw it 11-30)', fill=(40, 30, 20))
    what = 'RE-SCULPTED UPRIGHT (sculpt_up.py), every spike rigid on its root' if f in NEW else 'unchanged (s2 re-sculpt)'
    d.text((3 * W + 36, 4), f's3: {what}', fill=(40, 30, 20))
    d.text((3 * W + 36, h + 22), f"body {t['body']} + aura {t['aura']} tris, {M['bones']} bones, rest {M['rest_height_m']} m, walk drift {M['walk']['planted_foot_drift_max_m'] * 1000:.1f} mm, walk stretch p99 {M['walk']['edge_stretch_p99']}", fill=(40, 30, 20))
    rows.append(r)
out = Image.new('RGB', (rows[0].width, sum(r.height for r in rows)), 'white'); y = 0
for r in rows: out.paste(r, (0, y)); y += r.height
out.save(os.path.join(D, 's3-sheet.jpg'), quality=86); print('sheet', out.size)
ART = dict(tidebrok='093-tidebrok', tidebvex='095-tidebvex')
pv = Image.new('RGB', (3 * 400, 400 * len(ART)), 'white')
for i, (f, a) in enumerate(ART.items()):
    pv.paste(Image.open(f'/root/athernyx/assets/stage3/{a}.png').convert('RGB').resize((400, 400)), (0, i * 400))
    for j, p in enumerate((f'{S2}/{f}-front-0.png', f'{S3}/{f}-front-0.png')): pv.paste(Image.open(p).convert('RGB').resize((336, 400)), (400 + j * 400 + 32, i * 400))
os.makedirs('/root/athernyx/assets/stage3/sheets', exist_ok=True); pv.save('/root/athernyx/assets/stage3/sheets/biped-bear-s3-vs-locked.jpg', quality=85); print('private sheet written')
