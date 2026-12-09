// ── ACT 3 OF THE SPINE: THE COURSER HOME (BETA M402 s3). Rules: shared/spine.ts (canDrive / arriveStation); words:
// shared/spine-yard-lines.ts (T8_COURSER, signed) + the drive hint below (a build label, @lark). Behind ?spine=1 only: with the
// flag off getSpine() is null and every call here is a no-op (canDrive(null) = true: today's game).
//   - act 1 is WALKED: E does not get in (the page reads canDrive). M522 (ruled 2bb64f6): Veyra's pass hands the keys (worn) and
//     the keeper's own courser waits outside the Station's door: act 2 = the drive to the yard (station-courser.ts)
//   - act 3 opens (the ship inspected): Kael's keys open the keeper's OWN courser (ruling athernyx 8b95b77; s3b): granted once
//     into the spine save (spine.courser) parked outside Kael's yard gate; each page load in act 3 it stands where she last parked
//     it (every get-out in act 3 re-parks it in the save), so a reload finds it, still hers
//   - near it with the keys in the pack: T8's prompt; first time at the wheel: the drive hint (the HUD's message line)
//   - the marker: on foot = the car ('courser'), at the wheel = the Station ('station'), home = Veyra
//   - stopped near the Station at the wheel = drove (arriveStation); Veyra's T9 + T10 then play at her desk
import type { Region } from '../region'
import { hudSay } from '../shared/game-hud'
import { getSpine, putSpine, setSpineSpot, setSpineRunning, spineSpot } from '../shared/spine-store'
import { arriveStation, canDrive, grantCourser, lateCourser, parkCourser, summonCourser, type CourserSpot } from '../shared/spine'
import { COURSER_KEYS, T6_KEYS, T8_COURSER } from '../shared/spine-yard-lines'
import { BOARD_CARD, boardCardPad, driveHintPad } from '../shared/act2-courser-lines'   // M522, lark 12-09c signed
import { padKindNow } from '../shared/pad-bridge'
import { countOf, give } from '../shared/inventory'
import { getInv, setInv } from '../shared/bag'
import { getLoadout, setLoadout } from '../shared/loadout'
import { wornKeys, wearKeys, courserOfKeys, besideKeeper } from '../shared/courser-keys'   // BETA M422: worn keys pick the courser
import { getFleet, setFleet } from '../shared/fleet'
import { pickCourser } from '../business/courser-lot'
import { shipyardSites, KAEL_SHIPYARD } from '../business/shipyards'
import { plotToWorld, PLOT } from '../business/shipyard-plots'
import { stationCutOf } from './station-cut'
import { planRoute, roadGraph } from '../shared/gps-route'   // M522 s2: the nose takes the yard's trail
import { stationCourserSpot, stationGrantDue, pointAlong, AIM_ALONG } from './station-courser'   // BETA M522: the Courser waits at the Station

/** the driving mini tutorial: one line on the HUD's message line, the first time the keeper takes the wheel on the spine
 *  (functional build label, the keys as the Help card lists them; @lark) */
export const DRIVE_HINT = 'W / S drive · A D steer · Space handbrake · E get out'

export const hasCourserKeys = () => countOf(getInv(), COURSER_KEYS) > 0
/** BETA M422: the keys the keeper WEARS (Character › Keys), null = none (keys only in the bag do not count) */
export const keysWorn = () => wornKeys(getLoadout(), getInv())
/** may E put the keeper at the wheel now? (off the spine: always). M422: on the spine only with the keys WORN */
export const spineMayDrive = () => canDrive(getSpine(), keysWorn() !== null)
/** the HUD line when the keys are in the pack but not worn (functional build label, @lark) */
export const WEAR_KEYS_HINT = 'Wear the Courser keys: P · Character · Keys'
/** the worn keys' courser is the one driven (when the fleet owns it) */
function driveWorn(k: string) { const id = courserOfKeys(k), f = id ? pickCourser(getFleet(), id) : null; if (f && f.active !== getFleet().active) setFleet(f) }

/** BETA M422: where the courser stands when the continent loads on the spine. Keys worn: it came with her (it stays where the load put
 *  it, by the keeper, and that spot is saved as hers). None worn: it waits parked (where she last left it, else outside Kael's yard
 *  gate) and does NOT come to her: the act-1 newborn at the Station sees no courser there. Off the spine / spine done: untouched. */
export function courserAtLoad(R: Region, car: CourserSpot, place: (x: number, z: number, yaw: number) => void) {
  const s = getSpine(); if (!s || s.done) return
  const k = keysWorn()
  if (k) { driveWorn(k); const n = summonCourser(s, car); if (n !== s) putSpine(n); return }
  const at = ownCourserSpot(R, spineSpot('veyra'))
  if (at && Math.hypot(at.x - car.x, at.z - car.z) > 1) place(at.x, at.z, at.yaw)
}


/** where Kael's Courser waits in act 3: on the ground 12 m out from his yard's gate (past the landing + ramps), facing the Station */
export function kaelCourserSpot(R: Region, toward: { x: number; z: number } | null): { x: number; z: number; yaw: number } | null {
  const s = shipyardSites(R).find(q => q.key === KAEL_SHIPYARD); if (!s) return null
  const p = plotToWorld(s.plot.frame, 0, -PLOT / 2 - 12)
  const t = toward ?? s.plot.frame
  return { ...p, yaw: Math.atan2(-(t.x - p.x), -(t.z - p.z)) }
}

/** M402 s3b: where the keeper's own courser stands in act 3: its parked spot in the save, else (not granted yet) Kael's gate */
export function ownCourserSpot(R: Region, toward: { x: number; z: number } | null): CourserSpot | null {
  return getSpine()?.courser ?? kaelCourserSpot(R, toward)
}

/** M402 s3c: past act 3 with no courser of her own (?spinejump past act 3, a pre-s3b save): grant it at Kael's gate, once */
export function courserLate(R: Region) {
  const s = getSpine(); if (!s || s.done || s.act < 4 || s.courser) return
  const at = kaelCourserSpot(R, spineSpot('veyra')); if (at) putSpine(lateCourser(s, at))
}

/** M402 s8c: was the keeper at the wheel in act 3 (before the drive) when the page went? Kept for the tab's session only, so a
 *  reload mid-drive keeps her at the wheel and a reload on foot puts her back by the Courser (spine.ts spineLoadStart). */
const WHEEL_KEY = 'open.spine.wheel'
let wheelNoted: boolean | null = null
export function courserWheelWas(): boolean { try { return sessionStorage.getItem(WHEEL_KEY) === '1' } catch { return false } }
function noteWheel(on: boolean) { if (wheelNoted === on) return; wheelNoted = on; try { sessionStorage.setItem(WHEEL_KEY, on ? '1' : '0') } catch { /* private mode */ } }

export interface CourserEnv { R: Region; onFoot: boolean; reach: boolean; car: { x: number; z: number; speed: number; yaw: number }; place: (x: number, z: number, yaw: number) => void; /** M422: the walker on foot (null = at the wheel) */ foot?: { x: number; z: number; yaw: number } | null }
const once = { placed: false, prompt: false, hint: false, wasFoot: true, wear: false, keys: undefined as string | null | undefined }
/** BETA M422: keys PUT ON while on foot (any act, the spine): that courser comes to the keeper, beside her, and is hers there */
function keysTick(e: CourserEnv) {
  const s = getSpine(); if (!s || s.done) return
  const k = keysWorn(), was = once.keys; once.keys = k
  if (was === undefined || k === was || !k || !e.onFoot || !e.foot) return
  driveWorn(k)
  const at = besideKeeper(e.foot); e.place(at.x, at.z, at.yaw)
  putSpine(summonCourser(s, at)); once.placed = true
}
/** M522 s2 (Alex 12-09 'face the yard'): where the Station courser's nose aims: AIM_ALONG m out along the yard's GPS trail (the
 *  route the quest guide draws to the yard marker = Kael's plot centre, page.tsx setSpineSpot('yard')); the yard itself lies
 *  behind the hall. Planned once, at the grant. */
export function yardAim(R: Region, from: { x: number; z: number }): { x: number; z: number } | null {
  const yard = shipyardSites(R).find(q => q.key === KAEL_SHIPYARD)?.plot.frame; if (!yard) return null
  const r = planRoute({ ground: (x, z) => R.groundAt(x, z), water: (x, z) => R.heightAt(x, z) < -0.15 && !R.deckAt(x, z), roads: roadGraph(R.meta.network) },
    [from.x, from.z], [yard.x, yard.z])
  return pointAlong(r.pts, AIM_ALONG)
}
/** BETA M522 (ruled athernyx 2bb64f6): act 2 opens on Veyra's pass: the keys are handed (in the pack and WORN, so GET IN works at
 *  once; worn here, not by the keeper, so M422's 'keys put on = it comes to her' does not pull the car into the hall) and her own
 *  courser is granted just outside the Station's front door (lark 12-09c: 'It's waiting outside.'). Once (the grant is saved). */
function stationGrant(e: CourserEnv) {
  const s = getSpine(); if (!stationGrantDue(s) || !s) return
  const cut = stationCutOf(e.R); if (!cut) return   // the cut is laid at the region's load; try again next tick
  const at = stationCourserSpot(cut.frame, yardAim(e.R, stationCourserSpot(cut.frame)))   // s2 (Alex 12-09): nose down the yard's trail
  if (!hasCourserKeys()) setInv(give(getInv(), COURSER_KEYS, 1).inv)
  once.keys = COURSER_KEYS   // keysTick: not a put-on, no summon beside her
  setLoadout(wearKeys(getLoadout(), getInv(), COURSER_KEYS)); driveWorn(COURSER_KEYS)
  putSpine(grantCourser(s, at))
  if (e.onFoot) e.place(at.x, at.z, at.yaw)
  hudSay(T6_KEYS, 'item')   // the item's name as it enters the pack (Veyra's line, station:keys-hand, says the rest)
}
const drive2 = { wasFoot: true, hint: false, board: false }
/** M522 (lark 12-09c): the drive hint on the device in use (drive.hint / drive.hint-pad) */
const driveHint = () => { const k = padKindNow(); return k ? driveHintPad(k) : DRIVE_HINT }
/** BETA M522: act 2 = the drive to the yard: got out = parked (a reload finds it there); the drive hint the first time at the wheel */
function act2Tick(e: CourserEnv) {
  const s = getSpine(); if (!s || s.act !== 2 || !s.courser) return
  setSpineSpot('courser', { zone: 'continent', x: e.car.x, z: e.car.z })
  if (e.onFoot && !drive2.wasFoot) { const n = parkCourser(s, { x: e.car.x, z: e.car.z, yaw: e.car.yaw }); if (n !== s) putSpine(n) }
  drive2.wasFoot = e.onFoot
  if (e.onFoot && e.reach && !drive2.board && keysWorn()) { drive2.board = true; const k = padKindNow(); hudSay(k ? boardCardPad(k) : BOARD_CARD, 'item') }   // courser:board-card, first time
  if (!e.onFoot && !drive2.hint) { drive2.hint = true; drive2.board = true; once.hint = true; hudSay(driveHint(), 'item') }
}
/** the act-3 beat, called from the Driver's HUD tick (~8/s) */
export function courserTick(e: CourserEnv) {
  courserLate(e.R)   // s3c (acts 4+ only; a no-op once she owns one)
  keysTick(e)   // M422: wearing keys calls the courser
  stationGrant(e); act2Tick(e)   // M522: act 2, the Courser at the Station + the drive to the yard
  const s = getSpine()
  if (!s || s.act !== 3 || s.drove) return
  const desk = spineSpot('veyra')
  setSpineRunning(!e.onFoot); noteWheel(!e.onFoot)
  setSpineSpot('courser', { zone: 'continent', x: e.car.x, z: e.car.z })
  setSpineSpot('station', desk)
  if (!once.placed) {   // s3b: the keeper's own courser: granted at Kael's gate once, then it stands where she parked it
    once.placed = true; once.wasFoot = e.onFoot
    let own = s.courser
    if (!own) { const at = kaelCourserSpot(e.R, desk); if (at) { own = at; putSpine(grantCourser(s, at)) } }
    if (e.onFoot && own && Math.hypot(e.car.x - own.x, e.car.z - own.z) > 1) e.place(own.x, own.z, own.yaw)   // at the wheel: it is where she is
    return
  }
  if (e.onFoot && !once.wasFoot) { const n = parkCourser(s, { x: e.car.x, z: e.car.z, yaw: e.car.yaw }); if (n !== s) putSpine(n) }   // s3b: got out = parked
  once.wasFoot = e.onFoot
  if (e.onFoot && e.reach && hasCourserKeys() && !once.prompt) { once.prompt = true; hudSay(T8_COURSER, 'caption') }
  else if (e.onFoot && e.reach && once.prompt && !once.wear && hasCourserKeys() && !keysWorn()) { once.wear = true; hudSay(WEAR_KEYS_HINT, 'item') }   // M422: in the pack is not worn
  else if (!e.reach && once.wear) once.wear = false   // said again the next time she comes up to it
  if (!e.onFoot && !once.hint) { once.hint = true; hudSay(driveHint(), 'item') }
  if (!e.onFoot && desk && e.car.speed < 4) {
    const n = arriveStation(s, true, Math.hypot(e.car.x - desk.x, e.car.z - desk.z))
    if (n !== s) { setSpineRunning(false); putSpine(parkCourser(n, { x: e.car.x, z: e.car.z, yaw: e.car.yaw })) }   // s3b: home, parked by the Station
  }
}
