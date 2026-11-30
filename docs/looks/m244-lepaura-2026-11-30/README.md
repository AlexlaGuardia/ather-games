# M244 sheet 35: LEPAURA's four awakened forms (2026-11-30). PUBLIC (AWAKEN_PUBLIC_LINES += lepaura).
Canon: spirits-species.md 'Named, the Lepara line': **Lepaura (Mana): Lepaurok · Lepaurelle · Lepauris · Aurun (Enigma, pure)**, art LOCKED
athernyx #097-100 (Alex 'yes x 24', ad52199). A RE-SHAPE of the live moon hare (m202 sculpt_lepaura.py loaded fresh, never edited) on sheet 30's
rig (base Lepara 20 bones + glow bone). `line-sheet.jpg` = our renders (live Lepaura then the four). Private vs-locked:
athernyx `assets/stage3/sheets/m244-lepaura-awakened-vs-locked.jpg`.
- **Lepaurok** (Champion): barrel trunk, big feet + fists, 9 raised GOLD DIAMOND PLATES (geometry, mirrored); a gold orb in each fist on the paw bones + rose swirl. Stands in a guard.
- **Lepaurelle** (Virtuoso): slender, a big swept plume tail, necklace + diamond kept; a gold sun (rings + rays) behind her head + four gold ribbons. Dances, one arm up.
- **Lepauris** (Ace): dark indigo, lean, long racing feet, gold yoke + gold crown point on her brow (geometry), star dots; idle = mid-LEAP, airborne (HOVER .16 glb), spark streaks behind.
- **Aurun** (Enigma, pure): round, grey-lavender, teal eyes, no gold marks; sits in a faceted violet crystal CRESCENT MOON that floats with her (aura), a small gold crescent beside.
COLOUR: body PAL written in DISPLAY hex sampled off the art, stored through disp() (COLOR_0 is read linear). `tools/colour.py` reads the coat back
(display): Lepaurok 254/.28/.71, Lepaurelle 272/.31/.67, Lepauris 249/.31/.53, Aurun 253/.25/.69 (art 257/.30/.68, 273/.34/.66, 251/.31/.51, 255/.30/.70).
Tris body/aura (eyes 914 excl.): 13380/1400, 12772/3840, 13250/1520, 12046/1520.

## v2 (11-30, hub look: Lepauris + Aurun PASS; Lepaurok + Lepaurelle read as a hare sat up on stub legs)
Lepaurok + Lepaurelle are now built STANDING (STAND 0): long TWO-BONE hind legs (thigh + shin + a long flat hare foot, sculpt `leg_field`,
soles at y = BIP FL below the old floor), Lepaurok a broad chest over a narrow waist with heavy arms (gold plates re-set onto the new
surface by ray, 1.35x bigger), Lepaurelle slim with a long neck, long arms, a FILLED gold sun disc (+ paler core) and FLAT gold ribbons.
Rig: per-form variant inside rig_lepauraw.py (`BIPFIX`, these two only; the shared m174/m202 rigs untouched): hips / chest / neck / tail /
arms re-jointed, + shin_l / shin_r (23 bones with glow), legs skinned on the leg field; their own walk (feet alternating) / run / sit
(rump down, knees up) / lie (asleep sat, slumped) + a two-bone `foot` for the idle, no stretch (gait_lepauraw.py). Metric idle_hip_frac
(hip joint over idle top): Lepaurok .287, Lepaurelle .249 (Aurun, sat: .181). Tris body/aura: Lepaurok 12452/1400, Lepaurelle 12378/2320.
Rebuild for these two: same commands below (sheet: `ICONS=lepaurok,lepaurelle python3 sheet.py <dir>`, frames at ortho 2.0, centre .68).

## Rough / for Alex
1. (v1) Lepaurok + Lepaurelle were the round hare stood up on stub legs: v2 above. Lepaurelle's raised dancing arm barely shows from the front.
2. Aurun's moon is a carried aura (floats with her; its foot reaches the floor); the prop-strip rule took ground props, this one is her signature (ledger #100).
3. (v1) Lepaurelle's sun was rings + rays and the ribbons round tubes: v2 = a filled disc + flat bands.

## Rebuild
```
cd tools; PY="uv run --no-project --with numpy,scipy,trimesh,fast_simplification,networkx python"
tools/coord.sh memgate 1200 900 'sculpt <f>' && $PY sculpt_lepauraw.py <f> ../build/<f>.glb && $PY rig_lepauraw.py <f>   # -> ../build/<f>-rigged.glb + metrics
/opt/blender/blender -b -P render_lepauraw.py -- ../build/<f>-rigged.glb <dir>/<f>-three.png idle:0,idle:0.5,run:0.3 three 1.7 0.5 (+ side idle:0.5 -> <f>-side.png); python3 sheet.py <dir>
```
