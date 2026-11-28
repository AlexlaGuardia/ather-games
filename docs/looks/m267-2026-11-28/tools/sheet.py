"""M267 dino sheet: the four new silhouettes (three-quarter over side) with the live four small under them, + stance / rig notes.
    python3 sheet.py <frames dir>      (frames from render_dino.py: <form>-three.png, <form>-side.png, now-<form>-three.png; one ortho = true size)"""
import sys, os
from PIL import Image, ImageDraw, ImageFont
D = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__))
FORMS = [('orebrak', 'Orebrak (Champion)', 'heavy + armoured',
          ['4 legs: wide barrel, short thick neck,', 'beaked head + brow horns, double row of', 'amber back plates, heavy club tail.',
           'RIG: existing QUADRUPED (rig_lotl plan,', 'tail chain carries the club).']),
         ('lumoraya', 'Lumoraya (Virtuoso)', 'showy frill + sail',
          ['2 legs, leaning over a balancing tail,', 'fan frill behind the head, membrane', 'sail down the back, arms up like a dancer.',
           'RIG: NEW tailed biped (horizontal spine', '+ tail + frill / sail bones).']),
         ('lumorvex', 'Lumorvex (Ace)', 'light + fast',
          ['2 long legs, long neck, small beak with', 'a swept blade crest, whip tail with a', 'fin, wings kept as vanes on the arms.',
           'RIG: the SAME new tailed biped as', 'Lumoraya (+ a longer neck chain).']),
         ('lumorun', 'Lumorun (Enigma)', 'strange + ancient, pale',
          ['4 sprawled legs, swan neck arching up', 'then hanging the head low, eyes shut,', 'helmet crest + hooked beak, pale spines, moss.',
           'RIG: existing QUADRUPED + a 3-bone', 'neck chain (sprawl = wider hip offsets).'])]
W, H = 480, 375
def tile(p, s=1.):
    im = Image.open(p).convert('RGB'); return im.resize((int(W * s), int(H * s)), Image.LANCZOS)
try: F1, F2 = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 22), ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 15)
except OSError: F1 = F2 = ImageFont.load_default()
top, notes = 84, 110
sheet = Image.new('RGB', (W * 4, top + H * 2 + H // 2 + notes + 40), (238, 234, 226)); d = ImageDraw.Draw(sheet)
d.text((12, 8), 'M267 Luminore awakened: prehistoric-parts proposals (quick sculpts, unrigged)  |  rows: new 3/4, new side, live today (half size)', fill=(40, 30, 20), font=F2)
for i, (f, name, branch, note) in enumerate(FORMS):
    x = i * W; d.text((x + 12, 28), name, fill=(40, 30, 20), font=F1); d.text((x + 12, 56), branch, fill=(150, 40, 20), font=F2)
    sheet.paste(tile(f'{D}/{f}-three.png'), (x, top)); sheet.paste(tile(f'{D}/{f}-side.png'), (x, top + H))
    sheet.paste(tile(f'{D}/now-{f}-three.png', .5), (x, top + H * 2)); d.text((x + W // 2 + 8, top + H * 2 + 8), 'live today (egg break-out)', fill=(110, 90, 70), font=F2)
    d.text((x + W // 2 + 8, top + H * 2 + 28), 'drops: shell halves,', fill=(110, 90, 70), font=F2); d.text((x + W // 2 + 8, top + H * 2 + 46), 'shards, hatch line', fill=(110, 90, 70), font=F2)
    for k, line in enumerate(note): d.text((x + 12, top + H * 2 + H // 2 + 8 + k * 19), line, fill=(150, 40, 20) if line.startswith(('RIG', ' ')) and k >= 3 else (40, 30, 20), font=F2)
    d.line([(x, top), (x, sheet.height)], fill=(200, 192, 180), width=2)
d.text((12, sheet.height - 28), 'Same ortho camera on every tile = true relative size. Not in the game, public glbs untouched. Alex: yay / nay per form.', fill=(110, 90, 70), font=F2)
sheet.save(os.path.join(HERE, '../dino-sheet.jpg'), quality=88); print('ok', sheet.size)
