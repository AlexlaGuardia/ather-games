// M360 s12 (row: "many more Hollows"): a keeper standing in the ?tower=1 city gets a thicker stray top-up (city.ts cityStrayTarget),
// capped at M361's measured baseline; outside the city, in a champion fight, or with no city, the Wilds' own target, unchanged.
// Run: npx tsx src/app/shimmer/open/ather/city-strays.test.ts
import { cityStrayTarget, inCity, cityStreet, cityNearCount, CITY_CELL, CITY_STRAY_MULT, STRAY_BASELINE, CITY_NEAR_R0, CITY_NEAR_R1, type CellKind } from './city'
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

// ── M360 s12b: the city's extras are born NEAR the keeper (15..45 m), on its open ground (streets, yards, round its towers) ──
{
  // the grid C: streets every 3rd column/row (a maze-ish lattice), lots between; a tower on cells (8..9, 8..9); a second tower east
  const cells: CellKind[] = []
  for (let j = 0; j < C.nz; j++) for (let i = 0; i < C.nx; i++) cells.push(i >= 8 && i <= 9 && j >= 8 && j <= 9 ? 'tower' : i % 3 === 0 || j % 3 === 0 ? 'street' : j === 4 && i === 4 ? 'yard' : 'lot')
  const G = { ...C, cells }
  const T1 = { x0: C.x0 + 8 * CITY_CELL, z0: C.z0 + 8 * CITY_CELL, w: 16, d: 16 }, T2 = { x0: X1 + 9, z0: 0, w: 40, d: 40 }
  const TW = [T1, T2]
  const cellAt = (x: number, z: number) => cells[Math.floor((x - C.x0) / CITY_CELL) + Math.floor((z - C.z0) / CITY_CELL) * C.nx]
  const inRect = (t: typeof T1, x: number, z: number, p = 0) => x >= t.x0 - p && x <= t.x0 + t.w + p && z >= t.z0 - p && z <= t.z0 + t.d + p
  ok(cityStreet(G, TW, C.x0 + 4, C.z0 + 30), 'a street cell is open ground')
  ok(cityStreet(G, TW, C.x0 + 4 * CITY_CELL + 4, C.z0 + 4 * CITY_CELL + 4), 'a yard cell is open ground')
  ok(!cityStreet(G, TW, C.x0 + CITY_CELL + 4, C.z0 + CITY_CELL + 4), 'a lot (a building) is not')
  ok(!cityStreet(G, TW, T1.x0 + 8, T1.z0 + 8), 'the first tower is not')
  ok(!cityStreet(G, TW, T2.x0 + 20, T2.z0 + 20) && !cityStreet(G, TW, T2.x0 - 1, T2.z0 + 20), 'a second tower (and a step off its wall) is not')
  ok(cityStreet(G, TW, T2.x0 + T2.w + 10, T2.z0 + 20), 'open land round a second tower is')
  ok(!cityStreet(G, TW, T2.x0 + T2.w + 30, T2.z0 + 20) && !cityStreet(G, TW, C.x0 - 30, C.z0 + 30), 'the open Wilds past the city are not')
  ok(cityNearCount(G, 180, 30, 7) === 7 && cityNearCount(G, 180, 30, 11) === 11, 'in the city, the extras (7 / 11) are the near count')
  ok(cityNearCount(G, 180, 30, 0) === 0 && cityNearCount(G, 500, 30, 7) === 0 && cityNearCount(null, 180, 30, 7) === 0, 'champion fight / outside / no city: none near')
  const K = { x: C.x0 + 9 * CITY_CELL + 4, z: C.z0 + 3 * CITY_CELL + 4 }   // a street mid-city, north of the first tower
  for (const seed of [3, 7, 11, 19, 23, 31]) {
    const c = newCombat(seed), want = cityStrayTarget(G, K.x, K.z, 7), n = cityNearCount(G, K.x, K.z, 7)
    populate(c, FLAT, K.x, K.z, want, undefined, undefined, undefined, { n, r0: CITY_NEAR_R0, r1: CITY_NEAR_R1, ok: (x, z) => cityStreet(G, TW, x, z) })
    const d = (h: { x: number; z: number }) => Math.hypot(h.x - K.x, h.z - K.z)
    const near = c.hollows.filter(h => d(h) <= CITY_NEAR_R1)
    ok(near.length >= n, `seed ${seed}: ${near.length} strays within ${CITY_NEAR_R1} m (want >= ${n})`)
    ok(near.every(h => d(h) >= CITY_NEAR_R0), `seed ${seed}: none in the keeper's face (< ${CITY_NEAR_R0} m: ${near.map(h => d(h).toFixed(1)).join(',')})`)
    ok(near.every(h => cityStreet(G, TW, h.x, h.z)), `seed ${seed}: every near stray on open city ground`)
    ok(near.every(h => (!inCity(G, h.x, h.z) || cellAt(h.x, h.z) !== 'lot' && cellAt(h.x, h.z) !== 'tower') && !TW.some(t => inRect(t, h.x, h.z))), `seed ${seed}: none on a lot or in a tower`)
    ok(c.hollows.length >= want && c.hollows.length <= STRAY_BASELINE + 5, `seed ${seed}: the total still fills the target ${want} (got ${c.hollows.length})`)
    // the Wilds ring still holds the rest: the base 7 come out at 55+ m
    ok(c.hollows.filter(h => d(h) >= 55).length >= 1, `seed ${seed}: the far ring still has strays`)
    // a second top-up with the near ones standing adds none near (it counts them)
    const before = c.hollows.length
    populate(c, FLAT, K.x, K.z, want, undefined, undefined, undefined, { n, r0: CITY_NEAR_R0, r1: CITY_NEAR_R1, ok: (x, z) => cityStreet(G, TW, x, z) })
    ok(c.hollows.length === before, `seed ${seed}: a full top-up stays put (${before} -> ${c.hollows.length})`)
    // the far ones gone (killed / culled): the refill comes FAR again, the near ones already standing are counted (no pile-up near)
    const nearNow = c.hollows.filter(h => d(h) <= CITY_NEAR_R1).length
    c.hollows = c.hollows.filter(h => d(h) <= CITY_NEAR_R1)
    populate(c, FLAT, K.x, K.z, want, undefined, undefined, undefined, { n, r0: CITY_NEAR_R0, r1: CITY_NEAR_R1, ok: (x, z) => cityStreet(G, TW, x, z) })
    ok(c.hollows.filter(h => d(h) <= CITY_NEAR_R1).length === nearNow, `seed ${seed}: the near ones counted, the refill goes far (${nearNow} -> ${c.hollows.filter(h => d(h) <= CITY_NEAR_R1).length} near)`)
  }
  // without the ring (outside / no flag) the s12 behaviour: nothing within 45 m
  { const c = newCombat(5); populate(c, FLAT, K.x, K.z, 14); ok(c.hollows.every(h => Math.hypot(h.x - K.x, h.z - K.z) >= 50), 'no ring: the strays keep the far ring (s12, unchanged)') }
  // a champion fight: target 0, n 0 = none at all
  { const c = newCombat(5); populate(c, FLAT, K.x, K.z, 0, undefined, undefined, undefined, { n: 0, r0: CITY_NEAR_R0, r1: CITY_NEAR_R1, ok: () => true }); ok(c.hollows.length === 0, 'a champion fight (0) spawns none') }
}

for (const f of fails) console.log('  FAIL', f)
console.log(`city-strays: ${pass} pass, ${fails.length} fail`)
process.exit(fails.length ? 1 : 0)
