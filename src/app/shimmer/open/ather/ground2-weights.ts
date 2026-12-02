// M286 s2 (Alex 12-02): the GRASS MIX's weight map, pure (no three, so it unit-tests under tsx).
// Four grass variants share the grass layer: clumps (Alex's pick B), empty (just the green), light (sparse tufts), stones.
// Which one shows where is a per-zone RGBA WEIGHT MAP (R clumps, G empty, B light, A stones; 0-255, summing to ~255) that the
// ground shader reads in world space (ground-look.tsx). This file fills its PROCEDURAL DEFAULT: periodic value noise, so the
// map tiles onto itself with no seam wherever a zone is larger than the map. M367's Creative brush writes into the same bytes.

export const GRASS2_VARIANTS = ['clumps', 'empty', 'light', 'stones'] as const
/** M286 s3 (Alex 12-02: the s2 tufts read as flat LEAVES): three tuft-SHAPE concepts, same mix / green / shader.
 * ?ground2=1 = the s2 strip (leaf tufts); ?ground2=A|B|C = A fine fanned blades, B short dark-root strokes, C mixed heights +
 * seed heads (clumps + light re-rendered, empty + stones = s2's). Anything else = off. */
export function grass2Url(param: string | null | undefined): string | null {
  if (param === '1') return '/open/ground2/grass2.webp'
  const s = (param ?? '').toUpperCase()
  return s === 'A' || s === 'B' || s === 'C' ? `/open/ground2/grass2-${s.toLowerCase()}.webp` : null
}
/** M286 s3b: how much of the ground's vertex tint the grass2 texel takes (F_TILE mixes 0.7 everywhere). A/B/C take less, so
 * the bold tuft contrast is not washed into the vertex colour; ?ground2=1 (s2) keeps 0.7 exactly. */
export function grass2Tint(param: string | null | undefined): number {
  const s = (param ?? '').toUpperCase()
  return s === 'A' || s === 'B' || s === 'C' ? 0.3 : 0.7
}
export type Grass2Variant = typeof GRASS2_VARIANTS[number]
/** Default map: 128 texels over 128 m (1 texel a metre), repeating. */
export const WMAP_RES = 128
export const WMAP_M = 128
/** Bias per variant (softmax score): clumps lead, empty + light patch between, stones rare. */
const BIAS = [0.5, 0.2, 0.25, 0.0]
const SHARP = 3.2

function hash(ix: number, iy: number, seed: number) {
  let h = (ix * 374761393 + iy * 668265263 + seed * 2147483647) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16
  return (h >>> 0) / 4294967296
}
/** Value noise with `cells` lattice cells across [0,1), wrapped, so noise(0,y) == noise(1,y). */
export function periodicNoise(u: number, v: number, cells: number, seed: number) {
  const x = u * cells, y = v * cells, ix = Math.floor(x), iy = Math.floor(y)
  let fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy)
  const w = (i: number) => ((i % cells) + cells) % cells
  const a = hash(w(ix), w(iy), seed), b = hash(w(ix + 1), w(iy), seed), c = hash(w(ix), w(iy + 1), seed), d = hash(w(ix + 1), w(iy + 1), seed)
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy
}

/** The procedural default: RGBA bytes, res x res, rows along z. Same seed, same map. */
export function defaultGrass2Weights(res = WMAP_RES, seed = 286): Uint8Array {
  const out = new Uint8Array(res * res * 4)
  for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) {
    const u = i / res, v = j / res, s = [0, 0, 0, 0]
    for (let k = 0; k < 4; k++) {
      // two octaves: ~16 m patches + ~5 m wobble (the map spans 128 m)
      const n = periodicNoise(u, v, 8, seed + k * 17) * 0.7 + periodicNoise(u, v, 24, seed + k * 31) * 0.3
      s[k] = Math.exp((n - 0.5) * 2 * SHARP + BIAS[k] * SHARP)
    }
    const sum = s[0] + s[1] + s[2] + s[3], o = (j * res + i) * 4
    let left = 255
    for (let k = 0; k < 3; k++) { const b = Math.min(left, Math.round(s[k] / sum * 255)); out[o + k] = b; left -= b }
    out[o + 3] = Math.max(0, left)
  }
  return out
}

/** Which variant leads each texel (for tests + the M367 brush's readout). */
export function dominantShare(w: Uint8Array): number[] {
  const n = w.length / 4, c = [0, 0, 0, 0]
  for (let t = 0; t < n; t++) { let best = 0; for (let k = 1; k < 4; k++) if (w[t * 4 + k] > w[t * 4 + best]) best = k; c[best]++ }
  return c.map(x => x / n)
}
