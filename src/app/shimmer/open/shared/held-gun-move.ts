// M93 s5: the walker's speed with a gun out reads the gun's fitted sigil MOBILITY (gun-sigil.ts gunMoveMult). The open-world
// pages (ather + continent) multiply this into lc.speedMult every frame; stowed / an item in hand = 1.
import { getLoadout } from './loadout'
import { getInv } from './bag'
import { heldOf, type Stance } from './stance'
import { getBirth } from '../birth-gate'
import { gunMoveMult } from './gun-sigil'

export const heldGunMove = (st: Stance): number =>
  st.kind === 'weapon' ? gunMoveMult(getLoadout(), heldOf(st, getInv()), getBirth()) : 1
