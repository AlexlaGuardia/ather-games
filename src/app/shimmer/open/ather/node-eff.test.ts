// BETA M352: the node nametag's mana-efficiency band. Run: npx tsx src/app/shimmer/open/ather/node-eff.test.ts
import { nodeEff, nodeEffOf, YELLOW_SHARE, NODE_EFF_COLOR } from './node-eff'
import { TREE_DIAL, skillDial } from './gather-dials'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

ok(YELLOW_SHARE === 0.5, 'yellow starts past half the bar')
// the edges
ok(nodeEff(101, 100) === 'red', 'cost over the bar = red')
ok(nodeEff(100, 100) === 'yellow', 'exactly the bar = yellow (it can finish, just)')
ok(nodeEff(51, 100) === 'yellow', 'over half = yellow')
ok(nodeEff(50, 100) === 'white', 'exactly half = white')
ok(nodeEff(5, 100) === 'white', 'cheap = white')
ok(nodeEff(0, 0) === 'white', 'a node with nothing left is never red')
ok(nodeEff(1, 0) === 'red', 'an empty bar: anything is red')
ok(nodeEff(NaN, 100) === 'red' && nodeEff(10, NaN) === 'red', 'a broken number reads as the warning, never as comfortable')
ok(nodeEff(10, -5) === 'red', 'a negative bar is empty')
// monotone: more cost never lighter, more mana never darker
const rank = { white: 0, yellow: 1, red: 2 } as const
for (let m = 0; m <= 120; m += 3) for (let c = 0; c < 130; c += 2) {
  ok(rank[nodeEff(c + 2, m)] >= rank[nodeEff(c, m)], `dearer never lighter (${c}/${m})`)
  ok(rank[nodeEff(c, m + 3)] <= rank[nodeEff(c, m)], `more mana never darker (${c}/${m})`)
}
// the done-check's pair: a newborn (worn pruner = rung 1, level 1) at 30 mana
const lvl1 = (d: typeof TREE_DIAL.goldwood | typeof TREE_DIAL.starwillow) => skillDial(d, 1)
ok(nodeEffOf(lvl1(TREE_DIAL.starwillow), 1, undefined, 30) === 'red', 'newborn at 30: Starwillow (~300 one rung low) is red')
ok(nodeEffOf(lvl1(TREE_DIAL.starwillow), 1, undefined, 100) === 'red', 'newborn at a full 100: Starwillow is still red')
ok(nodeEffOf(lvl1(TREE_DIAL.goldwood), 1, undefined, 30) === 'white', 'newborn at 30: Goldwood (5) is white')
ok(nodeEffOf(lvl1(TREE_DIAL.goldwood), 1, undefined, 8) === 'yellow', 'newborn at 8: Goldwood (5) is yellow')
// work done shrinks the cost: a 90% worked Starwillow (30 left) at 100 mana is white
ok(nodeEffOf(TREE_DIAL.starwillow, 1, { node: 'tree', id: 'x', p: 0.9, until: 0, drops: [] }, 100) === 'white', 'part-worked node reads what is LEFT')
ok(NODE_EFF_COLOR.red !== NODE_EFF_COLOR.white && NODE_EFF_COLOR.yellow !== NODE_EFF_COLOR.white, 'three distinct colours')

if (fails.length) { console.error(`node-eff: ${fails.length} FAILED of ${pass + fails.length}\n  ` + fails.slice(0, 12).join('\n  ')); process.exit(1) }
console.log(`node-eff: all ${pass} passed`)
