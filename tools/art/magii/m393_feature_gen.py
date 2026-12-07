"""M393 s7: Play feature graphics with NEWLY GENERATED spirit art (Alex 12-07: "we won't be able to reuse the grimoire
image but maybe we can gen new images using them to make some that look the part").
The ten LOCKED base-form refs (CANON design-briefs/spirits.json) are REFERENCE only: each variant lays the cut refs out
as a rough collage (a layout sketch, never shipped) and flux-KONTEXT-PRO (commercial licence; never flux-dev) repaints
it into ONE new cozy storybook scene, told to keep every creature's species, design, colours and silhouette. The title
"Magi" is drawn afterwards in code in Great Vibes (SIL OFL 1.1), the font the card back's cursive M is baked from.
  python3 m393_feature_gen.py collage OUT              -> OUT/collage-<v>.png (layout sketches, free, no API)
  python3 m393_feature_gen.py gen OUT <v> [seed]       -> OUT/gen-<v>-<seed>.png (one kontext-pro call)
  python3 m393_feature_gen.py compose OUT <v>=<file> ... -> OUT/feature-<n>-1024x500.png (title in code, RGB)
Cutouts come from m393_feature_spirits.py's cache (CUT_CACHE)."""
import os, sys, math, random, time
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops

MODEL = "black-forest-labs/flux-kontext-pro"
CUT = Path(os.environ.get('CUT_CACHE', '/tmp/m393s6-cut'))
FONT = '/mnt/HC_Volume_104257736/guardia/fonts/GreatVibes-Regular.ttf'
CW, CH = 1536, 768            # collage = 2:1, kontext keeps the input's aspect
W, H = 1024, 500              # Play feature graphic

# variant -> (scene words, base ground colours inner/outer, [(spirit, cx, cy, height, flip)])  (collage px)
V = {
    'hearth': ("a warm cozy tavern hearth at night: a wooden floor and a soft woven rug, a crackling fireplace glow "
               "off to the side, warm amber firelight, floating golden sparks",
               (120, 72, 38), (34, 20, 18),
               [('athowl', 190, 230, 250, False), ('vulnyx', 260, 600, 300, False), ('luminara', 1330, 170, 150, True),
                ('shellmere', 1290, 610, 250, True), ('manalotl', 1040, 650, 190, False)]),
    'meadow': ("a cozy storybook meadow at dusk: soft grass and little flowers along the bottom, the sun already "
               "set behind low far hills with only a thin warm peach glow on the horizon, the middle and top of the sky "
               "a calm deep lavender-blue twilight with no sun in it, tiny lights drifting",
               (236, 198, 150), (120, 98, 140),
               [('hovari', 210, 200, 220, False), ('croakling', 230, 630, 240, False), ('dewbear', 520, 680, 160, False),
                ('lepara', 1330, 590, 300, True), ('luminara', 1320, 160, 140, True)]),
    'starry': ("a cozy starry night over a soft grassy hilltop, the middle of the sky deep dark blue and violet "
               "with only faint stars, a small crescent moon tucked high in a top corner (never in the middle), "
               "drifting light motes",
               (70, 70, 120), (16, 16, 40),
               [('noctyx', 1340, 170, 230, False), ('athowl', 220, 600, 270, False), ('vulnyx', 1300, 610, 290, True),
                ('hovari', 230, 190, 190, False), ('manalotl', 520, 670, 170, False)]),
}
LOCK = {'croakling': 'the frog keeps its anglerfish lure (a slender stalk arching from its head with a glowing orb at the tip)',
        'dewbear': 'the pale blue water bear stays an eight-legged segmented tardigrade, not a mammal',
        'athowl': 'the owl keeps the glowing gold mark on its forehead',
        'shellmere': 'the turtle keeps its little antennae and the runes on its shell',
        'hovari': 'the hummingbird stays a softly glowing painted spirit'}
P = ("Repaint this whole picture as ONE cohesive, cozy, hand-painted storybook illustration in soft gouache. "
     "Keep every creature EXACTLY as it is: the same species, the same design, face, colours, markings and proportions, "
     "in the same place and at the same size. Do not add, remove or redesign any creature. Give them soft shadows and "
     "light that sits them in the scene, playing happily around an empty open space in the middle. Turn the background "
     "into {scene}. Keep the whole middle of the picture clear and softly glowing, an empty space with nothing in it. "
     "{locks}. No text, no letters, no words, no border, no frame.")


def collage(v):
    scene, inner, outer, sp = V[v]
    g = Image.new('RGB', (CW, CH)); p = g.load()
    for y in range(CH):
        for x in range(CW):
            d = min(1.0, math.hypot((x / CW - .5), (y / CH - .5) * .5) / .56)
            p[x, y] = tuple(round(inner[i] + (outer[i] - inner[i]) * d) for i in range(3))
    g = g.convert('RGBA')
    for code, cx, cy, h, flip in sp:
        im = Image.open(CUT / f'{code}.png').convert('RGBA')
        im = im.resize((round(im.width * h / im.height), h), Image.LANCZOS)
        if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT)
        g.alpha_composite(im, (cx - im.width // 2, cy - im.height // 2))
    return g.convert('RGB')


def prompt(v):
    locks = '; '.join(LOCK[c] for c, *_ in V[v][3] if c in LOCK)
    return P.format(scene=V[v][0], locks=locks[0].upper() + locks[1:] if locks else '')


def gen(out, v, seed):
    import replicate, requests
    src = out / f'collage-{v}.png'; dest = out / f'gen-{v}-{seed}.png'
    with open(src, 'rb') as s:
        o = replicate.run(MODEL, input={"prompt": prompt(v), "input_image": s, "aspect_ratio": "match_input_image",
                                        "output_format": "png", "safety_tolerance": 2, "seed": seed})
    r = requests.get(str(o), timeout=120); r.raise_for_status(); dest.write_bytes(r.content)
    print('saved', dest, Image.open(dest).size, flush=True)


def title(img, cx, cy, size, ink=(0xd4, 0xa8, 0x43), glow_a=170):
    f = ImageFont.truetype(FONT, size); t = 'Magi'
    bb = ImageDraw.Draw(img).textbbox((0, 0), t, font=f); x, y = cx - (bb[0] + bb[2]) / 2, cy - (bb[1] + bb[3]) / 2
    def layer(dx, dy, col, a, blur):
        l = Image.new('RGBA', img.size, (0, 0, 0, 0)); ImageDraw.Draw(l).text((x + dx, y + dy), t, font=f, fill=col + (a,))
        return l.filter(ImageFilter.GaussianBlur(blur)) if blur else l
    img.alpha_composite(layer(0, 0, (20, 10, 6), 140, 22))           # dark halo for contrast on a busy painting
    img.alpha_composite(layer(3, 5, (0, 0, 0), 160, 5))              # drop shadow
    img.alpha_composite(layer(0, 0, ink, glow_a, 14))                # warm glow
    ol = Image.new('RGBA', img.size, (0, 0, 0, 0))                    # thin dark-brown rim so the ink reads on light ground
    ImageDraw.Draw(ol).text((x, y), t, font=f, fill=(58, 34, 14, 230), stroke_width=3, stroke_fill=(58, 34, 14, 230))
    img.alpha_composite(ol.filter(ImageFilter.GaussianBlur(0.8)))
    l = layer(0, 0, ink, 255, 0); img.alpha_composite(l)
    ramp = Image.linear_gradient('L').resize(img.size).point(lambda v: 255 - v)
    hi = Image.new('RGBA', img.size, (255, 238, 190, 0))
    hi.putalpha(ImageChops.multiply(l.getchannel('A'), ramp.point(lambda v: int(v * 0.3)))); img.alpha_composite(hi)


def compose(out, v, f, n):
    im = Image.open(f).convert('RGB')
    s = max(W / im.width, H / im.height); im = im.resize((math.ceil(im.width * s), math.ceil(im.height * s)), Image.LANCZOS)
    x0, y0 = (im.width - W) // 2, (im.height - H) // 2; im = im.crop((x0, y0, x0 + W, y0 + H)).convert('RGBA')
    title(im, W // 2, H // 2 - 8, 230)
    dest = out / f'feature-{n}-1024x500.png'; im.convert('RGB').save(dest); print('wrote', dest, Image.open(dest).size, Image.open(dest).mode)


if __name__ == '__main__':
    cmd, out = sys.argv[1], Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
    if cmd == 'collage':
        for v in V: collage(v).save(out / f'collage-{v}.png'); print('collage', v)
    elif cmd == 'prompt':
        print(prompt(sys.argv[3]))
    elif cmd == 'gen':
        for line in open('/root/guardia-core/.env'):
            if line.startswith('REPLICATE_API_TOKEN='): os.environ['REPLICATE_API_TOKEN'] = line.split('=', 1)[1].strip()
        gen(out, sys.argv[3], int(sys.argv[4]) if len(sys.argv) > 4 else 7)
    elif cmd == 'compose':
        for i, a in enumerate(sys.argv[3:]):
            v, f = a.split('=', 1); compose(out, v, f, 6 + i)
