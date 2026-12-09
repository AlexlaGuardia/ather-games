// ── M360 s1: THE GRAYBOX TOWER (Alex GO 12-01; TOWER PLAN on board row M360) ───────────────────────────────────────────
// A tower is GENERATED whole from a seed, never modelled: a KIT of big blocks (slabs, shell walls with huge window gaps,
// piers, interior walls, columns, rubble, ramp-stair steps) stacked from GRID FLOOR LAYOUTS. Same seed = same tower.
// s1 was the graybox only (6 floors, 3 layouts); s8 made it the GENERATOR (5-7 floors of the 12 layouts, below). Flat-shaded graybox, no art /
// text; the Hollows, survivors and boss are their own slices. Precedent: cavern.ts (carved from a 2D plan, and its test walks it).
//
// ★ PURE (no three, no react). The parts ARE the collision (terrain-world Box) and the render (tower-view.tsx instances
// one unit cube per part: one draw call, M361 says we are render-bound).
//
// ★ THE STAIRS ARE OFFSET FLOOR TO FLOOR (M360 s3, Alex 12-02: no running straight up to the boss): two stair cores, one on
// each side of the footprint (W by the door, E across). The ground floor climbs in E, then W, E, W ... so every flight lands
// across the floor from the next one's foot: you cross each floor (through its fight) to climb on, and no shaft runs more than
// one storey (consecutive slabs never share a hole). A floor's slab has a hole over the lane the stair below it came up.
// ★ NO Z-FIGHT (Alex 12-02, the stair underside flickered): a step's bottom sat on the slab's BOTTOM plane (coplanar, both facing
// down). Now every part standing on a slab starts INSIDE it (fy - TOWER_SLAB/2), the steps are inset off the hole's edges, and the
// rails never overlap: no two same-facing faces share a plane anywhere (tower.test asserts it over every pair of parts).
//
// FLOOR TAGS (Alex 12-01 design, graybox only): the top 3 floors = SURVIVORS (Moglins, helpable; nothing built yet), the roof =
// the BOSS arena (s2's rooftop zone; the boss itself is a later slice).

import type { Box, Shape } from '../terrain-world'

export const TOWER_CELL = 2                 // the layout grid, metres
// ★ M360 s8 (Alex 12-03, tutorial spine M402: the champion tower = THE GENERATOR): a seed picks the floor count (5-7 storeys walked,
// the roof one more slab on top), the footprint (44-56 m a side), the shell's window rhythm and a stack of DIFFERENT layouts from
// the 12. Every count below reads `t.floors`, never a constant.
export const TOWER_FLOORS_MIN = 5, TOWER_FLOORS_MAX = 7
export const TOWER_SLAB = 0.5
export const STEP_MAX_RISE = 0.3            // well under the walker's 0.5 m step
/** the 12 floor layouts (internal ids, never shown to a player) */
export const TOWER_LAYOUTS = ['atrium', 'ring', 'collapsed', 'machine', 'market', 'corridor', 'colonnade', 'cross', 'wells', 'slot', 'maze', 'broken'] as const
export type TowerLayout = typeof TOWER_LAYOUTS[number]
/** a ground floor never takes the collapse or the broken floor (the way in stays whole) */
export const GROUND_LAYOUTS: readonly TowerLayout[] = ['atrium', 'ring', 'machine', 'market', 'corridor', 'colonnade', 'cross', 'maze']
/** the survivor floors (the top 3 below the roof) take a layout with rooms off the walk (Moglins stand in them) */
export const SURVIVOR_LAYOUTS: readonly TowerLayout[] = ['atrium', 'ring', 'market', 'corridor', 'colonnade', 'cross', 'wells', 'maze', 'machine']
export type PartKind = 'slab' | 'shell' | 'pier' | 'wall' | 'column' | 'stair' | 'rail' | 'rubble' | 'machine' | 'stall'
export interface TowerPart extends Box { kind: PartKind; floor: number }
export interface TowerPoint { x: number; y: number; z: number }
/** what a floor is FOR (Alex 12-01): placeholders until the survivors / the boss are built */
export type FloorTag = 'fight' | 'survivors' | 'boss'
export const SURVIVOR_FLOORS = 3
export const floorTag = (n: number, floors: number): FloorTag => (n >= floors ? 'boss' : n >= floors - SURVIVOR_FLOORS ? 'survivors' : 'fight')
/** a floor's stair: footprint-world rect of its lane and the floor it climbs from */
export interface TowerStair { floor: number; core: 'W' | 'E'; x0: number; x1: number; z0: number; z1: number }
export interface Tower {
  seed: string
  /** world corner (min x, min z) of the footprint, and the ground floor's walking surface */
  x0: number; z0: number; y: number
  w: number; d: number; nx: number; nz: number
  floorH: number
  /** storeys walked (M360 s8: 5-7 by seed); the roof is slab[floors] */
  floors: number
  /** the shell's pier rhythm (a pier every `pier` cells: 3 or 4) */
  pier: number
  /** M360 s10: the shell is the solid facade (one window per bay), not the s9 open sill / pier / lintel shell */
  facade: boolean
  layouts: TowerLayout[]                   // one per floor, ground first
  /** floor n's tag (0..floors, the last = the roof) */
  tags: FloorTag[]
  /** floor n's stair (n < floors) */
  stairs: TowerStair[]
  parts: TowerPart[]
  /** M360 s9: the outside silhouette (blocks, front notch, roofline) and outline[n] = storey n's cells (n < floors) */
  silhouette: TowerSilhouette
  outline: Uint8Array[]
  /** slab[n][i + j*nx]: floor n (0..floors, the last = the roof) has floor in that cell */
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

// ── the cores, in footprint metres (x across, z in from the door face) ──
const LANE_W: [number, number] = [2.5, 5.5]
const laneE = (w: number): [number, number] => [w - 5.5, w - 2.5]
/** floor n climbs in core E when n is even (the ground floor: across from the door), W when odd */
export const stairCore = (n: number): 'W' | 'E' => (n % 2 === 0 ? 'E' : 'W')
const laneOf = (n: number, w: number) => (stairCore(n) === 'W' ? LANE_W : laneE(w))
const RUN_Z0 = 7, RUN_Z1 = 25                // a stair's 18 m run, both cores climb toward +z
const STAIR_INSET = 0.1                      // the steps stand this far in from the hole's edges (no shared plane)
const SEAT = TOWER_SLAB / 2                  // a part standing on a slab starts this far INSIDE it (no shared plane)
const RAIL_T = 0.4, RAIL_H = 1.1
const DOOR_X: [number, number] = [3, 9]
/** cells kept clear of layout walls / voids / the collapse on every floor: both cores, their landings, the walk in from the door */
const reserved = (i: number, j: number, nx: number) => ((i >= 1 && i <= 4) || (i >= nx - 5 && i <= nx - 2)) && j >= 0 && j <= 14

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

/** The floors' layouts (M360 s8): `n` DIFFERENT layouts from the 12, shuffled by the seed. The ground takes one of GROUND_LAYOUTS,
 *  the top 3 (the survivor floors) take SURVIVOR_LAYOUTS, the fight floors between take what is left. */
export function pickLayouts(rnd: () => number, n: number): TowerLayout[] {
  const bag: TowerLayout[] = [...TOWER_LAYOUTS]
  for (let k = bag.length - 1; k > 0; k--) { const m = Math.floor(rnd() * (k + 1)); [bag[k], bag[m]] = [bag[m], bag[k]] }
  // each pick is a seeded draw among the eligible ones left (12-03: taking the bag's first left the 3 ruined layouts, never eligible for
  // the ground or the survivor floors, on floor 1 in 85% of towers)
  const take = (ok: readonly TowerLayout[]) => { const ks = bag.flatMap((l, k) => (ok.includes(l) ? [k] : [])); return bag.splice(ks[Math.floor(rnd() * ks.length)], 1)[0] }
  const out: TowerLayout[] = new Array(n)
  out[0] = take(GROUND_LAYOUTS)
  for (let f = Math.max(1, n - SURVIVOR_FLOORS); f < n; f++) out[f] = take(SURVIVOR_LAYOUTS)
  for (let f = 1; f < n - SURVIVOR_FLOORS; f++) out[f] = take(TOWER_LAYOUTS)
  return out
}

/** One layout as a grid: void = no slab (n >= 1 only), wall = a full-height partition, rubble = a low heap, machine = a tall vat
 *  block (Moglin cloud-processing works, graybox), stall = a waist-high counter. */
interface Plan { void: Uint8Array; wall: Uint8Array; column: Uint8Array; rubble: Uint8Array; collapse: Uint8Array; machine: Uint8Array; stall: Uint8Array }
function planOf(kind: TowerLayout, nx: number, nz: number, rnd: () => number): Plan {
  const N = nx * nz, p: Plan = { void: new Uint8Array(N), wall: new Uint8Array(N), column: new Uint8Array(N), rubble: new Uint8Array(N), collapse: new Uint8Array(N), machine: new Uint8Array(N), stall: new Uint8Array(N) }
  const cx = nx / 2, cz = nz / 2
  const set = (a: Uint8Array, i: number, j: number) => { if (i >= 1 && j >= 1 && i < nx - 1 && j < nz - 1 && !reserved(i, j, nx)) a[i + j * nx] = 1 }
  const ri = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1))
  /** a straight partition from (i0,j0) to (i1,j1) (one axis), with a 2-cell door at a seeded spot along it */
  const partition = (i0: number, j0: number, i1: number, j1: number) => {
    const L = Math.max(i1 - i0, j1 - j0), door = L > 4 ? ri(1, L - 3) : -9
    for (let t = 0; t <= L; t++) if (t !== door && t !== door + 1) set(p.wall, i0 + (i1 > i0 ? t : 0), j0 + (j1 > j0 ? t : 0))
  }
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
  } else if (kind === 'collapsed') {
    // HALF COLLAPSED, OPEN TO SKY: the far part of the slab is gone on a slant (and every floor above it: generate() carries
    // it up), rubble heaped along the break. M360 s3: the break runs across the far side in two steps (the cores, near side, stand),
    // whole rows at a time: a 1-cell gap with roof on both sides is never made (a rooftop Hollow's ROOF_EDGE corners would miss it)
    const cut = Math.floor(nz * 0.6) + Math.floor(rnd() * 3)
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      if (reserved(i, j, nx)) continue
      const d = j - cut - (i < cx ? 1 : 0)
      if (d > 0) p.collapse[i + j * nx] = 1
      else if (d > -3 && rnd() < 0.45) set(p.rubble, i, j)
    }
  } else if (kind === 'machine') {
    // MACHINE / VAT FLOOR: 2x2-cell vats on a 4-cell pitch, 2-cell aisles between, a few vats missing
    const o = ri(0, 1)
    for (let b = 0; b * 4 + 1 + o < nz - 2; b++) for (let a = 0; a * 4 + 1 + o < nx - 2; a++) {
      if (rnd() < 0.2) continue
      const i = a * 4 + 2 + o, j = b * 4 + 2 + o
      for (const [di, dj] of [[0, 0], [1, 0], [0, 1], [1, 1]]) set(p.machine, i + di, j + dj)
    }
  } else if (kind === 'market') {
    // MARKET FLOOR: rows of waist-high counters across the floor, 4-cell runs with 2-cell gaps, aisles between the rows
    const o = ri(0, 2)
    for (let j = 2 + o; j < nz - 2; j += 4) for (let i = 1; i < nx - 1; i++) if ((i + j) % 6 >= 2) set(p.stall, i, j)
  } else if (kind === 'corridor') {
    // CORRIDOR + ROOMS: two long walls make a 2-cell hall across the floor; rooms either side, each with its own door onto it
    const jA = Math.floor(nz * 0.45) + ri(-1, 1), jB = jA + 3, step = ri(5, 7)
    const xs: number[] = []
    for (let i = 5; i < nx - 5; i += step) xs.push(i)
    xs.push(nx - 5)
    for (let k = 0; k + 1 < xs.length; k++) { partition(xs[k], jA, xs[k + 1], jA); partition(xs[k], jB, xs[k + 1], jB) }
    for (const i of xs.slice(1, -1)) { for (let j = 1; j < jA; j++) set(p.wall, i, j); for (let j = jB + 1; j < nz - 1; j++) set(p.wall, i, j) }
  } else if (kind === 'colonnade') {
    // COLONNADE: a forest of columns on a 3-cell grid, a clear nave down the middle
    const o = ri(0, 2), mi = Math.floor(cx)
    for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) if ((i + o) % 3 === 0 && (j + o) % 3 === 0 && Math.abs(i - mi) > 1) set(p.column, i, j)
  } else if (kind === 'cross') {
    // CROSS HALLS: two partitions cross in the middle, four quarters, a door in each arm
    const mi = Math.floor(cx) + ri(-2, 2), mj = Math.floor(cz) + ri(-1, 2)
    partition(1, mj, mi - 1, mj); partition(mi + 1, mj, nx - 2, mj); partition(mi, 1, mi, mj - 1); partition(mi, mj + 1, mi, nz - 2)
    set(p.wall, mi, mj)
  } else if (kind === 'wells') {
    // TWIN LIGHT WELLS: two square voids side by side, columns between
    const h = ri(2, 3), wz = cz + ri(0, 2)
    for (const wx of [cx - nx / 4 + 0.5, cx + nx / 4 - 0.5]) for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++)
      if (Math.abs(i + 0.5 - wx) < h && Math.abs(j + 0.5 - wz) < h) set(p.void, i, j)
    for (let j = 2; j < nz - 2; j += 4) set(p.column, Math.floor(cx), j)
  } else if (kind === 'slot') {
    // THE SLOT: a long chasm splits the floor front to back, two bridges over it (one in the near half: the way across)
    const mi = Math.floor(cx) + ri(-1, 1), b1 = ri(3, 8), b2 = ri(Math.floor(nz * 0.6), nz - 5)
    for (let j = 2; j < nz - 2; j++) if (j < b1 || j > b1 + 1) if (j < b2 || j > b2 + 1) for (let i = mi - 1; i <= mi + 1; i++) set(p.void, i, j)
  } else if (kind === 'maze') {
    // ROOM WARREN: partitions on a 4-cell grid, each segment standing or not by the seed (posts at the corners)
    const o = ri(0, 1)
    for (let j = 4 + o; j < nz - 2; j += 4) for (let i = 4 + o; i < nx - 2; i += 4) {
      set(p.wall, i, j)
      if (rnd() < 0.55) for (let t = 1; t < 4; t++) set(p.wall, i + t, j)
      if (rnd() < 0.55) for (let t = 1; t < 4; t++) set(p.wall, i, j + t)
    }
  } else {
    // BROKEN FLOOR: holes punched through the slab, rubble heaped round them
    const holes = ri(5, 8)
    for (let h = 0; h < holes; h++) {
      const i = ri(5, nx - 7), j = ri(3, nz - 5), s = ri(1, 2)
      for (let dj = -1; dj <= s; dj++) for (let di = -1; di <= s; di++) {
        if (di >= 0 && dj >= 0 && di < s && dj < s) set(p.void, i + di, j + dj)
        else if (rnd() < 0.3) set(p.rubble, i + di, j + dj)
      }
    }
    for (let k = 0; k < N; k++) if (p.void[k]) p.rubble[k] = 0
  }
  // (every layout leaves the near side's two cores joined: tower.test walks 50 seeds door to roof; 500 seeds checked 12-03)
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

// ── ★ M360 s9: THE OUTSIDE SILHOUETTE (Alex 12-08: floor variety fine, every tower shares one box) ──
// A storey's OUTLINE is a set of grid cells; the shell wraps its edges, the floor plan stands inside it, the slab above covers it.
// The near strip (rows 0..CORE_ROWS-1, the full width) holds both stair cores, their landings and the door, so it rises the whole
// height; the far part of the lot is BLOCKS, each a cell rectangle with its own height (storeys), picked by the seed:
//   stepped  the far part steps back twice on the way up (a ziggurat back)
//   L        one far wing on the W or E side; the other far corner is open (or a low annex)
//   T        one far wing in the middle; both far corners open
//   U        two far wings at the sides, each its own height; a court between
//   podium   the far part is a 1-2 storey podium, the near strip rises alone off it
// plus (half the towers) a FRONT NOTCH between the cores from a seeded storey up (a recessed court over the door face), and a ROOFLINE
// (flat parapet / corner pylons / one mast). Where a storey steps in, the slab below is a TERRACE: parapet round it, sometimes a
// machine house on it. Outlines only ever shrink going up (a block of height h is in storeys 0..h-1). Seeded off its own stream
// (seed + '/shape'), so a seed's floor layouts are the s8 ones; a plan cell outside its storey (or on its edge) is dropped.
// ★ BEHIND THE FLAG: buildTower(.., { shape: true }) (page.tsx: the ?tower=1 tower, &tshape=0 = the s8 box). Shape off = the s8
// tower byte for byte (tower.test golden), so Brightstead's spine tower keeps its box until Alex calls the look.
export const CORE_ROWS = 15
export const SILHOUETTE_KINDS = ['stepped', 'L', 'T', 'U', 'podium'] as const
export type SilhouetteKind = typeof SILHOUETTE_KINDS[number] | 'box'
export const ROOF_STYLES = ['flat', 'pylons', 'mast'] as const
export type RoofStyle = typeof ROOF_STYLES[number]
/** a block of cells [i0,i1) x [j0,j1), standing h storeys (in storeys 0..h-1) */
export interface TowerBlock { i0: number; j0: number; i1: number; j1: number; h: number }
export interface TowerSilhouette {
  kind: SilhouetteKind; blocks: TowerBlock[]
  /** the front notch: cells [i0,i1) x [0,j1) gone from storey `from` up */
  notch: { i0: number; i1: number; j1: number; from: number } | null
  roof: RoofStyle; roofH: number
  /** outline[n] (n < floors): storey n's cells */
  outline: Uint8Array[]
}
/** M360 s9: the parts budget per tower (one instanced draw call, 12 tris a part): the s8 generator's most over the 50 test seeds
 *  (2399 parts, measured 12-09 before s9), so a shaped tower costs no more than the boxes already shipped */
export const TOWER_PART_BUDGET = 2400
export const towerShapeFromUrl = (search: string) => new URLSearchParams(search).get('tshape') !== '0'
// ★ M360 s10 (Alex 12-09, from the s9 shots: the outside read OPEN, no walls): the FACADE. The shell is a SOLID wall from the floor
// to the ceiling with one normal-size window per pier bay (the seeded 3 / 4 cell rhythm): a window cell keeps a sill up to WIN_SILL
// and a wall from WIN_HEAD to the ceiling, every other cell is wall full height (a collapsed cell keeps its wall too: the floor fell in, the outer wall stands).
// The door, the terrace / roof parapets, the corner rules and the rnd stream (so the floor plans) are the s9 ones.
// ★ BEHIND THE FLAG like s9: buildTower(.., { facade: true }) (page.tsx: the ?tower=1 tower, &tfacade=0 = the open s9 shell). Off =
// the s9 shell byte for byte (the s8 golden holds), so Brightstead's spine tower keeps its shell until the tower flips live.
export const WIN_SILL = 1.0, WIN_HEAD = 4.2
/** the window's cell within its bay (the pier stands at cell 0) */
export const winCell = (pier: number) => Math.floor(pier / 2)
// ★ M360 s11 (Alex 12-09 on s10: "a little more random so it's not on every wall"): the WINDOW PLAN. Each storey's face line draws
// a density (WIN_DENSITY: some faces near blind, some full), each window slot (the s10 mid-bay cell) opens on its own draw under it,
// and an open slot sometimes becomes a PAIR (pier 4: the bay's cells 1 + 3 round a wall cell; pier 3: cells 1 + 2, each narrowed by
// WIN_MULLION / 2 so the pair reads as two windows, never one 4 m gap). A storey keeps at least WIN_MIN_OPEN of its slots open (the
// lowest draws, so still seeded): no storey is sealed, and none reads blind. Own hash streams per slot (seed/storey/face/cell): the
// floor plans' rnd stream, the door, the parapets and the silhouettes are untouched. Same seed = same windows.
export const WIN_DENSITY = [0.2, 0.45, 0.7, 0.95], WIN_PAIR = 0.18, WIN_MIN_OPEN = 0.25, WIN_MULLION = 0.7
type Face = 'n' | 's' | 'w' | 'e'
/** the open cells of one storey: key `${face}${i},${j}` -> the opening's span within the cell, [u0, u1] metres from its low end */
export function windowPlan(seed: string, n: number, pier: number, faceCells: (f: Face) => [number, number][], door: (f: Face, i: number, j: number) => boolean, inO: (n: number, i: number, j: number) => boolean): Map<string, [number, number]> {
  const C = TOWER_CELL, out = new Map<string, [number, number]>(), wc = winCell(pier)
  const slots: { f: Face; i: number; j: number; r: number; pair: boolean }[] = []
  for (const f of ['n', 's', 'w', 'e'] as const) {
    const ns = f === 'n' || f === 's', [di, dj] = f === 'n' ? [0, -1] : f === 's' ? [0, 1] : f === 'w' ? [-1, 0] : [1, 0]
    const edge = (i: number, j: number) => inO(n, i, j) && !inO(n, i + di, j + dj) && !door(f, i, j)
    for (const [i, j] of faceCells(f)) {
      const c = ns ? i : j
      if (c % pier !== wc || door(f, i, j)) continue
      const line = ns ? j : i, dens = WIN_DENSITY[Math.floor(towerRng(`${seed}/win/${n}/${f}/${line}`)() * WIN_DENSITY.length)]
      const r = towerRng(`${seed}/win/${n}/${f}/${i},${j}`), d = r()
      // a pair needs its cells on the same straight face (an edge cell, not the door)
      const at = (dc: number): [number, number] => (ns ? [i + dc, j] : [i, j + dc])
      const pairOk = pier === 4 ? edge(...at(-1)) && edge(...at(1)) : edge(...at(1))
      slots.push({ f, i, j, r: d / dens, pair: pairOk && r() < WIN_PAIR })
    }
  }
  // open: draw < density (r < 1); then the lowest draws up to WIN_MIN_OPEN of the storey's slots
  const order = slots.map((s, k) => k).sort((x, y) => slots[x].r - slots[y].r)
  const need = Math.ceil(slots.length * WIN_MIN_OPEN)
  order.forEach((k, rank) => {
    const s = slots[k]
    if (!(s.r < 1 || rank < need)) return
    const ns = s.f === 'n' || s.f === 's', key = (dc: number) => `${s.f}${ns ? s.i + dc : s.i},${ns ? s.j : s.j + dc}`
    if (!s.pair) out.set(key(0), [0, C])
    else if (pier === 4) { out.set(key(-1), [0, C]); out.set(key(1), [0, C]) }
    else { out.set(key(0), [0, C - WIN_MULLION / 2]); out.set(key(1), [WIN_MULLION / 2, C]) }
  })
  return out
}
export const towerFacadeFromUrl = (search: string) => new URLSearchParams(search).get('tfacade') !== '0'

export function towerSilhouette(seed: string, nx: number, nz: number, F: number, on: boolean, attempt = 0): TowerSilhouette {
  const blocks: TowerBlock[] = [{ i0: 0, j0: 0, i1: nx, j1: on ? CORE_ROWS : nz, h: F }]
  let kind: SilhouetteKind = 'box', notch: TowerSilhouette['notch'] = null, roof: RoofStyle = 'flat', roofH = 0
  if (on) {
    const rnd = towerRng(seed + '/shape' + (attempt ? `/${attempt}` : '')), ri = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1))
    const J = CORE_ROWS, fd = nz - J, far = (i0: number, i1: number, h: number, j0 = J, j1 = nz) => { if (h > 0 && i1 > i0 && j1 > j0) blocks.push({ i0, j0, i1, j1, h }) }
    kind = SILHOUETTE_KINDS[Math.floor(rnd() * SILHOUETTE_KINDS.length)]
    if (kind === 'stepped') {
      const m = J + ri(3, fd - 3), h1 = F - ri(1, 2)
      far(0, nx, h1, J, m); far(0, nx, Math.max(1, h1 - ri(1, 3)), m, nz)
    } else if (kind === 'L') {
      const s = Math.round(nx * (0.45 + rnd() * 0.2)), west = rnd() < 0.5, h = F - ri(0, 1), annex = rnd() < 0.5 ? ri(1, 2) : 0
      if (west) { far(0, s, h); far(s, nx, annex) } else { far(nx - s, nx, h); far(0, nx - s, annex) }
    } else if (kind === 'T') {
      const wd = Math.round(nx * (0.35 + rnd() * 0.2)), a = Math.floor((nx - wd) / 2) + ri(-2, 2)
      far(a, a + wd, F - ri(0, 2))
    } else if (kind === 'U') {
      const wa = Math.round(nx * (0.25 + rnd() * 0.1)), wb = Math.round(nx * (0.25 + rnd() * 0.1))
      far(0, wa, ri(2, F)); far(nx - wb, nx, ri(2, F))
    } else far(0, nx, ri(1, 2))
    if (rnd() < 0.5) { const c = ri(0, 2); notch = { i0: 6 + c, i1: nx - 6 - ri(0, 2), j1: ri(2, 4), from: ri(1, Math.max(1, F - 2)) } }
    roof = ROOF_STYLES[Math.floor(rnd() * ROOF_STYLES.length)]
    roofH = roof === 'mast' ? 12 + ri(0, 6) : roof === 'pylons' ? 3 + ri(0, 3) : 0
  }
  const outline = Array.from({ length: F }, (_, n) => {
    const o = new Uint8Array(nx * nz)
    for (const b of blocks) if (b.h > n) for (let j = b.j0; j < b.j1; j++) for (let i = b.i0; i < b.i1; i++) o[i + j * nx] = 1
    if (notch && n >= notch.from) for (let j = 0; j < notch.j1; j++) for (let i = notch.i0; i < notch.i1; i++) o[i + j * nx] = 0
    return o
  })
  return { kind, blocks, notch, roof, roofH, outline }
}

/** Build the tower. `at`: the footprint's world corner; `ground`: the land (the ground floor sits on its highest point). */
export function buildTower(seed: string, at: { x: number; z: number }, ground: (x: number, z: number) => number = () => 0, opts: { shape?: boolean; facade?: boolean } = {}): Tower {
  const fac = !!opts.facade
  if (!opts.shape) return buildOnce(seed, at, ground, -1, fac)
  // ★ M360 s9: a silhouette must keep the tower whole: the climb door -> roof, and SURVIVORS_PER_FLOOR survivors on each survivor
  // floor (a floor plan cut by a setback can seal a room's door or leave too few rooms). A seed draws up to SHAPE_TRIES silhouettes
  // (its own streams, in order) and keeps the first that passes; none = the s8 box. Same seed = same tower.
  for (let a = 0; a < SHAPE_TRIES; a++) {
    const t = buildOnce(seed, at, ground, a, fac), g = climbGraph(t)
    if (g.reached !== t.floors) continue
    const v = towerSurvivors(t, g)
    if (t.tags.every((tag, n) => tag !== 'survivors' || v.filter(x => x.floor === n).length === SURVIVORS_PER_FLOOR)) return t
  }
  return buildOnce(seed, at, ground, -1, fac)
}
export const SHAPE_TRIES = 6
function buildOnce(seed: string, at: { x: number; z: number }, ground: (x: number, z: number) => number, shapeTry: number, facade = false): Tower {
  const rnd = towerRng(seed)
  const nx = 22 + 2 * Math.floor(rnd() * 4), nz = 22 + 2 * Math.floor(rnd() * 4), C = TOWER_CELL
  const w = nx * C, d = nz * C
  const floorH = Math.round((8 + rnd() * 2) * 10) / 10
  const F = TOWER_FLOORS_MIN + Math.floor(rnd() * (TOWER_FLOORS_MAX - TOWER_FLOORS_MIN + 1))
  const PIER = rnd() < 0.5 ? 3 : 4             // the shell's pier rhythm
  const layouts = pickLayouts(rnd, F)
  let top = -Infinity, low = Infinity
  for (let z = 0; z <= d; z += 4) for (let x = 0; x <= w; x += 4) { const g = ground(at.x + x, at.z + z); top = Math.max(top, g); low = Math.min(low, g) }
  const y = Math.round((top + 0.4) * 10) / 10
  const floorY = (n: number) => y + n * floorH
  const N = nx * nz, parts: TowerPart[] = []
  const add = (kind: PartKind, floor: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
    parts.push({ kind, floor, x0: at.x + x0, y0, z0: at.z + z0, x1: at.x + x1, y1, z1: at.z + z1 })
  const plans = layouts.map(k => planOf(k, nx, nz, rnd))
  // ★ M360 s9: the silhouette; a plan cell outside its storey's outline, or on its edge (the shell's cells), is dropped
  const sil = towerSilhouette(seed, nx, nz, F, shapeTry >= 0, Math.max(0, shapeTry)), O = sil.outline
  const inO = (n: number, i: number, j: number) => i >= 0 && j >= 0 && i < nx && j < nz && !!O[n][i + j * nx]
  plans.forEach((p, n) => {
    for (let k = 0; k < N; k++) {
      const i = k % nx, j = Math.floor(k / nx)
      let inner = true
      for (let dj = -1; dj <= 1 && inner; dj++) for (let di = -1; di <= 1; di++) if (!inO(n, i + di, j + dj)) { inner = false; break }
      if (!inner) p.void[k] = p.wall[k] = p.column[k] = p.rubble[k] = p.machine[k] = p.stall[k] = 0
    }
  })
  const slab: Uint8Array[] = [], blocked: Uint8Array[] = []
  const collapse = new Uint8Array(N)
  for (let n = 0; n <= F; n++) {
    // slab n covers the storey below's outline (the ground: its own): where the storey above steps in, a terrace
    const base = O[Math.max(0, n - 1)]
    const p = plans[n] as Plan | undefined, s = Uint8Array.from(base), b = new Uint8Array(N)
    if (p && n > 0) for (let k = 0; k < N; k++) if (p.collapse[k]) collapse[k] = 1
    for (let k = 0; k < N; k++) {
      if (n > 0 && (collapse[k] || p?.void[k])) s[k] = 0
      if (p && s[k] && (p.wall[k] || p.column[k] || p.rubble[k] || p.machine[k] || p.stall[k])) b[k] = 1
    }
    slab.push(s); blocked.push(b)
  }
  const rise = (n: number) => floorH / Math.ceil(floorH / STEP_MAX_RISE)
  const holeLane = (n: number) => (n > 0 ? laneOf(n - 1, w) : null)   // the lane the stair below came up
  // a rail round a hole's open sides: both long sides (the full run, plus the low end's depth) and the low end between them, so no
  // two rails overlap (no coplanar tops); they stand ON the slab (seated into it, a rail's hole-side face would share the slab edge's
  // plane, facing the same way)
  const rails = (n: number, fy: number, hole: [number, number]) => {
    add('rail', n, hole[0] - RAIL_T, fy, RUN_Z0 - RAIL_T, hole[0], fy + RAIL_H, RUN_Z1)
    add('rail', n, hole[1], fy, RUN_Z0 - RAIL_T, hole[1] + RAIL_T, fy + RAIL_H, RUN_Z1)
    add('rail', n, hole[0], fy, RUN_Z0 - RAIL_T, hole[1], fy + RAIL_H, RUN_Z0)
  }
  for (let n = 0; n <= F; n++) {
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
    // the roof: a waist-high parapet round every edge of it (★ M360 s2: the rooftop arena is ENCLOSED: the outer faces AND every
    // collapse break). Per roof cell, per open side: the x-facing pieces take the cell's whole depth, the z-facing ones stop short of
    // them, so no two pieces overlap (no coplanar tops to z-fight; Alex 12-02 stair notes). ★ M360 s9: a TERRACE (slab n's cells
    // outside storey n's outline, where it steps in) takes the same parapet
    const terrace = (k: number) => n === F || !O[n][k]
    if (n > 0) {
      const open = (i: number, j: number) => i < 0 || j < 0 || i >= nx || j >= nz || !s[i + j * nx]
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (s[i + j * nx] && terrace(i + j * nx)) {
        const L = open(i - 1, j), R = open(i + 1, j), a = i * C, b = (i + 1) * C
        if (L) add('shell', n, a, fy, j * C, a + 0.5, fy + 1.2, (j + 1) * C)
        if (R) add('shell', n, b - 0.5, fy, j * C, b, fy + 1.2, (j + 1) * C)
        const u0 = L ? a + 0.5 : a, u1 = R ? b - 0.5 : b
        if (open(i, j - 1)) add('shell', n, u0, fy, j * C, u1, fy + 1.2, j * C + 0.5)
        if (open(i, j + 1)) add('shell', n, u0, fy, (j + 1) * C - 0.5, u1, fy + 1.2, (j + 1) * C)
      }
    }
    if (n === F) {
      // ★ M360 s9 ROOFLINE: pylons stand on every outer corner of the roof's parapet, or one mast on the first (seeded) corner. They
      // start on the parapet's top (no shared volume), 1.2 m square from the outer corner in
      if (sil.roof !== 'flat') {
        const open = (i: number, j: number) => i < 0 || j < 0 || i >= nx || j >= nz || !s[i + j * nx]
        const corners: [number, number][] = []
        for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (s[i + j * nx]) for (const [di, dj] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const)
          if (open(i + di, j) && open(i, j + dj)) corners.push([(di < 0 ? i : i + 1) * C - (di < 0 ? 0 : 1.2), (dj < 0 ? j : j + 1) * C - (dj < 0 ? 0 : 1.2)])
        // the mast takes the corner farthest from the door (the back of the tower), the pylons every corner
        const pick = sil.roof === 'mast' ? [corners.reduce((m, c) => (c[1] - c[0] * 0.01 > m[1] - m[0] * 0.01 ? c : m))] : corners
        for (const [x, z] of pick) add('pier', n, x, fy + 1.2, z, x + 1.2, fy + 1.2 + sil.roofH, z + 1.2)
      }
      continue
    }
    // ★ M360 s9: a machine house on a terrace that a block's top makes (the block stops below the roof), when the seed says so
    for (const bl of sil.blocks) if (bl.h === n && n > 0 && (bl.i0 + bl.j0 + n) % 3 !== 0) {
      const bw = Math.min(9, (bl.i1 - bl.i0) * C - 5), bd = Math.min(7, (bl.j1 - bl.j0) * C - 5)
      if (bw < 3 || bd < 3) continue
      const hx = bl.i0 * C + 2.5 + ((bl.i1 - bl.i0) * C - 5 - bw) * ((bl.i0 * 7 + n) % 5) / 4, hz = bl.j0 * C + 2.5 + ((bl.j1 - bl.j0) * C - 5 - bd) * ((bl.j1 * 3 + n) % 5) / 4
      let under = true
      for (let j = Math.floor(hz / C); j <= Math.floor((hz + bd) / C) && under; j++) for (let i = Math.floor(hx / C); i <= Math.floor((hx + bw) / C); i++) if (!s[i + j * nx] || O[n][i + j * nx]) { under = false; break }
      if (under) add('machine', n, hx, fy - SEAT, hz, hx + bw, fy + 2.4 + ((bl.i1 + n) % 4) * 0.5, hz + bd)
    }
    const ceil = floorY(n + 1) - TOWER_SLAB, p = plans[n]
    // interior blocks: walls and columns full height, rubble low
    // ★ M360 s8: a wall cell reaches to the cell edge toward each wall neighbour (a partition is one closed run, no post gaps); two
    // neighbours meet edge to edge (opposite faces), so no same-facing faces share a plane
    const isWall = (i: number, j: number) => i >= 0 && j >= 0 && i < nx && j < nz && !!blocked[n][i + j * nx] && !!p.wall[i + j * nx]
    for (let k = 0; k < N; k++) if (blocked[n][k]) {
      const i = k % nx, j = Math.floor(k / nx)
      if (p.column[k]) add('column', n, i * C + 0.5, fy - SEAT, j * C + 0.5, i * C + 1.5, ceil, j * C + 1.5)
      else if (p.wall[k]) add('wall', n, isWall(i - 1, j) ? i * C : i * C + 0.6, fy - SEAT, isWall(i, j - 1) ? j * C : j * C + 0.6, isWall(i + 1, j) ? (i + 1) * C : i * C + 1.4, ceil, isWall(i, j + 1) ? (j + 1) * C : j * C + 1.4)
      else if (p.rubble[k]) add('rubble', n, i * C + 0.2, fy - SEAT, j * C + 0.2, i * C + 1.8, fy + 0.8 + rnd() * 1.4, j * C + 1.8)
    }
    // the vats (one block per merged run, 3-5.5 m tall) and the counters (waist high)
    const live = (a: Uint8Array) => { const o = new Uint8Array(N); for (let k = 0; k < N; k++) if (a[k] && blocked[n][k]) o[k] = 1; return o }
    for (const [i0, j0, i1, j1] of rects(live(p.machine), nx, nz)) add('machine', n, i0 * C + 0.3, fy - SEAT, j0 * C + 0.3, i1 * C - 0.3, Math.min(ceil - 1, fy + 3 + Math.round(rnd() * 25) / 10), j1 * C - 0.3)
    for (const [i0, j0, i1, j1] of rects(live(p.stall), nx, nz)) add('stall', n, i0 * C + 0.2, fy - SEAT, j0 * C + 0.5, i1 * C - 0.2, fy + 1.1, j1 * C - 0.5)
    // ★ the shell: sill, piers every 3 cells, lintel. Big window gaps between. Over a collapsed cell: sill + stub pier only.
    // ★ M360 s9: the shell wraps the storey's OUTLINE: every outline cell, per open side (the next cell is outside the outline), one
    // run of the same pieces the s8 box had on its four faces (a rectangle outline builds exactly the s8 shell, in the same order)
    const faceCells = (face: 'n' | 's' | 'w' | 'e') => {
      const ns = face === 'n' || face === 's', [di, dj] = face === 'n' ? [0, -1] : face === 's' ? [0, 1] : face === 'w' ? [-1, 0] : [1, 0]
      const cells: [number, number][] = []
      if (ns) { for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (inO(n, i, j) && !inO(n, i + di, j + dj)) cells.push([i, j]) }
      else for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if (inO(n, i, j) && !inO(n, i + di, j + dj)) cells.push([i, j])
      return cells
    }
    const wins = facade ? windowPlan(seed, n, PIER, faceCells, (f, i, j) => n === 0 && f === 'n' && j === 0 && i * C >= DOOR_X[0] - 1 && (i + 1) * C <= DOOR_X[1] + 1, inO) : null
    const shellRun = (face: 'n' | 's' | 'w' | 'e') => {
      const ns = face === 'n' || face === 's'
      const cells = faceCells(face)
      for (const [i, j] of cells) {
        const c = ns ? i : j
        const broken = !s[i + j * nx]
        const a = c * C, b = (c + 1) * C
        // the face's outer plane (x for w / e, z for n / s) and the inward direction
        const P0 = face === 'n' ? j * C : face === 's' ? (j + 1) * C : face === 'w' ? i * C : (i + 1) * C, inw = face === 'n' || face === 'w' ? 1 : -1
        const span = (t: number): [number, number] => (inw > 0 ? [P0, P0 + t] : [P0 - t, P0])
        // ★ M360 s3: the corners belong to the n / s runs; a w / e run stops short of their depth there (the corner piers overlapped:
        // same-facing faces on one plane = z-fight). s9: a corner = this cell's n / s side is open too
        // (the n / s piece's depth at THIS corner: a pier only stands at a cell's low-x end, so an e corner meets a 0.5 m sill; the s8
        // box used the pier rule on its e face too and left a 0.4 m slit there on some seeds: kept with shape off, byte for byte)
        const cd = (cc: number) => (face === 'e' && shapeTry >= 0 ? 0.5 : cc % PIER === 0 ? 0.9 : 0.5)
        const lo = !ns && !inO(n, i, j - 1) ? j * C + cd(i) : -Infinity, hi = !ns && !inO(n, i, j + 1) ? (j + 1) * C - cd(i) : Infinity
        const box = (y0: number, y1: number, u0 = a, u1 = b) => {
          u0 = Math.max(u0, lo); u1 = Math.min(u1, hi)
          if (u1 <= u0) return
          const [q0, q1] = span(0.5)
          if (ns) add('shell', n, u0, y0, q0, u1, y1, q1)
          else add('shell', n, q0, y0, u0, q1, y1, u1)
        }
        const door = n === 0 && face === 'n' && j === 0 && a >= DOOR_X[0] - 1 && b <= DOOR_X[1] + 1
        if (door) { box(fy + 4.5, ceil); continue }
        if (c % PIER === 0) {   // a pier
          const [q0, q1] = span(0.9)
          const py0 = facade && broken ? fy - TOWER_SLAB : fy
          const pier = (y1: number) => { if (ns) add('pier', n, a, py0, q0, a + 1, y1, q1); else if (Math.min(a + 1, hi) > Math.max(a, lo)) add('pier', n, q0, py0, Math.max(a, lo), q1, y1, Math.min(a + 1, hi)) }
          const stub = broken ? fy + 2.5 + rnd() * 2 : ceil   // (the rnd draw stays: the floor plans keep their stream)
          pier(facade ? ceil : stub)
          if (facade) box(py0, ceil, a + 1, b)   // s10: wall beside the pier, no gap
          else {
            if (!broken) box(ceil - 1.5, ceil, a + 1, b)
            box(fy, fy + 1, a + 1, b)
          }
        } else if (facade) {
          // s10: one window per bay (its cell: winCell), else wall to the ceiling. Over a collapsed cell the floor fell in but the
          // outer wall stands (the s10 shots: ragged stubs stacked storey over storey read open again): the same wall, from the
          // missing slab's underside so no slit shows where the floor was
          // s11 (Alex 12-09: not on every wall): the seeded window plan says which cells open, and how wide (a pair's half is narrower)
          const y0 = broken ? fy - TOWER_SLAB : fy, o = wins!.get(`${face}${i},${j}`)
          if (o) {
            const [u0, u1] = [a + o[0], a + o[1]]
            box(y0, fy + WIN_SILL, u0, u1); box(fy + WIN_HEAD, ceil, u0, u1)
            if (u0 > a) box(y0, ceil, a, u0)
            if (u1 < b) box(y0, ceil, u1, b)
          } else box(y0, ceil)
        } else {
          box(fy, fy + 1)
          if (!broken) box(ceil - 1.5, ceil)
        }
      }
    }
    shellRun('n'); shellRun('s'); shellRun('w'); shellRun('e')
    // ★ the stair: this floor's core (E on even floors, W on odd), one lane climbing toward +z. Its steps stand SEAT down inside
    // this floor's slab (never on its bottom plane: the old flicker) and STAIR_INSET in from the hole they rise through
    const lane = laneOf(n, w), r = rise(n), steps = Math.round(floorH / r), run = (RUN_Z1 - RUN_Z0) / steps
    for (let k = 1; k <= steps; k++) {
      const za = RUN_Z0 + (k - 1) * run
      add('stair', n, lane[0] + STAIR_INSET, fy - SEAT, za, lane[1] - STAIR_INSET, fy + k * r, za + run)
    }
    if (hole) rails(n, fy, hole)
  }
  // the roof's own hole rail
  rails(F, floorY(F), holeLane(F)!)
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
  const roofY = floorY(F)
  const stairs: TowerStair[] = Array.from({ length: F }, (_, n) => { const l = laneOf(n, w); return { floor: n, core: stairCore(n), x0: at.x + l[0], x1: at.x + l[1], z0: at.z + RUN_Z0, z1: at.z + RUN_Z1 } })
  const tags = Array.from({ length: F + 1 }, (_, n) => floorTag(n, F))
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
  const t: Tower = { seed, x0: at.x, z0: at.z, y, w, d, nx, nz, floorH, floors: F, pier: PIER, facade, layouts, tags, stairs, parts, silhouette: sil, outline: O, slab, blocked, floorY, route: [], door: { x: 0, y, z: 0 }, roofY, solids }
  // ★ the route = the walk graph's own path (M360 s3): door -> across floor 0 to its stair (core E) -> up -> across floor 1 to core W
  // ... -> the roof's middle. Each floor's leg follows the graph's cells, so it goes round the voids, walls and rails
  const P = (x: number, yy: number, z: number): TowerPoint => ({ x: at.x + x, y: yy, z: at.z + z })
  const g = climbGraph(t)
  t.route = [P(doorMid, ground(at.x + doorMid, at.z - zOut - 2), -zOut - 2), P(doorMid, y, 1), ...g.route]
  t.door = t.route[1]
  return t
}

/** The walk graph (M360 s3): the floor cells a keeper can stand in (slab under, not in a stair hole, nothing but floor at body
 *  height), 4-way on a floor; each floor's stair joins its foot cell to its landing cell on the floor above. From the door it walks
 *  the SHORTEST way across each floor to that floor's stair, then up, to the roof's middle. `legs[n]` = metres walked on floor n
 *  (the offset-stair rule: it must cross the floor); `route` = the walker's waypoints (the corners of each leg + the flights). */
export interface ClimbGraph { reached: number; perFloor: boolean[]; legs: number[]; route: TowerPoint[]
  /** M360 s4: floor n's walked cells (the leg from its landing to its stair, or to the roof's middle) */
  paths: number[][]
  /** M360 s4: floor n's cell test (a keeper can stand there) */
  free: (n: number, k: number) => boolean }
export function climbGraph(t: Tower): ClimbGraph {
  const { nx, nz, slab, blocked } = t, C = TOWER_CELL, N = nx * nz
  const cellOf = (x: number, z: number) => { const i = Math.floor((x - t.x0) / C), j = Math.floor((z - t.z0) / C); return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : i + j * nx }
  const ctr = (k: number) => ({ x: t.x0 + ((k % nx) + 0.5) * C, z: t.z0 + (Math.floor(k / nx) + 0.5) * C })
  const inHole = (n: number, k: number) => {   // a cell whose middle is over this floor's stair hole is no floor
    if (n === 0) return false
    const h = t.stairs[n - 1], c = ctr(k)
    return c.x > h.x0 && c.x < h.x1 && c.z > h.z0 && c.z < h.z1
  }
  const clear = (n: number, k: number) => { const c = ctr(k), fy = t.floorY(n), H = 0.45; return !t.solids(c.x - H, fy + 0.4, c.z - H, c.x + H, fy + 1.8, c.z + H).some(b => b.kind !== 'slab') }
  const free = (n: number, k: number) => k >= 0 && k < N && !!slab[n][k] && !blocked[n][k] && !inHole(n, k) && clear(n, k)
  const mid = (s: TowerStair) => (s.x0 + s.x1) / 2
  const foot = (n: number) => cellOf(mid(t.stairs[n]), t.stairs[n].z0 - 1.5)
  const land = (n: number) => cellOf(mid(t.stairs[n]), t.stairs[n].z1 + 1.5)   // on floor n+1
  // the roof's middle: the free roof cell nearest the footprint's middle
  const roofMid = () => { let best = -1, bd = Infinity
    for (let k = 0; k < N; k++) { const i = k % nx, j = Math.floor(k / nx), dd = Math.hypot(i + 0.5 - nx / 2, j + 0.5 - nz / 2); if (dd < bd && free(t.floors, k)) { bd = dd; best = k } }
    return best }
  /** the shortest 4-way path a -> b on floor n (cells), or null */
  const path = (n: number, a: number, b: number): number[] | null => {
    if (b < 0) return null
    const from = new Int32Array(N).fill(-2), q = [a]; from[a] = -1
    for (let h = 0; h < q.length; h++) {
      const k = q[h]; if (k === b) break
      const i = k % nx
      for (const m of [i > 0 ? k - 1 : -1, i < nx - 1 ? k + 1 : -1, k - nx, k + nx]) if (m >= 0 && m < N && from[m] === -2 && free(n, m)) { from[m] = k; q.push(m) }
    }
    if (from[b] === -2) return null
    const out: number[] = []
    for (let k = b; k !== -1; k = from[k]) out.push(k)
    return out.reverse()
  }
  const route: TowerPoint[] = [], legs: number[] = [], perFloor: boolean[] = [], paths: number[][] = []
  const corners = (n: number, cells: number[]) => {   // the leg's corner cells as waypoints
    const fy = t.floorY(n)
    cells.forEach((k, idx) => {
      const prev = cells[idx - 1], next = cells[idx + 1]
      if (prev === undefined || next === undefined || next - k !== k - prev) { const c = ctr(k); route.push({ x: c.x, y: fy, z: c.z }) }
    })
  }
  let start = cellOf(t.x0 + (DOOR_X[0] + DOOR_X[1]) / 2, t.z0 + 1), reached = -1
  for (let n = 0; n <= t.floors; n++) {
    if (!free(n, start)) { perFloor.push(false); break }
    reached = n
    const goal = n === t.floors ? roofMid() : foot(n)
    const cells = path(n, start, goal)
    perFloor.push(!!cells)
    if (!cells) break
    legs.push((cells.length - 1) * C); paths.push(cells)
    corners(n, cells)
    if (n === t.floors) break
    // the flight: onto the first step, up the lane, out onto the landing
    const s = t.stairs[n], x = mid(s)
    route.push({ x, y: t.floorY(n), z: s.z0 - 0.6 }, { x, y: t.floorY(n), z: s.z0 + 0.4 }, { x, y: t.floorY(n + 1), z: s.z1 + 0.9 })
    start = land(n)
  }
  return { reached, perFloor, legs, route, paths, free }
}

/** M360 s4: the SURVIVORS graybox (Alex 12-01: the top 3 floors below the roof hold Moglin survivors). Per survivor floor, a few
 *  spots in the rooms OFF the walk path: a cell a keeper can stand in, reached from the floor's walked leg, SURV_OFF cells
 *  (6-14 m) away from it, seen from it (nothing solid between a walked cell at eye height and the spot), >= SURV_GAP cells apart.
 *  Markers only (not solids): the walk graph is the same with them as without. Seeded off the tower's seed. */
export interface TowerSurvivor { id: string; floor: number; x: number; y: number; z: number; yaw: number; off: number }
export const SURVIVORS_PER_FLOOR = 3
export const SURV_OFF: [number, number] = [3, 7]
const SURV_GAP = 4
/** metres a survivor stands clear of the walked line (route legs + flights touching its floor) */
export const SURV_CLEAR = 4
/** the shortest distance (m, across) from a point on floor n to the route's segments that touch that floor */
export function offRoute(t: Tower, n: number, x: number, z: number): number {
  const fy = t.floorY(n), R = t.route
  let best = Infinity
  for (let q = 1; q < R.length; q++) {
    const a = R[q - 1], b = R[q]
    if (Math.abs(a.y - fy) > 0.01 && Math.abs(b.y - fy) > 0.01) continue
    const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz, u = L2 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / L2)) : 0
    best = Math.min(best, Math.hypot(x - (a.x + dx * u), z - (a.z + dz * u)))
  }
  return best
}
export function towerSurvivors(t: Tower, g: ClimbGraph = climbGraph(t)): TowerSurvivor[] {
  const { nx, nz } = t, C = TOWER_CELL, N = nx * nz, rnd = towerRng(t.seed + ':survivors'), out: TowerSurvivor[] = []
  const ctr = (k: number) => ({ x: t.x0 + ((k % nx) + 0.5) * C, z: t.z0 + (Math.floor(k / nx) + 0.5) * C })
  for (let n = 0; n < t.floors; n++) {
    const walk = g.paths[n]
    if (t.tags[n] !== 'survivors' || !walk?.length) continue
    // cells (4-way over free cells) from the walked leg; -1 = not reached from it
    const dist = new Int32Array(N).fill(-1), q: number[] = []
    for (const k of walk) { dist[k] = 0; q.push(k) }
    for (let h = 0; h < q.length; h++) {
      const k = q[h], i = k % nx
      for (const m of [i > 0 ? k - 1 : -1, i < nx - 1 ? k + 1 : -1, k - nx, k + nx]) if (m >= 0 && m < N && dist[m] < 0 && g.free(n, m)) { dist[m] = dist[k] + 1; q.push(m) }
    }
    const fy = t.floorY(n)
    const clearLine = (a: { x: number; z: number }, b: { x: number; z: number }) => {
      const L = Math.hypot(b.x - a.x, b.z - a.z), steps = Math.ceil(L / 0.5)
      for (let s = 1; s < steps; s++) {
        const u = s / steps, x = a.x + (b.x - a.x) * u, z = a.z + (b.z - a.z) * u, y = fy + 1.5 + (0.6 - 1.5) * u
        if (t.solids(x - 0.1, y - 0.1, z - 0.1, x + 0.1, y + 0.1, z + 0.1).some(p => p.kind !== 'slab')) return false
      }
      return true
    }
    const cand: number[] = []
    for (let k = 0; k < N; k++) if (dist[k] >= SURV_OFF[0] && dist[k] <= SURV_OFF[1]) cand.push(k)
    for (let k = cand.length - 1; k > 0; k--) { const m = Math.floor(rnd() * (k + 1)); [cand[k], cand[m]] = [cand[m], cand[k]] }
    const picked: number[] = []
    for (const k of cand) {
      if (picked.length >= SURVIVORS_PER_FLOOR) break
      const i = k % nx, j = Math.floor(k / nx)
      if (picked.some(o => Math.hypot((o % nx) - i, Math.floor(o / nx) - j) < SURV_GAP)) continue
      const c = ctr(k)
      // off the walked LINE too (the grid distance goes round walls: a spot behind a thin wall can stand a cell from the route)
      if (offRoute(t, n, c.x, c.z) < SURV_CLEAR) continue
      // seen from the walk: the nearest walked cells first
      const near = walk.map(w => ({ w, d: Math.hypot((w % nx) - i, Math.floor(w / nx) - j) })).sort((a, b) => a.d - b.d).slice(0, 6)
      const from = near.find(o => clearLine(ctr(o.w), c))
      if (!from) continue
      picked.push(k)
      const f = ctr(from.w)
      out.push({ id: `surv-${n}-${picked.length}`, floor: n, x: c.x, y: fy, z: c.z, yaw: Math.atan2(f.x - c.x, f.z - c.z), off: dist[k] })
    }
  }
  return out
}

/** Where to stand the tower near a point:the flattest clear spot on a ring round it (deterministic). */
export function pickTowerSite(cx: number, cz: number, ground: (x: number, z: number) => number, busy: (x: number, z: number, r: number) => number = () => 0, size = 52, rings: readonly number[] = [60, 80, 100]): { x: number; z: number } {
  let best = { x: cx + 60, z: cz - size / 2 }, bs = Infinity
  for (const r of rings) for (let a = 0; a < 16; a++) {
    const mx = cx + Math.cos((a / 16) * Math.PI * 2) * r, mz = cz + Math.sin((a / 16) * Math.PI * 2) * r
    let lo = Infinity, hi = -Infinity
    for (let z = -size / 2; z <= size / 2; z += 6.5) for (let x = -size / 2; x <= size / 2; x += 6.5) { const g = ground(mx + x, mz + z); lo = Math.min(lo, g); hi = Math.max(hi, g) }
    if (!Number.isFinite(lo)) continue
    const score = hi - lo + busy(mx, mz, size * 0.75) * 4 + (lo < 0.2 ? 50 : 0) + r * 0.02
    if (score < bs) { bs = score; best = { x: mx - size / 2, z: mz - size / 2 } }
  }
  return best
}

/** M396 s4: how many paths come within `r` (plus the path's half width) of (x, z): the site picker's keep-off for a city's streets
 *  (Brightstead's plaza is where its four main paths meet, plan §B2). Segment distance, so a long straight leg counts too. */
export function pathHits(paths: readonly { pts: readonly (readonly [number, number, ...(number | undefined)[]])[]; hw?: number }[], x: number, z: number, r: number, hw0 = 1.6): number {
  let n = 0
  for (const p of paths) {
    const lim = r + (p.hw ?? hw0)
    for (let k = 1; k < p.pts.length; k++) {
      const ax = p.pts[k - 1][0], az = p.pts[k - 1][1], bx = p.pts[k][0], bz = p.pts[k][1], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz
      const t = L2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)) : 0
      if (Math.hypot(ax + dx * t - x, az + dz * t - z) < lim) { n++; break }
    }
  }
  return n
}

/** M360 s2: the roof's stair hole (world rect, the rail round it included): no rooftop Hollow stands in it */
export function roofHole(t: Tower): { x0: number; z0: number; x1: number; z1: number } {
  const h = t.stairs[t.floors - 1]
  return { x0: h.x0 - RAIL_T - 0.4, z0: h.z0 - RAIL_T, x1: h.x1 + RAIL_T + 0.4, z1: h.z1 + 0.4 }
}

/** ?tower=1 (M360 s1): the graybox tower, off by default. */
export const towerFromUrl = (search: string) => new URLSearchParams(search).get('tower') === '1'
export const TOWER_SEED = 'm360-s1'
/** M360 s8: `&tseed=<seed>` stands another tower (a look at the generator); otherwise TOWER_SEED. Seeds are short [a-z0-9-]. */
export const towerSeedFromUrl = (search: string) => { const s = new URLSearchParams(search).get('tseed'); return s && /^[a-z0-9-]{1,24}$/i.test(s) ? s : TOWER_SEED }

/** The walker's shape with the tower's parts added to its solids (null = the shape as it was). */
export function withTower<S extends Shape>(shape: S, t: Tower | null): S {
  if (!t) return shape
  return { ...shape, solids(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) { const a = shape.solids(x0, y0, z0, x1, y1, z1), b = t.solids(x0, y0, z0, x1, y1, z1); return b.length ? [...a, ...b] : a } }
}
