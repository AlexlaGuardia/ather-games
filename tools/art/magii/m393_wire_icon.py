"""M393 s4: wire icon A (classic card back, cursive M; Alex ruled 12-07) into the Magi Android shell.

Reads the s2 layers (docs/looks/m393-s2-2026-12-07/art) and writes mobile/magi/android/.../res:
  mipmap-<dpi>/ic_launcher_foreground.png  108 dp adaptive foreground (from adaptive-a-fg-432)
  mipmap-<dpi>/ic_launcher_background.png  108 dp adaptive background (from adaptive-a-bg-432)
  mipmap-<dpi>/ic_launcher_monochrome.png  108 dp themed-icon layer (fg alpha, white)
  mipmap-<dpi>/ic_launcher.png             48 dp legacy square (from icon-a-512)
  mipmap-<dpi>/ic_launcher_round.png       48 dp legacy round (bg+fg, 72 dp viewport, circle mask)
Run: python3 tools/art/magii/m393_wire_icon.py   (idempotent; asserts sizes + modes after writing)
"""
import os
from PIL import Image, ImageDraw

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
ART = os.path.join(ROOT, 'docs/looks/m393-s2-2026-12-07/art')
RES = os.path.join(ROOT, 'mobile/magi/android/app/src/main/res')
DPI = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}

fg = Image.open(f'{ART}/adaptive-a-fg-432.png').convert('RGBA')
bg = Image.open(f'{ART}/adaptive-a-bg-432.png').convert('RGBA')
sq = Image.open(f'{ART}/icon-a-512.png').convert('RGBA')
assert fg.size == bg.size == (432, 432) and sq.size == (512, 512)

comp = Image.alpha_composite(bg, fg)
view = comp.crop((72, 72, 360, 360))            # the 72 dp viewport of the 108 dp canvas (18 dp inset each side)
mono = Image.new('RGBA', fg.size, (255, 255, 255, 0))
mono.putalpha(fg.getchannel('A'))


def circle(im):
    s = 4 * im.size[0]
    m = Image.new('L', (s, s), 0)
    ImageDraw.Draw(m).ellipse((0, 0, s - 1, s - 1), fill=255)
    out = im.copy()
    out.putalpha(Image.composite(im.getchannel('A'), Image.new('L', im.size, 0), m.resize(im.size, Image.LANCZOS)))
    return out


written = []
for d, k in DPI.items():
    a, l = round(108 * k), round(48 * k)
    out = {
        'ic_launcher_foreground': fg.resize((a, a), Image.LANCZOS),
        'ic_launcher_background': bg.resize((a, a), Image.LANCZOS),
        'ic_launcher_monochrome': mono.resize((a, a), Image.LANCZOS),
        'ic_launcher': sq.resize((l, l), Image.LANCZOS),
        'ic_launcher_round': circle(view.resize((l, l), Image.LANCZOS)),
    }
    os.makedirs(f'{RES}/mipmap-{d}', exist_ok=True)
    for name, im in out.items():
        p = f'{RES}/mipmap-{d}/{name}.png'
        im.save(p, optimize=True)
        written.append((p, im.size))

ok = True
for p, size in written:
    im = Image.open(p)
    good = im.size == size and im.mode == 'RGBA'
    ok &= good
    print('OK ' if good else 'BAD', os.path.relpath(p, ROOT), im.size, im.mode, os.path.getsize(p))
print('ALL PASS' if ok else 'FAIL')
raise SystemExit(0 if ok else 1)
