// BETA M554: the Glade places Greg's walk to Bonn is built from (greg-walk.ts walkPlan), read off the closed Glade's own layout.
import type { Pt } from '../shared/folk-path'
import { GLADE_FRAME, gladeKeepers, gardenAt, gladeGarden, gladeWhere } from './glade-cluster'
import { gregSpot } from './moonwell-glade'
import { gregFree } from './greg-tour'
import { routeAround } from './obstacles'
import type { WalkPlaces } from './greg-walk'

const P2 = (p: readonly number[] | Pt): Pt => (Array.isArray(p) ? { x: p[0], z: p[1] } : (p as Pt))

export function gregWalkPlaces(from: Pt = gregSpot()): WalkPlaces {
  const f = GLADE_FRAME, bonn = gladeKeepers().find(k => k.id === 'bonn')!
  const roads = f.paths.map(p => p.pts.map(P2))
  const gregRoad = roads[0]   // cluster.ts clusterFrame: gardens[0] = mine = Greg's garden in the Glade
  const bonnRoad = roads.reduce((a, r) => (Math.hypot(r[0].x - bonn.x, r[0].z - bonn.z) < Math.hypot(a[0].x - bonn.x, a[0].z - bonn.z) ? r : a))
  const mist = gardenAt('bonn')
  return {
    from, gregRoad, bonnRoad, middle: f.middle!, bonn: { x: bonn.x, z: bonn.z }, bonnMist: { x: mist.x, z: mist.z }, open: openGround(gregRoad),
    inGarden: (a, b) => routeAround(gregFree, a, b),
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
