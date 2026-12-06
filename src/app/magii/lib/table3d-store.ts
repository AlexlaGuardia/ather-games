// BETA M490 FIX: the match as the 3D table needs it (the 2D board publishes it, table-3d.tsx draws it). Relative seats: k 0 = you,
// then left, across, right (the 2D board's own order). Pure + a tiny pub/sub; no React.
import type { GameState } from './engine'
import type { Card } from './data'

export interface TableView {
  /** cards left in the draw pile */
  deck: number
  /** each relative seat's discard pile, bottom first (the top card is the last) */
  discards: Card[][]
  /** cards in each relative seat's hand */
  hands: number[]
  /** your turn, the match running: the overhead view kicks in */
  myTurn: boolean
  /** which relative seats' discard tops you may take now (your draw phase) */
  takeable: boolean[]
  /** M490 FIX s2: whose turn it is, as a relative seat (-1 = the match is not running); that seat's hand floats */
  turn: number
}

/** the board's state, turned round so k 0 is your seat */
export function tableViewOf(s: Pick<GameState, 'deck' | 'players' | 'currentPlayer' | 'phase'>, seat: number, available: readonly number[]): TableView {
  const at = (k: number) => s.players[(seat + k) % 4]
  return {
    deck: s.deck.length,
    discards: [0, 1, 2, 3].map(k => at(k)?.discardPile ?? []),
    hands: [0, 1, 2, 3].map(k => at(k)?.hand.length ?? 0),
    myTurn: s.phase === 'playing' && s.currentPlayer === seat,
    takeable: [0, 1, 2, 3].map(k => k > 0 && available.includes((seat + k) % 4)),
    turn: s.phase === 'playing' ? (s.currentPlayer - seat + 4) % 4 : -1,
  }
}

let cur: TableView | null = null
const subs = new Set<(v: TableView) => void>()
export function publishTable(v: TableView): void { cur = v; subs.forEach(f => f(v)) }
export function subscribeTable(f: (v: TableView) => void): () => void {
  subs.add(f); if (cur) f(cur)
  return () => { subs.delete(f) }
}

// BETA M490 FIX s2: the card backs on the table are the HOST's sleeve (page.tsx publishes it: solo = yours, a shared table = the
// first sitter's, lib/host-sleeve). The 3D table draws its backs in it.
let sleeveNow = 'classic'
const sleeveSubs = new Set<(id: string) => void>()
export function publishTableSleeve(id: string): void { if (id === sleeveNow) return; sleeveNow = id; sleeveSubs.forEach(f => f(id)) }
export function subscribeTableSleeve(f: (id: string) => void): () => void { sleeveSubs.add(f); f(sleeveNow); return () => { sleeveSubs.delete(f) } }
