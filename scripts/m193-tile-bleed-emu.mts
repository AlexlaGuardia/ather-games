// M193 s2 (sprites-M193s2, 2026-12-10): tests the hypothesis "the ground F_TILE sample bleeds a pale line along cell borders"
// (REPEAT-wrapped uTiles + per-cell flips/transposes of f, gradients from the unflipped p). Pure CPU emulation of that sample:
// the mean luminance of a line hugging a cell border vs lines at 19 interior offsets, per layer, at mip LOD 0.5..4.
// Result 12-10: worst border-line excess over the palest interior line = 1.65% of the mean (inside the tiles own row
// variation), so no pale border line. NOTE: the default comic ground (M445) never reads `t` on TOP faces at all; uTiles only
// shows on cliff skirts. Run: npx tsx scripts/m193-tile-bleed-emu.mts
// CPU emulation of F_TILE's sample: per-cell orientation (same hash as the shader), REPEAT wrap, trilinear mips (box, linear space)
import { paintFor, TOP } from '../src/app/shimmer/voxel3d/tex/tiles'
import { MAT } from '../src/app/shimmer/voxel/depth'
const N = 32
const toLin = (v: number) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
const fract = (x: number) => x - Math.floor(x)
// float32-ish hash like GLSL (sin precision differs on GPU; distribution is what matters)
const hash = (cx: number, cy: number) => fract(Math.sin(cx * 127.1 + cy * 311.7) * 43758.5453)
function mips(t: Uint8Array | number[]) {
  let lv: Float64Array = new Float64Array(N * N); for (let i = 0; i < N * N; i++) lv[i] = 0.2126 * toLin(t[i*4]) + 0.7152 * toLin(t[i*4+1]) + 0.0722 * toLin(t[i*4+2])
  const out = [lv]; let s = N
  while (s > 1) { const h = s / 2, nx = new Float64Array(h * h); for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) nx[y*h+x] = (lv[2*y*s+2*x] + lv[2*y*s+2*x+1] + lv[(2*y+1)*s+2*x] + lv[(2*y+1)*s+2*x+1]) / 4; out.push(nx); lv = nx; s = h }
  return out
}
function bil(m: Float64Array, s: number, u: number, v: number) {   // REPEAT
  const x = u * s - 0.5, y = v * s - 0.5, x0 = Math.floor(x), y0 = Math.floor(y), ax = x - x0, ay = y - y0
  const g = (i: number, j: number) => m[(((j % s) + s) % s) * s + (((i % s) + s) % s)]
  return (g(x0,y0)*(1-ax) + g(x0+1,y0)*ax)*(1-ay) + (g(x0,y0+1)*(1-ax) + g(x0+1,y0+1)*ax)*ay
}
function sample(M: Float64Array[], px: number, py: number, lod: number) {
  const cx = Math.floor(px), cy = Math.floor(py); let fx = fract(px), fy = fract(py)
  const o = Math.floor(hash(cx, cy) * 8)
  if (o % 2 === 1) [fx, fy] = [fy, fx]
  if (Math.floor(o / 2) % 2 === 1) fy = 1 - fy
  if (o >= 4) fx = 1 - fx
  const l0 = Math.floor(lod), a = lod - l0, s0 = N >> l0, s1 = Math.max(1, N >> (l0 + 1))
  return bil(M[l0], s0, fx, fy) * (1 - a) + bil(M[Math.min(l0 + 1, M.length - 1)], s1, fx, fy) * a
}
const mats: Record<string, number> = { TOPSOIL: MAT.TOPSOIL, FOREST_LOAM: MAT.FOREST_LOAM, PATH: MAT.PATH, STONE: MAT.STONE, SAND: MAT.SAND, SUBSOIL: MAT.SUBSOIL }
const CELLS = 300, STEP = 0.1
let worst = 0
for (const [name, m] of Object.entries(mats)) {
  const M = mips(paintFor(m, TOP, N))
  const row: string[] = []
  for (const lod of [0.5, 1, 1.5, 2, 2.5, 3, 4]) {
    // a "line" = the mean along x at a fixed py offset inside the cell row; the border line is py = k +- eps
    const lineMean = (off: number) => { let s = 0, n = 0; for (let k = 0; k < 40; k++) for (let x = 0; x < CELLS; x += STEP) { s += sample(M, x + 0.013, k + off, lod); n++ } return s / n }
    const others: number[] = []; for (let i = 1; i < 20; i++) others.push(lineMean(i / 20))
    const mu = others.reduce((a, b) => a + b) / others.length, mx = Math.max(...others)
    const border = Math.max(lineMean(0.0005), lineMean(0.9995))
    const r = border / mu; worst = Math.max(worst, (border - mx) / mu)
    row.push(`lod${lod}:${r.toFixed(3)}(max other ${(mx / mu).toFixed(3)})`)
  }
  console.log(name.padEnd(12), row.join(' '))
}
console.log('worst border-line excess over the palest interior line (fraction of mean):', worst.toFixed(4))
