// M93 s5: the walker's speed with a gun out reads the gun's fitted sigil MOBILITY (gun-sigil.ts gunMoveMult). The open-world
// pages (ather + continent) multiply this into lc.speedMult every frame; stowed / an item in hand = 1.
import { getLoadout } from './loadout'
import { getInv } from './bag'
import { heldOf, type Stance } from './stance'
import { getBirth } from '../birth-gate'
import { gunMoveMult, gunWalkMult, rowWalkMult } from './gun-sigil'
import { STOWED_SPEED } from './stance'

export const heldGunMove = (st: Stance): number =>
  st.kind === 'weapon' ? gunMoveMult(getLoadout(), heldOf(st, getInv()), getBirth()) : 1

/** M369 option A (Alex 12-03, the play3d math): the walker's gun factor. Hands free (stowed) or a drawn gun share ONE baseline,
 *  STOWED_SPEED (an item in hand stays x1, as before); a drawn gun then multiplies it by its hipMove, or its adsMove while `aiming`
 *  (gun-sigil.ts gunWalkMult: the ARMED gun, so a Handling rune moves the aimed number). `rack` = a range rack gun in hand (the
 *  continent's shop range): it wins over the stance and is read off its own row (rack guns carry no sigil). */
export const heldGunWalk = (st: Stance, aiming: boolean, rack?: { hipMove?: number; adsMove?: number } | null): number =>
  rack ? STOWED_SPEED * rowWalkMult(rack, aiming)
  : st.kind === 'weapon' ? STOWED_SPEED * gunWalkMult(getLoadout(), heldOf(st, getInv()), aiming, getBirth())
  : st.kind === 'stowed' ? STOWED_SPEED : 1
