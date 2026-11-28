# M244 sheet 25: NOCTORE's four AWAKENED forms (2026-11-28, OWNER PREVIEW). The third Noctyx-line awakened sheet.
Canon spirits-species.md 'Named, the Noctyx line': **Noctore (Earth):** **Petrakor** (Champion, pure) · Noctorelle · Noctoris · Noctormyr;
'the old gargoyle keeps its stone body but loses the parapet'. Locked art = athernyx assets/stage3 153-156 (Magii #19164; looked at, never
traced, never in this repo). `line-sheet.jpg` = OUR renders only: the live Noctore (dial 1.89), then the four at true relative size
(dial / 3.0), three-quarter idle over front idle. Private side-by-side vs the locked art: athernyx assets/stage3/sheets/m244-noctore-awakened-vs-locked.jpg.

## Built off the live Noctore, by name, on the live Noctyx-line flier rig
- `tools/sculpt_noctoaw.py <form>` imports the live line tools (m202-noctyx-line tools/noct.py) and sheet 20's generic parts
  (m244-noctara tools/sculpt_noctaw.py: muscle, shut eyes, tube / blob / add, aura_mesh), both unedited. Each form = a noct.FORMS entry
  starting from the live Noctore's (horns, brow gem, moss collar, belly heart), plus: Petrakor's grey stone plates (shoulders, chest, belly
  band, thighs, flanks) with moss on them, Noctorelle's two mushrooms on her horns, Noctormyr's moss patches (colour). Her motif = `aura`,
  drawn as ENERGY.
- `tools/rig_noctoaw.py <form>` = sheet 21's rig wrapper re-pointed: rig_noct.py unchanged (32 bones), idle wings OPEN, Noctoris FLIES
  (legs hanging, every resting clip lifted so her lowest point, the trail, is 0.07 glb up; a NAMED hoverer in m244-awakened-check), 1 mm ground headroom.

| form | branch | dial | body + pose | motif (aura) |
|---|---|---|---|---|
| petrakor | Champion, pure | 2.8 | the stone gargoyle: muscled dark-red body under grey stone plates, the widest red wings, amber eyes | green crystal shards on his shoulders + flanks, a green stone on his chest |
| noctorelle | Virtuoso | 2.45 | a round puff, eyes SHUT, the biggest ears, a mushroom on each horn, orange wings | a warm ring round her glowing heart, motes drifting round her |
| noctoris | Ace | 2.2 | the small dark dart, big dark eyes, a thin tail, the longest wings, FLIES | her heart's ring, an amber trail of light streaming behind her |
| noctormyr | Enigma | 2.7 | broad, low, grey-brown mossy stone, big claws, glowing amber eyes, pale ghost wings | amber glints on her stone, a ring round her small chest gem |

## Rough / for Alex
1. Petrakor stands upright on the flier legs; his art crouches on a rock, hands down. His plates read as a chest + shoulder armour, no forearm bracers.
2. Noctormyr keeps a stone nub where the line's brow gem sits (coloured as stone); her art crouches like a toad, ours stands (lowest of the four, not crouched).
3. Noctoris's trail is amber light, not flame.
4. No ear / tail springs baked (as sheets 20 + 21).
5. Player-facing text: none added (the names are the canon line, word for word, read by spirit-noctoreaw.test against the canon file).

## Rebuild
```
cd tools; /tmp/vulnyx-spike/venv/bin/python sculpt_noctoaw.py <form> ../build/<form>.glb
/tmp/vulnyx-spike/venv/bin/python rig_noctoaw.py <form>     (-> ../build/<form>-rigged.glb + ../<form>-metrics.json)
/opt/blender/blender -b -P render_noct.py -- ../build/<form>-rigged.glb ../build/fr/<form>-three.png idle:0.1 three 2.0 .62   (and front; also the live noctore-rigged.glb)
python sheet.py ../build/fr      (line sheet + icons + the private vs-locked sheet); copy the rigged glbs into public/open/spirits/
```
