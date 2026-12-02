// M376: the phone hand's groups of three. run: npx tsx src/app/magii/lib/hand-groups.test.ts
import { groupHandInThrees } from './hand-groups'
import { initGame, findBestSets } from './engine'
import type { Card, Element } from './data'

let fail = 0
const check = (m: string, c: boolean, d = '') => { if (!c) { fail++; console.log(`FAIL ${m} ${d}`) } }
let n = 0
const C = (element: Element, rune: string, spirit: string): Card => ({ id: `c${n++}`, element, rune, spirit, color: '#fff' })

// 1. a complete 9-card hand groups into its three sets, triads first
{
  const h = [
    C('Storm', 'Lightning', 'fox'), C('Mana', 'Barrier', 'owl'), C('Storm', 'Lightning', 'owl'),
    C('Water', 'Tide', 'frog'), C('Water', 'Tide', 'frog'), C('Mana', 'Barrier', 'owl'),
    C('Storm', 'Lightning', 'bat'), C('Water', 'Tide', 'frog'), C('Mana', 'Barrier', 'owl'),
  ]
  const g = groupHandInThrees(h)
  check('9 cards = 3 groups', g.length === 3, JSON.stringify(g))
  check('every group is a set', g.every(x => x.set !== null), JSON.stringify(g))
  check('triads first', g[0].set === 'triad' && g[1].set === 'triad' && g[2].set === 'spectrum', JSON.stringify(g.map(x => x.set)))
  check('engine agrees it is complete', findBestSets(h) !== null)
}
// 2. 8 cards, one set + partials: 3 + 3 + 2, the set first, pairs kept together
{
  const h = [
    C('Earth', 'Stone', 'turtle'), C('Mana', 'Barrier', 'owl'), C('Earth', 'Stone', 'turtle'),
    C('Mana', 'Barrier', 'owl'), C('Mana', 'Barrier', 'owl'), C('Water', 'Tide', 'frog'),
    C('Water', 'Tide', 'axolotl'), C('Storm', 'Gale', 'bat'),
  ]
  const g = groupHandInThrees(h)
  check('8 cards = 3 groups', g.length === 3, JSON.stringify(g))
  check('sizes 3,3,2', g.map(x => x.idx.length).join() === '3,3,2', JSON.stringify(g))
  check('the owl triad is group 1', g[0].set === 'triad' && g[0].idx.every(i => h[i].spirit === 'owl'))
  const together = (a: number, b: number) => g.some(x => x.idx.includes(a) && x.idx.includes(b))
  check('turtle pair kept together', together(0, 2), JSON.stringify(g))
  check('tide pair kept together', together(5, 6), JSON.stringify(g))
}
// 3. four pairs (no room for 4 groups): still exactly 3 groups, pairs split only when they must
{
  const h = [
    C('Earth', 'Stone', 'turtle'), C('Earth', 'Stone', 'fox'), C('Mana', 'Barrier', 'owl'), C('Mana', 'Barrier', 'bat'),
    C('Water', 'Tide', 'frog'), C('Water', 'Tide', 'owl'), C('Storm', 'Gale', 'bat'), C('Storm', 'Gale', 'fox'),
  ]
  const g = groupHandInThrees(h)
  check('four pairs -> 3 groups', g.length === 3, JSON.stringify(g))
}
// 4. property: every dealt hand, every subset `only`: a partition of exactly the given indices, ceil(n/3) groups, none over 3
for (let s = 0; s < 400; s++) {
  const st = initGame(undefined, `m376-${s}`)
  for (const p of st.players) {
    const hand = s % 2 ? [...p.hand, st.deck[s % st.deck.length]] : p.hand
    const only = s % 3 === 0 ? hand.map((_, i) => i).slice(0, 8) : undefined
    const g = groupHandInThrees(hand, only)
    const want = only ?? hand.map((_, i) => i)
    const got = g.flatMap(x => x.idx).sort((a, b) => a - b)
    check(`seed ${s}: partition`, got.join() === [...want].sort((a, b) => a - b).join(), `${got} vs ${want}`)
    check(`seed ${s}: ceil(n/3) groups`, g.length === Math.ceil(want.length / 3), `${g.length}`)
    check(`seed ${s}: none over 3`, g.every(x => x.idx.length <= 3 && x.idx.length > 0))
    check(`seed ${s}: set flags are true sets`, g.every(x => x.set === null || x.idx.length === 3))
  }
}
console.log(fail ? `FAIL ${fail}` : 'PASS hand-groups')
process.exit(fail ? 1 : 0)
