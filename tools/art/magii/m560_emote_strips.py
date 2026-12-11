# M560 s2: frames from m560_emote_actions.py -> sprite strips + look previews.
#   python3 tools/art/magii/m560_emote_strips.py FRAMES_DIR LOOK_DIR
# Writes public/open/spirits/emotes/<slot>-40.png and <slot>-80.png (horizontal strip, N frames of 40x40 / 80x80, transparent,
# frame i at x = i*size; 12 frames = a 1 s loop at 12 fps) and, in LOOK_DIR, per emote <slot>-40.gif (40 px on the Magi bubble
# parchment) + <slot>-3x.gif (the 40 px sprite scaled 3x nearest, i.e. the real pixels) + contact.png (every frame, still).
import sys, os, glob, json
from PIL import Image, ImageDraw, ImageFont
FR, LOOK = sys.argv[1], sys.argv[2]; os.makedirs(LOOK, exist_ok=True)
OUT = "public/open/spirits/emotes"; os.makedirs(OUT, exist_ok=True)
SET = json.load(open("tools/art/magii/m560_emote_loops.json"))
PARCH = (0xf3, 0xe6, 0xc8, 255); EDGE = (0xd4, 0xa8, 0x43, 255); TRAY = (0x13, 0x11, 0x1d, 255)
FPS = 12

def down(im, s):
    # premultiplied Lanczos so the transparent edge does not pick up a dark fringe; crop to the content first? no: the camera
    # frames the whole loop already, every frame shares one box
    r, g, b, a = im.split()
    pm = Image.merge("RGBA", [Image.composite(c, Image.new("L", im.size, 0), a) for c in (r, g, b)] + [a])
    pm = Image.merge("RGB", pm.split()[:3]).resize((s, s), Image.LANCZOS); al = a.resize((s, s), Image.LANCZOS)
    px = pm.load(); ap = al.load(); o = Image.new("RGBA", (s, s)); op = o.load()
    for y in range(s):
        for x in range(s):
            A = ap[x, y]
            if A: c = px[x, y]; op[x, y] = (min(255, c[0] * 255 // A), min(255, c[1] * 255 // A), min(255, c[2] * 255 // A), A)
    return o

def on(bg, im, pad):
    w = im.width + 2 * pad; c = Image.new("RGBA", (w, w), bg); c.alpha_composite(im, (pad, pad)); return c

F = lambda n: ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", n)
rows = []
for sp in SET:
    slot = sp["slot"]; fs = sorted(glob.glob(os.path.join(FR, slot + "_*.png")))
    if not fs: print("skip", slot); continue
    big = [Image.open(f).convert("RGBA") for f in fs]
    # one square crop over the UNION of every frame's alpha (the camera leaves wide margins; a shared box keeps the loop still)
    bb = [min(b[0] for b in (im.getbbox() for im in big)), min(b[1] for b in (im.getbbox() for im in big)),
          max(b[2] for b in (im.getbbox() for im in big)), max(b[3] for b in (im.getbbox() for im in big))]
    side = int(max(bb[2] - bb[0], bb[3] - bb[1]) * 1.06); cx, cy = (bb[0] + bb[2]) // 2, (bb[1] + bb[3]) // 2
    box = (cx - side // 2, cy - side // 2, cx - side // 2 + side, cy - side // 2 + side)
    big = [im.crop(box) for im in big]
    for s in (40, 80):
        st = Image.new("RGBA", (s * len(big), s))
        for i, im in enumerate(big): st.alpha_composite(down(im, s), (i * s, 0))
        st.save(os.path.join(OUT, f"{slot}-{s}.png"), optimize=True)
    f40 = [down(im, 40) for im in big]
    dur = 1000 // FPS
    g1 = [on(PARCH, f, 4).convert("RGB") for f in f40]
    g1[0].save(os.path.join(LOOK, f"{slot}-40.gif"), save_all=True, append_images=g1[1:], duration=dur, loop=0)
    g3 = [on(PARCH, f, 4).resize((144, 144), Image.NEAREST).convert("RGB") for f in f40]
    g3[0].save(os.path.join(LOOK, f"{slot}-3x.gif"), save_all=True, append_images=g3[1:], duration=dur, loop=0)
    rows.append((sp, f40, [down(im, 120) for im in big]))

# contact sheet: per emote one row = label, then every frame at 40 px (bubble), then every frame at 120 px (large)
n = max(len(r[1]) for r in rows); W = 180 + n * 124; H = 40 + len(rows) * 180
S = Image.new("RGBA", (W, H), TRAY); d = ImageDraw.Draw(S)
d.text((16, 10), "M560 s2: Magi spirit emote loops, every frame (1 s loop, 12 frames @ 12 fps). Top: 40 px on the bubble parchment. Bottom: large.", font=F(14), fill=(240, 225, 190))
y = 40
for sp, f40, f120 in rows:
    d.text((16, y + 6), f"{sp['slot']}", font=F(18), fill=(230, 210, 160)); d.text((16, y + 32), sp["spirit"], font=F(13), fill=(190, 180, 160))
    d.text((16, y + 52), "action: emote_" + sp["slot"], font=F(11), fill=(150, 140, 160))
    for i, f in enumerate(f40):
        x = 180 + i * 124; d.rounded_rectangle([x, y, x + 47, y + 47], 8, fill=PARCH, outline=EDGE); S.alpha_composite(f, (x + 4, y + 4))
    for i, f in enumerate(f120):
        x = 180 + i * 124; d.rounded_rectangle([x, y + 54, x + 119, y + 173], 6, fill=(0x23, 0x3a, 0x2c)); S.alpha_composite(f, (x, y + 54))
    y += 180
S.convert("RGB").save(os.path.join(LOOK, "contact.png"))
print("wrote", len(rows), "emotes")
