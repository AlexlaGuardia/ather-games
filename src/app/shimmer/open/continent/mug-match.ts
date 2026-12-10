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

/** the one prompt line, all SIGNED. s5: the table is desktop, so it says Click (lark 12-10b, SIGNED Alex 12-10, MAIN column:
 *  hint.3.desktop, table.discard, table.call). WATCH is the signed 12-03e hint.5 as is (it has no tap in it). mug-match.test.ts
 *  pins every line against the canon files word for word. */
export const MUG_PROMPT = {
  draw: 'Your turn. Click the deck to draw a card.',   // 12-10b hint.3.desktop
  watch: TUTORIAL_HINTS['magi.tutorial.watch'],        // 12-03e hint.5
  discard: 'Click a card to discard it.',              // 12-10b table.discard
  call: 'Call Magi',                                   // 12-10b table.call (the button, unchanged)
} as const

/** HOW TO PLAY: the five rules slides (lark 12-10b rules.1-5, SIGNED Alex 12-10, MAIN column). Page buttons are the signed
 *  tutorial chrome hint.next / hint.done. No take-a-pile or false-call slide: this table has neither move (lark note 2/3). */
export const MUG_RULES: readonly { id: string; title: string; body: string }[] = [
  { id: 'rules.1', title: 'The cards', body: 'Border color is the element, the corner mark is the rune, the creature is the spirit.' },
  { id: 'rules.2', title: 'Three sets', body: 'Build three sets of three cards. That hand wins.' },
  { id: 'rules.3', title: 'What makes a set', body: 'Three cards of one element and rune. All alike is a Triad worth 40, all different spirits a Spectrum worth 25.' },
  { id: 'rules.4', title: 'Your turn', body: 'Draw a card from the deck. Then discard one card you do not need.' },
  { id: 'rules.5', title: 'Call Magi', body: 'When your hand is three sets, call Magi. The first to call wins the table.' },
]
export function promptOf(s: GameState): string {
  if (s.phase === 'game-over') return s.log[s.log.length - 1] ?? ''   // the engine's own result line
  if (!isMyTurn(s)) return MUG_PROMPT.watch
  return s.turnPhase === 'draw' ? MUG_PROMPT.draw : MUG_PROMPT.discard
}
