// M360 s1: the graybox tower, walked by numbers. Run: npx tsx src/app/shimmer/open/ather/tower.test.ts
import { buildTower, climbGraph, towerSurvivors, SURVIVORS_PER_FLOOR, TOWER_CELL, pickLayouts, towerRng, pickTowerSite, towerFromUrl, floorTag, TOWER_FLOORS_MIN, TOWER_FLOORS_MAX, TOWER_LAYOUTS, GROUND_LAYOUTS, SURVIVOR_LAYOUTS, towerSeedFromUrl, TOWER_SEED, pathHits, TOWER_SLAB, type Tower, type TowerPart, type TowerPoint } from './tower'
import { terrainWorld, type Shape } from '../terrain-world'
import { createLoco, tickLocomotion, type LocoState } from '../shared/locomotion'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

const sig = (t: Tower) => JSON.stringify([t.nx, t.nz, t.floorH, t.floors, t.pier, t.layouts, t.parts.map(p => [p.kind, p.x0, p.y0, p.z0, p.x1, p.y1, p.z1])])

// ── determinism: same seed = same tower, a different seed = a different one ──
const flat = () => 0, slope = (x: number, z: number) => 0.04 * (x - 100) + 0.03 * (z + 40) + Math.sin(x * 0.2) * 0.4
for (const g of [flat, slope]) {
  const a = buildTower('m360-s1', { x: 100, z: -40 }, g), b = buildTower('m360-s1', { x: 100, z: -40 }, g)
  ok(sig(a) === sig(b), 'the same seed built a different tower')
}
// ★ M360 s8: THE GENERATOR over N = 50 seeds (the tutorial spine's champion tower, Alex 12-03)
const seeds = ['m360-s1', ...Array.from({ length: 49 }, (_, k) => `s8-${k}`)]
const built = new Map(seeds.map(s => [s, buildTower(s, { x: 0, z: 0 })]))
const T = (s: string) => built.get(s)!
ok(new Set(seeds.map(s => sig(T(s)))).size === seeds.length, 'two seeds built the same tower')
// no two seeds stack the same floor sequence
{ const seqs = seeds.map(s => T(s).layouts.join('/')); ok(new Set(seqs).size === seeds.length, `two seeds stack the same floors (${seqs.length - new Set(seqs).size} repeats)`) }
// every one of the 12 layouts is used somewhere across the 50, and each count 5..7 shows up
for (const l of TOWER_LAYOUTS) ok(seeds.some(s => T(s).layouts.includes(l)), `layout ${l} never picked`)
ok(TOWER_LAYOUTS.length === 12 && new Set(TOWER_LAYOUTS).size === 12, 'twelve layouts')
for (let f = TOWER_FLOORS_MIN; f <= TOWER_FLOORS_MAX; f++) ok(seeds.some(s => T(s).floors === f), `no tower of ${f} floors`)
ok(new Set(seeds.map(s => `${T(s).w}x${T(s).d}`)).size >= 6, 'footprints barely vary')
ok(new Set(seeds.map(s => T(s).pier)).size === 2, 'the shell rhythm never varies')
// each floor slot draws among its eligible layouts (12-03: a first-in-bag pick put the 3 ruined layouts on floor 1 in 85% of towers)
{ const f1 = seeds.map(s => T(s).layouts[1]), ruined = f1.filter(l => l === 'collapsed' || l === 'broken' || l === 'slot').length
  ok(new Set(f1).size >= 8 && ruined <= 0.6 * seeds.length, `floor 1 barely varies (${new Set(f1).size} layouts, ${ruined}/${seeds.length} ruined)`) }
// the URL seed (a look at the generator): a plain seed passes, junk falls back to the shipped tower
ok(towerSeedFromUrl('?tower=1&tseed=s8-3') === 's8-3' && towerSeedFromUrl('?tower=1') === TOWER_SEED && towerSeedFromUrl('?tseed=<x>') === TOWER_SEED, 'the tseed param')

// ── the spec: 44-56 m a side, 8-10 m storeys, 5-7 floors of DIFFERENT layouts, ground whole, survivor floors roomy ──
for (const s of seeds) {
  const t = T(s), F = t.floors
  ok(t.w >= 44 && t.w <= 56 && t.d >= 44 && t.d <= 56, `${s}: footprint ${t.w}x${t.d}`)
  ok(t.floorH >= 8 && t.floorH <= 10, `${s}: storey ${t.floorH}`)
  ok(F >= TOWER_FLOORS_MIN && F <= TOWER_FLOORS_MAX && t.layouts.length === F && new Set(t.layouts).size === F, `${s}: layouts ${t.layouts}`)
  ok(GROUND_LAYOUTS.includes(t.layouts[0]), `${s}: the ground floor is ${t.layouts[0]}`)
  ok(t.layouts.slice(F - 3).every(l => SURVIVOR_LAYOUTS.includes(l)), `${s}: a survivor floor took ${t.layouts.slice(F - 3)}`)
  ok(t.slab.length === F + 1 && t.stairs.length === F && Math.abs(t.roofY - t.floorY(F)) < 1e-9, `${s}: ${F} floors but ${t.slab.length} slabs / ${t.stairs.length} stairs`)
  ok(t.parts.every(p => p.x1 > p.x0 && p.y1 > p.y0 && p.z1 > p.z0), `${s}: an empty or inverted part`)
  ok(t.parts.filter(p => p.kind === 'stair').every(p => p.y1 - p.y0 > 0), `${s}: a flat step`)
  const kinds = new Set(t.parts.map(p => p.kind))
  for (const k of ['slab', 'shell', 'pier', 'stair', 'rail'] as const) ok(kinds.has(k), `${s}: no ${k}`)
  // the walk graph: door -> each floor's stair foot -> the next floor's landing ... -> the roof
  const g = climbGraph(t)
  ok(g.reached === F && g.perFloor.every(Boolean), `${s}: the walk graph stops at floor ${g.reached} (${g.perFloor})`)
  // ★ windows: every storey's shell is mostly open between sill and lintel (a face's solid run at eye height < 35%)
  for (let n = 0; n < F; n++) {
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
  const t = T(s), g = climbGraph(t), F = t.floors
  // (1) each floor's leg (landing -> the next flight's foot) is a real crossing: at least 60% of the footprint's width walked
  for (let n = 0; n < F; n++) ok((g.legs[n] ?? 0) >= 0.6 * t.w, `${s}: floor ${n}'s leg is ${g.legs[n]} m (< ${0.6 * t.w}): the stairs do not make you cross it`)
  // (2) consecutive flights are far apart, and no two consecutive slabs share a hole: no shaft runs more than one storey
  for (let n = 0; n + 1 < F; n++) {
    const a = t.stairs[n], b = t.stairs[n + 1]
    ok(Math.abs((a.x0 + a.x1) / 2 - (b.x0 + b.x1) / 2) >= t.w / 2, `${s}: floors ${n} and ${n + 1} climb within ${Math.abs(a.x0 - b.x0)} m of each other`)
    ok(a.x1 <= b.x0 || b.x1 <= a.x0, `${s}: the holes in slabs ${n + 1} and ${n + 2} overlap (a shaft)`)
  }
  // (3) every flight spans exactly ONE storey: from inside its floor's slab to the next floor's surface, never higher
  for (const p of t.parts) if (p.kind === 'stair' && p.floor >= 0)
    ok(p.y0 >= t.floorY(p.floor) - TOWER_SLAB && p.y1 <= t.floorY(p.floor + 1) + 1e-6, `${s}: a step of floor ${p.floor} runs ${p.y0.toFixed(1)}..${p.y1.toFixed(1)}`)
  // (4) the climb's route really is that path: each flight's foot is reached only after the leg on its floor
  const onFloor = (n: number) => g.route.filter(q => Math.abs(q.y - t.floorY(n)) < 1e-6)
  for (let n = 1; n < F; n++) {
    const pts = onFloor(n), xs = pts.map(q => q.x)
    ok(Math.max(...xs) - Math.min(...xs) >= t.w / 2, `${s}: the route on floor ${n} spans only ${(Math.max(...xs) - Math.min(...xs)).toFixed(1)} m across`)
  }
  // (5) ★ no z-fight: no two same-facing faces share a plane (the stair underside sat on the slab's bottom plane)
  const fights = coplanarFights(t)
  ok(!fights.length, `${s}: coplanar same-facing faces: ${fights.join('; ')}`)
  // no step's underside is on a slab's underside or on another flight's surface
  for (const p of t.parts) if (p.kind === 'stair' && p.floor >= 0) ok(!t.parts.some(q => q !== p && (q.kind === 'slab' || q.kind === 'stair') && Math.abs(q.y0 - p.y0) < 1e-6 && pointIn(q, (p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2)), `${s}: a step's underside shares a plane`)
  // (6) the floor tags (Alex 12-01): the top 3 floors = survivors, the roof = the boss arena, the rest fights
  ok(t.tags.length === F + 1 && t.tags[F] === 'boss' && t.tags.slice(F - 3, F).every(x => x === 'survivors') && t.tags.slice(0, F - 3).every(x => x === 'fight'), `${s}: tags ${t.tags}`)
  // (7) ★ M360 s8: each floor's stairs are reachable (its leg exists) and stand OFFSET from the floor below's (other core, other side)
  for (let n = 1; n < F; n++) ok(!!g.paths[n]?.length && t.stairs[n].core !== t.stairs[n - 1].core, `${s}: floor ${n}'s stair is not reached or not offset`)
}
ok(floorTag(0, 6) === 'fight' && floorTag(3, 6) === 'survivors' && floorTag(5, 6) === 'survivors' && floorTag(6, 6) === 'boss' && floorTag(1, 5) === 'fight' && floorTag(2, 5) === 'survivors' && floorTag(7, 7) === 'boss', 'floorTag')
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
  ok(g.reached < t.floors && g.perFloor[2] === false, `a walled landing on floor 2 was not seen by the walk graph (${g.reached} ${g.perFloor})`)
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
  ok(JSON.stringify(climbGraph(t).route) === before && g.reached === t.floors, `${s}: placing survivors changed the walk`)
  for (let n = 0; n <= t.floors; n++) {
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
  const t = buildTower('m360-s1', { x: 0, z: 0 }), top = t.floors - 1; t.tags[1] = 'survivors'; t.tags[top] = 'fight'
  const v = towerSurvivors(t)
  ok(v.some(x => x.floor === 1) && !v.some(x => x.floor === top), 'survivors did not follow the floor tags')
}

// ── pickLayouts / rng / flag ──
for (const n of [5, 6, 7]) { const l = pickLayouts(towerRng('x' + n), n); ok(l.length === n && new Set(l).size === n && l.every(Boolean), `pickLayouts ${n}: ${l}`) }
ok(towerFromUrl('?tower=1') && !towerFromUrl('') && !towerFromUrl('?tower=0'), 'the flag')
{ const s = pickTowerSite(0, 0, (x, z) => (x > 0 ? 1 + Math.abs(z) * 0.01 : 3 + Math.sin(x) * 4)); ok(s.x + 26 > 0, `the site picker took the rough side (${s.x})`) }
// ── M396 s4: Brightstead's plaza: the site keeps off the streets (pathHits) that meet at the centre ──
{ const streets = [0, 1.3, 2.5, 3.8, 5.0].map(a => ({ pts: [[0, 0], [Math.cos(a) * 600, Math.sin(a) * 600]] as [number, number][] }))
  ok(pathHits(streets, 0, 0, 10) === 5, `pathHits: every street meets at the plaza (${pathHits(streets, 0, 0, 10)})`)
  ok(pathHits(streets, 300, 2, 5) === 1 && pathHits(streets, 300, 40, 5) === 0, 'pathHits: a point by one leg hits it, 40 m off it hits none')
  ok(pathHits([{ pts: [[-100, 50], [100, 50]] }], 0, 0, 49) === 1 && pathHits([{ pts: [[-100, 50], [100, 50]] }], 0, 0, 48) === 0, 'pathHits: segment distance (the leg\'s middle, not its ends) + the half width')
  const size = 52, rings = [60, 80, 100, 120, 140]
  const s = pickTowerSite(0, 0, () => 5, (x, z, r) => pathHits(streets, x, z, r) * 25, size, rings), cx = s.x + size / 2, cz = s.z + size / 2
  // no street crosses the footprint (its corners and edges): sample the square
  let crossed = 0
  for (let u = 0; u <= size; u += 2) for (let v = 0; v <= size; v += 2) if (pathHits(streets, s.x + u, s.z + v, 0) > 0) crossed++
  ok(crossed === 0, `the plaza tower stands clear of every street (${crossed} footprint samples on one; centre ${cx.toFixed(0)}, ${cz.toFixed(0)})`)
  ok(Math.hypot(cx, cz) <= 140, `and by the plaza (${Math.hypot(cx, cz).toFixed(0)} m off its centre)`)
  const blind = pickTowerSite(0, 0, () => 5, () => 0, size, rings)
  ok(pathHits(streets, blind.x + size / 2, blind.z + size / 2, size * 0.75) > 0, 'control: without the keep-off the picker sits on a street') }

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
for (const [name, g] of [['flat', flat], ['slope', slope]] as const) for (const sd of ['m360-s1', 'b', 'e', 's8-1', 's8-2', 's8-3', 's8-4']) {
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
