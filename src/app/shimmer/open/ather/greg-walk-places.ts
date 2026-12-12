// BETA M554: the Glade places Greg's walk to Bonn is built from (greg-walk.ts walkPlan), read off the closed Glade's own layout.
import type { Pt } from '../shared/folk-path'
import { GLADE_FRAME, gladeKeepers, gardenAt, gladeGarden, gladeWhere } from './glade-cluster'
import { gregSpot } from './moonwell-glade'
import { gregFree } from './greg-tour'
import { routeAround } from './obstacles'
import type { WalkPlaces } from './greg-walk'

const P2 = (p: readonly number[] | Pt): Pt => (Array.isArray(p) ? { x: p[0], z: p[1] } : (p as Pt))

/** M554 (walk 8 N8): how far Greg's line into Bonn's garden keeps off a placed fence piece's middle (m). Her fence's pieces stand
 *  ~1.9 m apart (prod layer 12-12), so FENCE_CLEAR-wide rings round each merge into one band along the rails: he walks beside them,
 *  never on their line (the keeper 4 m behind him came out on the other side of the rails). Fences are drawn, not solid. */
export const FENCE_CLEAR = 1.8
/** clear ground in Bonn's garden: the body fits (`bodyFree`, the walker's own solids) and no fence piece is within FENCE_CLEAR */
export function walkFree(fences: readonly Pt[], bodyFree: (x: number, z: number) => boolean): (x: number, z: number) => boolean {
  return (x, z) => fences.every(f => Math.hypot(f.x - x, f.z - z) >= FENCE_CLEAR) && bodyFree(x, z)
}
/** a stop on the way in that stands on the rails slides BACK along the way in (towards `back`, 0.25 m steps, at most `maxM`) to the
 *  first clear ground, so it stays on the road side of them; p itself when clear, or when nothing on that line is */
export function slideFree(free: (x: number, z: number) => boolean, p: Pt, back: Pt, maxM = 8, step = 0.25): Pt {
  if (free(p.x, p.z)) return p
  const L = Math.hypot(back.x - p.x, back.z - p.z) || 1, ux = (back.x - p.x) / L, uz = (back.z - p.z) / L
  for (let d = step; d <= Math.min(maxM, L) + 1e-9; d += step) { const q = { x: p.x + ux * d, z: p.z + uz * d }; if (free(q.x, q.z)) return q }
  return p
}

/** M554 (walk 8 N7): the clear point nearest p (rings 0.25 m apart out to `maxR`), p itself when clear or when nothing near is.
 *  A check's set-down (gladeAt) stood the keeper inside Hazel's pad wall at Bonn's welcome: half the frame was the wall's face. */
export function nearestFree(free: (x: number, z: number) => boolean, p: Pt, maxR = 6, step = 0.25): Pt {
  if (free(p.x, p.z)) return p
  for (let r = step; r <= maxR + 1e-9; r += step) {
    const n = Math.max(8, Math.ceil((2 * Math.PI * r) / step))
    for (let k = 0; k < n; k++) { const a = (k / n) * 2 * Math.PI, q = { x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r }; if (free(q.x, q.z)) return q }
  }
  return p
}

/** `free` (M554 N8) = walkFree over the Glade's placed pieces: the last stretch to Bonn keeps off her fence (absent = straight, as built) */
export function gregWalkPlaces(from: Pt = gregSpot(), free?: (x: number, z: number) => boolean): WalkPlaces {
  const f = GLADE_FRAME, bonn = gladeKeepers().find(k => k.id === 'bonn')!
  const roads = f.paths.map(p => p.pts.map(P2))
  const gregRoad = roads[0]   // cluster.ts clusterFrame: gardens[0] = mine = Greg's garden in the Glade
  const bonnRoad = roads.reduce((a, r) => (Math.hypot(r[0].x - bonn.x, r[0].z - bonn.z) < Math.hypot(a[0].x - bonn.x, a[0].z - bonn.z) ? r : a))
  const mist = gardenAt('bonn')
  return {
    from, gregRoad, bonnRoad, middle: f.middle!, bonn: { x: bonn.x, z: bonn.z }, bonnMist: { x: mist.x, z: mist.z }, open: openGround(gregRoad),
    inGarden: (a, b) => routeAround(gregFree, a, b),
    ...(free ? { inBonns: { spot: (p: Pt, back: Pt) => slideFree(free, p, back), way: (a: Pt, b: Pt) => routeAround(free, a, b), free } } : {}),
  }
}

/** walk-1 (lark 12-11l "Ground like this could be yours one day"): the first point on his road OPEN_PAST m out of his garden, and
 *  the open Glade ground OPEN_SIDE m off the road there, on the side that is open valley (no garden, not the Green) all the way out */
export const OPEN_PAST = 8, OPEN_SIDE = 10
function openGround(road: readonly Pt[]): { at: Pt; look: Pt } | undefined {
  const out = road.findIndex(p => !gladeGarden(p.x, p.z)); if (out < 0) return undefined
  for (let k = out, run = 0; k + 1 < road.length; k++) {
    if (k > out) run += Math.hypot(road[k].x - road[k - 1].x, road[k].z - road[k - 1].z)
    if (run < OPEN_PAST) continue
    const a = road[k], b = road[k + 1], L = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L
    for (const sg of [1, -1]) if ([6, OPEN_SIDE, 14].every(d => gladeWhere(a.x + nx * d * sg, a.z + nz * d * sg) === 'the valley'))
      return { at: { x: a.x, z: a.z }, look: { x: a.x + nx * OPEN_SIDE * sg, z: a.z + nz * OPEN_SIDE * sg } }
  }
  return undefined
}
