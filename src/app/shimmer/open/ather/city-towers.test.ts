// M360 s13: a ?tower=1 city stands CITY_TOWERS (3, canon: three atherscrapers per zone) towers. The first = the s1-s11 tower,
// unchanged; the extra ones stand outside the maze's footprint, off the paths, clear of each other, each a whole tower dungeon.
// Run: npx tsx src/app/shimmer/open/ather/city-towers.test.ts   (CT_MUT=<name> breaks one rule: the run must go red)
import { cityTowerSites, cityTowerSeed, siteRect, towersKeepOut, cityFootprint, buildCity, CITY_TOWERS, CITY_TOWER_GAP, type CityTowerSite } from './city'
import { buildTower, climbGraph, towerSurvivors, roofHole, TOWER_SEED, type Tower } from './tower'
import { createHash } from 'node:crypto'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const MUT = process.env.CT_MUT ?? ''

const flat = () => 1, slope = (x: number, z: number) => 1 + 0.02 * (x - 100) + 0.015 * (z + 40) + Math.sin(x * 0.2) * 0.4
const OPT = { shape: true, facade: true }
const size = (s: string) => { const t = buildTower(s, { x: 0, z: 0 }, () => 0, OPT); return { w: t.w, d: t.d } }
const planHash = (t: Tower) => createHash('sha1').update(JSON.stringify([t.seed, t.x0, t.z0, t.y, t.w, t.d, t.floors, t.layouts, t.parts.map(p => [p.kind, p.floor, p.x0, p.y0, p.z0, p.x1, p.y1, p.z1])])).digest('hex').slice(0, 12)
type R = { x0: number; z0: number; x1: number; z1: number }
const gap = (a: R, b: R) => Math.max(b.x0 - a.x1, a.x0 - b.x1, b.z0 - a.z1, a.z0 - b.z1)   // > 0 = apart by that much on some axis
const pick = (first: Tower, g: (x: number, z: number) => number, o: Parameters<typeof cityTowerSites>[3] = {}): CityTowerSite[] => {
  const s = cityTowerSites(first, g, size, o)
  if (MUT === 'overlap' && s.length > 1) s[1] = { ...s[1], x: s[0].x + 4, z: s[0].z + 4 }
  if (MUT === 'onmaze' && s.length) { const F = cityFootprint(first); s[0] = { ...s[0], x: F.x1 - 10 } }
  if (MUT === 'one') s.length = 0
  return s
}

// ── the first tower's plan: the golden s11 hash (built before s13 existed; nothing in s13 may move it) ──
const T0 = buildTower(TOWER_SEED, { x: 100, z: -40 }, flat, OPT)
const H0 = planHash(T0)
const GOLD = MUT === 'gold' ? 'x' : '0ebaf437efb3'   // measured on the s11 tower.ts (untouched by s13)
ok(H0 === GOLD, `first tower plan hash ${H0} != golden ${GOLD}`)

const seeds = [TOWER_SEED, 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'k']
let total = 0
for (const seed of seeds) for (const g of [flat, slope]) {
  const first = buildTower(seed, { x: 100, z: -40 }, g, OPT), F = cityFootprint(first)
  const sites = pick(first, g)
  total += sites.length
  ok(sites.length + 1 === CITY_TOWERS, `${seed}: ${sites.length + 1} towers in the city, want ${CITY_TOWERS}`)
  const rs = sites.map(siteRect)
  rs.forEach((r, k) => ok(gap(r, F) >= CITY_TOWER_GAP - 1e-6, `${seed}: tower ${k + 2} meets the maze's footprint (gap ${gap(r, F).toFixed(1)})`))
  for (let a = 0; a < rs.length; a++) for (let b = a + 1; b < rs.length; b++) ok(gap(rs[a], rs[b]) >= CITY_TOWER_GAP - 1e-6, `${seed}: towers ${a + 2} and ${b + 2} overlap (gap ${gap(rs[a], rs[b]).toFixed(1)})`)
  // determinism + own seeds
  ok(JSON.stringify(sites) === JSON.stringify(cityTowerSites(first, g, size)), `${seed}: same seed, other sites`)
  ok(sites.every((s, k) => s.seed === cityTowerSeed(seed, k) && s.seed !== seed), `${seed}: the extra towers' seeds`)
  // the maze city round the first tower is the same with or without the extra towers (they are drawn after, never fed back)
  // each extra tower is a whole tower dungeon: climbable door -> roof, survivors on its survivor floors, a roof hole
  if (g === flat) for (const s of sites) {
    const t = buildTower(s.seed, { x: s.x, z: s.z }, g, OPT), cg = climbGraph(t)
    ok(t.w === s.w && t.d === s.d && t.x0 === s.x && t.z0 === s.z, `${s.seed}: built where picked`)
    ok(cg.reached === t.floors && towerSurvivors(t, cg).length > 0 && roofHole(t).x1 > roofHole(t).x0, `${s.seed}: not a whole tower dungeon`)
  }
}
// packed: ask for 24 towers round one city (more than fit on the near ring): still never two on one patch of ground
for (const seed of seeds.slice(0, 4)) { const first = buildTower(seed, { x: 100, z: -40 }, flat, OPT), rs = cityTowerSites(first, flat, size, { n: 24 }).map(siteRect)
  let bad = 0; for (let a = 0; a < rs.length; a++) for (let b = a + 1; b < rs.length; b++) if (gap(rs[a], rs[b]) < CITY_TOWER_GAP - 1e-6) bad++
  ok(!bad && rs.length >= 4, `${seed} packed: ${bad} overlapping pairs of ${rs.length}`) }
// the first tower's plan is the same one whatever the extras do
ok(planHash(buildTower(TOWER_SEED, { x: 100, z: -40 }, flat, OPT)) === H0, 'first tower plan moved')
// the maze city: no part of it on an extra tower
{ const first = buildTower(TOWER_SEED, { x: 100, z: -40 }, flat, OPT), c = buildCity(TOWER_SEED, first, flat, { from: { x: 0, z: -200 } }), sites = pick(first, flat)
  const hit = c.parts.filter(p => sites.some(s => { const r = siteRect(s); return p.x0 < r.x1 && p.x1 > r.x0 && p.z0 < r.z1 && p.z1 > r.z0 }))
  ok(!hit.length, `${hit.length} maze parts stand in an extra tower`) }

// ── roads: a path straight through the best bearing is never built over ──
{ const first = buildTower(TOWER_SEED, { x: 100, z: -40 }, flat, OPT), free = pick(first, flat)
  const s0 = free[0], cx = s0.x + s0.w / 2, cz = s0.z + s0.d / 2
  const paths = [{ pts: [[cx - 400, cz], [cx + 400, cz]] as [number, number][] }, { pts: [[cx, cz - 400], [cx, cz + 400]] as [number, number][] }]
  const sites = MUT === 'roads' ? cityTowerSites(first, flat, size) : cityTowerSites(first, flat, size, { paths })
  const crossed = sites.filter(s => { const r = siteRect(s); return (r.z0 - 4.5 < cz && r.z1 + 4.5 > cz) || (r.x0 - 4.5 < cx && r.x1 + 4.5 > cx) })
  ok(!crossed.length && sites.length === CITY_TOWERS - 1, `roads: ${crossed.length} towers on a path (of ${sites.length})`) }

// ── unloaded land: no tower stands where the ground is not in (heightAt -Infinity), fewer towers instead ──
{ const first = buildTower(TOWER_SEED, { x: 100, z: -40 }, flat, OPT), F = cityFootprint(first)
  const half = (x: number) => (MUT === 'unloaded' || x < F.x1 + 20 ? 1 : -Infinity)
  const sites = cityTowerSites(first, (x) => half(x), size)
  ok(sites.every(s => s.x + s.w < F.x1 + 20), `unloaded: a tower on ground not loaded (${sites.map(s => Math.round(s.x + s.w)).join()})`) }

// ── keep-out: trees go from each tower's ground (+ margin), nowhere else; no towers = the base itself ──
{ const first = buildTower(TOWER_SEED, { x: 100, z: -40 }, flat, OPT), sites = cityTowerSites(first, flat, size), base = () => false
  const ko = towersKeepOut(base, sites)!
  ok(sites.every(s => ko(s.x + s.w / 2, s.z + s.d / 2) && ko(s.x - 4, s.z - 4)), 'keep-out: a tree may grow in a tower')
  ok(!ko(1e4, 1e4) && sites.every(s => !ko(s.x - 6, s.z + s.d / 2)), 'keep-out: reaches past the margin')
  ok(towersKeepOut(base, []) === base, 'keep-out: no towers must hand back the base') }

console.log(`first tower plan hash ${H0}; ${total} extra towers over ${seeds.length * 2} cities`)
if (fails.length) { console.log(`FAIL ${fails.length}\n` + fails.slice(0, 12).join('\n')); process.exit(1) }
console.log(`city-towers.test PASS ${pass}`)
