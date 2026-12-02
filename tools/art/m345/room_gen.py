"""M345/M359 card-room concept (Alex 12-02: a 3D room, the table is the focus, every seated player visible from your
own seat, "not a regular table, something that feels like mana tech", the room matches futuristic music).
flux-1.1-pro (commercial; never flux-dev), ~$0.04/call. 3 directions x 2 seeds.   python3 room_gen.py OUTDIR [A B C]
Seated players are faceless hooded silhouettes on purpose: who sits there (the regulars, chord mates) is canon/game, not art."""
import os, sys, time, requests, replicate
for line in open("/root/guardia-core/.env"):
    if line.startswith("REPLICATE_API_TOKEN"):
        os.environ["REPLICATE_API_TOKEN"] = line.split("=", 1)[1].strip().strip('"')
MODEL = "black-forest-labs/flux-1.1-pro"
VIEW = ("Stylised 3D game environment concept render, first-person view from a seat at a round card table, looking across the "
        "table at three other seated players, faceless hooded silhouettes, one on the left, one across, one on the right, all "
        "clearly visible. The table fills the lower half of the frame and is the brightest thing in the image. A few playing "
        "cards lie face up on the table as panels of light. Clean stylised shapes, soft bloom, cinematic, no text, no logos, no UI. ")
DIR = {
 'A': ("A small dark circular room lit almost only by the table. The round tabletop is a glowing violet mana surface like "
       "liquid light under glass, faint circuit traces in it; a thin ring of light runs around the table edge and brightens "
       "in front of each of the four seats; glowing conduit lines run from the table base across the dark floor and up into "
       "the walls, like veins of light; deep indigo shadows, violet and gold glow, futuristic and quiet."),
 'B': ("A round chamber like the inside of a machine orrery: the table is a dark stone ring floating over a slowly turning "
       "core of mana light, and thin gold rings rotate in the air above the table; four seats on a raised round dais, each "
       "seat with its own pale light ring; a ribbed dark ceiling, gold and cyan glow, a futuristic arcane machine room."),
 'C': ("A cosy old tavern back room of dark wood beams and stone, but the card table is mana tech: a heavy slab with a "
       "glowing inlaid circuit of violet and gold light in its top, light rising from the inlay, small brass conduit pipes "
       "running from the table legs into the floorboards; warm candle light behind, the cool table glow in front, old "
       "tavern meets futuristic machine."),
}
SEEDS = [345, 3451]
if __name__ == '__main__':
    out = sys.argv[1]; dirs = [a for a in sys.argv[2:] if a in DIR] or list(DIR)
    os.makedirs(out, exist_ok=True)
    for d in dirs:
        for sd in SEEDS:
            dest = f"{out}/{d}-{sd}.png"
            if os.path.exists(dest): continue
            for attempt in range(3):
                try:
                    o = replicate.run(MODEL, input={"prompt": VIEW + DIR[d], "aspect_ratio": "16:9", "output_format": "png",
                                                    "safety_tolerance": 2, "prompt_upsampling": False, "seed": sd})
                    r = requests.get(str(o), timeout=120); r.raise_for_status(); open(dest, 'wb').write(r.content); print('saved', dest, flush=True); break
                except Exception as e:
                    print('fail', dest, e, flush=True); time.sleep(15)
            time.sleep(11)
