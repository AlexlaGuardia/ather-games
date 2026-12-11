// M550 (Alex 12-11 playtest): THE UNCOVERED ZONE'S EDGE ON THE WILDS MAP IS ORGANIC, NOT A BOX.
// An uncovered zone's fold-mist is cut away whole (M235 s1, tile-picture.ts). The zone outlines are straight Voronoi edges
// clipped to the 1 km tile square, so the old hard polygon cut read as a square block in the cloud. The cut now (1) bends each
// edge along a smooth displacement field and (2) is feathered (blurred) like the walked edge. WHAT is revealed is unchanged:
// the same zones, the same states; only the line where the mist stops is drawn as cloud would lie.
//
// ★ THE FIELD IS IN WORLD METRES, never per region or per tile: an edge shared by two zones, or running along a tile seam, bends
// the same way from both sides, so neighbouring cuts meet without slivers. Pure (no canvas): tested in zone-cut.test.ts.

export type Pt = { x: number; z: number }
/** how far an edge may wander from its straight line, metres (M550 s1b: was 26, a 460 m zone kept its square corners) */
export const WARP_M = 70
/** sample spacing along an edge, metres */
export const CUT_STEP_M = 10

/** A smooth deterministic displacement at world (x, z), each axis within ±WARP_M. LOW frequency on purpose (s1b): the swells are
 *  400-700 m long, about a zone's own size, so a zone's four corners are pushed four different ways and the outline stops being
 *  a square; a 200 m ripple keeps a long edge from reading as one smooth arc. The fine ragged edge is cloudBreak's noise. */
export function warpAt(x: number, z: number): Pt {
  const a = 0.5 * Math.sin(x * 0.0091 + z * 0.0043 + 1.3) + 0.32 * Math.sin(x * 0.0037 - z * 0.0121 + 4.1) + 0.18 * Math.sin(x * 0.029 + z * 0.021 + 0.7)
  const b = 0.5 * Math.sin(z * 0.0088 - x * 0.0051 + 2.6) + 0.32 * Math.sin(z * 0.0041 + x * 0.0113 + 5.3) + 0.18 * Math.sin(z * 0.027 - x * 0.024 + 1.9)
  return { x: a * WARP_M, z: b * WARP_M }
}

/** The ring `poly` (tile-local metres) bent along the field: every edge sampled each CUT_STEP_M, each sample moved by warpAt
 *  of its WORLD position (local + (wx, wz), the tile's centre in a frame shared by every tile). Returns tile-local metres. */
export function organicRing(poly: readonly Pt[], wx: number, wz: number, step = CUT_STEP_M): Pt[] {
  const out: Pt[] = []
  for (let k = 0; k < poly.length; k++) {
    const a = poly[k], b = poly[(k + 1) % poly.length]
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / step))
    for (let s = 0; s < n; s++) {
      const x = a.x + (b.x - a.x) * (s / n), z = a.z + (b.z - a.z) * (s / n), d = warpAt(x + wx, z + wz)
      out.push({ x: x + d.x, z: z + d.z })
    }
  }
  return out
}

// ── M550 s1b: THE CLOUD BREAK ──────────────────────────────────────────────────────────────────────────────────────────
// s1's bent + blurred polygon still read as a fuzzy SQUARE (hub 12-11). The cut is now a field, not a shape: the bent rings'
// coverage is blurred WIDE (a corner sits in less coverage than an edge, so the half-way line rounds every corner off), then a
// world-seeded two-octave noise is added and the BREAK_LEVEL line is drawn soft: a ragged cloud edge that dissolves the corners.
// Pure (Float32Array in, Float32Array out), so zone-cut.test.ts rasterises a square zone and measures how box-like it stays.
/** the wide blur that rounds the corners, metres (std dev) */
export const BREAK_ROUND_M = 80
/** how far the ragged noise pushes the edge, in coverage units (an edge's coverage climbs ~0.005 / m at BREAK_ROUND_M) */
export const BREAK_RAG = 0.2
/** half-width of the soft step, coverage units (the feather: ~±25 m of cloud thinning to clear) */
export const BREAK_SOFT = 0.12

/** the coverage level the edge sits at: under 0.5 so the rounded corners give back ground and the zone stays about its size */
export const BREAK_LEVEL = 0.42

const hash2 = (i: number, j: number) => { let h = (i * 374761393 + j * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295 }
function valueNoise(x: number, z: number): number {
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz)
  const a = hash2(i, j), b = hash2(i + 1, j), c = hash2(i, j + 1), d = hash2(i + 1, j + 1)
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1
}
/** the ragged edge's noise at world (x, z), in [-1, 1]: a 90 m billow and a 30 m fringe */
export function breakNoise(x: number, z: number): number {
  return 0.65 * valueNoise(x / 90 + 17.3, z / 90 - 4.1) + 0.35 * valueNoise(x / 30 - 8.7, z / 30 + 21.9)
}
/** A separable gaussian (three box passes) over an M×M field, std dev `sigma` px, outside = 0. In place. */
export function blurField(f: Float32Array, M: number, sigma: number) {
  if (sigma < 0.5) return
  const r = Math.max(1, Math.round(Math.sqrt((12 * sigma * sigma) / 3 + 1) / 2 - 0.5)), tmp = new Float32Array(M), w = 2 * r + 1
  for (let pass = 0; pass < 3; pass++) for (const horiz of [true, false]) for (let line = 0; line < M; line++) {
    const at = (k: number) => horiz ? line * M + k : k * M + line
    for (let k = 0; k < M; k++) tmp[k] = f[at(k)]
    let acc = 0
    for (let k = -r; k <= r; k++) if (k >= 0 && k < M) acc += tmp[k]
    for (let k = 0; k < M; k++) {
      f[at(k)] = acc / w
      const add = k + r + 1, sub = k - r
      if (add < M) acc += tmp[add]
      if (sub >= 0) acc -= tmp[sub]
    }
  }
}
/** The cloud break: `cov` = the bent rings' coverage (0..1) on an M×M grid, `mpp` metres per px, pixel (0,0)'s world point at
 *  (x0, z0). Returns how much mist to erase per px (0..1). Same world point = same answer on every tile (noise + blur are both
 *  world-anchored, the caller pads the grid past the blur's reach), so the tiles still meet without a seam. */
export function cloudBreak(cov: Float32Array, M: number, mpp: number, x0: number, z0: number): Float32Array {
  const f = new Float32Array(cov)
  blurField(f, M, BREAK_ROUND_M / mpp)
  const out = new Float32Array(M * M), lo = BREAK_LEVEL - BREAK_RAG - BREAK_SOFT, hi = BREAK_LEVEL + BREAK_RAG + BREAK_SOFT
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
    const i = y * M + x, c = f[i]
    if (c <= lo) continue
    if (c >= hi) { out[i] = 1; continue }
    const t = (c + BREAK_RAG * breakNoise(x0 + x * mpp, z0 + y * mpp) - (BREAK_LEVEL - BREAK_SOFT)) / (2 * BREAK_SOFT)
    out[i] = t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)
  }
  return out
}
