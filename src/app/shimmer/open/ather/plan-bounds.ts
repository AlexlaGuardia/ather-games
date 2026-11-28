// ── BETA M210 s1: the planning table's overhead builder is the keeper's GARDEN only (pure: plan-bounds.test.ts) ──
// The lens (build-mode.tsx) may pan only over the squares she holds, plus a small margin so the plot's edge is in view;
// placement is already refused off her ground (rooms.ts canPlacePiece / plot-walls.ts), this keeps the VIEW on it too.
import { SQ, GRID_HALF, parseSq } from './plot'

export interface PlanBox { x0: number; x1: number; z0: number; z1: number }
/** metres past the plot's outer squares the lens may still look at (the edge stays in frame, the next island does not) */
export const PLAN_MARGIN = 6

/** the box round every square she holds (world metres), widened by `margin`; null when she holds none */
export function plotBounds(owned: Iterable<string>, margin: number = PLAN_MARGIN): PlanBox | null {
  let b: PlanBox | null = null
  for (const id of owned) {
    const { i, j } = parseSq(id); if (!Number.isFinite(i) || !Number.isFinite(j)) continue
    const x0 = i * SQ - GRID_HALF, z0 = j * SQ - GRID_HALF, x1 = x0 + SQ, z1 = z0 + SQ
    b = b ? { x0: Math.min(b.x0, x0), x1: Math.max(b.x1, x1), z0: Math.min(b.z0, z0), z1: Math.max(b.z1, z1) } : { x0, x1, z0, z1 }
  }
  return b && { x0: b.x0 - margin, x1: b.x1 + margin, z0: b.z0 - margin, z1: b.z1 + margin }
}

/** a view point kept inside the box (no box = as asked) */
export function clampBox(x: number, z: number, b: PlanBox | null): { x: number; z: number } {
  if (!b) return { x, z }
  return { x: Math.max(b.x0, Math.min(b.x1, x)), z: Math.max(b.z0, Math.min(b.z1, z)) }
}

/** the lens's point: within `reach` of where she lifted off (the old rule), then inside her plot's box (M210 s1) */
export function clampLens(x: number, z: number, hx: number, hz: number, reach: number, b: PlanBox | null): { x: number; z: number } {
  const dx = x - hx, dz = z - hz, d = Math.hypot(dx, dz)
  const r = d <= reach ? { x, z } : { x: hx + (dx / d) * reach, z: hz + (dz / d) * reach }
  return clampBox(r.x, r.z, b)
}
