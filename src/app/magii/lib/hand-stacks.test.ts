// M387: the hand as melds (complete sets stacked, the rest loose). run: npx tsx src/app/magii/lib/hand-stacks.test.ts
import { sortHandIntoSets, layoutHand, handUnits, SHOW_BURIED, SHOW_TOP } from './hand-groups'
import { initGame, classifySet } from './engine'
import type { Card, Element } from './data'

let fail = 0
const check = (m: string, c: boolean, d = '') => { if (!c) { fail++; console.log(`FAIL ${m} ${d}`) } }
let n = 0
const C = (element: Element, rune: string, spirit: string): Card => ({ id: `c${n++}`, element, rune, spirit, color: '#fff' })

// 1. a complete hand: three stacks, nothing loose, triads first
{
  const h = [
    C('Storm', 'Lightning', 'fox'), C('Mana', 'Barrier', 'owl'), C('Storm', 'Lightning', 'owl'),
    C('Water', 'Tide', 'frog'), C('Water', 'Tide', 'frog'), C('Mana', 'Barrier', 'owl'),
    C('Storm', 'Lightning', 'bat'), C('Water', 'Tide', 'frog'), C('Mana', 'Barrier', 'owl'),
  ]
  const s = sortHandIntoSets(h)
  check('3 stacks', s.stacks.length === 3 && s.loose.length === 0, JSON.stringify(s))
  check('triads first', s.stacks.map(g => g.set).join() === 'triad,triad,spectrum', JSON.stringify(s))
}
// 2. one set + near misses: the set stacked, the other five loose, pairs side by side
{
  const h = [
    C('Earth', 'Stone', 'turtle'), C('Mana', 'Barrier', 'owl'), C('Earth', 'Stone', 'turtle'),
    C('Mana', 'Barrier', 'owl'), C('Mana', 'Barrier', 'owl'), C('Water', 'Tide', 'frog'),
    C('Water', 'Tide', 'axolotl'), C('Storm', 'Gale', 'bat'),
  ]
  const s = sortHandIntoSets(h)
  check('one stack, the owl triad', s.stacks.length === 1 && s.stacks[0].set === 'triad' && s.stacks[0].idx.every(i => h[i].spirit === 'owl'), JSON.stringify(s))
  check('five loose', s.loose.length === 5, JSON.stringify(s))
  const adj = (a: number, b: number) => Math.abs(s.loose.indexOf(a) - s.loose.indexOf(b)) === 1
  check('turtle pair adjacent', adj(0, 2), JSON.stringify(s.loose))
  check('tide pair adjacent', adj(5, 6), JSON.stringify(s.loose))
}
// 3. no sets: everything loose
{
  const h = [C('Earth', 'Stone', 'turtle'), C('Mana', 'Barrier', 'owl'), C('Water', 'Tide', 'frog'), C('Storm', 'Gale', 'bat')]
  const s = sortHandIntoSets(h)
  check('no stacks', s.stacks.length === 0 && s.loose.length === 4)
}
// 4. geometry: a stack shows a quarter, a quarter, a half; a loose card a half; the last card whole
{
  const h = [C('Mana', 'Barrier', 'owl'), C('Mana', 'Barrier', 'owl'), C('Mana', 'Barrier', 'owl'), C('Earth', 'Stone', 'fox'), C('Water', 'Tide', 'frog')]
  const s = sortHandIntoSets(h)
  const W = 80
  const { slots, width } = layoutHand(s, W)
  check('visible run', slots.map(x => x.visible).join() === '20,20,40,40,80', slots.map(x => x.visible).join())
  check('depths', slots.map(x => x.depth).join() === '2,1,0,0,0', slots.map(x => x.depth).join())
  check('x accumulates', slots.every((x, k) => k === 0 ? x.x === 0 : x.x === slots[k - 1].x + slots[k - 1].visible))
  check('width = units x W', width === Math.round(handUnits(s) * W), `${width} vs ${handUnits(s) * W}`)
  check('fractions', SHOW_BURIED === 0.25 && SHOW_TOP === 0.5)
}
// 5. property: every dealt hand (8 and 9 cards): a partition, every stack a true set of three, loose holds no set the
//    stacks could have taken greedily, and an 8-card hand fits a 390 phone at 82 px cards
for (let sd = 0; sd < 400; sd++) {
  const st = initGame(undefined, `m387-${sd}`)
  for (const p of st.players) {
    const hand = sd % 2 ? [...p.hand, st.deck[sd % st.deck.length]] : p.hand
    const s = sortHandIntoSets(hand)
    const got = [...s.stacks.flatMap(g => g.idx), ...s.loose].sort((a, b) => a - b)
    check(`seed ${sd}: partition`, got.join() === hand.map((_, i) => i).join(), got.join())
    check(`seed ${sd}: stacks are sets of 3`, s.stacks.every(g => g.idx.length === 3 && classifySet(hand[g.idx[0]], hand[g.idx[1]], hand[g.idx[2]])?.type === g.set))
    let leftover = false
    const L = s.loose
    for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) for (let c = b + 1; c < L.length; c++)
      if (classifySet(hand[L[a]], hand[L[b]], hand[L[c]])) leftover = true
    check(`seed ${sd}: no set left loose`, !leftover, JSON.stringify(s))
    // the phone hand holds 8 (the 9th waits in the pending slot); 9 loose cards (desktop) is 5 units
    check(`seed ${sd}: fits`, handUnits(s) <= (hand.length === 8 ? 4.5 : 5) && (hand.length > 8 || handUnits(s) * 82 <= 390 - 16), `${handUnits(s)}`)
  }
}
console.log(fail ? `FAIL ${fail}` : 'PASS hand-stacks')
process.exit(fail ? 1 : 0)
