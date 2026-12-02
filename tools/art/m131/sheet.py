"""BETA M131 Rootwalker concepts: the look sheet + one strip per direction from render.py's frames and sculpt.py's stats.json.
    python3 tools/art/m131/sheet.py docs/looks/m131-2026-12-02"""
import sys, os, json
from PIL import Image, ImageDraw, ImageFont
D = sys.argv[1]; FR = os.path.join(D, 'build/fr'); ST = json.load(open(os.path.join(D, 'build/stats.json')))
FONT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../fonts')
def font(sz):
    for f in sorted(os.listdir(FONT)) if os.path.isdir(FONT) else []:
        if f.lower().endswith('.ttf'):
            try: return ImageFont.truetype(os.path.join(FONT, f), sz)
            except Exception: pass
    return ImageFont.load_default(size=sz)
ROWS = [('mound', 'A  loam mound on root legs', 'fence post driven in its back, dead turf, a root arm curled in front'),
        ('cairn', 'B  broken garden stone, held by roots', 'cracked flagstones, a birdbath bowl, a sundial shard on top'),
        ('tangle', 'C  upturned root ball', 'roots for legs and a torn crown, carrying its cracked planter'),
        ('vine', 'VINE  (C style)', 'long leafy vines (the link), a trellis piece caught in it'),
        ('roller', 'ROLLER  (C style)', 'a curled bramble ball, thorns, earth clods, pale seed pods')]
W, Hh, LW = 300, 279, 330; f1, f2, f3 = font(26), font(17), font(15)
def strip(name, title, note):
    s = Image.new('RGB', (LW + 4 * W, Hh), (238, 234, 226)); d = ImageDraw.Draw(s)
    for c, v in enumerate(('front', 'three', 'side', 'back')): s.paste(Image.open(f'{FR}/{name}-{v}.png').convert('RGB').resize((W, Hh)), (LW + c * W, 0))
    st = ST[name]; d.text((16, 22), title, fill=(40, 34, 28), font=f2)
    y = 60
    import textwrap
    for line in textwrap.wrap(note, 36):
        d.text((16, y), line, fill=(90, 80, 70), font=f3); y += 22
    d.text((16, y + 14), f"{st['tris']:,} tris", fill=(40, 34, 28), font=f1)
    d.text((16, y + 52), f"{st['height']:.2f} m tall  ({st['height'] / 1.75:.1f} keepers)", fill=(70, 60, 50), font=f3)
    d.text((16, y + 74), f"{st['width']:.2f} x {st['depth']:.2f} m footprint", fill=(70, 60, 50), font=f3)
    d.text((16, Hh - 30), 'front / three-quarter / side / back', fill=(130, 120, 110), font=f3)
    return s
strips = [strip(*r) for r in ROWS]
for (n, _, _), s in zip(ROWS, strips): s.save(os.path.join(D, f'{n}.jpg'), quality=88)
tw = LW + 4 * W; g = Image.open(f'{FR}/game.png').convert('RGB'); g = g.crop((0, int(g.height * .22), g.width, int(g.height * .82))); g = g.resize((tw, int(g.height * tw / g.width)))
head = Image.new('RGB', (tw, 64), (40, 34, 28)); d = ImageDraw.Draw(head)
d.text((16, 10), 'M131 Rootwalkers: model concepts (pick one base body; VINE + ROLLER shown in C\'s style)', fill=(240, 232, 220), font=f2)
d.text((16, 36), 'static sculpts, no rig. Blue figure = keeper stand-in, 1.75 m. Top: all five from a third-person game camera (~11.5 m back, 5 m up).', fill=(200, 190, 178), font=f3)
sheet = Image.new('RGB', (tw, head.height + g.height + Hh * len(strips)), 'white'); y = 0
for im in [head, g] + strips: sheet.paste(im, (0, y)); y += im.height
sheet.save(os.path.join(D, 'sheet.jpg'), quality=86); g.save(os.path.join(D, 'game-camera.jpg'), quality=88); print('sheet', sheet.size)
