// BETA M396 s3: the v2 Wilds' PATH NETWORK (public/open/ather2/network-s1.json, baked by scripts/bake-wilds-network.mts --base ather2
// + bake-path-profiles + bake-fair-tents, the same tooling as v1): the plan §A3 trunk between Greg, Lingston and the six cities,
// the v1 season's 11 settlements re-sited onto v2 land (same ids, names, biomes), the Thistledown Fair and its tents, all on land.
// Plus relief.ts on v2 (no M16 hills, but the land still meets its roads).
// Run: npx tsx src/app/shimmer/open/ather/ather2-network.test.ts
import { BRIGHTSTEAD_AT, BRIGHTSTEAD_CROSS } from './settlement-gates'
import { readFileSync } from 'fs'
import { join } from 'path'
import { roadField, tentsOf, type Network } from './network'
import { relieve } from './relief'
import { parseWilds, BIOME, type WildsMeta } from './wilds'
import { DIGGER_SURE } from './settlement-folk'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const ROOT = process.cwd(), V1 = join(ROOT, 'public/open/wilds'), V2 = join(ROOT, 'public/open/ather2')
const net = JSON.parse(readFileSync(join(V2, 'network-s1.json'), 'utf8')) as Network
const v1 = JSON.parse(readFileSync(join(V1, 'network-s1.json'), 'utf8')) as Network
const regions = JSON.parse(readFileSync(join(V2, 'regions.json'), 'utf8')) as { places: { id: string; name: string; x: number; z: number }[] }
const CITIES = ['brightstead', 'city-springs', 'city-thicket', 'city-arid', 'city-caverns', 'city-trails']
const at = (id: string) => regions.places.find(p => p.id === id)!

// 1. the settlements: v1's eleven, same ids, names and biomes (their stalls, lots, shop doors key on those), new spots
ok(net.settlements.length === 11 && v1.settlements.length === 11, `11 settlements (got ${net.settlements.length})`)
for (const s of v1.settlements) {
  const n = net.settlements.find(q => q.id === s.id)
  ok(!!n && n.name === s.name && n.biome === s.biome, `${s.id} ${s.name} kept with its name + biome`)
  ok(!!n && (n.x !== s.x || n.z !== s.z), `${s.id} re-sited onto v2`)
  ok(!!n && (n.pads?.length ?? 0) === 5, `${s.id} has its 5 levelled lot pads`)
}
ok(DIGGER_SURE.every(id => net.settlements.some(s => s.id === id)), 'the DIGGER_SURE settlement exists on v2')
for (let a = 0; a < net.settlements.length; a++) for (let b = a + 1; b < net.settlements.length; b++) {
  const p = net.settlements[a], q = net.settlements[b]
  ok(Math.hypot(p.x - q.x, p.z - q.z) >= 900, `${p.name} and ${q.name} at least 900 m apart`)
}
for (const s of net.settlements) for (const c of [...CITIES, 'lingston']) ok(Math.hypot(at(c).x - s.x, at(c).z - s.z) >= 400, `${s.name} 400 m+ off ${c}`)

// 2. one connected network: Greg, Lingston, the six cities and every settlement; the trunk's degrees (plan §A3)
const ids = ['greg', 'lingston', ...CITIES, ...net.settlements.map(s => s.id)]
const adj = new Map(ids.map(i => [i, new Set<string>()]))
for (const p of net.paths) { ok(adj.has(p.a) && adj.has(p.b), `path ${p.a}-${p.b} joins known places`); adj.get(p.a)?.add(p.b); adj.get(p.b)?.add(p.a) }
const seen = new Set(['greg']), todo = ['greg']
while (todo.length) for (const n of adj.get(todo.pop()!) ?? []) if (!seen.has(n)) { seen.add(n); todo.push(n) }
ok(ids.every(i => seen.has(i)), `connected: unreached ${ids.filter(i => !seen.has(i)).join(', ') || 'none'}`)
for (const c of [...CITIES, 'lingston', 'greg', 's1-8', 's1-9', 's1-10']) ok((adj.get(c)?.size ?? 0) >= 2, `${c} has 2+ links (${adj.get(c)?.size})`)
ok(adj.get('greg')!.has('brightstead'), 'the front-door path: Greg -> Brightstead')
ok(adj.get('brightstead')!.has('lingston') && adj.get('lingston')!.has('city-springs'), 'Brightstead -> Lingston -> Wellspire')
const end = (p: Network['paths'][number], id: string) => (p.a === id ? p.pts[0] : p.pts[p.pts.length - 1])
for (const p of net.paths) for (const id of [p.a, p.b]) {
  // M438 s1: the roads' 'brightstead' end is the old crossroads hub (BRIGHTSTEAD_CROSS); the city itself moved into Alex's paint
  const want = id === 'greg' ? { x: -300, z: 300 } : id === 'brightstead' ? BRIGHTSTEAD_CROSS : regions.places.find(q => q.id === id) ?? net.settlements.find(s => s.id === id)!
  const e = end(p, id); ok(Math.hypot(e[0] - want.x, e[1] - want.z) < 1, `${p.a}-${p.b} ends at ${id}`)
}
ok(at('brightstead').x === BRIGHTSTEAD_AT.x && at('brightstead').z === BRIGHTSTEAD_AT.z, `Brightstead's map place = its painted city's plaza (${at('brightstead').x}, ${at('brightstead').z})`)
ok(BRIGHTSTEAD_CROSS.x === 450 && BRIGHTSTEAD_CROSS.z === -950, "the roads' Brightstead hub stays the old crossroads (450, -950)")

// 3. on land: every path point, settlement, tent on a v2 tile, never on water (no bridges on v2)
const index = JSON.parse(readFileSync(join(V2, 'tiles.json'), 'utf8')) as { tiles: { name: string; tx: number; ty: number }[] }
const byXY = new Map(index.tiles.map(t => [`${t.tx},${t.ty}`, t.name]))
const cache = new Map<string, ReturnType<typeof parseWilds>>()
const tileOf = (x: number, z: number) => {
  const tx = Math.floor((x + 500) / 1000), ty = Math.floor((z + 500) / 1000), name = byXY.get(`${tx},${ty}`); if (!name) return null
  if (!cache.has(name)) {
    const meta = JSON.parse(readFileSync(join(V2, `${name}.json`), 'utf8')) as WildsMeta, b = readFileSync(join(V2, `${name}.bin`)), bio = readFileSync(join(V2, `${name}.biome`))
    cache.set(name, parseWilds(meta, new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), new Uint8Array(bio), undefined, undefined, false))
  }
  return { w: cache.get(name)!, lx: x - tx * 1000, lz: z - ty * 1000 }
}
const wet = (x: number, z: number) => { const t = tileOf(x, z); return !t || t.w.biomeAt(t.lx, t.lz) === BIOME.water }
let wetPts = 0, pts = 0
for (const p of net.paths) for (let k = 1; k < p.pts.length; k++) for (let f = 0; f < 1; f += 0.25) {
  const x = p.pts[k - 1][0] + (p.pts[k][0] - p.pts[k - 1][0]) * f, z = p.pts[k - 1][1] + (p.pts[k][1] - p.pts[k - 1][1]) * f
  pts++; if (wet(x, z)) wetPts++
}
ok(pts > 4000 && wetPts === 0, `every path point on dry v2 land (${wetPts} of ${pts} wet)`)
ok(net.settlements.every(s => !wet(s.x, s.z)), 'every settlement on dry land')

// 4. the Thistledown Fair + its tents: pitched, on land, off the hubs
const tents = tentsOf(net)
ok(!!net.fair && tents.length === 7, `the fair + 7 tents (${tents.length})`)
ok(tents.every(t => !wet(t.x, t.z)), 'every tent on dry land')
ok(tents.every(t => [...CITIES, 'lingston'].every(c => Math.hypot(at(c).x - t.x, at(c).z - t.z) >= 400)), 'no tent within 400 m of Lingston or a city')
ok(!!net.fair && Math.hypot(net.fair.x + 300, net.fair.z - 300) >= 1200, 'the big top a walk from Greg')

// 5. the paths carry heights (roadField), and relief.ts on v2 (hills = false) meets them without adding the M16 hills
const rf = roadField(net)
ok(!!rf, 'the v2 bake carries path heights (roadField)')
const p0 = net.paths[0], q = p0.pts[Math.floor(p0.pts.length / 2)]
ok(Math.abs(relieve(q[0], q[1], (q[2] ?? 0) + 3, 0, undefined, rf, false) - (q[2] ?? 0)) < 0.05, 'v2: on a path the ground is the path height')
ok(relieve(-6000, 6000, 12.34, 0, undefined, rf, false) === 12.34, 'v2: far from any road the ground is the raw land (no M16 hills)')
ok(relieve(-6000, 6000, 12.34, 0, undefined, rf, true) !== 12.34, 'v1 (hills on): the M16 relief still applies')

if (fails.length) { console.error(`ather2-network: ${pass} pass, ${fails.length} FAIL\n  ` + fails.join('\n  ')); process.exit(1) }
console.log(`ather2-network: ${pass} pass`)
