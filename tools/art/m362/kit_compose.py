"""M362 s2: slice + compose the PACK kit (renders from kit_render.py) into the judge sheet.
  python3 tools/art/m362/kit_compose.py
Writes docs/looks/m362-kit-2026-12-02/: kit/ (9-slice pieces, slot states, plaque, icons), mock-1280.png, sheet.jpg.
The mock is a PIL composite over the prod 1280x800 Bag shot (s1's today/screen-bag.png): new frame + plaque + slots + 4 redone
icons; the remaining icons are lifted from the prod shot; prod text is multiplied onto the new paper. A mock, not game code."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops
import numpy as np

ROOT = Path(__file__).resolve().parents[3]
D = ROOT / 'docs/looks/m362-kit-2026-12-02'; R = D / 'render'; K = D / 'kit'; K.mkdir(parents=True, exist_ok=True)
PROD = ROOT / 'docs/looks/m362-pack-ui-2026-12-01/today/screen-bag.png'
SERIF = '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'
SANS = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
CUT = 144  # 9-slice inset at the 1024 render

# ---- 1. frame -> 9 pieces
frame = Image.open(R / 'frame.png').convert('RGBA'); F = frame.size[0]
xs = [(0, CUT), (CUT, F - CUT), (F - CUT, F)]
names = [['tl', 't', 'tr'], ['l', 'c', 'r'], ['bl', 'b', 'br']]
pieces = {}
for j, (y0, y1) in enumerate(xs):
    for i, (x0, x1) in enumerate(xs):
        p = frame.crop((x0, y0, x1, y1)); pieces[names[j][i]] = p; p.save(K / f'frame-{names[j][i]}.png')


def nine(w, h, s):
    """draw the frame at w x h with corners scaled by s (CSS border-image: stretch)"""
    c = round(CUT * s); out = Image.new('RGBA', (w, h))
    sz = {'tl': (c, c), 'tr': (c, c), 'bl': (c, c), 'br': (c, c), 't': (w - 2 * c, c), 'b': (w - 2 * c, c),
          'l': (c, h - 2 * c), 'r': (c, h - 2 * c), 'c': (w - 2 * c, h - 2 * c)}
    at = {'tl': (0, 0), 't': (c, 0), 'tr': (w - c, 0), 'l': (0, c), 'c': (c, c), 'r': (w - c, c),
          'bl': (0, h - c), 'b': (c, h - c), 'br': (w - c, h - c)}
    for k in sz:
        out.alpha_composite(pieces[k].resize(sz[k], Image.LANCZOS), at[k])
    return out


# ---- 2. slot tiles: crop around the well, feather the paper margin to alpha
def slot_tile(state):
    im = Image.open(R / f'slot-{state}.png').convert('RGBA'); n = im.size[0]
    m = 10; im = im.crop((m, m, n - m, n - m)); n = im.size[0]
    mask = Image.new('L', (n, n), 0); ImageDraw.Draw(mask).rounded_rectangle((7, 7, n - 8, n - 8), radius=22, fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(4))
    if state == 'selected':  # ember glow just outside the rim
        glow = Image.new('L', (n, n), 0); ImageDraw.Draw(glow).rounded_rectangle((9, 9, n - 10, n - 10), radius=20, outline=255, width=6)
        glow = glow.filter(ImageFilter.GaussianBlur(5))
        g = Image.new('RGBA', (n, n), (255, 122, 34, 0)); g.putalpha(glow.point(lambda v: int(v * 0.7)))
        im.putalpha(mask); base = Image.new('RGBA', (n, n)); base.alpha_composite(g); base.alpha_composite(im); im = base
    else:
        im.putalpha(mask)
    im.save(K / f'slot-{state}.png'); return im


slots = {s: slot_tile(s) for s in ('empty', 'hover', 'selected')}
icons = {k: Image.open(R / f'icon-{k}.png').convert('RGBA') for k in ('shard', 'dinloid', 'glaze', 'note')}
for k, v in icons.items():
    bb = v.getbbox(); v = v.crop(bb); icons[k] = v; v.save(K / f'icon-{k}.png')
plaque = Image.open(R / 'plaque.png').convert('RGBA'); plaque = plaque.crop(plaque.getbbox()); plaque.save(K / 'plaque.png')


def fit(im, box):
    w, h = im.size; s = min(box / w, box / h); return im.resize((max(1, round(w * s)), max(1, round(h * s))), Image.LANCZOS)


# ---- 3. the mock over the prod 1280 Bag shot
prod = Image.open(PROD).convert('RGBA')
SX = [418 + i * 63.43 for i in range(8)]; SY = [271.5, 368.5, 428.5, 488.5]
BG = np.array([240, 229, 203], dtype=np.float32)
SLOT_BG = np.array(prod.convert('RGB').getpixel((int(418 + 4 * 63.43), 368)), dtype=np.float32)


def lift_icon(cx, cy):
    """an old icon out of a prod slot: crop the slot inside, key the slot paper to alpha"""
    a = np.array(prod.crop((int(cx - 23), int(cy - 23), int(cx + 23), int(cy + 23))).convert('RGB')).astype(np.float32)
    ref = SLOT_BG; d = np.sqrt(((a - ref) ** 2).sum(-1))
    al = np.clip((d - 18) * 8, 0, 255).astype(np.uint8)
    edge = np.zeros_like(al); edge[4:-4, 4:-4] = 255; al = np.minimum(al, edge)
    out = Image.fromarray(np.dstack([a.astype(np.uint8), al]), 'RGBA')
    # drop slot index digits (top-left) and counts (bottom-right): mock draws its own
    dr = ImageDraw.Draw(out); dr.rectangle((0, 0, 13, 14), fill=(0, 0, 0, 0)); dr.rectangle((27, 31, 46, 46), fill=(0, 0, 0, 0))
    return out


mock = prod.copy()
OX0, OY0, OX1, OY1 = 312, 84, 968, 728
S = 0.5
mock.alpha_composite(nine(OX1 - OX0, OY1 - OY0, S), (OX0, OY0))
# prod content (text, tabs, info box) multiplied onto the new paper; its cream divided out first so it reads as ink
CB = (378, 142, 902, 676)
c = np.array(prod.crop(CB).convert('RGB')).astype(np.float32)
ink = np.clip(c / BG, 0, 1)
under = np.array(mock.crop(CB).convert('RGB')).astype(np.float32) / 255
mul = Image.fromarray((ink * under * 255).astype(np.uint8), 'RGB').convert('RGBA')
mock.alpha_composite(mul, CB[:2])
counts = {0: 12, 2: 8, 3: 6, 4: 4, 5: 2, 6: 9, 7: 7, 8: 5, 9: 3}
redo = {1: 'shard', 3: 'dinloid', 8: 'glaze', 11: 'note'}
num_f = ImageFont.truetype(SANS, 12); idx_f = ImageFont.truetype(SANS, 9)
dr = ImageDraw.Draw(mock)
k = 0
for r, cy in enumerate(SY):
    for i, cx in enumerate(SX):
        st = 'selected' if k == 3 else 'hover' if k == 9 else 'empty'
        t = slots[st].resize((62, 62), Image.LANCZOS); mock.alpha_composite(t, (round(cx - 31), round(cy - 31)))
        if k < 12:
            ic = fit(icons[redo[k]], 40) if k in redo else lift_icon(cx, cy)
            mock.alpha_composite(ic, (round(cx - ic.size[0] / 2), round(cy - ic.size[1] / 2)))
        if r == 0:
            dr.text((cx - 21, cy - 23), str(i + 1), font=idx_f, fill=(92, 64, 36))
        if k in counts:
            tx = str(counts[k]); dr.text((cx + 21, cy + 21), tx, font=num_f, fill=(255, 243, 220), anchor='rb', stroke_width=2, stroke_fill=(52, 32, 16))
        k += 1
# plaque + burned title
pq = plaque.resize((210, round(210 * plaque.size[1] / plaque.size[0])), Image.LANCZOS)
px, py = 640 - pq.size[0] // 2, OY0 - pq.size[1] // 2 + 6
mock.alpha_composite(pq, (px, py))
tf = ImageFont.truetype(SERIF, 26)
dr.text((640, py + pq.size[1] // 2 + 1), 'Bag', font=tf, fill=(255, 226, 180, 90), anchor='mm')
dr.text((640, py + pq.size[1] // 2), 'Bag', font=tf, fill=(46, 24, 10), anchor='mm')
close = prod.crop((892, 95, 936, 139)); cm = Image.new('L', close.size, 0); ImageDraw.Draw(cm).ellipse((2, 2, 41, 41), fill=255)
close.putalpha(cm); mock.alpha_composite(close, (OX1 - 30, OY0 - 12))
mock.convert('RGB').save(D / 'mock-1280.png')

# ---- 4. the sheet
W = 1700; sheet = Image.new('RGB', (W, 1640), (34, 28, 24)); sd = ImageDraw.Draw(sheet)
H1 = ImageFont.truetype(SANS, 26); H2 = ImageFont.truetype(SANS, 17); T = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 14)
sd.text((30, 20), 'M362 s2  PACK kit off A (Carved Hearth pushed all the way), pre-rendered in Blender', font=H1, fill=(240, 226, 200))
sd.text((30, 56), 'Commercial-safe (Blender only, no image model). Frame = 9-slice (CSS border-image), slot = 3 states, 4 icons redone. Text stays live HTML.', font=T, fill=(200, 184, 160))
checker = Image.new('RGB', (16, 16), (70, 62, 56)); ImageDraw.Draw(checker).rectangle((0, 0, 7, 7), fill=(90, 80, 72)); ImageDraw.Draw(checker).rectangle((8, 8, 15, 15), fill=(90, 80, 72))


def on_check(im):
    bg = Image.new('RGB', im.size)
    for y in range(0, im.size[1], 16):
        for x in range(0, im.size[0], 16):
            bg.paste(checker, (x, y))
    bg = bg.convert('RGBA'); bg.alpha_composite(im); return bg.convert('RGB')


# 1 frame full + exploded
y = 92
sd.text((30, y), '1  FRAME (1024 render) + its 9 slices', font=H2, fill=(255, 190, 120))
sheet.paste(on_check(frame.resize((360, 360), Image.LANCZOS)), (30, y + 28))
ex = 400; g = 8; sc = 360 / 1024
for j in range(3):
    for i in range(3):
        p = pieces[names[j][i]]; p = p.resize((max(1, round(p.size[0] * sc)), max(1, round(p.size[1] * sc))), Image.LANCZOS)
        px = ex + [0, round(CUT * sc) + g, round((F - CUT) * sc) + 2 * g][i]; py = y + 28 + [0, round(CUT * sc) + g, round((F - CUT) * sc) + 2 * g][j]
        sheet.paste(on_check(p.convert('RGBA')), (px, py))
# 2 slots
x2 = 820
sd.text((x2, y), '2  SLOT: empty / hover / selected (2x)', font=H2, fill=(255, 190, 120))
for i, s in enumerate(('empty', 'hover', 'selected')):
    t = slots[s].resize((124, 124), Image.LANCZOS); sheet.paste(on_check(t), (x2 + i * 140, y + 28)); sd.text((x2 + i * 140 + 30, y + 156), s, font=T, fill=(220, 206, 184))
sd.text((x2, y + 190), 'PLAQUE (title stays live text, burned look)', font=H2, fill=(255, 190, 120))
sheet.paste(on_check(fit(plaque, 260)), (x2, y + 218))
# 3 icons
y3 = y + 322
sd.text((x2, y3), '3  ICONS: today (prod, lifted) -> kit, at 2x and at slot size', font=H2, fill=(255, 190, 120))
names_i = [('Raw Mana Shard', 'shard', 1), ('Dinloid', 'dinloid', 3), ('Golden Glaze', 'glaze', 8), ('a note from Kael', 'note', 11)]
for n, (label, key, k) in enumerate(names_i):
    cx, cy = SX[k % 8], SY[k // 8]
    old = prod.crop((int(cx - 27), int(cy - 27), int(cx + 27), int(cy + 27))).resize((96, 96), Image.LANCZOS)
    bx = x2 + n * 215; by = y3 + 28
    sheet.paste(old.convert('RGB'), (bx, by))
    t = slots['empty'].resize((124, 124), Image.LANCZOS).copy(); ic = fit(icons[key], 80); t.alpha_composite(ic, (62 - ic.size[0] // 2, 62 - ic.size[1] // 2))
    sheet.paste(on_check(t.resize((96, 96), Image.LANCZOS)), (bx + 104, by))
    small = slots['empty'].resize((62, 62), Image.LANCZOS).copy(); ic = fit(icons[key], 40); small.alpha_composite(ic, (31 - ic.size[0] // 2, 31 - ic.size[1] // 2))
    sheet.paste(on_check(small), (bx + 104 + 17, by + 104))
    sd.text((bx, by + 172), label, font=T, fill=(220, 206, 184))
# 4 today vs mock, 1:1 panel crops
y4 = 640
sd.text((30, y4), '4  TODAY (prod 1280x800 Bag) vs KIT MOCK at 1:1. Mock: slot 4 = selected, slot 10 = hover. Other icons lifted from prod.', font=H2, fill=(255, 190, 120))
crop = (300, 64, 980, 744)
sheet.paste(prod.crop(crop).convert('RGB'), (30, y4 + 34))
sheet.paste(mock.crop(crop).convert('RGB'), (30 + 680 + 30 + 260, y4 + 34))
sd.text((40, y4 + 34 + 680 + 8), 'TODAY', font=H2, fill=(220, 206, 184))
sd.text((1000, y4 + 34 + 680 + 8), 'KIT (mock)', font=H2, fill=(220, 206, 184))
ac = Image.open(ROOT / 'docs/looks/m362-pack-ui-2026-12-01/a-carved-hearth.png').convert('RGB')
ac = fit(ac, 240); sheet.paste(ac, (30 + 680 + 10, y4 + 34 + 200)); sd.text((30 + 680 + 10, y4 + 34 + 180), 'target: A (s1)', font=T, fill=(200, 184, 160))
sheet = sheet.crop((0, 0, W, y4 + 34 + 680 + 40))
sheet.save(D / 'sheet.jpg', quality=90)
print('ok', sheet.size)
