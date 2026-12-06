// BETA M459 s3 AIM ASSIST (Alex 12-05: Apex/COD aim feel; he plays on a controller). PAD ONLY: the mouse never reaches this
// (pad-bridge.tsx is the one caller, and assistLook returns the turn untouched for any other device). Two parts, both off a
// target found near the crosshair:
//
//   SLOWDOWN  the stick's turn is scaled down while a body sits under / near the reticle (fades out SLOW_EDGE off its edge)
//   PULL      while the keeper is MOVING (left stick), the view eases toward that body's centre, a little each frame, never
//             more than half the way there in one frame (no snap, no lock-on), inside PULL_EDGE off its edge
//
// Targets: HOLLOWS ONLY (Crucible / keeper PvP strength is a later ruling: assist is OFF against keepers, by the `kind` check
// here, not only by what the page hands over). Respects range (AIM.range m) and line of sight (the page's `clear`: ground,
// towers, structures and solid walls; nothing through a wall). Strength 0..1 (Options), 0.5 = the moderate default.
// Pure: aim-assist.test.ts holds every rule.

import type { OpenSettings } from './settings'

type V3 = { readonly x: number; readonly y: number; readonly z: number }
export type AimKind = 'hollow' | 'keeper'
/** A body the reticle may be near: its centre and radius (m). */
export interface AimTarget { x: number; y: number; z: number; r: number; kind: AimKind }
/** What the page says about the view now: the eye, its unit forward, the bodies, and whether the eye sees one. `lead` (M459 s5)
 *  = the turn already SENT but not yet drawn (radians; yaw + = right, pitch + = up): the pad samples every 16 ms but the
 *  camera moves only on a game frame, so at a low frame rate many samples see the same stale camera. Judging them all from
 *  the camera + this lead (where the view is really headed) keeps the slowdown and the pull the same at any frame rate. */
export interface AimView { eye: V3; dir: V3; targets: readonly AimTarget[]; clear: (t: AimTarget) => boolean; lead?: { yaw: number; pitch: number } }
export type AimAssistSettings = Pick<OpenSettings, 'aimAssist' | 'aimAssistStrength' | 'invertY'>

const DEG = Math.PI / 180
export const AIM = {
  /** metres: a body further than this gets nothing */
  range: 30,
  /** the slowdown fades to none this far (radians) off a body's edge */
  slowEdge: 4 * DEG,
  /** at strength 1 and the reticle on the body, the stick turns at (1 - slowMax) */
  slowMax: 0.6,
  /** the pull acts inside this far (radians) off a body's edge */
  pullEdge: 7 * DEG,
  /** radians a second at strength 1, the reticle on the body's edge (fades to 0 at pullEdge) */
  pullRate: 0.9,
  /** at most this share of the way to the centre in one frame (no snap) */
  pullCap: 0.5,
} as const

export interface AimFound { t: AimTarget; miss: number; errYaw: number; errPitch: number; dist: number }

/** The body nearest the crosshair (by angle off its edge) inside the assist's widest cone, in range and in sight. Hollows only. */
export function aimFind(v: AimView): AimFound | null {
  const cone = Math.max(AIM.slowEdge, AIM.pullEdge)
  const cands: AimFound[] = []
  const fh = Math.hypot(v.dir.x, v.dir.z), hx = fh > 1e-6 ? v.dir.x / fh : 0, hz = fh > 1e-6 ? v.dir.z / fh : -1
  // the view the sent turn is heading to: the heading turned right by lead.yaw, the elevation raised by lead.pitch
  const ly = v.lead?.yaw ?? 0, lp = v.lead?.pitch ?? 0, cy = Math.cos(ly), sy = Math.sin(ly)
  const fx = hx * cy - hz * sy, fz = hz * cy + hx * sy
  const elevF = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, Math.asin(Math.max(-1, Math.min(1, v.dir.y))) + lp))
  const ce = Math.cos(elevF), d = { x: fx * ce, y: Math.sin(elevF), z: fz * ce }
  for (const t of v.targets) {
    if (t.kind !== 'hollow') continue
    const dx = t.x - v.eye.x, dy = t.y - v.eye.y, dz = t.z - v.eye.z, dist = Math.hypot(dx, dy, dz)
    if (!(dist > 0.5) || dist > AIM.range) continue
    const cos = (dx * d.x + dy * d.y + dz * d.z) / dist
    const ang = Math.acos(Math.max(-1, Math.min(1, cos))), miss = Math.max(0, ang - Math.atan(t.r / dist))
    if (miss > cone) continue
    // yaw error: + = the body is to the right (a +dx turn faces it: the pages SUBTRACT dx from yaw, yaw 0 looks down -z)
    const errYaw = Math.atan2(fx * dz - fz * dx, fx * dx + fz * dz)
    const errPitch = Math.atan2(dy, Math.hypot(dx, dz)) - elevF   // + = the body is above
    cands.push({ t, miss, errYaw, errPitch, dist })
  }
  cands.sort((a, b) => a.miss - b.miss)
  for (const c of cands) if (v.clear(c.t)) return c   // line of sight checked nearest-first, only for the few in the cone
  return null
}

/** How much of the stick's turn is left near `miss` (radians off the body's edge): 1 = none taken. */
export function slowFactor(miss: number, strength: number): number {
  const close = 1 - Math.min(1, Math.max(0, miss / AIM.slowEdge))
  return 1 - Math.max(0, Math.min(1, strength)) * AIM.slowMax * close
}

/** The pull this frame [dYaw, dPitch] (the pad's turn convention: pages subtract; dPitch already carries invertY so the
 *  page's flip cancels), or [0, 0]. Only while `moving`. */
export function pullTurn(f: AimFound | null, moving: boolean, strength: number, dt: number, invertY: boolean): [number, number] {
  if (!f || !moving || strength <= 0 || dt <= 0 || f.miss > AIM.pullEdge) return [0, 0]
  const e = Math.hypot(f.errYaw, f.errPitch)
  if (e < 1e-5) return [0, 0]
  const close = 1 - f.miss / AIM.pullEdge
  const step = Math.min(Math.min(1, strength) * AIM.pullRate * close * dt, AIM.pullCap * e)
  const k = step / e
  return [f.errYaw * k, -f.errPitch * k * (invertY ? -1 : 1)]
}

export interface AssistOut { dx: number; dy: number; slow: number; pull: [number, number]; target: AimFound | null }

/** The pad's turn this frame, assisted. `turn` = padLook's [dYaw, dPitch] (null at rest). Mouse / assist off / no view = as is. */
export function assistLook(turn: [number, number] | null, device: 'pad' | 'mouse', view: AimView | null, moving: boolean, dt: number, st: AimAssistSettings): AssistOut {
  const tx = turn?.[0] ?? 0, ty = turn?.[1] ?? 0
  const none: AssistOut = { dx: tx, dy: ty, slow: 1, pull: [0, 0], target: null }
  if (device !== 'pad' || !st.aimAssist || !(st.aimAssistStrength > 0) || !view) return none
  const f = aimFind(view)
  if (!f) return none
  const slow = turn ? slowFactor(f.miss, st.aimAssistStrength) : 1
  const pull = pullTurn(f, moving, st.aimAssistStrength, dt, st.invertY)
  return { dx: tx * slow + pull[0], dy: ty * slow + pull[1], slow, pull, target: f }
}

// ── the page's view: the combat layer registers one while the Wilds fight is up (null = nothing to assist on) ──────────
let source: (() => AimView | null) | null = null
export function setAssistSource(f: (() => AimView | null) | null) { source = f }
export const aimView = (): AimView | null => (source ? source() : null)
