// ── M328 (audit C2): THE WORLD BUILDER SHOWS THE GAME'S TOWNS ON NYX ─────────────────────────────────────────────────────────
// Alex rebuilds Nyx's towns himself in the builder, so while he sculpts he sees where every building of the game STANDS: each
// building's footprint as an outline (open/towns/plan.ts footprint, on the plan the world shows: foot-solids.ts cachedPlan, so
// with ?nyxclear=1 a cleared town shows empty) and Rune Hold's Station field as its wall boxes. READ-ONLY: drawn on the M105
// overlay (builder-pois.ts) as lines, never meshes. Loaded lazily with the doors (the town planner is not cheap).
// Run the test: npx tsx src/app/shimmer/dev/editors/builder-town-outlines.test.ts
import type { Region } from '../../open/region'
import { cachedPlan, stationBoxes, type OBox } from '../../open/foot-solids'
import { footprint, townRadius } from '../../open/towns/plan'
import type { OvOutline } from './builder-pois'

const boxCorners = (b: Pick<OBox, 'cx' | 'cz' | 'ux' | 'uz' | 'vx' | 'vz' | 'hu' | 'hv'>): [number, number][] =>
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => [b.cx + b.ux * b.hu * s + b.vx * b.hv * t, b.cz + b.uz * b.hu * s + b.vz * b.hv * t])

/** every town's standing buildings (+ the Station field's walls) as closed outlines, tagged with the place id */
export function townOutlines(R: Region, plan: (R: Region, i: number) => ReturnType<typeof cachedPlan> = cachedPlan): OvOutline[] {
  const out: OvOutline[] = []
  R.meta.places.forEach((p, i) => {
    if (townRadius(p) <= 0) return
    let pl: ReturnType<typeof cachedPlan>
    try { pl = plan(R, i) } catch { return }   // a town that cannot plan draws nothing (the game skips it too)
    for (const b of pl.buildings) out.push({ kind: 'building', place: p.id, pts: footprint(b) })
    if (pl.station) for (const b of stationBoxes(pl.station)) out.push({ kind: 'station', place: p.id, pts: boxCorners(b) })
  })
  return out
}
