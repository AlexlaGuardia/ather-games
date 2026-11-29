// ── BETA M286 s1: BLOB SHADOWS ─────────────────────────────────────────────────────────────────────────────────────────────
// No canvas in /shimmer/open renders shadow maps (serb 11-29), so a body floats over the ground. A soft dark disc under each
// body (the keeper in third person, spirits, Mana'mals, Moglins, the folk) sets it down. ONE InstancedMesh draws them all
// (blob-shadows-view.tsx), so the whole pass costs one draw call.
// PURE (no three, no React): how big and how dark one disc is, from the body's footprint, its height above the ground under it
// and its distance from the camera; and the ground's tilt under it, so a disc on a slope lies on the slope.
import { DRAW_R } from '../ather/draw-range'

export const BLOB = {
  max: 96,             // instances in the one mesh; past this the farthest bodies go without
  dark: 0.42,          // the disc's centre alpha on the ground, standing
  lift: 0.035,         // metres over the sampled ground (the material's polygon offset does the rest)
  fadeH: 2.4,          // gone at this height over the ground (a jump peaks ~1.2 m: half dark there)
  shrink: 0.35,        // and this much smaller at fadeH
  below: -0.6,         // a body this far UNDER the sampled ground (a cave, a sunk floor) casts none
  near: DRAW_R * 0.7,  // full dark inside this distance from the camera
  far: DRAW_R,         // gone at the draw range (the fog paints past it anyway)
  tiltE: 0.3,          // the slope probe's half step, metres
} as const

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)

/** 0..1: the disc's darkness multiplier for a body h metres over the ground, dist metres from the camera */
export function blobFade(h: number, dist: number): number {
  if (!Number.isFinite(h) || !Number.isFinite(dist) || h < BLOB.below) return 0
  const up = 1 - clamp01(h / BLOB.fadeH)
  const far = 1 - clamp01((dist - BLOB.near) / (BLOB.far - BLOB.near))
  return up * up * far
}

/** the disc's radius (metres) for a body of footprint radius r, h metres up: a high body casts a smaller, fainter disc */
export function blobRadius(r: number, h: number): number {
  return Math.max(0, r) * (1 - BLOB.shrink * clamp01(Math.max(0, h) / BLOB.fadeH))
}

/** the ground's unit normal at (x, z) from four height samples; straight up when the ground cannot be read round it */
export function groundNormal(ground: (x: number, z: number) => number, x: number, z: number, e: number = BLOB.tiltE): { x: number; y: number; z: number } {
  const hx0 = ground(x - e, z), hx1 = ground(x + e, z), hz0 = ground(x, z - e), hz1 = ground(x, z + e)
  if (![hx0, hx1, hz0, hz1].every(Number.isFinite)) return { x: 0, y: 1, z: 0 }
  const nx = -(hx1 - hx0) / (2 * e), nz = -(hz1 - hz0) / (2 * e), l = Math.hypot(nx, 1, nz)
  // a cliff edge reads as a wall: lay the disc flat rather than stand it on end
  if (1 / l < 0.5) return { x: 0, y: 1, z: 0 }
  return { x: nx / l, y: 1 / l, z: nz / l }
}

export type BlobBody = { x: number; y: number; z: number; r: number; dist: number }
export type BlobDisc = { x: number; y: number; z: number; r: number; a: number }

/** the discs to draw this frame: one per body that casts one, nearest first, at most BLOB.max. `ground` NaN = unknown ground
 *  under it (a tile not loaded yet): no disc rather than one at a guessed height. */
export function blobDiscs(bodies: readonly BlobBody[], ground: (x: number, z: number) => number): BlobDisc[] {
  const out: (BlobDisc & { d: number })[] = []
  for (const b of bodies) {
    const gy = ground(b.x, b.z)
    if (!Number.isFinite(gy)) continue
    const h = b.y - gy, a = BLOB.dark * blobFade(h, b.dist)
    if (a < 0.01) continue
    const r = blobRadius(b.r, h)
    if (r <= 0) continue
    out.push({ x: b.x, y: gy + BLOB.lift, z: b.z, r, a, d: b.dist })
  }
  out.sort((p, q) => p.d - q.d)
  return out.slice(0, BLOB.max).map(({ d: _d, ...k }) => k)
}
