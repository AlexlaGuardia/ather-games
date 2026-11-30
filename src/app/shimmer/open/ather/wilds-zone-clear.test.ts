// Run: npx tsx src/app/shimmer/open/ather/wilds-zone-clear.test.ts
// M84 11-30: a published zone clears the Wilds' generated scenery. On a real tile with the game's pipeline, a keep-out rectangle
// (zone-parts.ts zoneKeepOut) round a patch of its trees: no tree, crystal or stone stands inside it, every node outside it is
// exactly the one the plain parse makes (same id, same spot: nothing renumbers), the land is untouched, and no keep-out = the
// plain parse byte for byte (so unpublishing a zone brings the very same trees back).
import { readFileSync } from 'node:fs'
import { parseWilds, type WildsMeta } from './wilds'
import { makeVoids, type IndexLike } from './wilds-voids'
import { withGlade, clearing, roadField, type Network } from './network'
import { makeWorld, zonesOf } from './wilds-world'
import { zoneKeepOut, zoneClearRects } from './zone-parts'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }

const idx = JSON.parse(readFileSync('public/open/wilds/tiles.json', 'utf8'))
const net = withGlade(JSON.parse(readFileSync('public/open/wilds/network-s1.json', 'utf8')) as Network)
const w = makeWorld(idx), clear = clearing(net), roads = roadField(net), voids = makeVoids(idx as IndexLike, net)
// a tile with woods and stone (node-zones.test.ts uses w1_0 as its treed tile)
const name = (idx.tiles as { name: string }[]).some(t => t.name === 'w1_0') ? 'w1_0' : 'first-wilds'
const t = (idx.tiles as { name: string; tx: number; ty: number }[]).find(q => q.name === name)!
const ox = t.tx * 1000, oz = t.ty * 1000
const meta = JSON.parse(readFileSync(`public/open/wilds/${name}.json`, 'utf8')) as WildsMeta
const dm = new Int16Array(readFileSync(`public/open/wilds/${name}.bin`).buffer.slice(0)), bio = new Uint8Array(readFileSync(`public/open/wilds/${name}.biome`))
const parse = (ko?: (x: number, z: number) => boolean) => parseWilds(meta, dm, bio, zonesOf(w, name), clear, true, roads, voids, null, null, null, null, ko)
const A = parse()
ok(A.trees.length > 20 && A.crystals.length > 5, `${name}: the plain parse has trees + crystals (${A.trees.length}, ${A.crystals.length})`)
// a 40 m zone (world coords) centred on the tile's densest 60 m square of nodes
let best = { x: 0, z: 0, n: -1 }
for (let gz = -440; gz <= 440; gz += 40) for (let gx = -440; gx <= 440; gx += 40) {
  const n = [...A.trees, ...A.crystals].filter(q => Math.abs(q.x - gx) < 30 && Math.abs(q.z - gz) < 30).length
  if (n > best.n) best = { x: gx, z: gz, n }
}
const zone = { id: 'zt', x0: best.x + ox - 20, z0: best.z + oz - 20, x1: best.x + ox + 20, z1: best.z + oz + 20, h: 0, prev: {}, tag: null, build: [{ id: 'p', item: 'goldwood_panel_wide', x: 20, z: 20, q: 0 }] }
const rects = zoneClearRects([zone as never]), ko = zoneKeepOut(rects)!
const inside = (q: { x: number; z: number }) => ko(q.x + ox, q.z + oz)
const B = parse(ko)
const nIn = [...A.trees, ...A.crystals].filter(inside).length
ok(nIn >= 5, `the plain parse stands ${nIn} trees/nodes on the zone's ground + margin (the case is real)`)
ok(!B.trees.some(inside) && !B.crystals.some(inside), `with the zone: none stands on its ground + margin (${B.trees.filter(inside).length} trees, ${B.crystals.filter(inside).length} nodes)`)
const key = (q: { id: string; x: number; z: number }) => `${q.id}@${q.x.toFixed(3)},${q.z.toFixed(3)}`
const outA = new Set([...A.trees, ...A.crystals.filter(c => c.kind !== 'stone')].filter(q => !inside(q)).map(key))
const outB = new Set([...B.trees, ...B.crystals.filter(c => c.kind !== 'stone')].filter(q => !inside(q)).map(key))
ok(outA.size === outB.size && [...outA].every(k => outB.has(k)), `every tree + node outside the zone is the plain parse's own (same id, same spot): ${outA.size} vs ${outB.size}`)
let dh = 0; for (let k = 0; k < A.h.length; k++) if (A.h[k] !== B.h[k]) dh++
ok(dh === 0, `the land is untouched (${dh} heights differ)`)
const C = parse(zoneKeepOut([]))
ok(JSON.stringify(C.trees) === JSON.stringify(A.trees) && JSON.stringify(C.crystals) === JSON.stringify(A.crystals), 'no zone (unpublished / rolled back): the very same trees + nodes as before')
console.log(fails ? `\n${fails} FAIL` : '\nall pass')
process.exit(fails ? 1 : 0)
