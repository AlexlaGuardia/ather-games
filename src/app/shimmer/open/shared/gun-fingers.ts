/**
 * BETA M567 s1 (Alex 12-12: "a (+) advanced settings toggle on the hands so if i need to adjust the fingers around the grip.. like rn
 * i need to move the right mitts thumb back a little"): PER-FINGER controls for a modelled mitt on a gun, per gun, in the gun tune.
 *
 * Each mitt (MR_* the trigger hand, ML_* the support hand) gets, per digit (index, middle, the fused ring+pinky 'flipper', thumb):
 *  - CURL: the M562 convention, -1 open flat .. 0 the gun's own pose (grip / cradle, as today) .. +1 closed (FIST below);
 *  - SWING (rad): the finger turned sideways at its root knuckle (the pose's spread, root y); the thumb's swing is its root y too
 *    (+ out from the palm, - across it);
 *  - the thumb's BACK (rad): its root x. Measured on the grip pose (scripts: tipOf, 12-12): root x +30 deg takes the thumb tip
 *    0.20 back toward the wrist (model -Z) and from 0.39 to 0.57 off the index tip; root y moves it across, root z rolls it in place.
 * All keys default 0, which returns the base pose untouched: every gun's grip is today's until a slider moves.
 */
import { curledPose, type HandPose, type Digit } from './hand-model'

const R2D = 180 / Math.PI
export type Side = 'MR' | 'ML'
const CAP: Record<Digit, 'INDEX' | 'MIDDLE' | 'FLIPPER' | 'THUMB'> = { index: 'INDEX', middle: 'MIDDLE', flipper: 'FLIPPER', thumb: 'THUMB' }
const DIG: readonly Digit[] = ['index', 'middle', 'flipper', 'thumb']
export const curlKey = (s: Side, d: Digit) => `${s}_CURL_${CAP[d]}` as const
export const swingKey = (s: Side, d: Digit) => `${s}_SWING_${CAP[d]}` as const
export const backKey = (s: Side) => `${s}_THUMB_BACK` as const
/** the 18 finger keys, in the tuner's order */
export const FINGER_KEYS: readonly string[] = (['MR', 'ML'] as const).flatMap(s => [...DIG.map(d => curlKey(s, d)), ...DIG.map(d => swingKey(s, d)), backKey(s)])

/** +1 curl: a closed fist round the grip (the spread kept); the thumb closes across and its tip folds in */
export const FIST: Readonly<Pick<HandPose, 'index' | 'middle' | 'flipper' | 'thumb'>> = {
  index: [95, 105, 0], middle: [100, 110, 0], flipper: [100, 110, 0], thumb: [50, -50, 0, 70],
}
export interface Fingers { curl: Record<Digit, number>; swing: Record<Digit, number>; back: number }
export const fingersOf = (vm: Readonly<Record<string, number>>, s: Side): Fingers => ({
  curl: Object.fromEntries(DIG.map(d => [d, vm[curlKey(s, d)] || 0])) as Record<Digit, number>,
  swing: Object.fromEntries(DIG.map(d => [d, vm[swingKey(s, d)] || 0])) as Record<Digit, number>,
  back: vm[backKey(s)] || 0,
})
export const fingersZero = (f: Fingers) => DIG.every(d => !f.curl[d] && !f.swing[d]) && !f.back
export const fingerSig = (f: Fingers) => [...DIG.map(d => f.curl[d]), ...DIG.map(d => f.swing[d]), f.back].join('|')

/** The base pose (the gun's grip / cradle) with the mitt's finger moves on it. All zero returns `base` itself. */
export function fingeredPose(base: HandPose, f: Fingers): HandPose {
  if (fingersZero(f)) return base
  const clamp = (v: number) => Math.max(-1, Math.min(1, v || 0))
  // open (-): M562 curledPose (fingers flat, spread kept; the thumb out to the side); closed (+): toward FIST
  const neg = { index: Math.min(0, clamp(f.curl.index)), middle: Math.min(0, clamp(f.curl.middle)), flipper: Math.min(0, clamp(f.curl.flipper)), thumb: Math.min(0, clamp(f.curl.thumb)) }
  const out = curledPose(base, neg)
  const lerp = <T extends number[]>(a: T, b: T, t: number) => a.map((v, i) => v + (b[i] - v) * t) as T
  for (const d of ['index', 'middle', 'flipper'] as const) {
    const t = Math.max(0, clamp(f.curl[d]))
    if (t) out[d] = lerp(out[d], [FIST[d][0], FIST[d][1], out[d][2]] as [number, number, number], t)
    out[d] = [out[d][0], out[d][1], out[d][2] + f.swing[d] * R2D]
  }
  const t = Math.max(0, clamp(f.curl.thumb))
  if (t) out.thumb = lerp(out.thumb, [...FIST.thumb] as HandPose['thumb'], t)
  out.thumb = [out.thumb[0] + f.back * R2D, out.thumb[1] + f.swing.thumb * R2D, out.thumb[2], out.thumb[3]]
  return out
}
