// BETA M292 s1: THE WORKBENCH'S COLLECTION, read from the moves that exist (nothing invented here, every name is the registry's):
//   Tacticals  = keeper-moves tier 'tactical' (the Q bracelet)      · tag = its cast archetype (play3d/cast.ts castForMove)
//   Signatures = keeper-moves tier 'ultimate' (the X glove)          · tag = its cast archetype
//   Spirits    = engine/moves SPECIES_SIGNATURES, one list per species (a move per element) · tag = the move's state
// ★ PURE (no react): move-fx.test.ts pins it.
import { KEEPER_MOVES } from '../../../play3d/keeper-moves'
import { castForMove } from '../../../play3d/cast'
import { SPECIES_SIGNATURES, ALL_MOVES } from '../../../engine/moves'
/** s2: the sub-list of spirit moves learned (not a species signature) */
export const LEARNED = 'learned (any species)'
import SOUNDS from '../../../open/shared/sounds.json'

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
  // s2: the moves a spirit LEARNS (engine/moves ALL_MOVES beyond the signatures): the Clash throws these as her bonded move, so a
  // spirit move seen in the game can be tuned here too
  for (const mv of Object.values(ALL_MOVES)) {
    const key = `spirit:${mv.id}`
    if (seen.has(key) || !/^[a-z0-9_-]{1,48}$/.test(mv.id)) continue
    seen.add(key)
    out.push({ key, name: mv.name, group: 'spirits', list: LEARNED, tag: mv.state, element: mv.element, unbuilt: false })
  }
  return out
}

/** s2: the element chips over the collection, in the order the collection first shows them ('keeper' = the keeper's own moves) */
export function benchElements(moves: readonly BenchMove[]): string[] {
  const out: string[] = []
  for (const m of moves) if (m.element && !out.includes(m.element)) out.push(m.element)
  return out
}

/** s2: the sound slot's choices: every sounds.json id (M298) with its status ('needed' = listed, no recording yet) */
export function soundOptions(): { id: string; status: string }[] {
  return (SOUNDS as { id: string; status?: string }[]).filter(s => typeof s.id === 'string' && /^[A-Za-z0-9_./-]{1,80}$/.test(s.id)).map(s => ({ id: s.id, status: s.status ?? '' }))
}

/** s2 (Alex 11-29): what the selected move IS in play, read-only from the move data (never written here): the description
 *  (keeper-moves `effect` = canon moves.md text; engine/moves `description`) + facts already in the data. null desc = none yet. */
export interface MoveInfo { desc: string | null; facts: [string, string][] }
export function moveInfo(key: string): MoveInfo | null {
  const [side, id] = key.replace(/~[0-9]+$/, '').split(':')
  if (side === 'keeper') {
    const m = KEEPER_MOVES.find(k => k.id === id); if (!m) return null
    const c = castForMove(m.id), facts: [string, string][] = [['caster', 'keeper'], ['slot', m.tier === 'tactical' ? 'tactical (Q)' : 'signature (X)'], ['runes', m.runes.join(', ') || '-']]
    if (c.archetype !== 'unbuilt') {
      facts.push(['cast', c.archetype], ['mana', String(c.manaCost)], ['cooldown', `${(c.cooldownMs / 1000).toFixed(1)} s`])
      if (c.damage > 0) facts.push(['damage', String(c.damage)])
      if (c.projSpeed > 0 && c.projLife > 0) facts.push(['range', `${Math.round(c.projSpeed * c.projLife)} m`])
      if (c.heal > 0) facts.push(['heal', String(c.heal)])
    } else facts.push(['cast', 'no sim shape yet'])
    if (m.birthExclusive) facts.push(['birth rune only', m.birthExclusive])
    return { desc: m.effect?.trim() || null, facts }
  }
  const mv = ALL_MOVES[id]; if (!mv) return null
  const who = Object.entries(SPECIES_SIGNATURES).filter(([, s]) => Object.values(s).some(x => x.id === id)).map(([sp]) => sp)
  const facts: [string, string][] = [['caster', who.length ? `spirit signature: ${who.join(', ')}` : 'spirit (learned)'], ['element', mv.element], ['shape', mv.state],
    ['power', mv.power > 0 ? String(mv.power) : 'status'], ['accuracy', String(mv.accuracy)], ['uses', String(mv.pp)]]
  if (mv.priority) facts.push(['priority', mv.priority > 0 ? `+${mv.priority}` : String(mv.priority)])
  if (mv.effect) facts.push(['inflicts', `${mv.effect}${mv.effectChance ? ` (${mv.effectChance}%)` : ''}`])
  if (mv.selfEffect) facts.push(['on self', `${mv.selfEffect}${mv.selfEffectChance ? ` (${mv.selfEffectChance}%)` : ''}`])
  return { desc: mv.description?.trim() || null, facts }
}
