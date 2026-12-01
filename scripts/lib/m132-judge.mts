// BETA M132 check judges (pure, so scripts/lib/m132-judge.test.mts can feed them recorded / made-up traces).
import { SIT_CLIP, rigClip } from '../../src/app/shimmer/open/ather/spirit-rig'
export type JRow = { t: number; x: number; z: number; v: number; mode: string; clip: string; w: Record<string, number> }
/** the trot frame step cap (spirit-trot.ts): a frame is at most this much game time */
export const TROT_DT = 0.25
/** the probe carries her clip, not her trot's sit: rigClip() plays sit / lie EXACTLY when sit > SIT_CLIP (hops aside), so the clip
 *  IS the game's own SIT_CLIP line. Proven here against the game's function, so a moved threshold moves this reading with it. */
export const seated = (r: JRow) => r.clip === 'sit' || r.clip === 'lie'
const clipAt = (sit: number) => rigClip({ mode: 'follow', sit }, 2, 0, 'walk', [1.5, 2.5])
if (clipAt(SIT_CLIP + 1e-6) !== 'sit' || clipAt(SIT_CLIP - 1e-6) === 'sit') throw new Error(`m132-judge: rigClip no longer plays sit exactly past SIT_CLIP ${SIT_CLIP}`)
/** 12-01 (MEANING MOVED): 'seated = not moving' reads each frame's ACTUAL displacement over its own dt (was the smoothed step.v,
 *  which carries her last step for ~0.2 s into the sit), and judges only frames past SIT_CLIP (= the sit / lie clip). Returns the
 *  seated frames that moved >= bar m/s, per body. */
export function seatedMoving(bodies: Record<string, JRow[]>, bar = 0.2) {
  const bad: { id: string; v: number; smoothed: number; clip: string; sit: number }[] = []; let judged = 0
  for (const [id, rows] of Object.entries(bodies)) for (let i = 1; i < rows.length; i++) { const r = rows[i], a = rows[i - 1], dt = (r.t - a.t) / 1000
    if (r.mode !== 'follow' || a.mode !== 'follow' || !seated(r) || dt <= 0) continue
    judged++; const v = Math.hypot(r.x - a.x, r.z - a.z) / dt
    if (v >= bar) bad.push({ id, v, smoothed: r.v, clip: r.clip, sit: r.w.sit }) }
  return { judged, bad }
}
/** 12-01 STEADY STATE: frame i may be judged only once she has run within `tol` of the keeper's speed for >= `hold` s of GAME time
 *  (each frame's dt capped like the trot's): catch-up and turn-round frames are not her gait at that speed */
export function steadyMask(rows: JRow[], mps: number, tol = 0.1, hold = 1) {
  const m: boolean[] = []; let held = -1
  for (let i = 0; i < rows.length; i++) { const r = rows[i], dt = i ? Math.min(TROT_DT, (r.t - rows[i - 1].t) / 1000) : 0
    if (r.mode === 'follow' && Math.abs(r.v - mps) <= tol * mps) held = held < 0 ? 0 : held + dt; else held = -1
    m.push(held >= hold) }
  return m
}
export const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN }
