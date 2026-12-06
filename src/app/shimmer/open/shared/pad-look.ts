// BETA M459 s2 CONTROLLER LOOK (Alex 12-05: Apex/COD aim feel; he plays on a controller). The ONE place the right stick
// becomes a turn in the open world (pad.ts padStep calls it; pad-bridge turns the radians into touch.look px, which the
// pages then scale by touchSens and the sights' zoom exactly as before).
//
//   stick (raw axes) -> radial deadzone, inner + outer -> curve per axis -> x PAD_LOOK_RAD_S x dt x sens (overall, H / V,
//   ADS while the sights are up) -> the turn ramp on yaw (at full deflection, after a delay)
//
// With every lever at its default (inner 0.18, outer 1, classic, all sens 1, ramp 0) the numbers are the pre-M459 ones bit
// for bit: gamepad.ts deadzone(0.18) then rx * |rx| * 3.2 * dt (pad-look.test.ts holds the old formula as its oracle).

import type { OpenSettings, PadCurve } from './settings'

export type PadLookSettings = Pick<OpenSettings, 'padDeadIn' | 'padDeadOut' | 'padCurve' | 'padSens' | 'padSensX' | 'padSensY' | 'adsPadSens' | 'padRampYaw' | 'padRampDelay' | 'padRampTime'>

/** Full stick = this many radians a second of turn (the pre-M459 constant; pad.ts re-exports it). */
export const PAD_LOOK_RAD_S = 3.2
/** The ramp counts as "full deflection" from here (of the deadzoned travel), mostly sideways. */
export const RAMP_FULL = 0.99

/** Radial deadzone with an outer edge. inner 0.18 + outer 1 = gamepad.ts deadzone() exactly (same expression). Past the
 *  outer edge the travel reads full (1), or more on a square gate's corner, as before. */
export function lookDeadzone(x: number, y: number, inner: number, outer: number): [number, number] {
  const m = Math.hypot(x, y)
  if (m < inner || m === 0) return [0, 0]
  const scaled = m >= outer ? Math.max(1, (m - inner) / (1 - inner)) : (m - inner) / (outer - inner)
  return [(x / m) * scaled, (y / m) * scaled]
}

/** One axis through the curve. classic = v * |v| (today's), linear = v, steady = v * |v|^2. */
export function padCurve(v: number, c: PadCurve): number {
  if (c === 'linear') return v
  if (c === 'steady') return v * Math.abs(v) * Math.abs(v)
  return v * Math.abs(v)
}

/** The ramp's state (held in PadState): seconds the stick has been at full deflection. */
export interface RampState { t: number }

/** The ramp's yaw multiplier now (1 = none). `t` = seconds at full deflection. */
export function rampMul(t: number, st: Pick<PadLookSettings, 'padRampYaw' | 'padRampDelay' | 'padRampTime'>): number {
  if (st.padRampYaw <= 0 || t < st.padRampDelay) return 1
  const f = st.padRampTime > 0 ? Math.min(1, (t - st.padRampDelay) / st.padRampTime) : 1
  return 1 + st.padRampYaw * f
}

/** [dYaw, dPitch] radians this frame (same sign convention as before: the pages subtract), or null when the stick is at
 *  rest. `x` / `y` are the RAW axes when `raw`, else already deadzoned (a hand-built sample). Mutates `ramp`. */
export function padLook(x: number, y: number, raw: boolean, dt: number, aiming: boolean, st: PadLookSettings, ramp: RampState): [number, number] | null {
  const [rx, ry] = raw ? lookDeadzone(x, y, st.padDeadIn, st.padDeadOut) : [x, y]
  const full = !aiming && Math.hypot(rx, ry) >= RAMP_FULL && Math.abs(rx) >= Math.abs(ry)
  ramp.t = full ? ramp.t + dt : 0
  if (!rx && !ry) return null
  const k = PAD_LOOK_RAD_S * dt
  const s = st.padSens * (aiming ? st.adsPadSens : 1)
  return [padCurve(rx, st.padCurve) * k * s * st.padSensX * rampMul(ramp.t, st), padCurve(ry, st.padCurve) * k * s * st.padSensY]
}
