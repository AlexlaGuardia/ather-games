// ── BETA M286 s4: ONE SUN SHADOW, NEAR THE PLAYER (the rules; the view is sun-shadow-view.ts) ──────────────────────────────
// The day-night Core (day-night.tsx) casts ONE directional shadow map, 1024², over a small box that follows the keeper.
//   · the box's centre snaps to the map's texel grid IN LIGHT SPACE, so walking slides the box a whole texel at a time and a
//     shadow edge never crawls (the shimmer a free-floating box gives)
//   · the map re-renders on move (every 2nd frame, s4b); standing, at a low rate (bodies still breathe / walk round you), never at night
//   · casters: every body with a blob anchor (keeper, spirits, Mana'mals, Moglins, folk), plus near-copies of tagged instanced
//     props (trees, scenery) and prop-sized meshes, BATCHED BY KIND (s4b: one kind = one instanced copy = one draw), the kinds
//     nearest the box first within a draw budget; receivers: the ground + props, never the bodies themselves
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
  /** moving, every Nth frame (s4b: 30 Hz at 60; the box snaps a texel at a time, so a skipped frame never shows) */
  moveEvery: 2,
  /** the focus moved more than this (m) since the last render = a move */
  moveEps: 0.02,
  /** below this share of the day's sun the map is not rendered at all (night: the Core does not light the ground) */
  minSun: 0.05,
  /** near-copies of tagged instanced props: an instance within half + this (m, the crown's reach) of the centre casts */
  propReach: 6,
  /** a plain prop mesh casts when its bound radius (world) is under this, m: a tree, a crate, a wall; never a whole plot */
  propMaxR: 12,
  /** near-copy instances per kind at most */
  propCap: 160,
  /** s4b: a plain prop smaller than this (bound radius, m) never casts: pots, flowers, pebbles read as nothing in a 3 cm texel map */
  propMinR: 0.35,
  /** s4b: the shadow pass's prop + tree draws at most (bodies are extra). Casters are batched by KIND (one geometry shape + depth
   *  state = one instanced near-copy = one draw however many sit in the box), and kinds are taken nearest first (big things count
   *  as nearer: score = distance - 2 x radius) until the draws run out. 11-30 s4 drew ~79 prop meshes one by one (+83 draws). */
  kindDraws: 7,
  /** s4b: body meshes casting at most. Only bodies inside the box (+ bodyReach m) cast; the draws go round-robin, nearest body
   *  first and its biggest mesh first, so keeper + trio + the Moglin each get their main mesh before anyone gets a second (an eye,
   *  a tool). 11-30 prod: 19-64 body meshes were flagged, ~20 drew on a shadow frame. kindDraws + bodyDraws = the Wilds' +15. */
  bodyDraws: 8,
  bodyReach: 2,
  /** a body mesh under this bound radius (m) never casts (eyes, buttons: inside the body's own shadow anyway) */
  bodyMinR: 0.06,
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
/** BETA M524 (Alex 12-10: Brightstead's buildings' shadows blinked): a mesh that runs its OWN shadow LOD (the M502 city shells /
 *  detail, the M396 plaza tower: castShadow / receiveShadow by distance) carries userData.ownShadow, and the once-a-second scan
 *  leaves both flags alone. Before, the scan dropped castShadow every 60 frames and the city put it back every second, so the map
 *  caught the buildings casting on some renders and not on others. */
export const OWN_SHADOW = 'ownShadow'
export function scanSkips(o: THREE.Object3D): boolean { return !!(o.userData.sunCopy || o.userData[OWN_SHADOW]) }

export function shouldRender(s: { moved: number; frame: number; sun: number; forced?: boolean }): boolean {
  if (s.sun < SUN_SHADOW.minSun) return false
  if (s.forced) return true
  if (s.moved > SUN_SHADOW.moveEps) return s.frame % SUN_SHADOW.moveEvery === 0
  return s.frame % SUN_SHADOW.idleEvery === 0
}

/** s4b: the kind of a caster for the shadow pass: the same shape + the same depth state draw as one instanced copy.
 *  r3f makes a fresh geometry per tile for the same tree kind, so a parametric geometry keys by its parameters, not its uuid.
 *  Colour does not matter to a depth map; side / alpha-test / a map under an alpha test do. */
export function casterKind(geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[]): string {
  const p = (geo as THREE.BufferGeometry & { parameters?: unknown }).parameters
  const g = p ? `${geo.type}${JSON.stringify(p)}` : geo.uuid
  const mk = (m: THREE.Material) => `${m.side}${m.alphaTest > 0 ? `a${m.uuid}` : ''}`
  return `${g}|${Array.isArray(mat) ? `[${mat.map(mk).join(',')}]${geo.groups.length}` : mk(mat)}`
}

/** s4b: which kinds cast. `kinds` = each kind's best (lowest) score and its draw cost; taken lowest score first while the draws
 *  last (a kind too dear for what is left is skipped, a cheaper farther one can still fit). */
export function pickKinds(kinds: Iterable<{ key: string; score: number; draws: number }>, budget = SUN_SHADOW.kindDraws as number): Set<string> {
  const out = new Set<string>(); let left = budget
  for (const k of [...kinds].sort((a, b) => a.score - b.score)) { if (k.draws <= left) { out.add(k.key); left -= k.draws } if (left <= 0) break }
  return out
}
/** s4b: which body meshes cast: bodies (each with its distance and its meshes' radius + draw cost) nearest first, round-robin by
 *  each body's meshes biggest first, while the draws last. Returns [body index, mesh index] pairs. */
export function pickBodyMeshes(bodies: readonly { d: number; meshes: readonly { r: number; draws: number }[] }[], budget = SUN_SHADOW.bodyDraws as number,
  minR = SUN_SHADOW.bodyMinR as number): [number, number][] {
  const order = bodies.map((b, i) => ({ i, d: b.d, ms: b.meshes.map((m, j) => ({ j, r: m.r, draws: m.draws })).filter(m => m.r >= minR).sort((x, y) => y.r - x.r) }))
    .sort((a, b) => a.d - b.d)
  const out: [number, number][] = []; let left = budget
  for (let round = 0; left > 0; round++) {
    let any = false
    for (const b of order) { const m = b.ms[round]; if (!m) continue; any = true; if (m.draws <= left) { out.push([b.i, m.j]); left -= m.draws } if (left <= 0) break }
    if (!any) break
  }
  return out
}

/** s4b: the pick score of a caster: distance from the box centre (xz) less twice its bound radius (a tree 15 m off beats a pot at 3) */
export const casterScore = (dx: number, dz: number, r: number) => Math.sqrt(dx * dx + dz * dz) - 2 * r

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
