# The tutorial script (BETA M251)

> s1, 2026-11-28, world lane. **Part A** is the tutorial as it runs on prod today, audited from the code (file:line) and one
> fresh-newborn run (screenshots in `docs/looks/m251-2026-11-28/`). **Part B** is the proposed clean version, for Alex to sign.
> **Part C** is the director design for s2-s4.
> Lines are cited by id only. The text lives in `CANON/game/shimmer-quest-glade-tutorial.md` (signed 11-22), amended by
> `shimmer-lines-batch-2026-11-25a.md` (the guided tour: Greg's new `wilds.2-.4`, Bonn/Hazel/Otto/Sax/Tess/Yarrow/Mallow/Fennel,
> `quest.b1.step.<stop>`) and `-11-24b.md` (Greg's fold). Generated into `open/ather/glade-tutorial-lines.ts`.

**Guide key** (what can be on screen as a pointer; the journal's step line is text and is not counted):

| key | guide | fired by |
|---|---|---|
| `!` | M212 3D '!' over the step's target, this zone | `open/quest-bang.tsx`, rule `shared/quest-bang.ts:bangSpot` (reads the First Steps journal entry) |
| `T` | ground trail (the active journal entry's route, first 48 m) | `open/quest-guide.tsx` (`guides()` in `shared/journal.ts:95`, active entry = `first-steps`, `journal.ts:38-40`) |
| `D` | Greg's gold diamond | `ather/glade-cluster-view.tsx:28` GregMarker, shown by `use-first-steps.ts` `gregStep` |
| `P` | HUD map pin for the step | `ather/page.tsx:2053` (`quest={fsOn}`) + the fold map `page.tsx:2098` (`mapSpots`) |
| `A` | M145 first-time arrow at the grimoire's hotbar slot | `armArrow('grimoire')` `ather/page.tsx:1660`, drawn by `shared/game-hud.tsx` FirstArrow |
| `G` | M194 dial glow + prompt line "Click/Tap the glowing dial..." | `ather/tool-beat.ts`, `shared/game-hud.tsx:298` |
| `M` | M236 Greg's Wilds map in the talk panel | `ather/greg-wilds-map.tsx` `withGregMap`, `page.tsx:1651`; stages `greg-map.ts:stageOfLine` |
| `Mo` | Morel hint toasts at nodes (+ the once-ever intro caption) | `shared/morel-nodes.ts`, `shared/morel-intro.ts` via `hudSay` |
| `X` | extra journal lines posted while First Steps is on (each can be made active) | `ather/page.tsx:1801-1848` (`ather-nodes`, `m70`, `m70side`) |

| `C` | M63 compass glare on the step's target | the HUD compass. `page.tsx:1552` empties the page's own marks while `fsOn`, but the prod run SAW the glare on every beat (it comes in another way: s2 finds it) |

## Part A: as it runs today

State lives in `open.tutorial.v1` (`ather/glade-tutorial.ts` `Tut`). The step is derived: `ather/first-steps.ts:firstStep`
(`greg -> tour -> back -> gate -> bigone -> settlers -> home`). Flags: **2+** = two or more guides at once · **OUT** = a guide
fires outside its beat · **ORDER** = the beat can be reached out of order · **LOST** = a newborn could not know what to do.

| # | beat | trigger (file:line) | speaker + lines | guides on screen | camera | player does | exit | flags |
|---|---|---|---|---|---|---|---|---|
| 0 | Wake in the Glade | `bornPending` -> `arriveGlade()` `page.tsx:919-923`; spot `glade-cluster.ts gladeNewbornSpot` | none. Phone: "Tap to start" card (`page.tsx` intro), then the veil | `!` `D` `C` (+ `T` `P`) all on Greg; zone toast (prod 01-02) | play, facing Greg | tap the card, walk to Greg | E on Greg | **2+** (4 pointers, one target) |
| 1 | Greg: welcome | E on Greg `page.tsx:1640` `openGreg` -> `tutStart` `glade-greg-talk.ts:29` | GREG `greg.b1.welcome.1-4`, choices `.choice.a/.b` | talk box (pointers stay drawn behind it) | play (talk panel) | pick a choice | both branches heard | |
| 2 | Moglins? | `.choice.a` | GREG `greg.b1.moglins.1-3`, back to hub `greg.b1.hub.back` | as 1 | play | read | last line reached | |
| 3 | Spirits? + grimoire | `.choice.b`; gift at line index 2 (`GRIMOIRE_AT`) `glade-greg-talk.ts:23`, `page.tsx:1660` | GREG `greg.b1.spirits.1-6` | item toast "Grimoire pedestal · in your bag" + `A` armed (hidden under the talk box) | play | read | last line reached | **OUT** (`A` surfaces later, on top of beat 5) |
| 4 | The Wilds? + the map | `.choice.c` once both heard; map stages `greg-map.ts:stageOfLine` | GREG `greg.b1.wilds.1`, new `.2` (send to Bonn), `[SCENE] wilds.scene`, `.3`, `.4` (11-25a A) | `M`: stage clear on `.1`, ripple on `.2`, hollow on `.3`, dark on `.4`; the map sits in the talk panel over live play. Prod (07-10): MID-TALK the step flips to "Talk to Bonn" and the `!` jumps to Bonn while the map still plays; the caption reads HOLLOW GROUND while the ripple is still mostly green | play (talk panel) | tap through | `.4` -> `greg.wilds` true, `met` set | **2+** (map over live world + pointers); stages 2-4 play over lines about BONN, not the Wilds; tapping fast cuts the 3.2 s ripple (`RIPPLE_MS`) |
| 5 | Tour: Bonn | step `tour`, `tourStop` = `bonn` (`glade-tutorial.ts:22,117`) | BONN `bonn.b1.greet.1-2, momo.1, stay.1, gift.1 (pruner, socket lights), try.1, gift.2, rooms.*` (`glade-friend-talk.ts:42`) | `!` `T` `P` on Bonn + `A` at the slot; on the pruner: `G` (glow + prompt line) | play | walk, talk; may try the node | Bonn heard | **2+**: prod 14 shows FIVE at once (`!` on Hazel, `A`, `G` line + glowing dial, the E prompt, `C`); the `G` line stacks onto every "E · name" prompt after; it is an UNSIGNED lark draft (`tool-beat.ts:23`) |
| 6 | Tour: Hazel | `tourStop` = `hazel` | HAZEL (11-25a C); step `quest.b1.step.hazel` | `!` `T` `P` + `G` still glowing (until a panel opens) + `A` if unused | play | walk into the Carpentry room, talk | met | **2+**, **OUT** (`G`, `A` from earlier beats) |
| 7 | Tour: Otto | `tourStop` = `otto` | OTTO (`otto.b1.*`, 11-25a D; spike, socket lights) | as 6 | play | talk | heard | **2+** |
| 8 | Tour: Sax | `sax` | SAX (11-25a E) | as 6 | play | visit the Stonery | met | **2+** |
| 9 | Tour: Tess | `tess` | TESS (`tess.b1.*`, seeds) | as 6 | play | talk | heard | **2+** |
| 10 | Tour: Yarrow | `yarrow` | YARROW (11-25a G) | as 6 | play | visit the Rinnshop | met | **2+** |
| 11 | Tour: Mallow | `mallow` | MALLOW (11-25a G) | as 6 | play | visit the counter | met | **2+** |
| 12 | Tour: Fennel | `fennel` (`glade-fennel-talk.ts:37`) | FENNEL `greet.1-2, gift.1-3` (starts first-rinstick at Step 2), `gift.4-5` (bait), `point.1` | as 6 | play | talk | heard -> tour done | starts a dusk-gated side quest inside the tutorial |
| — | (any stop early) | `glade-tutorial.ts:109-117`: walk up to anyone early and they are heard, the `!` passes over them | | | | | | **ORDER** by design, harmless |
| — | Greg mid-tour | `firstStepsHello` `glade-greg-talk.ts:40` | GREG `greg.b1.bark.pending` | | | | | |
| 13 | Greg: the gate ask | step `back`; `gregScreen` = `ask` `glade-tutorial.ts:73-84` | GREG `greg.b2.ask.1-6`, choices `go/wait`, `greg.b2.go` / `.wait` | `!` `D` `T` `P` on Greg | play | answer | `b2 = accepted` (`answerGate` `:99`) | **2+** (4 on one target) |
| 14 | The gate | step `gate`; E on gate `page.tsx:1079` -> `open('gate')` `page.tsx:1203` = the FOLD MAP (M172) | step `quest.b2.step`; toast "The Wilds" | `!` `T` on the gate; then the fold map with pins (`P`) | play, then map panel | pick Greg's waymark in the map, travel (`leaveGlade` `page.tsx:929`) | arrive in the Wilds | **LOST** risk: a newborn's first real map is a travel menu (pick a destination); the second map in 5 min |
| 15 | Chamomile | step `gate` in the Wilds: target `SETTLEMENT` (`first-steps.ts` `stepSpots`) | CHAMOMILE `settler.arrive.1-4`, choice, `settler.go` | `!` `T` on the settlement + `X`: `ather-nodes` "Clear the infected ... ground" + `m70` Lamps Out | play | talk | `m70 = open`, node picked | **2+** (`X` journal lines duplicate the step); `ather-nodes` note is unsigned dev text that says "Grey has welled up" (ruled out for Hollows, canon § SPREAD) |
| 16 | The big one | step `bigone`; `champion.ts` (30 grey matter chunk `:54`) | step `quest.m70.step`; barks `settler.bark.*`; `spread.hud.*` toasts; `spread.map.first` if the map is opened (`page.tsx:791`) | `!` `T` on the node + `X` | play (fight) | find + down the big Hollow | `m70 = down` | |
| 17 | Settlers' thanks | step `settlers` | CHAMOMILE `settler.thanks.1-5` (3 salves + pack, `first-settlement.ts:66-74`) | `!` `T` on the settlement; then `X`: `m70side` A Proper Batch (Angelica's offer) | play | talk | `m70 = thanked` | **OUT** (side quest offered mid-tutorial) |
| 18 | Home | step `home`: Wilds target = Greg's waymark stone, Glade target = Greg | step `quest.m70.after` | Wilds: `!` `T` on the stone; E -> fold map again (`P`); Glade: `!` `D` `T` `P` on Greg | play + map | travel back, walk to Greg | E on Greg | **2+** |
| 19 | Greg's fold | `openGreg` -> `endFirstSteps` (`glade-tutorial.ts:98`) then `foldOffered` (`garden-fold.ts:23`) | GREG `FOLD_TEXT.offer` / `.short` / `.done` (signed 11-24b) | First Steps ends HERE: `!` `T` `P` vanish; `D` stays; the errand chain un-holds (`page.tsx:1592`) and its journal line becomes active | play (talk) | pay 100 grey matter | `folded = true` | **LOST**: the big one gives 30; a newborn short of 100 gets "Not yet, Keeper. You have N..." and no guide to where grey matter comes from |
| 20 | Into the garden | `FOLD_TEXT.done`, option `go` | | errand pointers start | play | walk home | | tutorial over, the next guide set starts at once |
| S | Skip path (M72) | the gate is pickable from second one (`page.tsx:1079`); the settlement leads (`first-steps.ts` firstStep checks `m70` first) | | | | walk out, down the big one, come back | First Steps ends at Greg | **ORDER**: M72 is still 🔒 (BETA): the tool side quests (Otto's spike, Bonn's pruner) do not exist, so a skipper can finish without tools |

**Prod run** (anonymous, 390x844, `scripts/m251-newborn-walk.mts`, 0 page errors): beats 0-11 confirmed in this order (spawn, Greg 1-4, Bonn through Mallow); 12-20 not reached in the 500 s lock (code audit only). Per-beat census: `docs/looks/m251-2026-11-28/walk.jsonl`.

**Part A totals:** 21 beats (0-20) + the skip path. 2+ guides at once in 14 of them; the grimoire arrow and the dial glow fire
in one beat and stay up through the next 6-8; two maps (Greg's in-talk map, then the gate's fold map) within the first minutes.

## Part B: proposed (one guide per beat)

Rules: **one guide per beat**, chosen by the beat, never by a component. Glade beats point with the `!` only (no diamond, no
trail, no pin: the Glade is small and the `!` reads across it). Wilds beats where the target is out of sight point with the
trail, whose head is the `!` (one guide: the route). Gift beats get their own beat with their own guide, BEFORE the `!` moves
on. Nothing from outside First Steps posts to the journal until it ends. Marks: **[lark]** needs a new line · **[Magii]** canon
call · **[Alex]** look/design call.

| # | beat | trigger | speaker + lines | the ONE guide | camera | player does | exit |
|---|---|---|---|---|---|---|---|
| 1 | Wake | newborn | (phone card, veil) | `!` on Greg | play | walk to Greg | E on Greg |
| 2 | Greg: welcome / Moglins? / Spirits? | E on Greg | `greg.b1.welcome.*`, `.moglins.*`, `.spirits.*` | none (talk) | talk | pick both | both heard |
| 3 | The grimoire | talk closes after Spirits? | item toast (existing) | `A` on the grimoire slot | play | select the slot (or dismiss) | arrow retired or 8 s |
| 4 | The Wilds? | `.choice.c` | `greg.b1.wilds.1` | none (talk) | talk | tap | `.1` read |
| 5 | **THE MAP (cutscene)** | after `wilds.1` | silent, the signed legend words (`spread.map.legend`) caption each stage **[Alex]**: silent vs narrated; narrated = **[lark]** 2-3 lines | none (it IS the beat) | **cutscene**: input held, camera owned, full-screen Ather Wilds map (`panels.tsx AreaView` via `GregWildsMap`, seat rule), stages on a timer not on taps, **Skip** button | watch or skip | timer end / Skip -> back to Greg's talk |
| 6 | Greg sends you to Bonn | cutscene returns | `greg.b1.wilds.2`, scene, `.3`, `.4` | none (talk) | talk | tap | `greg.wilds` |
| 7 | Bonn | `tourStop = bonn` | Bonn's lines up to `gift.1` | `!` on Bonn | play | walk, talk | pruner given |
| 8 | **The tool dial** | pruner in the socket | the M194 line **[Alex]** sign lark's draft (`tool-beat.ts:23`); pad needs a bound button | `G` on the dial | play (talk closed) | open the tool panel | panel opened |
| 9 | Bonn, rest | after 8 | `bonn.b1.try.1, gift.2, rooms.*` | none (talk) | talk | | Bonn heard |
| 10-16 | Hazel, Otto, Sax, Tess, Yarrow, Mallow, Fennel | `tourStop` | as Part A 6-12 | `!` on the stop | play | walk, talk | heard / met |
| 17 | Greg: the gate ask | tour done | `greg.b2.ask.*` | `!` on Greg | play | answer | accepted |
| 18 | The gate | accepted | `quest.b2.step` | `!` on the gate | play | E | **[Alex]**: in First Steps the gate goes straight to the Wilds (or the fold map with ONE pin, pre-picked); M172 was his ask |
| 19 | Chamomile | arrive | `settler.arrive.*` | `!` on Chamomile (in sight of the arrival) | play | talk | `m70 open` |
| 20 | The big one | `m70 open` | `quest.m70.step` | trail to the node | play | down it | `m70 down` |
| 21 | Thanks | `m70 down` | `settler.thanks.*` | trail back to Chamomile | play | talk | `m70 thanked` |
| 22 | Home | thanked | `quest.m70.after` | trail to the stone, then `!` on Greg in the Glade | play | travel, walk | E on Greg |
| 23 | Greg's fold | E on Greg | `FOLD_TEXT.*` | none (talk) | talk | pay | folded. **[Alex]** 100 vs the 30 the big one gives: lower the fold, or give grey matter in the pack, or add a beat 23b "earn grey matter" (needs **[lark]** a step line + **[Magii]** nothing new) |
| 24 | The garden | folded | `FOLD_TEXT.done` | `!` on the garden gate | play | go home | First Steps done; only now the errand chain, Angelica's side quest and `ather-nodes` post |
| S | Skip path | gate before the tour | | the director marks the skipped beats done | | | **build**: M72's two tool side quests (ruled, unscripted: **[lark]** their lines) |

Also open: **[Magii/lark]** `ather-nodes` journal text ("Grey has welled up...", `page.tsx:1808`) is unsigned and uses the
greying's word for a Hollows node; it is hidden by the director in First Steps, but needs a signed line before it shows after.

## Part C: the director (s2-s4)

**Data shape** (pure, one file, no new save: every beat is read off the existing `Tut` + a little context):

```ts
// open/ather/tutorial-script.ts
type GuideKind = 'bang' | 'trail' | 'arrow' | 'dial' | 'none'
type Target = { at: 'greg' | 'gate' | 'stone' | 'settlement' | 'bigone' | 'garden' } | { at: 'stop'; stop: Stop } | { at: 'slot'; item: string } | { at: 'dial'; family: ToolFamily }
interface Beat { id: string; zone: Zone | 'any'; guide: { kind: GuideKind; target?: Target }; camera: 'play' | 'talk' | 'cutscene'
  done: (t: Tut, c: Ctx) => boolean }          // exit; the current beat = the first in order not done (skipped beats read done)
export const SCRIPT: readonly Beat[]
export function currentBeat(t: Tut, c: Ctx): Beat | null   // null = First Steps over -> every guide back to its own rules
```

**Who reads it** (each guide asks "is this my beat?" while First Steps is on; after it, its own rule as today):

| guide | change |
|---|---|
| `!` `shared/quest-bang.ts` | `bangSpot` takes the beat's target when `guide.kind` is `bang`/`trail` |
| `T` `open/quest-guide.tsx` | draws the trail only when `kind === 'trail'` |
| `D` `use-first-steps.ts gregStep` | false while First Steps is on |
| `C` compass glare | off while First Steps is on (find the path prod shows it by, despite `page.tsx:1552`) |
| `P` `page.tsx:2053, 2098` | pins only when `kind === 'trail'` |
| `A` `shared/first-arrow.ts` / `game-hud.tsx` | FirstArrow shows only when `kind === 'arrow'` (one hook) |
| `G` `ather/use-tool-beat.ts` | glow + line only when `kind === 'dial'` |
| `X` `page.tsx:1801-1848` | `ather-nodes`, `m70`, `m70side` post `[]` while First Steps is on |
| `Mo` `shared/morel-nodes.ts` | hints held while the beat is a talk / cutscene / gift beat |
| `M` | moves out of the talk panel into the cutscene (s3) |

A `window.__tutBeat()` probe (read-only) returns `{ beat, guides: [...drawn] }` for the s4 check.

| slice | files | size |
|---|---|---|
| **s2 director** (lane 1) | new `ather/tutorial-script.ts` + `.test.ts`, `ather/use-tutorial-beat.ts`; edits `shared/quest-bang.ts`, `open/quest-guide.tsx`, `ather/use-first-steps.ts`, `ather/use-tool-beat.ts`, `shared/first-arrow.ts`/`game-hud.tsx`, `shared/morel-nodes.ts`, `ather/page.tsx` (journal posts 1801-1848, pins 2053/2098) | ~250 lines + ~150 test, 2-3 h |
| **s3 map cutscene** (lane 2, parallel) | new `ather/greg-cutscene.tsx` (Panel kind `cutscene`: input held like the other panels, camera parked, full-screen `GregWildsMap`, timer stages, Skip); edits `ather/glade-greg-talk.ts` (split after `wilds.1`), `ather/greg-wilds-map.tsx` (drop `withGregMap` from the talk), `ather/page.tsx` (Panel union + the open) | ~150 lines, 1.5-2 h. Shares `page.tsx` with s2 in separate hunks |
| **s4 e2e check** | `scripts/m251-tutorial-walk.mts`, built on s1's `scripts/m251-newborn-walk.mts`: walks every beat, asserts `__tutBeat().guides.length <= 1` and that it matches SCRIPT; cutscene holds input and returns | ~200 lines, 1 h after s2+s3 |
