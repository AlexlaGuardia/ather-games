// BETA M420: what the continent's first-person rig shows this frame (pure; page.tsx stepFpRig feeds OpenHands + FpGun with it).
// The Ather walker's rules (ather/page.tsx): the free mitts hide with a gun drawn (FpGun draws its own) and off foot (at the
// wheel); a hotbar item turns the right mitt to present it. Continent-only: a shop rack gun in hand (gun-range.tsx) owns the view.
import type { Stance } from '../shared/stance'
/** BETA M420 (Alex 12-04: "hands EVERYWHERE on the continent, not only on the spine"): the rig is on for every continent walk,
 *  spine or not. Was `!!spine` (the row's look gate). */
export const CONTINENT_FP_ON = true
export interface FpRigView { hidden: boolean; holding: boolean; gunId: string | null }
export function fpRigView(st: Stance, held: string | null, onFoot: boolean, rack: boolean): FpRigView {
  return {
    hidden: !onFoot || st.kind === 'weapon' || rack,
    holding: onFoot && st.kind === 'item' && !!held,
    gunId: onFoot && !rack && st.kind === 'weapon' ? held : null,
  }
}
