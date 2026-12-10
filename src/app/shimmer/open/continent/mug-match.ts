// ── BETA M345 s4: THE LANTERN WELL DEALS ITS OWN MATCH. The card table and the phone Magi share the ENGINE (rules, decks, the
// regulars' brains: app/magii/lib/engine + npc), never the interface (Alex 12-08). This file is only the wiring: deal a table on
// the house deck at the buy-in the queue panel chose, run the regulars' turns one step at a time, and say what to do next.
// No double-down step at the table (graybox): the deal goes straight into play.
import { initGame, startPlaying, drawFromDeck, drawFromDiscard, discardCard, callMagii, canCallMagii, soloSeats, type GameState } from '../../../magii/lib/engine'
import { chooseDrawAction, chooseDiscardAction, shouldCallMagii, getNPCDifficulty } from '../../../magii/lib/npc'
import { TAVERN_STANDARD } from '../../../magii/lib/data'
import { TUTORIAL_HINTS } from '../../../magii/lib/tutorial'
import { clampBuyIn } from './mug-queue'

export interface MugMatch { state: GameState; buyIn: number }

/** deal: you in seat 0, the three regulars in the other chairs, the house deck, play starts at once */
export function dealMugMatch(buyIn: number, seed?: string): MugMatch {
  return { state: startPlaying(initGame(TAVERN_STANDARD, seed, soloSeats())), buyIn: clampBuyIn(buyIn) }
}

export const isMyTurn = (s: GameState) => s.phase === 'playing' && s.currentPlayer === 0

/** your moves: draw from the deck, then discard one card from the nine (or call when the hand is made) */
export function myDraw(s: GameState): GameState { return isMyTurn(s) && s.turnPhase === 'draw' ? drawFromDeck(s, 0) : s }
export function myDiscard(s: GameState, idx: number): GameState { return isMyTurn(s) && s.turnPhase === 'discard' ? discardCard(s, 0, idx) : s }
export function myCall(s: GameState): GameState { return isMyTurn(s) && s.turnPhase === 'discard' && canCallMagii(s.players[0]) ? callMagii(s, 0) : s }
export const canICall = (s: GameState) => isMyTurn(s) && s.turnPhase === 'discard' && canCallMagii(s.players[0])

/** ONE step of a regular's turn (a draw, or a discard / a call), the same brain the phone table runs. Your turn or the end = unchanged. */
export function npcStep(s: GameState, rnd: () => number = Math.random): GameState {
  if (s.phase !== 'playing' || s.currentPlayer === 0) return s
  const pid = s.currentPlayer, diff = getNPCDifficulty(pid)
  const r0 = Math.random; Math.random = rnd   // the brain rolls Math.random; a test passes a seeded one
  try {
    if (s.turnPhase === 'draw') {
      const a = chooseDrawAction(pid, s, diff)
      return a.type === 'draw-discard' && a.targetId !== undefined ? drawFromDiscard(s, pid, a.targetId) : drawFromDeck(s, pid)
    }
    if (shouldCallMagii(s.players[pid], diff, s)) return callMagii(s, pid)
    return discardCard(s, pid, chooseDiscardAction(pid, s, diff).cardIdx)
  } finally { Math.random = r0 }
}

/** the one prompt line. Signed lines (lark 12-03e hint.3 / hint.5) where one fits; DISCARD is a placeholder owed by @lark. */
export const MUG_PROMPT = {
  draw: TUTORIAL_HINTS['magi.tutorial.draw'],
  watch: TUTORIAL_HINTS['magi.tutorial.watch'],
  discard: 'Tap a card to discard it.',   // PLACEHOLDER @lark
  call: 'Call Magi',                       // PLACEHOLDER @lark (button)
} as const
export function promptOf(s: GameState): string {
  if (s.phase === 'game-over') return s.log[s.log.length - 1] ?? ''   // the engine's own result line
  if (!isMyTurn(s)) return MUG_PROMPT.watch
  return s.turnPhase === 'draw' ? MUG_PROMPT.draw : MUG_PROMPT.discard
}
