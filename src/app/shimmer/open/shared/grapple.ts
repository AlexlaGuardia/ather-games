// BETA M440 TIDAL ARMS = A GRAPPLING HOOK (Alex 12-05: "i wanted to work like a grappling hook"). A Tidal Arms bolt that strikes
// no Hollow LATCHES the first thing it meets within reach (land, a wall, a rock, a tree, a ledge) and reels the KEEPER along the
// line to it: a quick ramp to the pull speed, stop short of a face, a little launch at the end so a ledge is carried over. A
// Hollow struck is still yanked toward the keeper (combat-casts.ts, as before). Jump (Space / pad A) or a recast lets go.
//
// ★ PURE. No React, no three, no DOM: the walker world (LocoWorld) is the only thing it asks, so the keeper can never reel into
// anything she could not walk through (every step of the reel is a bodyFree step) and a test hands it a box world.
// The page (ather/page.tsx) owns WHEN: it picks the anchor off the camera's aim on the walker frame after the cast and hands
// the body to stepReel through the Walker's `reel` slot, so the walker's own step does not run while the line is reeling.

import { BODY_R, BODY_H, GRAVITY, launchKeeper, type LocoWorld, type LocoState } from './locomotion'

type V3 = { x: number; y: number; z: number }

/** the code's numbers (a Workbench save on keeper:tidal-arms overrides reach / pull / launch: move-fx.ts grappleOf) */
export const GRAPPLE = {
  /** m: how far the line reaches (the bolt's own reach: cast.ts projSpeed 48 x projLife 0.3 = 14.4) */
  reach: 14.4,
  /** m/s: the reel's top speed */
  pull: 20,
  /** m/s up at the end (the little launch) */
  launch: 4.5,
  /** m/s/s: the ramp up to the pull speed */
  accel: 80,
  /** m: a face stops the body this far short (past its own radius) */
  stopShort: 0.25,
  /** m: an anchor nearer than this is not worth a reel (the cast still spends) */
  minDist: 1.5,
  /** m: a ledge top up to this far above the latch point is hopped onto at the end */
  ledgeRise: 2.6,
  /** m: the extra height the hop clears the lip by */
  hopClear: 0.45,
  /** m/s: the forward speed the hop carries over a lip */
  hopFwd: 3.5,
  /** share of the reel speed kept as momentum when the line lets go (the hero-shooter carry) */
  carry: 0.45,
  /** s: a reel never lasts longer than its straight-line time plus this */
  slackSecs: 0.5,
  /** m: the march step along the aim */
  probeStep: 0.2,
  /** m: the largest step the body takes inside one frame's move (so a frame never skips a thin wall) */
  subStep: 0.15,
} as const

/** the Workbench's bounds for the three knobs (move-fx.ts cleans to these) */
export const GRAPPLE_REACH = { min: 4, max: 30, step: 0.5 } as const
export const GRAPPLE_PULL = { min: 6, max: 40, step: 0.5 } as const
export const GRAPPLE_LAUNCH = { min: 0, max: 12, step: 0.25 } as const
export interface GrappleTune { reach: number; pull: number; launch: number }
export const GRAPPLE_TUNE: GrappleTune = { reach: GRAPPLE.reach, pull: GRAPPLE.pull, launch: GRAPPLE.launch }

/** what the line latched: the hit point, whether it is a FACE (a wall, a trunk, a cliff's side) or a TOP (land, a ledge's top),
 *  and the standable top above a face within ledgeRise (null = a tall face: the keeper ends against it) */
export interface Anchor extends V3 { face: boolean; lip: number | null; nx: number; nz: number }

type World = Pick<LocoWorld, 'bodyFree' | 'pointSolid'>

/** March the aim from the eye; the first point inside something solid within `reach` is the latch (refined to ~1 cm).
 *  null = nothing in reach (or a world that cannot say what is solid). */
export function pickAnchor(eye: V3, dir: V3, reach: number, w: World): Anchor | null {
  const solid = w.pointSolid
  if (!solid) return null
  const l = Math.hypot(dir.x, dir.y, dir.z) || 1, dx = dir.x / l, dy = dir.y / l, dz = dir.z / l
  const at = (s: number) => ({ x: eye.x + dx * s, y: eye.y + dy * s, z: eye.z + dz * s })
  if (solid(eye.x, eye.y, eye.z)) return null
  let hit = -1
  for (let s = GRAPPLE.probeStep; s <= reach + 1e-9; s += GRAPPLE.probeStep) { const p = at(s); if (solid(p.x, p.y, p.z)) { hit = s; break } }
  if (hit < 0) return null
  let lo = hit - GRAPPLE.probeStep, hi = hit
  for (let i = 0; i < 8; i++) { const m = (lo + hi) / 2, p = at(m); if (solid(p.x, p.y, p.z)) hi = m; else lo = m }
  const p = at(lo)   // the last free point: on the surface, outside it
  const hl = Math.hypot(dx, dz), nx = hl > 1e-6 ? dx / hl : 0, nz = hl > 1e-6 ? dz / hl : 0
  // a TOP: solid just under the point, free just above it (land, a box top). Anything else is a FACE.
  const top = solid(p.x, p.y - 0.12, p.z) && !solid(p.x, p.y + 0.12, p.z) && !solid(p.x + nx * 0.12, p.y + 0.05, p.z + nz * 0.12)
  if (top) return { ...p, face: false, lip: p.y, nx, nz }
  // a face: climb the face (just inside it) for the first free height within ledgeRise, with room to stand above it
  let lip: number | null = null
  const ix = p.x + nx * 0.2, iz = p.z + nz * 0.2
  for (let y = p.y; y <= p.y + GRAPPLE.ledgeRise + 1e-9; y += 0.1) {
    if (!solid(ix, y, iz) && !solid(ix, y + 0.9, iz) && !solid(ix, y + BODY_H - 0.05, iz)) {
      let a = y - 0.1, b = y   // refine the lip down to ~1 cm
      for (let i = 0; i < 6; i++) { const m = (a + b) / 2; if (solid(ix, m, iz)) a = m; else b = m }
      lip = b; break
    }
  }
  return { ...p, face: true, lip, nx, nz }
}

export interface Reel {
  /** where the FEET are reeled to */
  tx: number; ty: number; tz: number
  anchor: Anchor
  tune: GrappleTune
  /** current reel speed (m/s) and the line's direction this frame */
  v: number; ux: number; uy: number; uz: number
  t: number; maxT: number
  /** jump was held when the reel began: a cancel needs a fresh press */
  jumpWas: boolean
}

/** Where the feet go for this anchor: a top = onto it; a face = hanging off the line at the face, the body BODY_R + stopShort
 *  out from it, the hands (≈ 1.3 m over the feet) at the latch point. */
export function reelTarget(a: Anchor): V3 {
  if (!a.face) return { x: a.x, y: a.y, z: a.z }
  const back = BODY_R + GRAPPLE.stopShort
  // a face with a lip in reach: up the face to just over the lip (releaseReel hops the body forward onto it)
  return { x: a.x - a.nx * back, y: a.lip !== null ? a.lip + LIP_OVER : a.y - 1.3, z: a.z - a.nz * back }
}
/** m: a ledge reel brings the feet this far over the lip before the hop */
export const LIP_OVER = 0.1

/** A reel from the feet to the anchor, or null when the anchor is too near to bother (minDist). */
export function startReel(feet: V3, a: Anchor, tune: GrappleTune = GRAPPLE_TUNE, jumpHeld = false): Reel | null {
  const t = reelTarget(a)
  const d = Math.hypot(t.x - feet.x, t.y - feet.y, t.z - feet.z)
  if (d < GRAPPLE.minDist) return null
  return { tx: t.x, ty: t.y, tz: t.z, anchor: a, tune, v: 0, ux: 0, uy: 0, uz: 0, t: 0, maxT: d / Math.max(1, tune.pull) + GRAPPLE.slackSecs + tune.pull / GRAPPLE.accel, jumpWas: jumpHeld }
}

/** the walker body's fields a reel reads and writes (a LocoState is one) */
export interface Body { px: number; py: number; pz: number; hvx: number; hvz: number; vy: number; airborne: boolean }
export type ReelEnd = 'arrived' | 'blocked' | 'cancel' | 'timeout'

/** One frame of the reel. Moves the body along the line in bodyFree steps (sliding along a face that turns it), and returns
 *  null while it reels or how it ended. The caller lets go with releaseReel on any end. */
export function stepReel(r: Reel, b: Body, dt: number, w: Pick<LocoWorld, 'bodyFree'>, jump: boolean): ReelEnd | null {
  if (jump && !r.jumpWas) return 'cancel'
  r.jumpWas = jump
  r.t += dt
  if (r.t > r.maxT) return 'timeout'
  r.v = Math.min(r.tune.pull, r.v + GRAPPLE.accel * dt)
  const dx = r.tx - b.px, dy = r.ty - b.py, dz = r.tz - b.pz, d = Math.hypot(dx, dy, dz)
  if (d < 0.05) return 'arrived'
  r.ux = dx / d; r.uy = dy / d; r.uz = dz / d
  let left = Math.min(d, r.v * dt), moved = 0
  while (left > 1e-6) {
    const s = Math.min(GRAPPLE.subStep, left); left -= s
    const nx = b.px + r.ux * s, ny = b.py + r.uy * s, nz = b.pz + r.uz * s
    if (w.bodyFree(nx, nz, ny)) { b.px = nx; b.py = ny; b.pz = nz; moved += s; continue }
    // a face in the way: keep what of the step it allows (up a face, along it), never into it
    if (r.uy > 0 && b.py < r.ty && w.bodyFree(b.px, b.pz, ny)) { b.py = ny; moved += s * r.uy; continue }
    if (w.bodyFree(nx, b.pz, b.py)) { b.px = nx; moved += Math.abs(r.ux) * s; continue }
    if (w.bodyFree(b.px, nz, b.py)) { b.pz = nz; moved += Math.abs(r.uz) * s; continue }
    break
  }
  b.hvx = r.ux * r.v; b.hvz = r.uz * r.v; b.vy = r.uy * r.v; b.airborne = true
  const d1 = Math.hypot(r.tx - b.px, r.ty - b.py, r.tz - b.pz)
  if (d1 < 0.05) return 'arrived'
  if (moved < 1e-4 || d - d1 < 0.1 * Math.min(d, r.v * dt)) return 'blocked'   // held at a face: less than a tenth of the frame's pull got through
  return null
}

/** The vertical speed that carries the feet `rise` m up and `clear` past it (a ballistic arc under the walker's GRAVITY). */
export const hopSpeed = (rise: number, clear = GRAPPLE.hopClear) => Math.sqrt(2 * GRAVITY * Math.max(0, rise + clear))

/** Let go: the line's momentum (a share of it), plus the launch. A reel that brought the feet up to a latched ledge's lip hops
 *  forward onto it (over the lip, the arc clearing it by hopClear). A cancel keeps the momentum, no launch. Returns the hop's
 *  lip, or null. */
export function releaseReel(r: Reel, b: LocoState, end: ReelEnd): number | null {
  const carry = r.v * GRAPPLE.carry
  if (end === 'cancel') {
    launchKeeper(b, r.ux, r.uz, Math.hypot(r.ux, r.uz) * carry, Math.max(0, r.uy * carry))
    return null
  }
  const a = r.anchor
  if (a.face && a.lip !== null && b.py >= a.lip - 0.25) {   // ledge hop: up at the lip, forward over it
    launchKeeper(b, a.nx, a.nz, GRAPPLE.hopFwd, Math.max(r.tune.launch, hopSpeed(a.lip - b.py)))
    return a.lip
  }
  launchKeeper(b, r.ux, r.uz, Math.hypot(r.ux, r.uz) * carry, r.tune.launch + Math.max(0, r.uy * carry))
  return null
}
