# The tutorial today, and what the new map breaks (notes for Alex's talk, 2026-12-03)

> Docs only, play lane (play-tutorialnotes). Nothing in the game was changed. Read from the code at `728df6dc` + the M251 /
> M351 checks. Lines are cited by id; the words live in `athernyx CANON/game/shimmer-quest-glade-tutorial.md` (+ the batches
> listed in `open/ather/glade-tutorial-lines.ts:1-4`). All paths below are under `src/app/shimmer/open/` unless they say otherwise.
> Older full audit: `docs/tutorial-script.md` (M251, 11-28). Map plan: `docs/plans/m395-ather-map-v2.md`.

## 1. The first 10 minutes as a new keeper gets them on prod today

The tutorial is ONE quest, **First Steps**, driven by a beat list (`ather/tutorial-script.ts:57-90`, M251). Only the current
beat's guide is drawn. The save is `open.tutorial.v1` (`ather/glade-tutorial.ts`).

| # | What the keeper sees and does | Who speaks | What drives it (file:line) | Row |
|---|---|---|---|---|
| 0 | Page load, the desktop start card, then the keeper creator (rune). Done = born | none | `BORN_EVENT` -> `ather/page.tsx:1087-1096` | M31, M305 |
| 1 | Wakes in **Moonwell Glade**, a closed four-garden cluster, in Greg's garden, facing Greg. A `!` over Greg | none | `gladeNewbornSpot` `ather/glade-cluster.ts:121`; beat `wake` `tutorial-script.ts:58` | M67 |
| 2 | E on Greg: welcome, then two choices, Moglins? and Spirits? (both must be heard) | Greg `greg.b1.welcome.1-4`, `.moglins.*`, `.spirits.*` | beat `greg-talk` `:59`, `ather/glade-greg-talk.ts` | M68 |
| 3 | "The Wilds?": Greg's `wilds.1`, then a **cutscene**: the Ather Wilds map full screen, input held, three stages on a timer (clear, Hollow ground ripples, dark). **Skip** button returns to his talk | Greg `greg.map.narr.1-3` (signed 11-28a) | beats `wilds-ask`/`map` `:61-62`; `ather/greg-map-cutscene.ts:20-32`; map regions `ather/greg-map.ts:58` | M251 s3, M236 |
| 4 | Back in his talk: "Let me send you to Bonn first" | Greg `greg.b1.wilds.2-4` | beat `wilds-lines` `:63` | M68 |
| 5 | **Walkthrough block W1-W5 (locked).** Card `Press "I" to open your pack` -> Morel on the pack -> the Journal tab glows (J or click) -> Morel on tracking -> click the one quest. Every other input, Esc and W included, is swallowed until each step is done | Morel `W2, W4, W5` (lark 12-01d, UNSIGNED) | `ather/walkthrough.ts:74-83`; beat `walk` `tutorial-script.ts:66`; lock `ather/walk-layer.tsx` via `walkthrough.ts:120` | M351 |
| 6 | A trail to **Bonn**. She hands the pruner (its socket lights) | Bonn `bonn.b1.*` | beat `bonn` `:68` | M68, M155 |
| 7 | **W6 (locked):** click the glowing tool dial | Bonn `W6` | `walkthrough.ts:85-87`; beat `dial` `:70` | M351, M194 |
| 8 | The guided tour, a `!` on one stop at a time: Hazel, Otto (spike), Sax, Tess (seeds), Yarrow, Mallow, Fennel (first rinstick + bait). Any order works | each stop's own lines | `TOUR` `glade-tutorial.ts:22`; beats 10-16 `tutorial-script.ts:42-45` | M155, M68 |
| 8b | **W7-W8 (locked)** the first time any skill rises (pruning, mining): press U, Morel on the row | Morel `W8` | `walkthrough.ts:89-92`, `:168` | M351 |
| 9 | Back to Greg: the gate ask (go / wait) | Greg `greg.b2.ask.1-6` | beat `gate-ask` `:73` | M68 |
| 10 | E on the gate in the middle of the Glade. In the tutorial it goes **straight to the Wilds** at Greg's waymark stone (no fold map) | toast "The Wilds" | beat `gate` `:74`; `page.tsx:2398`, `leaveGlade` `page.tsx:1101-1105` | M67, M251 |
| 11 | Chamomile's settlement stands right at the stone. She asks for help | Chamomile `settler.arrive.*` | beat `chamomile` `:75`; `SETTLEMENT` (-300, 300) `ather/first-settlement.ts:19`; drawn `page.tsx:2502` | M70 |
| 11b | **W9-W10 (locked):** press M, Chamomile on the Hollow ground legend | Chamomile `spread.map.first` (signed) | `walkthrough.ts:94-97`, `:167` | M351 |
| 12 | A trail to **the big one**: the nearest infected node to the settlement. Hollows on the way. First hit taken, hands empty: **W11** pauses the fight, `Press "R" to draw your gun` (the newborn's Repeater). Next hit: the **F** mana skin card. First dry clip: **W12** reload | Morel `W11`, `F`, `W12` | beat `bigone` `:76`; `pickTarget` `first-settlement.ts:45`; champion rises from a node `ather/combat-layer.tsx:884`; `walkthrough.ts:100-112, 163-166` | M70, M351 s2-s3 |
| 13 | Back to Chamomile: thanks, 3 salves + a starter pack | Chamomile `settler.thanks.*` | beat `thanks` `:77` | M70 |
| 14 | Trail home to the stone, then Greg. First Steps ends. Greg offers the garden **fold for 100 grey matter** | Greg `FOLD_TEXT.*` | beats `home`/`fold` `:79-80`; `FOLD_COST` `ather/garden-fold.ts:18` | M282 |
| 15 | After the fold: the grimoire (first spirit tool), Greg's seed bag, the spirit bed, the hotbar arrow, then the garden | Greg `greg.grimoire.1-4`, `greg.seeds`, `greg.bed` | beats 23.1-24 `:83-89` | M282 |

**First spirit:** there is no spirit fight in the first 10 minutes. The keeper meets Blue and Greg's seven young Dewbears in his
garden (`ather/glade-dewbears.ts`, M182) and Bonn's Momo (a Mana'mal, `ather/glade-momo.ts`). The grimoire comes only after the fold.

**Skip path (M72):** the gate is open from the first second. A keeper who walks out early is marked past every Glade beat and
picks up at Chamomile (`tutorial-script.ts:93-94`); the two tool quests (Bonn's pruner, Otto's spike) wait for them at home (`:51-54`).

**Known today (play-m251check 12-03):** after the map cutscene's Skip and Greg's lines, the W1 card is up and its lock swallows W,
so the keeper cannot walk until they press I and finish W1-W5. That is the lock working as Alex asked ("KEEP THE LOCK", 12-01);
the M251 check's "W moves again after Skip" assert predates M351 and fails because of it.

## 2. Does each step still work on the new map (`?wilds2=1`, Spirit Meadows plane)?

What the flag changes: only the **Wilds**. It swaps the tiles to `/open/wilds2` (`ather/wilds-base.ts:18`), an 18-tile flat
Texas plane with **0 nodes** (v1 has 963) and **no path network** (`ather/network.ts:13`: answers null). The Glade is its own
scene and is not touched. Greg's stone (-300, 300), the Glade and Lingston keep their coords by design (plan §A2).

| # | Step | Verdict | Why |
|---|---|---|---|
| 0-1 | Born, wake in the Glade | **KEEPS** | the Glade is a separate scene, no Wilds tiles read |
| 2 | Greg's talk | **KEEPS** | |
| 3 | Map cutscene | **BREAKS (picture only)** | the map's zones come from the tiles' nodes (`greg-map.ts:59`). v2 has none, so nothing ripples while Greg says "Watch. Hollow ground spreads". Timer and Skip still work |
| 4-9 | Walkthrough W1-W8, Bonn, dial, tour, gate ask | **KEEPS** | all in the Glade |
| 10 | Gate to the Wilds | **KEEPS** | lands at Greg's stone, which is on the v2 plane (`first-wilds` tile exists in v2) |
| 11 | Chamomile's settlement | **KEEPS, but NEEDS A PLACE** | code places it at the stone (`first-settlement.ts:19`) so it stands on v2 too. Plan B2 puts the stone at the Glade's edge with Brightstead 1.5 km NNE: should the first settlement stay AT the stone, or move into Gate Ward / a Meadows pocket? |
| 11b | W9-W10 map card | **BREAKS** | Chamomile's line points at "Hollow ground" on the map; v2 shows none |
| 12 | The big one + first fight + W11/F/W12 | **BREAKS: dead end** | the big one is the nearest infected **node** (`first-settlement.ts:45`) and Hollows only rise on infected ground (`combat-layer.tsx:611`). v2 has 0 nodes: no target, no trail, no Hollows, no champion, so `m70` never reaches `down`. The keeper is stuck at beat 20. W11, F and W12 never fire (no damage taken) |
| 13-14 | Thanks, home, fold | **BREAKS (follows 12)** | never reached. And even after it, the fold needs 100 grey matter, which comes from Hollows; v2 has none |
| 15 | Grimoire, seeds, bed, garden | **KEEPS** (once reached) | all in the Glade |
| - | Skip path | **BREAKS** | it leads straight to beat 12's dead end |
| - | Non-tutorial gate (fold map) | **BREAKS (picture)** | the fold map still draws the v1 relief image (`ather/panels.tsx:226, 266`) |
| - | Old save standing in the v1 Wilds | **KEEPS** | an off-land spot wakes at Greg's stone (`wilds-base.ts:28`, `page.tsx:995, 1051`) |

**In one line:** everything in the Glade keeps; the Wilds half (Chamomile's quest, the first fight, the gun cards, the fold's
grey matter) dead-ends on v2 until v2 has infected ground and Hollows near the first settlement (plan slices s2 and s6). The plan's
first-10-minutes walk (§B5: Glade -> Gate Ward -> plaza -> east copse) does not exist yet (no paving, no Brightstead, no paths).

## 3. Questions for Alex (multiple choice)

1. **Where does the tutorial's Wilds half live on the new map?**
   A) Keep Chamomile's settlement at Greg's stone, as today, and give the stone's surroundings infected ground of their own.
   B) Move the first settlement into Brightstead's Gate Ward, so the first fight is the first city street.
   C) Move it into a Meadows pocket (the south slopes, by the south-coast path), nature first.
2. **What is the first fight?**
   A) Chamomile's big one at a node, as today (the node and its Hollows have to be placed on v2).
   B) The "pair of Hollows" in Gate Ward from plan §B5, with the big one later.
   C) Both, in that order.
3. **Greg's map cutscene on v2 shows no zones. For now:**
   A) Keep showing the v1 map in the cutscene until v2 has zones.
   B) Show the v2 plane and accept no ripple until s2.
   C) Hold the cutscene off on v2 (Greg's lines only).
4. **Should a newborn be able to start on v2 before the Wilds half works there?**
   A) No: `?wilds2=1` stays owner-only until the tutorial runs end to end on it.
   B) Yes, the dead end is fine for testing.
5. **Where does Brightstead enter the tutorial?**
   A) After First Steps ends (the tutorial stays Glade + one settlement).
   B) Inside First Steps, as the walk from the stone to the settlement.
   C) As its own next quest that Greg hands over at the fold.
6. **The fold costs 100 grey matter and the big one gives 30. On v2:**
   A) Keep 100, and the city's Hollows are where the rest comes from.
   B) Lower the fold cost.
   C) Put grey matter in Chamomile's thank-you pack.
7. **The walkthrough lock (W1 holds W after the map Skip):**
   A) Keep it as is; move the M251 check's "walk after Skip" assert to after W5.
   B) Let W through during W1 only.
8. **Is the Glade itself (Greg, the tour, the gate) the part you feel is being tossed, or the Wilds part?**
   A) The Glade stays as the front door, unchanged.
   B) The Glade gets shorter (fewer tour stops) to reach the city sooner.
   C) Rework both after the talk.
