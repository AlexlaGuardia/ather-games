// BETA M494 s3: edge detectors for the arcade cabinets' new SFX events (atherdash, gravitar, driftling, squall, rekindle).
// A cabinet's state is read every frame; these turn a level into ONE cue at the moment it changes, so a take never machine-guns.
// Pure, unit-tested (sfx-cues.test.ts). The events themselves play only their yayed take (lib/arcade/sfx.ts cfg.takes).

/** a level that dropped to / under `th` this frame (gravitar fuel-low). Re-arms by itself once the level climbs back over `th`. */
export const fellTo = (prev: number, now: number, th: number) => prev > th && now <= th
/** a clock that crossed `at` this frame (squall ramp: the late tier begins at RAMP_T) */
export const crossed = (prev: number, now: number, at: number) => prev < at && now >= at
/** a run-high step: the integer level beat the run's best so far (driftling deeper: a new depth tier). Returns [fire, newMax]. */
export function stepUp(level: number, max: number): [boolean, number] {
  const l = Math.floor(level)
  return l > max ? [true, l] : [false, max]
}
/** rekindle mud: the board has MORE muddied (mixed-hue) cells after a turn than before it */
export function muddied(before: Iterable<unknown> | null, after: Iterable<unknown>): boolean {
  const n = (h: Iterable<unknown>) => { let k = 0; for (const v of h) if (v === 'mixed') k++; return k }
  return n(after) > (before ? n(before) : 0)
}
/** dewdrop bloom-ending: the wildbloom's clock fell into its last `th` seconds this frame. A clock wiped to 0 (a lost life, a new
 *  warren) is not a wear-off; a fresh bloom refills the clock and re-arms it. */
export const wearingOff = (prev: number, now: number, th: number) => fellTo(prev, now, th) && now > 0
/** dewdrop combo: the second+ Moglin bumped home in the same bloom (w.combo counts them; the score doubles from the second) */
export const isCombo = (eaten: boolean, combo: number) => eaten && combo >= 2
