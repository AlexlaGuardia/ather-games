// M550 (Alex 12-11 playtest): THE UNCOVERED ZONE'S EDGE ON THE WILDS MAP IS ORGANIC, NOT A BOX.
// An uncovered zone's fold-mist is cut away whole (M235 s1, tile-picture.ts). The zone outlines are straight Voronoi edges
// clipped to the 1 km tile square, so the old hard polygon cut read as a square block in the cloud. The cut now (1) bends each
// edge along a smooth displacement field and (2) is feathered (blurred) like the walked edge. WHAT is revealed is unchanged:
// the same zones, the same states; only the line where the mist stops is drawn as cloud would lie.
//
// ★ THE FIELD IS IN WORLD METRES, never per region or per tile: an edge shared by two zones, or running along a tile seam, bends
// the same way from both sides, so neighbouring cuts meet without slivers. Pure (no canvas): tested in zone-cut.test.ts.

export type Pt = { x: number; z: number }
/** how far an edge may wander from its straight line, metres */
export const WARP_M = 26
/** sample spacing along an edge, metres */
export const CUT_STEP_M = 10

/** A smooth deterministic displacement at world (x, z), each axis within ±WARP_M. Two octaves of crossed sines: long swells
 *  so the line reads as drifting cloud, a shorter ripple so it never reads as a ruler line. */
export function warpAt(x: number, z: number): Pt {
  const a = 0.55 * Math.sin(x * 0.0131 + z * 0.0062 + 1.3) + 0.3 * Math.sin(x * 0.0047 - z * 0.0158 + 4.1) + 0.15 * Math.sin(x * 0.041 + z * 0.029 + 0.7)
  const b = 0.55 * Math.sin(z * 0.0127 - x * 0.0071 + 2.6) + 0.3 * Math.sin(z * 0.0052 + x * 0.0149 + 5.3) + 0.15 * Math.sin(z * 0.038 - x * 0.033 + 1.9)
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
