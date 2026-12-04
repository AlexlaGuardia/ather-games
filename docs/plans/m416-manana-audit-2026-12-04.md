# M416 s1: Mana'nana audit (2026-12-04, sprites-M416audit)

Played on prod (https://ather.games/manana) at 1280x800 desktop, throwaway browser context, box browser:
arcade catalog -> home -> Story trail -> Endless, two full runs to OUT OF MOVES, Play again in between.
Repro: `npx tsx scripts/m416-manana-audit.mts <outdir>` (a greedy bot that drags the longest-match swap).
Shots: `docs/looks/m416-audit-2026-12-04/` (a-home, b-story-trail, c-board-start, d-surge-forged, e-out-of-moves).

## What it is today (5 lines)
1. An 8x8 match-3 with six rune orbs (Storm, Water, Mana, Earth, Love, Ather), drag or click-click to swap; DOM/CSS, no WebGL.
2. Match 4 forges a Surge (line), 5 a Prism (colour wipe), an L a Burst (3x3), 7 or a T a Star (cross); swapping two specials combos. Cascades ramp an "Ather Heat" multiplier; cloud-puffs block and spread if ignored; collars lock orbs.
3. Three modes from a plain home screen: Story (14 levels on a canon-zone trail, collect/puffs/bloom/free/score goals), Endless (20 moves, +4 per score milestone), Daily (seeded board + leaderboard + share).
4. Sound is synthesized SFX + an mp3 music bed + a cozy commentator VO bank; one mute governs all. An "Ather Surge" (fill by clearing 48 orbs) forges 3 specials for free.
5. Prod readings: load 1.6 s, 0 page errors over two runs, 457-499 DOM nodes, ~54-60 fps headless (software GL box), worst frame 83-88 ms on deep cascades. Bot runs: 35 moves -> 3,485 and 25 moves -> 1,990 (about a minute each).

## Ranked improvements (feel and fun first, then look, then polish/perf)

| # | What is weak now | The fix | Size | Needs |
|---|---|---|---|---|
| 1 | **No hint.** Nothing happens if you stare at the board; on a busy 8x8 a new player stalls with no nudge (there is no hint code at all). | After ~5 s idle, gently wobble one valid swap (the solver already exists: `anyMove`). Off in Daily if we want it pure. | S | none |
| 2 | **Endless ends fast and the +moves loop barely shows.** 20 start moves, milestone targets 1,200 / 3,050 / 5,600 (quadratic): the bot's 3,485 run sat at 17% of the bar at the end (shot e). Runs last ~1 min; the home card says "no limit". | Retune `START_MOVES` / `milestoneTarget` (e.g. 25 moves, a gentler curve) so a decent run earns 3-5 refills; put the target number on the bar ("+4 moves at 3,050"); add a "+4 MOVES" callout on the board, not just a corner pill. | S | Alex (feel of a run length); @lark for the home card line |
| 3 | **Ather Surge is hidden.** A 32 px emoji button top-right with a tooltip; it fills silently and only pulses when ready (shot e shows it full at game over, never spent). Most players will never press it. | Move the charge next to the board as a labelled meter; first fill fires a one-time callout ("ATHER SURGE READY") and the board edge glows; Space fires it on desktop. | S-M | @lark (label) |
| 4 | **Two "ather" meters.** The milestone bar is labelled "ather meter" while the Surge is a different ather charge, plus "Ather Heat". Three ather things, two bars, one word. | Rename the milestone bar to what it does (moves), keep "Ather" for the Surge only. | S | @lark (labels) |
| 5 | **Desktop layout is a phone column.** At 1280x800 the board is 497 px in a 560 px column; ~60% of the screen is empty backdrop (shots c, d, e). HUD tiles are small. | A desktop layout: board up to ~640 px, a left panel (score, best, moves, goal) and a right panel (Surge meter, specials legend replacing the 10 px footer line). | M | Alex look |
| 6 | **Specials don't read as specials.** A Surge is a white bar sticker on the orb, a Prism a white dot on a rainbow, Burst a white diamond (shot d). They look like UI badges, not charged mana. | Give each special a living mark: a glowing animated stripe for Surge, a slow-spinning prism ring, a pulsing core for Star; keep the rune underneath so colour reads. | M | Alex look |
| 7 | **Hits land soft.** Score only ticks in the top tile; there is no score popup where the match happened, no shake on a Star/Prism, cascades only change a small "ATHER HEAT x1.5" pill. | Floating "+120" at the match centre (bigger with heat), a 4 px board shake on Star/Burst, the heat pill grows per link. | S | none |
| 8 | **Desktop input is bare.** No hover state on orbs, no keyboard (no Esc/R/M/Space), no pause. Mouse drag works; click-click works. | Hover lift on orbs, Esc = pause menu (resume / restart / home), R restart, M mute, Space Surge. | S | none |
| 9 | **Home screen is plain and has a stray button.** Text on a gradient, no orbs or art (shot a); the home mute button sits under the site MENU (a double outline top right); SiteNav already carries sound. | Drop the home mute, add an idle orb cluster or the card art behind the title, show best/daily on the cards (already there). | S | Alex look |
| 10 | **Story trail is a phone strip.** At 1280 the trail is a narrow column with half the levels below the fold, lock emoji, small nodes, and the footer says "tap your glowing pitstop" (shot b). | Wider desktop trail (zones left/right of the path, 1.3x nodes), auto-scroll to the current pitstop, desktop copy ("click"). | S-M | @lark (copy) |
| 11 | **End screen is thin.** OUT OF MOVES + score + best and two buttons (shot e); nothing about the run. | Add 3 run stats (biggest cascade, specials forged, puffs cleared) and a "N from your best" nudge; Daily keeps its leaderboard. | S | @lark (labels) |
| 12 | **Polish/bugs + perf.** (a) The quest "LEVEL CLEARED" overlay branch is dead (`setWon(true)` is never called; wins go via the banner + trail). (b) In Story the BEST tile shows the Endless best. (c) UI icons are OS emoji (lightning, speakers, padlocks) and render differently per platform. (d) Worst frames 83-88 ms on deep cascades (64 WAAPI falls + motes); fps otherwise 57-60. | Remove the dead branch; show the level's best (or hide BEST) in Story; swap emoji for small SVGs in the rune style; cap motes after cascade link 2. | S | none |

Suggested first build (if Alex wants a bundle): 1 + 2 + 3 + 4 + 7 (all feel, all S, one slice), then 5 + 6 as the look slice.

## Becoming an Ather cabinet (ideas only, nothing built)
- **A. The cabinet is a placeable piece.** A Mana'nana cabinet that sits in the garden/Room like other furniture; pressing E at it opens the game (the same /manana page, returning to where the keeper stood). **Win it** by clearing Story to the last pitstop; **buy it** at an existing shop door for existing currency. The Room's arcade arch stays the free way in, so the cabinet is the owned, in-world version. Needs Alex (price, which shop, win rule) and Magii (who sells or gives arcade cabinets in Ather); @lark for the item text.
- **B. The cabinet remembers.** An owned cabinet shows a small marquee in-world with the keeper's best and today's Daily rank, and Story clears pay a cosmetic reward (a trophy piece, a palette) rather than power, per the power-is-choice rule. Needs Alex.

## Calls owed
- Alex: pick items (and the run-length feel for #2; looks for #5, #6, #9).
- @lark: labels for #2, #3, #4, #10, #11 (all plain UI labels today, none canon).
- Magii: only for cabinet idea A (who sells/gives cabinets). No canon was invented here.
