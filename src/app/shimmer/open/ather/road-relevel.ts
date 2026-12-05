// ── BETA M456 (Alex 12-05 "the road tool made stairs ... the loop ... its rough"): RE-LEVEL A PAINTED ROAD. ──
// The M447 s1 leveller baked its stairs into the draft wherever a road was dragged, and a road's line is not kept (only its tile
// edits and its path paint). So the fix for roads already laid reads the line back OFF THE PAINT: Alex clicks a painted road in the
// Build tool's Roads tab, this traces the road through the click (the path cells' longest geodesic within `maxR` of it, smoothed
// toward the middle), and the editor runs the fixed levelRoad along that line, into the DRAFT, as one undo step. Nothing here
// touches a published file.
// PURE: no React, no three, no fetch (road-relevel.test.ts drives it, on a synthetic road and on Alex's published Nyx layer).
import { GP_CELL, gpCell, gpKey, pathOf, type GroundPaint } from './ground-paint'

export const RELEVEL_REACH = 90                 // m from the click the trace may run, each way
export const RELEVEL_SNAP = 3                   // cells: a click this close to a painted road picks it
const SMOOTH_PTS = 2                            // cell centres each side in the line's moving average

type Pt = [number, number]
export interface TracedRoad { pts: Pt[]; width: number; cells: number; length: number }

const isPath = (gp: GroundPaint, i: number, j: number) => pathOf(gp[gpKey(i, j)]) > 0
const N8: readonly [number, number, number][] = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]]

/** Dijkstra over the path cells (8-neighbour, metres) from `src`, never past `maxR` of (cx, cz). Returns dist + pred by key. */
function sweep(gp: GroundPaint, src: string, cx: number, cz: number, maxR: number) {
  const dist = new Map<string, number>([[src, 0]]), pred = new Map<string, string>()
  const heap: [number, string][] = [[0, src]]
  const push = (e: [number, string]) => { heap.push(e); let c = heap.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p } }
  const pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; let c = 0; for (;;) { const l = 2 * c + 1, r = l + 1; let m = c; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m } } return top }
  while (heap.length) {
    const [d, k] = pop(); if (d > (dist.get(k) ?? Infinity)) continue
    const [i, j] = k.split('_').map(Number)
    for (const [di, dj, w] of N8) {
      const ni = i + di, nj = j + dj; if (!isPath(gp, ni, nj)) continue
      if (Math.hypot((ni + 0.5) * GP_CELL - cx, (nj + 0.5) * GP_CELL - cz) > maxR) continue
      const nk = gpKey(ni, nj), nd = d + w * GP_CELL
      if (nd < (dist.get(nk) ?? Infinity)) { dist.set(nk, nd); pred.set(nk, k); push([nd, nk]) }
    }
  }
  return { dist, pred }
}
const farthest = (dist: Map<string, number>) => { let bk = '', bd = -1; for (const [k, d] of dist) if (d > bd || (d === bd && k < bk)) { bk = k; bd = d } return bk }

/** The painted road through (x, z): its centre line (world points, ~GP_CELL apart), its width (painted area / length, 2..12 m),
 *  the cells it read and its length. null = no painted road within RELEVEL_SNAP cells of the click, or one too short to level. */
export function traceRoad(gp: GroundPaint | null | undefined, x: number, z: number, maxR = RELEVEL_REACH): TracedRoad | null {
  if (!gp) return null
  const ci = gpCell(x), cj = gpCell(z)
  let start: string | null = null, sd = Infinity
  for (let dj = -RELEVEL_SNAP; dj <= RELEVEL_SNAP; dj++) for (let di = -RELEVEL_SNAP; di <= RELEVEL_SNAP; di++) {
    if (!isPath(gp, ci + di, cj + dj)) continue
    const d = di * di + dj * dj; if (d < sd) { sd = d; start = gpKey(ci + di, cj + dj) }
  }
  if (!start) return null
  const a = farthest(sweep(gp, start, x, z, maxR).dist)          // one end of the road
  const { dist, pred } = sweep(gp, a, x, z, maxR), b = farthest(dist)   // the other end, and the way back to the first
  const chain: Pt[] = []
  for (let k: string | undefined = b; k; k = pred.get(k)) { const [i, j] = k.split('_').map(Number); chain.push([(i + 0.5) * GP_CELL, (j + 0.5) * GP_CELL]) }
  if (chain.length < 2) return null
  // the geodesic hugs the inside of every bend: a moving average pulls it toward the middle (ends kept)
  const n = chain.length
  const pts: Pt[] = chain.map((p, i) => {
    const k = Math.min(SMOOTH_PTS, i, n - 1 - i); if (!k) return p
    let sx = 0, sz = 0; for (let q = i - k; q <= i + k; q++) { sx += chain[q][0]; sz += chain[q][1] }
    return [sx / (2 * k + 1), sz / (2 * k + 1)]
  })
  let length = 0; for (let i = 1; i < n; i++) length += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
  if (length < 2) return null
  const cells = dist.size
  const width = Math.max(2, Math.min(12, (cells * GP_CELL * GP_CELL) / Math.max(length, 1)))
  return { pts, width: Math.round(width * 2) / 2, cells, length }
}
