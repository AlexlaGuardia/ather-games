// M544 caverns: the Ancient rim's pure geometry. Run: npx tsx src/app/voranyx/lib/caverns-draw.test.ts
import * as C from './caverns-draw'
import { ARENA_R0, ARENA_RMIN } from './voranyx'

let pass = 0, fail = 0
const ok = (name: string, c: boolean) => { if (c) pass++; else { fail++; console.log('FAIL', name) } }

// the inner flank of the inner turn IS the kill line, at every ring radius; the body tightens with the ring
for (const r of [ARENA_R0, 2800, ARENA_RMIN]) {
  const g = C.ancientGeom(r)
  ok(`inner flank on the kill line at ${r}`, g.centre - C.ANCIENT_BR === r && g.inner === r)
  ok(`head never pokes inside the kill line at ${r}`, g.headInner >= r)
  ok(`outer turn beyond the inner at ${r}`, g.outer - 0.95 * C.ANCIENT_BR >= g.centre + C.ANCIENT_BR - 1)
}
ok('body follows the ring (centre moves 1:1 with the radius)', C.ancientGeom(3000).centre - C.ancientGeom(2500).centre === 500)
ok('larger than the concept (78)', C.ANCIENT_BR > 78)

// visible span of the ring from a camera
ok('camera at the centre, ring in reach: all of it', C.visibleHalfSpan(2200, 0, 0, 2400) === Math.PI)
ok('camera at the centre, ring out of reach: none', C.visibleHalfSpan(3200, 0, 0, 1500) === 0)
ok('camera near the rim: a partial span', (() => { const h = C.visibleHalfSpan(3320, 2800, 0, 1300); return h > 0.1 && h < 1 })())
ok('camera far inside: none', C.visibleHalfSpan(3320, 500, 0, 1300) === 0)
ok('every point in the span is within reach', (() => {
  const h = C.visibleHalfSpan(3320, 2800, 0, 1300); const a = h * 0.999
  return Math.hypot(Math.cos(a) * 3320 - 2800, Math.sin(a) * 3320) <= 1300.5
})())

// bands: deterministic, every element appears around the body
{
  const seen = new Set<string>()
  for (let a = -Math.PI; a < Math.PI; a += 0.05) seen.add(C.bandElement(a))
  ok('all four elements band the body', seen.size === 4)
  ok('bands are stable', C.bandElement(1.234) === C.bandElement(1.234))
}
// the eye peeks: opens while near, closes after, never past 0..1
{
  let e = 0
  for (let i = 0; i < 60; i++) e = C.easeEye(e, true, 0.05)
  ok('eye opens while a head is near', e > 0.9 && e <= 1)
  for (let i = 0; i < 60; i++) e = C.easeEye(e, false, 0.05)
  ok('eye closes after', e < 0.05 && e >= 0)
  ok('a big dt does not overshoot', C.easeEye(0, true, 5) === 1)
}

console.log(`caverns-draw: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
