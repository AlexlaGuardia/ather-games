# M244 sheet 20: NOCTARA's four AWAKENED forms (2026-11-28, OWNER PREVIEW). The first Noctyx-line awakened sheet.
Canon spirits-species.md 'Named, the Noctyx line': **Noctara (Mana):** Noctarok (Champion) · Noctaralys (Virtuoso) · Noctavex (Ace) · **Aethun** (Enigma, pure).
Locked art = athernyx assets/stage3 145-148 (looked at, never traced, never in this repo). `line-sheet.jpg` = OUR renders only: the live Noctara
(dial 1.78), then the four at true relative size (dial / 2.6), three-quarter idle over front idle. Private side-by-side vs the locked art:
athernyx assets/stage3/sheets/m244-noctara-awakened-vs-locked.jpg.

## Built off the live Noctara, by name, on the live Noctyx-line flier rig
- `tools/sculpt_noctaw.py <form>` imports the live line tools (m202-noctyx-line tools/noct.py, never edited) and adds each form as her own
  noct.FORMS entry (trunk, head, ears, wings, feet, colours) plus per-form parts: Noctarok's chest plates / shoulders / belly, fangs (eye mesh,
  unlit white), Noctaralys's shut eyes (coat-coloured eyeballs + a dark lash arc), Aethun's torn mantle. Her motif is an `aura` part drawn as
  ENERGY; each colour rides one bone. Marks are pattern only (rings, a wave): the art's runes are not reproduced.
- `tools/rig_noctaw.py <form>` runs the live rig_noct.py unchanged (32 bones, idle / walk hop / run = fly / glide / sit / lie / hang) and steps
  in at rigcore.write: the aura's bones, the idle with her WINGS OPEN (every one of the four arts; the live Noctara's idle cloaks them),
  Noctaralys's hover (legs tucked, lowest point 0.022 glb up in idle / walk / sit / lie), 1 mm ground headroom.

| form | branch | dial | body + pose | motif (aura) |
|---|---|---|---|---|
| noctarok | Champion | 2.6 | heavy: muscled chest + shoulders, thick legs, tall ears, fangs, violet eyes, the widest-but-one wings | gold belly rings + wave, brow ring |
| noctaralys | Virtuoso | 2.3 | a round fluffy puff, fluffy crown, eyes SHUT, short wings, legs tucked, HOVERS | gold belly rings, a tilted halo ring with three motes, brow ring |
| noctavex | Ace | 2.2 | the slim dart: narrow body, small head, the longest wings raised, amber eyes | a violet streak of three ribbons + specks trailing her |
| aethun | Enigma, pure | 2.45 | charcoal grey, the tallest ears, a torn mantle over her shoulders, amber eyes, small fangs | amber motes drifting round her head, brow ring |

## Rough / for Alex
1. Aethun's mantle reads faintly (olive on grey); the art's cloak is bigger and darker.
2. Noctarok keeps the line's soft face (no frown rig); his art scowls.
3. Noctavex's streak rides the root: behind her when she stands, streaming when she flies.
4. No ear / tail springs baked (the quality tool's springs are not wired for this rig yet).
5. Player-facing text: none added (the names are the canon line, word for word, read by spirit-noctaraw.test against the canon file).

## Rebuild
```
cd tools; uv run --no-project --with numpy,scipy,trimesh,networkx python sculpt_noctaw.py <form> ../build/<form>.glb
uv run --no-project --with numpy,scipy,trimesh,networkx python rig_noctaw.py <form>     (-> ../build/<form>-rigged.glb + ../<form>-metrics.json)
/opt/blender/blender -b -P render_noct.py -- ../build/<form>-rigged.glb ../build/fr/<form>-three.png idle:0.1 three 1.77 .55   (and front)
python3 sheet.py ../build/fr      (line sheet + icons + the private vs-locked sheet); copy the rigged glbs into public/open/spirits/
```
