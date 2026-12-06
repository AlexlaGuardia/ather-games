# ARCADE: Rekindle s1 audit (2026-12-06, play-M464)

Played on prod (https://ather.games/rekindle) in throwaway box-browser contexts at 1280x800 and 390x844 (iPhone UA). A bot
solved today's Daily Machine (#340, seed 20261206) from the pure sim answer (genTemplate + scramble, minimal clockwise taps
per cell): 35 taps = par, 16 charge left, 3 stars. Repro + proof: `npx tsx scripts/m464-rekindle-check.mts <outdir> [baseUrl]`.
Shots: `docs/looks/m464-2026-12-06/before/` (prod before this slice) and `docs/looks/m464-2026-12-06/` (after).

## What it is today (5 lines)
1. Pipes-style conduit puzzle on a 2D canvas (Atari vector glow): click a tile to turn it 90 deg clockwise; route each source's colour to matching cores, never let two colours meet. Every turn spends one charge; par = restore cost, charge = par + ~45%.
2. Three ways in: a 5-node network map (hand-made levels, lore line per node), a Daily Machine (UTC-seeded 5x5, same for everyone), Endless (random 5x5).
3. Before this slice the page OPENED on the map (shot before/a-open-1280): 5 dots on black, four of them dark, no START. Daily stars lived only in localStorage; nothing reached the server board although the route already listed `rekindle`.
4. Sound: synthesized rotate / connect / rekindle / complete SFX; one mute ("snd"/"son"); no music.
5. Prod readings: 0 page errors at 1280 and 390; the board is 320x320 CSS px on a 1280x800 screen (10% of it).

## Ranked improvements (player impact first)

| # | What is weak now | The fix | Size | Files |
|---|---|---|---|---|
| 1 | **No title screen.** Opens on a sparse map: nothing says what the game is or invites a start (lineup look pass fix 4). | The shared ready screen: card art, title, one line, mode chips (network / daily #N / endless), StartButton + Enter. **BUILT this slice.** | S | page.tsx |
| 2 | **The Daily is not a competition.** A clear stores stars locally only; no score, no board, although the leaderboard route already lists rekindle. | Natural score = charge left on the clear (the HUD's "N left"); the Rekindled overlay mounts DailyLeaderboard, which submits it once. **BUILT.** Gap: a clear on the very last charge scores 0 and is not submitted (the shared `score > 0` gate). | S | page.tsx |
| 3 | **Rotation is clockwise only.** One wrong click on a tile costs 3 more clicks (and 3 charge) to undo; a 5x5 daily is ~35 clicks at par. Most of the run is clicking a tile round, not thinking. | Right-click / shift-click turns counter-clockwise (one charge). Changes the charge maths (par is the clockwise restore cost): re-derive par as the min of cw/ccw taps and retune charge with a sim test. | M | page.tsx, lib/puzzle.ts (+ test) |
| 4 | **The board is small on desktop.** 320x320 px on 1280x800; tiles are 64 px wide with 2.4 px dark wires. | Scale the screen to the cabinet (CELL by viewport, or a bigger `screenMaxW` budget); thicken the wires with the size. | M | page.tsx, lib/arcade/fit.ts (shared: coordinate) |
| 5 | **Unlit conduits barely read.** Dark wires are `#16454f` on `#04040a` (shot before/c-daily-play): the shape of the puzzle is hard to see until it lights. | Brighter dim wire (~`#2a6f7d`) plus a faint tile grid; keep the lit glow as the reward. Look call. | S | page.tsx (DARK, drawCell) |
| 6 | **No keyboard after a clear or a fail.** Enter/Space did nothing on "Rekindled" / "The dark wins"; only a click moved on. | Enter/Space: won -> next endless machine or back to the network; failed -> try again (ignored while typing a board name). **BUILT.** | S | page.tsx |
| 7 | **Charge label wraps.** "16 left · par 35" broke onto two lines in a 80 px box at 1280 (before/c-daily-play). | Let it size to its text (nowrap). **BUILT.** | S | page.tsx |
| 8 | **No difficulty curve past the 5 nodes.** Daily and Endless are always 5x5 with the same generator; the network ends after node 5 (finale) with nothing after. | Endless grows (5x5 -> 6x6 -> 7x7, a second colour from board 3); Daily gets a weekday size; more nodes need levels + lore (lore is Magii's). | M | lib/generate.ts, lib/world.ts, page.tsx |
| 9 | **Lore is unvetted draft.** world.ts says the node lore and the daily/endless reward lines are draft atmosphere pending Magii review; they ship to players today. | Route the five node lines + two reward lines to Magii for a ruling; swap in the signed text with a canon-reading test. | S | lib/world.ts, page.tsx; Magii / @lark |
| 10 | **Labels.** Mute reads "snd"/"son" (cryptic, "son" is the MUTED state); no undo and no "turns used" stat on the clear. | A speaker glyph or "sound on/off"; show turns used vs par on the Rekindled overlay. | S | page.tsx; @lark |

Built this slice: 1 + 2 + 6 + 7. Next slice (feel): 3 + 5, then 4 + 8 (the bigger look/depth pass, Alex).

## Calls owed
- Alex: #3 (ccw rotation changes the difficulty: yes/no), #4/#5 look, whether the daily score should be charge left (built) or stars.
- Magii: #9, the node lore + reward lines are draft and live.
- @lark: #10 labels. This slice added no new sentences: the title line is the map's existing footer line; chips reuse "network" / "daily #N" / "endless"; START + "or press Enter" are the shared StartButton's.
