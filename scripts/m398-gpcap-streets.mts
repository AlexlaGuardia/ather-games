// M398 (magi-gpcap 12-06): node-side map proof for the ground-paint size cap. Builds the paint texture off the PUBLISHED ather2
// layer exactly as the game does (groundPaintTexture) and counts the fold map / minimap street pixels (map-paint streetMask) per
// 1 km strip east of x 600. Run: npx tsx scripts/m398-gpcap-streets.mts
import { readFileSync } from 'node:fs'
import { groundPaintTexture, cleanGroundPaint } from '../src/app/shimmer/open/ather/ground-paint'
import { streetMask, type PaintTex } from '../src/app/shimmer/open/ather/map-paint'
const L = cleanGroundPaint(JSON.parse(readFileSync('src/app/shimmer/world/ather2-edits.json', 'utf8')))
const t = groundPaintTexture(L) as PaintTex
console.log(`texture ${t.w}x${t.h} cell ${t.cell} m, ${(t.w * t.h * 4 / 1048576).toFixed(2)} MB, covers x ${t.x0}..${t.x0 + t.w * t.cell}`)
let fail = 0
for (const [x0, x1] of [[600, 1000], [1000, 1504]]) {
  const S = streetMask(t, (x0 + x1) / 2, -290, x1 - x0, 2600)   // ox / oz = the window CENTRE
  let n = 0; for (const v of S.m) if (v === 2) n++
  console.log(`street px x ${x0}..${x1}: ${n}`); if (!n) fail++
}
console.log(fail ? 'FAIL' : 'PASS'); process.exit(fail ? 1 : 0)
