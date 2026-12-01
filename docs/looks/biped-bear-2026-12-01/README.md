# BIPED BEAR s3 (2026-12-01): Tidebrok + Tidebvex RE-SCULPTED upright (the "malformed" top + bottom sets)

Alex 11-30 on `../biped-bear-2026-11-30/s2-sheet.jpg`: "the top and bottom set look like they are malformed". Those rows are the two
BAKED forms: s1/s2 posed the four-leg sculpt up on its own quad rig and froze it as the rest mesh, so the shards and pauldrons stretched into
torn sliver triangles (bake stretch p99 3.8-4.8), the forelegs hung as arms with the paw pads facing forward, and a fold sat at the crotch.
Hibernyx (middle row), re-sculpted upright in s2, was not called out. s3 takes her path for the other two.

`s3-sheet.jpg` = per form, s2 as Alex saw it | s3 (three-quarter, front, side). Private side-by-side with the locked art:
athernyx `assets/stage3/sheets/biped-bear-s3-vs-locked.jpg`.

- `tools/sculpt_up.py <form>`: a new UPRIGHT body per form, read from her locked art (093 / 095) in sheet 31's number space with its finish,
  palette, eyes and aura. Tidebrok: broad shoulders under big crystal pauldrons, long arms with clawed hands hung out at her sides, short
  thick legs with crystal shin cuffs, the pale chevron chest, crown + back shards (chunky crystals: tip radius 30% of the root, `TIP`).
  Tidebvex: leaner, chest and head carried forward, eyes shut in a grin with a blush, the frost mane off the back of her head and down her
  back (top rows rise over her head, lower rows sweep back) and a ruff of shards off her neck. Landmarks `UP[form]['LM']` = the rig's joints.
- `tools/rig_up.py <form>` = s2's `rig_hibup.py` generalised to those landmarks (26-bone biped, capsule weights, soles rigid, the same
  gait dials so the line walks alike) + EVERY SPIKE RIGID: each cone of the sculpt's own list takes its root's mean weights up the spike.
- Game: `public/open/spirits/{tidebrok,tidebvex}-rigged.glb` = `glb/`; dials keep each standing top where it stood on four legs
  (tidebrok 3.6 x 1.2454 / 1.4594 = 3.072, tidebvex 3.3 x 1.0077 / 1.4422 = 2.306); glbLen = metrics glb_long. Hibernyx untouched.

| form | body / aura / eyes tris | rest | walk / run stretch p99 (s2) | walk drift |
|---|---|---|---|---|
| tidebrok | 11440 / 816 / 8640 | 1.02 m | 1.36 / 1.91 | 1.0 mm |
| tidebvex | 11466 / 1584 / 1056 | 1.01 m | 1.31 / 1.73 | 1.0 mm |

- `tools/three-check.mts` = s2's check with ONE change in check 5 (planted sole steady): it judges the frames where the sole vertex it
  TRACKS stands at its own rest height; s2's took any frame where any of 40 sole vertices touched, so at toe-off (ball still down, the
  tracked heel vertex lifted) it judged a lifted vertex as planted. Same 3 mm bound, same >= 8 frames; s2's three glbs pass it too.
- Rough: Tidebvex's sculpt decimates with 23 pinched edges where mane cones meet (closed False; renders clean); a few thin dark lines on
  Tidebrok's pauldron crystals.
- Icons (M311 s3 follow-up): `tools/icons.py` = sheet 31's icon recipe (render_lum.py idle:0.1 three 2.0 .62, sheet.py crop, backdrop fill);
  it reproduces the shipped four-leg icons pixel-exact (diff 0.0) from the 25f081e8 glbs, then writes the three upright ones; before|after `icons.png`.

## Rebuild (from tools/)
```
uv run --no-project --with numpy,scipy,trimesh,fast_simplification,networkx python sculpt_up.py tidebrok ../build/tidebrok-up.glb 9000   (tidebvex: 12000)
/opt/blender/blender -b -P rig_up.py -- <form> ../build/<form>-up.glb ../build/<form>-biped.glb ../<form>-biped-metrics.json
/opt/blender/blender -b -P ../../m244-lumebear-2026-11-28/tools/render_lum.py -- ../build/<form>-biped.glb ../build/fr/<form>-<view>.png idle:0.1 <view> 2.0 .62
python3 sheet3.py; cp ../build/*-biped.glb ../glb/
BIPED_DIR=docs/looks/biped-bear-2026-12-01/glb/ npx tsx docs/looks/biped-bear-2026-12-01/tools/three-check.mts tidebrok tidebvex   (repo root)
```
