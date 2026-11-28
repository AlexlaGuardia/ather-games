// ── BETA M260 s2: THE SCENERY ALEX PLACES ON THE DASH FLOOR, IN THE RACE AND IN PLAY (pure: no React, no three; dash-scenery.test.ts) ──
// The dash map's layer carries `props` like every builder map (Place mode / scatter / stamps, the Wilds' palette: no nodes, rooms or
// floaters). Here they become what the race draws (scenery-view SceneryView, the Glade's own instanced draw) and what blocks:
//  - WHERE A PIECE STANDS: on the course (inside the track's width, between start and finish) it stands on the track at that point;
//    off it, on the floor (the race's sand, the editor's draft ground). The track is raised above the sand in the race, so one rule
//    covers both views: `onTrack(d, x, z)` and `off(x, z)` are the view's own heights.
//  - SOLID: the same pieces and boxes the Glade's walker meets (scenery isSolid / sceneryBoxes). A racer runs in her lane, and where a
//    solid box stands in it she swerves to the nearest clear offset (back inside the width first, then up to DODGE.reach past its
//    edge) and eases back; the swerve ramps in and out at DODGE.slope so she goes round, never teleports. Never through it.
import { sceneryBoxes, sceneryPlaced, placeableOn, type PlacedProp } from './scenery'
import { cleanProps, type Prop } from '../../world/builder-props'
import { ARENA, project, pointAt, type Pt } from './dash-course'
import type { Box } from '../terrain-world'

export const DASH_SCENERY = { reach: 3, r: 0.35, step: 0.5, slope: 0.7, fine: 0.1 } as const
export const DODGE = DASH_SCENERY

/** a dash layer / the public route's pieces: the builder's own clean, only what the dash map takes (the Wilds' palette), on the floor */
export function cleanDashProps(j: unknown): Prop[] {
  return cleanProps(j).filter(p => placeableOn('wilds', p.k) && Math.abs(p.x) <= ARENA / 2 && Math.abs(p.z) <= ARENA / 2)
}

export interface Lane { line: Pt[]; cum: number[]; s0: number; len: number; width: number }
/** what a piece stands on: the track (race metres d) inside its width and span, else the floor */
export function pieceGround(L: Lane, onTrack: (d: number, x: number, z: number) => number, off: (x: number, z: number) => number) {
  const half = L.width / 2 + 0.3
  return (x: number, z: number) => {
    if (L.line.length >= 2) { const q = project(L.line, L.cum, x, z); if (q.d <= half && q.s >= L.s0 && q.s <= L.s0 + L.len) return onTrack(q.s - L.s0, x, z) }
    return off(x, z)
  }
}
/** the pieces standing, and the boxes that block */
export function dashScenery(props: readonly Prop[], ground: (x: number, z: number) => number): { items: PlacedProp[]; boxes: Box[] } {
  const items = sceneryPlaced(props, ground)
  return { items, boxes: sceneryBoxes(items) }
}

const where = (L: Lane, d: number, o: number) => { const p = pointAt(L.line, L.cum, L.s0 + d); return { x: p.x + Math.cos(p.heading) * o, z: p.z - Math.sin(p.heading) * o } }
/** is a racer (radius DODGE.r) at (x, z) inside a box */
export const blockedAt = (boxes: readonly Box[], x: number, z: number, r: number = DODGE.r) => boxes.some(b => x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r)

/** one racer's lane round the solid pieces: her offset across the course every DODGE.step m of the race (lane offset `o` where it is
 *  clear). `offAt` reads it at any d. Without boxes near the course it is simply `o` everywhere. */
export function dodgeLane(L: Lane, boxes: readonly Box[], o: number): Float32Array {
  const n = Math.max(1, Math.ceil(L.len / DODGE.step)) + 1, out = new Float32Array(n).fill(o)
  if (!boxes.length || L.line.length < 2) return out
  const lim = L.width / 2 + DODGE.reach, inW = L.width / 2 - DODGE.r
  // raw: how far she must swerve at each sample, to each side (inside the width first, then past its edge; Infinity = no room)
  const need = (d: number, side: number) => {
    const free = (v: number) => { const p = where(L, d, v); return !blockedAt(boxes, p.x, p.z) }
    if (free(o)) return 0
    for (const cap of [inW, lim]) for (let j = 1; j * DODGE.fine <= 2 * lim; j++) { const v = o + side * j * DODGE.fine; if (Math.abs(v) > cap) break; if (free(v)) return j * DODGE.fine }
    return Infinity
  }
  const dev = new Float32Array(n), R = new Float32Array(n), Lf = new Float32Array(n)
  for (let k = 0; k < n; k++) { const d = Math.min(L.len, k * DODGE.step); R[k] = need(d, 1); Lf[k] = need(d, -1) }
  // one side per obstacle: a run of blocked samples swerves all one way (the side with the smaller biggest swerve), never zig-zags
  for (let k = 0; k < n;) {
    if (R[k] === 0 && Lf[k] === 0) { k++; continue }
    const blk = (q: number) => !(R[q] === 0 && Lf[q] === 0), G = Math.ceil(3 / DODGE.step)   // blocked samples under 3 m apart are one obstacle
    let e = k; for (;;) { while (e < n && blk(e)) e++; let g = e; while (g < n && g < e + G && !blk(g)) g++; if (g < n && g < e + G) e = g; else break }
    let mr = 0, ml = 0; for (let q = k; q < e; q++) { mr = Math.max(mr, R[q]); ml = Math.max(ml, Lf[q]) }
    const side = mr <= ml ? 1 : -1
    for (let q = k; q < e; q++) { const v = side > 0 ? R[q] : Lf[q]; dev[q] = Number.isFinite(v) ? side * v : 0 }
    for (let q = k + 1; q < e - 1; q++) if (dev[q] === 0) dev[q] = side * DODGE.fine   // the gap inside one obstacle holds her side (the ramp fills it)
    k = e
  }
  // ramp in and out: a swerve is held DODGE.slope m sideways per m along from both sides (the bigger swerve wins where two meet)
  const raw = dev.slice(), dm = DODGE.slope * DODGE.step
  const pass = (k: number, from: number) => { const a = dev[from], b = dev[k], carry = Math.sign(a) * Math.max(0, Math.abs(a) - dm); if (Math.abs(carry) > Math.abs(b)) dev[k] = carry }
  for (let k = 1; k < n; k++) pass(k, k - 1)
  for (let k = n - 2; k >= 0; k--) pass(k, k + 1)
  for (let k = 0; k < n; k++) { out[k] = o + dev[k]; const p = where(L, Math.min(L.len, k * DODGE.step), out[k]); if (blockedAt(boxes, p.x, p.z)) out[k] = o + raw[k] }   // a ramp that clips a box: the clear offset there
  return out
}
/** her offset d metres in (linear between samples) */
export function offAt(lane: Float32Array, d: number): number {
  const f = Math.max(0, d) / DODGE.step, i = Math.min(lane.length - 1, Math.floor(f)), j = Math.min(lane.length - 1, i + 1), u = f - i
  return lane[i] + (lane[j] - lane[i]) * Math.min(1, Math.max(0, u))
}
