"""M503 s2: TAVERN HERO art for the Magi hub (?home=b), one floating-island diorama per Magi tavern (src/lib/magi-taverns.ts).
Alex 12-08: "an icon for taverns that can sit as the main hero over the play button ... that modern AAA mobile game feel".
Pipeline (commercial-safe, the same model rule as the card art: flux-KONTEXT-PRO, never flux-dev):
  1. m503_blockout_bpy.py (headless Blender) = a layout sketch: same island, camera, sun + rim light for all three.
  2. kontext-pro repaints the blockout into a polished stylized 3D render on a flat grey ground (this file, `gen`).
  3. a RELIGHT pass (kontext again) gives the dusk rim light + glow; a KEY pass swaps only its background to flat green.
  4. `cut` chroma-keys + despills the green, trims, and writes public/magii/heroes/<id>.webp (RGBA, <= 250 KB).
Every shape is from SETTLED canon (see the blockout's docstring). Gaps (the taverns' own outsides, the 1672 skyship look)
are filled with the town's settled look only, and listed in the M503 board note for Magii.
  python3 m503_tavern_heroes.py gen  <dir> <id> [seed]      -> <dir>/gen-<id>-<seed>.png   (in: <dir>/in-<id>.png)
  python3 m503_tavern_heroes.py relight <dir> <id> <seed> <genfile> -> <dir>/lit-<id>-<seed>.png (pass 2: AAA relight)
  python3 m503_tavern_heroes.py cut  <dir> <id> <keyfile> [name] [outdir] -> public/magii/heroes/<name|id>.webp + <dir>/cut-<name>.png
  s4 (12-09): gale-haven redone (craggy cliff, the tavern front set into a rock arch); shipped as gale-haven-2.webp.
  s5 (12-09): michivile's floating ship loses its mast + sail (canon: skyships carry none): `fix` on the s2 key take; michivile-2.webp.
  python3 m503_tavern_heroes.py fix <dir> <id> <seed> <srcfile> -> <dir>/fix-<id>-<seed>.png"""
import os, sys, time
from collections import deque
from pathlib import Path
from PIL import Image, ImageFilter, ImageChops

MODEL = "black-forest-labs/flux-kontext-pro"
GROUND = (200, 200, 200)   # the flat ground the blockout sits on; kontext is told to keep it
OUT = Path(__file__).resolve().parents[3] / 'public/magii/heroes'

SCENE = {
    'fallen-cap': ("a cozy timber-and-stone village tavern built underneath a huge living mushroom that is still growing: its "
                   "thick pale stem rises behind the tavern and its broad rust-brown speckled cap spreads over the roof like an "
                   "umbrella, the gills under the cap black with chimney soot. A stone chimney under the cap trails a thin wisp "
                   "of smoke. Dusty ochre badlands ground with cracked earth, a few small mushrooms, lanterns on posts, barrels",
                   "warm amber"),
    'gale-haven': ("a harbour tavern cut into a towering, rugged natural sea cliff of weathered blue-grey layered rock (craggy "
                   "boulders, stepped ledges, cracks, moss, sea grass and small tufts of flowers on the ledges, never a flat wall or "
                   "a box): the tavern front is a hand-built timber facade set deep into an arched opening in the rock, with "
                   "small-paned glowing windows, a heavy plank door, a little gabled porch roof of wooden shingles, beams and "
                   "brackets, and a stone chimney flue rising from the rock above. An old patched canvas sail hangs slack and "
                   "sagging between two leaning poles as the awning over its door. Stepping stones lead to a small wooden dock "
                   "on a clear turquoise harbour pool at the front. On the cliff top stands a tall braced timber mooring tower "
                   "with a landing deck for skyships. No boats, no lighthouse",
                   "cool sea-blue"),
    'michivile': ("a squat timber port tavern built at the foot of a tall, thick wooden mooring post on a plank platform, with "
                  "a small wooden skyship tied to the top of the post by a rope, a faint violet rune glowing under its hull, "
                  "a little rope-coiled pier and a small pool of sea water on the coastal rock",
                  "soft violet"),
}
P = ("Turn this rough 3D blockout into a polished, high-end stylized 3D game render: the hero art of a premium modern mobile "
     "game, a small floating island diorama. Keep exactly the same layout, camera angle, proportions and composition. "
     "The island: {scene}. Rich hand-crafted materials and textures (wood grain, stone, moss), warm glowing windows, soft "
     "global illumination, a strong {rim} rim light along the edges, ambient occlusion, depth, a few tiny glowing motes in "
     "the air. Rocky underside of the island with hanging stones. Keep the background a plain, flat, uniform light grey "
     "with nothing in it: no sky, no clouds, no floor, no cast shadow on the background. No text, no letters, no words, no "
     "people, no creatures, no border, no frame.")


R = ("Relight and enrich this floating island diorama into premium AAA mobile game hero art. Keep the same object, layout, "
     "camera and shapes. Cinematic dusk lighting: a strong {rim} rim light outlining every edge, glowing windows and lanterns with "
     "soft bloom casting warm pools of light on the ground, deep saturated colours, crisp detailed stylized materials, contact "
     "shadows and ambient occlusion, subtle glossy highlights, a few glowing motes drifting around the island. Keep the background "
     "a plain, flat, uniform light grey with nothing in it. No text, no people, no creatures, no border.")


KEY = ("Replace only the background with a flat, solid, pure bright green chroma-key screen (#00FF00), perfectly uniform, "
       "edge to edge. Keep the floating island, its lights, glow and every detail exactly unchanged. No floor, no shadow on "
       "the green, no glowing motes on the green.")


# s5 (12-09): a targeted FIX pass on an already-shipped take: canon (world/transportation.md: skyship lift = lift-runes +
# mana cells, "No sails, no balloon") -> the Michivile hero's floating ship loses its mast + sail; nothing else may change.
FIX = {
    'michivile': ("There are two wooden vessels in the air. Leave the oval wooden hull tied on top of the tall mooring post "
                  "exactly as it is, with its rope and its glowing light underneath. Change only the smaller ship floating "
                  "lower on the right, beside the post: remove its mast, its sail, its flag and its rigging, so it is the same "
                  "wooden ship hull with a low railed deck and nothing standing above the deck, still floating in the same "
                  "place, the same size, with the same glowing rune light under its keel. Keep everything else exactly "
                  "unchanged: the island, the tavern, the post, the rope, the pool, the lamps, the lighting, the colours and "
                  "the flat background. Do not add anything new: no balloon, no sails, no masts, no lighthouse, no boats, no "
                  "people, no text."),
    # pass 2 on the chosen fix take (seed 62 dropped the rune lights): put the lift-rune glow back under both hulls
    'michivile-glow': ("Add back a small, soft, glowing pale violet-white rune light right under the keel of each of the two "
                       "wooden hulls in the air: one under the oval hull on top of the mooring post, and one under the smaller "
                       "ship hull floating on the right. Keep everything else exactly unchanged: the hull shapes, the island, "
                       "the tavern, the post, the rope, the pool, the lamps and the flat background. Do not add anything else: "
                       "no masts, no sails, no balloon, no lighthouse, no boats, no people, no text."),
}


def relight_prompt(i):
    return R.format(rim=SCENE[i][1])


def prompt(i):
    s, rim = SCENE[i]; return P.format(scene=s, rim=rim)


def gen(d, i, seed, src=None, key=False, fix=False):
    """src=None: the blockout pass (in-<id>.png); src=<a gen file>: the relight pass on it; key=True: the green-screen pass;
    fix=True: the FIX[i] edit on src (a shipped take), everything else kept"""
    import replicate, requests
    with open(src or d / f'in-{i}.png', 'rb') as f:
        o = replicate.run(MODEL, input={"prompt": FIX[i] if fix else KEY if key else relight_prompt(i) if src else prompt(i), "input_image": f, "aspect_ratio": "match_input_image",
                                        "output_format": "png", "safety_tolerance": 2, "seed": seed})
    url = o if isinstance(o, str) else (o.url if hasattr(o, 'url') else str(o))
    out = d / (f'fix-{i}-{seed}.png' if fix else f'key-{i}-{seed}.png' if key else f'lit-{i}-{seed}.png' if src else f'gen-{i}-{seed}.png'); out.write_bytes(requests.get(url, timeout=120).content); print('wrote', out)


def cut(d, i, src, lo=50, hi=110, name=None, out=OUT):
    """chroma key on the green-screen pass: k = G - max(R, B); k <= lo opaque, k >= hi clear, linear between; despill the
    green out of the kept edge pixels; trim; write the webp (<= 250 KB)."""
    im = Image.open(src).convert('RGB')
    r, g, b = im.split()
    mx = ImageChops.lighter(r, b)
    k = ImageChops.subtract(g, mx)                                     # green dominance, 0..255
    a = k.point(lambda v: 255 if v <= lo else 0 if v >= hi else round(255 * (hi - v) / (hi - lo)))
    a = a.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    g2 = ImageChops.darker(g, ImageChops.add(mx, Image.new('L', im.size, 4)))   # despill: G <= max(R,B)+4
    rgba = Image.merge('RGBA', (r, g2, b, a))
    bb = a.point(lambda v: 255 if v > 60 else 0).getbbox()
    rgba = rgba.crop(bb)
    name = name or i
    rgba.save(d / f'cut-{name}.png')
    out.mkdir(parents=True, exist_ok=True)
    tw = min(720, rgba.width); th = round(rgba.height * tw / rgba.width)
    small = rgba.resize((tw, th), Image.LANCZOS)
    for q_ in (88, 82, 76, 70):
        p = out / f'{name}.webp'; small.save(p, 'WEBP', quality=q_, method=6)
        if p.stat().st_size <= 250_000: break
    print('wrote', p, p.stat().st_size, 'B', small.size)


if __name__ == '__main__':
    cmd, d, i = sys.argv[1], Path(sys.argv[2]), sys.argv[3]
    if cmd == 'prompt': print(prompt(i))
    elif cmd == 'gen':
        for line in open('/root/guardia-core/.env'):
            if line.startswith('REPLICATE_API_TOKEN='): os.environ['REPLICATE_API_TOKEN'] = line.split('=', 1)[1].strip()
        gen(d, i, int(sys.argv[4]) if len(sys.argv) > 4 else 7)
    elif cmd == 'relight':   # relight <dir> <id> <seed> <genfile>
        for line in open('/root/guardia-core/.env'):
            if line.startswith('REPLICATE_API_TOKEN='): os.environ['REPLICATE_API_TOKEN'] = line.split('=', 1)[1].strip()
        gen(d, i, int(sys.argv[4]), sys.argv[5])
    elif cmd == 'key':       # key <dir> <id> <seed> <litfile>  (pass 3: background -> flat green, for a clean cut)
        for line in open('/root/guardia-core/.env'):
            if line.startswith('REPLICATE_API_TOKEN='): os.environ['REPLICATE_API_TOKEN'] = line.split('=', 1)[1].strip()
        gen(d, i, int(sys.argv[4]), sys.argv[5], key=True)
    elif cmd == 'fix':       # fix <dir> <id|FIX key> <seed> <srcfile>  (s5: the FIX[id] edit on a shipped take, e.g. its key pass)
        for line in open('/root/guardia-core/.env'):
            if line.startswith('REPLICATE_API_TOKEN='): os.environ['REPLICATE_API_TOKEN'] = line.split('=', 1)[1].strip()
        gen(d, i, int(sys.argv[4]), sys.argv[5], fix=True)
    elif cmd == 'cut':   # cut <dir> <id> <keyfile> [name] [outdir]: name = the file (a redrawn hero = <id>-<rev>, see home.ts HERO_REV)
        cut(d, i, sys.argv[4], name=sys.argv[5] if len(sys.argv) > 5 else None, out=Path(sys.argv[6]) if len(sys.argv) > 6 else OUT)
