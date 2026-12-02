"""M359 s3 (Alex 12-02): GENERATE the missing C (Living Light) faces so every spirit x element card in all 3 decks has art.
Same recipe as card_rev_gen.py (s1b/s2): flux-KONTEXT-PRO (commercial licence) restyles of the LOCKED canon base forms
(canon design-briefs/base-forms.md refs), never flux-dev. Adds the per-form locks base-forms.md names (frog lure, dewbear
anatomy, hovari gouache) and an explicit element colour lock (Mana violet / Storm gold / Earth green / Water blue): the gold
fox ref came back yellow on Water in s2 without it.
  python3 card_full_gen.py OUTDIR [key ...] [--seed N]     (keys like fox_water; default = every key missing from OUTDIR)
Then: python3 card_full_gen.py --webp OUTDIR  -> public/magii/c/<key>.webp at 330x440 (the s2 size)."""
import os, sys, time, re, requests
from concurrent.futures import ThreadPoolExecutor

MODEL = "black-forest-labs/flux-kontext-pro"
B = '/root/athernyx/assets/baseforms/'
REF = {'turtle': B + 'shellmere_03.png', 'owl': B + 'athowl_01.png', 'axolotl': B + 'manalotl_01.png',
       'waterbear': B + 'dewbear_final_01.png', 'fox': '/root/athernyx/assets/glim-reference-test/glim_lumin_01.png',
       'bat': B + 'noctyx_03.png', 'firefly': B + 'luminara_02.png', 'frog': B + 'croakling_v2_03.png',
       'rabbit': B + 'lepara_platy_02.png', 'hummingbird': B + 'hovari_v2_01.png'}
LIGHT = {'Mana': 'soft violet mana light with faint violet motes',
         'Storm': 'warm golden storm light with tiny crackling golden sparks',
         'Earth': 'deep green earth light with drifting glowing green motes',
         'Water': 'cool clear blue water light with soft blue mist'}
TINT = {'Mana': 'violet purple', 'Storm': 'warm gold', 'Earth': 'emerald green', 'Water': 'cool blue'}
NOT = {'Mana': 'not gold, not yellow, not blue', 'Storm': 'not violet, not blue, not green',
       'Earth': 'not gold, not yellow, not blue', 'Water': 'not gold, not yellow, not green'}
# per-form locks from canon base-forms.md lessons
LOCK = {'frog': 'KEEP the anglerfish lure: the slender stalk arching from the top of its head with the glowing lantern-orb at the tip. ',
        'waterbear': 'It is an eight-legged segmented tardigrade, NOT a mammal, not a bear. ',
        'hummingbird': 'A THICK gouache painting of a glowing SPIRIT, NOT a colored-pencil sketch, NOT a realistic bird illustration. ',
        'owl': 'Keep the glowing gold third-eye mark on its forehead. ',
        'turtle': 'Keep its little antennae and the runes on its shell. '}
P = ("Keep this exact creature, same design, face, proportions and markings, painted in the same soft storybook style, "
     "but place it on a deep dark night background and let it glow gently from within, lit by {light}, a soft halo of light "
     "around it fading to dark at the edges, the creature centered and fully in frame. {lock}The whole creature and its glow "
     "are tinted {tint} by this light ({not}). No text, no border, no frame.")


def keys_from_data():
    t = open('/root/ather-games/src/app/magii/lib/data.ts').read()
    s = set()
    for el, sp in re.findall(r"element: '(\w+)',\s*rune: '\w+',\s*spirits: \[([^\]]+)\]", t):
        for x in re.findall(r"'(\w+)'", sp):
            s.add(f'{x}_{el.lower()}')
    return sorted(s)


def prompt(key):
    sp, el = key.split('_'); El = el.capitalize()
    return P.format(light=LIGHT[El], lock=LOCK.get(sp, ''), tint=TINT[El], **{'not': NOT[El]})


def gen(out, key, seed):
    import replicate
    sp = key.split('_')[0]
    dest = f'{out}/{key}.png'
    for attempt in range(3):
        try:
            with open(REF[sp], 'rb') as s:
                o = replicate.run(MODEL, input={"prompt": prompt(key), "input_image": s, "aspect_ratio": "3:4",
                                                "output_format": "png", "safety_tolerance": 2, "seed": seed})
            r = requests.get(str(o), timeout=120); r.raise_for_status()
            open(dest, 'wb').write(r.content); print('saved', dest, 'seed', seed, flush=True); return 1
        except Exception as e:
            print('fail', key, e, flush=True); time.sleep(15)
    return 0


def webp(out):
    from PIL import Image
    for f in sorted(os.listdir(out)):
        if not f.endswith('.png'): continue
        im = Image.open(f'{out}/{f}').convert('RGB').resize((330, 440), Image.LANCZOS)
        im.save(f'/root/ather-games/public/magii/c/{f[:-4]}.webp', quality=72, method=6)
        print('webp', f[:-4])


if __name__ == '__main__':
    a = sys.argv[1:]
    if a[0] == '--webp':
        webp(a[1]); sys.exit(0)
    for line in open("/root/guardia-core/.env"):
        if line.startswith("REPLICATE_API_TOKEN"):
            os.environ["REPLICATE_API_TOKEN"] = line.split("=", 1)[1].strip().strip('"')
    seed = 359
    if '--seed' in a:
        i = a.index('--seed'); seed = int(a[i + 1]); del a[i:i + 2]
    out = a[0]; os.makedirs(out, exist_ok=True)
    keys = a[1:] or [k for k in keys_from_data() if not os.path.exists(f'{out}/{k}.png')]
    print(len(keys), 'calls:', keys, flush=True)
    with ThreadPoolExecutor(3) as ex:
        n = sum(ex.map(lambda k: gen(out, k, seed), keys))
    print('CALLS_OK', n, flush=True)
