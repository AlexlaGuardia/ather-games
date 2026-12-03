// BETA M367 s1 (Alex 12-02 + 12-03 ~15:3x): the CREATIVE TERRAIN PAINT layer. The World Builder's Paint brush sprays which comic
// ground a spot wears (M286 s5 COMIC MIX, ?ground2=comic) into a sparse per-map layer; the comic ground shader reads it.
// One cell = GP_CELL metres (world coords, key "i_j"), one byte packs BOTH layers so the Terrain / Paths toggle can never cross:
//   low 4 bits  = TERRAIN code (0 = procedural, 1..7 = GP_TERRAIN[code - 1])
//   high 4 bits = PATH code    (0 = none,       1    = a path)
// Terrain mode only ever rewrites the low bits, Paths mode only the high bits (paintGround). 0 everywhere = the key is removed
// (mergeEdits' rule), so an erased cell is byte-for-byte the procedural ground again. Rides in the layer as `gpaint`.
// PURE. No three, no React, no DOM (the save route's cleanLayer reads cleanGroundPaint).

export type GroundPaint = Record<string, number>   // "i_j" -> packed code
export const GP_CELL = 2
/** the terrain codes, in order (code = index + 1): the comic grass bands, then the other ground types */
export const GP_TERRAIN = ['light', 'mid', 'dark', 'loam', 'soil', 'sand', 'stone'] as const
export type GpTerrain = typeof GP_TERRAIN[number]
export const GP_PATHS = ['path'] as const
export type GpMode = 'terrain' | 'path'
export const GROUND_PAINT_MAX = 400_000
/** the texture the game builds is at most this many cells a side (4 km at 2 m) */
export const GP_TEX_MAX = 2048
const KEY = /^-?\d{1,6}_-?\d{1,6}$/

export const gpCell = (v: number) => Math.floor(v / GP_CELL)
export const gpKey = (i: number, j: number) => `${i}_${j}`
export const terrainOf = (v: number | undefined) => (v ?? 0) & 0x0f
export const pathOf = (v: number | undefined) => ((v ?? 0) >> 4) & 0x0f
/** a valid packed value: terrain 0..7, path 0..1, not both 0 */
export const isGpCode = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v > 0 && v < 256 && terrainOf(v) <= GP_TERRAIN.length && pathOf(v) <= GP_PATHS.length
/** the GROUND layer (ground-look GROUND: grass 0, loam 1, path 2, stone 3, sand 4, soil 5) a terrain code wears; -1 = procedural */
export function terrainLayer(code: number): number {
  return code <= 0 ? -1 : code <= 3 ? 0 : [1, 5, 4, 3][code - 4] ?? -1
}

/** the cells a dab sets: in `mode` only, to `code` (0 = the eraser, back to procedural for that layer only). `density` (0..1) is
 *  the spray: each cell under the brush takes the dab with that chance (rnd injectable for tests). Returns ONLY the cells whose
 *  packed value changes, with their NEW value (0 = remove the key), so the editor merges it as one undo step. */
export function paintGround(cur: GroundPaint | undefined, x: number, z: number, r: number, mode: GpMode, code: number, density = 1, rnd: () => number = Math.random): GroundPaint {
  const d: GroundPaint = {}, R = Math.max(r, GP_CELL / 2)
  const max = mode === 'terrain' ? GP_TERRAIN.length : GP_PATHS.length
  const c = Math.max(0, Math.min(max, Math.round(code)))
  for (let j = gpCell(z - R); j <= gpCell(z + R); j++) for (let i = gpCell(x - R); i <= gpCell(x + R); i++) {
    const cx = (i + 0.5) * GP_CELL, cz = (j + 0.5) * GP_CELL
    if (Math.hypot(cx - x, cz - z) > R) continue
    if (density < 1 && rnd() >= density) continue
    const k = gpKey(i, j), old = cur?.[k] ?? 0
    const nv = mode === 'terrain' ? (old & 0xf0) | c : (old & 0x0f) | (c << 4)
    if (nv !== old) d[k] = nv
  }
  return d
}

/** junk-proof read of a layer's `gpaint` */
export function cleanGroundPaint(j: unknown): GroundPaint {
  const raw = (j as { gpaint?: unknown } | null)?.gpaint, out: GroundPaint = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  let n = 0
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (n >= GROUND_PAINT_MAX) break
    if (KEY.test(k) && isGpCode(v)) { out[k] = v; n++ }
  }
  return out
}
export const groundPaintCanon = (m: GroundPaint | undefined) => Object.keys(m ?? {}).sort().map(k => [k, m![k]])

/** the layer as a texture's bytes: RGBA, one texel a cell over the painted cells' bounding box (capped at GP_TEX_MAX a side,
 *  cells past it dropped), R = terrain code, G = path code. x0 / z0 = the box's world corner, w / h in cells. null = nothing. */
export function groundPaintTexture(m: GroundPaint): { data: Uint8Array; w: number; h: number; x0: number; z0: number; cell: number } | null {
  let i0 = Infinity, j0 = Infinity, i1 = -Infinity, j1 = -Infinity
  const cells: [number, number, number][] = []
  for (const [k, v] of Object.entries(m)) {
    if (!isGpCode(v)) continue
    const u = k.indexOf('_'), i = +k.slice(0, u), j = +k.slice(u + 1)
    cells.push([i, j, v])
    if (i < i0) i0 = i; if (j < j0) j0 = j; if (i > i1) i1 = i; if (j > j1) j1 = j
  }
  if (!cells.length) return null
  const w = Math.min(GP_TEX_MAX, i1 - i0 + 1), h = Math.min(GP_TEX_MAX, j1 - j0 + 1), data = new Uint8Array(w * h * 4)
  for (const [i, j, v] of cells) {
    const a = i - i0, b = j - j0; if (a >= w || b >= h) continue
    const o = (b * w + a) * 4; data[o] = terrainOf(v); data[o + 1] = pathOf(v); data[o + 3] = 255
  }
  return { data, w, h, x0: i0 * GP_CELL, z0: j0 * GP_CELL, cell: GP_CELL }
}
