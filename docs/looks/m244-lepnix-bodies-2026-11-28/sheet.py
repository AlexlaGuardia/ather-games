"""M244 sheet 29 s2: locked art (#121-124) | prod owner gallery AFTER (grown bodies + wings v2), four rows; crop = the gallery viewport round
the spirit + the keeper (desk 1440x900 shots from scripts/m244-awakened-check.mts --shots).   python3 sheet.py <shots dir> <out.png>"""
import sys
from PIL import Image, ImageDraw
A, OUT = sys.argv[1:3]; H = 420
F = [('179', 'lepnithar', '121'), ('180', 'maraya', '122'), ('181', 'lepnivex', '123'), ('182', 'lepnixeth', '124')]
rows = []
for num, n, art in F:
    a = Image.open(f'/root/athernyx/assets/stage3/{art}-{n}.png').convert('RGB').resize((H, H))
    p = Image.open(f'{A}/{num}-{n}-idle.png').convert('RGB').crop((470, 150, 1090, 770)).resize((H, H))
    r = Image.new('RGB', (H * 2, H + 26), (24, 20, 30)); d = ImageDraw.Draw(r)
    for i, (im, t) in enumerate(((a, f'#{num} {n}: locked art #{art}'), (p, 'prod AFTER (grown body + wing pair)'))): r.paste(im, (i * H, 26)); d.text((i * H + 8, 7), t, fill=(240, 230, 200))
    rows.append(r)
s = Image.new('RGB', (H * 2, len(rows) * (H + 26)))
for i, r in enumerate(rows): s.paste(r, (0, i * (H + 26)))
s.save(OUT); print('ok', s.size)
