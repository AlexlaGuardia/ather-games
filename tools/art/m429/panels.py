"""M429 s1 (take 3): the Story Road as 8 PANELS painted by flux-1.1-pro (commercial, never flux-dev), one per stretch, each
holding its ruled beat (athernyx CANON/game/manana-story-road.md, RULED dbc5b5a), then laid down the strip and joined by
flux-FILL-PRO inpainting a band over every seam (context above + below), so the strip reads as one picture.
Guards in the prompts: no words; plain cloth band + wooden post; the keeper = one open hand only; the spirit plain + unnamed.
(take 1/2 = fill-pro top-down outpainting: drifted realistic and leaked prompt words as painted text; see road_gen.py.)
  python3 panels.py OUTDIR [--only 1,4] [--seams] (~$0.04 + $0.05 a call)"""
import os, sys, io, time, math, requests, replicate
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from road_gen import W, H, B, CSS_H, c32
for line in open("/root/guardia-core/.env"):
    if line.startswith("REPLICATE_API_TOKEN"):
        os.environ["REPLICATE_API_TOKEN"] = line.split("=", 1)[1].strip().strip('"')
OV = 110
STYLE = ("Soft gouache and watercolour painting in a gentle storybook style, painterly brush texture, glowing light, soft rich colours, "
         "wide panoramic view from slightly above, the centre left open and calm, wordless.")
SP = "a tiny round soft white spirit, a little glowing puffball with two small dark dot eyes"
PANEL = [
 f"Dawn high above the world over a calm sea of soft clouds, pale gold sunrise. On the left, a small round well of still glowing blue "
 f"water rests on the clouds with a pale stone rim, and {SP} lies asleep curled on the rim; a first small ripple spreads across the water. "
 f"High in the sky the first thin wisps of a storm stir. Water blues and dawn gold.",
 f"Grey overcast clouds roll in over the cloud sea. On the right the grey cloud tears open and a broad shaft of bright white light pours "
 f"down onto {SP}, awake now, sitting up on a soft cloud and looking up into the light. Storm greys and blues, bright white light.",
 f"The clouds settle onto a soft green grassy bank by a small clear stream in gentle morning light. On the left, one small glowing "
 f"flower has opened, and a little further along two more glowing flowers open side by side; {SP} leans in and sniffs the first flower. "
 f"Soft greens with gentle glowing blooms of blue, white, green, gold, pink and purple.",
 f"A green meadow in warm golden light. On the left, {SP} sits wearing a plain soft cloth band around its neck, tied by a short rope to a "
 f"short weathered wooden post. On the right, further along the meadow, {SP} with nothing around its neck leaps away free, trailing "
 f"warm golden light, and behind it the torn plain cloth band lies broken in two pieces in the grass. Warm Ather gold.",
 f"The meadow ground splits open in a long jagged crack with raw golden light rising out of it. The crack falls away into deep blue "
 f"underground darkness full of drifting golden motes; {SP} floats down inside the crack into the deep blue dark, following the golden "
 f"light as far as it goes. Gold and deep blue.",
 f"Deep underground in dark rich earth, great ancient tree roots cross the darkness. On the right, the roots glow bright earth-green "
 f"where {SP} touches them. On the left, a warm rose-red glow: a single open human hand reaches in from the left edge, palm up, only the "
 f"hand and wrist, and {SP} is curled up asleep against the open palm. Earth greens, then warm rose and red.",
 f"Climbing back up through a cosy earthen burrow-warren of round tunnels, a wild river of glowing purple mana light runs through it. "
 f"On the right, one bright wildbloom flower blazes with purple light, and many snapped plain cloth bands lie scattered on the burrow floor. "
 f"On the left, a crowd of small round soft furry burrow folk with round ears, no tails, wearing simple cloth aprons, and little glowing spirits spill out of a round doorway, free "
 f"and happy, with {SP} among them. Mana purple and violet.",
 f"Out on the open edge of the land, a grassy clifftop under a huge storm sky breaking over everything, towering clouds lit by blue-white "
 f"lightning and silver light. On the right, {SP} stands small at the very edge, seen from behind, looking out at the vast storm. The "
 f"grass and the sky run on past the bottom of the picture. Storm blues, violet and silver.",
]

def region(s):  # canvas rows a panel covers (its stretch plus OV of overlap each side)
    return max(0, B[s] - OV), min(H, B[s + 1] + OV) if s < 7 else H

def gen_panel(s, out, seed):
    y0, y1 = region(s); h = round((y1 - y0) * 1440 / W); h = max(256, min(1440, c32(h)))
    for attempt in range(3):
        try:
            o = replicate.run("black-forest-labs/flux-1.1-pro", input={"prompt": PANEL[s] + " " + STYLE, "aspect_ratio": "custom", "width": 1440, "height": h,
                              "output_format": "png", "safety_tolerance": 2, "prompt_upsampling": False, "seed": seed + s * 11})
            r = requests.get(str(o), timeout=180); r.raise_for_status()
            Image.open(io.BytesIO(r.content)).convert("RGB").save(f"{out}/panel-{s+1}.png"); print("panel", s + 1, h, flush=True); return
        except Exception as e:
            print("fail panel", s + 1, e, flush=True); time.sleep(15)
    raise SystemExit("panel failed")

def lay(out):
    canvas = Image.new("RGB", (W, H), (20, 16, 32))
    for s in range(8):
        y0, y1 = region(s); p = Image.open(f"{out}/panel-{s+1}.png")
        sc = max(W / p.width, (y1 - y0) / p.height); p = p.resize((round(p.width * sc), round(p.height * sc)), Image.LANCZOS)
        p = p.crop(((p.width - W) // 2, (p.height - (y1 - y0)) // 2, (p.width - W) // 2 + W, (p.height - (y1 - y0)) // 2 + (y1 - y0)))
        a = Image.new("L", p.size, 255); d = ImageDraw.Draw(a)
        if s:
            for y in range(2 * OV): d.line((0, y, W, y), fill=int(255 * y / (2 * OV)))
        canvas.paste(p, (0, y0), a)
    canvas.save(f"{out}/laid.png"); return canvas

SEAM = ["", "soft dawn clouds thickening into grey storm cloud", "grey cloud thinning into mist over a green grassy bank",
        "the grassy stream bank opening into a golden meadow", "golden meadow grass and soil breaking into the edge of a deep crack",
        "deep blue darkness turning into dark earth threaded with roots", "dark earth and roots turning into the earthen walls of a burrow",
        "the burrow's earthen ceiling opening up onto a grassy clifftop and wide stormy blue sky"]
# story moments the seam inpaint must never paint over (canvas px, read off laid.png of the chosen take, seed 4293 + c2 4/5/7)
PROTECT = [(150, 200, 620, 380), (1000, 470, 1130, 580), (0, 800, 620, 1110), (120, 1040, 500, 1410), (1130, 1100, 1320, 1260),
           (860, 1300, 1500, 1430), (300, 2020, 660, 2190), (1160, 2060, 1320, 2180), (160, 2200, 640, 2540), (1200, 2240, 1420, 2420),
           (940, 2900, 1040, 3040), (620, 1540, 880, 1740)]
# the one moment a crop lost: stretch 5's spirit following the light down the crack (local fill-pro inpaint)
FIX = [((660, 1560, 840, 1720), "a tiny round soft white spirit, a little glowing puffball with two small dark dot eyes, floating down inside "
        "a dark blue crack, following a thin thread of golden light into the deep blue dark. Soft gouache and watercolour painting.")]
def fix(canvas, out, seed):
    for i, ((x0, y0, x1, y1), prompt) in enumerate(FIX):
        wx0, wy0 = max(0, x0 - 176), max(0, y0 - 176); wx1, wy1 = min(W, wx0 + 512), min(H, wy0 + 512)
        win = canvas.crop((wx0, wy0, wx1, wy1)); mask = Image.new("L", win.size, 0)
        ImageDraw.Draw(mask).ellipse((x0 - wx0, y0 - wy0, x1 - wx0, y1 - wy0), fill=255)
        bi, bm = io.BytesIO(), io.BytesIO(); win.save(bi, "PNG"); mask.save(bm, "PNG"); bi.seek(0); bm.seek(0)
        o = replicate.run("black-forest-labs/flux-fill-pro", input={"image": bi, "mask": bm, "prompt": prompt, "steps": 50, "guidance": 40,
                          "output_format": "png", "safety_tolerance": 2, "seed": seed + 900 + i})
        r = requests.get(str(o), timeout=180); r.raise_for_status()
        img = Image.open(io.BytesIO(r.content)).convert("RGB").resize(win.size, Image.LANCZOS); img.save(f"{out}/fix-{i+1}.png")
        canvas.paste(img, (wx0, wy0), mask.filter(ImageFilter.GaussianBlur(10))); print("fix", i + 1, flush=True)

def seam(canvas, k, out, seed):  # inpaint a band over the seam between stretch k-1 and k (k = 1..7)
    band = 84; wy0 = max(0, B[k] - 256); wy1 = min(H, wy0 + 512)
    win = canvas.crop((0, wy0, W, wy1)); mask = Image.new("L", win.size, 0)
    md = ImageDraw.Draw(mask); md.rectangle((0, B[k] - band - wy0, W, B[k] + band - wy0), fill=255)
    for (x0, y0, x1, y1) in PROTECT: md.rectangle((x0 - 24, y0 - 24 - wy0, x1 + 24, y1 + 24 - wy0), fill=0)
    bi, bm = io.BytesIO(), io.BytesIO(); win.save(bi, "PNG"); mask.save(bm, "PNG")
    prompt = ("Soft gouache and watercolour painting, painterly brush texture, one continuous picture: " + SEAM[k] +
              ", blending smoothly with soft mist and light, empty of figures.")
    for attempt in range(3):
        try:
            bi.seek(0); bm.seek(0)
            o = replicate.run("black-forest-labs/flux-fill-pro", input={"image": bi, "mask": bm, "prompt": prompt, "steps": 50, "guidance": 30,
                              "output_format": "png", "safety_tolerance": 2, "seed": seed + 500 + k})
            r = requests.get(str(o), timeout=180); r.raise_for_status(); break
        except Exception as e:
            print("fail seam", k, e, flush=True); time.sleep(15)
    else: raise SystemExit("seam failed")
    img = Image.open(io.BytesIO(r.content)).convert("RGB")
    if img.size != win.size: img = img.resize(win.size, Image.LANCZOS)
    img.save(f"{out}/seam-{k}.png")
    canvas.paste(img, (0, wy0), mask.filter(ImageFilter.GaussianBlur(16))); print("seam", k, flush=True)

if __name__ == "__main__":
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    seed = int(sys.argv[sys.argv.index("--seed") + 1]) if "--seed" in sys.argv else 429
    only = [int(v) - 1 for v in sys.argv[sys.argv.index("--only") + 1].split(",")] if "--only" in sys.argv else None
    if "--seams" not in sys.argv:
        for s in (only if only is not None else range(8)):
            gen_panel(s, out, seed); time.sleep(3)
    else:
        canvas = lay(out)
        for k in range(1, 8): seam(canvas, k, out, seed); time.sleep(3)
        fix(canvas, out, seed)
        canvas.crop((0, 0, W, B[-1])).save(f"{out}/strip-1536.png")
        canvas.crop((0, 0, W, B[-1])).resize((1520, round(CSS_H * 2)), Image.LANCZOS).save(f"{out}/strip-2x.png")
        print("strip done")
