// M323 NYX CLEAR -> M448 (world/nyx-clear.ts): off = every town exactly as before (the M322 dry-run counts); on (the browser's
// default since M448; ?nyxclear=0 = off) = every building off Nyx but Rune Hold's Travelers Station (its door, its field), no
// temple / wall / port building (the piers stay), no market lot, no builder zone; the Station door on the SAME building as off.
//   npx tsx src/app/shimmer/world/nyx-clear.test.ts
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { makeRegion, type RegionMeta } from '../open/region'
import { doorsCached, doorsFull, doorByKey } from '../open/business/doors'
import { cachedPlan, townSolids } from '../open/foot-solids'
import { marketFor, allOffers } from '../open/business/market'
import { SHIPYARD_PLOTS } from '../open/business/shipyard-plots'
import { setNyxClear, nyxClearOn, zonesShown, streetsShown, NYX_STAND_INS, NYX_CLEAR } from './nyx-clear'
import { cleanEdits } from '../open/ather/wilds-edits'
import { applyNyxLayer } from './nyx-builder'
import { BURY } from '../open/towns/plan'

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

// ── ON (M448, Alex 12-05: every building off Nyx but the Travelers Station). ★ s2 CHANGED THESE ASSERTS BECAUSE THE RULING
// CHANGED (Alex 12-05 17:52: keep live the functions that lost their only home): one stand-in of each (NYX_STAND_INS) stands
// with the Station: every school's runesmith, Idony's Enchant Temple, the Co. office, Rune Hold's smithy lot, its courser lot
// and smokehouse, Fernhollow's courser yard. The Station-only counts (1 building, 1 door, 0 lots) became exactly this list.
setNyxClear(true)
ok(nyxClearOn(), 'forced on')
// a FRESH region, on from its first plan (as the page is by default): nothing is borrowed from the off reading
const C = region()
const onB = sum(i => cachedPlan(C, i).buildings.length), onD = sum((_, id) => doorsCached(C, id).length)
const rhB = cachedPlan(C, rh).buildings
// the lit doors the full plan binds that the list keeps: the Station's + one per stand-in row (smith: = every seat's runesmith)
const fullKeys = meta.places.flatMap(p => doorsFull(A, p.id).map(d => ({ town: p.id, key: d.key, trade: d.offer?.kind })))
const smiths = fullKeys.filter(d => d.key.startsWith('smith:')).map(d => d.key)
const lotKey = fullKeys.find(d => d.town === 'rune-hold' && d.trade === 'smithy')!.key
const want = ['front:station', ...smiths, 'front:enchant-temple', 'front:trade-co', lotKey, 'front:courserlot:rune-hold', 'front:courseryard:unnamed-village-24', 'front:smokehouse:rune-hold', 'front:corkhouse', 'front:manatech'].sort()
const lit = meta.places.flatMap(p => doorsCached(C, p.id).map(d => d.key)).sort()
ok(smiths.length === 7 && smiths.every(k => lit.includes(k)), `on: every school seat's runesmith is lit (${smiths.join(' ')})`)
ok(JSON.stringify(lit) === JSON.stringify(want), `on: exactly the Station + the stand-ins are lit (${lit.join(' ')})`)
ok(onD === want.length, `on: ${want.length} lit doors (got ${onD})`)
ok(onB === want.length, `on: ${want.length} buildings stand on all of Nyx, one under each lit door (got ${onB})`)
// M108 (12-06): M448 left Hollis's shop (ship repair) and the Corkhouse (the only bottle buyer) dark; both are stand-ins now
ok(lit.includes('front:manatech') && lit.includes('front:corkhouse'), 'M108 on: the manatech shop (Hollis) and the Corkhouse are lit')
ok(['front:manatech', 'front:corkhouse'].every(k => { const d = doorByKey(C, k), o = offDoors.get(k); return !!d && !!o && d.b.x === o.b.x && d.b.z === o.b.z && rhB.includes(d.b) }), 'M108 on: manatech + corkhouse stand on their full-plan buildings')
ok(rhB.length === 6 && rhB.some(b => b.front === 'station'), `on: Rune Hold keeps the Station + its 5 stand-ins (${rhB.map(b => b.front ?? b.kind).join(',')})`)
ok(NYX_STAND_INS.every(s => s.plan.length > 20 && s.fn.length > 5), 'on: every stand-in records the plan rule it came from')
ok(NYX_CLEAR.keepDoorKeys.includes('front:station') && !NYX_CLEAR.keepDoorKeys.includes('front:forgelight-inn'), 'the list: the Station + stand-ins only')
ok(!!cachedPlan(C, rh).station && !!townSolids(C).station, 'on: the Station field (+ its solids / terrace) stands')
ok(cachedPlan(C, rh).lanes.length > 0, 'on: Rune Hold keeps its lanes')
const gh = cachedPlan(C, meta.places.findIndex(p => p.id === 'gale-haven')).port
ok(!!gh && gh.piers.length === ghOff!.piers.length && gh.piers.length > 0, 'on: Gale Haven keeps its piers (docks)')
ok(!!gh && gh.towers.length + gh.cranes.length + gh.stalls.length === 0 && ghOff!.towers.length + ghOff!.cranes.length + ghOff!.stalls.length > 0, 'on: no Sky Port tower, crane or Wet Market stall')
ok(meta.places.every((_, i) => !cachedPlan(C, i).temple && !cachedPlan(C, i).wall) && offTemple && offWall, 'on: no Barrier Temple, no heritage wall (both stand with it off)')
ok(allOffers(C).length === 1 && allOffers(C)[0].lot.id === lotKey && allOffers(C)[0].kind === 'smithy' && marketFor(C, 'citadel').length === 0, `on: ONE market lot for sale, Rune Hold's smithy (${allOffers(C).map(o => o.lot.id).join(' ')})`)
const onDoors = meta.places.flatMap(p => doorsCached(C, p.id))
// no shift: the Station door is the very door (and building) it is with the switch off
for (const d of onDoors) ok(offDoors.get(d.key)?.b.x === d.b.x && offDoors.get(d.key)?.b.z === d.b.z && offDoors.get(d.key)?.at.x === d.at.x, `on: ${d.key} stands on its own building, unshifted`)
ok(rhB.includes(doorByKey(C, 'front:station')!.b), 'on: the Station door\'s building is the one drawn')
{ const drawn = new Set(meta.places.flatMap((_, i) => cachedPlan(C, i).buildings)); ok(onDoors.every(d => drawn.has(d.b)), 'on: every lit door\'s building is the one drawn (none floats on nothing)') }
ok(!!doorByKey(C, 'front:station') && !!doorByKey(C, 'smith:barrier') && !!doorByKey(C, lotKey) && !doorByKey(C, 'front:shipyard') && !doorByKey(C, 'front:forgelight-inn') && !doorByKey(C, 'front:courseryard:rune-hold') && !doorByKey(C, 'front:smokehouse:citadel'), 'on: doorByKey follows the clear (stand-ins found, the rest dark)')
// builder zones (Fernhollow's concert stage) go with it
ok(zonesShown([1, 2]).length === 0, 'on: no published builder zone stands')
// the shipyard plots are data, not town buildings: untouched (Kael's yard incl.: the spine's act 2)
ok(SHIPYARD_PLOTS.length === 4 && SHIPYARD_PLOTS.some(s => s.key === 'front:shipyard'), 'on: every shipyard plot, Kael\'s yard incl.')

// ── s2: the stand-ins on Alex's PUBLISHED ground (world/nyx-edits.json, v0076 at s2): the plan reads the live heights, so each
// stand-in's floor meets the ground at its door, and its back is never more than the plan's BURY (one floor) into a hill
{
  const L = region()
  applyNyxLayer(L.meta as never, L.h, cleanEdits(JSON.parse(readFileSync('src/app/shimmer/world/nyx-edits.json', 'utf8'))))
  const ds = L.meta.places.flatMap(p => doorsCached(L, p.id))
  ok(ds.length === want.length && NYX_STAND_INS.every(s => ds.some(d => s.lot ? d.offer?.kind === s.lot.trade : d.key.startsWith(s.door))), `published: every stand-in still binds (${ds.length} doors)`)
  for (const d of ds) {
    const b = d.b, floor = b.y1 + 0.25, g = L.heightAt(d.at.x, d.at.z), ux = Math.cos(b.yaw), uz = Math.sin(b.yaw)
    let hi = -Infinity
    for (let i = -1; i <= 1; i += 0.25) for (let j = -1; j <= 1; j += 0.25) hi = Math.max(hi, L.heightAt(b.x - uz * i * b.w / 2 + ux * j * b.d / 2, b.z + ux * i * b.w / 2 + uz * j * b.d / 2))
    ok(Math.abs(floor - g) <= 0.5, `published: ${d.key} floor ${floor.toFixed(2)} meets the ground at its door (${g.toFixed(2)})`)
    ok(hi <= b.y1 + BURY + 0.5, `published: ${d.key} is not buried past one floor (ground ${hi.toFixed(1)} vs floor ${floor.toFixed(1)})`)
  }
}

// ── OFF again on a fresh region: identical to the first reading (the switch leaves no trace)
setNyxClear(false)
const B = region()
ok(sum(i => cachedPlan(B, i).buildings.length) === offB && sum((_, id) => doorsCached(B, id).length) === offD, 'off again: same counts')
ok(zonesShown([1, 2]).length === 2, 'off: the zones stand')
ok(streetsShown('rune-hold') && streetsShown('citadel'), 'off: every town draws its streets')
setNyxClear(true)
ok(!streetsShown('rune-hold'), "M461 on: Rune Hold's code-built lanes, walk and paving are not drawn (his road paint is the street)")
ok(streetsShown('citadel'), 'M461 on: a town not on the list keeps its streets')
setNyxClear(false)
ok(sum(i => cachedPlan(A, i).buildings.length) === offB, 'off again on the first region: the full plan')

setNyxClear(null)
console.log(`nyx-clear: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
