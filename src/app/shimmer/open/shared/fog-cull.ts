// ── BETA M293 s5: THE FOG CULL, one shared rule (2026-11-29) ─────────────────────────────────────────────────────────────
// Every loaded 1 km Wilds tile mounted its settlements, fair tents, the hall, lots and figures, so a frame submitted props a
// kilometre off that the fog had already painted out. This is the rule that drops them, for any GROUP (never terrain/sky/water).
// Linear three.js fog is keyed on VIEW DEPTH (-mvPosition.z), not on distance: a point at distance d, theta off the view axis,
// sits at depth d*cos(theta), and the widest theta still on screen is the frustum CORNER. So a group is fully fogged (every
// pixel it could draw is fog colour) only once its NEAREST point is further than fogFar / cos(corner). That is the threshold:
// rotation-invariant, so turning the head never pops anything in. Plus a margin for the walk between two checks.
// PURE (no three, no React): the decision and its threshold; shared/fog-cull-group.tsx applies it a few times a second.

/** metres added to the threshold: covers the keeper's travel between two checks (checked every CHECK_S, or sooner on a MOVE_M step) */
export const FOG_CULL_MARGIN = 12
/** seconds between two checks of a group while the camera stands still or strolls */
export const CHECK_S = 0.25
/** a camera step longer than this re-checks at once (a trip, a fall, a dash), so nothing near is left hidden for a quarter second */
export const MOVE_M = 6

/** 1 / cos(the frustum corner's angle off the view axis) for a perspective camera (vertical fov in DEGREES, aspect = w/h) */
export function cornerStretch(fovDeg: number, aspect: number): number {
  const tv = Math.tan((fovDeg * Math.PI) / 360), th = tv * aspect
  return Math.sqrt(1 + tv * tv + th * th)
}

/** the distance past which a sphere's nearest point can only be painted fog colour (+ margin); Infinity = never cull */
export function fogCullDistance(fogFar: number | null, fovDeg: number, aspect: number, margin = FOG_CULL_MARGIN): number {
  if (fogFar === null || !Number.isFinite(fogFar) || fogFar <= 0 || !(fovDeg > 0) || !(aspect > 0)) return Infinity
  return fogFar * cornerStretch(fovDeg, aspect) + margin
}

/** true = hide the group: its bounding sphere (centre distance `dist` from the camera, radius r) lies wholly beyond `cullDist` */
export function fogHidden(dist: number, r: number, cullDist: number): boolean {
  if (!Number.isFinite(cullDist) || !Number.isFinite(dist) || !Number.isFinite(r) || r < 0) return false
  return dist - r > cullDist
}

/** re-check now? (time since the last check, the camera's step since then, squared) */
export function dueCheck(sinceS: number, stepSq: number): boolean {
  return sinceS >= CHECK_S || stepSq > MOVE_M * MOVE_M
}
