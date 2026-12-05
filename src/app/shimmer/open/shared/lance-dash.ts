// BETA M441 (Alex 12-05, Move Bench): PRESSURE LANCE IS A DASH. "Shoots the player forward like a lance": a fast straight run along
// the aim (the camera's yaw, so keyboard+mouse and a pad aim it the same way), `dist` m at `speed` m/s, and the first wall stops it
// SHORT (never through: every sub-step asks the walker's own bodyFree, and a half-step rise is climbed like the walker climbs it).
// ★ PURE: the page owns the state (one dash at a time) and calls dashStep from the walker's tick. lance-dash.test.ts pins the math.
import type { LocoWorld } from './locomotion'

/** the longest sub-step (m): a body (BODY_R ~0.3) can never skip a wall thinner than this */
export const DASH_SUBSTEP = 0.2
/** a rise the dash climbs on its own (the walker's STEP_CAPTURE: a half block is a step, a full block is a wall) */
export const DASH_STEP_UP = 0.55
/** what the keeper keeps of the dash when it ends (m/s along the aim): it runs out of the lance, it does not stop dead */
export const DASH_EXIT_SPEED = 6.5

export interface Dash { dirX: number; dirZ: number; left: number; speed: number; went: number; blocked: boolean }
export type DashWorld = Pick<LocoWorld, 'bodyFree' | 'floorAt'>
export interface DashBody { px: number; py: number; pz: number }

/** A dash along the camera's yaw (the walker's forward is (-sin yaw, -cos yaw)). Zero / bad numbers = no dash. */
export function startDash(yaw: number, dist: number, speed: number): Dash | null {
  if (!(dist > 0) || !(speed > 0) || !Number.isFinite(yaw)) return null
  return { dirX: -Math.sin(yaw), dirZ: -Math.cos(yaw), left: dist, speed, went: 0, blocked: false }
}

/** One frame of the dash: moves the body up to speed*dt along the aim in sub-steps, stopping at the last free spot before a wall.
 *  Returns true while the dash is still running (false = it ended this frame: distance spent, or a wall). */
export function dashStep(d: Dash, b: DashBody, dt: number, w: DashWorld): boolean {
  if (d.left <= 0 || d.blocked) return false
  let budget = Math.min(d.left, d.speed * Math.max(0, dt))
  while (budget > 1e-6) {
    const step = Math.min(DASH_SUBSTEP, budget)
    const nx = b.px + d.dirX * step, nz = b.pz + d.dirZ * step
    if (w.bodyFree(nx, nz, b.py)) { b.px = nx; b.pz = nz }
    else {
      const ft = w.floorAt(nx, nz, b.py, DASH_STEP_UP)
      if (ft !== null && ft > b.py && ft - b.py <= DASH_STEP_UP + 1e-6 && w.bodyFree(nx, nz, ft)) { b.px = nx; b.pz = nz; b.py = ft }
      else { d.blocked = true; d.left = 0; return false }   // a wall: stop here, short of it
    }
    d.went += step; d.left -= step; budget -= step
  }
  return d.left > 1e-6
}
