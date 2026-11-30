# M244 sheet 34: CRAGBEAR's four AWAKENED forms (2026-11-30, PUBLIC). The Dewbear-line sheet after Tidebear.
Canon spirits-species.md 'Named, the Dewbear line': **Cragbear (Earth):** **Cragmok** (Champion, pure) · Cragbelle · Cragbris · Cragbeth.
Locked art = athernyx assets/stage3 105-108 (Alex 'yes x 24', ad52199; Cragbeth's geode-shell motif judged + kept 11-29; looked at, never
traced, never in this repo). `line-sheet.jpg` = OUR renders only, tris over each: the live Cragbear (dial 2.25), then the four at true
relative size (dial / 4.0), three-quarter idle over front idle. Private side-by-side: athernyx assets/stage3/sheets/m244-cragbear-awakened-vs-locked.jpg.

| form | branch | dial | body + pose (its own silhouette) | motif (aura, energy) | body / aura / eyes tris |
|---|---|---|---|---|---|
| cragmok | Champion, PURE | 4.0 | the colossus: hunched, boulder shoulders + forearms, pale claws, a grey rock mountain peak + amber crystal on her back, moss on the shoulders | glowing amber cracks over the stone hide | 12604 / 2400 / 8640 |
| cragbelle | Virtuoso | 3.3 | the plain round bear: big rump + belly, small smile, a moss mantle with drips and pink / cream wildflowers | the flower hearts | 10406 / 720 / 12240 |
| cragbris | Ace | 2.9 | the rolling boulder: one stone ball, big worried eyes, 'o' mouth, moss patches, a ring of 11 amber crystal studs, stub feet | the studs' inner light | 11480 / 216 / 8640 |
| cragbeth | Enigma | 3.6 | the geode tortoise-bear: long + low, a domed shell with a moss rim, a tall amber geode crest, a dark hollow in her flank | a little waterfall out of the hollow + the geode light | 14690 / 352 / 8960 |

Budget: body + aura <= 19k tris, eyes excluded (all four <= 15.1k). No decimation pass beyond the pipeline's.

## Colour (hub lesson from sheets 31 + 32)
PAL is DISPLAY hex sampled off each locked art (body clusters #c86f35 / #bd6d3a / #b68346 / #c07446) and stored linear through `disp()`
(imported from sculpt_tidebaw). Display mean body colour: sat .56-.65, hue 31-38. spirit-cragbearaw.test asserts sat >= .45 + hue 15-42;
mutation (each glb's COLOR_0 re-stored WITHOUT disp(), CRAGBEAR_GLB_DIR=<mutants>): 4/4 red (sat .32-.38).

## Rough / for the hub look
1. All four on FOUR legs (the line's 24-bone quadruped plan). Art: Cragbelle walks semi-upright; a Dewbear biped rig is its own slice.
2. Cragbris has tiny ear nubs + a small nose the art does not draw (bear identity, the ledger's own note); she walks on stub feet, she does not roll (rolling = a move).
3. Crystals are round cones (Cragmok's tip, Cragbris's studs, Cragbeth's geode), not cut hexagonal prisms.
4. Cragbeth's waterfall is two thin glowing strands (Blender shows it blue-grey; in game it is aura energy). Dust / pebbles / ground are left out (prop-strip law).
5. Player-facing text: none added (names = the canon line word for word, read by spirit-cragbearaw.test against the canon file).

## Rebuild
```
cd tools; tools/coord.sh memgate 1200 900 'sculpt <form>' && uv run --no-project --with numpy,scipy,trimesh,fast_simplification,networkx python sculpt_cragbaw.py <form> ../build/<form>.glb
/opt/blender/blender -b -P rig_cragbaw.py -- <form> ../build/<form>.glb ../build/<form>-rigged.glb ../<form>-metrics.json
/opt/blender/blender -b -P ../../m244-lumebear-2026-11-28/tools/render_lum.py -- ../build/<form>-rigged.glb ../build/fr/<form>-three.png idle:0.1 three 2.0 .62   (and front; also the live cragbear-rigged.glb)
python3 sheet.py ../build/fr      (line sheet + icons + the private vs-locked sheet); copy the rigged glbs into public/open/spirits/
```
