// M401 s2: the Magi tutorial ENGINE, pure (no React, no DOM, no storage of its own).
// Plan: docs/plans/m401-magi-tutorial-plan.md. Alex ruled 12-03: first-visit Learn/Skip card + a lobby Learn button,
// the three regulars play SCRIPTED moves (their AI reads Math.random, so no seed repeats them), plain hint bubbles
// (text SIGNED 12-03, lark batch 12-03e), minimum lesson, free (no Marks, no stats), Skip on every step counts as done.
//
// What lives here:
//   tutorialDeal()          the fixed table: real Tavern Standard cards, fixed hands, fixed deck order, already playing
//   TUTORIAL_NPC_MOVES      the regulars' scripted turns; tutorialNpcTurn() plays one through the REAL engine
//   TUTORIAL_STEPS          the 8 steps as data (target selector, the one player action that advances it, hint key)
//   tutorialStep()          the pure step machine: right action advances, anything else is ignored, skip ends it as done
//   tutorialDone() / markTutorialDone() / shouldOfferTutorial()   the never-again flag, storage injected
//
// The hand is built from the real data + rules modules, so the lesson cannot teach a score the game would not give:
// tutorial.test.ts replays the whole script and asserts the engine itself scores the final hand 90.

import { buildDeck, TAVERN_STANDARD, type Card } from './data'
import {
  drawFromDeck, discardCard, startPlaying, soloSeats,
  type GameState, type Player,
} from './engine'
import { makeRng } from './rng'

// ── the fixed deal ────────────────────────────────────────────────────────────────────────────

export const TUTORIAL_SEED = 'magi-tutorial-1'

/** card ids are the engine's own (`buildDeck`): element-rune-spirit-copy, lower case */
export const TUTORIAL_HAND_IDS = [
  // Triad (40): three Mana Barrier turtles
  'mana-barrier-turtle-0', 'mana-barrier-turtle-1', 'mana-barrier-turtle-2',
  // Spectrum (25): Earth Stone, three different spirits
  'earth-stone-turtle-0', 'earth-stone-waterbear-0', 'earth-stone-axolotl-0',
  // a pair: Water Mist fox + owl, waiting on the Mist axolotl
  'water-mist-fox-0', 'water-mist-owl-0',
] as const

/** the card you draw on step 3 (no use to you; you discard it on step 4) */
export const TUTORIAL_DRAW_ID = 'storm-lightning-rabbit-0'
/** the card seat 1 throws on its first turn; you take it on step 6 and your pair becomes a Spectrum */
export const TUTORIAL_TAKE_ID = 'water-mist-axolotl-0'
/** the seat you take from */
export const TUTORIAL_TAKE_SEAT = 1
/** what the final hand scores under the built rules: 40 + 25 + 25 */
export const TUTORIAL_SCORE = 90

/** one scripted regular's turn: draw from the deck, then discard a named card */
export interface TutorialNpcMove {
  seat: 1 | 2 | 3
  draw: 'deck'
  discardId: string
}

/** the deck's first four cards, in order: yours, then seats 1, 2, 3 */
const DECK_TOP_IDS = [TUTORIAL_DRAW_ID, 'storm-tempest-frog-0', 'earth-magma-bat-0', 'water-freeze-rabbit-0'] as const

/** The regulars' moves, in table order, for the one lap the lesson needs. Seat 1 throws the axolotl it was dealt;
 *  seats 2 and 3 throw back what they drew (nothing you can use). */
export const TUTORIAL_NPC_MOVES: readonly TutorialNpcMove[] = [
  { seat: 1, draw: 'deck', discardId: TUTORIAL_TAKE_ID },
  { seat: 2, draw: 'deck', discardId: 'earth-magma-bat-0' },
  { seat: 3, draw: 'deck', discardId: 'water-freeze-rabbit-0' },
]

/** Every card of the Tavern Standard deck, in a fixed order (sorted by id), straight from the game's buildDeck. */
function tavernCardsById(): Map<string, Card> {
  const all = buildDeck(TAVERN_STANDARD, makeRng(TUTORIAL_SEED))
  const sorted = [...all].sort((a, b) => a.id.localeCompare(b.id))
  return new Map(sorted.map(c => [c.id, c]))
}

/**
 * The tutorial table: you + the three regulars, Tavern Standard, already in the playing phase (no Double Down; solo
 * deals skip it too). Your 8 sort into a Triad, a Spectrum and a pair; seat 1 holds the Mist axolotl; the deck top is
 * the rabbit, then the three cards the regulars draw. Every other card is dealt in id order, so the table is identical
 * on every machine and every run.
 */
export function tutorialDeal(): GameState {
  const pool = tavernCardsById()
  const take = (id: string): Card => {
    const c = pool.get(id)
    if (!c) throw new Error(`tutorial: card ${id} is not in the Tavern Standard deck`)
    pool.delete(id)
    return c
  }
  const yours = TUTORIAL_HAND_IDS.map(take)
  const axolotl = take(TUTORIAL_TAKE_ID)
  const deckTop = DECK_TOP_IDS.map(take)
  // fillers: the rest in id order, but never another Mist card (a regular must not throw you a different way to
  // finish the pair, and none of them may draw into the lesson's own cards)
  const rest = [...pool.values()]
  const filler = rest.filter(c => !c.id.startsWith('water-mist-'))
  const spare = rest.filter(c => c.id.startsWith('water-mist-'))
  const deal = (n: number) => filler.splice(0, n)
  const seats = soloSeats()
  const hands: Card[][] = [yours, [axolotl, ...deal(7)], deal(8), deal(8)]
  const players: Player[] = seats.map((s, i) => ({
    name: s.name, hand: hands[i], discardPile: [], isHuman: s.isHuman, doubled: false,
  }))
  const dealt: GameState = {
    deck: [...deckTop, ...filler, ...spare],
    players,
    currentPlayer: 0,
    phase: 'double-down',
    turnPhase: 'draw',
    turn: 1,
    winner: null,
    calledBy: null,
    scores: [0, 0, 0, 0],
    log: ['The cards are dealt.'],
    seed: TUTORIAL_SEED,
  }
  return startPlaying(dealt)
}

/**
 * Play the current regular's scripted turn through the real engine (drawFromDeck + discardCard). Returns null when it
 * is not a regular's turn or the script has no move for this seat on this lap (the lesson is over by then).
 */
export function tutorialNpcTurn(state: GameState, moves: readonly TutorialNpcMove[] = TUTORIAL_NPC_MOVES): GameState | null {
  if (state.phase !== 'playing' || state.currentPlayer === 0 || state.turn !== 1) return null
  const move = moves.find(m => m.seat === state.currentPlayer)
  if (!move) return null
  const seat = move.seat
  const drawn = drawFromDeck(state, seat)
  const idx = drawn.players[seat].hand.findIndex(c => c.id === move.discardId)
  if (idx < 0) return null
  return discardCard(drawn, seat, idx)
}

// ── the steps ─────────────────────────────────────────────────────────────────────────────────

/** what the page reports to the step machine. `turn-back` is the table's own event (the lap ends on you). */
export type TutorialAction =
  | { type: 'fan' }                          // a hand stack was tapped open
  | { type: 'next' }                         // the bubble's Next
  | { type: 'draw-deck' }
  | { type: 'discard'; cardId: string }
  | { type: 'turn-back' }                    // currentPlayer is 0 again after the regulars
  | { type: 'take'; seat: number }           // drew from a seat's discard pile
  | { type: 'call' }                         // Call Magi
  | { type: 'finish' }                       // Done on the tally
  | { type: 'skip' }

export type TutorialStepId = 'cards' | 'sets' | 'draw' | 'discard' | 'watch' | 'take' | 'call' | 'tally'

export interface TutorialStep {
  id: TutorialStepId
  /** CSS selectors to highlight, in order (the page's data-testids; phone table first, M401 plan section 2) */
  targets: readonly string[]
  /** the one action that completes this step; everything else is ignored */
  expect: TutorialAction
  /** key into TUTORIAL_HINTS */
  hint: string
}

/** M401 s5: the desktop board (game-board.tsx) marks each hand card with its set; its m376-group is a 3 px colour bar
 *  that takes no tap, so the Triad / Spectrum steps light the cards themselves there. Absent on the phone table. */
const DESK_MELD = (set: 'triad' | 'spectrum') => `[data-testid="m387-hand"] [data-testid="magii-hand-card"][data-meld="${set}"]`

export const TUTORIAL_STEPS: readonly TutorialStep[] = [
  { id: 'cards', targets: ['[data-testid="m376-group"][data-set="triad"]', DESK_MELD('triad')], expect: { type: 'fan' }, hint: 'magi.tutorial.cards' },
  { id: 'sets', targets: ['[data-testid="m376-group"][data-set="triad"]', '[data-testid="m376-group"][data-set="spectrum"]', DESK_MELD('triad'), DESK_MELD('spectrum')], expect: { type: 'next' }, hint: 'magi.tutorial.sets' },
  { id: 'draw', targets: ['[data-testid="magii-draw"]'], expect: { type: 'draw-deck' }, hint: 'magi.tutorial.draw' },
  { id: 'discard', targets: ['[data-testid="magii-pending-card"]', '[data-testid="m388-discard"]'], expect: { type: 'discard', cardId: TUTORIAL_DRAW_ID }, hint: 'magi.tutorial.discard' },
  { id: 'watch', targets: ['[data-testid="m376-seat-discard"]'], expect: { type: 'turn-back' }, hint: 'magi.tutorial.watch' },
  { id: 'take', targets: [`[data-testid="m376-seat-discard"][data-seat="${TUTORIAL_TAKE_SEAT}"]`], expect: { type: 'take', seat: TUTORIAL_TAKE_SEAT }, hint: 'magi.tutorial.take' },
  { id: 'call', targets: ['[data-testid="m376-call"]'], expect: { type: 'call' }, hint: 'magi.tutorial.call' },
  { id: 'tally', targets: ['[data-testid="magi-tally-row"]:first-child'], expect: { type: 'finish' }, hint: 'magi.tutorial.tally' },
]

/** The hint bubbles, SIGNED (Alex 12-03, athernyx CANON/game/shimmer-lines-batch-2026-12-03e.md, MAIN column, hint.1..8;
 *  hint.6 + hint.8 as amended at signing). Word for word: tutorial.test.ts pins every line against the canon file. */
export const TUTORIAL_HINTS: Readonly<Record<string, string>> = {
  'magi.tutorial.cards': 'Tap a stack to spread it out. Border color is the element, the corner mark is the rune, the creature is the spirit.',
  'magi.tutorial.sets': 'A set is three cards of one element and rune. All alike is a Triad worth 40, all different spirits a Spectrum worth 25.',
  'magi.tutorial.draw': 'Your turn. Tap the deck to draw a card.',
  'magi.tutorial.discard': 'It does not help your hand. Tap it, then tap Discard.',
  'magi.tutorial.watch': 'The regulars take their turns. Each one draws a card and discards a card.',
  'magi.tutorial.take': 'Your turn. That lit discard turns your pair into a set, so tap it to take it.',
  'magi.tutorial.call': 'Three sets in nine cards. Call Magi!',
  'magi.tutorial.tally': '40 and 25 and 25 makes 90. Call too early and you lose the round and 50.',
}

/** Desktop variants (>= 768 px, the desktop board: the hand is already spread, nothing to tap open), SIGNED (Alex 12-03,
 *  athernyx 917eaad, same batch file, key `<hint.N>.desktop`). A step without one shows its phone line everywhere. */
export const TUTORIAL_HINTS_DESKTOP: Readonly<Record<string, string>> = {
  'magi.tutorial.cards': 'Here is your hand. Border color is the element, the corner mark is the rune, the creature is the spirit.',
}
/** the min width (px) at which the desktop variant shows */
export const TUTORIAL_DESKTOP_MIN = 768
export const tutorialHint = (hint: string, desktop: boolean): string =>
  (desktop && TUTORIAL_HINTS_DESKTOP[hint]) || TUTORIAL_HINTS[hint]

/** The tutorial's chrome, SIGNED (same batch, MAIN column; key = the batch's id). */
export const TUTORIAL_COPY = {
  'offer.title': 'Learn to play Magi?',
  'offer.body': 'One quick hand with the regulars. It costs nothing.',
  'offer.learn': 'Learn',
  'offer.skip': 'Skip',
  'lobby.learn': 'Learn',
  'hint.next': 'Next',
  'hint.done': 'Done',
  'end.title': 'Ready for a real hand?',
  'end.body': 'Pick a buy-in and sit down. Free costs nothing, and your winnings go in your purse.',
  'end.button': 'Play a real hand',
} as const

/** the batch id of each step's hint (hint.1 .. hint.8), for the canon pin */
export const TUTORIAL_HINT_IDS: Readonly<Record<string, string>> = Object.fromEntries(
  TUTORIAL_STEPS.map((s, i) => [s.hint, `hint.${i + 1}`]),
)

export interface TutorialProgress {
  /** index into TUTORIAL_STEPS; equals TUTORIAL_STEPS.length once finished */
  step: number
  done: boolean
  skipped: boolean
}

export const TUTORIAL_START: TutorialProgress = { step: 0, done: false, skipped: false }

function matches(expect: TutorialAction, got: TutorialAction): boolean {
  if (expect.type !== got.type) return false
  if (expect.type === 'discard' && got.type === 'discard') return expect.cardId === got.cardId
  if (expect.type === 'take' && got.type === 'take') return expect.seat === got.seat
  return true
}

/** The step machine. Pure: returns the same object when the action changes nothing (a wrong tap is swallowed). */
export function tutorialStep(p: TutorialProgress, action: TutorialAction, steps: readonly TutorialStep[] = TUTORIAL_STEPS): TutorialProgress {
  if (p.done) return p
  if (action.type === 'skip') return { step: p.step, done: true, skipped: true }
  const cur = steps[p.step]
  if (!cur || !matches(cur.expect, action)) return p
  const step = p.step + 1
  return { step, done: step >= steps.length, skipped: false }
}

export function currentTutorialStep(p: TutorialProgress, steps: readonly TutorialStep[] = TUTORIAL_STEPS): TutorialStep | null {
  return p.done ? null : steps[p.step] ?? null
}

// ── never again ───────────────────────────────────────────────────────────────────────────────

/** signed-out flag (same family as `ather:magii:seeds`); signed in, the card save carries `tutorialDone` (s4) */
export const TUTORIAL_KEY = 'ather:magi:tutorial'

export interface FlagStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

/** finished OR skipped: both count as done (Alex 12-03). A storage that throws reads as not done. */
export function tutorialDone(storage: FlagStorage | null, savedDone?: boolean): boolean {
  if (savedDone) return true
  if (!storage) return false
  try { return storage.getItem(TUTORIAL_KEY) === 'done' } catch { return false }
}

export function markTutorialDone(storage: FlagStorage | null): void {
  if (!storage) return
  try { storage.setItem(TUTORIAL_KEY, 'done') } catch { /* private mode: the card save still carries it */ }
}

/** the first-visit offer card: never at a party table, never once done. The lobby Learn button ignores this. */
export function shouldOfferTutorial(opts: { storage: FlagStorage | null; savedDone?: boolean; party?: boolean }): boolean {
  if (opts.party) return false
  return !tutorialDone(opts.storage, opts.savedDone)
}
