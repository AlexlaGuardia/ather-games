// BETA M490 FIX: the 3D table's view of the match. run: npx tsx src/app/magii/lib/table3d-store.test.ts
import { tableViewOf, publishTable, subscribeTable } from './table3d-store'
let fail = 0, n = 0
const check = (m: string, c: boolean, d = '') => { n++; if (!c) { fail++; console.log(`FAIL ${m} ${d}`) } }
const card = (id: string) => ({ id, element: 'Mana' as const, rune: 'r', spirit: 's', color: '#000' })
const players = [0, 1, 2, 3].map(i => ({ name: `p${i}`, hand: Array.from({ length: 8 + (i === 2 ? 1 : 0) }, (_, j) => card(`h${i}${j}`)), discardPile: i === 3 ? [card('a'), card('b')] : [], isHuman: i === 0, doubled: false }))
const s = { deck: [card('d1'), card('d2'), card('d3')], players, currentPlayer: 1, phase: 'playing' as const }
{ const v = tableViewOf(s, 0, [3])
  check('deck count', v.deck === 3)
  check('seat 0 = you; your turn off when another plays', !v.myTurn)
  check('discards turned round to you (seat 3 = your right, k 3)', v.discards[3].length === 2 && v.discards[3][1].id === 'b')
  check('hands by relative seat', v.hands[2] === 9 && v.hands[0] === 8)
  check('takeable by relative seat', v.takeable.join() === 'false,false,false,true') }
{ const v = tableViewOf(s, 1, [3])
  check('seated at 1: your turn', v.myTurn)
  check('seated at 1: seat 3 is across (k 2)', v.discards[2].length === 2 && v.takeable[2] && !v.takeable[0])
  check('seated at 1: you never take your own discard', tableViewOf(s, 3, [3]).takeable[0] === false) }
check('game over = not your turn', !tableViewOf({ ...s, phase: 'game-over' }, 1, []).myTurn)
check('M490 s2: whose turn, as a relative seat (seat 1 plays: k 1 from seat 0, k 0 from seat 1, k 2 from seat 3)', tableViewOf(s, 0, []).turn === 1 && tableViewOf(s, 1, []).turn === 0 && tableViewOf(s, 3, []).turn === 2)
check('M490 s2: no turn once the match is over', tableViewOf({ ...s, phase: 'game-over' }, 0, []).turn === -1)
{ const got: number[] = []; publishTable(tableViewOf(s, 0, [])); const un = subscribeTable(v => got.push(v.deck))
  check('a late subscriber gets the current view at once', got.join() === '3')
  publishTable(tableViewOf({ ...s, deck: [] }, 0, [])); un(); publishTable(tableViewOf(s, 0, []))
  check('updates arrive; none after unsubscribe', got.join() === '3,0') }
console.log(`table3d-store: ${n - fail}/${n} pass`)
if (fail) process.exit(1)
