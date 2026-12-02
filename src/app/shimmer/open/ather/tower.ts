// ── M360 s1: THE GRAYBOX TOWER (Alex GO 12-01; TOWER PLAN on board row M360) ───────────────────────────────────────────
// A tower is GENERATED whole from a seed, never modelled: a KIT of big blocks (slabs, shell walls with huge window gaps,
// piers, interior walls, columns, rubble, ramp-stair steps) stacked from GRID FLOOR LAYOUTS. Same seed = same tower.
// s1 is the graybox only: 6 floors drawn from 3 of the 12 planned layouts, flat-shaded blocks, no Hollows / survivors /
// boss / art / text. Precedent: cavern.ts (carved from a 2D plan, and its test walks it).
//
// ★ PURE (no three, no react). The parts ARE the collision (terrain-world Box) and the render (tower-view.tsx instances
// one unit cube per part: one draw call, M361 says we are render-bound).
//
// THE STAIR CORE (aligned on every floor): two 3 m lanes side by side, a full-height divider between them. An even floor
// climbs lane A toward +z, an odd floor lane B toward -z (a switchback), so each floor's stair lands on the next floor
// beside the foot of that floor's stair. A floor's slab has a hole over the lane the stair below it came up.

import type { Box, Shape } from '../terrain-world'

export const TOWER_CELL = 2                 // the layout grid, metres
export const TOWER_FLOORS = 6               // storeys walked (the roof is a 7th slab on top)
export const TOWER_SLAB = 0.5
export const STEP_MAX_RISE = 0.3            // well under the walker's 0.5 m step
export const TOWER_LAYOUTS = ['atrium', 'ring', 'collapsed'] as const
export type TowerLayout = typeof TOWER_LAYOUTS[number]
export type PartKind = 'slab' | 'shell' | 'pier' | 'wall' | 'column' | 'stair' | 'rail' | 'rubble'
export interface TowerPart extends Box { kind: PartKind; floor: number }
export interface TowerPoint { x: number; y: number; z: number }
export interface Tower {
  seed: string
  /** world corner (min x, min z) of the footprint, and the ground floor's walking surface */
  x0: number; z0: number; y: number
  w: number; d: number; nx: number; nz: number
  floorH: number
  layouts: TowerLayout[]                   // one per floor, ground first
  parts: TowerPart[]
  /** slab[n][i + j*nx]: floor n (0..TOWER_FLOORS, the last = the roof) has floor in that cell */
  slab: Uint8Array[]
  /** blocked[n][cell]: a wall / column / rubble stands in that cell on floor n */
  blocked: Uint8Array[]
  /** floor n's walking surface */
  floorY: (n: number) => number
  /** waypoints a walker follows from outside the door to the middle of the roof */
  route: TowerPoint[]
  door: TowerPoint
  roofY: number
  solids: (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => TowerPart[]
}

// ── the core, in footprint metres (x across, z in from the door face) ──
const LANE_A: [number, number] = [2.5, 5.5], DIVIDER: [number, number] = [5.5, 6], LANE_B: [number, number] = [6, 9]
const RUN_Z0 = 7, RUN_Z1 = 25                // a stair's 18 m run
const LAND_LO: [number, number] = [4, RUN_Z0], LAND_HI: [number, number] = [RUN_Z1, 28]
const DOOR_X: [number, number] = [3, 9]
/** cells kept clear of layout walls on every floor: the core, its landings and the walk in from the door */
const reserved = (i: number, j: number) => i >= 1 && i <= 4 && j >= 0 && j <= 14

// ── seeded rng ──
function hashSeed(s: string): number {
  let h = 2166136261
  for (let k = 0; k < s.length; k++) { h ^= s.charCodeAt(k); h = Math.imul(h, 16777619) }
  return h >>> 0
}
export function towerRng(seed: string) {
  let a = hashSeed(seed) || 1
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

/** The floors' layouts: the ground is never the collapsed one, and all three show somewhere in the stack. */
export function pickLayouts(rnd: () => number, n = TOWER_FLOORS): TowerLayout[] {
  const ground: TowerLayout = rnd() < 0.5 ? 'atrium' : 'ring'
  const rest: TowerLayout[] = [...TOWER_LAYOUTS]
  while (rest.length < n - 1) rest.push(TOWER_LAYOUTS[Math.floor(rnd() * TOWER_LAYOUTS.length)])
  for (let k = rest.length - 1; k > 0; k--) { const m = Math.floor(rnd() * (k + 1)); [rest[k], rest[m]] = [rest[m], rest[k]] }
  return [ground, ...rest.slice(0, n - 1)]
}

/** One layout as a grid: void = no slab (n >= 1 only), wall = a full-height block, rubble = a low block. */
interface Plan { void: Uint8Array; wall: Uint8Array; column: Uint8Array; rubble: Uint8Array; collapse: Uint8Array }
function planOf(kind: TowerLayout, nx: number, nz: number, rnd: () => number): Plan {
  const N = nx * nz, p: Plan = { void: new Uint8Array(N), wall: new Uint8Array(N), column: new Uint8Array(N), rubble: new Uint8Array(N), collapse: new Uint8Array(N) }
  const cx = nx / 2, cz = nz / 2
  const set = (a: Uint8Array, i: number, j: number) => { if (i >= 1 && j >= 1 && i < nx - 1 && j < nz - 1 && !reserved(i, j)) a[i + j * nx] = 1 }
  if (kind === 'atrium') {
    // ATRIUM HALL: a big square well in the middle, columns on a 4-cell grid round it
    const h = 4 + Math.floor(rnd() * 2)
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      if (Math.abs(i + 0.5 - cx) < h && Math.abs(j + 0.5 - cz) < h) set(p.void, i, j)
      else if (i % 4 === 2 && j % 4 === 2) set(p.column, i, j)
    }
  } else if (kind === 'ring') {
    // RING AROUND A VOID: a wide well, the floor a ring of rooms round it, cut by radial walls with a 2-cell door each
    const h = 6 + Math.floor(rnd() * 2), r0 = Math.ceil(cz + h - 0.5)
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (Math.abs(i + 0.5 - cx) < h && Math.abs(j + 0.5 - cz) < h) set(p.void, i, j)
    const mi = Math.floor(cx), mj = Math.floor(cz)
    for (let j = r0; j < nz - 1; j++) if (j !== r0 + 1 && j !== r0 + 2) set(p.wall, mi, j)                  // far arm
    for (let i = Math.ceil(cx + h - 0.5); i < nx - 1; i++) if (i < nx - 4 || i > nx - 3) set(p.wall, i, mj)   // east arm
    for (let j = 1; j < Math.floor(cz - h + 0.5); j++) if (j !== 2 && j !== 3) set(p.wall, mi + 2, j)          // near arm
    for (let i = 1; i < Math.floor(cx - h + 0.5); i++) if (i !== 2 && i !== 3) set(p.wall, i, r0)                  // west arm
  } else {
    // HALF COLLAPSED, OPEN TO SKY: the far diagonal half of the slab is gone (and every floor above it: generate() carries
    // it up), rubble heaped along the break
    const cut = (nx + nz) / 2 + 1 + Math.floor(rnd() * 3)
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      if (reserved(i, j)) continue
      const d = i + j - cut
      if (d > 0) p.collapse[i + j * nx] = 1
      else if (d > -3 && rnd() < 0.45) set(p.rubble, i, j)
    }
  }
  return p
}

/** Rectangles covering the 1-cells of a grid (row runs, merged down while identical). */
function rects(a: Uint8Array, nx: number, nz: number): [number, number, number, number][] {
  const out: [number, number, number, number][] = [], open = new Map<string, number>()
  for (let j = 0; j <= nz; j++) {
    const runs: [number, number][] = []
    if (j < nz) for (let i = 0; i < nx;) { if (!a[i + j * nx]) { i++; continue } const s = i; while (i < nx && a[i + j * nx]) i++; runs.push([s, i]) }
    const keys = new Set(runs.map(r => `${r[0]},${r[1]}`))
    for (const [k, j0] of [...open]) if (!keys.has(k)) { const [i0, i1] = k.split(',').map(Number); out.push([i0, j0, i1, j]); open.delete(k) }
    for (const k of keys) if (!open.has(k)) open.set(k, j)
  }
  return out
}

/** Build the tower. `at`: the footprint's world corner; `ground`: the land (the ground floor sits on its highest point). */
export function buildTower(seed: string, at: { x: number; z: number }, ground: (x: number, z: number) => number = () => 0): Tower {
  const rnd = towerRng(seed)
  const nx = 22 + 2 * Math.floor(rnd() * 3), nz = 22 + 2 * Math.floor(rnd() * 3), C = TOWER_CELL
  const w = nx * C, d = nz * C
  const floorH = Math.round((8 + rnd() * 2) * 10) / 10
  const layouts = pickLayouts(rnd)
  let top = -Infinity, low = Infinity
  for (let z = 0; z <= d; z += 4) for (let x = 0; x <= w; x += 4) { const g = ground(at.x + x, at.z + z); top = Math.max(top, g); low = Math.min(low, g) }
  const y = Math.round((top + 0.4) * 10) / 10
  const floorY = (n: number) => y + n * floorH
  const N = nx * nz, parts: TowerPart[] = []
  const add = (kind: PartKind, floor: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
    parts.push({ kind, floor, x0: at.x + x0, y0, z0: at.z + z0, x1: at.x + x1, y1, z1: at.z + z1 })
  const plans = layouts.map(k => planOf(k, nx, nz, rnd))
  const slab: Uint8Array[] = [], blocked: Uint8Array[] = []
  const collapse = new Uint8Array(N)
  for (let n = 0; n <= TOWER_FLOORS; n++) {
    const p = plans[n] as Plan | undefined, s = new Uint8Array(N).fill(1), b = new Uint8Array(N)
    if (p && n > 0) for (let k = 0; k < N; k++) if (p.collapse[k]) collapse[k] = 1
    for (let k = 0; k < N; k++) {
      if (n > 0 && (collapse[k] || p?.void[k])) s[k] = 0
      if (p && s[k] && (p.wall[k] || p.column[k] || p.rubble[k])) b[k] = 1
    }
    slab.push(s); blocked.push(b)
  }
  const rise = (n: number) => floorH / Math.ceil(floorH / STEP_MAX_RISE)
  const holeLane = (n: number) => (n > 0 ? ((n - 1) % 2 === 0 ? LANE_A : LANE_B) : null)   // the lane the stair below came up
  for (let n = 0; n <= TOWER_FLOORS; n++) {
    const fy = floorY(n), sy0 = n === 0 ? Math.min(y - 1.5, low - 1) : fy - TOWER_SLAB
    // the slab, less the stair hole (cut as its own rectangle so the merge stays simple)
    const hole = holeLane(n)
    const s = slab[n]
    for (const [i0, j0, i1, j1] of rects(s, nx, nz)) {
      const xa = i0 * C, xb = i1 * C, za = j0 * C, zb = j1 * C
      if (hole && xa < hole[1] && xb > hole[0] && za < RUN_Z1 && zb > RUN_Z0) {
        // split around the hole: left, right, near, far
        if (xa < hole[0]) add('slab', n, xa, sy0, za, hole[0], fy, zb)
        if (xb > hole[1]) add('slab', n, hole[1], sy0, za, xb, fy, zb)
        const hx0 = Math.max(xa, hole[0]), hx1 = Math.min(xb, hole[1])
        if (za < RUN_Z0) add('slab', n, hx0, sy0, za, hx1, fy, RUN_Z0)
        if (zb > RUN_Z1) add('slab', n, hx0, sy0, RUN_Z1, hx1, fy, zb)
      } else add('slab', n, xa, sy0, za, xb, fy, zb)
    }
    if (n === TOWER_FLOORS) {
      // the roof: a waist-high parapet round every edge of it (★ M360 s2: the rooftop arena is ENCLOSED: the outer faces AND every
      // collapse break). Per roof cell, per open side: the x-facing pieces take the cell's whole depth, the z-facing ones stop short of
      // them, so no two pieces overlap (no coplanar tops to z-fight; Alex 12-02 stair notes)
      const open = (i: number, j: number) => i < 0 || j < 0 || i >= nx || j >= nz || !s[i + j * nx]
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (s[i + j * nx]) {
        const L = open(i - 1, j), R = open(i + 1, j), a = i * C, b = (i + 1) * C
        if (L) add('shell', n, a, fy, j * C, a + 0.5, fy + 1.2, (j + 1) * C)
        if (R) add('shell', n, b - 0.5, fy, j * C, b, fy + 1.2, (j + 1) * C)
        const u0 = L ? a + 0.5 : a, u1 = R ? b - 0.5 : b
        if (open(i, j - 1)) add('shell', n, u0, fy, j * C, u1, fy + 1.2, j * C + 0.5)
        if (open(i, j + 1)) add('shell', n, u0, fy, (j + 1) * C - 0.5, u1, fy + 1.2, (j + 1) * C)
      }
      continue
    }
    const ceil = floorY(n + 1) - TOWER_SLAB, p = plans[n]
    // interior blocks: walls and columns full height, rubble low
    for (let k = 0; k < N; k++) if (blocked[n][k]) {
      const i = k % nx, j = Math.floor(k / nx)
      if (p.column[k]) add('column', n, i * C + 0.5, fy, j * C + 0.5, i * C + 1.5, ceil, j * C + 1.5)
      else if (p.wall[k]) add('wall', n, i * C + 0.6, fy, j * C + 0.6, i * C + 1.4, ceil, j * C + 1.4)
      else add('rubble', n, i * C + 0.2, fy, j * C + 0.2, i * C + 1.8, fy + 0.8 + rnd() * 1.4, j * C + 1.8)
    }
    // ★ the shell: sill, piers every 3 cells, lintel. Big window gaps between. Over a collapsed cell: sill + stub pier only.
    const shellRun = (face: 'n' | 's' | 'w' | 'e') => {
      const along = face === 'n' || face === 's' ? nx : nz
      for (let c = 0; c < along; c++) {
        const i = face === 'n' || face === 's' ? c : face === 'w' ? 0 : nx - 1, j = face === 'w' || face === 'e' ? c : face === 'n' ? 0 : nz - 1
        const broken = !s[i + j * nx]
        const a = c * C, b = (c + 1) * C
        const box = (y0: number, y1: number, u0 = a, u1 = b) => {
          if (face === 'n') add('shell', n, u0, y0, 0, u1, y1, 0.5)
          else if (face === 's') add('shell', n, u0, y0, d - 0.5, u1, y1, d)
          else if (face === 'w') add('shell', n, 0, y0, u0, 0.5, y1, u1)
          else add('shell', n, w - 0.5, y0, u0, w, y1, u1)
        }
        const door = n === 0 && face === 'n' && a >= DOOR_X[0] - 1 && b <= DOOR_X[1] + 1
        if (door) { box(fy + 4.5, ceil); continue }
        if (c % 3 === 0) {   // a pier
          const pier = (y1: number) => { if (face === 'n' || face === 's') add('pier', n, a, fy, face === 'n' ? 0 : d - 0.9, a + 1, y1, face === 'n' ? 0.9 : d); else add('pier', n, face === 'w' ? 0 : w - 0.9, fy, a, face === 'w' ? 0.9 : w, y1, a + 1) }
          pier(broken ? fy + 2.5 + rnd() * 2 : ceil)
          if (!broken) box(ceil - 1.5, ceil, a + 1, b)
          box(fy, fy + 1, a + 1, b)
        } else {
          box(fy, fy + 1)
          if (!broken) box(ceil - 1.5, ceil)
        }
      }
    }
    shellRun('n'); shellRun('s'); shellRun('w'); shellRun('e')
    // ★ the stair: an even floor climbs lane A toward +z, an odd floor lane B toward -z
    const lane = n % 2 === 0 ? LANE_A : LANE_B, r = rise(n), steps = Math.round(floorH / r), run = (RUN_Z1 - RUN_Z0) / steps
    for (let k = 1; k <= steps; k++) {
      const za = n % 2 === 0 ? RUN_Z0 + (k - 1) * run : RUN_Z1 - k * run
      add('stair', n, lane[0], fy - TOWER_SLAB, za, lane[1], fy + k * r, za + run)
    }
    // the divider between the lanes, full height; a rail round this floor's hole (its open sides)
    add('wall', n, DIVIDER[0], fy, RUN_Z0, DIVIDER[1], ceil, RUN_Z1)
    if (hole) {
      if (hole === LANE_A) { add('rail', n, 2.1, fy, RUN_Z0, LANE_A[0], fy + 1.1, RUN_Z1); add('rail', n, LANE_A[0], fy, RUN_Z0 - 0.4, LANE_A[1], fy + 1.1, RUN_Z0) }
      else { add('rail', n, LANE_B[1], fy, RUN_Z0, LANE_B[1] + 0.4, fy + 1.1, RUN_Z1); add('rail', n, LANE_B[0], fy, RUN_Z1, LANE_B[1], fy + 1.1, RUN_Z1 + 0.4) }
    }
  }
  // the roof's own hole rail
  { const n = TOWER_FLOORS, fy = floorY(n), hole = holeLane(n)!
    if (hole === LANE_A) { add('rail', n, 2.1, fy, RUN_Z0, LANE_A[0], fy + 1.1, RUN_Z1); add('rail', n, LANE_A[0], fy, RUN_Z0 - 0.4, LANE_A[1], fy + 1.1, RUN_Z0) }
    else { add('rail', n, LANE_B[1], fy, RUN_Z0, LANE_B[1] + 0.4, fy + 1.1, RUN_Z1); add('rail', n, LANE_B[0], fy, RUN_Z1, LANE_B[1], fy + 1.1, RUN_Z1 + 0.4) } }
  // the way in: steps down from the door to the land in front of it
  const doorMid = (DOOR_X[0] + DOOR_X[1]) / 2
  let zOut = 0
  for (let k = 0; k < 80; k++) {
    const g = Math.max(ground(at.x + DOOR_X[0], at.z - zOut - 0.3), ground(at.x + DOOR_X[1], at.z - zOut - 0.3), ground(at.x + doorMid, at.z - zOut - 0.3))
    const hy = y - k * STEP_MAX_RISE
    if (hy <= g + 0.05) break
    add('stair', -1, DOOR_X[0], Math.min(g, hy) - 1.5, -zOut - 0.6, DOOR_X[1], hy, -zOut)
    zOut += 0.6
  }
  // the route: door, core landing, then each floor's lane foot -> lane top -> landing, to the roof's middle
  const P = (x: number, yy: number, z: number): TowerPoint => ({ x: at.x + x, y: yy, z: at.z + z })
  const route: TowerPoint[] = [P(doorMid, ground(at.x + doorMid, at.z - zOut - 2), -zOut - 2), P(doorMid, y, 1), P(4, y, 5)]
  const aMid = (LANE_A[0] + LANE_A[1]) / 2, bMid = (LANE_B[0] + LANE_B[1]) / 2
  for (let n = 0; n < TOWER_FLOORS; n++) {
    if (n % 2 === 0) route.push(P(aMid, floorY(n), RUN_Z0 + 0.4), P(aMid, floorY(n + 1), RUN_Z1 + 1.2), P(bMid, floorY(n + 1), RUN_Z1 + 1.6))
    else route.push(P(bMid, floorY(n), RUN_Z1 - 0.4), P(bMid, floorY(n + 1), RUN_Z0 - 1.2), P(aMid, floorY(n + 1), RUN_Z0 - 1.6))
  }
  const roofY = floorY(TOWER_FLOORS)
  // the roof's middle (or the nearest roof cell to it, if the collapse took the middle)
  { const rs = slab[TOWER_FLOORS]; let best = -1, bd = Infinity
    for (let k = 0; k < N; k++) if (rs[k]) { const i = k % nx, j = Math.floor(k / nx), dd = Math.hypot(i + 0.5 - nx / 2, j + 0.5 - nz / 2); if (dd < bd && !reserved(i, j)) { bd = dd; best = k } }
    const i = best % nx, j = Math.floor(best / nx)
    route.push(P(12, roofY, route[route.length - 1].z - at.z), P((i + 0.5) * C, roofY, (j + 0.5) * C)) }
  // the walker's query: an 8 m bucket grid over the footprint
  const B = 8, bx = Math.ceil((w + 40) / B), bz = Math.ceil((d + 40) / B), ox = at.x - 20, oz = at.z - 20
  const buckets: number[][] = Array.from({ length: bx * bz }, () => [])
  parts.forEach((p, idx) => {
    for (let j = Math.max(0, Math.floor((p.z0 - oz) / B)); j <= Math.min(bz - 1, Math.floor((p.z1 - oz) / B)); j++)
      for (let i = Math.max(0, Math.floor((p.x0 - ox) / B)); i <= Math.min(bx - 1, Math.floor((p.x1 - ox) / B)); i++) buckets[i + j * bx].push(idx)
  })
  let stamp = 0
  const seen = new Uint32Array(parts.length)
  const solids = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): TowerPart[] => {
    if (x1 < ox || z1 < oz || x0 > ox + bx * B || z0 > oz + bz * B) return []
    stamp++
    const out: TowerPart[] = []
    for (let j = Math.max(0, Math.floor((z0 - oz) / B)); j <= Math.min(bz - 1, Math.floor((z1 - oz) / B)); j++)
      for (let i = Math.max(0, Math.floor((x0 - ox) / B)); i <= Math.min(bx - 1, Math.floor((x1 - ox) / B)); i++)
        for (const idx of buckets[i + j * bx]) {
          if (seen[idx] === stamp) continue
          seen[idx] = stamp
          const p = parts[idx]
          if (p.x0 <= x1 && p.x1 >= x0 && p.z0 <= z1 && p.z1 >= z0 && p.y0 <= y1 && p.y1 >= y0) out.push(p)
        }
    return out
  }
  return { seed, x0: at.x, z0: at.z, y, w, d, nx, nz, floorH, layouts, parts, slab, blocked, floorY, route, door: route[1], roofY, solids }
}

/** The walk graph: floor cells you can stand in, 4-way on a floor, plus each floor's stair from its foot cell to its
 *  landing cell on the floor above. Returns the highest floor reached from the door (TOWER_FLOORS = the roof). */
export function climbGraph(t: Tower): { reached: number; perFloor: boolean[] } {
  const { nx, nz, slab, blocked } = t, C = TOWER_CELL
  const cellOf = (x: number, z: number) => Math.floor((x - t.x0) / C) + Math.floor((z - t.z0) / C) * nx
  const free = (n: number, k: number) => k >= 0 && k < nx * nz && slab[n][k] && !blocked[n][k] && !inHole(n, k)
  const inHole = (n: number, k: number) => {   // the cells fully inside this floor's stair hole are no floor
    if (n === 0) return false
    const lane = (n - 1) % 2 === 0 ? LANE_A : LANE_B, i = k % nx, j = Math.floor(k / nx)
    return (i + 0.5) * C > lane[0] && (i + 0.5) * C < lane[1] && (j + 0.5) * C > RUN_Z0 && (j + 0.5) * C < RUN_Z1
  }
  const aMid = (LANE_A[0] + LANE_A[1]) / 2 + t.x0, bMid = (LANE_B[0] + LANE_B[1]) / 2 + t.x0
  const foot = (n: number) => (n % 2 === 0 ? cellOf(aMid, t.z0 + RUN_Z0 - 1) : cellOf(bMid, t.z0 + RUN_Z1 + 1))
  const land = (n: number) => (n % 2 === 0 ? cellOf(aMid, t.z0 + RUN_Z1 + 1) : cellOf(bMid, t.z0 + RUN_Z0 - 1))   // on floor n+1
  let start = cellOf(t.x0 + (DOOR_X[0] + DOOR_X[1]) / 2, t.z0 + 1), reached = -1
  const perFloor: boolean[] = []
  for (let n = 0; n <= TOWER_FLOORS; n++) {
    if (!free(n, start)) { perFloor.push(false); break }
    reached = n
    if (n === TOWER_FLOORS) { perFloor.push(true); break }
    const seen = new Uint8Array(nx * nz), q = [start]; seen[start] = 1
    while (q.length) {
      const k = q.pop()!, i = k % nx
      for (const m of [i > 0 ? k - 1 : -1, i < nx - 1 ? k + 1 : -1, k - nx, k + nx]) if (free(n, m) && !seen[m]) { seen[m] = 1; q.push(m) }
    }
    const ok = !!seen[foot(n)]
    perFloor.push(ok)
    if (!ok) break
    start = land(n)
  }
  return { reached, perFloor }
}

/** Where to stand the tower near a point: the flattest clear spot on a ring round it (deterministic). */
export function pickTowerSite(cx: number, cz: number, ground: (x: number, z: number) => number, busy: (x: number, z: number, r: number) => number = () => 0, size = 52): { x: number; z: number } {
  let best = { x: cx + 60, z: cz - size / 2 }, bs = Infinity
  for (const r of [60, 80, 100]) for (let a = 0; a < 16; a++) {
    const mx = cx + Math.cos((a / 16) * Math.PI * 2) * r, mz = cz + Math.sin((a / 16) * Math.PI * 2) * r
    let lo = Infinity, hi = -Infinity
    for (let z = -size / 2; z <= size / 2; z += 6.5) for (let x = -size / 2; x <= size / 2; x += 6.5) { const g = ground(mx + x, mz + z); lo = Math.min(lo, g); hi = Math.max(hi, g) }
    if (!Number.isFinite(lo)) continue
    const score = hi - lo + busy(mx, mz, size * 0.75) * 4 + (lo < 0.2 ? 50 : 0) + r * 0.02
    if (score < bs) { bs = score; best = { x: mx - size / 2, z: mz - size / 2 } }
  }
  return best
}

/** M360 s2: the roof's stair hole (world rect, the rail round it included): no rooftop Hollow stands in it */
export function roofHole(t: Tower): { x0: number; z0: number; x1: number; z1: number } {
  const hole = (TOWER_FLOORS - 1) % 2 === 0 ? LANE_A : LANE_B
  return { x0: t.x0 + Math.min(hole[0], 2.1) - 0.4, z0: t.z0 + RUN_Z0 - 0.4, x1: t.x0 + hole[1] + 0.4, z1: t.z0 + RUN_Z1 + 0.4 }
}

/** ?tower=1 (M360 s1): the graybox tower, off by default. */
export const towerFromUrl = (search: string) => new URLSearchParams(search).get('tower') === '1'
export const TOWER_SEED = 'm360-s1'

/** The walker's shape with the tower's parts added to its solids (null = the shape as it was). */
export function withTower<S extends Shape>(shape: S, t: Tower | null): S {
  if (!t) return shape
  return { ...shape, solids(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) { const a = shape.solids(x0, y0, z0, x1, y1, z1), b = t.solids(x0, y0, z0, x1, y1, z1); return b.length ? [...a, ...b] : a } }
}
