"""M429 s1: the Mana'nana Story Road as ONE tall illustration, painted top-down in 8 stretches by flux-FILL-PRO
(commercial, never flux-dev): each stretch is inpainted below the bottom of the one above it, so the strip joins
without a seam. Beats = athernyx CANON/game/manana-story-road.md (RULED dbc5b5a), word for word in spirit; guards:
no words, wooden post + plain band collar, the keeper as a hand only, the spirit unnamed and plain.
Geometry = Roadmap.tsx desktop column: 760 css wide, rows TOP_PAD 62 + r*184.6 (ROW_GAP 142 x DESK_SCALE 1.3),
height 62 + 8*184.6 + 118 = 1656.8 css. Canvas 1536 px wide (~2.02x); stretch edges sit midway between rows.
  python3 road_gen.py OUTDIR [--seed N] [--only K]   (~$0.05/call, 8 calls)"""
import os, sys, io, time, math, requests, replicate
from PIL import Image, ImageDraw, ImageFilter
for line in open("/root/guardia-core/.env"):
    if line.startswith("REPLICATE_API_TOKEN"):
        os.environ["REPLICATE_API_TOKEN"] = line.split("=", 1)[1].strip().strip('"')
MODEL = "black-forest-labs/flux-fill-pro"
W = 1536; SC = W / 760
ROW0, GAP, CSS_H = 62, 142 * 1.3, 62 + 8 * 142 * 1.3 + 118
B = [0] + [round((ROW0 + GAP * (r - 0.5)) * SC) for r in range(1, 8)] + [round(CSS_H * SC)]
H = math.ceil(B[-1] / 32) * 32
CTX = 320; FEATHER = 56
c32 = lambda v: math.ceil(v / 32) * 32

STYLE = ("Wordless painted fantasy background art for a cosy video game, soft gouache and watercolour, painterly brush texture, "
         "glowing gentle light, rich soft colours, one continuous vertical scene seen from slightly above. "
         "The middle of the picture stays open and calm so a game trail can be drawn over it.")
HERO = "a tiny round soft white spirit, a small glowing puffball with two little dark dot eyes"
# PASS 1: the land only (no characters), top to bottom, each stretch inpainted under the one above
BEATS = [
 "Dawn high above the world: a calm sea of soft clouds under a pale gold dawn sky. On the left, a small round mana-well of still, clear, "
 "glowing blue water rests on the clouds, its rim of pale smooth stone. High in the sky the first thin wisps of a storm begin to stir.",
 "Grey overcast storm clouds roll in across the cloud sea. On the right the grey cloud is torn open and a broad shaft of bright white "
 "light pours down through the gap onto the soft clouds below. Storm greys and blues, white light.",
 "The clouds sink down onto a soft green grassy bank beside a small clear stream, gentle morning light, a few small closed flower buds "
 "in the grass. Soft greens with gentle touches of blue, white, gold, pink and purple.",
 "An open green meadow in warm golden light, long soft grass, glowing golden motes in the air. On the left a single short weathered "
 "wooden post stands in the grass. Ather gold.",
 "The meadow ground splits open in a long jagged crack, raw golden light rising up out of it, and below the crack the picture falls "
 "away into deep blue underground darkness with drifting golden motes. Deep blue and gold.",
 "Deep underground in dark rich earth: great ancient tree roots cross the dark, glowing faintly earth-green. Lower down the dark warms "
 "into a soft rose and red glow. Earth green, then warm rose-red.",
 "A cosy earthen burrow-warren of round tunnels and little round doorways in packed earth, a winding river of wild purple mana light "
 "flowing through it and climbing upward. Mana purple and violet.",
 "Out on the open edge of the land: a grassy clifftop under a huge breaking storm sky, towering clouds lit by blue-white lightning and "
 "silver light, the land and sky running on past the bottom of the picture. Storm blues, violet and silver.",
]
# PASS 2: the story moments, each a local inpaint. (stretch, box x0,y0,x1,y1 in canvas px, prompt)
def _row(r): return round((ROW0 + GAP * r) * SC)
L, Rt = (20, 560), (976, 1516)  # left / right vignette columns (the trail runs through the middle)
MOMENTS = [
 (0, (*(L[0],), 40, L[1], 330), f"On a small round mana-well of still glowing blue water resting on soft clouds, {HERO} lies asleep curled at the stone rim, a first small ripple spreading across the water."),
 (1, (Rt[0], _row(1) - 150, Rt[1], _row(1) + 220), f"A shaft of bright white light pours down from a torn gap in grey clouds onto {HERO}, who is awake, sitting up on a soft cloud and looking up into the light."),
 (2, (L[0], _row(2) - 170, L[1], _row(2) + 200), f"On a soft green grassy bank, one small glowing mana flower has opened, and beside it two more open side by side; {HERO} leans in and sniffs the first flower."),
 (3, (L[0], _row(3) - 190, L[1], _row(3) + 170), f"In a golden meadow, {HERO} wears a plain soft cloth band around its neck, tied by a rope to a short weathered wooden post, sitting still."),
 (3, (Rt[0], _row(3) - 170, Rt[1], _row(3) + 190), f"In a golden meadow, a plain soft cloth band lies snapped in two in the grass, and {HERO} runs away free across the grass trailing warm golden light, joyful."),
 (4, (L[0], _row(4) - 150, L[1], _row(4) + 230), f"Raw golden light rises out of a deep crack in the ground; {HERO} floats down into the crack, following the golden light into deep blue darkness."),
 (5, (Rt[0], _row(5) - 190, Rt[1], _row(5) + 120), f"Deep underground, great ancient tree roots in the dark glow bright earth-green where {HERO} touches them with its little body."),
 (5, (L[0], _row(5) + 40, L[1], _row(5) + 380), f"In a warm rose and red glow in the dark, a single open human hand reaches in from the left edge, palm up, only the hand and wrist; {HERO} is curled up asleep in the open palm."),
 (6, (Rt[0], _row(6) - 180, Rt[1], _row(6) + 200), f"Inside an earthen burrow lit by wild purple mana light, one bright wildbloom flower blazes with purple light; snapped plain cloth bands lie scattered on the burrow floor."),
 (6, (L[0], _row(6) - 120, L[1], _row(6) + 250), f"Out of a round burrow doorway in purple mana light spill small round teddy-soft furry burrow folk with no tails and little glowing spirits, all free and happy, {HERO} among them."),
 (7, (Rt[0], _row(7) - 60, Rt[1], _row(7) + 400), f"On a grassy clifftop edge under a huge storm sky lit by blue-white lightning, {HERO} stands small at the very edge, seen from behind, looking out at the vast storm."),
]

def moment(canvas, k, out, seed):
    s, (x0, y0, x1, y1), prompt = MOMENTS[k]
    # window around the box with 160 px of context each side, sized in 32s
    def span(lo, hi, lim):
        a0 = max(0, lo - 192); size = min(lim, c32(min(lim, hi + 192) - a0)); a0 = min(a0, lim - size); return a0, a0 + size
    wx0, wx1 = span(x0, x1, W); wy0, wy1 = span(y0, y1, H)
    win = canvas.crop((wx0, wy0, wx1, wy1))
    mask = Image.new("L", win.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((x0 - wx0, y0 - wy0, x1 - wx0, y1 - wy0), radius=60, fill=255)
    bi, bm = io.BytesIO(), io.BytesIO(); win.save(bi, "PNG"); mask.save(bm, "PNG")
    img = _call(bi, bm, prompt + " " + STYLE, seed + 100 + k * 13, f"moment {k}")
    if img.size != win.size: img = img.resize(win.size, Image.LANCZOS)
    img.save(f"{out}/moment-{k+1}.png")
    canvas.paste(img, (wx0, wy0), mask.filter(ImageFilter.GaussianBlur(18)))
    print("moment", k + 1, "stretch", s + 1, "box", (x0, y0, x1, y1), flush=True)

def _call(bi, bm, prompt, seed, tag):
    for attempt in range(3):
        try:
            bi.seek(0); bm.seek(0)
            o = replicate.run(MODEL, input={"image": bi, "mask": bm, "prompt": prompt, "steps": 50, "guidance": 40,
                                            "output_format": "png", "safety_tolerance": 2, "seed": seed})
            r = requests.get(str(o), timeout=180); r.raise_for_status()
            return Image.open(io.BytesIO(r.content)).convert("RGB")
        except Exception as e:
            print("fail", tag, e, flush=True); time.sleep(15)
    raise SystemExit(f"{tag} failed")

def run(canvas, s, out, seed):
    bot = H if s == 7 else min(H, c32(B[s + 1] + 64))
    top = max(0, bot - c32(bot - max(0, B[s] - CTX)))
    win = canvas.crop((0, top, W, bot))
    mask = Image.new("L", (W, bot - top), 0)
    ImageDraw.Draw(mask).rectangle((0, B[s] - top if s else 0, W, bot - top), fill=255)
    bi, bm = io.BytesIO(), io.BytesIO(); win.save(bi, "PNG"); mask.save(bm, "PNG"); bi.seek(0); bm.seek(0)
    img = _call(bi, bm, BEATS[s] + " " + STYLE, seed + s * 7, f"stretch {s}")
    if img.size != win.size: img = img.resize(win.size, Image.LANCZOS)
    img.save(f"{out}/raw-{s+1}.png")
    # paste from the stretch's top edge down, feathered over FEATHER rows into what is already there
    y0 = B[s] - top
    alpha = Image.new("L", win.size, 0); d = ImageDraw.Draw(alpha)
    for y in range(win.size[1]):
        a = 255 if s == 0 else max(0, min(255, int(255 * (y - (y0 - FEATHER)) / FEATHER)))
        d.line((0, y, W, y), fill=a)
    canvas.paste(img, (0, top), alpha)
    print("stretch", s + 1, "window", top, bot, "edge", B[s], flush=True)

if __name__ == "__main__":
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    seed = int(sys.argv[sys.argv.index("--seed") + 1]) if "--seed" in sys.argv else 429
    if "--moments" in sys.argv:  # pass 2 over a saved land strip; --only k1,k2 (1-based) redoes chosen moments
        canvas = Image.open(f"{out}/land.png").convert("RGB")
        if os.path.exists(f"{out}/story.png") and "--only" in sys.argv: canvas = Image.open(f"{out}/story.png").convert("RGB")
        only = [int(v) - 1 for v in sys.argv[sys.argv.index("--only") + 1].split(",")] if "--only" in sys.argv else range(len(MOMENTS))
        for k in only:
            moment(canvas, k, out, seed); canvas.save(f"{out}/story.png"); time.sleep(3)
        canvas.crop((0, 0, W, B[-1])).save(f"{out}/strip-1536.png")
        canvas.crop((0, 0, W, B[-1])).resize((1520, round(CSS_H * 2)), Image.LANCZOS).save(f"{out}/strip-2x.png")
    else:
        canvas = Image.new("RGB", (W, H), (20, 16, 32))
        for s in range(8):
            run(canvas, s, out, seed); canvas.save(f"{out}/land.png"); time.sleep(3)
    print("B", B, "H", H)
