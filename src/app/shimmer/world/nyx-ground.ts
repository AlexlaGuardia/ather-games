// ── BETA M486 s1 BUILDINGS LEVEL THE GROUND (Alex 12-06, looks on M448: "we should look into the buildings effecting the ground
// like the roads do.. so they dont get that sunken in look and they can be level with the ground around it").
// Every Nyx foundation pad (world/nyx-foundations.ts) levels the ground under it the way a Build-tool road levels the ground
// under its line (ather/road-level.ts levelRoad): a FLAT CORE at the level, then a RING that meets the untouched ground with
// no rim, at most the road tool's bank slope (ROAD_DEFAULTS.bankSlope) added to the ground's own grade.
//
// DESIGN CALL (s1): a road drag is an EDIT Alex makes in the World Builder; it goes into his draft's tile edits and he publishes
// it. A pad is placed by code, so its leveling is NOT written into his sculpt: it is a RUNTIME ground layer, laid into the
// region's height grid in place right after his published layer and the Station's cut (station-cut.ts, the same path), before
// the first render. The mesh, heightAt, groundAt, trees and water all read it; his data is never touched, and a re-sculpt is
// re-leveled on the next load. ?nyxpads=0 (or ?nyxclear=0) turns it off with the pads.
//
// The SITE: the pad as s6 laid it on his sculpt (foundationOf: moved out from a cliff, trimmed back off a hill), and its LEVEL =
// the street at its door step. After leveling, foundationOf on the leveled ground gives the same pad at level + PAD_H with no
// raise, no ramp and nothing sunk: the hill that stood into it is cut away under it.
// CORE: every grid vertex of a cell that touches the pad takes the level (the terrain draws a point from its cell's four
// corners: road-level.ts's core reaches a cell past the road for the same reason); pads whose cores meet share one level, and
// a pad beside the Station's terrace takes its level (stationKeep).
// RING: past the core, his ground moved by the cores' offset, faded out by a smoothstep over a width set by the deepest cut or
// fill (ringOf: at least the road's 6 m bank, at most RING_MAX). The road's own bank (bankBand over 6 m) fits its fine draft
// tiles; on the continent's 5 m grid it is one vertex, a step. The ring keeps his ground's shape (a hill stays a hill, lowered
// near the pad), never fills a lake, and a pad cut into a cliff deeper than the widest ring can fade keeps a cut face there
// (none since the Mug is skipped, see BORE_KEEP; nyx-ground.test.ts would name one). A hill more than CLIFF m over the level inside the pad trims the site back.
// ★ PURE (no three, no react).
import { foundationOf, primeFoundation, RIM, APRON, type Foundation } from './nyx-foundations'
import type { Building } from '../open/towns/plan'
import { ROAD_DEFAULTS } from '../open/ather/road-level'
import { toST, keepM, CUT_RECTS, WALL_IN, type HallFrame } from '../open/continent/station-cut'

/** the bank: the road tool's (road-level.ts ROAD_DEFAULTS: bank width, bank slope) */
export const BANK_SLOPE = ROAD_DEFAULTS.bankSlope
/** water: ground under this is a lake / the sea */
export const WATER = 0

/** a pad's level site: its frame (as nyx-foundations.ts), the pad's extent in (u, v), the level (the street at its step) */
export interface PadSite {
  key: string
  x: number; z: number; ex: number; ez: number; fx: number; fz: number
  u0: number; u1: number; v0: number; v1: number
  level: number
  /** the foundation's shift out from a cliff on his sculpt: it keeps it on the leveled ground */
  shift: number
}

/** the site a lit door levels (null = outdoors, no pad). `heightAt` = his sculpt, before any leveling. */
export function padSite(d: Parameters<typeof foundationOf>[0], heightAt: (x: number, z: number) => number): PadSite | null {
  const f = foundationOf(d, heightAt)
  return f ? siteOf(d.key, f, d.b, heightAt) : null
}
/** a hill standing more than CLIFF m over the level inside the pad's full extent is a cliff: the site is trimmed back off it (the
 *  Kindled Mug stands at the foot of a ~50 m face), never past the s5 pad's own trim (the desk and the room round it) */
export const CLIFF = 8
/** the site: the pad's FULL extent at its shift (the old house + RIM, out to the apron), not the s5 trim off a hill: the hill that
 *  stood into the pad is what is cut away (but not a cliff, see CLIFF) */
export function siteOf(key: string, f: Foundation, b: Pick<Building, 'w' | 'd'>, heightAt: (x: number, z: number) => number): PadSite | null {
  const level = heightAt(f.at.x, f.at.z)
  if (!Number.isFinite(level)) return null
  const S: PadSite = { key, x: f.x, z: f.z, ex: f.ex, ez: f.ez, fx: f.fx, fz: f.fz, u0: -b.w / 2 - RIM, u1: b.w / 2 + RIM, v0: -b.d / 2 - RIM, v1: b.d / 2 + f.shift + APRON, level, shift: f.shift }
  const g = (u: number, v: number) => heightAt(S.x + S.ex * u + S.fx * v, S.z + S.ez * u + S.fz * v)
  const steps = (a: number, c: number) => { const k = Math.max(1, Math.ceil(Math.abs(c - a))); return Array.from({ length: k + 1 }, (_, i) => a + ((c - a) * i) / k) }
  const cliff = (u: number, v: number) => g(u, v) > level + CLIFF
  for (const v of steps(S.v0, f.v0)) if (steps(S.u0, S.u1).some(u => cliff(u, v))) S.v0 = Math.min(f.v0, v + 1)
  for (const u of steps(S.u0, f.u0)) if (steps(S.v0, S.v1).some(v => cliff(u, v))) S.u0 = Math.min(f.u0, u + 1)
  for (const u of steps(S.u1, f.u1)) if (steps(S.v0, S.v1).some(v => cliff(u, v))) S.u1 = Math.max(f.u1, u - 1)
  return S
}

/** how far (m) a world point lies outside the site's pad (0 on it) */
export function outsideSite(S: PadSite, x: number, z: number): number {
  const dx = x - S.x, dz = z - S.z, u = dx * S.ex + dz * S.ez, v = dx * S.fx + dz * S.fz
  return Math.hypot(Math.max(S.u0 - u, 0, u - S.u1), Math.max(S.v0 - v, 0, v - S.v1))
}

/** does the grid square [x0, x0 + c] x [z0, z0 + c] touch the pad? (separating axes: x, z, e, f) */
export function cellTouches(S: PadSite, x0: number, z0: number, c: number): boolean {
  const corners: [number, number][] = [[S.u0, S.v0], [S.u1, S.v0], [S.u1, S.v1], [S.u0, S.v1]].map(([u, v]) => [S.x + S.ex * u + S.fx * v, S.z + S.ez * u + S.fz * v])
  const eps = 1e-9
  if (Math.max(...corners.map(p => p[0])) < x0 - eps || Math.min(...corners.map(p => p[0])) > x0 + c + eps) return false
  if (Math.max(...corners.map(p => p[1])) < z0 - eps || Math.min(...corners.map(p => p[1])) > z0 + c + eps) return false
  const sq: [number, number][] = [[x0, z0], [x0 + c, z0], [x0 + c, z0 + c], [x0, z0 + c]]
  for (const [ax, az, a0, a1] of [[S.ex, S.ez, S.u0, S.u1], [S.fx, S.fz, S.v0, S.v1]] as const) {
    const pr = sq.map(([x, z]) => (x - S.x) * ax + (z - S.z) * az)
    if (Math.max(...pr) < a0 - eps || Math.min(...pr) > a1 + eps) return false
  }
  return true
}

/** the ring's width for a pad whose core moved the ground at most `d` m: wide enough that the fade adds at most BANK_SLOPE (the
 *  road tool's bank slope) to the ground's own grade (a smoothstep's steepest slope is 1.5 d / B), at least the road's bank
 *  width, at most RING_MAX (a pad cut deeper than RING_MAX x BANK_SLOPE / 1.5 m is a cliff pad: its ring is steeper) */
export const RING_MAX = 24
export const ringOf = (d: number) => Math.min(RING_MAX, Math.max(ROAD_DEFAULTS.bank, SEAM * 1.5 * d / BANK_SLOPE))
/** room for the seam where the ring meets a core of a different offset (the blend is not the nearest core's own) */
export const SEAM = 1.25
/** the ground a RING vertex `r` m from the nearest core vertex takes: his ground, moved by the core's offset there (`d`, the
 *  cores' offsets blended by inverse sixth-power distance: the nearest cores carry it) faded out by a smoothstep over the ring's width `B`. The ring keeps the
 *  shape of his ground (a hill stays a hill, lowered near the pad), so it adds a smooth grade, never a lip. A lake is never filled. */
export function ringed(h: number, d: number, r: number, B: number): number {
  if (r >= B) return h
  const t = Math.min(1, Math.max(0, r / B)), w = 1 - t * t * (3 - 2 * t)
  const nh = h + d * w
  return nh > h && h < WATER ? h : nh
}

interface Grid { h: Float32Array; meta: { nx: number; nz: number; cell: number; sizeX: number; sizeZ: number } }
export interface LevelReport { key: string; core: number; bank: number; cut: number; fill: number; reach: number }

/** Lay the sites into the height grid IN PLACE. Banks first (in site order), then every core, so a neighbour's bank never tilts
 *  a pad. `keep(x, z)`: vertices never touched (the Station's terrace). Per site: vertices moved, deepest cut, highest fill. */
/** ground another cut owns (the Station's terrace): its level there, else null */
export type Keep = (x: number, z: number) => number | null
/** a pad whose core reaches a kept terrace within this of its own level takes the terrace's level */
export const SNAP = 0.5
export function levelSites(R: Grid, sites: PadSite[], keep: Keep = () => null): LevelReport[] {
  const { nx, nz, cell, sizeX, sizeZ } = R.meta, hx = sizeX / 2, hz = sizeZ / 2
  const reps: LevelReport[] = []
  const boxOf = (S: PadSite, m: number) => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
    for (const u of [S.u0 - m, S.u1 + m]) for (const v of [S.v0 - m, S.v1 + m]) {
      const x = S.x + S.ex * u + S.fx * v, z = S.z + S.ez * u + S.fz * v
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z)
    }
    return [Math.max(0, Math.floor((x0 + hx) / cell)), Math.min(nx - 1, Math.ceil((x1 + hx) / cell)), Math.max(0, Math.floor((z0 + hz) / cell)), Math.min(nz - 1, Math.ceil((z1 + hz) / cell))]
  }
  // a vertex is CORE when one of its four cells touches the pad
  const isCore = (S: PadSite, i: number, j: number) => {
    const x = i * cell - hx, z = j * cell - hz
    return cellTouches(S, x - cell, z - cell, cell) || cellTouches(S, x, z - cell, cell) || cellTouches(S, x - cell, z, cell) || cellTouches(S, x, z, cell)
  }
  const set = (rep: LevelReport, k: number, nh: number, core: boolean) => {
    const h = R.h[k]; nh = Math.fround(nh); if (nh === h) return
    R.h[k] = nh; if (core) rep.core++; else rep.bank++
    if (nh < h) rep.cut = Math.max(rep.cut, h - nh); else rep.fill = Math.max(rep.fill, nh - h)
  }
  // ONE LEVEL where cores meet: a pad whose core reaches a kept terrace takes its level (within SNAP); pads whose cores share a
  // vertex take one level between them (the kept one if any, else their mean), so no core is laid twice at two heights
  const cores = sites.map(S => {
    const [i0, i1, j0, j1] = boxOf(S, cell + 1), ks: number[] = []
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (isCore(S, i, j)) ks.push(j * nx + i)
    return ks
  })
  const kept = sites.map((S, n) => { for (const k of cores[n]) { const i = k % nx, y = keep(i * cell - hx, (k - i) / nx * cell - hz); if (y !== null && Math.abs(y - S.level) <= SNAP) return y } return null })
  const root = sites.map((_, n) => n), find = (n: number): number => (root[n] === n ? n : (root[n] = find(root[n])))
  const owner = new Map<number, number>()
  cores.forEach((ks, n) => { for (const k of ks) { const o = owner.get(k); if (o === undefined) owner.set(k, n); else root[find(n)] = find(o) } })
  const groups = new Map<number, number[]>()
  sites.forEach((_, n) => { const r = find(n); groups.set(r, [...(groups.get(r) ?? []), n]) })
  for (const g of groups.values()) {
    const k = g.map(n => kept[n]).find(y => y !== null)
    const y = k ?? g.reduce((a, n) => a + sites[n].level, 0) / g.length
    for (const n of g) sites[n].level = y
  }
  sites.forEach((S, n) => {
    const rep: LevelReport = { key: S.key, core: 0, bank: 0, cut: 0, fill: 0, reach: 0 }; reps.push(rep)
    // each core vertex's offset (the level minus his ground there): the ring carries it out and fades it away
    const cv = cores[n].map(k => { const i = k % nx; return { x: i * cell - hx, z: (k - i) / nx * cell - hz, d: S.level - R.h[k] } })
    const B = ringOf(Math.max(0, ...cv.map(c => Math.abs(c.d))))
    const [i0, i1, j0, j1] = boxOf(S, cell + B + 1)
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * nx + i, x = i * cell - hx, z = j * cell - hz
      if (cores[n].includes(k) || keep(x, z) !== null) continue
      let r = Infinity, wsum = 0, dsum = 0
      for (const c of cv) { const d2 = (x - c.x) ** 2 + (z - c.z) ** 2, w = 1 / d2 ** 3; r = Math.min(r, Math.sqrt(d2)); wsum += w; dsum += c.d * w }
      if (r >= B) continue
      const was = R.h[k]
      set(rep, k, ringed(was, dsum / wsum, r, B), false)
      if (R.h[k] !== was) rep.reach = Math.max(rep.reach, r)
    }
  })
  sites.forEach((S, n) => {
    const [i0, i1, j0, j1] = boxOf(S, cell + 1)
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (!isCore(S, i, j) || keep(i * cell - hx, j * cell - hz) !== null) continue
      set(reps[n], j * nx + i, S.level, true)
    }
  })
  return reps
}

/** the ground within BORE_KEEP m of a bore's mouth (the Passage, region.ts tunnels) is never leveled: the bore's floor is fitted
 *  to the ground there (passage-fit.ts) and its portal stands in the hill. A pad whose core would reach into it is not leveled
 *  at all (the Kindled Mug, 24 m off the Passage's east mouth at the foot of its cliff, the Smithy and Rune Hold's gun shop keep their s6 pads: M486 s2); a ring
 *  stops at it. */
export const BORE_KEEP = 30
type Bores = { meta: { network?: { tunnels?: { pts: readonly (readonly number[])[] }[] } } }
const mouths = (R: Bores) => (R.meta.network?.tunnels ?? []).filter(t => t.pts.length > 1).flatMap(t => [t.pts[0], t.pts[t.pts.length - 1]])
export function nearBore(R: Bores & { meta: { cell: number } }, S: PadSite): boolean {
  return mouths(R).some(([x, z]) => outsideSite(S, x, z) < BORE_KEEP + R.meta.cell * Math.SQRT2 + 1)
}
/** the Keep for the bore mouths (NaN: never touched, no level to take), joined to another Keep */
export function boreKeep(R: Bores, also: Keep = () => null): Keep {
  const ms = mouths(R)
  return (x, z) => (ms.some(([mx, mz]) => Math.hypot(x - mx, z - mz) < BORE_KEEP) ? NaN : also(x, z))
}

const done = new WeakSet<object>()
/** level every lit pad on a region, once (the caller passes the lit doors: doors.ts doorsCached over every place), then lay each
 *  pad on its leveled site (primeFoundation: what foundationCached returns from now on). A pad near a bore mouth is skipped. */
export function levelPadsOnce(R: Grid & Bores & { heightAt: (x: number, z: number) => number }, doors: Iterable<Parameters<typeof foundationOf>[0]>, keep?: Keep): LevelReport[] {
  if (done.has(R)) return []
  done.add(R)
  const sites: PadSite[] = [], of: Parameters<typeof foundationOf>[0][] = []
  for (const d of doors) { const s = padSite(d, R.heightAt); if (s && !nearBore(R, s)) { sites.push(s); of.push(d) } }
  const reps = levelSites(R, sites, boreKeep(R, keep))
  sites.forEach((S, n) => primeFoundation(of[n].b, foundationOf(of[n], R.heightAt, S)))
  return reps
}

/** the Station's terrace (station-cut.ts: the hall's own cut ground, its rect + the wall + a cell diagonal) is never re-cut: a
 *  vertex there at or over the terrace's level is kept (a pad beside it takes the terrace's level). A vertex the cut left UNDER
 *  its level (the cut only lowers) may be filled up to it by a pad's core. */
export function stationKeep(cut: { frame: HallFrame } | null, R: Pick<Grid, 'h' | 'meta'>): Keep {
  if (!cut) return () => null
  const { nx, cell, sizeX, sizeZ } = R.meta, m = WALL_IN + keepM(cell), [a0, a1, b0, b1] = CUT_RECTS[0], L = cut.frame.level
  return (x, z) => {
    const [s, t] = toST(cut.frame, x, z)
    if (!(s >= a0 - m && s <= a1 + m && t >= b0 - m && t <= b1 + m)) return null
    const h = R.h[Math.round((z + sizeZ / 2) / cell) * nx + Math.round((x + sizeX / 2) / cell)]
    return h > L - 0.01 ? L : null
  }
}
