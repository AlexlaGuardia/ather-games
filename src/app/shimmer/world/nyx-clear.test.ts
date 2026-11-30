// M323 NYX CLEAR (world/nyx-clear.ts): off = every town exactly as before (the M322 dry-run counts); on (?nyxclear=1) = Rune
// Hold empty (no building, no door, no Station field), every other town down to its kept authored buildings and the
// stand-ins of its kept canon doors, each kept door on the SAME building it has with the switch off, no market lot.
//   npx tsx src/app/shimmer/world/nyx-clear.test.ts
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { makeRegion, type RegionMeta } from '../open/region'
import { doorsCached, doorByKey } from '../open/business/doors'
import { cachedPlan, townSolids } from '../open/foot-solids'
import { marketFor, allOffers } from '../open/business/market'
import { SHIPYARD_PLOTS } from '../open/business/shipyard-plots'
import { setNyxClear, nyxClearOn, NYX_CLEAR } from './nyx-clear'

const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const region = () => makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  FAIL', m) } }
const sum = (f: (i: number, id: string) => number) => meta.places.reduce((a, p, i) => a + f(i, p.id), 0)

setNyxClear(null)
ok(nyxClearOn() === false, 'off by default (no window, no ?nyxclear=1)')

// ── OFF: the M322 dry run's numbers (docs/looks/nyx-clear-keeplist/KEEPLIST.md: 1,109 buildings, 138 doors, 47 lots)
setNyxClear(false)
const A = region()
const offB = sum(i => cachedPlan(A, i).buildings.length), offD = sum((_, id) => doorsCached(A, id).length)
ok(offB === 1109, `off: 1109 buildings (got ${offB})`)
ok(offD === 138, `off: 138 doors (got ${offD})`)
ok(allOffers(A).length === 47, `off: 47 market lots (got ${allOffers(A).length})`)
const rh = meta.places.findIndex(p => p.id === 'rune-hold')
ok(!!cachedPlan(A, rh).station && !!townSolids(A).station, 'off: the Station field stands')
const offDoors = new Map(meta.places.flatMap(p => doorsCached(A, p.id).map(d => [d.key, d] as const)))

// ── ON
setNyxClear(true)
ok(nyxClearOn(), 'forced on')
// a FRESH region, on from its first plan (as the page is with ?nyxclear=1): nothing is borrowed from the off reading
const C = region()
const onB = sum(i => cachedPlan(C, i).buildings.length), onD = sum((_, id) => doorsCached(C, id).length)
ok(cachedPlan(C, rh).buildings.length === 0, 'on: Rune Hold has no building (core grid, storefronts, Station building)')
ok(doorsCached(C, 'rune-hold').length === 0, 'on: Rune Hold has no lit door')
ok(!cachedPlan(C, rh).station && townSolids(C).station === null, 'on: no Station field (nor its solids / terrace)')
ok(cachedPlan(C, rh).lanes.length > 0, 'on: Rune Hold keeps its lanes')
ok(doorsCached(C, 'gale-haven').length === 0, 'on: Gale Haven has no canon door, so none')
ok(!!cachedPlan(C, meta.places.findIndex(p => p.id === 'gale-haven')).port, 'on: Gale Haven keeps its port')
ok(sum((_, id) => marketFor(C, id).length) === 0 && allOffers(C).length === 0, 'on: no market lot for sale')
const onDoors = meta.places.flatMap(p => doorsCached(C, p.id))
ok(onDoors.length === onD, 'door count stable')
const keys = onDoors.map(d => d.key).sort()
ok(keys.includes('front:enchant-temple') && keys.includes('front:trade-co'), `on: the Enchant Temple + the Co. office stay lit (${keys.join(' ')})`)
ok(keys.filter(k => k.startsWith('smith:')).length === 7, `on: all 7 runesmith doors stay lit (${keys.filter(k => k.startsWith('smith:')).length})`)
ok(onDoors.every(d => d.key === 'front:enchant-temple' || d.key === 'front:trade-co' || d.key.startsWith('smith:')), 'on: no other door is lit')
// no shift: every kept door is the very door (and building) it is with the switch off
for (const d of onDoors) ok(offDoors.get(d.key)?.b.x === d.b.x && offDoors.get(d.key)?.b.z === d.b.z && offDoors.get(d.key)?.at.x === d.at.x, `on: ${d.key} stands on its own building, unshifted`)
// every standing building is a kept authored one or a kept door's stand-in
const stand = new Set(onDoors.map(d => d.b))
meta.places.forEach((p, i) => { for (const b of cachedPlan(C, i).buildings) ok(stand.has(b) || (!!b.front && NYX_CLEAR.keepFronts.includes(b.front)), `on: ${p.id} building ${b.front ?? b.kind} is kept for a reason`) })
ok(onB === 9 + 3 - 1, `on: 11 buildings stand (7 runesmiths + Co. office + Enchant Temple + civic hall + Fallen Cap; Enchant door IS its temple) (got ${onB})`)
ok(!!doorByKey(C, 'smith:barrier') && !doorByKey(C, 'front:station') && !doorByKey(C, 'front:shipyard'), 'on: doorByKey follows the clear')
// the shipyard plots are data, not town buildings: untouched (Kael's yard incl.)
ok(SHIPYARD_PLOTS.length === 4 && SHIPYARD_PLOTS.some(s => s.key === 'front:shipyard'), 'on: every shipyard plot, Kael\'s yard incl.')

// ── OFF again on a fresh region: identical to the first reading (the switch leaves no trace)
setNyxClear(false)
const B = region()
ok(sum(i => cachedPlan(B, i).buildings.length) === offB && sum((_, id) => doorsCached(B, id).length) === offD, 'off again: same counts')
ok(sum(i => cachedPlan(A, i).buildings.length) === offB, 'off again on the first region: the full plan')

setNyxClear(null)
console.log(`nyx-clear: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
