// M360 s1: the graybox tower, walked by numbers. Run: npx tsx src/app/shimmer/open/ather/tower.test.ts
import { buildTower, climbGraph, towerSurvivors, SURVIVORS_PER_FLOOR, TOWER_CELL, pickLayouts, towerRng, pickTowerSite, towerFromUrl, floorTag, TOWER_FLOORS, TOWER_LAYOUTS, TOWER_SLAB, type Tower, type TowerPart, type TowerPoint } from './tower'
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
// ── ★ M360 s3 (Alex 12-02): NO RUNNING STRAIGHT UP. The stairs are offset floor to floor: the door -> roof path crosses every floor ──
/** same-facing faces sharing a plane and overlapping (area > 0): the z-fight shape (Alex 12-02: the stair underside flickered) */
function coplanarFights(t: Tower): string[] {
  const out: string[] = [], E = 1e-6
  const ax = [['x0', 'x1'], ['y0', 'y1'], ['z0', 'z1']] as const
  t.parts.forEach((a, ia) => {
    for (const b of t.solids(a.x0 - 0.01, a.y0 - 0.01, a.z0 - 0.01, a.x1 + 0.01, a.y1 + 0.01, a.z1 + 0.01)) {
      const ib = t.parts.indexOf(b); if (ib <= ia) continue
      for (let k = 0; k < 3; k++) for (const side of [0, 1] as const) {
        const f = ax[k][side]
        if (Math.abs(a[f] - b[f]) > E) continue
        const qs = [0, 1, 2].filter(q => q !== k), lo = qs.map(q => Math.max(a[ax[q][0]], b[ax[q][0]])), hi = qs.map(q => Math.min(a[ax[q][1]], b[ax[q][1]]))
        if (!(hi[0] - lo[0] > E && hi[1] - lo[1] > E)) continue
        // buried = the side both faces look out to is solid (another part) over the whole overlap: nothing can see either face
        const out1 = a[f] + (side ? 0.01 : -0.01), I = 1e-3
        const buried = [[lo[0] + I, lo[1] + I], [hi[0] - I, lo[1] + I], [lo[0] + I, hi[1] - I], [hi[0] - I, hi[1] - I], [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2]].every(([u, v]) => {
          const pt = [0, 0, 0]; pt[k] = out1; pt[qs[0]] = u; pt[qs[1]] = v
          return t.solids(pt[0], pt[1], pt[2], pt[0], pt[1], pt[2]).some(q => pt[0] > q.x0 && pt[0] < q.x1 && pt[1] > q.y0 && pt[1] < q.y1 && pt[2] > q.z0 && pt[2] < q.z1)
        })
        if (!buried && out.length < 6) out.push(`${a.kind}@${a.floor} / ${b.kind}@${b.floor} share the ${f} plane ${a[f].toFixed(2)}`)
      }
    }
  })
  return out
}
const pointIn = (p: TowerPart, x: number, z: number) => x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1
for (const s of seeds) {
  const t = buildTower(s, { x: 0, z: 0 }), g = climbGraph(t)
  // (1) each floor's leg (landing -> the next flight's foot) is a real crossing: at least 60% of the footprint's width walked
  for (let n = 0; n < TOWER_FLOORS; n++) ok((g.legs[n] ?? 0) >= 0.6 * t.w, `${s}: floor ${n}'s leg is ${g.legs[n]} m (< ${0.6 * t.w}): the stairs do not make you cross it`)
  // (2) consecutive flights are far apart, and no two consecutive slabs share a hole: no shaft runs more than one storey
  for (let n = 0; n + 1 < TOWER_FLOORS; n++) {
    const a = t.stairs[n], b = t.stairs[n + 1]
    ok(Math.abs((a.x0 + a.x1) / 2 - (b.x0 + b.x1) / 2) >= t.w / 2, `${s}: floors ${n} and ${n + 1} climb within ${Math.abs(a.x0 - b.x0)} m of each other`)
    ok(a.x1 <= b.x0 || b.x1 <= a.x0, `${s}: the holes in slabs ${n + 1} and ${n + 2} overlap (a shaft)`)
  }
  // (3) every flight spans exactly ONE storey: from inside its floor's slab to the next floor's surface, never higher
  for (const p of t.parts) if (p.kind === 'stair' && p.floor >= 0)
    ok(p.y0 >= t.floorY(p.floor) - TOWER_SLAB && p.y1 <= t.floorY(p.floor + 1) + 1e-6, `${s}: a step of floor ${p.floor} runs ${p.y0.toFixed(1)}..${p.y1.toFixed(1)}`)
  // (4) the climb's route really is that path: each flight's foot is reached only after the leg on its floor
  const onFloor = (n: number) => g.route.filter(q => Math.abs(q.y - t.floorY(n)) < 1e-6)
  for (let n = 1; n < TOWER_FLOORS; n++) {
    const pts = onFloor(n), xs = pts.map(q => q.x)
    ok(Math.max(...xs) - Math.min(...xs) >= t.w / 2, `${s}: the route on floor ${n} spans only ${(Math.max(...xs) - Math.min(...xs)).toFixed(1)} m across`)
  }
  // (5) ★ no z-fight: no two same-facing faces share a plane (the stair underside sat on the slab's bottom plane)
  const fights = coplanarFights(t)
  ok(!fights.length, `${s}: coplanar same-facing faces: ${fights.join('; ')}`)
  // no step's underside is on a slab's underside or on another flight's surface
  for (const p of t.parts) if (p.kind === 'stair' && p.floor >= 0) ok(!t.parts.some(q => q !== p && (q.kind === 'slab' || q.kind === 'stair') && Math.abs(q.y0 - p.y0) < 1e-6 && pointIn(q, (p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2)), `${s}: a step's underside shares a plane`)
  // (6) the floor tags (Alex 12-01): the top 3 floors = survivors, the roof = the boss arena, the rest fights
  ok(t.tags.length === TOWER_FLOORS + 1 && t.tags[TOWER_FLOORS] === 'boss' && t.tags.slice(TOWER_FLOORS - 3, TOWER_FLOORS).every(x => x === 'survivors') && t.tags.slice(0, TOWER_FLOORS - 3).every(x => x === 'fight'), `${s}: tags ${t.tags}`)
}
ok(floorTag(0) === 'fight' && floorTag(3) === 'survivors' && floorTag(5) === 'survivors' && floorTag(6) === 'boss', 'floorTag')
// mutation guard on (5): put one step's bottom back on the slab's bottom plane (the shipped bug) and the scan must see it
{
  const t = buildTower('m360-s1', { x: 0, z: 0 }), st = t.parts.find(p => p.kind === 'stair' && p.floor === 2)!
  st.y0 = t.floorY(2) - TOWER_SLAB
  ok(coplanarFights(t).length > 0, 'a step on the slab\'s bottom plane was not seen by the z-fight scan')
}

// the graph sees a blocked stair foot: mutate one tower (wall floor 2's stair foot, core E) and the climb must stop there
{
  const t = buildTower('m360-s1', { x: 0, z: 0 })
  for (let j = 0; j < 5; j++) for (let i = t.nx - 4; i < t.nx; i++) t.blocked[2][i + j * t.nx] = 1
  const g = climbGraph(t)
  ok(g.reached < TOWER_FLOORS && g.perFloor[2] === false, `a walled landing on floor 2 was not seen by the walk graph (${g.reached} ${g.perFloor})`)
}

// ── M360 s4: the SURVIVORS graybox: the top 3 floors below the roof only, off the walk path, seen from it, the walk unchanged ──
const segDist = (px: number, pz: number, a: TowerPoint, b: TowerPoint) => {
  const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz, u = L2 ? Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / L2)) : 0
  return Math.hypot(px - (a.x + dx * u), pz - (a.z + dz * u))
}
for (const s of seeds) {
  const t = buildTower(s, { x: 100, z: -40 }, slope), g = climbGraph(t), before = JSON.stringify(g.route)
  const v = towerSurvivors(t, g)
  ok(JSON.stringify(towerSurvivors(t)) === JSON.stringify(v), `${s}: survivors not deterministic`)
  ok(JSON.stringify(climbGraph(t).route) === before && g.reached === TOWER_FLOORS, `${s}: placing survivors changed the walk`)
  for (let n = 0; n <= TOWER_FLOORS; n++) {
    const on = v.filter(x => x.floor === n)
    if (t.tags[n] === 'survivors') ok(on.length === SURVIVORS_PER_FLOOR, `${s}: floor ${n} (survivors) has ${on.length} survivors`)
    else ok(on.length === 0, `${s}: floor ${n} (${t.tags[n]}) has ${on.length} survivors`)
  }
  ok(new Set(v.map(x => x.id)).size === v.length, `${s}: duplicate survivor ids`)
  for (const x of v) {
    const i = Math.floor((x.x - t.x0) / TOWER_CELL), j = Math.floor((x.z - t.z0) / TOWER_CELL), k = i + j * t.nx
    ok(g.free(x.floor, k) && Math.abs(x.y - t.floorY(x.floor)) < 1e-6, `${s}: ${x.id} does not stand on a free cell of its floor`)
    ok(!g.paths[x.floor].includes(k), `${s}: ${x.id} stands on the walk path`)
    // off the walked route by >= 4 m, on its own floor (the route's legs on that floor + the flight up from it)
    const fy = t.floorY(x.floor), R = t.route
    let near = Infinity
    for (let q = 1; q < R.length; q++) if (Math.abs(R[q].y - fy) < 0.01 || Math.abs(R[q - 1].y - fy) < 0.01) near = Math.min(near, segDist(x.x, x.z, R[q - 1], R[q]))
    ok(near >= 4, `${s}: ${x.id} is ${near.toFixed(1)} m from the walked route (< 4)`)
    ok(near <= 20, `${s}: ${x.id} is ${near.toFixed(1)} m from the walked route (> 20: not readable from it)`)
    // nothing but floor in its own body space (a Moglin ~1 m tall)
    ok(!t.solids(x.x - 0.3, x.y + 0.1, x.z - 0.3, x.x + 0.3, x.y + 1.0, x.z + 0.3).length, `${s}: ${x.id} stands inside a part`)
    for (const o of v) if (o !== x && o.floor === x.floor) ok(Math.hypot(o.x - x.x, o.z - x.z) >= 8 - 1e-6, `${s}: ${x.id} and ${o.id} stand ${Math.hypot(o.x - x.x, o.z - x.z).toFixed(1)} m apart`)
  }
}
// mutation guard: tag floor 1 as a survivor floor and survivors follow the tag there (the placement reads the tags)
{
  const t = buildTower('m360-s1', { x: 0, z: 0 }); t.tags[1] = 'survivors'; t.tags[5] = 'fight'
  const v = towerSurvivors(t)
  ok(v.some(x => x.floor === 1) && !v.some(x => x.floor === 5), 'survivors did not follow the floor tags')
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
