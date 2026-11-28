// BETA M257 s2 (11-28): the Wilds ground builds a piece only near the keeper and gives it back far away (wilds-scene.tsx Ground).
// Before: every mounted tile (a 5x5 ring) built all 64 pieces whatever the distance and kept them = browser memory climbing.
import { groundReach, GROUND_BUILD_R, GROUND_DROP_R, TREE_DRAW_R } from './wilds-scene'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m) } }
const R = 88   // a piece's half-diagonal (125 m square)
ok(GROUND_BUILD_R > TREE_DRAW_R, `every piece that can be DRAWN is built (build ${GROUND_BUILD_R} > draw ${TREE_DRAW_R})`)
ok(GROUND_DROP_R > GROUND_BUILD_R + 60, `a gap between build and drop, so pacing a border never churns (${GROUND_BUILD_R}..${GROUND_DROP_R})`)
ok(groundReach(0, R) === 'build', 'the piece under the keeper is built')
ok(groundReach(TREE_DRAW_R + R - 1, R) === 'build', 'a piece at the draw edge is built')
ok(groundReach(GROUND_BUILD_R + R + 1, R) === 'keep', 'just past build range: kept if built, not built if not')
ok(groundReach(GROUND_DROP_R + R - 1, R) === 'keep', 'just inside drop range: kept')
ok(groundReach(GROUND_DROP_R + R + 1, R) === 'drop', 'past drop range: given back')
// a tile two away (the 5x5 ring's outer band) is ~1 km off: none of its 64 pieces is built
const far = [] as string[]
for (let J = 0; J < 8; J++) for (let I = 0; I < 8; I++) { const cx = 2000 - 500 + 62.5 + I * 125, cz = -500 + 62.5 + J * 125; far.push(groundReach(Math.hypot(cx, cz), R)) }
ok(far.every(x => x !== 'build'), `a tile 2 away builds nothing (${far.filter(x => x === 'build').length} of 64)`)
// the keeper's own tile builds only the pieces round it, not all 64
const own = [] as string[]
for (let J = 0; J < 8; J++) for (let I = 0; I < 8; I++) own.push(groundReach(Math.hypot(-500 + 62.5 + I * 125, -500 + 62.5 + J * 125), R))
const nb = own.filter(x => x === 'build').length
ok(nb > 4 && nb < 64, `own tile, keeper at the centre: ${nb} of 64 built`)
console.log(`ground-reach: ${pass} pass, ${fail} fail`); process.exit(fail ? 1 : 0)
