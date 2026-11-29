// 11-29 (world-wildspond-bug): the Wilds' painted ponds sit OVER their painted cells and ABOVE the ground the game draws.
//   npx tsx src/app/shimmer/open/ather/wilds-ponds-ground.test.ts
// Reads the published layer (src/app/shimmer/world/wilds-edits.json: Alex's height edits + water) and each watered tile's export
// (public/open/wilds), parses the tile as the game does (relief + the edit layer), builds the sheet wilds-scene draws
// (pondSheet + wildsPondGrid) and checks: (1) every sheet vertex is a corner of a painted wet cell, at that cell's level minus the
// drop; (2) at 16 points per wet cell, the water stands above the drawn terrain (chunkGeometry's two triangles per cell) for at
// least MIN_SEEN of the points per tile, and for w0_1 (the pond the M289 shots aim at) for all of them. A wet cell is one whose
// level stands above its LOWEST corner, so a shore cell's sheet may dip under a higher corner: hence a share, not every point.
// ⚠ Alex's data: a re-sculpt that buries a pond turns this red on purpose (the water would be invisible in the game).
import { readFileSync } from 'fs'
import { join } from 'path'
import { parseWilds, type WildsMeta } from './wilds'
import * as THREE from 'three'
import { pondSheet, pondSheetArrays, wildsPondGrid } from './pond-sheet'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const MIN_SEEN = 0.75

const root = process.cwd()
const layer = JSON.parse(readFileSync(join(root, 'src/app/shimmer/world/wilds-edits.json'), 'utf8')) as { tiles?: Record<string, Record<string, number>>; water?: Record<string, Record<string, number>> }
const watered = Object.keys(layer.water ?? {})
ok(watered.includes('w0_1'), `the layer paints water on w0_1 (tiles with water: ${watered.join(', ')})`)

for (const name of watered) {
  const base = join(root, 'public/open/wilds', name)
  const meta = JSON.parse(readFileSync(base + '.json', 'utf8')) as WildsMeta
  const bin = readFileSync(base + '.bin'), bio = readFileSync(base + '.biome')
  const dm = new Int16Array(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength))
  const W = parseWilds(meta, dm, new Uint8Array(bio), undefined, undefined, true, null, null, layer.tiles?.[name] ?? null, layer.water![name], null, null)
  const cells = W.ponds ?? []
  if (!cells.length) continue
  const { nx, cell, sizeX, sizeZ } = W.meta, hx = sizeX / 2, hz = sizeZ / 2, g = wildsPondGrid(W.meta)
  const drawn = (x: number, z: number) => {   // the terrain as wilds-scene chunkGeometry draws it
    const fi = (x + hx) / cell, fj = (z + hz) / cell, i = Math.min(nx - 2, Math.floor(fi)), j = Math.floor(fj), u = fi - i, v = fj - j
    const h = (a: number, b: number) => W.h[b * nx + a], y00 = h(i, j), y10 = h(i + 1, j), y01 = h(i, j + 1), y11 = h(i + 1, j + 1)
    return u >= v ? y00 + u * (y10 - y00) + v * (y11 - y10) : y00 + v * (y01 - y00) + u * (y11 - y01)
  }
  // (1) the sheet lies over the painted cells, in the tile's own frame
  const corners = new Map<string, Set<number>>()
  for (const c of cells) for (const [di, dj] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const k = `${c.i + di},${c.j + dj}`; let s = corners.get(k); if (!s) corners.set(k, s = new Set()); s.add(c.y) }
  const { pos } = pondSheetArrays(cells, g)
  let off = 0
  for (let k = 0; k < pos.length; k += 3) {
    const i = Math.round((pos[k] + hx) / cell), j = Math.round((pos[k + 2] + hz) / cell)
    const lv = corners.get(`${i},${j}`)
    if (Math.abs(-hx + i * cell - pos[k]) > 1e-3 || Math.abs(-hz + j * cell - pos[k + 2]) > 1e-3 || !lv || ![...lv].some(y => Math.abs(y - g.drop - pos[k + 1]) < 1e-4)) off++
  }
  ok(pos.length > 0 && off === 0, `${name}: every sheet vertex is a wet cell's corner at its level - drop (${off} of ${pos.length / 3} off)`)
  // (2) the water is above the drawn ground
  let n = 0, seen = 0
  for (const c of cells) for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
    const x = -hx + (c.i + (a + 0.5) / 4) * cell, z = -hz + (c.j + (b + 0.5) / 4) * cell
    n++; if (c.y - g.drop > drawn(x, z)) seen++
  }
  const share = seen / n, need = name === 'w0_1' ? 1 : MIN_SEEN
  ok(share >= need, `${name}: water above the drawn ground at ${(share * 100).toFixed(1)}% of ${n} points (need ${(need * 100).toFixed(0)}%)`)
  // (3) 11-29 (world-pond-cull): three frustum-culls the pond mesh by its geometry's bounding sphere, so that sphere must hold the
  // whole sheet and sit on it (not at the tile origin): a sheet whose verts were moved after the sphere was taken would vanish
  // from the shore. The tile offset is the group's (wilds-scene), so local = what three tests.
  const geo = pondSheet(cells, g)!
  geo.computeBoundingSphere()
  const bs = geo.boundingSphere!, pv = new THREE.Vector3()
  let outside = 0
  for (let k = 0; k < pos.length; k += 3) if (bs.distanceToPoint(pv.set(pos[k], pos[k + 1], pos[k + 2])) > 1e-3) outside++
  const cx = pos.reduce((a, v, k) => (k % 3 === 0 ? a + v : a), 0) / (pos.length / 3), cz = pos.reduce((a, v, k) => (k % 3 === 2 ? a + v : a), 0) / (pos.length / 3)
  ok(outside === 0 && Math.hypot(bs.center.x - cx, bs.center.z - cz) < bs.radius && bs.radius < Math.hypot(sizeX, sizeZ), `${name}: the pond mesh's bounding sphere holds its sheet (${outside} verts outside, centre ${bs.center.x.toFixed(0)},${bs.center.z.toFixed(0)} r ${bs.radius.toFixed(0)})`)
  geo.dispose()
  console.log(`  ${name}: ${cells.length} wet cells, ${pos.length / 3} sheet verts, water above ground at ${(share * 100).toFixed(1)}%`)
}

console.log(`wilds-ponds-ground: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  FAIL', f)
process.exit(fails.length ? 1 : 0)
