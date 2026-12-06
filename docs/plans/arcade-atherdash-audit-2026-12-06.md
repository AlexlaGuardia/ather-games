# ARCADE: Atherdash s1 audit (2026-12-06, world-atherdash-s1)

Played on prod (https://ather.games/atherdash), throwaway browser contexts, box browser: 1280x800 desktop (touch cabinet as
headless Chromium reports it, plus the real mouse cabinet by applying ArcadeCabinet's `(hover:hover) and (pointer:fine)` block)
and 390x844 portrait with an iPhone UA. A bot that knows the seeded Daily course from the pure sim (lib/atherdash.ts) steered by
keyboard, ran Daily to 30, then let the course kill it.
Repro: `npx tsx scripts/arcade-atherdash-audit.mts <outdir> 30` and `npx tsx scripts/arcade-atherdash-desk-shot.mts <outdir>`.
Shots: `docs/looks/arcade-atherdash-2026-12-06/` (a-arcade-catalog, b-ready-desktop, b2-ready-desktop-mouse, c-ready-daily,
d-playing-desktop, d2-playing-desktop-mouse, e-over-daily, f-over-idle-endless, g/h/i phone ready/playing/over).

## Daily score check (the question: empty boards = no players, or a broken path?)
**No players. The path works end to end.** Daily #340 run on prod finished at 30 (wall); the over screen's DailyLeaderboard
POSTed it, showed "your rank #1", `data/leaderboards/atherdash.json` gained the row, and
`GET /api/arcade/leaderboard?game=atherdash` returned `{"day":"2026-12-06","number":340,"count":1,"top":[{"id":"jinaudit1206","name":"jin-audit","score":30,...}]}`.
Every board file on disk holds 0 or 1 row, all from us (jin 06-22, Alex 07-21 ...). Two honest gaps, not breaks: a 0-score
run is never submitted (`score > 0` gate), and a run you abandon mid-way submits nothing.
Note: the `jin-audit` 30 row now sits on today's public board (UTC 2026-12-06); it rolls off at the UTC day change.

## What it is today (5 lines)
1. Pseudo-3D canvas lane-runner (2D canvas, no WebGL): four lanes = Water / Storm / Earth / Mana; each gate opens one lane, the other three are wall; full-width pits every 4th gap need a hop.
2. Endless (random seed) + Daily (UTC-seeded course, same for everyone, share line, leaderboard on the over screen). Best per mode in localStorage.
3. Input: arrows/A-D + Up/W/Space on desktop, Enter starts; a 3-button deck on phones (taps work: Left/Right 84 px, Hop 108 px). No swipe.
4. Sound: synthesized SFX (swap whoosh, pass chime, crash, hop, fall); no music. One mute button.
5. Prod readings: load 1.1 s, 165 KB transferred, 136 DOM nodes, 60 fps with worst frame 24-29 ms (software GL box), 0 page errors across desktop + phone. Phone is NOT caught by the desktop-only gate (that gate is /shimmer only), which is right for an arcade game.

## Ranked improvements (player impact first)

| # | What is weak now | The fix | Size | Files |
|---|---|---|---|---|
| 1 | **No difficulty curve after ~2 minutes.** Speed eases 0.6 -> 0.86 over dist 70 (~100 s) and stops; gates are a fixed 1.0 apart (one every ~1.2 s at top speed), lane weights never change, pits land exactly every 4th gap. The next gate is always visible a full gate ahead, so a 3-lane move is never tight. The bot never felt pressure; a careful human can run until bored, so Daily ranks patience, not skill. The Dying-chase (DESIGN phase 2) was never built. | Second ramp keyed on distance: shrink `GATE_GAP_Z` toward ~0.7, raise far-hop weight, jitter pit cadence, add a gate-right-after-pit beat; or build the Dying wall that gains on each near-late swap. Retune with a sim test that asserts the minimum reaction window per phase. | M | lib/atherdash.ts, lib/atherdash.test.ts |
| 2 | **The Mana door looks like a wall.** Walls are the Dying's purple (`#7a4aa0` edge), pit lips `#b06bff`, and the open Mana portal is `#9b5ad2`/`#d8b3f2`: same hue family. In d2/f the open Mana lane reads as one more wall panel. One of four elements is the hardest gate to read for no design reason. | Make the wall neutral void (near-black fill, dim grey edge, no hue) so every open door is the only coloured thing; give the open door a brighter inner fill and a glow pulse. | S | page.tsx (render: WALL_EDGE / gate draw) |
| 3 | **Desktop is a small phone in the middle.** With a real mouse the canvas is 430x645, 27% of a 1280x800 screen; the top third of that canvas (HORIZON_Y 196 of 600) is empty black sky (b2, d2). | Lower the horizon or fill the sky (score, best, next-element hint, distant Ather glow); a wider desktop field (landscape VW) is the bigger version. | M | lib/atherdash.ts (HORIZON_Y/VW), page.tsx; Alex look |
| 4 | **The Daily is hidden until you die.** The ready card shows no best, no today's leader, no rank; the board appears only on the Daily over screen. Endless never shows best before a run either. The catalog card says nothing about a Daily (and the catalog link has no text, a11y). | Ready card: best for the mode + today's top 3 (DailyLeaderboard already has a read-only mode: omit `score`); catalog card: "Daily #N · leader X". | S | page.tsx, _components/DailyLeaderboard.tsx, arcade/_components/CatalogGrid.tsx |
| 5 | **No keyboard restart, no pause.** Enter/Space on the over screen do nothing (measured); only the DASH AGAIN click restarts. Esc/P mid-run do nothing (measured: the run kept going); a blurred but visible window keeps running into a wall. | `useStartKey` on the over phase (boot + launch), Esc/P pause overlay, auto-pause on `blur`/`visibilitychange`. | S | page.tsx |
| 6 | **Copy for the wrong device.** Desktop ready text says "tap to hop the gaps"; the phone deck shows keyboard hints ("LEFT · ←", "HOP · SPACE", shot h); the ready line carries an em dash ("reaches you — wrong lane"). | Device-aware lines via the same media query the cabinet uses; hide key hints on touch; drop the em dash. | S | page.tsx, _components/ArcadeControls.tsx; @lark |
| 7 | **Phone has buttons only, no swipe.** DESIGN.md asks for swipe L/R; the canvas is `touch-none` with no handler. The deck works (taps landed), but a runner on a phone wants thumb swipes. | Swipe left/right on the canvas = lane, swipe up or tap = hop; keep the deck. Confirm feel on a real phone (synthetic taps cannot judge it). | S | page.tsx |
| 8 | **A crash teaches nothing and hits feel the same.** Death is a shake + "the wall takes you"; it never shows which door was open. Every gate is +1; no streak, no near-miss, no score pop. | On crash hold 0.4 s with the open door flashing; a clean-streak multiplier (x2 at 10, x3 at 25) shown by the score; brief "+1" pop at the door. | S-M | page.tsx, lib/atherdash.ts |
| 9 | **Labels.** The over line says "gates threaded" but pits count too; the mute toggle reads "snd" / "son" (cryptic, and "son" is the MUTED state); no music bed while Mana'nana has one. | "cleared"; a speaker glyph or "sound on/off"; a music loop under the one mute (ask Luna for a track). | S | page.tsx, lib/sfx.ts; @lark, Luna |
| 10 | **Daily replays are free and names are anonymous.** DASH AGAIN keeps Daily mode and the server keeps your best (by design); every new browser is "wanderer" until it renames after a run; signed-out ids are client-claimed. Fine at 0 players, worth a call before promoting the board. | Decide: unlimited retries (current) vs first-run-counts; prompt a name on the first Daily over screen. | S | _components/DailyLeaderboard.tsx; Alex call |
| 11 | **Stale docs/comments.** DESIGN.md still reads as the pre-gate slice spec; the atherdash.ts header says "NOT yet: speed ramp, sfx" though both shipped. Next agent will plan off wrong facts. | Rewrite DESIGN.md "what ships" + fix the header comment. | S | DESIGN.md, lib/atherdash.ts |
| 12 | **Perf: nothing to fix.** 60 fps, worst 24-29 ms, 136 nodes, 165 KB. Heaviest cost is per-frame `shadowBlur` on 56 dashes; only matters on weak phones. | Leave; if a phone reading shows drops, cache the dash glow to an offscreen canvas. | S | page.tsx |

Suggested first build (one slice, all feel): 1 + 2 + 5 + 8, then 3 + 4 as the look slice (Alex).

## Calls owed
- Alex: #1 run-length feel (how hard should minute 3 be), #3 desktop look, #10 retry rule.
- @lark: #6 ready/deck lines, #9 labels (plain UI labels today, none canon).
- Luna: #9 an Atherdash music loop.
- Magii: none. No canon was invented; the four lanes are the canon elements already named in the game.
