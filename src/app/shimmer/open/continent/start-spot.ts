// M331: where a NEW keeper's courser starts. The card says "You start on the road out of Ashfeld", so the spot is
// derived from the road NETWORK (what the car drives and nearestRoad reads), never from an Atlas route's points: a
// route starts at the town's map dot, and Ashfeld's square (the network junction) sits 71 m from that dot, so the old
// spot (route pts[1]) was in the fields off every road. Walking the network route out of the square means a road move
// (M327 curves, a town plan) can never strand the start again.
import { routeBetween, type Region } from '../region'

export interface StartSpot { x: number; z: number; yaw: number }

/** How far past the square's rim the courser starts: clear of the pad, on the edge itself. */
export const START_PAST_RIM = 18

/** The point START_PAST_RIM metres beyond `from`'s square along the drivable route to `to`, facing down that road.
 *  yaw convention = the courser's: heading (-sin yaw, -cos yaw). null when the network does not join the two. */
export function startOnRoad(region: Region, from = 'ashfeld', to = 'millbrook'): StartSpot | null {
  const route = routeBetween(region, from, to)
  if (!route || route.pts.length < 2) return null
  const sq = region.meta.network?.junctions.find(j => j.place === from)
  const p0 = route.pts[0]
  const want = (sq ? sq.r : 0) + START_PAST_RIM
  let walked = 0
  for (let k = 1; k < route.pts.length; k++) {
    const [ax, az] = route.pts[k - 1], [bx, bz] = route.pts[k]
    const L = Math.hypot(bx - ax, bz - az)
    if (!L) continue
    // straight-line distance from the square's centre, so a bend right at the mouth cannot leave us on the pad
    const far = Math.hypot(bx - p0[0], bz - p0[1])
    if (walked + L >= want || far >= want || k === route.pts.length - 1) {
      const t = Math.min(1, Math.max(0, (want - walked) / L))
      const x = ax + (bx - ax) * t, z = az + (bz - az) * t
      return { x, z, yaw: Math.atan2(-(bx - ax), -(bz - az)) }
    }
    walked += L
  }
  return null
}

/** The old rule (route pts[1] toward pts[3]): the fallback when a region has no network (old exports). */
export function startOnRoute(region: Region): StartSpot {
  const road = region.meta.roads.find(r => r.from === 'ashfeld' && r.to === 'millbrook') ?? region.meta.roads[0]
  const [ax, az] = road.pts[1], [bx, bz] = road.pts[Math.min(3, road.pts.length - 1)]
  return { x: ax, z: az, yaw: Math.atan2(-(bx - ax), -(bz - az)) }
}
