# M575 art pilot: Magi card faces for second forms (sprites-M575art, 2026-12-12)

Pilot only, NOT wired into the game. Alex 12-12: new painterly faces come from a generated pipeline; he judges one
sheet per batch. Sheet: `docs/looks/m575-art-pilot-2026-12-12/sheet.jpg` (top: the 5 pilots; bottom: the shipped C face
of each pilot's base, same 330x440 size and crop). Faces: `docs/looks/m575-art-pilot-2026-12-12/faces/<key>.webp` (docs, not public/: not wired).
Script: `tools/art/magii/m575_pilot_gen.py` · test: `tools/art/magii/test_m575_pilot.py`.

## 1. Style brief (read off the 28 shipped C "Living Light" faces, public/magii/c)

- ONE spirit, centered, whole body in frame, portrait 3:4 (shipped at 330x440 webp q72).
- Deep dark night background (near black, faint star motes), no ground plane or a dim one; no text, border or frame.
- The spirit glows gently from within; a soft halo of the ELEMENT colour fades to dark at the edges.
- Element colour lock (card_full_gen.py): Mana violet, Storm warm gold, Earth emerald green, Water cool blue.
- Soft, thick storybook painting (gouache feel), kid-legible face, big eyes; the canon base design kept exactly
  (per-form locks from design-briefs/base-forms.md: frog lure, eight-legged Dewbear, Athowl third eye, Shellmere antennae).
- Base faces tint the WHOLE creature in the element colour (a base has no element of its own).
- NEW for second forms: the body keeps its CANON colours (the form IS its element); only the light, halo, motes and
  sparks carry the card's element colour. Needed because canon Voltari is indigo-violet while the Storm card light is gold.

## 2. Pipeline, licence, cost, time

- Route = the shipped C route: `black-forest-labs/flux-kontext-pro` on Replicate (FLUX.1 Kontext [pro], commercial
  outputs), restyling a LOCKED canon reference. Never flux-dev (non-commercial).
- Refs: second forms = the locked stage-2 Grimoire art `/root/athernyx/assets/stage2/NNN-<form>.png` (kontext-pro
  locks, all 40 LOCKED 2026-06-23, ledger `assets/stage2/grimoire-ledger.json`). Same lineage as the base refs the shipped
  C faces were made from (kontext-pro restyles of the early concepts).
- Cost: ~$0.04 per call. This pilot: 7 calls (5 faces + 2 Voltari re-rolls) = ~$0.28. Per accepted face ~$0.06.
- Time: ~7 s per call (6.1-7.2 s measured), ~35 s for the 5-face batch; human look + one re-roll ~2 min per batch.
- Full set estimate: 42 faces x ~1.5 calls = ~63 calls = ~$2.50.

## 3. The pilots and the canon each was built from

Look lines = SIGNED canon (`CANON/game/shimmer-lines-batch-2026-12-04c.md`, signed by Alex 2026-12-04), read from the
file at run time and quoted word for word in the prompt (the test asserts it). Element = the form's column in the
stage-2 grid (`CANON/world/spirits-species.md`, "The 40 Second Forms").

| Key | Form (base, element) | Canon look line used | Ref | Seed |
|---|---|---|---|---|
| vulnara_mana | Vulnara (Vulnyx, Mana) | "A quick, light-footed spirit of violet crystal, gold rune-marks on its coat and a flowing tail." | stage2/001-vulnara.png | 575 |
| voltari_storm | Voltari (Hovari, Storm) | "A fast, jewel-bright spirit hovering in indigo-violet, sparks along its wings." | stage2/005-voltari.png | 575 (+ colour lock) |
| mesamere_earth | Mesamere (Shellmere, Earth) | "A slow, armored spirit with a broad shell of moss and amber, rune-light in its patterns." | stage2/007-mesamere.png | 575 |
| marlotl_water | Marlotl (Manalotl, Water) | "A smiling, wide-eyed spirit with full aqua frills, dewy with droplets." | stage2/002-marlotl.png | 575 |
| rabbit_earth | Lepara (base, Earth affinity, the one base-on-affinity gap) | base recipe unchanged (card_full_gen.py) | baseforms/lepara_platy_02.png (locked base ref) | 575 |

All four forms are canon-confirmed on the page (bold cells: Vulnara + Marlotl Bonn Bk5, Voltari Bk3, Mesamere Bk4),
one per element.

## 4. What the pilot shows (honest read before Alex)

- Vulnara, Marlotl, Lepara-Earth sit right beside the shipped faces. Vulnara reads more indigo than fox_mana's violet.
- Voltari v1 came back a dark grey silhouette against a gold burst; a canon-restating colour lock ("jewel-bright
  indigo-violet, NOT grey") fixed the silhouette, but the body still reads slate-indigo, darker than "jewel-bright".
  Two seeds gave the same read: the locked stage-2 ref is pale blue-grey, and Kontext holds the ref.
- Mesamere: moss and amber shell held; "rune-light in its patterns" is faint (no clear rune marks). The base's antennae are
  absent, as on the stage-2 lock.
- Second forms carry more painted detail than the base faces (the stage-2 locks are more detailed), so a row of mixed
  base + second form cards will read slightly uneven. A per-batch call for Alex.

## 5. Calls for Alex (the sheet)

1. Keep the second-form rule "body keeps canon colours, light carries the element" (vs tinting the whole creature)?
2. Voltari: accept the darker body, or re-run with a brighter ref?
3. Go for the next batch (the 14 starter faces) on this pipeline?
