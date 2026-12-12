// ── THE GUIDED WALKTHROUGH'S LOCK-STEP (BETA M351 s1; plan docs/tutorial/m351-walkthrough-beats.md, Alex 12-01) ─────────────
// One reusable primitive: a BLOCK of steps, each with exactly ONE allowed input (a key, or a click on one named thing), at most one
// glow, at most one speaker line. Every other input is swallowed (walk-layer.tsx asks `decide` first, in the capture phase). The
// last step unlocks and the block is saved done in the tutorial's own record (Tut.walk, open.tutorial.v1), never again.
// KEEP THE LOCK (Alex 12-01, reversing the hub's Esc-ends default): Esc is swallowed like any other input; only the asked key /
// click completes a step. Safety instead: no block starts in a fight and one running lets go when a fight starts (walkGate), and
// W11, the one that fires IN a fight, pauses it (pausesFight).
// M351 s2: W6-W12 = five more blocks (dial, skills, map, gun, reload), each with its trigger in walkOwed (the page feeds it the
// world: the director's beat, the zone, a skill that just rose, the big one in reach, a dry clip). A later block is owed only to a
// keeper who had the first one (walk.pack done): an old save already past a trigger never gets it.
// ★ PURE. Lines = lark batch 12-01d MAIN (athernyx 8bb05b3, UNSIGNED; walkthrough.test reads them off the canon file).
import type { Tut } from './glade-tutorial'
import { MOREL_AMMO } from '../shared/morel-lines'

/** a thing a step may point at / accept a click on; walk-layer.tsx maps each to its DOM selector */
export type WalkTarget = 'advance' | 'journal-tab' | 'quest-line' | 'tool-dial' | 'skill-row' | 'hollow-legend'
export type WalkEvent = 'skin-full'
export type WalkBlockId = 'pack' | 'dial' | 'skills' | 'map' | 'gun' | 'reload' | 'skin'
export interface WalkStep {
  /** the beat id from the plan (W1, W2 ...) */
  id: string
  /** a key card (functional UI), drawn just above Morel's ammo counter (Alex 12-01). `{key}` = the key bound to `cardKey` */
  card?: string
  /** the action (its DEFAULT code) whose bound key fills `{key}` in the card */
  cardKey?: string
  speaker?: 'Morel' | 'Bonn' | 'Chamomile'
  line?: string
  /** the ONE thing lit */
  glow?: WalkTarget
  /** keys that complete the step. `pass` = the page still gets the key (I opens the pack itself); else it is consumed */
  keys: readonly string[]
  pass?: boolean
  /** M351 (Alex 12-02): keys that reach the page WITHOUT completing the step (F charges the skin; a tap or a short hold of it
   *  leaves the card up) */
  passKeys?: readonly string[]
  /** game events that complete the step (walk-layer.tsx maps each to its window event): 'skin-full' = a hold brought the Mana
   *  Skin to FULL (shared/use-skin-charge.ts SKIN_FULL_EVENT) */
  events?: readonly WalkEvent[]
  /** clicks that complete the step (the click itself still lands on its target) */
  clicks: readonly WalkTarget[]
}
export interface WalkBlock { id: WalkBlockId; steps: readonly WalkStep[]; sayAfter?: { speaker: 'Morel'; line: string }
  /** M351 s3 (Alex 12-01): this block fires IN a fight and PAUSES it (Hollows / champion frozen, no damage in or out) until done */
  pausesFight?: boolean
  /** M554 s7 (walk 8 N6): the screen must have been free this long (s) before the block starts: W6 came up the instant Bonn's talk
   *  closed, on top of her Hazel send (the quest line had just turned to Hazel's pad): two asks at once */
  settleS?: number }
/** M554 s7: how long the quest line's change after Bonn's send reads alone before W6's card comes (s) */
export const DIAL_SETTLE_S = 4
/** the block may start: the screen has been free (`ready`) for the block's settleS (`freeS` = seconds since it last became free) */
export const walkSettled = (b: WalkBlock, freeS: number | null): boolean => freeS !== null && freeS >= (b.settleS ?? 0)
/** the card as drawn: `{key}` -> the bound key's name */
export const cardText = (card: string, keyName: string) => card.replace('{key}', keyName)
/** Morel's line said after a block (HUD), `{key}` -> the bound key of the block's last step (the F line names the skin key) */
export const afterLine = (b: WalkBlock, keyName: (code: string) => string): string | null =>
  b.sayAfter ? cardText(b.sayAfter.line, keyName(b.steps[b.steps.length - 1]?.cardKey ?? '')) : null

export const ADVANCE_KEYS = ['KeyE', 'Enter', 'Space'] as const
export const WALK_LINES = {
  // Alex 12-01: a card is DATA: a template whose {key} is the key BOUND to the step's action (cardKey), so lark's reshaped cards
  // (lark 12-01d cards redone, athernyx 8b1cc15: key in quotes + what it does; the quoted key is ALWAYS the bound one)
  W1: 'Press "{key}" to open your pack',
  W2: 'Your pack keeps what you pick up, and what you find out along the way.',
  W4: 'This is where you keep track of what you are doing.',
  W5: 'Follow a quest and a trail lights the way. Try the one that is here.',
  W6: 'Click the glowing dial and you will see what your pruner is for.',   // Bonn; folds M194's TOOL_BEAT_LINES.mouse
  W7: 'Press "{key}" to open your skills',
  W8: 'That one just rose. Work at a thing and its skill grows, and better tools open up.',
  W9: 'Press "{key}" to open your map',
  W10: 'See that on your map? Hollow ground. It creeps if nobody pushes it back.',   // Chamomile, SIGNED spread.map.first (reused)
  // lark 12-01d amended (athernyx 67f6063, Alex): the card names the key BOUND to draw (R by default; a tap draws, a hold stows)
  W11card: 'Press "{key}" to draw your gun',
  W11: 'R draws your gun, and the number beside it counts your rounds.',
  W12card: 'Press "{key}" to reload',
  Fcard: 'Hold "{key}" for your mana skin',   // the F card (lark 8b1cc15; F is a HOLD in the build: shared/use-skin-charge.ts)
  F: '{key} raises your mana skin while you hold it, and it takes the hits before you do.',   // Morel after the F card (lark bd0500a, 12-01d MAIN, UNSIGNED)
  W12: MOREL_AMMO.empty,   // lark's reuse call: MAIN = the existing dry-clip line
} as const

/** W1-W5 (Alex's own sequence): Greg's send -> Press I -> the pack (Morel) -> the Journal tab glows -> Morel -> follow the one quest. */
export const WALK_PACK: WalkBlock = {
  id: 'pack',
  steps: [
    { id: 'W1', card: WALK_LINES.W1, cardKey: 'KeyI', keys: ['KeyI'], pass: true, clicks: [] },
    { id: 'W2', speaker: 'Morel', line: WALK_LINES.W2, keys: ADVANCE_KEYS, clicks: ['advance'] },
    { id: 'W3', glow: 'journal-tab', keys: ['KeyJ'], pass: true, clicks: ['journal-tab'] },
    { id: 'W4', speaker: 'Morel', line: WALK_LINES.W4, glow: 'quest-line', keys: ADVANCE_KEYS, clicks: ['advance'] },
    { id: 'W5', speaker: 'Morel', line: WALK_LINES.W5, glow: 'quest-line', keys: ADVANCE_KEYS, clicks: ['quest-line', 'advance'] },
  ],
}
/** W6 (folds M194): Bonn's pruner is in its socket; click its glowing dial (the click opens the tool panel, which clears M194). */
export const WALK_DIAL: WalkBlock = { id: 'dial', settleS: DIAL_SETTLE_S, steps: [
  { id: 'W6', speaker: 'Bonn', line: WALK_LINES.W6, glow: 'tool-dial', keys: [], clicks: ['tool-dial'] },
] }
/** W7-W8: the first skill XP. Press U (the pack opens on Skills), then Morel over the row that rose. */
export const WALK_SKILLS: WalkBlock = { id: 'skills', steps: [
  { id: 'W7', card: WALK_LINES.W7, cardKey: 'KeyU', keys: ['KeyU'], pass: true, clicks: [] },
  { id: 'W8', speaker: 'Morel', line: WALK_LINES.W8, glow: 'skill-row', keys: ADVANCE_KEYS, clicks: ['advance'] },
] }
/** W9-W10: in the Wilds after Chamomile's ask. Press M, then her signed line over the hollow ground's legend. */
export const WALK_MAP: WalkBlock = { id: 'map', steps: [
  { id: 'W9', card: WALK_LINES.W9, cardKey: 'KeyM', keys: ['KeyM'], pass: true, clicks: [] },
  { id: 'W10', speaker: 'Chamomile', line: WALK_LINES.W10, glow: 'hollow-legend', keys: ADVANCE_KEYS, clicks: ['advance'] },
] }
/** W11 (Alex 12-01): the FIRST DAMAGE taken, nothing in hand. The fight PAUSES under the card; R draws (the page gets it) and the
 *  fight resumes at once; Morel's line on the rounds is said after, in the HUD (it never holds the keeper in a live fight). */
export const WALK_GUN: WalkBlock = { id: 'gun', pausesFight: true, sayAfter: { speaker: 'Morel', line: WALK_LINES.W11 }, steps: [
  { id: 'W11', card: WALK_LINES.W11card, cardKey: 'KeyR', keys: ['KeyR'], pass: true, clicks: [] },
] }
/** the F mana skin card (plan's 'later' list: first hit taken in the Wilds; Alex 12-01: on the NEXT hit after W11 is done, never
 *  stacked). Card only (no speaker line ruled); it keeps the no-lock-in-a-fight rule (shows once it is over). */
export const WALK_SKIN: WalkBlock = { id: 'skin', sayAfter: { speaker: 'Morel', line: WALK_LINES.F }, steps: [
  // Alex 12-02: the card completes ONLY at FULL charge (the full-charge cue), never on the F press: F reaches the page, a tap / short hold leaves the card up
  { id: 'F1', card: WALK_LINES.Fcard, cardKey: 'KeyF', keys: [], passKeys: ['KeyF'], events: ['skin-full'], clicks: [] },
] }
/** W12: the first dry clip. E reloads (the page gets it). */
export const WALK_RELOAD: WalkBlock = { id: 'reload', steps: [
  { id: 'W12', card: WALK_LINES.W12card, cardKey: 'KeyE', speaker: 'Morel', line: WALK_LINES.W12, keys: ['KeyE'], pass: true, clicks: [] },
] }
export const WALK_BLOCKS: Readonly<Record<WalkBlockId, WalkBlock>> = { pack: WALK_PACK, dial: WALK_DIAL, skills: WALK_SKILLS, map: WALK_MAP, gun: WALK_GUN, reload: WALK_RELOAD, skin: WALK_SKIN }

export type WalkInput = { kind: 'key'; code: string } | { kind: 'click'; hit: WalkTarget | null } | { kind: 'event'; name: WalkEvent }
/** what the lock does with one input at step `i`:
 *  next = the step is done (`i + 1`, or the block is done when that runs off the end) · end = (unused since Alex 12-01 kept the lock: Esc is swallowed) ·
 *  block = swallowed. `pass` = the page / the clicked thing still gets the input. */
export interface WalkVerdict { to: 'next' | 'end' | 'block'; pass: boolean }
export function decide(block: WalkBlock, i: number, input: WalkInput): WalkVerdict {
  const s = block.steps[i]
  if (!s) return { to: 'block', pass: true }   // no step (already over): the lock is not on
  if (input.kind === 'key') {
    if (s.keys.includes(input.code)) return { to: 'next', pass: !!s.pass }
    return { to: 'block', pass: !!s.passKeys?.includes(input.code) }
  }
  if (input.kind === 'event') return { to: s.events?.includes(input.name) ? 'next' : 'block', pass: true }   // an event is never swallowed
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
export const WALK_IDS: readonly WalkBlockId[] = ['pack', 'dial', 'skills', 'map', 'gun', 'reload', 'skin']

/** What the page sees (twice a second): the director's beat, the zone, and the world facts the later triggers need. */
export interface WalkCtx {
  beat: string | null
  zone: 'glade' | 'wilds' | 'plot' | 'other'
  /** a skill's XP rose this session (W7) */
  risen: boolean
  /** the keeper took damage since the last look (W11 on the first, the F card on a later one) */
  hurt: boolean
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
  if (owe('gun', c.zone === 'wilds' && c.hurt && c.handsFree)) return 'gun'   // Alex 12-01: the first damage taken
  // the F card: a hit W11 did not take (W11 owed wins the line above, and holds latched until done: never stacked)
  if (owe('skin', c.zone === 'wilds' && c.hurt)) return 'skin'
  if (owe('map', c.zone === 'wilds' && t.m70 !== 'none')) return 'map'
  if (owe('skills', c.risen)) return 'skills'
  return null
}
/** A block once owed holds until it is saved done: its own first step can end its trigger (W11's R puts a gun in hand, so 'hands
 *  free' goes false), and dropping it then cut the block off before Morel's line (prod m351 check 12-01). */
export const walkNext = (t: Tut | null, prev: WalkBlockId | null, c: WalkCtx): WalkBlockId | null =>
  prev && t && !walkDone(t, prev) ? prev : walkOwed(t, c)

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
/** The layer's move each render: 'start' a block (screen free, no fight), 'drop' a running one (a fight started), else 'hold'.
*  `pauses` = the block pauses the fight itself (W11): it starts in one and is never let go for one. */
export const walkGate = (o: { owed: boolean; running: boolean; ready: boolean; calm: boolean; pauses?: boolean }): 'start' | 'drop' | 'hold' =>
  !o.owed ? 'hold' : o.running ? (o.calm || o.pauses ? 'hold' : 'drop') : o.ready && (o.calm || o.pauses) ? 'start' : 'hold'
