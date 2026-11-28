// BETA M210 s1: the planning table's overhead builder keeps its lens over HER plot. Run: npx tsx src/app/shimmer/open/ather/plan-bounds.test.ts
import { plotBounds, clampBox, clampLens, PLAN_MARGIN } from './plan-bounds'
const REACH = 140   // build-mode.tsx REACH (the file draws with three; this test stays pure)
import { GRID_HALF, SQ, sqId, squareAt } from './plot'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

ok(plotBounds([]) === null, 'no squares held: no box (the lens is not boxed)')
const one = plotBounds([sqId(3, 4)], 0)!
ok(one.x0 === 3 * SQ - GRID_HALF && one.x1 === 4 * SQ - GRID_HALF && one.z0 === 4 * SQ - GRID_HALF && one.z1 === 5 * SQ - GRID_HALF, 'one square: its own 20 m box')
const s = squareAt((one.x0 + one.x1) / 2, (one.z0 + one.z1) / 2)!
ok(s.i === 3 && s.j === 4, 'the box is the square squareAt names (same frame as placement)')
const two = plotBounds([sqId(3, 4), sqId(5, 2)])!
ok(two.x0 === 3 * SQ - GRID_HALF - PLAN_MARGIN && two.x1 === 6 * SQ - GRID_HALF + PLAN_MARGIN, 'two squares: x spans both, plus the margin')
ok(two.z0 === 2 * SQ - GRID_HALF - PLAN_MARGIN && two.z1 === 5 * SQ - GRID_HALF + PLAN_MARGIN, 'two squares: z spans both, plus the margin')
ok(plotBounds(['bad', sqId(3, 4)], 0)!.x0 === one.x0, 'a junk id is skipped, not NaN')

// clampBox: inside stays, outside comes to the edge, both sides of each axis
const b = { x0: -10, x1: 10, z0: -5, z1: 5 }
const c0 = clampBox(3, -2, b); ok(c0.x === 3 && c0.z === -2, 'inside: unchanged')
const c1 = clampBox(40, 2, b); ok(c1.x === 10 && c1.z === 2, 'past x1: on the x1 edge')
const c2 = clampBox(-40, 2, b); ok(c2.x === -10, 'past x0: on the x0 edge')
const c3 = clampBox(0, 99, b); ok(c3.z === 5, 'past z1: on the z1 edge')
const c4 = clampBox(0, -99, b); ok(c4.z === -5, 'past z0: on the z0 edge')
const c5 = clampBox(77, -77, null); ok(c5.x === 77 && c5.z === -77, 'no box: as asked')

// the lens: clampView boxed to the plot. A pan 100 m off her plot (inside the old 140 m reach) stops at the plot's edge
const home = { x: (one.x0 + one.x1) / 2, z: (one.z0 + one.z1) / 2 }, box1 = plotBounds([sqId(3, 4)])!
ok(100 < REACH, 'the old reach alone would let the lens 100 m away')
const v = clampLens(home.x + 100, home.z, home.x, home.z, REACH, box1)
ok(v.x === box1.x1 && v.z === home.z, 'boxed: the lens stops at her plot edge (+margin)')
const v2 = clampLens(home.x + 100, home.z, home.x, home.z, REACH, null)
ok(v2.x === home.x + 100, 'no box given: the reach rule alone (Creative-style roaming unchanged)')
const v3 = clampLens(home.x - 3, home.z + 2, home.x, home.z, REACH, box1)
ok(v3.x === home.x - 3 && v3.z === home.z + 2, 'boxed: a pan inside her plot is free')

console.log(`plan-bounds: ${pass} pass, ${fails.length} fail`); fails.forEach(f => console.log('  ✗ ' + f)); if (fails.length) process.exit(1)
