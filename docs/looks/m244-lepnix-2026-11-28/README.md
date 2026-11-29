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

## 11-29 FIX: the head + wings (Alex 11-28 "the head is too weird looking.. none even have wings"; Magii's winged re-lock, art #121-124 redrawn 11-29 02:16 UTC)
What was weird (prod gallery, before): every form wore the BASE LEPARA RABBIT HEAD, a ball 0.41 glb across the brow on a 0.30 trunk, a flat
manatee snout with pink pads + rabbit blush, eyes on the far sides of the ball, small ears set out sideways, a stub horn low on the brow,
no neck. `tools/head_grown.py` (applied in sculpt_lepnixaw before each form's body edits) gives all four the re-locked art's head: a
grown horse head on a tall neck (head 0.21 glb wide), a long muzzle to a soft nose (the base nose + mouth re-aimed at it), almond eyes on
the sides, TALL rabbit ears with pink insides, a spiral horn off the brow (a twist band), the mane down the crest + a forelock. Lepnithar
gets the art's white throat ruff, Maraya a white coat with an ice-blue mane. WINGS: a feathered pair per form (`HG.wings`: a wing arm +
primaries fanning from back-and-out to the tip + a covert row), a 'wings' node folded into the BODY mesh at rig time on the CHEST bone (the
game draws body / eyes / glow only), so they ride her rear / trot / lie. Lepnithar big dark-blue war wings, Maraya pale, Lepnivex swept
back LOW, Lepnixeth widest + palest. Body tris 8400 (Lepnixeth 7200) keeps body + wings under 9.8k verts.
Still TO DO from the re-lock: the BODIES (Lepnithar a rearing heavy war-steed, Maraya a one-hoof dancer, Lepnivex a low racer, Lepnixeth
tall + long-legged) need the foal leg joints moved in rig_lep FOAL; wings are static (no flap bone: the rig stays 20 bones); Maraya's eyes
are open (art: closed); Lepnixeth's wings are not glassy (a body colour, not energy).

## Rebuild
```
cd tools; P=/tmp/vulnyx-spike/venv/bin/python
tools/coord.sh memgate 1200 900 'sculpt <f>' && $P sculpt_lepnixaw.py <f> ../<f>.glb && $P rig_lepnixaw.py <f>; cp ../<f>-rigged.glb public/open/spirits/
/opt/blender/blender -b -P render_lepnixaw.py -- ../<f>-rigged.glb <dir>/<f>-three.png idle:0,idle:0.5,run:0.3 three 1.7 0.45  (+ side idle:0.5 -> <f>-side.png)
python3 sheet.py <dir>
```

## 11-29 slice 2: GROWN bodies + per-form idles + wings v2 (hub: "still the stubby foal, all four look alike; wings read as planks")
`tools/body_grown.py`: everything above the legs (trunk, neck, head, ears, tail, mane, eyes, aura, wings) is the sculpt as written, lifted by
LIFT (Lepnithar .105 the heavy one, Maraya .15, Lepnivex .13, Lepnixeth .185 the tallest); the legs are drawn fresh in the final space
(shoulder / hip = the lifted foal joint, knee + fetlock at horse heights, hoof where the foal's was; Lepnivex's set wider fore + aft under a
longer trunk). Part SDFs go through two doors (upper parts shifted, legs not; a DEPTH guard stops nested calls shifting twice). `tools/rig_grow.py`
splices into the base rig: upper joints + capsules lifted, the leg joints = the grown legs, the thigh bone takes the whole upper hind leg, and
the per-form idle: **Lepnithar** rears + sits back on her haunches, forelegs pawing (art #121); **Maraya** rears onto ONE hind hoof, eyes shut
(art #122); **Lepnivex** a low poised racer's stance, mane now flowing back in broad locks (art #123); **Lepnixeth** stands tall and still.
WINGS v2: a forward-facing feathered PAIR (v1's blades lay in a plane facing sideways, so one wing was edge-on from the gallery): curved arm,
10 primaries off the hand, 11 secondaries, greater + lesser coverts, a thick leading edge, each row layered a hair in front. Lepnithar +
Lepnixeth large + raised, Maraya swept back a little, Lepnivex low + back. **Lepnixeth's wings are glass**: drawn in the aura (additive
energy); pale colours went white-hot on prod, so they are dark teal glass. Prod sheet: `../m244-lepnix-bodies-2026-11-28/art-vs-prod.png`.
Rough: Lepnithar is a lean grown horse, not the art's heavy hindquarters; the gallery's view can still hide one wing behind the head for a
moment; feathers read as a fan of blades rather than soft plumage; no mane / tail springs.
