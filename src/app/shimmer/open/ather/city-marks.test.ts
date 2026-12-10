// BETA M360 s14 (Alex 12-10): his painted Brightstead = the plan. ROUND spots = normal buildings, BIG SQUARE marks = towers, and
// nothing but a tower on a square. Reads the REAL published v2 paint (world/ather2-edits.json), so a repaint re-measures it.
// Run: npx tsx src/app/shimmer/open/ather/city-marks.test.ts   (CM_MUT=<name> breaks one rule: the run must go red)
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { cleanGroundPaint } from './ground-paint'
import { paintMarks, markGrid, markTowerSites, gateOffSquares, rectOnSquare, rectInSquare, markAt, fillSquares, plazaRect, clearsOffPlazas, SQUARE_MIN_R, SQUARE_PLAZA, type PaintMarks } from './city-marks'
import { CITY_CELL } from './city'
import { buildLotCity, siteRect, type City } from './city'
import { buildTower, TOWER_SEED } from './tower'
import { BRIGHTSTEAD_CITY } from './districts'
import { BRIGHTSTEAD_GATE_AT, BRIGHTSTEAD_AT, BRIGHTSTEAD_TOWER_AT, CHAMP_TOWER_SIZE } from './settlement-gates'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const MUT = process.env.CM_MUT ?? ''

const gp = cleanGroundPaint(JSON.parse(readFileSync(join(__dirname, '../../world/ather2-edits.json'), 'utf8')))
const pm: PaintMarks = paintMarks(gp, BRIGHTSTEAD_CITY.ring)
if (MUT === 'allround') for (const m of pm.marks) m.kind = 'round'
const sq = pm.marks.filter(m => m.kind === 'square'), rd = pm.marks.filter(m => m.kind === 'round')
console.log(`marks: ${sq.length} squares (inscribed ${sq.map(m => m.r.toFixed(0)).join('/')} m), ${rd.length} rounds (inscribed ${Math.min(...rd.map(m => m.r)).toFixed(0)}-${Math.max(...rd.map(m => m.r)).toFixed(0)} m)`)

// 1. the paint tells them apart cleanly: 7 big squares (counted by eye on the 12-10 paint), the rounds well under the bar, the squares well over
ok(sq.length === 7, `squares ${sq.length} != 7`)
ok(rd.length >= 55, `rounds ${rd.length} < 55`)
ok(rd.every(m => m.r <= SQUARE_MIN_R - 6), `a round's inscribed radius within 6 m of the square bar: ${Math.max(...rd.map(m => m.r)).toFixed(1)}`)
ok(sq.every(m => m.r >= SQUARE_MIN_R + 6), `a square's inscribed radius within 6 m of the bar: ${Math.min(...sq.map(m => m.r)).toFixed(1)}`)
ok(sq.every(m => m.d > Math.max(...rd.map(r => r.d))), 'a square no bigger than the biggest round')
// the act 5 tower's square (settlement-gates BRIGHTSTEAD_TOWER_AT) and the plaza are squares
ok(markAt(pm, -512, -445)?.kind === 'square', 'the act 5 tower square is not a square mark')
ok(markAt(pm, BRIGHTSTEAD_AT.x, BRIGHTSTEAD_AT.z)?.kind === 'square', 'the plaza is not a square mark')

// 2. a tower on every square, its whole footprint on that square
const OPT = { shape: true, facade: true }
const size = (s: string) => { const t = buildTower(s, { x: 0, z: 0 }, () => 0, OPT); return { w: t.w, d: t.d } }
const sites = markTowerSites(pm, { x: -300, z: 300 }, k => k ? `${TOWER_SEED}-sq${k + 1}` : TOWER_SEED, size)
if (MUT === 'offsquare' && sites.length) sites[2] = { ...sites[2], x: sites[2].x + 60 }
ok(sites.length === sq.length, `towers ${sites.length} != squares ${sq.length}`)
ok(new Set(sites.map(s => s.mark)).size === sites.length, 'two towers on one square')
for (const s of sites) { const r = siteRect(s), m = pm.marks[s.mark - 1]; ok(rectInSquare(pm, m, r.x0, r.z0, r.x1, r.z1), `tower ${s.seed} not wholly on square ${m.id} (${m.x.toFixed(0)},${m.z.toFixed(0)})`) }
ok(sites[0]?.seed === TOWER_SEED, 'the first tower is not ?tower=1\'s own seed')

// 3. s14 (flag &sqfill=0): the buildings on the rounds, every round gets some, NOTHING on a square
const g = markGrid(pm)
if (MUT === 'squarelots') for (let k = 0; k < g.cells.length; k++) if (g.cells[k] === 'tower') g.cells[k] = 'lot'
const city: City = buildLotCity('brightstead', g, () => 1)
let onSq = 0, offRound = 0
const per = new Map<number, number>()
for (const b of city.buildings) {
  if ([b, ...(b.wings ?? [])].some(r => rectOnSquare(pm, r.x0, r.z0, r.x1, r.z1))) onSq++
  const m = markAt(pm, (b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2)
  if (!m || m.kind !== 'round') offRound++; else per.set(m.id, (per.get(m.id) ?? 0) + 1)
}
console.log(`s14 buildings: ${city.buildings.length} (${city.buildings.filter(b => b.door).length} enterable); on a square ${onSq}; off the rounds ${offRound}; rounds built ${per.size}/${rd.length}`)
ok(onSq === 0, `${onSq} buildings on a square mark (sqfill=0)`)
ok(offRound === 0, `${offRound} buildings off the round spots (sqfill=0)`)
ok(per.size === rd.length, `rounds with no building: ${rd.length - per.size}`)
ok(city.parts.every(p => !rectOnSquare(pm, p.x0, p.z0, p.x1, p.z1)), 'a city part on a square (sqfill=0)')
ok(city.buildings.some(b => b.door), 'no enterable building (no door on a street)')

// 3b. s15 (Alex 12-10 "FILL THE SQUARE", the default): the ring round each tower is city: buildings on every square, close to the
// tower on all four sides, a plaza (footprint + SQUARE_PLAZA) at its foot with nothing on it, a street from that plaza out to the
// square's edge; the rounds as before; nothing off a mark.
const gf = MUT === 'nofill' ? markGrid(pm) : fillSquares(pm, markGrid(pm), sites)
const meets = (a: { x0: number; z0: number; x1: number; z1: number }, b: { x0: number; z0: number; x1: number; z1: number }) => a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0
if (MUT === 'plazalots') for (const s of sites) { const q = plazaRect(s); for (let k = 0; k < gf.cells.length; k++) { const i = k % gf.nx, j = Math.floor(k / gf.nx), r = { x0: gf.x0 + i * 8, z0: gf.z0 + j * 8, x1: gf.x0 + i * 8 + 8, z1: gf.z0 + j * 8 + 8 }; if (gf.cells[k] === 'street' && meets(q, r) && rectInSquare(pm, pm.marks[s.mark - 1], r.x0, r.z0, r.x1, r.z1)) gf.cells[k] = 'lot' } }
if (MUT === 'nostreets') for (let k = 0; k < gf.cells.length; k++) { const i = k % gf.nx, j = Math.floor(k / gf.nx), x = gf.x0 + i * 8, z = gf.z0 + j * 8; const m = markAt(pm, x + 4, z + 4); if (gf.cells[k] === 'street' && m?.kind === 'square' && !sites.some(s => meets(plazaRect(s), { x0: x, z0: z, x1: x + 8, z1: z + 8 })) && rectInSquare(pm, m, x, z, x + 8, z + 8)) gf.cells[k] = 'lot' }
const cf: City = buildLotCity('brightstead', gf, () => 1)
const bySq = new Map<number, number>(); let offMark = 0, onPlaza = 0, onTower = 0
for (const b of cf.buildings) {
  const rs = [b, ...(b.wings ?? [])]
  if (sites.some(s => rs.some(r => meets(plazaRect(s), r)))) onPlaza++
  const m = markAt(pm, (b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2)
  if (!m) offMark++; else if (m.kind === 'square') bySq.set(m.id, (bySq.get(m.id) ?? 0) + 1)
}
for (const p of cf.parts) if (sites.some(s => meets(siteRect(s), p))) onTower++
const sqCounts = sites.map(s => bySq.get(s.mark) ?? 0)
console.log(`s15 buildings: ${cf.buildings.length} (+${cf.buildings.length - city.buildings.length}, ${cf.buildings.filter(b => b.door).length} enterable); per square ${sqCounts.join('/')}; on a plaza ${onPlaza}; off a mark ${offMark}`)
ok(sqCounts.every(n => n >= 40), `a square with < 40 buildings: ${sqCounts.join('/')}`)
ok(onPlaza === 0, `${onPlaza} buildings on a tower's plaza`)
ok(onTower === 0, `${onTower} city parts on a tower's footprint`)
ok(offMark === 0, `${offMark} buildings off every mark`)
// the bare ring is gone: on each of the tower's four sides a building stands within SQUARE_PLAZA + 2 cells of its face
for (const s of sites) {
  const r = siteRect(s), reach = SQUARE_PLAZA + 2 * CITY_CELL, gaps: string[] = []
  const side = (q: { x0: number; z0: number; x1: number; z1: number }, n: string) => { if (!cf.buildings.some(b => meets(q, b))) gaps.push(n) }
  side({ x0: r.x0, x1: r.x1, z0: r.z0 - reach, z1: r.z0 }, 'n'); side({ x0: r.x0, x1: r.x1, z0: r.z1, z1: r.z1 + reach }, 's')
  side({ x0: r.x0 - reach, x1: r.x0, z0: r.z0, z1: r.z1 }, 'w'); side({ x0: r.x1, x1: r.x1 + reach, z0: r.z0, z1: r.z1 }, 'e')
  ok(gaps.length === 0, `tower ${s.seed}: no building within ${reach} m of its ${gaps.join('/')} face (the bare ring)`)
  // street access: the plaza's street cells reach a street cell off the square (the painted streets) through street cells
  const q = plazaRect(s), seen = new Uint8Array(gf.cells.length), todo: number[] = []
  for (let k = 0; k < gf.cells.length; k++) { const i = k % gf.nx, j = Math.floor(k / gf.nx), cr = { x0: gf.x0 + i * 8, z0: gf.z0 + j * 8, x1: gf.x0 + i * 8 + 8, z1: gf.z0 + j * 8 + 8 }; if (cf.cells[k] === 'street' && meets(q, cr)) { seen[k] = 1; todo.push(k) } }
  let out = false
  for (let h = 0; h < todo.length && !out; h++) {
    const k = todo[h], i = k % gf.nx, j = Math.floor(k / gf.nx)
    if (!rectOnSquare(pm, gf.x0 + i * 8, gf.z0 + j * 8, gf.x0 + i * 8 + 8, gf.z0 + j * 8 + 8)) out = true
    for (const [m, okk] of [[k - 1, i > 0], [k + 1, i < gf.nx - 1], [k - gf.nx, j > 0], [k + gf.nx, j < gf.nz - 1]] as [number, boolean][]) if (okk && !seen[m] && cf.cells[m] === 'street') { seen[m] = 1; todo.push(m) }
  }
  ok(todo.length > 0, `tower ${s.seed}: no plaza street cells`)
  ok(out, `tower ${s.seed}: its plaza has no street out off the square`)
}
// the ring is a walkable city, not one solid block: every lot on a square has a street cell within 2 cells (3 x 3 blocks)
let deep = 0
for (let k = 0; k < gf.cells.length; k++) {
  if (gf.cells[k] !== 'lot') continue
  const i = k % gf.nx, j = Math.floor(k / gf.nx); if (markAt(pm, gf.x0 + i * 8 + 4, gf.z0 + j * 8 + 4)?.kind !== 'square') continue
  let near = false
  for (let b = -2; b <= 2 && !near; b++) for (let a = -2; a <= 2 && !near; a++) { const ii = i + a, jj = j + b; if (ii >= 0 && jj >= 0 && ii < gf.nx && jj < gf.nz && gf.cells[ii + jj * gf.nx] === 'street') near = true }
  if (!near) deep++
}
ok(deep === 0, `${deep} square lots with no street within 2 cells (blocks too big)`)
ok(cf.buildings.filter(b => b.door && markAt(pm, (b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2)?.kind === 'square').length >= 7, 'fewer than 7 enterable buildings on the squares')

// 3c. s15b: the page's lot city also takes CLEAR circles. The act 5 tower's (r = CHAMP_TOWER_SIZE round BRIGHTSTEAD_TOWER_AT)
// sits on square sq5 and yarded that tower's north face on prod (ring gaps '- - - - n - -'). clearsOffPlazas drops it (its
// footprint + 8 m lies in the plaza); the run with it kept (CM_MUT=act5clear) must go red on that face.
const act5 = { x: BRIGHTSTEAD_TOWER_AT.x, z: BRIGHTSTEAD_TOWER_AT.z, r: CHAMP_TOWER_SIZE }, H5 = CHAMP_TOWER_SIZE / 2 + 8
const other = { x: -2000, z: -2000, r: 30 }
const keep5 = (c: { x: number; z: number; r: number }) => c === act5 ? { x0: c.x - H5, z0: c.z - H5, x1: c.x + H5, z1: c.z + H5 } : null
const clr = MUT === 'act5clear' ? [act5, other] : clearsOffPlazas([act5, other], sites, keep5)
ok(clr.length === 1 && clr[0] === other, `clearsOffPlazas kept ${clr.length} circles (want only the off-square one)`)
ok(clearsOffPlazas([act5], [], keep5).length === 1, 'clearsOffPlazas dropped the act 5 circle with no filled square (sqfill=0)')
ok(sites.some(s => { const r = siteRect(s); return r.x0 < act5.x && r.x1 > act5.x && r.z0 < act5.z && r.z1 > act5.z }), 'the act 5 tower spot is under no mark tower (premise)')
const cc: City = buildLotCity('brightstead', gf, () => 1, { clear: clr })
for (const s of sites) {
  const r = siteRect(s), reach = SQUARE_PLAZA + 2 * CITY_CELL, gaps: string[] = []
  const side = (q: { x0: number; z0: number; x1: number; z1: number }, n: string) => { if (!cc.buildings.some(b => meets(q, b))) gaps.push(n) }
  side({ x0: r.x0, x1: r.x1, z0: r.z0 - reach, z1: r.z0 }, 'n'); side({ x0: r.x0, x1: r.x1, z0: r.z1, z1: r.z1 + reach }, 's')
  side({ x0: r.x0 - reach, x1: r.x0, z0: r.z0, z1: r.z1 }, 'w'); side({ x0: r.x1, x1: r.x1 + reach, z0: r.z0, z1: r.z1 }, 'e')
  ok(gaps.length === 0, `with the page's clears: tower ${s.seed} bare on its ${gaps.join('/')} face`)
}

// 4. the gate: Brightstead's stands on the plaza square; it moves off every square, onto a painted street nearby
const g0 = { x: BRIGHTSTEAD_GATE_AT.x, z: BRIGHTSTEAD_GATE_AT.z, ox: 0, oz: 1 }
ok(rectOnSquare(pm, g0.x - 1, g0.z - 1, g0.x + 1, g0.z + 1), 'the old gate spot is not on a square (premise)')
const g1 = MUT === 'gatestays' ? g0 : gateOffSquares(pm, g0)
console.log(`gate: (${g0.x},${g0.z}) -> (${g1.x.toFixed(0)},${g1.z.toFixed(0)}), ${Math.hypot(g1.x - g0.x, g1.z - g0.z).toFixed(0)} m`)
ok(!rectOnSquare(pm, g1.x - 8, g1.z - 8, g1.x + 8, g1.z + 8), 'the gate (8 m round it) still on a square')
ok(!markAt(pm, g1.x, g1.z), 'the gate on a mark')
ok(Math.hypot(g1.x - g0.x, g1.z - g0.z) < 150, 'the gate moved more than 150 m')
ok(Math.abs(Math.hypot(g1.ox, g1.oz) - 1) < 1e-9, 'the gate\'s way out is not a unit vector')
const off = { x: -2000, z: -2000, ox: 1, oz: 0 }
ok(gateOffSquares(pm, off) === off, 'a gate off every square moved')

if (fails.length) { console.log(`city-marks.test: ${pass} pass, ${fails.length} FAIL`); for (const f of fails.slice(0, 20)) console.log('  FAIL ' + f); process.exit(1) }
console.log(`city-marks.test: ${pass} pass, 0 fail`)
