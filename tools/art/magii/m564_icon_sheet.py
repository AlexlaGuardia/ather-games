# M564 s1: spirit icons from the models, SAMPLE. Takes the 512 px transparent renders from m560_pose_render.py
# (spec tools/art/magii/m564_icon_spec.json), makes two icon styles and one comparison sheet for Alex:
#   A SMOOTH: alpha-premultiplied Lanczos downscale to 64 / 48 / 36 px (36 = the grimoire bed cell's <img> box).
#   B CRISP PIXEL: area downscale to 36 px, hard alpha, a small palette (PAL colours), 1 px dark outline; nearest only.
# Render (gated): tools/coord.sh memgate 1200 900 'sculpt m564 icons' && /opt/blender/blender -b -P tools/art/magii/m560_pose_render.py -- tools/art/magii/m564_icon_spec.json RENDERDIR
# Sheet:          python3 tools/art/magii/m564_icon_sheet.py RENDERDIR ICONDIR docs/looks/m564-s1-2026-12-11/sheet.jpg
import sys, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance

IDS = ["athowl", "noctyx", "hovari"]
CELL, WELL, GAP, COLS, ROWS = 36, 46, 5, 7, 4     # spirit-panels.tsx bed grid: Well 46, img 36, gap 5, BED_COLS 7, BED_RECORD_MAX 28
PAL = 20                                          # B palette size (opaque pixels)
OUTLINE = (42, 28, 20, 255)                       # B outline: H.ink, darkened
MARGIN = 0.04                                     # square master: padding around the alpha bbox, per side

def master(p):
    """Crop a render to its alpha bbox and pad it to a centred square (fills the icon)."""
    im = Image.open(p).convert("RGBA"); x0, y0, x1, y1 = im.getbbox()
    side = int(max(x1 - x0, y1 - y0) * (1 + 2 * MARGIN))
    sq = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    sq.paste(im.crop((x0, y0, x1, y1)), ((side - (x1 - x0)) // 2, (side - (y1 - y0)) // 2))
    return sq.resize((512, 512), Image.LANCZOS) if side != 512 else sq

def smooth(m, n):
    """A: premultiplied-alpha Lanczos (no dark/bright fringe on the transparent edge)."""
    return m.convert("RGBa").resize((n, n), Image.LANCZOS).convert("RGBA")

def crisp(m, n=CELL, pal=PAL, outline=True):
    """B: area downscale into n-2 (room for the outline ring), alpha cut at 50 %, octree palette (keeps small accents: eyes, beaks) on the opaque pixels."""
    inner = n - 2 if outline else n
    # sharpen + a touch of contrast first, so eyes/beaks survive the drop to ~1 px features
    m = m.filter(ImageFilter.UnsharpMask(radius=6, percent=160, threshold=2)); rgb0 = ImageEnhance.Contrast(m.convert("RGB")).enhance(1.15)
    rgb0.putalpha(m.getchannel("A")); m = rgb0
    s = m.convert("RGBa").resize((inner, inner), Image.LANCZOS).convert("RGBA")
    a = s.getchannel("A").point(lambda v: 255 if v >= 128 else 0)
    rgb = s.convert("RGB")
    q = rgb.quantize(colors=pal, method=Image.FASTOCTREE, dither=Image.NONE).convert("RGB")
    out = Image.new("RGBA", (n, n), (0, 0, 0, 0)); o = 1 if outline else 0
    body = q.convert("RGBA"); body.putalpha(a); out.paste(body, (o, o), body)
    if outline:
        al = out.getchannel("A"); ring = al.filter(ImageFilter.MaxFilter(3))
        px, ra, aa = out.load(), ring.load(), al.load()
        for y in range(n):
            for x in range(n):
                if ra[x, y] and not aa[x, y]: px[x, y] = OUTLINE
    return out

def colours(im):
    w, h = im.size; px = im.load()
    return len({px[x, y] for y in range(h) for x in range(w) if px[x, y][3]})

def well(size=WELL):
    """The hearth Well: radial cream, inset shade (approximation of the CSS)."""
    w = Image.new("RGBA", (size, size), (0, 0, 0, 0)); d = ImageDraw.Draw(w)
    for r in range(size, 0, -1):
        t = r / size; c = tuple(int(a + (b - a) * t) for a, b in zip((233, 215, 180), (214, 191, 149)))
        d.ellipse((size * .5 - r, size * .4 - r, size * .5 + r, size * .4 + r), fill=c + (255,))
    mask = Image.new("L", (size, size), 0); ImageDraw.Draw(mask).rounded_rectangle((0, 0, size - 1, size - 1), 10, fill=255)
    w.putalpha(mask)
    ImageDraw.Draw(w).rounded_rectangle((0, 0, size - 1, size - 1), 10, outline=(150, 115, 80, 160), width=1)
    return w

def in_well(icon, size=WELL, box=CELL):
    w = well(size); ic = icon if icon.size == (box, box) else icon.copy()
    if ic.size != (box, box): ic.thumbnail((box, box), Image.LANCZOS)   # concept art: what the <img width=36> does
    w.alpha_composite(ic, ((size - ic.width) // 2, (size - ic.height) // 2)); return w

def grid(icons, label, font):
    pw = COLS * WELL + (COLS - 1) * GAP + 28; ph = ROWS * WELL + (ROWS - 1) * GAP + 50
    g = Image.new("RGBA", (pw, ph), (245, 235, 213, 255)); d = ImageDraw.Draw(g)
    d.text((14, 10), label, font=font, fill=(58, 39, 22))
    for i in range(COLS * ROWS):
        r, c = divmod(i, COLS); x = 14 + c * (WELL + GAP); y = 36 + r * (WELL + GAP)
        if i < 22: g.alpha_composite(in_well(icons[i % len(icons)]), (x, y))
        else:
            e = well(); e.putalpha(e.getchannel("A").point(lambda v: int(v * .35))); g.alpha_composite(e, (x, y))
    return g

def main(rdir, idir, out):
    os.makedirs(idir, exist_ok=True); os.makedirs(os.path.dirname(out), exist_ok=True)
    f = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 13)
    fb = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 15)
    rows, concepts, As, Bs = [], [], [], []
    for n in IDS:
        m = master(os.path.join(rdir, n + ".png")); m.save(os.path.join(idir, f"{n}-512.png"))
        for k in (64, 48, CELL): smooth(m, k).save(os.path.join(idir, f"{n}-A{k}.png"))
        b = crisp(m); b.save(os.path.join(idir, f"{n}-B{CELL}.png"))
        assert b.size == (CELL, CELL) and colours(b) <= PAL + 1, (n, colours(b))
        c = Image.open(f"public/grimoire/{n}.png").convert("RGBA")
        concepts.append(c); As.append(Image.open(os.path.join(idir, f"{n}-A{CELL}.png"))); Bs.append(b)
        rows.append((n, c, m, b, colours(b)))
    W = 1240; head = 64; rh = 150
    sheet = Image.new("RGBA", (W, head + rh * len(IDS) + 330), (232, 216, 184, 255)); d = ImageDraw.Draw(sheet)
    d.text((16, 12), "M564 s1  spirit icons from the models (sample)  -  A smooth vs B crisp pixel", font=fb, fill=(58, 39, 22))
    d.text((16, 36), "real cell = 46 px well, 36 px image (bed grid).  zoom columns are for reading only.", font=f, fill=(107, 82, 56))
    cols = [("now", 16), ("A", 86), ("B", 156), ("concept art", 240), ("A 64 (HiDPI)", 390), ("A 48", 510),
            ("B 36 at 3x", 600), ("render 512 (scaled)", 740), ("B colours", 920)]
    for i, (n, c, m, b, nc) in enumerate(rows):
        y = head + i * rh
        d.text((16, y), n, font=fb, fill=(58, 39, 22)); y += 22
        for lab, x in cols: d.text((x, y), lab, font=f, fill=(107, 82, 56))
        y += 20
        sheet.alpha_composite(in_well(c), (16, y)); sheet.alpha_composite(in_well(As[i]), (86, y)); sheet.alpha_composite(in_well(b), (156, y))
        cc = c.copy(); cc.thumbnail((100, 100), Image.LANCZOS); sheet.alpha_composite(cc, (240, y))
        a64 = Image.open(os.path.join(idir, f"{n}-A64.png")); a48 = Image.open(os.path.join(idir, f"{n}-A48.png"))
        bg = well(100); sheet.alpha_composite(bg, (390, y)); sheet.alpha_composite(a64, (408, y + 18))
        sheet.alpha_composite(well(70), (510, y)); sheet.alpha_composite(a48, (521, y + 11))
        sheet.alpha_composite(b.resize((CELL * 3, CELL * 3), Image.NEAREST), (600, y - 4))
        mm = m.copy(); mm.thumbnail((100, 100), Image.LANCZOS); sheet.alpha_composite(mm, (740, y))
        d.text((920, y), f"{nc} colours + outline", font=f, fill=(58, 39, 22))
    y = head + rh * len(IDS) + 8
    ga = grid(As, "bed grid mock  -  A smooth (real size)", f); gb = grid(Bs, "bed grid mock  -  B crisp pixel (real size)", f)
    gc = grid(concepts, "bed grid  -  concept art today", f)
    for g, x in ((gc, 16), (ga, 16 + gc.width + 16), (gb, 16 + 2 * (gc.width + 16))): sheet.alpha_composite(g, (x, y))
    sheet.convert("RGB").save(out, quality=94)
    print("wrote", out, sheet.size)

if __name__ == "__main__":
    main(*sys.argv[1:4])
