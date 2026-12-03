// ── MAGI DECK GRID (BETA M390 s2, Alex 12-03 ~16:4x). PURE: shared by the server's save validation
// (lib/accounts/magi-decks.ts) and the builder screen (deck-builder.tsx), so the rule the screen shows IS the rule the
// server enforces.
//
// Alex's words: "slots so it can look like a grid with 6 slots cut into 2 rows of 3.. once a card of that element is
// chosen that row can only take other cards of the same state rune in that element; one for each element making a total
// of 24 that make up the base deck that multiplies each x4 automatically for play".
//   • 4 element panels (Mana, Storm, Earth, Water) x 2 rows x 3 slots = 24 slots. Slot i: element = ELEMENT_ORDER[i / 6],
//     row = (i % 6) / 3.
//   • the first card in a row LOCKS that row to its rune; the row's other slots take only that rune (same element).
//     An emptied row unlocks again.
//   • the 3 cards of a row are different cards; the two rows of one element may not lock the same rune (hub calls,
//     flagged for Alex). Every rune has exactly 3 spirits, so a full row = that rune's whole set.
//   • a slot holds { id, finish }: the card and which finish fills it. Owned = the house deck (Tavern, plain) for
//     everyone, plus any (card, finish) the account holds in magi_cards.
//   • play deck = each of the 24 cards x 4 = 96, automatically (no copy counting).
// Run: npx tsx src/app/magii/lib/deck-grid.test.ts
import { TAVERN_STANDARD, type Element } from './data'
import { FINISHES, poolCard, type Finish } from './packets'
import { DECK, HOUSE_IDS, canonical, type DeckLine } from './deck'

export const ELEMENT_ORDER: readonly Element[] = ['Mana', 'Storm', 'Earth', 'Water']
export const GRID = { rows: 2, cols: 3, perElement: 6, slots: 24, copies: DECK.maxCopies } as const

/** SIGNED player-read lines (athernyx 0b505e0, CANON/game/shimmer-lines-batch-2026-12-03g.md MAIN), word for word.
 *  deck-grid.test.ts reads the canon file. (deck.err.owned / deck.err.max RETIRED by batch 12-03h: the grid has no copy counts.) */
export const DECK_LINES = {
  notSaved: 'The deck did not save. Try again.',
  total: (size: number, n: number) => `A deck is ${size} cards. This one has ${n}.`,
  unknown: 'That card is not in the pool.',
} as const

/** a card's player-read name: `{rune} · {Spirit}` (as the card row shows it), never the raw id */
export const cardName = (id: string): string => { const p = poolCard(id); return p ? `${p.rune} · ${p.spirit.charAt(0).toUpperCase()}${p.spirit.slice(1)}` : id }

/** SIGNED grid lines (athernyx f1240c9, CANON/game/shimmer-lines-batch-2026-12-03h.md MAIN), word for word.
 *  deck-grid.test.ts reads the canon file. `finish` is plain, gleam or shimmer (the Finish ids ARE those words). */
export const GRID_LINES = {
  copies: (n: number) => `4 of each in play = ${n}`,
  pick: 'Pick a card',
  close: 'Close',
  hint: 'Tap a card to clear it.',
  rune: (rune: string) => `This row takes only ${rune}.`,
  runeTaken: (rune: string) => `${rune} already has a row here.`,
  element: (el: string) => `${el} slots take ${el} cards.`,
  dupe: 'That card is already in the deck.',
  owned: (card: string, finish: string) => `You do not have the ${finish} ${card}.`,
  finish: 'That finish is not in the game.',
  slot: (n: number, why: string) => `Slot ${n}. ${why}`,
  badCard: (n: number) => `Slot ${n} does not hold a card.`,
} as const

export interface GridSlot { id: string; finish: Finish }
export type Grid = (GridSlot | null)[]

export const slotElement = (i: number): Element => ELEMENT_ORDER[Math.floor(i / GRID.perElement)]
/** global row index 0..7 (element * 2 + row) */
export const slotRow = (i: number) => Math.floor(i / GRID.cols)
export const rowSlots = (row: number) => [row * GRID.cols, row * GRID.cols + 1, row * GRID.cols + 2]
/** the other row of the same element */
export const siblingRow = (row: number) => (row % 2 === 0 ? row + 1 : row - 1)

export const emptyGrid = (): Grid => Array.from({ length: GRID.slots }, () => null)

/** the rune a row is locked to (its first filled slot's), or null = unlocked */
export function rowRune(grid: Grid, row: number): string | null {
  for (const i of rowSlots(row)) { const s = grid[i]; if (s) return poolCard(s.id)?.rune ?? null }
  return null
}

/** who owns what: the house deck (plain) for everyone + every (card, finish) in the account's collection */
export type Owns = (id: string, finish: Finish) => boolean
export function ownsFrom(collection: readonly { id: string; finish: string; n: number }[]): Owns {
  const set = new Set(collection.filter(c => c.n > 0).map(c => `${c.id}|${c.finish}`))
  return (id, finish) => (finish === 'plain' && HOUSE_IDS.has(id)) || set.has(`${id}|${finish}`)
}

/** why `slot` may NOT go into grid slot i (null = it may). Ignores what slot i holds now. */
export function placeError(grid: Grid, i: number, slot: GridSlot, owns?: Owns): string | null {
  const p = poolCard(slot.id)
  if (!p) return DECK_LINES.unknown
  if (!FINISHES.includes(slot.finish)) return GRID_LINES.finish
  if (owns && !owns(slot.id, slot.finish)) return GRID_LINES.owned(cardName(slot.id), slot.finish)
  const el = slotElement(i)
  if (p.element !== el) return GRID_LINES.element(el)
  const g = grid.slice(); g[i] = null
  const row = slotRow(i)
  const lock = rowRune(g, row)
  if (lock && lock !== p.rune) return GRID_LINES.rune(lock)
  if (!lock && rowRune(g, siblingRow(row)) === p.rune) return GRID_LINES.runeTaken(p.rune)
  if (g.some(s => s?.id === slot.id)) return GRID_LINES.dupe
  return null
}

export const place = (grid: Grid, i: number, slot: GridSlot): Grid => { const g = grid.slice(); g[i] = { id: slot.id, finish: slot.finish }; return g }
export const clearSlot = (grid: Grid, i: number): Grid => { const g = grid.slice(); g[i] = null; return g }
export const filled = (grid: Grid) => grid.filter(Boolean).length

/** every reason a grid is not a saveable deck (empty = legal). Never trusts the shape it is given. */
export function gridErrors(grid: unknown, owns: Owns): string[] {
  if (!Array.isArray(grid)) return [DECK_LINES.notSaved]
  if (grid.length !== GRID.slots) return [DECK_LINES.total(GRID.slots, grid.length)]
  const empty = grid.filter(s => !s).length
  const errs: string[] = empty ? [DECK_LINES.total(GRID.slots, GRID.slots - empty)] : []
  const built: Grid = emptyGrid()
  for (let i = 0; i < GRID.slots; i++) {
    const s = grid[i] as Record<string, unknown> | null
    if (!s) continue
    if (typeof s !== 'object') { errs.push(GRID_LINES.badCard(i + 1)); continue }
    if (Object.keys(s).some(k => k !== 'id' && k !== 'finish')) { errs.push(GRID_LINES.badCard(i + 1)); continue }
    const slot = { id: s.id, finish: s.finish } as GridSlot
    if (typeof slot.id !== 'string' || typeof slot.finish !== 'string') { errs.push(GRID_LINES.badCard(i + 1)); continue }
    const e = placeError(built, i, slot, owns)
    if (e) { errs.push(GRID_LINES.slot(i + 1, e)); continue }
    built[i] = slot
  }
  return errs
}

/** the play deck a full grid deals: each of its 24 cards x 4 = 96, canonical */
export const gridToCards = (grid: Grid): DeckLine[] =>
  canonical(grid.filter((s): s is GridSlot => !!s).map(s => ({ id: s.id, n: GRID.copies })))

/** the STARTER grid: the house deck (Tavern Standard) in its own rune order, plain */
export const STARTER_GRID: Grid = (() => {
  const g = emptyGrid()
  for (const el of ELEMENT_ORDER) {
    const runes = TAVERN_STANDARD.runes.filter(r => r.element === el)
    runes.forEach((r, row) => r.spirits.forEach((sp, c) => {
      const id = `${el}-${r.rune}-${sp}`.toLowerCase().replace(/\s+/g, '-')
      g[ELEMENT_ORDER.indexOf(el) * GRID.perElement + row * GRID.cols + c] = { id, finish: 'plain' }
    }))
  }
  return g
})()

/** a grid for a saved card list that predates the grid (s1): only if it is exactly 24 cards x 4 that fit the grid rule */
export function gridFromCards(cards: readonly DeckLine[]): Grid | null {
  if (cards.length !== GRID.slots || cards.some(c => c.n !== GRID.copies)) return null
  const g = emptyGrid()
  const byRune = new Map<string, string[]>()
  for (const c of cards) {
    const p = poolCard(c.id); if (!p) return null
    const k = `${p.element}|${p.rune}`
    byRune.set(k, [...(byRune.get(k) ?? []), c.id])
  }
  for (const el of ELEMENT_ORDER) {
    const rows = [...byRune].filter(([k]) => k.startsWith(`${el}|`))
    if (rows.length !== 2 || rows.some(([, ids]) => ids.length !== GRID.cols)) return null
    rows.forEach(([, ids], r) => ids.sort().forEach((id, c) => { g[ELEMENT_ORDER.indexOf(el) * GRID.perElement + r * GRID.cols + c] = { id, finish: 'plain' } }))
  }
  return g
}
