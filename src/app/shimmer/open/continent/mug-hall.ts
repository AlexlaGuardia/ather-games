// ── BETA M359: THE KINDLED MUG, OPEN (behind ?mugroom=1, default off). Alex 12-02 walked to the Mug's door and got "closed for now";
// Magii efd99d8: the TABLE IS THE DOOR (the Mug is placed as props, sitting opens the game in place). Pure layout + reach for the
// graybox hall (mug-hall-view.tsx): one tavern room, the Nyx kit's card tables and register-as-bar, the door you came in by. E at a
// table opens the existing queue panel (mug-room.tsx); E at the door walks you back out. One table is YOURS (Alex 12-02 lobby
// idea: a table reserved for the player): a marker only this slice. NOT here: lobbies across Mugs, NPC fill, a real buy-in.
import { mugRoomOn } from './mug-queue'

export const MUG_DOOR_KEY = 'front:kindled-mug'
/** the Kindled Mug's door opens into the hall only behind ?mugroom=1; every other door (and the Mug with the flag off) keeps its panel */
export function mugDoorOpens(key: string | null | undefined, search: string): boolean { return key === MUG_DOOR_KEY && mugRoomOn(search) }

/** the hall in metres: x across, z from the bar (-z) to the door (+z); you stand at eye height */
export const HALL = { w: 14, d: 10, h: 3.4, eye: 1.6 } as const
export interface Spot { x: number; z: number }
/** four card tables (the kit's 'card-table' piece, scaled up for the hall) */
export const MUG_TABLES: readonly Spot[] = [{ x: -3.6, z: -1.4 }, { x: 3.6, z: -1.4 }, { x: -3.6, z: 2.6 }, { x: 3.6, z: 2.6 }]
/** the player's own table (a marker: violet lantern + floor ring) */
export const RESERVED_TABLE = 1
export const TABLE_SCALE = 1.25
/** the tables' footprint you cannot walk through (the piece's stools reach 1.1 m, scaled) */
export const TABLE_BLOCK = 1.1 * TABLE_SCALE + 0.25
export const BAR = { x: 0, z: -4.1, w: 6, d: 0.8 } as const
export const DOOR: Spot = { x: 0, z: HALL.d / 2 }
/** where you stand when you come in, facing the bar (-z) */
export const ENTRY = { x: 0, z: HALL.d / 2 - 2.2, yaw: 0 } as const   // yaw 0 looks down -z (three.js camera)
export const TABLE_REACH = 2.4
export const DOOR_REACH = 1.8

export type HallReach = { kind: 'table'; i: number } | { kind: 'door' } | null
/** what E would open from (x, z): the nearest table in reach, else the door, else nothing */
export function hallReach(x: number, z: number): HallReach {
  let best = -1, bd = Infinity
  MUG_TABLES.forEach((t, i) => { const d = Math.hypot(x - t.x, z - t.z); if (d < bd) { bd = d; best = i } })
  if (best >= 0 && bd <= TABLE_REACH) return { kind: 'table', i: best }
  if (Math.hypot(x - DOOR.x, z - DOOR.z) <= DOOR_REACH) return { kind: 'door' }
  return null
}

/** a step from (x, z) toward (nx, nz), held inside the walls, out of the tables and behind the bar */
export function hallMove(x: number, z: number, nx: number, nz: number): Spot {
  const r = 0.35, xmax = HALL.w / 2 - r, zmax = HALL.d / 2 - r, zmin = BAR.z + BAR.d / 2 + r
  let px = Math.max(-xmax, Math.min(xmax, nx)), pz = Math.max(zmin, Math.min(zmax, nz))
  for (const t of MUG_TABLES) {
    const dx = px - t.x, dz = pz - t.z, d = Math.hypot(dx, dz)
    if (d < TABLE_BLOCK) {
      if (d < 1e-6) return { x, z }
      px = t.x + dx / d * TABLE_BLOCK; pz = t.z + dz / d * TABLE_BLOCK
    }
  }
  return { x: Math.max(-xmax, Math.min(xmax, px)), z: Math.max(zmin, Math.min(zmax, pz)) }
}
