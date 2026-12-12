'use client'
// ── THE GUN IN THE KEEPER'S HANDS (Alex 11-18: "work on the visuals of the weapons in the players hands plus aiming down sight
// with a clean red-dot 1x scope on shottys and smgs, a 2x on long barrels and a 3x on the snipers") ──────────────────────────────
// Until now a drawn gun HID the gloves and drew nothing (open-hands: "the gun is out (it draws its own)"; only the continent's
// shop range drew boxes). This is the held gun for the open world: one rig, the Ather's Wilds and the continent on foot.
//
//   · ONE silhouette per Slate, code-built at real size (metres, -z forward, y up), Kael's Charred Rifle its own; the GLOVES hold it
//     (open-hands' buildHand: the right on the grip, the left on the foregrip), so drawing a gun no longer makes the hands vanish.
//   · THE SIGHT on top (shared/optics.ts): a red dot is a short tube with a lens and a dot ON THE GLASS; aiming carries the gun up so
//     the optic's sight line lies exactly on the camera's axis, which puts the dot dead centre by construction (no HUD crosshair).
//     M149 s2 (Alex 12-04): NO SCOPE RING. A 2x / 3x is a prism: its zoomed picture sits inside the sight's own glass (drawLens),
//     the gun stays in view at every ADS.
//   · ADS is owned HERE: `step()` eases adsT from `aiming`, and the page asks `fpGunAds()` for the zoom (adsFov), the look slow-down
//     (adsLookScale) and the tighter cone (adsT > ADS_TIGHT). One source, so the gun, the zoom and the spread can never disagree.
//   · Pose like open-hands: the page calls step() from the walker's onTick AFTER the camera is placed (never a frame behind), and
//     the rig draws over the world with the same depth-clear sentinel trick (ORDER).
//
// ★ THE SIGHT'S LOOK IS CANON (world/manalic-weapons.md › Sights, RULED 11-18 /magii + Alex): a lens of ground Ather crystal with a
// mark ETCHED into it that lights faintly when mana runs through the gun; no free light, "so it never reads as a modern red dot". The
// cut and its tint are the owner's (shared/sight-marks.ts; look, never power). Here: the lens is pale crystal, the mark a canvas
// texture on it whose glow is markGlow() (faint while drawn, a flare as a round leaves or a charge builds). Copy: none.
import { useLook } from './look-store'
import { OPT } from './keeper-look'
import { useEffect, useImperativeHandle, useMemo, useRef, forwardRef } from 'react'
import * as THREE from 'three'
import { useThree, useFrame } from '@react-three/fiber'
import { buildHand, tintMittens, ORDER, SEAT_COLOR, FP_MODEL_SIZE } from './open-hands'
import { fingersOf, fingersZero, fingerSig, fingeredPose, FINGER_KEYS, type Side } from './gun-fingers'   // BETA M567 s1: per-finger moves round the grip
import { handsModelOn, gripPlace, halfWidthAt, fpFrame, bakeHand, bakeHandPose, HAND_POSES, tipOf, type HandPose } from './hand-model'   // BETA M513 s3: the modelled mitts' per-gun grip
import { gemGlow, gemTalk, GEM_TALK_COLOR } from './morel'   // M33: the gem on the gun hand pulses as the rounds change
import { OPTICS, opticOf, lensFov, isIrons, type Optic } from './optics'
import { lensWarmKey, newVeil, veilUp, veilDown, veilMayLift } from './lens-warm'   // M509 s2, s3
import { ironsFor, type IronStyle } from './irons'
import { box, type Part, type Model } from './gun-kit'
import { modelGeometry, KIT_MATS } from './gun-kit-geo'
import { TINTS, drawMark, markGlow, type SightLook } from './sight-marks'
import { getSightLooks, lookFor } from './sight-looks'
import { withRhythm, M265_RHYTHM, RANGE_GUNS, type RangeGun } from './gunplay'
import { fittedModel, fittedSight, isKitGun } from './gun-fit'
import { getLoadout } from './loadout'
import { RIGHT_PARTS, twinMuzzles, placeTwins, twinsAt, twinsAimBlend, twinRunes, TWINS_PLACE_BAKED } from './twins-place'
import { sigilOf } from './gun-sigil'
import { builtModel, gameBuild } from './gun-build'
import { isLiveFamily, liveModel, oldGuns, isFamilyModel } from './live-guns'   // M150 s6: the six family models live
import { RUN_POSE, stepRunPose } from './run-pose'   // M369: the low ready while sprinting
import { REST as RELOAD_REST, newReloadState, stepReload, appliedReload, styleOf, poseMag, type ReloadLink, type ReloadPose } from './reload-pose'   // M369 s2

// ── the tune (metres / radians, the viewmodel's own frame: the camera's) ──
// ★ TUNABLE LIKE THE HANDS (Alex 11-18: "a similar dev tool for the guns like we made for the hands so I can tweak it later"):
// /shimmer/dev/guns writes the LIVE numbers (VM) and saves them to this browser (GUN_TUNE_KEY, a device key); "Copy values" →
// paste to Jin → they become GUN_DEFAULTS for everyone. Every number is read per frame, so a slider moves the gun at once.
export interface GunTune {
  S: number; HIP_X: number; HIP_Y: number; HIP_Z: number
  ADS_DIST: number; ADS_IN: number; ADS_OUT: number
  BOB: number; BOB_ADS: number
  KICK_Z: number; KICK_PITCH: number; KICK_DECAY: number
  HAND: number
  R_DX: number; R_DY: number; R_DZ: number; R_PITCH: number; R_ROLL: number
  L_DX: number; L_DY: number; L_DZ: number; L_PITCH: number; L_ROLL: number
  /** BETA M513 s3 (?hands=model only): the modelled mitts' grip fit, read in place of HAND / R_* / L_* (those stay the ovals'). MH = the
   *  mitt's size; MR_* the trigger hand on the grip, ML_* the support hand on the handguard: nudges (m) + a turn (rad) on top of
   *  hand-model gripPlace, which closes the fist's hole on the gun's grip / foregrip point. */
  MH: number
  MR_DX: number; MR_DY: number; MR_DZ: number; MR_PITCH: number; MR_YAW: number; MR_ROLL: number
  ML_DX: number; ML_DY: number; ML_DZ: number; ML_PITCH: number; ML_YAW: number; ML_ROLL: number
  /** BETA M567 s1 (the tuner's "(+) Advanced" under each mitt): per finger, CURL -1 open .. 0 the gun's pose .. +1 closed, SWING (rad)
   *  at the root knuckle; the thumb's BACK (rad) toward the wrist, off the index (gun-fingers.ts). All 0 = today's grip. */
  MR_CURL_INDEX: number; MR_CURL_MIDDLE: number; MR_CURL_FLIPPER: number; MR_CURL_THUMB: number
  MR_SWING_INDEX: number; MR_SWING_MIDDLE: number; MR_SWING_FLIPPER: number; MR_SWING_THUMB: number; MR_THUMB_BACK: number
  ML_CURL_INDEX: number; ML_CURL_MIDDLE: number; ML_CURL_FLIPPER: number; ML_CURL_THUMB: number
  ML_SWING_INDEX: number; ML_SWING_MIDDLE: number; ML_SWING_FLIPPER: number; ML_SWING_THUMB: number; ML_THUMB_BACK: number
}
export const GUN_DEFAULTS: Readonly<GunTune> = {
  S: 0.55,                      // the gun's scale against its real size
  HIP_X: 0.17, HIP_Y: -0.2, HIP_Z: -0.5,   // where the grip sits at the hip: low right, close
  ADS_DIST: 0.34,               // how far ahead of the eye the sight sits when aiming
  ADS_IN: 0.15, ADS_OUT: 0.11,  // seconds to come up / drop out of the sights
  BOB: 0.012, BOB_ADS: 0.15,    // the run's bob, and how much of it survives in the sights
  KICK_Z: 0.05, KICK_PITCH: 0.12, KICK_DECAY: 14,  // recoil: back and up, then home
  HAND: 0.6,                    // the gloves' scale ON THE GUN: a fist (0.1 m box) at the gun's own scale, a touch fuller. NOT open-hands' 1.28,
                                // which sizes free hands to the screen; at that size a fist out-grew the pistol and hid the 1x sight (11-18 shot)
  // the gloves on the gun, offsets from each model's grip / foregrip point (metres) + their turn (radians)
  R_DX: 0.008, R_DY: -0.012, R_DZ: 0.012, R_PITCH: -0.35, R_ROLL: -0.45,
  L_DX: -0.006, L_DY: -0.02, L_DZ: 0, L_PITCH: 0.15, L_ROLL: 0.55,
  // M513 s3: the modelled mitts (?hands=model): the grip raked back a little, the trigger fist tipped so its wrist drops back, down and out right (straight back = the cuff end-on, a disc)
  MH: 1, MR_DX: 0, MR_DY: 0, MR_DZ: 0, MR_PITCH: 0.6, MR_YAW: 0.6, MR_ROLL: 0,
  ML_DX: 0, ML_DY: 0, ML_DZ: 0, ML_PITCH: 0, ML_YAW: 0, ML_ROLL: 0,
  // M567 s1: the fingers as each gun's pose has them (0 = no move)
  MR_CURL_INDEX: 0, MR_CURL_MIDDLE: 0, MR_CURL_FLIPPER: 0, MR_CURL_THUMB: 0, MR_SWING_INDEX: 0, MR_SWING_MIDDLE: 0, MR_SWING_FLIPPER: 0, MR_SWING_THUMB: 0, MR_THUMB_BACK: 0,
  ML_CURL_INDEX: 0, ML_CURL_MIDDLE: 0, ML_CURL_FLIPPER: 0, ML_CURL_THUMB: 0, ML_SWING_INDEX: 0, ML_SWING_MIDDLE: 0, ML_SWING_FLIPPER: 0, ML_SWING_THUMB: 0, ML_THUMB_BACK: 0,
}
export { FINGER_KEYS }
/** BETA M513 s3: the modelled mitts' keys (not on Alex's M265 bench pastes: those carry the oval gloves' HAND / R_* / L_*) */
/** BETA M513 s7 (Alex 12-09, the s6 Backbone shot: its support fist read as punching the gun's side): these guns' support mitt
 *  CRADLES the fore-end, palm up under it, fingers curled up round it (hand-model 'cradle' pose + role); the rest keep the s3 side
 *  grip. s7 the Backbone; s10 (Alex 12-09) the Spitter + Repeater too, the same open hand, each with its own GUN_MODEL_FIT. */
export const SUPPORT_CRADLE: ReadonlySet<string> = new Set(['backbone', 'spitter', 'repeater'])
export const supportRole = (id: string, pair: boolean): 'support' | 'cradle' => !pair && SUPPORT_CRADLE.has(id) ? 'cradle' : 'support'
export const MODEL_FIT_KEYS: readonly (keyof GunTune)[] = ['MH', 'MR_DX', 'MR_DY', 'MR_DZ', 'MR_PITCH', 'MR_YAW', 'MR_ROLL', 'ML_DX', 'ML_DY', 'ML_DZ', 'ML_PITCH', 'ML_YAW', 'ML_ROLL']
/** BETA M513 s3: each gun's modelled-mitt fit (?hands=model), over GUN_DEFAULTS' M* and under this browser's bench moves. */
//   s3 bench shots (docs/looks/m513-s3-2026-12-09): at the hip the Spitter's / Backbone's grip sits below the frame, so their support
//   mitt carries the read: a size up, and forward + down off the brass drum that hid it.
export const GUN_MODEL_FIT: Readonly<Record<string, Partial<GunTune>>> = {
  // s10 (Alex 12-09: the Spitter + Repeater get the Backbone's accepted s8 support hand, each fitted to its own fore-end; bench 12-09 t1-t4):
  //   the Repeater's fore anchor sits UNDER the receiver (its magazine well), so the cradle goes up (DY) and forward (DZ) onto the
  //   barrel shroud ahead of the receiver (__fpGun.cradle fwd 0.509, under 0.428, below 0.819), x in (DX) so the shroud is overhead
  repeater: { MH: 1, MR_PITCH: 1.15, MR_YAW: 0.35, ML_DX: 0.01, ML_DY: 0.05, ML_DZ: -0.14, ML_YAW: -0.7, ML_ROLL: -0.5 },   // s4: its grip is ON screen at the hip, so the fist tips further: the wrist drops out of view (0.6 showed the cuff's end, a disc)
  // s5 (review 12-09, 'a gold/grey piece pokes in at the bottom edge'): on the Spitter that was the trigger mitt's knuckle peeking over
  //   the edge behind the bronze trigger ring (its grip sits just under the frame, hip AND sights): the fist drops down + back, out of view
  // s10: the Spitter's cradle forward onto its fore-end, a hair under it (fwd 0.601, under 0.438, below 0.739); further under (DX +, DY -)
  //   hides the fingers behind the gun (bench t4). Was the s3 side fist ML_DY -0.016 ML_DZ -0.05
  spitter: { MH: 1.3, ML_DX: 0, ML_DY: -0.008, ML_DZ: -0.1, ML_YAW: -0.7, ML_ROLL: -0.5, MR_DY: -0.07, MR_DZ: 0.03 },
  // s8 (review FAIL on s7: the hand sat at the barrel's REAR by the brass drum, a stack of knuckles on its side): forward to the fore-end
  //   (palm mid ~0.42 along the gun, past halfway from the core's collar to the muzzle: __fpGun.cradle fwd ~0.59), a little lower so
  //   the leather shows under the gun's belly, turned (yaw -0.7, roll -0.5) so the open cup's fingers rise up the near side (bench 12-09 t6 n5)
  backbone: { MH: 1.3, ML_DX: -0.005, ML_DY: 0, ML_DZ: -0.14, ML_YAW: -0.7, ML_ROLL: -0.5 },   // was s7: the CRADLE (SUPPORT_CRADLE): palm up on the handguard's underside (fore y -0.06, its bottom ~-0.04), forward of the core ring, turned so the lens sees the curled fingers fan up its left side (bench tries 12-09)
  'charred-rifle': { MH: 1.2, ML_DZ: -0.03 },
  lance: { MH: 1.2, ML_DZ: -0.03 },
  roar: { MH: 1.15 },
}
// ★ PER GUN (Alex 11-19, tuning the Repeater: "do I have to pass you the values for each one"). The tune used to be ONE set for
//   every gun, so tuning the Repeater moved the Breacher too. Now: GUN_DEFAULTS is the base, GUN_BAKED[id] is a gun's tuned
//   numbers everyone gets (Alex's pastes land here), and this browser's per-gun slider moves sit on top (GUN_TUNE_KEY, v2 map).
// M265 (Alex 11-28, "im done with the gun bench ... except the twins"): every tuned gun's hold, his bench (open:gun-tune.v2) word for
//   word (docs/looks/m265-2026-11-28/alex-bench-values.json). Replaces the 11-19 Repeater / 11-22 Spitter / M195 Backbone / M190 Lance
//   lines (git history). Its rhythm (FIRE_INTERVAL / BURST_*) is gunplay M265_RHYTHM. The Grinder stays BENCH ONLY (gun-bench BENCH_ONLY_GUNS).
export const GUN_BAKED: Readonly<Record<string, Partial<GunTune>>> = {
  spitter: { S: 1.2, HIP_X: 0.1, HIP_Y: -0.18, HIP_Z: -0.355, ADS_DIST: 0.37, ADS_IN: 0.14, ADS_OUT: 0.09, BOB: 0.012, BOB_ADS: 0.15, KICK_Z: 0.034, KICK_PITCH: 0.01, KICK_DECAY: 40, HAND: 1.09,
    R_DX: 0.034, R_DY: -0.008, R_DZ: 0.034, R_PITCH: -1.07, R_ROLL: -1.23, L_DX: -0.022, L_DY: -0.07, L_DZ: 0.12, L_PITCH: -0.69, L_ROLL: -1.23 },
  backbone: { S: 1.2, HIP_X: 0.145, HIP_Y: -0.185, HIP_Z: -0.355, ADS_DIST: 0.34, ADS_IN: 0.15, ADS_OUT: 0.11, BOB: 0.014, BOB_ADS: 0.17, KICK_Z: 0.05, KICK_PITCH: 0.075, KICK_DECAY: 2, HAND: 0.85,
    R_DX: 0.002, R_DY: 0.044, R_DZ: 0.08, R_PITCH: -1.12, R_ROLL: 0.8, L_DX: -0.012, L_DY: -0.032, L_DZ: -0.032, L_PITCH: 1.34, L_ROLL: -2.17 },
  roar: { S: 1.2, HIP_X: 0.175, HIP_Y: -0.2, HIP_Z: -0.46, ADS_DIST: 0.34, ADS_IN: 0.15, ADS_OUT: 0.11, BOB: 0.012, BOB_ADS: 0.15, KICK_Z: 0.05, KICK_PITCH: 0.12, KICK_DECAY: 14, HAND: 0.6,
    R_DX: 0.008, R_DY: -0.012, R_DZ: 0.012, R_PITCH: -0.35, R_ROLL: -0.45, L_DX: -0.006, L_DY: -0.02, L_DZ: 0, L_PITCH: 0.15, L_ROLL: 0.55 },
  'charred-rifle': { S: 1.2, HIP_X: 0.17, HIP_Y: -0.2, HIP_Z: -0.4, ADS_DIST: 0.34, ADS_IN: 0.15, ADS_OUT: 0.11, BOB: 0.012, BOB_ADS: 0.15, KICK_Z: 0.02, KICK_PITCH: 0.06, KICK_DECAY: 11.5, HAND: 1.3,
    R_DX: 0.008, R_DY: -0.012, R_DZ: 0.012, R_PITCH: -0.35, R_ROLL: -0.45, L_DX: -0.012, L_DY: -0.034, L_DZ: 0.036, L_PITCH: -0.74, L_ROLL: -1.12 },
  repeater: { S: 1.18, HIP_X: 0.07, HIP_Y: -0.125, HIP_Z: -0.365, ADS_DIST: 0.33, ADS_IN: 0.09, ADS_OUT: 0.09, BOB: 0.008, BOB_ADS: 0.19, KICK_Z: 0.018, KICK_PITCH: 0.065, KICK_DECAY: 12.5, HAND: 0.94,
    R_DX: 0.026, R_DY: 0.036, R_DZ: 0.042, R_PITCH: -0.91, R_ROLL: -0.19, L_DX: -0.008, L_DY: 0.018, L_DZ: 0.036, L_PITCH: -0.58, L_ROLL: -0.69 },
  lance: { S: 1.2, HIP_X: 0.145, HIP_Y: -0.175, HIP_Z: -0.355, ADS_DIST: 0.34, ADS_IN: 0.15, ADS_OUT: 0.11, BOB: 0.006, BOB_ADS: 0.12, KICK_Z: 0.096, KICK_PITCH: 0.45, KICK_DECAY: 5.5, HAND: 1.36,
    R_DX: 0.002, R_DY: 0.044, R_DZ: 0.08, R_PITCH: -1.12, R_ROLL: 0.8, L_DX: -0.012, L_DY: -0.032, L_DZ: -0.032, L_PITCH: 1.34, L_ROLL: -2.17 },
  grinder: { S: 1.2, HIP_X: 0.145, HIP_Y: -0.175, HIP_Z: -0.355, ADS_DIST: 0.37, ADS_IN: 0.15, ADS_OUT: 0.11, BOB: 0.012, BOB_ADS: 0.15, KICK_Z: 0.05, KICK_PITCH: 0.12, KICK_DECAY: 14, HAND: 0.85,
    R_DX: 0.002, R_DY: 0.044, R_DZ: 0.08, R_PITCH: -1.12, R_ROLL: 0.8, L_DX: -0.012, L_DY: -0.032, L_DZ: -0.032, L_PITCH: 1.34, L_ROLL: -2.17 },
  // M266 bake (Alex 11-28 18:04, "done tuning the Twins": docs/looks/m266-2026-11-28/alex-twins-values.json, word for word). Still bench only.
  twins: { S: 0.55, HIP_X: 0.17, HIP_Y: -0.2, HIP_Z: -0.5, ADS_DIST: 0.34, ADS_IN: 0.15, ADS_OUT: 0.11, BOB: 0.012, BOB_ADS: 0.15, KICK_Z: 0.168, KICK_PITCH: 0.33, KICK_DECAY: 4.5, HAND: 1.05,
    R_DX: 0.02, R_DY: -0.014, R_DZ: 0.012, R_PITCH: -0.35, R_ROLL: -0.41, L_DX: -0.112, L_DY: 0, L_DZ: -0.004, L_PITCH: -1.12, L_ROLL: 0.52 },
}
/** LIVE numbers for the gun in hand: defaults, then the gun's baked tune, then this browser's tune for that gun. */
export const VM: GunTune = { ...GUN_DEFAULTS }
/** M148: a burst gun's rhythm on this browser (seconds between its rounds, and from its last round to the next burst), kept beside
 *  that gun's hand tune in GUN_TUNE_KEY. Absent = the gun's row. */
export interface Rhythm { BURST_GAP?: number; BURST_DELAY?: number; FIRE_INTERVAL?: number }
export const RHYTHM_KEYS = ['BURST_GAP', 'BURST_DELAY', 'FIRE_INTERVAL'] as const
/** M195: a gun's rhythm everyone fires (Alex's tuner pastes land here); this browser's dials sit on top. Absent = the gun's row.
 *  M197: a single-fire gun's dial is FIRE_INTERVAL (seconds between rounds); a burst gun's are BURST_GAP + BURST_DELAY. */
export const GUN_RHYTHM_BAKED: Readonly<Record<string, Rhythm>> = M265_RHYTHM   // M265: Alex's bench rhythm per gun (gunplay rows are sized on it)
const rhythmOf = (t: Rhythm | undefined): Rhythm => Object.fromEntries(RHYTHM_KEYS.filter(k => typeof t?.[k] === 'number').map(k => [k, t![k]]))
export const GUN_TUNE_KEY = 'open:gun-tune.v2'
export const GUN_TUNE_KEYS = Object.keys(GUN_DEFAULTS) as (keyof GunTune)[]
let holds: Record<string, Partial<GunTune>> = {}   // M149 preview only: how an UNTUNED gun's new model sits, under every baked / saved tune
let tuned: Record<string, Partial<GunTune> & Rhythm> = {}, curGun = ''
/** what a gun is WITHOUT this browser's moves (the tuner greys a value that matches it) */
export const defaultsFor = (id: string): GunTune => ({ ...GUN_DEFAULTS, ...(GUN_BAKED[id] ?? {}), ...(GUN_MODEL_FIT[id] ?? {}) })
function apply() {
  const t = { ...GUN_DEFAULTS, ...(holds[curGun] ?? {}), ...(GUN_BAKED[curGun] ?? {}), ...(GUN_MODEL_FIT[curGun] ?? {}), ...(tuned[curGun] ?? {}) }
  for (const k of GUN_TUNE_KEYS) VM[k] = typeof t[k] === 'number' && Number.isFinite(t[k]) ? t[k]! : GUN_DEFAULTS[k]
}
/** the gun in hand changed (fp-gun's step calls this; the tuner calls it when you pick a gun) */
export function selectGunTune(id: string): void { if (id === curGun) return; curGun = id; apply() }
export function loadGunTune(): void {
  try { const t = JSON.parse(localStorage.getItem(GUN_TUNE_KEY) ?? 'null'); tuned = t && typeof t === 'object' ? t : {} } catch { tuned = {} }
  apply()
}
export function setGunTune(patch: Partial<GunTune>): void {
  for (const k of GUN_TUNE_KEYS) if (typeof patch[k] === 'number') VM[k] = patch[k]!
  tuned[curGun] = { ...Object.fromEntries(GUN_TUNE_KEYS.map(k => [k, VM[k]])), ...rhythmOf(tuned[curGun]) }   // the rhythm stays with the hands
  try { localStorage.setItem(GUN_TUNE_KEY, JSON.stringify(tuned)) } catch { /* private window */ }
}
/** this gun back to everyone's numbers (its baked tune, else the defaults) */
export function resetGunTune(): void { delete tuned[curGun]; try { localStorage.setItem(GUN_TUNE_KEY, JSON.stringify(tuned)) } catch { /* */ } apply() }
let loaded = false
/** the gun as this browser fires it: its row, on the tuner's rhythm if one was dialled (gunplay withRhythm) */
export function dialedGun<G extends RangeGun>(g: G): G {
  if (!loaded && typeof localStorage !== 'undefined') { loaded = true; loadGunTune() }
  const t = { ...(GUN_RHYTHM_BAKED[g.id] ?? {}), ...rhythmOf(tuned[g.id]) }
  return g.burst > 1 ? withRhythm(g, t.BURST_GAP, t.BURST_DELAY) : withRhythm(g, undefined, t.FIRE_INTERVAL)
}
/** M197: a gun's rhythm with nobody's dials: its row under the baked rhythm (the tuner greys a dial that matches it) */
export const rhythmDefaultsFor = <G extends RangeGun>(g: G): G => { const t = GUN_RHYTHM_BAKED[g.id] ?? {}; return g.burst > 1 ? withRhythm(g, t.BURST_GAP, t.BURST_DELAY) : withRhythm(g, undefined, t.FIRE_INTERVAL) }
export function setRhythm(id: string, patch: Rhythm): void {
  tuned[id] = { ...(tuned[id] ?? {}), ...patch }
  try { localStorage.setItem(GUN_TUNE_KEY, JSON.stringify(tuned)) } catch { /* private window */ }
}
// the settle cue's clock: the cycle of the gun really firing (its sigil can change it); the combat layer says it per round
let cycle = 0
export const noteCycle = (fireCd: number): void => { cycle = fireCd }
/** M148: a burst gun's settle, 0..1: over the last SETTLE_S before it is ready again the gun comes home, with a small dip */
export const SETTLE_S = 0.14
export const settleAt = (sinceShot: number, fireCd: number): number => Math.max(0, Math.min(1, (sinceShot - (fireCd - SETTLE_S)) / SETTLE_S))
export const ADS_TIGHT = 0.6     // past this the cone is the sights' (gunplay ads)

// ── the models ──
const MODELS: Record<string, Model> = {
  // the sidearm: slide over a frame, a short barrel, the grip raked back
  SIDEARM: { parts: [box([0, 0.02, -0.07], [0.034, 0.034, 0.2]), box([0, -0.005, -0.06], [0.03, 0.022, 0.17], 'dark'), box([0, 0.02, -0.185], [0.016, 0.016, 0.03], 'metal'), box([0, -0.07, 0.01], [0.03, 0.11, 0.045], 'dark')],
    grip: [0, -0.07, 0.01], fore: [0, -0.1, 0.0], top: 0.037, sightZ: -0.04 },
  // the SMG: a stubby receiver, a magazine down the middle, a short stock
  SHORTBARREL: { parts: [box([0, 0, -0.1], [0.05, 0.065, 0.3]), box([0, 0.002, -0.3], [0.022, 0.022, 0.12], 'metal'), box([0, -0.085, -0.13], [0.03, 0.12, 0.04], 'dark'), box([0, -0.06, 0.03], [0.034, 0.1, 0.045], 'dark'), box([0, -0.01, 0.13], [0.03, 0.05, 0.16], 'dark')],
    grip: [0, -0.06, 0.03], fore: [0, -0.04, -0.2], top: 0.033, sightZ: -0.08 },
  // the long barrel: a long receiver, the barrel out front, a full stock
  LONGBARREL: { parts: [box([0, 0, -0.12], [0.05, 0.075, 0.42]), box([0, 0.006, -0.44], [0.024, 0.024, 0.26], 'metal'), box([0, -0.075, -0.1], [0.03, 0.1, 0.045], 'dark'), box([0, -0.06, 0.1], [0.034, 0.1, 0.045], 'dark'), box([0, -0.02, 0.27], [0.04, 0.09, 0.24], 'dark'), box([0, -0.03, -0.27], [0.046, 0.04, 0.16], 'dark')],
    grip: [0, -0.06, 0.1], fore: [0, -0.06, -0.26], top: 0.038, sightZ: -0.06 },
  // the breacher: a fat receiver, a pump under a wide barrel
  BREACHER: { parts: [box([0, 0, -0.12], [0.065, 0.085, 0.42]), box([0, 0.012, -0.44], [0.04, 0.04, 0.24], 'metal'), box([0, -0.045, -0.36], [0.05, 0.04, 0.18], 'dark'), box([0, -0.07, 0.1], [0.036, 0.11, 0.05], 'dark'), box([0, -0.02, 0.26], [0.045, 0.1, 0.22], 'dark')],
    grip: [0, -0.07, 0.1], fore: [0, -0.07, -0.36], top: 0.043, sightZ: -0.06 },
  // the reacher: the longest, a thin barrel, a cheek rest
  REACHER: { parts: [box([0, 0, -0.14], [0.046, 0.07, 0.5]), box([0, 0.004, -0.56], [0.018, 0.018, 0.36], 'metal'), box([0, -0.07, 0.12], [0.032, 0.1, 0.045], 'dark'), box([0, -0.015, 0.3], [0.04, 0.1, 0.26], 'dark'), box([0, 0.045, 0.28], [0.03, 0.02, 0.12], 'dark'), box([0, -0.03, -0.3], [0.04, 0.04, 0.18], 'dark')],
    grip: [0, -0.07, 0.12], fore: [0, -0.06, -0.3], top: 0.035, sightZ: -0.04 },
}
// Kael's Charred Rifle: a long barrel, burnt dark, with the charge seam lit along it (canon 11-15: single fire, short charge-up)
const CHARRED: Model = { ...MODELS.LONGBARREL, parts: [...MODELS.LONGBARREL.parts, box([0.026, 0.01, -0.2], [0.004, 0.012, 0.3], 'ember')] }
// M81 blockout preview (/shimmer/dev/gun-kit ONLY; nothing in the game calls it): a gun id drawn with a kit model (gun-kit.ts) instead
let preview: Record<string, Model> = {}, previewStamp = 0
export function previewGunModel(id: string, m: Model | null, hold?: Partial<GunTune>): void { if (m) preview = { ...preview, [id]: m }; else { const { [id]: _, ...rest } = preview; preview = rest } previewStamp++
  if (m && hold) holds = { ...holds, [id]: hold }; else { const { [id]: _h, ...rest } = holds; holds = rest }
  if (id === curGun) apply() }
// M81 s2: a kit gun (Backbone, Charred Rifle) draws its kit model with the keeper's FITTED sight (gun-fit.ts, saved in the loadout)
// M178 (Alex 11-25): every gun's default sight is a pair of IRONS (shared/irons.ts), cut into each body in its own style: the
// rear notch just behind where the old optic sat, the front post near the muzzle. One cached model per (body, sight).
const IRON_BACK = 0.06
const ironModels = new Map<string, Model>()
function withIrons(key: string, m: Model, optic: Optic, style: IronStyle): Model {
  const k = `${key}:${optic.id}`, had = ironModels.get(k); if (had) return had
  const ir = ironsFor(m.parts, m.sightZ + IRON_BACK, style)
  const out: Model = { ...m, parts: [...m.parts, ...ir.parts], sightZ: ir.rearZ, eye: ir.eye, optic: optic.id, post: [ir.eye, ir.frontZ] }
  ironModels.set(k, out); return out
}
/** the body a gun is drawn with when no kit model covers it */
const bodyOf = (g: Pick<RangeGun, 'id' | 'slot'>): [string, Model] => g.id === 'charred-rifle' ? ['charred', CHARRED] : MODELS[g.slot] ? [g.slot, MODELS[g.slot]] : ['LONGBARREL', MODELS.LONGBARREL]
/** M150 s4: the model the game draws for this gun today, ignoring any tuner preview (the tuner's Today / New strip shows both) */
// M152 LIVE (Alex 11-29): the open world draws the Twins as the bench does (dev/guns): the kit pair on its baked build, each gun
// placed by TWINS_PLACE_BAKED, the M268 aim offsets eased in with the rig's ADS in 1/20 steps (one cached model a step)
const twinsModels = new Map<number, Model>()
export function twinsModelAt(e: number): Model {
  let m = twinsModels.get(e)
  if (!m) { const b = gameBuild('twins'); m = placeTwins(builtModel('twins', null, b), twinsAt(TWINS_PLACE_BAKED, e), b.scale * b.width); twinsModels.set(e, m) }
  return m
}
// M150 s6 LIVE (Alex 11-29 "All 6 now"): the six range guns draw their family model (live-guns.ts) with the keeper's fitted sight and
// today's optic; `?guns=old` keeps the old models one cycle for the compare
const familyOf = (g: Pick<RangeGun, 'id' | 'slot' | 'optic'>): Model | null => !oldGuns() && isLiveFamily(g.id)
  ? liveModel(g.id, isKitGun(g.id) ? fittedSight(getLoadout(), g.id) : null, opticOf(g).id) : null
export const todayModelOf = (g: Pick<RangeGun, 'id' | 'slot' | 'optic'>): Model => g.id === 'twins' ? twinsModelAt(twinsAimBlend(adsT)) : familyOf(g) ?? fittedModel(getLoadout(), g.id) ?? (() => {
  const [k, m] = bodyOf(g), o = opticOf(g)
  return isIrons(o.id) ? withIrons(k, m, o, g.id === 'charred-rifle' ? 'crude' : 'clean') : m   // a gun row naming a better optic keeps the old optic build
})()
export const modelOf = (g: Pick<RangeGun, 'id' | 'slot' | 'optic'>): Model => preview[g.id] ?? todayModelOf(g)
/** the optic in hand: a model that carries its own sight (a kit model) names it; else the gun's */
const opticIn = (m: Model, g: RangeGun): Optic => (m.optic ? OPTICS[m.optic] : opticOf(g))

/** The sight line in the gun's own frame: centre of the optic's glass (where the dot is), above the receiver. */
export const sightOf = (m: Model, o: Optic) => ({ y: m.eye ?? m.top + (o.scoped ? 0.032 : 0.028), z: m.sightZ })
/** Where the gun group sits so its sight lies on the camera axis ADS_DIST ahead: the dot is dead centre by construction. */
export const adsPos = (m: Model, o: Optic) => { const s = sightOf(m, o); return [0, -s.y * VM.S, -VM.ADS_DIST * (m.adsK ?? 1) - s.z * VM.S] as const }

// ── the ADS store the page reads (zoom, look slow-down, the cone); M149 s2: no scope ring renders from it any more ──
let lastSight = { y: 0, z: 0 }   // the sight line in the gun's frame, as last aimed (the tuner check reads where it lands on screen)
let lastModel: Model | null = null   // M150 s6: the model in hand (__fpGun.model)
let lastPost: [number, number] | null = null   // M178: the front post's tip in the gun's frame, when the gun is on its irons
/** M152 LIVE: the gun of each recent round the rig kicked for ('l' / 'r' a Twin, '-' a single gun), newest last (__fpGun.hands) */
const firedHands: string[] = []
let adsT = 0, optic: Optic | null = null, look: SightLook | null = null, glow = 0
/** BETA M509: the lens pre-warm (on unless the url says ?lenswarm=0, the A/B for the check); runs = warms started (__fpGun.lensWarm) */
const WARM_LAYER = 30   // M509: the warm's own layer (no object in the game sets it)
export const LENS_WARM = { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('lenswarm') !== '0', runs: 0,
  dedupe: typeof location === 'undefined' || new URLSearchParams(location.search).get('lenswarm') !== '1',
  // s3: the warm under the arrival veil is OFF unless ?lensveil=1 (edesk run 2: all keys at once under the veil = A/B green but one
  // 4.9 s frame, the veil 11.4 s vs 6.0 s; 6 a frame (run 1) = only 3 veiled frames there, 6 of 46 warmed, veil +1.3 s)
  veil: typeof location !== 'undefined' && new URLSearchParams(location.search).get('lensveil') === '1' }   // s2: ?lenswarm=1 = s1's per-material queue (A/B)
export const fpGunAds = () => ({ t: adsT, optic })
// ★ BETA M509 s3 (hub call): warm the lens pipelines UNDER THE ARRIVAL VEIL, where a stall is invisible. s2's on-draw warm had to
// choose: drain fast (ADS clean, a ~1 s frame in the settle after the draw, edesk) or drain slow (the first ADS still caught the
// tail). The page (ather arrive()) raises LENS_VEIL while its veil is up; a keeper whose loadout has a lens gun gets the queue
// drained there at up to 6 cold pipelines a frame, and the veil waits for it (capped, LENS_VEIL_HOLD_MS past the stage settling).
// The on-draw warm stays, for keys the veil never saw (a zone mounted later, a gun fitted after the arrival); warmed keys stay warmed.
export const LENS_VEIL = newVeil()
/** the page's veil went up (a new zone is mounting under it) or came down */
export const setLensVeil = (on: boolean) => (on ? veilUp : veilDown)(LENS_VEIL, performance.now())
/** may the veil lift as far as the lens is concerned (lens-warm.ts veilMayLift); `settled` = the page's own pieces are in */
export const lensVeilIdle = (settled: boolean) => veilMayLift(LENS_VEIL, LENS_WARM.on && LENS_WARM.veil, settled, performance.now())
/** does the keeper carry a gun that draws the prism's lens (its model has an eyepiece: the 3x prism, any 2x/3x drawn as it) */
export function carriesLensGun(): boolean {
  try {
    const l = getLoadout()
    for (const id of new Set([l.primary, l.secondary, ...l.guns])) { const g = id && RANGE_GUNS.find(r => r.id === id); if (g && todayModelOf(g).lens) return true }
  } catch { /* a loadout that cannot build a model warms nothing */ }
  return false
}

function buildModel(m: Model, color: string, o: Optic, mats: Record<Part['c'], THREE.Material>, pair: boolean, flash: Record<'left' | 'right', THREE.MeshBasicMaterial>): THREE.Group {
  const g = new THREE.Group()
  if (pair && m.merge && m.parts.length > RIGHT_PARTS) {   // M269: the Twins as TWO guns (each kicks and flashes on its own shot)
    ;(mats.body as THREE.MeshStandardMaterial).color.set(color)
    const mz = twinMuzzles(m), piv = { right: m.grip, left: m.fore }, twins: Record<string, unknown> = {}
    for (const side of ['right', 'left'] as const) {
      const t = new THREE.Group(), sub = side === 'right' ? m.parts.slice(0, RIGHT_PARTS) : m.parts.slice(RIGHT_PARTS)
      for (const [c, geo] of modelGeometry({ ...m, parts: sub })) { const mesh = new THREE.Mesh(geo, mats[c]); mesh.renderOrder = ORDER; mesh.frustumCulled = false; t.add(mesh) }
      // the flash: a small additive star at THIS gun's muzzle, lit only for a beat after its own shot
      // its material is the component's own per side (render-audit 12-04: a new one per rebuild leaked two per aim step, ~40 per ADS cycle)
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.07), flash[side])
      fl.position.set(mz[side][0], mz[side][1], mz[side][2] - 0.02); fl.renderOrder = ORDER + 0.5; fl.frustumCulled = false; t.add(fl)
      g.add(t); twins[side] = { g: t, flash: fl, pivot: piv[side] }
    }
    g.userData.twins = twins
    g.scale.setScalar(VM.S)
    return g
  }
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, p: [number, number, number], r?: [number, number, number]) => {
    const mesh = new THREE.Mesh(geo, mat); mesh.position.set(...p); if (r) mesh.rotation.set(...r); mesh.renderOrder = ORDER; mesh.frustumCulled = false; g.add(mesh)
  }
  ;(mats.body as THREE.MeshStandardMaterial).color.set(color)
  if (m.merge) {   // M149: one mesh per colour; the crystal, its picture and its cuts draw over the metal in that order
    const over: Partial<Record<Part['c'], number>> = { glass: 0.1, lens: 0.1, view: 0.2, etch: 0.3, dot: 0.4 }
    for (const [c, geo] of modelGeometry(m)) { add(geo, mats[c], [0, 0, 0]); g.children[g.children.length - 1].renderOrder = ORDER + (over[c] ?? 0) }
    g.scale.setScalar(VM.S)
    return g
  }
  const HALF: [number, number, number] = [Math.PI / 2, 0, 0]
  for (const p of m.parts) {
    if (p.shape === 'cyl' || p.shape === 'tube') add(new THREE.CylinderGeometry(p.s[0] / 2, p.s[0] / 2, p.s[2], 14, 1, p.shape === 'tube'), mats[p.c], p.o, HALF)
    else if (p.shape === 'disc') add(p.c === 'dot' ? new THREE.PlaneGeometry(p.s[0], p.s[1]) : new THREE.CircleGeometry(p.s[0] / 2, 16), mats[p.c], p.o)
    else add(new THREE.BoxGeometry(...p.s), mats[p.c], p.o)
  }
  g.scale.setScalar(VM.S)
  if (m.eye != null) return g   // a kit model carries its own sight on its rail (gun-kit.ts)
  const s = sightOf(m, o)
  add(new THREE.BoxGeometry(0.022, 0.012, 0.05), mats.dark, [0, m.top + 0.004, s.z])   // the mount
  if (!o.scoped) {
    // the red dot: a short open tube, a tinted lens, the dot on the glass at the sight line
    add(new THREE.CylinderGeometry(0.019, 0.019, 0.034, 14, 1, true), mats.dark, [0, s.y, s.z], [Math.PI / 2, 0, 0])
    add(new THREE.CircleGeometry(0.017, 16), mats.glass, [0, s.y, s.z - 0.012])
    add(new THREE.PlaneGeometry(0.012, 0.012), mats.dot, [0, s.y, s.z - 0.0115])   // the etched mark, ON the glass
  } else {
    // a scope: the tube, the bells, the lenses
    add(new THREE.CylinderGeometry(0.014, 0.014, 0.13, 14), mats.dark, [0, s.y, s.z], [Math.PI / 2, 0, 0])
    add(new THREE.CylinderGeometry(0.02, 0.016, 0.03, 14), mats.dark, [0, s.y, s.z - 0.075], [Math.PI / 2, 0, 0])
    add(new THREE.CylinderGeometry(0.016, 0.019, 0.025, 14), mats.dark, [0, s.y, s.z + 0.07], [Math.PI / 2, 0, 0])
    add(new THREE.CircleGeometry(0.018, 16), mats.glass, [0, s.y, s.z - 0.091])
    add(new THREE.CircleGeometry(0.015, 16), mats.glass, [0, s.y, s.z + 0.083])   // the eyepiece
  }
  g.scale.setScalar(VM.S)
  return g
}

/** BETA M567 s1: re-bake a gun mitt when its finger moves change (all 0 = the shared cached bake of the gun's pose, today's mitt).
 *  The mitt's meshes carry userData.hpart (open-hands buildHand), so each part's geometry is swapped in place. */
function fingerMitt(g: THREE.Object3D, side: 1 | -1, base: 'grip' | 'cradle', s: Side, sigs: { R: string; L: string }, slot: 'R' | 'L') {
  const f = fingersOf(VM as unknown as Record<string, number>, s), sig = `${base}|${fingerSig(f)}`
  if (sigs[slot] === sig) return
  sigs[slot] = sig
  const frame = fpFrame(side, FP_MODEL_SIZE), own = !fingersZero(f), pose = fingeredPose(HAND_POSES[base], f)
  const h = own ? bakeHandPose(pose, frame) : bakeHand(base, frame, `fp${side}`)
  for (const o of g.children) {
    const m = o as THREE.Mesh, p = m.userData?.hpart as keyof typeof h | undefined; if (!m.isMesh || !p) continue
    const old = m.geometry; m.geometry = h[p] as THREE.BufferGeometry; if (old.userData.ownBake && old !== m.geometry) old.dispose()
    if (own) m.geometry.userData.ownBake = true
  }
  if (own) for (const k of Object.keys(h)) { const geo = h[k as keyof typeof h]; if (geo instanceof THREE.BufferGeometry && !g.children.some(c => (c as THREE.Mesh).geometry === geo)) geo.dispose() }   // the part this mitt does not draw (gem / ring)
  g.userData.fingerPose = pose; g.userData.fingerBase = base
}

export interface FpGunInput {
  gun: RangeGun | null    // what R has drawn (null = stowed: the rig hides)
  aiming: boolean         // right mouse / the phone's aim button held
  speed: number           // horizontal m/s, from the walker
  firedAt: number         // ms of the last round out (recoil)
  hand?: 'left' | 'right' // M269: a pair (the Twins): which gun that round left; only that gun kicks and flashes
  reloading: boolean      // drops you out of the sights
  charging?: number       // 0..1, a charged gun's build (the Charred Rifle): mana running, so the mark flares
  look?: SightLook        // override the owner's cut (tests); by default the keeper's own (sight-looks.ts) or the plain default
  runAt?: number          // M369: the sprint line (run-pose runAtFor); above it the gun drops to the low ready. Unset = never
  reload?: ReloadLink | null   // M369 s2: the reload running (combat layer: its gun, seconds left of total); the gun plays its reload pose
  now: number             // ms
}
export interface FpGunApi { step: (i: FpGunInput, dt: number) => void }

export const FpGun = forwardRef<FpGunApi>(function FpGun(_, ref) {
  const { camera, gl, scene } = useThree()
  const mats = useMemo(() => {
    const std = (color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, transparent: true, opacity: 1, ...extra })
    return {
      body: std('#888'), dark: std('#2a2622'), metal: std('#55524c', { roughness: 0.45, metalness: 0.4 }),
      ember: std('#ff7a2e', { emissive: new THREE.Color('#ff7a2e'), emissiveIntensity: 1.2 }),
      glass: new THREE.MeshBasicMaterial({ color: '#cfe8f2', transparent: true, opacity: 0.16, depthWrite: false }),   // ground Ather crystal
      dot: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }),   // the etching (map set per look)
      ...Object.fromEntries(Object.entries(KIT_MATS).map(([k, v]) => [k, std(v.color, v)])),   // M149: the new family (drawn by no gun yet)
      etch: new THREE.MeshBasicMaterial({ color: '#3a3f44', transparent: true, opacity: 0.75, depthWrite: false }),
      lens: std('#aebcc4', { roughness: 0.15 }),
      view: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    } as unknown as Record<Part['c'], THREE.Material>
  }, [])
  // M269: the Twins' muzzle flashes, one per gun (each fades on its own shot); shared across rebuilds, released with `mats`
  const flash = useMemo(() => {
    const flashMat = () => new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending })
    return { left: flashMat(), right: flashMat() }
  }, [])
  const rig = useMemo(() => {
    const root = new THREE.Group(), held = new THREE.Group()
    const sentinel = new THREE.Mesh(new THREE.PlaneGeometry(0.001, 0.001), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }))
    sentinel.renderOrder = ORDER - 1; sentinel.frustumCulled = false; sentinel.position.set(0, 0, -0.3)
    sentinel.onBeforeRender = (renderer) => renderer.clearDepth()
    const gem = new THREE.MeshStandardMaterial({ color: SEAT_COLOR, emissive: new THREE.Color(SEAT_COLOR), emissiveIntensity: 0.4, roughness: 0.3 })
    const R = buildHand(1, gem, undefined, 'grip'), L = buildHand(-1, null, undefined, 'grip')   // M513 s2: ?hands=model closes the mitts on the gun
    R.scale.setScalar(VM.HAND); L.scale.setScalar(VM.HAND)
    held.add(R, L); root.add(sentinel, held); root.visible = false
    return { root, held, R, L, gem, model: null as THREE.Group | null, key: '', fit: handsModelOn(), lPose: 'grip' as 'grip' | 'cradle', tint: '', fsig: { R: '', L: '' } }
  }, [])
  const keeperLook = useLook()
  useEffect(() => { const c = OPT.accent[keeperLook.accent]; rig.tint = c; tintMittens(rig.R, c); tintMittens(rig.L, c) }, [keeperLook.accent, rig])   // M29: the keeper's mittens hold the gun
  const st = useRef({ phase: 0, kick: 0, punch: 0, lastFired: -Infinity, kickL: 0, kickR: 0, atL: -Infinity, atR: -Infinity, run: 0 })
  const rl = useRef(newReloadState()), rlOut = useRef<ReloadPose>({ ...RELOAD_REST })   // M369 s2: the reload pose
  const markTex = useRef<{ key: string; tex: THREE.CanvasTexture | null }>({ key: '', tex: null })
  // M149: the prism's eyepiece. The scene once more through a narrow camera into a small texture, drawn inside the sight's own glass.
  // Built on first use, so a keeper with no prism never pays for it; nothing in the game carries one yet.
  const eye = useRef<{ rt: THREE.WebGLRenderTarget; cam: THREE.PerspectiveCamera } | null>(null)
  const lensCost = useRef({ ms: 0, calls: 0, tris: 0, px: 0 })
  const ensureEye = (m: Model | null) => {
    const [w, h] = m?.lens ?? [0.05, 0.043], px = Math.min(gl.domElement.width, gl.domElement.height) < 900 ? 256 : 448
    if (!eye.current) {
      eye.current = { rt: new THREE.WebGLRenderTarget(px, Math.round(px * h / w), { type: THREE.HalfFloatType, samples: 0 }), cam: new THREE.PerspectiveCamera() }
      const vm = mats.view as THREE.MeshBasicMaterial; vm.map = eye.current.rt.texture; vm.needsUpdate = true
    }
    if (eye.current.rt.width !== px) eye.current.rt.setSize(px, Math.round(px * h / w))
    return eye.current
  }
  // ★ BETA M509 (Alex 12-08: ADS at a far Hollow = a lag spike; edesk: a 3750 ms frame, +29 programs): the lens draws the scene into a
  // RENDER TARGET, and three.js gives every material a second shader program there (linear output, no tone mapping), so the FIRST time
  // the sights came up every material in the Wilds compiled inside that one frame. Pre-warm instead, while a lens gun is in hand and the
  // sights are down: the render-target variants compile a few objects a frame (a frame stops at its first new program, so the cost is
  // spread, never one stall), once on the draw and again whenever the screen gained programs (a new tile / Hollow kind = new materials).
  const warm = useRef({ q: [] as { o: THREE.Object3D; k: string }[], at: -1, chunk: 0, done: new Set<string>(), objs: 0, ms: 0, max: 0, hold: 0, last: 0, stale: false })
  /** veil = the page's arrival veil is up (s3): no hold, no hitch skip, 6 cold pipelines a frame; a stall there is never seen */
  /** s3: still drawn by this scene (a subtree unmounted whole keeps its parent links, so `parent` alone is not enough) */
  const inScene = (o: THREE.Object3D) => { let x: THREE.Object3D | null = o; while (x.parent) x = x.parent; return x === scene && o.visible }
  const warmLens = (m: Model | null, dt: number, veil = false) => {
    if (!LENS_WARM.on) return
    const W = warm.current, n0 = gl.info.programs?.length ?? 0, now = performance.now()
    // s2: let the gun's own draw (its programs, ~380 ms on the edesk) land first: no warm until the lens gun has been in hand 0.5 s
    // (edesk run 2: the first warm draw shared the draw's frame, 1117 ms)
    if (!veil) {
      if (now - W.last > 250) W.hold = 0
      W.last = now; W.hold += dt
      if (W.hold < 0.5) return
    }
    if (!W.q.length) {
      if (W.at === n0) { if (veil) LENS_VEIL.idle++; return }
      // s2: one object per PIPELINE (lensWarmKey: program x vertex layout x blend/depth state), not per material: s1's ~460 had 148
      // left at the first ADS on the edesk; keys already warmed stay warmed across re-queues (W.done)
      const props = (gl as unknown as { properties?: Parameters<typeof lensWarmKey>[1] }).properties ?? null
      W.objs = 0
      scene.traverseVisible(o => {   // s2: visible only, so a representative really draws (a hidden one would mark its key warm for nothing)
        const x = o as THREE.Mesh; if (!(x.isMesh || (o as THREE.Points).isPoints || (o as THREE.Line).isLine || (o as THREE.Sprite).isSprite) || !x.material) return
        if (o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) return   // a hook that acts (clears depth, ...) is not drawn out of turn
        W.objs++
        const k = LENS_WARM.dedupe ? lensWarmKey(o, props) : `${(Array.isArray(x.material) ? x.material : [x.material]).map(t => t.uuid).join(',')}:${(o as THREE.InstancedMesh).isInstancedMesh ? 1 : 0}${(o as THREE.SkinnedMesh).isSkinnedMesh ? 1 : 0}${x.morphTargetInfluences ? 1 : 0}`
        if (!W.done.has(k)) { W.done.add(k); W.q.push({ o, k }) }
      })
      LENS_WARM.runs++
    }
    // A program alone was not enough (edesk after-runs 1+2: +0 programs at the first ADS, still a 3.2 s frame): the driver builds the
    // pipeline for a shader x the target's format (RGBA16F) on its first DRAW. So the warm DRAWS: a few queued objects a frame into the
    // lens target, picked out by a spare layer (the scene's lights join it, so the light count and the program are the lens's own).
    // s2: never stack a warm draw on a frame that hitched for another reason; a hitch the last warm draw made itself does not count
    // (edesk run 3: skipping after our own ~300 ms draws halved the drain, 45 of 64 left at the first ADS)
    if (!veil && dt - W.ms / 1000 > 0.2) { W.chunk = 0; W.ms = 0; return }
    if (veil) LENS_VEIL.idle = 0
    const { rt, cam } = ensureEye(m), main = camera as THREE.PerspectiveCamera
    cam.position.copy(main.position); cam.quaternion.copy(main.quaternion); cam.near = main.near; cam.far = main.far; cam.updateProjectionMatrix(); cam.updateMatrixWorld()
    cam.layers.set(WARM_LAYER)
    const pick: { o: THREE.Object3D; fc: boolean }[] = []
    // how many a frame: +1 while frames stay quick (at most 6), back to 1 after a slow one (a cold pipeline costs ~100 ms on the edesk, a warm one ~0)
    // s2: every queued key is now a NEW pipeline (no cheap repeats left in the queue), so start at 1 and grow only while the last warm
    // draw itself was cheap (edesk s2 run 1: starting at 4-5 cold ones put a 1333 ms frame on the gun draw, s1 was 517)
    // s2 run 4: growing to 6 while the warm draw's CPU time read cheap still put a 1083 ms frame in the settle (the driver's build lands a
    // frame or two later, so the CPU time cannot see it): ONE cold pipeline a frame, flat (64 keys ~ 3-4 s on the edesk)
    // s3: under the veil EVERY queued key at once (its stall is behind the veil). Edesk run 1 paced 6 a frame: the veiled frames
    // there are ~2 s each (staged mounts + the zone's compile), 3 veiled frames warmed 6 of 46 keys and the first ADS kept +17
    W.chunk = veil ? Infinity : 1   // s1 run 4: doubling to 64 put ~20 cold ones in ONE warm frame (2217 ms)
    while (W.q.length && pick.length < W.chunk) { const { o, k } = W.q.shift()!; if (!inScene(o)) { W.done.delete(k); W.stale = true } else { pick.push({ o, fc: o.frustumCulled }); o.layers.enable(WARM_LAYER); o.frustumCulled = false } }
    if (veil) LENS_VEIL.warmed += pick.length
    const lights: THREE.Object3D[] = []
    if (pick.length) scene.traverse(o => { if ((o as THREE.Light).isLight && o.layers.test(main.layers)) { lights.push(o); o.layers.enable(WARM_LAYER) } })
    const was = gl.getRenderTarget(), shadows = gl.shadowMap.autoUpdate
    try {
      const t0 = performance.now()
      if (pick.length) { gl.shadowMap.autoUpdate = false; gl.setRenderTarget(rt); gl.render(scene, cam) }
      W.ms = performance.now() - t0; W.max = Math.max(W.max, W.ms)
    } finally {
      gl.setRenderTarget(was); gl.shadowMap.autoUpdate = shadows
      for (const { o, fc } of pick) { o.layers.disable(WARM_LAYER); o.frustumCulled = fc }
      for (const o of lights) o.layers.disable(WARM_LAYER)
    }
    // s3: a key whose representative left the scene was un-done above; refill on the next frame even with no new program (edesk run 1:
    // 18 of 46 keys dropped that way and never re-queued, the first ADS still compiled +17)
    if (!W.q.length) { W.at = W.stale ? -1 : gl.info.programs?.length ?? 0; W.stale = false }
  }
  // s3: under the arrival veil (LENS_VEIL, set by the page), drain the lens warm for a keeper who carries a lens gun
  useFrame((_, dt) => {
    if (!LENS_VEIL.on || !LENS_WARM.on || !LENS_WARM.veil) return
    if (LENS_VEIL.owns === null) LENS_VEIL.owns = carriesLensGun()
    if (!LENS_VEIL.owns) return
    LENS_VEIL.frames++
    warmLens(null, dt, true)
  })
  const drawLens = (m: Model, o: Optic, dt: number) => {
    const vm = mats.view as THREE.MeshBasicMaterial
    const a = m.lens ? Math.max(0, (adsT - 0.55) / 0.45) : 0
    vm.opacity = a; if (!m.lens) return
    if (!a) { if (adsT === 0) warmLens(m, dt); return }
    const [w, h] = m.lens
    const { rt, cam } = ensureEye(m), main = camera as THREE.PerspectiveCamera
    cam.position.copy(main.position); cam.quaternion.copy(main.quaternion)
    // the punch-in already shows `view` of it, so the glass adds the rest: a true 3x against the keeper's own view
    cam.near = main.near; cam.far = main.far; cam.layers.mask = main.layers.mask; cam.aspect = w / h
    cam.fov = lensFov(h * VM.S, VM.ADS_DIST * (m.adsK ?? 1), o.mag / (o.view ?? 1)); cam.updateProjectionMatrix(); cam.updateMatrixWorld()
    const t0 = performance.now(), shadows = gl.shadowMap.autoUpdate, was = gl.getRenderTarget(), vis = rig.root.visible, c0 = gl.info.render.calls, auto = gl.info.autoReset
    rig.root.visible = false; gl.shadowMap.autoUpdate = false
    if (auto) gl.info.reset()
    const base = auto ? 0 : c0, tb = auto ? 0 : gl.info.render.triangles
    gl.info.autoReset = false
    gl.setRenderTarget(rt); gl.clear(); gl.render(scene, cam); gl.setRenderTarget(was)
    gl.info.autoReset = auto
    lensCost.current = { ms: performance.now() - t0, calls: gl.info.render.calls - base, tris: gl.info.render.triangles - tb, px: rt.width * rt.height }
    gl.shadowMap.autoUpdate = shadows; rig.root.visible = vis
  }
  const setMark = (lk: SightLook, fine: boolean) => {
    const key = `${lk.mark}:${lk.tint}${fine ? ':fine' : ''}`; if (markTex.current.key === key || typeof document === 'undefined') return
    const c = document.createElement('canvas'); const px = fine ? 128 : 64; c.width = c.height = px
    const ctx = c.getContext('2d'); if (!ctx) return
    drawMark(ctx, lk.mark, px, TINTS[lk.tint].hex, fine ? 0.022 : 0.045)
    markTex.current.tex?.dispose(); const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace
    markTex.current = { key, tex }; const m = mats.dot as THREE.MeshBasicMaterial; m.map = tex; m.needsUpdate = true
  }
  useImperativeHandle(ref, () => ({
    step: (i, dt) => {
      rig.gem.emissiveIntensity = 0.4 + 2.2 * gemGlow(performance.now() / 1000); rig.gem.emissive.set(gemTalk() ? GEM_TALK_COLOR : SEAT_COLOR)   // M521: Morel speaking
      const d = Math.min(dt, 0.1), s = st.current
      if (!i.gun) { adsT = Math.max(0, adsT - d / VM.ADS_OUT); s.run = 0; stepReload(rl.current, '', null, d); rlOut.current = { ...RELOAD_REST }; optic = null; glow = 0; rig.root.visible = false; return }
      selectGunTune(i.gun.id)   // this gun's own tune (per gun since 11-19)
      const m = modelOf(i.gun), o = opticIn(m, i.gun)
      // (re)build when the gun changes
      const fs = preview[i.gun.id] ? null : fittedSight(getLoadout(), i.gun.id)   // M81 s2: two sights can share an optic (hood / lens)
      const key = `${i.gun.id}:${o.id}${preview[i.gun.id] ? `:p${previewStamp}` : fs ? `:s${fs}` : i.gun.id === 'twins' ? `:a${twinsAimBlend(adsT)}` : ''}`   // M152 LIVE: the pair's aim step
      if (rig.key !== key) {
        if (rig.model) { rig.held.remove(rig.model); rig.model.traverse(x => { if (x instanceof THREE.Mesh) x.geometry.dispose() }) }
        rig.model = buildModel(m, i.gun.color, o, mats, !!i.gun.pair, flash); rig.held.add(rig.model); rig.key = key
        // s7: the left mitt's pose follows the gun's support role (a cradle is an open cup, the side grip a fist): rebuild its mesh
        const lPose = rig.fit && supportRole(i.gun.id, !!i.gun.pair) === 'cradle' ? 'cradle' : 'grip'
        if (rig.lPose !== lPose) {
          const nl = buildHand(-1, null, undefined, lPose)
          rig.L.traverse(x => { if (x instanceof THREE.Mesh) { (x.material as THREE.Material).dispose(); if (x.geometry.userData.ownBake) x.geometry.dispose() } })   // M567: an own finger bake goes with it; the baked geometry is shared (bakeHand's cache): never disposed
          rig.L.clear(); rig.L.add(...nl.children); rig.lPose = lPose; rig.L.userData.handModel = lPose; rig.fsig.L = ''   // the __handsModel probe reads the group's pose
          if (rig.tint) tintMittens(rig.L, rig.tint)
        }
      }
      // the gloves on the gun (every frame, so the tuner moves them): the right fist wraps the grip from behind and below, the
      // left cups the foregrip, both under the sight line, never over it
      rig.model!.scale.setScalar(VM.S)
      if (rig.fit) {   // ★ BETA M513 s3 (?hands=model): the modelled mitts close on THIS gun: the fist's hole on its grip / foregrip point
        const S = VM.S, size = FP_MODEL_SIZE * VM.MH, A = (p: readonly number[]) => [p[0] * S, p[1] * S, p[2] * S] as const
        gripPlace(1, 'trigger', A(m.grip), size, [VM.MR_DX, VM.MR_DY, VM.MR_DZ, VM.MR_PITCH, VM.MR_YAW, VM.MR_ROLL], rig.R.position, rig.R.quaternion)
        // a pair (the Twins): the left mitt is a second trigger hand, on the left gun's grip (the oval tune's L offset finds it)
        //   (the right hand's fit, mirrored across x: the left group = mirror x R x mirror, so q -> (x, -y, -z, w))
        if (i.gun.pair) {
          gripPlace(1, 'trigger', [-(m.grip[0] * S + VM.L_DX), m.grip[1] * S, m.grip[2] * S], size, [VM.MR_DX, VM.MR_DY, VM.MR_DZ, VM.MR_PITCH, VM.MR_YAW, VM.MR_ROLL], rig.L.position, rig.L.quaternion)
          rig.L.position.x *= -1; rig.L.quaternion.set(rig.L.quaternion.x, -rig.L.quaternion.y, -rig.L.quaternion.z, rig.L.quaternion.w)
        } else if (rig.lPose === 'cradle') gripPlace(-1, 'cradle', A(m.fore), size, [VM.ML_DX, VM.ML_DY, VM.ML_DZ, VM.ML_PITCH, VM.ML_YAW, VM.ML_ROLL], rig.L.position, rig.L.quaternion)   // s7: palm up under the fore-end
        else gripPlace(-1, 'support', A([m.fore[0] - halfWidthAt(m.parts, m.fore), m.fore[1], m.fore[2]]), size, [VM.ML_DX, VM.ML_DY, VM.ML_DZ, VM.ML_PITCH, VM.ML_YAW, VM.ML_ROLL], rig.L.position, rig.L.quaternion)
        rig.R.scale.setScalar(VM.MH); rig.L.scale.setScalar(VM.MH)
        fingerMitt(rig.R, 1, 'grip', 'MR', rig.fsig, 'R'); fingerMitt(rig.L, -1, rig.lPose, 'ML', rig.fsig, 'L')   // M567 s1: the tune's finger moves
      } else {
        rig.R.scale.setScalar(VM.HAND); rig.L.scale.setScalar(VM.HAND)
        rig.R.position.set(m.grip[0] * VM.S + VM.R_DX, m.grip[1] * VM.S + VM.R_DY, m.grip[2] * VM.S + VM.R_DZ); rig.R.rotation.set(VM.R_PITCH, 0, VM.R_ROLL)
        rig.L.position.set(m.fore[0] * VM.S + VM.L_DX, m.fore[1] * VM.S + VM.L_DY, m.fore[2] * VM.S + VM.L_DZ); rig.L.rotation.set(VM.L_PITCH, 0, VM.L_ROLL)
      }
      // the sights: ease in / out; reloading drops you out
      const aiming = i.aiming && !i.reloading
      adsT = Math.max(0, Math.min(1, adsT + (aiming ? d / VM.ADS_IN : -d / VM.ADS_OUT)))
      look = i.look ?? lookFor(getSightLooks(), i.gun.id, o.scoped || m.cut === 'cross'); setMark(look, !!m.lens)   // the keeper's own cut (Character tab), else the plain default
      // the etching lights faintly while mana runs through a drawn gun, and flares as a round leaves or a charge builds
      glow = markGlow(true, i.now, i.firedAt, i.charging ?? 0); (mats.dot as THREE.MeshBasicMaterial).opacity = glow
      optic = o
      lastSight = { y: sightOf(m, o).y, z: sightOf(m, o).z }; lastPost = m.post ?? null
      lastModel = m
      // recoil: a fresh round kicks, then it springs home
      type Twin = { g: THREE.Group; flash: THREE.Mesh; pivot: [number, number, number] }
      const tw = rig.model?.userData.twins as { left: Twin; right: Twin } | undefined
      if (i.firedAt > s.lastFired) {
        s.lastFired = i.firedAt; firedHands.push(i.hand ? i.hand[0] : '-'); if (firedHands.length > 24) firedHands.shift()   // M152 LIVE: the checks read __fpGun.hands()
        // M269: the Twins alternate: the round's own gun kicks (and flashes), the other holds still; the rig itself does not kick
        if (tw && i.hand) { if (i.hand === 'left') { s.kickL = Math.min(1.5, s.kickL + 1); s.atL = i.firedAt } else { s.kickR = Math.min(1.5, s.kickR + 1); s.atR = i.firedAt } }
        else s.kick = Math.min(1.5, s.kick + 1)
        if (i.gun.burst > 1) s.punch = 1
      }
      s.kick *= Math.exp(-VM.KICK_DECAY * d); s.kickL *= Math.exp(-VM.KICK_DECAY * d); s.kickR *= Math.exp(-VM.KICK_DECAY * d)
      if (tw) for (const [side, k, at, glove] of [['left', s.kickL, s.atL, rig.L], ['right', s.kickR, s.atR, rig.R]] as const) {
        // back and up about that gun's own grip (model units: the group is scaled by VM.S), its glove riding with it
        const t = tw[side], a = k * VM.KICK_PITCH + rlOut.current.brk * (side === 'left' ? 1 : 0.92), p = t.pivot, kz = k * VM.KICK_Z / VM.S, ca = Math.cos(a), sa = Math.sin(a)
        t.g.rotation.set(a, 0, 0)
        t.g.position.set(0, p[1] - (p[1] * ca - p[2] * sa), p[2] - (p[1] * sa + p[2] * ca) + kz)
        ;(t.flash.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - (i.now - at) / 70)
        glove.position.z += k * VM.KICK_Z; glove.rotation.x += a
        if (rlOut.current.brk) { const gy = glove.position.y - p[1] * VM.S, gz = glove.position.z - p[2] * VM.S, cb = Math.cos(rlOut.current.brk), sb = Math.sin(rlOut.current.brk); glove.position.y = p[1] * VM.S + gy * cb - gz * sb; glove.position.z = p[2] * VM.S + gy * sb + gz * cb }   // M369 s2: the glove rides the break
      }
      // M148: a burst gun's rounds 0.09 s apart read as one shove on a slow spring, so each round also snaps (gone before the next),
      // and just before it is ready the gun comes home with a small dip: the beat a player times the next burst on
      s.punch *= Math.exp(-30 * d)
      let dip = 0
      if (i.gun.burst > 1) {
        const set = settleAt((i.now - i.firedAt) / 1000, cycle || i.gun.fireCd)
        if (set > 0) { s.kick *= 1 - set; dip = set < 1 ? Math.sin(set * Math.PI) : 0 }
      }
      // the run's bob, damped in the sights
      s.phase += d * (4 + i.speed * 1.4)
      const bob = VM.BOB * Math.min(1, i.speed / 4) * (1 - adsT * (1 - VM.BOB_ADS))
      const e = adsT * adsT * (3 - 2 * adsT)   // smoothstep: the gun glides up, it does not slide linearly
      const a = adsPos(m, o)
      rig.held.position.set(
        VM.HIP_X + (a[0] - VM.HIP_X) * e + Math.cos(s.phase) * bob,
        VM.HIP_Y + (a[1] - VM.HIP_Y) * e + Math.abs(Math.sin(s.phase)) * bob - dip * 0.012 * (1 - 0.6 * e),
        VM.HIP_Z + (a[2] - VM.HIP_Z) * e + (s.kick * VM.KICK_Z + s.punch * 0.03) * (1 - 0.6 * e))
      rig.held.rotation.set((s.kick * VM.KICK_PITCH + s.punch * 0.05) * (1 - 0.5 * e), 0, 0)
      // M369: the RUN POSE. Sprinting drops the gun to a low ready against the body (muzzle down and across); aiming or a fresh round
      // snaps it up (run-pose.ts). Smoothstepped, and faded out by the sights so ADS always wins.
      s.run = i.runAt === undefined ? 0 : stepRunPose(s.run, { speed: i.speed, runAt: i.runAt, aiming: i.aiming, firedAgoMs: i.now - i.firedAt }, d)
      const rp = s.run * s.run * (3 - 2 * s.run) * (1 - e)
      if (rp > 0) {
        rig.held.position.x += RUN_POSE.DX * rp; rig.held.position.y += RUN_POSE.DY * rp; rig.held.position.z += RUN_POSE.DZ * rp
        rig.held.rotation.set(rig.held.rotation.x + RUN_POSE.PITCH * rp, RUN_POSE.YAW * rp, RUN_POSE.ROLL * rp)
      }
      // M369 s2: the RELOAD POSE (reload-pose.ts): the gun's own reload track at the combat layer's progress, eased home on a swap or an
      // early stop, and faded under the run pose (a sprint hands the gun to the low ready). Applied after the kick so a round never
      // fights it; the Twins' break rides their own groups next frame (rlOut).
      stepReload(rl.current, i.gun.id, i.reload, d)
      const rlp = appliedReload(rl.current, rp); rlOut.current = rlp
      if (rl.current.w > 0) {
        rig.held.position.x += rlp.dx; rig.held.position.y += rlp.dy; rig.held.position.z += rlp.dz
        rig.held.rotation.set(rig.held.rotation.x + rlp.pitch, rig.held.rotation.y + rlp.yaw, rig.held.rotation.z + rlp.roll)
        if (!tw) { rig.L.position.x += rlp.lx; rig.L.position.y += rlp.ly; rig.L.position.z += rlp.lz; rig.R.position.x += rlp.rx; rig.R.position.y += rlp.ry; rig.R.position.z += rlp.rz }
      }
      rig.root.position.copy(camera.position); rig.root.quaternion.copy(camera.quaternion)   // this frame's camera
      if (m.lens) drawLens(m, o, dt)
      rig.root.visible = true   // M149 s2: no scope ring takes the screen; the gun stays in view at every ADS
    },
  }), [camera, rig, mats, flash])
  useEffect(() => { loadGunTune() }, [])   // this browser's tune from /shimmer/dev/guns
  useEffect(() => {
    ;(window as unknown as { __fpGun?: unknown }).__fpGun = { ads: () => adsT, optic: () => optic?.id ?? null, shown: () => rig.root.visible, key: () => rig.key, mark: () => (look ? `${look.mark}:${look.tint}` : null), glow: () => glow, kick: () => st.current.punch, hands: () => firedHands.join(''), model: () => { let tris = 0, draws = 0; rig.model?.traverse(x => { if (x instanceof THREE.Mesh && x.visible) { draws++; tris += (x.geometry.index ? x.geometry.index.count : x.geometry.attributes.position.count) / 3 } })
      return lastModel && rig.root.visible !== undefined ? { family: isFamilyModel(lastModel), old: oldGuns(), parts: lastModel.parts.length, tris: Math.round(tris), draws } : null }, twins: () => { const tw = rig.model?.userData.twins as Record<'left' | 'right', { flash: THREE.Mesh }> | undefined; if (!tw) return null; const scr = (o: THREE.Object3D) => { const v = new THREE.Vector3(); o.getWorldPosition(v); v.project(camera); return [Math.round(v.x * 1e3) / 1e3, Math.round(v.y * 1e3) / 1e3] }; const op = (o: THREE.Mesh) => Math.round((o.material as THREE.MeshBasicMaterial).opacity * 100) / 100; return { kick: { left: st.current.kickL, right: st.current.kickR }, at: { left: st.current.atL, right: st.current.atR }, flash: { left: op(tw.left.flash), right: op(tw.right.flash) }, muzzle: { left: scr(tw.left.flash), right: scr(tw.right.flash) }, rigKick: st.current.kick } },   /* M269 */ twinsRunes: () => twinRunes(sigilOf(getLoadout(), 'twins').runes),   /* M152 s2: the pair's one core, rune 1 left, rune 2 right */ aimStep: () => twinsAimBlend(adsT), run: () => st.current.run,   /* M369: the run pose, 0 up .. 1 low ready */ reload: () => ({ gun: rl.current.gun, style: rl.current.gun ? styleOf(rl.current.gun) : null, u: Math.round(rl.current.u * 1e3) / 1e3, w: Math.round(rl.current.w * 1e3) / 1e3, mag: Math.round(poseMag(rlOut.current) * 1e4) / 1e4, held: rig.held.rotation.toArray().slice(0, 3), L: rig.L.position.toArray(), R: rig.R.position.toArray() }),   /* M369 s2: the reload pose */ lens: () => lensCost.current, lensWarm: () => ({ ...LENS_WARM, at: warm.current.at, left: warm.current.q.length, keys: warm.current.done.size, objs: warm.current.objs, maxMs: Math.round(warm.current.max), veil: { on: LENS_VEIL.on, owns: LENS_VEIL.owns, warmed: LENS_VEIL.warmed, last: LENS_VEIL.last } }), ...(process.env.NODE_ENV !== 'production' ? { preview: previewGunModel, info: () => ({ ...gl.info.render }), matShow: (k: Part['c'], v: boolean) => { mats[k].visible = v } } : {}), pos: () => rig.held.position.toArray(), aim: () => { const v = new THREE.Vector3(0, lastSight.y, lastSight.z); rig.model?.localToWorld(v); v.project(camera); return [v.x, v.y] }, post: () => { if (!lastPost || !rig.model) return null; const v = new THREE.Vector3(0, lastPost[0], lastPost[1]); rig.model.localToWorld(v); v.project(camera); return [v.x, v.y] }, irons: () => isIrons(optic?.id), vm: () => ({ ...VM }),
      /* BETA M513 s3: where the mitts + the gun's grip / foregrip land on screen (NDC, -1..1), the grip checks read it */
      mitts: () => { if (!rig.model || !lastModel) return null; const scr = (v: THREE.Vector3) => { v.project(camera); return [Math.round(v.x * 1e3) / 1e3, Math.round(v.y * 1e3) / 1e3] }
        const at = (o: THREE.Object3D) => scr(o.getWorldPosition(new THREE.Vector3())), pt = (q: readonly number[]) => scr(rig.model!.localToWorld(new THREE.Vector3(q[0], q[1], q[2])))
        return { model: rig.fit, lPose: rig.lPose, R: at(rig.R), L: at(rig.L), grip: pt(lastModel.grip), fore: pt(lastModel.fore) } },
      /** M567 s1 (checks): each mitt's posed finger angles (deg, hand-model HandPose) + the thumb tip's distance off the index tip (model units) */
      fingers: () => { const one = (g: THREE.Object3D) => { const p = g.userData.fingerPose as HandPose | undefined; return p ? { pose: p, thumbGap: Math.round(tipOf(p, 'thumb').distanceTo(tipOf(p, 'index')) * 1e4) / 1e4, base: g.userData.fingerBase } : null }
        return rig.fit ? { R: one(rig.R), L: one(rig.L) } : null },
      /** M513 s4 (checks): draw the mitts or not, so a check can diff two frames and read the mitts' own pixels */
      mittsShow: (v: boolean) => { rig.R.visible = v; rig.L.visible = v },
      /** M513 s8 (checks): where the support mitt's LEATHER sits against the gun, in the gun's own frame (model units, -Z = the muzzle):
       *  under = share of its vertices with gun straight above them (a ray up the gun's +Y hits it), below = share under the gun's
       *  underside at the mitt's middle, fwd = the mitt's middle along the gun from the sigil core's collar (0, the brass drum under
       *  the receiver) to the muzzle (1), onScreen = share of its vertices inside the frame */
      cradle: () => { if (!rig.model || !lastModel) return null
        rig.root.updateMatrixWorld(true)
        const inv = new THREE.Matrix4().copy(rig.model.matrixWorld).invert(), v = new THREE.Vector3(), w = new THREE.Vector3(), pts: THREE.Vector3[] = []
        let on = 0
        rig.L.traverseVisible(x => { if (!(x instanceof THREE.Mesh) || !(x.material as THREE.Material).userData?.leather) return
          const pos = x.geometry.attributes.position
          for (let k = 0; k < pos.count; k++) { v.fromBufferAttribute(pos, k); x.localToWorld(v); w.copy(v).project(camera); if (Math.abs(w.x) <= 1 && Math.abs(w.y) <= 1) on++; pts.push(v.clone().applyMatrix4(inv)) } })
        if (!pts.length) return { lPose: rig.lPose, n: 0 }
        const meshes: THREE.Object3D[] = []; rig.model.traverseVisible(x => { if (x instanceof THREE.Mesh) meshes.push(x) })
        const ray = new THREE.Raycaster(), up = new THREE.Vector3(0, 1, 0).transformDirection(rig.model.matrixWorld)
        const hitUp = (p: THREE.Vector3) => { ray.set(rig.model!.localToWorld(p.clone()), up); ray.far = 10; const h = ray.intersectObjects(meshes, false)[0]; return h ? rig.model!.worldToLocal(h.point.clone()) : null }
        const c = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / pts.length)
        let under = 0; for (const p of pts) if (hitUp(p)) under++
        const belly = hitUp(new THREE.Vector3(c.x, -1, c.z)), bellyY = belly ? belly.y : null
        const below = bellyY === null ? 0 : pts.filter(p => p.y < bellyY - 0.004).length
        const cores = lastModel.parts.filter(p => p.c === 'core'), drumZ = cores.length ? cores.reduce((a, p) => a + p.o[2], 0) / cores.length : lastModel.grip[2]
        let muzzleZ = 0; rig.model.traverseVisible(x => { if (!(x instanceof THREE.Mesh)) return; x.geometry.computeBoundingBox(); const b = x.geometry.boundingBox!; muzzleZ = Math.min(muzzleZ, b.min.z) })
        const palm = new THREE.Vector3(0, -1, 0).transformDirection(fpFrame(-1, 1)).transformDirection(rig.L.matrixWorld).transformDirection(inv)   // the palm's normal (hand model -Y) in the gun's frame
        const r3 = (q: number) => Math.round(q * 1e3) / 1e3
        return { lPose: rig.lPose, n: pts.length, palmUp: r3(palm.y), under: r3(under / pts.length), below: r3(below / pts.length), onScreen: r3(on / pts.length), fwd: r3((drumZ - c.z) / (drumZ - muzzleZ)),
          mid: [r3(c.x), r3(c.y), r3(c.z)], bellyY: bellyY === null ? null : r3(bellyY), drumZ: r3(drumZ), muzzleZ: r3(muzzleZ), lowY: r3(Math.min(...pts.map(p => p.y))), eye: camera.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv).toArray().map(r3) } },
      /** M513 s5 (checks): what reaches the screen's bottom band (NDC y in [-1, -1 + band]): per mesh, how many of its vertices land
       *  there, its top on screen, and their box (min z,y .. max z,y) in the gun's own frame (a merged colour mesh: the box says WHICH part) */
      edge: (band = 0.1) => { const o: { who: string; what: string; n: number; off: number; cross: number; crossTop: number; slivers: number[]; top: number; local: number[]; offLocal: number[] }[] = [], v = new THREE.Vector3(), w = new THREE.Vector3()
        const matKey = (mt: unknown) => (Object.keys(mats) as Part['c'][]).find(k => mats[k] === mt) ?? 'other'
        for (const [who, g] of [['gun', rig.model], ['R', rig.R], ['L', rig.L]] as const) g?.traverseVisible(x => { if (!(x instanceof THREE.Mesh)) return
          const pos = x.geometry.attributes.position, b = [9, 9, -9, -9], ob = [9, 9, -9, -9]; let n = 0, off = 0, top = -9   // M513 probe: off = vertices past the BOTTOM edge (in front of the eye, inside the side edges)
          const ys = new Float32Array(pos.count)   // per vertex: its screen y, NaN when outside the side edges / behind the eye
          for (let k = 0; k < pos.count; k++) { v.fromBufferAttribute(pos, k); x.localToWorld(v); w.copy(v).project(camera); ys[k] = Math.abs(w.x) <= 1 && w.z < 1 ? w.y : NaN; if (Math.abs(w.x) <= 1 && w.y < -1 && w.z < 1) { off++; if (rig.model) { w.copy(v); rig.model.worldToLocal(w); ob[0] = Math.min(ob[0], w.z); ob[1] = Math.min(ob[1], w.y); ob[2] = Math.max(ob[2], w.z); ob[3] = Math.max(ob[3], w.y) } continue } if (Math.abs(w.x) > 1 || w.y < -1) continue; top = Math.max(top, w.y)
            if (w.y > -1 + band) continue; n++; if (rig.model) { rig.model.worldToLocal(v); b[0] = Math.min(b[0], v.z); b[1] = Math.min(b[1], v.y); b[2] = Math.max(b[2], v.z); b[3] = Math.max(b[3], v.y) } }
          // crossing triangles: one corner past the bottom edge, one on screen; crossTop = the highest on-screen corner among them (a low
          //   crossTop = a sliver poking in over the edge, a high one = a piece that runs off the frame)
          let cross = 0, crossTop = -9; const ix = x.geometry.index, nt = (ix ? ix.count : pos.count) / 3
          if (off) for (let t = 0; t < nt; t++) { let lo = false, hi = -9
            for (let c = 0; c < 3; c++) { const y = ys[ix ? ix.getX(t * 3 + c) : t * 3 + c]; if (y < -1) lo = true; else if (y >= -1) hi = Math.max(hi, y) }
            if (lo && hi > -9) { cross++; crossTop = Math.max(crossTop, hi) } }
          // islands (a piece = vertices joined by triangles, welded by position): of the ones that cross the bottom edge, each one's
          //   highest on-screen y. A piece that runs off the frame reaches up the screen; a sliver poking in tops out near -1
          const slivers: number[] = []
          if (cross) { const par = new Int32Array(pos.count).map((_, i) => i), find = (i: number): number => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i] } return i }
            const join = (a: number, c: number) => { a = find(a); c = find(c); if (a !== c) par[a] = c }, weld = new Map<string, number>()
            for (let k = 0; k < pos.count; k++) { const key = `${Math.round(pos.getX(k) * 1e4)},${Math.round(pos.getY(k) * 1e4)},${Math.round(pos.getZ(k) * 1e4)}`; const j = weld.get(key); if (j === undefined) weld.set(key, k); else join(k, j) }
            for (let t = 0; t < nt; t++) { const a = ix ? ix.getX(t * 3) : t * 3; join(a, ix ? ix.getX(t * 3 + 1) : t * 3 + 1); join(a, ix ? ix.getX(t * 3 + 2) : t * 3 + 2) }
            const isl = new Map<number, { lo: boolean; hi: number }>()
            for (let k = 0; k < pos.count; k++) { const y = ys[k]; if (Number.isNaN(y)) continue; const r = find(k), e = isl.get(r) ?? { lo: false, hi: -9 }; if (y < -1) e.lo = true; else e.hi = Math.max(e.hi, y); isl.set(r, e) }
            for (const e of isl.values()) if (e.lo && e.hi > -9) slivers.push(Math.round(e.hi * 1e3) / 1e3)
            slivers.sort((a, c) => a - c) }
          if (n || off) o.push({ who, what: who === 'gun' ? matKey(x.material) : String(x.userData.part ?? x.name ?? '?'), n, off, cross, crossTop: Math.round(crossTop * 1e3) / 1e3, slivers, top: Math.round(top * 1e3) / 1e3, local: b.map(q => Math.round(q * 1e3) / 1e3), offLocal: ob.map(q => Math.round(q * 1e3) / 1e3) }) })
        return o } }   // M190: the hold in use (read only)
    return () => {
      adsT = 0; optic = null
      rig.root.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose() })
      Object.values(mats).forEach(m => m.dispose()); flash.left.dispose(); flash.right.dispose(); markTex.current.tex?.dispose(); eye.current?.rt.dispose(); eye.current = null
    }
  }, [rig, mats, flash])
  return <primitive object={rig.root} />
})
