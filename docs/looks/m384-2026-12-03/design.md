# M384 · the Thistledown Fair settled as a carnival inside Lingston (design, look only, no wiring)

Sheet: `sheet.jpg`. Left: the layout plan, drawn top-down on the real ground in the ATC frame. Right: looks A, B and C, each as a
game-camera view plus a top-down view.
Ruling: athernyx `df89e8c` (CANON_GAPS, last block). The Fair **stops roving** and settles for good as a carnival inside Lingston.
Benji keeps the ground and the free-Moglin troupe runs the Fair, including Clash, Dash and Smash. It is purge-safe. The seasonal
pitch and the tents along the paths become history, and the M237 settlement event tent retires with them. The bans stay: no caged
or performing spirits, a keeper's own spirits enter only by choice, and no Crucible opens from the Fair.
Rebuild: `tools/art/m384/ground.py` reads the real tiles and the s1 network into the ATC frame. `plan.py` draws the plan,
`concept.py` makes the Blender blockouts (procedural, owned art) and `sheet.py` puts the sheet together.

# RE-PLAN B (Alex 12-03, CURRENT): plots joined to a centre, weekly special-event plots
Sheet: **`sheet-b.jpg`**. Alex's words: "the fair grounds can be PLOTS connected to the CENTER that has the THREE TENTS for
default CLASH, DASH and SMASH events, but we can do RESERVED AREAS for SPECIAL EVENTS that ROTATE WEEKLY that introduce TOUGHER
CHALLENGES that we can keep looking fresh." This **replaces the midway-ring layout of §1** below. The looks A/B/C of §2 still
stand as dressing families. The blockout is shown in B, the earlier lean, and the look is still open.
Rebuild: `plan_b.py` (the plan on the real ground), `concept_b.py` (the blockout; it reuses `concept.py`'s helpers) and
`sheet_b.py`. All three read the scratch `ground.json` that `ground.py` writes.

## Alex: one call
**Is the plot layout and the example weekly event OK?** That means the centre with the 3 tents, the 8 spokes, 3 reserved event
plots and the "tougher Dash" example week. The rides are marked optional until Magii rules (gaps 1-2).

## B1. Layout (ATC-local metres; +z = the Green's front, toward spawn; trade stays behind the Green, unchanged)
| plot | centre (local) | size | what |
|---|---|---|---|
| **centre hub** | (0, 84) | r 34 m round floor, gold kerb, 12 lamps | the 3 default tents, each r 8.5 m and 20 m from the heart: **CLASH** (210°, toward the gate on the left) · **DASH** (330°, the right) · **SMASH** (90°, the far side; the bell stands at its mouth). A lamp marks the heart |
| gate | (0, 36) | 10 m lantern arch | a 4 m spoke runs from the Green's front, over the road and through the arch to the hub |
| ride plot 1 | (-72, 50) | 32 x 32 m | the wheel. **OPTIONAL (Magii)**. If it is ruled out, it becomes event plot 4 or a stall plot |
| ride plot 2 | (72, 50) | 32 x 32 m | the spinner. **OPTIONAL (Magii)**, with the same fallback |
| **event plot 1** | (-110, 92) | 48 x 48 m | reserved for weekly special events, the biggest plot. On the sheet it is dressed for the example week |
| **event plot 2** | (110, 92) | 48 x 48 m | reserved; fenced as "coming" |
| **event plot 3** | (72, 128) | 36 x 36 m | reserved; fenced as "coming" (holds a smaller event, or a second one in a busy week) |
| troupe stalls | (-72, 128) | 36 x 36 m | 4 stalls: food, prizes, fair wares (cosmetics, never power) |
| keeper camp | (0, 138) | 20 x 20 m | benches plus the boards: the season tops for Dash, Smash and Clash, and **this week's event board** |
Each plot has its own gold kerb and corner lamps (the M383 kept tell), and a 4 m spoke path joins it to the hub's rim. The
fixed parts are the hub, the spokes and the plot kerbs. Only the dressing inside a plot changes.

## B2. The weekly rotation (what a special event is)
- **A special event** = for ONE week, on ONE reserved plot, one of two kinds:
  (a) **a tougher variant of a default contest**, run by the same contest code with harder knobs: Dash with a longer course,
  taller walls, wider gaps and a double climb (the sheet's example); a Clash gauntlet (a longer line-up at the top level the
  bracket ladder allows, no heals between bouts); or Smash with a moving sweet spot or a heavier puck; or
  (b) **a new challenge type**: new code, built one at a time as its own slice. It plugs into the same event slot (none is
  designed here).
- **Rules per week**: open the whole week to every keeper. It keeps a weekly board (best result per keeper), with no daily try
  cap or a looser one, and uses the same fair-lobby chord seats. The bans hold: a keeper's spirits enter only by choice, no
  spirit is caged or made to perform, and no Crucible opens from the Fair.
- **Rewards**: a once-per-week prize for a finish and a better one for the board's top places. Prizes are fair cosmetics, a
  plot-themed keepsake or Marks, never power (the "power = choice" rule; the prize table is still the smash-rules TODO). The
  weekly top is posted at the keeper camp.
- **Cadence**: a week = 7 REAL days, rolling at a fixed hour (Monday 00:00 UTC). A world day is 64 min, so a week of world days
  would turn over every 7.5 h, which is too fast for a weekly board. 1 to 3 event plots are live in a week. A plot that
  is not live this week stands fenced as "coming".
- **Calendar**: a hand-kept list `FAIR_EVENTS` (id, kind, contest + knobs, plot, dressing id, week start). With no entry for a
  week, the rotation falls back to cycling the tougher variants (a), so a week is never empty. Seeded by the week number, so
  every client agrees without a server call; the boards and prizes post through the existing contest API keyed by week.

## B3. How a plot swaps its dressing each week
- A plot is fixed ground (kerb, lamps, spoke). Its dressing is a `PlotDressing` id that `weekEventAt(plot, now)` picks.
  `carnival-view` builds the plot's group from that id when the week turns: one small group per plot, built and disposed on the
  roll, never all of them at once.
- **Dressing kits** come from the contest's own parts: a tougher Dash = the Dash course blocks (more lanes' worth, taller); a
  gauntlet = the big-top parts at a ring scale; Smash = the bell. Each kit gets a **week canvas** (an event colour pair, the
  sheet shows gold + ink) on its banner arch and pennant cords, so a live event plot reads as "new this week" from the hub.
- **"Coming" state** = low pickets, a blank board, covered crates (one shared kit). E at the board names the next week's event
  once it is in the calendar, or reads "coming".
- The HUD and the map: the map shows ONE Fair mark plus a small star on each live event plot. The hub's event board lists this
  week's plots.

## B4. Build-slice plan (updates §4 below; everything in §4 about retiring the roving pitch still holds)
1. **s1 · the ground**: `CARNIVAL` in `lingston.ts` becomes the §B1 table (hub, gate, spokes, plots with a kind). `carnivalTents()`
   = the 3 hub tents (CLASH still lists its 5 brackets; Dash and Smash keep their panels). Retire the roving pitch exactly as in §4.
   The view: hub, tents, kerbs, spokes, stall and camp plots, fenced event plots. One Fair map mark. HUD *Lingston · The
   Thistledown Fair* on the carnival side. Check: walk gate -> hub -> E at each tent.
2. **s2 · the rotation**: `fair-events.ts` (`FAIR_EVENTS`, `weekOf(now)`, `weekEventAt(plot, now)`, the fallback cycle) with unit
   tests (week roll at the boundary, fallback, the same answer on every client), the event board and the "coming" board.
   Weekly board + prize keyed by week in the contest API (a per-keeper localStorage key, if any, goes into KEEPER_KEY_SPECS).
3. **s3 · the first event**: the tougher Dash (knobs on the existing Dash scene) on event plot 1, with its dressing kit.
4. **later**: the gauntlet and hard Smash variants; the rides only after the Magii ruling; new challenge types one per slice.

## B5. Gaps for Magii (new)
6. **Who runs the weekly events**: the troupe (lean, since it already runs the Fair per df89e8c), or visiting acts? Is there an
   in-world reason they change each week?
7. **A week in the Ather**: the game's world day is 64 min. Does a "fair week" exist as a canon unit, or is it purely an
   out-of-world schedule (the lean: a real week, no in-world name)?
(Gaps 1-5 below still stand; 1-2 decide the ride plots.)

## B6. @lark (new labels, plain for now)
centre / the hub · event plot · "coming" (the fenced plot's board) · this week's event board · the example event's name (a
tougher Dash; no name invented here) · names for the event kinds (tougher variant / gauntlet / new challenge) · weekly prize
and board lines.

---
*(Below: the first design, 34847d03. §1's layout is superseded by B1; §2 looks, §3 schedule, §4 retire list and the gaps stand.)*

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
