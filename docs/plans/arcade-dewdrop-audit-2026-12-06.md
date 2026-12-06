# ARCADE: Dewdrop s1 audit (2026-12-06, world-M467)

Played on prod (https://ather.games/dewdrop) in throwaway box-browser contexts at 1280x800 and 390x844 (iPhone UA).
Repro + proof: `npx tsx scripts/m467-dewdrop-check.mts <outdir> [baseUrl]`. Shots: `docs/looks/m467-2026-12-06/before/`
(prod before this slice) and `docs/looks/m467-2026-12-06/` (after). Headless sim: `lib/dewdrop.ts` is a pure sim, run in tsx.

## What it is today (5 lines)
1. Pac-style maze chase on a 2D canvas: a Dewbear eats 133 dew + 4 wildblooms (137 tiles) while 4 Moglins hunt it; a wildbloom deflates them for 6.5 s (200/400/800/1600 a catch). 3 lives. Eating every tile = "Warren Cleared" and the run ENDS.
2. One maze for everything: a 15x17 pillar lattice built in code (the file calls it a sim-first placeholder; the hand-made layout is a later pass). Daily = same maze, only the seeded RNG for deflated Moglin turns differs.
3. Modes endless / daily #N on the ready card, shared START + Enter, cabinet D-pad, WASD/arrows. Daily over card mounts DailyLeaderboard.
4. Daily submit WORKS end to end (before-run: desk 40 and phone 100 posted and came back on the board, ids matched). Gap: a 0-score run never submits.
5. Sim readings: a Dewbear that stands still loses life 1 at 7.6 s (scatter ends at 6 s), then lives 2 and 3 at +2.1 s each: Moglins reset to the warren-heart 6 tiles away and re-hunt with no beat. 0 page errors at 1280 and 390.

## Ranked improvements (player impact first)

| # | What is weak now | The fix | Size | Files |
|---|---|---|---|---|
| 1 | **Lost life = instant re-hunt.** After a catch everything resets and moves at once; a player who blinks loses the next life 2.1 s later (sim + desk before-run 2096 ms). | 1.6 s respawn hold: nothing moves, your queued turn is kept. **BUILT.** | S | lib/dewdrop.ts (+test) |
| 2 | **No pause.** Esc/P do nothing; tabbing away keeps the Moglins hunting (before-run: a life lost during the 3 s "pause"). | Esc / P toggle, window blur / hidden tab pauses, paused card with resume; the deck ignores taps while paused. **BUILT.** | S | page.tsx |
| 3 | **One maze, no curve.** Clearing the warren ends the run; no level 2, no speed-up; every Daily is the same board (only fright turns differ), so the board ceiling is the same each day (13,530 max: 1,330 dew + 200 blooms + 4 x 3,000 catches). | Clearing refills the warren as level 2+ with Moglin speed / shorter fright per level (score carries); Daily seeds a maze variant. Maze variants are a look call. | M (levels) / L (maze variants) | lib/dewdrop.ts, page.tsx |
| 4 | **Ready card thinner than the shared pattern.** Best showed only when > 0 and only per mode; no Daily leader line; START hint did not say Enter. | "best N" always + "daily board · #N · 1. name score" (both modes) + "or press Enter" hint, like Atherdash s2. **BUILT.** | S | page.tsx |
| 5 | **No keyboard after a run.** Enter/Space on Collared / Warren Cleared did nothing; only the button worked. | Enter/Space = back to the burrow (350 ms guard; skips inputs/buttons). **BUILT.** | S | page.tsx |
| 6 | **Two accents on one card.** The cabinet marquee + START are the registry's indigo (M462 per-game accent) while title, chips, HUD and over button are the page's cyan `#37d4e6` (shot before/phone-b-ready-daily). | Pick one: set the dewdrop registry accent to the cyan, or move the page to the registry colour. Look call; games.ts is the sprites lane's. | S | src/lib/games.ts or page.tsx |
| 7 | **Moglins read alike.** Orange, cream, grey, brown on dark blue at 26 px; the four AI personalities (chaser / ambush / flank / overseer) are invisible. | More separated hues per Moglin (keep Hemlock's hat), a short collar glint; look call. | S | lib/dewdrop.ts MOGLIN_COLOR, page.tsx |
| 8 | **Death has no feedback.** A catch just snaps everyone home; no flash, no shrink, lives pip just vanishes. | A short caught beat inside the new hold (Dewbear shrink + Moglin collar flash), reduced motion = none. | S | page.tsx |
| 9 | **Small on desktop.** The maze is 390x442 CSS px on 1280x800 (17% of the screen) with a big deck under it. | Desktop budget for the screen (bigger TILE / screenMaxW), as the Atherdash audit's #3. Shared fit.ts: coordinate. | M | page.tsx, lib/arcade/fit.ts |
| 10 | **Copy nits.** Ready line has an em dash ("collars snap — they deflate"); mute reads "snd"/"son"; 0-score Daily runs never post. | @lark pass on the line + mute label; posting 0 is a call (Atherdash has the same gap). | S | page.tsx; @lark |

Built this slice: 1 + 2 + 4 + 5 (daily submit verified end to end, no change needed). Next slice: 3 (levels first), then 6/7/8 as one look pass with Alex.

## Calls owed
- Alex: #3 (levels vs maze variants), #6 accent, #7 Moglin colours.
- @lark: new label combos this slice: "paused", "resume", "Esc · P" (Atherdash's), "best N", "daily board · #N · 1. name score" (Atherdash's), START hint "or press Enter · then a direction to roam" (joins the shared "or press Enter" with Dewdrop's existing hint). #10 em dash in the ready line.
- No canon touched.
