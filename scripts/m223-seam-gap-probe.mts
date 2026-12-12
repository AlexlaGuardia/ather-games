// M446 s51 (diagnostic, read-only): WHY does the page grow fewer seam nodes than m223's world model? Builds the model exactly as
// m223-seam-check does (parseWilds with only the node layer), then the game's own parse inputs as ather/page.tsx builds them
// (path network clear + carnival, zone keepOut, painted-path keepOut, Brightstead lot keepOut, voids, terrain edits, water, falls)
// over the live ather2 layer, with two synthetic thickness-4 seams at the check's two spots. Reports per kind which filter drops
// each model node. Only GETs (prod live layer + public tiles). Usage: npx tsx scripts/m223-seam-gap-probe.mts [--url https://ather.games]
import { readFileSync } from 'fs'
const url = process.argv.includes('--url') ? process.argv[process.argv.indexOf('--url') + 1] : 'https://ather.games'
const realFetch = globalThis.fetch
;(globalThis as any).window = { location: { search: '' } }
;(globalThis as any).fetch = (u: string, o?: RequestInit) => realFetch(/^https?:/.test(u) ? u : url + u, o)
const { parseWilds, BIOME } = await import('../src/app/shimmer/open/ather/wilds')
const E = await import('../src/app/shimmer/open/ather/wilds-edits')
const { loadNetwork, clearing, roadField } = await import('../src/app/shimmer/open/ather/network')
const { onCarnivalGround } = await import('../src/app/shimmer/open/ather/carnival')
const { publishedZones, zoneClearRects, zoneKeepOut } = await import('../src/app/shimmer/open/ather/zone-parts')
const { pathKeepOut } = await import('../src/app/shimmer/open/ather/ground-paint')
const { paintedLots, onLot } = await import('../src/app/shimmer/open/ather/city')
const { CITIES } = await import('../src/app/shimmer/open/ather/districts')
const { applyDistrictEdits } = await import('../src/app/shimmer/open/ather/district-edits')
const { makeVoids } = await import('../src/app/shimmer/open/ather/wilds-voids')
const { WILDS_DIR } = await import('./lib/wilds-data.mts')
const D = WILDS_DIR
const idx = JSON.parse(readFileSync(D + 'tiles.json', 'utf8'))
const g = idx.tiles.find((t: any) => t.name === 'first-wilds')
const meta = JSON.parse(readFileSync(D + g.name + '.json', 'utf8')), bin = readFileSync(D + g.name + '.bin')
const dm = new Int16Array(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength)), bio = new Uint8Array(readFileSync(D + g.name + '.biome'))
const zm = new Map(g.nodes.map((n: any) => [`${n.i},${n.j}`, n.zone ?? 'meadows']))
const zoneAt = (i: number, j: number) => (zm.get(`${i},${j}`) ?? 'meadows') as any
const W0 = parseWilds(meta, dm, bio, zoneAt, undefined, false, null, null, null, null, null, null)
// the check's two spots (copied from m223-seam-check.mts)
const dry = (x: number, z: number) => W0.biomeAt(x, z) !== BIOME.water && W0.heightAt(x, z) > meta.waterY + 2
const spots: { x: number; z: number }[] = []
for (let r = 40; r <= 200 && spots.length < 2; r += 20) for (let a = 0; a < 16 && spots.length < 2; a++) {
  const x = -300 + Math.cos(a * Math.PI / 8) * r, z = 300 + Math.sin(a * Math.PI / 8) * r
  let n = 0; for (let u = -16; u <= 16; u += 4) for (let v = -16; v <= 16; v += 4) if (dry(x + u, z + v) && Math.abs(W0.heightAt(x + u + 1, z + v) - W0.heightAt(x + u - 1, z + v)) < 1) n++
  if (n >= 75 && spots.every(s => Math.hypot(s.x - x, s.z - z) > 60)) spots.push({ x, z })
}
console.log('spots', spots.map(s => `${s.x.toFixed(0)},${s.z.toFixed(0)}`).join(' / '))
await E.ensureEdits()
const live = E.nodeZonesLive()
const nodes: Record<string, number> = { ...live }
const TX = g.tx * 1000, TZ = g.ty * 1000
for (const [s, code] of [[spots[0], 34], [spots[1], 44]] as const) {
  const ci = Math.floor((TX + s.x) / 8), cj = Math.floor((TZ + s.z) / 8)
  for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (a * a + b * b <= 4) nodes[`${ci + a}_${cj + b}`] = code
}
// the lib the check uses (must agree with the itemised filters below)
const { gameParseInputs } = await import('./lib/wilds-game-parse.mts')
const GI = await gameParseInputs(url, await (await realFetch(url + '/shimmer/open/wilds-edits?map=ather2', { cache: 'no-store' })).json(), idx)
;(globalThis as any).window = { location: { search: '' } }
;(globalThis as any).fetch = (u: string, o?: RequestInit) => realFetch(/^https?:/.test(u) ? u : url + u, o)
const nw = await loadNetwork()
const clearNet = nw ? clearing(nw) : undefined
const zKO = zoneKeepOut(zoneClearRects(publishedZones(E.zonesJsonLive() as any)))
const pKO = pathKeepOut(E.groundPaintLive, undefined)
const bs = applyDistrictEdits(CITIES, E.districtEditsLive()).find((c: any) => c.id === 'brightstead')
const lots = bs ? paintedLots(E.groundPaintLive(), bs.ring) : null
const lKO = (x: number, z: number) => !!lots && onLot(lots, x, z)
const voids = makeVoids(idx, nw ?? null, [], E.voidEditsLive())
const W1 = parseWilds(meta, dm, bio, zoneAt, undefined, false, null, null, null, null, null, nodes)   // the check's model
const WG = parseWilds(meta, dm, bio, zoneAt, GI.clear, false, GI.roads as any, GI.voids as any, GI.edits(g.name) as any, GI.water(g.name) as any, GI.falls(g.name) as any, nodes, GI.keepOut)   // the game's (the lib)
const old = new Set(W0.crystals.map(c => c.id)), game = new Set(WG.crystals.map(c => c.id))
const near = (c: { x: number; z: number }) => Math.abs(c.x - spots[0].x) < 400 && Math.abs(c.z - spots[0].z) < 400
for (const kind of ['venium', 'eurleen']) {
  const m = W1.crystals.filter(c => c.kind === kind && !old.has(c.id))
  const why: Record<string, number> = {}
  for (const c of m) {
    if (game.has(c.id)) { why.grown = (why.grown ?? 0) + 1; continue }
    const wx = c.x + TX, wz = c.z + TZ
    const r = lKO(wx, wz) ? 'brightstead-lot' : pKO?.(wx, wz) ? 'painted-path' : zKO?.(wx, wz) ? 'zone' : clearNet?.(wx, wz) ? 'path-network' : onCarnivalGround(wx, wz) ? 'carnival' : voids.weight(wx, wz) > 0 ? 'void' : 'other(edits/slope/spacing)'
    why[r] = (why[r] ?? 0) + 1
  }
  const gk = WG.crystals.filter(c => c.kind === kind && !old.has(c.id))
  console.log(`${kind}: model ${m.length} (near spot ${m.filter(near).length}), game ${gk.length} (near ${gk.filter(near).length}) ::`, JSON.stringify(why))
  const cellsOf = (code: number) => Object.entries(nodes).filter(([, v]) => v === code).length
  console.log(`  live layer ${kind} seam cells besides the synthetic: ${Object.values(live).filter(v => v === (kind === 'venium' ? 34 : 44)).length}`, 'all codes in layer:', JSON.stringify(Object.values(live).reduce((a: any, v) => (a[v] = (a[v] ?? 0) + 1, a), {})), cellsOf(0) ? '' : '')
}
process.exit(0)
