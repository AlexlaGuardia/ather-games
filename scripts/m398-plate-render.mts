// M398 s1: render the plate (plate.ts) of the 3x3 v2 Wilds tiles round a centre tile to a raw RGBA file + time each plate.
// Offline look + the plate's bake time before/after. Run: npx tsx scripts/m398-plate-render.mts <out.rgba> [tx] [ty] [streets=1]
import { readFileSync, writeFileSync } from 'node:fs'
import { parseWilds } from '../src/app/shimmer/open/ather/wilds'
import { atherPlatePixels } from '../src/app/shimmer/open/ather/plate'
const out = process.argv[2], TX = +(process.argv[3] ?? 0), TY = +(process.argv[4] ?? 0), withStreets = process.argv[5] === '1'
const D = 'public/open/ather2/'
const tiles = JSON.parse(readFileSync(D + 'tiles.json', 'utf8')).tiles as { name: string; tx: number; ty: number }[]
const PER = 500, big = new Uint8ClampedArray(PER * 3 * PER * 3 * 4)
let mp: typeof import('../src/app/shimmer/open/ather/map-paint') | null = null, tex: import('../src/app/shimmer/open/ather/map-paint').PaintTex | null = null
if (withStreets) {
  mp = await import('../src/app/shimmer/open/ather/map-paint')
  const L = JSON.parse(readFileSync('src/app/shimmer/world/ather2-edits.json', 'utf8'))
  const { groundPaintTexture } = await import('../src/app/shimmer/open/ather/ground-paint')
  const t0 = performance.now(); tex = groundPaintTexture(L.gpaint); console.log(`paint texture (the 3D ground's own build) ${(performance.now() - t0).toFixed(0)} ms`)
}
const times: number[] = []
for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
  const t = tiles.find(q => q.tx === TX + dx && q.ty === TY + dy); if (!t) continue
  const meta = JSON.parse(readFileSync(D + t.name + '.json', 'utf8')), b = readFileSync(D + t.name + '.bin'), bi = readFileSync(D + t.name + '.biome')
  const W = parseWilds({ ...meta, name: t.name }, new Int16Array(b.buffer, b.byteOffset, b.byteLength / 2), new Uint8Array(bi.buffer, bi.byteOffset, bi.byteLength), undefined, undefined, false)
  const t0 = performance.now(); const P = atherPlatePixels(W); times.push(performance.now() - t0)
  let S: { m: Uint8Array } | null = null
  if (mp && tex) {
    const t1 = performance.now(); S = mp.streetMask(tex, t.tx * 1000, t.ty * 1000, 1000, 1000); console.log(`streets ${t.name} ${(performance.now() - t1).toFixed(0)} ms`) }
  const sp = S ? mp!.streetRGBA({ w: P.w, h: P.h, m: S.m }) : null
  for (let j = 0; j < P.h; j++) for (let i = 0; i < P.w; i++) {
    const o = (j * P.w + i) * 4, O = (((dy + 1) * PER + j) * PER * 3 + (dx + 1) * PER + i) * 4
    for (let c = 0; c < 3; c++) { let v = P.px[o + c]; if (sp && sp[o + 3]) { const a = sp[o + 3] / 255; v = v * (1 - a) + sp[o + c] * a } big[O + c] = v }
    big[O + 3] = 255
  }
}
writeFileSync(out, big)
console.log(`plate ms per tile: ${times.map(t => t.toFixed(0)).join(' ')} (mean ${(times.reduce((a, b) => a + b, 0) / times.length).toFixed(0)})`)
