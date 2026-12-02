"""M286 ground s1: three painted GROUND directions (grass / forest loam / path), each a top-down texture from
flux-1.1-pro (commercial; never flux-dev), ~$0.04/call. ground_tile.py then makes each seamless + a normal map.
  python3 ground_gen.py OUTDIR [A B C] [--n 1]"""
import os, sys, time, requests, replicate
for line in open("/root/guardia-core/.env"):
    if line.startswith("REPLICATE_API_TOKEN"):
        os.environ["REPLICATE_API_TOKEN"] = line.split("=", 1)[1].strip().strip('"')
MODEL = "black-forest-labs/flux-1.1-pro"
FLAT = ("Seamless tileable game ground texture, viewed straight down from directly above (orthographic top view, no horizon, "
        "no perspective, no vanishing point), evenly lit with soft flat daylight, no strong cast shadows, no objects, no text, "
        "no border, the pattern fills the whole square edge to edge with even density. ")
STYLE = {
 'A': "Hand-painted stylised game texture, painterly soft brush strokes, like a hand-painted fantasy RPG ground, gentle colour variation, cozy and warm. ",
 'B': "Stylised 3D-rendered game texture, crisp little clumps of chunky cartoon grass blades seen from above, each clump with a lighter tip and darker base, soft ambient occlusion between clumps, clean simple shapes, Nintendo-like. ",
 'C': "Stylised painted game texture, soft mossy ground with clover leaves and tiny moss cushions, a few scattered tiny glowing pale violet and soft cyan motes like faint magic specks in the moss, cozy and gentle. ",
}
SURF = {
 'grass': "Surface: fresh soft spring-green meadow grass, mid green with yellow-green and deeper green variation.",
 'loam': "Surface: darker forest floor, mossy green-brown loam with small leaf litter and dark soil peeking through, damp and rich.",
 'path': "Surface: a warm pale packed-earth footpath, sandy tan dirt with small rounded pebbles and a few tiny tufts, trodden smooth.",
}
out = sys.argv[1]; dirs = [a for a in sys.argv[2:] if a in STYLE] or list(STYLE)
os.makedirs(out, exist_ok=True)
for d in dirs:
  for s in SURF:
    dest = f"{out}/{d}-{s}.png"
    if os.path.exists(dest): continue
    for attempt in range(3):
      try:
        o = replicate.run(MODEL, input={"prompt": FLAT + STYLE[d] + SURF[s], "width": 1024, "height": 1024,
                                         "output_format": "png", "safety_tolerance": 2, "prompt_upsampling": False, "seed": 286})
        r = requests.get(str(o), timeout=120); r.raise_for_status(); open(dest, 'wb').write(r.content); print('saved', dest, flush=True); break
      except Exception as e:
        print('fail', dest, e, flush=True); time.sleep(15)
    time.sleep(11)
