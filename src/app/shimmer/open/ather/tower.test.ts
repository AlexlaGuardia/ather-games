// M360 s1: the graybox tower, walked by numbers. Run: npx tsx src/app/shimmer/open/ather/tower.test.ts
import { buildTower, climbGraph, pickLayouts, towerRng, pickTowerSite, towerFromUrl, TOWER_FLOORS, TOWER_LAYOUTS, type Tower, type TowerPoint } from './tower'
import { terrainWorld, type Shape } from '../terrain-world'
import { createLoco, tickLocomotion, type LocoState } from '../shared/locomotion'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

const sig = (t: Tower) => JSON.stringify([t.nx, t.nz, t.floorH, t.layouts, t.parts.map(p => [p.kind, p.x0, p.y0, p.z0, p.x1, p.y1, p.z1])])

// ── determinism: same seed = same tower, a different seed = a different one ──
const flat = () => 0, slope = (x: number, z: number) => 0.04 * (x - 100) + 0.03 * (z + 40) + Math.sin(x * 0.2) * 0.4
for (const g of [flat, slope]) {
  const a = buildTower('m360-s1', { x: 100, z: -40 }, g), b = buildTower('m360-s1', { x: 100, z: -40 }, g)
  ok(sig(a) === sig(b), 'the same seed built a different tower')
}
const seeds = ['m360-s1', 'a', 'b', 'c', 'd', 'e', 'f', 'g']
ok(new Set(seeds.map(s => sig(buildTower(s, { x: 0, z: 0 })))).size === seeds.length, 'two seeds built the same tower')

// ── the spec: ~48 m square, 8-10 m storeys, 6 floors from the 3 layouts (all three show), ground never collapsed ──
for (const s of seeds) {
  const t = buildTower(s, { x: 0, z: 0 })
  ok(t.w >= 44 && t.w <= 52 && t.d >= 44 && t.d <= 52, `${s}: footprint ${t.w}x${t.d}`)
  ok(t.floorH >= 8 && t.floorH <= 10, `${s}: storey ${t.floorH}`)
  ok(t.layouts.length === TOWER_FLOORS && TOWER_LAYOUTS.every(l => t.layouts.includes(l)), `${s}: layouts ${t.layouts}`)
  ok(t.layouts[0] !== 'collapsed', `${s}: the ground floor is collapsed`)
  ok(t.parts.every(p => p.x1 > p.x0 && p.y1 > p.y0 && p.z1 > p.z0), `${s}: an empty or inverted part`)
  ok(t.parts.filter(p => p.kind === 'stair').every(p => p.y1 - p.y0 > 0), `${s}: a flat step`)
  const kinds = new Set(t.parts.map(p => p.kind))
  for (const k of ['slab', 'shell', 'pier', 'stair', 'rail'] as const) ok(kinds.has(k), `${s}: no ${k}`)
  // the walk graph: door -> each floor's stair foot -> the next floor's landing ... -> the roof
  const g = climbGraph(t)
  ok(g.reached === TOWER_FLOORS && g.perFloor.every(Boolean), `${s}: the walk graph stops at floor ${g.reached} (${g.perFloor})`)
  // ★ windows: every storey's shell is mostly open between sill and lintel (a face's solid run at eye height < 35%)
  for (let n = 0; n < TOWER_FLOORS; n++) {
    const eye = t.floorY(n) + 2.5
    let solid = 0, all = 0
    for (let x = t.x0 + 0.25; x < t.x0 + t.w; x += 0.5) { all++; if (t.solids(x, eye, t.z0 + t.d - 0.25, x, eye, t.z0 + t.d - 0.25).some(b => b.kind === 'shell' || b.kind === 'pier')) solid++ }
    ok(solid / all < 0.35, `${s}: floor ${n}'s far face is ${Math.round(solid / all * 100)}% wall at eye height`)
  }
}
// the graph sees a blocked stair foot: mutate one tower (wall the core landing on floor 2) and the climb must stop there
{
  const t = buildTower('m360-s1', { x: 0, z: 0 })
  for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) t.blocked[2][i + j * t.nx] = 1
  const g = climbGraph(t)
  ok(g.reached < TOWER_FLOORS && g.perFloor[2] === false, `a walled landing on floor 2 was not seen by the walk graph (${g.reached} ${g.perFloor})`)
}

// ── pickLayouts / rng / flag ──
{ const r = towerRng('x'); const l = pickLayouts(r); ok(l.length === TOWER_FLOORS, 'pickLayouts length') }
ok(towerFromUrl('?tower=1') && !towerFromUrl('') && !towerFromUrl('?tower=0'), 'the flag')
{ const s = pickTowerSite(0, 0, (x, z) => (x > 0 ? 1 + Math.abs(z) * 0.01 : 3 + Math.sin(x) * 4)); ok(s.x + 26 > 0, `the site picker took the rough side (${s.x})`) }

// ── ★ THE WALK: a keeper on the real walker (terrainWorld + tickLocomotion) follows the route, door to roof ──
function walkRoute(t: Tower, ground: (x: number, z: number) => number): { reached: number; at: LocoState; why: string } {
  const shape: Shape = { ground, solids: (x0, y0, z0, x1, y1, z1) => t.solids(x0, y0, z0, x1, y1, z1), water: () => [] }
  const world = terrainWorld(shape), r = t.route
  const s = createLoco(r[0].x, ground(r[0].x, r[0].z), r[0].z)
  let k = 1, time = 0
  const near = (p: TowerPoint) => Math.hypot(p.x - s.px, p.z - s.pz) < 0.7 && Math.abs(s.py - p.y) < 1.2
  while (k < r.length) {
    const p = r[k], dx = p.x - s.px, dz = p.z - s.pz, L = Math.hypot(dx, dz) || 1
    const fx = dx / L, fz = dz / L
    tickLocomotion(s, { mvX: fx, mvZ: fz, fwdX: fx, fwdZ: fz, rightX: -fz, rightZ: fx, jumpKey: false, crouchKey: false, dt: 1 / 60 }, world)
    time += 1 / 60
    if (near(p)) { k++; time = 0 }
    if (time > 25) return { reached: k, at: s, why: `stuck before waypoint ${k} (${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)})` }
    if (s.py < -20) return { reached: k, at: s, why: 'fell out of the world' }
  }
  return { reached: k, at: s, why: '' }
}
for (const [name, g] of [['flat', flat], ['slope', slope]] as const) for (const sd of ['m360-s1', 'b', 'e']) {
  const t = buildTower(sd, { x: 100, z: -40 }, g)
  const w = walkRoute(t, g)
  ok(w.reached === t.route.length, `${sd}/${name}: ${w.why} at (${w.at.px.toFixed(1)}, ${w.at.py.toFixed(1)}, ${w.at.pz.toFixed(1)})`)
  ok(Math.abs(w.at.py - t.roofY) < 0.05, `${sd}/${name}: ended at y ${w.at.py.toFixed(2)}, the roof is ${t.roofY.toFixed(2)}`)
}
// mutation guard on the walk itself: lift one step of the ground floor's stair to a 1 m rise and the walker must stop
{
  const gone = new Set(buildTower('m360-s1', { x: 100, z: -40 }).parts.flatMap((p, i) => (p.kind === 'stair' && p.floor === 2 ? [i] : [])))
  const t0 = buildTower('m360-s1', { x: 100, z: -40 }), cut: Tower = { ...t0, solids: (...a) => t0.solids(...a).filter(b => !(b.kind === 'stair' && b.floor === 2)) }
  ok(gone.size > 20, 'the mutation took no steps away')
  const w = walkRoute(cut, flat)
  ok(w.reached < t0.route.length, 'floor 2 with no stair did not stop the walk (the walk test cannot see a broken stair)')
}

console.log(`tower: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  FAIL', f)
process.exit(fails.length ? 1 : 0)
