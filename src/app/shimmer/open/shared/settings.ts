// THE OPEN WORLD'S SETTINGS (Alex 11-15: "lets go with the full settings move"). A per-viewer store the Options panel
// (open/options.tsx, on the shared hud/options-panel.tsx frame) writes and every open-world page reads LIVE, by
// `getSettings()` inside its frame loop or input handler (no remount needed when a slider moves).
//
// Every lever here changes something in the open world today; the one exception says so (volume: the open world is
// silent for now, the value waits for sound). Multipliers, not raw values, so the tuned constants in each page stay the
// one source of the base feel (SENS 0.0022, TOUCH_LOOK_SENS 0.0055, the 75 deg walk view).

import { useSyncExternalStore } from 'react'

export type PadCurve = 'classic' | 'linear' | 'steady'
export const PAD_CURVES: readonly PadCurve[] = ['classic', 'linear', 'steady']

export interface OpenSettings {
  v: 1
  /** hover/tap explanations, and the "are you sure" warnings (the vessel counter) */
  tooltips: boolean
  /** walking field of view, degrees (the continent's driving camera keeps its own) */
  fov: number
  /** the view widening with speed (the run/slide kick); off for anyone it makes queasy */
  speedFov: boolean
  /** render resolution cap as a multiple of CSS pixels (1.25 was the fixed cap): lower = faster on a weak GPU */
  renderScale: number
  /** look sensitivity multipliers */
  mouseSens: number
  touchSens: number
  /** BETA M459 s1 (advanced mouse): horizontal / vertical multipliers on top of mouseSens (1 = today's even feel) */
  mouseSensX: number
  mouseSensY: number
  /** BETA M459 s1: aim-down-sights multiplier on the zoom-matched ADS slow-down (1 = today's 1/zoom feel exactly) */
  adsMouseSens: number
  /** BETA M459 s1: raw mouse input (pointer lock with unadjustedMovement: no OS acceleration); the browser may refuse it.
   *  M459 s4 (Alex 12-06): OFF by default, opt-in. */
  rawMouse: boolean
  /** M459 s4: settings migrations applied. 1 = the raw-mouse flip: a save from before it held rawMouse true only because
   *  that was the old default (nothing told a chosen ON from it), so raw goes OFF once; a later ON is kept. */
  mig: number
  /** BETA M459 s2 (controller look, shared/pad-look.ts). Every default = the pre-M459 stick exactly (0.18 radial
   *  deadzone, squared curve, 3.2 rad/s, no ramp). Inner / outer deadzone as a fraction of the stick's travel */
  padDeadIn: number
  padDeadOut: number
  /** response curve: classic = today's squared, linear, steady = cubic (finest near the centre) */
  padCurve: PadCurve
  /** overall, horizontal, vertical and aim-down-sights multipliers (2 decimals, 1 = today) */
  padSens: number
  padSensX: number
  padSensY: number
  adsPadSens: number
  /** the turn ramp (Apex-ALC style): at full deflection, after padRampDelay s, the yaw grows over padRampTime s to
   *  (1 + padRampYaw) x. 0 = off (the default) */
  padRampYaw: number
  padRampDelay: number
  padRampTime: number
  /** BETA M459 s3 (shared/aim-assist.ts): controller aim assist vs Hollows (slowdown near one + a gentle pull while moving).
   *  PAD ONLY (the mouse never gets it). Default ON at 0.5 (moderate; Alex's call to tune). Strength 0..1, 2 decimals */
  aimAssist: boolean
  aimAssistStrength: number
  invertY: boolean
  /** master volume, 0..1 (stored; the open world has no sound yet) */
  volume: number
  /** M310: the quality pick (shared/quality.ts): 'auto' (default) | 'low' | 'high' */
  quality: 'auto' | 'low' | 'high'
  /** M310: Auto's remembered verdict and the renderer string it was made on (a new GPU re-samples) */
  autoTier: 'low' | 'high' | null
  autoGpu: string
}
export const SETTINGS_DEFAULTS: OpenSettings = { v: 1, tooltips: true, fov: 75, speedFov: true, renderScale: 1.25, mouseSens: 1, touchSens: 1, mouseSensX: 1, mouseSensY: 1, adsMouseSens: 1, rawMouse: false, mig: 1, padDeadIn: 0.18, padDeadOut: 1, padCurve: 'classic', padSens: 1, padSensX: 1, padSensY: 1, adsPadSens: 1, padRampYaw: 0, padRampDelay: 0.25, padRampTime: 0.5, aimAssist: true, aimAssistStrength: 0.5, invertY: false, volume: 0.8, quality: 'auto', autoTier: null, autoGpu: '' }
export const FOV_RANGE = [60, 100] as const, RENDER_RANGE = [0.6, 2] as const, SENS_RANGE = [0.3, 2.5] as const
/** BETA M459 s1: the mouse's own ranges (2-decimal steps): overall, the H / V split, the ADS multiplier */
export const MOUSE_SENS_RANGE = [0.1, 5] as const, AXIS_SENS_RANGE = [0.25, 4] as const, ADS_SENS_RANGE = [0.2, 3] as const
/** BETA M459 s2: the controller's ranges (2 decimals). The outer deadzone always sits at least 0.05 past the inner. */
export const PAD_DEAD_IN_RANGE = [0, 0.5] as const, PAD_DEAD_OUT_RANGE = [0.5, 1] as const, PAD_RAMP_YAW_RANGE = [0, 3] as const, PAD_RAMP_DELAY_RANGE = [0, 1] as const, PAD_RAMP_TIME_RANGE = [0, 2] as const
/** BETA M459 s3: aim assist strength (0 = none, 1 = the most) */
export const AIM_ASSIST_RANGE = [0, 1] as const

const KEY = 'open.settings.v1'
const subs = new Set<() => void>()
let cur: OpenSettings | null = null
const clamp = (v: number, [a, b]: readonly [number, number]) => Math.max(a, Math.min(b, v))
/** clamped AND held to 2 decimals (M459 s1: a typed 0.837 is 0.84); a non-number falls back to 1, the default */
const cent = (v: number, r: readonly [number, number], d = 1) => Math.round(clamp(Number.isFinite(v) ? v : d, r) * 100) / 100
/** BETA M459 s2: the controller levers held to their ranges and 2 decimals; junk = that lever's default. */
function padSane(s: OpenSettings) {
  const D = SETTINGS_DEFAULTS
  const padDeadIn = cent(s.padDeadIn, PAD_DEAD_IN_RANGE, D.padDeadIn)
  const padDeadOut = Math.max(cent(s.padDeadOut, PAD_DEAD_OUT_RANGE, D.padDeadOut), Math.round((padDeadIn + 0.05) * 100) / 100)
  return {
    padDeadIn, padDeadOut, padCurve: PAD_CURVES.includes(s.padCurve) ? s.padCurve : D.padCurve,
    padSens: cent(s.padSens, MOUSE_SENS_RANGE), padSensX: cent(s.padSensX, AXIS_SENS_RANGE), padSensY: cent(s.padSensY, AXIS_SENS_RANGE),
    adsPadSens: cent(s.adsPadSens, ADS_SENS_RANGE), padRampYaw: cent(s.padRampYaw, PAD_RAMP_YAW_RANGE, D.padRampYaw),
    padRampDelay: cent(s.padRampDelay, PAD_RAMP_DELAY_RANGE, D.padRampDelay), padRampTime: cent(s.padRampTime, PAD_RAMP_TIME_RANGE, D.padRampTime),
    aimAssist: s.aimAssist !== false, aimAssistStrength: cent(s.aimAssistStrength, AIM_ASSIST_RANGE, D.aimAssistStrength),
  }
}
function sane(s: OpenSettings): OpenSettings {
  const quality = s.quality === 'low' || s.quality === 'high' ? s.quality : 'auto'   // allowlist: anything else = the default
  const autoTier = s.autoTier === 'low' || s.autoTier === 'high' ? s.autoTier : null
  return { ...s, quality, autoTier, autoGpu: typeof s.autoGpu === 'string' ? s.autoGpu : '', fov: clamp(s.fov, FOV_RANGE), renderScale: clamp(s.renderScale, RENDER_RANGE), mouseSens: cent(s.mouseSens, MOUSE_SENS_RANGE), mouseSensX: cent(s.mouseSensX, AXIS_SENS_RANGE), mouseSensY: cent(s.mouseSensY, AXIS_SENS_RANGE), adsMouseSens: cent(s.adsMouseSens, ADS_SENS_RANGE), rawMouse: s.rawMouse === true, ...padSane(s), touchSens: clamp(s.touchSens, SENS_RANGE), volume: clamp(s.volume, [0, 1]) }
}
/** A stored settings object -> the live settings (null = not ours). M459 s4: a save from before the raw-mouse flip (no
 *  `mig`) holds rawMouse true only as the old default, so it reads as raw OFF once; one with mig >= 1 keeps its pick. */
export function fromStored(s: unknown): OpenSettings | null {
  if (!s || typeof s !== 'object' || (s as { v?: unknown }).v !== 1) return null
  const o = s as Partial<OpenSettings>
  return sane({ ...SETTINGS_DEFAULTS, ...o, ...(!((o.mig ?? 0) >= 1) ? { rawMouse: false } : {}) })
}
const load = (): OpenSettings => {
  try { const s = fromStored(JSON.parse(localStorage.getItem(KEY) ?? 'null')); if (s) return s } catch { /* private */ }
  return SETTINGS_DEFAULTS
}
const get = () => { if (typeof window === 'undefined') return SETTINGS_DEFAULTS; if (!cur) cur = load(); return cur }
export const getSettings = get
export function setSettings(next: Partial<OpenSettings>) {
  cur = sane({ ...get(), ...next })
  try { localStorage.setItem(KEY, JSON.stringify(cur)) } catch { /* private */ }
  subs.forEach(f => f())
}
export const resetSettings = () => { const c = get(); setSettings({ ...SETTINGS_DEFAULTS, tooltips: c.tooltips, quality: c.quality, autoTier: c.autoTier, autoGpu: c.autoGpu }) }
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const subscribeSettings = subscribe
const server = () => SETTINGS_DEFAULTS
export const useSettings = () => useSyncExternalStore(subscribe, get, server)

/** The pixel-ratio cap a renderer should use now. */
export const pixelRatioCap = () => (typeof window === 'undefined' ? 1 : Math.min(window.devicePixelRatio || 1, get().renderScale))
/** Look deltas, sensitivity applied: pass the page's base constant; returns [yaw, pitch] multipliers' product. */
export const lookScale = (kind: 'mouse' | 'touch') => (kind === 'mouse' ? get().mouseSens : get().touchSens)
export const pitchSign = () => (get().invertY ? -1 : 1)
