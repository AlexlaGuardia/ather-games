# BETA M544 s6b: PLACEHOLDER app icon + splash for the Voranyx Capacitor shell (mobile/voranyx). Code-drawn: a cyan
# coil ring (the screen accent #37e6ff) with a bright head bead on the life game's void (#04040a). Not final art: an
# Alex/sprites pass replaces it. Re-run: python3 tools/art/voranyx/m544_app_icon.py
import glob, math, os
from PIL import Image, ImageDraw, ImageFilter

RES = os.path.join(os.path.dirname(__file__), '../../../mobile/voranyx/android/app/src/main/res')
VOID, CYAN, HEAD = (4, 4, 10, 255), (55, 230, 255, 255), (232, 254, 255, 255)

def mark(size, mono=False, bg=True):
    s = size * 4
    im = Image.new('RGBA', (s, s), VOID if bg else (0, 0, 0, 0))
    glow = Image.new('RGBA', (s, s), (0, 0, 0, 0)); g = ImageDraw.Draw(glow)
    r, w = s * 0.24, s * 0.045  # inside the adaptive-icon safe zone (66 / 108)
    c = s / 2
    col = (255, 255, 255, 255) if mono else CYAN
    g.arc([c - r, c - r, c + r, c + r], 200, 520, fill=col, width=int(w))
    if not mono: im.alpha_composite(glow.filter(ImageFilter.GaussianBlur(s * 0.03)))
    im.alpha_composite(glow)
    a = math.radians(160); hx, hy, hr = c + r * math.cos(a), c + r * math.sin(a), w * 1.2
    ImageDraw.Draw(im).ellipse([hx - hr, hy - hr, hx + hr, hy + hr], fill=(255, 255, 255, 255) if mono else HEAD)
    return im.resize((size, size), Image.LANCZOS)

for f in glob.glob(f'{RES}/mipmap-*/*.png'):
    n, sz = os.path.basename(f), Image.open(f).size[0]
    if n == 'ic_launcher_background.png': im = Image.new('RGBA', (sz, sz), VOID)
    elif n == 'ic_launcher_foreground.png': im = mark(sz, bg=False)
    elif n == 'ic_launcher_monochrome.png': im = mark(sz, mono=True, bg=False)
    else:
        im = mark(sz)
        if n == 'ic_launcher_round.png':
            m = Image.new('L', (sz, sz), 0); ImageDraw.Draw(m).ellipse([0, 0, sz - 1, sz - 1], fill=255); im.putalpha(m)
    im.save(f)
for f in glob.glob(f'{RES}/drawable*/splash.png'):
    w, h = Image.open(f).size
    im = Image.new('RGBA', (w, h), VOID); m = mark(min(w, h) // 2, bg=False)
    im.alpha_composite(m, ((w - m.width) // 2, (h - m.height) // 2)); im.convert('RGB').save(f)
print('ok')
