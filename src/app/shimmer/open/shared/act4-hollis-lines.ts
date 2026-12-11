// ── ACT 4, RUNE HOLD: Hollis first, then the old gate (BETA M523 s3) ───────────────────────────────────────────────────
// ★ SIGNED by Alex 12-10 (athernyx d8a63b3), MAIN lines, WORD FOR WORD:
//   CANON/game/shimmer-lines-batch-2026-12-10a.md › F3 (the act-4 tracker lines, the HUD shows them without 'QUEST: ')
//   CANON/game/shimmer-lines-batch-2026-12-10c.md › (a) the talk + (b) the repeat bark (Hollis, a newborn keeper on act 4)
// Alex 12-10: the talk is TALK ONLY (the cell-housing order does not open from it). Line 4 shown = the Hollis step is done
// (spine.ts › metHollis), the tracker turns to the gate. Test: shared/act4-hollis-lines.test.ts reads both canon files.

/** act4:quest-hollis: from the end of T10 until Hollis's talk reaches line 4 (marker = the manatech shop) */
export const ACT4_QUEST_HOLLIS = "Go to Hollis's manatech shop."
/** act4:quest-gate: after it, until the keeper goes through (marker = the old gate in the square) */
export const ACT4_QUEST_GATE = 'Take the old gate in the square.'
/** BETA M536 (walk 4 N1): act 4 after THE SPLIT's main line (T13 'Take care.': 'The arch brightens. Past it, the way on.'), the
 *  marker on Greg's garden gate. The STEP is ruled (12-03i T13 trigger: Greg's garden gate opens, the keeper goes on toward Gale
 *  Haven; CANON_GAPS (4): Greg's garden gate is the way on toward Gale Haven). WORDS: lark 12-10d E (SIGNED Alex 12-10, MAIN):
 *  'arch', the thing T11/T13 put on screen (the walk lost the keeper on an arch not in view). Test: shared/lines-12-10d.test.ts. */
export const ACT4_QUEST_ARCH = "Go through the arch in Greg's garden."   // lark 12-10d E act4:quest-arch (signed MAIN)
/** BETA M549: a goodbye at THE SPLIT before the tour leaves Greg not done: the tracker goes back to him. No new words: the signed
 *  `quest.b1.step.greg` (CANON/game/shimmer-lines-batch-2026-11-25a.md, glade-tutorial-lines.ts). ACT4_QUEST_ARCH is no longer
 *  shown (the 'main' leg is not committed since M549). Test: shared/spine.test.ts diffs it against the glade line table. */
export const ACT4_QUEST_GREG = 'Talk to Greg.'

/** act4:hollis-talk, the 12-10c [SCENE:] box (shown in his talk box over the choice, as his shop scenes are) */
export const ACT4_HOLLIS_SCENE = 'He looks up from a casing, lens still screwed into one eye.'
/** the keeper's choice (the script's `>` line), shown as the answer button */
export const ACT4_HOLLIS_ASK = 'Veyra says the ship needs a part.'
/** Hollis's four lines, in order; the last one shown sets the gate quest */
export const ACT4_HOLLIS_TALK: readonly string[] = [
  'The ship. Right. First it wants a cell housing, and I make those to order.',
  "It costs Marks. Some jobs want materials I can't get, so you'd bring those too.",
  "Past that, I can't manage a ship alone. The parts are sold in Gale Haven, at the Sky Port.",
  'The old gate in the square is the short way. Go on.',
]
/** act4:hollis-bark: talking to him again after the talk, while the ship-repair order is not open */
export const ACT4_HOLLIS_BARK = "Gale Haven, the Sky Port. Old gate in the square. I've work to do."

/** which act-4 Hollis lines a door-open plays: the talk (once, until line 4), the repeat bark after it, or neither (his shop as
 *  ever). Only on the spine's act 4 and only while the repair order is off (`repairStep === 'off'`): with the order open his
 *  signed shop scenes play instead. */
export function act4Hollis(sp: { act: number; hollis: boolean; glade: boolean } | null, repairStep: string): 'talk' | 'bark' | null {
  if (!sp || sp.act !== 4 || repairStep !== 'off') return null
  if (!sp.hollis) return sp.glade ? null : 'talk'
  return 'bark'
}
