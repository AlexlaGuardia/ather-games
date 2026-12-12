# M564 s3: contact sheet of the grimoire FORM pages (old grey 2D art vs the new grey model icon, real size). list.json = per form row the 5 pages {ic, name, art, pub}.
# Run: python3 tools/art/magii/m564_form_sheet.py <dir with list.json> docs/looks/m564-s3-2026-12-12/form-pages.jpg
import json, sys, os
sys.path.insert(0, '/root/ather-games/tools/art/magii')
from m564_icon_sheet import well
from PIL import Image, ImageDraw, ImageFont, ImageOps
D = sys.argv[1]; rows = json.load(open(D + '/list.json')); P = '/root/ather-games/public'
def grey(im):
    a = im.getchannel('A'); g = ImageOps.grayscale(im.convert('RGB')).convert('RGBA'); g.putalpha(a); return g
def fit(p, n=44):
    im = Image.open(P + p).convert('RGBA'); im.thumbnail((n, n), Image.LANCZOS); return grey(im)
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 10); big = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 15)
except Exception: font = big = ImageFont.load_default()
CW, CH, W0 = 128, 78, 56
cols = 5; grp = cols * CW + 30
sheet = Image.new('RGBA', (2 * grp + 20, 20 * CH + 60), (74, 52, 34, 255)); d = ImageDraw.Draw(sheet)
d.text((12, 10), 'M564 s3: grimoire FORM pages at real size (Well 56, img 44, grey). Each cell: left = old 2D form art, right = NEW model icon. Cols: 2nd form, champion, virtuoso, ace, enigma. * = owner-only (player keeps art)', fill=(240, 225, 200), font=font)
for i, r in enumerate(rows):
    gx = (i // 20) * grp + 12; y = 34 + (i % 20) * CH
    for j, c in enumerate(r):
        x = gx + j * CW
        for k, src in enumerate([c['art'], c['ic']]):
            w = well(W0).copy() if callable(well) else None
            sheet.alpha_composite(w, (x + k * 60, y))
            try: im = fit(src)
            except Exception: continue
            sheet.alpha_composite(im, (x + k * 60 + (W0 - im.width) // 2, y + (W0 - im.height) // 2))
        d.text((x, y + 58), (c['name'] or '?') + ('' if c['pub'] else ' *'), fill=(240, 225, 200), font=font)
sheet.convert('RGB').save(sys.argv[2], quality=90); print(sheet.size)
