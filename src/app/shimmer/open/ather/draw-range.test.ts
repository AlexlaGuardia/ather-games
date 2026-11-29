// BETA M293: the standing things' draw range. npx tsx src/app/shimmer/open/ather/draw-range.test.ts
import { DRAW_R, RELAY_M, nearOf, sameNear } from './draw-range'
import { TREE_DRAW_R } from './wilds-scene'
import { DAY, NIGHT } from '../shared/sky-palette'
let fails = 0
const ok = (c: boolean, m: string) => { if (!c) fails++; console.log(c ? '  ok  ' : '  FAIL', m) }
ok(DRAW_R === TREE_DRAW_R, `the same ring as the trees (${DRAW_R} = ${TREE_DRAW_R})`)
ok(DRAW_R > DAY.fogFar && DRAW_R > NIGHT.fogFar, 'past the fog by day and by night (nothing un-fogged is dropped)')
ok(DRAW_R - RELAY_M > DAY.fogFar, 'even a full relay step behind, the ring still reaches past the day fog')
const items = [{ x: 0, z: 0 }, { x: DRAW_R - 1, z: 0 }, { x: DRAW_R + 1, z: 0 }, { x: 0, z: -DRAW_R }, { x: 300, z: 300 }]
const n = nearOf(items, 0, 0)
ok(n.length === 3 && n[0] === items[0] && n[1] === items[1] && n[2] === items[3], 'inside (and on) the ring kept, outside dropped, same objects in order')
ok(nearOf(items, 300, 300, 1).length === 1, 'measured from the given point, with the given radius')
ok(sameNear(n, nearOf(items, 0, -0.5)), 'same members = same near (no re-render)')
ok(!sameNear(n, nearOf(items, 2, 0)) && !sameNear(null, n), 'a member gained or lost = new near; none yet = new')
console.log(fails ? `draw-range: ${fails} FAIL` : 'draw-range: all pass'); process.exit(fails ? 1 : 0)
