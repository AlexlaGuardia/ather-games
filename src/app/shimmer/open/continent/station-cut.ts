// ── THE TRAVELERS STATION, CUT INTO THE HILL (BETA M423, Alex 12-04: "cut the hill") ─────────────────────────────────
// Rune Hold's Station hall stands where the town grid put it, carved into the hillside (rune-hold-core.ts): its floor is the
// street at its door and its back was buried 5 m in the slope, and its LEFT (as you face the door) is a cliff. Alex's call:
// keep the Station where it is and DIG: a level terrace at door height under the hall, an apron in front of its left
// corner, and a level strip off to the left for Veyra's course (station-course.ts courseAt, unchanged), with a stone
// retaining wall at every cut edge and a graded bank above it, so it reads as dug out, not a glitch.
// The cut uses the continent's one terrain edit path: the published builder layer's own move (nyx-layer.ts: deltas into
// the region's height grid in place, BEFORE the first render), so the mesh, heightAt, groundAt, trees and water all read it.
// It only ever LOWERS ground (never fills), never touches ground under another building or a road, and is laid with the
// spine flag on (continent/page.tsx). ★ PURE (no three, no react): station-hall.tsx draws the hall, walls and colliders.
import type { Region } from '../region'
import { nearestRoad } from '../region'
import { footprint, streetAtDoor, planTown, DOOR_STEP, type Building } from '../towns/plan'
import type { OBox } from '../foot-solids'
import { courseAt, COURSE_LEN, type Course } from './station-course'

/** The hall's frame. s runs along its front toward the LEFT as you face the door; t runs into the hall (toward its back). */
export interface HallFrame { x: number; z: number; fx: number; fz: number; ax: number; az: number; w: number; d: number; yaw: number
  /** the cut's level = the street at the door (the terrace, the apron and the course strip) */ level: number
  /** the hall's floor (the town plan's floor line: one step over the street) */ floor: number }
export function hallFrame(b: Pick<Building, 'x' | 'z' | 'yaw' | 'w' | 'd'>, level: number, floor: number): HallFrame {
  const fx = Math.cos(b.yaw), fz = Math.sin(b.yaw)
  // facing the door you look along -f; your left is f turned a quarter (the plan's along-street axis, -fz, fx)
  return { x: b.x, z: b.z, fx, fz, ax: -fz, az: fx, w: b.w, d: b.d, yaw: b.yaw, level, floor }
}
export const toW = (F: HallFrame, s: number, t: number): [number, number] => [F.x + F.ax * s - F.fx * t, F.z + F.az * s - F.fz * t]
export const toST = (F: HallFrame, x: number, z: number): [number, number] => {
  const dx = x - F.x, dz = z - F.z
  return [dx * F.ax + dz * F.az, -(dx * F.fx + dz * F.fz)]
}

/** the level ground, as rectangles in the hall frame [s0, s1, t0, t1]: the hall + its apron, and the course strip.
 *  The course runs along +s from START_S on the lane t = LANE_T; its plates stand 9 m either side (station-course.ts). */
export const START_S = 16, LANE_T = 9
export const CUT_RECTS: readonly (readonly [number, number, number, number])[] = [
  [-9.5, 9.5, -6.5, 7],                                     // the hall (16 x 11) + a metre round it (the door's step in front)
  [8, START_S + COURSE_LEN + 5, LANE_T - 11.5, LANE_T + 11.5],    // the course strip along its left wall (finish gate r 3 + 2 m)
]
/** the retaining wall's face stands WALL_IN beyond a rect's edge; the wall mass runs WALL_T deep into the bank and stands
 *  WALL_H over the level; the bank above it climbs at BANK (rise per metre) until it meets the hillside */
export const WALL_IN = 1, WALL_T = 8, WALL_H = 5, BANK = 1.5
/** ground under another building (its footprint + this) or a road (half its width + this) is never cut: one grid cell's
 *  diagonal, so no cell that touches a building or a road moves (5 m grid: 7.1 m). The hall's own ground (CUT_RECTS[0])
 *  is cut whatever stands near it: its neighbours' backs share a cell with its walls (the Bookstore is 5 m off its side). */
export const keepM = (cell: number) => cell * Math.SQRT2
/** ...but nothing under a building's own footprint (+ this) is ever cut, the hall's neighbours included */
export const HARD_KEEP = 1.5

/** how far (m) a point in the frame lies outside the level ground (0 inside it) */
export function outside(s: number, t: number): number {
  let d = Infinity
  for (const [s0, s1, t0, t1] of CUT_RECTS) {
    const ds = Math.max(s0 - s, 0, s - s1), dt = Math.max(t0 - t, 0, t - t1)
    d = Math.min(d, Math.hypot(ds, dt))
  }
  return d
}
/** the cut's ceiling at d metres out: level ground until the wall mass's back (every grid cell that reaches the wall face
 *  keeps all its corners level, so the floor is flat right up to the face), then the bank */
export function ceilingAt(level: number, d: number, cell: number): number {
  const flat = WALL_IN + cell * Math.SQRT2
  if (d <= flat) return level
  if (d <= WALL_IN + WALL_T) return level + WALL_H
  return level + WALL_H + (d - WALL_IN - WALL_T) * BANK
}

export interface StationCut { frame: HallFrame; moved: number; course: Course; walls: OBox[] }
const cuts = new WeakMap<Region, StationCut>()
/** the cut laid on this region (null = none: the flag is off, or this is not the continent) */
export const stationCutOf = (R: Region): StationCut | null => cuts.get(R) ?? null

/** Dig the terrace into R's height grid in place. `hall` = the town plan's Station building, `others` = every other building
 *  in its town (their ground is kept). Returns null (and changes nothing) when there is no hall. */
export function cutStationHill(R: Region, hall: Building | undefined, others: readonly Building[]): StationCut | null {
  if (!hall) return null
  const have = cuts.get(R); if (have) return have
  // the level is the street at the door; cutting round the door lowers that street (its grid cell had higher corners), so cut
  // again at the new street until it holds: the town plan's floor line (streetAtDoor + DOOR_STEP) then matches the cut
  let level = streetAtDoor(R, hall), moved = 0
  for (let k = 0; k < 8; k++) {
    moved += cutAt(R, hall, others, level)
    const st = streetAtDoor(R, hall)
    if (st > level - 0.005) break
    level = st
  }
  const F = hallFrame(hall, level, level + DOOR_STEP)
  const [cx, cz] = toW(F, START_S, LANE_T)
  const cut: StationCut = { frame: F, moved, course: courseAt(cx, cz, F.ax, F.az), walls: retainingWalls(R, F) }
  cuts.set(R, cut)
  return cut
}
function cutAt(R: Region, hall: Building, others: readonly Building[], level: number): number {
  const F = hallFrame(hall, level, level + DOOR_STEP)
  const { nx, nz, cell, sizeX, sizeZ } = R.meta, hx = sizeX / 2, hz = sizeZ / 2
  const reach = WALL_IN + WALL_T + 60   // the bank never runs further than this (60 m of bank = 90 m of rise)
  const KEEP = keepM(cell), near = others.filter(b => Math.hypot(b.x - F.x, b.z - F.z) < 200)
  const keep = near.map(b => footprint(b, KEEP)), under = near.map(b => footprint(b, HARD_KEEP))
  // the hall's own ground: every cell that reaches its rect and the wall faces round it
  const [a0, a1, b0, b1] = CUT_RECTS[0], m = WALL_IN + KEEP, own = (s: number, t: number) => s >= a0 - m && s <= a1 + m && t >= b0 - m && t <= b1 + m
  const inQuad = (q: [number, number][], x: number, z: number) => {
    let sgn = 0
    for (let i = 0; i < 4; i++) { const [x0, z0] = q[i], [x1, z1] = q[(i + 1) % 4], c = (x1 - x0) * (z - z0) - (z1 - z0) * (x - x0)
      if (c !== 0) { if (sgn && Math.sign(c) !== sgn) return false; sgn = Math.sign(c) } }
    return true
  }
  // the grid box round every rect + its reach
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
  for (const [s0, s1, t0, t1] of CUT_RECTS) for (const s of [s0 - reach, s1 + reach]) for (const t of [t0 - reach, t1 + reach]) {
    const [x, z] = toW(F, s, t); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z)
  }
  const i0 = Math.max(0, Math.floor((x0 + hx) / cell)), i1 = Math.min(nx - 1, Math.ceil((x1 + hx) / cell))
  const j0 = Math.max(0, Math.floor((z0 + hz) / cell)), j1 = Math.min(nz - 1, Math.ceil((z1 + hz) / cell))
  const set = new Map<number, number>()
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const x = i * cell - hx, z = j * cell - hz, [s, t] = toST(F, x, z), d = outside(s, t)
    if (d > reach) continue
    const k = j * nx + i, cap = ceilingAt(level, d, cell)
    if (R.h[k] <= cap) continue
    if (under.some(q => inQuad(q, x, z))) continue
    if (!own(s, t)) {
      if (keep.some(q => inQuad(q, x, z))) continue
      const nr = nearestRoad(R, x, z)
      if (nr.road && nr.d < nr.road.width / 2 + KEEP) continue
    }
    set.set(k, cap)
  }
  for (const [k, y] of set) R.h[k] = y
  return set.size
}

/** the retaining wall: one mass per WALL_SEG metres of every rect edge whose ground beyond stood over the level (the bank
 *  behind it is cut ground). Read AFTER the cut: a segment stands where the ground just past the mass is up at the wall's top. */
export const WALL_SEG = 4
/** M461: a wall's top stands at most WALL_SINK over the lowest ground behind it, and a wall under WALL_MIN over the level is left out */
export const WALL_SINK = 0.15, WALL_MIN = 1
export function retainingWalls(R: Pick<Region, 'heightAt'>, F: HallFrame): OBox[] {
  const out: OBox[] = []
  const mid = WALL_IN + WALL_T / 2
  for (const [s0, s1, t0, t1] of CUT_RECTS) {
    // four edges: [from, to, outward normal] in (s, t)
    const edges: [[number, number], [number, number], [number, number]][] = [
      [[s0, t0], [s1, t0], [0, -1]], [[s0, t1], [s1, t1], [0, 1]], [[s0, t0], [s0, t1], [-1, 0]], [[s1, t0], [s1, t1], [1, 0]]]
    for (const [[as, at], [bs, bt], [ns, nt]] of edges) {
      const L = Math.hypot(bs - as, bt - at), n = Math.max(1, Math.round(L / WALL_SEG)), seg = L / n
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) / n, s = as + (bs - as) * u, t = at + (bt - at) * u
        const ms = s + ns * mid, mt = t + nt * mid
        // a segment whose mass would stand on level ground (inside the other rect) is no wall: the floor runs on
        if (outside(s + ns * (WALL_IN + 0.2), t + nt * (WALL_IN + 0.2)) < WALL_IN) continue
        const [bx, bz] = toW(F, s + ns * (WALL_IN + WALL_T + 0.5), t + nt * (WALL_IN + WALL_T + 0.5))
        if (R.heightAt(bx, bz) < F.level + WALL_H - 0.5) continue   // the ground beyond was never above the wall: nothing to retain
        // M461 (Alex 12-05 eve: "dark slabs poking out of the hillside"): the mass's top meets the ground BEHIND it, never stands
        // proud of it. The bank behind the back face is 5 m grid cells interpolated between the level and the slope (and his
        // sculpt), so along the segment it dips below WALL_H: the top sinks to the lowest ground found along the back face
        let behind = Infinity
        for (const du of [-0.5, 0, 0.5]) for (const dn of [WALL_IN + WALL_T, WALL_IN + WALL_T + 0.5]) {
          const ss = s + (bs - as) / L * seg * du, tt = t + (bt - at) / L * seg * du
          const [x, z] = toW(F, ss + ns * dn, tt + nt * dn); behind = Math.min(behind, R.heightAt(x, z))
        }
        const y1 = Math.min(F.level + WALL_H, behind + WALL_SINK)
        if (y1 < F.level + WALL_MIN) continue   // too little ground behind it to retain: no wall, the bank meets the floor
        const [cx, cz] = toW(F, ms, mt)
        // u axis = along the edge, v = the normal (world)
        const es = (bs - as) / L, et = (bt - at) / L
        const ux = F.ax * es - F.fx * et, uz = F.az * es - F.fz * et, vx = F.ax * ns - F.fx * nt, vz = F.az * ns - F.fz * nt
        out.push({ cx, cz, ux, uz, vx, vz, hu: seg / 2 + 0.3, hv: WALL_T / 2, y0: F.level - 1, y1 })
      }
    }
  }
  return out
}

// ── THE HALL (walk-in): walls with a door gap, a counter, Veyra behind it ──────────────────────────────────────────────
export const HALL_WALL = 0.4, HALL_H = 5.6, DOOR_GAP = 1.66   // the door frame's jambs (shop-door.tsx) cover the gap's edges
/** the side door: in the hall's LEFT wall (s = +w/2), straight out onto the course strip, centred at SIDE_T */
export const SIDE_T = 0
/** the counter: across the hall, COUNTER_T in from the middle toward the back */
export const COUNTER_T = 1.6, COUNTER_W = 6, COUNTER_D = 0.8, COUNTER_H = 1.05
/** where Veyra stands (behind the counter) and where the keeper stands to talk (in front of it), in the frame */
export const VEYRA_ST: [number, number] = [0, COUNTER_T + 1.2], KEEPER_ST: [number, number] = [0, COUNTER_T - 1.4]
/** E at the counter: the walker within this of KEEPER_ST, inside the hall */
export const COUNTER_REACH = 2.2

const obox = (F: HallFrame, s: number, t: number, hs: number, ht: number, y0: number, y1: number): OBox => {
  const [cx, cz] = toW(F, s, t)
  return { cx, cz, ux: F.ax, uz: F.az, vx: -F.fx, vz: -F.fz, hu: hs, hv: ht, y0, y1 }
}
/** the hall's solid pieces (walls, door gap in the front, the counter) */
export function hallBoxes(F: HallFrame): OBox[] {
  const hw = F.w / 2, hd = F.d / 2, y0 = F.level - 1, y1 = F.floor + HALL_H, T = HALL_WALL / 2, g = DOOR_GAP / 2
  const side = (hw - g) / 2
  return [
    obox(F, -g - side, -hd, side, T, y0, y1), obox(F, g + side, -hd, side, T, y0, y1),   // front, either side of the door
    obox(F, 0, hd, hw, T, y0, y1),                                                        // back
    obox(F, -hw, 0, T, hd, y0, y1),                                                       // right side
    ...[[-hd, SIDE_T - g], [SIDE_T + g, hd]].map(([ta, tb]) => obox(F, hw, (ta + tb) / 2, T, (tb - ta) / 2, y0, y1)),   // left side, the side door between
    obox(F, 0, COUNTER_T, COUNTER_W / 2, COUNTER_D / 2, y0, F.floor + COUNTER_H),         // the counter
  ]
}
/** inside the hall's walls */
export function inHall(F: HallFrame, x: number, z: number, m = 0): boolean {
  const [s, t] = toST(F, x, z)
  return Math.abs(s) < F.w / 2 - m && Math.abs(t) < F.d / 2 - m
}
/** the hall's floor where the walker stands in it, else -Infinity (foot-extras ground) */
export const hallGround = (F: HallFrame) => (x: number, z: number) => (inHall(F, x, z) ? F.floor : -Infinity)
export function atCounter(F: HallFrame, x: number, z: number): boolean {
  const [s, t] = toST(F, x, z)
  return inHall(F, x, z) && Math.hypot(s - KEEPER_ST[0], t - KEEPER_ST[1]) < COUNTER_REACH
}
/** Veyra behind her counter, turned to the keeper in front of it (door-folk.ts Talker; the talk bubble + camera aim at her) */
export function hallVeyra(F: HallFrame): { key: string; look: string; name: string; x: number; y: number; z: number; yaw: number } {
  const [x, z] = toW(F, ...VEYRA_ST), [kx, kz] = toW(F, ...KEEPER_ST)
  return { key: 'front:station', look: 'veyra', name: 'Veyra', x, y: F.floor, z, yaw: Math.atan2(kx - x, kz - z) }
}
/** Lay the cut on the continent: Rune Hold's own plan (on the uncut ground, never cached) names the hall and its neighbours. */
export function cutStationFor(R: Region): StationCut | null {
  const pi = R.meta.places.findIndex(p => p.id === 'rune-hold')
  if (pi < 0) return null
  const plan = planTown(R, R.meta.places[pi], pi), hall = plan.buildings.find(b => b.front === 'station')
  return cutStationHill(R, hall, plan.buildings.filter(b => b !== hall))
}
