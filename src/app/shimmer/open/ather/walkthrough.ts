// ── THE GUIDED WALKTHROUGH'S LOCK-STEP (BETA M351 s1; plan docs/tutorial/m351-walkthrough-beats.md, Alex 12-01) ─────────────
// One reusable primitive: a BLOCK of steps, each with exactly ONE allowed input (a key, or a click on one named thing), at most one
// glow, at most one speaker line. Every other input is swallowed (walk-layer.tsx asks `decide` first, in the capture phase). The
// last step unlocks and the block is saved done in the tutorial's own record (Tut.walk, open.tutorial.v1), never again.
// Esc during a lock ENDS the block (unlocks, saved done): a stuck newborn is never trapped (hub call 12-01, Alex may overrule).
// M351 s2: W6-W12 = five more blocks (dial, skills, map, gun, reload), each with its trigger in walkOwed (the page feeds it the
// world: the director's beat, the zone, a skill that just rose, the big one in reach, a dry clip). A later block is owed only to a
// keeper who had the first one (walk.pack done): an old save already past a trigger never gets it.
// ★ PURE. Lines = lark batch 12-01d MAIN (athernyx 8bb05b3, UNSIGNED; walkthrough.test reads them off the canon file).
import type { Tut } from './glade-tutorial'
import { MOREL_AMMO } from '../shared/morel-lines'

/** a thing a step may point at / accept a click on; walk-layer.tsx maps each to its DOM selector */
export type WalkTarget = 'advance' | 'journal-tab' | 'quest-line' | 'tool-dial' | 'skill-row' | 'hollow-legend'
export type WalkBlockId = 'pack' | 'dial' | 'skills' | 'map' | 'gun' | 'reload'
export interface WalkStep {
  /** the beat id from the plan (W1, W2 ...) */
  id: string
  /** a key card in the centre (functional UI) */
  card?: string
  speaker?: 'Morel' | 'Bonn' | 'Chamomile'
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
  W6: 'Click the glowing dial and you will see what your pruner is for.',   // Bonn; folds M194's TOOL_BEAT_LINES.mouse
  W7: 'Press U',
  W8: 'That one just rose. Work at a thing and its skill grows, and better tools open up.',
  W9: 'Press M',
  W10: 'See that on your map? Hollow ground. It creeps if nobody pushes it back.',   // Chamomile, SIGNED spread.map.first (reused)
  // ⚠ lark's card MAIN is `Hold R`, but in the build a HOLD of R stows (shared/stance.ts holdR) and a TAP draws: the functional
  //   label says what works. Flagged for @lark.
  W11card: 'Press R',
  W11: 'R draws your gun, and the number beside it counts your rounds.',
  W12card: 'Press E',
  W12: MOREL_AMMO.empty,   // lark's reuse call: MAIN = the existing dry-clip line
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
/** W6 (folds M194): Bonn's pruner is in its socket; click its glowing dial (the click opens the tool panel, which clears M194). */
export const WALK_DIAL: WalkBlock = { id: 'dial', steps: [
  { id: 'W6', speaker: 'Bonn', line: WALK_LINES.W6, glow: 'tool-dial', keys: [], clicks: ['tool-dial'] },
] }
/** W7-W8: the first skill XP. Press U (the pack opens on Skills), then Morel over the row that rose. */
export const WALK_SKILLS: WalkBlock = { id: 'skills', steps: [
  { id: 'W7', card: WALK_LINES.W7, keys: ['KeyU'], pass: true, clicks: [] },
  { id: 'W8', speaker: 'Morel', line: WALK_LINES.W8, glow: 'skill-row', keys: ADVANCE_KEYS, clicks: ['advance'] },
] }
/** W9-W10: in the Wilds after Chamomile's ask. Press M, then her signed line over the hollow ground's legend. */
export const WALK_MAP: WalkBlock = { id: 'map', steps: [
  { id: 'W9', card: WALK_LINES.W9, keys: ['KeyM'], pass: true, clicks: [] },
  { id: 'W10', speaker: 'Chamomile', line: WALK_LINES.W10, glow: 'hollow-legend', keys: ADVANCE_KEYS, clicks: ['advance'] },
] }
/** W11: the big one in reach, nothing in hand. R draws (the page gets it), then Morel on the rounds. */
export const WALK_GUN: WalkBlock = { id: 'gun', steps: [
  { id: 'W11', card: WALK_LINES.W11card, keys: ['KeyR'], pass: true, clicks: [] },
  { id: 'W11b', speaker: 'Morel', line: WALK_LINES.W11, keys: ADVANCE_KEYS, clicks: ['advance'] },
] }
/** W12: the first dry clip. E reloads (the page gets it). */
export const WALK_RELOAD: WalkBlock = { id: 'reload', steps: [
  { id: 'W12', card: WALK_LINES.W12card, speaker: 'Morel', line: WALK_LINES.W12, keys: ['KeyE'], pass: true, clicks: [] },
] }
export const WALK_BLOCKS: Readonly<Record<WalkBlockId, WalkBlock>> = { pack: WALK_PACK, dial: WALK_DIAL, skills: WALK_SKILLS, map: WALK_MAP, gun: WALK_GUN, reload: WALK_RELOAD }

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
/** W6 folds M194: the dial block done = the tool beat done too (Esc included: the dial stops glowing) */
export const markWalkDone = (t: Tut, id: WalkBlockId): Tut => (t.walk?.[id] === 'done' && (id !== 'dial' || t.dial === 'done') ? t
  : { ...t, walk: { ...t.walk, [id]: 'done' }, ...(id === 'dial' ? { dial: 'done' as const } : {}) })
export const WALK_IDS: readonly WalkBlockId[] = ['pack', 'dial', 'skills', 'map', 'gun', 'reload']

/** What the page sees (twice a second): the director's beat, the zone, and the world facts the later triggers need. */
export interface WalkCtx {
  beat: string | null
  zone: 'glade' | 'wilds' | 'plot' | 'other'
  /** a skill's XP rose this session (W7) */
  risen: boolean
  /** within reach of the big one (W11) */
  nearBig: boolean
  /** nothing in hand (W11) */
  handsFree: boolean
  /** a gun out, its clip empty (W12) */
  dry: boolean
}
/** The block owed NOW, or null. W1-W5 = the director's 'walk' beat. The rest only for a live keeper still in First Steps who had
 *  W1-W5 (an old save past a trigger skips the block), each once. Order = which one wins when two are due at once. */
export function walkOwed(t: Tut | null, c: WalkCtx): WalkBlockId | null {
  if (!t || !t.live) return null
  if (c.beat === 'walk') return walkDone(t, 'pack') ? null : 'pack'
  if (t.fs === 'done' || !walkDone(t, 'pack')) return null
  const owe = (id: WalkBlockId, when: boolean) => when && !walkDone(t, id)
  if (owe('dial', c.beat === 'dial' && t.dial !== 'done' && t.gifts.includes('pruner'))) return 'dial'   // Bonn's pruner (not a spike first)
  if (owe('reload', c.zone === 'wilds' && t.m70 === 'open' && c.dry)) return 'reload'
  if (owe('gun', c.zone === 'wilds' && c.beat === 'bigone' && c.nearBig && c.handsFree)) return 'gun'
  if (owe('map', c.zone === 'wilds' && t.m70 !== 'none')) return 'map'
  if (owe('skills', c.risen)) return 'skills'
  return null
}
/** A block once owed holds until it is saved done: its own first step can end its trigger (W11's R puts a gun in hand, so 'hands
 *  free' goes false), and dropping it then cut the block off before Morel's line (prod m351 check 12-01). */
export const walkNext = (t: Tut | null, prev: WalkBlockId | null, c: WalkCtx): WalkBlockId | null =>
  prev && t && !walkDone(t, prev) ? prev : walkOwed(t, c)
/** within this many metres of the big one = "in reach" (W11): close enough to see it, before its fight starts */
export const BIG_REACH_M = 45

// ── M351 s3 SAFETY: NO LOCK IN A FIGHT (hub call 12-01). The world does not pause under a block, so a locked newborn could be hit
// while it cannot move. A block never STARTS while a fight is on, and one that is running when a fight starts lets go (not saved
// done: it is still owed and starts again from its first step once the fight has been over WALK_CALM_S). Owed blocks wait.
/** What the combat layer knows about a fight, in seconds (performance.now()/1000). */
export interface FightFacts {
  /** the keeper was hurt / hit a Hollow at (seconds) */
  hurtAt: number; hitAt: number
  /** Hollows not wandering (chasing, winding up, lunging ...) right now */
  engaged: number
  /** a node champion's bars are up near you */
  champ: boolean
}
/** a fight's last sign (seconds): now while Hollows are on you or a champion is up, else the last hurt / hit */
export const fightLastAt = (f: FightFacts | null, nowS: number): number =>
  !f ? -Infinity : f.engaged > 0 || f.champ ? nowS : Math.max(f.hurtAt, f.hitAt)
/** out of a fight this long before a block may start */
export const WALK_CALM_S = 4
/** the block may run: nothing else has the screen AND no fight in the last WALK_CALM_S */
export const walkCalm = (f: FightFacts | null, nowS: number): boolean => nowS - fightLastAt(f, nowS) >= WALK_CALM_S
/** The layer's move each render: 'start' a block (screen free, no fight), 'drop' a running one (a fight started), else 'hold'. */
export const walkGate = (o: { owed: boolean; running: boolean; ready: boolean; calm: boolean }): 'start' | 'drop' | 'hold' =>
  !o.owed ? 'hold' : o.running ? (o.calm ? 'hold' : 'drop') : o.ready && o.calm ? 'start' : 'hold'
