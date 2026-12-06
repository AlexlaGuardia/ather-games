# ARCADE: Squall s1 audit (2026-12-06, play-M466)

Played on prod (https://ather.games/squall) in throwaway box-browser contexts at 1280x800 and 390x844 (iPhone UA).
Repro + proof: `npx tsx scripts/m466-squall-check.mts <outdir> [baseUrl]`. Shots: `docs/looks/m466-2026-12-06/before/`
(prod before this slice) and `docs/looks/m466-2026-12-06/` (after). Difficulty numbers from the pure sim (lib/squall.ts),
headless, 40 seeds x 3 bots, 60 Hz.

## What it is today (5 lines)
1. Pure-evasion bullet-hell on a portrait 420x620 canvas: a tiny hitbox mote, telegraphed void patterns (rain / sweep / aim fan / burst ring / spiral emitter), score = survival x10 + grazes x5.
2. Title screen already matches the shared pattern (card art, title, blurb, endless / daily #N chips, shared StartButton + Enter). Daily = UTC seed, DailyLeaderboard on the Unmade overlay.
3. Daily submit works end to end on prod before this slice (POST squall score = overlay score, board row shows; check D1-D5 PASS).
4. Steering: WASD/arrows and the cabinet stick only. The canvas is `pointer-events-none` and nothing set the mouse pointer, so the mouse-follow code in `applyHeading` was dead; the title hint says "then steer".
5. Prod readings: 0 page errors at 1280 and 390; arena 392x578 css px at 1280x800 (about 22% of the width).

## Difficulty curve (sim, before any change)
- Ramp: `diffAt` eased 0 -> 1 over 115 s; wave gap 1.95 s -> 0.75 s. diff 0.07 @15 s, 0.15 @30 s, 0.38 @60 s, 0.69 @90 s, 1.0 @115 s, then FLAT.
- Survival (median / p10 / p90 s): idle 6.8 / 3.0 / 12.6 · naive repel bot 8.6 / 4.7 / 14.5 · look-ahead bot 14.5 / 6.9 / 35.8. Median idle score 83.
- Live bullets (immortal run, every 30 s): 0 33 26 33 25 54 52 37: the field barely gets busier after 2:30.
- Read: the open is NOT gentle for a still player: the first rain (t=1.1 s) has one gap, so an idle mote dies at the first comb about half the time. Past 115 s nothing new arrives: no new pattern, no speed, no density step.

## Ranked improvements (player impact first)

| # | What is weak now | The fix | Size | Files |
|---|---|---|---|---|
| 1 | **The mouse does nothing.** Canvas is pointer-events-none and no handler fed `pointer`; desktop players reaching for the mouse got a mote that would not move (before/b-mouse-*: mote stayed at x=639). | Pointer move/down on the arena feeds the existing mouse-follow heading (mouse only). Legend reads "W A S D / mouse". **BUILT.** | S | page.tsx |
| 2 | **No pause.** Esc/P did nothing; alt-tab or a lost focus kept the storm running into a death (before C1/C2/C4 FAIL: score 35 -> 58 during "pause"). | Esc / P toggles, window blur / hidden tab pauses; overlay with resume + "Esc · P" (the Ather Dash pattern); the bed rests while paused. **BUILT.** | S | page.tsx |
| 3 | **No keyboard restart.** Enter/Space did nothing on Unmade (before D4 FAIL). | Enter/Space on Unmade -> back to the title (held/early key and typing a board name ignored); Enter again starts. **BUILT.** | S | page.tsx |
| 4 | **The HUD reads "SURVIVE 102" but 102 is points, not seconds** (time x10 + grazes x5). A player reads it as 102 s. | Show seconds under "survive" and the score on its own (or label it "score"). Label change -> @lark. | S | page.tsx |
| 5 | **The curve flattens at 115 s.** After the ramp nothing new arrives (sim: live bullets ~25-55 from 1:00 to 4:00), so a good run ends in sameness, not in a crescendo. | A late tier: pattern combos (rain + aim), speed creep past diff 1, a short calm "eye of the storm" beat every ~60 s; sim-test the new curve. | M | lib/squall.ts (+ test) |
| 6 | **The first wave can kill a still player.** Rain at 1.1 s with one gap: an idle start dies in ~7 s median, half at the first comb. | First wave = a sweep or a gap centred near the mote; first rain after 5 s. Keep daily seeds deterministic. | S | lib/squall.ts (+ test) |
| 7 | **The arena is small on desktop.** 392x578 css px in a 1280x800 window; bullets are 12 px. | Larger screen budget for portrait games on desktop (shared fit.ts / cabinet: coordinate with sprites, M462). | M | lib/arcade/fit.ts, ArcadeCabinet (sprites lane) |
| 8 | **Cabinet chrome clips at 1280x800.** The marquee is cut at the top and the deck's key legend sits below the fold (a-title-1280). | Cabinet height budget (M462, sprites lane): report, do not touch from here. | M | ArcadeCabinet (sprites lane) |
| 9 | **Two accents on one screen.** Title, chips, Unmade button are cyan (#37d4e6); START is the cabinet's registry purple. | Pick one: page ACCENT from the registry accent, or the registry entry to cyan. Look call (Alex). | S | page.tsx or games.ts (sprites lane) |
| 10 | **Labels.** Mute reads "snd" / "son" ("son" = muted); "the same storm for everyone today" and the Unmade line are unreviewed lines. | Speaker glyph or "sound on/off"; route the lines to @lark. | S | page.tsx; @lark |

Built this slice: 1 + 2 + 3 (the daily submit, the 4th basic named in the brief, already worked: D1-D5 PASS before).
Next slice: 4 + 6 (S, sim-tested), then 5 (the late curve, M). 7-9 belong to the cabinet / registry (sprites lane, M462).

## Calls owed
- Alex: #9 one accent (cyan or the registry purple); #5 whether the late game should crescendo or stay a flat endurance test.
- @lark: #4 HUD label (seconds vs score), #10 mute label. This slice's new visible words are plain UI labels reused from Ather Dash: "paused", "resume", "Esc · P"; legend "W A S D / mouse" / "Esc / P" -> "weave" / "pause".
- Sprites lane: #7 / #8 / #9 (cabinet budget + accent) live in their files.
