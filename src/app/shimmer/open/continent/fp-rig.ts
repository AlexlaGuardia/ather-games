// BETA M420: what the continent's first-person rig shows this frame (pure; page.tsx stepFpRig feeds OpenHands + FpGun with it).
// The Ather walker's rules (ather/page.tsx): the free mitts hide with a gun drawn (FpGun draws its own) and off foot (at the
// wheel); a hotbar item turns the right mitt to present it. Continent-only: a shop rack gun in hand (gun-range.tsx) owns the view.
import type { Stance } from '../shared/stance'
/** BETA M420 (Alex 12-04: "hands EVERYWHERE on the continent, not only on the spine"): the rig is on for every continent walk,
 *  spine or not. Was `!!spine` (the row's look gate). */
export const CONTINENT_FP_ON = true
export interface FpRigView { hidden: boolean; holding: boolean; gunId: string | null }
/** M432 s7 (hub 12-09, K-d3 shot): `course` = the spine course's gun in hand (station-course-view: Veyra's Repeater, from her
 *  hand-over through act 1), or null. It is a gun in the keeper's hands like a drawn one: FpGun draws it (with its own mitts), the
 *  free mitts hide. Was never passed, so the hint said Repeater over empty hands. */
export function fpRigView(st: Stance, held: string | null, onFoot: boolean, rack: boolean, course: string | null = null): FpRigView {
  const courseGun = onFoot && !rack ? course : null
  return {
    hidden: !onFoot || st.kind === 'weapon' || rack || !!courseGun,
    holding: onFoot && !courseGun && st.kind === 'item' && !!held,
    gunId: courseGun ?? (onFoot && !rack && st.kind === 'weapon' ? held : null),
  }
}
