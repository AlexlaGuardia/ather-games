// ── BETA M284: WHERE THE GROUND COVER GROWS, AND WHICH OF IT A FRAME DRAWS ─────────────────────────────────────────────────────
// The cover (ground-cover.tsx, ?cover=) used to be the voxel world's crossed alpha cards (4 triangles a tuft). M284 swaps them for
// the Creative props Alex places himself (scenery-filler.ts grass-tall, flowers-white/yellow/violet: 264 and 600 triangles), so a
// piece costs ~66-75x what a card did. Two things hold that inside the budget (M283, Alex OK: garden <= 100 calls / 150k tris):
//   · a smaller ring (COVER_R) whose outer FADE_M shrink into the ground (a distance fade with no transparency), and
//   · THE VIEW: a frame draws only the pieces inside the camera's frustum (one InstancedMesh per kind keeps 4 draw calls; the
//     instances outside it are simply not copied in), re-picked whenever the camera moves or turns (ground-cover.tsx).
// Placement is the old cover's, cell for cell (same hash, same patches, same look rules), so a tuft stands where a card stood.
// ★ PURE: no React, no three.

export type Cover = 'none' | 'tufts' | 'meadow' | 'lush'
export const COVER_KINDS = ['grass-tall', 'flowers-white', 'flowers-yellow', 'flowers-violet'] as const
export type CoverKind = typeof COVER_KINDS[number]
/** triangles per piece (scenery-filler.ts; cover-lay.test.ts holds these to the real geometry) */
export const KIND_TRIS: Record<CoverKind, number> = { 'grass-tall': 264, 'flowers-white': 600, 'flowers-yellow': 600, 'flowers-violet': 600 }
export const COVER_R = 34       // was 46 with the cards
export const FADE_M = 8         // the outer ring shrinks to nothing
export const CELL = 3
export const MAX_PER_KIND = 1500
/** a tuft card was 0.7 x 0.5 m, a tall stand 0.6 x 0.9; grass-tall is 0.92 x 0.73 */
export const TUFT_S = 0.72, TALL_S = 1.15, FLOWER_S = 1

export interface Piece { kind: CoverKind; x: number; y: number; z: number; r: number; s: number }

export const hash = (a: number, b: number, s: number) => {
  let h = (a * 374761393 + b * 668265263 + s * 2246822519) ^ 0x27d4eb2f
  h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}
export const patch = (x: number, z: number, f: number, s: number) =>   // soft blobs, 0..1, for clustering stands and flowers
  0.5 + 0.25 * Math.sin(x * f + s) * Math.cos(z * f * 1.13 - s * 0.7) + 0.25 * Math.sin((x + z) * f * 0.61 + s * 1.9)
const smooth = (e0: number, e1: number, x: number) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t) }

/** every piece within R of (fx, fz): what grows, where, how big (the fade already in s) */
export function layCover(cover: Cover, fx: number, fz: number, ground: (x: number, z: number) => number, skip: (x: number, z: number) => boolean, R = COVER_R, fade = FADE_M): Piece[] {
  const out: Piece[] = []
  if (cover === 'none') return out
  const cx = Math.floor(fx / CELL), cz = Math.floor(fz / CELL), C = Math.ceil(R / CELL)
  const per = cover === 'lush' ? 3 : 2
  for (let b = -C; b <= C; b++) for (let a = -C; a <= C; a++) {
    if (a * a + b * b > C * C) continue
    const ia = cx + a, ib = cz + b
    for (let n = 0; n < per; n++) {
      const x = (ia + hash(ia, ib, n * 3 + 1)) * CELL, z = (ib + hash(ia, ib, n * 3 + 2)) * CELL
      const d = Math.hypot(x - fx, z - fz); if (d > R) continue
      if (skip(x, z)) continue
      const y = ground(x, z); if (!Number.isFinite(y)) continue
      const sl = Math.abs(ground(x + 0.8, z) - y) + Math.abs(ground(x, z + 0.8) - y)
      if (!Number.isFinite(sl) || sl > 0.9) continue
      const roll = hash(ia, ib, n * 7 + 5), stand = patch(x, z, 0.09, 1.7), bloom = patch(x, z, 0.13, 4.2)
      let look: 'tuft' | 'tall' | 'flower' | null = null
      if (cover === 'tufts') look = roll < 0.62 ? 'tuft' : null
      else if (cover === 'meadow') look = bloom > 0.78 && roll < 0.5 ? 'flower' : stand > 0.68 && roll < 0.55 ? 'tall' : roll < 0.45 ? 'tuft' : null
      else look = bloom > 0.7 && roll < 0.55 ? 'flower' : stand > 0.55 && roll < 0.85 ? 'tall' : roll < 0.6 ? 'tuft' : null
      if (!look) continue
      const r = hash(ia, ib, n * 11 + 9) * Math.PI * 2, s0 = 0.8 + hash(ia, ib, n * 13 + 3) * 0.5, f = 1 - smooth(R - fade, R, d)
      if (f < 0.05) continue
      const hue = patch(x, z, 0.05, 9.1)   // hues come in drifts, as the old heads' tints did
      const kind: CoverKind = look !== 'flower' ? 'grass-tall' : hue < 0.42 ? 'flowers-white' : hue < 0.58 ? 'flowers-yellow' : 'flowers-violet'
      const s = s0 * f * (look === 'tuft' ? TUFT_S : look === 'tall' ? TALL_S : FLOWER_S)
      out.push({ kind, x, y, z, r, s })
    }
  }
  return out
}

/** projected triangles of a set of pieces */
export const trisOf = (ps: readonly Piece[]) => ps.reduce((t, p) => t + KIND_TRIS[p.kind], 0)
