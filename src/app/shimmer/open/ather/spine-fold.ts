// ── THE SPINE'S ACT 6: GREG FOLDS THE KEEPER'S GARDEN (BETA M402 s6; behind ?spine=1) ───────────────────────────────────
// Under the spine (shared/spine.ts act 6), E at Greg in the Glade walks the 12-03k fold in front of the M282 chain it reuses:
//   fold  greg.t6.fold.1-3 (the fold is paid on the way to .3: garden-fold.ts's Tut.folded + garden 'owed', so the map lists
//         the garden, M403) · gifts on the way to greg.t6.gift.1 (draughts + the bundle + the alchemy basics, ONCE: Spine.gifted)
//         · gift.1-4 · greg.t6.table.1, then "And then?" runs the shipped M282 chain: greg.grimoire.1-4 (the tablet's pedestal
//         into the bag) -> greg.seeds (the pick panel) -> greg.bed.1-2 (the spirit planter into the bag)
//   close greg.t6.bed.3 · greg.t6.close (answered = Spine.told: the marker walks the garden pieces) · greg.t7.btw.1-3 (Greg
//         names Lingston) · "To my garden" (FOLD_TEXT.go, signed 11-24b) takes the keeper home.
// Act 6 closes in the garden: the marker on the planning table, then the grimoire tablet, then the spirit planter (spine.ts
// reachPiece); then spine.advance(s, 6) opens act 7.
// ★ PURE. Commits happen in a PICK. Without the flag none of this is read: the live fold (garden-fold.ts foldNode) is untouched.
import type { TalkNode } from '../shared/npc-talk'
import { ANSWERS } from './greg-talk'
import { FOLD_COST, FOLD_TEXT } from './garden-fold'
import type { Tut } from './glade-tutorial'
import type { Spine } from '../shared/spine'
import { M70_GIFT } from './first-settlement'
import { ALC_SET_ITEMS } from './m70-alchemist'
import { CLOSE_SCRIPT, FOLD_LINES, FOLD_SCENE, FOLD_SCRIPT, GIFT_SCENE } from '../shared/spine-fold-lines'

export type SFoldSeg = 'fold' | 'close'
export interface SFoldCursor { seg: SFoldSeg; i: number }
/** moving onto greg.t6.fold.3 pays the fold ("I will take it from what you carry" answered) */
export const FOLD_PAY_AT = 2
/** moving onto greg.t6.gift.1 hands the starter gifts (12-03k 6.1b trigger: greg.t6.fold.3 finished) */
export const GIFT_AT = 3
/** greg.t6.table.1, the fold talk's last line (a re-talk with the grimoire still owed opens here) */
export const TABLE_AT = FOLD_SCRIPT.length - 1
/** moving onto greg.t7.btw.1 (greg.t6.close answered) = the talk is told */
export const TOLD_AT = 2

/** 12-03k 6.1b, the three starter gifts, EXISTING item ids (no new ones): the draughts = M70's Health Salve ×3 (first-settlement.ts
 *  M70_POTIONS), the bundle = M70_PACK (planks, bricks, seeds, bait), the alchemy basics = the M70 alchemy set (m70-alchemist.ts
 *  ALC_SET_ITEMS, Desk first). Handed together or not at all, once (Spine.gifted). */
export const FOLD_GIFT: readonly { id: string; n: number }[] = [...M70_GIFT, ...ALC_SET_ITEMS.map(id => ({ id, n: 1 }))]

/** how near (m) a garden piece counts as reached when the marker is on it */
export const PIECE_REACH = 3.5

/** The fold under the spine: never twice; spends FOLD_COST from what the keeper carries (never below 0: Jin's call, a keeper on
 *  the spine is not refused, 12-03k has no refusal line). The garden is 'owed' (walk in: tutorial-script beat 24). */
export function spineFoldPay(t: Tut, grey: number): { t: Tut; grey: number } | null {
  if (t.folded) return null
  return { t: { ...t, folded: true, ...(t.live ? { garden: 'owed' as const } : {}) }, grey: Math.max(0, Math.floor(grey) - FOLD_COST) }
}

/** Where E at Greg starts under the spine (null = not act 6's: the caller runs his usual talk, incl. the M282 chain). */
export function spineFoldStart(s: Spine | null, t: Tut): SFoldCursor | null {
  if (!s || s.done || s.act !== 6 || s.told) return null
  if (!t.folded) return { seg: 'fold', i: 0 }
  if (!s.gifted) return { seg: 'fold', i: GIFT_AT - 1 }   // walked off after the fold: fold.3, then the gifts
  if (t.live && !t.gifts.includes('grimoire')) return { seg: 'fold', i: TABLE_AT }   // the table line, then the grimoire
  if (t.bed === 'done') return { seg: 'close', i: 0 }
  return null   // mid M282 chain (seeds / bed): tutStart carries it, and greg.bed.2 hands back here (afterBed)
}

export interface SFoldActs {
  /** pay the fold (spineFoldPay + save garden grey and tutorial) */
  pay: () => void
  /** hand the starter gifts once (Spine.gifted is the guard); false = the bag could not take them (the talk stays put) */
  gifts: () => boolean
  /** greg.t6.close answered: Spine.told */
  told: () => void
  go: (c: SFoldCursor | null) => void
  /** after greg.t6.table.1: into the M282 chain (greg.grimoire.1) */
  chain: () => void
  /** through the garden's gate: home */
  home: () => void
}

const scriptOf = (seg: SFoldSeg): readonly string[] => (seg === 'fold' ? FOLD_SCRIPT : CLOSE_SCRIPT)
/** the line id at a cursor (clamped) */
export const sfoldId = (c: SFoldCursor) => { const sc = scriptOf(c.seg); return sc[Math.max(0, Math.min(c.i, sc.length - 1))] }

export function spineFoldNode(c: SFoldCursor, act: SFoldActs): TalkNode {
  const sc = scriptOf(c.seg), k = Math.max(0, Math.min(c.i, sc.length - 1)), line = FOLD_LINES[sc[k]]
  const scene = c.seg === 'fold' && k === 0 ? FOLD_SCENE : c.seg === 'fold' && k === GIFT_AT ? GIFT_SCENE : undefined
  if (k === sc.length - 1) {
    return c.seg === 'fold'
      ? { line, scene, options: [{ label: ANSWERS.more, pick: () => act.chain() }] }
      : { line, scene, options: [{ label: FOLD_TEXT.go, pick: () => { act.go(null); act.home() } }] }
  }
  return { line, scene, options: [{ label: ANSWERS.more, pick: () => spineFoldNext({ seg: c.seg, i: k }, act) }] }
}

/** "And then?" on `c`: commit what the NEXT line means, then move to it */
export function spineFoldNext(c: SFoldCursor, act: SFoldActs): void {
  const next = c.i + 1
  if (next >= scriptOf(c.seg).length) return
  if (c.seg === 'fold' && next === FOLD_PAY_AT) act.pay()
  if (c.seg === 'fold' && next === GIFT_AT && !act.gifts()) return
  if (c.seg === 'close' && next === TOLD_AT) act.told()
  act.go({ seg: c.seg, i: next })
}
