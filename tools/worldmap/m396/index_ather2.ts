// BETA M396 s1: place every v2 tile's nodes into public/open/ather2/tiles.json (the game's own placeNodes, as index_wilds.ts does
// for v1) and stamp each node's zone from the v2 regions (regions.json `zones`), so zonesOf() gives each region its own trees.
//   npx tsx tools/worldmap/m396/index_ather2.ts   (after bake_ather2.py)
import { readFileSync, writeFileSync } from 'fs'
import { parseWilds, type WildsMeta } from '../../../src/app/shimmer/open/ather/wilds'
import { placeNodes } from '../../../src/app/shimmer/open/ather/nodes'
import { GREG_WAYMARK } from '../../../src/app/shimmer/open/ather/waymarks'
import { parseBands, bandAt } from '../../../src/app/shimmer/open/ather/bands'

const DIR = new URL('../../../public/open/ather2/', import.meta.url).pathname
const idx = JSON.parse(readFileSync(DIR + 'tiles.json', 'utf8'))
const rj = JSON.parse(readFileSync(DIR + 'regions.json', 'utf8')), g = parseBands(rj)!
const zones = rj.zones as Record<string, string>
let total = 0
const count: Record<string, number> = {}
for (const t of idx.tiles) {
  const meta = JSON.parse(readFileSync(DIR + t.name + '.json', 'utf8')) as WildsMeta
  const b = readFileSync(DIR + t.name + '.bin'), bio = readFileSync(DIR + t.name + '.biome')
  const W = parseWilds(meta, new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), new Uint8Array(bio), undefined, undefined, false)
  const safe = t.name === GREG_WAYMARK.tile ? GREG_WAYMARK : { x: 1e9, z: 1e9 }
  t.nodes = placeNodes(W, t.name, safe).map(n => {
    const wx = n.x + t.tx * 1000, wz = n.z + t.ty * 1000
    let r = bandAt(g, wx, wz)
    for (let k = 1; !r && k < 6; k++) for (const [dx, dz] of [[64, 0], [-64, 0], [0, 64], [0, -64]]) { r = bandAt(g, wx + dx * k, wz + dz * k); if (r) break }
    const zone = zones[String(r)] ?? 'meadows'; count[zone] = (count[zone] ?? 0) + 1
    return { id: n.id, biome: n.biome, x: n.x, z: n.z, i: n.i, j: n.j, zone }
  })
  total += t.nodes.length
}
writeFileSync(DIR + 'tiles.json', JSON.stringify(idx))
console.log(`${idx.tiles.length} tiles, ${total} nodes`, count)
