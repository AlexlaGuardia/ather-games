// M414: the desktop hand spreads evenly across the free width. run: npx tsx src/app/magii/lib/hand-spread.test.ts
import { sortHandIntoSets, layoutHand, spreadHand } from './hand-groups'
import type { Card, Element } from './data'

let fail = 0
const check = (m: string, c: boolean, d = '') => { if (!c) { fail++; console.log(`FAIL ${m} ${d}`) } else console.log(`ok ${m}`) }
let n = 0
const C = (element: Element, rune: string, spirit: string): Card => ({ id: `c${n++}`, element, rune, spirit, color: '#fff' })
const h = [
  C('Storm', 'Lightning', 'fox'), C('Mana', 'Barrier', 'owl'), C('Storm', 'Lightning', 'owl'),
  C('Water', 'Tide', 'frog'), C('Water', 'Tide', 'frog'), C('Mana', 'Barrier', 'owl'),
  C('Storm', 'Lightning', 'bat'), C('Earth', 'Stone', 'turtle'),
]
const W = 96, GAP = 72
const base = layoutHand(sortHandIntoSets(h), W)
const gaps = (s: { x: number }[]) => s.slice(1).map((c, k) => c.x - s[k].x - W)

// 1. room to spare: every gap equal, no overlap, order kept, width inside the free width
const a = spreadHand(base, W, 1088, GAP)!
const ga = gaps(a.slots)
check('even gaps at 1088', new Set(ga).size === 1, ga.join())
check('no overlap at 1088', ga[0] >= 0, ga.join())
check('order kept', a.slots.map(s => s.i).join() === base.slots.map(s => s.i).join())
check('fits 1088', a.width <= 1088, String(a.width))
// 2. more room = wider gaps, capped at maxGap
const b = spreadHand(base, W, 1376, GAP)!
check('wider gaps with more room', gaps(b.slots)[0] > ga[0], `${gaps(b.slots)[0]} vs ${ga[0]}`)
check('gap capped', gaps(b.slots)[0] === GAP, String(gaps(b.slots)[0]))
// 3. too narrow: overlap, but evenly, and still inside the width
const c = spreadHand(base, W, 500, GAP)!
const gc = gaps(c.slots)
check('even overlap when it does not fit', new Set(gc).size === 1 && gc[0] < 0, gc.join())
check('fits 500', c.width <= 500, String(c.width))
// 4. degenerate
check('empty = null', spreadHand({ slots: [] }, W, 1000, GAP) === null)
check('one card at 0', spreadHand({ slots: [base.slots[0]] }, W, 1000, GAP)!.slots[0].x === 0)

console.log(fail ? `FAIL ${fail}` : 'PASS')
process.exit(fail ? 1 : 0)
