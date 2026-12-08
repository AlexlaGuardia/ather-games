// BETA M502 s1: the city on PAINTED lots (city.ts paintedLots / buildLotCity / lotCityFromUrl), by numbers.
// Run: npx tsx src/app/shimmer/open/ather/city-lots.test.ts
import { paintedLots, buildLotCity, onLot, lotCityFromUrl, buildingAt, LOT_MIN_BLOCK, CITY_CELL } from './city'
import { GP_CELL, gpKey, pathOf, type GroundPaint } from './ground-paint'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// a painted town: ring (0,0) r 220; streets 4 m wide (2 paint cells) every 48 m on both axes from -144 to 144, painted only
// inside |x|,|z| <= 146, so the blocks between them are closed and the land beyond the outer streets is open (no block)
const PATH = 16, gp: GroundPaint = {}
const paint = (x: number, z: number) => { gp[gpKey(Math.floor(x / GP_CELL), Math.floor(z / GP_CELL))] = PATH }
for (let s = -144; s <= 144; s += 48) for (let t = -146; t < 146; t += GP_CELL) for (let w = 0; w < 4; w += GP_CELL) { paint(s + w, t); paint(t, s + w) }
// a small unpainted hole in a painted plaza (a gap in the stroke): (0..48, 0..48) block painted whole but for one 2 m cell
for (let x = 4; x < 48; x += GP_CELL) for (let z = 4; z < 48; z += GP_CELL) if (!(x === 20 && z === 20)) paint(x, z)
// a terrain-only cell (no path) in a block: does not count as a street
gp[gpKey(Math.floor(-30 / GP_CELL), Math.floor(-30 / GP_CELL))] = 3
const RING = { x: 0, z: 0, r: 220 }
const g = paintedLots(gp, RING)
const isPainted = (x: number, z: number) => !!pathOf(gp[gpKey(Math.floor(x / GP_CELL), Math.floor(z / GP_CELL))])
/** every 2 m paint cell a rect touches (inclusive of its edges, minus a hair) */
const rectPainted = (x0: number, z0: number, x1: number, z1: number) => {
  let n = 0
  for (let i = Math.floor((x0 + 1e-6) / GP_CELL); i <= Math.floor((x1 - 1e-6) / GP_CELL); i++) for (let j = Math.floor((z0 + 1e-6) / GP_CELL); j <= Math.floor((z1 - 1e-6) / GP_CELL); j++) if (pathOf(gp[gpKey(i, j)])) n++
  return n
}

// ── the grid ──
ok(g.x0 % CITY_CELL === 0 && g.z0 % CITY_CELL === 0, `grid aligned on the paint grid (${g.x0}, ${g.z0})`)
// 6 x 6 blocks between the 7 streets, minus the painted plaza (0..48, 0..48) = 35 blocks
ok(g.blocks === 35, `35 closed blocks between the painted streets (got ${g.blocks})`)
let lotCells = 0, lotPainted = 0
g.cells.forEach((c, k) => { if (c !== 'lot') return; lotCells++; const x = g.x0 + (k % g.nx) * CITY_CELL, z = g.z0 + Math.floor(k / g.nx) * CITY_CELL; lotPainted += rectPainted(x, z, x + CITY_CELL, z + CITY_CELL) })
ok(lotCells > 0 && lotPainted === 0, `no lot cell holds a painted path cell (${lotCells} lots, ${lotPainted} painted)`)
ok(g.cells.some(c => c === 'street') && g.cells.filter(c => c === 'street').length < g.cells.length / 2, 'the painted cells are streets')
ok(!onLot(g, 170, 0) && !onLot(g, 0, -175), 'the open land beyond the outer streets is no lot (not closed in by paint)')
ok(!onLot(g, 21, 21), 'the 2 m hole in the painted plaza is no lot (a gap in a stroke)')
ok(onLot(g, -120, -120) && onLot(g, 70, 70), 'a block cell between streets is a lot')
ok(onLot(g, -26, -26), 'a terrain-only painted cell (no path) does not make a street')
ok(!onLot(g, 300, 0) && !onLot(g, -1e4, 0), 'off the grid = no lot')
// a ring that cuts the blocks: a block the ring cuts is not closed (it reaches the ring's edge)
{ const s = paintedLots(gp, { x: 0, z: 0, r: 120 }); ok(s.blocks > 0 && s.blocks < 35 && !s.cells.some((c, k) => c === 'lot' && Math.hypot(s.x0 + (k % s.nx + 0.5) * CITY_CELL, s.z0 + (Math.floor(k / s.nx) + 0.5) * CITY_CELL) > 120), `a smaller ring keeps only the blocks wholly inside it (${s.blocks})`) }
// the minimum block: with a huge minimum nothing is a lot
ok(paintedLots(gp, RING, 1e6).blocks === 0, 'a block under the minimum is no lot')
ok(LOT_MIN_BLOCK >= 2, 'a one-cell hole is never a block')

// ── the city ──
const flat = () => 2
const c = buildLotCity('m502', g, flat)
ok(c.buildings.length === lotCells, `one building per lot on open flat land (${c.buildings.length} / ${lotCells})`)
let bad = 0
for (const b of c.buildings) bad += rectPainted(b.x0, b.z0, b.x1, b.z1)
ok(bad === 0, `0 painted path cells under any building footprint (${bad})`)
ok(c.parts.every(p => p.kind === 'step' || (() => { const b = c.buildings[p.b]; return p.x0 >= b.x0 - 1e-6 && p.x1 <= b.x1 + 1e-6 && p.z0 >= b.z0 - 1e-6 && p.z1 <= b.z1 + 1e-6 })()), 'every part but the door steps stands inside its building footprint')
ok(c.buildings.some(b => b.enter) && c.buildings.filter(b => b.enter).every(b => c.cells[b.door!.street] === 'street'), 'enterable buildings open onto a painted street')
ok(JSON.stringify(buildLotCity('m502', g, flat).parts) === JSON.stringify(c.parts), 'deterministic per seed')
ok(c.chunk! > 0 && c.gates.length === 0 && c.route.length === 0 && c.visit === null, 'chunked draw, no maze gates / route')
// the walker + fights see it
{ const b = c.buildings[0], mx = (b.x0 + b.x1) / 2, mz = (b.z0 + b.z1) / 2
  ok(buildingAt(c, mx, mz)?.id === b.id, 'buildingAt finds a lot building (the cell index)')
  ok(c.solids(mx - 0.1, b.y + 1, mz - 0.1, mx + 0.1, b.y + 1.2, mz + 0.1).length > 0 || b.enter, 'a filler is solid to the walker')
  ok(buildingAt(c, -120, -144 + 2) === null && isPainted(-120, -142), 'a painted street point is in no building') }
// busy land / clear circles / unloaded ground keep a lot open
{ const busy = buildLotCity('m502', g, flat, { busy: (x, z) => (x < 0 && z < 0 ? 1 : 0) })
  ok(busy.buildings.length > 0 && busy.buildings.every(b => !((b.x0 + b.x1) / 2 < 0 && (b.z0 + b.z1) / 2 < 0)), 'busy land is a yard, not a building')
  const clr = buildLotCity('m502', g, flat, { clear: [{ x: 70, z: 70, r: 20 }] })
  ok(!clr.buildings.some(b => Math.hypot((b.x0 + b.x1) / 2 - 70, (b.z0 + b.z1) / 2 - 70) < 16), 'a clear circle keeps its lots open')
  const half = buildLotCity('m502', g, (x) => (x < 0 ? -Infinity : 2))
  ok(half.buildings.length > 0 && half.buildings.every(b => b.x0 >= 0), 'land not loaded (-Infinity) stands no building') }

// ── the flag ──
ok(!lotCityFromUrl('') && !lotCityFromUrl('?spine=0&hour=11') && !lotCityFromUrl('?city=0'), 'default url: no painted city')
ok(lotCityFromUrl('?city=1') && lotCityFromUrl('?hour=11&city=1'), '?city=1: the painted city')
ok(!lotCityFromUrl('?tower=1&city=1'), '?tower=1 keeps its own maze city')

for (const f of fails) console.log('  FAIL', f)
console.log(`city-lots: ${pass} pass, ${fails.length} fail`)
process.exit(fails.length ? 1 : 0)
