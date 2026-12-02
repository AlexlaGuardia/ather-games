"""M359 s1b: the revised C (Living Light) card sheet. Alex 12-02: C, but (a) better corner runes, (b) the ELEMENT is the big
word, (c) no state/rune name on the card. Art = card_rev_gen.py (kontext-pro off locked base forms); corner runes = the CANON
letter glyphs (public/open/icons/letter-*.svg, design-briefs/letter-glyphs.md), re-set on a Blankstone chip with a thicker
lit trace (stroke weight is Jin's per the glyph lock; the shapes are untouched). Frames are code (PIL here; CSS/SVG in game).
  python3 card_rev_compose.py GENDIR OUTDIR OLD_SHEET"""
import io, sys, re
import cairosvg
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageOps
from card_rev_gen import CARDS
REPO = '/root/ather-games'
# Magii efd99d8 canon element colours: Mana violet, Storm gold, Earth green, Water blue (= build data.ts)
EC = {'Mana': (139, 92, 246), 'Storm': (251, 191, 36), 'Earth': (16, 185, 129), 'Water': (59, 130, 246)}
SERIF = '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'
SANS = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
SANS_R = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
F = lambda p, s: ImageFont.truetype(p, s)
W, H = 500, 700
light = lambda c, f=0.55: tuple(int(v + (255 - v) * f) for v in c)
dark = lambda c, f=0.3: tuple(int(v * f) for v in c)

def glyph_trace(rune, px, boost=1.55):
    """canon glyph, tablet + shadow ellipse dropped, cropped to the glyph's own box, trace layers thickened x boost"""
    svg = open(f'{REPO}/public/open/icons/letter-{rune.lower()}.svg').read()
    svg = re.sub(r'<ellipse[^>]*/>', '', svg)
    svg = re.sub(r'<path d="M5[^>]*/>|<path d="M6\.4[^>]*/>', '', svg)
    svg = re.sub(r'stroke="#2a2622"[^>]*opacity="\.55"', lambda m: m.group(0).replace('opacity=".55"', 'opacity=".9"'), svg)
    svg = re.sub(r'stroke-width="([\d.]+)"', lambda m: f'stroke-width="{float(m.group(1))*boost:.2f}"', svg)
    svg = svg.replace('viewBox="0 0 32 32"', 'viewBox="4 2 24 24"')
    png = cairosvg.svg2png(bytestring=svg.encode(), output_width=px, output_height=px)
    return Image.open(io.BytesIO(png)).convert('RGBA')

def chip(rune, el, px):
    """the corner rune: a dark Blankstone chip, bevelled, element-colour rim, the lit canon glyph on it with a soft bloom"""
    c = EC[el]; s = 4; P = px * s
    img = Image.new('RGBA', (P, P), (0, 0, 0, 0)); d = ImageDraw.Draw(img)
    d.rounded_rectangle((0, 0, P - 1, P - 1), P // 5, fill=(18, 17, 24, 235))
    d.rounded_rectangle((s * 2, s * 2, P - 1 - s * 2, P - 1 - s * 2), P // 6, fill=(44, 42, 48, 255), outline=c + (255,), width=s * 2)
    d.line([(P // 5, s * 5), (P - P // 5, s * 5)], fill=(120, 116, 112, 160), width=s)  # top bevel catch-light
    g = glyph_trace(rune, int(P * 0.78))
    bloom = Image.new('RGBA', g.size, c + (0,)); bloom.putalpha(g.split()[3].filter(ImageFilter.GaussianBlur(P * 0.035)))
    o = (P - g.size[0]) // 2
    img.alpha_composite(bloom, (o, o)); img.alpha_composite(bloom, (o, o)); img.alpha_composite(g, (o, o))
    return img.resize((px, px), Image.LANCZOS)

def mask_round(img, r):
    m = Image.new('L', img.size, 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, img.size[0] - 1, img.size[1] - 1), r, fill=255)
    out = Image.new('RGBA', img.size, (0, 0, 0, 0)); out.paste(img, (0, 0), m); return out

def spaced(d, cx, y, t, font, fill, track):
    ws = [d.textlength(ch, font=font) for ch in t]; tw = sum(ws) + track * (len(t) - 1); x = cx - tw / 2
    for ch, w in zip(t, ws): d.text((x, y), ch, font=font, fill=fill); x += w + track

def card(gen, el, rune, sp):
    c = EC[el]; art = Image.open(f'{gen}/C_{el.lower()}_{sp}.png').convert('RGBA')
    img = ImageOps.fit(art, (W, H), centering=(0.5, 0.42))
    sh = Image.new('RGBA', (W, H), (0, 0, 0, 0)); sd = ImageDraw.Draw(sh)
    for y in range(H - 300, H): sd.line([(0, y), (W, y)], fill=(6, 6, 14, int(240 * min(1, (y - (H - 300)) / 200) ** 1.1)))
    for y in range(0, 140): sd.line([(0, y), (W, y)], fill=(6, 6, 14, int(150 * (1 - y / 140))))
    img.alpha_composite(sh); d = ImageDraw.Draw(img)
    d.rounded_rectangle((10, 10, W - 11, H - 11), 22, outline=(212, 168, 67), width=3)
    d.rounded_rectangle((18, 18, W - 19, H - 19), 16, outline=c + (200,), width=2)
    # the big word = the ELEMENT; a thin element-colour rule above it; no rune/state name
    f = F(SERIF, 62); word = el.upper(); y = H - 222
    d.line([(W / 2 - 70, y - 14), (W / 2 + 70, y - 14)], fill=c + (230,), width=3)
    glow = Image.new('RGBA', (W, H), (0, 0, 0, 0)); spaced(ImageDraw.Draw(glow), W / 2, y, word, f, c + (255,), 10)
    img.alpha_composite(glow.filter(ImageFilter.GaussianBlur(9)))
    spaced(d, W / 2, y, word, f, light(c, 0.72), 10)
    ch = chip(rune, el, 112); img.alpha_composite(ch, (26, 26)); img.alpha_composite(ch.rotate(180), (W - 26 - 112, H - 26 - 112))
    return mask_round(img, 22)

if __name__ == '__main__':
    gen, out, old = sys.argv[1:4]
    CW, CH, SMW, SMH, PAD = 250, 350, 96, 132, 24
    cards = [card(gen, *k) for k in CARDS]
    SW = PAD + 6 * (CW + PAD); SH = 1160
    sheet = Image.new('RGB', (SW, SH), (22, 19, 30)); d = ImageDraw.Draw(sheet)
    d.text((PAD, 20), 'M359 Magii cards: C (Living Light) revised, 12-02', font=F(SANS, 28), fill=(240, 225, 190))
    for i, t in enumerate(["Alex's notes: (a) better corner runes  (b) the ELEMENT is the big word  (c) no state / rune name on the card.",
                           'Colours = canon lock (Magii efd99d8): Mana violet, Storm gold, Earth green, Water blue.',
                           'Corner = the canon letter glyph, shape unchanged (element frame + state mark), set on a Blankstone chip with an element rim, '
                           'trace 1.5x thicker, lit.',
                           'Art = locked base forms (kontext-pro, commercial).']):
        d.text((PAD, 58 + i * 22), t, font=F(SANS_R, 17), fill=(185, 175, 165))
    y = 156
    for i, ((el, rune, sp), cimg) in enumerate(zip(CARDS, cards)):
        x = PAD + i * (CW + PAD); sm = cimg.resize((CW, CH), Image.LANCZOS); sheet.paste(sm, (x, y), sm)
        d.text((x, y + CH + 8), f'{el} {rune} ({sp})', font=F(SANS_R, 15), fill=(150, 142, 135))
    y += CH + 44
    d.text((PAD, y), "At the table's real size (96 x 132), a hand on the dark felt. The two Barrier cards = one rune, read by the corner glyph.",
           font=F(SANS, 18), fill=(230, 200, 140)); y += 34
    felt = Image.new('RGB', (SW - 2 * PAD, 190), (14, 12, 22)); fd = ImageDraw.Draw(felt)
    for r in range(260, 0, -4): fd.ellipse((felt.width / 2 - r * 3, 95 - r, felt.width / 2 + r * 3, 95 + r), fill=(14 + (260 - r) // 18, 12 + (260 - r) // 30, 22 + (260 - r) // 10))
    for i, cimg in enumerate(cards):
        sm = cimg.resize((SMW, SMH), Image.LANCZOS); felt.paste(sm, (felt.width // 2 - 3 * (SMW + 14) + i * (SMW + 14), 29), sm)
    sheet.paste(felt, (PAD, y)); y += 190 + 30
    d.text((PAD, y), 'Before (C, 12-01 sheet): rune name big, element small, plain white glyph, old Storm blue / Earth brown.', font=F(SANS, 18), fill=(230, 200, 140)); y += 32
    o = Image.open(old).convert('RGB'); crop = o.crop((24, 1390, 1100, 1740))
    crop = crop.resize((int(crop.width * 0.62), int(crop.height * 0.62)), Image.LANCZOS); sheet.paste(crop, (PAD, y))
    big = cards[0].resize((180, 252), Image.LANCZOS); bx = PAD + crop.width + 60
    d.text((bx, y - 2), 'After, same card:', font=F(SANS_R, 15), fill=(185, 175, 165)); sheet.paste(big, (bx, y + 20), big)
    chips = [chip(r, e, 64) for e, r, _ in CARDS]
    cx = bx + 220; d.text((cx, y - 2), 'Corner chips at 64 px:', font=F(SANS_R, 15), fill=(185, 175, 165))
    for i, ch in enumerate(chips): sheet.paste(ch, (cx + (i % 3) * 78, y + 24 + (i // 3) * 84), ch)
    sheet.save(f'{out}/cards.png'); sheet.save(f'{out}/cards.jpg', quality=90); print(sheet.size)
