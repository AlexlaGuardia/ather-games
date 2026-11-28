# M267 slice 2a: Orebrak + Lumorun to the locked dino art (2026-11-28, PUBLIC line)
Art LOCKED + [RULED] (Magii #19397, Alex): athernyx assets/stage3/029-orebrak.png + 032-lumorun.png (private, read for shape + colour,
never copied here). The s1 rough sheet (reshaped from the egg) was rejected: tube legs, no feet, tiny heads. So these are built FRESH
(`tools/sculpt_dinoq.py`, signed-distance parts -> march -> one closed decimated body, in the Manalotl line's machinery) and rigged on the
M132 QUADRUPED rig (`tools/rig_dinoq.py` = rig_lotl.py + the changes in its docstring). Swapped into public/open/spirits (names + keys
unchanged): every keeper with an awakened Orebrak / Lumorun sees the new body.

`../s2a-sheet.jpg` = OUR renders only (three-quarter at the art's angle, side walk, sit, lie). The side-by-side against the locked art is
private: /root/athernyx/assets/stage3/sheets/m267-s2a-vs-locked.jpg.

| form | from the art | rig |
|---|---|---|
| Orebrak (Champion, pure) | heavy brown barrel, thick thighs, column legs on big round feet with four clawed toes, a big bull head (blunt tan muzzle, small tusks, heavy angry brow, amber eyes), two brown horns + a gold spike crest, ONE row of faceted gold plates out of a moss mantle, a tail hooking up to an amber flame tuft | 24 bones; the ear bones carry the horns rigidly (no flicks) |
| Lumorun (Enigma) | the same heavy body, a swan neck rising high and hanging the head low, eyes SHUT (lash arcs), a long tan bill, a gold spike mane down the neck + a gold cone on her crown, moss on back + crown, a short curled tail | 26 bones: the neck on 3 bones (neck / neck2 / neck3), the look-round spread along it |

Both keep the line's identity as the art draws it: earth palette, gold (the element as crystal), an AMBER glow (Lumorun too, per Magii
#19383): a warm glow under the belly (colour) + the `aura` part = a crack of light down the chest (+ Orebrak's flame tuft), skinned to the
body under it so it moves with her; the game pulses it.

## Rebuild
```
cd tools; P=/tmp/vulnyx-spike/venv/bin/python; B=<build dir>
$P sculpt_<orebrak|lumorun>.py $B/<form>.glb 9000                 (~6 min each; DINO_STEP=.011 = a 1-min quick look)
DINO_FORM=<form> /opt/blender/blender -b -P rig_dinoq.py -- <form> $B/<form>.glb ../<form>-rigged.glb ../<form>-metrics.json
cp ../<form>-rigged.glb ../../../../../public/open/spirits/
/opt/blender/blender -b -P render_cmp.py -- ../<form>-rigged.glb $B/r-<form>-<clip> 2.8 <clip> art,side <t>   (idle:0 walk:.3 sit:0 lie:0)
python3 sheet.py $B          (the sheet, the 160 px icons, the private vs-art sheet)
```
## Known (for Alex)
1. NOT in the art, so not built: wing-cases and a striped firefly abdomen (Magii #19363 listed them; the locked art #19397 draws neither,
   and the brief said build to the art). The firefly glow is the belly glow + the chest crack.
2. Orebrak's tail club (the art: optional) is not built; her tail ends in the flame tuft.
3. Quick sculpt detail: no open mouths (Orebrak's mouth is a line), toes are rounded nubs with dark claw tips, moss is colour (no tufts).
4. Sit is a low crouch (the lotl sit), lie = belly down with the legs tucked.
Player-facing text: none (gallery rows show canon names only).
