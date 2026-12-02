"""M359 s1c sheets: concepts.jpg (element directions A/B/C + rune frames R1/R2/R3), icons.jpg (the picked set at 32 + 96 px,
and 24 px), card-mock.jpg (C rev cards: ELEMENT title in a black outline, no translucent band, new emblems in the corners).
  python3 emblems_compose.py OUTDIR GENDIR     (GENDIR = the C rev kontext-pro art, card_rev_gen.py)"""
import io, sys
from pathlib import Path
import cairosvg
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageOps
from emblems import ELS, RUNES, EC, EL_OF
from card_rev_gen import CARDS

SANS = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
SANS_R = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
SERIF = '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'
F = lambda p, s: ImageFont.truetype(p, s)
BGC, TXT, SUB = (22, 19, 30), (240, 225, 190), (175, 168, 160)
FELT = (30, 24, 40)
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def png(path, px):
    return Image.open(io.BytesIO(cairosvg.svg2png(url=str(path), output_width=px, output_height=px))).convert('RGBA')


def head(d, title, lines, x=24, y=18):
    d.text((x, y), title, font=F(SANS, 28), fill=TXT); y += 42
    for t in lines: d.text((x, y), t, font=F(SANS_R, 17), fill=SUB); y += 23
    return y + 8


def concepts(out):
    C = out / 'concepts'; W = 1700
    img = Image.new('RGB', (W, 1240), BGC); d = ImageDraw.Draw(img)
    y = head(d, 'M359 emblems: concepts, 12-02', [
        'Element motif = the canon ELEMENT MARK (letter-glyphs.md: Mana closed ring, Storm broken zigzag arc, Earth square block, Water wave line).',
        'Colours = Magii lock: Mana violet, Storm gold, Earth green, Water blue. All code-drawn SVG (no image model). Shown at 96 px and 32 px.',
        'A MARK = the mark alone, lit, on a dark medallion.  B SEAL = a Blankstone coin, the mark inlaid in gem.  C GEM = the mark round the canon gem icon.'])
    d.text((24, y), '1  ELEMENT emblems (A / B / C per element)', font=F(SANS, 20), fill=(240, 190, 110)); y += 34
    colw = (W - 48) // 4
    for i, el in enumerate(ELS):
        x0 = 24 + i * colw
        d.text((x0, y), el.capitalize(), font=F(SANS, 18), fill=rgb(EC[el]))
        for j, k in enumerate('ABC'):
            x = x0 + j * 132
            img.paste(png(C / f'element-{el}-{k}.svg', 96), (x, y + 30), png(C / f'element-{el}-{k}.svg', 96))
            s = png(C / f'element-{el}-{k}.svg', 32); img.paste(s, (x + 32, y + 136), s)
            d.text((x + 42, y + 176), k, font=F(SANS, 15), fill=SUB)
    y += 220
    d.text((24, y), '2  RUNE corner frames: the canon letter glyph (paths unchanged), frame tinted by its element column', font=F(SANS, 20), fill=(240, 190, 110)); y += 30
    d.text((24, y), 'R1 CHIP = dark rounded square, element rim.  R2 MEDALLION = dark disc, element rim + 4 studs.  R3 BLANKSTONE = the letter\'s own grey slab, element rim.',
           font=F(SANS_R, 17), fill=SUB); y += 34
    sample = ['barrier', 'lightning', 'stone', 'freeze', 'star', 'static', 'magma', 'mist']
    for row, k in enumerate(('R1', 'R2', 'R3')):
        d.text((24, y + 36), k, font=F(SANS, 22), fill=TXT)
        for i, r in enumerate(sample):
            x = 90 + i * 196
            b = png(C / f'rune-{r}-{k}.svg', 96); img.paste(b, (x, y), b)
            s = png(C / f'rune-{r}-{k}.svg', 32); img.paste(s, (x + 110, y + 32), s)
            s = png(C / f'rune-{r}-{k}.svg', 24); img.paste(s, (x + 152, y + 36), s)
            if row == 0: d.text((x, y - 2 + 98), f'{r} ({EL_OF[r]})', font=F(SANS_R, 13), fill=SUB)
        y += 130 if row == 0 else 118
    y += 10
    d.text((24, y), '3  On a card corner at table size (96 x 132): element B vs A vs C, rune R1 / R2 / R3', font=F(SANS, 20), fill=(240, 190, 110)); y += 34
    felt = Image.new('RGB', (W - 48, 190), FELT); img.paste(felt, (24, y)); x = 60
    gen = GEN
    for k_el, k_r in (('A', 'R1'), ('B', 'R1'), ('C', 'R1'), ('B', 'R2'), ('B', 'R3'), ('A', 'R2')):
        for el, rune, sp in (('Storm', 'Lightning', 'fox'), ('Water', 'Freeze', 'waterbear')):
            c = card_face(gen, el, rune, sp, 500, 700, k_el, k_r, src=C, layout='both').resize((96, 132), Image.LANCZOS)
            img.paste(c, (x, y + 18), c); x += 102
        d.text((x - 170, y + 158), f'seal {k_el} + rune {k_r}', font=F(SANS_R, 14), fill=SUB); x += 50
    img = img.crop((0, 0, W, y + 206)); img.save(out / 'concepts.jpg', quality=90)


def icons(out):
    I = out / 'icons'; W = 1700
    img = Image.new('RGB', (W, 1180), BGC); d = ImageDraw.Draw(img)
    y = head(d, 'M359 emblems: the icon set (pick = element B SEAL, rune R1 CHIP), 12-02', [
        'icons/element-<el>.svg + icons/rune-<rune>.svg, 32x32 viewBox like public/open/icons. Not wired anywhere yet.',
        'Rune glyph = the letter-*.svg paths unchanged (lit in the rune\'s own canon colour); the frame carries the element colour. 96 px, 32 px, 24 px.'])
    d.text((24, y), 'ELEMENTS', font=F(SANS, 20), fill=(240, 190, 110)); y += 32
    for i, el in enumerate(ELS):
        x = 24 + i * 300
        b = png(I / f'element-{el}.svg', 96); img.paste(b, (x, y), b)
        s = png(I / f'element-{el}.svg', 32); img.paste(s, (x + 112, y + 32), s)
        s = png(I / f'element-{el}.svg', 24); img.paste(s, (x + 156, y + 36), s)
        d.text((x + 196, y + 38), el.capitalize(), font=F(SANS, 18), fill=rgb(EC[el]))
    y += 124
    d.text((24, y), 'RUNES, one row per element column (rune matrix order: Solid, Compact, Expanding, Ignite, Flow, Scatter, Bind)', font=F(SANS, 20), fill=(240, 190, 110)); y += 34
    for el in ELS:
        b = png(I / f'element-{el}.svg', 32); img.paste(b, (24, y + 32), b)
        for i, r in enumerate(RUNES[el]):
            x = 80 + i * 322
            b = png(I / f'rune-{r}.svg', 96); img.paste(b, (x, y), b)
            s = png(I / f'rune-{r}.svg', 32); img.paste(s, (x + 110, y + 18), s)
            s = png(I / f'rune-{r}.svg', 24); img.paste(s, (x + 152, y + 22), s)
            d.text((x + 110, y + 62), r.capitalize(), font=F(SANS, 16), fill=TXT)
        y += 116
    y += 6
    d.text((24, y), 'At 32 px on the dark felt, and on the light Carved Hearth parchment (M362 kit)', font=F(SANS, 20), fill=(240, 190, 110)); y += 32
    for bg in (FELT, (226, 196, 140)):
        strip = Image.new('RGB', (W - 48, 52), bg); img.paste(strip, (24, y)); x = 40
        for el in ELS:
            s = png(I / f'element-{el}.svg', 32); img.paste(s, (x, y + 10), s); x += 40
        x += 20
        for el in ELS:
            for r in RUNES[el]:
                s = png(I / f'rune-{r}.svg', 32); img.paste(s, (x, y + 10), s); x += 40
            x += 14
        y += 60
    img = img.crop((0, 0, W, y + 16)); img.save(out / 'icons.jpg', quality=90)


# ── the card face (C rev, revised) ──────────────────────────────────────────────────────────────────────────────
def spaced(d, cx, y, t, font, fill, track, stroke=0, sfill=None):
    ws = [d.textlength(ch, font=font) for ch in t]; tw = sum(ws) + track * (len(t) - 1); x = cx - tw / 2
    for ch, w in zip(t, ws):
        d.text((x, y), ch, font=font, fill=fill, stroke_width=stroke, stroke_fill=sfill); x += w + track


def card_face(gen, el, rune, sp, W, H, k_el='B', k_r='R1', src=None, layout='runes'):
    c = rgb(EC[el.lower()]); lt = tuple(int(v + (255 - v) * .72) for v in c)
    art = Image.open(f'{gen}/C_{el.lower()}_{sp}.png').convert('RGBA')
    img = ImageOps.fit(art, (W, H), centering=(0.5, 0.42)); d = ImageDraw.Draw(img)   # NO dark band behind the word
    d.rounded_rectangle((10, 10, W - 11, H - 11), 22, outline=(212, 168, 67), width=3)
    d.rounded_rectangle((18, 18, W - 19, H - 19), 16, outline=c + (200,), width=2)
    f = F(SERIF, 62); y = H - 222
    spaced(d, W / 2, y, el.upper(), f, lt, 10, stroke=6, sfill=(0, 0, 0))          # ELEMENT in a black outline
    rp = (src / f'rune-{rune.lower()}-{k_r}.svg') if src else (OUT / 'icons' / f'rune-{rune.lower()}.svg')
    ep = (src / f'element-{el.lower()}-{k_el}.svg') if src else (OUT / 'icons' / f'element-{el.lower()}.svg')
    ch = png(rp, 112); img.alpha_composite(ch, (26, 26)); img.alpha_composite(ch.rotate(180), (W - 138, H - 138))
    if layout == 'both':
        e = png(ep, 84); img.alpha_composite(e, (W - 26 - 84 - 8, 40)); img.alpha_composite(e.rotate(180), (26 + 8, H - 40 - 84))
    m = Image.new('L', img.size, 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, W - 1, H - 1), 22, fill=255)
    o = Image.new('RGBA', img.size, (0, 0, 0, 0)); o.paste(img, (0, 0), m); return o


def mock(out, gen):
    W = 1700; CW, CH = 250, 350
    img = Image.new('RGB', (W, 1500), BGC); d = ImageDraw.Draw(img)
    y = head(d, 'M359 card mock: ELEMENT title in a black outline, no band behind it, new corner emblems', [
        "Alex 12-02: keep the big ELEMENT word, give it a black outline, remove the see-through background behind it; corner runes -> emblems that match in-game.",
        'Row 1 = rune emblem (R1 chip) top-left + bottom-right.  Row 2 = the same plus the element seal (B) in the other two corners.'])
    for layout in ('runes', 'both'):
        for i, (el, rune, sp) in enumerate(CARDS):
            c = card_face(gen, el, rune, sp, 500, 700, layout=layout).resize((CW, CH), Image.LANCZOS)
            img.paste(c, (24 + i * (CW + 24), y), c)
            d.text((24 + i * (CW + 24), y + CH + 6), f'{el} {rune} ({sp})', font=F(SANS_R, 15), fill=SUB)
        y += CH + 40
    d.text((24, y), 'At the table\'s real size (96 x 132) on the dark felt: chips only (left six) vs chips + seals (right six)', font=F(SANS, 20), fill=(240, 190, 110)); y += 32
    felt = Image.new('RGB', (W - 48, 172), FELT); img.paste(felt, (24, y)); x = 50
    for layout in ('runes', 'both'):
        for el, rune, sp in CARDS:
            c = card_face(gen, el, rune, sp, 500, 700, layout=layout).resize((96, 132), Image.LANCZOS)
            img.paste(c, (x, y + 20), c); x += 106
        x += 50
    y += 190
    d.text((24, y), 'Before (C rev, 12-02 sheet): glowing word over a dark see-through band, glyph chips', font=F(SANS, 20), fill=(240, 190, 110)); y += 30
    old = Image.open(REPO / 'docs/looks/m359-2026-12-02/cards.jpg').convert('RGB').crop((24, 158, 24 + 3 * 274, 505))
    img.paste(old.resize((old.width * 2 // 3, old.height * 2 // 3), Image.LANCZOS), (24, y)); y += old.height * 2 // 3 + 16
    img = img.crop((0, 0, W, y)); img.save(out / 'card-mock.jpg', quality=90)


REPO = Path(__file__).resolve().parents[3]
if __name__ == '__main__':
    OUT = Path(sys.argv[1]); GEN = sys.argv[2]
    concepts(OUT); icons(OUT); mock(OUT, GEN); print('sheets done')
