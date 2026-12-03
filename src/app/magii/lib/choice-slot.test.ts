// M388: the choice slot index + the hand without it. run: npx tsx src/app/magii/lib/choice-slot.test.ts
import { choiceSlotIdx, handIdxWithoutChoice, sortHandIntoSets } from './hand-groups'
import type { Card, Element } from './data'

let fail = 0
const check = (m: string, c: boolean, d = '') => { if (!c) { fail++; console.log(`FAIL ${m} ${d}`) } }
let n = 0
const C = (element: Element, rune: string, spirit: string): Card => ({ id: `c${n++}`, element, rune, spirit, color: '#fff' })

check('9 cards in discard phase: slot holds the 9th', choiceSlotIdx(9, true) === 8)
check('8 cards: nothing waits', choiceSlotIdx(8, true) === null)
check('not discard phase: nothing waits', choiceSlotIdx(9, false) === null)
check('hand without choice = 0..7', handIdxWithoutChoice(9, 8).join() === '0,1,2,3,4,5,6,7')
check('no choice = whole hand', handIdxWithoutChoice(8, null).length === 8)

// the drawn card would complete a set, but while it waits in the slot the hand does not stack it
{
  const h = [
    C('Storm', 'Lightning', 'fox'), C('Storm', 'Lightning', 'owl'),
    C('Water', 'Tide', 'frog'), C('Mana', 'Barrier', 'owl'), C('Earth', 'Stone', 'bat'),
    C('Earth', 'Root', 'fox'), C('Water', 'Tide', 'owl'), C('Mana', 'Barrier', 'bat'),
    C('Storm', 'Lightning', 'bat'),
  ]
  const slot = choiceSlotIdx(h.length, true)
  const s = sortHandIntoSets(h, handIdxWithoutChoice(h.length, slot))
  const shown = [...s.stacks.flatMap(g => g.idx), ...s.loose]
  check('the slot card is not in the hand', !shown.includes(8) && shown.length === 8, JSON.stringify(s))
  // once kept (a hand card discarded), it joins and sorts into its set
  const kept = h.filter((_, i) => i !== 3)
  const s2 = sortHandIntoSets(kept)
  check('kept card joins its set', s2.stacks.some(g => g.set !== null && g.idx.map(i => kept[i].id).includes(h[8].id)), JSON.stringify(s2))
}
console.log(fail ? `FAIL ${fail}` : 'ALL PASS (choice-slot)')
process.exit(fail ? 1 : 0)
