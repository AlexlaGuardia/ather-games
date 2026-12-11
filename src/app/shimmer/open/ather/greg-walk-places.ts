// BETA M554: the Glade places Greg's walk to Bonn is built from (greg-walk.ts walkPlan), read off the closed Glade's own layout.
import type { Pt } from '../shared/folk-path'
import { GLADE_FRAME, gladeKeepers, gardenAt } from './glade-cluster'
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
    from, gregRoad, bonnRoad, middle: f.middle!, bonn: { x: bonn.x, z: bonn.z }, bonnMist: { x: mist.x, z: mist.z },
    inGarden: (a, b) => routeAround(gregFree, a, b),
  }
}
