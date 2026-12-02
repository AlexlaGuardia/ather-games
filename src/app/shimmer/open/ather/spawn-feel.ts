// BETA M363 (Alex 12-01: "if we take a compass as our player we want them to spawn in an upside down V formation but sporadic not
// linear so it doesnt show, mobs always appear in the players path as they move; consider how fast they travel through the map;
// radius like 40 m but not 100%"). A SPAWN-FEEL test flag, ?spawnfeel=1, whose knobs are URL params Alex changes while he plays:
//   inner  no-spawn radius round the keeper, m            [20]
//   outer  spawn radius, m (measured from the led centre) [40]
//   rate   new Hollows a minute while she moves           [30]  (standing still: STILL_SHARE of it)
//   wedge  full angle of the forward V, degrees           [90]
//   lead   seconds of travel the band is pushed ahead     [2]   (centre = feet + velocity x lead: a sprint still meets them)
//   jitter 0..1, how far a spawn may bleed past the V's edges and the band  [0.25]
//   cap    the most alive at once                         [200] (M361's ceiling, Alex 18:1x)
//   drop   a Hollow this far away AND behind her is let go, m  [100]
//   god=1  the keeper does not go down (off = normal hp)
//   seen=0 turn OFF the s2 rule below (A/B); default on
// Shape: the V points along her TRAVEL (velocity; standing still: where she faces, spawning at STILL_SHARE of the rate). Spawn
// times are a Poisson process (exponential gaps round the rate, never a metronome); angle and distance are uniform inside the V
// and the band, so they never form a line or a ring. The count climbs toward `cap` while she stays about (only far-behind ones go).
// Today's bodies and AI; no champion wakes and nothing pays (the layer reuses M361's noPay + unpaid). ★ PURE: combat-layer.tsx wires it.
// s2 (Alex playtest 12-01 18:28: "good as is", plus ONE rule): a Hollow never rises where she can SEE it appear. A candidate is
// rejected only if it is inside the camera frustum (small margin) AND the camera has a clear line to its body (head or feet; the
// land's relief + the structures). Occluded in frame (round a corner, behind a building or a hill) = allowed; out of frame = allowed.
// N candidates a spawn; all seen (a wide open plain) -> (a) the V's flanks just outside the frame's edge, (b) past the fog along her
// travel, (c) skip this one (the rate just slips). No new effect, no rise animation: they are simply there when she turns.
import { spawnHollow, groupPack, FLOATER, type Combat, type Terrain, type HollowKind } from './combat'
import { lineOfSight } from './obstacles'

export interface SpawnFeel { inner: number; outer: number; rate: number; wedge: number; lead: number; jitter: number; cap: number; drop: number; god: boolean; seen: boolean }
export const SPAWNFEEL_DEFAULTS: SpawnFeel = { inner: 20, outer: 40, rate: 30, wedge: 90, lead: 2, jitter: 0.25, cap: 200, drop: 100, god: false, seen: true }
/** the cap's ceiling (M361 HOLLOWTEST_MAX: a typo of 5000 must not hang a page) */
export const SPAWNFEEL_MAX_CAP = 500
/** standing still (slower than STILL_SPEED m/s): the V faces where she looks and the rate drops to this share */
export const STILL_SPEED = 0.5, STILL_SHARE = 0.25
/** the shortest gap between two spawns (s): a huge rate still spawns sporadically, not all on one frame */
export const MIN_GAP = 0.05

const num = (q: URLSearchParams, k: string, lo: number, hi: number, d: number) => {
  const v = q.get(k); if (v === null || v.trim() === '') return d
  const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d
}
/** ?spawnfeel=1 (+ knobs) -> the params, anything else -> null = off */
export function spawnFeelOf(search: string): SpawnFeel | null {
  const q = new URLSearchParams(search), on = q.get('spawnfeel')
  if (on === null || on === '0' || on === 'false') return null
  const D = SPAWNFEEL_DEFAULTS
  const inner = num(q, 'inner', 0, 300, D.inner)
  const outer = Math.max(inner + 1, num(q, 'outer', 1, 400, D.outer))
  return { inner, outer, rate: num(q, 'rate', 0, 6000, D.rate), wedge: num(q, 'wedge', 1, 360, D.wedge), lead: num(q, 'lead', 0, 10, D.lead),
    jitter: num(q, 'jitter', 0, 1, D.jitter), cap: Math.round(num(q, 'cap', 1, SPAWNFEEL_MAX_CAP, D.cap)), drop: Math.max(outer + 10, num(q, 'drop', 10, 2000, D.drop)),
    god: q.get('god') === '1', seen: q.get('seen') !== '0' }
}

/** what the layer keeps between frames (and checks read: __ather.spawnFeel) */
/** how: 'v' = inside the V as s1, 'flank' = fallback (a), 'far' = fallback (b). x/y/z = the body's feet; m = the camera's
 *  projection x view (column-major) c = the eye, f = the fog's end at that frame, so a check can project + trace the spawn itself (absent without a view). */
export interface SpawnLog { d: number; ang: number; inWedge: boolean; speed: number; still: boolean; how?: SpawnHow; x?: number; y?: number; z?: number; m?: number[]; c?: number[]; f?: number }
export type SpawnHow = 'v' | 'flank' | 'far'
export interface SpawnFeelState { p: SpawnFeel; vx: number; vz: number; lx?: number; lz?: number; next: number; spawned: number; dropped: number; log: SpawnLog[]; skipped: number; fell: { flank: number; far: number } }
export const newSpawnFeel = (p: SpawnFeel, rand: () => number = Math.random): SpawnFeelState =>
  ({ p, vx: 0, vz: 0, next: gap(p.rate, rand), spawned: 0, dropped: 0, log: [], skipped: 0, fell: { flank: 0, far: 0 } })

// ── s2: what the camera sees ──────────────────────────────────────────────────────────────────────────────────────────────────
/** the camera this frame: `m` = projectionMatrix x matrixWorldInverse (three's column-major elements), its eye, its horizontal
 *  half-angle and yaw (atan2(x, z)) for the flank fallback, and `far` = where the fog/draw distance hides everything */
export interface SpawnView { m: ArrayLike<number>; cx: number; cy: number; cz: number; halfH: number; yaw: number; far: number }
/** the frame's margin: a spawn just off the edge still counts as in frame (NDC 1 + this) */
export const FRAME_MARGIN = 0.1
/** candidates tried a spawn before the fallbacks */
export const SEEN_TRIES = 8
/** the flank fallback stands this far (deg) outside the frame's edge */
export const FLANK_PAST = 8
/** a body: feet a hand above the ground, head this far up (a floater: its hover added) */
export const BODY_FEET = 0.2, BODY_HEAD = 1.6

/** Is the world point inside the frame (in front of the eye, within NDC 1 + margin, nearer than the far plane)? */
export function inFrame(v: SpawnView, x: number, y: number, z: number, margin = FRAME_MARGIN): boolean {
  const m = v.m, w = m[3] * x + m[7] * y + m[11] * z + m[15]
  if (w <= 1e-6) return false
  const nx = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w, ny = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, nz = (m[2] * x + m[6] * y + m[10] * z + m[14]) / w
  return Math.abs(nx) <= 1 + margin && Math.abs(ny) <= 1 + margin && nz <= 1
}
/** a crest must stand this far over the sightline to hide (a graze is not cover: a march between samples might miss it) */
export const RELIEF_COVER = 0.3
/** Does the land's relief stand between a and b (by RELIEF_COVER)? (march ~0.75 m steps; the ends' first/last metre are skipped: the eye's own
 *  ground and the body's own footing are not a wall) */
export function reliefBlocks(heightAt: (x: number, z: number) => number, ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
  const L = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.ceil(L / 0.75))
  for (let i = 1; i < n; i++) {
    const t = i / n, d = t * L
    if (d < 1 || L - d < 1) continue
    const x = ax + (bx - ax) * t, z = az + (bz - az) * t, g = heightAt(x, z)
    if (Number.isFinite(g) && g > ay + (by - ay) * t + RELIEF_COVER) return true
  }
  return false
}
/** Could she see a Hollow standing at (x, z) appear? In frame AND a clear line from the eye to its head or its feet (`hover` > 0: a
 *  floater's head too, so one call covers either kind). Past the fog
 *  (`far`) = not seen. Occluded by the land or a structure = not seen, even in frame. */
export function seenAt(v: SpawnView, T: Terrain, x: number, z: number, hover = 0): boolean {
  if (Math.hypot(x - v.cx, z - v.cz) > v.far) return false
  const g = T.heightAt(x, z); if (!Number.isFinite(g)) return false
  for (const y of hover > 0 ? [g + BODY_FEET, g + BODY_HEAD, g + hover + BODY_HEAD] : [g + BODY_FEET, g + BODY_HEAD]) {
    if (!inFrame(v, x, y, z)) continue
    if (reliefBlocks(T.heightAt, v.cx, v.cy, v.cz, x, y, z)) continue
    if (T.structures && !lineOfSight(T.structures, v.cx, v.cy, v.cz, x, y, z)) continue
    return true
  }
  return false
}
const placeable = (T: Terrain, x: number, z: number) => T.walkable(x, z) && Number.isFinite(T.heightAt(x, z))
/** s2's spot: a V candidate she cannot see (SEEN_TRIES of them), else (a) the flanks just outside the frame's edge, (b) past the fog
 *  along her travel, else null (c: skip). Without a view or with seen=0: s1's pickSpot exactly. */
export function pickUnseen(p: SpawnFeel, T: Terrain, kx: number, kz: number, a: number, vx: number, vz: number, rand: () => number, view: SpawnView | null, hover = 0): { x: number; z: number; how: SpawnHow } | null {
  if (!view || !p.seen) { const at = pickSpot(p, T, kx, kz, a, vx, vz, rand); return at && { ...at, how: 'v' } }
  for (let t = 0; t < SEEN_TRIES; t++) {
    const at = pickSpot(p, T, kx, kz, a, vx, vz, rand)
    if (at && !seenAt(view, T, at.x, at.z, hover)) return { ...at, how: 'v' }
  }
  // (a) the flanks: just outside the frame's left / right edge, at the band's distance from her feet
  const edge = view.halfH + FLANK_PAST * Math.PI / 180, first = rand() < 0.5 ? 1 : -1
  for (let t = 0; t < 6; t++) {
    const side = t % 2 ? -first : first, an = view.yaw + side * (edge + rand() * 0.15), r = p.inner + rand() * (p.outer - p.inner)
    const x = kx + Math.sin(an) * r, z = kz + Math.cos(an) * r
    if (Math.hypot(x - kx, z - kz) >= p.inner && placeable(T, x, z) && !seenAt(view, T, x, z, hover)) return { x, z, how: 'flank' }
  }
  // (b) past the fog / draw distance along her travel (the eye's reach + a few metres)
  for (let t = 0; t < 4; t++) {
    const an = a + (rand() * 2 - 1) * 0.2, r = view.far + 5 + rand() * 10
    const x = view.cx + Math.sin(an) * r, z = view.cz + Math.cos(an) * r
    if (placeable(T, x, z) && !seenAt(view, T, x, z, hover)) return { x, z, how: 'far' }
  }
  return null
}

/** an exponential gap (s) round `perMin`: a Poisson process, so the times are sporadic. 0 rate = never. */
export function gap(perMin: number, rand: () => number): number {
  if (perMin <= 0) return Infinity
  return Math.max(MIN_GAP, -Math.log(1 - rand() * 0.999999) * 60 / perMin)
}

/** the keeper's travel velocity from her feet, frame to frame (smoothed ~0.25 s; a jump past 30 m = a teleport, reset) */
export function noteFeet(S: SpawnFeelState, x: number, z: number, dt: number) {
  if (S.lx === undefined || S.lz === undefined || dt <= 0) { S.lx = x; S.lz = z; return }
  const dx = x - S.lx, dz = z - S.lz; S.lx = x; S.lz = z
  if (Math.hypot(dx, dz) > 30) { S.vx = 0; S.vz = 0; return }
  const k = 1 - Math.exp(-dt / 0.25)
  S.vx += (dx / dt - S.vx) * k; S.vz += (dz / dt - S.vz) * k
}

/** the V's heading (radians, atan2(x, z)) and whether she counts as standing still: travel, else facing (`faceYaw`, same convention) */
export function headingOf(S: SpawnFeelState, faceYaw: number): { a: number; still: boolean; speed: number } {
  const speed = Math.hypot(S.vx, S.vz)
  return speed < STILL_SPEED ? { a: faceYaw, still: true, speed } : { a: Math.atan2(S.vx, S.vz), still: false, speed }
}

const wrap = (a: number) => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI }
/** the angle (deg) of (x, z) seen from the keeper, off heading `a` (atan2(x, z) convention) */
export const offHeading = (kx: number, kz: number, x: number, z: number, a: number) => wrap(Math.atan2(x - kx, z - kz) - a) * 180 / Math.PI

/** one spawn point: uniform inside the V (angle) and the band (distance) round the LED centre, then the jitter bleed. Never inside
 *  `inner` of her feet and never on unwalkable ground (tries a few, else null). */
export function pickSpot(p: SpawnFeel, T: Terrain, kx: number, kz: number, a: number, vx: number, vz: number, rand: () => number): { x: number; z: number } | null {
  const cx = kx + vx * p.lead, cz = kz + vz * p.lead, half = p.wedge * Math.PI / 360
  for (let t = 0; t < 10; t++) {
    const ja = (rand() * 2 - 1) * p.jitter * half * 0.5, jr = (rand() * 2 - 1) * p.jitter * (p.outer - p.inner) * 0.5
    const an = a + (rand() * 2 - 1) * half + ja, r = p.inner + rand() * (p.outer - p.inner) + jr
    const x = cx + Math.sin(an) * r, z = cz + Math.cos(an) * r
    if (Math.hypot(x - kx, z - kz) < p.inner) continue
    if (!T.walkable(x, z) || !Number.isFinite(T.heightAt(x, z))) continue
    return { x, z }
  }
  return null
}

/** One frame: count down the Poisson clock, spawn what came due (up to `cap` alive), let far-behind ones go. Returns how many rose. */
export function stepSpawnFeel(S: SpawnFeelState, c: Combat, T: Terrain, kx: number, kz: number, faceYaw: number, dt: number, rand: () => number = Math.random, view: SpawnView | null = null): number {
  const p = S.p, h = headingOf(S, faceYaw)
  // far behind her: let go (the count climbs while she stays about, not while she runs off and leaves a trail)
  const before = c.hollows.length
  c.hollows = c.hollows.filter(o => Math.hypot(o.x - kx, o.z - kz) <= p.drop || Math.abs(offHeading(kx, kz, o.x, o.z, h.a)) <= 90)
  S.dropped += before - c.hollows.length
  S.next -= dt
  let made = 0
  while (S.next <= 0) {
    S.next += gap(h.still ? p.rate * STILL_SHARE : p.rate, rand)
    if (c.hollows.length >= p.cap) continue
    // every candidate is judged for either body (feet, head, a floater's head): the kind is rolled after, as s1
    const at = pickUnseen(p, T, kx, kz, h.a, h.still ? 0 : S.vx, h.still ? 0 : S.vz, rand, view, view && p.seen ? FLOATER.hover : 0)
    if (!at) { if (view && p.seen) S.skipped++; continue }
    if (at.how !== 'v') S.fell[at.how]++
    const kind: HollowKind = rand() < FLOATER.share ? 'floater' : 'shambler'
    const ho = spawnHollow(c, T, at.x, at.z, kind)
    groupPack(c, [ho.id])
    const ang = offHeading(kx, kz, at.x, at.z, h.a)
    S.log.push({ d: +Math.hypot(at.x - kx, at.z - kz).toFixed(1), ang: +ang.toFixed(1), inWedge: Math.abs(ang) <= p.wedge / 2, speed: +h.speed.toFixed(2), still: h.still,
      how: at.how, ...(view ? { x: +at.x.toFixed(2), y: +(ho.y - (kind === 'floater' ? FLOATER.hover : 0)).toFixed(2), z: +at.z.toFixed(2), m: Array.from(view.m, v => +v.toFixed(5)), c: [+view.cx.toFixed(2), +view.cy.toFixed(2), +view.cz.toFixed(2)], f: +view.far.toFixed(1) } : {}) })
    if (S.log.length > 400) S.log.shift()
    made++; S.spawned++
  }
  return made
}

/** the dev readout under the flag (not player copy): the knobs, the live count, the last spawn */
export function readout(S: SpawnFeelState, alive: number): string {
  const p = S.p, l = S.log[S.log.length - 1]
  return `spawnfeel  inner ${p.inner}  outer ${p.outer}  rate ${p.rate}/min  wedge ${p.wedge}°  lead ${p.lead}s  jitter ${p.jitter}  cap ${p.cap}  drop ${p.drop}${p.god ? '  god' : ''}  seen ${p.seen ? 'hidden' : 'off'}\n` +
    `alive ${alive}/${p.cap}  spawned ${S.spawned}  let go ${S.dropped}${p.seen ? `  flank ${S.fell.flank}  far ${S.fell.far}  skipped ${S.skipped}` : ''}  speed ${Math.hypot(S.vx, S.vz).toFixed(1)} m/s` +
    (l ? `\nlast spawn ${l.d} m at ${l.ang}°${l.inWedge ? '' : ' (outside V)'}${l.still ? ' (still)' : ''}${l.how && l.how !== 'v' ? ` (${l.how})` : ''}` : '')
}
