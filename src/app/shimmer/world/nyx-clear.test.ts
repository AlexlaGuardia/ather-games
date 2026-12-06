// M323 NYX CLEAR -> M448 (world/nyx-clear.ts): off = every town exactly as before (the M322 dry-run counts); on (the browser's
// default since M448; ?nyxclear=0 = off) = every building off Nyx but Rune Hold's Travelers Station (its door, its field), no
// temple / wall / port building (the piers stay), no market lot, no builder zone; the Station door on the SAME building as off.
//   npx tsx src/app/shimmer/world/nyx-clear.test.ts
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { makeRegion, type RegionMeta } from '../open/region'
import { doorsCached, doorsFull, doorByKey, dressReach, DRESS_REACH, RESEAT_OVER } from '../open/business/doors'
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
// ★ s3 CHANGED THIS BECAUSE THE RULING CHANGED (Alex 12-06 morning: "ALL working shops back as Nyx stand-ins until his buildings
// replace them"): the lit set was the Station + one of each (s2, 16 doors); it is now EVERY door the full plan binds (138)
const s2Want = ['front:station', ...smiths, 'front:enchant-temple', 'front:trade-co', lotKey, 'front:courserlot:rune-hold', 'front:courseryard:unnamed-village-24', 'front:smokehouse:rune-hold', 'front:corkhouse', 'front:manatech']
const want = fullKeys.map(d => d.key).sort()
ok(want.length === 138 && s2Want.every(k => want.includes(k)), `s3: the full plan's 138 doors hold every s2 stand-in (${want.length})`)
for (const [k, n] of [['front:gunshop:', 22], ['front:courseryard:', 21], ['front:courserlot:', 4], ['front:smokehouse:', 26]] as const) ok(want.filter(x => x.startsWith(k)).length === n, `s3 on: all ${n} ${k}* doors lit`)
for (const k of ['front:kindled-mug', 'front:forgelight-inn', 'front:smithy', 'front:spirit-corner', 'front:bookstore', 'front:shipyard']) ok(want.includes(k), `s3 on: ${k} lit`)
const lit = meta.places.flatMap(p => doorsCached(C, p.id).map(d => d.key)).sort()
ok(smiths.length === 7 && smiths.every(k => lit.includes(k)), `on: every school seat's runesmith is lit (${smiths.join(' ')})`)
ok(JSON.stringify(lit) === JSON.stringify(want), `on: exactly the Station + the stand-ins are lit (${lit.join(' ')})`)
ok(onD === want.length, `on: ${want.length} lit doors (got ${onD})`)
ok(onB === want.length, `on: ${want.length} buildings stand on all of Nyx, one under each lit door (got ${onB})`)
// M108 (12-06): M448 left Hollis's shop (ship repair) and the Corkhouse (the only bottle buyer) dark; both are stand-ins now
ok(lit.includes('front:manatech') && lit.includes('front:corkhouse'), 'M108 on: the manatech shop (Hollis) and the Corkhouse are lit')
ok(['front:manatech', 'front:corkhouse'].every(k => { const d = doorByKey(C, k), o = offDoors.get(k); return !!d && !!o && d.b.x === o.b.x && d.b.z === o.b.z && rhB.includes(d.b) }), 'M108 on: manatech + corkhouse stand on their full-plan buildings')
ok(rhB.length === doorsFull(A, 'rune-hold').length && rhB.some(b => b.front === 'station'), `s3 on: Rune Hold keeps the Station + a building under each of its doors (${rhB.length}: ${rhB.map(b => b.front ?? b.kind).join(',')})`)
ok(offB > onB * 5, `s3 on: still only the door buildings stand (${onB} of ${offB})`)
ok(NYX_STAND_INS.every(s => s.plan.length > 20 && s.fn.length > 5), 'on: every stand-in records the plan rule it came from')
ok(NYX_CLEAR.keepDoorKeys.includes('front:station') && NYX_CLEAR.keepDoorKeys.includes('front:forgelight-inn') && NYX_CLEAR.keepFronts.length === 1, 'the list: the Station + stand-ins (s3: the Inn is one); only the Station is kept as a FRONT without a door')
ok(!!cachedPlan(C, rh).station && !!townSolids(C).station, 'on: the Station field (+ its solids / terrace) stands')
ok(cachedPlan(C, rh).lanes.length > 0, 'on: Rune Hold keeps its lanes')
const gh = cachedPlan(C, meta.places.findIndex(p => p.id === 'gale-haven')).port
ok(!!gh && gh.piers.length === ghOff!.piers.length && gh.piers.length > 0, 'on: Gale Haven keeps its piers (docks)')
ok(!!gh && gh.towers.length + gh.cranes.length + gh.stalls.length === 0 && ghOff!.towers.length + ghOff!.cranes.length + ghOff!.stalls.length > 0, 'on: no Sky Port tower, crane or Wet Market stall')
ok(meta.places.every((_, i) => !cachedPlan(C, i).temple && !cachedPlan(C, i).wall) && offTemple && offWall, 'on: no Barrier Temple, no heritage wall (both stand with it off)')
ok(allOffers(C).length === 47 && allOffers(C).some(o => o.lot.id === lotKey) && marketFor(C, 'citadel').length === 4, `s3 on: every market lot for sale again (${allOffers(C).length} of 47; Citadel ${marketFor(C, 'citadel').length})`)
const onDoors = meta.places.flatMap(p => doorsCached(C, p.id))
// no shift: the Station door is the very door (and building) it is with the switch off
for (const d of onDoors) ok(offDoors.get(d.key)?.b.x === d.b.x && offDoors.get(d.key)?.b.z === d.b.z && offDoors.get(d.key)?.at.x === d.at.x, `on: ${d.key} stands on its own building, unshifted`)
ok(rhB.includes(doorByKey(C, 'front:station')!.b), 'on: the Station door\'s building is the one drawn')
{ const drawn = new Set(meta.places.flatMap((_, i) => cachedPlan(C, i).buildings)); ok(onDoors.every(d => drawn.has(d.b)), 'on: every lit door\'s building is the one drawn (none floats on nothing)') }
ok(!!doorByKey(C, 'front:station') && !!doorByKey(C, 'smith:barrier') && !!doorByKey(C, lotKey) && !!doorByKey(C, 'front:shipyard') && !!doorByKey(C, 'front:forgelight-inn') && !!doorByKey(C, 'front:courseryard:rune-hold') && !!doorByKey(C, 'front:smokehouse:citadel'), 's3 on: doorByKey finds every stand-in')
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
  // s3: the s2 stand-ins still meet the ground; the s3 ones that Alex's sculpt has moved under (v0076: a step of 0.5-1.6 m at
  // the door, the Kindled Mug's back in a hill) are NAMED here so a new misfit or a fix both show. ★ EXPIRES when his own
  // buildings take these doors over (drop the row in nyx-clear.ts, drop the name here).
  // s4: the eight whose door step sat 0.5-1.9 m off the ground are RE-SEATED (business/doors.ts reseated: the building moved to
  // the ground at its door; his sculpt untouched). What is left: a door step within RESEAT_OVER but the back in a hill.
  const RESEATED = ['front:courseryard:michivile', 'front:kindled-mug', 'front:gunshop:veradyn', 'front:smokehouse:unnamed-village-5', 'front:courseryard:unnamed-village-5', 'front:courseryard:unnamed-village-6', 'front:courseryard:unnamed-village-15', 'rune-hold:388:16']
  const moved = ds.filter(d => d.b !== doorsFull(L, L.meta.places.find(p => doorsFull(L, p.id).some(x => x.key === d.key))!.id).find(x => x.key === d.key)!.b).map(d => d.key)
  ok(JSON.stringify(moved.sort()) === JSON.stringify([...RESEATED].sort()), `s4: the re-seated stand-ins are exactly the named ones (${moved.join(' ')})`)
  ok(ds.every(d => Math.abs(d.at.y - L.heightAt(d.at.x, d.at.z)) <= RESEAT_OVER), `s4: every lit door's step meets the live ground within ${RESEAT_OVER} m`)
  ok(ds.every(d => { const i = L.meta.places.findIndex(p => doorsCached(L, p.id).includes(d)); return cachedPlan(L, i).buildings.includes(d.b) }), 's4: the cleared plan draws and collides the very building each lit door stands on (the re-seated copy)')
  ok(ds.filter(d => RESEATED.includes(d.key)).every(d => !d.offer || d.offer.b === d.b), "s4: a re-seated lot's deed dressing stands on the re-seated building")
  // s4: every lit door is dressed (drawn + reachable) from where it stands: inside its town's dress reach (Veradyn runs 2.6 km)
  ok(L.meta.places.every(p => doorsCached(L, p.id).every(d => Math.hypot(d.at.x - p.x, d.at.z - p.z) < dressReach(L, p.id))), 's4: every lit door stands inside its town\'s dress reach')
  ok(dressReach(L, 'veradyn') > 2000 && dressReach(L, 'unnamed-village-5') === DRESS_REACH, `s4: Veradyn's reach covers its outlying stand-ins (${dressReach(L, 'veradyn').toFixed(0)} m); a small town keeps ${DRESS_REACH}`)
  const MISFIT = ['front:courseryard:unnamed-village-1', 'front:kindled-mug', 'front:courseryard:unnamed-village-26', 'unnamed-village-28:-1151:2226']
  const bad: string[] = []
  for (const d of ds) {
    const b = d.b, floor = b.y1 + 0.25, g = L.heightAt(d.at.x, d.at.z), ux = Math.cos(b.yaw), uz = Math.sin(b.yaw)
    let hi = -Infinity
    for (let i = -1; i <= 1; i += 0.25) for (let j = -1; j <= 1; j += 0.25) hi = Math.max(hi, L.heightAt(b.x - uz * i * b.w / 2 + ux * j * b.d / 2, b.z + ux * i * b.w / 2 + uz * j * b.d / 2))
    const fits = Math.abs(floor - g) <= 0.5 && hi <= b.y1 + BURY + 0.5
    if (!fits) bad.push(d.key)
    if (s2Want.includes(d.key) || !MISFIT.includes(d.key)) {
      ok(Math.abs(floor - g) <= 0.5, `published: ${d.key} floor ${floor.toFixed(2)} meets the ground at its door (${g.toFixed(2)})`)
      ok(hi <= b.y1 + BURY + 0.5, `published: ${d.key} is not buried past one floor (ground ${hi.toFixed(1)} vs floor ${floor.toFixed(1)})`)
    } else ok(Math.abs(floor - g) <= 2 && Math.abs(d.at.y - floor) <= 2, `published s3 misfit: ${d.key} door still within a 2 m step of the ground (${floor.toFixed(2)} vs ${g.toFixed(2)})`)
  }
  ok(JSON.stringify(bad.sort()) === JSON.stringify([...MISFIT].sort()), `published s3: the misfits are exactly the named ones (${bad.join(' ')})`)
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
