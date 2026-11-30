# M244 sheet 33: VOLTBEAR's four AWAKENED forms (2026-11-30, PUBLIC). The third Dewbear-line sheet.
Canon spirits-species.md 'Named, the Dewbear line': **Voltbear (Storm):** Voltbrok · Voltbelle · **Voltik** (Ace, pure) · Voltbeth.
Locked art = athernyx assets/stage3 101-104 (Alex 'yes x 24', ad52199; looked at, never traced, never in this repo).
`line-sheet.jpg` = OUR renders only, tri counts over each: the live Voltbear (dial 2.13), then the four at true relative size (dial / 3.8),
three-quarter idle over front idle. Private side-by-side vs the locked art: athernyx assets/stage3/sheets/m244-voltbear-awakened-vs-locked.jpg.

## Pipeline: sheet 31's (Tidebear), unedited
- `tools/sculpt_voltbaw.py <form>` imports `../../m244-tidebear-2026-11-30/tools/sculpt_tidebaw.py` (disp(), cones(), finish_tb) which
  imports sheet 27's sculpt_lumaw.py (bear(), eyes(), Geo). `tools/rig_voltbaw.py` = rig_tidebaw.py with the sculpt module renamed
  (24-bone quadruped plan: walk / run / idle / sit / lie).
- New here: RAISED LIGHTNING VEINS (`bolt()` zigzags laid on the base body, swept as capsules = a ridge in the silhouette, coloured pale,
  with the aura's glow ribbon on top), real grooves between Voltbrok's chest plates, Voltik's tardigrade bands (ridges ringing the torso).
- COLOUR (the 11-30 lesson): the art's bears are SKY-BLUE crystal hide; the yellow is only the backdrop. Body pixels sampled off the art:
  hue 200-205, saturation 0.32-0.41, mean #7096ae..#7aacc8. PAL is written in DISPLAY hex and stored linear (disp()); the line test
  asserts the display-space mean body colour sat >= 0.27 and hue 195-215 (spirit-voltbearaw.test).
- Budget (hub 11-30): body + aura <= 19k tris, eyes excluded.

| form | branch | dial | body + pose | motif (aura, energy) |
|---|---|---|---|---|
| voltbrok | Champion | 3.6 | the crystal-hide bruiser: a crown of spikes round her head, scowl, fangs, crystal pauldrons with three spikes each, grooved chest plates, raised veins over chest, forelegs and haunches | light along the veins + at the spike roots |
| voltbelle | Virtuoso | 3.4 | the plump performer: big round head, open smile, blush, a static-fur ruff of spikes round her neck, a spiked tail | static on the ruff tips + zigzag sparks in the air over her shoulders |
| voltik | Ace, PURE | 3.8 | the heavy strider (the biggest): long and low, hard brow, tardigrade bands round the torso, dorsal spikes, spiked tail, a forked raised vein shoulder to hind leg | light along the fork |
| voltbeth | Enigma | 3.3 | the hushed one: deeper blue, heavy and calm, half-closed lids, small dorsal spikes, spiked tail, ONE thin raised thread crown to paw | the thread lit |

## Rough / for the hub look
1. All four walk on FOUR legs (the line's plan). Art: Voltbrok + Voltbelle stand upright, Voltik strides upright, Voltbeth sits.
   A biped rig for the Dewbear line is its own rig slice (sheets 27 + 31 carry the same note). Voltbelle's wave is a pose for that rig.
2. Left out on purpose (prop-strip / echo-strip law): Voltik's splash at her foot, Voltbeth's rain pool, the sky bolts behind them all.
3. Player-facing text: none added (names = the canon line word for word, read by spirit-voltbearaw.test against the canon file).

## Rebuild
```
cd tools; uv run --no-project --with numpy,scipy,trimesh,fast_simplification,networkx python sculpt_voltbaw.py <form> ../build/<form>.glb
/opt/blender/blender -b -P rig_voltbaw.py -- <form> ../build/<form>.glb ../build/<form>-rigged.glb ../<form>-metrics.json
/opt/blender/blender -b -P ../../m244-lumebear-2026-11-28/tools/render_lum.py -- ../build/<form>-rigged.glb ../build/fr/<form>-three.png idle:0.1 three 2.0 .62   (and front; also the live voltbear-rigged.glb)
python3 sheet.py ../build/fr      (line sheet + tri labels + icons + the private vs-locked sheet); copy the rigged glbs into public/open/spirits/
```
