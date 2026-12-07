"""M393 s8: the Magi Android splash (replaces the Capacitor default).

Icon A's own layers (docs/looks/m393-s2-2026-12-07/art/adaptive-a-{bg,fg}-432.png): the card-back night field with the
cursive M centred, no new art and no text. Writes every res/drawable*/splash.png at the size Capacitor generated
(port/land x 5 densities + the base drawable), RGB. Android 12+ draws its own system splash (the adaptive launcher icon
on windowSplashScreenBackground, set to @color/ic_launcher_background in values/styles.xml); these PNGs are what the
activity background shows before the WebView paints and the whole splash on Android 8-11.
Run: python3 tools/art/magii/m393_splash.py   (idempotent; asserts sizes, mode, centred glyph after writing)"""
import os, glob
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
ART = os.path.join(ROOT, 'docs/looks/m393-s2-2026-12-07/art')
RES = os.path.join(ROOT, 'mobile/magi/android/app/src/main/res')
EDGE, CENTRE = (14, 12, 24), (25, 21, 39)       # the adaptive bg's own corner / centre colours (#0E0C18 edge)
GLYPH = 0.42                                     # glyph box width as a share of the short side

fg = Image.open(f'{ART}/adaptive-a-fg-432.png').convert('RGBA')
glyph = fg.crop(fg.getchannel('A').getbbox())

def splash(w, h):
    s = min(w, h)
    # radial lift: centre colour fading to the edge colour, same feel as the icon's background layer
    small = Image.new('RGB', (64, 64))
    px = small.load()
    for y in range(64):
        for x in range(64):
            t = min(1.0, (((x - 31.5) / 32) ** 2 + ((y - 31.5) / 32) ** 2) ** 0.5)
            px[x, y] = tuple(round(CENTRE[i] + (EDGE[i] - CENTRE[i]) * t) for i in range(3))
    im = small.resize((w, h), Image.BICUBIC).convert('RGBA')
    gw = round(s * GLYPH); gh = round(gw * glyph.size[1] / glyph.size[0])
    g = glyph.resize((gw, gh), Image.LANCZOS)
    im.alpha_composite(g, ((w - gw) // 2, (h - gh) // 2))
    return im.convert('RGB')

paths = sorted(glob.glob(f'{RES}/drawable*/splash.png'))
assert len(paths) == 11, paths
for p in paths:
    w, h = Image.open(p).size
    splash(w, h).save(p, optimize=True)
    out = Image.open(p)
    gb = Image.eval(out.convert('L'), lambda v: 255 if v > 90 else 0).getbbox()     # the gold glyph's box
    cx, cy = (gb[0] + gb[2]) / 2, (gb[1] + gb[3]) / 2
    ok = out.size == (w, h) and out.mode == 'RGB' and abs(cx - w / 2) < 0.04 * w and abs(cy - h / 2) < 0.06 * h \
        and max(abs(a - b) for a, b in zip(out.getpixel((1, 1)), EDGE)) <= 3      # corner = the icon's edge colour
    print('PASS' if ok else 'FAIL', os.path.relpath(p, ROOT), out.size, out.mode, os.path.getsize(p), 'B', 'glyph', gb)
    assert ok
print('ALL PASS', len(paths))
