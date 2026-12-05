"""M429 s1: Story Road node art that sits IN the painting: a round mossy stepping stone (not a UI disc).
States: locked (mist-veiled, dim), here (mana-lit gold ring, glow), cleared (warm-lit, gold leaf rim) + 0-3 stars
set in an arc under the stone (still read as 1-3 star nodes). Drawn 4x then downsampled; output at 2x css
(desktop node = 54 * 1.3 = 70 css -> 140 px stone in a 220 px tile so the glow and stars fit).
  python3 nodes.py OUTDIR"""
import sys, os, math, random
from PIL import Image, ImageDraw, ImageFilter, ImageChops
SS = 4; T = 220; R = 70  # tile, stone radius (2x px)

def star(d, cx, cy, ro, ri, fill, outline=None, w=0):
    pts = [(cx + (ro if k % 2 == 0 else ri) * math.sin(k * math.pi / 5), cy - (ro if k % 2 == 0 else ri) * math.cos(k * math.pi / 5)) for k in range(10)]
    d.polygon(pts, fill=fill, outline=outline, width=w)

def stone(state, stars=0, seed=7):
    rnd = random.Random(seed)
    S = T * SS; c = S // 2; cy = c - 14 * SS; r = R * SS
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    # glow under/around
    if state in ("here", "cleared"):
        g = Image.new("RGBA", (S, S), (0, 0, 0, 0)); gd = ImageDraw.Draw(g)
        col = (255, 196, 90, 200) if state == "here" else (255, 210, 130, 90)
        gr = r + (30 if state == "here" else 16) * SS
        gd.ellipse((c - gr, cy - gr * 0.8, c + gr, cy + gr * 0.8), fill=col)
        img = Image.alpha_composite(img, g.filter(ImageFilter.GaussianBlur(18 * SS)))
    d = ImageDraw.Draw(img)
    # ground shadow
    sh = Image.new("RGBA", (S, S), (0, 0, 0, 0)); ImageDraw.Draw(sh).ellipse((c - r * 1.02, cy - r * 0.62 + 16 * SS, c + r * 1.02, cy + r * 0.72 + 16 * SS), fill=(10, 6, 20, 150))
    img = Image.alpha_composite(img, sh.filter(ImageFilter.GaussianBlur(6 * SS))); d = ImageDraw.Draw(img)
    # stone side (thickness) + top face: a slightly irregular ellipse seen from above
    def blob(rx, ry, oy, jit):
        return [(c + rx * math.cos(t) * (1 + jit[k]), cy + oy + ry * math.sin(t) * (1 + jit[k])) for k, t in enumerate([i * 2 * math.pi / 48 for i in range(48)])]
    jit = [rnd.uniform(-0.035, 0.035) for _ in range(48)]
    jit = [(jit[k - 1] + jit[k] + jit[(k + 1) % 48]) / 3 for k in range(48)]
    base = {"locked": (74, 68, 92), "here": (196, 176, 150), "cleared": (186, 164, 132)}[state]
    side = tuple(int(v * 0.55) for v in base)
    d.polygon(blob(r, r * 0.66, 12 * SS, jit), fill=side + (255,))
    face = blob(r, r * 0.66, 0, jit)
    d.polygon(face, fill=base + (255,))
    # painterly top shading: light from top-left
    shade = Image.new("RGBA", (S, S), (0, 0, 0, 0)); sd = ImageDraw.Draw(shade)
    sd.ellipse((c - r * 0.9, cy - r * 0.62, c + r * 0.3, cy + r * 0.1), fill=(255, 250, 235, 70 if state != "locked" else 25))
    sd.ellipse((c - r * 0.1, cy + r * 0.05, c + r * 1.0, cy + r * 0.7), fill=(30, 20, 40, 60))
    shade = shade.filter(ImageFilter.GaussianBlur(10 * SS))
    fm = Image.new("L", (S, S), 0); ImageDraw.Draw(fm).polygon(face, fill=255)
    img = Image.composite(Image.alpha_composite(img, shade), img, fm); d = ImageDraw.Draw(img)
    # speckle texture
    for _ in range(70):
        a = rnd.uniform(0, 2 * math.pi); rr = math.sqrt(rnd.random()) * 0.92
        x, y = c + r * rr * math.cos(a), cy + r * 0.62 * rr * math.sin(a)
        v = rnd.randint(-22, 14); col = tuple(max(0, min(255, b + v)) for b in base)
        s = rnd.uniform(2.0, 5.0) * SS; d.ellipse((x - s, y - s * 0.7, x + s, y + s * 0.7), fill=col + (70,))
    # moss tufts at the rim (lower-left, right)
    for (ax, n) in ((math.pi * 0.78, 7), (math.pi * 0.12, 5)):
        for _ in range(n):
            t = ax + rnd.uniform(-0.28, 0.28); x, y = c + r * 0.98 * math.cos(t), cy + r * 0.66 * math.sin(t) + 4 * SS
            s = rnd.uniform(5, 9) * SS; g = (78, 128, 70) if state != "locked" else (52, 70, 60)
            d.ellipse((x - s, y - s * 0.6, x + s, y + s * 0.6), fill=g + (235,))
    # rim: gold leaf (cleared), mana ring (here), dashed mist (locked)
    rim = blob(r, r * 0.66, 0, jit) + [blob(r, r * 0.66, 0, jit)[0]]
    if state == "here":
        d.line(rim, fill=(255, 214, 120, 255), width=6 * SS, joint="curve")
        d.line(rim, fill=(255, 245, 210, 255), width=2 * SS, joint="curve")
    elif state == "cleared":
        d.line(rim, fill=(232, 184, 92, 255), width=4 * SS, joint="curve")
    else:
        for k in range(0, 48, 4):
            d.line(rim[k:k + 3], fill=(150, 140, 190, 120), width=3 * SS)
        mist = Image.new("RGBA", (S, S), (0, 0, 0, 0)); ImageDraw.Draw(mist).ellipse((c - r * 1.1, cy - r * 0.3, c + r * 1.1, cy + r * 0.85), fill=(120, 110, 160, 70))
        img = Image.alpha_composite(img, mist.filter(ImageFilter.GaussianBlur(12 * SS))); d = ImageDraw.Draw(img)
    # stars: an arc of three small set stones under the step, lit gold for each star earned
    if state == "cleared" or stars:
        for k in range(3):
            ang = math.radians(-22 + k * 22); sx = c + math.sin(ang) * r * 0.95; sy = cy + r * 0.66 + 26 * SS - math.cos(ang) * 6 * SS
            on = k < stars
            if on:
                g = Image.new("RGBA", (S, S), (0, 0, 0, 0)); ImageDraw.Draw(g).ellipse((sx - 20 * SS, sy - 20 * SS, sx + 20 * SS, sy + 20 * SS), fill=(255, 180, 40, 150))
                img = Image.alpha_composite(img, g.filter(ImageFilter.GaussianBlur(7 * SS))); d = ImageDraw.Draw(img)
            star(d, sx, sy + 2 * SS, 17 * SS, 7.5 * SS, (20, 12, 30, 170))
            star(d, sx, sy, 16 * SS, 7 * SS, (255, 216, 132, 255) if on else (90, 84, 110, 220), (90, 50, 10, 255) if on else (40, 36, 56, 255), 2 * SS)
    return img.resize((T, T), Image.LANCZOS)

if __name__ == "__main__":
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    tiles = {"locked": stone("locked"), "here": stone("here"), "cleared-0": stone("cleared", 0)}
    for n in (1, 2, 3): tiles[f"cleared-{n}"] = stone("cleared", n, seed=7 + n)
    for k, im in tiles.items(): im.save(f"{out}/node-{k}.png")
    print("wrote", list(tiles))
