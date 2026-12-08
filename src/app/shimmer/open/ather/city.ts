// ── M360 s6: THE GRAYBOX CITY round the tower (row M360: "city = maze of 1-3 floor buildings + non-enterable filler") ────────
// GENERATED from the tower's seed, never modelled, like the tower: an 8 m grid round the tower's footprint (CITY_RING cells out
// each side). The STREETS are a maze (a seeded depth-first maze on the odd cells, a few extra links cut so it has loops), a ring
// road hugs the tower, its door has a clear approach, and a gate opens in each side of the city's edge (the one nearest the
// arrival first). Every other cell is a LOT: one building, 1-3 storeys of 4 m. Some are ENTERABLE (a shell with a doorway on a
// street, a floor, ceilings per storey, a roof: the ground storey is walked into), the rest are FILLER (one solid block).
// Lots the land keeps busy (a tree, a placed thing, Greg's arrival) stay open yards. Graybox only: no art, no Hollows, no text.
//
// ★ PURE (no three, no react). The parts ARE the collision (terrain-world Box) and the render (city-view.tsx: one InstancedMesh).
// ★ NO Z-FIGHT (the tower's rule): a shell's walls stand ON its floor slab (seated, their outer faces would share its edge planes), the x-facing walls take the full depth and the
// z-facing ones stop short of them, the door's lintel sits between its jambs, the roof sits ON the walls.

import type { Box, Shape } from '../terrain-world'
import type { Terrain } from './combat'
import { towerRng, type Tower, type TowerPoint } from './tower'
import { segEnter } from '../shared/zone-roof'
import { GP_CELL, pathOf, type GroundPaint } from './ground-paint'

export const CITY_CELL = 8
export const CITY_RING = 7                  // cells of city beyond the tower's footprint, each side
export const CITY_STOREY = 4
const WALL = 0.4, INSET = 0.6, DOOR_W = 2.4, DOOR_H = 3.2, STEP_RISE = 0.3, STEP_RUN = 0.6, MAX_STEPS = 10
export type CityPartKind = 'floor' | 'wall' | 'ceiling' | 'roof' | 'filler' | 'step'
export interface CityPart extends Box { kind: CityPartKind; b: number }
/** M502: 'wild' = land of a painted city's grid that is no block (outside the ring, an open run to the edge, a paint hole) */
export type CellKind = 'street' | 'lot' | 'tower' | 'yard' | 'wild'
export interface CityBuilding {
  id: number; i: number; j: number
  x0: number; z0: number; x1: number; z1: number
  /** the ground storey's walking surface */
  y: number
  storeys: number
  enter: boolean
  /** an enterable building's doorway: its side, the middle of the gap on the wall's outer face, the street cell it opens on */
  door?: { side: 'n' | 's' | 'w' | 'e'; x: number; z: number; street: number; steps: number }
}
export interface City {
  seed: string
  x0: number; z0: number; nx: number; nz: number
  cells: CellKind[]
  buildings: CityBuilding[]
  parts: CityPart[]
  /** the edge cells open to the outside (street) */
  gates: number[]
  /** waypoints a walker follows from the first gate (nearest the arrival) along the streets to the tower's door front */
  route: TowerPoint[]
  /** waypoints from the route's street into one enterable building's ground storey (the nearest the first gate) */
  visit: { b: number; route: TowerPoint[] } | null
  solids: (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => CityPart[]
  /** per cell: the building standing on it (index into buildings) or -1 */
  at?: Int32Array
  /** M502: draw in chunks of this many metres (frustum-culled apart); unset = one mesh (M360) */
  chunk?: number
}

// ── M360 s7b (Alex 12-03: "denser"): the maze's nodes every 3 cells, not 2, so between two streets stand TWO lots (back to back,
// a block) instead of one, streets ~1/3 of the city instead of ~1/2; taller blocks (most 2-3 storeys). ──
export const MAZE_STEP = 3
const LOOP_P = 0.04
/** the city's grid round a tower: cell counts a multiple of MAZE_STEP, CITY_RING cells past the footprint each side */
export function cityGrid(t: Pick<Tower, 'x0' | 'z0' | 'w' | 'd'>): { x0: number; z0: number; nx: number; nz: number } {
  let nx = Math.ceil(t.w / CITY_CELL) + 2 * CITY_RING, nz = Math.ceil(t.d / CITY_CELL) + 2 * CITY_RING
  // s7b: the maze's nodes sit every MAZE_STEP cells (1, 4, 7, ...), never on the edge row: round up to a multiple of it
  while (nx % MAZE_STEP) nx++
  while (nz % MAZE_STEP) nz++
  return { x0: t.x0 - CITY_RING * CITY_CELL, z0: t.z0 - CITY_RING * CITY_CELL, nx, nz }
}

// ── M360 s7 (Alex 12-03: "clear the trees in the city and fill every lot"): the city's ground grows no Wilds tree, crystal or
// stone. It rides the Wilds' parse-time keep-out (wilds-world `keepOut`, the M84 zone rule: ids still counted, so nothing outside
// renumbers and a prune saved inside finds its id again when the city goes), so the scene, the walker's trunks, treesNear and the
// forage spots all lose them together. Off (no city) = the keep-out handed back untouched, the very same function. ──
/** the city's footprint (world rect) + a crown's margin, so no tree outside leans into an edge lot */
export const CITY_KEEP_MARGIN = 5
export function cityFootprint(t: Pick<Tower, 'x0' | 'z0' | 'w' | 'd'>): { x0: number; z0: number; x1: number; z1: number } {
  const g = cityGrid(t), m = CITY_KEEP_MARGIN
  return { x0: g.x0 - m, z0: g.z0 - m, x1: g.x0 + g.nx * CITY_CELL + m, z1: g.z0 + g.nz * CITY_CELL + m }
}
/** the Wilds keep-out with the city's footprint added (null footprint = `base` itself) */
export function cityKeepOut(base: ((x: number, z: number) => boolean) | undefined, fp: { x0: number; z0: number; x1: number; z1: number } | null): ((x: number, z: number) => boolean) | undefined {
  if (!fp) return base
  const inFp = (x: number, z: number) => x >= fp.x0 && x <= fp.x1 && z >= fp.z0 && z <= fp.z1
  return base ? (x, z) => inFp(x, z) || base(x, z) : inFp
}

const SIDES = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] } as const
type Side = keyof typeof SIDES

/** Build the city round a tower. `busy(x, z, r)` > 0 keeps a lot open (a yard); `clear` circles stay open; `from` = the arrival
 *  (the first gate is the edge street cell nearest it). */
export function buildCity(seed: string, t: Tower, ground: (x: number, z: number) => number, opts: { busy?: (x: number, z: number, r: number) => number; clear?: { x: number; z: number; r: number }[]; from?: { x: number; z: number } } = {}): City {
  const rnd = towerRng(seed + ':city'), C = CITY_CELL
  const { nx, nz, x0: X0, z0: Z0 } = cityGrid(t), N = nx * nz
  const rect = (k: number) => { const i = k % nx, j = Math.floor(k / nx); return { x0: X0 + i * C, z0: Z0 + j * C, x1: X0 + (i + 1) * C, z1: Z0 + (j + 1) * C } }
  const ctr = (k: number) => { const r = rect(k); return { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 } }
  const over = (k: number, x0: number, z0: number, x1: number, z1: number) => { const r = rect(k); return r.x0 < x1 && r.x1 > x0 && r.z0 < z1 && r.z1 > z0 }
  const cells: CellKind[] = new Array(N).fill('lot')
  // the tower's footprint (+1 m) is the tower's; the ring of cells round it is the ring road
  const tw = { x0: t.x0 - 1, z0: t.z0 - 1, x1: t.x0 + t.w + 1, z1: t.z0 + t.d + 1 }
  for (let k = 0; k < N; k++) if (over(k, tw.x0, tw.z0, tw.x1, tw.z1)) cells[k] = 'tower'
  const forced = new Uint8Array(N)
  for (let k = 0; k < N; k++) if (cells[k] !== 'tower' && over(k, tw.x0 - C, tw.z0 - C, tw.x1 + C, tw.z1 + C)) forced[k] = 1
  // the door's approach: from the door out past the foot of its steps
  const doorFront = t.route[0]
  for (let k = 0; k < N; k++) if (cells[k] !== 'tower' && over(k, t.x0 + 2, doorFront.z - C, t.x0 + 10, t.z0)) forced[k] = 1
  // ★ the maze: nodes on the odd cells (never the edge row), a depth-first carve from a seeded node; the cell between two linked
  // nodes is street too
  const node = (i: number, j: number) => i % MAZE_STEP === 1 && j % MAZE_STEP === 1 && i > 0 && j > 0 && i < nx - 1 && j < nz - 1 && cells[i + j * nx] !== 'tower'
  const nodes: number[] = []
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (node(i, j)) nodes.push(i + j * nx)
  const seen = new Uint8Array(N)
  const street = new Uint8Array(N)
  const S = MAZE_STEP, DIRS = Object.values(SIDES) as readonly (readonly [number, number])[]
  // the cells between node (i, j) and the next one along (di, dj); null = a tower cell in the way
  const link = (i: number, j: number, di: number, dj: number) => { const o: number[] = []; for (let q = 1; q < S; q++) { const m = i + q * di + (j + q * dj) * nx; if (cells[m] === 'tower') return null; o.push(m) } return o }
  const stack = [nodes[Math.floor(rnd() * nodes.length)]]
  seen[stack[0]] = 1; street[stack[0]] = 1
  while (stack.length) {
    const k = stack[stack.length - 1], i = k % nx, j = Math.floor(k / nx)
    const next = DIRS.map(([di, dj]) => [i + S * di, j + S * dj, di, dj]).filter(([a, b, di, dj]) => node(a, b) && !seen[a + b * nx] && link(i, j, di, dj))
    if (!next.length) { stack.pop(); continue }
    const [a, b, di, dj] = next[Math.floor(rnd() * next.length)]
    seen[a + b * nx] = 1; street[a + b * nx] = 1; for (const m of link(i, j, di, dj)!) street[m] = 1
    stack.push(a + b * nx)
  }
  // a node the tower cut off from the carve (none on a sane footprint) still gets the ring road through `forced`
  for (const k of nodes) if (!seen[k]) street[k] = 1
  for (let k = 0; k < N; k++) if (forced[k]) street[k] = 1
  // loops: a few unlinked node pairs open up (a maze you can circle, not one long corridor)
  for (const k of nodes) {
    const i = k % nx, j = Math.floor(k / nx)
    for (const [di, dj] of [[1, 0], [0, 1]] as const) {
      const l = node(i + S * di, j + S * dj) ? link(i, j, di, dj) : null
      if (l && !l.every(m => street[m]) && rnd() < LOOP_P) for (const m of l) street[m] = 1
    }
  }
  // the gates: one per side of the edge, opposite a node row/column (so it meets the maze); the one nearest the arrival first
  const gates: number[] = []
  const odd = (n: number) => { const o: number[] = []; for (let q = 1; q < n - 1; q += MAZE_STEP) o.push(q); return o }
  const pickOdd = (n: number) => { const o = odd(n); return o[Math.floor(rnd() * o.length)] }
  for (const side of ['n', 's', 'w', 'e'] as Side[]) {
    const k = side === 'n' ? pickOdd(nx) : side === 's' ? pickOdd(nx) + (nz - 1) * nx : side === 'w' ? pickOdd(nz) * nx : pickOdd(nz) * nx + nx - 1
    street[k] = 1; gates.push(k)
  }
  if (opts.from) {
    const f = opts.from
    gates.sort((a, b) => Math.hypot(ctr(a).x - f.x, ctr(a).z - f.z) - Math.hypot(ctr(b).x - f.x, ctr(b).z - f.z))
  }
  // ONE network: a street piece the maze never reached (the ring road on a step-3 lattice can miss every node) is joined to the
  // rest by the shortest run of cells through the lots
  for (let guard = 0; guard < 16; guard++) {
    const comp = new Int32Array(N).fill(-1); let nc = 0
    for (let k = 0; k < N; k++) if (street[k] && cells[k] !== 'tower' && comp[k] < 0) {
      const q = [k]; comp[k] = nc
      for (let h = 0; h < q.length; h++) { const c = q[h], i = c % nx; for (const m of [i > 0 ? c - 1 : -1, i < nx - 1 ? c + 1 : -1, c - nx, c + nx]) if (m >= 0 && m < N && street[m] && cells[m] !== 'tower' && comp[m] < 0) { comp[m] = nc; q.push(m) } }
      nc++
    }
    if (nc <= 1) break
    // BFS from the smallest piece's cells over non-tower cells to any street of another piece
    const size = new Int32Array(nc); for (let k = 0; k < N; k++) if (comp[k] >= 0) size[comp[k]]++
    let small = 0; for (let c = 1; c < nc; c++) if (size[c] < size[small]) small = c
    const from = new Int32Array(N).fill(-2), q: number[] = []
    for (let k = 0; k < N; k++) if (comp[k] === small) { from[k] = -1; q.push(k) }
    let hit = -1
    for (let h = 0; h < q.length && hit < 0; h++) { const c = q[h], i = c % nx; for (const m of [i > 0 ? c - 1 : -1, i < nx - 1 ? c + 1 : -1, c - nx, c + nx]) if (m >= 0 && m < N && from[m] === -2 && cells[m] !== 'tower') { from[m] = c; if (comp[m] >= 0 && comp[m] !== small) { hit = m; break } q.push(m) } }
    if (hit < 0) break
    for (let k = from[hit]; k >= 0 && comp[k] !== small; k = from[k]) street[k] = 1
  }
  for (let k = 0; k < N; k++) if (cells[k] !== 'tower' && street[k]) cells[k] = 'street'
  // yards: busy land (a tree, a placed thing) and the clear circles (Greg's arrival) keep their lot open
  for (let k = 0; k < N; k++) {
    if (cells[k] !== 'lot') continue
    const c = ctr(k), r = rect(k)
    const inClear = (opts.clear ?? []).some(q => Math.max(Math.abs(c.x - q.x) - C / 2, 0) ** 2 + Math.max(Math.abs(c.z - q.z) - C / 2, 0) ** 2 < q.r * q.r)
    if (inClear || (opts.busy && opts.busy(c.x, c.z, C / 2) > 0) || !Number.isFinite(ground(r.x0, r.z0))) cells[k] = 'yard'
  }
  const { buildings, parts, solids, at } = standCity(rnd, X0, Z0, nx, nz, cells, ground)
  const city: City = { seed, x0: X0, z0: Z0, nx, nz, cells, buildings, parts, gates, route: [], visit: null, solids, at }
  // ── the route: the first gate -> the streets -> the tower's door front ──
  const walkable = (k: number) => cells[k] === 'street'
  const goal = (() => { let best = -1, bd = Infinity; for (let k = 0; k < N; k++) if (cells[k] === 'street') { const c = ctr(k), d = Math.hypot(c.x - doorFront.x, c.z - doorFront.z); if (d < bd) { bd = d; best = k } } return best })()
  const path = cityPath(city, gates[0], goal, walkable)
  if (path) {
    const P = (k: number) => { const c = ctr(k); return { x: c.x, y: ground(c.x, c.z), z: c.z } }
    path.forEach((k, idx) => { const a = path[idx - 1], b = path[idx + 1]; if (a === undefined || b === undefined || b - k !== k - a) city.route.push(P(k)) })
    city.route.push({ x: doorFront.x, y: doorFront.y, z: doorFront.z })
    // the visit: the enterable building whose doorway opens on the route's street nearest the gate
    // the visit: the enterable building whose doorway opens on the route's street nearest the gate; none on it = the one whose
    // doorway is the fewest street cells from the route's end (the walk goes on from the tower's door front along the streets)
    const onPath = new Map(path.map((k, idx) => [k, idx]))
    let cand = buildings.filter(b => b.enter && onPath.has(b.door!.street)).sort((a, b) => onPath.get(a.door!.street)! - onPath.get(b.door!.street)!)[0]
    let lead: number[] = []
    if (!cand) {
      let best: number[] | null = null
      for (const b of buildings) if (b.enter) { const q = cityPath(city, goal, b.door!.street, walkable); if (q && (!best || q.length < best.length)) { best = q; cand = b } }
      lead = best ?? []
    }
    if (cand) {
      const d = cand.door!, [dx, dz] = SIDES[d.side], c = ctr(d.street), outD = d.steps * STEP_RUN + 1
      const leadPts = lead.slice(0, -1).filter((k, idx) => { const a = lead[idx - 1], b = lead[idx + 1]; return a === undefined || b === undefined || b - k !== k - a }).map(k => { const q = ctr(k); return { x: q.x, y: ground(q.x, q.z), z: q.z } })
      city.visit = { b: cand.id, route: [
        ...leadPts,
        { x: c.x, y: ground(c.x, c.z), z: c.z },
        { x: d.x + dx * outD, y: ground(d.x + dx * outD, d.z + dz * outD), z: d.z + dz * outD },
        { x: d.x - dx * 1.2, y: cand.y, z: d.z - dz * 1.2 },
        { x: (cand.x0 + cand.x1) / 2, y: cand.y, z: (cand.z0 + cand.z1) / 2 },
      ] }
    }
  }
  return city
}

/** the buildings on every 'lot' cell + the walker's bucket query (M360 s6's loop, shared with M502's painted-lot city) */
function standCity(rnd: () => number, X0: number, Z0: number, nx: number, nz: number, cells: CellKind[], ground: (x: number, z: number) => number) {
  const C = CITY_CELL, N = nx * nz
  const rect = (k: number) => { const i = k % nx, j = Math.floor(k / nx); return { x0: X0 + i * C, z0: Z0 + j * C, x1: X0 + (i + 1) * C, z1: Z0 + (j + 1) * C } }
  const parts: CityPart[] = [], buildings: CityBuilding[] = []
  const add = (kind: CityPartKind, b: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => parts.push({ kind, b, x0, y0, z0, x1, y1, z1 })
  const open = (k: number, s: Side) => {
    const i = k % nx + SIDES[s][0], j = Math.floor(k / nx) + SIDES[s][1]
    if (i < 0 || j < 0 || i >= nx || j >= nz) return true
    return cells[i + j * nx] !== 'lot'
  }
  const streetOn = (k: number, s: Side) => {
    const i = k % nx + SIDES[s][0], j = Math.floor(k / nx) + SIDES[s][1]
    return i >= 0 && j >= 0 && i < nx && j < nz && cells[i + j * nx] === 'street' ? i + j * nx : -1
  }
  for (let k = 0; k < N; k++) {
    if (cells[k] !== 'lot') continue
    const r = rect(k)
    // set back off every open side (street / yard / tower / the edge), flush against a neighbouring lot
    const x0 = r.x0 + (open(k, 'w') ? INSET : 0), x1 = r.x1 - (open(k, 'e') ? INSET : 0)
    const z0 = r.z0 + (open(k, 'n') ? INSET : 0), z1 = r.z1 - (open(k, 's') ? INSET : 0)
    let hi = -Infinity, lo = Infinity
    for (let z = z0; z <= z1 + 1e-6; z += (z1 - z0) / 4) for (let x = x0; x <= x1 + 1e-6; x += (x1 - x0) / 4) { const g = ground(x, z); hi = Math.max(hi, g); lo = Math.min(lo, g) }
    const y = Math.round((hi + 0.15) * 20) / 20, base = Math.min(y - 1.5, lo - 1)
    const u = rnd(), storeys = u < 0.2 ? 1 : u < 0.55 ? 2 : 3   // s7b: taller (was 40/35/25)
    const b = buildings.length
    const bd: CityBuilding = { id: b, i: k % nx, j: Math.floor(k / nx), x0, z0, x1, z1, y, storeys, enter: false }
    buildings.push(bd)
    const top = y + storeys * CITY_STOREY
    // ENTERABLE? a side on a street whose land outside the doorway is at most MAX_STEPS steps down
    const want = rnd() < 0.45
    const doorSides = (['n', 's', 'w', 'e'] as Side[]).filter(s => streetOn(k, s) >= 0)
    let door: CityBuilding['door'] | undefined
    if (want && doorSides.length) {
      const s = doorSides[Math.floor(rnd() * doorSides.length)], [dx, dz] = SIDES[s]
      const mx = s === 'w' ? x0 : s === 'e' ? x1 : (x0 + x1) / 2, mz = s === 'n' ? z0 : s === 's' ? z1 : (z0 + z1) / 2
      const ax = dx === 0 ? 1 : 0, az = dz === 0 ? 1 : 0   // along the wall
      const out = (d: number) => Math.max(...[-DOOR_W / 2, 0, DOOR_W / 2].map(a => ground(mx + dx * d + ax * a, mz + dz * d + az * a)))
      let n = 0
      while (n <= MAX_STEPS && y - n * STEP_RISE > out(n * STEP_RUN + 0.3) + 0.05) n++
      if (n <= MAX_STEPS) door = { side: s, x: mx, z: mz, street: streetOn(k, s), steps: n }
    }
    if (!door) { add('filler', b, x0, base, z0, x1, top, z1); continue }
    bd.enter = true; bd.door = door
    add('floor', b, x0, base, z0, x1, y, z1)
    // the walls: x-facing (w / e) the full depth, z-facing (n / s) between them; the door's side split into two jambs + a lintel
    const wallOf = (s: Side) => {
      const y0 = y   // ON the floor (seated, a wall's outer face would share the floor's edge plane, facing the same way)
      const box = s === 'w' ? [x0, z0, x0 + WALL, z1] : s === 'e' ? [x1 - WALL, z0, x1, z1] : s === 'n' ? [x0 + WALL, z0, x1 - WALL, z0 + WALL] : [x0 + WALL, z1 - WALL, x1 - WALL, z1]
      if (door!.side !== s) { add('wall', b, box[0], y0, box[1], box[2], top, box[3]); return }
      if (s === 'w' || s === 'e') {
        const g0 = door!.z - DOOR_W / 2, g1 = door!.z + DOOR_W / 2
        add('wall', b, box[0], y0, box[1], box[2], top, g0); add('wall', b, box[0], y0, g1, box[2], top, box[3])
        add('wall', b, box[0], y + DOOR_H, g0, box[2], top, g1)
      } else {
        const g0 = door!.x - DOOR_W / 2, g1 = door!.x + DOOR_W / 2
        add('wall', b, box[0], y0, box[1], g0, top, box[3]); add('wall', b, g1, y0, box[1], box[2], top, box[3])
        add('wall', b, g0, y + DOOR_H, box[1], g1, top, box[3])
      }
    }
    for (const s of ['w', 'e', 'n', 's'] as Side[]) wallOf(s)
    // a ceiling per storey inside the walls (the upper storeys are closed: graybox), the roof ON the walls
    for (let q = 1; q < storeys; q++) add('ceiling', b, x0 + WALL, y + q * CITY_STOREY - 0.3, z0 + WALL, x1 - WALL, y + q * CITY_STOREY, z1 - WALL)
    add('roof', b, x0, top, z0, x1, top + 0.3, z1)
    // steps down from the doorway to the street (the tower's door rule: each one starts below the land it stands on)
    const [dx, dz] = SIDES[door.side], ax = dx === 0 ? 1 : 0, az = dz === 0 ? 1 : 0
    for (let q = 1; q <= door.steps; q++) {
      const d0 = (q - 1) * STEP_RUN, d1 = q * STEP_RUN, hy = y - q * STEP_RISE + STEP_RISE / 2
      const px0 = door.x + dx * d0 - ax * DOOR_W / 2, px1 = door.x + dx * d1 + ax * DOOR_W / 2
      const pz0 = door.z + dz * d0 - az * DOOR_W / 2, pz1 = door.z + dz * d1 + az * DOOR_W / 2
      add('step', b, Math.min(px0, px1), Math.min(base, ground((px0 + px1) / 2, (pz0 + pz1) / 2) - 1), Math.min(pz0, pz1), Math.max(px0, px1), Math.min(y, hy), Math.max(pz0, pz1))
    }
  }
  // ── the walker's query: a bucket grid of the city ──
  const B = CITY_CELL, buckets: number[][] = Array.from({ length: N }, () => [])
  parts.forEach((p, idx) => {
    for (let j = Math.max(0, Math.floor((p.z0 - Z0) / B)); j <= Math.min(nz - 1, Math.floor((p.z1 - Z0) / B)); j++)
      for (let i = Math.max(0, Math.floor((p.x0 - X0) / B)); i <= Math.min(nx - 1, Math.floor((p.x1 - X0) / B)); i++) buckets[i + j * nx].push(idx)
  })
  let stamp = 0
  const mark = new Uint32Array(parts.length)
  const solids = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): CityPart[] => {
    if (x1 < X0 || z1 < Z0 || x0 > X0 + nx * B || z0 > Z0 + nz * B) return []
    stamp++
    const out: CityPart[] = []
    for (let j = Math.max(0, Math.floor((z0 - Z0) / B)); j <= Math.min(nz - 1, Math.floor((z1 - Z0) / B)); j++)
      for (let i = Math.max(0, Math.floor((x0 - X0) / B)); i <= Math.min(nx - 1, Math.floor((x1 - X0) / B)); i++)
        for (const idx of buckets[i + j * nx]) {
          if (mark[idx] === stamp) continue
          mark[idx] = stamp
          const p = parts[idx]
          if (p.x0 <= x1 && p.x1 >= x0 && p.z0 <= z1 && p.z1 >= z0 && p.y0 <= y1 && p.y1 >= y0) out.push(p)
        }
    return out
  }
  const at = new Int32Array(N).fill(-1)
  for (const q of buildings) at[q.i + q.j * nx] = q.id
  return { buildings, parts, solids, at }
}

/** shortest 4-way cell path a -> b over `ok` cells, or null */
export function cityPath(c: Pick<City, 'nx' | 'nz'>, a: number, b: number, ok: (k: number) => boolean): number[] | null {
  const { nx, nz } = c, N = nx * nz
  if (a < 0 || b < 0) return null
  const from = new Int32Array(N).fill(-2), q = [a]; from[a] = -1
  for (let h = 0; h < q.length; h++) {
    const k = q[h]; if (k === b) break
    const i = k % nx
    for (const m of [i > 0 ? k - 1 : -1, i < nx - 1 ? k + 1 : -1, k - nx, k + nx]) if (m >= 0 && m < N && from[m] === -2 && ok(m)) { from[m] = k; q.push(m) }
  }
  if (from[b] === -2) return null
  const out: number[] = []
  for (let k = b; k !== -1; k = from[k]) out.push(k)
  return out.reverse()
}

/** ?tower=1 stands the city too (M360 s6); `?city=0` takes it away for a tower-only read */
export const cityFromUrl = (search: string) => new URLSearchParams(search).get('city') !== '0'

/** The walker's shape with the city's parts added to its solids (null = the shape as it was). */
export function withCity<S extends Shape>(shape: S, c: City | null): S {
  if (!c) return shape
  return { ...shape, solids(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) { const a = shape.solids(x0, y0, z0, x1, y1, z1), b = c.solids(x0, y0, z0, x1, y1, z1); return b.length ? [...a, ...b] : a } }
}

/** the building footprint (if any) a point stands in */
export function buildingAt(c: City, x: number, z: number, pad = 0): CityBuilding | null {
  const i = Math.floor((x - c.x0) / CITY_CELL), j = Math.floor((z - c.z0) / CITY_CELL)
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    const ii = i + di, jj = j + dj
    if (ii < 0 || jj < 0 || ii >= c.nx || jj >= c.nz || c.cells[ii + jj * c.nx] !== 'lot') continue
    const bi = c.at ? c.at[ii + jj * c.nx] : -2, b = bi === -2 ? c.buildings.find(q => q.i === ii && q.j === jj) : bi >= 0 ? c.buildings[bi] : undefined
    if (b && x >= b.x0 - pad && x <= b.x1 + pad && z >= b.z0 - pad && z <= b.z1 + pad) return b
  }
  return null
}

/** the fight's ground with the city: a Hollow never stands in a building (or on its door steps), a ray stops on its walls */
export function cityTerrain(T: Terrain, c: City | null): Terrain {
  if (!c) return T
  return {
    ...T,
    walkable: (x, z) => !buildingAt(c, x, z, 1) && T.walkable(x, z),
    raySolid: (ax, ay, az, bx, by, bz) => {
      const a = T.raySolid?.(ax, ay, az, bx, by, bz) ?? null
      let best: number | null = null
      for (const q of c.solids(Math.min(ax, bx), Math.min(ay, by), Math.min(az, bz), Math.max(ax, bx), Math.max(ay, by), Math.max(az, bz))) {
        const t = segEnter(q, ax, ay, az, bx, by, bz)
        if (t !== null && (best === null || t < best)) best = t
      }
      const b = best === null ? null : Math.max(0, best - 1e-4)
      return a === null ? b : b === null ? a : Math.min(a, b)
    },
  }
}

// ── BETA M502 s1 (Alex 12-07): THE CITY ON PAINTED LOTS ──────────────────────────────────────────────────────────────────────────
// The same graybox buildings, but the streets are Alex's PUBLISHED painted paths (the ground paint's path cells, ground-paint.ts)
// inside a city ring, not a generated maze. The 8 m city grid is aligned on the 2 m paint grid (each city cell = 4 x 4 paint cells):
//   street  a cell holding ANY painted path cell (so no building ever stands on a painted cell: its footprint is inside its cell)
//   lot     an unpainted cell of a BLOCK: a 4-connected run of unpainted cells wholly inside the ring that never reaches the ring's
//           edge or the grid's edge (it is closed in by paint), at least LOT_MIN_BLOCK cells (a smaller hole is a gap in a stroke)
//   wild    everything else (outside the ring, the open land round the painted city, the holes)
// Then the M360 rules: busy land (a placed solid, a clear circle, land not loaded) keeps a lot open as a yard; one building per lot,
// 1-3 storeys, some enterable with a door on a painted street. ?city=1 only (no tower), default off: Alex looks first.
export const LOT_MIN_BLOCK = 8
export const LOT_CHUNK_M = 128
export const lotCityFromUrl = (search: string) => { const q = new URLSearchParams(search); return q.get('city') === '1' && q.get('tower') !== '1' }
export interface LotGrid { x0: number; z0: number; nx: number; nz: number; cells: CellKind[]; blocks: number }

/** the painted city's lot grid over `ring` (pure: the paint and the ring only, so the page can read it before the land streams) */
export function paintedLots(gp: GroundPaint, ring: { x: number; z: number; r: number }, minBlock = LOT_MIN_BLOCK): LotGrid {
  const C = CITY_CELL, per = C / GP_CELL
  const x0 = Math.floor((ring.x - ring.r) / C) * C, z0 = Math.floor((ring.z - ring.r) / C) * C
  const nx = Math.ceil((ring.x + ring.r - x0) / C), nz = Math.ceil((ring.z + ring.r - z0) / C), N = nx * nz
  const painted = new Uint8Array(N)
  const pi0 = x0 / GP_CELL, pj0 = z0 / GP_CELL
  for (const k in gp) {
    if (!pathOf(gp[k])) continue
    const u = k.indexOf('_'), i = Math.floor((+k.slice(0, u) - pi0) / per), j = Math.floor((+k.slice(u + 1) - pj0) / per)
    if (i >= 0 && j >= 0 && i < nx && j < nz) painted[i + j * nx] = 1
  }
  const inside = (k: number) => { const i = k % nx, j = Math.floor(k / nx); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (Math.hypot(x0 + (i + a) * C - ring.x, z0 + (j + b) * C - ring.z) > ring.r) return false; return true }
  const cells: CellKind[] = new Array(N).fill('wild')
  const cand = new Uint8Array(N)
  for (let k = 0; k < N; k++) if (painted[k]) cells[k] = 'street'; else if (inside(k)) cand[k] = 1
  const seen = new Uint8Array(N); let blocks = 0
  for (let s0 = 0; s0 < N; s0++) {
    if (!cand[s0] || seen[s0]) continue
    const comp = [s0]; seen[s0] = 1; let closed = true
    for (let h = 0; h < comp.length; h++) {
      const k = comp[h], i = k % nx, j = Math.floor(k / nx)
      for (const [m, ok] of [[k - 1, i > 0], [k + 1, i < nx - 1], [k - nx, j > 0], [k + nx, j < nz - 1]] as [number, boolean][]) {
        if (!ok) { closed = false; continue }
        if (painted[m]) continue
        if (!cand[m]) { closed = false; continue }
        if (!seen[m]) { seen[m] = 1; comp.push(m) }
      }
    }
    if (closed && comp.length >= minBlock) { blocks++; for (const k of comp) cells[k] = 'lot' }
  }
  return { x0, z0, nx, nz, cells, blocks }
}
/** a point on a lot cell of the grid (the page keeps Wilds trees off them: the lots are the city's) */
export function onLot(g: LotGrid, x: number, z: number): boolean {
  const i = Math.floor((x - g.x0) / CITY_CELL), j = Math.floor((z - g.z0) / CITY_CELL)
  return i >= 0 && j >= 0 && i < g.nx && j < g.nz && g.cells[i + j * g.nx] === 'lot'
}
/** the city on a lot grid: busy / clear / unloaded lots become yards, then one building per lot (M360's loop) */
export function buildLotCity(seed: string, g: LotGrid, ground: (x: number, z: number) => number, opts: { busy?: (x: number, z: number, r: number) => number; clear?: { x: number; z: number; r: number }[] } = {}): City {
  const C = CITY_CELL, { nx, nz, x0: X0, z0: Z0 } = g, cells = g.cells.slice()
  for (let k = 0; k < cells.length; k++) {
    if (cells[k] !== 'lot') continue
    const i = k % nx, j = Math.floor(k / nx), x = X0 + i * C, z = Z0 + j * C, cx = x + C / 2, cz = z + C / 2
    const inClear = (opts.clear ?? []).some(q => Math.max(Math.abs(cx - q.x) - C / 2, 0) ** 2 + Math.max(Math.abs(cz - q.z) - C / 2, 0) ** 2 < q.r * q.r)
    if (inClear || ![[x, z], [x + C, z], [x, z + C], [x + C, z + C]].every(([a, b]) => Number.isFinite(ground(a, b))) || (opts.busy && opts.busy(cx, cz, C / 2) > 0)) cells[k] = 'yard'
  }
  const { buildings, parts, solids, at } = standCity(towerRng(seed + ':lots'), X0, Z0, nx, nz, cells, ground)
  return { seed, x0: X0, z0: Z0, nx, nz, cells, buildings, parts, gates: [], route: [], visit: null, solids, at, chunk: LOT_CHUNK_M }
}
