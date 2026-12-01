"""M359 s1: the card-art look sheet's B/C illustrations. flux-KONTEXT-PRO (commercial) restyles of the LOCKED base-form refs
(athernyx/assets/baseforms, themselves kontext-pro). 8 calls ~ $0.32. Run from this folder: python3 card_look_gen.py B C
Outputs land in ./gen/ (not committed; the sheet is docs/looks/m359-2026-12-01/sheet.png)."""
import os, sys, time, requests, replicate
for line in open("/root/guardia-core/.env"):
    if line.startswith("REPLICATE_API_TOKEN"):
        os.environ["REPLICATE_API_TOKEN"] = line.split("=",1)[1].strip().strip('"')
MODEL="black-forest-labs/flux-kontext-pro"
B='/root/athernyx/assets/baseforms/'
SRC={'turtle':B+'shellmere_03.png','fox':'/root/athernyx/assets/glim-reference-test/glim_lumin_01.png','axolotl':B+'manalotl_01.png','owl':B+'athowl_01.png'}
EL={'turtle':'soft violet mana light','fox':'pale electric blue storm light with tiny sparks','axolotl':'warm amber earth light with drifting dust motes','owl':'cool teal water light with soft mist'}
P={
 'B':"Redraw this exact creature as a vintage two-tone woodcut engraving printed in dark ink on warm cream card stock, like an old tavern playing card illustration: fine hatched linework, crisp contour lines, no color except the dark ink and the cream paper, plain cream background, the creature centered and fully in frame. Keep its exact design, proportions, face and markings. No text, no border, no frame.",
 'C':"Keep this exact creature, same design, face, proportions and markings, painted in the same soft storybook style, but place it on a deep dark night background and let it glow gently from within, lit by {el}, a soft halo of light around it fading to dark at the edges, the creature centered and fully in frame. No text, no border, no frame.",
}
for d in sys.argv[1:]:
  for k,src in SRC.items():
    dest=f"gen/{d}_{k}.png"
    if os.path.exists(dest): continue
    prompt=P[d].replace('{el}',EL[k])
    for attempt in range(3):
      try:
        with open(src,'rb') as s:
          out=replicate.run(MODEL,input={"prompt":prompt,"input_image":s,"aspect_ratio":"match_input_image","output_format":"png","safety_tolerance":2})
        r=requests.get(str(out),timeout=120); r.raise_for_status(); open(dest,'wb').write(r.content); print('saved',dest,flush=True); break
      except Exception as e:
        print('fail',dest,e,flush=True); time.sleep(15)
    time.sleep(11)
