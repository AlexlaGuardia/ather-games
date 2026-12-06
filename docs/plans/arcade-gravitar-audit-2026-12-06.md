# Arcade: Gravitar s1 audit (2026-12-06, play-gravitar-s1)

Played on prod (https://ather.games/gravitar) at 1280x800 desktop (keyboard) and 390x844 iPhone UA (touch buttons),
throwaway OWNER contexts on the box browser. Repro: `npx tsx scripts/arcade-gravitar-audit.mts <outdir>` (needs OWNER_KEY).
Shots: `docs/looks/arcade-gravitar-2026-12-06/` (desktop-/phone- a-start, b-flying, d-over).
Feel numbers come from the pure sim (`src/app/gravitar/lib/gravitar.ts`) driven headless: 40 seeds each of idle, a naive
point-and-burn player, and a greedy bot with well-avoidance. No code changed this slice.

## What it is today (5 lines)
1. A one-screen orbit game: a spark of light, rotate + thrust, three fixed gravity wells pull it all the time; fly into the
   6 dim cores (each +1 score, +46 fuel). Touch a world = run over; the arena edge bounces you back. Canvas 2D, vector glow.
2. Code untouched since 2026-06-21 (`8418310f`, game #9). 18/18 sim tests pass. It does NOT use the shared ArcadeCabinet /
   ArcadeControls shell, has no daily mode and never calls `submitDailyScore` (0 leaderboard requests over two runs).
3. Tier is `back-room` (`src/lib/games.ts:124`): a non-owner GET /gravitar 307s to /room. No public player can reach it today.
4. The desktop-only gate does NOT catch it: the iPhone UA stayed on /gravitar (as `src/lib/desktop-only.test.ts` asserts).
   The phone layout fits 844 tall with no scroll; the three hold buttons are 62 px tall and work under touch.
5. Prod readings: load 1.3 s, 0 page errors, 60 fps idle and flying on both legs, worst frame 17-29 ms. Perf is not a problem.

## Ranked improvements (player impact first)

| # | What is weak now | The fix | Size | Files / needs |
|---|---|---|---|---|
| 1 | **Gravity is invisible, so play is guesswork.** You cannot see where the pull will take you; the naive point-and-burn player died in 3-4 s on 14 of 40 seeds (median 9 s). A predictor was planned and never drawn (`void gravityAt // reserved for a future aim-line predictor`). | Draw a fading dotted ghost path ~1.5-2 s ahead (integrate `gravityAt` from the current state, no thrust), red where it meets a world. Pure `predict(w, secs)` in lib with a test. | M | `lib/gravitar.ts`, `page.tsx` render(); none |
| 2 | **One touch ends the run, from second one.** No spawn grace, no shield; the first well is a few seconds away from the start orbit. First runs end before the player has learned the controls (desktop leg: 8 s, 1 core). | A spark shield: absorbs one world-hit (bounce + flash), recharges every N cores; plus ~2 s of grace at start. Ship stays one-hit once the shield is spent. | S-M | `lib/gravitar.ts` tick + tests, `page.tsx` HUD pip; Alex (feel) |
| 3 | **No daily, no leaderboard.** Every sibling live game (driftling, seedfall, voranyx, atherdash...) has a seeded Daily + `DailyLeaderboard`; Gravitar has best-only localStorage (`gravitar.best`). | Add Normal / Daily on the start card: Daily seeds `makeWorld(dailySeed())`, saves `saveDailyBest`, shows `<DailyLeaderboard gameId="gravitar">` on the over card (it calls `submitDailyScore`), share line via `dailyShare`. | S-M | `page.tsx`, `@/lib/arcade/daily`, `_components/DailyLeaderboard`; @lark (mode labels) |
| 4 | **Same map every run, flat difficulty.** The three wells are hard-coded and the ship always starts at (0,-400): an idle spark crashes at exactly 59 s on all 40 seeds. Only core spots vary. Nothing escalates with score (bot runs: median 11 cores, best 36 / 111 s, same field the whole time). | Seeded well layouts (presets or generated, each validated by a "start orbit survives 10 s idle" test) and a ramp every ~5 cores: a 4th well drifts in, cores spawn farther out, later a slow-orbiting moon. | M | `lib/gravitar.ts` makeWorld/tick + tests; Alex (curve feel) |
| 5 | **Desktop gets a phone column.** At 1280x800 the canvas is 440x440 (19% of the screen), the touch ◄ THRUST ► buttons show under a mouse, there is no SiteNav/cabinet frame and no desktop key legend (shots desktop-a/b). | Move into `ArcadeCabinet` + `ArcadeControls` like driftling/voranyx: canvas sized to the viewport (~640-700 px on 1280x800), key legend on desktop, deck only on touch. | M | `page.tsx`, `_components/ArcadeCabinet`, `ArcadeControls`; Alex look |
| 6 | **The big "THRUST TO FLY" button is not a button.** It is a div under `pointer-events-none`; clicking it (what a mouse player does first) does nothing, and clicking the canvas does nothing either. Only a key or a deck button starts. | Make it a real button that starts the run (and focuses the game); keep "or press ▲ / W". | S | `page.tsx`; none |
| 7 | **Missing keyboard basics.** Measured on prod: Esc, P, M, R do nothing; no pause at all; on the over card thrust does not restart (mouse click on "fly again" only). | Esc/P = pause overlay (resume / restart / arcade), R = restart, M = mute, Space/Enter on the over card = fly again; auto-pause on tab hide. | S | `page.tsx`; none |
| 8 | **Hits land soft.** A core just disappears with a chime and the number ticks; a crash just deletes the ship and fades in the card. No burst, no "+fuel", no shake. | Core: a ring burst + "+46" floater at the pickup; crash: shard burst + 6 px canvas shake + 0.5 s beat before the card; void bounce: a ripple on the ring. | S | `page.tsx` render + a small particle list; none |
| 9 | **The field is hard to read.** The ship is a 9 px triangle, cores are dim pulsing dots, wells are hollow rings with a faint halo, so the deadly surface and the pull look alike (shot desktop-b). | Bigger ship (~14 px) with a soft glow, cores with a halo + brighter pulse, wells filled + 2 faint field rings showing reach. | S-M | `page.tsx` render(); Alex look |
| 10 | **Fuel gives no warning.** The bar turns pink at 22 but nothing sounds; at 0 fuel you drift helpless with no message (sim: you then fall into a well within ~10-70 s). | Low-fuel tick sound + bar pulse; "drifting" tag at 0; optional faint line to the nearest core when empty. | S | `page.tsx`, `lib/sfx.ts`; @lark (tag) |
| 11 | **Sound is thin.** 4 synth SFX (thrust is a throttled 70 ms pulse retrigger, reads buzzy), no music bed; the mute toggle reads "snd"/"son", which reads as a typo. | Continuous thrust hum (one oscillator gated, not retriggered), the shared `musicBed` with a track from the music seat, mute shown as an icon or "sound on/off". | S | `lib/sfx.ts`, `page.tsx`, `@/lib/arcade/musicBed`; Luna (track), @lark (label) |
| 12 | **Copy + polish.** Phone start card shows "arrows / WASD" to a touch player; start copy has an em dash (cozy-side rule: none); `lib/gravitar.ts` header still says drifting past the edge ends the run (it bounces). Then, once 1-7 land, the tier flip. | Per-device hint line, @lark rewrite of the start/over lines, fix the stale comment. Last: `tier: "live"` in games.ts (Alex call: it was parked back-room on purpose). | S | `page.tsx`, `lib/gravitar.ts`, `src/lib/games.ts`; @lark, Alex (tier) |

Suggested first build (one slice, all feel): 1 + 2 + 6 + 7 (predictor, shield, real start button, keys). Second: 3 + 4
(daily + seeded maps/ramp). Third (look): 5 + 8 + 9. Then 10-12 and the tier call.

## Calls owed
- Alex: the run feel for #2 and #4; looks for #5 and #9; whether Gravitar comes out of the back room (#12).
- @lark: labels for #3, #10, #11, #12 (all plain UI labels today; the start/over lines are existing un-signed copy, none canon).
- Luna (music seat): a bed track for #11 if wanted.
- Magii: nothing. No canon was invented or touched.
