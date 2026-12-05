// M323 NYX CLEAR -> M448 (world/nyx-clear.ts): off = every town exactly as before (the M322 dry-run counts); on (the browser's
// default since M448; ?nyxclear=0 = off) = every building off Nyx but Rune Hold's Travelers Station (its door, its field), no
// temple / wall / port building (the piers stay), no market lot, no builder zone; the Station door on the SAME building as off.
//   npx tsx src/app/shimmer/world/nyx-clear.test.ts
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { makeRegion, type RegionMeta } from '../open/region'
import { doorsCached, doorByKey } from '../open/business/doors'
import { cachedPlan, townSolids } from '../open/foot-solids'
import { marketFor, allOffers } from '../open/business/market'
import { SHIPYARD_PLOTS } from '../open/business/shipyard-plots'
import { setNyxClear, nyxClearOn, zonesShown } from './nyx-clear'

const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const region = () => makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  FAIL', m) } }
const sum = (f: (i: number, id: string) => number) => meta.places.reduce((a, p, i) => a + f(i, p.id), 0)

setNyxClear(null)
ok(nyxClearOn() === false, 'off with no window (node: tests + checks read the full plan; the browser is ON unless ?nyxclear=0)')

// ── OFF: the M322 dry run's numbers (docs/looks/nyx-clear-keeplist/KEEPLIST.md: 1,109 buildings, 138 doors, 47 lots)
setNyxClear(false)
const A = region()
const offB = sum(i => cachedPlan(A, i).buildings.length), offD = sum((_, id) => doorsCached(A, id).length)
ok(offB === 1109, `off: 1109 buildings (got ${offB})`)
ok(offD === 138, `off: 138 doors (got ${offD})`)
ok(allOffers(A).length === 47, `off: 47 market lots (got ${allOffers(A).length})`)
const rh = meta.places.findIndex(p => p.id === 'rune-hold')
ok(!!cachedPlan(A, rh).station && !!townSolids(A).station, 'off: the Station field stands')
const ghOff = cachedPlan(A, meta.places.findIndex(p => p.id === 'gale-haven')).port
const offTemple = meta.places.some((_, i) => !!cachedPlan(A, i).temple), offWall = meta.places.some((_, i) => !!cachedPlan(A, i).wall)
const offDoors = new Map(meta.places.flatMap(p => doorsCached(A, p.id).map(d => [d.key, d] as const)))

// ── ON (M448, Alex 12-05: every building off Nyx but the Travelers Station)
setNyxClear(true)
ok(nyxClearOn(), 'forced on')
// a FRESH region, on from its first plan (as the page is by default): nothing is borrowed from the off reading
const C = region()
const onB = sum(i => cachedPlan(C, i).buildings.length), onD = sum((_, id) => doorsCached(C, id).length)
const rhB = cachedPlan(C, rh).buildings
ok(rhB.length === 1 && rhB[0].front === 'station', `on: Rune Hold keeps ONE building, the Travelers Station (${rhB.map(b => b.front ?? b.kind).join(',')})`)
ok(onB === 1, `on: 1 building stands on all of Nyx (got ${onB})`)
ok(onD === 1 && doorsCached(C, 'rune-hold')[0]?.key === 'front:station', `on: 1 lit door, the Station's (${meta.places.flatMap(p => doorsCached(C, p.id).map(d => d.key)).join(' ')})`)
ok(!!cachedPlan(C, rh).station && !!townSolids(C).station, 'on: the Station field (+ its solids / terrace) stands')
ok(cachedPlan(C, rh).lanes.length > 0, 'on: Rune Hold keeps its lanes')
const gh = cachedPlan(C, meta.places.findIndex(p => p.id === 'gale-haven')).port
ok(!!gh && gh.piers.length === ghOff!.piers.length && gh.piers.length > 0, 'on: Gale Haven keeps its piers (docks)')
ok(!!gh && gh.towers.length + gh.cranes.length + gh.stalls.length === 0 && ghOff!.towers.length + ghOff!.cranes.length + ghOff!.stalls.length > 0, 'on: no Sky Port tower, crane or Wet Market stall')
ok(meta.places.every((_, i) => !cachedPlan(C, i).temple && !cachedPlan(C, i).wall) && offTemple && offWall, 'on: no Barrier Temple, no heritage wall (both stand with it off)')
ok(sum((_, id) => marketFor(C, id).length) === 0 && allOffers(C).length === 0, 'on: no market lot for sale')
const onDoors = meta.places.flatMap(p => doorsCached(C, p.id))
// no shift: the Station door is the very door (and building) it is with the switch off
for (const d of onDoors) ok(offDoors.get(d.key)?.b.x === d.b.x && offDoors.get(d.key)?.b.z === d.b.z && offDoors.get(d.key)?.at.x === d.at.x, `on: ${d.key} stands on its own building, unshifted`)
ok(onDoors[0]?.b === rhB[0], 'on: the Station door\'s building is the one drawn')
ok(!!doorByKey(C, 'front:station') && !doorByKey(C, 'smith:barrier') && !doorByKey(C, 'front:shipyard') && !doorByKey(C, 'front:forgelight'), 'on: doorByKey follows the clear')
// builder zones (Fernhollow's concert stage) go with it
ok(zonesShown([1, 2]).length === 0, 'on: no published builder zone stands')
// the shipyard plots are data, not town buildings: untouched (Kael's yard incl.: the spine's act 2)
ok(SHIPYARD_PLOTS.length === 4 && SHIPYARD_PLOTS.some(s => s.key === 'front:shipyard'), 'on: every shipyard plot, Kael\'s yard incl.')

// ── OFF again on a fresh region: identical to the first reading (the switch leaves no trace)
setNyxClear(false)
const B = region()
ok(sum(i => cachedPlan(B, i).buildings.length) === offB && sum((_, id) => doorsCached(B, id).length) === offD, 'off again: same counts')
ok(zonesShown([1, 2]).length === 2, 'off: the zones stand')
ok(sum(i => cachedPlan(A, i).buildings.length) === offB, 'off again on the first region: the full plan')

setNyxClear(null)
console.log(`nyx-clear: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
