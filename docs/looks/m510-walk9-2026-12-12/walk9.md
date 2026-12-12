# M510 newborn tester, walk 9 (12-12 13:03-13:14 UTC, prod, fresh anonymous keeper, EliteDesk REAL GPU)
Agent play-M510w9. Driver scripts/m510-newborn-walk.mts on the EliteDesk GPU (`--gl d3d12`), EDESK_TIMEOUT=2700. Read-only on the game.
Driver change (driver only, daf632365): E at Bonn from the ROAD side (Greg's side of her, +-45 deg off his line) instead of the far/north
side, so the known N7 wall does not mask the welcome; read on 25 game s past her welcome (was 10) to see W6 and the Hazel pill.
Run `m510-newborn-walk-play-1212-130358-3586080`: **0 page errors, exit 0, M523 PASS**, 359 beats, 621 s wall, 296 game s in the Glade.
**Reached Bonn's welcome and past it**: `__gwalk.said = walk-1, walk-2, walk-3, walk-4, walk-handoff, bonn-welcome`, 31 follow set-downs (285 m).
Path: front door -> birth -> creator -> kit -> opening -> course -> yard -> Veyra -> Hollis -> gate -> Moonwell Glade -> T11/T12 -> Take care. ->
`Talk to Greg.` -> re-talk -> What is this place? -> Lead on. -> hub (Moglins? / Spirits? / The Wilds?) -> map teach -> Bonn send ->
Back soon, Greg. -> I card + Morel's pack tour W1-W5 -> Greg's walk-along (4 stops) -> handoff -> E at Bonn (road side) -> welcome + pruner
(8 bubbles) -> See you around, Bonn. -> dial teach line -> W6 card -> dial clicked -> stop (quest `Visit Hazel's Woodwork Pad. · here`).
Shots: /root/ather-games/docs/looks/m510-walk9-2026-12-12/ (228 jpg + beats.json). Cited shots opened.
Prod at run time: last deploy 12:37 UTC (sprites M314 s3), so M554 s5-s7b + the 12-12 smalls 7cc3748a0 + M553 are live.

## What the player knows so far (from Back soon, Greg., game s on the Glade clock)
| g | on screen | what the player knows / is asked |
|---|---|---|
| 110-113 | `E · talk to Greg`, no quest line; chip tips ground, greyMatter | Greg sells ground for grey matter. (beat-153, beat-155) |
| 113-135 | `Press [I] to open your pack` card, Greg STANDING by his bench; Bag + Morel W2, J journal W3, W4, W5 | Pack and journal tour. Greg waits standing. (beat-155, beat-157) |
| 135 | `▲ Talk to Bonn. · 227 m` | Go to Bonn, far off. (beat-163) |
| 138.8 | Greg walks off, no word; quest still `Talk to Bonn. · 227 m` | Greg leaves. Nothing says follow. (beat-164) |
| 173 | `Greg: Now then. Ground like this could be yours one day.` / `Not today. Keep it in mind.` (34 game s after set-off) | Ground can be yours. (beat-179) |
| 192 | walk-2 `A keeper gets a book, in time.` / `Every spirit you meet fills a page.` | Grimoire idea. (beat-190) |
| 212 | walk-3 `Past here is the mist...` / `I take grey matter...` | Mist ground costs grey matter. (beat-198) |
| 234 | walk-4 `And here's Bonn's garden. She'll see you right.` (32 m) | Here's Bonn. (beat-207) |
| 243 | `E · Bonn` at 7 m (walk-8 N5 fixed) | (beat-210) |
| 244.5 | handoff `Bonn, here's a new keeper. Look after them for me.`, alone on the log (10.6 game s after walk-4) | Handed over. Bonn is behind Greg. (beat-212) |
| 257-283 | Bonn: welcome, good hands, Momo, ins and outs, pruner (`Worn Pruner · lit in your hand`), cut line, Hazel's pads, `Go and see her.` | Welcomed, pruner, next is Hazel. (beat-215 ... beat-223) |
| 286 | `Visit Hazel's Woodwork Pad. · here` + `Click the glowing dial to see what your tool is for.` over `E · Bonn` | Two asks at once. (beat-224) |
| 290-296 | pill hidden; W6 card `Bonn: Click the glowing dial and you will see what your pruner is for.`; dial clicked; pill back | Same ask again, new words. (beat-225, beat-227) |

## Walk-8 findings: status
| # | walk 8 | walk 9 | shot |
|---|---|---|---|
| N1 | walk-along waits on I card + pack tour, Greg seated | **ADDRESSED** (M554 s7): Greg stands with the card up; walk sets off 3.8 game s after W5 | beat-155, beat-163 |
| N2 | Greg sets off with no word, quest says `Talk to Bonn · 227 m`, first line 35 game s later | **STILL** (34 game s, same quest line) | beat-164, beat-179 |
| N3 | walk-4 + handoff stack on the log; Bonn behind Greg | stacking **FIXED** (10.6 game s apart, handoff alone); Bonn hidden behind Greg **STILL** | beat-212 |
| N4 | walk lines only in the top-left log | **STILL** | beat-179, beat-190 |
| N5 | `E · talk to Greg` at Bonn after the handoff | **FIXED**: `E · Bonn` at 7 m | beat-210 |
| N6 | W6 card on top of Bonn's Hazel send | pill now hides under W6 (**FIXED** as specced), but see NEW N1 | beat-225 |
| N7 | brown wall over half the frame at Bonn | **known N7** (north side, Alex layout call). Not re-shot: driver used the road side. Road side: see NEW N4 | m554-smalls f-bonn-welcome.png |
| N8 | Greg's route along Bonn's fence | not re-measured here (m554 rerun PASS 1.81 m) | - |
| w1-8 | CLICK TO RESUME pill | STILL on every Glade shot (automation: no pointer lock) | beat-179 |
| w1-13 | "E to go in" at doors | rowed as M568 (waiting on a lark line) | beat-88 |

## NEW (worst first)
- **N1 (S3) The dial ask fires twice, in two wordings.** After `See you around, Bonn.` the M194 tool-beat line `Click the glowing dial to see what your
  tool is for.` shows under `E · Bonn`, beside the Hazel pill (beat-224, g 285.9); 4-10 game s later W6 says `Click the glowing dial and you will
  see what your pruner is for.` (beat-225). walkthrough.ts W6 says it "folds M194's TOOL_BEAT_LINES.mouse", but both still fire. (a) PLAY:
  hold tool-beat.ts's line when W6 will run. beat-224, beat-225
- **N2 (S3) Greg sets off silent; the quest line disagrees with him** (walk-8 N2 STILL): quest `Talk to Bonn. · 227 m` while Greg walks, no
  set-off line, first walk line 34 game s later. (b) @lark: a quest line while he walks (e.g. a "follow Greg" tracker) and a set-off line, if
  wanted; the wiring is then a play slice. beat-164, beat-179
- **N3 (S4) Bonn hidden behind Greg at the handoff**: the keeper arrives behind Greg; Bonn is only the `!` above his head (beat-212). (c) ALEX:
  where Greg stops / faces at the handoff.
- **N4 (S4) Road side at Bonn: the wall behind her fills the right half** (beat-214, beat-215). Readable (camera not inside it, unlike known N7),
  but Bonn is framed against a blank wall from both sides. (c) ALEX, folds into the N7 layout call.
- **N5 (S4) Momo is under the answer bar when the scene introduces him**: `A small dark indigo Duskpuff settles by Bonn's boots` but only his
  eyes show, behind `› And then?` (beat-217; same in m554 f-bonn-welcome.png). (c) ALEX/feel (where Momo sits, or the talk camera).
- **N6 (S4) Courser keys show as a text stub `Cou` in the Bag** during Morel's pack tour W2, the step that says the pack keeps what you pick
  up (beat-157). (a) PLAY (an icon or a readable label for the key item).
- **N7 (S4) Door line stays on the log during the talk it opened**: `Travelers Station · E to go in` top-left through Veyra's whole talk
  (beat-88), `The manatech shop · E to go in` during Hollis's (beat-102). Veyra's talk opens from the street door, so she is small at the back
  of the frame. (a) PLAY: clear the door line when a talk opens. Wording itself = M568.
- known N7: Hazel's pad wall fills the frame from Bonn's north side (Alex layout call pending), not re-reported.

## Not verified
Real walking pace vs Greg (follow is teleport, 31 set-downs, Greg ~15.5 m ahead at each). Hazel's pad itself and anything after the dial.
Acts 1-4 before the Glade diffed by log only (M523 PASS, 0 errors, same lines as walk 8). Driver's road-side spot = Greg's position 4 game s
after the handoff (he had started back), so it sits NNE of Bonn facing SSW; the exact delivery spot (beat-212, facing SE) is the other view.

## Split
- (a) lane, no call: N1 dial ask twice, N6 `Cou` stub, N7 door line over talks.
- (b) words, @lark: N2 follow-Greg quest line + set-off line.
- (c) Alex, layout/feel: N3 Bonn behind Greg at the handoff, N4 wall behind Bonn from the road side (with known N7), N5 Momo under the bar; walk-8 N4 lines only in the log.
