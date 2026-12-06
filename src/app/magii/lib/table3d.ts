// BETA M413 s1: THE 3D TABLE (desktop), graybox. Alex 12-04: on desktop the card game is a 3D scene, the four players stand
// round a table and the player controls the camera; it must MATCH the in-Ather card table (the Kindled Mug, M345/M359: the Nyx
// kit's 'card-table' piece + the keeper figure). Behind ?table3d=1 (default off), desktop widths only; phones never mount it.
// Pure helpers only (the view is table-3d.tsx): the flag, the seats, the seated pose and the first-person camera.
import { DEFAULT_LOOK, type Look } from '../../shimmer/open/shared/keeper-look'

/** On only with ?table3d=1 (or true/on). Default off. */
export function parseTable3d(search: string): boolean {
  const v = new URLSearchParams(search).get('table3d')
  return v === '1' || v === 'true' || v === 'on'
}
/** The scene mounts at desktop widths only (the phone table stays 2D, byte for byte). */
export const TABLE3D_MIN_WIDTH = 1024
export const table3dMounts = (search: string, width: number): boolean => parseTable3d(search) && width >= TABLE3D_MIN_WIDTH

/** M413 FIX (Alex 12-06 "first person view of the player with the table in front of them and the other players sitting around
 *  it"): the kit piece is scaled up to the keeper's cartoon size (the keeper stands 1.8 m; at world scale the 0.82 m table reached
 *  its knees), every keeper SITS on its stool, and the camera is your own eyes from seat 0 (your keeper is not drawn). */
export const TABLE_SCALE = 1.4
/** kit numbers (scenery.ts 'card-table'): top 0.82 m, stool top 0.46 m, stools 0.91 m out, top half-width 0.55 m; times the scale */
export const TABLE_TOP_Y = 0.82 * TABLE_SCALE
export const SEAT_TOP_Y = 0.46 * TABLE_SCALE
/** M490 FIX (Alex 12-06 "the table is bigger so there is room ... four friends around a huge table"): the top grows sideways
 *  (height stays at the seated keeper's elbows), the stools stay the kit's distance out from its edge. */
export const KIT_HALF = 0.55 * TABLE_SCALE
export const TABLE_HALF = 1.2
export const TABLE_GROW = TABLE_HALF / KIT_HALF
export const SEAT_R = TABLE_HALF + (0.91 - 0.55) * TABLE_SCALE
/** the keeper body (buildKeeper): the torso's lowest point and the head's centre, standing (y 0 at the feet) */
export const KEEPER_BODY_BOTTOM = 0.51
export const KEEPER_HEAD_Y = 1.44
/** a seated keeper's group is lifted so the body rests on the stool */
export const SIT_LIFT = SEAT_TOP_Y - KEEPER_BODY_BOTTOM
export const SEATS = 4
/** Seat i's stool round the table: seat 0 (yours) on +z; then left, across, right (play order). */
export function seatSpot(i: number): { x: number; z: number; yaw: number } {
  const a = i * Math.PI / 2   // 0 = +z, then +x... seen from seat 0 looking -z, +x is the right: go LEFT first
  const x = -Math.sin(a) * SEAT_R, z = Math.cos(a) * SEAT_R
  return { x, z, yaw: Math.atan2(-x, -z) }   // face the table centre (three.js: yaw 0 looks down +z for a figure built facing +z)
}
/** Where a seated keeper's movers rest, in the figure's own frame (it faces +z = the table): feet on the floor ahead of the stool,
 *  hands on the tabletop's near edge, the head where it was. */
export function seatedRest(name: string, x: number): { x: number; y: number; z: number } | null {
  if (name.startsWith('foot')) return { x, y: 0.05 - SIT_LIFT, z: 0.32 }
  if (name.startsWith('hand')) return { x: x * 0.62, y: TABLE_TOP_Y + 0.07 - SIT_LIFT, z: SEAT_R - TABLE_HALF + 0.12 }
  return null
}

/** THE SEATED CAMERA: your eyes, at your keeper's head on seat 0, sat back (so the side seats fit a 16:10 screen and do not crowd it). The
 *  play view looks at the table, pitched down; a look-around drag turns the head (yaw + pitch, clamped like a seated neck) and
 *  springs back to the play view after you let go. */
export const VIEW = {
  fov: 62, eyeY: SIT_LIFT + KEEPER_HEAD_Y, eyeBack: 0.55, playPitch: -0.32,
  maxYaw: 0.95, minPitch: -0.55, maxPitch: 0.4, k: 0.004, holdS: 0.9, homeS: 1.2, springPerS: 5,
} as const
export const eyeSpot = (): { x: number; y: number; z: number } => ({ x: 0, y: VIEW.eyeY, z: SEAT_R + VIEW.eyeBack })
/** a look offset from the play view (0, 0) */
export interface Look3 { yaw: number; pitch: number }
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
/** a drag of (dx, dy) px turns the head: right = look right (yaw down), up = look up; clamped */
export function lookDrag(l: Look3, dx: number, dy: number): Look3 {
  return { yaw: clamp(l.yaw - dx * VIEW.k, -VIEW.maxYaw, VIEW.maxYaw), pitch: clamp(l.pitch - dy * VIEW.k, VIEW.minPitch - VIEW.playPitch, VIEW.maxPitch - VIEW.playPitch) }
}
/** the spring back: `idle` s since the last drag; after holdS it eases the look home (exponential), snapping when close */
export function lookSpring(l: Look3, idle: number, dt: number): Look3 {
  if (idle < VIEW.holdS) return l
  if (idle > VIEW.holdS + VIEW.homeS) return { yaw: 0, pitch: 0 }   // home for sure, however slow the frames come
  const f = Math.exp(-VIEW.springPerS * dt), y = l.yaw * f, p = l.pitch * f
  return Math.abs(y) < 1e-3 && Math.abs(p) < 1e-3 ? { yaw: 0, pitch: 0 } : { yaw: y, pitch: p }
}
/** the camera's world yaw / pitch (three.js Euler YXZ, yaw 0 looks down -z = at the table from seat 0) */
export const lookAngles = (l: Look3): { yaw: number; pitch: number } => ({ yaw: l.yaw, pitch: VIEW.playPitch + l.pitch })

/** four keepers from the creator's own options (palette indices only), so the seats read apart */
export const TABLE_LOOKS: Look[] = [
  DEFAULT_LOOK,
  { ...DEFAULT_LOOK, torso: 1, skin: 3, hair: 0, topColor: 2, scarf: 1, hairStyle: 2 },
  { ...DEFAULT_LOOK, skin: 0, hair: 4, topColor: 3, scarf: 2, hairStyle: 0 },
  { ...DEFAULT_LOOK, torso: 1, skin: 4, hair: 7, topColor: 1, scarf: 3, hairStyle: 3 },
]

// ── M490 FIX: the cards ON the table + the turn camera (overhead view)
/** a card lying on the table, metres (w x h, thickness) */
export const CARD3 = { w: 0.2, h: 0.28, t: 0.001 } as const   // a 64-card pile stands ~6 cm
/** the draw pile sits in the middle of the table, face down */
export const PILE_SPOT = { x: 0, z: 0 } as const
/** relative seat k's discard pile: face up on the table between the middle and that seat (k 0 = yours) */
export function discardSpot(k: number): { x: number; z: number } {
  const s = seatSpot(k), d = Math.hypot(s.x, s.z), r = TABLE_HALF * 0.52
  return { x: s.x / d * r, z: s.z / d * r }
}
/** THE OVERHEAD VIEW: high over the table, a little to your side, looking down at it (the whole top + the three faces in view) */
export const OVERHEAD = { y: TABLE_TOP_Y + 4.2, z: 1.3, lookZ: 0.47 } as const   // the pile sits above your 2D choice slot, the across head in view
/** which view the camera wants: 1 = overhead (TAB held, or your own turn: choose a pile, then discard), 0 = your seat */
export const viewTarget = (myTurn: boolean, tabHeld: boolean): 0 | 1 => (myTurn || tabHeld ? 1 : 0)
/** VIEW_S: about how long the move between the two views takes */
export const VIEW_S = 0.55
/** ease the view blend `ov` toward `target` over `dt` s of wall time (exponential; snaps when close; never overshoots) */
export function viewStep(ov: number, target: number, dt: number): number {
  const f = Math.exp(-dt * 5 / VIEW_S), v = target + (ov - target) * f
  return Math.abs(v - target) < 0.004 ? target : v
}
/** smoothstep, for the camera's ease in and out */
export const ease = (t: number): number => { const c = Math.max(0, Math.min(1, t)); return c * c * (3 - 2 * c) }

// ── M490 FIX s2: each player's HAND in 3D, held in front of them (opponents: the backs, in the host's sleeve), floating up on mana on
// that player's turn; a drawn card rises from the table into the hand.
/** a hand card is a little smaller than a table card; the fan's spacing + roll, its rest height over the felt and the turn's rise */
export const HAND3 = { scale: 0.85, step: 0.075, maxW: 0.62, roll: 0.07, restY: 0.17, rise: 0.1, tilt: 0.5, inR: 0.04 } as const
export interface FanCard { x: number; y: number; z: number; yaw: number; roll: number; tilt: number }
/** where card i of n sits in relative seat k's hand: a fan along the table edge in front of that seat, its backs to the table
 *  middle (yaw = the seat's facing), leaning back (tilt) so the overhead view sees the backs; `float` 0..1 lifts it (their turn) */
export function handFan(k: number, n: number, i: number, float = 0): FanCard {
  const s = seatSpot(k), d = Math.hypot(s.x, s.z), ux = s.x / d, uz = s.z / d, r = TABLE_HALF - HAND3.inR
  const step = n > 1 ? Math.min(HAND3.step, HAND3.maxW / (n - 1)) : 0, off = (i - (n - 1) / 2) * step
  // the tangent, seen from the seat looking in: +off = to that player's right (their local -x... the keeper faces -u)
  const tx = -uz, tz = ux
  return {
    x: ux * r + tx * off, z: uz * r + tz * off,
    y: TABLE_TOP_Y + HAND3.restY + HAND3.rise * Math.max(0, Math.min(1, float)) - off * off * 0.6,
    yaw: s.yaw, roll: -(i - (n - 1) / 2) * HAND3.roll, tilt: HAND3.tilt,
  }
}
/** the fan's middle (where the 2D stand-in is pinned, and where a drawn card flies to) */
export const handCentre = (k: number, float = 0): { x: number; y: number; z: number } => { const c = handFan(k, 1, 0, float); return { x: c.x, y: c.y, z: c.z } }
/** DRAW_S: how long a drawn card takes from the table to the hand (wall time) */
export const DRAW_S = 0.5
/** which relative seat drew, from what, between two table views (a single +1 in one hand; the deal and a new match are not draws) */
export function drawOf(prev: { deck: number; hands: number[]; discards: { length: number }[] } | null,
  next: { deck: number; hands: number[]; discards: { length: number }[] }): { seat: number; from: 'pile' | number } | null {
  if (!prev) return null
  const grew = [0, 1, 2, 3].filter(k => next.hands[k] === prev.hands[k] + 1 && prev.hands[k] > 0)
  if (grew.length !== 1) return null
  if (next.deck === prev.deck - 1) return { seat: grew[0], from: 'pile' }
  const j = [0, 1, 2, 3].find(k => next.discards[k].length === prev.discards[k].length - 1)
  return j === undefined || next.deck !== prev.deck ? null : { seat: grew[0], from: j }
}
