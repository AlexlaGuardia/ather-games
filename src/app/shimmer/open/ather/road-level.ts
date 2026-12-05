// ── BETA M447 s1 (Alex 12-05: "sculpting the terrain for roads is proving a challenge"): the Build tool's ROADS tab. ──
// Alex drags a road (a polyline of world points); on release the ground under it LEVELS into the draft's tile edits:
//   1. the CENTRE PROFILE: the ground sampled along the line (every ROAD_STEP m), then projected onto the set of profiles whose
//      grade never passes `maxGrade` (rise / run). The projection is the midpoint of the lower and upper grade envelopes
//      (lo_i = min_j g_j + G|s_i - s_j|, hi_i = max_j g_j - G|s_i - s_j|), so the road follows the terrain end to end, never a
//      stair, never steeper than G, and a profile already within G is left exactly as it is (that is what makes it idempotent).
//   2. the CROSS SECTION: a vertex within width/2 + one grid cell of the line takes the profile's height; a vertex in the BANK (up to `bank` m
//      further) is CLAMPED into a band around it that widens with distance (half-width k*e / (1 - e/bank), k = bankSlope), so the
//      bank meets the untouched ground with no step at its rim. A clamp of a clamp is the same clamp: a second pass changes
//      nothing (up to the dm rounding of the bilinear sample).
// Deltas stay within +-EDIT_MAX_DM. PURE: no React, no three, no fetch (road-level.test.ts drives it).

import { EDIT_MAX_DM, type BrushTile, type TileEdits } from './wilds-edits'

export interface RoadOpts { width: number; bank: number; maxGrade: number; bankSlope: number }
export const ROAD_DEFAULTS: RoadOpts = { width: 4, bank: 6, maxGrade: 0.1, bankSlope: 0.5 }
export const ROAD_WIDTHS = [2, 3, 4, 6, 8, 12] as const
export const ROAD_GRADES = [0.05, 0.08, 0.1, 0.15, 0.2] as const
export const ROAD_STEP = 1                     // m between centre samples
export const ROAD_MIN_LEN = 2                  // a click without a drag is not a road
export const ROAD_SMOOTH = 4                   // M456: m each side, the along-road smoothing

type Pt = readonly [number, number]
const clampDm = (v: number) => Math.max(-EDIT_MAX_DM, Math.min(EDIT_MAX_DM, Math.round(v)))

/** the line resampled every `step` m (keeps both ends); s = distance along it */
export function resample(pts: readonly Pt[], step = ROAD_STEP): { x: number; z: number; s: number }[] {
  const out: { x: number; z: number; s: number }[] = []
  if (!pts.length) return out
  let s0 = 0
  out.push({ x: pts[0][0], z: pts[0][1], s: 0 })
  let next = step
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], L = Math.hypot(bx - ax, bz - az)
    while (L > 0 && next <= s0 + L) { const u = (next - s0) / L; out.push({ x: ax + (bx - ax) * u, z: az + (bz - az) * u, s: next }); next += step }
    s0 += L
  }
  if (s0 - out[out.length - 1].s > 1e-6) out.push({ x: pts[pts.length - 1][0], z: pts[pts.length - 1][1], s: s0 })
  return out
}

export const lineLength = (pts: readonly Pt[]) => { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L }

/** the grade-limited profile (see the header): samples with no ground (NaN) take their neighbours' line.
 *  ★ M456 (Alex 12-05 "the road tool made stairs"): BOTH ENDS STAY ON THE GROUND. The grade limit is max(G, the end-to-end grade):
 *  a road dragged up a hill steeper than the setting climbs at the hill's own grade instead of ending in a wall, so a hill built in
 *  several drags joins up with no step. The projection is then clamped into the two cones from the ends (|p - end| <= G' * distance),
 *  which keeps it G'-Lipschitz and puts p[0] / p[n-1] exactly on the ground. */
export function gradeProfile(g: readonly number[], s: readonly number[], G: number): number[] {
  const n = g.length, f = g.map(Number.isFinite)
  if (!f.some(Boolean)) return g.map(() => NaN)
  // fill holes by linear interpolation (ends: nearest finite)
  const h = g.slice()
  for (let i = 0; i < n; i++) if (!f[i]) {
    let a = i - 1; while (a >= 0 && !f[a]) a--
    let b = i + 1; while (b < n && !f[b]) b++
    h[i] = a < 0 ? g[b] : b >= n ? g[a] : g[a] + (g[b] - g[a]) * (s[i] - s[a]) / (s[b] - s[a])
  }
  const L = s[n - 1] - s[0], Ge = L > 0 ? Math.max(G, Math.abs(h[n - 1] - h[0]) / L) : G
  const lo = h.slice(), hi = h.slice()
  for (let i = 1; i < n; i++) { const d = Ge * (s[i] - s[i - 1]); lo[i] = Math.min(lo[i], lo[i - 1] + d); hi[i] = Math.max(hi[i], hi[i - 1] - d) }
  for (let i = n - 2; i >= 0; i--) { const d = Ge * (s[i + 1] - s[i]); lo[i] = Math.min(lo[i], lo[i + 1] + d); hi[i] = Math.max(hi[i], hi[i + 1] - d) }
  return lo.map((v, i) => {
    const m = (v + hi[i]) / 2, a = Ge * (s[i] - s[0]), b = Ge * (s[n - 1] - s[i])
    const cLo = Math.max(h[0] - a, h[n - 1] - b), cHi = Math.min(h[0] + a, h[n - 1] + b)
    return Math.max(cLo, Math.min(cHi, m))
  })
}

/** M456: a moving average along the road (half-window `half` m, shrunk near the ends so they and any straight grade stay put):
 *  takes the kinks out of the projection so a re-levelled staircase reads as one smooth climb. */
export function smoothProfile(p: readonly number[], s: readonly number[], half = ROAD_SMOOTH): number[] {
  const n = p.length
  return p.map((_, i) => {
    const r = Math.min(half, s[i] - s[0], s[n - 1] - s[i]); if (r <= 0) return p[i]
    let a = i, b = i; while (a > 0 && s[i] - s[a - 1] <= r + 1e-9) a--; while (b < n - 1 && s[b + 1] - s[i] <= r + 1e-9) b++
    const k = Math.min(i - a, b - i); let t = 0; for (let j = i - k; j <= i + k; j++) t += p[j]
    return t / (2 * k + 1)
  })
}

/** the bank's clamp half-width at `e` m past the road's edge (0 at the edge, unbounded at the bank's rim) */
export const bankBand = (e: number, bank: number, k: number) => (e <= 0 ? 0 : e >= bank ? Infinity : k * e / (1 - e / bank))

/** Level the ground under a road. Reads the CURRENT edited ground (`heightAt`) and edits; returns the NEW delta of every vertex
 *  it moves, per tile (fold with mergeEdits, as one undo step). Off-land samples are bridged; a line with no ground = {}. */
export function levelRoad(heightAt: (x: number, z: number) => number, tiles: readonly BrushTile[], cur: Record<string, TileEdits | undefined>, pts: readonly Pt[], o: Partial<RoadOpts> = {}): Record<string, TileEdits> {
  const { width, bank, maxGrade, bankSlope } = { ...ROAD_DEFAULTS, ...o }
  const out: Record<string, TileEdits> = {}
  if (pts.length < 2 || lineLength(pts) < ROAD_MIN_LEN) return out
  const S = resample(pts), g = S.map(p => heightAt(p.x, p.z)), sArr = S.map(p => p.s)
  const prof = smoothProfile(gradeProfile(g, sArr, Math.max(0, maxGrade)), sArr)
  if (!prof.every(Number.isFinite)) return out
  const profAt = (s: number) => {   // linear in s
    let lo = 0, hi = sArr.length - 1
    if (s <= 0) return prof[0]; if (s >= sArr[hi]) return prof[hi]
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (sArr[m] <= s) lo = m; else hi = m }
    return prof[lo] + (prof[hi] - prof[lo]) * (s - sArr[lo]) / (sArr[hi] - sArr[lo])
  }
  const hw = width / 2
  // per segment, its expanded box: keep each vertex's NEAREST point on the line (distance + s)
  const segS: number[] = [0]; for (let i = 1; i < pts.length; i++) segS.push(segS[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  for (const t of tiles) {
    // the flat core reaches one grid cell past the road's edge: a point on the road is drawn from its cell's four corners, so the
    // road reads flat across its whole width only when every corner it can draw from sits on the profile
    const core = hw + t.cell, reach = core + bank
    const hx = t.sizeX / 2, hz = t.sizeZ / 2, best = new Map<number, { d: number; s: number }>()
    for (let q = 1; q < pts.length; q++) {
      const [ax, az] = pts[q - 1], [bx, bz] = pts[q], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - reach - t.ox + hx) / t.cell)), i1 = Math.min(t.nx - 1, Math.ceil((Math.max(ax, bx) + reach - t.ox + hx) / t.cell))
      const j0 = Math.max(0, Math.floor((Math.min(az, bz) - reach - t.oz + hz) / t.cell)), j1 = Math.min(t.nz - 1, Math.ceil((Math.max(az, bz) + reach - t.oz + hz) / t.cell))
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = t.ox - hx + i * t.cell, z = t.oz - hz + j * t.cell
        const ur = L2 > 0 ? ((x - ax) * dx + (z - az) * dz) / L2 : 0, u = Math.max(0, Math.min(1, ur))
        const d = Math.hypot(x - (ax + dx * u), z - (az + dz * u)); if (d >= reach) continue
        const k = j * t.nx + i, b = best.get(k)
        // M456: past the first / last point the along-road position runs on (negative / past the end): that ground is left alone
        const us = (q === 1 && ur < 0) || (q === pts.length - 1 && ur > 1) ? ur : u
        if (!b || d < b.d) best.set(k, { d, s: segS[q - 1] + us * Math.sqrt(L2) })
      }
    }
    if (!best.size) continue
    const mine = cur[t.name] ?? {}
    for (const [k, { d, s }] of best) {
      // M456: the profile's ends sit ON the ground, so the ground past them is already the road's continuation. (M447 s1 laid a flat
      // cap there, which on a slope met the next drag with a wall: the stairs.)
      if (s < -1e-6 || s > sArr[sArr.length - 1] + 1e-6) continue
      const i = k % t.nx, j = (k - i) / t.nx, x = t.ox - hx + i * t.cell, z = t.oz - hz + j * t.cell
      const h = heightAt(x, z); if (!Number.isFinite(h)) continue
      const tgt = profAt(s), band = bankBand(d - core, bank, bankSlope)
      const nh = Math.max(tgt - band, Math.min(tgt + band, h))
      if (nh === h) continue
      const was = mine[String(k)] ?? 0, dm = clampDm(was + (nh - h) * 10)
      if (dm !== was) (out[t.name] ??= {})[String(k)] = dm
    }
  }
  return out
}
