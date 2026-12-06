// ── MAP POLISH B s1 (BETA M398): the PAINTED TERRAIN of the Ather's maps ────────────────────────────────────────────────────────
// The plate (plate.ts) already washes each Wilds tile in its biome hue with stepped light and contours. On the v2 Wilds (M396) the
// land's hills are long and low (a 30 m rise over half a kilometre), so a slope read over 12 m is a whisper and the fold map, at
// ~5 m a screen pixel, looked flat. This adds the painted half:
//   • HILLSHADE: a real light (north-west, 40 degrees up) on the surface normal, read at TWO scales (the 12 m slope + a 48 m one)
//     and exaggerated, so the hills read at map scale and the banks still read zoomed in.
//   • ELEVATION TINT: the high land lifts toward a pale warm light over its biome hue (the biome hue itself = plate.ts ATHER_HUE,
//     the game's own biome data); the low land keeps its hue.
//   • SHORELINE GLOW: the land's edge along the water warms toward a pale gold, and the water's lip glows (the Ather's water is lit).
//     Distance to the water is a chamfer distance field over the plate's pixels (two passes, baked with the plate).
//   • STREETS: the painted cities' athercret (the World Builder's Paths paint, the published layer's `gpaint`, ground-paint.ts)
//     as pale cloud-stone with a darker kerb, one plate pixel per 2 m paint cell, read off the texture the 3D ground already
//     builds (groundPaintTextureOnce). tile-picture.ts lays it over each tile.
// Everything here is baked ONCE per tile (with the plate, or once per tile per paint layer): no per-frame cost.
// ★ PURE. No DOM, no three: tests run under node (map-paint.test.ts).

import { GP_CELL } from './ground-paint'

/** the light: from the north-west (-x, -z on the maps: north is up), this high above the horizon */
export const LIGHT_ELEV = 40 * Math.PI / 180
/** relief exaggeration: the v2 Wilds' slopes are ~0.05, so the light reads them as if 5x steeper */
export const RELIEF_EXAG = 5
/** how far a fully lit / fully shaded slope moves the hue (the multiplier's bounds) */
export const SHADE_MIN = 0.7, SHADE_MAX = 1.25

/** The hillshade multiplier for a slope (`gx` = rise per metre toward +x, `gz` toward +z). Flat ground = 1. A slope facing the
 *  light (rising away from the north-west) is brighter, one facing away darker; `exag` scales the relief. Lambert on the normal,
 *  normalised to flat. */
export function hillshade(gx: number, gz: number, exag = RELIEF_EXAG): number {
  const nx = -exag * gx, nz = -exag * gz, len = Math.hypot(nx, 1, nz)
  const c = Math.cos(LIGHT_ELEV) / Math.SQRT2, ly = Math.sin(LIGHT_ELEV)
  const d = (nx * -c + ly + nz * -c) / len   // n . l, l = (-c, ly, -c)
  const ratio = Math.max(0, d) / ly
  return Math.max(SHADE_MIN, Math.min(SHADE_MAX, ratio))
}

/** the pale warm light the high land lifts toward, and the height (m above the water) where that lift is full */
export const HIGH_RGB: [number, number, number] = [246, 238, 210]
export const HIGH_FULL_M = 90, HIGH_MAX = 0.26
/** Elevation tint: how far (0..HIGH_MAX) a pixel `y` metres above the water lifts toward HIGH_RGB. Low land 0. */
export const elevLift = (y: number) => Math.max(0, Math.min(1, (y - 8) / (HIGH_FULL_M - 8))) * HIGH_MAX

/** the shoreline glow: the land's edge warms toward SHORE_RGB, the water's lip toward LIP_RGB, fading out over these metres */
export const SHORE_RGB: [number, number, number] = [252, 236, 182]
export const LIP_RGB: [number, number, number] = [208, 238, 246]
export const SHORE_GLOW_M = 16, LIP_GLOW_M = 10
/** 0..1: the glow `d` metres from the shore over `range` metres, eased (1 at the shore, 0 at `range` and beyond) */
export function shoreGlow(d: number, range = SHORE_GLOW_M): number {
  if (!(d >= 0) || d >= range) return 0
  const t = 1 - d / range
  return t * t
}

/** Chamfer distance (in PIXELS) from every pixel to the nearest pixel where `inside[k]` is set. 0 on those pixels; Infinity when
 *  there are none. Two passes (3-4 chamfer scaled to 1 / ~1.41). */
export function distanceField(inside: Uint8Array, w: number, h: number): Float32Array {
  const D = new Float32Array(w * h), INF = 1e9, A = 1, B = Math.SQRT2
  for (let k = 0; k < w * h; k++) D[k] = inside[k] ? 0 : INF
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i; let v = D[k]; if (v === 0) continue
    if (i > 0) v = Math.min(v, D[k - 1] + A)
    if (j > 0) { v = Math.min(v, D[k - w] + A); if (i > 0) v = Math.min(v, D[k - w - 1] + B); if (i < w - 1) v = Math.min(v, D[k - w + 1] + B) }
    D[k] = v
  }
  for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) {
    const k = j * w + i; let v = D[k]; if (v === 0) continue
    if (i < w - 1) v = Math.min(v, D[k + 1] + A)
    if (j < h - 1) { v = Math.min(v, D[k + w] + A); if (i < w - 1) v = Math.min(v, D[k + w + 1] + B); if (i > 0) v = Math.min(v, D[k + w - 1] + B) }
    D[k] = v
  }
  for (let k = 0; k < w * h; k++) if (D[k] >= INF) D[k] = Infinity
  return D
}

// ── THE BAND WASH (M398 s1 follow-up): the zone band's hue over the plate's own light (the canvas 'color' blend, W3C SetLum), on
//    the LAND only: a water pixel keeps the sea's own colour (the band hue turned the east sea teal), its lip glow included.
/** The 'color' blend of one pixel: the band's hue + saturation at the plate's luminance (0..255 in and out, clipped as the spec). */
export function hueOnto(base: readonly number[], band: readonly number[]): [number, number, number] {
  const L = (c: readonly number[]) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]
  const d = L(base) - L(band), c = [band[0] + d, band[1] + d, band[2] + d], l = L(c)
  const n = Math.min(c[0], c[1], c[2]), x = Math.max(c[0], c[1], c[2])
  for (let q = 0; q < 3; q++) {
    if (n < 0) c[q] = l + (c[q] - l) * l / (l - n)
    if (x > 255) c[q] = l + (c[q] - l) * (255 - l) / (x - l)
  }
  return [c[0], c[1], c[2]]
}
/** Alex 12-06: a band whose hue is the SEA's (blue the strongest channel: Twilight Thicket 78,92,140 east of the channel, Mana
 *  Springs 96,178,196) does not wash land: on the map it read as water over plain meadow. Land there keeps its own colour. */
export const seaHued = (r: number, g: number, b: number): boolean => b > g && b > r
/** The plate washed by the band picture (`band` = RGBA at the plate's size; its alpha x `alpha` = how far), skipping every pixel
 *  where `wet[k]` is set (the plate's water: plate.ts). Returns new RGBA; `plate` is untouched. */
export function bandWash(plate: Uint8ClampedArray, band: Uint8ClampedArray, wet: Uint8Array, alpha: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(plate)
  for (let k = 0; k < wet.length; k++) {
    const o = k * 4, a = alpha * band[o + 3] / 255
    if (wet[k] || !a || seaHued(band[o], band[o + 1], band[o + 2])) continue
    const h = hueOnto([plate[o], plate[o + 1], plate[o + 2]], [band[o], band[o + 1], band[o + 2]])
    for (let q = 0; q < 3; q++) out[o + q] = plate[o + q] + (h[q] - plate[o + q]) * a
  }
  return out
}

// ── STREETS (the painted cities' athercret) ────────────────────────────────────────────────────────────────────────────────────
/** pale cloud-stone (athercret is made by processing the clouds) and its kerb */
export const STREET_RGB: [number, number, number] = [232, 228, 214]
export const KERB_RGB: [number, number, number] = [128, 122, 108]
/** The paint layer as the comic ground reads it (ground-paint.ts groundPaintTexture: one texel a cell, G = path code). */
export type PaintTex = { data: Uint8Array; w: number; h: number; x0: number; z0: number; cell: number }
/** The street mask of one tile at `mpp` metres a pixel (the plate's 2 m = one paint cell a pixel): 2 = street, 1 = kerb (a
 *  street's outer ring, one pixel), 0 = none. Read off the SAME texture the 3D ground reads, so the map's streets are the ground's
 *  (a cell past the texture's cap is dropped from both). (ox, oz) = the tile's centre in world metres, sx/sz its size. */
export function streetMask(t: PaintTex | null, ox: number, oz: number, sx: number, sz: number, mpp = GP_CELL): { w: number; h: number; m: Uint8Array; n: number } {
  const w = Math.round(sx / mpp), h = Math.round(sz / mpp), m = new Uint8Array(w * h)
  let n = 0
  if (!t) return { w, h, m, n }
  const x0 = ox - sx / 2, z0 = oz - sz / 2
  // the tile's pixels that fall inside the texture's rectangle only (a tile with no paint costs nothing)
  const ia = Math.max(0, Math.floor((t.x0 - x0) / mpp)), ib = Math.min(w, Math.ceil((t.x0 + t.w * t.cell - x0) / mpp))
  const ja = Math.max(0, Math.floor((t.z0 - z0) / mpp)), jb = Math.min(h, Math.ceil((t.z0 + t.h * t.cell - z0) / mpp))
  for (let j = ja; j < jb; j++) {
    const b = Math.floor((z0 + (j + 0.5) * mpp - t.z0) / t.cell); if (b < 0 || b >= t.h) continue
    for (let i = ia; i < ib; i++) {
      const a = Math.floor((x0 + (i + 0.5) * mpp - t.x0) / t.cell); if (a < 0 || a >= t.w) continue
      if (t.data[(b * t.w + a) * 4 + 1]) { m[j * w + i] = 2; n++ }
    }
  }
  if (!n) return { w, h, m, n }
  // the paint's feathered rim is a spray of loose cells (the ground shader rounds it in 3D): a 3x3 majority smooths it to one edge
  const src = m.slice()
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
    const k = j * w + i
    const c = (src[k - w - 1] + src[k - w] + src[k - w + 1] + src[k - 1] + src[k] + src[k + 1] + src[k + w - 1] + src[k + w] + src[k + w + 1]) >> 1
    const on = c >= 5
    if (on && !src[k]) { m[k] = 2; n++ } else if (!on && src[k]) { m[k] = 0; n-- }
  }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i; if (m[k]) continue
    if ((i > 0 && m[k - 1] === 2) || (i < w - 1 && m[k + 1] === 2) || (j > 0 && m[k - w] === 2) || (j < h - 1 && m[k + w] === 2)) m[k] = 1
  }
  return { w, h, m, n }
}
/** The street mask as RGBA (transparent where there is no street), ready for putImageData. */
export function streetRGBA(s: { w: number; h: number; m: Uint8Array }): Uint8ClampedArray {
  const px = new Uint8ClampedArray(s.w * s.h * 4)
  for (let k = 0; k < s.m.length; k++) {
    const v = s.m[k]; if (!v) continue
    const c = v === 2 ? STREET_RGB : KERB_RGB, o = k * 4
    px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = v === 2 ? 255 : 130
  }
  return px
}
