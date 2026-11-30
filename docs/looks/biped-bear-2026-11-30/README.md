# BIPED BEAR s2 (2026-11-30, WIRED): Tidebrok + Tidebvex cleaned up, Hibernyx re-sculpted upright, all three in the game

Alex 11-30: "Wire Tidebrok + Tidebvex upright in game. Hibernyx gets an upright re-sculpt before she's wired. Fold stretch and spike
direction get a cleanup pass in the same slice." `s2-sheet.jpg` = s1 biped | s2 final per form (our renders). Private vs locked art:
athernyx `assets/stage3/sheets/biped-bear-s2-vs-locked.jpg`. The final glbs are `glb/<form>-biped.glb` = `public/open/spirits/<form>-rigged.glb`,
metrics `<form>-biped-metrics.json` (s1's numbers are in git history at 188a65e6).

- `rig_bipbear.py` (Tidebrok, Tidebvex) adds to s1's bake: (1b) CORRECTIVE WEIGHTS: the quad weights relaxed over the mesh's own edges in the
  hip + neck zones (`RELAX`, soles held); (2b) RE-SHADE: the sculpt's lo -> hi gradient was baked for her four-leg normals, so the old belly
  read dark facing forward and the crotch fold read dark; plain body vertices are re-shaded off the baked normal (class colours kept);
  (2c) SPIKES: each cone of the sculpt's own list rides whole off its root's weights, and after the bake is turned about its baked root
  back toward its four-leg direction (keeping 30% / 50% of the baked lean: Tidebrok's shards stand up, Tidebvex's mane sweeps up-and-back),
  the turn fading in up the spike; her aura light on each spike turns with it. `s2` block in the metrics counts all three.
- `sculpt_hibup.py` + `rig_hibup.py` (Hibernyx): a new UPRIGHT body (round trunk, big head, arms at her sides, short legs) on sheet 31's
  finish (facets, flame swirl, eyes, smile, snowflakes), her own landmarks as the biped skeleton, capsule weights (soles split heel / toe,
  each rigid), the same bear gait dials (heel roll .12: her flat sole). `bipmetrics.py` = the metrics both write.
- Game (spirit-models.ts): `TIDEBEAR_BIPED` = the three; dials keep each standing top where it stood on four legs (2.956 / 3.569 / 2.261,
  = old dial x old glb_tall / biped glb_tall); `TIDEBEAR_AW_LEN` = biped glb_long. Tidebmyr unchanged (quad).
- Still rough (for the look): the bake's stretch metric did not drop (p99 4.8 / 3.8: the long thin spikes + pauldrons, not the crotch);
  a few thin dark slivers on Tidebrok's arm crystals (there in s1 too); the gallery icons are still the four-leg renders.
- Rebuild: `/opt/blender/blender -b -P rig_bipbear.py -- <form> ../../m244-tidebear-2026-11-30/build/<form>.glb ../build/s2/<form>-biped.glb ../build/s2/<form>-m.json <scratch>`;
  `uv run --no-project --with numpy,scipy,trimesh,fast_simplification,networkx python sculpt_hibup.py ../build/s2/hibernyx-up.glb` then
  `/opt/blender/blender -b -P rig_hibup.py -- ../build/s2/hibernyx-up.glb ../build/s2/hibernyx-biped.glb ../build/s2/hibernyx-m.json`;
  renders into build/s2/fr; `python3 sheet2.py`; `BIPED_DIR=docs/looks/biped-bear-2026-11-30/build/s2/ npx tsx docs/looks/biped-bear-2026-11-30/tools/three-check.mts`.

# BIPED BEAR s1 (2026-11-30, PROOF, NOT WIRED): the upright awakened Tidebears on the biped plan

Alex picked it 11-30: the locked art stands Tidebrok (#093), Hibernyx (#094) and Tidebvex (#095) UPRIGHT, but all ship on the
4-leg rig. **Tidebmyr (#096) is not here: her locked art stands on four legs**, so she keeps the quad rig.

`biped-sheet.jpg` (OUR renders only, this public repo): per form, the 4-leg form live now (three-quarter, front) | the biped
(three-quarter, front, side idle) | the biped walk, six frames side-on, with tris + the measured floor / drift numbers.
Private side-by-side with the locked art: athernyx `assets/stage3/sheets/biped-bear-tidebear-vs-locked.jpg`.
`glb/<form>-biped.glb` = the rigged proof glbs (NOT in public/, not in the game).

## How: bake the line's own rig into an upright rest, then the biped plan (no re-sculpt)
`tools/rig_bipbear.py <form>` runs sheet 31's `rig_tidebaw.py` unedited in a namespace (her 24-bone quad skeleton + weights), then
1. REAR: turns her root up about her hips, the hind legs back to vertical (plus `back`, so her feet stand under her mass), the
   forelegs hung at her sides as arms (`out`, an elbow bend), neck + head turned back level, the tail turned back, her crown 'ear'
   bones riding the head whole; per-form dials in `REAR` (Tidebvex leans into a stride, as her art).
2. BAKES that pose as the new rest mesh (body, eyes, aura; normals turned with it; aura pieces ride one bone each, whole).
3. The biped skeleton (`plans/biped.py`, 26 bones) sits on the baked joints; its weights are the quad weights MAPPED bone for bone
   (fl_* -> arm_l_*/hand_l, hl_* -> leg_l_*, the hind paw split heel -> hock / toes -> ball), so the skinning is the line's own.
4. `Plan(...).clips()` with bear dials: idle / walk / run / sit / lie (the clip names the game plays), sit + lie solved onto the floor.

| form | body / aura / eyes tris | rest height | walk lowest | walk planted drift | run lowest |
|---|---|---|---|---|---|
| tidebrok | 11066 / 768 / 8640 | 1.06 m | -0.4 mm | 1.8 mm | -0.9 mm |
| hibernyx | 10766 / 432 / 8640 | 0.97 m | -0.5 mm | 1.8 mm | -1.2 mm |
| tidebvex | 12558 / 1440 / 1056 | 1.02 m | -0.3 mm | 1.8 mm | -0.9 mm |
Same tris as live (budget body + aura <= 19k). `tools/three-check.mts` (three's GLTFLoader + AnimationMixer): ALL PASS (clips,
tris, nothing under the ground in any clip, both soles touch + alternate in walk / run, walk's planted sole steady). Mutation:
the walk root sunk 30 mm -> 2 FAIL; the quad glb in its place -> 5 FAIL.

## Rough / for the look
1. Tidebrok + Tidebvex read as upright bears. **Hibernyx reads worst**: her quad trunk's chest rises over her chin (the mouth is
   hidden, the nose just shows) and her 4-leg form already looked half-upright; the honest fix for her is an upright re-sculpt.
2. The bake's hip and neck joints are linear-blend bends of ~60-70 deg (baked edge stretch p99 3.5-5x at the crotch / neck
   folds); the crotch shows a dark fold between the thighs. The spines on Tidebrok's back and Tidebvex's flat rear rows now point
   BACKWARD (a porcupine tail) because they sat on her back.
3. Arms are her forelegs: short, with the big paw pads facing forward.
4. Not wired. Slice 2 (after Alex's look): copy the glbs to public/open/spirits, switch the three rows in spirit-models (and the
   line's height numbers: she stands ~1.0 m tall now).

## Rebuild
```
cd tools; /opt/blender/blender -b -P rig_bipbear.py -- <form> ../../m244-tidebear-2026-11-30/build/<form>.glb ../build/<form>-biped.glb ../<form>-biped-metrics.json <scratch>
/opt/blender/blender -b -P ../../m244-lumebear-2026-11-28/tools/render_lum.py -- ../build/<form>-biped.glb ../build/fr/<form>-{three,front,side}.png idle:0.1 <view> 2.0 .62
   (and walk:0,walk:.167,...,walk:.833 side -> <form>-walk.png); python3 sheet.py; cp ../build/*-biped.glb ../glb/
npx tsx docs/looks/biped-bear-2026-11-30/tools/three-check.mts      (from the repo root)
```
