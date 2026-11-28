# M244 sheet 27: LUMEBEAR's four AWAKENED forms (2026-11-28, OWNER PREVIEW). The first Dewbear-line awakened sheet.
Canon spirits-species.md 'Named, the Dewbear line': **Lumebear (Mana):** Lumebrak · Lumebaya · Lumebis · **Lumun** (Enigma, pure); the
Dewbear's second forms are a COCOON and 'the awakening is the break-out'. Locked art = athernyx assets/stage3 113-116 (Magii #19149; looked
at, never traced, never in this repo). `line-sheet.jpg` = OUR renders only: the live Lumebear (dial 2.14), then the four at true relative
size (dial / 3.4), three-quarter idle over front idle. Private side-by-side vs the locked art: athernyx assets/stage3/sheets/m244-lumebear-awakened-vs-locked.jpg.

## The break-out: a bear steps out of the vessel, in Lumebear's number space, on her skeleton plan
- `tools/sculpt_lumaw.py <form>` runs the live line's pipeline (m202-dewbear-line tools/bear_common.py, unedited) on a new body per form:
  a bear (trunk, chest, neck, head, muzzle, round ears, four legs + paws, tail nub) from her own numbers, then what her art adds. It adds an
  `aura` node (her motif, drawn as ENERGY by the game's glow). Glyphs are generic marks drawn by code (as Lumebear's), not canon runes.
- `tools/rig_lumaw.py <form>` = m202 rig_bear.py copied (the Dewbear line's 24-bone quadruped plan, walk / run / idle / sit / lie), changed only
  in: the head's weights take the front of her only (Lumebrak's shards + Lumun's cape ride the trunk), the aura is skinned like the eyes,
  the sit drop is solved so nothing (a folded foreleg either) goes under the floor, and the metrics add glb_long / span / tops / aura.

| form | branch | dial | body + pose | motif (aura) |
|---|---|---|---|---|
| lumebrak | Champion | 3.4 | the brute: huge belly, thick legs, big head with a snarl and fangs, pale crystal shards bursting from her back | gold cracks over her body, light where the shards break out, marks on her chest |
| lumebaya | Virtuoso | 2.9 | slender: raised neck and head, long legs, a long tail curling up at the tip, the vessel's staves worn as a skirt of plates | gold runes on every plate |
| lumebis | Ace | 2.8 | the runner: round, head low and forward, open smile + tongue | gold streaks over her, a streaming gold trail rising behind her |
| lumun | Enigma, pure | 3.1 | the vessel kept as a cloak: a rune-plated hood (open at the face) and a cape to 17 cm, paws out | gold runes on the cape + hood, a pale halo ring behind her head |

## Rough / for Alex
1. All four walk on FOUR legs (the line's tardigrade plan). Art: Lumebrak and Lumebaya stand upright on two, Lumun SITS. Ours: Lumebrak
   stands on all fours, Lumebaya stands tall-necked on four, Lumun stands under her cloak (her sit clip is there). A biped / seated idle is a
   rig slice of its own.
2. Lumebaya's plate skirt reads busy from the side (twelve hanging plates); her otter look is mostly the tail + slim build.
3. Lumebis's trail is ribbons of light, not flame; no puddle under her.
4. Lumun's hood is a soft dome, the art's hood is sharper; her halo is a flat ring behind the head (rides the head bone's neighbours).
5. Player-facing text: none added (names = the canon line word for word, read by spirit-lumebearaw.test against the canon file).

## Rebuild
```
cd tools; /tmp/vulnyx-spike/venv/bin/python sculpt_lumaw.py <form> ../build/<form>.glb
/opt/blender/blender -b -P rig_lumaw.py -- <form> ../build/<form>.glb ../build/<form>-rigged.glb ../<form>-metrics.json
/opt/blender/blender -b -P render_lum.py -- ../build/<form>-rigged.glb ../build/fr/<form>-three.png idle:0.1 three 2.0 .62   (and front; also the live lumebear-rigged.glb)
python3 sheet.py ../build/fr      (line sheet + icons + the private vs-locked sheet); copy the rigged glbs into public/open/spirits/
```
