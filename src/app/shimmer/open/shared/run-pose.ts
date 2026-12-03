// ── THE RUN POSE (BETA M369, Alex 12-02 21:27Z: "when running the gun should have like a down-facing position up against the player")
// While the keeper SPRINTS with a gun drawn, the first-person gun drops to a low ready: muzzle down and across, pulled in against the
// body. It eases in once the sprint is on, eases back up when the keeper slows, and AIMING or FIRING cancels it at once (the gun
// snaps up fast, so a shot is never fired from the hip of a low-ready gun for long).
// ★ PURE (no React, no three): fp-gun.tsx steps it and applies RUN_POSE's offsets. Node test: m369.test.ts.
// Third person: the doll draws no gun model (only an 'aim' clip while standing), so there is nothing to lower there.
import { WALK_SPEED } from './locomotion'

export const RUN_POSE = {
  IN: 0.22,        // s to drop into the low ready once sprinting
  OUT: 0.14,       // s to come back up when the sprint ends
  CANCEL: 0.06,    // s to come back up when the keeper aims or fires (the fast one)
  FIRE_HOLD_MS: 400,   // a round this recent keeps the gun up
  // the low ready (camera space, added to the hip hold): in toward the chest, down, a touch closer; muzzle down and across the body
  DX: -0.09, DY: -0.07, DZ: 0.1,
  PITCH: -0.75, YAW: 0.5, ROLL: 0.32,
} as const

/** the sprint line: the walker's own 'sprint' test (walker.tsx: speed > WALK_SPEED + 0.3), scaled by the keeper's speedMult so a slow
 *  gun (a Weight rune) still reads its sprint */
export const runAtFor = (speedMult: number) => (WALK_SPEED + 0.3) * (speedMult > 0 ? speedMult : 1)

export interface RunPoseIn { speed: number; runAt: number; aiming: boolean; firedAgoMs: number }
export type RunPoseWant = 'low' | 'up' | 'cancel'
/** what the pose wants this frame: aiming / a fresh round = 'cancel' (snap up), sprinting = 'low', else 'up' */
export function runPoseWant(i: RunPoseIn): RunPoseWant {
  if (i.aiming || i.firedAgoMs < RUN_POSE.FIRE_HOLD_MS) return 'cancel'
  return i.speed > i.runAt ? 'low' : 'up'
}
/** one step of the pose: t 0 = the normal hold, 1 = the full low ready */
export function stepRunPose(t: number, i: RunPoseIn, dt: number): number {
  const w = runPoseWant(i)
  const nt = w === 'low' ? t + dt / RUN_POSE.IN : t - dt / (w === 'cancel' ? RUN_POSE.CANCEL : RUN_POSE.OUT)
  return Math.max(0, Math.min(1, nt))
}
