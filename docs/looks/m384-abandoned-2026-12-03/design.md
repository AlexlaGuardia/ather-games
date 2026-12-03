# M384 · Abandoned carnival sites across the Wilds (LOOK / DESIGN ONLY)

sprites-M384abandoned, 2026-12-03. No game code, no build. Sheet: `sheet.jpg` (1280 x 1064).
Canon: Magii c4d30b9 (Alex ruled) says abandoned carnival sites lie across the Wilds map. Who left them is OPEN (the
lean is the Fair's roving years before it settled in Lingston, df89e8c). Placement and contents are ours.
Tools: `tools/art/m384/abandoned_sites.py` (placement), `abandoned_concept.py` (Blender blockouts, reuses concept.py's
helpers), `abandoned_sheet.py` (sheet; the REAL Wilds map via `tools/art/m383/plates.mts`, the one-map-template rule).

## 1. Where (computed on the real Wilds data, not hand-placed)
A site sits at the **centre of one 200 m zone square** (wilds-voids.ts `SQ`, `zoneGrid`). That keeps the cloud voids
on the zone borders (VOID_HALF 12 + VOID_FADE 10) at least 60 m from a 40 m site's edge. The candidate filter:
- the square is a wild zone: meadows / arid / thicket / springs. Never `trails`, and never `caverns` (the Spine).
- inside the land rim (wilds-rim.ts, M131) by at least 250 m. Never on the rim or past it into the void.
- at least 220 m off every baked trail (network-s1.json): the **roads stay clean** and a site is found by leaving the road.
- at least 450 m from every settlement and 550 m from Lingston's Green (the 300 m kept square plus margin). There are no other kept squares today.
- at least 800 m from Greg's waymark: spawn plus the **M360 `?tower=1` city** round it (city.ts, assets-M360next).
  M360 has no other city spots yet. When it places more, re-run `abandoned_sites.py` with them excluded. Alex's map
  direction (big cities, biomes as borders) suits this anyway: the sites are ruins in the biome gaps.

144 squares pass. Picks are spread by farthest-point sampling, so the three options **nest**: C = 1-3, B = 1-5, A = 1-9.

| # | world (x, z) | zone | off trail | to Lingston | in |
|---|---|---|---|---|---|
| 1 | (-2400, -1800) | meadows | 447 m | 0.9 km | C B A |
| 2 | (1400, 2200) | meadows | 1556 m | 4.6 km | C B A |
| 3 | (-7000, -2600) | meadows | 1657 m | 5.5 km | C B A |
| 4 | (-1400, 1000) | springs | 290 m | 2.3 km | B A |
| 5 | (-4000, -4200) | arid | 1527 m | 3.7 km | B A |
| 6 | (1600, -400) | thicket (Deep Woods) | 518 m | 3.4 km | A |
| 7 | (-2200, -3800) | arid | 302 m | 2.6 km | A |
| 8 | (-600, -1600) | springs | 696 m | 1.2 km | A |
| 9 | (-600, 2400) | meadows | 1240 m | 3.8 km | A |

Site 1 is the near one (0.9 km NW of Lingston): a new keeper's first find.
Sites 2, 3 and 5 are far-corner trips.

## 2. How many: the taste call (Alex picks)
- **A · NINE SMALL PITCHES.** Each is a tent ring (stakes plus canvas rag) with ONE prop (a seat, a cell, a pennant pole).
  These are quick finds a keeper stumbles on: there are no fights and each holds one relic. Reads as "the Fair camped everywhere".
- **B · FIVE LOST GROUNDS (LEAN).** One site per quarter of the map. Each is a whole old pitch with ONE landmark ride
  ruin, so the landmark tells the five apart from a distance: the toppled wheel, the leaning spinner, the big top's
  ribs, an overgrown Dash course, and a Smash bell pole with no bell. Each has a relic case and a wake-able ride. Hollows
  nest in the 2 farthest (2, 3). Five is enough to collect and few enough that each one is a landmark.
- **C · THREE GREAT RUINS.** These are big set pieces: a whole old fairground (big top, wheel and course together), each a
  Hollow nest with a champion-tier guard. They are rare, far and fought for, and read as "something went wrong here".

## 3. What it looks like (sheet bottom row, blockouts in the M384 kit)
The sites use the **same kit as the Lingston carnival** (troupe wood plus cord, striped canvas, mana cells at the ride hubs:
Magii c4d30b9), left to the Wilds. The canvas has faded to rag (red to dusty rose, cream to grey). The cords are slack or
snapped and their pennants dangle. The mana cells are **dead**: grey and unlit, the one clear "nobody keeps this" tell
against Lingston's always-lit lamps. Grass grows through the trodden floor. There is no gold kerb and no lamp: the
absence of the M383 kept tell IS the look.
1. **The wheel ground:** the ride-1 wheel toppled onto its side, one A-frame leg still standing, seats spilled, two tent stake rings.
2. **The spinner ground:** the spinner leaning off its post, canopy slid, two bowls overturned, a Hollow nest in its shade.
3. **The big top ground:** the ribs still up, the centre pole snapped, the canvas slumped into a low cone, the
   puff finial grey on the grass. There is a stopped clock on a post as an OPTIONAL motif (it answers Lingston's clocktower; see Magii Q4).

## 4. What a keeper finds and does there (B lean; all mechanics, no new lore)
- **Relic case (once per keeper per site).** Opening it gives the site's relic. Bring it to Lingston and it goes up on a
  **lost-grounds board** at the carnival's keeper camp (B plan plot `keeper camp + boards`, c081fbd2). The board shows
  found and not-found per site. All five found gives one cosmetic (a house / garden piece in the faded canvas). No
  power, in line with Alex's rule that power = choice, not damage.
- **Wake the ride.** Feed the dead hub cell with mana: the ride turns once and its cell glows for about 20 s, then goes
  dark again. It is repeatable and has no reward: it's a vista moment and a screenshot spot. (This uses existing mana spend; no new currency.)
- **Hollows (B: sites 2 and 3 only).** A nest of the existing Wilds Hollows (M361 mix). Clearing it opens the relic case
  at that site. No new enemy.
- **Map:** a found site gets a mark on the Wilds map (the existing map, same renderer). An unfound site shows nothing.
- **Tie to Lingston:** the board is the thread. Later, a weekly event plot (M384 B rotation) can borrow a site's ride
  ruin, restored, as that week's special. Whether the troupe would restore it is Magii Q2.

## 5. Questions for Magii (new lore, NOT decided here)
1. **Who left them?** The lean is the Fair's roving years (df89e8c). If so, does the troupe today know these grounds?
   That decides whether they ever speak of them.
2. **Why left standing, not packed up?** Fled, Hollows, a bad season, or just outgrown? This sets the mood (A = harmless
   camps, C = something went wrong). If Hollows drove them off, C fits.
3. **The season purge:** the Wilds are purged each season and only kept ground (Lingston) is purge-safe. How do
   abandoned sites survive the purge? (For example, ground once kept that the fold still half-holds.) This one blocks a
   build: the sites must persist across seasons to be "across the map".
4. **The stopped clock** at the big top ground: is it an OK motif beside Lingston's clocktower (which strikes showtime), or does it imply a story?
5. **Dead mana cells:** can a keeper's mana briefly wake a troupe cell? (This is the wake mechanic.)
6. **Names:** do the sites (or the relics) have names? Until they do, the UI uses numbers ("Lost ground 1") and "relic".
   The relic itself (a contest token? a troupe pennant? a ticket?) is a lore item.
7. **Hollows nesting** in carnival ruins: is that consistent with Hollow canon?

## 6. Owed to @lark (plain UI labels, pending Alex's pick)
Site label ("Lost ground N" placeholder), relic pickup line, the lost-grounds board title + found/not-found line, the
5/5 cosmetic name, the wake prompt ("Feed the cell"), the map mark tooltip.

## 7. Build path (after Alex's pick + Magii Q3)
s1 placement data (`abandoned_sites.py` -> a baked `public/open/wilds/abandoned.json`), plus props from the M384 kit
in a ruined variant, plus purge-exempt. s2 relic cases, the board in Lingston and the map marks. s3 wake + Hollow nests.
