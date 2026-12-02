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
