// ── M319 (audit C1, Alex 11-30: "the lighting in the map so I can tell where the ground [is]"): the World Builder Fly view's
// ground-reading helpers. Pure (no three, no DOM), so the shading and the line overlay are unit tested.
//   slopeShade: a cartographic hillshade baked into the vertex colours (a fixed low sun from the north-west, the map convention),
//     so a slope reads by its brightness even where the scene light is flat on it, plus a touch of darkening with steepness.
//   groundLines: the G overlay, from the DRAWN grid (the same vertices the tile mesh draws, so the lines lie on the ground):
//     a draped grid every GRID_M metres and contour lines every CONTOUR_M metres above the water line (0 = the shore), every
//     MAJOR_EVERY-th one a major contour. Line segments, not meshes: __builderFly.scene() counts meshes only.

export const GRID_M = 32, CONTOUR_M = 10, MAJOR_EVERY = 5, LINE_LIFT = 0.6
/** the hillshade sun: azimuth from +x toward +z (north-west of the map = -x, -z), elevation above the horizon */
export const SUN_AZ = Math.PI * 1.25, SUN_EL = (35 * Math.PI) / 180
const SUN: [number, number, number] = [Math.cos(SUN_EL) * Math.cos(SUN_AZ), Math.sin(SUN_EL), Math.cos(SUN_EL) * Math.sin(SUN_AZ)]
/** the shade on flat ground; a slope turned to the sun goes above it, one turned away below */
export const FLAT_SHADE = 0.66 + 0.6 * SUN[1]
/**
 * the brightness factor for a unit ground normal (nx, ny, nz): 0.66 + 0.6 * max(0, n . sun), times a steepness darkening
 * (1 - 0.1 * (1 - ny)). Flat = ~1.0; a 45 deg face to the sun = ~1.2 x; the same face away = ~0.64 x. (The first cut, 0.5 + 0.7,
 * put shade faces at ~0.5 x in sRGB, and with the scene light on top they read near black on prod: builder-ground-check p10 34-40.)
 */
export function slopeShade(nx: number, ny: number, nz: number): number {
  const d = Math.max(0, nx * SUN[0] + ny * SUN[1] + nz * SUN[2])
  return (0.66 + 0.6 * d) * (1 - 0.1 * (1 - Math.max(0, Math.min(1, ny))))
}

export interface GroundLines { grid: Float32Array; contour: Float32Array; major: Float32Array }
/**
 * P = the drawn positions (x, y, z per vertex, row-major cols x rows, as TileMesh lays them out).
 * hole(i, j) = the quad at column i, row j is not drawn (void). waterY = the sea level (contour 0).
 */
export function groundLines(P: ArrayLike<number>, cols: number, rows: number, waterY: number, hole?: (i: number, j: number) => boolean): GroundLines {
  const grid: number[] = [], contour: number[] = [], major: number[] = []
  const X = (v: number) => P[v * 3], Y = (v: number) => P[v * 3 + 1], Z = (v: number) => P[v * 3 + 2]
  const onLine = (c: number) => { const m = ((c % GRID_M) + GRID_M) % GRID_M; return m < 0.01 || GRID_M - m < 0.01 }
  const seg = (out: number[], v: number, w: number) => out.push(X(v), Y(v) + LINE_LIFT, Z(v), X(w), Y(w) + LINE_LIFT, Z(w))
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
    if (hole?.(i, j)) continue
    const a = j * cols + i, b = a + 1, d = a + cols, c = d + 1   // a b on row j, d c on row j + 1
    // the grid: a quad's top edge on a grid line of z, its left edge on a grid line of x (and the last row / column close it)
    if (onLine(Z(a))) seg(grid, a, b)
    if (onLine(X(a))) seg(grid, a, d)
    if (j === rows - 2 && onLine(Z(d))) seg(grid, d, c)
    if (i === cols - 2 && onLine(X(b))) seg(grid, b, c)
    // contours (marching squares on the quad's four corners)
    const ha = Y(a) - waterY, hb = Y(b) - waterY, hc = Y(c) - waterY, hd = Y(d) - waterY
    const lo = Math.min(ha, hb, hc, hd), hi = Math.max(ha, hb, hc, hd)
    if (hi - lo < 1e-6) continue
    for (let k = Math.ceil(lo / CONTOUR_M); k * CONTOUR_M <= hi; k++) {
      const L = k * CONTOUR_M; if (L < 0) continue   // under the sea: no contours
      const pts: number[] = []
      const edge = (v: number, w: number, hv: number, hw: number) => {
        if ((hv >= L) === (hw >= L)) return
        const t = (L - hv) / (hw - hv)
        pts.push(X(v) + (X(w) - X(v)) * t, L + waterY + LINE_LIFT, Z(v) + (Z(w) - Z(v)) * t)
      }
      edge(a, b, ha, hb); edge(b, c, hb, hc); edge(c, d, hc, hd); edge(d, a, hd, ha)
      const out = k % MAJOR_EVERY === 0 ? major : contour
      if (pts.length >= 6) out.push(...pts.slice(0, 6))
      if (pts.length >= 12) out.push(...pts.slice(6, 12))   // a saddle: two segments
    }
  }
  return { grid: new Float32Array(grid), contour: new Float32Array(contour), major: new Float32Array(major) }
}
