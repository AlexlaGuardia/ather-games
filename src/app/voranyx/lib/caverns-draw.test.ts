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
  ok('every second colour bands the body', C.BAND_ELS.every((e) => seen.has(e)) && C.BAND_ELS.length === 3)
  ok('its first colour never bands the body (only the crest)', !seen.has(C.FIRST) && !C.BAND_ELS.includes(C.FIRST))
  ok('bands are stable', C.bandElement(1.234) === C.bandElement(1.234))
  let lo = 1, hi = 0
  for (let i = -40; i < 40; i++) { lo = Math.min(lo, C.bandWear(i)); hi = Math.max(hi, C.bandWear(i)) }
  ok('band wear varies and stays in 0.45..1', lo >= 0.45 && hi <= 1 && hi - lo > 0.3)
}
// the breath: a pulse runs down the body from the head; any one stretch brightens every PULSE_L / PULSE_V s
{
  const T = C.PULSE_L / C.PULSE_V
  ok('pulse period is a few seconds (4..7)', T >= 4 && T <= 7)
  ok('a pulse sits at the head at t=0', C.pulseAt(0, 0) > 0.99)
  ok('it has moved down the body (away from the head) a second later', C.pulseAt(C.PULSE_V, 1) > 0.99 && C.pulseAt(0, 1) < 0.3)
  ok('the same stretch brightens again one period later', Math.abs(C.pulseAt(700, 0.4) - C.pulseAt(700, 0.4 + T)) < 1e-9)
  ok('between pulses the body rests (dim)', C.pulseAt(C.PULSE_L / 2, 0) < 0.01)
  let mx = 0, mn = 1
  for (let s = -5000; s < 5000; s += 37) { const v = C.pulseAt(s, 2.3); mx = Math.max(mx, v); mn = Math.min(mn, v) }
  ok('pulse stays in 0..1', mx <= 1 && mn >= 0)
}
// the head + crest never reach past HEAD_HALF_IN toward the hollow (so never past the kill line)
{
  const hollow = Math.max(...C.CREST_PTS.map(([, y]) => y)) * C.CREST_HOLLOW_LAT
  ok(`crest's hollow side within HEAD_HALF_IN (${hollow.toFixed(2)})`, hollow <= C.HEAD_HALF_IN)
  ok('head outline within HEAD_HALF_IN', C.HEAD_HALF_W <= C.HEAD_HALF_IN)
  ok('a long jaw: the snout reaches > 4.5 body radii ahead of the brow', C.SNOUT > 4.5)
  ok('the crest is stacked (many shed rims)', C.CREST_LAYERS >= 10)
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
