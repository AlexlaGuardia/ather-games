# M267 slice 2b: Lumoraya + Lumorvex to the locked dino art (2026-11-28, PUBLIC line)
Art LOCKED + [RULED] (Magii #19397, Alex): athernyx assets/stage3/030-lumoraya.png + 031-lumorvex.png (private, read for shape + colour,
never copied here). Built FRESH as signed-distance parts (`tools/sculpt_dinob.py`, the same machinery as world's s2a `sculpt_dinoq.py`),
not reshaped from the egg (the s1 reshape was rejected: tube legs, no feet, tiny heads). Rigged on a NEW reusable plan, the
**tailed biped** (`rig-2026-11-24/tools/plans/tailbiped.py` = Vulnarok's `plans/biped.py` + optional `neck2` / `frill` / `sail` bones and
a `dance` idle dial; same clip names idle / walk / run / sit / lie, same speed convention), via `tools/rig_dinob.py`. Swapped into
public/open/spirits (names + keys unchanged): every keeper with an awakened Lumoraya / Lumorvex sees the new body.

`../s2b-sheet.jpg` = OUR renders only. The side-by-side against the locked art is private:
/root/athernyx/assets/stage3/sheets/m267-s2b-vs-locked.jpg.

| form | from the art | rig (bones) |
|---|---|---|
| Lumoraya (Virtuoso) | upright pear body, a big amber glow on the belly with a crack of light, chunky legs on big flat three-toed feet, a big round head, a huge ribbed amber fan frill, moss crown + collar, a long tail; + Alex: a ribbed amber BACK SAIL; face fixed (big amber eyes high on the head, a small closed tan beak, a soft smile) | 28: biped + `frill` (flares on the idle beat, folds back in the run) + `sail` (sways against the stride); the idle is the art's dancer pose (arms up, hands swaying) |
| Lumorvex (Ace) | a slim runner leaning forward, long legs, a big head on a short neck with a long straight tan bill, a swept gold blade crest + a front spike, gold ear vanes (salmon inside), gold vanes on the arms, a tail ending in a gold fin, the amber belly glow | 27: biped + `neck2`; crest on head, ear vanes on the ears, arm vanes on the upper arms, fin on tail4 (all rigid); the walk / run lean forward |

Every clip is solved on the ground (the plan solves sit / lie heights off the mesh; each frame is then lifted by its own deficit, so
nothing goes under: metrics `lift`, `lowest_glb`, `body_lowest_max_glb`).

## Rebuild
```
cd tools; P=/tmp/vulnyx-spike/venv/bin/python; B=<build dir>
DINO_FORM=<form> $P sculpt_dinob.py $B/<form>.glb 9000           (~6 min each, through coord memgate; DINO_STEP=.011 = a 1-min quick look)
DINO_FORM=<form> $P rig_dinob.py $B/<form>.glb ../<form>-rigged.glb ../<form>-metrics.json
cp ../<form>-rigged.glb ../../../../../public/open/spirits/
/opt/blender/blender -b -P look.py -- ../<form>-rigged.glb $B/r-<form>-<clip> <clip> <t>     (idle:0 walk:.25 run:.3 sit:0 lie:0)
python3 sheet.py $B          (the sheet, the 160 px icons, the private vs-art sheet)
```
## Known (for Alex)
1. NOT in the art, so not built: wing-cases and a striped firefly abdomen (as s2a). The firefly glow = the belly glow + the crack.
2. Quick sculpt detail: no open mouth (Lumoraya's art has an open "o"; the face fix closes it to a small smile), toes are rounded with dark
   claw tips, the moss is colour (no tufts; the art's little green side spikes are not built, the sail stands there now).
3. Workbench renders show the gold paler than in game (vertex colours are linear; the game lights + pulses the aura).
Player-facing text: none (gallery rows show canon names only).
