// ── GREG FOLDS THE KEEPER'S GARDEN, the spine's act 6 lines (+ act 7's by-the-way) (BETA M402 s6) ───────────────────────
// ★ SIGNED by Alex 12-03 eve: CANON/game/shimmer-lines-batch-2026-12-03k.md (lark 12-03k), WORD FOR WORD, every line MAIN
// (P1 MAIN for greg.t7.btw.2: Greg NAMES Lingston). Rulings in it: Lamps Out is CUT, so Greg hands the starter draughts, the
// bundle and the alchemy basics at the fold (6.1b). `{GARDEN_COST}` = garden-fold.ts FOLD_COST (100, Jin's number).
// The grimoire (6.3), the seeds (6.4) and greg.bed.1-2 (6.5) are the M282 lines already shipped (glade-tutorial-lines.ts): the
// spine reuses that chain. Test: shared/spine.test.ts reads the canon file and diffs every id here.

export const GARDEN_COST = 100

/** 6.1 [trigger: greg.t5.back.2 finished; under the spine: E at Greg in act 6] */
export const FOLD_SCENE = 'Greg draws a line in the air with two fingers, and the air folds open on a small green pocket in the cloud.'
/** 6.1b [trigger: greg.t6.fold.3 finished] */
export const GIFT_SCENE = 'Greg hands over a few small bottles and a bundle tied with cord.'

export const FOLD_LINES: Readonly<Record<string, string>> = {
  'greg.t6.fold.1': 'A corner of the Ather, folded just for you.',
  'greg.t6.fold.2': `Ground costs grey matter, ${GARDEN_COST} for the first. I will take it from what you carry.`,
  'greg.t6.fold.3': 'Grow what you know and the ground grows with you.',
  'greg.t6.gift.1': 'A few draughts, for the next time something bites.',
  'greg.t6.gift.2': "And this. Bits and pieces you'll want soon. Trust me.",
  'greg.t6.gift.3': 'And the basics for alchemy. Set them down on your ground.',
  'greg.t6.gift.4': "Desk first, always. The rest you'll learn by doing.",
  'greg.t6.table.1': 'That is your planning table. Plan a pad there and it goes down on your ground.',
  'greg.t6.bed.3': 'Whatever blooms is free to wander. The bed only remembers.',
  'greg.t6.close': 'That is your garden, Keeper. Look after it.',
  'greg.t7.btw.1': 'Oh, by the way. What you gather here is worth something to others.',
  'greg.t7.btw.2': 'Lingston is where the Ather Trading Co. does its trade. Benji and Wend run it, and they pay in Marks.',
  'greg.t7.btw.3': 'Pay them a visit when you have a bag worth showing.',
}

/** the fold talk (before the M282 grimoire chain): 6.1, 6.1b, 6.2 */
export const FOLD_SCRIPT = ['greg.t6.fold.1', 'greg.t6.fold.2', 'greg.t6.fold.3', 'greg.t6.gift.1', 'greg.t6.gift.2', 'greg.t6.gift.3', 'greg.t6.gift.4', 'greg.t6.table.1'] as const
/** the close (after greg.bed.2): 6.5's new line, 6.6, then act 7's by-the-way (7.1) */
export const CLOSE_SCRIPT = ['greg.t6.bed.3', 'greg.t6.close', 'greg.t7.btw.1', 'greg.t7.btw.2', 'greg.t7.btw.3'] as const
