// BETA M455 (Alex 12-05, "One row, lands at the gate"): the fold map's Stops list carries ONE Brightstead row. Before this it
// carried two: the story place 'Brightstead · the Spirit Meadows' (M403 unlock; a stop to the tower door in spine act 5, M402 s5)
// and the M399 s2 gate stop on Greg's road. Now the one row travels to Brightstead's gate, and while the spine's act 5 is open the
// SAME row went to the tower door instead (M399 s5, Alex 12-06: on the v2 Wilds it lands at the city-centre gate in act 5 too). No gates on the map (the old Wilds) = the place row as before (Greg's waymark is its own stop).
import { BRIGHTSTEAD_GATE_ID } from './settlement-gates'

export type BrightsteadDest = { kind: 'brightstead' } | { kind: 'gate'; id: string }
export interface BrightsteadRow {
  name: string
  sub: string
  /** null = a plain place row (no travel) */
  dest: BrightsteadDest | null
  /** the data-* the checks read: data-gate-stop on the button while it goes to the gate; data-brightstead-stop while spine act 5 is open */
  tower: boolean
}

/** The one Brightstead row, or null when the map has not opened Brightstead yet (M403 story order). `gates` undefined = old Wilds. */
export function brightsteadRow(opened: boolean, gates: readonly { id: string }[] | undefined, act5: boolean): BrightsteadRow | null {
  if (!opened) return null
  const gate = gates?.find(g => g.id === BRIGHTSTEAD_GATE_ID)
  const sub = gate ? 'the Wilds' : 'the Spirit Meadows'   // the gate row's subtitle on the v2 Wilds; the place row's on the old
  // M399 s5 (Alex 12-06, "use the gate at the center of the city for the spine"): on the v2 Wilds act 5's row lands at the same
  // city-centre gate too; the act 5 marker ('champion', the tower door) leads on from the plaza. Old Wilds: the tower door as before.
  if (gate) return { name: 'Brightstead', sub, dest: { kind: 'gate', id: gate.id }, tower: act5 }
  if (act5) return { name: 'Brightstead', sub, dest: { kind: 'brightstead' }, tower: true }
  return { name: 'Brightstead', sub, dest: null, tower: false }
}
