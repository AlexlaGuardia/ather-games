// BETA M383: dump each Wilds tile's REAL map plate (ather/plate.ts atherPlatePixels) at 10 m/px for sheet.py. npx tsx tools/art/m383/plates.mts <out_dir>
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { parseWilds } from '../../../src/app/shimmer/open/ather/wilds'
import { atherPlatePixels } from '../../../src/app/shimmer/open/ather/plate'
const B = new URL('../../../public/open/wilds', import.meta.url).pathname, OUT = process.argv[2]
mkdirSync(OUT, { recursive: true })
const idx = JSON.parse(readFileSync(`${B}/tiles.json`, 'utf8'))
for (const t of idx.tiles) {
  const meta = JSON.parse(readFileSync(`${B}/${t.name}.json`, 'utf8'))
  const dm = new Int16Array(readFileSync(`${B}/${t.name}.bin`).buffer.slice(0))
  const bio = new Uint8Array(readFileSync(`${B}/${t.name}.biome`))
  const zones = new Map<string, string>(t.nodes.map((n: any) => [`${n.i},${n.j}`, n.zone]))
  const W = parseWilds(meta, dm, bio, ((i: number, j: number) => zones.get(`${i},${j}`) ?? 'meadows') as any, undefined, true)
  const p = atherPlatePixels(W, 10)
  writeFileSync(`${OUT}/${t.tx}_${t.ty}.rgba`, Buffer.from(p.px.buffer)); writeFileSync(`${OUT}/${t.tx}_${t.ty}.json`, JSON.stringify({ w: p.w, h: p.h }))
}
console.log('tiles', idx.tiles.length)
