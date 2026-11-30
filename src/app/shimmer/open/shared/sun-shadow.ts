// ── BETA M286 s4: ONE SUN SHADOW, NEAR THE PLAYER (the rules; the view is sun-shadow-view.ts) ──────────────────────────────
// The day-night Core (day-night.tsx) casts ONE directional shadow map, 1024², over a small box that follows the keeper.
//   · the box's centre snaps to the map's texel grid IN LIGHT SPACE, so walking slides the box a whole texel at a time and a
//     shadow edge never crawls (the shimmer a free-floating box gives)
//   · the map re-renders on move; standing, at a low rate (bodies still breathe / walk round you), never at night
//   · casters: every body with a blob anchor (keeper, spirits, Mana'mals, Moglins, folk), plus near-copies of tagged instanced
//     props (trees, scenery: only the instances inside the box); receivers: the ground + props, never the bodies themselves
//   · a blob disc (s1) inside the box fades to a soft contact shade (the real shadow carries the shape); outside it stays full
// Off: gfx shadows 'off' (play3d/gfx.ts, the existing quality pick), or ?sunshadow=0 for a before / after of the same scene.
import * as THREE from 'three'

export const SUN_SHADOW = {
  map: 1024,
  /** half-width of the box, m: 2 * half / map = one texel (~3 cm) */
  half: 16,
  /** the light sits this far up its own direction from the box centre; near / far span trees ~20 m tall at the box's edge */
  dist: 60, near: 1, far: 130,
  bias: -0.0004, normalBias: 0.035,
  /** PCF softening, texels */
  radius: 2,
  /** standing still, the map re-renders every Nth frame (15 Hz at 60) */
  idleEvery: 4,
  /** the focus moved more than this (m) since the last render = a move */
  moveEps: 0.02,
  /** below this share of the day's sun the map is not rendered at all (night: the Core does not light the ground) */
  minSun: 0.05,
  /** near-copies of tagged instanced props: an instance within half + this (m, the crown's reach) of the centre casts */
  propReach: 6,
  /** a plain prop mesh casts when its bound radius (world) is under this, m: a tree, a crate, a wall; never a whole plot */
  propMaxR: 12,
  /** near-copy instances per tagged mesh at most */
  propCap: 160,
  /** the near-copies refill when the centre moved this far (m): props do not move, the box does */
  refillStep: 1.5,
  /** a blob disc well inside the box keeps this much of its darkness (a contact shade under the real shadow) */
  blobInside: 0.35,
  /** the layer only the shadow camera sees (near-copies cast but never draw in the main pass, never take a ray) */
  layer: 7,
} as const

export const texelOf = (half = SUN_SHADOW.half, map = SUN_SHADOW.map) => (2 * half) / map

const _m = new THREE.Matrix4(), _r = new THREE.Matrix4(), _o = new THREE.Vector3(), _v = new THREE.Vector3()
/** the light's own frame (the rotation a camera at `dir` looking at the origin with `up` wears) */
export function lightBasis(out: THREE.Matrix4, dir: THREE.Vector3, up = THREE.Object3D.DEFAULT_UP): THREE.Matrix4 {
  return out.lookAt(dir, _o.set(0, 0, 0), up)
}

/** the box centre: `focus` moved to the nearest texel corner of the light-space grid (x, y across the light; depth kept) */
export function snapFocus(out: THREE.Vector3, focus: { x: number; y: number; z: number }, dir: THREE.Vector3, texel = texelOf()): THREE.Vector3 {
  lightBasis(_m, dir)
  _r.copy(_m).transpose()   // pure rotation: inverse = transpose
  _v.set(focus.x, focus.y, focus.z).applyMatrix4(_r)
  _v.x = Math.round(_v.x / texel) * texel
  _v.y = Math.round(_v.y / texel) * texel
  return out.copy(_v).applyMatrix4(_m)
}

/** light-space x, y of a world point (the check / test reads it) */
export function lightXY(p: THREE.Vector3, dir: THREE.Vector3): { x: number; y: number } {
  lightBasis(_m, dir); _r.copy(_m).transpose()
  _v.copy(p).applyMatrix4(_r)
  return { x: _v.x, y: _v.y }
}

/** does the map re-render this frame? */
export function shouldRender(s: { moved: number; frame: number; sun: number; forced?: boolean }): boolean {
  if (s.sun < SUN_SHADOW.minSun) return false
  if (s.forced) return true
  if (s.moved > SUN_SHADOW.moveEps) return true
  return s.frame % SUN_SHADOW.idleEvery === 0
}

/** a blob disc at (x, z): how much of its darkness it keeps with the shadow box live round (cx, cz).
 *  Full outside the box, `blobInside` well inside, a smooth ramp over the box's outer quarter. */
export function blobKeep(x: number, z: number, live: { on: boolean; cx: number; cz: number; half: number }): number {
  if (!live.on) return 1
  const d = Math.max(Math.abs(x - live.cx), Math.abs(z - live.cz)) / live.half   // the box is square in xz near enough
  const t = Math.min(1, Math.max(0, (d - 0.7) / 0.25))   // 0 inside 70 %, 1 past 95 %
  return SUN_SHADOW.blobInside + (1 - SUN_SHADOW.blobInside) * t * t * (3 - 2 * t)
}

/** the live box, written by the view each frame and read by the blob pass (same canvas, same frame) */
export const sunShadowLive = { on: false, cx: 0, cz: 0, half: SUN_SHADOW.half as number }
