// BETA M255 (assets, 2026-11-28): THE ONE ANSWER TO "WHICH MODEL DOES THIS KEEPER'S SPIRIT DRAW". Alex 11-28: "i evolved noctyx
// and at some point it reverted but still has the elements". Her save never reverted (pot.element stayed set); three of the
// places that draw her each picked a look their own way, and two of them ignored her form:
//   · the planter (workshop.tsx PlanterSpirit): awakened ?? form ?? base   <- right
//   · the Wilds walkers (wilds-spirits.tsx, her follow trio once the keeper leaves the plot): spiritModelFor(species) = BASE
//   · the spirit panel's avatar (spirit-talk.tsx): spiritModelFor(species) = BASE, with her meal bar (the elements) beside it
// So she was evolved at home and "reverted" the moment she walked out with the keeper or her panel opened. Every drawer of a
// keeper's own spirit now asks this one function. The owner gates stay as they were (spirit-public.ts PUBLIC_FORMS, the
// awakened lines' flags): a form Alex has not OK'd is still the owner's preview, and a player's spirit in it draws her base.
// ★ PURE (no React, no three).
import type { Species } from '../../spirits/spirit'
import { keeperAwakenedLook } from './spirit-awaken'
import { keeperFormLook } from './spirit-public'
import { spiritModelFor, type SpiritElement, type SpiritLook } from './spirit-models'
import type { Pot } from './spirit-seeds'

/** her look for this keeper: awakened (if open to them) ?? second form (if open to them) ?? her species' base model ?? null (the orb) */
export function keeperSpiritLook(sp: Species | null | undefined, pot: Pot | undefined, owner: boolean): SpiritLook | null {
  if (!sp) return null
  return keeperAwakenedLook(sp, pot, owner)
    ?? (pot?.bloomed ? keeperFormLook(sp, pot.element as SpiritElement | undefined, owner) : null)
    ?? spiritModelFor(sp)
}
