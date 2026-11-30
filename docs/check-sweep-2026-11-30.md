# Prod check sweep, desktop only (M305), 2026-11-30

Lane world, agents world-check-sweep (started it) and world-check-sweep2 (finished it). Target: https://ather.games at 1280x800.
Non-owner and owner checks ran on the EliteDesk (`tools/edesk-check.sh`, owner.env there). Checks that read the box's `.env`
(ATHER_SESSION_SECRET) or box-only data files ran on the box browser, one at a time.

## (1) The conversion
- **3bafbcfb**: 287 scripts. Defaults go from 390x844 to 1280x800. `--phone`/`--mobile` legs are switched off (`const phone = false /* M305 */`;
  the dead branches are still there, a later tidy can delete them). Touch taps become mouse clicks, the iPhone UA becomes a desktop UA,
  isMobile/hasTouch are dropped. Every file passes an esbuild parse. No desktop assert was changed.
- **c2ff0dfb, 4ca69f0e**: the conversion dropped `deviceScaleFactor 0.4` from the TWO-PAGE multiplayer checks (m156 x3, m257, m258, m259, m275)
  and m295. With two swiftshader pages at full 1280 res, followers lag and the champion never shows. The low DPR is back: the layout
  is desktop, the pixel count is about the old one.
- Left at 390 on purpose: m305-desktop-only-check (it tests the phone card) and one-off records/measures (beta-audit*, m124-frame-perf,
  m130-stills, m149-lens-cost, m251-newborn-walk, m257-mp-heap-measure, m299s4-moglin-lod-shots, load-screen-proof). The look scripts
  friends/moglins-glade-look, m165-glade-look and gun-kit-shots keep an optional `--phone`; desktop is the default.
- Known leftovers, not run here: hard `[data-touch=...]!` reads in m148-backbone, m151-hold, gem-check, m150-bench-sliders,
  m245-damage (they crash at desktop, like m291 did). There are also `(195, y)` start-card clicks in ~50 checks; those are harmless,
  and `dismissStartCard` is the shared helper.

## (2) Results (80 checks: every M25x-M30x check + 14 older ones that had phone legs)
Kinds: PASS · PASS (flaky) = failed once on a loaded EliteDesk (load 30-50 from peer checks), PASS on re-run · STALE = the game moved on,
the CHECK was fixed (sha) · REAL? = fails twice on the same assert, game code NOT touched · load = frame-starved, no verdict ·
peer active = another lane is editing that subject right now.

| check | result | what changed |
|---|---|---|
| m251-cutscene-check | STALE fixed; re-run FAIL (load?) | afddd3a3: 'no stuck pointer lock' now read while Greg's talk is up (on desktop, closing a panel relocks the camera by design, menu-lock.ts). The re-run never started the cutscene after wilds.1, a different failure. Rerun on a quiet EliteDesk |
| m251-director-check | STALE partly fixed; FAIL | 8c57f140: Greg's Spirits? branch now ends on b1.spirits.6 (M282 d43aa1eb retired .3-.5), so beat 2 passes. Still failing: the grimoire arrow beat moved to the garden opening in M282 (Part B's order changed), and Esc right as the map ends closes Greg's talk. Needs its owner (play / M251) to re-script parts 3-6 |
| m252-crumble-check | PASS |  |
| m253-face-keeper-check | FAIL x2 (load) | facing asserts read at 1-2 frames per 500 ms of game time (EliteDesk load 45-50 from peer checks). No verdict |
| m254-evolve-anim-check | FAIL x2 (load) | 2-4 drawn frames in the evolve window, Wilds trip timed out (EliteDesk load). No verdict |
| m255-evolve-persist-check | PASS |  |
| m258-guest-down-check | STALE (load), PASS | triage 11-30 03:13 UTC: PASS on a quiet EliteDesk (champion rose slowly, then a host blow took N to 0, fold home in 0.7 s, back 100/100). The sweep fail was the starved champion never leaving rise. Loop diag line added ca461a7c |
| m259-roam-check | PASS |  |
| m259-shared-spirits-check | STALE fixed, PASS | c2ff0dfb: DPR 0.4 put back at 1280x800 (two swiftshader pages at full res starved the follow). Re-run PASS |
| m260-basin-fill-check | PASS (box) | reads box-only data/builder/dash/draft.json: ENOENT on the EliteDesk; box browser run PASS |
| m260-swim-pool-check | PASS (box) | box-only data file, as m260-basin; box run PASS |
| m261-fruit-check | STALE fixed, PASS | b1f3322b + 4602f610: shore Moonberry (fm:..:s<k>) grows by water in EVERY zone but the Scald/caverns (M261 shoreSpots), the zone assert only knew woodland; the pick flag was always true (now the real crosshair result) + a pick diag. `--leg a --shore` PASS: fm:w-6_-4:0,4:s0 in meadows picked, bag 0 -> 2 (try 0 missed while the far tile streamed, try 1 picked) |
| m261-hearth-desk-check | PASS |  |
| m262-cluster-merge-check | PASS so far (box, timeout) | reads .env (box only). Box run: 51 ok / 0 fail when my 600 s cap hit; the check is longer than 600 s. Not a full PASS |
| m263-exit-check | STALE fixed, PASS (box) | b1f3322b: the change went in BEFORE the slow Options open + 1280 screenshot, so the 30 s cloud timer pushed it first. It now goes in with Options open, right before the click. Box run ALL PASS (rev 4 -> 4, server rev 5 has the mark) |
| m265-baked-check | PASS (flaky) | live charred-rifle hold read GUN_DEFAULTS once (S 0.55); --only live re-run PASS |
| m266-twins-baked-check | PASS |  |
| m271-face-sit-check | PASS |  |
| m272-dawnwood-check | PASS |  |
| m272-decor-trees-check | PASS |  |
| m272-garden-clear-check | PASS |  |
| m272-gems-check | PASS |  |
| m272-green-creative-check | PASS |  |
| m272-shimmeroak-check | STALE fixed, PASS | a0a82ddb: cb6481db moved the tree near ring from 55 to 80 m (the comment was updated, the bound stayed 450). The bound now scales with the ring area: 450 x (92/67)^2 = 850, still far under the ~2000 of models everywhere. Re-run PASS |
| m272-starwillow-check | PASS |  |
| m272-tensacia-check | PASS |  |
| m273-fav-green-check | PASS |  |
| m273s3-idlers-check | PASS |  |
| m273s4-swimmer-check | PASS (flaky) | 5 frames in 7 s on a loaded EliteDesk; re-run PASS |
| m274-drifthorn-check | PASS |  |
| m275-glade-chord-check | PASS |  |
| m276-rooms-account-check | STALE fixed; re-run TIMEOUT | 61032ab1: the ghost-aim grid covered the 390 phone screen (x <= 350); it now spans the 1280x800 canvas. Re-run hit the 900 s cap (the grid is ~6x the moves on a loaded box). Needs a coarser grid or a re-run |
| m277-manamal-save-check | PASS |  |
| m277-manamal-size-check | PASS |  |
| m280-stillwyrm-check | PASS |  |
| m281s2-check | PASS |  |
| m281-seep-drops-check | FAIL (1 run) | bag deltas NEGATIVE (shards -2/-4, crystal -1) after a seep roll: a save or cloud merge took items mid-check? Not re-run |
| m282-glade-check | STALE fixed, PASS | 81c60a59: the desktop hotbar is top-left, so the first-time arrow hangs UNDER its slot and points up. The assert expected the phone's bottom bar. Re-run PASS |
| m282-seeds-check | FAIL x2 (different asserts) | run 1: the camera's Dewbear turn (world-space, not viewport). Run 2: the HUD line 'Spirit Bed · in your bag'. Unresolved |
| m283-perf-gauge-check | PASS |  |
| m286-blob-check | FAIL (1 run) | garden: no disc under a Mana'mal (keeper 1, spirit 3, moglin 2). M273 makes Mana'mals 'skill helpers on cue, not tag-alongs', so this may be STALE. Re-run not finished |
| m286s2-ao-check | PASS |  |
| m286s4-shadow-check | FAIL (peer active) | sun shadow body meshes 0 + glade map re-render 0/s. assets-M286 is working on this right now; left to them |
| m287-drops-check | FAIL (1 run) | 80-88 s 'it blinks' timeline ended early (-1 samples): timing under load? Not re-run |
| m288-wisps-check | PASS |  |
| m290-fx-pool-check | FAIL (load) | stress fired 40 bursts / heap +21 MB on a loaded box. No verdict |
| m291-hit-feel-check | STALE fixed | db664d99: the check fired with the phone's [data-touch=fire] button (null on desktop: crash). It now fires with the mouse. Not re-run |
| m292-move-bench-check | FAIL (1 run) | the same scrubbed moment = the same particles (0/0/0): no particles on the bench. Not re-run |
| m294-shimmer-tool-check | FAIL (owner data) | test slot base:bat (Noctyx) has no saved shimmer: data drift, then the rest cascades |
| m295-keeper-clips-check | STALE fixed | 4ca69f0e: legs 0.000 m in B's window: two windows at full res starved. DPR 0.6 at 1280x800 (= the old 390 pixel count). Not re-run |
| m296-anim-editor-check | STALE fixed | db664d99: the scissor assert required the 390 STACKED layout; it now reads side by side at 1280. Not re-run |
| m296s4-custom-clip-check | PASS |  |
| m296-saved-clip-check | STALE fixed, PASS (box) | ca461a7c: the default verify needs the TEMP test keys IN THE BUILD; c37d76fa removed them after the 11-29 prod PASS, so 0.000 rad was the missing precondition, not the game. Without the keys it now runs --gone and says so (box PASS). Re-proving the play path = --save, build, verify, --remove, build. Alex's keeper clips go through keeper-clips.ts, not this path |
| m298-audio-engine-check | PASS |  |
| m298s3-music-check | NOT RUN | concurrent git pulls on the EliteDesk ('Cannot fast-forward to multiple branches'). PASS 11-30 01:2x by world-M298s3 |
| m298-sounds-inventory-check | STALE fixed | db53cc28: every assert PASSED, then the screenshot path was a box-only scratchpad (ENOENT). Now TMPDIR |
| m300-creator-check | PASS |  |
| m301s2-pieces-check | FAIL (peer active) | owner keeper's sculpted torso: sprites M302 bake-down is live-editing those sculpts |
| m301s3-shoes-check | PASS |  |
| m301s4-blob-check | PASS |  |
| m301-sculpt-check | PASS |  |
| m302-bake-check | FAIL (peer active) | 'Alex's dense sculpts unchanged (API)': the sculpts changed during the run. sprites M302 is working on them |
| m303-moglin-bench-check | PASS |  |
| m303-moglin-game-check | PASS |  |
| m304-assets-ledger-check | PASS |  |
| m305-desktop-only-check | PASS |  |
| m228b-market-check | PASS (box) | needs ATHER_SESSION_SECRET (.env, box only); box run PASS |
| m233-clash-check | PASS (box) | needs ATHER_SESSION_SECRET from .env (box only); box run PASS |
| m247-race-check | NOT RUN (box only) | needs ATHER_SESSION_SECRET (.env); no box slot left in the time box |
| m229-npc-face-check | FAIL | 'Fennel eases back to rest (body 4 head 0)' + attendant: not looked into |
| born-moonwell-check | PASS |  |
| glade-fennel-check | PASS |  |
| keeper-edit-check | NOT RUN | time box (edesk load ~30-50 from peer checks) |
| col-check | PASS |  |
| gem-check | NOT RUN | time box (edesk load ~30-50 from peer checks) |
| m154-friend-keeper-check | NOT RUN | time box (edesk load ~30-50 from peer checks) |
| m166-greg-blue-check | STALE | the out dir is argv[2] (my --url went there); re-run with a dir: window.__ather.calls is not a function (that probe is gone). Not fixed |
| m167-tools-check | NOT RUN | time box (edesk load ~30-50 from peer checks) |
| glade-rooms-check | STALE fixed, PASS | b1f3322b: the live Glade now holds Alex's four rooms, so "4 rooms" after placing four was 8; the assert reads four MORE than the draft held (rooms 4 -> 8), positions as before. EliteDesk PASS |
| m152s2-twins-check | PASS |  |

## REAL? list (TRIAGED 11-30 ~03:25 UTC by world-regress-triage: all five were STALE checks, fixed + PASS on prod, no game bug; rows above) (game code NOT touched; repro = `COORD_WIN=<lane> tools/edesk-check.sh scripts/<check>.mts`)
1. **m261-fruit-check**: the first moonberry found is an `fm:<tile>:<i,j>:s0` spot in MEADOWS, and E does not pick it (bag 0 -> 0). Same on both runs (w1_-3, then w-6_-4).
   Sunfruit and Stonemelon pass. Either the s0 moonberry spots spawn outside the M261 zones (thicket/trails), or they cannot be picked.
2. **glade-rooms-check**: '4. all four placed' fails on both runs.
3. **m263-exit-check** (box: needs `.env`): A5 'no timed push between the change and the click' fails on 2/2 runs. The save still lands with Exit.
4. **m296-saved-clip-check**: a saved anim-editor clip does not play in game (Vulnyx, Drifthorn, companion: b_tail1 0.000 rad, saved 0.4). One run.
5. **m258-guest-down-check**: with DPR fixed, part 1 passes. Part 2: a host blow never takes N to 0 (lowest hp 3), so no down / fold. One run after the fix.
Also open: m251-director (M282 changed Part B's order: grimoire beat + Esc after the map), m166 (`__ather.calls` probe gone), m229 (Fennel rest), m281 (negative bag deltas).

## (3) Leftovers (11-30 ~03:3x-04:4x UTC, world agent world-check-leftovers; check code only, no game code)
| check | result | what changed |
|---|---|---|
| m148-backbone-check | STALE fixed, ALL PASS (edesk, incl. owner tuner) | fd8e08db phone leg opt-in (touch FIRE); dac385e7 the rhythm asserts read the LIVE Backbone row (m265Bake + withRhythm: 4-round burst, 0.07 / 0.6, cycle 0.81 s); they hard-wired M148's 3-round 0.09 / 0.45. First desktop run: 8 FAIL, every one the old numbers |
| m151-hold-check | STALE fixed; re-run still going at the wrap | fd8e08db desktop only by default; 5f050152 every gun as the game fires it (M265 bake: repeater 0.35, lance 1.5, twins 0.54, Roar 8 pellets). First run's 8 FAIL measured exactly the baked numbers |
| m245-damage-check | STALE fixed, ALL PASS (edesk) | fd8e08db `--view desk` default; first run 9 FAIL = the retired M245 constants (Lance 108/216, Backbone 24): 396bcbb5 reads the baked rows (Lance 98.1/209.9) + a desk pull holds through the charred-rifle's charge |
| m150-bench-sliders-check | ported; live + twins legs PASS, bench leg TIMEOUT (load) | fd8e08db live leg fires with the mouse under pointer lock: live lance headshot kill / body 98.1, charred-rifle body 68.5 all ok, 0 errors. The bench leg hit a 240 s wait on the loaded EliteDesk (load ~20): re-run on a quiet one |
| gem-check | ported, NOT verified (run still going at the wrap) | fd8e08db step 9 = desktop 1280x800: held left button shows the bubble, overlaps no [data-hud] |
| m166-greg-blue-check | FIXED, PASS (edesk) | f948d19e: out dir defaults when argv[2] is a flag; the draw-call log reads the M283 gauge, else __ather.calls?, else n/a (never an assert). Glade calls 95 / 188 / 138 front / side / back |
| prospect-check | STALE fixed, PASS (edesk) | dac385e7 + 76c20f23: no raw nodes left (M185 gems are the nodes, M281 s2 retired pure/ather); prospects a LOW gem (Dinloid/Aqual, worn spike one rung low = slow), tries up to 6 candidates through wildsAt until the page's crosshair finds one (the check's parse lacks the page's clearings/edits). PASS: w-7_-3:c0 water -> blankstone 1 + water_crystal 1 + dewl 2, node mined |
| m251-director-check --part 1 | STALE fixed, PASS (edesk, 166 s) | 04f56876: Part 1 no longer waits for the grimoire arrow (M282 s2 moved it to script beat 23.2, after the fold). The late-Esc assert now measures the gap overlay-gone -> press: a close inside 700 ms = FAIL, later = load no-verdict + reopen (the guard is 1 s from the runner's end, cutscene.ts; unit-tested). This run the talk stayed open |
| Wilds tp (11 scripts) | SWITCHED to wildsAt | f948d19e: m285s2-grass-wilds, m293s4-wilds-views, m293-ponds-views, m293s3-props-shot, m289-water-shots, ather-paths-shot (Wilds shots only), m272-shimmeroak/dawnwood/starwillow, m272-treenear-reading, m285-blade-grass. m286s4-shadow-check had no far tp (loads at waymark=greg), unchanged. 76c20f23: the helper named the anchor tile w0_0; the index calls it first-wilds (travel refused at Greg's waymark / Springs) |
| m285s2-grass-wilds (owner, d3d12 1280) | 19 pass / 3 FAIL = budget reading | readings on M285's row (cbf64184). The 3 FAILs are the 400k Wilds tris budget with grass at Greg 428k / Springs 461k / dawnwood 411k: a real perf reading, not a check bug. Mask audits (pond, water, road, Scald) 0 wrong blades; Scald 0 blades |
| other wildsAt switches | NOT RUN | time box: m293s4, m293-ponds, m293s3, m289, ather-paths, m272 x3, treenear, m285-blade-grass need an edesk run each |


## (4) wildsAt runs + the stopped ones (11-30 ~04:05-05:10 UTC, world agent world-wilds-checks-run; check code only, no game code, no build)
All on the EliteDesk at 1280 against https://ather.games (owner checks via its owner.env), one at a time, load 2-11 (waited for the two orphaned runs below to finish first). REAL: none.
| check | result | what changed / reading |
|---|---|---|
| m151-hold-check | PASS (lance leg re-run quiet) | the orphaned 03:53 run (load ~20) finished: every gun PASS but desktop lance 5 of 6 rounds in the 90 s hold, cadence exact (1.500, off 0.000) = the game clock starved. `--only desktop --gun lance` at load 8: ALL PASS (6 rounds, 1.509, off 0.043) |
| gem-check | STALE fixed x2, PASS 28/28 | 90b3f326: step 9 pointer lock was refused ("Click to play" card stayed up) because the page sat behind the earlier context: `bringToFront()`. c885fb90: step 7 keeper had no tutorial save, so since M146 / M251 s2 she is IN First Steps where `errandStage` is 'none' by design (diag: stage none, errand null): seed the tutorial over (live:false). Re-run: hint in 8 s (greg:0:stall), on the line, not repeated; step 9 bubble overlaps no HUD |
| m150-bench-sliders-check --only bench | PASS (ALL PASS, 114 ok) | bench + twins legs, load 9; the 240 s timeout was load |
| m293s4-wilds-views (owner) | PASS 3/0 | worst 1280 view: vantage 203 calls / 511k tris @270 (springs @180 151c/512k) |
| m293-ponds-views (owner) | PASS 3/0 | worst pondS 132 calls / 340k |
| m293s3-props-shot | PASS 4/0 | stall 163 calls/frame, door-lamp 109 |
| m289-water-shots --only wilds --vw 1280 (owner) | PASS 32/0 | w1_-3 pond water above ground at every hour |
| ather-paths-shot --size 1280x800 | PASS | 4 shots, legacy roads, 0 errors |
| m272-shimmeroak-check (owner) | ALL PASS (6) | only near shimmeroaks are models (488 < 848) |
| m272-dawnwood-check (owner) | ALL PASS (8) | |
| m272-starwillow-check (owner) | ALL PASS (8) | |
| m272-treenear-reading (owner) | ALL PASS (3) | (10,210): default 529 models / 94 calls / 628k tris; treenear=55 241 / 99 / 539k (over the 400k Wilds budget: a perf reading, on M285/M272 owners) |
| m285-blade-grass (owner) | STALE, RETIRED behind --s1 (ce306253) | run: 6 pass / 2 FAIL, blades 0 at the patch at fps 3.1 swiftshader. M285 s2 (b85d3eba) made blades Wilds-wide with an auto step-down (< 30 fps halves then off) so 'blades in the patch' and 'none 50 m away' no longer hold by design; m285s2-grass-wilds owns grass (19/3 PASS, the 3 = tris budget). Default run now prints the retirement and exits 0 |

## (5) Quiet re-runs of the load-starved checks (11-30 ~05:05-05:45 UTC, world agent world-quiet-reruns; check code only, no game code, no build)
All on the EliteDesk at 1280 against https://ather.games, one at a time, edesk load1 < 5 before each start (1.8-4; ~10 only while a check itself ran). REAL: none.
| check | result | what changed / reading |
|---|---|---|
| m253-face-keeper-check | PASS (ALL PASS) | 3b read at 4 frames / 688 ms game time; the 11-30 FAILs were load (1-2 frames per 500 ms) |
| m254-evolve-anim-check | PASS (ALL PASS, 15) | evolve drawn 7 frames, 18 after the peak, Wilds walk-out lepnix |
| m290-fx-pool-check (owner) | PASS 9/0 on re-run; run 1 FAIL 8/1 | run 1: heap peak +6.1 MB over the idle MEDIAN. 26be925f logs the idle range too: idle itself saws 72.6..125.5 MB at 1280 (GC), so `stress max - idle median < 4` is noise-dominated (re-run: -13.9). FLAKY instrument, not a leak: calls +1 under 380 bursts held both runs. Not loosened; a forced-gc floor reading (--js-flags=--expose-gc) would be the honest fix, M290 owner's call |
| m251-cutscene-check | PASS (ALL PASS, 30) | the cutscene starts after wilds.1 on a quiet box; Skip / input hold / no stuck lock all hold |
| m276-rooms-account-check | PASS | 5 Rinnshops through the table, 6th refused, early rooms load as shells, Twins lent; inside the 1800 s cap |
| m286-blob-check | STALE fixed (228292e7), PASS 5/0 | the garden Mana'mal disc hangs off the MODEL (manamal-model.tsx BlobAnchor); MANAMAL_PUBLIC is false, so a non-owner sees the glow wisp with no disc (and the seeded gemdigger migrates to embermole, M273). `--owner` run: 9/0, manamal disc 1, blob pass = ONE call (garden 77-76, glade 139-138). The Mana'mal assert now runs when OWNER or MANAMAL_PUBLIC (read from source, so it returns for everyone the day the flag flips) |
| m281-seep-drops-check | STALE fixed (5c80d37b), PASS | reproduced quiet: seep_s shards -3, crystal -1. Cause: M287 (11-29) gives a ground drop 90 s of life, so seep_l #2's pile (another tile) ran out during the seep_s case. Count = bag + ONLY this seep's piles (drop id holds the node id). Re-run all 8 roll asserts exact (1/0, 0/1, 0/0, 0/0) |
| m287-drops-check | STALE fixed (549e631d), PASS | quiet re-run still FAILed: the blink samples DID dim/brighten, but 24 reads + a shot at ~550 ms swiftshader frames ran past the 90 s life, and the last 2 reads saw it gone (-1) by design. The window is now bounded by the page clock (stop at 89 s) and needs >= 6 reads, all alive, < 0.5 and > 0.8 both (re-run: 21 reads) |
| m292-move-bench-check (owner) | STALE fixed (d28edff9), PASS (ALL PASS) | Alex retuned keeper:static-burst 11-30 (life 0.15-0.3 s of a 1.5 s clip), so the fixed scrub u 0.2 = t 0.3 s found every particle dead (0/0/0). The scrub moment is read from the move's saved tuning (mid-life, u 0.150): 14 / 0 / 14. Default --vw 390 -> 1280 (M305). move-fx.json restored as found, git clean |
