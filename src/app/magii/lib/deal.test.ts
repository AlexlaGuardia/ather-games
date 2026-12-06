// BETA M490: the deal plan + match-start test. run: npx tsx src/app/magii/lib/deal.test.ts
import { dealPlan, dealMs, isMatchStart, DEAL } from './deal'
import { initGame, startPlaying } from './engine'

let fail = 0, n = 0
const check = (m: string, c: boolean, d = '') => { n++; if (!c) { fail++; console.log(`FAIL ${m} ${d}`) } }

const plan = dealPlan([8, 8, 8, 8])
check('32 cards dealt', plan.length === 32, String(plan.length))
check('every seat gets 8, idx 0..7 once each', [0, 1, 2, 3].every(s => plan.filter(f => f.seat === s).map(f => f.idx).join() === '0,1,2,3,4,5,6,7'))
check('round the table from your left, you last', plan.slice(0, 4).map(f => f.seat).join() === '1,2,3,0', plan.slice(0, 4).map(f => f.seat).join())
check('one card at a time, in order', plan.every((f, i) => f.startMs === i * DEAL.staggerMs && f.landMs - f.startMs === DEAL.flightMs))
check('deal length = last start + one flight', dealMs(plan) === 31 * DEAL.staggerMs + DEAL.flightMs, String(dealMs(plan)))
check('the whole deal is short (< 2.5 s)', dealMs(plan) < 2500, String(dealMs(plan)))
check('the wait cap ends the hide', DEAL.waitMs > 0 && DEAL.waitMs <= 5000)
const odd = dealPlan([8, 7, 8, 8])
check('a short hand is skipped in the last round', odd.length === 31 && odd.filter(f => f.seat === 1).length === 7)
check('no cards = no deal', dealPlan([0, 0, 0, 0]).length === 0 && dealMs([]) === 0)

const s0 = startPlaying(initGame())
check('a fresh table is at its start', isMatchStart(s0))
const before = initGame()
check('the double-down phase is not', !isMatchStart(before))
const drew = { ...s0, turnPhase: 'discard' as const }
check('after a draw it is not', !isMatchStart(drew))
const later = { ...s0, turn: 2 }
check('a later turn is not', !isMatchStart(later))
const disc = structuredClone(s0); disc.players[2].discardPile.push(disc.deck.pop()!)
check('a table with a discard is not (joined mid-game)', !isMatchStart(disc))
const logged = { ...s0, log: [...s0.log, 'Renna drew.'] }
check('a table with moves in its log is not', !isMatchStart(logged))

console.log(`${n - fail}/${n} pass`)
process.exit(fail ? 1 : 0)
