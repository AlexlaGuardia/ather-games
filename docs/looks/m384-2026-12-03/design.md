# M384 · the Thistledown Fair settled as a carnival inside Lingston (design, look only, no wiring)

Sheet: `sheet.jpg`. Left: the layout plan, drawn top-down on the real ground in the ATC frame. Right: looks A, B and C, each as a
game-camera view plus a top-down view.
Ruling: athernyx `df89e8c` (CANON_GAPS, last block). The Fair **stops roving** and settles for good as a carnival inside Lingston.
Benji keeps the ground and the free-Moglin troupe runs the Fair, including Clash, Dash and Smash. It is purge-safe. The seasonal
pitch and the tents along the paths become history, and the M237 settlement event tent retires with them. The bans stay: no caged
or performing spirits, a keeper's own spirits enter only by choice, and no Crucible opens from the Fair.
Rebuild: `tools/art/m384/ground.py` reads the real tiles and the s1 network into the ATC frame. `plan.py` draws the plan,
`concept.py` makes the Blender blockouts (procedural, owned art) and `sheet.py` puts the sheet together.

## Alex: three calls
1. **The look: A, B or C.** My lean is **B, Garden Fair**. It reads as Benji's garden first and a fair second, which is what
   the ruling asks for. C is the strongest at night.
2. **The rides: which of 1-3 to keep.** Ride 1 needs a Magii check first (see the gaps below).
3. **The schedule**: always-on plus one daily showtime (below), or always-on only.

## 1. Layout on the levelled 300 m square (ATC-local metres; +z = the Green's front, toward spawn)
What M383 placed stays where it is. The Green is at (0, 0) with an 11 m kerb. The hall and counter are at (0, -35), the clocktower
at (12, -40) and the three kit houses at (-16, -26), (16, -26) and (-11, -46). The baked road crosses the square at z ≈ 10..20,
just in front of the Green. A stream cuts across the back-left corner, at x < -60 and z < -40.

The carnival takes the **front half**. You walk off the Green, over the road and through the gate into the fair. Trade stays
behind the Green and play sits in front of it, so the two halves never cross.

| piece | where (local) | size | note |
|---|---|---|---|
| carnival gate | (0, 22) | 10 m lantern arch | gold posts, lit lamps: the line between the Green and the Fair |
| **midway** (loop path) | centre (0, 60) | ellipse 84 x 72 m, 4 m path | troupe stalls round it, both sides; the gate side stays open |
| **SMASH bell** | (0, 60), the midway's heart | 9 m pole + bell | the Fair's landmark, visible from the Green; sign-up at its foot |
| **CLASH big top** | (-80, 62) | r 20 m | ONE big top holds all five brackets (2 easy, 2 average, 1 difficult); you pick at the door |
| **DASH course** | (82, 62) | 32 x 60 m, 5 lanes | start line facing the midway; the race itself plays in the existing Dash scene |
| ride 1 · the wheel | (-28, 112) | r 10 m, 10 hanging seats | slow, turned by a mana cell at the hub |
| ride 2 · the spinner | (28, 110) | r 8 m, 6 bowls on arms | bowls turn round a mana-cell post |
| ride 3 · glide line | from (-110, -40) to (-125, 10) | ~50 m cable | a pulley seat over the stream, with a mana-cell brake; the one ride that uses the water |
| keeper camp | (0, 136) | benches + the season board | where Dash and Smash season tops are posted; a place to meet a chord |
| troupe stalls | 8-10 round the midway | 3 x 1.5 m each | food, prizes and fair wares. What they sell is the build's call (fair cosmetics, never power: smash rules TODO) |

Every ground gets the **M383 kept tell**: a gold kerb on its edge and always-lit lanterns on its stalls and arches. That marks it as
Benji's ground, the same family as the square's 40 edge lanterns.

**Contest flow (keeping what M233 s1-s4 shipped).** The carnival changes WHERE the doors are and nothing else. Each contest keeps
its sign-up panel, the fair-lobby chord seats, its scene and its rules.
- **CLASH**: walk into the big top and the panel lists the 5 brackets (Easy 1, Easy 2, Average 1, Average 2, Difficult). Each
  keeps its number, so the pregenerated line-up and the once-per-season prize stay keyed the same. Enter one spirit and fight the
  line-up, bout by bout. Difficult stays HELD until awakened forms exist (fair-clash-rules).
- **DASH**: at the start line. 3 races a day, empty slots filled by "Fair entrant" spirits, a ghost pool per keeper per season,
  and the season board.
- **SMASH**: at the bell's foot. 3 tries a day; a lobby means each keeper swings once and the highest hit wins. The board posts at
  the keeper camp.
- **Rides**: E to ride; the camera follows the seat. A ride is free and has no score, so nobody grinds it.

## 2. Looks (all three use the same layout; only the dressing changes)
- **A · Big Top Stripes**: troupe canvas in red and cream stripes, pennant cords, a thistledown puff on the big top's pole. It reads
  as a fair at once, but only the kerb and the lamps tie it to the garden.
- **B · Garden Fair (lean)**: the stalls are planters (stone beds with crops) under awnings, and the contest grounds are hedged like
  beds. Muted green and cream canvas. It reads as Benji's garden holding a fair, and it matches M383 B's market beds.
- **C · Lantern Fair**: canvas in the Co.'s gold and ink, mana-cell lanterns strung on cords over the midway, brass ride hubs that
  glow. It has the strongest kept tell and is the best at night, but it reads more Co. than troupe.

## 3. Schedule (proposal)
| when | what |
|---|---|
| always on | midway stalls, the rides, the CLASH brackets, DASH (3 a day), SMASH (3 a day) |
| daily showtime, once per world day (64 min) at a fixed hour | the bell rings over the square and a public DASH heat runs for every keeper on the ground (fair-lobby seats, empty seats = entrants); then a SMASH round |
| each season (= network SEASON) | new canvas colour on the big top, the boards reset, a new Clash line-up per bracket. The Fair itself does NOT move |
| season end | the season's Smash and Dash tops are posted at the keeper camp (prizes: still the smash-rules TODO, never power) |
The showtime is the one timed event. Without it a settled Fair has nothing that brings keepers to the same place at the same time.

## 4. What replaces the roving pitch in code (for the build slice)
- `lingston.ts`: add `CARNIVAL`, the table in §1 as ATC-local data (gate, midway, bell, the big top with its 5 bracket slots, the
  Dash start, rides, camp). Add `carnivalTents(): Tent[]`, built through `atcWorld`, which keeps the TENT_PLAN counts and
  each Clash bracket's level and number.
- `network.ts`: make `tentsOf(n)` return `carnivalTents()` every season and ignore the bake's `tents` / `fair`. Retire `pickTents`,
  `TENT_SPACING` and `TENT_SETTLEMENT_GAP`. Retire `pitchOwnerTents`, `ownerTentSpot` and `OWNER_TENT_*` (the M237 event tent),
  and drop the owner-tent asks in the merge at line ~94. `nearFair` becomes "on the carnival ground": the HUD reads *Lingston ·
  The Thistledown Fair* in front of the Green and *Lingston* behind it. The fair clearing discs (`FAIR_CLEAR` at :224/:262) go,
  because the kept square is already level and treeless.
- `scripts/bake-fair-tents.mts`: retire it (the header says why). The `tents` already in `network-s1.json` are left alone, or
  stripped in the build slice's own bake commit, because `tentsOf` no longer reads them.
- M237 World Builder: remove the Event tent toggle in `dev/editors/settlements-tool.tsx`. `settlement-edits.ts` still parses a
  saved `tent` (old publishes) but ignores it. The counter drops "tent yes/no".
- `wilds-voids.ts:171`: the tent protect ring is no longer needed (the kept square already protects the ground). Remove it, or
  leave it in place since it does no harm.
- `page.tsx:1783` map marks: one Fair mark at the carnival instead of 7. `page.tsx:2397` `<BigTop>` per tent becomes ONE big top
  plus the midway, stalls, bell, Dash start and rides, as one carnival group built off `CARNIVAL`. Reuse `bigtop-parts.ts`.
- Tests that move with it: `bigtop-parts.test`, `wilds-voids.test`, `settlement-edits.test`, `atc-ground.test` (the s1 tent's
  local (-25,-27) entry) and `clash-spacing.test`. **`clash-spacing.test.ts` has uncommitted peer edits in the tree today; do not
  touch it without that lane.**
- The check: on prod at 1280, walk off the Green, through the gate to the bell: the HUD reads Fair, and E opens Smash, then Dash at
  the start line, then Clash in the big top, listing 5 brackets. The map shows one Fair mark. No tent stands anywhere else in the
  Wilds.

## Gaps for Magii (none of these is invented on the sheet; the plain labels hold until a ruling)
1. **Ride 1, the wheel (a Ferris-wheel form) and ride 2, the spinner (a carousel or teacup form)** are human-world fairground
   rides. Is there such a thing in the 1672 Ather? If not, drop them or reshape them as mana-tech pieces with no human-world
   source. Ride 3, the glide line, is a pulley cable with a mana-cell brake and seems safe.
2. **Who builds and runs the rides**: the troupe, Hollis's manatech shop (Rune Hold builds machines to order), or a manalem
   (manalems may enter the Ather)? This is a lean for the troupe with shop-built mana cells, but it is unruled.
3. **The stream inside a kept garden**: `mana-tech.md` says the fold holds no natural water. Benji folds Lingston, yet the
   square keeps the Wilds stream bank (M383 s2). Does the stream stay inside the kept ground, and can ride 3 cross it?
4. **The daily showtime bell**: is a troupe bell over Lingston fine beside the running clocktower (Otto mended it, 583a95c), or
   should the clock call the showtime?
5. **The roving history**: should any marker of the old pitches stay along the paths (a cold ring, a pole stump), or do they vanish
   without a trace?

## @lark (plain labels on the sheet / proposed for the build)
carnival gate · midway · keeper camp · the season board · the wheel · the spinner · glide line · Clash brackets "Easy 1 / Easy 2 /
Average 1 / Average 2 / Difficult" · HUD "Lingston · The Thistledown Fair" · the troupe's showtime call (lines owed).
