"""BIPED BEAR s2 sheet.  python3 sheet2.py  ->  ../s2-sheet.jpg (OUR renders only, this public repo): per upright form, the s1 biped
(three-quarter + front, build/fr) | the s2 final (three-quarter, front, side; build/s2/fr) + the s2 numbers. Private vs-locked sheet ->
athernyx assets/stage3/sheets/biped-bear-s2-vs-locked.jpg (the m244 rule: the locked art never goes in this repo)."""
import os, json
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(HERE, '..'); S1 = os.path.join(D, 'build/fr'); S2 = os.path.join(D, 'build/s2/fr'); W = 250
def im(p): a = Image.open(p).convert('RGB'); return a.resize((W, int(a.height * W / a.width)), Image.LANCZOS)
rows = []
for f in ('tidebrok', 'hibernyx', 'tidebvex'):
    M = json.load(open(os.path.join(D, f'{f}-biped-metrics.json'))); t = M['tris']; s2 = M.get('s2', {})
    cells = [im(f'{S1}/{f}-{v}-0.png') for v in ('three', 'front')] + [None] + [im(f'{S2}/{f}-{v}-0.png') for v in ('three', 'front', 'side')]
    h = cells[0].height; r = Image.new('RGB', (W * 5 + 30, h + 40), (238, 234, 226)); d = ImageDraw.Draw(r); x = 0
    for c in cells:
        if c is None: x += 30; continue
        r.paste(c, (x, 20)); x += W
    d.text((6, 4), f'{f}: s1 biped (bake)', fill=(40, 30, 20))
    what = 'RE-SCULPTED UPRIGHT (sculpt_hibup.py)' if f == 'hibernyx' else f"bake + corrective weights, re-shaded, {s2.get('reaim', {}).get('spikes', 0)} spikes re-aimed (mean {s2.get('reaim', {}).get('turned_deg_mean', 0)} deg)"
    d.text((2 * W + 36, 4), f's2 FINAL: {what}', fill=(40, 30, 20))
    d.text((2 * W + 36, h + 22), f"body {t['body']} + aura {t['aura']} tris, {M['bones']} bones, rest {M['rest_height_m']} m, walk drift {M['walk']['planted_foot_drift_max_m'] * 1000:.1f} mm, lowest {min(M[c]['lowest_m'] for c in ('idle', 'walk', 'run', 'sit', 'lie')) * 1000:.1f} mm", fill=(40, 30, 20))
    rows.append(r)
out = Image.new('RGB', (rows[0].width, sum(r.height for r in rows)), 'white'); y = 0
for r in rows: out.paste(r, (0, y)); y += r.height
out.save(os.path.join(D, 's2-sheet.jpg'), quality=86); print('sheet', out.size)
ART = dict(tidebrok='093-tidebrok', hibernyx='094-hibernyx', tidebvex='095-tidebvex')
pv = Image.new('RGB', (3 * 400, 400 * len(ART)), 'white')
for i, (f, a) in enumerate(ART.items()):
    pv.paste(Image.open(f'/root/athernyx/assets/stage3/{a}.png').convert('RGB').resize((400, 400)), (0, i * 400))
    for j, p in enumerate((f'{S1}/{f}-front-0.png', f'{S2}/{f}-front-0.png')): pv.paste(Image.open(p).convert('RGB').resize((336, 400)), (400 + j * 400 + 32, i * 400))
os.makedirs('/root/athernyx/assets/stage3/sheets', exist_ok=True); pv.save('/root/athernyx/assets/stage3/sheets/biped-bear-s2-vs-locked.jpg', quality=85); print('private sheet written')
