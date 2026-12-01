// ── THE GUIDED WALKTHROUGH'S LOCK-STEP (BETA M351 s1; plan docs/tutorial/m351-walkthrough-beats.md, Alex 12-01) ─────────────
// One reusable primitive: a BLOCK of steps, each with exactly ONE allowed input (a key, or a click on one named thing), at most one
// glow, at most one speaker line. Every other input is swallowed (walk-layer.tsx asks `decide` first, in the capture phase). The
// last step unlocks and the block is saved done in the tutorial's own record (Tut.walk, open.tutorial.v1), never again.
// Esc during a lock ENDS the block (unlocks, saved done): a stuck newborn is never trapped (hub call 12-01, Alex may overrule).
// W6-W12 are DATA later: a new block here + its trigger in tutorial-script.ts.
// ★ PURE. Lines = lark batch 12-01d MAIN (athernyx 8bb05b3, UNSIGNED; walkthrough.test reads them off the canon file).
import type { Tut } from './glade-tutorial'

/** a thing a step may point at / accept a click on; walk-layer.tsx maps each to its DOM selector */
export type WalkTarget = 'advance' | 'journal-tab' | 'quest-line'
export type WalkBlockId = 'pack'
export interface WalkStep {
  /** the beat id from the plan (W1, W2 ...) */
  id: string
  /** a key card in the centre (functional UI) */
  card?: string
  speaker?: 'Morel'
  line?: string
  /** the ONE thing lit */
  glow?: WalkTarget
  /** keys that complete the step. `pass` = the page still gets the key (I opens the pack itself); else it is consumed */
  keys: readonly string[]
  pass?: boolean
  /** clicks that complete the step (the click itself still lands on its target) */
  clicks: readonly WalkTarget[]
}
export interface WalkBlock { id: WalkBlockId; steps: readonly WalkStep[] }

export const ADVANCE_KEYS = ['KeyE', 'Enter', 'Space'] as const
export const WALK_LINES = {
  W1: 'Press I',
  W2: 'Your pack keeps what you pick up, and what you find out along the way.',
  W4: 'This is where you keep track of what you are doing.',
  W5: 'Follow a quest and a trail lights the way. Try the one that is here.',
} as const

/** W1-W5 (Alex's own sequence): Greg's send -> Press I -> the pack (Morel) -> the Journal tab glows -> Morel -> follow the one quest. */
export const WALK_PACK: WalkBlock = {
  id: 'pack',
  steps: [
    { id: 'W1', card: WALK_LINES.W1, keys: ['KeyI'], pass: true, clicks: [] },
    { id: 'W2', speaker: 'Morel', line: WALK_LINES.W2, keys: ADVANCE_KEYS, clicks: ['advance'] },
    { id: 'W3', glow: 'journal-tab', keys: ['KeyJ'], pass: true, clicks: ['journal-tab'] },
    { id: 'W4', speaker: 'Morel', line: WALK_LINES.W4, glow: 'quest-line', keys: ADVANCE_KEYS, clicks: ['advance'] },
    { id: 'W5', speaker: 'Morel', line: WALK_LINES.W5, glow: 'quest-line', keys: ADVANCE_KEYS, clicks: ['quest-line', 'advance'] },
  ],
}
export const WALK_BLOCKS: Readonly<Record<WalkBlockId, WalkBlock>> = { pack: WALK_PACK }

export type WalkInput = { kind: 'key'; code: string } | { kind: 'click'; hit: WalkTarget | null }
/** what the lock does with one input at step `i`:
 *  next = the step is done (`i + 1`, or the block is done when that runs off the end) · end = Esc, the block ends now ·
 *  block = swallowed. `pass` = the page / the clicked thing still gets the input. */
export interface WalkVerdict { to: 'next' | 'end' | 'block'; pass: boolean }
export function decide(block: WalkBlock, i: number, input: WalkInput): WalkVerdict {
  const s = block.steps[i]
  if (!s) return { to: 'block', pass: true }   // no step (already over): the lock is not on
  if (input.kind === 'key') {
    if (input.code === 'Escape') return { to: 'end', pass: false }
    if (s.keys.includes(input.code)) return { to: 'next', pass: !!s.pass }
    return { to: 'block', pass: false }
  }
  if (input.hit && s.clicks.includes(input.hit)) return { to: 'next', pass: input.hit !== 'advance' }
  return { to: 'block', pass: false }
}
/** the step after a verdict, or null when the block is over (done, or ended by Esc) */
export const stepAfter = (block: WalkBlock, i: number, v: WalkVerdict): number | null =>
  v.to === 'end' ? null : v.to === 'next' ? (i + 1 < block.steps.length ? i + 1 : null) : i

/** the block is saved done (same object when nothing changes) */
export const walkDone = (t: Tut | null, id: WalkBlockId): boolean => !!t?.walk?.[id]
export const markWalkDone = (t: Tut, id: WalkBlockId): Tut => (t.walk?.[id] === 'done' ? t : { ...t, walk: { ...t.walk, [id]: 'done' } })
export const WALK_IDS: readonly WalkBlockId[] = ['pack']
