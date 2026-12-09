// ── MAGI PACKETS (BETA M389 s1; canon glossary › Packet / Gleam, Alex 12-02). PURE: shared by the server roll
// (lib/accounts/magi-collection.ts) and the packet screen's odds line, so the odds shown ARE the odds rolled.
//
// ONE pool: every distinct card (element + rune + spirit) across the three collections, each equally likely.
// Each card a packet holds rolls its finish: plain, GLEAM (the light-catching finish) or the rarer SHIMMER variation.
// No second forms (canon game/magii.md: those wait on their own ruling).
//
// ★ PACKET is the ONE config: price, cards per packet, finish odds. Placeholder numbers (build call, Alex to tune):
//   price 25 Marks sits between a free table (every seat leaves with 10) and the 50 buy-in, so two or three free tables
//   buy one packet; 5 cards; per card gleam 3%, shimmer 0.5% (Alex 12-09 'harder to get': halved; 12-03 6% / 1%, before that 10% / 2%).
// Run: npx tsx src/app/magii/lib/packets.test.ts
import { COLLECTIONS, type Element } from './data'
import type { Rng } from './rng'

export type Finish = 'plain' | 'gleam' | 'shimmer'
export const FINISHES: readonly Finish[] = ['plain', 'gleam', 'shimmer']

export const PACKET = {
  /** Marks per packet (debited by the server in the same transaction as the grant) */
  price: 25,
  /** cards in one packet */
  cards: 5,
  /** chance per card of each special finish; plain is the rest */
  odds: { gleam: 0.03, shimmer: 0.005 },
} as const

export interface PoolCard { id: string; element: Element; rune: string; spirit: string }

const cardId = (element: string, rune: string, spirit: string) => `${element}-${rune}-${spirit}`.toLowerCase().replace(/\s+/g, '-')

/** every distinct card across the collections, once (a card two collections share is ONE pool card) */
export const POOL: readonly PoolCard[] = (() => {
  const seen = new Map<string, PoolCard>()
  for (const e of COLLECTIONS) for (const s of e.collection.runes) for (const sp of s.spirits) {
    const id = cardId(s.element, s.rune, sp)
    if (!seen.has(id)) seen.set(id, { id, element: s.element, rune: s.rune, spirit: sp })
  }
  return [...seen.values()]
})()
const BY_ID = new Map(POOL.map(c => [c.id, c]))
export const poolCard = (id: string): PoolCard | undefined => BY_ID.get(id)

export interface Pulled { id: string; finish: Finish }

/** the finish for one roll r in [0,1): shimmer first (rarest), then gleam, else plain */
export function finishFor(r: number): Finish {
  if (r < PACKET.odds.shimmer) return 'shimmer'
  if (r < PACKET.odds.shimmer + PACKET.odds.gleam) return 'gleam'
  return 'plain'
}

/** Open one packet: PACKET.cards pulls, each a uniform pool card + its finish. Server-side only (the client never rolls). */
export function rollPacket(rng: Rng): Pulled[] {
  const out: Pulled[] = []
  for (let i = 0; i < PACKET.cards; i++) {
    const c = POOL[Math.min(POOL.length - 1, Math.floor(rng() * POOL.length))]
    out.push({ id: c.id, finish: finishFor(rng()) })
  }
  return out
}

const pct = (p: number) => `${Math.round(p * 1000) / 10}%`
/** the odds line shown on the packet BEFORE buying (store rule: loot odds visible pre-purchase). SIGNED canon text, word for
 *  word: athernyx CANON/game/shimmer-lines-batch-2026-12-03f.md › packet.odds, the ALT (Alex 12-03; the panel drops its
 *  own 'Odds:' prefix). packets.test.ts reads the canon file. */
export const ODDS_TEMPLATE = 'Odds: {cards} cards per packet, any of the {pool} equally likely. Each card is plain {plain}, a gleam card {gleam}, a shimmer card {shimmer}.'
export function oddsLine(): string {
  const plain = 1 - PACKET.odds.gleam - PACKET.odds.shimmer
  return ODDS_TEMPLATE.replace('{cards}', String(PACKET.cards)).replace('{pool}', String(POOL.length))
    .replace('{plain}', pct(plain)).replace('{gleam}', pct(PACKET.odds.gleam)).replace('{shimmer}', pct(PACKET.odds.shimmer))
}
