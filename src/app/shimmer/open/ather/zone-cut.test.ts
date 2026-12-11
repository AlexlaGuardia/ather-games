// M550: the zone cut's organic edge (zone-cut.ts). Run: npx tsx src/app/shimmer/open/ather/zone-cut.test.ts
import assert from 'node:assert/strict'
import { organicRing, warpAt, WARP_M, CUT_STEP_M, cloudBreak, BREAK_ROUND_M, type Pt } from './zone-cut'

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

// 5. M550 s1b: THE CLOUD BREAK IS NOT A BOX. A 460 m square zone (the size the Wilds' zones run at) rasterised at 4 m a px, bent,
// then cloudBreak'd. The revealed patch (erase > 0.5) must not fill its bounding box like a square does, its bbox corners stay
// fogged, and it still reveals about the zone (the same zones open, only the edge changes).
const inside = (ring: readonly Pt[], x: number, z: number) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) c = !c } return c }
function patch(cx: number, cz: number, half: number, s1: boolean) {
  const mpp = 4, M = 400, x0 = cx - (M / 2) * mpp, z0 = cz - (M / 2) * mpp
  const ring = organicRing([{ x: -half, z: -half }, { x: half, z: -half }, { x: half, z: half }, { x: -half, z: half }], cx, cz)
  const cov = new Float32Array(M * M)
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) cov[y * M + x] = inside(ring, x0 + x * mpp - cx, z0 + y * mpp - cz) ? 1 : 0
  const cut = s1 ? cov : cloudBreak(cov, M, mpp, x0, z0)
  let n = 0, x1 = M, x2 = -1, y1 = M, y2 = -1
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) if (cut[y * M + x] > 0.5) { n++; x1 = Math.min(x1, x); x2 = Math.max(x2, x); y1 = Math.min(y1, y); y2 = Math.max(y2, y) }
  const bw = x2 - x1 + 1, bh = y2 - y1 + 1, cw = Math.max(2, Math.round(bw * 0.14)), ch = Math.max(2, Math.round(bh * 0.14))
  const corner = (ax: number, ay: number) => { let o = 0; for (let y = ay; y < ay + ch; y++) for (let x = ax; x < ax + cw; x++) if (cut[y * M + x] > 0.5) o++; return o / (cw * ch) }
  const corners = [corner(x1, y1), corner(x2 - cw + 1, y1), corner(x1, y2 - ch + 1), corner(x2 - cw + 1, y2 - ch + 1)]
  return { fill: n / (bw * bh), areaRatio: (n * mpp * mpp) / (4 * half * half), fogged: corners.filter(c => c < 0.3).length, corners }
}
let worstFill = 0, worstFog = 4
for (const [cx, cz] of [[2000, -1000], [-3300, 700], [480, 5210], [-7000, -2600], [11000, 3300]]) {
  const p = patch(cx, cz, 230, false), old = patch(cx, cz, 230, true)
  worstFill = Math.max(worstFill, p.fill); worstFog = Math.min(worstFog, p.fogged)
  assert.ok(p.areaRatio > 0.7 && p.areaRatio < 1.3, `the break still reveals about the zone at ${cx},${cz} (${p.areaRatio.toFixed(2)} of its area)`)
  console.log(`   ${cx},${cz}: break fill ${p.fill.toFixed(2)} fogged ${p.fogged} [${p.corners.map(c => c.toFixed(2))}] area ${p.areaRatio.toFixed(2)} · bent-only fill ${old.fill.toFixed(2)} fogged ${old.fogged}`)
}
assert.ok(worstFill < 0.82, `the patch does not fill its bounding box like a square (worst ${worstFill.toFixed(2)} < 0.82; a square = 1, a disc 0.785)`)
assert.ok(worstFog >= 3, `at least 3 of the 4 bbox corners stay fogged (worst ${worstFog})`)

// 6. seamless: two grids offset by 37 px see the same world square; inside both (past the blur's reach) they agree
{
  const mpp = 4, M = 300, half = 230, ring = organicRing([{ x: -half, z: -half }, { x: half, z: -half }, { x: half, z: half }, { x: -half, z: half }], 0, 0)
  const grid = (x0: number, z0: number) => { const cov = new Float32Array(M * M); for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) cov[y * M + x] = inside(ring, x0 + x * mpp, z0 + y * mpp) ? 1 : 0; return cloudBreak(cov, M, mpp, x0, z0) }
  const A = grid(-600, -600), B = grid(-600 + 37 * mpp, -600 + 11 * mpp), reach = Math.ceil(BREAK_ROUND_M * 3.2 / mpp)
  let gap = 0
  for (let y = reach + 11; y < M - reach; y++) for (let x = reach + 37; x < M - reach; x++) gap = Math.max(gap, Math.abs(A[y * M + x] - B[(y - 11) * M + (x - 37)]))
  assert.ok(gap < 0.03, `the break is world-anchored: offset grids agree (worst ${gap.toFixed(3)})`)
}
console.log(`   s1b cloud break: worst bbox fill ${worstFill.toFixed(2)}, worst fogged corners ${worstFog}/4`)
console.log('zone-cut.test: PASS')
