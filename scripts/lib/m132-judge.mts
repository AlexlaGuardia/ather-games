// BETA M132 check judges (pure, so scripts/lib/m132-judge.test.mts can feed them recorded / made-up traces).
import { SIT_CLIP, rigClip } from '../../src/app/shimmer/open/ather/spirit-rig'
export type JRow = { t: number; x: number; z: number; px?: number; pz?: number; yaw?: number; v: number; mode: string; clip: string; w: Record<string, number> }
/** where she IS on the ground: the trot's own position (the probe's x/z) when the row has it; x/z is the body root's world origin,
 *  which swings round her pivot when she turns on the spot (run 1 of 12-01: 11 seated frames 'moved' 0.2-0.66 m/s with step.v 0) */
const at = (r: JRow) => r.px === undefined ? [r.x, r.z] : [r.px, r.pz!]
const moved = (a: JRow, b: JRow) => { const p = at(a), q = at(b); return Math.hypot(q[0] - p[0], q[1] - p[1]) }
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
  const bad: { id: string; v: number; root: number; turn: number; smoothed: number; clip: string; sit: number }[] = []; let judged = 0
  for (const [id, rows] of Object.entries(bodies)) for (let i = 1; i < rows.length; i++) { const r = rows[i], a = rows[i - 1], dt = (r.t - a.t) / 1000
    if (r.mode !== 'follow' || a.mode !== 'follow' || !seated(r) || dt <= 0) continue
    judged++; const v = moved(a, r) / dt
    if (v >= bar) bad.push({ id, v, root: Math.hypot(r.x - a.x, r.z - a.z) / dt, turn: r.yaw === undefined || a.yaw === undefined ? 0 : Math.abs(Math.atan2(Math.sin(r.yaw - a.yaw), Math.cos(r.yaw - a.yaw))) / dt, smoothed: r.v, clip: r.clip, sit: r.w.sit }) }
  return { judged, bad }
}
/** 12-01 STEADY STATE: frame i may be judged only once she has run within `tol` of the keeper's speed for >= `hold` s of GAME time:
 *  her speed = ground she covered over that trailing window / its game time (each frame's dt capped like the trot's), all of it in
 *  follow. A per-frame speed swings with SwiftShader's uneven frames (her step follows the keeper's previous frame), so run 1 of
 *  12-01 read 0 steady frames frame by frame. Catch-up and turn-round windows are not her gait at that speed. */
export function steadyMask(rows: JRow[], mps: number, tol = 0.1, hold = 1) {
  const m: boolean[] = [], gt: number[] = [0], d: number[] = [0]
  for (let i = 1; i < rows.length; i++) { gt.push(gt[i - 1] + Math.min(TROT_DT, Math.max(0, (rows[i].t - rows[i - 1].t) / 1000))); d.push(d[i - 1] + moved(rows[i - 1], rows[i])) }
  let lastOff = 0   // the last frame not in follow
  for (let i = 0; i < rows.length; i++) { if (rows[i].mode !== 'follow') lastOff = i
    let j = i; while (j > 0 && gt[i] - gt[j] < hold) j--
    const span = gt[i] - gt[j], v = span > 0 ? (d[i] - d[j]) / span : 0
    m.push(span >= hold && j >= lastOff && rows[j].mode === 'follow' && Math.abs(v - mps) <= tol * mps) }
  return m
}
/** her trailing-window speeds (as steadyMask reads them), for the log */
export function windowSpeeds(rows: JRow[], hold = 1) {
  const out: number[] = []; let j = 0, gt = 0, d = 0; const g: number[] = [0], D: number[] = [0]
  for (let i = 1; i < rows.length; i++) { gt += Math.min(TROT_DT, Math.max(0, (rows[i].t - rows[i - 1].t) / 1000)); d += moved(rows[i - 1], rows[i]); g.push(gt); D.push(d)
    while (j < i && g[i] - g[j + 1] >= hold) j++; if (g[i] - g[j] >= hold && rows[i].mode === 'follow') out.push((D[i] - D[j]) / (g[i] - g[j])) }
  return out
}
export const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN }
