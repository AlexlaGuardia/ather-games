# ARCADE: Ward s1 audit (2026-12-06, sprites-M474)

Played on prod (https://ather.games/ward) in throwaway box-browser contexts at 1280x800 and 390x844 (iPhone UA).
Repro + proof: `npx tsx scripts/m474-ward-check.mts <outdir> [baseUrl]`. Shots: `docs/looks/m474-2026-12-06/before/`
(prod before this slice) and `docs/looks/m474-2026-12-06/` (after). Daily check runs post as `jin-check-desk` / `jin-check-phone`.

## What it is today (5 lines)
1. Missile-command defense: the void falls on six spires, a click / tap on the sky blooms an Ather ring that unmakes what it touches. Ather charges refill over time. Five blight kinds unlock by wave (faller, splitter w3, drifter w4, darter w6, husk w7).
2. Endless + daily #N (seeded). The ready card already had card art, the mode chips and START + Enter. Result card: score, taunt, 4 stats, defend again, share + DailyLeaderboard on daily.
3. **Mouse/tap is live** (prod before: one click spent a charge, 100% -> 92%, desk + phone). It is a mouse-only game; keys only start the run.
4. Daily submit WORKS end to end before this slice (desk 50, phone 50 on board #340 as jin-check-*). 0 page errors at 1280 and 390.
5. Curve (headless sim, `tick` at 60 Hz, 5 seeds): idle player loses a spire ~12 s, falls ~31-37 s at wave 2 (prod: 25-29 s); a perfect-aim bot firing every 0.45 s reaches wave 20-27 (6-9 min). The ramp is sound; the early waves are slow and sparse.

## Ranked improvements (player impact first)

| # | What is weak now | The fix | Size | Files |
|---|---|---|---|---|
| 1 | **No pause.** Esc/P do nothing; tabbing away keeps the void falling on the spires. | Esc / P toggle, window blur / hidden tab pauses, paused card + resume; sim + clicks hold. **BUILT.** | S | page.tsx |
| 2 | **No keyboard after a run.** Enter/Space on "The line breaks" did nothing. | Enter / Space = defend again (350 ms guard; a focused button / the rename field keeps its keys). **BUILT.** | S | page.tsx |
| 3 | **Ready card shows no best and no daily leader** (the shared pattern Dewdrop/Vault got tonight). | `best N` (daily best in daily mode) + `daily board · #N · 1. name score` from the board API. **BUILT.** | S | page.tsx |
| 4 | **Small screen on desktop.** The 480x600 portrait field is 432x540 CSS px at 1280x800 (23% of the window), with dark cabinet sides. | Part of the M473 desktop play area (world lane owns fit.ts / ArcadeCabinet); Ward is portrait, so height is its limit (540 of 800 px). | M | lib/arcade/fit.ts (world) |
| 5 | **No way back to the mode chips after a run.** Once started, the ready card never returns; switching endless <-> daily needs a reload. | A small "modes" link on the over card (back to the ready card), or Esc on the over card. New label -> @lark. | S | page.tsx |
| 6 | **A do-nothing run scores and posts.** Idle (one stray click) = 50 points, 0% accuracy, taunt "New best, though", and it lands on the daily board. | Score only intercepts (no wave-survive points for a wave that hit a spire), or gate posting on downed > 0. Shared call with Vault/Dewdrop's 0-score rule. | S | lib/ward.ts, page.tsx |
| 7 | **HUD "best" lies in daily mode.** The header shows the endless best (0) while the result card says daily best 50 (shot desk-e-over). | HUD best follows the mode (daily best in daily). | S | page.tsx |
| 8 | **Slow, sparse opening.** Wave 1 is a few slow fallers on a near-black field; the first spire falls ~12 s in with no input. Nothing teaches "lead the drifter" etc. before it arrives. | Faster wave 1 cadence + one in-field hint per new kind on first sight (words -> @lark). Look/feel call. | M | lib/ward.ts, page.tsx |
| 9 | **No keyboard aim.** Mouse-only on desktop (fine for the genre), but there is no cursor-keys + Space fallback. | Optional: arrow keys move the reticle, Space blooms. Low impact. | M | page.tsx |
| 10 | **Copy nits.** Mute reads "snd"/"son"; "best chain" shows an em dash when empty; ready line says "tap the sky" on desktop. | @lark pass (desktop: "click the sky"). | S | page.tsx; @lark |

Built this slice: 1 + 2 + 3 (daily submit + mouse verified, no change needed). Next slice: 5 + 7 (S), then 6 as a shared rule, 8 as a look pass; 4 rides M473.

## Calls owed
- Alex: #6 should a no-intercept run post to the daily board; #8 opening pace.
- @lark: reused labels only this slice: "paused", "resume", "Esc · P", "best N", "daily board · #N · 1. name score". No new sentences. #10 copy nits.
- No canon touched.
