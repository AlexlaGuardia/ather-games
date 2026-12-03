// M360 s6: the graybox city round the tower, walked by numbers. Run: npx tsx src/app/shimmer/open/ather/city.test.ts
import { buildCity, cityPath, cityTerrain, cityFromUrl, buildingAt, cityFootprint, cityKeepOut, cityGrid, CITY_CELL, CITY_STOREY, type City, type CityPart } from './city'
import { readFileSync } from 'node:fs'
import { parseWilds, type WildsMeta } from './wilds'
import { makeVoids, type IndexLike } from './wilds-voids'
import { withGlade, clearing, roadField, type Network } from './network'
import { makeWorld, zonesOf } from './wilds-world'
import { buildTower, type Tower, type TowerPoint } from './tower'
import { terrainWorld, type Shape } from '../terrain-world'
import { createLoco, tickLocomotion, type LocoState } from '../shared/locomotion'
import type { Terrain } from './combat'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const MUT = process.env.CITY_MUT ?? ''

const flat = () => 0, slope = (x: number, z: number) => 0.04 * (x - 100) + 0.03 * (z + 40) + Math.sin(x * 0.2) * 0.4
const sig = (c: City) => JSON.stringify([c.nx, c.nz, c.cells, c.parts.map(p => [p.kind, p.x0, p.y0, p.z0, p.x1, p.y1, p.z1])])
const make = (seed: string, g: (x: number, z: number) => number, opts: Parameters<typeof buildCity>[3] = {}) => {
  const t = buildTower(seed, { x: 100, z: -40 }, g)
  return { t, c: buildCity(seed, t, g, { from: { x: 0, z: -200 }, ...opts }) }
}

// ── determinism ──
for (const g of [flat, slope]) ok(sig(make('m360-s1', g).c) === sig(make('m360-s1', g).c), 'the same seed built a different city')
const seeds = ['m360-s1', 'a', 'b', 'c', 'd', 'e']
ok(new Set(seeds.map(s => sig(make(s, flat).c))).size === seeds.length, 'two seeds built the same city')

function walk(shape: Shape, r: TowerPoint[], start = r[0]): { reached: number; at: LocoState; why: string } {
  const world = terrainWorld(shape)
  const s = createLoco(start.x, start.y, start.z)
  let k = 1, time = 0
  while (k < r.length) {
    const p = r[k], dx = p.x - s.px, dz = p.z - s.pz, L = Math.hypot(dx, dz) || 1, fx = dx / L, fz = dz / L
    tickLocomotion(s, { mvX: fx, mvZ: fz, fwdX: fx, fwdZ: fz, rightX: -fz, rightZ: fx, jumpKey: false, crouchKey: false, dt: 1 / 60 }, world)
    time += 1 / 60
    if (Math.hypot(p.x - s.px, p.z - s.pz) < 0.7 && Math.abs(s.py - p.y) < 1.2) { k++; time = 0 }
    if (time > 25) return { reached: k, at: s, why: `stuck before waypoint ${k} (${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)})` }
    if (s.py < -40) return { reached: k, at: s, why: 'fell out of the world' }
  }
  return { reached: k, at: s, why: '' }
}
const shapeOf = (t: Tower, c: City, g: (x: number, z: number) => number, extra: CityPart[] = []): Shape => ({ ground: g, water: () => [],
  solids: (x0, y0, z0, x1, y1, z1) => [...t.solids(x0, y0, z0, x1, y1, z1), ...c.solids(x0, y0, z0, x1, y1, z1), ...extra.filter(p => p.x0 <= x1 && p.x1 >= x0 && p.z0 <= z1 && p.z1 >= z0 && p.y0 <= y1 && p.y1 >= y0)] })

for (const [gname, g] of [['flat', flat], ['slope', slope]] as const) for (const sd of seeds) {
  const { t, c } = make(sd, g), tag = `${sd}/${gname}`
  const { nx, nz, cells } = c, N = nx * nz
  const ctr = (k: number) => ({ x: c.x0 + ((k % nx) + 0.5) * CITY_CELL, z: c.z0 + (Math.floor(k / nx) + 0.5) * CITY_CELL })
  // ── the grid: the tower's cells cover its footprint, the city reaches CITY_RING cells past it ──
  ok(c.x0 <= t.x0 - 50 && c.z0 <= t.z0 - 50 && c.x0 + nx * CITY_CELL >= t.x0 + t.w + 50 && c.z0 + nz * CITY_CELL >= t.z0 + t.d + 50, `${tag}: the city does not reach 50 m past the tower`)
  // ── nothing of the city stands in the tower or its door's approach ──
  const df = t.route[0]
  const inTower = c.parts.filter(p => p.x1 > t.x0 - 0.5 && p.x0 < t.x0 + t.w + 0.5 && p.z1 > t.z0 - 0.5 && p.z0 < t.z0 + t.d + 0.5)
  ok(!inTower.length, `${tag}: ${inTower.length} city parts stand in the tower`)
  const inDoor = c.parts.filter(p => p.x1 > t.x0 + 2 && p.x0 < t.x0 + 10 && p.z1 > df.z - 2 && p.z0 < t.z0)
  ok(!inDoor.length, `${tag}: ${inDoor.length} city parts block the tower door's approach`)
  ok(c.parts.every(p => p.x1 > p.x0 && p.y1 > p.y0 && p.z1 > p.z0), `${tag}: an empty or inverted part`)
  // ── the streets: ONE network, gates on the edge, and a maze (dead ends, not an open plaza or a single corridor) ──
  const st = (k: number) => cells[k] === 'street'
  const streets = cells.map((_, k) => k).filter(st)
  const comp = new Set<number>(), q = [streets[0]]; comp.add(streets[0])
  for (let h = 0; h < q.length; h++) { const k = q[h], i = k % nx; for (const m of [i > 0 ? k - 1 : -1, i < nx - 1 ? k + 1 : -1, k - nx, k + nx]) if (m >= 0 && m < N && st(m) && !comp.has(m)) { comp.add(m); q.push(m) } }
  ok(comp.size === streets.length, `${tag}: the streets split (${comp.size}/${streets.length} joined)`)
  ok(c.gates.length === 4 && c.gates.every(k => st(k) && (k % nx === 0 || k % nx === nx - 1 || k < nx || k >= N - nx)), `${tag}: the gates`)
  ok(cells.filter((x, k) => x !== 'street' && (k % nx === 0 || k % nx === nx - 1 || k < nx || k >= N - nx)).length >= 2 * (nx + nz) - 8, `${tag}: the edge is open past the gates (it should be built up)`)
  const nb = (k: number) => { const i = k % nx; return [i > 0 ? k - 1 : -1, i < nx - 1 ? k + 1 : -1, k - nx, k + nx].filter(m => m >= 0 && m < N && st(m)).length }
  const dead = streets.filter(k => nb(k) === 1 && !c.gates.includes(k)).length
  const share = streets.length / cells.filter(x => x !== 'tower').length
  // a maze's streets average ~2 street neighbours (a corridor); a full street grid on the same nodes averages 8/3, a plaza ~4
  const deg = streets.reduce((a, k) => a + nb(k), 0) / streets.length
  if (process.env.CITY_STATS) console.log(tag, 'dead', dead, 'deg', deg.toFixed(2), 'share', share.toFixed(2))
  ok(dead >= 3 && deg <= 2.4, `${tag}: ${dead} dead ends, ${deg.toFixed(2)} street neighbours a street (not a maze)`)
  // s7b (Alex 12-03 'denser'): two lots back to back between streets, streets ~40% of the city (s6's step-2 maze: ~50%)
  ok(share >= 0.3 && share <= 0.44, `${tag}: streets are ${Math.round(share * 100)}% of the city (denser: at most 44%)`)
  ok(c.buildings.filter(b => b.storeys >= 2).length >= c.buildings.length * 0.7, `${tag}: under 70% of the blocks are 2-3 storeys`)
  // ── the buildings: 1-3 storeys, both kinds, one per lot ──
  const lots = cells.filter(x => x === 'lot').length
  ok(c.buildings.length === lots && lots > 60, `${tag}: ${c.buildings.length} buildings for ${lots} lots`)
  ok([1, 2, 3].every(n => c.buildings.some(b => b.storeys === n)) && c.buildings.every(b => b.storeys >= 1 && b.storeys <= 3), `${tag}: storeys`)
  const ent = c.buildings.filter(b => b.enter).length
  ok(ent >= lots * (gname === 'flat' ? 0.15 : 0.1) && lots - ent >= lots * 0.3, `${tag}: ${ent} enterable of ${lots}`)
  ok(c.buildings.every(b => c.parts.filter(p => p.b === b.id).every(p => p.y1 <= b.y + b.storeys * CITY_STOREY + 0.31)), `${tag}: a part over its building's top`)
  // every enterable doorway opens on a street, is clear at body height, and steps down no more than 0.3 m at a time
  for (const b of c.buildings.filter(b => b.enter)) {
    const d = b.door!
    ok(st(d.street), `${tag}: building ${b.id}'s door opens on ${cells[d.street]}`)
    const dx = d.side === 'w' ? -1 : d.side === 'e' ? 1 : 0, dz = d.side === 'n' ? -1 : d.side === 's' ? 1 : 0
    const blocked = [-0.5, 0.5, 1.5].some(u => c.solids(d.x - dx * u - 0.3, b.y + 0.4, d.z - dz * u - 0.3, d.x - dx * u + 0.3, b.y + 1.8, d.z - dz * u + 0.3).length > 0)
    ok(!blocked, `${tag}: building ${b.id}'s doorway is blocked at body height`)
    const steps = c.parts.filter(p => p.b === b.id && p.kind === 'step').map(p => p.y1).sort((a, b2) => b2 - a)
    ok(steps.length === d.steps && steps.every((y, n) => (n === 0 ? b.y - y : steps[n - 1] - y) <= 0.31), `${tag}: building ${b.id}'s steps`)
  }
  // ★ no z-fight: no two same-facing faces of the city's parts share a plane with an area of overlap
  let fights = 0
  c.parts.forEach((p, ip) => {
    for (const o of c.solids(p.x0, p.y0, p.z0, p.x1, p.y1, p.z1)) {
      const io = c.parts.indexOf(o); if (io <= ip) continue
      const ov = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0) > 1e-6
      const xo = ov(p.x0, p.x1, o.x0, o.x1), yo = ov(p.y0, p.y1, o.y0, o.y1), zo = ov(p.z0, p.z1, o.z0, o.z1)
      if (yo && zo && (p.x0 === o.x0 || p.x1 === o.x1)) fights++
      if (xo && zo && (p.y0 === o.y0 || p.y1 === o.y1)) fights++
      if (xo && yo && (p.z0 === o.z0 || p.z1 === o.z1)) fights++
    }
  })
  ok(fights === 0, `${tag}: ${fights} same-facing coplanar face pairs (z-fight)`)
  // ── the route: the first gate (nearest the arrival) along the streets to the tower's door front, on the REAL walker ──
  ok(c.route.length >= 3 && Math.hypot(c.route[0].x - ctr(c.gates[0]).x, c.route[0].z - ctr(c.gates[0]).z) < 0.01, `${tag}: the route does not start at the first gate`)
  const last = c.route[c.route.length - 1]
  ok(Math.hypot(last.x - df.x, last.z - df.z) < 0.01, `${tag}: the route does not end at the tower's door`)
  const g0 = ctr(c.gates[0]), gd = c.gates.map(k => Math.hypot(ctr(k).x, ctr(k).z + 200))
  ok(gd[0] === Math.min(...gd), `${tag}: the first gate is not the one nearest the arrival (${g0.x}, ${g0.z})`)
  if (sd === 'm360-s1' || sd === 'b' || sd === 'e') {
    const w = walk(shapeOf(t, c, g), c.route)
    ok(w.reached === c.route.length, `${tag}: gate -> tower: ${w.why} at (${w.at.px.toFixed(1)}, ${w.at.py.toFixed(1)}, ${w.at.pz.toFixed(1)})`)
    // ★ and into one building's ground storey
    ok(!!c.visit, `${tag}: no enterable building on the route`)
    if (c.visit) {
      const b = c.buildings[c.visit.b], v = walk(shapeOf(t, c, g), c.visit.route)
      ok(v.reached === c.visit.route.length && v.at.px > b.x0 && v.at.px < b.x1 && v.at.pz > b.z0 && v.at.pz < b.z1 && Math.abs(v.at.py - b.y) < 0.05, `${tag}: into building ${b.id}: ${v.why} at (${v.at.px.toFixed(1)}, ${v.at.py.toFixed(1)}, ${v.at.pz.toFixed(1)}) floor ${b.y}`)
      // mutation guard on the walk: a slab across the doorway and the walker must not get in
      if (sd === 'm360-s1') {
        const d = b.door!, plug: CityPart = { kind: 'wall', b: -1, x0: d.x - 1.5, y0: b.y - 1, z0: d.z - 1.5, x1: d.x + 1.5, y1: b.y + 3, z1: d.z + 1.5 }
        const m = walk(shapeOf(t, c, g, [plug]), c.visit.route)
        ok(m.reached < c.visit.route.length, `${tag}: a plugged doorway did not stop the walk (the walk test cannot see a closed door)`)
      }
    }
  }
  // ── the fight's ground: no Hollow stands in a building, a ray stops on a wall ──
  const T0: Terrain = { heightAt: g, walkable: () => true }, T = cityTerrain(T0, c)
  const fl = c.buildings.find(b => !b.enter)!, fx = (fl.x0 + fl.x1) / 2, fz = (fl.z0 + fl.z1) / 2
  ok(!T.walkable(fx, fz) && !!buildingAt(c, fx, fz), `${tag}: a Hollow may stand in a filler block`)
  ok(streets.slice(0, 40).every(k => { const p = ctr(k); return T.walkable(p.x, p.z) || !!buildingAt(c, p.x, p.z, 1) }), `${tag}: a street is not walkable`)
  const ry = g(fx, fz) + fl.y - g(fx, fz) + 1.5
  const hit = T.raySolid!(fx - CITY_CELL * 2, ry, fz, fx, ry, fz)
  ok(hit !== null && hit < 1, `${tag}: a ray into the filler block went through (${hit})`)
}

// ── busy lots and the clear circles stay open yards ──
{
  const t = buildTower('m360-s1', { x: 100, z: -40 }, flat)
  const a = buildCity('m360-s1', t, flat, { clear: [{ x: t.x0 - 40, z: t.z0 - 40, r: 20 }] })
  const near = a.buildings.filter(b => Math.hypot(Math.max(b.x0 - (t.x0 - 40), 0, t.x0 - 40 - b.x1), Math.max(b.z0 - (t.z0 - 40), 0, t.z0 - 40 - b.z1)) < 20 - CITY_CELL)
  ok(!near.length && a.cells.some(x => x === 'yard'), `a clear circle still has ${near.length} buildings in it`)
  const busyAll = buildCity('m360-s1', t, flat, { busy: () => 1 })
  ok(busyAll.buildings.length === 0, 'busy land still got buildings')
}
// ── cityPath / flag ──
ok(cityPath({ nx: 3, nz: 1 }, 0, 2, () => true)?.length === 3 && cityPath({ nx: 3, nz: 1 }, 0, 2, k => k !== 1) === null, 'cityPath')
ok(cityFromUrl('?tower=1') && !cityFromUrl('?tower=1&city=0'), 'the city flag')

// ── M360 s7: the city's ground grows no Wilds tree / crystal / stone, so every lot builds. On a REAL tile through the game's
// parse (the M84 keep-out path, wilds-zone-clear.test.ts): a tower stood on the tile's densest trees ──
{
  const idx = JSON.parse(readFileSync('public/open/wilds/tiles.json', 'utf8'))
  const net = withGlade(JSON.parse(readFileSync('public/open/wilds/network-s1.json', 'utf8')) as Network)
  const w = makeWorld(idx), clear = clearing(net), roads = roadField(net), voids = makeVoids(idx as IndexLike, net)
  const name = (idx.tiles as { name: string }[]).some(q => q.name === 'w1_0') ? 'w1_0' : 'first-wilds'
  const tl = (idx.tiles as { name: string; tx: number; ty: number }[]).find(q => q.name === name)!, ox = tl.tx * 1000, oz = tl.ty * 1000
  const meta = JSON.parse(readFileSync(`public/open/wilds/${name}.json`, 'utf8')) as WildsMeta
  const dm = new Int16Array(readFileSync(`public/open/wilds/${name}.bin`).buffer.slice(0)), bio = new Uint8Array(readFileSync(`public/open/wilds/${name}.biome`))
  const parse = (ko?: (x: number, z: number) => boolean) => parseWilds(meta, dm, bio, zonesOf(w, name), clear, true, roads, voids, null, null, null, null, ko)
  const A = parse()
  let best = { x: 0, z: 0, n: -1 }
  for (let gz = -380; gz <= 380; gz += 40) for (let gx = -380; gx <= 380; gx += 40) { const n = A.trees.filter(q => Math.abs(q.x - gx) < 80 && Math.abs(q.z - gz) < 80).length; if (n > best.n) best = { x: gx, z: gz, n } }
  const ground = (x: number, z: number) => Math.abs(x - ox) < 499 && Math.abs(z - oz) < 499 ? A.heightAt(x - ox, z - oz) : NaN
  const t = buildTower('m360-s1', { x: best.x + ox - 26, z: best.z + oz - 24 }, ground)
  const fp = cityFootprint(t), g = cityGrid(t)
  ok(fp.x0 < g.x0 && fp.z0 < g.z0 && fp.x1 > g.x0 + g.nx * CITY_CELL && fp.z1 > g.z0 + g.nz * CITY_CELL, 's7: the footprint does not cover the whole city grid')
  const inFp = (q: { x: number; z: number }) => q.x + ox >= fp.x0 && q.x + ox <= fp.x1 && q.z + oz >= fp.z0 && q.z + oz <= fp.z1
  const nIn = A.trees.filter(inFp).length + A.crystals.filter(inFp).length
  ok(A.trees.filter(inFp).length >= 20, `s7: the plain parse stands ${A.trees.filter(inFp).length} trees on the city's ground (the case is real)`)
  // ON: none inside, everything outside exactly as before (same id, same spot)
  const B = parse(cityKeepOut(undefined, fp))
  ok(!B.trees.some(inFp) && !B.crystals.some(inFp), `s7: city on, ${B.trees.filter(inFp).length} trees + ${B.crystals.filter(inFp).length} nodes still stand inside the footprint (of ${nIn})`)
  const key = (q: { id: string; x: number; z: number }) => `${q.id}@${q.x.toFixed(3)},${q.z.toFixed(3)}`
  const outA = [...A.trees, ...A.crystals].filter(q => !inFp(q)).map(key).sort().join('|'), outB = [...B.trees, ...B.crystals].map(key).sort().join('|')
  ok(outA === outB, 's7: city on moved / renumbered a tree or node outside the footprint')
  ok(A.h.every((v, k) => v === B.h[k]), 's7: city on changed the land')
  // the walker's trunks lose them too (the tile's own solids)
  ok(!B.shape.solids(fp.x0 - ox, -1e3, fp.z0 - oz, fp.x1 - ox, 1e3, fp.z1 - oz).some(b => b.y1 - b.y0 < 300 && b.x0 + ox > fp.x0 && b.x1 + ox < fp.x1 && b.z0 + oz > fp.z0 && b.z1 + oz < fp.z1), 's7: a trunk box still stands in the footprint')
  // OFF: the keep-out handed back untouched (the same function) and the parse byte for byte the plain one
  const base = (x: number, z: number) => x < -1e9 && z < -1e9
  ok(cityKeepOut(base, null) === base && cityKeepOut(undefined, null) === undefined, 's7: city off still wraps the keep-out')
  const sigW = (W: typeof A) => JSON.stringify([W.trees, W.crystals]) + Buffer.from(W.h.buffer).toString('base64')
  ok(sigW(parse(cityKeepOut(undefined, null))) === sigW(A), 's7: city off, the parse is not the plain one byte for byte')
  ok(cityKeepOut(() => true, fp)!(fp.x1 + 50, fp.z1 + 50), 's7: the city dropped the zones\' own keep-out')
  // every lot builds: busy as the page counts it (trees + trunks touching the lot)
  const busyOf = (W: typeof A) => (x: number, z: number, r: number) => W.trees.filter(q => Math.abs(q.x + ox - x) < r && Math.abs(q.z + oz - z) < r).length
    + W.shape.solids(x - r - ox, -1e3, z - r - oz, x + r - ox, 1e3, z + r - oz).filter(b => b.x0 + ox < x + r && b.x1 + ox > x - r && b.z0 + oz < z + r && b.z1 + oz > z - r && b.y1 - b.y0 < 300).length
  const before = buildCity('m360-s1', t, ground, { busy: busyOf(A) }), after = buildCity('m360-s1', t, ground, { busy: busyOf(B) })
  const lotsOf = (c: City) => c.cells.filter(k => k === 'lot' || k === 'yard').length, yardsOf = (c: City) => c.cells.filter(k => k === 'yard').length
  console.log(`  s7 on ${name}: ${nIn} trees+nodes in the footprint; lots ${lotsOf(after)}: built before ${before.buildings.length}, after ${after.buildings.length}`)
  ok(yardsOf(before) >= 10, `s7: the forest kept only ${yardsOf(before)} lots open before (the case is real)`)
  ok(yardsOf(after) === 0 && after.buildings.length === lotsOf(after), `s7: city on, ${yardsOf(after)} lots still stand open (${after.buildings.length}/${lotsOf(after)})`)
}

if (MUT) console.log(`(mutation ${MUT})`)
console.log(`city: ${pass} pass, ${fails.length} fail`)
for (const f of fails.slice(0, 30)) console.log('  FAIL', f)
process.exit(fails.length ? 1 : 0)
