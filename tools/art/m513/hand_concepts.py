"""M513 s1: keeper HAND style concept sheet. flux-KONTEXT-PRO (commercial licence; never flux-dev) repaints
  (1) the pose blockout (hand_blockout_bpy.py: 6 cells, Alex's rig: thumb 2 joints, index + middle, ring+pinky = ONE flipper)
once per style option A-D (grey blockout: `-- out.png grey`, so the repaint must bring the material). ~$0.04/call.
The body-scale view is NOT a kontext call (it invented arms and five fingers when asked to swap the ovals): hand_sheet.py
pastes each option's own rest-pose hand over the ovals of the live keeper body crop. Prompts recorded in OUTDIR/prompts.json.
  python3 hand_concepts.py OUTDIR BLOCKOUT.png A B C D [--seed N]"""
import os, sys, time, json, requests, replicate
for line in open("/root/guardia-core/.env"):
    if line.startswith("REPLICATE_API_TOKEN"):
        os.environ["REPLICATE_API_TOKEN"] = line.split("=", 1)[1].strip().strip('"')
MODEL = "black-forest-labs/flux-kontext-pro"
STYLE = {
 'A': ("Puffy toon glove",
       "soft, plump, slightly inflated cartoon gloves: smooth rounded sausage-like fingers with big round fingertips, a thick rounded "
       "palm, warm brown matte felt-like fabric, a thick dark ink outline and simple two-tone cel shading"),
 'B': ("Stitched leather mitt",
       "thick padded brown leather work gloves: visible pale saddle stitching running along each finger and round the palm edge, "
       "a short rolled leather cuff band at the base of the palm whipped with tan cord, scuffed lighter edges, chunky and soft, a dark "
       "ink outline and simple painted shading"),
 'C': ("Carved wood toy",
       "chunky hand-carved wooden toy hands: broad flat knife-cut facets on every part, each finger made of blunt carved wooden blocks "
       "with a visible pegged joint between the two segments, warm walnut-brown wood with a faint grain, a dark ink outline and flat "
       "painted shading on the facets"),
 'D': ("Chunky clay",
       "soft hand-sculpted clay hands like a stop-motion puppet: an oversized chunky thumb, short blunt stubby tapered fingers, a "
       "thick heavy palm, matte warm brown clay with faint fingertip-smoothing marks, a dark ink outline and soft simple shading"),
}
POSES = ("Keep exactly the same six hands in the same six places with the same poses and camera angles: top row = open hand at rest, "
         "hand gripping a plain grey handle, hand pointing to the right with the index finger; bottom row = peace sign, thumbs up, "
         "the back of the hand gripping the handle seen from behind. ")
KEEP = ("These are cartoon three-finger MITTEN hands: every hand has exactly four digits, counting the thumb: one thumb, one index "
        "finger, one middle finger, and ONE wide flat rounded paddle like a mitten where the ring and little finger would be. Copy the "
        "digit shapes of the input exactly, never add fingers, never split the wide paddle, never five fingers. Keep the small glowing pale-blue gem set into the back of the hand. "
        "The hands float with no wrist, arm or sleeve. Plain flat cream background, no text, no shadows on the ground. Stylised chunky "
        "simple cartoon game art like a cosy 3D toy, not realistic: no skin, no fingernails, no wrinkles.")
out, blk = sys.argv[1:3]
opts = [a for a in sys.argv[3:] if a in STYLE]
seed = int(sys.argv[sys.argv.index('--seed') + 1]) if '--seed' in sys.argv else 513
os.makedirs(out, exist_ok=True)
rec = json.load(open(f"{out}/prompts.json")) if os.path.exists(f"{out}/prompts.json") else {}


def run(src, prompt, dest, ar):
    if os.path.exists(dest):
        return
    for attempt in range(3):
        try:
            with open(src, 'rb') as s:
                o = replicate.run(MODEL, input={"prompt": prompt, "input_image": s, "aspect_ratio": ar,
                                                "output_format": "png", "safety_tolerance": 2, "seed": seed})
            r = requests.get(str(o), timeout=120); r.raise_for_status(); open(dest, 'wb').write(r.content)
            print('saved', dest, flush=True); return
        except Exception as e:
            print('fail', dest, e, flush=True); time.sleep(15)


for d in opts:
    name, s = STYLE[d]
    pp = f"Repaint these keeper hands as {s}. " + POSES + KEEP
    run(blk, pp, f"{out}/{d}-poses.png", "match_input_image"); time.sleep(8)
    rec[d] = {"style": name, "model": MODEL, "seed": seed, "poses_prompt": pp}
    json.dump(rec, open(f"{out}/prompts.json", 'w'), indent=1)
