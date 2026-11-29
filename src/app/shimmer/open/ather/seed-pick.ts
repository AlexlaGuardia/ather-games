// M282 s3: GREG'S SEED BAG, the draw (SIGNED script athernyx CANON/game/shimmer-quest-glade-tutorial-m282.md › greg.seeds; Magii
// RULED b5e6ad4: pick 1 of 6 Mana Seeds Greg found, the seed IS its species, on screen always 'Mana Seed').
// Six DISTINCT seeds drawn at random from the current Mana Seed pool (seed-items.ts SPECIES: one seed per base form), laid out at
// random on the planning table's top (seed-pick-view.tsx draws them). ★ PURE: the caller passes the random source.
import { SPECIES, seedOf, type SeedId } from './seed-items'
import type { Species } from '../../spirits/spirit'

/** How many seeds Greg lays out (Alex 11-29: "a random 6"). */
export const PICK_N = 6
/** The table top the seeds lie on, metres from its centre (the planning table's slab is 2.2 x 1.3; a rim kept clear). */
export const TOP_HALF_X = 0.85, TOP_HALF_Z = 0.42
/** No two seeds closer than this (centre to centre), so each can be tapped on a phone. */
export const MIN_GAP = 0.34

export interface SeedSpot { species: Species; seed: SeedId; x: number; z: number; yaw: number }

/** `n` distinct species out of `pool`, in a random order (a partial Fisher-Yates). */
export function drawSpecies(rand: () => number, pool: readonly Species[] = SPECIES, n = PICK_N): Species[] {
  const a = [...pool], k = Math.min(n, a.length)
  for (let i = 0; i < k; i++) { const j = i + Math.floor(rand() * (a.length - i)); [a[i], a[j]] = [a[j], a[i]] }
  return a.slice(0, k)
}

/** Random spots on the top, at least MIN_GAP apart (rejection sampling; a stubborn draw falls back to a loose grid cell). */
export function layOut(rand: () => number, n: number): { x: number; z: number; yaw: number }[] {
  const out: { x: number; z: number; yaw: number }[] = []
  for (let i = 0; i < n; i++) {
    let p: { x: number; z: number } | null = null
    for (let t = 0; t < 200 && !p; t++) {
      const x = (rand() * 2 - 1) * TOP_HALF_X, z = (rand() * 2 - 1) * TOP_HALF_Z
      if (out.every(o => Math.hypot(o.x - x, o.z - z) >= MIN_GAP)) p = { x, z }
    }
    if (!p) { const c = i % 3, r = Math.floor(i / 3) % 2; p = { x: (c - 1) * TOP_HALF_X * 0.8, z: (r - 0.5) * TOP_HALF_Z * 1.2 } }
    out.push({ ...p, yaw: rand() * Math.PI * 2 })
  }
  return out
}

/** The bag, opened: six distinct Mana Seeds from the pool, each with its spot on the table. */
export function drawSeedBag(rand: () => number = Math.random, pool: readonly Species[] = SPECIES): SeedSpot[] {
  const sp = drawSpecies(rand, pool), at = layOut(rand, sp.length)
  return sp.map((species, i) => ({ species, seed: seedOf(species), ...at[i] }))
}
