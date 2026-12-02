"""M359 s1b (Alex 12-02 picked C, Living Light): regenerate the C illustrations in the LOCKED canon element colours
(Magii efd99d8: Mana violet, Storm gold, Earth green, Water blue). flux-KONTEXT-PRO (commercial) restyles of the locked
base forms (canon design-briefs/base-forms.md). 6 calls ~ $0.24.   python3 card_rev_gen.py OUTDIR"""
import os, sys, time, requests, replicate
for line in open("/root/guardia-core/.env"):
    if line.startswith("REPLICATE_API_TOKEN"):
        os.environ["REPLICATE_API_TOKEN"] = line.split("=", 1)[1].strip().strip('"')
MODEL = "black-forest-labs/flux-kontext-pro"
B = '/root/athernyx/assets/baseforms/'
REF = {'turtle': B + 'shellmere_03.png', 'owl': B + 'athowl_01.png', 'axolotl': B + 'manalotl_01.png',
       'waterbear': B + 'dewbear_final_01.png', 'fox': '/root/athernyx/assets/glim-reference-test/glim_lumin_01.png'}
LIGHT = {'Mana': 'soft violet mana light with faint violet motes',
         'Storm': 'warm golden storm light with tiny crackling golden sparks',
         'Earth': 'deep green earth light with drifting glowing green motes',
         'Water': 'cool clear blue water light with soft blue mist'}
# (element, rune, spirit): rune/spirit pairs are the build's Tavern Standard deck (src/app/magii/lib/data.ts)
CARDS = [('Mana', 'Barrier', 'turtle'), ('Mana', 'Barrier', 'owl'), ('Storm', 'Lightning', 'fox'),
         ('Earth', 'Stone', 'axolotl'), ('Water', 'Freeze', 'waterbear'), ('Water', 'Mist', 'owl')]
P = ("Keep this exact creature, same design, face, proportions and markings, painted in the same soft storybook style, "
     "but place it on a deep dark night background and let it glow gently from within, lit by {el}, a soft halo of light "
     "around it fading to dark at the edges, the creature centered and fully in frame. No text, no border, no frame.")
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for el, rune, sp in CARDS:
        dest = f"{out}/C_{el.lower()}_{sp}.png"
        if os.path.exists(dest): continue
        for attempt in range(3):
            try:
                with open(REF[sp], 'rb') as s:
                    o = replicate.run(MODEL, input={"prompt": P.replace('{el}', LIGHT[el]), "input_image": s,
                                                    "aspect_ratio": "3:4", "output_format": "png", "safety_tolerance": 2, "seed": 359})
                r = requests.get(str(o), timeout=120); r.raise_for_status(); open(dest, 'wb').write(r.content); print('saved', dest, flush=True); break
            except Exception as e:
                print('fail', dest, e, flush=True); time.sleep(15)
        time.sleep(11)
