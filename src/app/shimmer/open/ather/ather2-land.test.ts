// BETA M396 s1 (redo): the v2 Ather map switch (wilds-base.ts) + the landmass it reads (public/open/ather2, tools/worldmap/m396/
// bake_ather2.py + index_ather2.ts) + its 6 zone regions (regions.json, read through bands.ts).
// Run: npx tsx src/app/shimmer/open/ather/ather2-land.test.ts
import { readFileSync, existsSync } from 'fs'
import { createHash } from 'crypto'
import { join } from 'path'
import { WILDS_BASE, ATHER2_BASE, wildsBase, ather2FromUrl, wilds1FromUrl, wildsEditsName, wildsEditsUrl, wildsRelief, v2Spot } from './wilds-base'
import { parseWilds, BIOME, type WildsMeta } from './wilds'
import { GREG_WAYMARK } from './waymarks'
import { GLADE_ANCHOR } from './moonwell'
import { ATC, ATC_LEVEL_Y } from './lingston'
import { parseBands, bandAt, bandsFromUrl, bandsUrlFor, REGIONS_URL } from './bands'
import { isBuilderMap } from '../../world/builder'
import { isCacheableAsset } from '../../../../lib/sw-source'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const ROOT = process.cwd(), V1 = join(ROOT, 'public/open/wilds'), V2 = join(ROOT, 'public/open/ather2')
const sha = (p: string) => createHash('sha256').update(readFileSync(p)).digest('hex')

// 1. the switch (M396 s2 SWAP, was 'v2 behind ?ather2=1'): v2 is the default Wilds (no flag, and in node); the old map only under
//    ?wilds1=1 (a one-cycle fallback)
ok(ather2FromUrl('') && ather2FromUrl('?ather2=1') && ather2FromUrl('?ather2=0') && ather2FromUrl('?wilds2=1') && ather2FromUrl('?wilds1=0') && !ather2FromUrl('?wilds1=1') && !ather2FromUrl('?a=b&wilds1=1'), 'v2 by default; only ?wilds1=1 leaves it')
ok(wilds1FromUrl('?wilds1=1') && !wilds1FromUrl('') && !wilds1FromUrl('?wilds1=true'), 'the fallback is ?wilds1=1 only')
ok(wildsBase('') === '/open/ather2' && wildsBase('?bands=1') === '/open/ather2' && wildsBase('?wilds1=1') === '/open/wilds' && wildsBase() === ATHER2_BASE, 'wildsBase: v2 by default (and in node), v1 under ?wilds1=1')
ok(wildsEditsName(ATHER2_BASE) === 'ather2' && wildsEditsName(WILDS_BASE) === 'wilds' && wildsEditsName() === 'ather2', 'the edit layer follows the base (default = the v2 layer; the old map keeps world/wilds-edits.json)')
ok(wildsEditsUrl('wilds') === '/shimmer/open/wilds-edits' && wildsEditsUrl() === '/shimmer/open/wilds-edits?map=ather2' && wildsEditsUrl('ather2') === '/shimmer/open/wilds-edits?map=ather2', 'v1 keeps its exact layer URL; v2 (the default) reads its own')
ok(wildsRelief(WILDS_BASE) && !wildsRelief(ATHER2_BASE), 'the M16 relief applies to v1 only (v2 bakes its own)')
ok(isBuilderMap('ather2') && isBuilderMap('wilds'), 'the World Builder knows the v2 map')
ok(isCacheableAsset('/open/ather2/first-wilds.bin', '') && !isCacheableAsset('/open/ather2/tiles.json', ''), 'the service worker caches v2 tiles, not its index')
const greg = { tile: 'first-wilds', x: -300, z: 300 }, spot = { tile: 'w-9_9', x: -9000, z: 9000 }
ok(v2Spot(true, spot, false, greg) === greg && v2Spot(true, spot, true, greg) === spot && v2Spot(false, spot, false, greg) === spot, 'v2: off-land spot -> Greg; on land kept; flag off: always the spot')
// the region raster rides the bands reader (M396 s2: the ?bands=1 climate bands are gone): regions.json on the v2 Wilds, nothing on ?wilds1=1
ok(bandsFromUrl('') && bandsFromUrl('?bands=1') && !bandsFromUrl('?wilds1=1'), 'the regions load on the v2 Wilds, not on the old-map fallback')
ok(bandsUrlFor('') === REGIONS_URL && bandsUrlFor('?bands=1') === REGIONS_URL, 'the only raster is the v2 regions')
ok(!existsSync(join(ROOT, 'public/open/wilds/bands.json')) && !existsSync(join(ROOT, 'public/open/wilds/athercret-s1.json')), 'the bands map + its athercret paving are removed (M396 s2)')

// 2. flag-off digest: the v1 tiles are byte for byte what shipped before M396
ok(sha(join(V1, 'tiles.json')) === 'a3d2625f4a42ec290e049f164ad01b2098e2157e206b30167d7b1566f9e78336', 'v1 tiles.json unchanged')
ok(sha(join(V1, 'first-wilds.bin')) === 'b3d0293ed38771746adc935f89bfb84ee3d8ec27ae54b29744b5dd42eab5f4ec', 'v1 first-wilds.bin unchanged')
ok(sha(join(V1, 'first-wilds.biome')) === '48296f61c66db611d809777aacf8ff16185b8f8b56efa30be0bfca9380291bb8', 'v1 first-wilds.biome unchanged')

// 3. the tiles (recomputed here from the raw files, not from the bake's own stats)
const idx = JSON.parse(readFileSync(join(V2, 'tiles.json'), 'utf-8')) as { v: number; tileM: number; tiles: { name: string; tx: number; ty: number; land: number; nodes: { zone?: string }[] }[] }
ok(idx.v === 1 && idx.tileM === 1000 && idx.tiles.length >= 40, `v2 index: ${idx.tiles.length} 1 km tiles`)
ok(idx.tiles.every(t => t.name === (t.tx === 0 && t.ty === 0 ? 'first-wilds' : `w${t.tx}_${t.ty}`)), 'v1 tile naming (0,0 = first-wilds)')
ok(idx.tiles.every(t => ['json', 'bin', 'biome'].every(e => existsSync(join(V2, `${t.name}.${e}`)))), 'every v2 tile has its .json/.bin/.biome')
const byKey = new Map(idx.tiles.map(t => [`${t.tx},${t.ty}`, t]))
const cache = new Map<string, { meta: WildsMeta; dm: Int16Array; bio: Uint8Array }>()
const load = (name: string) => {
  let c = cache.get(name); if (c) return c
  const meta = JSON.parse(readFileSync(join(V2, `${name}.json`), 'utf-8')) as WildsMeta, b = readFileSync(join(V2, `${name}.bin`)), bio = readFileSync(join(V2, `${name}.biome`))
  c = { meta, dm: new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), bio: new Uint8Array(bio) }; cache.set(name, c); return c
}
const hAt = (x: number, z: number) => {
  const tx = Math.floor((x + 500) / 1000), ty = Math.floor((z + 500) / 1000), t = byKey.get(`${tx},${ty}`); if (!t) return -99
  const { dm } = load(t.name), i = Math.round((x - tx * 1000 + 500) / 4), j = Math.round((z - ty * 1000 + 500) / 4)
  return dm[j * 251 + i] / 10
}
// land area + bounding box (4 m cells; the plan: 36.0 km2, 10.6 x 6.0 km)
let landCells = 0, xmin = 1e9, xmax = -1e9, zmin = 1e9, zmax = -1e9, hmin = 1e9, hmax = -1e9
for (const t of idx.tiles) {
  const { dm } = load(t.name)
  for (let j = 0; j < 250; j++) for (let i = 0; i < 250; i++) {
    const h = (dm[j * 251 + i] + dm[j * 251 + i + 1] + dm[(j + 1) * 251 + i] + dm[(j + 1) * 251 + i + 1]) / 40
    if (h > 0) { landCells++; const x = t.tx * 1000 - 500 + i * 4, z = t.ty * 1000 - 500 + j * 4; xmin = Math.min(xmin, x); xmax = Math.max(xmax, x); zmin = Math.min(zmin, z); zmax = Math.max(zmax, z); hmin = Math.min(hmin, h); hmax = Math.max(hmax, h) }
  }
}
const km2 = landCells * 16 / 1e6
ok(Math.abs(km2 - 36) <= 1.0, `land 36 +- 1 km2 (${km2.toFixed(2)})`)
ok(Math.abs((xmax - xmin) / 1000 - 10.6) <= 0.6 && Math.abs((zmax - zmin) / 1000 - 6.0) <= 0.6, `bbox ~10.6 x 6.0 km (${((xmax - xmin) / 1000).toFixed(1)} x ${((zmax - zmin) / 1000).toFixed(1)})`)
ok(hmax > 40 && hmax < 200, `not flat: relief up to ${hmax.toFixed(1)} m`)
// the fixed places: on land, level ground
const ANCH: Record<string, { x: number; z: number; y: number }> = { greg: { ...GREG_WAYMARK, y: 18.5 }, glade: { ...GLADE_ANCHOR, y: 18.5 }, lingston: { x: ATC.x, z: ATC.z, y: ATC_LEVEL_Y }, brightstead: { x: 450, z: -950, y: 18 } }
for (const [k, a] of Object.entries(ANCH)) for (const [dx, dz] of [[0, 0], [60, 0], [-60, 0], [0, 60], [0, -60]]) ok(Math.abs(hAt(a.x + dx, a.z + dz) - a.y) < 0.05, `${k} +(${dx},${dz}) stands at ${a.y} m (${hAt(a.x + dx, a.z + dz)})`)
// edges meet; land never runs into a missing tile
let seams = 0, bad = 0, cliff = 0
for (const t of idx.tiles) {
  const e = byKey.get(`${t.tx + 1},${t.ty}`), s = byKey.get(`${t.tx},${t.ty + 1}`), A = load(t.name).dm
  if (e) { const B = load(e.name).dm; seams++; for (let j = 0; j < 251; j++) if (A[j * 251 + 250] !== B[j * 251]) bad++ }
  if (s) { const B = load(s.name).dm; seams++; for (let i = 0; i < 251; i++) if (A[250 * 251 + i] !== B[i]) bad++ }
  const edge = (pick: (k: number) => number) => { for (let k = 0; k < 251; k++) if (A[pick(k)] > 0) return true; return false }
  if (!byKey.has(`${t.tx + 1},${t.ty}`) && edge(k => k * 251 + 250)) cliff++
  if (!byKey.has(`${t.tx - 1},${t.ty}`) && edge(k => k * 251)) cliff++
  if (!byKey.has(`${t.tx},${t.ty + 1}`) && edge(k => 250 * 251 + k)) cliff++
  if (!byKey.has(`${t.tx},${t.ty - 1}`) && edge(k => k)) cliff++
}
ok(seams > 60 && bad === 0, `tile edges meet (${seams} seams, ${bad} mismatched vertices)`)
ok(cliff === 0, `no land runs into a missing tile (${cliff} edges)`)
// gentle: the steepest 1% of land cells is walkable grade (< 0.5 rise per metre) everywhere
let steep = 0, cells = 0
for (const t of idx.tiles) {
  const { dm } = load(t.name)
  for (let j = 0; j < 250; j++) for (let i = 0; i < 250; i++) { if (dm[j * 251 + i] <= 5) continue; cells++; if (Math.max(Math.abs(dm[j * 251 + i + 1] - dm[j * 251 + i]), Math.abs(dm[(j + 1) * 251 + i] - dm[j * 251 + i])) / 40 > 0.5) steep++ }
}
ok(steep / cells < 0.005, `gentle hills: ${(100 * steep / cells).toFixed(3)}% of land steeper than 1:2`)
// the game's own parse of Greg's tile, as ?ather2=1 runs it (no relief): meadow, walkable round the stone
{
  const { meta, dm, bio } = load('first-wilds')
  const W = parseWilds(meta, dm, bio, undefined, undefined, false)
  ok(Math.abs(W.heightAt(GREG_WAYMARK.x, GREG_WAYMARK.z) - 18.5) < 1e-3 && W.biomeAt(GREG_WAYMARK.x, GREG_WAYMARK.z) === BIOME.meadow, 'parsed (no relief): Greg stands on meadow at 18.5 m')
}

// 4. the regions: 6, each its plan size, places in the right one, names = canon
const RJ = JSON.parse(readFileSync(join(V2, 'regions.json'), 'utf8')), rg = parseBands(RJ)!
ok(!!rg && rg.ids.length === 6, `6 regions (${rg?.ids.length})`)
const want: Record<string, number> = { meadows: 8.0, trails: 6.5, springs: 5.5, arid: 6.0, thicket: 5.5, caverns: 4.5 }
const n = new Array(10).fill(0); for (const v of rg.data) n[v]++
for (const k of rg.ids) { const z = RJ.zones[String(k)] as string, a = n[k] * rg.cell * rg.cell / 1e6; ok(Math.abs(a - want[z]) <= 0.4, `${rg.names[k]} ${a.toFixed(2)} km2 ~ plan ${want[z]}`) }
const zoneAt = (x: number, z: number) => RJ.zones[String(bandAt(rg, x, z))]
ok(zoneAt(GREG_WAYMARK.x, GREG_WAYMARK.z) === 'meadows' && zoneAt(GLADE_ANCHOR.x, GLADE_ANCHOR.z) === 'meadows' && zoneAt(ATC.x, ATC.z) === 'meadows' && zoneAt(-425, -7) === 'meadows', 'Greg, the Glade, Lingston, Brightstead are in the Spirit Meadows')
for (const k of rg.ids) { const p = rg.labels[k as 1]; ok(!!p && bandAt(rg, p[0], p[1]) === k, `${rg.names[k]}'s label sits inside it`) }
// every city place sits inside its own region (M438 s1: Brightstead exactly at its painted city's plaza (-425,-7))
const cityOf: Record<string, string> = Object.fromEntries(Object.entries(RJ.cities as Record<string, string>).map(([k, c]) => [c, RJ.zones[k]]))
for (const p of rg.places) if (cityOf[p.name]) ok(zoneAt(p.x, p.z) === cityOf[p.name], `${p.name} sits in its region (${zoneAt(p.x, p.z)})`)
ok(rg.places.some(p => p.name === 'Brightstead' && p.x === -425 && p.z === -7), 'Brightstead at its painted city plaza (-425,-7), M438 s1')
ok(Object.keys(cityOf).length === 6 && rg.places.filter(p => cityOf[p.name]).length === 6, 'all six cities placed')
// on-screen words = canon: the region names (forestry.ts ZONE_NAME / glossary) and the six city names (glossary, Magii 9c2f59b)
const GLOSS = '/root/athernyx/CANON/glossary.md'
if (existsSync(GLOSS)) {
  const g = readFileSync(GLOSS, 'utf8').toLowerCase()
  for (const k of rg.ids) ok(g.includes(rg.names[k].replace(/^the /, '').toLowerCase()), `region name "${rg.names[k]}" is canon`)
  for (const c of Object.keys(cityOf)) ok(g.includes(`| **${c.toLowerCase()}** |`), `city "${c}" is a canon glossary entry`)
}
// nodes carry their region's zone (so each region grows its own trees)
const zc: Record<string, number> = {}; for (const t of idx.tiles) for (const nd of t.nodes) zc[nd.zone ?? '?'] = (zc[nd.zone ?? '?'] ?? 0) + 1
ok(Object.keys(want).every(z => (zc[z] ?? 0) > 50) && !zc['?'], `every region has zoned nodes (${JSON.stringify(zc)})`)

console.log(`ather2-land: ${pass} passed, ${fails.length} failed`)
if (fails.length) { for (const f of fails) console.log('  FAIL ' + f); process.exit(1) }
