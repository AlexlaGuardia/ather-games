// BETA M502 s1: the city on PAINTED lots (city.ts paintedLots / buildLotCity / lotCityFromUrl), by numbers.
// Run: npx tsx src/app/shimmer/open/ather/city-lots.test.ts
import { paintedLots, buildLotCity, releaseCity, onLot, lotCityFromUrl, buildingAt, fitLots, reservedHit, LOT_MIN_BLOCK, CITY_CELL, SIDEWALK } from './city'
import { GP_CELL, gpKey, pathOf, type GroundPaint } from './ground-paint'
import { bottomlessBox, chunkLod, cityTuneOf, shadedBox, CITY_RECV_R, CITY_SHADOW_R, CITY_NEAR_M } from './city-view'
import { SUN_SHADOW } from '../shared/sun-shadow'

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
// (s2: a building is its footprint + its wings, so the parts stand inside one of them)
ok(c.parts.every(p => p.kind === 'step' || (() => { const b = c.buildings[p.b]; return [b, ...(b.wings ?? [])].some(r => p.x0 >= r.x0 - 1e-6 && p.x1 <= r.x1 + 1e-6 && p.z0 >= r.z0 - 1e-6 && p.z1 <= r.z1 + 1e-6) })()), 'every part but the door steps stands inside its building footprint or one of its wings')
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

// ── M502 s2: FITTED TO THE PAINT (wings out to the painted edge less a sidewalk, doors' steps on the lot, reserved land kept) ──
{
  const rects = (b: typeof c.buildings[number]) => [b, ...(b.wings ?? [])]
  ok(c.buildings.some(b => b.wings?.length), `lots grow wings into the street cells (${c.buildings.filter(b => b.wings?.length).length} buildings)`)
  let onPaint = 0
  for (const b of c.buildings) for (const r of rects(b)) onPaint += rectPainted(r.x0, r.z0, r.x1, r.z1)
  ok(onPaint === 0, `0 painted cells under any footprint or wing (${onPaint})`)
  const steps = c.parts.filter(p => p.kind === 'step')
  ok(steps.length > 0 && steps.every(p => rectPainted(p.x0, p.z0, p.x1, p.z1) === 0), `0 door steps on a painted cell (${steps.length} steps)`)
  // land that falls off the lot to the street: long steps, still all on the lot (the door wall steps back by their run)
  const ditch = buildLotCity('m502', g, (x, z) => (onLot(g, x, z) ? 2 : 0.8)), ds = ditch.parts.filter(p => p.kind === 'step')
  const longest = Math.max(0, ...ditch.buildings.map(b => b.door?.steps ?? 0))
  ok(longest >= 3 && ds.every(p => rectPainted(p.x0, p.z0, p.x1, p.z1) === 0), `long door steps (up to ${longest}) stay off the paint (${ds.length} steps)`)
  // every door's steps end inside the land the lot took: no step reaches past the face it stepped back from (on the lot)
  ok(c.buildings.filter(b => b.enter).every(b => { const d = b.door!; return d.steps === 0 || steps.filter(p => p.b === b.id).every(p => !reservedHit(p.x0, p.z0, p.x1, p.z1, undefined, c.buildings.filter(q => q.id !== b.id).flatMap(rects))) }), 'a door\'s steps stand clear of every other building')
  // the strip: on this straight-street town every face onto a street (not a door) sits SIDEWALK off the paint (rows its middle)
  let faces = 0, worst = 0
  for (const b of c.buildings) for (const s of ['w', 'e', 'n', 's'] as const) {
    if (b.door?.side === s) continue
    const di = s === 'w' ? -1 : s === 'e' ? 1 : 0, dj = s === 'n' ? -1 : s === 's' ? 1 : 0, nb = c.cells[(b.i + di) + (b.j + dj) * c.nx]
    if (nb !== 'street') continue
    const rs = rects(b), mid = di ? (b.z0 + b.z1) / 2 : (b.x0 + b.x1) / 2
    const face = rs.filter(r => (di ? r.z0 <= mid && r.z1 >= mid : r.x0 <= mid && r.x1 >= mid)).reduce((f, r) => di < 0 ? Math.min(f, r.x0) : di > 0 ? Math.max(f, r.x1) : dj < 0 ? Math.min(f, r.z0) : Math.max(f, r.z1), di < 0 ? b.x0 : di > 0 ? b.x1 : dj < 0 ? b.z0 : b.z1)
    let d = 0; while (d < 12 && !(di ? isPainted(face + di * (d + 0.01), mid) : isPainted(mid, face + dj * (d + 0.01)))) d += 0.05
    if (d >= 12) continue
    faces++; worst = Math.max(worst, d)
  }
  ok(faces > 50 && worst <= SIDEWALK + 0.06, `every street face (not a door) stands SIDEWALK off the paint: ${faces} faces, widest strip ${worst.toFixed(2)} m (s1: up to 8 m)`)
  // reserved land: a circle / rect keeps every footprint and wing off it
  const res = buildLotCity('m502', g, flat, { clear: [{ x: -100, z: -100, r: 30 }], rects: [{ x0: 60, z0: -130, x1: 90, z1: -100 }] })
  ok(res.buildings.length > 0 && res.buildings.every(b => rects(b).every(r => !reservedHit(r.x0, r.z0, r.x1, r.z1, [{ x: -100, z: -100, r: 30 }], [{ x0: 60, z0: -130, x1: 90, z1: -100 }]))), 'reserved circles + rects: no footprint or wing on them')
  // M502 s3: busy street land (a trunk in a street cell: the Wilds grow trees there, only lots keep them out) is no wing's
  const trunks: { x0: number; z0: number; x1: number; z1: number }[] = []
  for (let s = -144; s <= 144; s += 48) for (let t = -140; t < 140; t += 6) { const x = s + 5.1, z = t + 1; trunks.push({ x0: x - 0.4, z0: z - 0.4, x1: x + 0.4, z1: z + 0.4 }, { x0: z - 0.4, z0: x - 0.4, x1: z + 0.4, z1: x + 0.4 }) }
  const hitT = (x0: number, z0: number, x1: number, z1: number) => trunks.some(q => q.x0 < x1 && q.x1 > x0 && q.z0 < z1 && q.z1 > z0)
  const plain = buildLotCity('m502', g, flat).buildings.reduce((n, b) => n + rects(b).filter(r => hitT(r.x0, r.z0, r.x1, r.z1)).length, 0)
  const bz = buildLotCity('m502', g, flat, { busyRect: hitT }), onTrunk = bz.buildings.reduce((n, b) => n + rects(b).filter(r => hitT(r.x0, r.z0, r.x1, r.z1)).length, 0)
  ok(plain > 20 && onTrunk === 0 && bz.buildings.some(b => b.wings?.length), `busy street cells: 0 footprints / wings on a trunk (${onTrunk}; without busyRect ${plain}), wings still grow (${bz.buildings.filter(b => b.wings?.length).length})`)
  // wings are solid to the walker and buildingAt finds them
  const wb = c.buildings.find(b => b.wings?.length && !b.enter)!, w0 = wb.wings![0], wx = (w0.x0 + w0.x1) / 2, wz = (w0.z0 + w0.z1) / 2
  ok(c.solids(wx - 0.1, wb.y + 1, wz - 0.1, wx + 0.1, wb.y + 1.2, wz + 0.1).length > 0 && buildingAt(c, wx, wz)?.id === wb.id, 'a wing is solid and buildingAt finds its building')
  // the fit alone: two lots facing over an unpainted run meet halfway (fair rounds)
  const fl = fitLots(g, g.cells, g.paint!, () => false)
  ok(fl.size === lotCells, 'fitLots fits every lot')
}

// ── M502 s3 perf: the chunked city's box has no bottom face (10 triangles, the top and four sides kept) ──
{
  const bx = bottomlessBox(), ix = bx.getIndex()!, pos = bx.getAttribute('position'), n = ix.count / 3
  let bottom = 0, top = 0
  for (let t = 0; t < n; t++) { const ys = [0, 1, 2].map(k => pos.getY(ix.getX(t * 3 + k))); if (ys.every(y => y === 0)) bottom++; if (ys.every(y => y === 1)) top++ }
  ok(n === 10 && bottom === 0 && top === 2, `bottomless box: ${n} triangles, ${bottom} on the bottom, ${top} on the top`)
}

// ── M502 s4 perf: a shell samples the sun shadow only where the shadow box can reach it; casts within CITY_SHADOW_R ──
{
  const t = cityTuneOf({ mat: 'lambert' }), I = Infinity
  ok(cityTuneOf().mat === 'basic' && cityTuneOf(null).mat === 'basic' && !chunkLod(0, I, cityTuneOf(), true).recv, "s5 (Alex 12-08): the shells default UNLIT ('basic'), no shadow taps; 'lambert' is the A/B")
  ok(CITY_RECV_R >= 2 * SUN_SHADOW.half && CITY_RECV_R <= CITY_NEAR_M, `receive radius ${CITY_RECV_R} m covers the shadow box (half ${SUN_SHADOW.half} m, keeper off-centre from the camera) and no further than the near ring`)
  const near = chunkLod(0, I, t, true), mid = chunkLod(CITY_RECV_R + 1, I, t, true), far = chunkLod(CITY_SHADOW_R + 1, I, t, true), gone = chunkLod(500, 400, t, true)
  ok(near.recv && near.cast && near.near && near.show, 'a chunk at the camera: shown, near, casts, receives')
  ok(!mid.recv && mid.cast && mid.show, `a chunk just past ${CITY_RECV_R} m: shown + casts, no shadow taps`)
  ok(!far.cast && !far.recv && far.show, `past ${CITY_SHADOW_R} m: shown, neither casts nor receives`)
  ok(!gone.show && !gone.cast && !gone.recv, 'past the cull: nothing')
  ok(!chunkLod(0, I, cityTuneOf({ mat: 'basic' }), true).recv && chunkLod(50, I, cityTuneOf({ mat: 'lambert', recvR: I }), true).recv, "tune: 'basic' never receives, recvR Infinity = s3 (every shell receives)")
  const sb = shadedBox(), col = sb.getAttribute('color'), nrm = sb.getAttribute('normal')
  let topLit = true, sideDim = true
  for (let i = 0; i < col.count; i++) { if (nrm.getY(i) > 0.5) topLit &&= col.getX(i) === 1; else sideDim &&= col.getX(i) < 1 && col.getX(i) > 0.6 }
  ok(!!col && col.count === sb.getAttribute('position').count && topLit && sideDim, 'shaded box: top 1, sides 0.6..1')
}

// ── the flag ──
ok(lotCityFromUrl('') && lotCityFromUrl('?spine=0&hour=11'), 'M502 s6: default url stands the painted city (on for everyone)')
ok(!lotCityFromUrl('?city=0') && !lotCityFromUrl('?hour=11&city=0'), '?city=0 hides the painted city')
ok(lotCityFromUrl('?city=1') && lotCityFromUrl('?hour=11&city=1'), '?city=1: the painted city')
ok(!lotCityFromUrl('?tower=1&city=1'), '?tower=1 keeps its own maze city')

// BETA M446 s45: a City the page's memo moved on from is emptied (an old render's closures keep the object itself)
{ const r = buildLotCity('m502', g, flat), keep = buildLotCity('m502', g, flat), n = keep.parts.length
  ok(r.parts.length > 0 && r.buildings.length > 0 && r.solids(-1e4, -1e3, -1e4, 1e4, 1e3, 1e4).length > 0, 'releaseCity: the city stands before')
  releaseCity(r)
  ok(r.parts.length === 0 && r.buildings.length === 0 && r.cells.length === 0 && r.at === undefined, 'releaseCity: parts, buildings, cells, at given back')
  ok(r.solids(-1e4, -1e3, -1e4, 1e4, 1e3, 1e4).length === 0, 'releaseCity: its solids index answers nothing (its closure held every part)')
  ok(keep.parts.length === n && keep.solids(-1e4, -1e3, -1e4, 1e4, 1e3, 1e4).length > 0, 'releaseCity: another build of the same seed is untouched') }

for (const f of fails) console.log('  FAIL', f)
console.log(`city-lots: ${pass} pass, ${fails.length} fail`)
process.exit(fails.length ? 1 : 0)
