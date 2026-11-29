"""before / after sheet: per form the locked art (#121-124, 11-29 re-lock), the prod owner gallery BEFORE (11-29 rabbit-ball head) and AFTER"""
import sys
from PIL import Image, ImageDraw
B, A, OUT = sys.argv[1:4]
F = [('179', 'lepnithar', '121'), ('180', 'maraya', '122'), ('181', 'lepnivex', '123'), ('182', 'lepnixeth', '124')]
H = 360; rows = []
def crop(p):   # the gallery viewport round the model
    return Image.open(p).convert('RGB').crop((520, 232, 1040, 744)).resize((H, H))
for num, n, art in F:
    a = Image.open(f'/root/athernyx/assets/stage3/{art}-{n}.png').convert('RGB').resize((H, H))
    r = Image.new('RGB', (H * 3, H + 26), (24, 20, 30)); d = ImageDraw.Draw(r)
    for i, (im, t) in enumerate(((a, f'#{num} {n}: locked art #{art} (11-29 re-lock)'), (crop(f'{B}/{num}-{n}-idle.png'), 'prod BEFORE (rabbit-ball head, no wings)'), (crop(f'{A}/{num}-{n}-idle.png'), 'prod AFTER (horse head + wings)'))):
        r.paste(im, (i * H, 26)); d.text((i * H + 8, 7), t, fill=(240, 230, 200))
    rows.append(r)
s = Image.new('RGB', (H * 3, len(rows) * (H + 26)))
for i, r in enumerate(rows): s.paste(r, (0, i * (H + 26)))
s.save(OUT); print('ok', s.size)
