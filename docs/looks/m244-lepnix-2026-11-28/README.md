# M244 sheet 29: LEPNIX's four awakened forms (2026-11-29). OWNER PREVIEW only (not in PUBLIC_FORMS).
Canon: spirits-species.md 'Named, the Lepara line': **Lepnix (Water): Lepnithar · Maraya (Virtuoso, pure) · Lepnivex · Lepnixeth**, art LOCKED
athernyx #121-124 (Magii #19149; Lepnixeth = Alex's pick, grown, still on dark water). Canon gives Lepnix no break-out rule, so the awakening
is a **re-shape** of the live Lepnix (the canon unicorn foal kept: hooves, spiral horn, water-mane, chest drop; never a plain rabbit).
`line-sheet.jpg` = our renders only (live Lepnix then the four; rows: three-quarter idle / mid-idle / run, side mid-idle; same ortho scale).
The private side-by-side vs the locked art: athernyx `assets/stage3/sheets/m244-lepnix-awakened-vs-locked.jpg`.

## Built off the live Lepnix, by name
`tools/sculpt_lepnixaw.py` loads m202 `sculpt_lepnix.py` fresh (never edited) and re-shapes it; leg joints unchanged, so `tools/rig_lepnixaw.py`
runs m202 `rig_lep.py` (FOAL joints + trot_lepnix.py clips, 20 bones) with only the sculpt + paths swapped, and steps in at rigcore.write to skin
the AURA part (energy, each piece on one body bone, `<form>-aura.json`).
- **Lepnithar** (Champion): thick legs + big hooves, broad trunk + chest, bushy mane, big chest drop. Aura: a crown of drops + a shoulder ring.
- **Maraya** (Virtuoso): slender, flowing mane, big plume tail; **she rears in her idle** (art #122: pose over prop, M250): pivot at the hind
  hooves, forelegs tucked, head up, back to four hooves; grounded every key. Aura: a water ribbon spiralling round her + drops over her head.
- **Lepnivex** (Ace): lean, a long forward horn, mane + tail swept straight back. Aura: flank speed streaks + a spray off her tail.
- **Lepnixeth** (Enigma): tall ears + horn, long mane hanging down her chest, wave stripes, pale glowing eyes. Aura: hanging teardrops + a head ring.
In game: `spirit-models.ts` LEPNIX_AWAKENED (h = BASE_PREVIEW.rabbit.h x LEPNIX_AW_DIAL 3.0 / 2.8 / 2.8 / 3.1, Lepnix is 2.24; glbLen = nose_to_tail).

## Numbers (metrics json)
| form | body verts | aura tris | nose_to_tail | glb_tall | idle top mean / max | lowest incl. aura (glb) |
|---|---|---|---|---|---|---|
| lepnithar | 8234 | 3200 | 0.961 | 0.891 | 0.888 / 0.904 | -0.0006 |
| maraya | 8116 | 2320 | 0.971 | 0.888 | 0.927 / 1.015 (rears) | -0.0006 |
| lepnivex | 7924 | 1056 | 1.058 | 0.887 | 0.880 / 0.896 | -0.0007 |
| lepnixeth | 9608 | 2400 | 0.949 | 0.939 | 0.930 / 0.943 | -0.0006 |

## Rough / for Alex
1. The bodies differ less than the art in silhouette (same head, same leg joints): Lepnithar's bushy mane barely flares; Lepnivex's swept mane
   reads as a crest of spikes. A bigger body change needs leg joints moved in rig_lep FOAL.
2. No baked springs (mane / tail) yet: the 11-28 quality standard's head/blade springs are not on the foal rig.
Player-facing text: none added (names from canon).

## Rebuild
```
cd tools; P=/tmp/vulnyx-spike/venv/bin/python
tools/coord.sh memgate 1200 900 'sculpt <f>' && $P sculpt_lepnixaw.py <f> ../<f>.glb && $P rig_lepnixaw.py <f>; cp ../<f>-rigged.glb public/open/spirits/
/opt/blender/blender -b -P render_lepnixaw.py -- ../<f>-rigged.glb <dir>/<f>-three.png idle:0,idle:0.5,run:0.3 three 1.7 0.45  (+ side idle:0.5 -> <f>-side.png)
python3 sheet.py <dir>
```
