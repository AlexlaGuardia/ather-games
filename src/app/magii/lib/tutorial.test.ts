// M401 s2: the tutorial engine. run: npx tsx src/app/magii/lib/tutorial.test.ts
// Replays the whole scripted lesson through the REAL engine and asserts the rules themselves score it 90.
import {
  tutorialDeal, tutorialNpcTurn, tutorialStep, currentTutorialStep, tutorialDone, markTutorialDone, shouldOfferTutorial,
  TUTORIAL_STEPS, TUTORIAL_START, TUTORIAL_HINTS, TUTORIAL_HINTS_DESKTOP, tutorialHint, TUTORIAL_NPC_MOVES, TUTORIAL_HAND_IDS, TUTORIAL_DRAW_ID,
  TUTORIAL_TAKE_ID, TUTORIAL_TAKE_SEAT, TUTORIAL_SCORE, TUTORIAL_KEY, TUTORIAL_COPY, TUTORIAL_HINT_IDS,
  type TutorialAction, type TutorialProgress, type FlagStorage,
} from './tutorial'
import { drawFromDeck, drawFromDiscard, discardCard, callMagii, canCallMagii, findBestSets, scoreHand, type GameState } from './engine'
import { sortHandIntoSets } from './hand-groups'
import { buildDeck, TAVERN_STANDARD } from './data'
import { readFileSync } from 'node:fs'

let fail = 0
const check = (m: string, c: boolean, d = '') => { if (!c) { fail++; console.log(`FAIL ${m} ${d}`) } }

// 1. the deal: real cards, conservation, phase
const s0 = tutorialDeal()
{
  const all = [...s0.deck, ...s0.players.flatMap(p => p.hand)]
  const ids = new Set(all.map(c => c.id))
  const real = new Set(buildDeck(TAVERN_STANDARD).map(c => c.id))
  check('96 cards, no duplicates', all.length === 96 && ids.size === 96, `${all.length}/${ids.size}`)
  check('every card is a real Tavern Standard card', [...ids].every(id => real.has(id)))
  check('playing, your turn, draw phase', s0.phase === 'playing' && s0.currentPlayer === 0 && s0.turnPhase === 'draw')
  check('4 x 8 dealt', s0.players.every(p => p.hand.length === 8))
  check('you hold the lesson hand', s0.players[0].hand.map(c => c.id).join() === TUTORIAL_HAND_IDS.join())
  check('seat 1 holds the axolotl', s0.players[1].hand.some(c => c.id === TUTORIAL_TAKE_ID))
  check('deck top is the rabbit', s0.deck[0].id === TUTORIAL_DRAW_ID)
  check('deterministic', JSON.stringify(tutorialDeal()) === JSON.stringify(s0))
  check('regulars do not sit on the rest of the Mist line',
    s0.players.slice(1).every(p => p.hand.every(c => c.id === TUTORIAL_TAKE_ID || !c.id.startsWith('water-mist-'))))
}

// 2. the sort shows a Triad stack, a Spectrum stack and a pair
{
  const sort = sortHandIntoSets(s0.players[0].hand)
  const kinds = sort.stacks.map(s => `${s.set ?? 'pair'}:${s.idx.length}`).join(',')
  check('sort = triad, spectrum, pair', kinds === 'triad:3,spectrum:3,pair:2' && sort.loose.length === 0, kinds)
}

// 3. replay the lesson: draw, discard the rabbit, the regulars' lap, take, call
function playLesson(deal: GameState, moves = TUTORIAL_NPC_MOVES): { s: GameState; trace: string[] } {
  const trace: string[] = []
  let s = drawFromDeck(deal, 0)
  const ri = s.players[0].hand.findIndex(c => c.id === TUTORIAL_DRAW_ID)
  trace.push(`drew ${s.players[0].hand[8]?.id}`)
  check('the drawn card does not let you call', !canCallMagii(s.players[0]))
  s = discardCard(s, 0, ri)
  for (let i = 0; i < 3; i++) {
    const n = tutorialNpcTurn(s, moves)
    if (!n) { trace.push(`no npc move at seat ${s.currentPlayer}`); break }
    s = n
  }
  trace.push(`back to ${s.currentPlayer}`)
  s = drawFromDiscard(s, 0, TUTORIAL_TAKE_SEAT)
  return { s, trace }
}
const { s: s9, trace } = playLesson(s0)
{
  check('the lap ends on you', s9.currentPlayer === 0 && s9.turn === 2, trace.join(' | '))
  check('seat 1 pile top was the axolotl (now in your hand)', s9.players[0].hand.some(c => c.id === TUTORIAL_TAKE_ID), trace.join(' | '))
  check('9 cards and canCallMagii', s9.players[0].hand.length === 9 && canCallMagii(s9.players[0]))
  const sets = findBestSets(s9.players[0].hand)
  check('three sets 40+25+25', !!sets && sets.map(x => x.points).sort((a, b) => b - a).join() === '40,25,25', JSON.stringify(sets?.map(x => x.points)))
  check('engine scores the hand 90', scoreHand(s9.players[0]) === TUTORIAL_SCORE, String(scoreHand(s9.players[0])))
  const over = callMagii(s9, 0)
  check('Call Magi wins it for 90', over.phase === 'game-over' && over.winner === 0 && over.scores[0] === TUTORIAL_SCORE, `${over.winner} ${over.scores}`)
  check('no regular can call on the lap (script plays only one lap)', tutorialNpcTurn(s9) === null)
}
// the regulars' moves are the script, through the engine: the right discard piles
{
  let s = discardCard(drawFromDeck(s0, 0), 0, 8)
  const tops: string[] = []
  for (let i = 0; i < 3; i++) { s = tutorialNpcTurn(s)!; tops.push(s.players[i + 1].discardPile.at(-1)!.id) }
  check('regulars throw the scripted cards', tops.join() === TUTORIAL_NPC_MOVES.map(m => m.discardId).join(), tops.join())
  check('npc turn refuses on your turn', tutorialNpcTurn(s0) === null)
}

// 4. the step machine
const RIGHT: TutorialAction[] = [
  { type: 'fan' }, { type: 'next' }, { type: 'draw-deck' }, { type: 'discard', cardId: TUTORIAL_DRAW_ID },
  { type: 'turn-back' }, { type: 'take', seat: TUTORIAL_TAKE_SEAT }, { type: 'call' }, { type: 'finish' },
]
const WRONG: TutorialAction[] = [
  ...RIGHT, { type: 'discard', cardId: 'mana-barrier-turtle-0' }, { type: 'take', seat: 2 }, { type: 'take', seat: 3 },
]
{
  check('8 steps, in plan order', TUTORIAL_STEPS.map(s => s.id).join() === 'cards,sets,draw,discard,watch,take,call,tally')
  check('every step has a hint text and a target', TUTORIAL_STEPS.every(s => !!TUTORIAL_HINTS[s.hint] && s.targets.length > 0))
  // M401 s5: the desktop board's group bar takes no tap, so the set steps also light the desktop hand's cards
  const desk = (id: string, set: string) => TUTORIAL_STEPS.find(s => s.id === id)!.targets.some(t => t.includes('magii-hand-card') && t.includes(`data-meld="${set}"`))
  check('desktop: cards lights the Triad cards; sets lights Triad + Spectrum cards', desk('cards', 'triad') && desk('sets', 'triad') && desk('sets', 'spectrum'))
  let p: TutorialProgress = TUTORIAL_START
  RIGHT.forEach((a, i) => {
    // every OTHER action is ignored at this step (same object back)
    for (const w of WRONG) {
      if (JSON.stringify(w) === JSON.stringify(a)) continue
      check(`step ${i} ignores ${JSON.stringify(w)}`, tutorialStep(p, w) === p)
    }
    check(`step ${i} is ${TUTORIAL_STEPS[i].id}`, currentTutorialStep(p)?.id === TUTORIAL_STEPS[i].id)
    const n = tutorialStep(p, a)
    check(`step ${i} advances on ${a.type}`, n.step === i + 1 && n.done === (i === RIGHT.length - 1), JSON.stringify(n))
    p = n
  })
  check('finished: done, not skipped, no current step', p.done && !p.skipped && currentTutorialStep(p) === null)
  check('done swallows everything', tutorialStep(p, { type: 'fan' }) === p && tutorialStep(p, { type: 'skip' }) === p)
  // skip from any step = done
  for (let i = 0; i < RIGHT.length; i++) {
    let q: TutorialProgress = TUTORIAL_START
    for (let j = 0; j < i; j++) q = tutorialStep(q, RIGHT[j])
    const k = tutorialStep(q, { type: 'skip' })
    check(`skip at step ${i} = done`, k.done && k.skipped && k.step === i)
  }
  // purity
  const frozen = Object.freeze({ ...TUTORIAL_START })
  tutorialStep(frozen, { type: 'fan' })
}

// 5. the never-again flag (storage injected)
function mem(): FlagStorage & { m: Map<string, string> } {
  const m = new Map<string, string>()
  return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v) } }
}
{
  const st = mem()
  check('fresh = not done, offer shown', !tutorialDone(st) && shouldOfferTutorial({ storage: st }))
  check('party never offers', !shouldOfferTutorial({ storage: st, party: true }))
  check('card save done = done', tutorialDone(st, true) && !shouldOfferTutorial({ storage: st, savedDone: true }))
  markTutorialDone(st)
  check('marked under the key', st.m.get(TUTORIAL_KEY) === 'done' && TUTORIAL_KEY === 'ather:magi:tutorial')
  check('marked = done, no offer', tutorialDone(st) && !shouldOfferTutorial({ storage: st }))
  const boom: FlagStorage = { getItem: () => { throw new Error('x') }, setItem: () => { throw new Error('x') } }
  check('throwing storage reads not-done and does not throw', !tutorialDone(boom) && (markTutorialDone(boom), true))
  check('no storage = not done', !tutorialDone(null) && (markTutorialDone(null), true))
}

// 6. M401 s3: every word on screen is the SIGNED batch, MAIN column, word for word (canon file read, not copied)
{
  const canon = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-03e.md', 'utf-8')
  check('canon batch is signed', /^\*\*SIGNED by Alex 2026-12-03/.test(canon))
  /** MAIN cell of a `| \`id\` | where | placeholder | MAIN | ALT |` row */
  const main = (id: string): string | null => {
    const row = canon.split('\n').find(l => l.startsWith(`| \`${id}\` |`))
    return row ? row.split('|').map(c => c.trim())[4] ?? null : null
  }
  for (const s of TUTORIAL_STEPS) {
    const id = TUTORIAL_HINT_IDS[s.hint]
    check(`${s.id}: hint = signed ${id}`, !!id && main(id) === TUTORIAL_HINTS[s.hint], `${main(id)} vs ${TUTORIAL_HINTS[s.hint]}`)
  }
  // desktop variants (athernyx 917eaad): `<hint.N>.desktop`, MAIN is column 3 of that 3-column table
  const mainDesk = (id: string): string | null => canon.split('\n').find(l => l.startsWith(`| \`${id}\` |`))?.split('|').map(c => c.trim())[3] ?? null
  check('hint.1.desktop = signed', mainDesk('hint.1.desktop') === TUTORIAL_HINTS_DESKTOP['magi.tutorial.cards'], String(mainDesk('hint.1.desktop')))
  for (const k of Object.keys(TUTORIAL_HINTS_DESKTOP)) check(`desktop ${k} = signed`, mainDesk(`${TUTORIAL_HINT_IDS[k]}.desktop`) === TUTORIAL_HINTS_DESKTOP[k])
  check('desktop shows the desktop line', tutorialHint('magi.tutorial.cards', true) === TUTORIAL_HINTS_DESKTOP['magi.tutorial.cards'])
  check('phone keeps its line', tutorialHint('magi.tutorial.cards', false) === TUTORIAL_HINTS['magi.tutorial.cards'])
  check('a step without a desktop line shows its phone line on desktop', tutorialHint('magi.tutorial.draw', true) === TUTORIAL_HINTS['magi.tutorial.draw'])
  for (const [id, text] of Object.entries(TUTORIAL_COPY)) check(`chrome ${id} = signed`, main(id) === text, `${main(id)} vs ${text}`)
  // the lobby rules lines (page.tsx renders them with &mdash; / strong tags; compare the text)
  const page = readFileSync(new URL('../page.tsx', import.meta.url), 'utf-8')
  const flat = page.replace(/<[^>]+>/g, '').replace(/&mdash;/g, '—').replace(/&times;/g, '×').replace(/\s+/g, ' ')
  for (const id of ['lobby.triad', 'lobby.howto.triad', 'lobby.howto.spectrum']) {
    const want = main(id)
    check(`page shows signed ${id}`, !!want && flat.includes(want!), String(want))
  }
  check('old Triad line gone', !flat.includes('Same spirit × 3'))
}

if (fail) { console.log(`\n${fail} FAILED`); process.exit(1) }
console.log('tutorial: all passed')
