// BETA M413 s1: THE 3D TABLE (desktop), graybox. Alex 12-04: on desktop the card game is a 3D scene, the four players stand
// round a table and the player controls the camera; it must MATCH the in-Ather card table (the Kindled Mug, M345/M359: the Nyx
// kit's 'card-table' piece + the keeper figure). Behind ?table3d=1 (default off), desktop widths only; phones never mount it.
// Pure helpers only (the view is table-3d.tsx): the flag, the seats and the orbit camera's clamps.
import { DEFAULT_LOOK, type Look } from '../../shimmer/open/shared/keeper-look'

/** On only with ?table3d=1 (or true/on). Default off. */
export function parseTable3d(search: string): boolean {
  const v = new URLSearchParams(search).get('table3d')
  return v === '1' || v === 'true' || v === 'on'
}
/** The scene mounts at desktop widths only (the phone table stays 2D, byte for byte). */
export const TABLE3D_MIN_WIDTH = 1024
export const table3dMounts = (search: string, width: number): boolean => parseTable3d(search) && width >= TABLE3D_MIN_WIDTH

/** The kit piece at world scale (scenery.ts 'card-table': 0.85 m high, stools at 0.91 m); keepers stand just behind the stools. */
export const TABLE_TOP_Y = 0.82
export const STAND_R = 1.32
export const SEATS = 4
/** Seat i's spot round the table: seat 0 (yours) on +z, nearest the camera's start; then left, across, right (play order). */
export function seatSpot(i: number): { x: number; z: number; yaw: number } {
  const a = i * Math.PI / 2   // 0 = +z, then +x... seen from seat 0 looking -z, +x is the right: go LEFT first
  const x = -Math.sin(a) * STAND_R, z = Math.cos(a) * STAND_R
  return { x, z, yaw: Math.atan2(-x, -z) }   // face the table centre (three.js: yaw 0 looks down +z for a figure built facing +z)
}

/** Orbit camera round the table centre: azimuth free, elevation and distance clamped (never under the table, never far off). */
export const ORBIT = { minElev: 0.2, maxElev: 1.35, minDist: 2.2, maxDist: 6.5, startAz: 0, startElev: 0.85, startDist: 4.2 } as const
export interface Orbit { az: number; elev: number; dist: number }
export const orbitStart = (): Orbit => ({ az: ORBIT.startAz, elev: ORBIT.startElev, dist: ORBIT.startDist })
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
/** A drag of (dx, dy) px: x turns round the table, y tilts; the tilt is clamped above the tabletop. */
export function orbitDrag(o: Orbit, dx: number, dy: number, k = 0.006): Orbit {
  return { az: o.az - dx * k, elev: clamp(o.elev + dy * k, ORBIT.minElev, ORBIT.maxElev), dist: o.dist }
}
/** A wheel step: deltaY > 0 = back away; clamped. */
export function orbitZoom(o: Orbit, deltaY: number): Orbit {
  return { ...o, dist: clamp(o.dist * Math.exp(deltaY * 0.0012), ORBIT.minDist, ORBIT.maxDist) }
}
/** Camera position for an orbit, looking at the table centre (0, TABLE_TOP_Y, 0). */
export function orbitEye(o: Orbit): { x: number; y: number; z: number } {
  const h = Math.cos(o.elev) * o.dist
  return { x: Math.sin(o.az) * h, y: TABLE_TOP_Y + Math.sin(o.elev) * o.dist, z: Math.cos(o.az) * h }
}

/** four keepers from the creator's own options (palette indices only), so the seats read apart */
export const TABLE_LOOKS: Look[] = [
  DEFAULT_LOOK,
  { ...DEFAULT_LOOK, torso: 1, skin: 3, hair: 0, topColor: 2, scarf: 1, hairStyle: 2 },
  { ...DEFAULT_LOOK, skin: 0, hair: 4, topColor: 3, scarf: 2, hairStyle: 0 },
  { ...DEFAULT_LOOK, torso: 1, skin: 4, hair: 7, topColor: 1, scarf: 3, hairStyle: 3 },
]
