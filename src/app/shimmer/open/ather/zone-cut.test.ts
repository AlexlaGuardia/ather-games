// M550: the zone cut's organic edge (zone-cut.ts). Run: npx tsx src/app/shimmer/open/ather/zone-cut.test.ts
import assert from 'node:assert/strict'
import { organicRing, warpAt, WARP_M, CUT_STEP_M } from './zone-cut'

// 1. bounded: no point moves more than WARP_M on either axis (the reveal stays where the zone is)
let maxD = 0
for (let x = -3000; x <= 3000; x += 37) for (let z = -3000; z <= 3000; z += 41) { const d = warpAt(x, z); maxD = Math.max(maxD, Math.abs(d.x), Math.abs(d.z)) }
assert.ok(maxD <= WARP_M + 1e-9, `warp bounded by WARP_M (${maxD.toFixed(2)})`)
assert.ok(maxD > WARP_M * 0.6, `warp actually bends (max ${maxD.toFixed(2)} m)`)

// 2. a straight edge is no longer straight: the tile square's top edge wanders off its line by many metres
const square = [{ x: -500, z: -500 }, { x: 500, z: -500 }, { x: 500, z: 500 }, { x: -500, z: 500 }]
const ring = organicRing(square, 2000, -1000)
const top = ring.filter(p => p.z < -400 && Math.abs(p.x) < 450)
const dev = Math.max(...top.map(p => p.z + 500)) - Math.min(...top.map(p => p.z + 500))
assert.ok(dev > 15, `the top edge bends (${dev.toFixed(1)} m spread)`)
assert.ok(ring.length >= (4000 / CUT_STEP_M) - 4, `edges are sampled every ${CUT_STEP_M} m (${ring.length} pts)`)

// 3. WORLD-SEEDED: the seam between two tiles bends the same from both sides. Tile A (centre 0,0) east edge x=500 and tile B
// (centre 1000,0) west edge x=-500 are the same world line; a sample at the same world z lands at the same world point.
const A = organicRing([{ x: 0, z: -500 }, { x: 500, z: -500 }, { x: 500, z: 500 }, { x: 0, z: 500 }], 0, 0)
const B = organicRing([{ x: -500, z: 500 }, { x: -500, z: -500 }, { x: 0, z: -500 }, { x: 0, z: 500 }], 1000, 0)
// A's east edge = samples 50..149 (z = -500 + 10i), B's west edge = samples 0..99 (z = 500 - 10j): world z matches at j = 100 - i
let worst = 0
for (let i = 1; i < 100; i++) { const p = A[50 + i], q = B[100 - i]; worst = Math.max(worst, Math.hypot(p.x - (q.x + 1000), p.z - q.z)) }
assert.ok(worst < 1e-6, `seam samples from both tiles coincide (worst gap ${worst.toExponential(1)} m)`)

// 4. deterministic
assert.deepEqual(organicRing(square, 5, 7), organicRing(square, 5, 7))
console.log('zone-cut.test: PASS')
