// BETA M399 FIX (Alex 12-06 looks: "in the tutorial if they choose brightstead theres no way back"). A keeper the spine sent to
// Brightstead (act 5) had no way back to Greg: Greg's waymark pin left the fold map when his portal became Brightstead's gate (M399
// s2), the Wilds gates were a picture only (no E), and act 6's marker ('greg') had no spot outside the Glade. Now:
//   · every OPEN gate in the Wilds is an E point (the travel map, as a waymark is);
//   · Brightstead's gate is the other end of Greg's portal: while the spine leads back to Greg, E there goes STRAIGHT to the Glade
//     (as the Glade's gate goes straight out in the tutorial, M251 s2);
//   · while the spine leads back to Greg and the keeper is in the Wilds, the marker stands on Brightstead's gate.
// Where Brightstead's gate stands is settlement-gates.ts (one place): moving it moves all of this. No words in here.
import { BRIGHTSTEAD_GATE_ID } from './settlement-gates'

/** spine targets that mean "go back to Greg in the Glade" (act 4 before the split, act 6 before the fold) */
export const WAY_BACK_TARGETS: readonly string[] = ['greg']

/** how near (m, box) a gate must be before it is offered as an E point (the pick itself is aim-based) */
export const GATE_NEAR = 14
/** the gate's pick capsule: between the posts (HALF_W 4.2 in settlement-gate-view.tsx) and up to the lintel */
export const GATE_PICK_R = 3.2, GATE_PICK_H = 6.2

export type GateUse = 'glade' | 'map'
/** E at a Wilds gate: 'glade' = straight back to Greg's Glade; 'map' = the travel map; null = shut (no E) */
export function gateUse(g: { id: string; open: boolean }, spineTarget: string | null | undefined): GateUse | null {
  if (!g.open) return null
  return g.id === BRIGHTSTEAD_GATE_ID && !!spineTarget && WAY_BACK_TARGETS.includes(spineTarget) ? 'glade' : 'map'
}

/** the spine marker's Wilds spot for `target` (null = none): the way back to Greg = Brightstead's gate */
export function wildsWayBack(target: string | null | undefined, gates: readonly { id: string; x: number; z: number; open: boolean }[]): { x: number; z: number } | null {
  if (!target || !WAY_BACK_TARGETS.includes(target)) return null
  const g = gates.find(q => q.id === BRIGHTSTEAD_GATE_ID && q.open)
  return g ? { x: g.x, z: g.z } : null
}

/** the open gates near (x, z) to offer as E points */
export const gatesNear = <G extends { x: number; z: number; open: boolean }>(gates: readonly G[], x: number, z: number): G[] =>
  gates.filter(g => g.open && Math.abs(g.x - x) < GATE_NEAR && Math.abs(g.z - z) < GATE_NEAR)
