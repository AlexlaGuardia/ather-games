# M427 s1: Voranyx revisit, audit + plan (2026-12-04, sprites-M427voranyx)

Played on prod (https://ather.games/voranyx) in throwaway contexts on the box browser: 1280x800 desktop (mouse; the
cabinet's desktop CSS applied by hand, because headless Chromium answers `hover: none` and CDP cannot override it) and
390x844 phone portrait (touch, the deck stick). Start card, a run, a death, dive again, both sizes.
Repro: `npx tsx scripts/m427-voranyx-audit.mts <outdir>` (16/16 PASS on prod). Numbers: `npx tsx scripts/m427-voranyx-sim.mts 100`
(the pure sim, three bot players, 100 seeded runs each, 10 min cap). Shots: `docs/looks/m427-2026-12-04/`.

## What it is today
1. A slither arena on a 2D canvas (no WebGL): you are a Voranyx, a worm of Ather-light in the Silt. Steer (cursor or WASD on desktop, the
   deck stick on a phone), graze dross, a seed paints you its element colour (4 colours), motes refill boost, two rare power-ups
   (magnet 15 s pull, stasis 30 s no drain). Stop eating and you shrink back to the blank thread (canon: starvation is reversion, not death).
2. Six rival worms (respawn to keep six), a 6400-wide circular Silt whose void ring creeps in from 3200 to 2200 radius over ~200 s.
   Head into any body or the void = you fall and spill everything you were as food. Growth shows at the tail (a swallow bulge rides down).
3. Score = your length (mass) AT DEATH; a local best, and a Daily mode (seeded Silt, share line, daily leaderboard). Endless has no goal past "get long".
4. Prod readings: load 2.1-3.3 s, 0 page errors, 116 DOM nodes, 664 KB transfer, 55-60 fps headless (worst frame 20-61 ms).
   Desktop screen 483x644 (portrait column in a 1280 window); phone screen 328x437, deck stick + a big Boost button, no overflow.

## Bot numbers (the sim, 100 runs per player)
| player | run length p10/p50/p90 | deaths | peak length p50/p90/max | length at 1/2/3/5/10 min | kills/run | rival on screen |
|---|---|---|---|---|---|---|
| idle (never steers) | 9 / 28 / 48 s | 89 void, 11 body | 17 / 26 / 123 | - | 0 | 0% |
| grazer (eats, dodges bodies and edge) | 74 / 214 / 600+ s | 74 body, 26 alive at 10 min | 145 / 257 / 485 | 79 / 123 / 148 / 121 / 26 | 0.58 | 21% of frames |
| hunter (grazer + boosted cut-offs) | 52 / 186 / 600+ s | 90 body, 10 alive | 158 / 264 / 471 | 78 / 129 / 169 / 134 / 23 | 0.56 | 18% |

What the numbers say:
- **A run peaks at ~3 min then starves.** Length climbs to ~150 by 3 min, then falls: survivors at 10 min are back near 25. The ring
  shrinks the food (food is held per AREA) while five ~150-long rivals graze the same floor; metabolism grows with size (0.75/s at 150).
- **Score is the length at death, not the peak.** A grazer that peaked at 145 scores ~85 (end p50). A player who starved to the thread and
  then died sees "8". The best you ever were is not on the score screen.
- **The Silt reads empty.** At the desktop view a rival is on screen in ~20% of frames for a player who moves well, never for one who does not;
  ~15-20 food dots per screen (the shots). A fresh player can play a minute and never meet a rival (shot desktop-b-run).
- **Kills are rare and luck-shaped** (~0.6 per run, even for the cut-off bot); rivals never go for you, so every death is self-inflicted.
- **A new player dies to the void in ~28 s if they only watch**: START launches the worm on its spawn heading (spawn is anywhere up to 0.9 of the radius).

## Alex's four (12-04), first in the list
1. **THE WORM.** (a) skins, (b) the snapping motion, (c) the head looks like a wiener.
   - **Snap, found + fixed in this slice** (render only): the slither wave's phase was `k * dist`, where `k` comes from the body radius and `dist`
     is the total distance travelled (thousands of units). Every swallow that lands at the tail grows the radius a hair, and the whole body's
     wave jumped by up to 3.1 rad in one frame (measured in the unit test: 76 growth steps in 10 s of eating = 76 snaps). Metabolism shrink did
     the same continuously, so the wave sped up and reversed. The phase is now carried frame to frame by distance moved (`advanceWave`).
   - Two smaller "snaps" remain and are slice 1b: steering is bang-bang (the head turns at the full 3.4 rad/s until it points at the target, then
     stops dead: no ease in or out), WASD gives only 8 headings, and the tail tip pops one 6-unit sample at a time.
   - The head is one bright circle (`dot` at 0.62 of the body width) plus a coloured dot: the "wiener" read. A real serpent head = a wedge/spade
     silhouette, two eyes set back, a slight jaw line, a neck taper into the body.
2. **HUGE SERPENTS.** Today: no hard cap; metabolism (0.15 + 0.004 x length per s) is the ceiling. Bot max was 485 (one run); p90 ~260.
   The camera stops zooming out at length 96 (zoom floor 0.5), so a 400-long worm sees what a 96 sees and its own body fills the screen.
   Cost is fine: a 485 worm is ~290 drawn beads; collisions are bodies x trail points (cheap at 7 worms). To push it: zoom keeps backing off
   with length (log curve, floor ~0.2), girth grows faster than now past ~200, a giant's spill on death is capped at 240 dross today (raise it,
   or spill bigger bubbles), and the ring floor (2200) may need to scale so a 1000-long giant can still turn.
3. **DESKTOP SEES THE WHOLE ARENA.** The Silt is 6400 across; a 1280x800 canvas showing all of it is 0.125 zoom (a fresh worm = 1 px). So
   "whole arena" wants two things: a full-window landscape canvas on desktop (not the 483 px column, ~3x the area at the same zoom) and a live
   map of the whole Silt in a corner (rivals by size, the ring, seed/power-up glints, you). Phone keeps its portrait view (the deck needs the room).
4. **AFK HOTKEY.** One key (e.g. `P` or `F`) and the worm runs a wide serpentine loop for 5 min, Esc/any steer takes back control. Needs a
   ruling (question 2 below): safe from rivals and frozen, or live.

## Ranked slices (each one line; S <= ~1 h, M = a slice, L = two)
| # | Slice | Size |
|---|---|---|
| 1 | **Worm head + body sheet**: 3 head/body looks drawn in-game (spade serpent head, horned/finned head, eel-like head with glow gills), shot sheet for Alex to pick; then wire the pick | M |
| 1b | **Turn feel**: ease the steering (angular velocity eases in/out, no dead stop), WASD diagonals blend smoothly, the tail tip fades instead of popping | S |
| 2 | **Desktop full view**: full-window landscape canvas on desktop + a live Silt map (corner, whole ring, rivals, you); zoom tied to window size so desktop sees more | M |
| 3 | **Skins**: a skin = body pattern + head + trail glow on top of the element colour (colour stays canon: first seed paints you); a picker on the start card; first few unlocked by best length / daily plays (power-is-choice: cosmetic only) | M-L |
| 4 | **Huge serpents**: zoom keeps backing off with length, girth curve past 200, bigger death spill, the camera/ring tuned so a 500-1000 giant plays; a "leviathan" feel at the top | M |
| 5 | **AFK hotkey**: serpentine loop for 5 min, on-screen "AFK 4:59" badge, any input resumes (rules per question 2) | S |
| 6 | **Score = peak length**: show peak and final on the death screen; best/daily keep the peak (question 3) | S |
| 7 | **A crowded Silt**: more rivals (10-12) or a smaller early ring, food clusters (dross drifts and pools) instead of an even sprinkle; rivals that sometimes hunt you (cut off a smaller worm) so deaths are not all self-inflicted | M |
| 8 | **Late-run starvation**: food holds up as the ring closes (or a final ring phase with a feast), so a good run does not fade from 150 to 25 | S |
| 9 | **Juice**: eat sparkle + soft tick pitch rising with streaks, a "+N" pop on a kill spill, a 2-frame shake + slow-mo on your death, the length counter pulses on growth | S |
| 10 | **Death beat + run summary**: who/what killed you ("the void" / a rival's colour), peak length, kills, time lived; dive-again on Enter/Space | S |
| 11 | **Spawn safety**: spawn nearer the middle facing inward, or hold the worm still until the first steer, so watching does not kill you in 28 s | S |
| 12 | **Canon fit**: a fallen worm bursts into mana bubbles (canon), not grey dross (`BUBBLE_MASS` exists, unused); the bubbles drift | S |
| 13 | **Phone polish**: taller screen on tall phones (76-126 px unused below the cabinet at 390x844), "drag anywhere on the screen to steer" option next to the stick, drop the "SPACE" hint on the phone deck | S |
| 14 | **Goals / meta**: a top-5 length board of the live Silt (rivals named from an existing pool), Endless milestones (100 / 250 / 500 / leviathan), daily stays as is | M |

Suggested first build: 1 (sheet) + 1b in one slice, then 2, then 4 + 6 together (giants need the peak score), then 5. Skins (3) after the head pick, since a skin is drawn on the chosen head.

## Fixed on the way (this slice)
- **The wave snap** (Alex's 1b): `src/app/voranyx/lib/voranyx.ts` `advanceWave` + `page.tsx` carries each worm's wave phase frame to frame
  (WeakMap). Unit test in `voranyx.test.ts`: the carried phase never advances more than one frame's travel; the old `k*dist` phase measured
  3.11 rad jumps on growth (mutation: break the carry -> FAIL). Separate commit + build.
- No other breakage found: 0 page errors, no overflow at 1280 or 390, the stick, Boost, START, dive again all work on both.

## Questions for Alex
1. **Desktop "whole arena"**: full-window canvas + a live map of the Silt (my pick), or literally zoom the camera out to the whole ring on
   desktop (worms become a few pixels until they are huge)?
2. **AFK**: while AFK is the worm (a) ghosted and safe (rivals pass through, no drain, no score, no daily), or (b) live (it can die, it keeps
   grazing, the score counts)? My pick: (a), and AFK is off in Daily.
3. **Score**: count the PEAK length (what you were at your biggest) instead of the length at death? My pick: yes, peak.
4. **Skins**: how are they earned: by best length / milestones only (my pick), daily streaks, or bought with Marks in Ather (the arcade-as-Ather-cabinet idea from M416)?

## Calls owed
- @lark: start card copy says "drag the stick to steer (WASD or your cursor on desktop)" on desktop where there is no stick; death taunts
  are existing lines; any new labels (AFK badge, peak/final, Silt map, skin names) are plain UI for @lark.
- Magii: none yet. Skin and head looks stay inside canon form (translucent, particle-woven, light threads; born blank, wears its first
  seed's colour). If a skin needs a named look, that is a Magii call; the plan names none.
