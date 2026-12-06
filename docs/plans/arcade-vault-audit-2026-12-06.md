# ARCADE: Vault s1 audit (2026-12-06, world-M470)

Played on prod (https://ather.games/vault) in throwaway box-browser contexts at 1280x800 and 390x844 (iPhone UA).
Repro + proof: `npx tsx scripts/m470-vault-check.mts <outdir> [baseUrl]`. Shots: `docs/looks/m470-2026-12-06/before/`
(prod before this slice) and `docs/looks/m470-2026-12-06/` (after). Daily check runs post as `jin-check-desk` / `jin-check-phone`.

## What it is today (5 lines)
1. One-button auto-runner ("the crossing"): a mote of light runs right, Space / VAULT button = variable jump, stomp grey void-spawn from above for an unmaking combo + air-jump, hop thorns, gather motes (fuel + score). 3 hearts.
2. Three modes: story (6 areas x 10 levels, linear unlock, some levels hand-authored from /vault/dev), endless (with the high-road ledge blockout), daily #N (clean endless on the daily seed).
3. The page OPENED on the story trail: six stretches, five of them padlocked, no title, no START (shot before/desk-a-open). Endless/daily ready card had card art + START + best only when > 0.
4. Daily submit WORKS end to end (before-run: desk 124 and phone 124 posted as jin-check-*, came back on the board #340 with our ids). 0 page errors at 1280 and 390.
5. A no-input daily run lives ~4 s and scores 124 (dies at the first tear): the first seconds are a flat, near-black strip with nothing to read.

## Ranked improvements (player impact first)

| # | What is weak now | The fix | Size | Files |
|---|---|---|---|---|
| 1 | **No title screen.** First view is a list of locked stages (lineup look pass item 4); nothing says what the game is or how to start. | Shared title card: card art, VAULT, existing line "carry the light · leap the tears", chips story / endless / daily #N, START + Enter/Space, best + "daily board · #N · 1. name score". Story START -> the trail; endless/daily START launch at once. **BUILT.** | S | page.tsx |
| 2 | **Mouse is dead on the game screen.** The canvas is `pointer-events-none`; on desktop only Space or the deck button vaults, a click on the screen does nothing. | Pointer down/up on the screen = press/release vault (hold = float works). **BUILT.** | S | page.tsx |
| 3 | **No pause.** Esc/P do nothing; tabbing away keeps running into the next tear (before-run: score 26 -> 56 during the "pause"). | Esc / P toggle, window blur / hidden tab pauses, paused card with resume; a held vault is released. **BUILT.** | S | page.tsx |
| 4 | **No keyboard after a run.** Enter/Space on "The grey takes the light" / level cleared did nothing. | Enter/Space: dead -> carry it again (same crossing's ready card); won -> next level / next area / cross without end (350 ms guard, skips inputs/buttons). **BUILT.** | S | page.tsx |
| 5 | **Tiny screen on desktop.** The canvas is ~450x250 CSS px on 1280x800 (about 11% of the screen) above a deck button that is almost as tall. | Desktop budget for the screen (bigger screenMaxW, smaller deck when a keyboard/mouse is present). Shared fit.ts: sprites lane. | M | page.tsx, lib/arcade/fit.ts |
| 6 | **Dark, empty first seconds.** The ground body is near-black and the lip line is thin; the opening stretch has no feature to read, then the first tear arrives. | Brighter living ground in the opening area + one taught hop before the first tear (story a1 already does; endless/daily do not). Look call. | S/M | page.tsx render, lib/vault.ts |
| 7 | **Two ready cards.** Endless/daily still have the in-screen ready card after a restart (long rules paragraph, "or press Space"), while the title is the new front door. | Shorten the in-screen ready card to one line + START once the title owns the rules; @lark on the paragraph. | S | page.tsx; @lark |
| 8 | **Story trail = 60 levels behind a hard linear lock.** A new player can only ever pick level 1-1; endless/daily are the scoring modes but sit second/third. | Default the title chip to endless or daily? Or unlock area starts. Design call for Alex. | S | page.tsx |
| 9 | **Daily: 0-score runs never post; no daily leader on the result card when you are not top.** Works as designed; same gap as Atherdash/Dewdrop. | Call shared across the arcade. | S | DailyLeaderboard (shared) |
| 10 | **Two accents + copy nits.** START/marquee are the registry gold (M462) while title, chips, HUD are the page cyan `#7fe9ff` (shot desk-c-title-daily);  Mute reads "snd"/"son"; level-cleared title + area blurbs carry em dashes ("First Light — cleared", "the light, new — leap the first tears"). | Accent: one colour (look call; games.ts is sprites'). Copy: @lark pass. | S | page.tsx, lib/vault.ts, games.ts; @lark |

Built this slice: 1 + 2 + 3 + 4 (daily submit verified end to end, no change needed). Shipped 30cccde1c, build 8f-eRqI5uq3UUKJxJLz4Q; prod check before 13 FAIL, after ALL PASS (1280 + 390). Next slice: 5 (desktop size, with the sprites lane's fit.ts) and 6/7 as a look pass.

## Calls owed
- Alex: #6 opening look, #10 accent (gold START vs cyan page), #8 which mode the title defaults to (story today), #5 is a shared-fit call.
- @lark: new label combos this slice: "paused", "resume", "Esc · P" (Dewdrop/Atherdash's), "best N", "daily board · #N · 1. name score" (Atherdash's), START hint "or press Enter" (the shared default). The title line "carry the light · leap the tears" is the page's existing subtitle, reused. #7 ready paragraph, #10 em dashes.
- No canon touched.
