"""BIPED BEAR s1 sheets.  python3 sheet.py
biped-sheet.jpg (this repo, OUR renders only): per upright form a row = the 4-leg form live now (three-quarter + front, sheet 31's
frames) | the biped bake (three-quarter, front, side idle) | the walk clip, six frames side-on. Tidebmyr is not here: her locked art
stands on four legs, so she keeps the quad rig.
The private sheet (the locked art beside both) goes into athernyx, never this public repo (the m244 rule)."""
import os, json
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(HERE, '..'); FR = os.path.join(D, 'build/fr'); OLD = os.path.join(D, '../m244-tidebear-2026-11-30/build/fr')
FORMS = ('tidebrok', 'hibernyx', 'tidebvex'); S = 260
def im(p, w=S): a = Image.open(p).convert('RGB'); return a.resize((w, int(a.height * w / a.width)), Image.LANCZOS)
rows = []
for f in FORMS:
    M = json.load(open(os.path.join(D, f'{f}-biped-metrics.json'))); t = M['tris']
    cells = [im(f'{OLD}/{f}-three-0.png'), im(f'{OLD}/{f}-front-0.png'), None] + [im(f'{FR}/{f}-{v}-0.png') for v in ('three', 'front', 'side')]
    walk = [im(f'{FR}/{f}-walk-{i}.png', 200) for i in range(6)]
    h = cells[0].height; r = Image.new('RGB', (S * 6 + 40, h + walk[0].height + 50), (238, 234, 226)); d = ImageDraw.Draw(r); x = 0
    for c in cells:
        if c is None: x += 40; continue
        r.paste(c, (x, 22)); x += S
    for i, w in enumerate(walk): r.paste(w, (i * 200 + 20, h + 46))
    d.text((6, 4), f'{f}: 4-LEG (live now)', fill=(40, 30, 20)); d.text((2 * S + 46, 4), f'BIPED (bake, idle)  body {t["body"]} + aura {t["aura"]} tris (eyes {t["eyes"]}), rest {M["rest_height_m"]} m', fill=(40, 30, 20))
    w_ = M['walk']; d.text((6, h + 28), f'biped WALK, side, 6 of {w_["dur_s"]} s:  lowest {w_["lowest_m"] * 1000:.1f} mm, planted-foot drift {w_["planted_foot_drift_max_m"] * 1000:.1f} mm, run lowest {M["run"]["lowest_m"] * 1000:.1f} mm', fill=(40, 30, 20))
    rows.append(r)
out = Image.new('RGB', (rows[0].width, sum(r.height for r in rows)), 'white'); y = 0
for r in rows: out.paste(r, (0, y)); y += r.height
out.save(os.path.join(D, 'biped-sheet.jpg'), quality=86); print('sheet', out.size)
ART = dict(tidebrok='093-tidebrok', hibernyx='094-hibernyx', tidebvex='095-tidebvex')
pv = Image.new('RGB', (3 * 400, 400 * len(ART)), 'white')
for i, (f, a) in enumerate(ART.items()):
    pv.paste(Image.open(f'/root/athernyx/assets/stage3/{a}.png').convert('RGB').resize((400, 400)), (0, i * 400))
    for j, p in enumerate((f'{OLD}/{f}-front-0.png', f'{FR}/{f}-front-0.png')): pv.paste(Image.open(p).convert('RGB').resize((336, 400)), (400 + j * 400 + 32, i * 400))
os.makedirs('/root/athernyx/assets/stage3/sheets', exist_ok=True); pv.save('/root/athernyx/assets/stage3/sheets/biped-bear-tidebear-vs-locked.jpg', quality=85); print('private sheet written')
