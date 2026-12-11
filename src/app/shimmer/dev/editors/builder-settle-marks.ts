// ── BETA M437 (Alex 12-05 "I don't want to keep sculpting until we get the settlements marked out"): THE BUILDER'S SETTLEMENT
// FOOTPRINTS on the v2 Wilds. While he sculpts, every settlement of the network (Brightstead + each season settlement s1-N) shows
// as a ring on the ground at its footprint, its name above it, and its GATE (M399, settlement-gates.ts) marked. READ-ONLY: drawn
// as overlay lines + pins (builder-pois.ts shapes, the same three views draw them), never placed or saved; builder only.
// Footprint: a season settlement = SETTLEMENT_R (network.ts, the radius the game treats as "in the settlement"); Brightstead = its
// painted city's ring (M438 s1: BRIGHTSTEAD_RING, round every painted lot; its gate stands on its edge, its name at the plaza). Names are the data's own (no words invented; 'gate' = a label).
// Run the test: npx tsx src/app/shimmer/dev/editors/builder-settle-marks.test.ts
import { SETTLEMENT_R, type Network } from '../../open/ather/network'
import { BRIGHTSTEAD_RING, brightsteadGate, hasGate, settlementGate } from '../../open/ather/settlement-gates'
import { BAND_PLACES } from '../../open/ather/bands'
import type { Overlay, Poi, OvRoad } from './builder-pois'

export interface SettleMark { id: string; name: string; x: number; z: number; r: number; gate: { x: number; z: number } | null
  /** M438 fix (Alex 12-06 "i dont think we need the big circle"): the footprint is ALEX'S PAINT, so no ring is drawn over it (its
   *  r still answers the HERE readout + overlaps; its name pin + gate pin still draw) */
  painted?: true }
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
    out.push({ id: 'brightstead', name, x: BRIGHTSTEAD_RING.x, z: BRIGHTSTEAD_RING.z, r: BRIGHTSTEAD_RING.r, gate: bg && { x: bg.x, z: bg.z }, painted: true })
  }
  for (const s of net.settlements) {
    const g = hasGate(s) ? settlementGate(net, s, null) : null
    out.push({ id: s.id, name: s.name, x: s.x, z: s.z, r: SETTLEMENT_R, gate: g && { x: g.x, z: g.z } })
  }
  return out
}

/** the marks as overlay shapes: the ring (three close lines, so it reads bold from Fly height; none for a painted city), a named pin,
 *  a gate pin + a small ring (M446 s42: the gate pin is an unlabelled speck on the whole-map overview, labelled in the tile view + Fly) */
export function settleMarksOverlay(marks: readonly SettleMark[]): Overlay {
  const pois: Poi[] = [], roads: OvRoad[] = []
  for (const m of marks) {
    if (!m.painted) for (const d of [0, 0.8, 1.6]) roads.push({ kind: RING_KIND, id: m.id, pts: ringPts(m.x, m.z, m.r - d) })
    pois.push({ kind: 'settlement', name: m.name, x: m.x, z: m.z })
    if (m.gate) { pois.push({ kind: 'gate', name: GATE_LABEL, x: m.gate.x, z: m.gate.z, minor: true }); roads.push({ kind: RING_KIND, id: `${m.id}:gate`, pts: ringPts(m.gate.x, m.gate.z, 4, 24) }) }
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

// ── M437 s2 (Alex 12-05, painting city layouts in creative mode: "I can't see zones from here so I'm unsure if Plantainbank is a
// zone in Brightstead"): a HERE readout under the brush. Which footprints the pointer stands in (innermost = smallest ring first),
// else the nearest settlement and how far its ring is. Labels are plain UI ('in', 'outside', 'nearest'); names are the data's own.
export interface Here { inside: SettleMark[]; nearest: SettleMark | null; gap: number }
export function hereAt(marks: readonly SettleMark[], x: number, z: number): Here {
  const d = (m: SettleMark) => Math.hypot(x - m.x, z - m.z)
  const inside = marks.filter(m => d(m) <= m.r).sort((a, b) => a.r - b.r || d(a) - d(b))
  let nearest: SettleMark | null = null, gap = Infinity
  for (const m of marks) { const g = d(m) - m.r; if (g < gap) { gap = g; nearest = m } }
  return { inside, nearest, gap: nearest ? Math.max(0, gap) : 0 }
}
/** the readout line: 'in Plantainbank · in Brightstead' / 'outside · nearest Plantainbank 40 m' / '' (no marks) */
export function hereLabel(h: Here): string {
  if (h.inside.length) return h.inside.map(m => `in ${m.name}`).join(' · ')
  return h.nearest ? `outside · nearest ${h.nearest.name} ${Math.round(h.gap)} m` : ''
}
/** does footprint `a` overlap footprint `b` (rings cross or one holds the other) */
export const overlaps = (a: SettleMark, b: SettleMark) => Math.hypot(a.x - b.x, a.z - b.z) < a.r + b.r
