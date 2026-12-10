// BETA M360 s14 (Alex 12-10): his painted Brightstead = the plan. ROUND spots = normal buildings, BIG SQUARE marks = towers, and
// nothing but a tower on a square. Reads the REAL published v2 paint (world/ather2-edits.json), so a repaint re-measures it.
// Run: npx tsx src/app/shimmer/open/ather/city-marks.test.ts   (CM_MUT=<name> breaks one rule: the run must go red)
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { cleanGroundPaint } from './ground-paint'
import { paintMarks, markGrid, markTowerSites, gateOffSquares, rectOnSquare, rectInSquare, markAt, SQUARE_MIN_R, type PaintMarks } from './city-marks'
import { buildLotCity, siteRect, type City } from './city'
import { buildTower, TOWER_SEED } from './tower'
import { BRIGHTSTEAD_CITY } from './districts'
import { BRIGHTSTEAD_GATE_AT, BRIGHTSTEAD_AT } from './settlement-gates'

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

// 3. the buildings: on the rounds, every round gets some, NOTHING on a square (the rule Alex restated 12-10)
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
console.log(`buildings: ${city.buildings.length} (${city.buildings.filter(b => b.door).length} enterable); on a square ${onSq}; off the rounds ${offRound}; rounds built ${per.size}/${rd.length}`)
ok(onSq === 0, `${onSq} buildings on a square mark`)
ok(offRound === 0, `${offRound} buildings off the round spots`)
ok(per.size === rd.length, `rounds with no building: ${rd.length - per.size}`)
ok(city.parts.every(p => !rectOnSquare(pm, p.x0, p.z0, p.x1, p.z1)), 'a city part on a square')
ok(city.buildings.some(b => b.door), 'no enterable building (no door on a street)')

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
