// Run: npx tsx src/app/shimmer/open/ather/district-edits.test.ts
// BETA M445 s3: district edits in the World Builder layer. The cleaner (junk dropped, one edit a district, the builder layer keeps it
// and sameLayer sees it), the apply (a moved seed moves the line, a moved champion moves the node, a stale seeds list is ignored, all
// pulled inside the ring, unedited cities are the same objects), the editor's moves (seed / champion / reset), the map's lines, and
// THE GAME'S READ: a published-shaped layer -> the live fetch's cleaner -> the cities -> zoneModel's district node + districtIdAt.
import { readFileSync } from 'fs'
import { join } from 'path'
import { cleanDistrictEdits, districtEditsCanon, applyDistrictEdits, moveSeed, moveChamp, resetDistrict, inRingPt, districtEdges, DISTRICT_EDITS_MAX, type DistrictEdits } from './district-edits'
import { BRIGHTSTEAD_CITY, CITIES, districtAt, districtIdAt, districtId, type City } from './districts'
import { zoneModel } from './district-wire'
import { cleanLayer, sameLayer, layerSize, EMPTY_LAYER } from '../../world/builder'
import type { WildsNode } from './nodes'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }

// ── a toy city: ring r 100 at 0,0; A west, B east (one seed each) ──
const C: City = { id: 'c', ring: { x: 0, z: 0, r: 100 }, districts: [
  { key: 'A', seeds: [[-50, 0]], champ: { x: -50, z: 0 } }, { key: 'B', settlement: 's1-1', seeds: [[50, 0]], champ: { x: 50, z: 0 } }] }
const base = [C]

// ── cleaner ──
ok(cleanDistrictEdits(null).length === 0 && cleanDistrictEdits({}).length === 0 && cleanDistrictEdits({ districts: 'x' }).length === 0, 'no list = no edits')
const junk = cleanDistrictEdits({ districts: [
  { city: 'c', key: 'A', seeds: [[10.4, -3.6]] },          // good (rounded)
  { city: 'c', key: 'B', champ: { x: 'a', z: 3 } },          // bad champ, no seeds -> dropped
  { city: 'c', key: 'B', seeds: [[1, NaN]] },                // bad seed -> dropped
  { city: '<x>', key: 'A', champ: { x: 1, z: 1 } },          // bad id
  { city: 'c', key: 'A', champ: { x: 5, z: 6 } },            // same district again: the last wins
  7, null, { key: 'A' },
] })
ok(junk.length === 1 && junk[0].key === 'A' && !junk[0].seeds && junk[0].champ?.x === 5, `junk dropped, one edit a district, the last wins (${JSON.stringify(junk)})`)
const r1 = cleanDistrictEdits({ districts: [{ city: 'c', key: 'A', seeds: [[10.4, -3.6]] }] })
ok(r1[0].seeds?.[0][0] === 10 && r1[0].seeds?.[0][1] === -4, 'seeds round to whole metres')
ok(cleanDistrictEdits({ districts: Array.from({ length: 300 }, (_, i) => ({ city: 'c', key: `K${i}`, champ: { x: i, z: 0 } })) }).length === DISTRICT_EDITS_MAX, 'capped')
ok(districtEditsCanon([{ city: 'c', key: 'B', champ: { x: 1, z: 2 } }, { city: 'c', key: 'A', champ: { x: 3, z: 4 } }]) === districtEditsCanon([{ city: 'c', key: 'A', champ: { x: 3, z: 4 } }, { city: 'c', key: 'B', champ: { x: 1, z: 2 } }]), 'canon is order-free')

// ── the builder layer carries it (server-safe cleanLayer) ──
const pub = { v: 1, tiles: {}, water: {}, falls: {}, districts: [{ city: 'brightstead', key: 'C', seeds: [[-440, -30], [-650, -180], [-900, 40]], champ: { x: -600, z: -100 } }] }
const L = cleanLayer(pub)
ok(L.districts?.length === 1 && L.districts[0].champ?.x === -600, 'cleanLayer keeps `districts`')
ok(!('districts' in cleanLayer({ v: 1, tiles: {} })), 'a layer without districts stays without the key (old files byte-identical)')
ok(!sameLayer(L, EMPTY_LAYER) && sameLayer(L, cleanLayer(JSON.parse(JSON.stringify(pub)))), 'sameLayer sees a district edit (and a round trip is the same)')
ok(layerSize(L).districts === 1, 'layerSize counts district edits')

// ── apply ──
ok(applyDistrictEdits(base, [])[0] === C && applyDistrictEdits(base, [{ city: 'zz', key: 'A', champ: { x: 0, z: 0 } }])[0] === C, 'no edit for a city = the same object')
const movedA = applyDistrictEdits(base, [{ city: 'c', key: 'A', seeds: [[20, 0]] }])[0]
ok(districtAt(C, 10, 0)?.key === 'B' && districtAt(movedA, 10, 0)?.key === 'A', 'a moved seed moves the line: (10,0) goes from B to A')
ok(movedA.districts[1] === C.districts[1], 'the unedited district is the same object')
ok(applyDistrictEdits(base, [{ city: 'c', key: 'A', seeds: [[20, 0], [30, 0]] }])[0] === C, 'a seeds list of the wrong length is ignored (a stale edit never reshapes)')
const far = applyDistrictEdits(base, [{ city: 'c', key: 'B', seeds: [[500, 0]], champ: { x: 0, z: 400 } }])[0]
ok(Math.hypot(far.districts[1].seeds[0][0], far.districts[1].seeds[0][1]) <= 99 && far.districts[1].champ.z === 99, 'points pulled back inside the ring')
ok(inRingPt(C, 3, 4).x === 3 && inRingPt(C, 300, 0).x === 99, 'inRingPt: inside stays, outside comes back 1 m in')

// ── the editor's moves ──
let e: DistrictEdits = []
e = moveSeed(e, base, 'c', 'A', 0, 25.4, 1)
ok(e.length === 1 && e[0].seeds?.[0][0] === 25 && !e[0].champ, 'moveSeed writes the whole seeds list for that district')
e = moveChamp(e, base, 'c', 'A', -60, 10)
ok(e.length === 1 && e[0].seeds?.[0][0] === 25 && e[0].champ?.x === -60, 'moveChamp adds the champion to the same edit')
ok(moveSeed(e, base, 'c', 'A', 5, 0, 0) === e && moveSeed(e, base, 'c', 'Q', 0, 0, 0) === e && moveChamp(e, base, 'zz', 'A', 0, 0) === e, 'a bad district / seed index changes nothing')
const twoSeed: City = { ...C, districts: [{ key: 'A', seeds: [[-50, 0], [-50, 50]], champ: { x: -50, z: 0 } }, C.districts[1]] }
let e2 = moveSeed([], [twoSeed], 'c', 'A', 1, -40, 40); e2 = moveSeed(e2, [twoSeed], 'c', 'A', 0, -70, 0)
ok(JSON.stringify(e2[0].seeds) === '[[-70,0],[-40,40]]', 'a second move keeps the first (moves stack on the draft, not the bake)')
ok(resetDistrict(e, 'c', 'A').length === 0 && resetDistrict(e, 'c', 'B').length === 1, 'reset drops only that district')

// ── the map's lines ──
const eC = districtEdges(C, 10), eM = districtEdges(movedA, 10)
ok(eC.length > 0 && eC.every(([x1, , x2]) => x1 === x2 && Math.abs(x1) < 0.001), `the A|B line stands at x = 0 (${eC.length} segments)`)
ok(eM.length > 0 && eM.every(([x1]) => Math.abs(x1 - 35) <= 5), 'moved: the line walks to the new midpoint (x = 35)')
ok(districtEdges(BRIGHTSTEAD_CITY, 20).length > 100, 'Brightstead draws its lines')

// ── THE GAME'S READ: a published layer -> wilds-edits' cleaner -> the cities -> the zone model ──
const live = cleanDistrictEdits(L)   // wilds-edits.ts fetchLayer runs this same cleaner on the published file
const cities = applyDistrictEdits(CITIES, live)
const cId = districtId('brightstead', 'C')
const zones: WildsNode[] = [{ id: 'z0,0', tile: 't0', biome: 'meadow' as unknown as WildsNode['biome'], x: -600, z: -100, i: 0, j: 0 }]
const mBake = zoneModel(zones, CITIES, [], () => 'z0,0'), mLive = zoneModel(zones, cities, [], () => 'z0,0')
ok(mBake.districts.find(d => d.id === cId)?.x === -585 && mLive.districts.find(d => d.id === cId)?.x === -600 && mLive.districts.find(d => d.id === cId)?.z === -100, 'the game: the published champion spot is where district C\'s node stands')
ok(districtIdAt(CITIES, -1030, 60) !== cId && districtIdAt(cities, -1030, 60) === cId, "the game: the published seed moves the line (-1030,60 leaves Plantainbank for C)")
ok(cities.length === CITIES.length && cities.every((c, i) => c.id === CITIES[i].id && c.districts.length === CITIES[i].districts.length), 'ids and counts never change: a save keeps meaning the same districts')

// ── wiring (source reads: the page, the fetch and the editor use this module) ──
const src = (p: string) => readFileSync(join(__dirname, p), 'utf8')
const page = src('page.tsx'), we = src('wilds-edits.ts'), ed = src('../../dev/editors/TerrainEditor.tsx')
ok(/districts: cleanDistrictEdits\(j\)/.test(we) && /DISTRICTS = l\.districts/.test(we), 'wilds-edits: the live fetch cleans and keeps `districts`')
ok(/applyDistrictEdits\(BAKED_CITIES, e\)/.test(page) && (page.match(/BAKED_CITIES/g) ?? []).length === 2 && !/[^_]CITIES[,)]/.test(page.replace(/BAKED_CITIES/g, '')) && (page.match(/liveCities\(\)/g) ?? []).length >= 7, 'page: every city read goes through liveCities() (the bake only inside it)')
ok(/L\.districts = distsRef\.current/.test(ed) && /setDists\(b\.draft\.districts/.test(ed), 'editor: the draft loads and saves `districts`')

console.log(`district-edits.test: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
