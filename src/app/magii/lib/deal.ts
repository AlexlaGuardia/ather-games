// BETA M490 (Alex 12-06): the deal at match start. Pure planning for deal-layer.tsx: which table is at its start, and when each
// card leaves the draw pile and lands in a hand. Dealt like a real table: one card at a time round the table, starting on the
// dealer's left (relative seat 1), you (relative seat 0) last in each round.
import type { GameState } from './engine'

export const DEAL = {
  /** ms between one card leaving the pile and the next */
  staggerMs: 55,
  /** ms one card is in the air */
  flightMs: 380,
  /** the deal waits this long at most for the 3D table to pin the pile; past it the hands just show (never a stuck hidden hand) */
  waitMs: 3000,
} as const

export type DealFlight = { seat: number; idx: number; startMs: number; landMs: number }

/** the deal, card by card: `rel` = cards per seat in relative seat order 0..3 (0 = you) */
export function dealPlan(rel: number[], staggerMs: number = DEAL.staggerMs, flightMs: number = DEAL.flightMs): DealFlight[] {
  const n = rel.length, out: DealFlight[] = [], max = Math.max(0, ...rel)
  for (let round = 0; round < max; round++) {
    for (let k = 1; k <= n; k++) {
      const seat = k % n
      if (round >= rel[seat]) continue
      const startMs = out.length * staggerMs
      out.push({ seat, idx: round, startMs, landMs: startMs + flightMs })
    }
  }
  return out
}

/** the whole deal's length, ms (0 for no cards) */
export const dealMs = (plan: DealFlight[]) => plan.reduce((m, f) => Math.max(m, f.landMs), 0)

/** a table that is at its very start: nobody has drawn or discarded yet. A table joined mid-game, or any later state, is not. */
export function isMatchStart(s: Pick<GameState, 'phase' | 'turn' | 'turnPhase' | 'players' | 'log'>): boolean {
  return s.phase === 'playing' && s.turn === 1 && s.turnPhase === 'draw'
    && s.players.every(p => p.discardPile.length === 0 && p.hand.length === s.players[0].hand.length && p.hand.length > 0)
    && s.log.length <= 2
}
