// BETA M286 s1: BLOB SHADOWS. Run: npx tsx src/app/shimmer/open/shared/blob-shadow.test.ts
import { BLOB, blobFade, blobRadius, groundNormal, blobDiscs } from './blob-shadow'
import { DRAW_R } from '../ather/draw-range'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const near = (a: number, b: number, e = 1e-6) => Math.abs(a - b) <= e

// ── fade with height ──
ok(blobFade(0, 0) === 1, 'standing near the camera: full dark')
ok(blobFade(0.6, 0) < 1 && blobFade(0.6, 0) > blobFade(1.2, 0), 'higher = fainter (a jump)')
ok(blobFade(1.2, 0) > 0.2, 'a jump\'s peak (~1.2 m) still casts a visible disc')
ok(blobFade(BLOB.fadeH, 0) === 0 && blobFade(5, 0) === 0, 'gone at fadeH and above (flight, a high ledge)')
ok(blobFade(-0.3, 0) === 1, 'a touch under the sampled ground (feet sunk in a slope) still casts')
ok(blobFade(BLOB.below - 0.01, 0) === 0, 'well under the ground (a cave): none')
// ── fade with distance (the draw range) ──
ok(BLOB.far === DRAW_R, 'the disc dies at the draw range (draw-range.ts)')
ok(blobFade(0, BLOB.near) === 1, 'full dark inside the near ring')
ok(blobFade(0, (BLOB.near + BLOB.far) / 2) > 0 && blobFade(0, (BLOB.near + BLOB.far) / 2) < 1, 'fading between near and far')
ok(blobFade(0, DRAW_R) === 0 && blobFade(0, DRAW_R + 50) === 0, 'none past the draw range')
ok(blobFade(NaN, 0) === 0 && blobFade(0, NaN) === 0, 'a NaN never draws')
// ── size ──
ok(blobRadius(0.4, 0) === 0.4, 'on the ground: the footprint radius')
ok(near(blobRadius(0.4, BLOB.fadeH), 0.4 * (1 - BLOB.shrink)), 'at fadeH: shrunk by BLOB.shrink')
ok(blobRadius(0.4, -0.2) === 0.4, 'under the ground: no growth')
ok(blobRadius(-1, 0) === 0, 'a negative footprint casts nothing')
// ── the ground normal ──
const flat = groundNormal(() => 3, 0, 0)
ok(near(flat.y, 1) && near(flat.x, 0) && near(flat.z, 0), 'flat ground: straight up')
const ramp = groundNormal((x) => x * 0.5, 0, 0)   // rises toward +x
ok(ramp.x < 0 && near(ramp.z, 0) && ramp.y > 0.85 && near(Math.hypot(ramp.x, ramp.y, ramp.z), 1), 'a ramp up toward +x tips the normal toward -x, unit length')
const cliff = groundNormal((x) => x * 10, 0, 0)
ok(near(cliff.y, 1), 'a cliff (steeper than 60 deg) lays the disc flat')
const hole = groundNormal((x) => (x > 0 ? NaN : 0), 0, 0)
ok(near(hole.y, 1), 'unknown ground beside it: flat')
// ── the frame's discs ──
const g = (x: number) => (x > 100 ? NaN : 1)
const ds = blobDiscs([
  { x: 0, y: 1, z: 0, r: 0.3, dist: 6 },            // keeper, standing
  { x: 2, y: 1, z: 0, r: 0.5, dist: 3 },            // a Mana'mal, nearer
  { x: 3, y: 1 + BLOB.fadeH + 1, z: 0, r: 0.3, dist: 5 },   // a flier: none
  { x: 200, y: 1, z: 0, r: 0.3, dist: 5 },          // ground not loaded: none
  { x: 4, y: 1, z: 0, r: 0.3, dist: DRAW_R + 1 },   // past the draw range: none
], g)
ok(ds.length === 2, 'two of five bodies cast (flier, unloaded ground, far one do not)')
ok(ds[0].x === 2 && ds[1].x === 0, 'nearest first')
ok(near(ds[1].y, 1 + BLOB.lift) && near(ds[1].a, BLOB.dark) && ds[1].r === 0.3, 'the disc sits on the ground + lift, full dark, footprint size')
const jump = blobDiscs([{ x: 0, y: 2.2, z: 0, r: 0.3, dist: 6 }], g)[0]
ok(!!jump && near(jump.y, 1 + BLOB.lift) && jump.a < BLOB.dark && jump.r < 0.3, 'mid-jump: the disc stays on the ground, fainter and smaller')
const many = blobDiscs(Array.from({ length: BLOB.max + 20 }, (_, i) => ({ x: 0, y: 1, z: i * 0.1, r: 0.3, dist: 200 - i })), () => 1)
ok(many.length === BLOB.max && many[0].z > many[many.length - 1].z, 'capped at BLOB.max, the nearest kept')

console.log(`blob-shadow: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  FAIL', f)
if (fails.length) process.exit(1)
