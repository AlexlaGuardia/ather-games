// BETA M511 s1: the PURE half of the Cards tab (app/magii/cards-tab.tsx): the grouped collection and "where can this card
// go". The grid rule itself stays in deck-grid.ts (placeError / gridErrors, the same code the server saves with); this only
// asks it questions.
//   • the collection is grouped element -> rune -> card, each (card, finish) once with its count, so a player sees which
//     runes they hold the whole set of three for (a row needs all three: every rune has exactly 3 spirits).
//   • tapping a collection card offers its TARGETS: every slot it may fill or replace. Two kinds:
//       swap = the card goes into that one slot (an empty slot, or the same card in another finish) — placeError says yes;
//       row  = the row holds another rune: the whole row becomes this card's rune set (the tapped card in the tapped slot,
//              its two rune-mates beside it), only if the player owns all three and the swap leaves a legal grid.
//   • no target = a reason (WHY): not owned, lacks the set of three, the row's rune lock, the element, a duplicate.
// Run: npx tsx src/app/magii/lib/cards-tab.test.ts
import { ELEMENT_ORDER, GRID, cardName, gridToCards, placeError, rowSlots, slotElement, slotRow, type Grid, type GridSlot, type Owns, GRID_LINES } from './deck-grid'
import { FINISHES, POOL, poolCard, type Finish } from './packets'
import { HOUSE_IDS, STARTER, type DeckLine } from './deck'
import { HOME_COPY, fill } from './home'
import type { Element } from './data'

export interface CollItem { id: string; finish: Finish; n: number; house: boolean }
export interface RuneGroup { rune: string; element: Element; have: number; items: CollItem[] }

/** owned (card, finish) pairs + collection counts -> element -> rune groups. House cards (plain, everyone's) count 0 extra. */
export function groupCollection(owned: readonly GridSlot[], counts: readonly { id: string; finish: string; n: number }[]): { element: Element; runes: RuneGroup[] }[] {
  const n = new Map(counts.map(c => [`${c.id}|${c.finish}`, c.n]))
  const byRune = new Map<string, RuneGroup>()
  for (const o of owned) {
    const p = poolCard(o.id); if (!p) continue
    const k = `${p.element}|${p.rune}`
    const g = byRune.get(k) ?? { rune: p.rune, element: p.element, have: 0, items: [] }
    g.items.push({ id: o.id, finish: o.finish, n: n.get(`${o.id}|${o.finish}`) ?? 0, house: o.finish === 'plain' && HOUSE_IDS.has(o.id) })
    byRune.set(k, g)
  }
  for (const g of byRune.values()) {
    g.have = new Set(g.items.map(i => i.id)).size
    g.items.sort((a, b) => a.id.localeCompare(b.id) || FINISHES.indexOf(a.finish) - FINISHES.indexOf(b.finish))
  }
  return ELEMENT_ORDER.map(element => ({ element, runes: [...byRune.values()].filter(g => g.element === element).sort((a, b) => a.rune.localeCompare(b.rune)) }))
    .filter(e => e.runes.length)
}

/** the three cards of a rune (same element), in id order */
export const runeSet = (element: Element, rune: string): string[] => POOL.filter(p => p.element === element && p.rune === rune).map(p => p.id).sort()

/** the finish a rune-mate goes in on a row swap: the tapped card's finish if owned, else plain, else any owned; null = not owned */
export function mateFinish(id: string, want: Finish, owns: Owns): Finish | null {
  if (owns(id, want)) return want
  for (const f of ['plain', ...FINISHES] as Finish[]) if (owns(id, f)) return f
  return null
}

export interface Target { slot: number; kind: 'swap' | 'row'; grid: Grid }

/** a grid that would be legal slot by slot (gridErrors' walk without the "all 24 filled" rule) */
function partialOk(grid: Grid, owns: Owns): boolean {
  const built: Grid = grid.map(() => null)
  for (let i = 0; i < grid.length; i++) { const s = grid[i]; if (!s) continue; if (placeError(built, i, s, owns)) return false; built[i] = s }
  return true
}

/** every slot `card` may fill or replace, and why not when there is none */
export function targetsFor(grid: Grid, card: GridSlot, owns: Owns): { targets: Target[]; why: string | null } {
  const p = poolCard(card.id)
  if (!p) return { targets: [], why: placeError(grid, 0, card, owns) }
  if (!owns(card.id, card.finish)) return { targets: [], why: GRID_LINES.owned(cardName(card.id), card.finish) }
  const set = runeSet(p.element, p.rune)
  const mates = set.filter(id => id !== card.id).map(id => ({ id, finish: mateFinish(id, card.finish, owns) }))
  const haveSet = mates.every(m => m.finish)
  const targets: Target[] = []
  let firstWhy: string | null = null
  for (let i = 0; i < GRID.slots; i++) {
    if (slotElement(i) !== p.element) continue
    const cur = grid[i]
    if (cur && cur.id === card.id && cur.finish === card.finish) continue   // already there
    const why = placeError(grid, i, card, owns)
    if (!why) { const g = grid.slice(); g[i] = { id: card.id, finish: card.finish }; targets.push({ slot: i, kind: 'swap', grid: g }); continue }
    firstWhy ??= why
    // a row swap: the row holds (or is locked to) another rune and the player owns the whole set
    if (!haveSet) continue
    const row = slotRow(i)
    const slots = rowSlots(row)
    if (slots.some(s => grid[s] && poolCard(grid[s]!.id)?.rune === p.rune)) continue   // same rune: a swap or nothing
    const g = grid.slice()
    g[i] = { id: card.id, finish: card.finish }
    const others = slots.filter(s => s !== i)
    others.forEach((s, k) => { g[s] = { id: mates[k].id, finish: mates[k].finish! } })
    if (partialOk(g, owns)) targets.push({ slot: i, kind: 'row', grid: g })
  }
  if (targets.length) return { targets, why: null }
  // the reason: the set of three first when that is what is missing, else the grid's own signed refusal
  if (!haveSet && firstWhy && firstWhy !== GRID_LINES.dupe) return { targets, why: fill(HOME_COPY.needSet, { rune: p.rune }) }
  return { targets, why: firstWhy ?? GRID_LINES.dupe }
}

// ── BETA M511 s2: ONE answer to "what does the Play button deal", read by BOTH the Play tab's label and the deal. A signed-in
// hub-b player plays their ACTIVE deck: a saved one deals its snapshot ref; a STARTER deck (no ref) deals the house deck,
// i.e. the 'tavern' collection (the starter IS the house deck: deck.ts STARTER = TAVERN_STANDARD x4), never whatever the
// lobby picker last held. null = no deck list yet (signed out / loading): the caller falls back to the picker.
export const STARTER_FIELD = 'tavern'
export interface PlayDeck { label: string; ref: string; cards: DeckLine[] }
export function playDeck(entry: { name: string; ref: string | null; starter: boolean; grid: Grid } | null,
  active: { ref: string | null; cards: DeckLine[] } | null): PlayDeck | null {
  if (!entry) return null
  if (entry.starter || !entry.ref) return { label: entry.name, ref: STARTER_FIELD, cards: [...STARTER] }
  // the dealt cards = the server's snapshot of that same ref (GET deck); else the entry's own grid (same cards, gridToCards)
  return { label: entry.name, ref: entry.ref, cards: active && active.ref === entry.ref ? active.cards : gridToCards(entry.grid) }
}
