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

// ── M286 s4a (Alex 12-03 RESET: ground must be the quietest thing on screen): CALM GROUND, ?ground2=calm ──────────────
/** ?ground2=calm (case-free) = the calm ground; anything else leaves it off (today's tiles, or the s2/s3 strips). */
export function groundCalm(param: string | null | undefined): boolean {
  return (param ?? '').toLowerCase() === 'calm'
}
/** The calm ground's only texture: res x res RGBA of periodic value noise, LOW frequency only (a few lattice cells per
 * channel, smoothstepped, so bilinear sampling never shows an edge). R + G = two macro fields (colour patches), B = a mid
 * field, A = the finest (still soft) field. The shader reads each channel on its own turned world scale, so nothing repeats
 * together. 64 px RGBA = 16 KB (+ mips ~21 KB). */
export const CALM_RES = 64
export const CALM_CELLS = [4, 4, 6, 8] as const
export function calmNoise(res = CALM_RES, seed = 4286): Uint8Array {
  const out = new Uint8Array(res * res * 4)
  for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) {
    const u = i / res, v = j / res, o = (j * res + i) * 4
    for (let k = 0; k < 4; k++) {
      const c = CALM_CELLS[k]
      // one octave + a quarter of the next, renormalised to fill 0..255 evenly enough
      const n = periodicNoise(u, v, c, seed + k * 101) * 0.8 + periodicNoise(u, v, c * 2, seed + k * 211) * 0.2
      out[o + k] = Math.max(0, Math.min(255, Math.round(n * 255)))
    }
  }
  return out
}

// ── M286 s5 (Alex 12-03 ~14:2x: "what if we went for a comic book look instead of realism ... very minimal on each tile") ──
/** ?ground2=comic | comicA | comicB (case-free): 0 = the mix (hatch ticks + V tufts + dots), 1 = A hatch ticks only,
 * 2 = B V tufts + dots only. M445 (Alex 12-07): the comic MIX is the DEFAULT ground for everyone (no param = 0), so the
 * published paint layer (streets) shows in 3D. Opt-out = ?ground2=0 | off | tiles (the old tile ground, -1). Any other value
 * = -1 too (calm, the s2/s3 strips, or junk: those modes own their own ground). */
export const GROUND_OFF = ['0', 'off', 'tiles'] as const
export function groundComic(param: string | null | undefined): -1 | 0 | 1 | 2 {
  const s = (param ?? '').toLowerCase()
  if (s === '') return 0
  return s === 'comic' ? 0 : s === 'comica' ? 1 : s === 'comicb' ? 2 : -1
}
/** ?gmarks=<x>: the ink-mark density multiplier for the look sheet's "how many marks?" (default 1, clamped 0..3). */
export function comicDensity(param: string | null | undefined): number {
  const v = param == null || param === '' ? NaN : Number(param)
  return Number.isFinite(v) ? Math.max(0, Math.min(3, v)) : 1
}
/** Share of ground cells that carry one ink mark, per ground layer (grass, loam, path, stone, sand, soil), at density 1.
 * Kept in step with COMIC_MIX in ground-look.tsx (the test reads both). Most cells stay flat colour. */
export const COMIC_DENS = [0.16, 0.1, 0.2, 0.14, 0.1, 0.1] as const
/** Cell size (m) per layer: grass 1.7, path 1.3, the rest 1.5. One mark at most per cell. */
export const COMIC_CELL_M = [1.7, 1.5, 1.3, 1.5, 1.5, 1.5] as const
