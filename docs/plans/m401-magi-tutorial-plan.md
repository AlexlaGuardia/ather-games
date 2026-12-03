# M401 Magi tutorial: plan (s1, 2026-12-03, play-M401plan)

Alex 12-03 14:4x: "let's get to work on a tutorial for magi instead". DOCS ONLY: no code changed. Build slices start
after M389 (packets, `src/app/magi*`) lands, because s3+ edit `src/app/magii/page.tsx`.

## 1. What a new player must learn to play one hand today (read from the code)

| # | Thing to learn | Where it lives |
|---|---|---|
| 1 | **The table**: you + three regulars, four chairs, always full (no waiting). Solo seats are `You` + the first three of the Mug regulars. | `lib/engine.ts:43-44` (MUG_REGULARS canon), `soloSeats` `:61` |
| 2 | **Reading a card**: element = border colour (Mana / Storm / Earth / Water), rune top-left + bottom-right, spirit = the creature. 8 runes (2 per element) x 3 spirits x 4 copies = 96 cards. | `lib/data.ts:1-49`, card id `element-rune-spirit-copy` `:115`; lobby guide `page.tsx:594-629` |
| 3 | **A set = 3 cards of one element + rune.** Triad = 3 identical (same spirit) = 40. Spectrum = the rune's three different spirits = 25. Win = 3 sets in 9 cards. | `engine.ts:262-280` (isTriad, isSpectrum, classifySet) |
| 4 | **Your hand shows its own sets** (M387): complete sets as stacks of three, then partials (2+ of one element+rune) stacked, then loose singles; tap a stack to fan it out. | `lib/hand-groups.ts:92` sortHandIntoSets; `phone-table.tsx:12-15,176-201,396-421` |
| 5 | **Your turn = draw one**: blind from the deck (lower-left, glows) or the top of any OTHER seat's discard (lit when takeable). Never your own pile. | `engine.ts:152-175`, `getAvailableDiscardPiles` `:350`; `phone-table.tsx:162,321-323,341-345`; prompt "Draw, or take a lit discard" `:372` |
| 6 | **The choice slot** (M388): the card you drew/took waits in a slot centred above the hand (engine-wise the 9th card). | `hand-groups.ts:165` choiceSlotIdx; `phone-table.tsx:8-11,354-366` |
| 7 | **Then discard one (back to 8)**: one tap LIFTS a card ("tap to discard"); a second tap on it, or the Discard button, confirms. Tap away = nothing picked. Any of the 9 may go, the new card or a hand card. | `engine.ts:178-193`; `phone-table.tsx:183-201,252-253,261-265,381-385` |
| 8 | **Calling Magi**: with 9 cards (before discarding), Call Magi ends the round. Glows gold when the hand is complete ("complete, or push for more"); called on an incomplete hand = score -50 and you lose. | `engine.ts:196-213`; `phone-table.tsx:374-388`; desktop tooltip `game-board.tsx:400-404` |
| 9 | **Winning**: a valid caller wins the round regardless of points. If the deck runs out, everyone scores what they hold and the most points wins. | `engine.ts:224-257` endGame |
| 10 | **The tally**: feel2 lands the call as a moment (~1.5 s), then the overlay counts each seat's score up; your Marks delta + purse line under it. | `feel2.ts:20` REVEAL_DELAY_MS, `:24` tallyAt; `phone-table.tsx:452-460`; `game-board.tsx:502-576` |
| 11 | **Buy-ins** Free / 10 / 50 / 100 before Sit Down; refused if the purse is short ("Not enough for that buy-in."). | `src/lib/purse-rules.ts` STAKES; `page.tsx:552-566`, buyIn `:211-219` |
| 12 | **The purse**: every seat leaves with 10; the winner adds 30% of score (cap 300) + the pot (4 x buy-in). Signed in = the ONE server Marks purse (shared with the keeper); signed out = local "play coins", never called Marks. Brand-new player gets a one-time 100. | `purse-rules.ts` payout; `page.tsx:26-30,193-208,444-455,517`; `src/lib/use-purse.ts:9-22` |
| 13 | **Collections**: Tavern Standard free; others unlock with Marks (and soon packets, M389). Not needed for a first hand. | `data.ts:100`; `page.tsx:520-550` |

Not in play today (do NOT teach): the Double Down phase (solo deals go straight to `startPlaying`, `page.tsx:214`),
the canon Trade Hand. Note for the hub: canon `game/magii.md` (80 cards, 7 runes, Trade Hand exchange, set = same
element+rune) still differs from the build (96 cards, 8 runes, draw/discard, Triad/Spectrum). The tutorial teaches the
BUILD; that divergence predates M401 and is Magii's to settle, not this row's.

Today a new player gets only the lobby text (`page.tsx:594-640`, "Reading the Cards" + "How to Play") and the in-match
prompts. One lobby line is incomplete: "Same spirit x 3 = Triad" (`page.tsx:625`); a Triad is same element + rune + spirit
(three foxes of different runes are not a set). Fix it in s2 or s6 (it is a plain rules label).

## 2. The guided first match (proposal)

**A scripted table, not a seed.** NPC moves read `Math.random` (`page.tsx:345-350`, `lib/npc.ts`), so no seed makes
them repeatable. A new pure `lib/tutorial.ts` builds a fixed GameState (fixed hands, fixed deck order, Tavern Standard)
and a fixed list of the regulars' moves. Real engine, real PhoneTable; only the deal and the regulars' brains are
scripted. 4 chairs as today (no engine change).

Your dealt 8 (they sort into a Triad stack, a Spectrum stack and a pair):
- Mana Barrier turtle x3 (Triad, 40)
- Earth Stone turtle / waterbear / axolotl (Spectrum, 25)
- Water Mist fox + Water Mist owl (a pair; needs the Mist axolotl)

Deck top = Storm Lightning rabbit (no use to you). Seat 1 holds Water Mist axolotl and discards it on its first turn.
Seats 2 and 3 discard cards that do nothing for you. Final hand 40 + 25 + 25 = **90**.

Coach layer (s3): a dim veil with a cut-out on the target, one hint bubble, a **Skip** pill top-right on every step.
Everything outside the target ignores taps (the same `closest()` pattern as `phone-table.tsx:261-265`).
Hints are PLACEHOLDERS for **@lark**: plain, no names, no lore.

| Step | Highlighted (selector) | Player does | Game waits for | Hint (PLACEHOLDER, @lark) |
|---|---|---|---|---|
| 1 Cards | one card of the Triad stack (`m376-group[data-set]`) | taps the stack, it fans | fan open (`data-fanned=1`) | "Colour is the element. The mark is the rune. The creature is the spirit." |
| 2 Sets | the Triad stack, then the Spectrum stack | taps Next on the bubble | Next | "Three of one element and rune make a set. Three alike: 40. Three different creatures: 25." |
| 3 Draw | the deck (`magii-draw`) | taps the deck | `turnPhase === 'discard'`, rabbit in the choice slot | "Your turn. Draw one card." |
| 4 Discard | the choice-slot card (`magii-pending-card`), then `m388-discard` | taps it (lifts), taps Discard | your discard pile +1, turn passes | "It does not fit. Tap it, then Discard." |
| 5 Watch | the three seat piles (`m376-seat-discard`) | nothing; scripted regulars play at feel2 pace | `currentPlayer === 0` again | "Each player draws and discards in turn." |
| 6 Take | seat 1's lit pile (`m376-seat-discard[data-seat="1"]`) | taps it | axolotl in the choice slot | "That card finishes your pair. Take it." |
| 7 Call | `m376-call` (gold) | taps Call Magi | `phase === 'game-over'` | "Three sets. Call Magi to win." |
| 8 Tally | your `magi-tally-row` | taps Done | Done | "40 + 25 + 25. Call with a wrong hand and it costs 50." |

After step 8: a short end card ("Play a real hand" -> lobby with **Free** buy-in preselected; one line pointing at the
buy-in row and the purse). Wrong taps are swallowed, never punished; a step never times out.

**Skip**: on every step; it ends the tutorial at once, back to the lobby, and counts as done (never shown again).
**Never again**: signed in -> a `tutorialDone` flag on the card save (`statsRef`, `page.tsx:49`, saved by the same
`save()` path); signed out -> one localStorage key `ather:magi:tutorial` (same family as `ather:magii:seeds`,
`lib/seed-history.ts:11`). The lobby "Learn" button (s4) replays it any time and does not re-arm the auto offer.

**Costs nothing**: no `wallet.buyIn`, no `wallet.settle`, no stats. The game-over effect (`page.tsx:431-461`:
gamesPlayed++, wins, purse settle, submitScore) must skip a tutorial table; the overlay gets no `marksDelta` so it shows
no Marks line (`game-board.tsx:570`). Covered by an assert in s3.

**Layout**: phone 390 portrait first (`PhoneTable`, switched in at <768 px, `game-board.tsx:9,690-695`); every target
above already has a data-testid. 1280 desktop board (`game-board.tsx`) gets the same steps in s5 with its own selectors.

## 3. Where it starts, what it costs

- **Start (recommended):** first visit to `/magi` with no done flag shows one card over the lobby: "Learn to play"
  / "Skip" (both PLACEHOLDER). Plus a permanent small "Learn" button on the lobby next to How to Play. Also reachable as
  `/magi?learn=1` (checks use it).
- **Cost:** free, no Marks, no buy-in, no stats, no leaderboard. Works signed out (play coins untouched too).
- Party tables (`party.party`) never auto-start it.

## 4. Build slices (one lane agent each, after M389 lands)

| Slice | What | Proof |
|---|---|---|
| s2 | `src/app/magii/lib/tutorial.ts` PURE: `tutorialDeal()` (fixed GameState), `TUTORIAL_NPC_MOVES`, `TUTORIAL_STEPS` (id, target selector, `done(state, ui)` predicate). Fix the lobby Triad line. | `lib/tutorial.test.ts`: sort gives Triad+Spectrum+pair; replaying draw/discard/script/take gives a 9-card hand where `canCallMagii` is true and score 90; each step's predicate fires only on its event; 3 mutations (swap axolotl copy, reorder seat-1 moves, drop a step) each go red. |
| s3 | Phone coach layer + `?learn=1` mode in `page.tsx`: scripted regulars (a tutorial branch before `chooseDrawAction`), veil + bubble + Skip, input gating, no purse/stats. | `scripts/m401-magi-tutorial-check.mts` box 390: walks steps 1-8 asserting each highlight, ends on tally 90, purse + gamesPlayed unchanged, Skip from step 3 lands on the lobby, 0 console errors. FAIL before (no coach), PASS after. Neighbours: m388, m387, feel2 checks stay green. |
| s4 | Entry + never-again: first-visit offer card, lobby Learn button, done flag (card save + `ather:magi:tutorial`). | same check, new legs: fresh profile sees the offer; after finish AND after Skip a reload shows none; Learn replays; a party URL never shows it. |
| s5 | Desktop 1280 board: same steps on `game-board.tsx` selectors. | check `--desktop` leg on the EliteDesk (`tools/edesk-check.sh`), all 8 steps. |
| s6 | @lark copy in, pinned by a test (copy table in `tutorial.ts`); optional second lesson per Alex's Q4 answer. | unit test pins the lines; check reads them on screen. |

## 5. Questions for Alex (multiple choice)

1. **Where does the tutorial start?** A) automatically on a new player's first /magi visit, no choice · B) only from a
   "Learn" button on the lobby · C) a first-visit card offering Learn or Skip, plus a Learn button always there
   (recommended)
2. **Who sits at the tutorial table?** A) the three regulars, playing scripted moves (recommended, no engine change) ·
   B) one opponent only (needs a 2-seat engine) · C) the regulars' chairs shown empty, you play alone against the deck
3. **Reward for finishing?** A) nothing, it is free (recommended) · B) a one-time small Marks gift · C) one free
   packet once M389 ships
4. **How much does the first match teach?** A) the minimum: cards, sets, draw, discard, take, call (recommended) ·
   B) that plus the -50 false call and deck-runs-out shown live on the tally · C) A now, plus a second optional lesson
   later (Triad vs Spectrum, pushing for more, buy-ins)
5. **Who speaks the hints?** A) plain hint bubbles, @lark writes them (recommended) · B) a regular at the table
   speaks them (needs a Magii canon ruling on which one) · C) no words, arrows and glows only
6. **Desktop?** A) phone first, desktop in a later slice (recommended) · B) both in the same slice · C) phone only;
   desktop keeps the lobby How to Play text
