"""M575 ROSTER (Alex 12-12, after the pilot): a Magi card face for EVERY spirit, for the Collection Book. NOT wired into the game.
  - 40 second forms: ref = locked stage-2 Grimoire art (assets/stage2/NNN-<form>.png); look = SIGNED canon line form.<x>.seen
    (CANON/game/shimmer-lines-batch-2026-12-04c.md), read at run time, quoted word for word.
  - 160 awakened forms: ref = locked stage-3 Grimoire art (assets/stage3/grimoire-ledger-stage3.json locks; the 4 Vulnarc
    awakened are 3D-model locks, ref = their shipped icon). Look = SIGNED form.<x>.seen (12-04d, #001-040) when it exists;
    otherwise the locked art alone carries the look (no line is retyped or invented).
  - 10 bases: already have shipped C faces on their affinity element (public/magii/c + the pilot's rabbit_earth); no calls.
Same route as the shipped C faces and the pilot: black-forest-labs/flux-kontext-pro on Replicate (commercial), never flux-dev.
Alex 12-12 rulings baked in: canon BODY colours kept, the element shows in light/glow; cuter + brighter glow + dark void
(no lit ground scene); Vulnara a true Mana purple; every BIRD (Hovari + Athowl lines) its own pose, feathers carry the element.
  python3 m575_roster_gen.py gen OUTDIR [key ...] [--seed N] [--jobs 6]   (default: every key missing from OUTDIR)
  python3 m575_roster_gen.py webp OUTDIR      -> FACES/<key>.webp at 330x440 (the C size)
  python3 m575_roster_gen.py sheet BATCH      -> LOOKS/<batch>.jpg   (BATCH = mana|storm|earth|water|awakened-<el>|bases)
  python3 m575_roster_gen.py manifest         -> LOOKS/manifest.json
  python3 m575_roster_gen.py prompts [key ...]"""
import json, os, re, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import card_full_gen as C  # noqa: E402  (MODEL / LIGHT / TINT: the shipped C recipe)

A = '/root/athernyx/'
SPECIES = A + 'CANON/world/spirits-species.md'
LINES2 = A + 'CANON/game/shimmer-lines-batch-2026-12-04c.md'   # signed 12-04: 40 second-form Seen lines
LINES3 = A + 'CANON/game/shimmer-lines-batch-2026-12-04d.md'   # signed 12-04: awakened Seen lines #001-040
LEDGER3 = A + 'assets/stage3/grimoire-ledger-stage3.json'
S2, S3 = A + 'assets/stage2/', A + 'assets/stage3/'
ICON = '/root/ather-games/public/open/spirits/'
LOOKS = '/root/ather-games/docs/looks/m575-roster-2026-12-12'
FACES = LOOKS + '/faces'
ELS = ['mana', 'storm', 'earth', 'water']
# game species code -> canon base name (docs/design/m575-spirit-roster-audit.md)
BASE = {'fox': 'Vulnyx', 'axolotl': 'Manalotl', 'waterbear': 'Dewbear', 'turtle': 'Shellmere', 'owl': 'Athowl',
        'frog': 'Croakling', 'firefly': 'Luminara', 'rabbit': 'Lepara', 'hummingbird': 'Hovari', 'bat': 'Noctyx'}
BIRDS = {'Hovari', 'Athowl'}


def species_text():
    return open(SPECIES).read()


def base_rows():
    """canon base table: name -> (affinity, full table line)"""
    out = {}
    for l in species_text().split('## The 10 Base Forms', 1)[1].split('\n---', 1)[0].splitlines():
        m = re.match(r'\| \*\*(\w+)\*\* \| (\S+) \| \w+ \| (\w+) \|', l)
        if m:
            out[m.group(1)] = (m.group(3).lower(), l.strip())
    return out


def grid():
    """canon stage-2 grid: [(base, element, form)] x40"""
    g = species_text().split('### The 40 Second Forms', 1)[1].split('\n\n**', 1)[0]
    out = []
    for l in g.splitlines():
        if l.startswith('| **'):
            cells = [c.strip().strip('*') for c in l.split('|')[1:6]]
            base = cells[0].split()[0].strip('*')
            out += [(base, ELS[i], cells[i + 1]) for i in range(4)]
    return out


def seen(path, form):
    """the SIGNED canon Seen line word for word, or None"""
    for line in open(path):
        m = re.match(rf'form\.{form}\.seen\s+(.+?)\s*$', line)
        if m:
            return m.group(1)
    return None


def stage2_ref(form):
    hits = [f for f in os.listdir(S2) if re.fullmatch(rf'\d{{3}}-{form}\.png', f)]
    assert len(hits) == 1, (form, hits)
    return S2 + hits[0]


def stage3_ref(e):
    p = S3 + e['file']
    return p if os.path.exists(p) else ICON + e['name'].lower() + '-icon.png'


# ---- birds: one distinct pose per form (no two the same silhouette); feathers carry the element (Alex 12-12) ----
FEATHER = {'mana': 'its feathers are marked with softly glowing violet rune-glyphs',
           'storm': 'its feather tips are charged and crackling with tiny bright sparks',
           'earth': 'its feathers are edged with soft moss and small smooth stone plates',
           'water': 'its feathers have a wet iridescent sheen, beaded with droplets'}
POSE2 = {'lumari': 'hovering in place, wings a soft blur on both sides, body upright',
         'voltari': 'diving steeply downward head first, wings swept back tight',
         'obsidari': 'perched on a small floating stone, wings folded neatly at its sides',
         'tidari': 'rising with both wings flared high above its back',
         'mystowl': 'sitting upright, wings folded, facing straight forward, head tilted',
         'voltowl': 'swooping toward the viewer, wings spread fully wide, talons forward',
         'cragowl': 'standing tall with wings half open and lowered like a cloak',
         'tideowl': 'gliding in three-quarter profile, wings held level and outstretched'}
POSE3 = ['in a mid-air turn, banking sharply with one wing raised', 'hovering with wings cupped forward',
         'landing, legs reaching down, wings beating upward', 'perched still, wings wrapped close around its body',
         'climbing upward, wings on the downstroke', 'facing forward with wings spread wide and low',
         'diving at a slant, wings half folded', 'turned in profile, wings arched high behind']


def bird(e):
    if e['base'] not in BIRDS:
        return ''
    t = FEATHER[e['element']]
    return t[0].upper() + t[1:] + '. '


def pose(e):
    if e['base'] not in BIRDS:
        return ''
    if e['stage'] == 2:
        return POSE2[e['slug']]
    i = ELS.index(e['element']) * 4 + 'abgd'.index(e['branch'][0]) + (0 if e['base'] == 'Hovari' else 4)
    return POSE3[i % len(POSE3)]


LOCK = {'vulnara': 'Its crystal coat is a true bright violet purple, NOT blue, NOT indigo, NOT navy. ',
        'voltari': 'Its whole body and wings are jewel-bright indigo-violet and glow from within, NOT grey, NOT black, '
                   'NOT a silhouette. ',
        'mesamere': 'Clear glowing rune marks shine in the patterns of its shell. ',
        # restating each form's signed Seen line where pass 1 drifted from it
        'croakarc': 'Its body is indigo-violet, NOT white, NOT pale blue. ',
        'croakrill': 'KEEP the glowing lure: a slender stalk arching from the top of its head with a glowing orb at the tip. ',
        'croakara': 'KEEP the glowing lure: a slender stalk arching from the top of its head with a glowing orb at the tip. ',
        'croakore': 'KEEP the glowing lure: a slender stalk arching from the top of its head with a glowing orb at the tip. ',
        'obsidari': 'Its wings are dark, glassy and near black like volcanic glass, edged with green and amber. '}
MANA_NOT = 'The Mana light is violet purple, NOT blue. '

P = ("{keep} {look}{bird}Repaint it as a {cute} spirit in a "
     "soft, thick painterly storybook gouache style: big bright expressive eyes, soft rounded shapes, warm and appealing, "
     "NOT realistic, NOT gritty. It floats alone in an empty deep dark void, near black with a few faint star motes: NO "
     "ground, NO floor, NO landscape, NO scenery. It glows brightly from within, lit by {light}, a strong bright {tint} "
     "halo of light around it fading to dark at the edges, the creature centered and fully in frame. {lock}Its body keeps "
     "its own colours from the reference{desc}; the light, halo, motes and sparks around it are bright {tint}. "
     "No text, no border, no frame.")


def roster():
    """every spirit with a card face, in canon order"""
    out = []
    bases = base_rows()
    for code, name in BASE.items():
        aff, line = bases[name]
        key = f'{code}_{aff}'
        face = (f'/root/ather-games/docs/looks/m575-art-pilot-2026-12-12/faces/{key}.webp' if key == 'rabbit_earth'
                else f'/root/ather-games/public/magii/c/{key}.webp')
        out.append(dict(key=key, name=name, stage=1, element=aff, base=name, base_line=line, look=None,
                        source=f'{SPECIES} base table (affinity {aff}); face already shipped', ref=None, face=face))
    for base, el, form in grid():
        slug = form.lower()
        look = seen(LINES2, slug)
        assert look, f'no signed seen line for {form}'
        out.append(dict(key=f'{slug}_{el}', slug=slug, name=form, stage=2, element=el, base=base,
                        base_line=bases[base][1], look=look, source=f'{LINES2} form.{slug}.seen (SIGNED 12-04)',
                        ref=stage2_ref(slug)))
    for e in json.load(open(LEDGER3))['locks']:
        slug = e['name'].lower()
        base = BASE[e['analog']] if e['analog'] in BASE else e['spirit'].capitalize()
        look = seen(LINES3, slug)
        ledger_txt = e.get('canon_motifs') or e.get('verdict') or e.get('note') or ''
        out.append(dict(key=f'{slug}_{e["element"]}', slug=slug, name=e['name'], stage=3, element=e['element'],
                        base=base, second_form=e['second_form'], branch=e['branch'], branch_name=e['branch_name'],
                        base_line=bases[base][1], look=look,
                        source=(f'{LINES3} form.{slug}.seen (SIGNED 12-04)' if look else
                                f'{LEDGER3} lock n={e["n"]} (locked art carries the look; no signed Seen line yet)'),
                        ledger_line=ledger_txt, ledger_n=e['n'], ref=stage3_ref(e)))
    return out


def by_key():
    return {e['key']: e for e in roster()}


def prompt(e):
    El = e['element'].capitalize()
    ps = pose(e)
    keep = (f"Keep this exact creature's design, face, colours and markings, but CHANGE ITS POSE to a new pose: {ps}."
            if ps else 'Keep this exact creature, same design, face, proportions and markings.')
    return P.format(keep=keep, look=(e['look'] + ' ') if e['look'] else '', bird=bird(e),
                    cute='cute, friendly' if e['stage'] == 2 else 'cute but grand, heroic',
                    light=C.LIGHT[El], tint=C.TINT[El],
                    lock=LOCK.get(e['slug'], '') + (MANA_NOT if El == 'Mana' else ''),
                    desc=' and the description' if e['look'] else '')


def gen(out, e, seed):
    import replicate, requests
    dest = f'{out}/{e["key"]}.png'
    for _ in range(3):
        try:
            t0 = time.time()
            with open(e['ref'], 'rb') as s:
                o = replicate.run(C.MODEL, input={"prompt": prompt(e), "input_image": s, "aspect_ratio": "3:4",
                                                  "output_format": "png", "safety_tolerance": 2, "seed": seed})
            r = requests.get(str(o), timeout=120); r.raise_for_status()
            open(dest, 'wb').write(r.content)
            with open(f'{out}/calls.log', 'a') as f:
                f.write(f'{e["key"]} seed {seed} ok\n')
            print('saved', dest, 'seed', seed, f'{time.time() - t0:.1f}s', flush=True); return 1
        except Exception as ex:
            with open(f'{out}/calls.log', 'a') as f:
                f.write(f'{e["key"]} seed {seed} fail {str(ex)[:120]}\n')
            print('fail', e['key'], ex, flush=True); time.sleep(15)
    return 0


def webp(out):
    from PIL import Image
    os.makedirs(FACES, exist_ok=True)
    n = 0
    for e in roster():
        src = f'{out}/{e["key"]}.png'
        if e['stage'] > 1 and os.path.exists(src):
            dst = f'{FACES}/{e["key"]}.webp'
            if not os.path.exists(dst) or os.path.getmtime(dst) < os.path.getmtime(src):
                Image.open(src).convert('RGB').resize((330, 440), Image.LANCZOS).save(dst, quality=72, method=6); n += 1
    print('webp', n)


def batch(name):
    R = roster()
    if name == 'bases':
        return [e for e in R if e['stage'] == 1]
    if name.startswith('awakened-'):
        return [e for e in R if e['stage'] == 3 and e['element'] == name.split('-')[1]]
    return [e for e in R if e['stage'] == 2 and e['element'] == name]


def sheet(name):
    from PIL import Image, ImageDraw, ImageFont
    F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 18)
    f2 = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 15)
    es = batch(name)
    cols = 5 if len(es) <= 10 else 8
    rows = -(-len(es) // cols)
    W, H, G, T, L = 330, 440, 16, 40, 46
    im = Image.new('RGB', (G + cols * (W + G), T + rows * (H + L + G)), (14, 12, 20)); d = ImageDraw.Draw(im)
    d.text((G, 10), f'M575 roster: {name} ({len(es)} faces, flux-kontext-pro, NOT wired)', fill=(230, 220, 200), font=F)
    for i, e in enumerate(es):
        x, y = G + (i % cols) * (W + G), T + (i // cols) * (H + L + G)
        p = e.get('face') or f'{FACES}/{e["key"]}.webp'
        if os.path.exists(p):
            im.paste(Image.open(p).convert('RGB').resize((W, H)), (x, y))
        else:
            d.text((x + 10, y + H // 2), 'MISSING', fill=(255, 80, 80), font=F)
        stg = {1: 'base', 2: 'stage 2', 3: f'stage 3 {e.get("branch_name", "")}'}[e['stage']]
        d.text((x, y + H + 3), e['name'], fill=(255, 255, 255), font=F)
        d.text((x, y + H + 24), f'{e["element"].capitalize()} · {stg}' + (f' · {e["second_form"]}' if e['stage'] == 3 else ''),
               fill=(190, 190, 200), font=f2)
    os.makedirs(LOOKS, exist_ok=True)
    im.save(f'{LOOKS}/{name}.jpg', quality=82); print('sheet', name, im.size)


def manifest():
    rows = []
    for e in roster():
        f = e.get('face') or f'{FACES}/{e["key"]}.webp'
        rows.append({k: e.get(k) for k in ('key', 'name', 'stage', 'element', 'base', 'second_form', 'branch_name',
                                            'base_line', 'look', 'source', 'ledger_line', 'ref')} |
                    {'file': f.replace('/root/ather-games/', '') if os.path.exists(f) else None})
    json.dump({'_meta': {'row': 'M575', 'by': 'sprites-M575roster 2026-12-12', 'model': C.MODEL,
                         'licence': 'FLUX.1 Kontext [pro] via Replicate, commercial outputs (never flux-dev)',
                         'note': 'NOT wired. look = the SIGNED canon line quoted word for word when one exists; '
                                 'otherwise the locked Grimoire art is the only look source (ledger_line quoted for reference).'},
               'spirits': rows}, open(f'{LOOKS}/manifest.json', 'w'), indent=1, ensure_ascii=False)
    print('manifest', len(rows), 'rows', sum(1 for r in rows if r['file']), 'with a face')


if __name__ == '__main__':
    a = sys.argv[1:]
    cmd = a.pop(0)
    if cmd == 'sheet':
        sheet(a[0])
    elif cmd == 'webp':
        webp(a[0])
    elif cmd == 'manifest':
        manifest()
    elif cmd == 'prompts':
        K = by_key()
        for k in a or list(K):
            if K[k]['stage'] > 1:
                print(k, '|', K[k]['ref'], '\n ', prompt(K[k]))
    elif cmd == 'gen':
        for line in open("/root/guardia-core/.env"):
            if line.startswith("REPLICATE_API_TOKEN"):
                os.environ["REPLICATE_API_TOKEN"] = line.split("=", 1)[1].strip().strip('"')
        seed, jobs = 575, 6
        if '--seed' in a:
            i = a.index('--seed'); seed = int(a[i + 1]); del a[i:i + 2]
        if '--jobs' in a:
            i = a.index('--jobs'); jobs = int(a[i + 1]); del a[i:i + 2]
        out = a.pop(0); os.makedirs(out, exist_ok=True)
        K = by_key()
        keys = a or [k for k, e in K.items() if e['stage'] > 1 and not os.path.exists(f'{out}/{k}.png')]
        print(len(keys), 'calls', flush=True)
        from concurrent.futures import ThreadPoolExecutor
        with ThreadPoolExecutor(jobs) as ex:
            n = sum(ex.map(lambda k: gen(out, K[k], seed), keys))
        print('CALLS_OK', n, flush=True)
