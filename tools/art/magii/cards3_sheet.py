"""M359 s3 look sheet: all 28 C faces (one row per element, canon colour) as they sit on the cards2 face (art full-bleed,
gold hairline, one of the element's rune chips TL/BR, no nameplate) + the cursive-M back.  python3 cards3_sheet.py OUT.jpg"""
import io, re, sys, cairosvg
from PIL import Image, ImageDraw, ImageFont
R = '/root/ather-games'
t = open(f'{R}/src/app/magii/lib/data.ts').read()
first_rune = {}
for el, rune, sp in re.findall(r"element: '(\w+)',\s*rune: '(\w+)',\s*spirits: \[([^\]]+)\]", t):
    for x in re.findall(r"'(\w+)'", sp):
        first_rune.setdefault(f'{x}_{el.lower()}', rune)
m = re.search(r"viewBox: '([^']+)',\s*d: '([^']+)'", open(f'{R}/src/app/magii/lib/card-face2.ts').read())
VB, D = m.group(1), m.group(2)
W, H, S = 240, 330, 3   # card px (2.5x the md 96x132 card)
F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 17)
FS = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 14)
EC = {'mana': (139, 92, 246), 'storm': (251, 191, 36), 'earth': (16, 185, 129), 'water': (59, 130, 246)}
svg = lambda p, px: Image.open(io.BytesIO(cairosvg.svg2png(url=p, output_width=px, output_height=px))).convert('RGBA')
def rounded(im, r):
    mk = Image.new('L', im.size, 0); ImageDraw.Draw(mk).rounded_rectangle((0, 0, im.size[0] - 1, im.size[1] - 1), r, fill=255)
    out = Image.new('RGBA', im.size, (0, 0, 0, 0)); out.paste(im, (0, 0), mk); return out
def face(key):
    el = key.split('_')[1]
    im = Image.open(f'{R}/public/magii/c/{key}.webp').convert('RGBA').resize((W, H), Image.LANCZOS)
    d = ImageDraw.Draw(im); i = 6
    d.rounded_rectangle((i, i, W - 1 - i, H - 1 - i), 12, outline=(212, 168, 67, 140), width=2)
    rune = first_rune[key].lower(); rune = 'metalergy' if rune == 'metallurgy' else rune
    c = svg(f'{R}/public/open/icons/chip-{rune}.svg', 60)
    im.alpha_composite(c, (10, 10)); im.alpha_composite(c, (W - 70, H - 70))
    im = rounded(im, 16); d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, W - 1, H - 1), 16, outline=EC[el] + (150,), width=3)
    return im, first_rune[key]
def back():
    im = Image.new('RGBA', (W, H)); px = im.load()
    for y in range(H):
        for x in range(W):
            r = min(1, (((x - W / 2) / (W / 2)) ** 2 + ((y - H / 2) / (H / 2)) ** 2) ** .5 / 0.7)
            px[x, y] = tuple(int(a + (b - a) * r) for a, b in zip((0x1a, 0x16, 0x28), (0x0e, 0x0c, 0x18))) + (255,)
    d = ImageDraw.Draw(im); i = 11
    d.rounded_rectangle((i, i, W - 1 - i, H - 1 - i), 12, outline=(212, 168, 67, 90), width=2)
    mw = int(W * 0.8); mh = int(mw * 992 / 1500)
    s = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{VB}" width="{mw}" height="{mh}"><path transform="scale(1,-1)" d="{D}" fill="#d4a843"/></svg>'
    m = Image.open(io.BytesIO(cairosvg.svg2png(bytestring=s.encode()))).convert('RGBA')
    from PIL import ImageFilter
    glow = Image.new('RGBA', m.size, (212, 168, 67, 0)); glow.putalpha(m.split()[3].filter(ImageFilter.GaussianBlur(8)).point(lambda v: int(v * .5)))
    im.alpha_composite(glow, ((W - mw) // 2, (H - mh) // 2)); im.alpha_composite(m, ((W - mw) // 2, (H - mh) // 2))
    im = rounded(im, 16); ImageDraw.Draw(im).rounded_rectangle((0, 0, W - 1, H - 1), 16, outline=(42, 37, 64), width=3)
    return im
keys = sorted(first_rune, key=lambda k: (['mana', 'storm', 'earth', 'water'].index(k.split('_')[1]), k))
G, TOP, LAB = 18, 64, 30
sheet = Image.new('RGB', (8 * (W + G) + G, TOP + 4 * (H + LAB + G) + G), (14, 12, 22)); d = ImageDraw.Draw(sheet)
d.text((G, 14), 'M359 s3: all 28 Magii faces (C Living Light, kontext-pro off locked base forms) + cursive M back  ·  nameplate removed  ·  /magii?cards2=1', fill=(230, 220, 200), font=F)
d.text((G, 38), 'rows = Mana / Storm / Earth / Water; corner chip = one rune that deals this face (sheet caption = spirit + that rune; the card itself has no words)', fill=(150, 145, 160), font=FS)
for row, el in enumerate(['mana', 'storm', 'earth', 'water']):
    ks = [k for k in keys if k.endswith('_' + el)]
    for col, k in enumerate(ks):
        im, rune = face(k); x = G + col * (W + G); y = TOP + row * (H + LAB + G)
        sheet.paste(im, (x, y), im); d.text((x + 2, y + H + 6), f'{k.split("_")[0]} · {rune}', fill=EC[el], font=FS)
    if el == 'earth':
        b = back(); x = G + 7 * (W + G); y = TOP + row * (H + LAB + G); sheet.paste(b, (x, y), b)
        d.text((x + 2, y + H + 6), 'BACK (cursive M, Great Vibes OFL)', fill=(212, 168, 67), font=FS)
sheet.save(sys.argv[1], quality=88); print(sheet.size)
