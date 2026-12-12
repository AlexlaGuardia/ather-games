// BETA M493 s12: the airlock clock. Run: npx tsx src/app/shimmer/open/ather/crucible-airlock.test.ts
import { airlockTune, airlockAt, shutGates, setGates, stairOpen, clockLine, sealIn, SEALS, hatchTrim, HATCH_PLATE, TRIM_COL } from './crucible-airlock'
import { buildCrucible, walkGrid, climbRoute, CRUCIBLE_SEED, AIRLOCK_DEPTH, type WalkGrid } from './crucible-map'
import { seatMatch, stepSquads } from './crucible-squads'
import { newArena, pressureStep, takeKeeperPressure, BODY_HP } from './crucible-pvp'
import { crucibleWhere } from './crucible-zone'
import { DEFAULT_TUNE, TUNING } from '../../play3d/crucible-phases'
import { CLIMB_MAX_RISE } from '../shared/locomotion'

import { readFileSync } from 'node:fs'
const mmssT = (t: number) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// ── the tune: canon 5 min a floor by default, &clock=0 off, &floorSec= a test match (warning tail keeps its share) ──
{ const t = airlockTune('?crucible=1&squads=4'); ok(t.on && t.floorSec === 300 && t.warnSec === 45 && t.glyphSec === TUNING.glyphSec, `default tune ${JSON.stringify(t)}`) }
ok(!airlockTune('?crucible=1&squads=4&clock=0').on, '&clock=0 leaves the clock on')
{ const t = airlockTune('?floorSec=60'); ok(t.floorSec === 60 && t.warnSec === 9, `&floorSec=60 tune ${JSON.stringify(t)}`) }
ok(airlockTune('?floorSec=5').floorSec === 300 && airlockTune('?floorSec=9999').floorSec === 300 && airlockTune('?floorSec=abc').floorSec === 300, 'a silly floorSec is taken')

// ── the clock over the floors (canon tune): glyph -> City open -> sealing -> SEALED (+ pressure ramps), Dawn after it ──
const T = DEFAULT_TUNE, G = T.glyphSec, F = T.floorSec, W = T.warnSec
{ const s = airlockAt(5); ok(s.glyph && Math.abs(s.glyphIn - (G - 5)) < 1e-9 && !s.floors.some(f => f.shut), 'glyph hold: nothing shut, glyph counting') }
{ const s = airlockAt(G + 10); ok(s.floors[0].phase === 'open' && !s.floors[0].shut && s.floors[0].dps === 0, 'City open after the glyph') }
{ const s = airlockAt(G + F - W + 1); ok(s.floors[0].phase === 'sealing' && !s.floors[0].shut, 'City in its warning tail is not yet shut') }
{ const s = airlockAt(G + F + 0.01); ok(s.floors[0].shut && s.floors[0].dps > 0 && s.floors[0].dps < TUNING.pressureDps, 'City sealed: shut, pressure starting (ramped)') }
{ const s = airlockAt(G + F + 60); ok(s.floors[0].dps === TUNING.pressureDps && s.floors[1].phase === 'open' && !s.floors[1].shut, 'City full pressure, Dawn open') }
{ const s = airlockAt(G + 2 * F + 1); ok(s.floors[1].shut && s.floors[1].dps > 0, 'Dawn seals after its own window') }
// the Throne never seals, never drains (Alex 12-08 Q5: the Guards finish it), the Vault has no clock
{ const s = airlockAt(G + 3 * F + 120); ok(!s.floors[2].shut && s.floors[2].dps === 0 && s.floors[2].phase === 'sealed', `Throne past its time: not shut, no pressure ${JSON.stringify(s.floors[2])}`)
  ok(s.floors[3].phase === 'none' && !s.floors[3].shut && s.floors[3].dps === 0, 'the Vault has a clock') }
ok(SEALS[0] && SEALS[1] && !SEALS[2] && !SEALS[3], 'SEALS = City + Dawn only')
// a test tune moves the seal
{ const t = airlockTune('?floorSec=60'); ok(!airlockAt(G + 59, t).floors[0].shut && airlockAt(G + 60.1, t).floors[0].shut, 'floorSec=60 seals the City at glyph + 60') }

// ── the clock words: count to the SEAL in every phase ──
ok(clockLine(airlockAt(5), 0) === 'glyph fades in 0:15', `glyph line "${clockLine(airlockAt(5), 0)}"`)
ok(clockLine(airlockAt(G), 0) === 'airlocks close in 5:00', `City at release "${clockLine(airlockAt(G), 0)}"`)
ok(clockLine(airlockAt(G + F - W + 5), 0) === 'airlocks closing — 0:40', `City sealing "${clockLine(airlockAt(G + F - W + 5), 0)}"`)
ok(clockLine(airlockAt(G + F + 2), 0) === 'shut — pressure dropping', 'City sealed line')
ok(clockLine(airlockAt(G + 100), 1) === 'airlocks close in 8:20', `Dawn early (pending) counts to ITS seal "${clockLine(airlockAt(G + 100), 1)}"`)
ok(clockLine(airlockAt(G + 100), 2) === 'guards turn in 13:20' && clockLine(airlockAt(G + 3 * F + 5), 2) === 'the guards turn', 'Throne: its time, no airlock words')
for (const e of [G + 1, G + 77, G + F - W + 3, G + F + 30, G + 2 * F - 10]) for (const l of [0, 1, 2]) {
  const s = airlockAt(e), want = Math.max(0, G + (l + 1) * F - e)
  ok(Math.abs(sealIn(s, l) - want) < 1e-6, `sealIn floor ${l} at ${e}: ${sealIn(s, l)} != ${want}`)
}
// s12b: the four CRU_CLOCK_UI MAIN strings are lark 12-10e SIGNED (athernyx 5af3b01), word for word from the canon file
{ const batch = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-10e.md', 'utf8')
  ok(/SIGNED by Alex 2026-12-10: ALL MAIN/.test(batch), 'batch 12-10e not signed ALL MAIN')
  const main = (row: number) => { const m = batch.match(new RegExp('^\\| ' + row + ' \\|(?:[^|]*\\|){3} `([^`]+)` \\|', 'm')); return m ? m[1] : '?' }
  const fill = (t: string, v: string) => t.replace('m:ss', v)
  ok(clockLine(airlockAt(5), 0) === fill(main(1), '0:15'), `row 1 not canon "${main(1)}"`)
  ok(clockLine(airlockAt(G), 0) === fill(main(2), '5:00'), `row 2 not canon "${main(2)}"`)
  ok(clockLine(airlockAt(G + F - W + 5), 0) === fill(main(3), '0:40'), `row 3 not canon "${main(3)}"`)
  ok(clockLine(airlockAt(G + F + 2), 0) === main(4), `row 4 not canon "${main(4)}"`)
  ok(clockLine(airlockAt(G + 2 * F - W + 1), 1) === fill(main(3), mmssT(W - 1)) && clockLine(airlockAt(G + 2 * F + 3), 1) === main(4), 'Dawn uses the same signed words') }
// s13c: the Throne's two clock words are lark 12-12b SIGNED (Magii 2fb708c), rows 3 + 4, word for word from the canon file
{ const batch = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-12b.md', 'utf8')
  ok(/SIGNED by Alex 2026-12-12 in the Magii seat: ALL MAIN/.test(batch), 'batch 12-12b not signed ALL MAIN')
  const main = (row: number) => { const m = batch.match(new RegExp('^\\| ' + row + ' \\|(?:[^|]*\\|){3} `([^`]+)`[^|]*\\|', 'm')); return m ? m[1] : '?' }
  ok(main(3) === 'guards turn in m:ss' && main(4) === 'the guards turn', `12-12b rows 3/4 read "${main(3)}" / "${main(4)}"`)
  ok(clockLine(airlockAt(G + 100), 2) === main(3).replace('m:ss', '13:20'), `Throne counting not canon "${main(3)}"`)
  ok(clockLine(airlockAt(G + 3 * F + 5), 2) === main(4), `Throne spent not canon "${main(4)}"`) }
// the status line carries it; no clock = the s9 line exactly
{ const fl = [{ level: 0, y: 0, x0: -10, x1: 10, z0: -10, z1: 10 }]
  ok(crucibleWhere(fl, 0, 0, 0) === 'Pyramid Zero · City', 's9 line changed without a clock')
  ok(crucibleWhere(fl, 0, 0, 0, () => 'airlocks seal in 4:00') === 'Pyramid Zero · City · airlocks seal in 4:00', 'clock not appended')
  ok(crucibleWhere(fl, 0, 0, 0, () => '') === 'Pyramid Zero · City', 'an empty clock adds a dot') }

// ── s12b: a shut airlock reads as a closed HATCH (review s12 point 3): trim on BOTH faces, inside the opening, plate lighter than a pit ──
{ const cm = buildCrucible(CRUCIBLE_SEED, { x: -300, z: 300, y: 140 })
  const lum = (h: string) => { const v = parseInt(h.slice(1), 16); return 0.2126 * (v >> 16) + 0.7152 * ((v >> 8) & 255) + 0.0722 * (v & 255) }
  ok(lum(HATCH_PLATE) > lum('#8d8f94'), `plate ${HATCH_PLATE} not lighter than the deck slab`)
  ok(lum(TRIM_COL.hazard) > lum(TRIM_COL.frame) + 80, 'hazard blocks do not stand off the frame')
  for (const s of cm.stairs) {
    const h = s.hatch, t = hatchTrim(h), top = t.filter(b => b.y0 >= h.y1), under = t.filter(b => b.y1 <= h.y0)
    ok(top.length + under.length === t.length && top.length === under.length, `hatch ${s.level}/${s.chamber}: trim not split evenly top ${top.length} / under ${under.length} / ${t.length}`)
    for (const face of [top, under]) for (const k of ['frame', 'hazard', 'seam', 'bolt'] as const)
      ok(face.filter(b => b.kind === k).length >= (k === 'frame' ? 4 : k === 'seam' ? 2 : 6), `hatch ${s.level}/${s.chamber}: too few ${k} on a face`)
    ok(t.every(b => b.x0 >= h.x0 - 1e-9 && b.x1 <= h.x1 + 1e-9 && b.z0 >= h.z0 - 1e-9 && b.z1 <= h.z1 + 1e-9 && b.x1 > b.x0 && b.z1 > b.z0 && b.y1 > b.y0),
      `hatch ${s.level}/${s.chamber}: trim box outside the opening or empty`)
    ok(top.every(b => b.y1 - h.y1 < 0.2) && under.every(b => h.y0 - b.y0 < 0.2), `hatch ${s.level}/${s.chamber}: trim stands too proud (trip / head)`)
    // the split runs down the LONG axis
    const long = h.x1 - h.x0 >= h.z1 - h.z0, split = top.filter(b => b.kind === 'seam').sort((a, b) => (long ? (b.x1 - b.x0) - (a.x1 - a.x0) : (b.z1 - b.z0) - (a.z1 - a.z0)))[0]
    ok(!!split && Math.abs((long ? (split.z0 + split.z1) : (split.x0 + split.x1)) / 2 - (long ? (h.z0 + h.z1) : (h.x0 + h.x1)) / 2) < 1e-6, `hatch ${s.level}/${s.chamber}: split not down the middle`)
  } }

// ── the airlocks on the real map ──
const AT = { x: -300, z: 300, y: 140 }
const c = buildCrucible(CRUCIBLE_SEED, AT)
const city = c.stairs.filter(s => s.level === 0), dawn = c.stairs.filter(s => s.level === 1)
ok(city.length === 8 && dawn.length === 4, `stairs ${city.length}/${dawn.length}`)
for (const s of c.stairs) {
  const top = c.floors[s.level + 1].y, h = s.hatch
  ok(Math.abs(h.y1 - top) < 1e-9 && Math.abs(h.y1 - h.y0 - AIRLOCK_DEPTH) < 1e-9, `hatch ${s.level}/${s.chamber} flush + depth`)
  ok(AIRLOCK_DEPTH > CLIMB_MAX_RISE + 1.8, 'hatch shallow enough to grip over')
  // the hatch covers the stair's top: the arrival point stands over it, the last flight's top step is under it
  ok(s.top.x >= h.x0 - 2.5 && s.top.x <= h.x1 + 2.5 && s.top.z >= h.z0 - 2.5 && s.top.z <= h.z1 + 2.5, `stair top off its hatch ${s.level}/${s.chamber}`)
  const under = c.parts.filter(p => p.kind === 'stair' && p.x0 < h.x1 && p.x1 > h.x0 && p.z0 < h.z1 && p.z1 > h.z0 && p.y1 > h.y0)
  ok(under.length > 0, `no flight under hatch ${s.level}/${s.chamber}`)
}
{ const open = shutGates(c, airlockAt(G + 10)); ok(open.length === 0, 'gates shut while the City is open') }
{ const g = shutGates(c, airlockAt(G + F + 1)); ok(g.length === 8 && g.every(p => p.kind === 'door' && p.level === 1), `City sealed = its 8 airlocks shut (${g.length})`) }
{ const g = shutGates(c, airlockAt(G + 2 * F + 1)); ok(g.length === 12, `City + Dawn sealed = 12 shut (${g.length})`) }
{ const g = shutGates(c, airlockAt(G + 3 * F + 50)); ok(g.length === 12, 'the Throne stair got an airlock') }
{ const g = shutGates(c, airlockAt(G + F + 1), h => h !== city[0].hatch); ok(g.length === 7, 'keep() did not leave the occupied airlock open') }
// solids(): a shut airlock is solid, an open one is air
{ const h = city[0].hatch, mx = (h.x0 + h.x1) / 2, mz = (h.z0 + h.z1) / 2, y = h.y1 - 1
  const probe = () => c.solids(mx - 0.1, y - 0.1, mz - 0.1, mx + 0.1, y + 0.1, mz + 0.1).filter(p => p.kind === 'door').length
  ok(probe() === 0, 'an open airlock is solid')
  ok(setGates(c, shutGates(c, airlockAt(G + F + 1))) && probe() === 1, 'a shut airlock is not solid')
  ok(!setGates(c, shutGates(c, airlockAt(G + F + 5))), 'setGates reports a change for the same set')
  ok(setGates(c, []) && probe() === 0 && c.gates.length === 0, 'clearing the gates left one solid') }
ok(stairOpen(airlockAt(G + 10), city[0]) && !stairOpen(airlockAt(G + F + 1), city[0]) && stairOpen(airlockAt(G + F + 1), dawn[0]), 'stairOpen')

// ── bots: never start up a sealed floor's stair ──
const grids: WalkGrid[] = [0, 1, 2, 3].map(l => walkGrid(c, l))
const climb = (pad: number) => climbRoute(c, grids, c.pads[pad])
{ const m = seatMatch(c, grids, climb, 4, [{ id: 'keeper', name: 'Keeper' }], 0)
  for (let i = 0; i < 4000; i++) stepSquads(m, 0.1, undefined, () => false)
  ok(m.bots.filter(b => b.bot).every(b => b.level === 0 && b.climbed === 0), 'a bot climbed off a sealed City')
  ok(m.bots.filter(b => b.bot).some(b => b.walked > 50), 'bots froze on a sealed floor (they roam)') }
{ const m = seatMatch(c, grids, climb, 4, [{ id: 'keeper', name: 'Keeper' }], 0)
  for (let i = 0; i < 4000; i++) stepSquads(m, 0.1, undefined, () => true)
  ok(m.bots.some(b => b.climbed > 0), 'with the stairs open no bot climbs (control)') }

// ── pressure: straight off health on a draining floor, keeper queued, nobody credited ──
{ const m = seatMatch(c, grids, climb, 4, [{ id: 'keeper', name: 'Keeper' }], 0), a = newArena(m, c.floors)
  const bots = m.bots.filter(b => b.bot)
  bots[0].level = 1
  pressureStep(a, 1, lv => (lv === 0 ? 4 : 0))
  ok(a.vit.get(bots[1].id)!.hp === BODY_HP - 4 && a.vit.get(bots[1].id)!.skin === 40, 'pressure went through the skin / wrong amount')
  ok(a.vit.get(bots[0].id)!.hp === BODY_HP, 'pressure hurt a body on an open floor')
  ok(takeKeeperPressure(a) === 4 && takeKeeperPressure(a) === 0, 'keeper pressure not queued once')
  pressureStep(a, 0.3, lv => (lv === 0 ? 1 : 0)); ok(takeKeeperPressure(a) === 0, 'a part-point drained early')
  for (let i = 0; i < 40; i++) pressureStep(a, 1, lv => (lv === 0 ? 4 : 0))
  ok(bots.slice(1).every(b => b.down) && !bots[0].down && a.pressureDowns === bots.length - 1 && a.kills === 0, `pressure downs ${a.pressureDowns} kills ${a.kills}`)
  // a body another client runs is theirs to drain
  const m2 = seatMatch(c, grids, climb, 4, [{ id: 'keeper', name: 'Keeper' }], 0), a2 = newArena(m2, c.floors); a2.runs = () => false
  pressureStep(a2, 5, () => 4); ok(m2.bots.filter(b => b.bot).every(b => a2.vit.get(b.id)!.hp === BODY_HP), 'drained a bot another client runs') }

console.log(`crucible-airlock: ${pass} passed, ${fails.length} failed`)
for (const f of fails.slice(0, 20)) console.log('  FAIL ' + f)
if (fails.length) process.exit(1)
