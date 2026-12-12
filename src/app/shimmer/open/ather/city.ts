// ── M360 s6: THE GRAYBOX CITY round the tower (row M360: "city = maze of 1-3 floor buildings + non-enterable filler") ────────
// GENERATED from the tower's seed, never modelled, like the tower: an 8 m grid round the tower's footprint (CITY_RING cells out
// each side). The STREETS are a maze (a seeded depth-first maze on the odd cells, a few extra links cut so it has loops), a ring
// road hugs the tower, its door has a clear approach, and a gate opens in each side of the city's edge (the one nearest the
// arrival first). Every other cell is a LOT: one building, 1-3 storeys of 4 m. Some are ENTERABLE (a shell with a doorway on a
// street, a floor, ceilings per storey, a roof: the ground storey is walked into), the rest are FILLER (one solid block).
// Lots the land keeps busy (a tree, a placed thing, Greg's arrival) stay open yards. Graybox only: no art, no text (s12: more strays in it, cityStrayTarget).
//
// ★ PURE (no three, no react). The parts ARE the collision (terrain-world Box) and the render (city-view.tsx: one InstancedMesh).
// ★ NO Z-FIGHT (the tower's rule): a shell's walls stand ON its floor slab (seated, their outer faces would share its edge planes), the x-facing walls take the full depth and the
// z-facing ones stop short of them, the door's lintel sits between its jambs, the roof sits ON the walls.

import type { Box, Shape } from '../terrain-world'
import type { Terrain } from './combat'
import { towerRng, pathHits, type Tower, type TowerPoint } from './tower'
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
  /** M502 s2: the painted city's wings (solid boxes grown out to the paint, see fitLots), beside the main footprint */
  wings?: { x0: number; z0: number; x1: number; z1: number }[]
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
  /** M502 s2: what the lots were kept off (settlements, champions as circles; zone builds as rects), for the probe */
  reserved?: { circles: { x: number; z: number; r: number }[]; rects: Rect[] }
  /** M502 s2: the page's live solids other than the city (settlement houses, zone builds) over a rect: count (the overlap probe) */
  liveSolids?: (x0: number, z0: number, x1: number, z1: number) => number
  /** M502 s3: the same live solids NAMED (e.g. 'tree@-989,-1135', 'house@x,z', 'box 2x3x1@x,z'), what the overlap probe reports */
  liveHits?: (x0: number, z0: number, x1: number, z1: number) => string[]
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
function standCity(rnd: () => number, X0: number, Z0: number, nx: number, nz: number, cells: CellKind[], ground: (x: number, z: number) => number, fit?: Map<number, FitLot>) {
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
    const r = rect(k), f = fit?.get(k)
    // set back off every open side (street / yard / tower / the edge), flush against a neighbouring lot; M502 s2: a painted
    // city's lot is FITTED to its paint instead (fitLots: out to the painted edge less a sidewalk)
    let x0 = f ? f.base.x0 : r.x0 + (open(k, 'w') ? INSET : 0), x1 = f ? f.base.x1 : r.x1 - (open(k, 'e') ? INSET : 0)
    let z0 = f ? f.base.z0 : r.z0 + (open(k, 'n') ? INSET : 0), z1 = f ? f.base.z1 : r.z1 - (open(k, 's') ? INSET : 0)
    const level = (x0: number, z0: number, x1: number, z1: number) => {
      let hi = -Infinity, lo = Infinity
      for (let z = z0; z <= z1 + 1e-6; z += (z1 - z0) / 4) for (let x = x0; x <= x1 + 1e-6; x += (x1 - x0) / 4) { const g = ground(x, z); hi = Math.max(hi, g); lo = Math.min(lo, g) }
      const y = Math.round((hi + 0.15) * 20) / 20
      return { y, base: Math.min(y - 1.5, lo - 1) }
    }
    let { y, base } = level(x0, z0, x1, z1)
    const u = rnd(), storeys = u < 0.2 ? 1 : u < 0.55 ? 2 : 3   // s7b: taller (was 40/35/25)
    const b = buildings.length
    // ENTERABLE? a side on a street whose land outside the doorway is at most MAX_STEPS steps down
    const want = rnd() < 0.45
    const doorSides = (['n', 's', 'w', 'e'] as Side[]).filter(s => streetOn(k, s) >= 0)
    let door: CityBuilding['door'] | undefined
    if (want && doorSides.length) {
      // M502 s2: a fitted lot's door prefers a side whose wing is all whole-width strips (its wall moves out to the paint)
      const pick = rnd(), pref = f ? doorSides.filter(q => f.full[q].all) : []
      const fromSides = pref.length ? pref : doorSides
      const s = fromSides[Math.floor(pick * fromSides.length)], [dx, dz] = SIDES[s]
      const stepsAt = (x0: number, z0: number, x1: number, z1: number, y: number) => {
        const mx = s === 'w' ? x0 : s === 'e' ? x1 : (x0 + x1) / 2, mz = s === 'n' ? z0 : s === 's' ? z1 : (z0 + z1) / 2
        const ax = dx === 0 ? 1 : 0, az = dz === 0 ? 1 : 0   // along the wall
        const out = (d: number) => Math.max(...[-DOOR_W / 2, 0, DOOR_W / 2].map(a => ground(mx + dx * d + ax * a, mz + dz * d + az * a)))
        let n = 0
        while (n <= MAX_STEPS && y - n * STEP_RISE > out(n * STEP_RUN + 0.3) + 0.05) n++
        return { mx, mz, n }
      }
      if (!f) {
        const q = stepsAt(x0, z0, x1, z1, y)
        if (q.n <= MAX_STEPS) door = { side: s, x: q.mx, z: q.mz, street: streetOn(k, s), steps: q.n }
      } else {
        // M502 s2: the door's wall moves out over the wing strips that span its whole side (no wing on the door side), then steps
        // back by the steps' run, so the steps end at the fitted face, SIDEWALK off what the lot took (never on the paint).
        // Re-levelled and re-counted until the run fits what it stepped back (a few rounds at most).
        const fl = f.full[s], face = fl.n ? fl.face : (s === 'w' ? r.x0 + SIDEWALK : s === 'e' ? r.x1 - SIDEWALK : s === 'n' ? r.z0 + SIDEWALK : r.z1 - SIDEWALK)
        const ox0 = x0, ox1 = x1, oz0 = z0, oz1 = z1
        if (s === 'w') x0 = face; else if (s === 'e') x1 = face; else if (s === 'n') z0 = face; else z1 = face
        let back = 0
        for (let it = 0; it < 4; it++) {
          const r2 = { x0: x0 + (s === 'w' ? back : 0), x1: x1 - (s === 'e' ? back : 0), z0: z0 + (s === 'n' ? back : 0), z1: z1 - (s === 's' ? back : 0) }
          if ((dx ? r2.x1 - r2.x0 : r2.z1 - r2.z0) < LOT_MIN_DEPTH) break
          const lv = level(r2.x0, r2.z0, r2.x1, r2.z1), q = stepsAt(r2.x0, r2.z0, r2.x1, r2.z1, lv.y)
          if (q.n > MAX_STEPS) break
          if (q.n * STEP_RUN <= back + 1e-9) { x0 = r2.x0; x1 = r2.x1; z0 = r2.z0; z1 = r2.z1; y = lv.y; base = lv.base; door = { side: s, x: q.mx, z: q.mz, street: streetOn(k, s), steps: q.n }; break }
          back = q.n * STEP_RUN
        }
        if (!door) { x0 = ox0; x1 = ox1; z0 = oz0; z1 = oz1 }
      }
    }
    const bd: CityBuilding = { id: b, i: k % nx, j: Math.floor(k / nx), x0, z0, x1, z1, y, storeys, enter: false }
    buildings.push(bd)
    const top = y + storeys * CITY_STOREY
    // M502 s2: the wings (solid, the building's height; none on the door side, its wall moved out instead)
    if (f) {
      const wr: Rect[] = []
      for (const s of ['w', 'e', 'n', 's'] as Side[]) for (const q of f.wings[s]) {
        if (door && s === door.side) {
          // the door side: its whole-width strips are the wall's now; a narrower strip stays only clear of the doorway's band
          const along = s === 'w' || s === 'e' ? [q.z0, q.z1, door.z] : [q.x0, q.x1, door.x], pad = DOOR_W / 2 + SIDEWALK
          if (along[1] - along[0] >= CITY_CELL - 2 * SIDEWALK - 1e-6 || (along[0] < along[2] + pad && along[1] > along[2] - pad)) continue
        }
        wr.push(q); add('filler', b, q.x0, base, q.z0, q.x1, top, q.z1)
      }
      if (wr.length) bd.wings = wr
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

// ── M360 s13 (row: "2-3 towers per city"; canon CANON_GAPS › ATHERSCRAPERS, RULED 12-03: each zone stands THREE atherscrapers,
// the zone count / placement = Jin's): the ?tower=1 maze city is one zone, so it stands CITY_TOWERS towers. The first is the
// s1-s11 tower the maze grows round (its seed, site and plan untouched); the others stand just OUTSIDE the maze's footprint
// (never on its streets or lots), off the season's paths, clear of each other, each its own seed (`<seed>-t2`, `-t3`) and its
// own hash stream for the pick (`<seed>:more`), so nothing the first tower or the maze draws moves. Each is a whole tower
// dungeon (survivors, the rooftop boss zone). Too little loaded flat land = fewer towers, never an overlap. ──
export const CITY_TOWERS = 3
/** metres of open ground between a tower and the maze's footprint (which already carries CITY_KEEP_MARGIN) or another tower */
export const CITY_TOWER_GAP = 8
export const cityTowerSeed = (seed: string, k: number) => `${seed}-t${k + 2}`
export interface CityTowerSite { seed: string; x: number; z: number; w: number; d: number }
type R4 = { x0: number; z0: number; x1: number; z1: number }
const meets = (a: R4, b: R4, m: number) => a.x0 < b.x1 + m && a.x1 > b.x0 - m && a.z0 < b.z1 + m && a.z1 > b.z0 - m
/** the rect a tower site covers */
export const siteRect = (s: Pick<CityTowerSite, 'x' | 'z' | 'w' | 'd'>): R4 => ({ x0: s.x, z0: s.z, x1: s.x + s.w, z1: s.z + s.d })
/** Pick the extra towers' sites round the city of tower `first`. `size(seed)` = that seed's footprint (buildTower's w/d);
 *  `busy` as pickTowerSite's (trees, solids); `paths` = the season's paths (a site never meets one). */
export function cityTowerSites(first: Pick<Tower, 'seed' | 'x0' | 'z0' | 'w' | 'd'>, ground: (x: number, z: number) => number,
  size: (seed: string) => { w: number; d: number }, opts: { busy?: (x: number, z: number, r: number) => number; paths?: readonly { pts: readonly (readonly [number, number, ...(number | undefined)[]])[]; hw?: number }[]; n?: number } = {}): CityTowerSite[] {
  const F = cityFootprint(first), G = CITY_TOWER_GAP, rnd = towerRng(first.seed + ':more'), busy = opts.busy ?? (() => 0)
  const cx = (F.x0 + F.x1) / 2, cz = (F.z0 + F.z1) / 2, A = 24, a0 = Math.floor(rnd() * A)
  const out: CityTowerSite[] = []
  for (let k = 0; k < (opts.n ?? CITY_TOWERS) - 1; k++) {
    const seed = cityTowerSeed(first.seed, k), { w, d } = size(seed)
    let best: CityTowerSite | null = null, bs = Infinity
    for (let q = 0; q < A; q++) {
      const ang = ((a0 + q) / A) * Math.PI * 2, ux = Math.cos(ang), uz = Math.sin(ang)
      // the nearest centre along this bearing whose rect clears the maze's footprint by the gap, then two steps further out
      let t = 0
      while (meets({ x0: cx + ux * t - w / 2, z0: cz + uz * t - d / 2, x1: cx + ux * t + w / 2, z1: cz + uz * t + d / 2 }, F, G)) t += 2
      for (const step of [0, 16, 32]) {
        const mx = cx + ux * (t + step), mz = cz + uz * (t + step), s = { seed, x: mx - w / 2, z: mz - d / 2, w, d }, r = siteRect(s)
        if (meets(r, F, G) || out.some(o => meets(r, siteRect(o), G))) continue
        let lo = Infinity, hi = -Infinity
        for (let z = r.z0; z <= r.z1 + 0.01; z += d / 8) for (let x = r.x0; x <= r.x1 + 0.01; x += w / 8) { const g = ground(x, z); lo = Math.min(lo, g); hi = Math.max(hi, g) }
        if (!Number.isFinite(lo) || !Number.isFinite(hi)) continue   // off the loaded land: never stand a tower on half-streamed ground
        // a path never runs under a tower: the rect's own cells (+2 m) sampled, segment distance (pathHits)
        let road = false
        if (opts.paths?.length) for (let z = r.z0; z <= r.z1 + 0.01 && !road; z += 4) for (let x = r.x0; x <= r.x1 + 0.01 && !road; x += 4) road = pathHits(opts.paths, x, z, 2.9) > 0
        if (road) continue
        // spread round the city: a site near another extra tower's bearing scores worse
        const near = out.reduce((m, o) => Math.max(m, Math.cos(Math.atan2(o.z + o.d / 2 - cz, o.x + o.w / 2 - cx) - ang)), -1)
        const score = hi - lo + busy(mx, mz, Math.max(w, d) * 0.75) * 4 + (lo < 0.2 ? 50 : 0) + (t + step) * 0.02 + Math.max(0, near) * 6
        if (score < bs) { bs = score; best = s }
      }
    }
    if (best) out.push(best)
  }
  return out
}
/** the Wilds keep-out with the extra towers' ground (rect + CITY_KEEP_MARGIN) added: no tree grows in a tower */
export function towersKeepOut(base: ((x: number, z: number) => boolean) | undefined, sites: readonly CityTowerSite[]): ((x: number, z: number) => boolean) | undefined {
  if (!sites.length) return base
  const m = CITY_KEEP_MARGIN, rs = sites.map(siteRect)
  const inT = (x: number, z: number) => rs.some(r => x >= r.x0 - m && x <= r.x1 + m && z >= r.z0 - m && z <= r.z1 + m)
  return base ? (x, z) => inT(x, z) || base(x, z) : inT
}

/** ?tower=1 stands the city too (M360 s6); `?city=0` takes it away for a tower-only read */
export const cityFromUrl = (search: string) => new URLSearchParams(search).get('city') !== '0'

// ── M360 s12 (row: "many more Hollows"): a keeper standing IN the city (its grid, gates to gates) gets a thicker stray top-up:
// the Wilds' own target doubled, capped at M361's measured baseline (24 Hollows: the standing frame = today's on the UHD 630,
// docs/perf/m361-hollow-stress-2026-12-01.md). Same strays (packs, kinds, ring), only more of them. Outside the city = unchanged.
export const CITY_STRAY_MULT = 2
export const STRAY_BASELINE = 24
/** is (x, z) on the city's grid (streets, lots and the tower's square; the gates' edge included) */
export function inCity(c: Pick<City, 'x0' | 'z0' | 'nx' | 'nz'> | null | undefined, x: number, z: number): boolean {
  return !!c && x >= c.x0 && z >= c.z0 && x < c.x0 + c.nx * CITY_CELL && z < c.z0 + c.nz * CITY_CELL
}
/** the strays' top-up target for a keeper at (x, z): the Wilds' `base` (7, or 11 near an infected node; 0 in a champion fight
 *  stays 0), more in the city */
export function cityStrayTarget(c: Pick<City, 'x0' | 'z0' | 'nx' | 'nz'> | null | undefined, x: number, z: number, base: number): number {
  return base > 0 && inCity(c, x, z) ? Math.max(base, Math.min(STRAY_BASELINE, Math.round(base * CITY_STRAY_MULT))) : base
}

// ── M360 s12b (review: the s12 extras spawned 55-100 m out and read as specks): the city's EXTRA strays (target - base) are born
// NEAR the keeper, CITY_NEAR_R0..R1 m (in view at eye level, never in the face), on the city's open ground: a street or yard cell of
// the maze grid, or open land round one of its towers (within TOWER_SURROUND m of the footprint); never on a lot (buildings), a
// tower's cells or footprint (+ TOWER_PAD). The rest still come in the Wilds' far ring.
export const CITY_NEAR_R0 = 15, CITY_NEAR_R1 = 45
export const TOWER_SURROUND = 16, TOWER_PAD = 1.5
type R = { x0: number; z0: number; w: number; d: number }
const rectDist = (t: R, x: number, z: number) => Math.hypot(Math.max(t.x0 - x, 0, x - (t.x0 + t.w)), Math.max(t.z0 - z, 0, z - (t.z0 + t.d)))
/** may a city stray be born at (x, z): the city's open ground (streets, yards, round its towers), never in a building or tower */
export function cityStreet(c: Pick<City, 'x0' | 'z0' | 'nx' | 'nz' | 'cells'>, towers: readonly R[], x: number, z: number): boolean {
  if (towers.some(t => rectDist(t, x, z) < TOWER_PAD)) return false
  if (inCity(c, x, z)) { const k = c.cells[Math.floor((x - c.x0) / CITY_CELL) + Math.floor((z - c.z0) / CITY_CELL) * c.nx]; return k === 'street' || k === 'yard' }
  return towers.some(t => rectDist(t, x, z) <= TOWER_SURROUND)
}
/** how many of the keeper's stray target must stand near them (CITY_NEAR_R0..R1): the city's extra over the Wilds' base, else 0 */
export const cityNearCount = (c: Pick<City, 'x0' | 'z0' | 'nx' | 'nz'> | null | undefined, x: number, z: number, base: number) =>
  Math.max(0, cityStrayTarget(c, x, z, base) - base)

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
    if (b?.wings) for (const r of b.wings) if (x >= r.x0 - pad && x <= r.x1 + pad && z >= r.z0 - pad && z <= r.z1 + pad) return b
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
// 1-3 storeys, some enterable with a door on a painted street. ON by default (M502 s6, Alex 12-08: on for everyone); ?city=0 hides it,
// ?city=1 still stands it, ?tower=1 keeps its own maze city.
export const LOT_MIN_BLOCK = 8
export const LOT_CHUNK_M = 128
export const lotCityFromUrl = (search: string) => { const q = new URLSearchParams(search); return q.get('city') !== '0' && q.get('tower') !== '1' }
export interface LotGrid {
  x0: number; z0: number; nx: number; nz: number; cells: CellKind[]; blocks: number
  /** M502 s2: the painted path cells on the 2 m paint grid under the city grid (4 nx x 4 nz, row-major), what fitLots fits to */
  paint?: Uint8Array
}

/** the painted city's lot grid over `ring` (pure: the paint and the ring only, so the page can read it before the land streams) */
export function paintedLots(gp: GroundPaint, ring: { x: number; z: number; r: number }, minBlock = LOT_MIN_BLOCK): LotGrid {
  const C = CITY_CELL, per = C / GP_CELL
  const x0 = Math.floor((ring.x - ring.r) / C) * C, z0 = Math.floor((ring.z - ring.r) / C) * C
  const nx = Math.ceil((ring.x + ring.r - x0) / C), nz = Math.ceil((ring.z + ring.r - z0) / C), N = nx * nz
  const painted = new Uint8Array(N), PW = nx * per, paint = new Uint8Array(PW * nz * per)
  const pi0 = x0 / GP_CELL, pj0 = z0 / GP_CELL
  for (const k in gp) {
    if (!pathOf(gp[k])) continue
    const u = k.indexOf('_'), si = +k.slice(0, u) - pi0, sj = +k.slice(u + 1) - pj0, i = Math.floor(si / per), j = Math.floor(sj / per)
    if (i >= 0 && j >= 0 && i < nx && j < nz) { painted[i + j * nx] = 1; paint[si + sj * PW] = 1 }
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
  return { x0, z0, nx, nz, cells, blocks, paint }
}
/** a point on a lot cell of the grid (the page keeps Wilds trees off them: the lots are the city's) */
export function onLot(g: LotGrid, x: number, z: number): boolean {
  const i = Math.floor((x - g.x0) / CITY_CELL), j = Math.floor((z - g.z0) / CITY_CELL)
  return i >= 0 && j >= 0 && i < g.nx && j < g.nz && g.cells[i + j * g.nx] === 'lot'
}
/** the city on a lot grid: busy / clear / unloaded lots become yards, then one building per lot (M360's loop) */
/** BETA M446 s45 (M9 on v2): give a replaced City's data back. The page's city memo is captured by every closure of the render that
 *  built it (one V8 context per render), and a memoised closure or a window probe from a Wilds render outlives the trip home: edesk
 *  m9-heap-paths 1212-010938 found Brightstead's lot city (8341 buildings, 30075 parts, ~25 MB) held at home that way. Emptying the
 *  old City when the memo moves on frees it whatever still holds the object. Never call it on a City still drawn or walked. */
export function releaseCity(c: City): void {
  c.buildings.length = 0; c.parts.length = 0; c.cells.length = 0; c.gates.length = 0; c.route.length = 0; c.visit = null
  c.solids = () => []; c.at = undefined; c.reserved = undefined; c.liveSolids = undefined; c.liveHits = undefined
}
export function buildLotCity(seed: string, g: LotGrid, ground: (x: number, z: number) => number, opts: { busy?: (x: number, z: number, r: number) => number; busyRect?: (x0: number, z0: number, x1: number, z1: number) => boolean; clear?: { x: number; z: number; r: number }[]; rects?: Rect[] } = {}): City {
  const C = CITY_CELL, { nx, nz, x0: X0, z0: Z0 } = g, cells = g.cells.slice()
  for (let k = 0; k < cells.length; k++) {
    if (cells[k] !== 'lot') continue
    const i = k % nx, j = Math.floor(k / nx), x = X0 + i * C, z = Z0 + j * C, cx = x + C / 2, cz = z + C / 2
    const inClear = (opts.clear ?? []).some(q => Math.max(Math.abs(cx - q.x) - C / 2, 0) ** 2 + Math.max(Math.abs(cz - q.z) - C / 2, 0) ** 2 < q.r * q.r)
    if (inClear || reservedHit(x, z, x + C, z + C, undefined, opts.rects) || ![[x, z], [x + C, z], [x, z + C], [x + C, z + C]].every(([a, b]) => Number.isFinite(ground(a, b))) || (opts.busy && opts.busy(cx, cz, C / 2) > 0)) cells[k] = 'yard'
  }
  // M502 s3: a wing's 2 m street cell is also kept off busy land (a Wilds trunk, a settlement house, land not loaded): s2 yarded
  // only LOT cells, so wings grew onto the trees standing in the street cells (prod: 385 buildings met a live solid)
  const fit = g.paint ? fitLots(g, cells, g.paint, (x0, z0, x1, z1) => reservedHit(x0, z0, x1, z1, opts.clear, opts.rects) || !!opts.busyRect?.(x0, z0, x1, z1)) : undefined
  const { buildings, parts, solids, at } = standCity(towerRng(seed + ':lots'), X0, Z0, nx, nz, cells, ground, fit)
  return { seed, x0: X0, z0: Z0, nx, nz, cells, buildings, parts, gates: [], route: [], visit: null, solids, at, chunk: LOT_CHUNK_M, reserved: { circles: opts.clear ?? [], rects: opts.rects ?? [] } }
}

// ── BETA M502 s2 (Alex 12-08 "tidy"): FIT THE LOTS TO THE PAINT ────────────────────────────────────────────────────────────────────
// s1 stood each building on its 8 m cell, so a street cell (any painted 2 m cell in it) left up to 8 m of green between a building
// and the paint. Now each lot grows WINGS out of every side that faces a street cell, one 2 m strip (a paint cell deep) a round:
// a strip takes the longest run of free 2 m cells inside the previous strip's span (so a wing steps down along a diagonal street
// like a staircase); free = on the grid, unpainted, in a street cell, not taken by another lot, not reserved (a settlement, a
// champion, a zone build). Every lot grows one strip a round, so two lots facing over an unpainted run meet halfway. A wing is
// solid (a filler block the building's height); its outer faces sit SIDEWALK back from what it took, so paint is never touched.
// The DOOR side of an enterable building grows its walls instead, over the strips that span the whole side, then steps its wall
// back by the steps' run so the steps end on the lot (standCity).
export const SIDEWALK = 0.6
/** the page's reserved circles: a settlement's ground (its houses stand LOT_RING 25 m out, a house ~14 m across) and a champion's spot */
export const LOT_CITY_SETTLEMENT_R = 44, LOT_CITY_CHAMP_R = 14
/** a fitted door wall never leaves the building shallower than this (else it is a filler) */
export const LOT_MIN_DEPTH = 4
export interface Rect { x0: number; z0: number; x1: number; z1: number }
export interface FitLot {
  /** the cell's own footprint: flush where a wing grows on (or a lot neighbours), SIDEWALK back off a street it did not reach into */
  base: Rect
  /** per side, the wing's boxes (world rects, outward order) */
  wings: Record<'w' | 'e' | 'n' | 's', Rect[]>
  /** per side, how many leading strips span the whole side (a door wall may move out over them) and the face that gives */
  full: Record<'w' | 'e' | 'n' | 's', { n: number; face: number; all: boolean }>
}
/** a rect meets a reserved circle or rect (the settlements / champions / zone builds a lot must stay off) */
export function reservedHit(x0: number, z0: number, x1: number, z1: number, circles?: { x: number; z: number; r: number }[], rects?: Rect[]): boolean {
  if (circles) for (const q of circles) { const dx = Math.max(x0 - q.x, 0, q.x - x1), dz = Math.max(z0 - q.z, 0, q.z - z1); if (dx * dx + dz * dz < q.r * q.r) return true }
  if (rects) for (const q of rects) if (q.x0 < x1 && q.x1 > x0 && q.z0 < z1 && q.z1 > z0) return true
  return false
}
/** each 'lot' cell's footprint + wings grown out to its paint (see above); `blocked` = a reserved world rect */
export function fitLots(g: { x0: number; z0: number; nx: number; nz: number }, cells: CellKind[], paint: Uint8Array, blocked: (x0: number, z0: number, x1: number, z1: number) => boolean): Map<number, FitLot> {
  const P = CITY_CELL / GP_CELL, { nx, nz } = g, W = nx * P, H = nz * P, G = GP_CELL
  const owner = new Int32Array(W * H).fill(-1), seenB = new Uint8Array(W * H)
  const lots: number[] = []
  cells.forEach((c, k) => { if (c !== 'lot') return; lots.push(k); const i = k % nx, j = Math.floor(k / nx); for (let r = j * P; r < j * P + P; r++) for (let c2 = i * P; c2 < i * P + P; c2++) owner[c2 + r * W] = k })
  const kindAt = (i: number, j: number) => (i < 0 || j < 0 || i >= nx || j >= nz ? null : cells[i + j * nx])
  const free = (c: number, r: number) => {
    if (c < 0 || r < 0 || c >= W || r >= H) return false
    const m = c + r * W
    if (paint[m] || owner[m] !== -1 || cells[Math.floor(c / P) + Math.floor(r / P) * nx] !== 'street') return false
    // blocked is asked once per 2 m cell (s3: it reads the live land, a trunk query per cell)
    if (!seenB[m]) seenB[m] = blocked(g.x0 + c * G, g.z0 + r * G, g.x0 + (c + 1) * G, g.z0 + (r + 1) * G) ? 2 : 1
    return seenB[m] === 1
  }
  const SD: Side[] = ['w', 'e', 'n', 's']
  // a side's strips: line = the sub-cell row/column index the strip sits on, [a0, a1) its run along the side
  type Wing = { live: boolean; line: number; a0: number; a1: number; strips: { line: number; a0: number; a1: number }[] }
  const st = lots.map(k => {
    const i = k % nx, j = Math.floor(k / nx), wings = {} as Record<Side, Wing>
    for (const s of SD) {
      const [di, dj] = SIDES[s], horiz = di !== 0
      wings[s] = { live: kindAt(i + di, j + dj) === 'street', line: horiz ? (di < 0 ? i * P : i * P + P - 1) : (dj < 0 ? j * P : j * P + P - 1), a0: horiz ? j * P : i * P, a1: horiz ? j * P + P : i * P + P, strips: [] }
    }
    return { k, i, j, wings }
  })
  for (let round = 0; round < P; round++) for (const q of st) for (const s of SD) {
    const w = q.wings[s]; if (!w.live) continue
    const [di, dj] = SIDES[s], horiz = di !== 0, line = w.line + (horiz ? di : dj)
    // the longest run of free cells inside the span (ties: the first)
    let best0 = 0, best1 = 0
    for (let a = w.a0; a < w.a1;) {
      if (!free(horiz ? line : a, horiz ? a : line)) { a++; continue }
      let b = a; while (b < w.a1 && free(horiz ? line : b, horiz ? b : line)) b++
      if (b - a > best1 - best0) { best0 = a; best1 = b }
      a = b
    }
    if (best1 <= best0) { w.live = false; continue }
    for (let a = best0; a < best1; a++) owner[(horiz ? line : a) + (horiz ? a : line) * W] = q.k
    w.line = line; w.a0 = best0; w.a1 = best1; w.strips.push({ line, a0: best0, a1: best1 })
  }
  const out = new Map<number, FitLot>()
  for (const q of st) {
    const { i, j } = q, cx0 = g.x0 + i * C8, cz0 = g.z0 + j * C8, cx1 = cx0 + C8, cz1 = cz0 + C8
    const back = (s: Side) => { const [di, dj] = SIDES[s], kd = kindAt(i + di, j + dj); return q.wings[s].strips.length || kd === 'lot' ? 0 : kd === 'street' ? SIDEWALK : INSET }
    const base = { x0: cx0 + back('w'), x1: cx1 - back('e'), z0: cz0 + back('n'), z1: cz1 - back('s') }
    const wings = {} as FitLot['wings'], full = {} as FitLot['full']
    for (const s of SD) {
      const [di, dj] = SIDES[s], horiz = di !== 0, edge = s === 'w' ? cx0 : s === 'e' ? cx1 : s === 'n' ? cz0 : cz1
      // the outer line of strip t (world, SIDEWALK back), its inner = the previous strip's outer (the cell edge for the first)
      const outer = (t: number) => { const L = q.wings[s].strips[t].line; return (di < 0 || dj < 0 ? (L * G) + SIDEWALK : (L + 1) * G - SIDEWALK) + (horiz ? g.x0 : g.z0) }
      const rects: Rect[] = []
      const strips = q.wings[s].strips
      let nFull = 0; while (nFull < strips.length && strips[nFull].a1 - strips[nFull].a0 === P) nFull++
      full[s] = { n: nFull, face: nFull ? outer(nFull - 1) : edge, all: nFull === strips.length }
      // merge runs of strips with the same span into one box
      for (let t = 0; t < strips.length;) {
        let u = t; while (u + 1 < strips.length && strips[u + 1].a0 === strips[t].a0 && strips[u + 1].a1 === strips[t].a1) u++
        const from = t ? outer(t - 1) : edge, to = outer(u)
        const lo = Math.min(from, to), hi = Math.max(from, to)
        // a wing's ends: flush with the cell when it spans the whole side (meets its neighbour lot / corner), else SIDEWALK back
        const a0 = strips[t].a0, a1 = strips[t].a1, side0 = horiz ? j * P : i * P
        const lotAt0 = horiz ? kindAt(i, j - 1) === 'lot' : kindAt(i - 1, j) === 'lot', lotAt1 = horiz ? kindAt(i, j + 1) === 'lot' : kindAt(i + 1, j) === 'lot'
        const e0 = (horiz ? g.z0 : g.x0) + a0 * G + (a0 === side0 && lotAt0 ? 0 : SIDEWALK), e1 = (horiz ? g.z0 : g.x0) + a1 * G - (a1 === side0 + P && lotAt1 ? 0 : SIDEWALK)
        rects.push(horiz ? { x0: lo, x1: hi, z0: e0, z1: e1 } : { x0: e0, x1: e1, z0: lo, z1: hi })
        t = u + 1
      }
      wings[s] = rects
    }
    out.set(q.k, { base, wings, full })
  }
  return out
}
const C8 = CITY_CELL
