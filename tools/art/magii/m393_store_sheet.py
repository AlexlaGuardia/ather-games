"""M393 s2: verify the Play listing proposals' pixel specs and compose sheet.jpg for Alex.
Flattens the feature graphics to RGB in place (Play refuses alpha on the feature graphic).
  python3 tools/art/magii/m393_store_sheet.py docs/looks/m393-s2-2026-12-07"""
import sys, glob, os
from PIL import Image, ImageDraw

root = sys.argv[1]
art, scr = f'{root}/art', f'{root}/screens'
bad = []

def check(path, size, mode_ok):
    im = Image.open(path)
    ok = im.size == size and im.mode in mode_ok and os.path.getsize(path) <= 1024 * 1024 * (1 if 'icon' in path else 8)
    print(('PASS' if ok else 'FAIL'), path, im.size, im.mode, os.path.getsize(path), 'B')
    if not ok: bad.append(path)

# s8: THE upload set (mobile/magi/store): one feature graphic = Alex's 12-07 pick (s7 feature 7, dusk meadow), feature 1
# kept as fallback only, icon A, the s2 screenshots + SIGNED listing text. Each must be byte-identical to its picked source.
#   python3 tools/art/magii/m393_store_sheet.py mobile/magi/store docs/looks/m393-s8-2026-12-07/store-sheet.jpg
if os.path.exists(f'{root}/feature-graphic-1024x500.png'):
    import hashlib
    sha = lambda p: hashlib.sha256(open(p, 'rb').read()).hexdigest()
    PICK = {'feature-graphic-1024x500.png': 'docs/looks/m393-s7-2026-12-07/art/feature-7-1024x500.png',
            'fallback/feature-1-1024x500.png': 'docs/looks/m393-s2-2026-12-07/art/feature-1-1024x500.png',
            'icon-512.png': 'docs/looks/m393-s2-2026-12-07/art/icon-a-512.png'}
    for k in ('title', 'short-description', 'full-description'):
        PICK[f'listing/{k}.txt'] = f'docs/looks/m393-s2-2026-12-07/listing/{k}.txt'
    for f in sorted(glob.glob('docs/looks/m393-s2-2026-12-07/screens/*.png')):
        PICK[f'screenshots/{os.path.basename(f)}'] = f
    have = sorted(os.path.relpath(p, root) for p in glob.glob(f'{root}/**/*', recursive=True) if os.path.isfile(p))
    for rel, src in PICK.items():
        ok = os.path.exists(f'{root}/{rel}') and sha(f'{root}/{rel}') == sha(src)
        print('PASS' if ok else 'FAIL', rel, '== picked', src)
        if not ok: bad.append(rel)
    extra = [h for h in have if h not in PICK]
    if extra: bad.append(f'unpicked files in the upload set {extra}')
    check(f'{root}/icon-512.png', (512, 512), ('RGBA',))
    for f in (f'{root}/feature-graphic-1024x500.png', f'{root}/fallback/feature-1-1024x500.png'):
        check(f, (1024, 500), ('RGB',))                                                    # Play: no alpha
    shots = sorted(glob.glob(f'{root}/screenshots/*.png'))
    for f in shots: check(f, (1080, 1920), ('RGB', 'RGBA'))
    if not 2 <= len(shots) <= 8: bad.append(f'{len(shots)} screenshots (Play: 2-8)')
    for k, cap in (('title', 30), ('short-description', 80), ('full-description', 4000)):
        n = len(open(f'{root}/listing/{k}.txt', encoding='utf-8').read().strip())
        print('PASS' if 0 < n <= cap else 'FAIL', f'listing/{k}.txt', n, '/', cap, 'chars')
        if not 0 < n <= cap: bad.append(k)
    if len(sys.argv) > 2:
        BG, INK = (24, 22, 30), (212, 168, 67)
        sheet = Image.new('RGB', (1900, 1060), BG); d = ImageDraw.Draw(sheet)
        d.text((30, 14), 'M393 s8: the Play upload set (mobile/magi/store). Feature graphic = 7 dusk meadow (Alex 12-07); feature 1 = fallback only', fill=INK)
        sheet.paste(Image.open(f'{root}/feature-graphic-1024x500.png').convert('RGB'), (30, 40))
        d.text((30, 546), 'feature-graphic-1024x500.png  (THE feature graphic, 1:1)', fill=INK)
        ic = Image.open(f'{root}/icon-512.png').convert('RGBA').resize((300, 300), Image.LANCZOS); sheet.paste(ic, (1090, 40), ic)
        d.text((1090, 346), 'icon-512.png (icon A)', fill=INK)
        fb = Image.open(f'{root}/fallback/feature-1-1024x500.png').convert('RGB').resize((410, 200), Image.LANCZOS)
        sheet.paste(fb, (1440, 40)); d.text((1440, 246), 'fallback/feature-1 (fallback only)', fill=INK)
        sw = 1840 // max(1, len(shots))
        for i, f in enumerate(shots):
            h = int(sw * 1920 / 1080) - 8
            h = min(h, 470)
            im = Image.open(f).convert('RGB').resize((int(h * 1080 / 1920), h), Image.LANCZOS)
            sheet.paste(im, (30 + i * sw, 570)); d.text((30 + i * sw, 570 + h + 4), os.path.basename(f)[:-4], fill=INK)
        os.makedirs(os.path.dirname(sys.argv[2]), exist_ok=True)
        sheet.save(sys.argv[2], quality=88); print('sheet', sys.argv[2], sheet.size)
    print('ALL PASS' if not bad else f'FAIL {bad}')
    sys.exit(1 if bad else 0)

for f in glob.glob(f'{art}/feature-*.png'):
    im = Image.open(f)
    if im.mode != 'RGB': im.convert('RGB').save(f, optimize=True)
for f in glob.glob(f'{art}/icon-*.png') + glob.glob(f'{art}/adaptive-*.png'):   # Play: the icon is a 32-bit PNG
    im = Image.open(f)
    if im.mode != 'RGBA': im.convert('RGBA').save(f, optimize=True)
for f in sorted(glob.glob(f'{art}/icon-*.png')): check(f, (512, 512), ('RGBA',))       # Play: 32-bit PNG
for f in sorted(glob.glob(f'{art}/adaptive-*.png')): check(f, (432, 432), ('RGBA',))
for f in sorted(glob.glob(f'{art}/feature-*.png')): check(f, (1024, 500), ('RGB',))     # Play: no alpha
shots = sorted(glob.glob(f'{scr}/*.png'))
for f in shots: check(f, (1080, 1920), ('RGB', 'RGBA'))
if glob.glob(f'{art}/icon-*.png') and not 2 <= len(shots) <= 8: bad.append(f'{len(shots)} screenshots (Play: 2-8)')

# s6: a features-only round (no icons, no screenshots) -> a 2-column grid of every feature graphic, at Play's 1024 x 500
feats = sorted(glob.glob(f'{art}/feature-*.png'))
if not glob.glob(f'{art}/icon-*.png') and not shots:
    cols, fw, fh = 2, 900, 440; rows = (len(feats) + 1) // cols
    sheet = Image.new('RGB', (60 + cols * (fw + 30), 50 + rows * (fh + 40)), (24, 22, 30)); d = ImageDraw.Draw(sheet)
    d.text((30, 14), f'M393 Play feature graphic variants (1024 x 500, RGB, no text but the title). {os.path.basename(root)}', fill=(212, 168, 67))
    for i, f in enumerate(feats):
        x, y = 30 + (i % cols) * (fw + 30), 40 + (i // cols) * (fh + 40)
        sheet.paste(Image.open(f).convert('RGB').resize((fw, fh), Image.LANCZOS), (x, y))
        d.text((x, y + fh + 6), os.path.basename(f)[:-4].replace('-1024x500', ''), fill=(212, 168, 67))
    sheet.save(f'{root}/sheet.jpg', quality=90)
    print('sheet', f'{root}/sheet.jpg', sheet.size)
    print('ALL PASS' if not bad and feats else f'FAIL {bad or "no features"}')
    sys.exit(1 if bad or not feats else 0)

# sheet: row 1 icons (512 + a 96 px + a circle-masked 96 px launcher view), row 2 features, row 3 screenshots
BG, INK = (24, 22, 30), (212, 168, 67)
W = 1900
sheet = Image.new('RGB', (W, 1450), BG)
d = ImageDraw.Draw(sheet)
d.text((30, 14), 'M393 s2 Play listing proposals (nothing uploaded). Icons A / B / C, feature 1 / 2, screenshots 01-07 (1080x1920, prod /magi)', fill=INK)
x = 30
for k in 'abc':
    ic = Image.open(f'{art}/icon-{k}-512.png').convert('RGBA')
    big = ic.resize((400, 400), Image.LANCZOS); sheet.paste(big, (x, 40), big)
    small = ic.resize((96, 96), Image.LANCZOS); sheet.paste(small, (x + 410, 40), small)
    m = Image.new('L', (96, 96), 0); ImageDraw.Draw(m).ellipse((0, 0, 95, 95), fill=255)
    sheet.paste(small, (x + 410, 150), m)
    d.text((x, 446), f'icon {k.upper()}  (512 / 96 / launcher circle)', fill=INK)
    x += 620
y = 480
fx = 30
for n in '12':
    fg = Image.open(f'{art}/feature-{n}-1024x500.png').convert('RGB').resize((900, 440), Image.LANCZOS)
    sheet.paste(fg, (fx, y)); d.text((fx, y + 446), f'feature {n}  (1024 x 500)', fill=INK)
    fx += 930
y = 960
sw = (W - 60) // max(1, len(shots))
for i, f in enumerate(shots):
    im = Image.open(f).convert('RGB'); h = int(sw * 1920 / 1080) - 8
    sheet.paste(im.resize((sw - 8, h), Image.LANCZOS), (30 + i * sw, y))
    d.text((30 + i * sw, y + h + 4), os.path.basename(f)[:-4], fill=INK)
sheet.save(f'{root}/sheet.jpg', quality=88)
print('sheet', f'{root}/sheet.jpg', sheet.size)
print('ALL PASS' if not bad else f'FAIL {bad}')
sys.exit(1 if bad else 0)
