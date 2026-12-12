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
//   inner doors: every squad walks inward and meets its neighbours. s3 made them real: a full storey up to the Dawn.
// ★ s3 (BETA M493 slice 3): the rest of Pyramid Zero's climb, stacked over the City, each floor narrower (canon: City -> Dawn ->
//   Throne -> the Vault, no fourth): L2 The Dawn 320 m (one open area, 4 stairs up), L3 The Throne 160 m (palace arena: throne on
//   a dais, three empty plinths, a colonnade, the stair up behind the throne), the Vault 48 m (antechamber, the sealed WOODEN door,
//   the pedestal room). Graybox only: no airlock closing, no clock, no Guards, no bots, no combat (later slices).
// ★ Under Alex's answer B (a NEW season's Crucible, plan section 6 Q1/Q2) the floor count, the four-chamber split and the
//   pinwheel door rule would all be that season's canon to re-rule: everything here is a constant or the seed.
//
// PURE (no three, no react). The parts ARE the collision (terrain-world Box) and the render (crucible-view.tsx: one instanced
// unit cube = one draw call). Reuses the M360 tower kit: TOWER_SLAB, STEP_MAX_RISE, towerRng, the seat-inside-the-slab rule
// (no two same-facing faces share a plane: no z-fight), the 8 m bucket query.

import type { Box, Shape } from '../terrain-world'
import { STEP_MAX_RISE, TOWER_SLAB, towerRng } from './tower'
import { dressCrucible, type DressKind, type DressCluster } from './crucible-dress'   // BETA M493 s10

/** every size in one place, easy to retune (metres) */
export const CRUCIBLE = {
  HALF: 200,              // the floor is 400 x 400
  STREET: 20,             // half-width of the street cross between the chambers (chambers run 20..200)
  FLOOR_H: 30,            // storey height: each floor's walking surface stands this far over the one below (s3)
  WALL_H: 24,             // chamber + outer wall height
  WALL_T: 2,
  DOORS_PER_SIDE: 5,      // canon: 4 sides x 5 doors
  OUTER_DOOR_W: 6, OUTER_DOOR_H: 8,
  INNER_DOORS: 2,         // per inner wall
  INNER_DOOR_W: 8, INNER_DOOR_H: 10,
  PAD: 5,                 // a team pad's side
  PAD_IN: 9,              // a pad's centre this far in from the outer wall's inner face
  STAIR_W: 6, STAIR_RUN: 0.75,   // an airlock stair (s3): two 6 m lanes, 0.3 m steps (STEP_MAX_RISE), a flight = half a storey
  LANDING: 6,             // the half-way landing between the two flights
  RAIL_H: 1.1,            // the low rail round a stair's opening in the floor above
  LOT: 16,                // the ruin lot grid (chamber interior 176 m = 11 lots)
  LOT_MARGIN: 2.5,        // a ruin keeps this far inside its lot: lanes between lots are >= 5 m
  RUIN_P: 0.5,            // chance a lot holds a ruin
  KEEP_CLEAR: 16,         // no ruin within this of a pad or an inner door
  CLEAR: 60,              // the floor floats this far above the highest ground under it (no Wilds land pokes through)
  // ── s3: the climb (canon: City -> Dawn -> Throne -> the Vault; each floor narrower than the one below) ──
  DAWN_HALF: 160,         // L2 The Dawn: one massive open area, 320 x 320
  DAWN_STAIR_A0: -60, DAWN_STAIR_U0: -30,   // its 4 stairs up (pinwheel, under the Throne's footprint): lane edge + top end
  COVER_LOT: 20, COVER_P: 0.22, COVER_CLEAR: 8,   // the Dawn's sparse low cover (graybox), never near a stair or the centre
  THRONE_HALF: 80,        // L3 The Throne: the palace arena, 160 x 160
  VAULT: [-24, 24, -72, -22] as readonly [number, number, number, number],   // the Vault: x0 x1 z0 z1 (local), over the Throne's north
  VAULT_WALL_H: 20,
  VAULT_DOOR_Z: -48, VAULT_DOOR_W: 12, VAULT_DOOR_H: 16,   // canon: a giant WOODEN door (sealed in the graybox)
} as const
/** BETA M493 s12: how far an airlock fills a stair's opening below the deck above: deeper than a body + CLIMB_MAX_RISE (2.5), so a
 *  body on the last flight meets a low ceiling with no lip to grip, and from above the opening is closed floor */
export const AIRLOCK_DEPTH = 4.5
export const CRUCIBLE_SEED = 'm493-city'
export const CHAMBERS = ['NW', 'NE', 'SE', 'SW'] as const   // internal ids (never shown to a player)
export type ChamberId = typeof CHAMBERS[number]
/** level 0 The City, 1 The Dawn, 2 The Throne, 3 The Vault (internal ids, never shown to a player) */
export const LEVELS = ['city', 'dawn', 'throne', 'vault'] as const
export type CruciblePartKind = 'floor' | 'outer' | 'door' | 'wall' | 'ruin' | 'pad' | 'stair' | 'landing' | 'core'
  | 'deck' | 'rail' | 'cover' | 'pillar' | 'dais' | 'throne' | 'plinth' | 'vaultdoor' | 'pedestal'
  | DressKind   // s10: the cover + props pass (crucible-dress.ts)
export interface CruciblePart extends Box { kind: CruciblePartKind; chamber: number; level: number }
export interface CruciblePoint { x: number; y: number; z: number }
export interface CruciblePad extends CruciblePoint { id: number; chamber: number; door: number; yaw: number }
/** an airlock stair from `level` up to level + 1: foot on this floor, `path` = the turn on the landing then the top on the floor above */
export interface CrucibleStair { chamber: number; level: number; foot: CruciblePoint; top: CruciblePoint; path: CruciblePoint[]; x0: number; x1: number; z0: number; z1: number
  /** BETA M493 s12: the AIRLOCK over this stair's opening in the floor above (crucible-airlock.ts shuts it when this floor seals):
   *  the opening filled flush with the deck above and AIRLOCK_DEPTH down, so a body on the flight meets a ceiling, not a lip */
  hatch: Box }
export interface CrucibleFloor { level: number; y: number; x0: number; x1: number; z0: number; z1: number }
export interface Crucible {
  seed: string
  /** world centre and the City floor's walking surface */
  cx: number; cz: number; y: number
  half: number
  parts: CruciblePart[]
  pads: CruciblePad[]
  stairs: CrucibleStair[]
  /** the four walking surfaces, City to Vault (world rects) */
  floors: CrucibleFloor[]
  /** the inner doors' centres (on the wall line), per chamber */
  doors: (CruciblePoint & { chamber: number })[]
  centre: CruciblePoint
  /** in front of the Vault's wooden door (the climb's end this slice) */
  vaultEntrance: CruciblePoint
  /** s10: the cover + props clusters (crucible-dress.ts); [] with opts.dress false */
  props: DressCluster[]
  solids: (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => CruciblePart[]
  /** BETA M493 s12: the airlocks shut right now (live; solids() includes them) */
  gates: CruciblePart[]
  /** BETA M493 s13: parts opened in play (the wooden Vault door on the last squad: crucible-guards.ts openDoor); solids() skips them */
  opened: Set<CruciblePart>
  /** the City floor's walking surface at (x, z), or null off the floor */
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
const clipRect = (r: R, c: R): R | null => {
  const o: R = [Math.max(r[0], c[0]), Math.min(r[1], c[1]), Math.max(r[2], c[2]), Math.min(r[3], c[3])]
  return o[1] - o[0] > 1e-6 && o[3] - o[2] > 1e-6 ? o : null
}
/** distance from (x, z) to a rect (0 inside) */
const rectDist = (r: R, x: number, z: number) => Math.hypot(Math.max(r[0] - x, 0, x - r[1]), Math.max(r[2] - z, 0, z - r[3]))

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

export function buildCrucible(seed: string, at: { x: number; z: number; y: number }, opts: { dress?: boolean } = {}): Crucible {
  const C = CRUCIBLE, H = C.HALF, S = C.STREET, T = C.WALL_T, fy = at.y
  const LY = (level: number) => fy + level * C.FLOOR_H   // a level's walking surface
  const parts: CruciblePart[] = []
  const add = (kind: CruciblePartKind, ch: number, r: R, y0: number, y1: number, level = 0) => {
    if (r[1] - r[0] <= 1e-6 || r[3] - r[2] <= 1e-6 || y1 - y0 <= 1e-6) return
    parts.push({ kind, chamber: ch, level, x0: at.x + r[0], x1: at.x + r[1], z0: at.z + r[2], z1: at.z + r[3], y0, y1 })
  }
  // the floor: one slab under the whole footprint
  // (0.05 in from the edge: the outer walls' outside faces must not share its edge planes)
  add('floor', -1, [-H + 0.05, H - 0.05, -H + 0.05, H - 0.05], fy - TOWER_SLAB, fy)
  const pads: CruciblePad[] = [], stairs: CrucibleStair[] = [], doors: (CruciblePoint & { chamber: number })[] = []
  const P = (x: number, y: number, z: number): CruciblePoint => ({ x: at.x + x, y, z: at.z + z })
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t
  /** the holes each upper floor needs (the lane each stair from below climbs through), local */
  const holes: R[][] = [[], [], [], []]
  /** rails to stand round those holes, once the floor above is known (clipped to it) */
  const rails: { level: number; r: R }[] = []

  // ── ★ s3: THE AIRLOCK STAIR. Canon's "seamless ascent" (no load screen): a real stair, a full storey (FLOOR_H) in two flights.
  // In its own frame (a across, u along): lane A (a0..a0+W) climbs from the foot at u0 toward -u half a storey, a landing spans
  // both lanes, lane B (a0+W..a0+2W) climbs back toward +u the other half and arrives on the floor above at u0, through an
  // opening in that floor exactly over lane B (a rail round it, the exit end open). Steps are tower.ts's: STEP_MAX_RISE, solid to
  // the floor (you climb them, nobody walks under them). The frame is turned k quarters; swap = a/u laid along z/x instead.
  const stairKit = (k: number, swap: boolean, a0: number, u0: number, level: number, ch: number) => {
    const W = C.STAIR_W, R_ = C.STAIR_RUN, steps = Math.round(C.FLOOR_H / 2 / STEP_MAX_RISE), run = steps * R_
    const y0 = LY(level), yh = y0 + C.FLOOR_H / 2, rise = C.FLOOR_H / 2 / steps
    const loc = (a: number, b: number, u: number, v: number): R => rotRect(k, swap ? [u, v, a, b] : [a, b, u, v])
    const put = (kind: CruciblePartKind, a: number, b: number, u: number, v: number, ya: number, yb: number) => add(kind, ch, loc(a, b, u, v), ya, yb, level)
    const A: [number, number] = [a0 + 0.1, a0 + W], B: [number, number] = [a0 + W, a0 + 2 * W]
    for (let s = 1; s <= steps; s++) put('stair', A[0], A[1], u0 - s * R_, u0 - (s - 1) * R_, y0 - SEAT, y0 + s * rise)
    put('landing', A[0], B[1], u0 - run - C.LANDING, u0 - run, y0 - SEAT, yh)
    for (let s = 1; s <= steps; s++) put('stair', B[0], B[1], u0 - run + (s - 1) * R_, u0 - run + s * R_, y0 - SEAT, s === steps ? LY(level + 1) : yh + s * rise)
    holes[level + 1].push(loc(B[0], B[1], u0 - run, u0))
    // the rail round the opening (on the floor above, inset 0.1 from the opening's edge: no shared plane with the floor's cut)
    rails.push({ level: level + 1, r: loc(B[0] - 0.7, B[0] - 0.1, u0 - run - 0.1, u0) }, { level: level + 1, r: loc(B[1] + 0.1, B[1] + 0.7, u0 - run - 0.1, u0) },
      { level: level + 1, r: loc(B[0] - 0.7, B[1] + 0.7, u0 - run - 0.7, u0 - run - 0.1) })
    const pt = (a: number, u: number, y: number) => { const [x, z] = rot(k, ...(swap ? [u, a] : [a, u]) as [number, number]); return P(x, y, z) }
    const aA = (A[0] + A[1]) / 2, aB = (B[0] + B[1]) / 2, um = u0 - run - C.LANDING / 2
    const top = pt(aB, u0 + 2, LY(level + 1))
    const rr = loc(A[0], B[1], u0 - run - C.LANDING, u0)
    const hr = loc(B[0], B[1], u0 - run, u0), yTop = LY(level + 1)
    stairs.push({ chamber: ch, level, foot: pt(aA, u0 + 2, y0), top, path: [pt(aA, um, yh), pt(aB, um, yh), top], x0: at.x + rr[0], x1: at.x + rr[1], z0: at.z + rr[2], z1: at.z + rr[3],
      hatch: { x0: at.x + hr[0], x1: at.x + hr[1], y0: yTop - AIRLOCK_DEPTH, y1: yTop, z0: at.z + hr[2], z1: at.z + hr[3] } })
  }
  /** a walking surface with openings: the rect minus the holes, cut into a few boxes (row runs, merged down the rows) */
  const deck = (level: number, r: R, hs: R[]) => {
    const cut = hs.map(h => clipRect(h, r)).filter((h): h is R => !!h)
    const xs = [...new Set([r[0], r[1], ...cut.flatMap(h => [h[0], h[1]])])].sort((a, b) => a - b)
    const zs = [...new Set([r[2], r[3], ...cut.flatMap(h => [h[2], h[3]])])].sort((a, b) => a - b)
    const inHole = (x: number, z: number) => cut.some(h => x > h[0] && x < h[1] && z > h[2] && z < h[3])
    let open = new Map<string, R>()
    const out: R[] = []
    for (let j = 0; j + 1 < zs.length; j++) {
      const zm = (zs[j] + zs[j + 1]) / 2, runs: [number, number][] = []
      for (let i = 0; i + 1 < xs.length; i++) {
        if (inHole((xs[i] + xs[i + 1]) / 2, zm)) continue
        const last = runs[runs.length - 1]
        if (last && last[1] === xs[i]) last[1] = xs[i + 1]; else runs.push([xs[i], xs[i + 1]])
      }
      const next = new Map<string, R>()
      for (const [a, b] of runs) { const key = `${a},${b}`, o = open.get(key); if (o) { o[3] = zs[j + 1]; next.set(key, o); open.delete(key) } else next.set(key, [a, b, zs[j], zs[j + 1]]) }
      out.push(...open.values()); open = next
    }
    out.push(...open.values())
    for (const q of out) add('deck', -1, q, LY(level) - TOWER_SLAB, LY(level), level)
  }
  /** four walls round a square floor (the N side turned k times; each side owns its corner) */
  const ring = (level: number, h: number, wallH: number) => {
    for (let k = 0; k < 4; k++) add('outer', -1, rotRect(k, [-h, h - T, -h, -h + T]), LY(level) - SEAT, LY(level) + wallH, level)
  }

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
    // Each has INNER_DOORS open doors; an airlock stair stands on its street side between them.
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
      // ★ s3: the stair is REAL now (s2's stub + marker pole are gone): up a full storey to the Dawn, its two lanes (12 m) on the
      // street side, centred between the wall's two doors, the foot toward the centre (climbing away from it, arriving back over it)
      const mid = (innerAt[0] + innerAt[innerAt.length - 1]) / 2, len = Math.round(C.FLOOR_H / 2 / STEP_MAX_RISE) * C.STAIR_RUN + C.LANDING
      stairKit(k, side === 'S', -S, mid + len / 2, 0, k)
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
  // the centre: a marked plaza tile
  add('core', -1, [-6, 6, -6, 6], fy - SEAT, fy + 0.08)

  // ── ★ s3 L2 THE DAWN (canon: one massive open area). 320 x 320 over the City's middle, walled; the City's 8 stairs arrive through
  // it; 4 stairs up (pinwheel: every quadrant has one, all under the Throne's footprint, so the Dawn converges inward); sparse low
  // cover on a 20 m lot grid (graybox, the build's), kept off every stair and the centre. Its "sky" (the relic's stuck light) is art.
  const DH = C.DAWN_HALF
  for (let k = 0; k < 4; k++) stairKit(k, false, C.DAWN_STAIR_A0, C.DAWN_STAIR_U0, 1, k)
  {
    const rnd = towerRng(`${seed}:dawn`), keep: R[] = [...holes[1], ...stairs.filter(s => s.level === 1).map(s => [s.x0 - at.x, s.x1 - at.x, s.z0 - at.z, s.z1 - at.z] as R)]
    const spots = stairs.flatMap(s => [s.foot, s.top]).filter(p => Math.abs(p.y - LY(1)) < 1e-6).map(p => [p.x - at.x, p.z - at.z])
    const clear = (x: number, z: number) => keep.some(r => rectDist(r, x, z) < C.COVER_CLEAR) || spots.some(([a, b]) => Math.hypot(x - a, z - b) < 2 * C.COVER_CLEAR) || Math.hypot(x, z) < 2 * C.COVER_CLEAR
    const i0 = -DH + T, n = Math.floor((2 * DH - 2 * T) / C.COVER_LOT), Y = LY(1)
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const r = rnd(), wx = 3 + rnd() * 6, wz = 3 + rnd() * 6, h = 1.2 + rnd() * 2.3, ox = 3 + rnd() * (C.COVER_LOT - 6 - wx), oz = 3 + rnd() * (C.COVER_LOT - 6 - wz)
      if (r > C.COVER_P) continue
      const x0 = i0 + i * C.COVER_LOT + ox, z0 = i0 + j * C.COVER_LOT + oz
      if ([[x0, z0], [x0 + wx, z0], [x0, z0 + wz], [x0 + wx, z0 + wz], [x0 + wx / 2, z0 + wz / 2]].some(([a, b]) => clear(a, b))) continue
      add('cover', -1, [x0, x0 + wx, z0, z0 + wz], Y - SEAT, Y + Math.round(h * 10) / 10, 1)
    }
  }

  // ── ★ s3 L3 THE THRONE (canon: palace / throne-room arena). 160 x 160, walled; the Dawn's 4 stairs arrive through it; the throne
  // on a dais facing south, three empty plinths before it (graybox statuary for the Three Puppet Guards: no Guard, no behaviour,
  // later slices), a colonnade; and behind the throne the stair up to the Vault.
  const TH = C.THRONE_HALF, Y3 = LY(2)
  const V = C.VAULT
  // the Vault stair: frame turned 180 so it arrives heading north, into the Vault's antechamber
  stairKit(2, false, -C.STAIR_W, -(V[3] - 6), 2, -1)
  add('dais', -1, [-10, 10, 22, 30], Y3 - SEAT, Y3 + 1.2, 2)
  add('throne', -1, [-2, 2, 25, 29], Y3 + 1.2 - SEAT, Y3 + 5, 2)
  for (const px of [-14, 0, 14]) add('plinth', -1, [px - 1.5, px + 1.5, 34.5, 37.5], Y3 - SEAT, Y3 + 1, 2)
  for (const sx of [-1, 1]) for (const pz of [-12, 4, 20, 36]) add('pillar', -1, [sx * 36 - 1.25, sx * 36 + 1.25, pz - 1.25, pz + 1.25], Y3 - SEAT, Y3 + C.WALL_H, 2)

  // ── ★ s3 THE VAULT (canon: not a combat floor; a giant WOODEN door, then the prizes). 48 x 50 over the Throne's north half, one
  // storey up: the antechamber the stair arrives in, the sealed wooden door across it, the room beyond with the pedestal.
  {
    const Y = LY(3), VH = C.VAULT_WALL_H, [x0, x1, z0, z1] = V, dz = C.VAULT_DOOR_Z, dw = C.VAULT_DOOR_W / 2
    add('outer', -1, [x0, x0 + T, z0, z1], Y - SEAT, Y + VH, 3)
    add('outer', -1, [x1 - T, x1, z0, z1], Y - SEAT, Y + VH, 3)
    add('outer', -1, [x0 + T, x1 - T, z0, z0 + T], Y - SEAT, Y + VH, 3)
    // the south wall: open over the stair's lane (+1 m each side), a lintel over the gap
    const gap: [number, number] = [-C.STAIR_W - 1, 1]
    add('outer', -1, [x0 + T, gap[0], z1 - T, z1], Y - SEAT, Y + VH, 3)
    add('outer', -1, [gap[1], x1 - T, z1 - T, z1], Y - SEAT, Y + VH, 3)
    add('outer', -1, [gap[0], gap[1], z1 - T, z1], Y + 8, Y + VH, 3)
    // the door wall + the wooden door (recessed, sealed: it opens on the last squad, a later slice)
    add('wall', -1, [x0 + T, -dw, dz - T / 2, dz + T / 2], Y - SEAT, Y + VH, 3)
    add('wall', -1, [dw, x1 - T, dz - T / 2, dz + T / 2], Y - SEAT, Y + VH, 3)
    add('wall', -1, [-dw, dw, dz - T / 2, dz + T / 2], Y + C.VAULT_DOOR_H, Y + VH, 3)
    add('vaultdoor', -1, [-dw + 0.2, dw - 0.2, dz - T / 2 + 0.4, dz + T / 2 - 0.4], Y - SEAT, Y + C.VAULT_DOOR_H - 0.2, 3)
    add('pedestal', -1, [-2, 2, -62, -58], Y - SEAT, Y + 1.4, 3)
  }

  // the upper floors: decks with the openings, walls, then the rails (clipped to each deck)
  const floorRect: R[] = [[-H, H, -H, H], [-DH, DH, -DH, DH], [-TH, TH, -TH, TH], [V[0], V[1], V[2], V[3]]]
  deck(1, [-DH + 0.05, DH - 0.05, -DH + 0.05, DH - 0.05], holes[1]); ring(1, DH, C.WALL_H)
  deck(2, [-TH + 0.05, TH - 0.05, -TH + 0.05, TH - 0.05], holes[2]); ring(2, TH, C.WALL_H)
  deck(3, [V[0] + 0.05, V[1] - 0.05, V[2] + 0.05, V[3] - 0.05], holes[3])
  for (const { level, r } of rails) { const q = clipRect(r, floorRect[level]); if (q) add('rail', -1, q, LY(level) - SEAT, LY(level) + C.RAIL_H, level) }
  const floors: CrucibleFloor[] = floorRect.map((r, level) => ({ level, y: LY(level), x0: at.x + r[0], x1: at.x + r[1], z0: at.z + r[2], z1: at.z + r[3] }))
  const vaultEntrance = P(0, LY(3), C.VAULT_DOOR_Z + 4)
  // ★ s10: the cover + props pass, last (its own seed streams: nothing above moves), on by default (&cdress=0 = s9's bare graybox)
  const dressed = opts.dress === false ? { parts: [], clusters: [] } : dressCrucible({ seed, at, floors, stairs, pads, doors, parts, vaultEntrance, streetHalf: S })
  parts.push(...dressed.parts)

  // the walker's query: an 8 m bucket grid over the footprint
  const B = 8, nb = Math.ceil((2 * H + 16) / B), ox = at.x - H - 8, oz = at.z - H - 8
  const buckets: number[][] = Array.from({ length: nb * nb }, () => [])
  parts.forEach((p, idx) => {
    for (let j = Math.max(0, Math.floor((p.z0 - oz) / B)); j <= Math.min(nb - 1, Math.floor((p.z1 - oz) / B)); j++)
      for (let i = Math.max(0, Math.floor((p.x0 - ox) / B)); i <= Math.min(nb - 1, Math.floor((p.x1 - ox) / B)); i++) buckets[i + j * nb].push(idx)
  })
  let stamp = 0
  const seen = new Uint32Array(parts.length)
  const opened = new Set<CruciblePart>()   // s13: the wooden door once the last squad stands
  const gates: CruciblePart[] = []   // s12: the shut airlocks (crucible-airlock.ts fills / empties this; solid while in it)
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
          if (opened.size && opened.has(p)) continue
          if (p.x0 <= x1 && p.x1 >= x0 && p.z0 <= z1 && p.z1 >= z0 && p.y0 <= y1 && p.y1 >= y0) out.push(p)
        }
    for (const p of gates) if (p.x0 <= x1 && p.x1 >= x0 && p.z0 <= z1 && p.z1 >= z0 && p.y0 <= y1 && p.y1 >= y0) out.push(p)
    return out
  }
  const groundAt = (x: number, z: number) => (Math.abs(x - at.x) <= H && Math.abs(z - at.z) <= H ? fy : null)
  return { seed, cx: at.x, cz: at.z, y: fy, half: H, parts, pads, stairs, floors, doors, centre: P(0, fy, 0), vaultEntrance, props: dressed.clusters, solids, groundAt, gates, opened }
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

// ── the walk graph (the test + the prod check's steering): a 1 m occupancy grid on ONE floor, BFS, then string-pulled ──
export const WALK_CELL = 1
const CLEARANCE = 0.8   // > the body's BODY_R 0.3, with room to steer
export interface WalkGrid { level: number; y: number; nx: number; nz: number; x0: number; z0: number; blocked: Uint8Array }
const isGround = (k: CruciblePartKind) => k === 'floor' || k === 'deck' || k === 'pad' || k === 'core'
/** level 0 = the City (s2), 1 the Dawn, 2 the Throne, 3 the Vault (s3). A cell is free when it stands on that floor's surface (not
 *  over an opening), at least a cell from any edge or opening, and clear of anything standing on that floor. */
export function walkGrid(c: Crucible, level = 0): WalkGrid {
  const f = c.floors[level], x0 = f.x0, z0 = f.z0, nx = Math.round((f.x1 - f.x0) / WALK_CELL), nz = Math.round((f.z1 - f.z0) / WALK_CELL)
  const on = new Uint8Array(nx * nz)
  const span = (a0: number, a1: number, o: number, n: number, grow: number) => [Math.max(0, Math.floor((a0 - grow - o) / WALK_CELL)), Math.min(n - 1, Math.floor((a1 + grow - o) / WALK_CELL))]
  // the surface: cells whose centre is on this level's floor
  for (const p of c.parts) {
    if (p.level !== level || (p.kind !== 'floor' && p.kind !== 'deck')) continue
    const [a, b] = span(p.x0, p.x1, x0, nx, 0), [e, g] = span(p.z0, p.z1, z0, nz, 0)
    for (let j = e; j <= g; j++) for (let i = a; i <= b; i++) {
      const cx = x0 + (i + 0.5) * WALK_CELL, cz = z0 + (j + 0.5) * WALK_CELL
      if (cx >= p.x0 && cx <= p.x1 && cz >= p.z0 && cz <= p.z1) on[i + j * nx] = 1
    }
  }
  // a cell next to an edge or an opening is blocked too (the body's clearance)
  const blocked = new Uint8Array(nx * nz)
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    let free = true
    for (let dj = -1; dj <= 1 && free; dj++) for (let di = -1; di <= 1; di++) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= nz || !on[a + b * nx]) { free = false; break } }
    if (!free) blocked[i + j * nx] = 1
  }
  const block = (x0p: number, x1p: number, z0p: number, z1p: number) => {
    const [a, b] = span(x0p, x1p, x0, nx, CLEARANCE), [e, g] = span(z0p, z1p, z0, nz, CLEARANCE)
    for (let j = e; j <= g; j++) for (let i = a; i <= b; i++) blocked[i + j * nx] = 1
  }
  for (const p of c.parts) {
    if (p.level !== level || isGround(p.kind) || p.kind === 'stair' || p.kind === 'landing') continue
    // what stands in a walker's way on this floor: anything reaching above the step
    if (p.y1 <= f.y + 0.5 || p.y0 >= f.y + 1.8) continue
    block(p.x0, p.x1, p.z0, p.z1)
  }
  // this floor's stairs (flights + landing): blocked to a FLOOR walk (you climb them, you do not walk through under them)
  for (const s of c.stairs) if (s.level === level) block(s.x0, s.x1, s.z0, s.z1)
  return { level, y: f.y, nx, nz, x0, z0, blocked }
}
const cellOf = (g: WalkGrid, x: number, z: number) => {
  const i = Math.floor((x - g.x0) / WALK_CELL), j = Math.floor((z - g.z0) / WALK_CELL)
  return i < 0 || j < 0 || i >= g.nx || j >= g.nz ? -1 : i + j * g.nx
}
const ctrOf = (g: WalkGrid, k: number) => ({ x: g.x0 + ((k % g.nx) + 0.5) * WALK_CELL, z: g.z0 + (Math.floor(k / g.nx) + 0.5) * WALK_CELL })
/** BFS from `from` to the nearest free cell within `r` of `to`; the cell path, or null (no way). */
export function walkPath(g: WalkGrid, from: { x: number; z: number }, to: { x: number; z: number }, r = 1.5): number[] | null {
  const N = g.nx * g.nz, prev = new Int32Array(N).fill(-1), s = cellOf(g, from.x, from.z)
  if (s < 0 || g.blocked[s]) return null
  const q = new Int32Array(N); let h = 0, t = 0
  q[t++] = s; prev[s] = s
  while (h < t) {
    const k = q[h++], c = ctrOf(g, k)
    if (Math.hypot(c.x - to.x, c.z - to.z) <= r) { const out: number[] = []; for (let u = k; ; u = prev[u]) { out.push(u); if (u === s) break } return out.reverse() }
    const i = k % g.nx
    for (const m of [i > 0 ? k - 1 : -1, i < g.nx - 1 ? k + 1 : -1, k - g.nx, k + g.nx]) if (m >= 0 && m < N && prev[m] < 0 && !g.blocked[m]) { prev[m] = k; q[t++] = m }
  }
  return null
}
/** a straight walk from a to b stays on free cells (sampled every half cell) */
function clearLine(g: WalkGrid, a: { x: number; z: number }, b: { x: number; z: number }): boolean {
  const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(L / (WALK_CELL / 2)))
  for (let s = 0; s <= n; s++) { const k = cellOf(g, a.x + ((b.x - a.x) * s) / n, a.z + ((b.z - a.z) * s) / n); if (k < 0 || g.blocked[k]) return false }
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
/** the nearest (by walk) of a floor's stairs from `from`: index into c.stairs + the cell path to its foot */
function nearestStair(c: Crucible, g: WalkGrid, from: { x: number; z: number }): { s: number; path: number[] } | null {
  let b: { s: number; path: number[] } | null = null
  for (let k = 0; k < c.stairs.length; k++) {
    if (c.stairs[k].level !== g.level) continue
    const p = walkPath(g, from, c.stairs[k].foot, 1.2); if (p && (!b || p.length < b.path.length)) b = { s: k, path: p }
  }
  return b
}
export interface PadRoute { pad: number; door: number; stair: number; pts: CruciblePoint[]; legs: { toCentre: number; toStair: number } }
/** A pad's way up to the Dawn: pad -> (an inner door) -> the centre -> the nearest City stair's foot -> up both flights to its top on
 *  the Dawn. null = walled in (the test asserts none is). */
export function padRoute(c: Crucible, g: WalkGrid, pad: CruciblePad): PadRoute | null {
  const a = walkPath(g, pad, c.centre, 4)
  if (!a) return null
  const end = ctrOf(g, a[a.length - 1])
  const b = nearestStair(c, g, end)
  if (!b) return null
  // which inner door the walk went through: the door nearest any cell of the walk
  let door = -1, dd = Infinity
  c.doors.forEach((d, k) => { for (const q of a) { const m = ctrOf(g, q), h = Math.hypot(m.x - d.x, m.z - d.z); if (h < dd) { dd = h; door = k } } })
  const y = c.y, st = c.stairs[b.s]
  const pts: CruciblePoint[] = [...pullPath(g, a), ...pullPath(g, b.path).slice(1)].map(p => ({ x: p.x, y, z: p.z }))
  pts.push(...st.path.map(p => ({ ...p })))
  return { pad: pad.id, door: dd < 3 ? door : -1, stair: b.s, pts, legs: { toCentre: a.length * WALK_CELL, toStair: b.path.length * WALK_CELL } }
}
/** where the climb arrives on each floor: `idx` = the route point that is the arrival (a stair's top, or the Vault entrance) */
export interface ClimbLanding { level: number; y: number; idx: number; stair: number }
export interface ClimbRoute { pad: number; pts: CruciblePoint[]; landings: ClimbLanding[]; stairs: number[] }
/** ★ s3: a pad's whole climb: City -> Dawn -> Throne -> the Vault's entrance (in front of the wooden door). grids[level] = walkGrid(c,
 *  level). null = some floor has no way on (the test asserts none). */
export function climbRoute(c: Crucible, grids: WalkGrid[], pad: CruciblePad): ClimbRoute | null {
  const r0 = padRoute(c, grids[0], pad)
  if (!r0) return null
  const pts = [...r0.pts], stairs = [r0.stair], landings: ClimbLanding[] = [{ level: 1, y: c.floors[1].y, idx: pts.length - 1, stair: r0.stair }]
  let from: { x: number; z: number } = c.stairs[r0.stair].top
  for (const level of [1, 2]) {
    const g = grids[level], b = nearestStair(c, g, from)
    if (!b) return null
    const st = c.stairs[b.s]
    pts.push(...pullPath(g, b.path).slice(1).map(p => ({ x: p.x, y: g.y, z: p.z })), ...st.path.map(p => ({ ...p })))
    stairs.push(b.s); landings.push({ level: level + 1, y: c.floors[level + 1].y, idx: pts.length - 1, stair: b.s })
    from = st.top
  }
  const g = grids[3], last = walkPath(g, from, c.vaultEntrance, 1.2)
  if (!last) return null
  pts.push(...pullPath(g, last).slice(1).map(p => ({ x: p.x, y: g.y, z: p.z })), { ...c.vaultEntrance })
  landings.push({ level: 3, y: g.y, idx: pts.length - 1, stair: -1 })
  return { pad: pad.id, pts, landings, stairs }
}

/** ?crucible=1 asked in the URL */
export const crucibleAsked = (search: string) => new URLSearchParams(search).get('crucible') === '1'
/** ON = asked AND (the owner, or a non-production build): the same gate as ?tune=1 (shared/tune-gate.ts) */
export const crucibleAllowed = (search: string, isOwner: boolean, nodeEnv: string | undefined = process.env.NODE_ENV) =>
  crucibleAsked(search) && (isOwner === true || nodeEnv !== 'production' || queuedMatch(search))
/** BETA M493 s7: a keeper the Crucible QUEUE sent (crucible-queue.ts matchUrl: &crucibleq=1 + a match code + squads) gets the
 *  match, owner or not: the queue is for every keeper. Same code rule as crucible-match.ts matchCode (kept here: no import cycle). */
export const queuedMatch = (search: string) => {
  const q = new URLSearchParams(search), m = (q.get('match') ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')
  return q.get('crucibleq') === '1' && m.length >= 4 && Number(q.get('squads')) >= 1
}
/** &pad=N (0..19): which team pad the keeper is set down on (default 0) */
export const crucibleSpawnPad = (search: string) => { const n = Number(new URLSearchParams(search).get('pad')); return Number.isInteger(n) && n >= 0 && n < 4 * CRUCIBLE.DOORS_PER_SIDE ? n : 0 }
