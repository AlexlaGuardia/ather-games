// ── BETA M493 s2: THE CRUCIBLE CITY FLOOR, GRAYBOX (plan docs/plans/m493-crucible-br-plan.md, s1 1459386e) ─────────────────────
// Canon (game/pyramid-zero.md, design-briefs/pyramid-zero.md): Level 1, The City = FOUR MASSIVE CHAMBERS that look like a ruined
// city; 80 enter by 20 doors, 4 sides x 5 doors. This is ONLY that first floor, as walkable graybox in the open-world engine
// behind ?crucible=1 (owner). No bots, no match logic, no PvP, no host bubbles, no art, no player-facing text (later slices).
//
// The floor (local frame, centre 0,0; -z = north):
//   +-------- N side: 5 doors (NW chamber) --------+---+------------------------+
//   | NW chamber 180 m      | street arm (40 m)    |   NE chamber 180 m          | E side: 5 doors (NE chamber)
//   |   ruins, 5 team pads   [door]  [stair]  [door]       ruins, 5 team pads   |
//   +---[door]--[stair]--[door]---+  CENTRE  +---[door]--[stair]--[door]--------+
//   | SW chamber             |  street arm  |   SE chamber                       | S side: 5 doors (SE chamber)
//   +--------- W side: 5 doors (SW chamber) -----------------------------------------+
// ★ PINWHEEL: each chamber owns ONE outer side's 5 doors (NW the N side, NE the E, SE the S, SW the W), so 4 sides x 5 doors
//   = 5 squads per chamber, one squad per door (canon's split IS Alex's "split evenly into four"). The whole floor is chamber 0
//   (NW) built once and ROTATED 90 degrees three times: every chamber is the same shape, so no team starts better placed. The
//   ruins differ per chamber (own seed stream) but sit on a 16 m lot grid that always leaves lanes, so no pad can be walled in.
// ★ The 8 airlock stairs (plan s2) stand in the street arms against the chambers' INNER walls, 2 per chamber, between its two
//   inner doors: every squad walks inward and meets its neighbours. They are STUBS: a short flight up to a marked landing and a
//   marker pole reaching the next floor's height. Floor 2 (The Dawn) and the airlocks are s3.
// ★ Under Alex's answer B (a NEW season's Crucible, plan section 6 Q1/Q2) the floor count, the four-chamber split and the
//   pinwheel door rule would all be that season's canon to re-rule: everything here is a constant or the seed.
//
// PURE (no three, no react). The parts ARE the collision (terrain-world Box) and the render (crucible-view.tsx: one instanced
// unit cube = one draw call). Reuses the M360 tower kit: TOWER_SLAB, STEP_MAX_RISE, towerRng, the seat-inside-the-slab rule
// (no two same-facing faces share a plane: no z-fight), the 8 m bucket query.

import type { Box, Shape } from '../terrain-world'
import { STEP_MAX_RISE, TOWER_SLAB, towerRng } from './tower'

/** every size in one place, easy to retune (metres) */
export const CRUCIBLE = {
  HALF: 200,              // the floor is 400 x 400
  STREET: 20,             // half-width of the street cross between the chambers (chambers run 20..200)
  FLOOR_H: 30,            // storey height (the Dawn's floor will stand here, s3)
  WALL_H: 24,             // chamber + outer wall height
  WALL_T: 2,
  DOORS_PER_SIDE: 5,      // canon: 4 sides x 5 doors
  OUTER_DOOR_W: 6, OUTER_DOOR_H: 8,
  INNER_DOORS: 2,         // per inner wall
  INNER_DOOR_W: 8, INNER_DOOR_H: 10,
  PAD: 5,                 // a team pad's side
  PAD_IN: 9,              // a pad's centre this far in from the outer wall's inner face
  STAIR_W: 6, STAIR_RUN: 0.75, STAIR_TOP: 6,   // a stub flight: 6 m up in 0.3 m steps (STEP_MAX_RISE), then a 6 m landing
  LANDING: 6,
  LOT: 16,                // the ruin lot grid (chamber interior 176 m = 11 lots)
  LOT_MARGIN: 2.5,        // a ruin keeps this far inside its lot: lanes between lots are >= 5 m
  RUIN_P: 0.5,            // chance a lot holds a ruin
  KEEP_CLEAR: 16,         // no ruin within this of a pad or an inner door
  CLEAR: 60,              // the floor floats this far above the highest ground under it (no Wilds land pokes through)
} as const
export const CRUCIBLE_SEED = 'm493-city'
export const CHAMBERS = ['NW', 'NE', 'SE', 'SW'] as const   // internal ids (never shown to a player)
export type ChamberId = typeof CHAMBERS[number]
export type CruciblePartKind = 'floor' | 'outer' | 'door' | 'wall' | 'ruin' | 'pad' | 'stair' | 'landing' | 'marker' | 'core'
export interface CruciblePart extends Box { kind: CruciblePartKind; chamber: number }
export interface CruciblePoint { x: number; y: number; z: number }
export interface CruciblePad extends CruciblePoint { id: number; chamber: number; door: number; yaw: number }
export interface CrucibleStair { chamber: number; foot: CruciblePoint; top: CruciblePoint; x0: number; x1: number; z0: number; z1: number }
export interface Crucible {
  seed: string
  /** world centre and the floor's walking surface */
  cx: number; cz: number; y: number
  half: number
  parts: CruciblePart[]
  pads: CruciblePad[]
  stairs: CrucibleStair[]
  /** the inner doors' centres (on the wall line), per chamber */
  doors: (CruciblePoint & { chamber: number })[]
  centre: CruciblePoint
  solids: (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => CruciblePart[]
  /** the floor's walking surface at (x, z), or null off the floor */
  groundAt: (x: number, z: number) => number | null
}

const SEAT = TOWER_SLAB / 2   // a part standing on the slab starts this far INSIDE it (tower.ts: no shared plane)
type R = [number, number, number, number]   // x0 x1 z0 z1 (local)
/** quarter turn k (0..3): N -> E -> S -> W. (x, z) -> (-z, x) */
export function rot(k: number, x: number, z: number): [number, number] {
  let a = x, b = z
  for (let i = 0; i < ((k % 4) + 4) % 4; i++) { const t = a; a = -b; b = t }
  return [a, b]
}
const rotRect = (k: number, [x0, x1, z0, z1]: R): R => {
  const [ax, az] = rot(k, x0, z0), [bx, bz] = rot(k, x1, z1)
  return [Math.min(ax, bx), Math.max(ax, bx), Math.min(az, bz), Math.max(az, bz)]
}

/** The site: centred on `at`, floating CLEAR above the highest LOADED ground under the footprint (and never below `floorMin`). */
export function crucibleLift(at: { x: number; z: number }, ground: (x: number, z: number) => number, floorMin = -Infinity): number {
  const H = CRUCIBLE.HALF, n = 20
  let top = floorMin
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const g = ground(at.x - H + (2 * H * i) / n, at.z - H + (2 * H * j) / n)
    if (Number.isFinite(g)) top = Math.max(top, g)
  }
  return (Number.isFinite(top) ? top : 0) + CRUCIBLE.CLEAR
}

export function buildCrucible(seed: string, at: { x: number; z: number; y: number }): Crucible {
  const C = CRUCIBLE, H = C.HALF, S = C.STREET, T = C.WALL_T, fy = at.y
  const parts: CruciblePart[] = []
  const add = (kind: CruciblePartKind, ch: number, r: R, y0: number, y1: number) => {
    if (r[1] - r[0] <= 1e-6 || r[3] - r[2] <= 1e-6 || y1 - y0 <= 1e-6) return
    parts.push({ kind, chamber: ch, x0: at.x + r[0], x1: at.x + r[1], z0: at.z + r[2], z1: at.z + r[3], y0, y1 })
  }
  // the floor: one slab under the whole footprint
  // (0.05 in from the edge: the outer walls' outside faces must not share its edge planes)
  add('floor', -1, [-H + 0.05, H - 0.05, -H + 0.05, H - 0.05], fy - TOWER_SLAB, fy)
  const pads: CruciblePad[] = [], stairs: CrucibleStair[] = [], doors: (CruciblePoint & { chamber: number })[] = []
  const P = (x: number, y: number, z: number): CruciblePoint => ({ x: at.x + x, y, z: at.z + z })
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t

  for (let k = 0; k < 4; k++) {
    const rnd = towerRng(`${seed}:${CHAMBERS[k]}`)
    const put = (kind: CruciblePartKind, r: R, y0: number, y1: number) => add(kind, k, rotRect(k, r), y0, y1)
    // ── the outer N side (rotated: E, S, W). x -200..198 (the corner belongs to the next side), z -200..-198. Five sealed doors
    // in the NW chamber's stretch (x -198..-22).
    const oz: [number, number] = [-H, -H + T]
    const doorX = Array.from({ length: C.DOORS_PER_SIDE }, (_, d) => lerp(-H + T, -S - T, (d + 0.5) / C.DOORS_PER_SIDE))
    let x = -H
    for (const dx of doorX) {
      const a = dx - C.OUTER_DOOR_W / 2, b = dx + C.OUTER_DOOR_W / 2
      put('outer', [x, a, oz[0], oz[1]], fy - SEAT, fy + C.WALL_H)
      put('outer', [a, b, oz[0], oz[1]], fy + C.OUTER_DOOR_H, fy + C.WALL_H)            // lintel
      put('door', [a + 0.2, b - 0.2, oz[0] + 0.4, oz[1] - 0.4], fy - SEAT, fy + C.OUTER_DOOR_H - 0.2)   // sealed (recessed)
      x = b
    }
    put('outer', [x, H - T, oz[0], oz[1]], fy - SEAT, fy + C.WALL_H)
    // the team pads, one in front of each door, facing into the chamber (+z)
    doorX.forEach((dx, d) => {
      const pz = -H + T + C.PAD_IN
      put('pad', [dx - C.PAD / 2, dx + C.PAD / 2, pz - C.PAD / 2, pz + C.PAD / 2], fy - SEAT, fy + 0.08)
      const [px, pzr] = rot(k, dx, pz), [fx, fz] = rot(k, 0, 1)
      pads.push({ id: k * C.DOORS_PER_SIDE + d, chamber: k, door: d, x: at.x + px, y: fy + 0.08, z: at.z + pzr, yaw: Math.atan2(-fx, -fz) })
    })
    // ── the chamber's two inner walls: E (x -22..-20, z -198..-20: it owns the corner) and S (z -22..-20, x -198..-22).
    // Each has INNER_DOORS open doors; a stair stub stands on its street side between them.
    const span: [number, number] = [-H + T, -S]   // along the wall
    const innerAt = Array.from({ length: C.INNER_DOORS }, (_, d) => lerp(span[0], span[1], (d + 1) / (C.INNER_DOORS + 1)))
    const wall = (side: 'E' | 'S') => {
      const along = side === 'E' ? span : ([-H + T, -S - T] as [number, number])
      const rect = (u0: number, u1: number): R => side === 'E' ? [-S - T, -S, u0, u1] : [u0, u1, -S - T, -S]
      let u = along[0]
      for (const c of innerAt) {
        const a = c - C.INNER_DOOR_W / 2, b = c + C.INNER_DOOR_W / 2
        put('wall', rect(u, a), fy - SEAT, fy + C.WALL_H)
        put('wall', rect(a, b), fy + C.INNER_DOOR_H, fy + C.WALL_H)
        const [dxr, dzr] = side === 'E' ? rot(k, -S - T / 2, c) : rot(k, c, -S - T / 2)
        doors.push({ chamber: k, ...P(dxr, fy, dzr) })
        u = b
      }
      put('wall', rect(u, along[1]), fy - SEAT, fy + C.WALL_H)
      // the stair stub: on the street side, climbing toward -u (north on E, west on S) between the two doors
      const mid = (innerAt[0] + innerAt[innerAt.length - 1]) / 2, steps = Math.round(C.STAIR_TOP / STEP_MAX_RISE), run = steps * C.STAIR_RUN
      const u0 = mid + run / 2   // the foot
      const lane = (a: number, b: number): R => side === 'E' ? [-S + 0.1, -S + C.STAIR_W, a, b] : [a, b, -S + 0.1, -S + C.STAIR_W]
      for (let s = 1; s <= steps; s++) put('stair', lane(u0 - s * C.STAIR_RUN, u0 - (s - 1) * C.STAIR_RUN), fy - SEAT, fy + s * STEP_MAX_RISE)
      const top = u0 - run
      put('landing', lane(top - C.LANDING, top), fy - SEAT, fy + C.STAIR_TOP)
      // the marker pole: up to the next floor's height, on the landing's far corner (graybox: the airlock goes here, s3)
      const pole = side === 'E' ? [-S + C.STAIR_W - 1.2, -S + C.STAIR_W - 0.2, top - C.LANDING + 0.2, top - C.LANDING + 1.2] as R : [top - C.LANDING + 0.2, top - C.LANDING + 1.2, -S + C.STAIR_W - 1.2, -S + C.STAIR_W - 0.2] as R
      put('marker', pole, fy + C.STAIR_TOP - SEAT, fy + C.FLOOR_H)
      const w = C.STAIR_W / 2 - S + 0.05
      const pt = (u: number, yy: number) => { const [a, b] = side === 'E' ? rot(k, w, u) : rot(k, u, w); return P(a, yy, b) }
      const rr = rotRect(k, lane(top - C.LANDING, u0))
      stairs.push({ chamber: k, foot: pt(u0 + 2, fy), top: pt(top - C.LANDING / 2, fy + C.STAIR_TOP), x0: at.x + rr[0], x1: at.x + rr[1], z0: at.z + rr[2], z1: at.z + rr[3] })
    }
    wall('E'); wall('S')
    // ── the ruins: a 16 m lot grid over the interior (-198..-22), a seeded block inside some lots, never near a pad or a door
    const i0 = -H + T, n = Math.floor((-S - T - i0) / C.LOT)
    const near = (x: number, z: number) => doorX.some(dx => Math.hypot(x - dx, z - (-H + T + C.PAD_IN)) < C.KEEP_CLEAR) ||
      innerAt.some(c => Math.hypot(x - (-S - T), z - c) < C.KEEP_CLEAR || Math.hypot(x - c, z - (-S - T)) < C.KEEP_CLEAR)
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const lx0 = i0 + i * C.LOT, lz0 = i0 + j * C.LOT
      const r = rnd(), wx = 5 + rnd() * (C.LOT - 2 * C.LOT_MARGIN - 5), wz = 5 + rnd() * (C.LOT - 2 * C.LOT_MARGIN - 5), h = 3 + rnd() * 11
      const ox = C.LOT_MARGIN + rnd() * (C.LOT - 2 * C.LOT_MARGIN - wx), oz2 = C.LOT_MARGIN + rnd() * (C.LOT - 2 * C.LOT_MARGIN - wz)
      if (r > C.RUIN_P) continue
      const bx0 = lx0 + ox, bz0 = lz0 + oz2
      if (near(bx0 + wx / 2, bz0 + wz / 2) || near(bx0, bz0) || near(bx0 + wx, bz0 + wz) || near(bx0 + wx, bz0) || near(bx0, bz0 + wz)) continue
      put('ruin', [bx0, bx0 + wx, bz0, bz0 + wz], fy - SEAT, fy + Math.round(h * 10) / 10)
    }
  }
  // the centre: a marked plaza tile (the core's shaft to the Throne stands over it in a later slice)
  add('core', -1, [-6, 6, -6, 6], fy - SEAT, fy + 0.08)
  // the walker's query: an 8 m bucket grid over the footprint
  const B = 8, nb = Math.ceil((2 * H + 16) / B), ox = at.x - H - 8, oz = at.z - H - 8
  const buckets: number[][] = Array.from({ length: nb * nb }, () => [])
  parts.forEach((p, idx) => {
    for (let j = Math.max(0, Math.floor((p.z0 - oz) / B)); j <= Math.min(nb - 1, Math.floor((p.z1 - oz) / B)); j++)
      for (let i = Math.max(0, Math.floor((p.x0 - ox) / B)); i <= Math.min(nb - 1, Math.floor((p.x1 - ox) / B)); i++) buckets[i + j * nb].push(idx)
  })
  let stamp = 0
  const seen = new Uint32Array(parts.length)
  const solids = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): CruciblePart[] => {
    if (x1 < ox || z1 < oz || x0 > ox + nb * B || z0 > oz + nb * B) return []
    stamp++
    const out: CruciblePart[] = []
    for (let j = Math.max(0, Math.floor((z0 - oz) / B)); j <= Math.min(nb - 1, Math.floor((z1 - oz) / B)); j++)
      for (let i = Math.max(0, Math.floor((x0 - ox) / B)); i <= Math.min(nb - 1, Math.floor((x1 - ox) / B)); i++)
        for (const idx of buckets[i + j * nb]) {
          if (seen[idx] === stamp) continue
          seen[idx] = stamp
          const p = parts[idx]
          if (p.x0 <= x1 && p.x1 >= x0 && p.z0 <= z1 && p.z1 >= z0 && p.y0 <= y1 && p.y1 >= y0) out.push(p)
        }
    return out
  }
  const groundAt = (x: number, z: number) => (Math.abs(x - at.x) <= H && Math.abs(z - at.z) <= H ? fy : null)
  return { seed, cx: at.x, cz: at.z, y: fy, half: H, parts, pads, stairs, doors, centre: P(0, fy, 0), solids, groundAt }
}

/** The walker's shape with the City's parts added to its solids (null = the shape as it was). */
export function withCrucible<S extends Shape>(shape: S, c: Crucible | null): S {
  if (!c) return shape
  return { ...shape, solids(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) { const a = shape.solids(x0, y0, z0, x1, y1, z1), b = c.solids(x0, y0, z0, x1, y1, z1); return b.length ? [...a, ...b] : a } }
}
/** The page's ground with the City's floor over it (the walker's spawn + teleports read this: a keeper set down on a pad stands
 *  ON the floor, not on the Wilds far below it). */
export const crucibleGround = (c: Crucible | null, base: (x: number, z: number) => number) =>
  c ? (x: number, z: number) => c.groundAt(x, z) ?? base(x, z) : base

// ── BETA M493 s2b: the Wilds' fight stays OFF the City's footprint. The fight's terrain is the Wilds' own (ww.heightAt), so a
// Hollow raised round a keeper on the floor would stand 60 m under it. With the City up: no Hollow spawns, steps or champion
// stands inside the footprint (+ a margin, so no body sits under the rim); the default game (no City) is the same object. ──
export const CRUCIBLE_FIGHT_MARGIN = 6
/** is (x, z) inside the City's footprint grown by m metres */
export const crucibleCovers = (c: Crucible, x: number, z: number, m = 0) => Math.abs(x - c.cx) <= c.half + m && Math.abs(z - c.cz) <= c.half + m
/** the fight's terrain with the footprint closed to Hollows (null City = T itself) */
export function crucibleFightTerrain<T extends { walkable: (x: number, z: number) => boolean }>(T: T, c: Crucible | null): T {
  if (!c) return T
  return { ...T, walkable: (x: number, z: number) => !crucibleCovers(c, x, z, CRUCIBLE_FIGHT_MARGIN) && T.walkable(x, z) }
}
/** the Hollows left standing under the City when it went up (raised round the keeper before the flag's site was set: the City floats
 *  over Greg's waymark, where a keeper first lands): those inside the footprint (+ margin) go. null City / none inside = the same array */
export function dropUnderCrucible<H extends { x: number; z: number }>(hollows: H[], c: Crucible | null): H[] {
  if (!c || !hollows.some(h => crucibleCovers(c, h.x, h.z, CRUCIBLE_FIGHT_MARGIN))) return hollows
  return hollows.filter(h => !crucibleCovers(c, h.x, h.z, CRUCIBLE_FIGHT_MARGIN))
}
/** the fight's nodes (champions, sumps) without those under the City (null City = the same array) */
export const crucibleFightNodes = <N extends { x: number; z: number }>(nodes: N[], c: Crucible | null): N[] =>
  c ? nodes.filter(n => !crucibleCovers(c, n.x, n.z, CRUCIBLE_FIGHT_MARGIN)) : nodes

// ── the walk graph (the test + the prod check's steering): a 1 m occupancy grid on the floor, BFS, then string-pulled ──
export const WALK_CELL = 1
const CLEARANCE = 0.8   // > the body's BODY_R 0.3, with room to steer
export interface WalkGrid { n: number; x0: number; z0: number; blocked: Uint8Array }
export function walkGrid(c: Crucible): WalkGrid {
  const n = Math.round((2 * c.half) / WALK_CELL), x0 = c.cx - c.half, z0 = c.cz - c.half, blocked = new Uint8Array(n * n)
  for (const p of c.parts) {
    if (p.kind === 'floor' || p.kind === 'pad' || p.kind === 'core') continue
    // what stands in a walker's way at the floor: anything reaching above the step (stairs + landing are their own goal)
    if (p.y1 <= c.y + 0.5 || p.y0 >= c.y + 1.8) continue
    if (p.kind === 'stair' || p.kind === 'landing') continue
    const a = Math.max(0, Math.floor((p.x0 - CLEARANCE - x0) / WALK_CELL)), b = Math.min(n - 1, Math.floor((p.x1 + CLEARANCE - x0) / WALK_CELL))
    const e = Math.max(0, Math.floor((p.z0 - CLEARANCE - z0) / WALK_CELL)), f = Math.min(n - 1, Math.floor((p.z1 + CLEARANCE - z0) / WALK_CELL))
    for (let j = e; j <= f; j++) for (let i = a; i <= b; i++) blocked[i + j * n] = 1
  }
  // the stair flights + landings: blocked to a FLOOR walk (you climb them, you do not walk through under them), except the foot
  for (const s of c.stairs) {
    const a = Math.max(0, Math.floor((s.x0 - CLEARANCE - x0) / WALK_CELL)), b = Math.min(n - 1, Math.floor((s.x1 + CLEARANCE - x0) / WALK_CELL))
    const e = Math.max(0, Math.floor((s.z0 - CLEARANCE - z0) / WALK_CELL)), f = Math.min(n - 1, Math.floor((s.z1 + CLEARANCE - z0) / WALK_CELL))
    for (let j = e; j <= f; j++) for (let i = a; i <= b; i++) blocked[i + j * n] = 1
  }
  return { n, x0, z0, blocked }
}
const cellOf = (g: WalkGrid, x: number, z: number) => Math.floor((x - g.x0) / WALK_CELL) + Math.floor((z - g.z0) / WALK_CELL) * g.n
const ctrOf = (g: WalkGrid, k: number) => ({ x: g.x0 + ((k % g.n) + 0.5) * WALK_CELL, z: g.z0 + (Math.floor(k / g.n) + 0.5) * WALK_CELL })
/** BFS from `from` to the nearest free cell within `r` of `to`; the cell path, or null (no way). */
export function walkPath(g: WalkGrid, from: { x: number; z: number }, to: { x: number; z: number }, r = 1.5): number[] | null {
  const N = g.n * g.n, prev = new Int32Array(N).fill(-1), s = cellOf(g, from.x, from.z)
  if (s < 0 || s >= N || g.blocked[s]) return null
  const q = new Int32Array(N); let h = 0, t = 0
  q[t++] = s; prev[s] = s
  while (h < t) {
    const k = q[h++], c = ctrOf(g, k)
    if (Math.hypot(c.x - to.x, c.z - to.z) <= r) { const out: number[] = []; for (let u = k; ; u = prev[u]) { out.push(u); if (u === s) break } return out.reverse() }
    const i = k % g.n
    for (const m of [i > 0 ? k - 1 : -1, i < g.n - 1 ? k + 1 : -1, k - g.n, k + g.n]) if (m >= 0 && m < N && prev[m] < 0 && !g.blocked[m]) { prev[m] = k; q[t++] = m }
  }
  return null
}
/** a straight walk from a to b stays on free cells (sampled every half cell) */
function clearLine(g: WalkGrid, a: { x: number; z: number }, b: { x: number; z: number }): boolean {
  const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(L / (WALK_CELL / 2)))
  for (let s = 0; s <= n; s++) { const k = cellOf(g, a.x + ((b.x - a.x) * s) / n, a.z + ((b.z - a.z) * s) / n); if (k < 0 || k >= g.n * g.n || g.blocked[k]) return false }
  return true
}
/** The cell path pulled tight into a few waypoints (each leg a clear straight line). */
export function pullPath(g: WalkGrid, cells: number[]): { x: number; z: number }[] {
  const pts = cells.map(k => ctrOf(g, k)), out = [pts[0]]
  let i = 0
  while (i < pts.length - 1) {
    let j = pts.length - 1
    while (j > i + 1 && !clearLine(g, pts[i], pts[j])) j--
    out.push(pts[j]); i = j
  }
  return out
}
export interface PadRoute { pad: number; door: number; stair: number; pts: CruciblePoint[]; legs: { toCentre: number; toStair: number } }
/** A pad's way to the top of a stair stub: pad -> (an inner door) -> the centre -> the nearest stair's foot -> up it to the landing.
 *  null = walled in (the test asserts none is). */
export function padRoute(c: Crucible, g: WalkGrid, pad: CruciblePad): PadRoute | null {
  const a = walkPath(g, pad, c.centre, 4)
  if (!a) return null
  const end = ctrOf(g, a[a.length - 1])
  let b: { s: number; path: number[] } | null = null
  for (let k = 0; k < c.stairs.length; k++) { const p = walkPath(g, end, c.stairs[k].foot, 1.2); if (p && (!b || p.length < b.path.length)) b = { s: k, path: p } }
  if (!b) return null
  // which inner door the walk went through: the door nearest any cell of the walk
  let door = -1, dd = Infinity
  c.doors.forEach((d, k) => { for (const q of a) { const m = ctrOf(g, q), h = Math.hypot(m.x - d.x, m.z - d.z); if (h < dd) { dd = h; door = k } } })
  const y = c.y, st = c.stairs[b.s]
  const pts: CruciblePoint[] = [...pullPath(g, a), ...pullPath(g, b.path).slice(1)].map(p => ({ x: p.x, y, z: p.z }))
  pts.push({ ...st.top })
  return { pad: pad.id, door: dd < 3 ? door : -1, stair: b.s, pts, legs: { toCentre: a.length * WALK_CELL, toStair: b.path.length * WALK_CELL } }
}

/** ?crucible=1 asked in the URL */
export const crucibleAsked = (search: string) => new URLSearchParams(search).get('crucible') === '1'
/** ON = asked AND (the owner, or a non-production build): the same gate as ?tune=1 (shared/tune-gate.ts) */
export const crucibleAllowed = (search: string, isOwner: boolean, nodeEnv: string | undefined = process.env.NODE_ENV) =>
  crucibleAsked(search) && (isOwner === true || nodeEnv !== 'production')
/** &pad=N (0..19): which team pad the keeper is set down on (default 0) */
export const crucibleSpawnPad = (search: string) => { const n = Number(new URLSearchParams(search).get('pad')); return Number.isInteger(n) && n >= 0 && n < 4 * CRUCIBLE.DOORS_PER_SIDE ? n : 0 }
