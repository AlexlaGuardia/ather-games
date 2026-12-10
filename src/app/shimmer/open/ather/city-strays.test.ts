// M360 s12 (row: "many more Hollows"): a keeper standing in the ?tower=1 city gets a thicker stray top-up (city.ts cityStrayTarget),
// capped at M361's measured baseline; outside the city, in a champion fight, or with no city, the Wilds' own target, unchanged.
// Run: npx tsx src/app/shimmer/open/ather/city-strays.test.ts
import { cityStrayTarget, inCity, CITY_CELL, CITY_STRAY_MULT, STRAY_BASELINE } from './city'
import { newCombat, populate } from './combat'
import { FLAT } from './wilds-sim'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// a city grid 20 x 18 cells at (100, -40): x 100..260, z -40..104
const C = { x0: 100, z0: -40, nx: 20, nz: 18 }
const X1 = C.x0 + C.nx * CITY_CELL, Z1 = C.z0 + C.nz * CITY_CELL

// ── inCity: the grid's rect, edges half-open ──
ok(inCity(C, 180, 30), 'mid-city is in the city')
ok(inCity(C, C.x0, C.z0), 'the first corner is in')
ok(!inCity(C, X1, 30) && !inCity(C, 180, Z1), 'the far edges are out (half-open)')
ok(!inCity(C, C.x0 - 0.01, 30) && !inCity(C, 180, C.z0 - 0.01), 'just outside the near edges is out')
ok(!inCity(null, 180, 30) && !inCity(undefined, 180, 30), 'no city = never in one')

// ── the target ──
ok(cityStrayTarget(C, 180, 30, 7) === 14, `calm Wilds in the city 7 -> 14 (got ${cityStrayTarget(C, 180, 30, 7)})`)
ok(cityStrayTarget(C, 180, 30, 11) === 22, `near a node in the city 11 -> 22 (got ${cityStrayTarget(C, 180, 30, 11)})`)
ok(cityStrayTarget(C, 180, 30, 0) === 0, 'a champion fight (0) stays 0 in the city')
ok(cityStrayTarget(C, 500, 30, 7) === 7 && cityStrayTarget(C, 500, 30, 11) === 11, 'outside the city: unchanged')
ok(cityStrayTarget(null, 180, 30, 7) === 7, 'no city: unchanged')
for (let b = 1; b <= 40; b++) {
  const t = cityStrayTarget(C, 180, 30, b)
  ok(t >= b, `base ${b}: the city never thins the strays (got ${t})`)
  ok(t <= Math.max(b, STRAY_BASELINE), `base ${b}: over M361's baseline ${STRAY_BASELINE} (got ${t})`)
}
ok(CITY_STRAY_MULT >= 2, 'the city is at least twice as thick (row: "many more")')

// ── the real top-up: populate fills to the target it is handed (the same strays, more of them) ──
const count = (target: number, seed: number) => { const c = newCombat(seed); populate(c, FLAT, 180, 30, target); return c.hollows.length }
for (const seed of [3, 7, 11, 19]) {
  const wild = count(cityStrayTarget(null, 180, 30, 7), seed), city = count(cityStrayTarget(C, 180, 30, 7), seed)
  ok(wild >= 7 && wild < 14, `seed ${seed}: the Wilds top-up ${wild} (want 7..13)`)
  ok(city >= 14 && city <= STRAY_BASELINE + 5, `seed ${seed}: the city top-up ${city} (want 14..${STRAY_BASELINE + 5}: one pack may overshoot)`)
  ok(city >= wild * 1.6, `seed ${seed}: city ${city} not clearly more than Wilds ${wild}`)
}

for (const f of fails) console.log('  FAIL', f)
console.log(`city-strays: ${pass} pass, ${fails.length} fail`)
process.exit(fails.length ? 1 : 0)
