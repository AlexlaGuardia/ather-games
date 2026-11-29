// BETA M301 s1: the sculpt bench's brush math (pure: plain arrays, no three.js, so the unit test runs it as-is).
//
// Alex 11-29: PUSH / PULL move the surface IN / OUT ALONG THE SURFACE YOU CLICK (the normal under the cursor, not world-up), plus
// SMOOTH and FLATTEN (level to the clicked surface). One dab = one call; the bench dabs along the stroke. X-MIRROR (on by
// default) dabs the mirror point (-x) with the mirrored normal in the SAME pass: each vertex takes whichever of the two dabs
// weighs it more, so the two halves never double up at the midline and the result stays exactly symmetric on the pill's
// mirror-paired vertices (sculpt.ts mirror).
import type { Pill } from './sculpt'

export type BrushKind = 'pull' | 'push' | 'smooth' | 'flatten' | 'hug'
export const BRUSHES: readonly { id: BrushKind; label: string; key: string }[] = [
  { id: 'pull', label: 'Pull', key: '1' },
  { id: 'push', label: 'Push', key: '2' },
  { id: 'smooth', label: 'Smooth', key: '3' },
  { id: 'flatten', label: 'Flatten', key: '4' },
  // M301 s4: shrink-wrap a blob onto the torso (scarf / belt only): each vertex slides along its own horizontal ray toward the
  // torso's surface + HUG_GAP, so a big blob carves down to a fitted band in a few strokes
  { id: 'hug', label: 'Hug torso', key: '5' },
]
/** the clearance "Hug torso" leaves off the torso surface (m) */
export const HUG_GAP = 0.015
export type V3 = [number, number, number]
export type Dab = {
  kind: BrushKind
  /** the hit point on the surface (piece space) */
  p: V3
  /** the surface normal there (unit, piece space): pull / push move along it */
  n: V3
  /** brush radius (m) */
  r: number
  /** strength: pull / push = metres per dab at the centre; smooth / flatten = the fraction of the way per dab (0..1) */
  s: number
  mirror: boolean
  /** flatten's plane (the surface at the stroke's first dab); defaults to p / n */
  plane?: { p: V3; n: V3 }
  /** hug's target surface: the torso radius on the ray from (0, y, 0) at angle a = atan2(x, z) (null = no torso there) */
  surface?: (a: number, y: number) => number | null
}

export const RADIUS_MIN = 0.03, RADIUS_MAX = 0.6
export const STRENGTH_MIN = 0.05, STRENGTH_MAX = 1
/** the slider's 0..1 strength -> metres per pull / push dab at the brush centre */
export const PULL_PER_DAB = 0.012

/** smooth falloff: 1 at the centre, 0 at the rim, flat at both ends (t = distance / radius) */
export function falloff(t: number): number {
  if (t >= 1) return 0
  if (t <= 0) return 1
  return 1 - t * t * (3 - 2 * t)
}

const dist2 = (pos: ArrayLike<number>, i: number, p: V3) => {
  const dx = pos[i * 3] - p[0], dy = pos[i * 3 + 1] - p[1], dz = pos[i * 3 + 2] - p[2]
  return dx * dx + dy * dy + dz * dz
}
const mir = (v: V3): V3 => [-v[0], v[1], v[2]]

/** the vertices a dab touches with their weight and which side's dab won (0 = the hit, 1 = its mirror) */
export function dabWeights(pos: ArrayLike<number>, count: number, d: Pick<Dab, 'p' | 'r' | 'mirror'>): { i: number; w: number; side: 0 | 1 }[] {
  const out: { i: number; w: number; side: 0 | 1 }[] = []
  const r2 = d.r * d.r, mp = mir(d.p)
  // the mirror dab only counts when it is a different place (a hit on the midline mirrors onto itself)
  const twin = d.mirror && Math.abs(d.p[0]) > 1e-6
  for (let i = 0; i < count; i++) {
    const a = dist2(pos, i, d.p)
    const b = twin ? dist2(pos, i, mp) : Infinity
    if (a >= r2 && b >= r2) continue
    const side: 0 | 1 = b < a ? 1 : 0
    const w = falloff(Math.sqrt(side ? b : a) / d.r)
    if (w > 0) out.push({ i, w, side })
  }
  return out
}

/** apply one dab IN PLACE to `pos` (xyz per vertex). Returns how many vertices moved. */
export function applyDab(pos: Float32Array, pill: Pick<Pill, 'count' | 'nbrStart' | 'nbr'>, d: Dab): number {
  const hits = dabWeights(pos, pill.count, d)
  if (!hits.length) return 0
  const plane = d.plane ?? { p: d.p, n: d.n }
  const sides = [{ n: d.n, pp: plane.p, pn: plane.n }, { n: mir(d.n), pp: mir(plane.p), pn: mir(plane.n) }]
  const k = Math.max(0, Math.min(1, d.s))
  if (d.kind === 'pull' || d.kind === 'push') {
    const amt = (d.kind === 'pull' ? 1 : -1) * k * PULL_PER_DAB * (d.r / 0.15)   // a bigger brush moves more: the dab keeps its shape
    for (const { i, w, side } of hits) {
      const n = sides[side].n
      pos[i * 3] += n[0] * amt * w; pos[i * 3 + 1] += n[1] * amt * w; pos[i * 3 + 2] += n[2] * amt * w
    }
  } else if (d.kind === 'smooth') {
    // Laplacian toward the ring average, read from a snapshot so the result does not depend on vertex order
    const src = new Float32Array(pos)
    for (const { i, w } of hits) {
      const a = pill.nbrStart[i], b = pill.nbrStart[i + 1]
      if (b <= a) continue
      let x = 0, y = 0, z = 0
      for (let j = a; j < b; j++) { const q = pill.nbr[j]; x += src[q * 3]; y += src[q * 3 + 1]; z += src[q * 3 + 2] }
      const m = 1 / (b - a), f = k * w
      pos[i * 3] += (x * m - src[i * 3]) * f; pos[i * 3 + 1] += (y * m - src[i * 3 + 1]) * f; pos[i * 3 + 2] += (z * m - src[i * 3 + 2]) * f
    }
  } else if (d.kind === 'hug') {
    if (!d.surface) return 0
    let moved = 0
    for (const { i, w } of hits) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], rr = Math.hypot(x, z)
      if (rr < 1e-6) continue
      const R = d.surface(Math.atan2(x, z), y)
      if (R === null || R <= 0) continue
      const nr = rr + (R + HUG_GAP - rr) * k * w, f = nr / rr
      pos[i * 3] = x * f; pos[i * 3 + 2] = z * f; moved++
    }
    return moved
  } else {
    // flatten: slide each vertex along the plane normal toward the plane (both sides: bumps come down, dents come up)
    for (const { i, w, side } of hits) {
      const { pp, pn } = sides[side]
      const h = (pos[i * 3] - pp[0]) * pn[0] + (pos[i * 3 + 1] - pp[1]) * pn[1] + (pos[i * 3 + 2] - pp[2]) * pn[2]
      const f = k * w * h
      pos[i * 3] -= pn[0] * f; pos[i * 3 + 1] -= pn[1] * f; pos[i * 3 + 2] -= pn[2] * f
    }
  }
  return hits.length
}

/** the falloff-weighted average normal of the vertices under a brush (the "area normal": steadier than one triangle's) */
export function areaNormal(pos: ArrayLike<number>, normals: ArrayLike<number>, count: number, p: V3, r: number, fallback: V3): V3 {
  let x = 0, y = 0, z = 0
  const r2 = r * r
  for (let i = 0; i < count; i++) {
    const a = dist2(pos, i, p)
    if (a >= r2) continue
    const w = falloff(Math.sqrt(a) / r)
    x += normals[i * 3] * w; y += normals[i * 3 + 1] * w; z += normals[i * 3 + 2] * w
  }
  const l = Math.hypot(x, y, z)
  return l > 1e-9 ? [x / l, y / l, z / l] : fallback
}

/** smooth vertex normals of an indexed mesh (area-weighted face normals), the same thing three's computeVertexNormals makes */
export function vertexNormals(pos: ArrayLike<number>, index: ArrayLike<number>, count: number): Float32Array {
  const n = new Float32Array(count * 3)
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t] * 3, b = index[t + 1] * 3, c = index[t + 2] * 3
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2]
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2]
    const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx
    for (const q of [a, b, c]) { n[q] += fx; n[q + 1] += fy; n[q + 2] += fz }
  }
  for (let i = 0; i < count; i++) {
    const l = Math.hypot(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]) || 1
    n[i * 3] /= l; n[i * 3 + 1] /= l; n[i * 3 + 2] /= l
  }
  return n
}

/** roughness = mean distance of each vertex from its ring average (the number smooth brings down) */
export function roughness(pos: ArrayLike<number>, pill: Pick<Pill, 'count' | 'nbrStart' | 'nbr'>, only?: readonly number[]): number {
  const ids = only ?? Array.from({ length: pill.count }, (_, i) => i)
  let sum = 0
  for (const i of ids) {
    const a = pill.nbrStart[i], b = pill.nbrStart[i + 1]
    let x = 0, y = 0, z = 0
    for (let j = a; j < b; j++) { const q = pill.nbr[j]; x += pos[q * 3]; y += pos[q * 3 + 1]; z += pos[q * 3 + 2] }
    const m = 1 / Math.max(1, b - a)
    sum += Math.hypot(x * m - pos[i * 3], y * m - pos[i * 3 + 1], z * m - pos[i * 3 + 2])
  }
  return ids.length ? sum / ids.length : 0
}

/** undo history: whole-position snapshots, newest last, capped (6626 verts x 12 B = 80 KB a step) */
export class SculptHistory {
  private past: Float32Array[] = []
  private future: Float32Array[] = []
  constructor(readonly cap = 30) {}
  /** call BEFORE a stroke changes `pos` */
  push(pos: Float32Array) { this.past.push(new Float32Array(pos)); if (this.past.length > this.cap) this.past.shift(); this.future = [] }
  get canUndo() { return this.past.length > 0 }
  get canRedo() { return this.future.length > 0 }
  get depth() { return this.past.length }
  /** returns the restored positions (copy them in), or null */
  undo(cur: Float32Array): Float32Array | null { const p = this.past.pop(); if (!p) return null; this.future.push(new Float32Array(cur)); return p }
  redo(cur: Float32Array): Float32Array | null { const p = this.future.pop(); if (!p) return null; this.past.push(new Float32Array(cur)); return p }
  clear() { this.past = []; this.future = [] }
}
