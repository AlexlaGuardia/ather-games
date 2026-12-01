"""M362 s1: the PACK panel UI concept sheet. flux-KONTEXT-PRO (commercial, never flux-dev) restyles of a prod screenshot of
today's Bag tab (scripts/m362-pack-shot.mts -> docs/looks/m362-pack-ui-2026-12-01/today/screen-bag.png), so each direction
keeps the real layout + contents (a reskin, not a redesign). ~$0.04/call.
  python3 pack_look_gen.py OUTDIR A B C [--n 2]"""
import os, sys, time, requests, replicate
for line in open("/root/guardia-core/.env"):
    if line.startswith("REPLICATE_API_TOKEN"):
        os.environ["REPLICATE_API_TOKEN"] = line.split("=",1)[1].strip().strip('"')
MODEL = "black-forest-labs/flux-kontext-pro"
SRC = "/root/ather-games/docs/looks/m362-pack-ui-2026-12-01/today/screen-bag.png"
KEEP = ("Keep the exact same layout, positions and proportions: the same panel in the same place on the same blurred game background, "
        "the title plaque at top center, the round close button top right, the tab row with the left and right tab buttons, the 'Hotbar 1-8' row of 8 slots "
        "with the same item icons and count numbers, the 'Bag' grid of 8 by 3 slots (first four filled with the same items, the rest empty), "
        "the wide 'Nothing picked' info box and the hint line at the bottom. Keep all the text legible and spelled the same. "
        "Only change the material, frame, slot and icon art of the panel. Hand-crafted game UI art, not a web page, no flat vector shapes, no rounded web cards.")
P = {
 'A': "Restyle the inventory panel as 'Carved Hearth pushed all the way': the frame is thick, hand-carved warm oak with deep gouged knife cuts and "
      "uneven chunky corner blocks carved with simple leaf notches, worn darker where hands hold it, pegged joints; the window inside is real aged "
      "parchment with fibres, faint stains and a deckled edge; each slot is a shallow well pressed into the parchment with a soft inked rim; the title "
      "'Bag' is burned into a small carved wooden plaque; one ember-orange accent marks the selected tab; the item icons become small hand-inked "
      "ink-and-watercolour drawings on the paper; display type is a hand-lettered warm serif.",
 'B': "Restyle the inventory panel as a slab of pale, plain, even-grained carved stone (like a pedestal stone), chiselled bevelled edges with "
      "slightly uneven hand-cut facets and a notched silhouette; at each of the four corners a small raw glowing violet mana crystal is set into the "
      "stone, lit from within, casting soft light on the stone; each slot is a square recess chiselled into the stone with crisp shadowed walls; the "
      "title 'Bag' is inscribed as chiselled capital letters; the item icons become fine engraved line drawings filled with a faint crystal glow; "
      "the hint text is lightly engraved; cool grey-cream stone with violet crystal light as the only accent.",
 'C': "Restyle the inventory panel as an open keeper's satchel: the frame is thick tan stitched leather with visible saddle stitching, scuffed edges "
      "and an uneven flap-shaped top edge with a leather strap and wooden toggle holding the title tag; the inner panel is soft moss-green wool felt; "
      "each slot is a small stitched felt pocket with a darker felt lining; the title 'Bag' is stamped and tooled into a leather tag; the tab buttons "
      "are small leather tags; the item icons become little embroidered-patch style illustrations with thread texture; the hint text is stamped "
      "into a leather strip along the bottom; warm tan, brown and moss green.",
}
out = sys.argv[1]; dirs = [a for a in sys.argv[2:] if a in P]
n = int(sys.argv[sys.argv.index('--n')+1]) if '--n' in sys.argv else 1
os.makedirs(out, exist_ok=True)
for d in dirs:
  for k in range(n):
    dest = f"{out}/{d}{k+1}.png"
    if os.path.exists(dest): continue
    for attempt in range(3):
      try:
        with open(SRC,'rb') as s:
          o = replicate.run(MODEL, input={"prompt": P[d]+" "+KEEP, "input_image": s, "aspect_ratio": "match_input_image",
                                           "output_format": "png", "safety_tolerance": 2, "seed": 362+k*101})
        r = requests.get(str(o), timeout=120); r.raise_for_status(); open(dest,'wb').write(r.content); print('saved', dest, flush=True); break
      except Exception as e:
        print('fail', dest, e, flush=True); time.sleep(15)
    time.sleep(11)
