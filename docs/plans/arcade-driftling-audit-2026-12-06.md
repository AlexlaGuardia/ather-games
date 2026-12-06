# ARCADE: Driftling s1 audit (2026-12-06, play-M469)

Played on prod (https://ather.games/driftling) in throwaway box-browser contexts at 1280x800 and 390x844 (iPhone UA).
Repro + proof: `npx tsx scripts/m469-driftling-check.mts <outdir> [baseUrl]`. Shots: `docs/looks/m469-2026-12-06/before/`
(prod before this slice) and `docs/looks/m469-2026-12-06/` (after). Difficulty numbers from the pure sim (lib/driftling.ts),
headless, 40 seeds x 3 bots, 60 Hz.

## What it is today (5 lines)
1. Eat-or-be-eaten drift on a portrait 420x620 canvas; the camera keeps the fish at the centre; 3-minute match clock (drawn top right); score = deepest x / 10 + tier x 15 (depth is the headline).
2. Title card already uses the shared pattern (card art, endless / daily #N chips, shared StartButton + Enter, best / today's best).
3. Daily submit worked end to end on prod before this slice (D1-D5 PASS: POST score = end-card score, board row shows).
4. Steering: WASD/arrows and the cabinet deck stick only. Nothing listened to the mouse on the screen; the title copy says "touch and drag" (phone era).
5. Prod readings: 0 page errors at 1280 and 390; screen 392x578 css px at 1280x800. 390 iPhone UA: no desktop-only gate, the page plays.

## Difficulty curve (sim, before any change)
- idle bot: dies median 11.9 s (p10 6.8 / p90 23.7), never eats (39/40), score ~67.
- swim-right bot: dies median 18.8 s, score ~520.
- naive bot (flee anything bigger within 220, chase the nearest smaller, else swim right): **40/40 survive the full 180 s and reach the apex tier**; tier times (seed 1-3) 8/12/28/58/103/120/147 s, 6/11/29/36/51/77/98 s, 5/11/19/25/41/62/71 s; score median 645 / p90 915.
- Read: the open is dangerous only if you do nothing; any sensible player climbs the whole ladder, and once apex (often by 70-150 s) nothing can eat you: the last minute is a safe swim right.

## Ranked improvements (player impact first)

| # | What is weak now | The fix | Size | Files |
|---|---|---|---|---|
| 1 | **The mouse does nothing.** The header promises "steer toward your cursor"; no handler fed it (before B1 FAIL: score +4 in 2 s with the cursor at the right edge = idle drift). | Pointer move over the screen: the cursor's offset from the centre (the fish) is the heading, deadzone on the fish, full tilt at 130 vpx (`mouseHeading`, unit-tested). Legend "W A S D / mouse". **BUILT.** | S | page.tsx, lib/driftling.ts (+test) |
| 2 | **No pause.** Esc/P did nothing; blur / a hidden tab kept the clock and the hunters running (before C1/C2/C4 FAIL). | Esc / P toggles, window blur / hidden tab pauses; overlay with resume + "Esc · P" (the Squall / Ather Dash pattern); the ocean bed rests while paused. **BUILT.** | S | page.tsx |
| 3 | **No keyboard restart.** Enter/Space did nothing on the end card (before D4 FAIL). | Enter/Space on Swallowed / The Deep Holds -> title (held key, early key and typing a board name ignored); Enter again starts. **BUILT.** | S | page.tsx |
| 4 | **The daily title card does not show who to beat.** Only your own "today's best" (before F2 FAIL). | Read-only board fetch on the daily title card: "daily board · NAME SCORE" (today's #1). **BUILT.** | S | page.tsx |
| 5 | **The apex is a safe harbour.** Naive bot 40/40 reaches apex and lives out the clock; past apex nothing threatens you, so the last minute has no stakes. | Apex-tier threats in the deep (Rinn-kin rivals or swarms), or the depth band keeps raising ambient danger past apex; sim-test so the naive bot dies sometimes. Rival names = canon (Magii). | M | lib/driftling.ts (+test) |
| 6 | **Title + deck copy are phone era.** "touch and drag to swim that way", "drag the stick to swim" on a desktop-only game; the mouse is the natural control. | Desktop line: "move the mouse (or W A S D) to swim" etc. New sentence -> @lark. | S | page.tsx; @lark |
| 7 | **The HUD number has no label.** "46" next to the tier name; it is depth score, not food eaten (the player cannot tell why it rises). | Label it ("depth") or show the depth meter on the canvas; @lark for the label. | S | page.tsx; @lark |
| 8 | **The ladder climbs too fast for a sensible player.** First evolve 5-8 s, apex as early as 71 s in a 180 s match. | Retune FOOD_PER_SIZE / evolveAt so apex lands near the end for a good run; sim test pins the median. Feel call (Alex). | S | lib/driftling.ts (+test) |
| 9 | **The cabinet clips at 1280x800.** Marquee cut at the top, the deck key legend sits below the fold (a-title-1280), same as Squall. Screen is 392x578 in a 1280 window. | Cabinet height budget (M462, sprites lane): report only. | M | ArcadeCabinet / fit.ts (sprites lane) |
| 10 | **No desktop-only gate at 390 (M305).** iPhone UA at 390 plays the page instead of the "not compatible" screen. Mute reads "snd"/"son". | Check the M305 gate's route list (shared, not this lane's file); mute glyph -> @lark. | S | gate owner; page.tsx |

Built this slice: 1 + 2 + 3 + 4. Daily submit already worked E2E (D1-D5 PASS before).
Next slice: 8 then 5 (curve, sim-tested; 5 needs Magii for any named rival), 6 + 7 once @lark has words.

## Calls owed
- Alex: #8 how long the climb should take (apex at ~2:30 of 3:00?), #5 whether the apex should still be hunted.
- Magii: #5 any named apex-tier rival (the ladder's apex names are already a canon gap in DESIGN.md).
- @lark: #6 title / deck lines for desktop, #7 HUD label, #10 mute label. This slice's new visible words are reused UI labels: "paused", "resume", "Esc · P", "daily board", legend "W A S D / mouse" / "Esc / P" -> "swim" / "pause".
- Sprites lane / gate owner: #9 cabinet budget; #10 the 390 gate not catching /driftling.

## s2 (play-M469): #8 climb pace + #5 apex stakes (Alex 12-06: YES ramp, top tier keeps danger)
Pure sim, 60 seeds x 4 bots, 60 Hz, 180 s match (`naive` = flee bigger within 220, chase nearest smaller, else right; `careful` = flee within 320).

| bot | before: apex reached | before: apex time p10/med/p90 | before: died | after: apex reached | after: apex time p10/med/p90 | after: died (all at apex) | after: s fleeing at apex (med) |
|---|---|---|---|---|---|---|---|
| idle | 0/60 | n/a | 60/60 (12.4 s) | 0/60 | n/a | 60/60 (12.4 s) | n/a |
| swim right | 0/60 | n/a | 60/60 (20.0 s) | 0/60 | n/a | 60/60 (20.0 s) | n/a |
| naive | 60/60 | 79 / 97 / 134 s | 0/60 | 42/60 | 117 / 140 / 166 s | 17/60 (med 159 s) | 5.6 s |
| careful | 60/60 | 81 / 101 / 141 s | 0/60 | 44/60 | 117 / 148 / 168 s | 14/60 (med 153 s) | 8.6 s |

- #8: ladder bars stretched (silvergill..driftwhale 52/110/200/330/510/760 -> 65/160/330/580/920/1400); first evolve unchanged (~6 s); a good run now reaches the apex at ~2:20-2:30 and ~30% do not make it at all.
- #5: no named rival (Magii). Once you are the apex, some lone spawns are ELDERS: the apex body at 1.3x (past the equal band), they hunt you at 112 u/s (an apex swims 130 + the current: a clean flee works), more often the deeper you go (5% + 2.5% per depth tier, cap 20%). Before: nothing could eat an apex (0 apex deaths, 0 s threatened). After: every apex run is hunted; ~30-40% of apex runs die before the clock. Pre-apex play is byte-identical (the extra rng draw only happens at the apex).
- Feel call (Alex): steepness (apex time, elder rate/speed). Knobs: LADDER evolveAt, ELDER_* in lib/driftling.ts.
- Tests: driftling.test.ts M469 s2 block (pace on 16 seeds + elder unit tests); 5 mutations all RED (old ladder, elder scale 1.1, no hunting, no elders, elders pre-apex).
