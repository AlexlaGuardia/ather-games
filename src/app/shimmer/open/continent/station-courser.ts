// ── BETA M522 (Alex 12-09, walk 2 N1, ruled athernyx 2bb64f6): THE COURSER WAITS AT THE STATION ─────────────────────────
// A newborn walked 1.37 km (~8 min) from the Station to Kael's yard after the course. Now Veyra's pass hands the keys and the
// keeper's own courser stands just outside the Station's front door; act 2 = the DRIVE to the yard. PURE (the page and
// spine-courser.ts place it; station-courser.test.ts proves the spot on the real continent).
import { toW, type HallFrame } from './station-cut'
import type { CourserSpot } from '../shared/spine'

/** the spot, in the hall's frame (station-cut.ts: s along the front toward the LEFT as you face the door, t into the hall): out
 *  in front of the door, a little to its LEFT as you face it, clear of the door's path: the open apron between the Spirit Corner
 *  (front right, from s -2 out) and the smithy (front left, from t -17 out). lark 12-09c's 'It's waiting outside.' names exactly
 *  this: just outside the hall door. (The nearest road is ~40 m off, past those two.) */
export const PARK_S = 5, PARK_OUT = 4
/** how far (m) the spot may be from the front door (the done-check's ~30 m) */
export const STATION_PARK_MAX = 30

/** the Station's front door (the middle of the door gap, on the street side) */
export const stationDoor = (F: HallFrame): { x: number; z: number } => { const [x, z] = toW(F, 0, -F.d / 2); return { x, z } }

/** how far along the yard's GPS trail the nose aims (m): past the apron, on the trail's first leg out of the cut */
export const AIM_ALONG = 20

/** the point `d` metres along a polyline (its end if shorter) */
export function pointAlong(pts: readonly (readonly [number, number])[], d: number): { x: number; z: number } | null {
  if (!pts.length) return null
  let acc = 0
  for (let k = 1; k < pts.length; k++) {
    const [ax, az] = pts[k - 1], [bx, bz] = pts[k], L = Math.hypot(bx - ax, bz - az)
    if (acc + L >= d && L > 0) { const u = (d - acc) / L; return { x: ax + (bx - ax) * u, z: az + (bz - az) * u } }
    acc += L
  }
  const [x, z] = pts[pts.length - 1]; return { x, z }
}

/** where the keeper's courser waits at the Station in act 2: just outside the hall door (PARK_S, PARK_OUT). Its nose: toward the
 *  yard (Alex 12-09 s2 'face the yard': GET IN drives straight off toward the yard marker). The yard lies ~1.35 km straight BEHIND
 *  the hall (through the mountain the Station is cut into), so the nose takes the yard's own GPS trail (the route the quest guide
 *  draws, shared/gps-route.ts): `toward` = the trail's point AIM_ALONG m out. No trail = turned away from the hall, onto the apron. */
export function stationCourserSpot(F: HallFrame, toward?: { x: number; z: number } | null): CourserSpot {
  const [x, z] = toW(F, PARK_S, -F.d / 2 - PARK_OUT)
  // the courser's forward is (-sin yaw, -cos yaw): pointed at `toward`, else +f (out of the hall)
  return { x, z, yaw: toward ? Math.atan2(-(toward.x - x), -(toward.z - z)) : Math.atan2(-F.fx, -F.fz) }
}

/** may the courser be granted at the Station now? act 2 (the pass heard), not granted yet. (A keeper who already owns one, e.g.
 *  an act-2 save from before M522 that wore keys, keeps hers.) */
export const stationGrantDue = (s: { act: number; done: boolean; courser: CourserSpot | null } | null): boolean => !!s && !s.done && s.act === 2 && !s.courser

/** the yard's mailbox once the keys were handed at the Station: no second ring of keys (deliver is idempotent per key; the keys'
 *  delivery is simply left out when the keeper carries them) */
export function yardMailFor<T extends { key: string }>(mail: readonly T[], keysKey: string, carriesKeys: boolean): T[] {
  return carriesKeys ? mail.filter(d => d.key !== keysKey) : [...mail]
}

