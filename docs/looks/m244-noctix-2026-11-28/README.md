# M244 sheet 26: NOCTIX's four AWAKENED forms (2026-11-28, OWNER PREVIEW). The fourth and last Noctyx-line awakened sheet.
Canon spirits-species.md 'Named, the Noctyx line': **Noctix (Water):** Noctithar (Champion) · **Undelle** (Virtuoso, pure) · Noctivex (Ace) · Noctixeth (Enigma).
Locked art = athernyx assets/stage3 157-160 (looked at, never traced, never in this repo). `line-sheet.jpg` = OUR renders only: the live Noctix
(dial 1.9), then the four at true relative size (dial / 3.0), three-quarter idle over front idle. Private side-by-side vs the locked art:
athernyx assets/stage3/sheets/m244-noctix-awakened-vs-locked.jpg.

## Built off the live Noctix, by name, on the live Noctyx-line flier rig (sheets 20 + 21's route)
- `tools/sculpt_noctxaw.py <form>` imports the live line tools (m202-noctyx-line tools/noct.py) and sheet 20's generic parts
  (m244-noctara tools/sculpt_noctaw.py: muscle, fangs, tube / blob / add, aura_mesh), both unedited. Each form = a noct.FORMS entry starting
  from the live Noctix's (teal coat, water-drop gem, bubbles + swirls, open smile), plus Noctivex's fin feet.
- Art rule (Alex 11-28, on Leparceth): a POSE or a new idea before a solid element prop. So every motif (`aura`, drawn as ENERGY) is the water
  doing something because of what SHE is doing, never a prop she holds: his downdraft's wake, her ripples, the runner's spray, the lure.
- `tools/rig_noctxaw.py <form>` = sheet 21's rig wrapper re-pointed: rig_noct.py unchanged (32 bones), idle wings OPEN. Noctithar's legs hang in
  every resting clip and his wake (under his feet in the sculpt) is his lowest point, so the wake sits on the floor and his body floats over it;
  Undelle stands flat in her ripple rings (pointed toes were tried: the game re-plants the feet, so she floated 4.9 cm in the gallery). 1 mm ground headroom.

| form | branch | dial | body + pose | motif (aura) |
|---|---|---|---|---|
| noctithar | Champion | 3.0 | the brute: shaggy crown + cheek ruff, muscled chest, widest wings, HOVERING low, legs hanging | none (PROP-STRIP 11-29: wake rings + spray stripped; rig FLOOR holds him at the height the wake gave him) |
| undelle | Virtuoso, pure | 2.6 | the dancer: slim, pale, tall ears, a curled tail, wings raised like arms, standing in her rings | none (PROP-STRIP 11-29: ripple rings stripped) |
| noctivex | Ace | 2.55 | the runner: lean, long wings swept back, open grin, broad flat FIN feet | none (PROP-STRIP 11-29: spray stripped) |
| noctixeth | Enigma | 2.85 | the pebble: round, small wings, bubbles, the drop gem, fangs | a LURE: a thin stalk off her brow arcing out front, a glowing drop at its tip |

## Rough / for Alex
1. Noctithar's art hovers high over a splash; here he floats ~15 cm glb over his wake (the floor check reads the wake, not his feet).
2. Undelle stands flat; her art balances on one toe (a toe pose floats in the game). Noctivex's run is the line's flight clip (the rig's run = fly); her art runs on the water.
3. Noctixeth's lure comes off her brow, not her mouth (no jaw rig); the lure glows as energy.
4. No ear / tail springs baked (as sheets 20 + 21).
5. Player-facing text: none added (the names are the canon line, word for word, read by spirit-noctixaw.test against the canon file).

## Rebuild
```
cd tools; uv run --no-project --with numpy,scipy,trimesh,networkx python sculpt_noctxaw.py <form> ../build/<form>.glb
uv run --no-project --with numpy,scipy,trimesh,networkx python rig_noctxaw.py <form>     (-> ../build/<form>-rigged.glb + ../<form>-metrics.json)
/opt/blender/blender -b -P render_noct.py -- ../build/<form>-rigged.glb ../build/fr/<form>-three.png idle:0.1 three 2.0 .62   (and front)
python3 sheet.py ../build/fr      (line sheet + icons + the private vs-locked sheet); copy the rigged glbs into public/open/spirits/
```
