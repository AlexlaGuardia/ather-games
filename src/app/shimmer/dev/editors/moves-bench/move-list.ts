// BETA M292 s1: THE WORKBENCH'S COLLECTION, read from the moves that exist (nothing invented here, every name is the registry's):
//   Tacticals  = keeper-moves tier 'tactical' (the Q bracelet)      · tag = its cast archetype (play3d/cast.ts castForMove)
//   Signatures = keeper-moves tier 'ultimate' (the X glove)          · tag = its cast archetype
//   Spirits    = engine/moves SPECIES_SIGNATURES, one list per species (a move per element) · tag = the move's state
// ★ PURE (no react): move-fx.test.ts pins it.
import { KEEPER_MOVES } from '../../../play3d/keeper-moves'
import { castForMove } from '../../../play3d/cast'
import { SPECIES_SIGNATURES } from '../../../engine/moves'

export type BenchGroup = 'tacticals' | 'signatures' | 'spirits'
export const GROUP_LABEL: Record<BenchGroup, string> = { tacticals: 'Tacticals', signatures: 'Signatures', spirits: 'Spirit movelists' }
export interface BenchMove {
  key: string
  name: string
  group: BenchGroup
  /** species for a spirit move ('' for keeper moves) */
  list: string
  /** cast archetype (keeper) or move state (spirit): picks the starting preset family */
  tag: string
  /** the element filter: a spirit move's element; keeper moves carry no colour (moves.md), so 'keeper' */
  element: string
  /** keeper move with no sim shape yet (castForMove archetype 'unbuilt') */
  unbuilt: boolean
}

export function benchMoves(): BenchMove[] {
  const out: BenchMove[] = []
  for (const m of KEEPER_MOVES) {
    if (m.tier !== 'tactical' && m.tier !== 'ultimate') continue
    const a = castForMove(m.id).archetype
    out.push({ key: `keeper:${m.id}`, name: m.name, group: m.tier === 'tactical' ? 'tacticals' : 'signatures', list: '', tag: a, element: 'keeper', unbuilt: a === 'unbuilt' })
  }
  const seen = new Set<string>()
  for (const [species, sigs] of Object.entries(SPECIES_SIGNATURES)) {
    for (const mv of Object.values(sigs)) {
      const key = `spirit:${mv.id}`
      if (seen.has(key) || !/^[a-z0-9_-]{1,48}$/.test(mv.id)) continue
      seen.add(key)
      out.push({ key, name: mv.name, group: 'spirits', list: species, tag: mv.state, element: mv.element, unbuilt: false })
    }
  }
  return out
}
