// ── BETA M437 (Alex 12-05 "I don't want to keep sculpting until we get the settlements marked out"): THE BUILDER'S SETTLEMENT
// FOOTPRINTS on the v2 Wilds. While he sculpts, every settlement of the network (Brightstead + each season settlement s1-N) shows
// as a ring on the ground at its footprint, its name above it, and its GATE (M399, settlement-gates.ts) marked. READ-ONLY: drawn
// as overlay lines + pins (builder-pois.ts shapes, the same three views draw them), never placed or saved; builder only.
// Footprint: a season settlement = SETTLEMENT_R (network.ts, the radius the game treats as "in the settlement"); Brightstead = its
// gate radius (BRIGHTSTEAD_GATE_R: the gate stands on its edge). Names are the data's own (no words invented; 'gate' = a label).
// Run the test: npx tsx src/app/shimmer/dev/editors/builder-settle-marks.test.ts
import { SETTLEMENT_R, type Network } from '../../open/ather/network'
import { BRIGHTSTEAD_AT, BRIGHTSTEAD_GATE_R, brightsteadGate, hasGate, settlementGate } from '../../open/ather/settlement-gates'
import { BAND_PLACES } from '../../open/ather/bands'
import type { Overlay, Poi, OvRoad } from './builder-pois'

export interface SettleMark { id: string; name: string; x: number; z: number; r: number; gate: { x: number; z: number } | null }
/** the line kind of a footprint ring (builder-pois LINE_COLOR) and the gate's label */
export const RING_KIND = 'settle-ring', GATE_LABEL = 'gate'
/** points on a ring (closed: the last repeats the first) */
export const RING_SEGS = 72
export function ringPts(x: number, z: number, r: number, n = RING_SEGS): [number, number][] {
  const out: [number, number][] = []
  for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI * 2; out.push([x + Math.cos(a) * r, z + Math.sin(a) * r]) }
  return out
}

/** Every settlement of `net` (its settlements = the builder's draft list when given), Brightstead first when the network reaches it. */
export function settleMarks(net: Network | null): SettleMark[] {
  if (!net) return []
  const out: SettleMark[] = []
  const bg = brightsteadGate(net)
  if (net.paths.some(p => p.a === 'brightstead' || p.b === 'brightstead')) {
    const name = BAND_PLACES.find(p => p.id === 'brightstead')?.name ?? 'brightstead'
    out.push({ id: 'brightstead', name, x: BRIGHTSTEAD_AT.x, z: BRIGHTSTEAD_AT.z, r: BRIGHTSTEAD_GATE_R, gate: bg && { x: bg.x, z: bg.z } })
  }
  for (const s of net.settlements) {
    const g = hasGate(s) ? settlementGate(net, s, null) : null
    out.push({ id: s.id, name: s.name, x: s.x, z: s.z, r: SETTLEMENT_R, gate: g && { x: g.x, z: g.z } })
  }
  return out
}

/** the marks as overlay shapes: the ring (three close lines, so it reads bold from Fly height), a named pin, a gate pin + a small ring */
export function settleMarksOverlay(marks: readonly SettleMark[]): Overlay {
  const pois: Poi[] = [], roads: OvRoad[] = []
  for (const m of marks) {
    for (const d of [0, 0.8, 1.6]) roads.push({ kind: RING_KIND, id: m.id, pts: ringPts(m.x, m.z, m.r - d) })
    pois.push({ kind: 'settlement', name: m.name, x: m.x, z: m.z })
    if (m.gate) { pois.push({ kind: 'gate', name: GATE_LABEL, x: m.gate.x, z: m.gate.z }); roads.push({ kind: RING_KIND, id: `${m.id}:gate`, pts: ringPts(m.gate.x, m.gate.z, 4, 24) }) }
  }
  return { pois, roads }
}

/** what the views draw: the M105 overlay (O) and/or the marks. With both on, the overlay's own settlement pins give way to the
 *  marks' (one label each). Neither = null (nothing drawn). */
export function withMarks(ov: Overlay | null, marks: Overlay | null): Overlay | null {
  if (!marks) return ov
  if (!ov) return marks
  return { ...ov, pois: [...ov.pois.filter(p => p.kind !== 'settlement'), ...marks.pois], roads: [...ov.roads, ...marks.roads] }
}
