// M93 s5: the walker's speed with a gun out reads the gun's fitted sigil MOBILITY (gun-sigil.ts gunMoveMult). The open-world
// pages (ather + continent) multiply this into lc.speedMult every frame; stowed / an item in hand = 1.
import { getLoadout } from './loadout'
import { getInv } from './bag'
import { heldOf, type Stance } from './stance'
import { getBirth } from '../birth-gate'
import { gunMoveMult, gunAdsHandling } from './gun-sigil'

export const heldGunMove = (st: Stance): number =>
  st.kind === 'weapon' ? gunMoveMult(getLoadout(), heldOf(st, getInv()), getBirth()) : 1

/** M369 (option B): composed AFTER heldGunMove into the walker's speedMult: x armed.adsMove / row.adsMove while `aiming` (in the
 *  sights) with a drawn gun; 1 otherwise, and 1 for any gun whose sigil carries no Handling rune. */
export const heldGunAds = (st: Stance, aiming: boolean): number =>
  aiming && st.kind === 'weapon' ? gunAdsHandling(getLoadout(), heldOf(st, getInv()), getBirth()) : 1
