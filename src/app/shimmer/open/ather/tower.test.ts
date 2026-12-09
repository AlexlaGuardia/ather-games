// M360 s1: the graybox tower, walked by numbers. Run: npx tsx src/app/shimmer/open/ather/tower.test.ts
import { buildTower, climbGraph, towerSurvivors, SURVIVORS_PER_FLOOR, TOWER_CELL, pickLayouts, towerRng, pickTowerSite, towerFromUrl, floorTag, TOWER_FLOORS_MIN, TOWER_FLOORS_MAX, TOWER_LAYOUTS, GROUND_LAYOUTS, SURVIVOR_LAYOUTS, towerSeedFromUrl, TOWER_SEED, pathHits, TOWER_SLAB, CORE_ROWS, TOWER_PART_BUDGET, SHAPE_TRIES, WIN_SILL, WIN_HEAD, winCell, towerFacadeFromUrl, towerSilhouette, towerShapeFromUrl, SILHOUETTE_KINDS, WIN_MIN_OPEN, WIN_MULLION, type Tower, type TowerPart, type TowerPoint } from './tower'
import { terrainWorld, type Shape } from '../terrain-world'
import { createHash } from 'node:crypto'
import { createLoco, tickLocomotion, type LocoState } from '../shared/locomotion'

// ★ M360 s10 facade rule constants (facadeFails, at the bottom)
/** the facade band: the share of a storey's outer wall that is solid at eye height (fy + 2.5 m, through the windows) */
// s11 (seeded windows, Alex 12-09): the top rises from s10's 0.85 to 0.96. Derived, not fitted: a storey keeps at least WIN_MIN_OPEN
// of its window slots open, and one 2 m window per bay is 1/3 (pier 3) or 1/4 (pier 4) of the bay at eye height, so a storey at
// the floor is at most 1 - 0.25 * 1/4 = 0.9375 wall, + 0.02 for the corner / door cells that hold no slot. The bottom stays 0.55:
// an all-open storey is 0.67 / 0.75 and a pair costs a bay at most 0.5 wall (pier 4) / 0.45 (pier 3, never every bay)
const MIN_OPEN_SPEC = 0.25   // the spec's floor, written here (not read from tower.ts: a bound must not move with the constant it checks)
const FACADE_MIN = 0.55, FACADE_MAX = 1 - MIN_OPEN_SPEC * TOWER_CELL / (4 * TOWER_CELL) + 0.02
/** no window (an open run at eye height along one straight face) wider than this: one 2 m cell (+ a sample's slack) */
const WIN_MAX_W = TOWER_CELL + 0.15
/** a straight run of at least this many intact cells is a FACE. s10: every face had to have a window. s11 RELAXED (Alex: not on
 *  every wall): a face may be blind; what is guaranteed is every storey has windows (the band's top + 'has no window'), and over
 *  the 50 towers the blind faces are a real share, in BLIND_BAND (the s10 every-bay facade = 0 blind fails the low side) */
const FACE_MIN_CELLS = 4
const BLIND_BAND = [0.1, 0.5]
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
// ★ M360 s9: every spec below runs on the SHAPED towers (the ?tower=1 silhouettes); the box (shape off) is the s8 golden further down
const SH = { shape: true, facade: true }   // s10: + the solid facade (Alex 12-09)
const built = new Map(seeds.map(s => [s, buildTower(s, { x: 0, z: 0 }, () => 0, SH)]))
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
  // ★ M360 s10 (Alex 12-09): SOLID WALLS WITH REAL WINDOWS. REPLACES the s1-s9 rule 'a face is < 35% wall at eye height' (the
  // open sill / pier / lintel shell, which Alex read as no walls). See facadeFails below: both bounds, every face, window size
  const ff = facadeFails(t); ok(!ff.length, `${s}: facade: ${ff.slice(0, 3).join('; ')}`)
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
  const t = buildTower(s, { x: 100, z: -40 }, slope, SH), g = climbGraph(t), before = JSON.stringify(g.route)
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
for (const [name, g] of [['flat', flat], ['slope', slope]] as const) for (const [sd, sh] of [['m360-s1', SH], ['m360-s1', {}], ['b', SH], ['e', SH], ['s8-1', SH], ['s8-2', SH], ['s8-3', SH], ['s8-4', SH], ['s8-4', {}], ['s8-7', SH], ['s8-9', SH]] as const) {
  const t = buildTower(sd, { x: 100, z: -40 }, g, sh)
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


// ── ★ M360 s9: THE OUTSIDE SILHOUETTE (Alex 12-08: every tower shared one box): setbacks, odd footprints, rooflines, by the seed ──
const inCell = (t: Tower, o: Uint8Array, x: number, z: number) => { const i = Math.floor((x - t.x0) / TOWER_CELL), j = Math.floor((z - t.z0) / TOWER_CELL); return i >= 0 && j >= 0 && i < t.nx && j < t.nz && !!o[i + j * t.nx] }
/** the part's footprint (its 4 corners, a hair in) stands on cells of outline o */
const within = (t: Tower, o: Uint8Array, p: TowerPart) => { const e = 1e-3; return [[p.x0 + e, p.z0 + e], [p.x1 - e, p.z0 + e], [p.x0 + e, p.z1 - e], [p.x1 - e, p.z1 - e]].every(([x, z]) => inCell(t, o, x, z)) }
/** every floor fits its storey: what a floor plan / the stair / the shell's piers stand inside storey n's outline; a slab, a terrace
 *  parapet or a terrace house inside the storey below's (the slab it stands on); nothing taller than 4.2 m outside storey n */
function fitFails(t: Tower): string[] {
  const out: string[] = [], F = t.floors
  for (const p of t.parts) {
    const n = p.floor; if (n < 0) continue
    const own = n < F ? t.outline[n] : null, base = t.outline[Math.max(0, Math.min(F - 1, n - 1))], fy = t.floorY(n)
    if (p.kind === 'slab') { if (!within(t, base, p)) out.push(`slab@${n}`); continue }
    if (!own) { if (!within(t, base, p)) out.push(`roof ${p.kind}`); continue }
    const inOwn = within(t, own, p)
    if (['wall', 'column', 'rubble', 'stall', 'stair', 'rail', 'pier'].includes(p.kind) && !inOwn) out.push(`${p.kind}@${n} outside storey ${n}`)
    else if (!inOwn && (p.y1 > fy + 4.2 || !within(t, base, p))) out.push(`${p.kind}@${n} (${p.x0.toFixed(1)},${p.z0.toFixed(1)}) clips through the setback`)
  }
  return out
}
/** the shell wraps every storey's outline (a sill on every open cell edge, bar the door) and a parapet rings every terrace / the roof */
function wrapFails(t: Tower): string[] {
  const out: string[] = [], { nx, nz } = t, C = TOWER_CELL
  const hit = (x: number, y: number, z: number) => t.solids(x, y, z, x, y, z).some(b => (b.kind === 'shell' || b.kind === 'pier') && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && y > b.y0 && y < b.y1)
  for (let n = 0; n <= t.floors; n++) {
    const fy = t.floorY(n), own = n < t.floors ? t.outline[n] : null, sl = t.slab[n]
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = i + j * nx
      const inside = own ? !!own[k] : false, terr = n > 0 && !!sl[k] && !inside
      if (!inside && !terr) continue
      const ring = inside ? own! : sl
      for (const [di, dj] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const ii = i + di, jj = j + dj
        if (ii >= 0 && jj >= 0 && ii < nx && jj < nz && ring[ii + jj * nx]) continue
        if (n === 0 && dj === -1 && j === 0 && i >= 1 && i <= 4) continue   // the door
        if (inside && !sl[k]) continue                                     // a collapsed cell: a stub only
        const x = t.x0 + (i + (di ? 0.5 + di * 0.4 : 0.65)) * C, z = t.z0 + (j + (dj ? 0.5 + dj * 0.4 : 0.65)) * C   // off the pier / sill seam
        if (!hit(x, fy + 0.6, z) && out.length < 4) out.push(`${inside ? 'storey' : 'terrace'} ${n} cell ${i},${j} side ${di},${dj} open`)
      }
    }
  }
  return out
}
{
  // (a) the box is the s8 tower byte for byte (Brightstead's spine tower stays put until Alex calls the look): golden of the 50 seeds
  const h = createHash('sha256')
  for (const s of seeds) { const t = buildTower(s, { x: 0, z: 0 }); h.update(JSON.stringify([t.nx, t.nz, t.floorH, t.floors, t.pier, t.layouts, t.parts.map(p => [p.kind, p.floor, p.x0, p.y0, p.z0, p.x1, p.y1, p.z1])])) }
  ok(h.digest('hex').slice(0, 16) === '1439da79f271b408', 'shape off is no longer the s8 tower (golden 1439da79f271b408, measured before s9)')
  ok(seeds.every(s => buildTower(s, { x: 0, z: 0 }).silhouette.kind === 'box'), 'shape off is not a box')
  ok(towerShapeFromUrl('?tower=1') && !towerShapeFromUrl('?tower=1&tshape=0'), 'the tshape param')
  // (b) seed -> silhouette is deterministic, and the floor layouts are the s8 ones (the shape has its own stream)
  const silSig = (t: Tower) => JSON.stringify([t.silhouette.kind, t.silhouette.blocks, t.silhouette.notch, t.silhouette.roof, t.silhouette.roofH, t.outline.map(o => Array.from(o).join(''))])
  for (const s of seeds.slice(0, 12)) {
    const a = buildTower(s, { x: 0, z: 0 }, () => 0, SH), b = buildTower(s, { x: 0, z: 0 }, () => 0, SH), box = buildTower(s, { x: 0, z: 0 })
    ok(silSig(a) === silSig(b) && sig(a) === sig(b), `${s}: the same seed built a different silhouette`)
    ok(a.layouts.join() === box.layouts.join() && a.floors === box.floors && a.w === box.w && a.d === box.d, `${s}: the shape changed the floors / lot`)
  }
  ok(JSON.stringify(towerSilhouette('q', 24, 26, 6, true)) === JSON.stringify(towerSilhouette('q', 24, 26, 6, true)), 'towerSilhouette not pure')
  // (c) variety: no two of the 50 stand the same outside; the kinds spread; few fall back to the box
  const outs = seeds.map(s => silSig(T(s)))
  ok(new Set(outs).size === seeds.length, `two seeds stand the same silhouette (${seeds.length - new Set(outs).size})`)
  const kinds = new Map<string, number>(); for (const s of seeds) kinds.set(T(s).silhouette.kind, (kinds.get(T(s).silhouette.kind) ?? 0) + 1)
  ok(SILHOUETTE_KINDS.every(k => (kinds.get(k) ?? 0) >= 4), `a silhouette kind barely shows: ${JSON.stringify([...kinds])}`)
  ok((kinds.get('box') ?? 0) <= 3, `${kinds.get('box')} of 50 fell back to the box`)
  ok(new Set(seeds.map(s => T(s).silhouette.roof)).size === 3 && seeds.filter(s => T(s).silhouette.notch).length >= 10, 'the roofline / front notch never vary')
  // the look's 3 seeds: 3 different kinds, 3 different rooflines
  const look = ['s8-3', 's8-5', 's8-6'].map(s => buildTower(s, { x: 0, z: 0 }, () => 0, SH).silhouette)
  ok(new Set(look.map(l => l.kind)).size === 3 && new Set(look.map(l => l.roof)).size === 3, `the look seeds read alike: ${look.map(l => l.kind + '/' + l.roof)}`)
  for (const s of seeds) {
    const t = T(s), F = t.floors, O = t.outline, area = (o: Uint8Array) => o.reduce((a, v) => a + v, 0)
    // (d) outlines only shrink going up; the near strip (cores, landings, door) stands in every storey
    for (let n = 1; n < F; n++) ok(O[n].every((v, k) => !v || O[n - 1][k]), `${s}: storey ${n} overhangs storey ${n - 1}`)
    for (let n = 0; n < F; n++) for (let j = 0; j < CORE_ROWS; j++) for (const i of [0, 1, 2, 3, 4, 5, t.nx - 6, t.nx - 5, t.nx - 4, t.nx - 3, t.nx - 2, t.nx - 1]) if (!O[n][i + j * t.nx]) { ok(false, `${s}: storey ${n} lost core cell ${i},${j}`); break }
    if (t.silhouette.kind !== 'box') ok(area(O[F - 1]) < area(O[0]) || t.silhouette.kind === 'L' || t.silhouette.kind === 'T' || t.silhouette.kind === 'U', `${s}: ${t.silhouette.kind} but the top storey is the ground's whole outline`)
    // (e) every floor fits its storey; the shell wraps every outline; terraces + roof are ringed
    const ff = fitFails(t); ok(!ff.length, `${s}: ${ff.slice(0, 3).join('; ')}`)
    const wf = wrapFails(t); ok(!wf.length, `${s}: ${wf.join('; ')}`)
    // (f) the budget: one instanced draw call per tower, parts (12 tris each) within the s8 most
    ok(t.parts.length <= TOWER_PART_BUDGET, `${s}: ${t.parts.length} parts > the ${TOWER_PART_BUDGET} budget`)
  }
  const mean = (f: (s: string) => number) => seeds.reduce((a, s) => a + f(s), 0) / seeds.length
  console.log(`  s9 parts per tower: box mean ${mean(s => buildTower(s, { x: 0, z: 0 }).parts.length).toFixed(0)}, shaped mean ${mean(s => T(s).parts.length).toFixed(0)}, max ${Math.max(...seeds.map(s => T(s).parts.length))} (budget ${TOWER_PART_BUDGET}); kinds ${JSON.stringify([...kinds])}`)
  // mutation guards: a wall pushed past a setback is seen by fitFails; a sill taken off a stepped-in edge is seen by wrapFails
  {
    const s = seeds.find(x => T(x).silhouette.kind !== 'box' && T(x).outline[T(x).floors - 1].some((v, k) => !v && T(x).outline[0][k]))!
    const t = buildTower(s, { x: 0, z: 0 }, () => 0, SH), n = t.floors - 1
    const k = t.outline[0].findIndex((v, kk) => !!v && !t.outline[n][kk]), x = t.x0 + (k % t.nx) * TOWER_CELL, z = t.z0 + Math.floor(k / t.nx) * TOWER_CELL
    const t2: Tower = { ...t, parts: [...t.parts, { kind: 'wall', floor: n, x0: x + 0.5, y0: t.floorY(n), z0: z + 0.5, x1: x + 1.5, y1: t.floorY(n) + 5, z1: z + 1.5 }] }
    ok(fitFails(t2).length > 0, 'a wall standing past the setback was not seen by the fit check')
    const sill = t.parts.findIndex(p => p.kind === 'shell' && p.floor === n && p.y1 - p.y0 < 1.01 && !within(t, t.outline[n].map((_, kk) => (t.outline[n][kk] && kk % t.nx > 0 && kk % t.nx < t.nx - 1 && Math.floor(kk / t.nx) > 0 && Math.floor(kk / t.nx) < t.nz - 1 ? 1 : 0)) as Uint8Array, p))
    const keep = t.parts.filter((_, i) => i !== sill), t3: Tower = { ...t, parts: keep, solids: (x0, y0, z0, x1, y1, z1) => keep.filter(p => p.x0 <= x1 && p.x1 >= x0 && p.z0 <= z1 && p.z1 >= z0 && p.y0 <= y1 && p.y1 >= y0) }
    ok(sill >= 0 && wrapFails(t3).length > 0, 'a missing sill on an outline edge was not seen by the wrap check')
  }
  ok(SHAPE_TRIES >= 1, 'shape tries')
}

// ── ★ M360 s10: THE FACADE (Alex 12-09: the outside read OPEN; solid outer walls with REAL WINDOWS, normal size, per storey) ──
type FacadeStats = { faces: number; blind: number; narrow: number; towersBlind: number }
function facadeFails(t: Tower, shares?: number[], st?: FacadeStats): string[] {
  let blindHere = 0
  const out: string[] = [], { nx, nz } = t, C = TOWER_CELL, STEP = 0.1
  const solidAt = (x: number, y: number, z: number) => t.solids(x, y, z, x, y, z).some(b => (b.kind === 'shell' || b.kind === 'pier') && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && y > b.y0 && y < b.y1)
  for (let n = 0; n < t.floors; n++) {
    const O = t.outline[n], fy = t.floorY(n), inO = (i: number, j: number) => i >= 0 && j >= 0 && i < nx && j < nz && !!O[i + j * nx]
    let solid = 0, all = 0, highSolid = 0, highAll = 0, windows = 0
    for (const [di, dj] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
      const ns = dj !== 0
      // each line of the face (a row for n / s, a column for w / e): its straight runs of intact, non-door edge cells
      for (let L = 0; L < (ns ? nz : nx); L++) {
        let run: number[] = []
        const flush = () => {
          if (!run.length) return
          // sample the run's outer wall 0.25 m in from its plane, at eye height and high up (above every window)
          const eye: boolean[] = []
          for (const c of run) for (let u = c * C + STEP / 2; u < (c + 1) * C; u += STEP) {
            const i = ns ? c : L, j = ns ? L : c
            const plane = ns ? (dj < 0 ? j * C + 0.25 : (j + 1) * C - 0.25) : (di < 0 ? i * C + 0.25 : (i + 1) * C - 0.25)
            const [x, z] = ns ? [t.x0 + u, t.z0 + plane] : [t.x0 + plane, t.z0 + u]
            const e = solidAt(x, fy + 2.5, z); eye.push(e); all++; if (e) solid++
            highAll++; if (solidAt(x, fy + WIN_HEAD + 1, z)) highSolid++
          }
          // the openings at eye height along the run: each is a window; none wider than WIN_MAX_W
          let open = 0, wins = 0
          for (const e of [...eye, true]) { if (!e) open++; else { if (open) { wins++; if (open * STEP > WIN_MAX_W && out.length < 6) out.push(`storey ${n} face ${di},${dj} line ${L}: a ${(open * STEP).toFixed(1)} m opening`) } open = 0 } }
          windows += wins
          if (run.length >= FACE_MIN_CELLS) { if (st) st.faces++; if (!wins) { blindHere++; if (st) st.blind++ } }
          // s11: a pier-3 pair's halves are each 2 m - WIN_MULLION / 2 wide (counted: the pairs show up)
          if (st) { let o = 0; for (const e of [...eye, true]) { if (!e) o++; else { if (o && Math.abs(o * STEP - (TOWER_CELL - WIN_MULLION / 2)) < 0.15) st.narrow++; o = 0 } } }
          run = []
        }
        for (let c = 0; c < (ns ? nx : nz); c++) {
          const i = ns ? c : L, j = ns ? L : c
          const edge = inO(i, j) && !inO(i + di, j + dj), intact = edge   // s10: a collapsed cell's wall stands too (no exemption)
          const door = n === 0 && dj === -1 && j === 0 && i >= 1 && i <= 4
          if (intact && !door) run.push(c); else flush()
        }
        flush()
      }
    }
    const share = solid / all
    shares?.push(share)
    if (!(share >= FACADE_MIN)) out.push(`storey ${n} is ${Math.round(share * 100)}% wall at eye height (< ${FACADE_MIN * 100}%: reads open)`)
    if (!(share <= FACADE_MAX)) out.push(`storey ${n} is ${Math.round(share * 100)}% wall at eye height (> ${FACADE_MAX * 100}%: no real windows)`)
    if (highSolid / highAll < 0.98) out.push(`storey ${n}'s wall above the windows is only ${Math.round(highSolid / highAll * 100)}% solid`)
    if (!windows) out.push(`storey ${n} has no window`)
  }
  if (st && blindHere) st.towersBlind++
  return out
}
{
  const withParts = (t: Tower, parts: TowerPart[]): Tower => ({ ...t, parts, solids: (x0, y0, z0, x1, y1, z1) => parts.filter(p => p.x0 <= x1 && p.x1 >= x0 && p.z0 <= z1 && p.z1 >= z0 && p.y0 <= y1 && p.y1 >= y0) })
  ok(towerFacadeFromUrl('?tower=1') && !towerFacadeFromUrl('?tower=1&tfacade=0'), 'the tfacade param')
  ok(WIN_HEAD - WIN_SILL >= 2 && WIN_HEAD - WIN_SILL <= 3.5 && WIN_SILL <= 1.2 && winCell(3) === 1 && winCell(4) === 2, 'the window: a normal size (2-3.5 m tall, sill <= 1.2 m), mid-bay')
  // shares over the 50 shaped towers (printed for the report)
  const shares: number[] = []
  for (const s of seeds) { const t = T(s); ok(t.facade, `${s}: the flag tower has no facade`) }
  // (low side) the s9 open shell (facade off, same seed + silhouette) FAILS the band: reads open
  for (const s of ['s8-3', 's8-5', 's8-6']) {
    const open = buildTower(s, { x: 0, z: 0 }, () => 0, { shape: true })
    ok(!open.facade && facadeFails(open).some(f => f.includes('reads open')), `${s}: the open s9 shell passed the facade band`)
  }
  // (high side) the windows plugged (a wall part over every window gap) FAILS: > max and faces with no window
  {
    const t = T('s8-5'), plugs: TowerPart[] = []
    for (const p of t.parts) if (p.kind === 'shell' && p.floor >= 0 && p.floor < t.floors && Math.abs(p.y1 - (t.floorY(p.floor) + WIN_SILL)) < 1e-9) plugs.push({ ...p, y0: p.y1, y1: t.floorY(p.floor) + WIN_HEAD })
    const f = facadeFails(withParts(t, [...t.parts, ...plugs]))
    ok(plugs.length > 20 && f.some(x => x.includes('no real windows')) && f.some(x => x.includes('no window')), `plugged windows passed the facade check (${plugs.length} plugs; ${f.slice(0, 2)})`)
  }
  // (width) one window's neighbour cell taken out up to the head: a 4 m opening FAILS the size rule
  {
    const t = T('s8-6'), n = 1, fy = t.floorY(n)
    const sill = t.parts.find(p => p.kind === 'shell' && p.floor === n && Math.abs(p.y1 - (fy + WIN_SILL)) < 1e-9 && p.z1 - p.z0 < 0.6 && p.x1 - p.x0 > 1.9)!
    const nb = sill && t.parts.find(p => p.kind === 'shell' && p.floor === n && p.y0 < fy + 0.5 && p.y1 > fy + WIN_HEAD && Math.abs(p.z0 - sill.z0) < 1e-9 && Math.abs(p.x0 - sill.x1) < 1e-9)
    if (!sill || !nb) ok(false, 's8-6 floor 1 has no window beside a wall cell (the width guard has no subject)')
    else {
      const keep = t.parts.filter(p => p !== nb)
      keep.push({ ...nb, y1: fy + WIN_SILL }, { ...nb, y0: fy + WIN_HEAD })
      ok(facadeFails(withParts(t, keep)).some(x => x.includes('opening')), 'a 4 m opening passed the window size rule')
    }
  }
  const st: FacadeStats = { faces: 0, blind: 0, narrow: 0, towersBlind: 0 }
  for (const s of seeds) facadeFails(T(s), shares, st)
  console.log(`  s11 storey wall share at eye height (${shares.length} storeys): min ${Math.min(...shares).toFixed(2)} mean ${(shares.reduce((x, y) => x + y, 0) / shares.length).toFixed(2)} max ${Math.max(...shares).toFixed(2)} (band ${FACADE_MIN}-${FACADE_MAX})`)
  // ★ s11 (Alex 12-09: "a little more random so it's not on every wall"): blind faces are a real share, both sides; most towers show one;
  // pairs exist. The s10 every-bay facade fails the low side (0 blind), a near-blind facade the high side
  const bs = st.blind / st.faces
  console.log(`  s11 blind faces ${st.blind}/${st.faces} (${(bs * 100).toFixed(0)}%), towers with a blind face ${st.towersBlind}/${seeds.length}, pier-3 pair halves ${st.narrow}`)
  ok(bs >= BLIND_BAND[0], `windows on (nearly) every face: ${(bs * 100).toFixed(0)}% blind < ${BLIND_BAND[0] * 100}% (the s10 regular facade)`)
  ok(bs <= BLIND_BAND[1], `too many blind faces: ${(bs * 100).toFixed(0)}% > ${BLIND_BAND[1] * 100}%`)
  ok(st.towersBlind >= seeds.length * 0.8, `only ${st.towersBlind}/${seeds.length} towers have a blind face`)
  // (corner clips make narrow openings with no pairs at all, measured: WIN_PAIR = 0 -> 58, every bay + no pairs -> 103; with pairs 1074)
  ok(st.narrow >= 500, `too few window pairs (${st.narrow} narrow openings; <= 103 come from corners alone)`)
  ok(WIN_MIN_OPEN >= MIN_OPEN_SPEC, `WIN_MIN_OPEN ${WIN_MIN_OPEN} < the spec's ${MIN_OPEN_SPEC}`)
  // same seed = same windows (the facade parts are in sig: built twice, byte for byte)
  ok(sig(T('s8-5')) === sig(buildTower('s8-5', { x: 0, z: 0 }, () => 0, SH)), 'the same seed built different windows')
}

console.log(`tower: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  FAIL', f)
process.exit(fails.length ? 1 : 0)
