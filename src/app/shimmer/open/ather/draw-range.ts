// ── BETA M293: THE DRAW RANGE for things that stand on a Wilds tile (crystal nodes, seeps, stones, placed decor) ─────────────
// The trees already stop past the fog (wilds-scene.tsx TREE_DRAW_R, Alex 11-16 lag): the day fog ends at DAY.fogFar and the
// night and the gloom only pull it closer, so anything past this ring is painted fog colour anyway. M293 holds the rest of a
// tile's standing things to the same ring, so a frame stops submitting every node and decor piece on the nine loaded 1 km tiles.
// PURE (no three, no React): which items are near, and whether a new near set differs from the last.
import { DAY } from '../shared/sky-palette'

export const DRAW_R = DAY.fogFar + 30   // = wilds-scene TREE_DRAW_R
export const RELAY_M = 12               // re-pick the near set once the keeper has walked this far (as the trees do)

/** the items within r of (lx, lz), in the items' own (tile-local) frame; same objects, same order */
export function nearOf<T extends { x: number; z: number }>(items: readonly T[], lx: number, lz: number, r = DRAW_R): T[] {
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
