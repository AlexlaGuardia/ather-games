// ── ACT 3 OF THE SPINE: THE COURSER HOME (BETA M402 s3). Rules: shared/spine.ts (canDrive / arriveStation); words:
// shared/spine-yard-lines.ts (T8_COURSER, signed) + the drive hint below (a build label, @lark). Behind ?spine=1 only: with the
// flag off getSpine() is null and every call here is a no-op (canDrive(null) = true: today's game).
//   - acts 1-2 are WALKED: the parked Courser is Kael's and E does not get in (the page reads canDrive)
//   - act 3 opens (the ship inspected): the Courser waits outside Kael's yard gate, once per page while it is not home yet
//   - near it with the keys in the pack: T8's prompt; first time at the wheel: the drive hint (the HUD's message line)
//   - the marker: on foot = the car ('courser'), at the wheel = the Station ('station'), home = Veyra
//   - stopped near the Station at the wheel = drove (arriveStation); Veyra's T9 + T10 then play at her desk
import type { Region } from '../region'
import { hudSay } from '../shared/game-hud'
import { getSpine, putSpine, setSpineSpot, setSpineRunning, spineSpot } from '../shared/spine-store'
import { arriveStation, canDrive } from '../shared/spine'
import { COURSER_KEYS, T8_COURSER } from '../shared/spine-yard-lines'
import { countOf } from '../shared/inventory'
import { getInv } from '../shared/bag'
import { shipyardSites, KAEL_SHIPYARD } from '../business/shipyards'
import { plotToWorld, PLOT } from '../business/shipyard-plots'

/** the driving mini tutorial: one line on the HUD's message line, the first time the keeper takes the wheel on the spine
 *  (functional build label, the keys as the Help card lists them; @lark) */
export const DRIVE_HINT = 'W / S drive · A D steer · Space handbrake · E get out'

export const hasCourserKeys = () => countOf(getInv(), COURSER_KEYS) > 0
/** may E put the keeper at the wheel now? (off the spine: always) */
export const spineMayDrive = () => canDrive(getSpine(), hasCourserKeys())

/** where Kael's Courser waits in act 3: on the ground 12 m out from his yard's gate (past the landing + ramps), facing the Station */
export function kaelCourserSpot(R: Region, toward: { x: number; z: number } | null): { x: number; z: number; yaw: number } | null {
  const s = shipyardSites(R).find(q => q.key === KAEL_SHIPYARD); if (!s) return null
  const p = plotToWorld(s.plot.frame, 0, -PLOT / 2 - 12)
  const t = toward ?? s.plot.frame
  return { ...p, yaw: Math.atan2(-(t.x - p.x), -(t.z - p.z)) }
}

/** M402 s8c: was the keeper at the wheel in act 3 (before the drive) when the page went? Kept for the tab's session only, so a
 *  reload mid-drive keeps her at the wheel and a reload on foot puts her back by the Courser (spine.ts spineLoadStart). */
const WHEEL_KEY = 'open.spine.wheel'
let wheelNoted: boolean | null = null
export function courserWheelWas(): boolean { try { return sessionStorage.getItem(WHEEL_KEY) === '1' } catch { return false } }
function noteWheel(on: boolean) { if (wheelNoted === on) return; wheelNoted = on; try { sessionStorage.setItem(WHEEL_KEY, on ? '1' : '0') } catch { /* private mode */ } }

export interface CourserEnv { R: Region; onFoot: boolean; reach: boolean; car: { x: number; z: number; speed: number }; place: (x: number, z: number, yaw: number) => void }
const once = { placed: false, prompt: false, hint: false }
/** the act-3 beat, called from the Driver's HUD tick (~8/s) */
export function courserTick(e: CourserEnv) {
  const s = getSpine()
  if (!s || s.act !== 3 || s.drove) return
  const desk = spineSpot('veyra')
  setSpineRunning(!e.onFoot); noteWheel(!e.onFoot)
  setSpineSpot('courser', { zone: 'continent', x: e.car.x, z: e.car.z })
  setSpineSpot('station', desk)
  if (!once.placed && e.onFoot) {   // the Courser waits at Kael's gate (a car already near the yard stays where it is)
    once.placed = true
    const at = kaelCourserSpot(e.R, desk)
    if (at && Math.hypot(e.car.x - at.x, e.car.z - at.z) > 40) e.place(at.x, at.z, at.yaw)
    return
  }
  if (e.onFoot && e.reach && hasCourserKeys() && !once.prompt) { once.prompt = true; hudSay(T8_COURSER, 'caption') }
  if (!e.onFoot && !once.hint) { once.hint = true; hudSay(DRIVE_HINT, 'item') }
  if (!e.onFoot && desk && e.car.speed < 4) {
    const n = arriveStation(s, true, Math.hypot(e.car.x - desk.x, e.car.z - desk.z))
    if (n !== s) { setSpineRunning(false); putSpine(n) }
  }
}
