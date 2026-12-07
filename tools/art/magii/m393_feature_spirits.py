"""M393 s6: Play feature-graphic VARIANTS, "a cozy title with a few base spirits playing around it" (Alex 12-07).
No cards, no text beyond the title. Built ONLY from existing, licence-traced pieces:
  · the spirits = the ten LOCKED base-form refs Alex picked (CANON/design-briefs/spirits.json -> athernyx/assets/
    baseforms/*.png + glim-reference-test/glim_lumin_01.png), all flux-kontext-pro outputs (baseforms/gen.py,
    glim-reference-test/glim_lumin.py MODEL) = commercial OK. Cut out of their painted ground with the SAME region-grow
    ladder that made the game's world billboards (scripts/spirit-cutout.py), at 2x that resolution. No new look.
  · the title = "Magi" set in Great Vibes (SIL OFL 1.1, commercial OK), the font the card back's cursive M is baked from
    (CURSIVE_M in src/app/magii/lib/card-face2.ts), in the classic sleeve's ink #d4a843.
  · ground, glows, motes, hearth light = code-made.
  python3 tools/art/magii/m393_feature_spirits.py [out_dir]   (default docs/looks/m393-s6-2026-12-07/art)
Writes feature-{3,4,5}-1024x500.png (RGB) + spirits-cut.png (the cutouts, for the record)."""
import sys, json, math, random, os
from collections import deque
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops

OUT = Path(sys.argv[1] if len(sys.argv) > 1 else 'docs/looks/m393-s6-2026-12-07/art'); OUT.mkdir(parents=True, exist_ok=True)
CACHE = Path(os.environ.get('CUT_CACHE', '/tmp/m393s6-cut')); CACHE.mkdir(parents=True, exist_ok=True)
ATH = Path('/root/athernyx')
FONT = '/mnt/HC_Volume_104257736/guardia/fonts/GreatVibes-Regular.ttf'
INK = (0xd4, 0xa8, 0x43)
W, H = 1024, 500
SRC_EDGE = 512           # cut at 512 (the world billboards cut at 256): sharp at the sizes used here

# ── cutout: scripts/spirit-cutout.py's ladder, verbatim logic ────────────────────────────────────────────────────────
def cut(im0, tol):
    im = im0.copy(); w, h = im.size; px = im.load(); seen = bytearray(w * h); q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if not seen[y * w + x]: q.append((x, y)); seen[y * w + x] = 1
    for y in range(h):
        for x in (0, w - 1):
            if not seen[y * w + x]: q.append((x, y)); seen[y * w + x] = 1
    while q:
        x, y = q.popleft(); r, g, b, _ = px[x, y]
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if nx < 0 or ny < 0 or nx >= w or ny >= h: continue
            i = ny * w + nx
            if seen[i]: continue
            r2, g2, b2, _ = px[nx, ny]
            if abs(r2 - r) + abs(g2 - g) + abs(b2 - b) < tol: seen[i] = 1; q.append((nx, ny))
    comp = [-1] * (w * h); best = (0, -1); cid = 0
    for s in range(w * h):
        if seen[s] or comp[s] >= 0: continue
        n = 0; dq = deque([s]); comp[s] = cid
        while dq:
            p = dq.popleft(); n += 1; py, pxx = divmod(p, w)
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = pxx + dx, py + dy
                if nx < 0 or ny < 0 or nx >= w or ny >= h: continue
                i = ny * w + nx
                if not seen[i] and comp[i] < 0: comp[i] = cid; dq.append(i)
        if n > best[0]: best = (n, cid)
        cid += 1
    a = Image.new('L', (w, h), 0); ap = a.load()
    for y in range(h):
        for x in range(w):
            if comp[y * w + x] == best[1]: ap[x, y] = 255
    im.putalpha(a)
    return im, best[0] / (w * h)

def trim_puddle(im, flare=1.12, persist=3, pad=10, feather=10):
    """scripts/spirit-cutout.py trim_contact_shadow: Glim's ref stands in a gold glow-puddle; cut the flare below the feet"""
    w, h = im.size; px = im.load()
    def ext(y):
        xs = [x for x in range(w) if px[x, y][3] > 0]
        return (xs[0], xs[-1]) if xs else (None, None)
    start = h * 3 // 5; wd = {y: ext(y) for y in range(start, h)}; mn = ref = None
    for y in range(start, h):
        lo, hi = wd[y]
        if lo is None: continue
        if mn is None or hi - lo + 1 < mn: mn, ref = hi - lo + 1, y; continue
        if hi - lo + 1 > mn * flare and all(wd.get(y + k, (None, None))[0] is not None and
                                             wd[y + k][1] - wd[y + k][0] + 1 > mn * flare for k in range(persist)): break
    else: return im
    lo, hi = wd[ref]; lo, hi = max(0, lo - pad), min(w - 1, hi + pad); o = im.copy(); op = o.load()
    for y in range(ref + 1, h):
        for x in range(w):
            r, g, b, a = op[x, y]
            d = lo - x if x < lo else (x - hi if x > hi else 0)
            if a and d > 0: op[x, y] = (r, g, b, int(a * max(0.0, 1 - d / feather)))
    return o

def cutout(code, ref):
    f = CACHE / f'{code}.png'
    if f.exists(): return Image.open(f).convert('RGBA')
    src = Image.open(ref).convert('RGBA').resize((SRC_EDGE, SRC_EDGE), Image.LANCZOS)
    ladder = {t: cut(src, t) for t in (3, 4, 5, 6, 7, 8)}
    tols = sorted(ladder, reverse=True); chosen = tols[-1]
    for t in tols[:-1]:
        if ladder[t][1] >= ladder[t - 1][1] * 0.90: chosen = t; break
    im, frac = ladder[chosen]
    if frac < 0.12: raise SystemExit(f'{code}: subject only {frac:.1%}, hand-cut')
    # soften the hard flood edge: erode 1 px + feather, so the light-woven body fades instead of a sticker edge
    a = im.getchannel('A').filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.2))
    im.putalpha(a); im = im.crop(im.getbbox())
    if code == 'vulnyx': im = trim_puddle(im); im = im.crop(im.getbbox())
    im.save(f)
    print(f'  cut {code:<10} tol={chosen} subject={frac:.1%} {im.size}', flush=True)
    return im

man = json.loads((ATH / 'CANON/design-briefs/spirits.json').read_text())
ref_dir = Path(man['_meta']['ref_dir'])
SP = {s['id']: cutout(s['id'], (ref_dir / s['ref']).resolve()) for s in man['spirits']}

# ── pieces ───────────────────────────────────────────────────────────────────────────────────────────────────────────
def ground(inner, outer, cx=0.5, cy=0.5, rx=1.0):
    g = Image.new('RGB', (W, H)); p = g.load()
    for y in range(H):
        for x in range(W):
            d = min(1.0, math.hypot((x / W - cx) / rx, (y / H - cy) * H / W / rx * 2.05) / 0.72)
            p[x, y] = tuple(round(inner[i] + (outer[i] - inner[i]) * d) for i in range(3))
    return g

def glow(img, cx, cy, r, col, a):
    l = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(l)
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=col + (a,))
    img.alpha_composite(l.filter(ImageFilter.GaussianBlur(r * 0.45)))

def motes(img, n, seed, box=(0, 0, W, H), col=(255, 214, 120)):
    rnd = random.Random(seed); l = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(l)
    for _ in range(n):
        x, y = rnd.uniform(box[0], box[2]), rnd.uniform(box[1], box[3]); r = rnd.choice((1, 1, 1.5, 2, 2.5, 3.5))
        d.ellipse((x - r, y - r, x + r, y + r), fill=col + (rnd.randint(90, 230),))
    img.alpha_composite(l.filter(ImageFilter.GaussianBlur(0.6)))
    img.alpha_composite(l.filter(ImageFilter.GaussianBlur(3)))

def title(img, cx, cy, size, ink=INK, glow_a=150, shadow=(0, 0, 0)):
    f = ImageFont.truetype(FONT, size); t = 'Magi'
    l = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(l)
    bb = d.textbbox((0, 0), t, font=f); x, y = cx - (bb[0] + bb[2]) / 2, cy - (bb[1] + bb[3]) / 2
    sh = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(sh).text((x + 3, y + 5), t, font=f, fill=shadow + (150,))
    img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(5)))
    gl = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(gl).text((x, y), t, font=f, fill=ink + (glow_a,))
    img.alpha_composite(gl.filter(ImageFilter.GaussianBlur(14)))
    d.text((x, y), t, font=f, fill=ink + (255,))
    # warm top-light on the letters: a vertical ramp clipped to the glyphs
    ramp = Image.linear_gradient('L').resize((W, H)).point(lambda v: 255 - v)
    hi = Image.new('RGBA', (W, H), (255, 236, 180, 0)); hi.putalpha(ImageChops.multiply(l.getchannel('A'), ramp.point(lambda v: int(v * 0.45))))
    img.alpha_composite(l); img.alpha_composite(hi)
    return (x + bb[0], y + bb[1], x + bb[2], y + bb[3])

def put(img, code, cx, base_y, h, rot=0, flip=False, halo=None, shadow=True, ground_y=None):
    s = SP[code]; s = s.resize((round(s.size[0] * h / s.size[1]), h), Image.LANCZOS)
    if flip: s = s.transpose(Image.FLIP_LEFT_RIGHT)
    if halo: glow(img, cx, base_y - h * 0.5, h * 0.62, halo, 70)
    if shadow:
        sh = Image.new('RGBA', (W, H), (0, 0, 0, 0)); w2 = s.size[0] * 0.42
        gy = ground_y or base_y; w2 *= 1 if gy == base_y else 0.7
        ImageDraw.Draw(sh).ellipse((cx - w2, gy - 7, cx + w2, gy + 7), fill=(0, 0, 0, 120))
        img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(6)))
    if rot: s = s.rotate(rot, resample=Image.BICUBIC, expand=True)
    cyc = base_y - h / 2   # centre of the unrotated body; a rotation keeps it
    img.alpha_composite(s, (round(cx - s.size[0] / 2), round(cyc - s.size[1] / 2)))

def trail(img, pts, col=(255, 210, 110)):
    """a dotted motion arc: the chase/tumble path, light only"""
    l = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(l)
    for i, (x, y) in enumerate(pts):
        r = 1.2 + 2.2 * i / len(pts); d.ellipse((x - r, y - r, x + r, y + r), fill=col + (int(60 + 150 * i / len(pts)),))
    img.alpha_composite(l.filter(ImageFilter.GaussianBlur(1.1))); img.alpha_composite(l.filter(ImageFilter.GaussianBlur(5)))

def arc(x0, y0, x1, y1, lift, n=26):
    return [(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - lift * math.sin(math.pi * t)) for t in (i / n for i in range(n))]

# ── variant 3: HEARTH NIGHT. deep sleeve ground, a warm hearth glow under the title, five spirits tumbling around it
def v3():
    img = ground((58, 40, 52), (14, 12, 24), cy=0.62).convert('RGBA')
    glow(img, W / 2, 300, 260, (255, 170, 80), 70); glow(img, W / 2, 250, 150, (255, 205, 120), 55)
    motes(img, 90, 3)
    put(img, 'shellmere', 170, 445, 150, halo=(120, 220, 150))
    trail(img, arc(250, 420, 760, 430, 70))
    bb = title(img, W / 2, 228, 230)
    put(img, 'vulnyx', bb[0] + 52, bb[1] + 40, 120, rot=-8, shadow=False, halo=(255, 200, 80))        # Glim peeking over the M
    put(img, 'manalotl', 845, 455, 128, rot=14, flip=True, halo=(255, 150, 180))                        # tumbling in
    put(img, 'athowl', bb[2] - 30, bb[1] + 62, 96, rot=6, shadow=False, halo=(200, 180, 255))          # perched on the i
    put(img, 'luminara', 905, 120, 80, rot=12, shadow=False, halo=(255, 220, 120))
    put(img, 'noctyx', 95, 150, 84, rot=-14, shadow=False, halo=(190, 150, 255))
    return img

# ── variant 4: THE CHASE. title high, a line of spirits chasing one another across the bottom, flyers above
def v4():
    img = ground((48, 36, 60), (12, 10, 22), cy=0.4).convert('RGBA')
    glow(img, W / 2, 175, 230, (255, 190, 100), 60)
    motes(img, 110, 4)
    title(img, W / 2, 170, 200)
    trail(img, arc(560, 400, 900, 372, 60) + arc(240, 440, 540, 400, 40, n=16))
    put(img, 'dewbear', 170, 472, 92, halo=(160, 210, 255))
    put(img, 'manalotl', 340, 474, 104, rot=-4, halo=(255, 150, 180))
    put(img, 'vulnyx', 545, 432, 126, rot=-14, halo=(255, 200, 80), ground_y=474)                    # mid-leap
    put(img, 'croakling', 760, 440, 100, rot=8, halo=(170, 240, 150), ground_y=476)                  # mid-hop
    put(img, 'luminara', 905, 380, 74, rot=10, shadow=False, halo=(255, 220, 120))                    # the one being chased
    put(img, 'hovari', 140, 150, 92, rot=-10, shadow=False, halo=(120, 255, 210))
    return img

# ── variant 5: STORYBOOK DAY. warm cream paper (the base refs' own painted grounds), spirits peeking in from the edges
def v5():
    img = ground((250, 236, 205), (214, 186, 140), cy=0.5, rx=1.15).convert('RGBA')
    glow(img, W / 2, 250, 300, (255, 248, 225), 120)
    motes(img, 40, 5, col=(232, 176, 70))
    title(img, W / 2, 245, 240, ink=(150, 96, 22), glow_a=90, shadow=(110, 60, 15))
    put(img, 'noctyx', 250, 112, 120, rot=180, shadow=False)           # a bat hangs from the top edge
    put(img, 'athowl', 70, 520, 190, rot=8)                            # peeks up from the bottom-left corner
    put(img, 'manalotl', 960, 540, 200, rot=-10, flip=True)           # peeks in from the bottom-right
    put(img, 'luminara', 780, 120, 80, rot=12, shadow=False, halo=(255, 220, 120))
    put(img, 'vulnyx', 640, 520, 150, rot=-4)                          # Glim's ears over the bottom edge
    return img

for n, fn in (('3', v3), ('4', v4), ('5', v5)):
    im = fn().convert('RGB'); f = OUT / f'feature-{n}-1024x500.png'; im.save(f, optimize=True); print('wrote', f, im.size, im.mode)
rec = Image.new('RGB', (10 * 140, 160), (24, 22, 30))
for i, (k, s) in enumerate(SP.items()):
    t = s.copy(); t.thumbnail((130, 130)); rec.paste(t, (i * 140 + 5, 5), t); ImageDraw.Draw(rec).text((i * 140 + 5, 140), k, fill=INK)
rec.save(OUT.parent / 'spirits-cut.png'); print('wrote spirits-cut.png')
