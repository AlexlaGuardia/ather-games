// ── WORKROOM IDLERS (BETA M273 s3; Magii RULED 11-29 #19813, athernyx 3d0ede6 + 5aab4bc + 174f340; game/shimmer-skilling.md
// › Two-Tier Companions, AMENDED 11-29) ──
// Earned skill Mana'mals work as PASSIVES (M273 s2, companion.ts › MANAMAL_PASSIVE: numbers untouched here). The two WORKROOM
// ones also SHOW at home, at their station:
//   · Sporeling (Alchemy @15) settles by the alchemy table, shuffling a little; Sporehound (@100) roams round it. Both DANCE
//     each time something is crafted at the set (alcCrafted(), called by alchemy-panel.tsx when a step's make lands).
//   · Dustwhisker (Farming @15) / Tuskroot (@100) settle near the Farm: each in a back corner of the first raised Farm room,
//     between the last bed and the back wall (Dustwhisker on the left, Tuskroot on the right), off the middle aisle.
// They come and go WITH their room: no alchemy piece / no raised Farm = not shown. They never stand in a station's use spot
// (where a keeper stands to press E: 0.95 m in front of each alchemy piece), in the Farm's aisle, or in anything solid.
// PURE (no three, no React): workroom-idlers-view.tsx draws them; workroom-idlers.test.ts.
import { FURNITURE } from './furniture'
import { ROOMS, raised, toWorld, type Works, type Piece, type Room } from './rooms'
import type { CompanionId } from '../shared/companion'

export interface Box2 { x0: number; x1: number; z0: number; z1: number }
export type IdleAt = 'alc' | 'farm'

/** Jin's numbers (m, s). `hop` = how far one stroll goes, `idle` = how long it stands between strolls, `v` = its walk */
export const IDLE = {
  bodyR: 0.3,
  alc: { rMax: 2.3, useOff: 0.95, useR: 0.75 },
  /** a Farm room's back-corner pocket, in the room's local metres (the beds end at z 1.95, a walled room's back wall's inner face at z 2.85; body 0.3 clear of both) */
  farm: { x0: 1.75, x1: 3.35, z0: 2.25, z1: 2.5 },
  walk: {
    sporeling: { hop: 0.8, idleMin: 4, idleMax: 10, v: 0.45 },
    sporehound: { hop: 2.4, idleMin: 1.2, idleMax: 3.5, v: 0.9 },
    dustwhisker: { hop: 0.9, idleMin: 3, idleMax: 8, v: 0.6 },
    tuskroot: { hop: 1.2, idleMin: 4, idleMax: 9, v: 0.5 },
  },
  dance: 2.4,
  tries: 40,
} as const
export type IdlerId = keyof typeof IDLE.walk
export const IDLER_AT: Readonly<Record<IdlerId, IdleAt>> = { sporeling: 'alc', sporehound: 'alc', dustwhisker: 'farm', tuskroot: 'farm' }
export const isIdler = (id: CompanionId): id is IdlerId => id in IDLE.walk

/** a piece's local (across, depth) to plot metres: the walker's turn (rooms.ts › partBoxes), fine turns too */
export function pieceToWorld(p: Pick<Piece, 'x' | 'z' | 'q'>, lx: number, lz: number) {
  const a = (p.q * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a)
  return { x: p.x + lx * c - lz * s, z: p.z + lx * s + lz * c }
}
/** plot metres to a room's local (the inverse of rooms.ts › toWorld, quarter turns) */
export function roomLocal(r: Pick<Room, 'x' | 'z' | 'q'>, x: number, z: number) {
  const q = ((r.q % 4) + 4) % 4, dx = x - r.x, dz = z - r.z
  return q === 0 ? { lx: dx, lz: dz } : q === 1 ? { lx: dz, lz: -dx } : q === 2 ? { lx: -dx, lz: -dz } : { lx: -dz, lz: dx }
}

const alcPieces = (w: Pick<Works, 'pieces'>) => w.pieces.filter(p => !!FURNITURE[p.item]?.alc)
/** the alchemy table the workroom pair settles by: the Desk (a recipe starts and ends there), else any piece of the set */
export function alcAnchor(w: Pick<Works, 'pieces'>): Piece | null {
  const set = alcPieces(w)
  return set.find(p => FURNITURE[p.item].alc === 'desk') ?? set[0] ?? null
}
/** the Farm the pair settles in: the first one standing (raised) */
export function farmAnchor(w: Pick<Works, 'rooms'>, now: number): Room | null {
  return w.rooms.find(r => r.kind === 'farm' && raised(r, now)) ?? null
}
/** where a keeper stands to work each piece of the set (in front of it: local +z, as plot-brew-check stands) */
export const useSpots = (w: Pick<Works, 'pieces'>) => alcPieces(w).map(p => pieceToWorld(p, 0, FURNITURE[p.item].d / 2 + IDLE.alc.useOff))
const alcRMin = (p: Piece) => Math.hypot(FURNITURE[p.item].w, FURNITURE[p.item].d) / 2 + IDLE.bodyR

export interface Area { at: IdleAt; anchor: { id: string; x: number; z: number }; clear: (x: number, z: number) => boolean; seed: () => { x: number; z: number }[] }
const inBox = (b: Box2, x: number, z: number, r: number) => x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r

/** may this idler stand here: its station's ground, out of every use spot, out of everything solid (`solid` = the walker's
 *  boxes: workshop.tsx › workWalls) */
export function areaOf(id: IdlerId, w: Works, solid: readonly Box2[], now: number): Area | null {
  const free = (x: number, z: number) => !solid.some(b => inBox(b, x, z, IDLE.bodyR))
  if (IDLER_AT[id] === 'alc') {
    const a = alcAnchor(w); if (!a) return null
    const spots = useSpots(w), rMin = alcRMin(a)
    const clear = (x: number, z: number) => {
      const d = Math.hypot(x - a.x, z - a.z)
      if (!(d >= rMin && d <= IDLE.alc.rMax)) return false
      if (spots.some(s => Math.hypot(x - s.x, z - s.z) < IDLE.alc.useR + IDLE.bodyR)) return false
      return free(x, z)
    }
    const seed = () => Array.from({ length: 24 }, (_, k) => { const t = (k / 24) * Math.PI * 2, r = (rMin + IDLE.alc.rMax) / 2; return { x: a.x + Math.cos(t) * r, z: a.z + Math.sin(t) * r } })
    return { at: 'alc', anchor: { id: a.id, x: a.x, z: a.z }, clear, seed }
  }
  const r = farmAnchor(w, now); if (!r) return null
  const side = id === 'dustwhisker' ? -1 : 1, P = IDLE.farm
  const clear = (x: number, z: number) => {
    const { lx, lz } = roomLocal(r, x, z), ax = lx * side
    return ax >= P.x0 && ax <= P.x1 && lz >= P.z0 && lz <= P.z1 && free(x, z)
  }
  const seed = () => [0.5, 0.25, 0.75, 0, 1].flatMap(u => [0.5, 0, 1].map(v => toWorld(r, side * (P.x0 + (P.x1 - P.x0) * u), P.z0 + (P.z1 - P.z0) * v)))
  const c = toWorld(r, 0, 0)
  return { at: 'farm', anchor: { id: r.id, x: c.x, z: c.z }, clear, seed }
}

/** the workroom idlers this keeper has at home now: earned (met) and their room standing */
export function idlersOf(met: readonly CompanionId[], w: Works, now: number): { id: IdlerId; at: IdleAt }[] {
  return met.filter(isIdler).filter(id => (IDLER_AT[id] === 'alc' ? !!alcAnchor(w) : !!farmAnchor(w, now))).map(id => ({ id, at: IDLER_AT[id] }))
}

// ── the walk: stand, stroll a short hop to a clear spot, stand; DANCE on a craft (stands and dances it out) ──
export interface Idle { x: number; z: number; tx: number; tz: number; wait: number; speed: number; yaw: number; dance: number }
export function walkClear(area: Area, ax: number, az: number, bx: number, bz: number): boolean {
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.2))
  for (let i = 0; i <= n; i++) { const u = i / n; if (!area.clear(ax + (bx - ax) * u, az + (bz - az) * u)) return false }
  return true
}
export function pickSpot(id: IdlerId, area: Area, rand: () => number, from?: { x: number; z: number }): { x: number; z: number } | null {
  const hop = IDLE.walk[id].hop
  for (let k = 0; k < IDLE.tries; k++) {
    let x: number, z: number
    if (from) { const t = rand() * Math.PI * 2, r = 0.25 + rand() * (hop - 0.25); x = from.x + Math.cos(t) * r; z = from.z + Math.sin(t) * r }
    else { const s = area.seed(), p = s[Math.floor(rand() * s.length) % s.length]; x = p.x + (rand() - 0.5) * 0.4; z = p.z + (rand() - 0.5) * 0.4 }
    if (!area.clear(x, z)) continue
    if (from && !walkClear(area, from.x, from.z, x, z)) continue
    return { x, z }
  }
  if (!from) for (const p of area.seed()) if (area.clear(p.x, p.z)) return p
  return null
}
export function startIdle(id: IdlerId, area: Area, rand: () => number): Idle | null {
  const s = pickSpot(id, area, rand)
  return s ? { x: s.x, z: s.z, tx: s.x, tz: s.z, wait: IDLE.walk[id].idleMin * rand(), speed: 0, yaw: rand() * Math.PI * 2, dance: 0 } : null
}
/** one frame (dt s, the frame clock). `danced` = a craft landed this frame. A step that would leave clear ground is never taken;
 *  if the ground changed under it (a piece placed where it stood), it is somewhere clear next. */
export function stepIdle(id: IdlerId, m: Idle, dt: number, rand: () => number, area: Area, danced = false): Idle | null {
  if (!area.clear(m.x, m.z)) return startIdle(id, area, rand)
  const n = { ...m }, W = IDLE.walk[id]
  if (danced && area.at === 'alc') n.dance = IDLE.dance
  if (n.dance > 0) { n.dance = Math.max(0, n.dance - dt); n.speed = 0; n.tx = n.x; n.tz = n.z; if (n.dance === 0) n.wait = W.idleMin; return n }
  if (n.wait > 0) { n.wait -= dt; n.speed = 0; if (n.wait <= 0) { const s = pickSpot(id, area, rand, n); if (s) { n.tx = s.x; n.tz = s.z } else n.wait = W.idleMin } return n }
  const dx = n.tx - n.x, dz = n.tz - n.z, d = Math.hypot(dx, dz)
  if (d < 0.04) { n.wait = W.idleMin + rand() * (W.idleMax - W.idleMin); n.speed = 0; return n }
  const s = Math.min(d, W.v * dt), x = n.x + (dx / d) * s, z = n.z + (dz / d) * s
  if (!area.clear(x, z)) { n.tx = n.x; n.tz = n.z; n.wait = 0.5; n.speed = 0; return n }
  n.x = x; n.z = z; n.speed = W.v; n.yaw = Math.atan2(-dx, -dz)   // the nose is -z
  return n
}

// ── the craft pulse: alchemy-panel.tsx calls alcCrafted() when a step's make lands in the bag; the idlers dance on it ──
let crafts = 0
export const alcCrafted = () => { crafts++ }
export const craftCount = () => crafts
