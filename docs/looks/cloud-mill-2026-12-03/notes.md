# M396 cloud mill concept (world-M396mill, 2026-12-03)

Sheet: `sheet.jpg` (3 directions x tower+shed / shed close / Works mock). Per-mill numbers: `stats.json`.
Source: `tools/art/cloud-mill/cloud_mill.py` (headless Blender 4.2 Workbench, flat light + ink outline) and
`make_sheet.py`. Concept only: nothing here is imported by the game.

Canon built from (nothing else): `glossary.md:212` Cloud mill, `CANON_GAPS.md` M396 ruling (Alex 12-03):
tall towers with sails and nets that pull cloud down; sheds below press and dry it into athercret slabs;
a city's mills stand together in its Works; idle now, nets torn; look details and scale = Jin's.
`design-briefs/moglins.md` guards: no metal on a structure (metal = a hold), drab-but-warm. So every
direction uses wood, cord, cloth, glass and athercret only; joints are pegs and cord lashings.

## Directions
- **A Timber trestle:** 4-leg braced timber tower (26 m) with a cap house and 4 cloth sails; a mast above holds
  a hoop and a net FUNNEL (top ~40 m) that draws cloud down to the cap; a plank chute runs to the shed.
  Shed: plank walls, gable shingle roof, lever press out front, slab stacks, drying rack.
- **B Athercret spire:** round tower of athercret drums with wood bands and glass windows (24 m), glass lantern
  cap, 6 sails; a net CROWN of 3 leaning booms with triangle nets between them (top ~37 m).
  Shed: athercret walls under a glass drying roof, press and slab stacks at the door.
- **C Rigged net mast:** one guyed mast (31 m) with 3 yards like a ship; small sails at the head, the top sail
  furled; two big nets slung yard to yard, bellied, plus a net sock down to a hopper.
  Shed: an open pressing barn (roof on posts) with two presses and three drying racks.

## Budget (UHD 630)
Nets were built as real cord mesh (wireframe) for the look; that is most of each mill's tris. In game a net
should be a few alpha-cut quads with a torn-net texture (~40-120 tris), so one mill + shed is about the
"solid part" + shed numbers on the sheet (roughly 1-2k tris). Draw calls: merge each mill per material (8-9
materials; vertex colours could fold that to 1-2) and instance it, so a 5-mill Works costs the material count
in draw calls, not 5x.

## Open questions (for Magii / Alex; nothing here was decided)
1. **Athercret's colour and surface.** Canon names it (the cities' cloud paving) but not how it looks. The sheet
   uses a pale cloud grey; the M396 plan already says "grey skyline".
2. **What the sails do.** Canon: towers "with sails and nets that pull cloud down". Do the sails drive the pull
   (wind turns something that draws the nets), or are sails and nets two separate ways of catching cloud?
3. **Were mills built of athercret?** B builds the tower from athercret; that assumes the cities built mills out
   of the mills' own product. A and C avoid it (timber).
4. **Does the no-metal guard bind the cities' buildings?** It is written for free Moglins' builds (metal = a hold).
   The cities were Moglin-built in the greedy days; kept to no metal here until ruled.
5. **How the cloud got from tower to shed** (A chute, C sock, B nothing shown) and **how it was dried** (B: under
   glass; A/C: racks in the air). Look details are Jin's by the ruling; listed only in case canon wants a say.
6. Any word on screen (district name, mill name, signs) = seat, then @lark. The sheet shows none in game.
