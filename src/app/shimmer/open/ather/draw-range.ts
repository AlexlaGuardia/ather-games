// ── BETA M293: THE DRAW RANGE for things that stand on a Wilds tile (crystal nodes, seeps, stones, placed decor) ─────────────
// The trees already stop past the fog (wilds-scene.tsx TREE_DRAW_R, Alex 11-16 lag): the day fog ends at DAY.fogFar and the
// night and the gloom only pull it closer, so anything past this ring is painted fog colour anyway. M293 holds the rest of a
// tile's standing things to the same ring, so a frame stops submitting every node and decor piece on the nine loaded 1 km tiles.
// PURE (no three, no React): which items are near, and whether a new near set differs from the last.
import { DAY } from '../shared/sky-palette'
import { LEVERS, qualityTier, type QualityTier } from '../shared/quality'

export const DRAW_R = DAY.fogFar + 30   // = wilds-scene TREE_DRAW_R (the LOW ring; blob shadows keep it at every tier)

// ── BETA M310 s2: draw distance is a quality lever ─────────────────────────────────────────────────────────────────────────────
// Every ring that was a module constant off DAY.fogFar is now a function of the tier: the fog far at x drawMul, the draw ring
// 30 m past it, the ground built 40 m past that and given back 160 m past it. Low = the old constants exactly (draw-range.test).
// The *Of(t) forms are PURE; the bare forms read the tier in force (a getter: frame loops call them, so a switch is live).
export const fogFarOf = (t: QualityTier) => DAY.fogFar * LEVERS[t].drawMul
export const drawROf = (t: QualityTier) => fogFarOf(t) + 30
export const groundBuildROf = (t: QualityTier) => drawROf(t) + 40
export const groundDropROf = (t: QualityTier) => drawROf(t) + 160
export const drawMul = () => LEVERS[qualityTier()].drawMul
export const drawR = () => drawROf(qualityTier())
export const RELAY_M = 12               // re-pick the near set once the keeper has walked this far (as the trees do)

/** the items within r of (lx, lz), in the items' own (tile-local) frame; same objects, same order */
export function nearOf<T extends { x: number; z: number }>(items: readonly T[], lx: number, lz: number, r = drawR()): T[] {
  const r2 = r * r, out: T[] = []
  for (const it of items) { const dx = it.x - lx, dz = it.z - lz; if (dx * dx + dz * dz <= r2) out.push(it) }
  return out
}
/** true when two near lists hold the same items (both come from nearOf over one list, so order matches) */
export function sameNear<T>(a: readonly T[] | null, b: readonly T[]): boolean {
  if (!a || a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false
  return true
}
