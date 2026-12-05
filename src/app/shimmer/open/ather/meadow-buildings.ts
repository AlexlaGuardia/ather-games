// ── M439 s1: MEADOWS FILLER BUILDINGS, the graybox kit + 12 plans (Alex 12-05) ─────────────────────────────────────────
// Filler buildings must NOT be empty boxes: each is a PLAN (data: rooms, openings, links, props, sockets), never a modelled mesh,
// built into graybox boxes by one KIT, the same way the M360 tower is (tower.ts: parts = walker solids + render, one InstancedMesh).
// KIT pieces: wall · doorway · arch · climb-through window (sill under the walker's step) · broken wall gap · stair · ladder ·
// loft floor (a room nested in a taller hall, its open edge railed) · trapdoor (ladder down through a floor, to a cellar or the
// ground) · roof hatch (ladder up through a roof, to a deck) · rubble ramp (a cave-in, the stair rule in rubble) · stilts · props.
//
// RULES (meadow-buildings.test.ts asserts every one over all 12 plans x 4 rotations, with a broken copy of each that must fail):
//   >= 2 exits of DIFFERENT kinds · every room reachable from outside and able to get back out · no room with a single way in/out
//   beyond ONE small closet · clear ceilings >= 4.5 m (read off the slabs) · door/arch/gap openings >= 2.5 m wide (read off the walls)
//   · at least one straight eye-level sightline through two openings · everything (building + yard) inside a 52 m circle
//   · >= 2 LOOT and >= 2 HOLLOW sockets in rooms (empty: nothing spawns yet) · plans rotate 0/90/180/270.
//
// The plan ids/labels (barn, mill, chapel, inn ...) are WORKING LABELS for the sheet only: never shown to a player, no lore.
// ★ PURE (no three, no react). NOT placed in the world (M438 s2, after Alex's yay).
//
// Shared with tower.ts: the walker's step rule (STEP_MAX_RISE) and slab thickness, the `Box` solid contract (ladder boxes are
// climbed: terrain-world ladderAt). Coordinates: metres, the plan's centre at (0, 0), y up, ground y = 0, n = -z, s = +z, w = -x, e = +x.

import type { Box } from '../terrain-world'
import { STEP_MAX_RISE, TOWER_SLAB } from './tower'

export const MB_SLAB = TOWER_SLAB
export const MB_WALL = 0.4
export const MB_RAIL_H = 1.1
export const MB_CEIL_MIN = 4.5
export const MB_OPEN_MIN = 2.5
export const MB_LOT_R = 26                     // Alex's painted lots: a 52 m circle
export const MB_EYE = 1.6
const SEAT = MB_SLAB / 2                       // stairs / ladders start inside the slab they stand on
const STEP_RUN_MIN = 0.3

export type Side = 'n' | 's' | 'e' | 'w'
export type OpeningKind = 'door' | 'arch' | 'window' | 'gap'
export type LinkKind = 'stair' | 'ramp' | 'ladder' | 'trapdoor' | 'hatch' | 'drop'
export type ExitKind = OpeningKind | LinkKind
export type WallMode = 'wall' | 'rail' | 'none'
export type MPartKind = 'floor' | 'roof' | 'wall' | 'rail' | 'stair' | 'rubble' | 'ladder' | 'column' | 'prop' | 'water'
export interface Rect { x0: number; z0: number; x1: number; z1: number }
export interface MRoom extends Rect {
  id: string
  /** walking surface */
  y: number
  /** clear height to the room's own roof (a deck: 0, railed) */
  h: number
  roof?: 'flat' | 'open' | 'none'          // none = another room's floor covers it
  floor?: 'slab' | 'none'
  deck?: true                               // an open-air platform / rooftop, railed
  closet?: true                             // the one allowed single-way room (<= 16 m2)
  stilts?: true                             // columns from the ground up to the floor slab
  walls?: Partial<Record<Side, WallMode>>
}
export interface MOpening { kind: OpeningKind; room: string; side: Side; at: number; w: number; to: string; sill?: number; h?: number }
export interface MLink extends Rect { kind: LinkKind; from: string; to: string; /** the high end's side (stair/ramp) */ dir?: Side; broken?: true }
export interface MProp extends Rect { kind: 'column' | 'prop' | 'water'; y0: number; y1: number }
export interface MSocket { kind: 'loot' | 'hollow'; room: string; x: number; z: number }
export interface MPlan { id: string; label: string; rooms: MRoom[]; openings: MOpening[]; links: MLink[]; props?: MProp[]; sockets: MSocket[]; yard?: Rect }
export interface MPart extends Box { kind: MPartKind }
export interface MExit { kind: ExitKind; x: number; z: number; y: number; oneWay: boolean }

const OUT = 'out'
export const sideNormal = (s: Side): [number, number] => (s === 'n' ? [0, -1] : s === 's' ? [0, 1] : s === 'w' ? [-1, 0] : [1, 0])
const alongX = (s: Side) => s === 'n' || s === 's'
const lineOf = (r: Rect, s: Side) => (s === 'n' ? r.z0 : s === 's' ? r.z1 : s === 'w' ? r.x0 : r.x1)
export const roomOf = (p: MPlan, id: string) => p.rooms.find(r => r.id === id)
const yOf = (p: MPlan, id: string) => (id === OUT ? 0 : roomOf(p, id)!.y)
const roofMode = (r: MRoom) => r.roof ?? (r.deck ? 'open' : 'flat')
const wallMode = (r: MRoom, s: Side): WallMode => r.walls?.[s] ?? (r.deck ? 'rail' : 'wall')
export const openingH = (o: MOpening, r: MRoom) => o.kind === 'gap' ? r.h + MB_SLAB + 1 : (o.h ?? (o.kind === 'window' ? 2.2 : o.kind === 'arch' ? Math.min(4.2, r.h - 0.3) : 3.5))
export const openingSill = (o: MOpening) => o.sill ?? (o.kind === 'window' ? 0.45 : 0)
export const openingCentre = (p: MPlan, o: MOpening): [number, number] => { const r = roomOf(p, o.room)!; const c = lineOf(r, o.side); return alongX(o.side) ? [o.at, c] : [c, o.at] }
export const inRect = (r: Rect, x: number, z: number, pad = 0) => x >= r.x0 + pad && x <= r.x1 - pad && z >= r.z0 + pad && z <= r.z1 - pad
/** the smallest room at level y that holds (x, z) */
export function roomAt(p: MPlan, x: number, z: number, y: number): MRoom | null {
  let best: MRoom | null = null
  for (const r of p.rooms) if (Math.abs(r.y - y) < 0.01 && inRect(r, x, z)) if (!best || (r.x1 - r.x0) * (r.z1 - r.z0) < (best.x1 - best.x0) * (best.z1 - best.z0)) best = r
  return best
}

// ── 2D rect subtraction (a minus b), the one cutting tool: walls (along, y), slabs (x, z) ──
type R2 = [number, number, number, number]     // a0, b0, a1, b1
function sub2(a: R2, b: R2): R2[] {
  const [a0, b0, a1, b1] = a, [c0, d0, c1, d1] = b
  if (c0 >= a1 - 1e-9 || c1 <= a0 + 1e-9 || d0 >= b1 - 1e-9 || d1 <= b0 + 1e-9) return [a]
  const out: R2[] = []
  if (c0 > a0) out.push([a0, b0, c0, b1])
  if (c1 < a1) out.push([c1, b0, a1, b1])
  const m0 = Math.max(a0, c0), m1 = Math.min(a1, c1)
  if (d0 > b0) out.push([m0, b0, m1, d0])
  if (d1 < b1) out.push([m0, d1, m1, b1])
  return out.filter(r => r[2] - r[0] > 1e-6 && r[3] - r[1] > 1e-6)
}
const subAll = (rs: R2[], b: R2) => rs.flatMap(r => sub2(r, b))

// ── THE KIT: plan -> graybox parts (walker solids) ──
export function buildParts(p: MPlan): MPart[] {
  const parts: MPart[] = []
  const T = MB_WALL
  // walls + rails, per line; a later wall on the same line keeps only what no earlier one covers (no doubled faces)
  const lines = new Map<string, { kind: 'wall' | 'rail'; r: R2 }[]>()
  for (const r of p.rooms) for (const s of ['n', 's', 'w', 'e'] as Side[]) {
    const mode = wallMode(r, s); if (mode === 'none') continue
    const key = `${alongX(s) ? 'x' : 'z'}|${lineOf(r, s)}`
    const a0 = (alongX(s) ? r.x0 : r.z0) - T / 2, a1 = (alongX(s) ? r.x1 : r.z1) + T / 2
    const top = mode === 'rail' ? r.y + MB_RAIL_H : r.y + r.h + (roofMode(r) === 'open' ? 0 : MB_SLAB)
    let pcs: R2[] = [[a0, r.y - MB_SLAB, a1, top]]
    const L = lines.get(key) ?? []
    for (const q of L) pcs = subAll(pcs, q.r)
    L.push(...pcs.map(r2 => ({ kind: mode, r: r2 }))); lines.set(key, L)
  }
  // openings cut every wall/rail on their line; stair/ramp/ladder footprints cut the rails they cross
  for (const o of p.openings) {
    const r = roomOf(p, o.room)!, key = `${alongX(o.side) ? 'x' : 'z'}|${lineOf(r, o.side)}`, L = lines.get(key); if (!L) continue
    const y0 = r.y + openingSill(o), cut: R2 = [o.at - o.w / 2, y0, o.at + o.w / 2, y0 + openingH(o, r)]
    lines.set(key, L.flatMap(q => sub2(q.r, cut).map(r2 => ({ kind: q.kind, r: r2 }))))
  }
  for (const l of p.links) for (const [key, L] of lines) {
    const [ax, c] = [key[0], Number(key.slice(2))]
    if (ax === 'x' ? !(c > l.z0 - T / 2 && c < l.z1 + T / 2) : !(c > l.x0 - T / 2 && c < l.x1 + T / 2)) continue
    const cut: R2 = ax === 'x' ? [l.x0, -1e9, l.x1, 1e9] : [l.z0, -1e9, l.z1, 1e9]
    lines.set(key, L.flatMap(q => q.kind === 'rail' ? sub2(q.r, cut).map(r2 => ({ kind: q.kind, r: r2 })) : [q]))
  }
  for (const [key, L] of lines) {
    const c = Number(key.slice(2))
    for (const q of L) {
      const [a0, y0, a1, y1] = q.r
      parts.push(key[0] === 'x' ? { kind: q.kind, x0: a0, x1: a1, y0, y1, z0: c - T / 2, z1: c + T / 2 } : { kind: q.kind, z0: a0, z1: a1, y0, y1, x0: c - T / 2, x1: c + T / 2 })
    }
  }
  // slabs: floors, then roofs, keyed by their top; a later slab keeps only what no earlier one at that height covers
  const slabs = new Map<number, { kind: 'floor' | 'roof'; r: R2 }[]>()
  const addSlab = (kind: 'floor' | 'roof', r: Rect, top: number) => {
    const k = Math.round(top * 1000) / 1000, L = slabs.get(k) ?? []
    let pcs: R2[] = [[r.x0, r.z0, r.x1, r.z1]]
    for (const q of L) pcs = subAll(pcs, q.r)
    L.push(...pcs.map(r2 => ({ kind, r: r2 }))); slabs.set(k, L)
  }
  for (const r of p.rooms) if ((r.floor ?? 'slab') === 'slab') addSlab('floor', r, r.y)
  for (const r of p.rooms) if (roofMode(r) === 'flat') addSlab('roof', r, r.y + r.h + MB_SLAB)
  // holes: every climbable link cuts the slabs between its two ends
  for (const [top, L] of slabs) {
    let cur = L
    for (const l of p.links) {
      if (l.kind === 'drop') continue
      const lo = Math.min(yOf(p, l.from), yOf(p, l.to)), hi = Math.max(yOf(p, l.from), yOf(p, l.to))
      if (top > lo + 0.01 && top - MB_SLAB < hi - 0.01) cur = cur.flatMap(q => sub2(q.r, [l.x0, l.z0, l.x1, l.z1]).map(r2 => ({ kind: q.kind, r: r2 })))
    }
    for (const q of cur) parts.push({ kind: q.kind, x0: q.r[0], z0: q.r[1], x1: q.r[2], z1: q.r[3], y0: top - MB_SLAB, y1: top })
  }
  // links
  for (const l of p.links) {
    if (l.kind === 'drop') continue
    const ya = yOf(p, l.from), yb = yOf(p, l.to), lo = Math.min(ya, yb), hi = Math.max(ya, yb)
    if (l.kind === 'stair' || l.kind === 'ramp') {
      const n = Math.ceil((hi - lo) / STEP_MAX_RISE - 1e-9), d = l.dir ?? 'n'
      const len = alongX(d) ? l.x1 - l.x0 : l.z1 - l.z0
      for (let k = 1; k <= n; k++) {
        if (l.broken && k > n * 0.35 && k < n * 0.7) continue
        const top = lo + (hi - lo) * k / n
        // the run from the low end: step k covers [(k-1)/n, k/n] of the length, measured from the side opposite `dir`
        const f0 = (k - 1) / n, f1 = k / n
        const box: MPart = { kind: l.kind === 'ramp' ? 'rubble' : 'stair', x0: l.x0, x1: l.x1, z0: l.z0, z1: l.z1, y0: lo - SEAT, y1: top }
        if (d === 'n') { box.z1 = l.z1 - f0 * len; box.z0 = l.z1 - f1 * len }
        if (d === 's') { box.z0 = l.z0 + f0 * len; box.z1 = l.z0 + f1 * len }
        if (d === 'w') { box.x1 = l.x1 - f0 * len; box.x0 = l.x1 - f1 * len }
        if (d === 'e') { box.x0 = l.x0 + f0 * len; box.x1 = l.x0 + f1 * len }
        parts.push(box)
      }
    } else {
      // ladder / trapdoor / hatch: one climbable plate along the footprint's LONG side (a plan never draws a square one: the
      // test holds rotation to it), across its middle, up past the top by 1 m
      const cx = (l.x0 + l.x1) / 2, cz = (l.z0 + l.z1) / 2, wideX = l.x1 - l.x0 > l.z1 - l.z0
      parts.push(wideX ? { kind: 'ladder', ladder: true, x0: l.x0 + 0.2, x1: l.x1 - 0.2, z0: cz - 0.06, z1: cz + 0.06, y0: lo - SEAT, y1: hi + 1 }
        : { kind: 'ladder', ladder: true, z0: l.z0 + 0.2, z1: l.z1 - 0.2, x0: cx - 0.06, x1: cx + 0.06, y0: lo - SEAT, y1: hi + 1 })
    }
  }
  // stilts: columns from the ground to the floor slab, at the corners and every <= 6 m
  for (const r of p.rooms) if (r.stilts) {
    const xs = spread(r.x0 + 0.4, r.x1 - 0.4, 6), zs = spread(r.z0 + 0.4, r.z1 - 0.4, 6)
    for (const x of xs) for (const z of zs) if (x === xs[0] || x === xs[xs.length - 1] || z === zs[0] || z === zs[zs.length - 1])
      parts.push({ kind: 'column', x0: x - 0.3, x1: x + 0.3, z0: z - 0.3, z1: z + 0.3, y0: -SEAT, y1: r.y - MB_SLAB })
  }
  for (const q of p.props ?? []) parts.push({ kind: q.kind, x0: q.x0, x1: q.x1, z0: q.z0, z1: q.z1, y0: q.y0, y1: q.y1 })
  return parts
}
function spread(a: number, b: number, step: number): number[] { const n = Math.max(1, Math.ceil((b - a) / step)); return Array.from({ length: n + 1 }, (_, k) => a + (b - a) * k / n) }

// ── the walk graph: rooms + out; openings and links are edges (a drop is one way, a broken stair no way) ──
export interface MEdge { a: string; b: string; kind: ExitKind; oneWay: boolean }
export function planEdges(p: MPlan): MEdge[] {
  const E: MEdge[] = []
  for (const o of p.openings) {
    const ya = yOf(p, o.room), yb = yOf(p, o.to), drop = ya > yb + 1
    E.push({ a: o.room, b: o.to, kind: drop && o.to === OUT ? 'drop' : o.kind, oneWay: drop })
  }
  for (const l of p.links) if (!l.broken) E.push({ a: l.from, b: l.to, kind: l.kind, oneWay: l.kind === 'drop' })
  return E
}
export function planExits(p: MPlan): MExit[] {
  const X: MExit[] = []
  for (const o of p.openings) if (o.to === OUT) { const [x, z] = openingCentre(p, o), y = yOf(p, o.room); X.push({ kind: y > 1 ? 'drop' : o.kind, x, z, y, oneWay: y > 1 }) }
  for (const l of p.links) if (!l.broken && (l.from === OUT || l.to === OUT)) X.push({ kind: l.kind, x: (l.x0 + l.x1) / 2, z: (l.z0 + l.z1) / 2, y: Math.max(yOf(p, l.from), yOf(p, l.to)), oneWay: l.kind === 'drop' })
  return X
}
/** rooms reachable from out, and rooms that can reach out */
export function reach(p: MPlan): { in: Set<string>; out: Set<string> } {
  const E = planEdges(p)
  const walk = (start: string, fwd: boolean) => {
    const seen = new Set([start]), q = [start]
    while (q.length) {
      const u = q.pop()!
      for (const e of E) {
        const nexts: string[] = []
        if ((fwd ? e.a : e.b) === u) nexts.push(fwd ? e.b : e.a)
        if (!e.oneWay && (fwd ? e.b : e.a) === u) nexts.push(fwd ? e.a : e.b)
        for (const v of nexts) if (!seen.has(v)) { seen.add(v); q.push(v) }
      }
    }
    return seen
  }
  return { in: walk(OUT, true), out: walk(OUT, false) }
}
/** ways in/out of each room (each opening / link counts once) */
export const roomWays = (p: MPlan, id: string) => planEdges(p).filter(e => e.a === id || e.b === id).length

// ── geometric reads (off the built parts, not the plan's numbers) ──
const holds = (b: Box, x: number, y: number, z: number) => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 && z > b.z0 && z < b.z1
/** the lowest slab over (x, z) above floor y (Infinity = open sky) */
export function ceilingOver(parts: readonly MPart[], x: number, z: number, y: number): number {
  let c = Infinity
  for (const q of parts) if ((q.kind === 'floor' || q.kind === 'roof') && x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && q.y0 > y + 0.3) c = Math.min(c, q.y0)
  return c - y
}
/** the minimum clear height over a room's floor, sampled every metre (stair / ladder footprints skipped) */
export function roomClearance(p: MPlan, parts: readonly MPart[], r: MRoom): number {
  let m = Infinity
  for (let x = r.x0 + 0.6; x <= r.x1 - 0.6 + 1e-9; x += 1) for (let z = r.z0 + 0.6; z <= r.z1 - 0.6 + 1e-9; z += 1) {
    if (p.links.some(l => inRect(l, x, z, -0.3))) continue
    if (roomAt(p, x, z, r.y) !== r) continue          // a smaller room nested at the same level owns the point
    m = Math.min(m, ceilingOver(parts, x, z, r.y))
  }
  return m
}
/** the clear width of an opening, read off the wall parts at its waist height */
export function openingClear(p: MPlan, parts: readonly MPart[], o: MOpening): number {
  const r = roomOf(p, o.room)!, [cx, cz] = openingCentre(p, o), y = r.y + openingSill(o) + 0.8
  const [ux, uz] = alongX(o.side) ? [1, 0] : [0, 1]
  const blocked = (t: number) => parts.some(q => (q.kind === 'wall' || q.kind === 'rail') && holds(q, cx + ux * t, y, cz + uz * t))
  if (blocked(0)) return 0
  let a = 0, b = 0
  while (a < 20 && !blocked(-(a + 0.05))) a += 0.05
  while (b < 20 && !blocked(b + 0.05)) b += 0.05
  return a + b
}
/** a segment vs. a box (slab test) */
export function segHits(b: Box, ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
  let t0 = 0, t1 = 1
  const d = [bx - ax, by - ay, bz - az], o = [ax, ay, az], lo = [b.x0, b.y0, b.z0], hi = [b.x1, b.y1, b.z1]
  for (let k = 0; k < 3; k++) {
    if (Math.abs(d[k]) < 1e-12) { if (o[k] <= lo[k] || o[k] >= hi[k]) return false; continue }
    let u = (lo[k] - o[k]) / d[k], v = (hi[k] - o[k]) / d[k]; if (u > v) [u, v] = [v, u]
    t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 >= t1) return false
  }
  return true
}
export interface Sightline { a: MOpening; b: MOpening; from: [number, number]; to: [number, number]; y: number }
/** straight eye-level lines that pass clean through two openings on two different walls of one level (1 m beyond each) */
export function sightlines(p: MPlan, parts: readonly MPart[]): Sightline[] {
  const S: Sightline[] = []
  const os = p.openings.filter(o => o.kind !== 'window' || openingSill(o) < MB_EYE)
  for (let i = 0; i < os.length; i++) for (let j = i + 1; j < os.length; j++) {
    const a = os[i], b = os[j], ra = roomOf(p, a.room)!, rb = roomOf(p, b.room)!
    if (Math.abs(ra.y - rb.y) > 0.01) continue
    const [ax, az] = openingCentre(p, a), [bx, bz] = openingCentre(p, b)
    if (alongX(a.side) === alongX(b.side) && Math.abs(alongX(a.side) ? az - bz : ax - bx) < 0.5) continue      // same wall line
    // each end pushed 1 m beyond its opening, away from the other end
    const dir = (o: MOpening, cx: number, cz: number, ox: number, oz: number): [number, number] => {
      const [nx, nz] = sideNormal(o.side), s = (cx - ox) * nx + (cz - oz) * nz >= 0 ? 1 : -1
      return [cx + nx * s, cz + nz * s]
    }
    const A = dir(a, ax, az, bx, bz), B = dir(b, bx, bz, ax, az), y = ra.y + MB_EYE
    if (Math.hypot(A[0] - B[0], A[1] - B[1]) < 8) continue
    if (!parts.some(q => q.kind !== 'water' && segHits(q, A[0], y, A[1], B[0], y, B[1]))) S.push({ a, b, from: A, to: B, y })
  }
  return S
}
export const planRadius = (p: MPlan, parts: readonly MPart[]) => {
  let m = 0
  for (const q of [...parts, ...(p.yard ? [p.yard] : [])]) for (const x of [q.x0, q.x1]) for (const z of [q.z0, q.z1]) m = Math.max(m, Math.hypot(x, z))
  return m
}

// ── rotation (q quarter turns: (x, z) -> (-z, x), so n -> e -> s -> w) ──
const rotSide: Record<Side, Side> = { n: 'e', e: 's', s: 'w', w: 'n' }
const r1 = (x: number, z: number): [number, number] => [-z, x]
function rotRect<R extends Rect>(r: R): R { const [ax, az] = r1(r.x0, r.z0), [bx, bz] = r1(r.x1, r.z1); return { ...r, x0: Math.min(ax, bx), x1: Math.max(ax, bx), z0: Math.min(az, bz), z1: Math.max(az, bz) } }
function rot1(p: MPlan): MPlan {
  const rooms = p.rooms.map(r => { const q = rotRect(r); if (r.walls) q.walls = Object.fromEntries(Object.entries(r.walls).map(([s, m]) => [rotSide[s as Side], m])); return q })
  const openings = p.openings.map(o => { const [cx, cz] = openingCentre(p, o), [x, z] = r1(cx, cz), side = rotSide[o.side]; return { ...o, side, at: alongX(side) ? x : z } })
  return {
    ...p, rooms, openings,
    links: p.links.map(l => ({ ...rotRect(l), ...(l.dir ? { dir: rotSide[l.dir] } : {}) })),
    props: p.props?.map(rotRect),
    sockets: p.sockets.map(s => { const [x, z] = r1(s.x, s.z); return { ...s, x, z } }),
    ...(p.yard ? { yard: rotRect(p.yard) } : {}),
  }
}
export function rotatePlan(p: MPlan, q: number): MPlan { let r = p; for (let k = 0; k < ((q % 4) + 4) % 4; k++) r = rot1(r); return r }
export function rotateParts(parts: readonly MPart[], q: number): MPart[] { let r = parts.map(x => ({ ...x })); for (let k = 0; k < ((q % 4) + 4) % 4; k++) r = r.map(rotRect); return r }

// ── THE 12 MEADOWS PLANS (working labels; see the row) ──
const room = (id: string, x0: number, z0: number, x1: number, z1: number, y = 0, h = 5, more: Partial<MRoom> = {}): MRoom => ({ id, x0, z0, x1, z1, y, h, ...more })
const op = (kind: OpeningKind, rm: string, side: Side, at: number, w: number, to: string, more: Partial<MOpening> = {}): MOpening => ({ kind, room: rm, side, at, w, to, ...more })
const link = (kind: LinkKind, from: string, to: string, x0: number, z0: number, x1: number, z1: number, more: Partial<MLink> = {}): MLink => ({ kind, from, to, x0, z0, x1, z1, ...more })
const prop = (kind: MProp['kind'], x0: number, z0: number, x1: number, z1: number, y0: number, y1: number): MProp => ({ kind, x0, z0, x1, z1, y0, y1 })
const loot = (rm: string, x: number, z: number): MSocket => ({ kind: 'loot', room: rm, x, z })
const hollow = (rm: string, x: number, z: number): MSocket => ({ kind: 'hollow', room: rm, x, z })

export const MEADOW_PLANS: readonly MPlan[] = [
  { // 1 barn + hayloft: ladder up, the loft door drops out the back
    id: 'barn', label: 'barn + hayloft',
    rooms: [room('hall', -9, -7, 9, 7, 0, 10), room('loft', -9, 1, 9, 7, 5, 4.5, { roof: 'none', walls: { n: 'rail', s: 'none', e: 'none', w: 'none' } })],
    openings: [op('door', 'hall', 'n', 0, 4, OUT), op('door', 'hall', 's', 0, 3, OUT), op('window', 'hall', 'w', -3, 2, OUT), op('door', 'loft', 's', 0, 3, OUT, { sill: 0 })],
    links: [link('ladder', 'hall', 'loft', 5, 1.2, 6.6, 2.4)],
    sockets: [loot('loft', -6, 5), loot('hall', 7, -5), hollow('hall', -5, -3), hollow('loft', 3, 4.5)],
    yard: { x0: -14, z0: -12, x1: 14, z1: 12 },
  },
  { // 2 mill: wheel-house + stair tower, the tower top opens onto the wheel-house roof
    id: 'mill', label: 'mill',
    rooms: [room('wheelhouse', -10, -6, 2, 6, 0, 6), room('tower', 2, -5, 12, 5, 0, 6, { roof: 'none' }), room('tower-top', 2, -5, 12, 5, 6.5, 5),
      room('mill-roof', -10, -6, 2, 6, 6.5, 0, { deck: true, walls: { e: 'none' } })],
    openings: [op('door', 'wheelhouse', 'w', 0, 3, OUT), op('arch', 'wheelhouse', 'e', 0, 3, 'tower'), op('window', 'tower', 'e', 0, 2, OUT), op('door', 'tower', 's', 6, 2.6, OUT),
      op('door', 'tower-top', 'w', 0, 2.6, 'mill-roof'), op('gap', 'mill-roof', 'n', -6, 3, OUT)],
    links: [link('stair', 'tower', 'tower-top', 3, -4.8, 11, -3.2, { dir: 'e' })],
    props: [prop('prop', -7, 6.4, -1, 7.4, 0, 8)],      // the wheel (a graybox slab standing in the race)
    sockets: [loot('wheelhouse', -7, -4), loot('tower-top', 6, 3), hollow('wheelhouse', -4, 3), hollow('tower', 5, 2.5)],
    yard: { x0: -14, z0: -10, x1: 16, z1: 12 },
  },
  { // 3 row-house pair with a shared back courtyard
    id: 'rowhouses', label: 'row-house pair',
    rooms: [room('court', -12, 0, 12, 12, 0, 4.5, { roof: 'open', floor: 'slab' }), room('house-a', -12, -10, 0, 0), room('house-b', 0, -10, 12, 0, 0, 5, { roof: 'none' }),
      room('house-b-up', 0, -10, 12, 0, 5.5, 4.5)],
    openings: [op('door', 'house-a', 'n', -6, 2.6, OUT), op('door', 'house-a', 's', -6, 2.6, 'court'), op('door', 'house-b', 'n', 4, 2.6, OUT), op('door', 'house-b', 's', 4, 2.6, 'court'),
      op('arch', 'court', 's', -6, 4, OUT), op('gap', 'court', 'e', 6, 3, OUT), op('window', 'house-b-up', 's', 6, 2, 'court')],
    links: [link('stair', 'house-b', 'house-b-up', 9, -9.6, 10.8, -1.4, { dir: 'n' })],
    sockets: [loot('house-a', -9, -7), loot('house-b-up', 4, -6), loot('court', 8, 9), hollow('court', -3, 8), hollow('house-b', 3, -3)],
  },
  { // 4 ruined chapel: open roof, a rubble ramp up to the gallery
    id: 'chapel', label: 'ruined chapel',
    rooms: [room('nave', -7, -14, 7, 10, 0, 9, { roof: 'open' }), room('gallery', -7, 4, 7, 10, 5, 4.5, { roof: 'open', walls: { n: 'rail', s: 'none', e: 'none', w: 'none' } })],
    openings: [op('door', 'nave', 'n', -3, 3.5, OUT), op('door', 'nave', 's', -3, 2.6, OUT), op('gap', 'nave', 'e', -6, 4, OUT), op('window', 'gallery', 's', 3, 2, OUT, { sill: 0.45 })],
    links: [link('ramp', 'nave', 'gallery', 3, -6, 6, 5.5, { dir: 's' })],
    props: [prop('column', -6.4, -9.3, -5.6, -8.5, 0, 9), prop('column', 5.6, -9.3, 6.4, -8.5, 0, 9)],
    sockets: [loot('gallery', -4, 7), loot('nave', 5, -12), hollow('nave', -4, -8), hollow('gallery', 1, 8)],
    yard: { x0: -11, z0: -18, x1: 11, z1: 13 },
  },
  { // 5 granary on stilts: walk under it; a stair up to the porch, a trapdoor down
    id: 'granary', label: 'granary on stilts',
    rooms: [room('granary', -8, -6, 8, 6, 3.5, 5, { stilts: true }), room('porch', 8, -6, 12, -2, 3.5, 0, { deck: true, stilts: true, walls: { w: 'none' } })],
    openings: [op('door', 'granary', 'e', -4, 2.6, 'porch'), op('window', 'granary', 'w', 2, 2, OUT), op('window', 'granary', 'e', 2, 2, OUT)],
    links: [link('stair', OUT, 'porch', 9, -2, 11, 10, { dir: 'n' }), link('trapdoor', 'granary', OUT, -6.2, -1.2, -4.6, 0)],
    sockets: [loot('granary', -5, 4), loot('granary', 5, -3), hollow('granary', -2, 3), hollow('porch', 10, -4)],
    yard: { x0: -12, z0: -10, x1: 14, z1: 12 },
  },
  { // 6 L-shaped farmhouse: front + back doors, a cellar tunnel out to the yard
    id: 'farmhouse', label: 'L-shaped farmhouse',
    rooms: [room('main', -14, -8, 2, 2), room('wing', -14, 2, -4, 12), room('cellar', -12, -6, -2, 0, -5, 4.5, { roof: 'none' }), room('tunnel', -2, -4, 12, -1, -5, 4.5)],
    openings: [op('door', 'main', 'n', -1, 2.6, OUT), op('door', 'main', 's', -1, 2.6, OUT), op('door', 'main', 'e', -3, 2.6, OUT), op('arch', 'main', 's', -9, 3, 'wing'),
      op('window', 'wing', 'w', 7, 2, OUT), op('arch', 'cellar', 'e', -2.5, 2.6, 'tunnel')],
    links: [link('trapdoor', 'main', 'cellar', -11.2, -5, -9.6, -3.8), link('stair', 'tunnel', OUT, 3.5, -3.8, 11.6, -1.2, { dir: 'e' })],
    sockets: [loot('cellar', -6, -3), loot('wing', -9, 8), hollow('main', -3, -6), hollow('wing', -7, 6), hollow('tunnel', 1, -2.5)],
    yard: { x0: -16, z0: -12, x1: 16, z1: 14 },
  },
  { // 7 two-level watchtower: stairs up, a rooftop hatch, the roof drops off one side
    id: 'watchtower', label: 'two-level watchtower',
    rooms: [room('base', -5, -5, 5, 5, 0, 5, { roof: 'none' }), room('upper', -5, -5, 5, 5, 5.5, 4.5), room('top', -5, -5, 5, 5, 10.5, 0, { deck: true })],
    openings: [op('door', 'base', 'n', 1, 2.6, OUT), op('window', 'base', 's', 1, 2, OUT), op('window', 'upper', 'e', 0, 2, OUT), op('gap', 'top', 'e', 2, 2.6, OUT)],
    links: [link('stair', 'base', 'upper', -4.6, -4.4, -3, 4.4, { dir: 's' }), link('hatch', 'upper', 'top', 2.2, -4.2, 3.8, -3)],
    sockets: [loot('upper', 2, 2), loot('top', -1, 0), hollow('base', 2.5, -1.5), hollow('upper', -1, 3)],
    yard: { x0: -12, z0: -12, x1: 12, z1: 12 },
  },
  { // 8 market hall: open arches on all sides, a hatch to the roof, a ladder down its side
    id: 'market-hall', label: 'market hall',
    rooms: [room('hall', -12, -8, 12, 8, 0, 6), room('roof', -12, -8, 12, 8, 6.5, 0, { deck: true })],
    openings: [op('arch', 'hall', 'n', -6, 4, OUT), op('arch', 'hall', 'n', 6, 4, OUT), op('arch', 'hall', 's', -6, 4, OUT), op('arch', 'hall', 's', 6, 4, OUT),
      op('arch', 'hall', 'e', 0, 4, OUT), op('arch', 'hall', 'w', 0, 4, OUT)],
    links: [link('hatch', 'hall', 'roof', -10.2, 5, -8.6, 6.2), link('ladder', OUT, 'roof', 12.2, 3.6, 12.6, 5.4)],
    props: [prop('column', -4.4, -4.4, -3.6, -3.6, 0, 6), prop('column', 3.6, -4.4, 4.4, -3.6, 0, 6), prop('column', -4.4, 3.6, -3.6, 4.4, 0, 6), prop('column', 3.6, 3.6, 4.4, 4.4, 0, 6)],
    sockets: [loot('hall', -8, -5), loot('roof', 8, 5), hollow('hall', 0, 5), hollow('hall', 0, -5), hollow('roof', -6, -4)],
    yard: { x0: -16, z0: -12, x1: 16, z1: 12 },
  },
  { // 9 walled yard compound: a gate, a breach, a side door; a house and a shed inside
    id: 'compound', label: 'walled yard compound',
    rooms: [room('yard', -18, -16, 18, 16, 0, 5, { roof: 'open' }), room('house', -14, -12, 0, 2), room('shed', 6, 4, 14, 12, 0, 4.5)],
    openings: [op('arch', 'yard', 's', 2, 5, OUT), op('gap', 'yard', 'e', -6, 3.5, OUT), op('door', 'yard', 'n', 2, 2.6, OUT),
      op('door', 'house', 's', -7, 2.6, 'yard'), op('door', 'house', 'e', -6, 2.6, 'yard'), op('door', 'shed', 'w', 8, 2.6, 'yard'), op('window', 'shed', 'n', 10, 2, 'yard')],
    links: [],
    sockets: [loot('house', -10, -8), loot('shed', 10, 8), loot('yard', -15, 13), hollow('yard', 6, -10), hollow('house', -4, -2)],
  },
  { // 10 bridge-house: a door each end, a trapdoor down to the stream bank
    id: 'bridge-house', label: 'bridge-house',
    rooms: [room('west', -14, -5, 0, 5), room('east', 0, -5, 14, 5)],
    openings: [op('door', 'west', 'w', 0, 2.6, OUT), op('door', 'east', 'e', 0, 2.6, OUT), op('arch', 'west', 'e', 0, 3, 'east'), op('window', 'east', 'n', 7, 2, OUT)],
    links: [link('trapdoor', 'west', OUT, -2.2, -3.4, -0.6, -2.2)],
    props: [prop('water', -4, -22, 4, 22, -3, -2.6)],
    sockets: [loot('west', -10, -3), loot('east', 10, 3), hollow('west', -7, 3), hollow('east', 7, -3)],
    yard: { x0: -20, z0: -10, x1: 20, z1: 10 },
  },
  { // 11 collapsed inn: the stair is broken, a cave-in to climb to the upper floor
    id: 'inn', label: 'collapsed inn',
    rooms: [room('taproom', -12, -8, 4, 6, 0, 5, { roof: 'none' }), room('kitchen', 4, -8, 12, 2, 0, 5, { roof: 'none' }),
      room('upper', -12, -8, 4, 6, 5.5, 4.5), room('chamber', 4, -8, 12, 2, 5.5, 4.5)],
    openings: [op('door', 'taproom', 's', -6, 2.6, OUT), op('window', 'taproom', 'n', -6, 2, OUT), op('window', 'taproom', 'w', 2, 2, OUT), op('arch', 'taproom', 'e', -3, 3, 'kitchen'),
      op('door', 'kitchen', 'e', -4, 2.6, OUT), op('door', 'upper', 'e', -3, 2.6, 'chamber'), op('window', 'chamber', 'e', -4, 2, OUT)],
    links: [link('stair', 'taproom', 'upper', -11.6, -7.5, -10, 0.5, { dir: 'n', broken: true }), link('ramp', 'taproom', 'upper', -4, -6, 0, 4, { dir: 'n' })],
    sockets: [loot('chamber', 8, -4), loot('kitchen', 9, -6), hollow('taproom', -8, 2), hollow('upper', -7, -5)],
    yard: { x0: -16, z0: -12, x1: 16, z1: 10 },
  },
  { // 12 smithy: forge room + a covered yard open along one side
    id: 'smithy', label: 'smithy',
    rooms: [room('forge', -10, -6, 2, 6, 0, 5.5), room('shop-yard', 2, -6, 14, 6, 0, 5.5, { walls: { n: 'none' } })],
    openings: [op('door', 'forge', 'w', 0, 2.6, OUT), op('arch', 'forge', 'e', 0, 3.5, 'shop-yard'), op('window', 'forge', 's', -4, 2, OUT),
      op('arch', 'shop-yard', 'n', 8, 11.6, OUT), op('window', 'shop-yard', 'e', 0, 2, OUT)],
    links: [],
    props: [prop('prop', -7.5, -5.4, -4, -3.4, 0, 1.2), prop('prop', 6, 2, 7.2, 2.6, 0, 0.9), prop('column', 13.2, -6.2, 14.2, -5.8, 0, 5.5)],
    sockets: [loot('forge', -5, 4), loot('shop-yard', 11, -4), hollow('forge', -2, -4), hollow('shop-yard', 6, 4)],
    yard: { x0: -14, z0: -10, x1: 18, z1: 10 },
  },
]
