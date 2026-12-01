# M351 s0: the walkthrough beats (newborn's first session)

Plan only, no game code. Alex 12-01: when Greg sends you off, a tooltip LOCKS the screen and says press I (only I registers)
-> the pack opens (still locked) -> Morel: the pack keeps what you find out exploring -> the Journal tab glows -> click it ->
Morel: here you keep track of what you are doing -> unlock, follow the only quest. And: "spoon feed the newborns all the
options in the tutorial so they even know whats where". Every beat below uses that same LOCK-STEP pattern.

Beat numbers in "trigger" are `docs/tutorial-script.md` Part B (the director's beat sheet, M251). Lines: **@lark writes every
one**; this file says only what each must convey. Speakers come from the existing tutorial cast
(`CANON/game/shimmer-quest-glade-tutorial.md`) plus Morel (`world/network.md` › The gem and Morel: the glove's gem, "speaks
ammo, hints, calls", holds what the Alkin have learned). No new names.

## The lock-step pattern (one build, every beat reuses it)

1. **Lock**: walking, looking, the hotbar and every key except the ONE allowed input do nothing; the pointer is free.
2. **Tooltip**: a centred card names the one input (a keycap or a pointer at the thing to click). The card's key label is
   functional UI (`Press I`), the rest is lark's.
3. **Glow**: exactly one thing lights (the key's card, a tab icon, a dial, a list line). The M251 director's one-guide rule holds.
4. **Speaker**: one line (or two) in the talk box beside the open panel, advanced by click / E, then the next step.
5. **Unlock**: the last step frees input; the beat is saved done (`open.tutorial.v1`, same record as `dial` M194), never again.
   A veteran / legacy keeper (`live` false, or First Steps done) never sees any of it (as `toolBeatOwed`).
6. **Esc**: today Esc skips Greg's tour (M32). Proposed: Esc during a lock ends THAT beat (unlocks, marks it done) so a stuck
   newborn is never trapped. **[Alex]** if he wants the lock to hold through Esc.

## Session-one beats, in order

| # | Trigger (after which step) | The ONE input allowed | What lights up | Speaker | What the line must convey |
|---|---|---|---|---|---|
| **W1** | Part B 6: Greg's send to Bonn (`greg.b1.wilds.4`) closes the talk | `I` | the `Press I` card (centre) | (card only, no speaker) | Your pack is on I. (Card text is functional UI.) |
| **W2** | the pack opens on the Bag tab (still locked) | click / E to advance | the Bag grid; the grimoire Greg gave sits in it | **Morel** | The pack keeps what you pick up and find out exploring. (Lark may point at the grimoire already in it.) |
| **W3** | after W2's line | click the **Journal** tab icon in the pack header (or `J`) | the Journal tab icon glows | (glow only) | (none: the glow is the instruction) |
| **W4** | the Journal tab opens | click / E to advance | the one quest line (step `quest.b1.step.*`, meet Bonn) | **Morel** | This is where you keep track of what you are doing now. |
| **W5** | after W4's line | click the quest line, then its **trail** tick (or E) | the quest line, then its trail tick | **Morel** | Pick a quest to follow and a trail shows you the way. Then: unlock, the pack closes, the trail + `!` lead to Bonn. |
| **W6** | Part B 8: the pruner lands in its socket (Bonn `gift.1`), talk closed | click the **tool dial** (pad: none bound, see M194) | the pruner's dial (the M194 glow) | **Bonn** (she gave it) | Your tool's dial shows what it is for; click it to see. Folds the existing M194 beat (lark's draft in `tool-beat.ts:23`, unsigned) into the lock pattern. |
| **W7** | the keeper's FIRST skill XP lands (most often Bonn's optional tree, `bonn.b1.try.1`; else the first prune / mine in the Wilds) | `U` | the `Press U` card | (card only) | Your skills are on U. |
| **W8** | the Skills tab opens (locked) | click / E | the row of the skill that just rose | **Morel** (or **Bonn**, see note) | Working things raises the skill that goes with it, and a higher skill makes better tools (M354: Forestry 5 = the Goldwood tier). |
| **W9** | Part B 19: arrival in the Wilds, Chamomile's `settler.arrive` done (`m70 open`) | `M` | the `Press M` card | (card only) | The map is on M. |
| **W10** | the map opens (locked) | click / E | the hollow (grey) ground on the map | **Chamomile** | Uses the SIGNED `spread.map.first` (already canon, trigger "first time the spread map is uncovered"): grey is Hollow ground, it creeps unless pushed back. Lark: a lead-in only if needed. |
| **W11** | Part B 20: in reach of the big one (`m70` step), nothing in hand | hold `R` | the `Hold R` card | **Morel** | R draws your gun (hold R puts it away). The gem counts your rounds (the ammo bubble). |
| **W12** | first clip runs dry in that fight | `E` | the `E` card over the ammo bubble | **Morel** | E reloads. (Existing `MOREL_AMMO.empty` may already cover it: lark decides reuse vs new.) |

**Not locked (already taught, keep as is):** walking + E to talk (wake card, Part B 1); the grimoire's hotbar slot (the M145
first-arrow, Part B 3); Greg's map cutscene (Part B 5); the gate (Part B 18); travel home by the waymark stone (Part B 22).

## Later, on first open (no lock, one Morel line the first time the keeper opens it, or a card the first time it applies)

| Panel / key | When it first matters | Note |
|---|---|---|
| `P` Character tab (guns, bracelet + glove vessels) | first second gun or first vessel in the bag | Morel (the gem sits in the glove) |
| `O` Options | never forced | one line on the first-play overlay naming O (overlay text is lark's, M68) |
| `Q` / `X` casts | first vessel worn | Morel |
| `F` mana skin (hold) | first hit taken in the Wilds | Morel |
| `H` home, `L` lift waymark | after First Steps (Greg's fold) | Greg's fold talk already sends you home |
| `C` linked plots / friends | first time on the keeper's own plot | |
| `Z` ping for your chord | first time in a chord | |
| Hotbar wheel / `1`-`8` | first second item in the hotbar | |
| Benches (carpentry / stonery), build mode, shops, the exchange, the chordstone, the hall | on first use | each already has its own panel prompt; a first-open line each, later slices |
| `Tab` on the map (Ather / Athernyx) | the opening chain (The Dig) | Morel's `digFlip` hint already covers it |

## Notes for the build slice (s1+)

- **Speakers.** Morel for the pack, Journal, Skills, gun + ammo (Alex: Morel for pack + quests; the rest proposed: the gem is
  the in-world voice of "what the Alkin learned", so UI teaching fits that register, `morel-lines-script.md`: plain, never
  commands). Bonn for the tool dial (she hands the pruner). Chamomile for the map (her signed line). W8 alt: Bonn instead
  of Morel if lark wants the skill line in the forestry teacher's mouth. Greg stays out (he already carries Beat 1).
- **The "only quest".** At W4/W5 the journal must hold exactly one open line (the tour step to Bonn) and following it must
  drive the same `!` + trail the director already shows (M250/M350). Verify before W5 ships.
- **Lock = one input.** Build it once in the director (M251 s2 `tut-guide`), a `lock: { allow: code | selector }` on the beat;
  the page's key handler and pointer-lock both ask it first. Phone is gone (M305), pad is out of scope (M194 has no pad button).
- **Counts for lark:** W2, W4, W5, W6, W8, W10 (lead-in only), W11, W12 (maybe reuse) = up to 8 lines, plus 4 card labels
  (I, U, M, Hold R) which are functional UI.
