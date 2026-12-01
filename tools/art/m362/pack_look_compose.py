"""M362 s1: composes docs/looks/m362-pack-ui-2026-12-01/sheet.(png|jpg) from today's prod shot + the three picked kontext-pro
directions (pack_look_gen.py). python3 pack_look_compose.py GENDIR"""
import sys, shutil
from PIL import Image, ImageDraw, ImageFont
OUT = '/root/ather-games/docs/looks/m362-pack-ui-2026-12-01'
G = sys.argv[1]
PICK = [('A', 'A2', 'a-carved-hearth.png', 'Carved Hearth, pushed all the way',
         'Gouged oak frame, pegged corner blocks, burned title plaque; parchment, pressed slots, inked icons.'),
        ('B', 'B1', 'b-blankstone.png', 'Blankstone + set crystal (Keepstone kin)',
         'Pale stone slab, notched hand-cut edge, a lit mana crystal set per corner; chiselled slots, etched icons.'),
        ('C', 'C2', 'c-keepers-satchel.png', "Keeper's satchel",
         'Stitched leather flap + strap tag, moss wool-felt lining, felt pocket slots; patch icons, stamped type.')]
MODEL = 'model: FLUX.1 Kontext [pro] (black-forest-labs/flux-kontext-pro, commercial), restyle of the prod screenshot'
F = lambda s, b=True: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf' % ('-Bold' if b else ''), s)
CW, CH = 1000, 602; PAD = 28; CAP = 110
cells = [('TODAY', None, None, 'Today on ather.games (prod, 1280x800, I = Bag)', 'The live pack panel these three reskin: same layout, same contents.',
          Image.open(f'{OUT}/today/screen-bag.png').convert('RGB'), 'source: prod screenshot, scripts/m362-pack-shot.mts')]
for lab, src, name, title, desc in PICK:
    shutil.copyfile(f'{G}/{src}.png', f'{OUT}/{name}')
    cells.append((lab, src, name, title, desc, Image.open(f'{OUT}/{name}').convert('RGB'), MODEL))
W = PAD + 2 * (CW + PAD); H = 120 + 2 * (CH + CAP + PAD)
S = Image.new('RGB', (W, H), (24, 20, 17)); d = ImageDraw.Draw(S)
d.text((PAD, 30), 'M362 s1 - the PACK panel (I), three hand-made directions', font=F(40), fill=(246, 228, 194))
d.text((PAD, 80), 'Pick A / B / C (or a mix). Mock text is the model\'s scribble; the game keeps its real text + fonts. Next: model the picked pieces in 3D, pre-render a 9-slice frame, slot tile + icons.', font=F(19, False), fill=(190, 172, 146))
for k, (lab, src, name, title, desc, im, model) in enumerate(cells):
    x = PAD + (k % 2) * (CW + PAD); y = 120 + (k // 2) * (CH + CAP + PAD)
    S.paste(im.resize((CW, round(im.height * CW / im.width))).crop((0, 0, CW, CH)), (x, y))
    tag = lab if lab == 'TODAY' else lab
    d.rectangle((x, y, x + (150 if lab == 'TODAY' else 64), y + 56), fill=(200, 100, 42) if lab != 'TODAY' else (60, 50, 42))
    d.text((x + 14, y + 8), tag, font=F(36), fill=(255, 247, 234))
    d.text((x, y + CH + 10), (f'{lab}. ' if lab != 'TODAY' else '') + title, font=F(26), fill=(246, 228, 194))
    d.text((x, y + CH + 46), desc, font=F(17, False), fill=(214, 196, 170))
    d.text((x, y + CH + 74), model, font=F(15, False), fill=(150, 136, 116))
S.save(f'{OUT}/sheet.png'); S.convert('RGB').save(f'{OUT}/sheet.jpg', quality=88)
print('sheet', S.size)
