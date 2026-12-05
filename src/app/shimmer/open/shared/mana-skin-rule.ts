// BETA M452 THE MANA SKIN RULE (Alex 12-05; canon athernyx 72588d8, CANON_GAPS › "Mana skin blunts mana damage"):
// "While a keeper's mana skin holds, it takes 40% off damage from manalic weapons and mana abilities. Stripped skin = full damage.
//  Hollows have no mana skin, so they take mana damage in full."
// The rule lands in ONE place: ather/combat.ts › hurtKeeper (every blow that reaches MY keeper). A blow carries its source; this file
// says which sources are MANALIC. ORDER (agreed with world-M451's bubble): the bubble around the keeper takes the whole blow FIRST;
// then, while a skin still holds the keeper (a field's shell or the keeper's own hold-F skin), a manalic blow is cut by MANA_SKIN_DR
// before that skin and health see it. A Hollow's own body takes rounds and casts in full (nothing here touches the Hollow paths).
// WHAT COUNTS (explicit, M452):
//   - guns: every gun a keeper fires is a manalic weapon (canon world/mana-tech.md AMENDED 11-15: "a manalic weapon = a gun: socketed
//     sigils, its own stored compressed mana"). The list is MANALIC_GUNS; mana-skin-rule.test.ts fails when a gun joins RANGE_GUNS
//     without joining it, so a new gun is never silently full-damage.
//   - casts: every keeper move (play3d/keeper-moves.ts KEEPER_MOVES) is a mana ability (the wearer's own mana casts it, canon vessel
//     ruling 11-15), Meltbore's burn included (canon game/moves.md AMENDED 12-05: "its burn now reaches health, softened by the mana
//     skin like all mana damage").
//   - NOT manalic: a Hollow's blow, spit, splash or slam, the champion's, a Rootwalker's (Hollows are absence, not mana), and the bare
//     fist (shared/boop.ts). These call hurtKeeper with no source, exactly as before.
// PURE (no react, no three). Test: mana-skin-rule.test.ts.
import { moveById } from '../../play3d/keeper-moves'

/** the share of a manalic blow the skin turns while it holds (Alex: 40%). The one place the number lives. */
export const MANA_SKIN_DR = 0.4

/** every gun a keeper fires (shared/gunplay.ts RANGE_GUNS ids + the bench-only Grinder): all manalic weapons by canon */
export const MANALIC_GUNS: ReadonlySet<string> = new Set(['repeater', 'spitter', 'backbone', 'roar', 'lance', 'charred-rifle', 'twins', 'grinder'])

/** where a blow on a keeper came from. Absent (hurtKeeper's default) = a Hollow / the world: never manalic. */
export type BlowSrc = { kind: 'gun'; id: string } | { kind: 'cast'; id: string } | { kind: 'hollow' }

/** is this blow from a manalic weapon or a mana ability? An unknown gun / move id is NOT counted (the test keeps the lists whole). */
export function isManalic(src: BlowSrc | undefined): boolean {
  if (!src) return false
  if (src.kind === 'gun') return MANALIC_GUNS.has(src.id)
  if (src.kind === 'cast') return !!moveById(src.id)
  return false
}

/** what a blow of `cost` (after the bubble) costs while `skinHolds`: cut by MANA_SKIN_DR when it is manalic, else unchanged */
export function skinCut(cost: number, src: BlowSrc | undefined, skinHolds: boolean): number {
  return cost > 0 && skinHolds && isManalic(src) ? cost * (1 - MANA_SKIN_DR) : cost
}
