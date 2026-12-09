// M384 s4 (12-09): the roving Thistledown Fair is deleted; its contests live in the CARNIVAL's centre tents in Lingston
// (carnival.ts). The old contest checks walked a roving tent: { x, z, yaw } with its door 15 m along yaw (network.ts fairDoor).
// This hands them the carnival's tents in the SAME shape, in world coords, so a check keeps its walk (start 40 m out along yaw,
// walk to the door, press E): door = the tent's real door (carnival.ts), yaw = the direction centre -> door, `no` = the Clash
// bracket the centre tent opens THIS week (fair-events.ts: the tent number its line-up + prize key on), level = that bracket's.
import { carnivalTentsLocal } from '../../src/app/shimmer/open/ather/carnival'
import { atcWorld } from '../../src/app/shimmer/open/ather/lingston'
import { fairWeekNow } from '../../src/app/shimmer/open/ather/fair-events'
import { FAIR_NAME, tentLabel, type Contest, type ClashLevel } from '../../src/app/shimmer/open/ather/network'

export interface HubTent { contest: Contest; level?: ClashLevel; no: number; x: number; z: number; yaw: number; door: { x: number; z: number } }

/** the carnival's three centre tents in world coords; the Clash tent carries this week's bracket */
export function hubTents(now = Date.now()): HubTent[] {
  const wk = fairWeekNow(now)
  return carnivalTentsLocal().map(t => {
    const c = atcWorld(t.x, t.z), d = atcWorld(t.door.x, t.door.z)
    const clash = t.contest === 'clash'
    return { contest: t.contest, ...(clash ? { level: wk.clash.level } : {}), no: clash ? wk.clash.tent : 0, x: c.x, z: c.z, yaw: Math.atan2(d.x - c.x, d.z - c.z), door: d }
  })
}
export const hubTent = (contest: Contest, now = Date.now()) => hubTents(now).find(t => t.contest === contest)!
/** where a keeper stands to press E (the tent's real door) */
export const fairDoor = (t: HubTent) => t.door
/** the door prompt the page shows: 'E · The Thistledown Fair · Clash · Average' */
export const doorPrompt = (t: HubTent) => `E · ${FAIR_NAME} · ${tentLabel(t)}`
export { tentLabel }
