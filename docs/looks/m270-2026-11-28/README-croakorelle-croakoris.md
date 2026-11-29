# M270: Croakorelle + Croakoris rebuilt to their new locked art (2026-11-28, OWNER PREVIEW)
Art LOCKED athernyx assets/stage3/038-croakorelle.png + 039-croakoris.png (Magii #19477, athernyx 83e51e4; PRIVATE, read for shape + colour,
never copied here). Gallery rows #096 / #097 (unchanged). Croakormyr (this folder's croakormyr-tools) is another slice; Oregrak is untouched.
`sheet.jpg` = OUR renders only: sheet 12's live glb (before) | M270 idle | M270 run. The vs-art sheet is private:
/root/athernyx/assets/stage3/sheets/m270-croakorelle-croakoris-vs-locked.jpg.

| form | body | lures | rig |
|---|---|---|---|
| Croakorelle | sheet 12's sitting toad, greener, no crystal ball, no single lure | HAIR: 12 dark strands off her crown arching out and down, a hanging glowing bulb on each; amber sprouts on the ground | the live Croakore frog rig + ground bone + a two-bone chain per strand (44 bones): baked springs off the head + a slow sway, phase-shifted per strand |
| Croakoris | STANDS UP: a bipedal frog on long legs, lean, a thin tail curling up at its end, moss patches, closed smirk | WHIPS: two long dark whip-stalks off her crown, a burning bulb + a fire streak on each | sheet 11's upright biped (rig_croakalys.py copied) + a four-bone chain per whip (26 bones): the whips lash (a wave root to tip) + baked springs; idle = a fighter's stance, right hand out, left on her hip |

## Rebuild
```
W=<work dir>; cd $W; P=/tmp/vulnyx-spike/venv/bin/python; T=<repo>/docs/looks/m270-2026-11-28/tools
$P $T/sculpt_croakorelle.py croakorelle.glb && $P $T/rig_croakorelle.py croakorelle.glb croakorelle-rigged.glb croakorelle-metrics.json
$P $T/sculpt_croakoris.py croakoris.glb && $P $T/rig_croakoris.py croakoris.glb croakoris-rigged.glb croakoris-metrics.json
/opt/blender/blender -b -P <repo>/docs/looks/m244-croakarc-2026-11-28/tools/render_croak.py -- croakorelle-rigged.glb fr/elle-three.png idle:0 three 2.3 .62   (run:.3 -> fr/elle-run.png; Croakoris: oris, size 3.0, cam .95)
python3 $T/sheet_elle_oris.py fr     (sheet.jpg + the 160 px icons + the private vs-art sheet; old-<name>-three-0.png = the pre-M270 glb)
cp *-rigged.glb -> public/open/spirits; *-metrics.json -> docs/looks/m244-croakore-2026-11-28 (where spirit-croakorew.test reads them)
```
## Known (for Alex)
- Sizes: Alex's M249 dials kept (Croakorelle 3.37, Croakoris 3.52). Croakoris standing is ~1.5x a sitting sister's height at the same dial (same as Croakalys).
- Croakorelle's height_m now counts her hair, so her clip timing (hRig) moved 0.3994 -> 0.4952.
- Croakoris's bulbs are smaller than the art's; the fire streaks are short tubes, not particles. Her lie = on her side (the biped's lie).
- Player-facing text: none (gallery rows show canon names only).
