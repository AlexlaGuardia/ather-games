// M387: the hand as melds (complete sets stacked, then partial groups stacked (s1b), true singles loose). run: npx tsx src/app/magii/lib/hand-stacks.test.ts
import { sortHandIntoSets, layoutHand, handUnits, fitHandCardW, SHOW_BURIED, SHOW_TOP } from './hand-groups'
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
// 2. one set + near misses (M387 s1b): the set stacked first, then each pair stacked (partial groups), then the single
{
  const h = [
    C('Earth', 'Stone', 'turtle'), C('Mana', 'Barrier', 'owl'), C('Earth', 'Stone', 'turtle'),
    C('Mana', 'Barrier', 'owl'), C('Mana', 'Barrier', 'owl'), C('Water', 'Tide', 'frog'),
    C('Water', 'Tide', 'axolotl'), C('Storm', 'Gale', 'bat'),
  ]
  const s = sortHandIntoSets(h)
  check('owl triad first', s.stacks[0]?.set === 'triad' && s.stacks[0].idx.every(i => h[i].spirit === 'owl'), JSON.stringify(s))
  check('then the two pairs, partial', s.stacks.length === 3 && s.stacks.slice(1).every(g => g.set === null && g.idx.length === 2), JSON.stringify(s))
  check('turtle pair stacked', s.stacks[1]?.idx.sort().join() === '0,2', JSON.stringify(s))
  check('tide pair stacked', s.stacks[2]?.idx.sort().join() === '5,6', JSON.stringify(s))
  check('one true single loose', s.loose.join() === '7', JSON.stringify(s.loose))
  const { slots } = layoutHand(s, 80)
  check('partial geometry: buried 1/4, top 1/2', slots.map(x => x.visible).join() === '20,20,40,20,40,20,40,80', slots.map(x => x.visible).join())
}
// 2b. a near-set that is not a set (owl owl fox: no triad, no spectrum) stacks whole, bigger partials first
{
  const h = [C('Water', 'Tide', 'frog'), C('Storm', 'Gale', 'owl'), C('Earth', 'Stone', 'fox'), C('Storm', 'Gale', 'owl'),
    C('Water', 'Tide', 'frog'), C('Storm', 'Gale', 'fox')]
  const s = sortHandIntoSets(h)
  check('near-set of 3 first, then the pair', s.stacks.map(g => `${g.idx.length}:${g.set}`).join() === '3:null,2:null', JSON.stringify(s))
  check('fox single loose', s.loose.join() === '2', JSON.stringify(s))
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
// 4b. M543 s3: the phone floor lifts a buried card's sliver to minVisible; a wider share is kept; the last card stays whole
{
  const h = [C('Mana', 'Barrier', 'owl'), C('Mana', 'Barrier', 'owl'), C('Mana', 'Barrier', 'owl'), C('Earth', 'Stone', 'fox'), C('Water', 'Tide', 'frog')]
  const s = sortHandIntoSets(h)
  const { slots, width } = layoutHand(s, 80, 38)
  check('floor run', slots.map(x => x.visible).join() === '38,38,40,40,80', slots.map(x => x.visible).join())
  check('floor width', width === 236, `${width}`)
  check('fit shrinks to the room', fitHandCardW(s, 200, 82, 38) < 80 && layoutHand(s, fitHandCardW(s, 200, 82, 38), 38).width <= 200)
}
// 5. property: every dealt hand (8 and 9 cards): a partition, every stack a true set of three, loose holds no set the
//    stacks could have taken greedily, and an 8-card hand fits a 390 phone at 82 px cards
let dealt = 0, fan1 = 0, fan2 = 0, withSet = 0
for (let sd = 0; sd < 400; sd++) {
  const st = initGame(undefined, `m387-${sd}`)
  for (const p of st.players) {
    const hand = sd % 2 ? [...p.hand, st.deck[sd % st.deck.length]] : p.hand
    const s = sortHandIntoSets(hand)
    const got = [...s.stacks.flatMap(g => g.idx), ...s.loose].sort((a, b) => a - b)
    check(`seed ${sd}: partition`, got.join() === hand.map((_, i) => i).join(), got.join())
    check(`seed ${sd}: set stacks are true sets of 3`, s.stacks.filter(g => g.set).every(g => g.idx.length === 3 && classifySet(hand[g.idx[0]], hand[g.idx[1]], hand[g.idx[2]])?.type === g.set))
    // s1b: set stacks first, then partial groups (2+ cards of one element + rune, not a set), no two loose cards alike
    const kind = s.stacks.map(g => (g.set ? 'S' : 'P')).join('')
    check(`seed ${sd}: sets before partials`, /^S*P*$/.test(kind), kind)
    check(`seed ${sd}: partials belong together`, s.stacks.filter(g => !g.set).every(g => g.idx.length >= 2 &&
      g.idx.every(i => hand[i].element === hand[g.idx[0]].element && hand[i].rune === hand[g.idx[0]].rune)), JSON.stringify(s))
    const lk = s.loose.map(i => `${hand[i].element}|${hand[i].rune}`)
    check(`seed ${sd}: loose are true singles`, new Set(lk).size === lk.length, lk.join())
    if (hand.length === 8) { dealt++; if (s.stacks.length >= 1) fan1++; if (s.stacks.length >= 2) fan2++; if (s.stacks.some(g => g.set)) withSet++ }
    let leftover = false
    const L = s.loose
    for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) for (let c = b + 1; c < L.length; c++)
      if (classifySet(hand[L[a]], hand[L[b]], hand[L[c]])) leftover = true
    check(`seed ${sd}: no set left loose`, !leftover, JSON.stringify(s))
    // the phone hand holds 8 (the 9th waits in the pending slot); 9 loose cards (desktop) is 5 units
    // M543 s3 (phone, 390): with the 38 px floor every 8-card hand still fits, no card shows under 38 px, and cards stay >= 72 px
    if (hand.length === 8) {
      const w = fitHandCardW(s, 390 - 16, 82, 38), lay = layoutHand(s, w, 38)
      check(`seed ${sd}: phone strip >= 38`, lay.slots.every(x => x.visible >= 38) && lay.width <= 390 - 16 && w >= 72, `${w} ${lay.width} ${lay.slots.map(x => x.visible)}`)
    }
    check(`seed ${sd}: fits`, handUnits(s) <= (hand.length === 8 ? 4.5 : 5) && (hand.length > 8 || handUnits(s) * 82 <= 390 - 16), `${handUnits(s)}`)
  }
}
console.log(`8-card deals: ${dealt}; >=1 stack ${fan1} (${Math.round(100 * fan1 / dealt)}%), >=2 stacks ${fan2} (${Math.round(100 * fan2 / dealt)}%), a full set ${withSet} (${Math.round(100 * withSet / dealt)}%)`)
console.log(fail ? `FAIL ${fail}` : 'PASS hand-stacks')
process.exit(fail ? 1 : 0)
