// M376 (Alex 12-02 doodle): the phone hand sorted into groups of three. Presentation only: it
// reorders what the player sees, never the hand the engine holds (indices stay the engine's).
//
// Uses the game's own set rule (engine classifySet: Triad / Spectrum). Complete sets come
// first, best points first; the rest are packed by element + rune (both sets need the same
// element and rune, so those are the cards that can still become a set), into exactly
// ceil(n / 3) groups so 8 cards always read as 3 + 3 + 2.

import type { Card, Element } from './data'
import { classifySet } from './engine'

const ELEMENT_ORDER: Element[] = ['Mana', 'Storm', 'Earth', 'Water']

export interface HandGroup {
  /** engine hand indices, in display order (back card first, front card last) */
  idx: number[]
  /** set type when these three already form a valid set */
  set: 'triad' | 'spectrum' | null
}

function bestSets(cards: Card[], pool: number[]): { sets: { idx: number[]; type: 'triad' | 'spectrum'; points: number }[]; points: number } {
  let best: { sets: { idx: number[]; type: 'triad' | 'spectrum'; points: number }[]; points: number } = { sets: [], points: 0 }
  if (pool.length < 3) return best
  const [first, ...rest] = pool
  // either `first` is in no set...
  const skip = bestSets(cards, rest)
  if (skip.points > best.points) best = skip
  // ...or it is in one with two later cards
  for (let j = 0; j < rest.length; j++) {
    for (let k = j + 1; k < rest.length; k++) {
      const s = classifySet(cards[first], cards[rest[j]], cards[rest[k]])
      if (!s) continue
      const left = rest.filter((_, x) => x !== j && x !== k)
      const sub = bestSets(cards, left)
      const pts = s.points + sub.points
      if (pts > best.points) best = { sets: [{ idx: [first, rest[j], rest[k]], type: s.type, points: s.points }, ...sub.sets], points: pts }
    }
  }
  return best
}

const keyOf = (c: Card) => `${ELEMENT_ORDER.indexOf(c.element)}|${c.rune}`

export function groupHandInThrees(hand: Card[], only?: number[]): HandGroup[] {
  const pool = only ?? hand.map((_, i) => i)
  if (pool.length === 0) return []
  const maxGroups = Math.ceil(pool.length / 3)
  const found = bestSets(hand, pool)
  const groups: HandGroup[] = found.sets
    .sort((a, b) => b.points - a.points)
    .map(s => ({ idx: [...s.idx].sort((a, b) => hand[a].spirit.localeCompare(hand[b].spirit) || a - b), set: s.type }))
  const used = new Set(groups.flatMap(g => g.idx))
  // the rest: buckets of the same element + rune, biggest first
  const buckets = new Map<string, number[]>()
  for (const i of pool) {
    if (used.has(i)) continue
    const k = keyOf(hand[i])
    buckets.set(k, [...(buckets.get(k) ?? []), i])
  }
  const order = [...buckets.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
  const open: number[][] = []
  const roomOf = (g: number[]) => 3 - g.length
  for (const [, raw] of order) {
    const b = [...raw].sort((x, y) => hand[x].spirit.localeCompare(hand[y].spirit) || x - y)
    while (b.length >= 3 && groups.length + open.length < maxGroups) open.push(b.splice(0, 3))
    if (b.length === 0) continue
    // best fit: the open group with the least room that still takes the whole bucket
    const fit = open.filter(g => roomOf(g) >= b.length).sort((x, y) => roomOf(x) - roomOf(y))[0]
    if (fit) { fit.push(...b); continue }
    if (groups.length + open.length < maxGroups) { open.push(b); continue }
    // no whole fit and no new group left: split it over whatever room is left
    for (const g of open) while (roomOf(g) > 0 && b.length) g.push(b.shift()!)
  }
  open.sort((a, b) => b.length - a.length)
  return [...groups, ...open.map(idx => ({ idx, set: null }))]
}

// ---------------------------------------------------------------------------------------------
// M387 (Alex 12-02/12-03 'close, not yet enjoyable'): the hand as MELDS. Only complete sets (the
// engine's own classifySet: Triad / Spectrum) become a stack of three; every other card is loose,
// after the stacks, sorted by element + rune + spirit so cards that could still meet sit together.
// Presentation only: indices are the engine's, the hand it holds is untouched.

export interface HandSort {
  /** complete sets (set: 'triad' | 'spectrum'), best points first, THEN partial groups (set: null: two or more cards
   *  of one element + rune, not yet a set), bigger first; each idx list back card first, top card last */
  stacks: HandGroup[]
  /** the rest, in display order */
  loose: number[]
}

export function sortHandIntoSets(hand: Card[], only?: number[]): HandSort {
  const pool = only ?? hand.map((_, i) => i)
  const found = bestSets(hand, pool)
  const stacks: HandGroup[] = found.sets
    .sort((a, b) => b.points - a.points)
    .map(s => ({ idx: [...s.idx].sort((a, b) => hand[a].spirit.localeCompare(hand[b].spirit) || a - b), set: s.type }))
  const used = new Set(stacks.flatMap(g => g.idx))
  // M387 s1b (Alex 12-03): PARTIAL groups stack too, so the hand stays compact. Both set rules need the same element
  // + rune, so the cards left over that share both are the ones that can still become a set (a pair, or a near-set
  // like owl owl fox): each such bucket of two or more is a stack (set: null), bigger first; true singles stay loose.
  const bySpirit = (a: number, b: number) => hand[a].spirit.localeCompare(hand[b].spirit) || a - b
  const buckets = new Map<string, number[]>()
  for (const i of pool) {
    if (used.has(i)) continue
    const k = keyOf(hand[i])
    buckets.set(k, [...(buckets.get(k) ?? []), i])
  }
  const partials: HandGroup[] = [...buckets.entries()]
    .filter(([, b]) => b.length >= 2)
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
    .map(([, b]) => ({ idx: [...b].sort(bySpirit), set: null }))
  for (const g of partials) for (const i of g.idx) used.add(i)
  const loose = pool.filter(i => !used.has(i)).sort((a, b) => keyOf(hand[a]).localeCompare(keyOf(hand[b])) || bySpirit(a, b))
  return { stacks: [...stacks, ...partials], loose }
}

/** how much of a card shows: a buried card in a stack shows a quarter, a stack's top card and a loose card half */
export const SHOW_BURIED = 0.25
export const SHOW_TOP = 0.5

export interface HandSlot {
  /** engine hand index */
  i: number
  /** left edge, px from the hand's left */
  x: number
  /** stack number, or null for a loose card */
  stack: number | null
  /** 0 = the stack's top card (or a loose card), 1 = just under it, 2 = the back card */
  depth: number
  /** px of this card left uncovered by the next one (the last card shows whole) */
  visible: number
}

/** the hand's width in card widths (to fit a card size to the screen) */
export function handUnits(sort: HandSort): number {
  const n = sort.stacks.reduce((s, g) => s + g.idx.length, 0) + sort.loose.length
  if (n === 0) return 0
  let u = 0
  for (const g of sort.stacks) u += (g.idx.length - 1) * SHOW_BURIED + SHOW_TOP
  u += sort.loose.length * SHOW_TOP
  return u - SHOW_TOP + 1 // the last card shows whole
}

/** left to right, each card over the one before it: stacks, then the loose cards. minVisible (M543 s3, phone): no card
 *  shows less than this many px, so a buried card in a stack keeps a comfortable tap strip. */
export function layoutHand(sort: HandSort, cardW: number, minVisible = 0): { slots: HandSlot[]; width: number } {
  const seq: { i: number; stack: number | null; depth: number; show: number }[] = []
  sort.stacks.forEach((g, s) => g.idx.forEach((i, k) => {
    const depth = g.idx.length - 1 - k
    seq.push({ i, stack: s, depth, show: depth === 0 ? SHOW_TOP : SHOW_BURIED })
  }))
  for (const i of sort.loose) seq.push({ i, stack: null, depth: 0, show: SHOW_TOP })
  let x = 0
  const slots = seq.map((c, n) => {
    const visible = n === seq.length - 1 ? cardW : Math.max(minVisible, Math.round(cardW * c.show))
    const slot = { i: c.i, x, stack: c.stack, depth: c.depth, visible }
    x += visible
    return slot
  })
  return { slots, width: x }
}

/** M388 CHOICE SLOT: the hand index of the card waiting in the slot (the drawn / picked card, which the engine always
 *  pushes 9th), or null when nothing waits (not your discard phase, or the hand is not 9). */
export function choiceSlotIdx(handLen: number, isDiscardPhase: boolean): number | null {
  return isDiscardPhase && handLen === 9 ? 8 : null
}

/** M388: the hand indices that show IN the hand (every card but the one in the choice slot). */
export function handIdxWithoutChoice(handLen: number, choice: number | null): number[] {
  return [...Array(handLen).keys()].filter(i => i !== choice)
}

/** M414 (Alex 12-04, desktop >= 1024): the hand SPREADS evenly across the free width instead of clumping. Same left-to-right
 *  order as layoutHand (stacks, then loose), every card the same step apart; the gap grows with the free width up to
 *  maxGap, and cards overlap (evenly) only when n whole cards do not fit. Returns null when there is nothing to lay out. */
export function spreadHand(base: { slots: HandSlot[] }, cardW: number, avail: number, maxGap: number): { slots: HandSlot[]; width: number; step: number } | null {
  const n = base.slots.length
  if (n === 0 || !(avail > 0)) return null
  if (n === 1) return { slots: base.slots.map(s => ({ ...s, x: 0, visible: cardW })), width: cardW, step: 0 }
  const fit = (avail - cardW) / (n - 1)
  const step = Math.max(Math.round(cardW * SHOW_BURIED), Math.floor(Math.min(cardW + maxGap, fit)))
  const slots = base.slots.map((s, k) => ({ ...s, x: k * step, visible: k === n - 1 ? cardW : Math.min(cardW, step) }))
  return { slots, width: (n - 1) * step + cardW, step }
}

/** M543 s3 (phone): the widest card (<= maxW) whose hand, every card showing at least minVisible px, fits avail px. */
export function fitHandCardW(sort: HandSort, avail: number, maxW: number, minVisible: number): number {
  const units = handUnits(sort)
  let w = Math.min(maxW, units ? Math.floor(avail / units) : maxW)
  while (w > 40 && layoutHand(sort, w, minVisible).width > avail) w--
  return w
}
