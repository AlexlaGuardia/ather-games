"""M575 art PILOT (Alex 12-12): painterly Magi card faces for SECOND FORMS, from a generated pipeline; Alex judges one sheet.
Same route as card_full_gen.py (the shipped C 'Living Light' faces): black-forest-labs/flux-kontext-pro on Replicate
(commercial-licence outputs, ~$0.04 a call), restyling a LOCKED canon reference, never flux-dev.
  - second forms: ref = the locked stage-2 Grimoire art /root/athernyx/assets/stage2/NNN-<form>.png (kontext-pro locks,
    ledger assets/stage2/grimoire-ledger.json); the look line = the SIGNED canon line form.<form>.seen
    (CANON/game/shimmer-lines-batch-2026-12-04c.md), read from the file at run time, never retyped.
  - rabbit_earth (the one base-on-affinity gap): card_full_gen's own recipe + ref, unchanged.
Second forms keep their CANON body colours (the form IS its element); only the light, halo and motes carry the card's
element colour. (A base face tints the whole creature, because a base has no element of its own.)
  python3 m575_pilot_gen.py OUTDIR [key ...] [--seed N]   (default = all 5 pilot keys missing from OUTDIR)
  python3 m575_pilot_gen.py --webp OUTDIR                 -> docs/looks/m575-art-pilot-2026-12-12/faces/<key>.webp at 330x440 (the C size)
  python3 m575_pilot_gen.py --sheet OUT.jpg                -> judging sheet: pilots over the shipped C face of their base
Not wired into the game (pilot only)."""
import os, re, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import card_full_gen as C  # noqa: E402  (LIGHT / TINT / NOT / P / REF / prompt: the shipped C recipe)

S2 = '/root/athernyx/assets/stage2/'
CANON_LINES = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-04c.md'
# key -> (canon form name, locked stage-2 ref)
FORMS = {'vulnara_mana': ('vulnara', S2 + '001-vulnara.png'),
         'voltari_storm': ('voltari', S2 + '005-voltari.png'),
         'mesamere_earth': ('mesamere', S2 + '007-mesamere.png'),
         'marlotl_water': ('marlotl', S2 + '002-marlotl.png')}
# per-form locks, each restating its canon line (pilot v1: Voltari came back dark grey and backlit, not jewel-bright)
LOCK2 = {'voltari': 'Its whole body and wings are jewel-bright indigo-violet and glow from within, NOT grey, NOT black, '
                    'NOT a silhouette. '}
BASES = ['rabbit_earth']
KEYS = list(FORMS) + BASES
OUT_WEBP = '/root/ather-games/docs/looks/m575-art-pilot-2026-12-12/faces'  # docs, not public/: pilot only, not wired

P2 = ("Keep this exact creature, same design, face, proportions and markings: {seen} Paint it in a soft, thick "
      "painterly storybook style, place it on a deep dark night background and let it glow gently from within, lit by "
      "{light}, a soft {tint} halo of light around it fading to dark at the edges, the creature centered and fully in "
      "frame. {lock}Its body keeps its own colours from the reference and the description; the light, halo, motes and sparks "
      "around it are {tint}. No text, no border, no frame.")


def canon_seen(form):
    """The signed canon look line, word for word (fails loud if the canon file no longer carries it)."""
    for line in open(CANON_LINES):
        m = re.match(rf'form\.{form}\.seen\s+(.+?)\s*$', line)
        if m:
            return m.group(1)
    raise SystemExit(f'canon line form.{form}.seen not found in {CANON_LINES}')


def prompt(key):
    if key in BASES:
        return C.prompt(key)
    form, _ = FORMS[key]
    El = key.split('_')[1].capitalize()
    return P2.format(seen=canon_seen(form), lock=LOCK2.get(form, ''), light=C.LIGHT[El], tint=C.TINT[El])


def ref(key):
    return C.REF[key.split('_')[0]] if key in BASES else FORMS[key][1]


def gen(out, key, seed):
    import replicate, requests
    dest = f'{out}/{key}.png'
    for _ in range(3):
        try:
            t0 = time.time()
            with open(ref(key), 'rb') as s:
                o = replicate.run(C.MODEL, input={"prompt": prompt(key), "input_image": s, "aspect_ratio": "3:4",
                                                  "output_format": "png", "safety_tolerance": 2, "seed": seed})
            r = requests.get(str(o), timeout=120); r.raise_for_status()
            open(dest, 'wb').write(r.content)
            print('saved', dest, 'seed', seed, f'{time.time() - t0:.1f}s', flush=True); return 1
        except Exception as e:
            print('fail', key, e, flush=True); time.sleep(15)
    return 0


def webp(out):
    from PIL import Image
    os.makedirs(OUT_WEBP, exist_ok=True)
    for k in KEYS:
        if os.path.exists(f'{out}/{k}.png'):
            Image.open(f'{out}/{k}.png').convert('RGB').resize((330, 440), Image.LANCZOS).save(
                f'{OUT_WEBP}/{k}.webp', quality=72, method=6)
            print('webp', k)


# judging sheet: each pilot (top) over the shipped C face of its base (bottom), both at the C size 330x440, same crop
PAIR = {'vulnara_mana': 'fox_mana', 'voltari_storm': 'hummingbird_storm', 'mesamere_earth': 'turtle_earth',
        'marlotl_water': 'axolotl_water', 'rabbit_earth': 'rabbit_water'}
NAME = {'vulnara_mana': 'Vulnara (Mana)', 'voltari_storm': 'Voltari (Storm)', 'mesamere_earth': 'Mesamere (Earth)',
        'marlotl_water': 'Marlotl (Water)', 'rabbit_earth': 'Lepara (Earth)'}


def sheet(dest):
    from PIL import Image, ImageDraw, ImageFont
    F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 18)
    W, H, G, T = 330, 440, 16, 34
    im = Image.new('RGB', (G + 5 * (W + G), 2 * H + 4 * T + 2 * G), (14, 12, 20)); d = ImageDraw.Draw(im)
    d.text((G, 8), 'M575 art pilot: NEW (generated, flux-kontext-pro)', fill=(230, 220, 200), font=F)
    d.text((G, 2 * T + H + 8), 'SHIPPED C faces (same size, same crop)', fill=(230, 220, 200), font=F)
    for i, k in enumerate(KEYS):
        x = G + i * (W + G)
        im.paste(Image.open(f'{OUT_WEBP}/{k}.webp').convert('RGB'), (x, T + 4))
        d.text((x, T + H + 8), NAME[k], fill=(255, 255, 255), font=F)
        y2 = 3 * T + H + 4
        im.paste(Image.open(f'/root/ather-games/public/magii/c/{PAIR[k]}.webp').convert('RGB').resize((W, H)), (x, y2))
        d.text((x, y2 + H + 4), PAIR[k], fill=(200, 200, 200), font=F)
    im.save(dest, quality=85); print('sheet', dest, im.size)


if __name__ == '__main__':
    a = sys.argv[1:]
    if a and a[0] == '--sheet':
        sheet(a[1]); sys.exit(0)
    if a and a[0] == '--webp':
        webp(a[1]); sys.exit(0)
    if a and a[0] == '--prompts':
        for k in KEYS: print(k, '|', ref(k), '\n ', prompt(k))
        sys.exit(0)
    for line in open("/root/guardia-core/.env"):
        if line.startswith("REPLICATE_API_TOKEN"):
            os.environ["REPLICATE_API_TOKEN"] = line.split("=", 1)[1].strip().strip('"')
    seed = 575
    if '--seed' in a:
        i = a.index('--seed'); seed = int(a[i + 1]); del a[i:i + 2]
    out = a[0]; os.makedirs(out, exist_ok=True)
    keys = a[1:] or [k for k in KEYS if not os.path.exists(f'{out}/{k}.png')]
    print(len(keys), 'calls:', keys, flush=True)
    n = sum(gen(out, k, seed) for k in keys)
    print('CALLS_OK', n, flush=True)
