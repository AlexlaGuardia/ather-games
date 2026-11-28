# M244 sheet 21: NOCTARC's four AWAKENED forms (2026-11-28, OWNER PREVIEW). The second Noctyx-line awakened sheet.
Canon spirits-species.md 'Named, the Noctyx line': **Noctarc (Storm):** Noctarkor (Champion) · Noctarcelle (Virtuoso) · **Keravis** (Ace, pure) · Noctarceth (Enigma).
Locked art = athernyx assets/stage3 149-152 (looked at, never traced, never in this repo). `line-sheet.jpg` = OUR renders only: the live Noctarc
(dial 2.1), then the four at true relative size (dial / 3.0), three-quarter idle over front idle. Private side-by-side vs the locked art:
athernyx assets/stage3/sheets/m244-noctarc-awakened-vs-locked.jpg.

## Built off the live Noctarc, by name, on the live Noctyx-line flier rig (sheet 20's route)
- `tools/sculpt_noctcaw.py <form>` imports the live line tools (m202-noctyx-line tools/noct.py) and sheet 20's generic parts
  (m244-noctara tools/sculpt_noctaw.py: muscle, fangs, tube / blob / add, aura_mesh), both unedited. Each form = a noct.FORMS entry starting
  from the live Noctarc's (pale fluff, brow crystal, lightning veins), plus: Noctarkor's forearm spines, Keravis's scaled chest (colour),
  Noctarceth's spike tail. Her motif = `aura`, drawn as ENERGY: sound RINGS on all four (canon: "sound shows as rings, as on the Noctarc lock").
- `tools/rig_noctcaw.py <form>` = sheet 20's rig wrapper re-pointed: rig_noct.py unchanged (32 bones), idle wings OPEN, Keravis FLIES
  (legs hanging, every resting clip lifted so her lowest point, the lightning, is 0.07 glb up), 1 mm ground headroom.

| form | branch | dial | body + pose | motif (aura) |
|---|---|---|---|---|
| noctarkor | Champion | 3.0 | the brute: muscled chest + shoulders, big claws, forearm spines, fanged mouth, red eyes, wide brown-ribbed wings | three sound rings either side of his head |
| noctarcelle | Virtuoso | 2.6 | a round fluffy puff, curled tail, near-white ghost wings, the shortest wings | a halo over her head, faint rings round her |
| keravis | Ace, pure | 2.55 | the slim dart, the longest wings, scaled chest, legs hanging, FLIES | concentric rings behind her, lightning beside her |
| noctarceth | Enigma | 2.85 | tall + thin, the line's tallest ears, lavender wings, a spike tail | rings round each ear, a crackle behind her legs |

## Rough / for Alex
1. Noctarkor keeps the line's soft face (no snarl rig); his art roars with an open mouth.
2. Noctarcelle stands on the flier legs; her art sits up on its haunches. Her wings are pale, not see-through.
3. Noctarceth's chest ruff is the coat's fluff, not the art's pointed bib.
4. No ear / tail springs baked (as sheet 20).
5. Player-facing text: none added (the names are the canon line, word for word, read by spirit-noctarcaw.test against the canon file).

## Rebuild
```
cd tools; uv run --no-project --with numpy,scipy,trimesh,networkx python sculpt_noctcaw.py <form> ../build/<form>.glb
uv run --no-project --with numpy,scipy,trimesh,networkx python rig_noctcaw.py <form>     (-> ../build/<form>-rigged.glb + ../<form>-metrics.json)
/opt/blender/blender -b -P render_noct.py -- ../build/<form>-rigged.glb ../build/fr/<form>-three.png idle:0.1 three 2.0 .62   (and front)
python3 sheet.py ../build/fr      (line sheet + icons + the private vs-locked sheet); copy the rigged glbs into public/open/spirits/
```
