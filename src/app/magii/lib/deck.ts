// ── MAGI DECKS (BETA M390 s1, plan s5). PURE: shared by the server's save validation (lib/accounts/magi-decks.ts),
// the deck builder screen and the deal (engine.ts initGame), so the rule the screen shows IS the rule the server enforces.
//
// THE LEGAL-DECK RULE, derived from the BUILT game (Magii 12-03: build the built game, not canon game/magii.md):
//   • exactly DECK.size = 96 cards. The built deck is 8 runes × 3 spirits × 4 copies = 96 (data.ts buildDeck); the deal
//     takes 8 a seat × 4 seats = 32 (engine.ts initGame) and an empty draw pile ends the race (engine.ts discardCard), so
//     96 keeps the built game's length. Smallest rule that keeps the current table as it plays today.
//   • at most DECK.maxCopies = 4 of one card (buildDeck's 4 copies; a TRIAD is three copies of one card, engine.ts isTriad).
//   • never more copies than you own. The house deck (Tavern Standard, cost 0, "always owned": data.ts COLLECTIONS,
//     page.tsx ownedCollections) counts 4 of each of its 24 cards for every account; packet cards (magi_cards, any
//     finish) add on top, still capped at 4. So an empty collection can always play the STARTER (= the house deck).
// A card in a deck is a pool card id (packets.ts POOL: element-rune-spirit); the finish is cosmetic and not in a deck.
// Run: npx tsx src/app/magii/lib/deck.test.ts
import { ELEMENTS, TAVERN_STANDARD, shuffle, type Card } from './data'
import { POOL, poolCard } from './packets'
import type { Rng } from './rng'

export const DECK = { size: 96, maxCopies: 4 } as const

export interface DeckLine { id: string; n: number }
export interface DeckList { name: string; cards: DeckLine[] }

const cardId = (element: string, rune: string, spirit: string) => `${element}-${rune}-${spirit}`.toLowerCase().replace(/\s+/g, '-')

/** the house deck's cards: 4 of each, always owned */
export const HOUSE_IDS: ReadonlySet<string> = new Set(
  TAVERN_STANDARD.runes.flatMap(s => s.spirits.map(sp => cardId(s.element, s.rune, sp))),
)
/** the STARTER deck: the house deck, 4 of each of its 24 cards = 96. Legal for every account. */
export const STARTER: readonly DeckLine[] = [...HOUSE_IDS].sort().map(id => ({ id, n: DECK.maxCopies }))

/** how many of each card an account may put in a deck: house 4 + owned (any finish), capped at maxCopies */
export function ownedCounts(collection: readonly { id: string; n: number }[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const id of HOUSE_IDS) m.set(id, DECK.maxCopies)
  for (const c of collection) {
    if (!poolCard(c.id)) continue
    m.set(c.id, Math.min(DECK.maxCopies, (m.get(c.id) ?? 0) + Math.max(0, Math.floor(c.n))))
  }
  return m
}

export const deckSize = (cards: readonly DeckLine[]) => cards.reduce((s, c) => s + c.n, 0)

/** every reason a deck is not legal (empty = legal). `owned` from ownedCounts. Never trusts the shape it is given. */
export function deckErrors(cards: unknown, owned: Map<string, number>): string[] {
  if (!Array.isArray(cards)) return ['A deck is a list of cards.']
  const errs: string[] = []
  const seen = new Set<string>()
  let total = 0
  for (const c of cards as unknown[]) {
    const id = (c as DeckLine | null)?.id, n = (c as DeckLine | null)?.n
    if (typeof id !== 'string' || !poolCard(id)) { errs.push(`Unknown card ${String(id)}.`); continue }
    if (seen.has(id)) { errs.push(`${id} is listed twice.`); continue }
    seen.add(id)
    if (typeof n !== 'number' || !Number.isInteger(n) || n < 1) { errs.push(`${id}: bad count.`); continue }
    if (n > DECK.maxCopies) errs.push(`${id}: at most ${DECK.maxCopies} copies.`)
    if (n > (owned.get(id) ?? 0)) errs.push(`${id}: you own ${owned.get(id) ?? 0}.`)
    total += n
  }
  if (total !== DECK.size) errs.push(`A deck is ${DECK.size} cards (this one is ${total}).`)
  return errs
}

/** the canonical stored form: sorted by id, so two equal decks are byte-equal */
export const canonical = (cards: readonly DeckLine[]): DeckLine[] =>
  [...cards].map(c => ({ id: c.id, n: c.n })).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))

// ── a saved deck goes to the table as a REF in the table's `collection` field (shimmer-server table.py sanitises it to
// [A-Za-z0-9_-]{1,32}); every seat fetches the same immutable snapshot by ref, so the deal stays identical everywhere.
const REF_RE = /^deck_[a-z0-9]{12}$/
export const isDeckRef = (s: string | null | undefined): s is string => !!s && REF_RE.test(s)

/** the deal's deck from a list: canonical order, then the seeded shuffle (same seed + same list = same deck anywhere) */
export function buildDeckFromList(cards: readonly DeckLine[], rng?: Rng): Card[] {
  const deck: Card[] = []
  for (const line of canonical(cards)) {
    const p = poolCard(line.id)
    if (!p) continue
    for (let copy = 0; copy < line.n; copy++) {
      deck.push({ id: `${line.id}-${copy}`, element: p.element, rune: p.rune, spirit: p.spirit, color: ELEMENTS[p.element].color })
    }
  }
  return shuffle(deck, rng)
}

/** cards an account owns, as builder rows (every pool card it may use, house first then the rest by id) */
export function builderRows(owned: Map<string, number>): { id: string; max: number }[] {
  return POOL.filter(c => (owned.get(c.id) ?? 0) > 0).map(c => ({ id: c.id, max: owned.get(c.id)! }))
}
