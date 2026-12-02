// BETA M357 s3 (assets, 2026-12-01): Alex's fight notes (via Magii #21273), pure rules only.
//   (1) VOLLEY (?champ2=1): the champion FLINGS 9 globs UP off its arms and crown of drips (canon: no mouth, never spat); they ride
//       a ~3 s arc and SPLASH where they land. The pattern is ONE LINE along its aim, from a few metres out past where you stood:
//       the same lesson as the lunge strip ("step off the line"), so a newborn reads it the first time. Each landing spot is marked
//       on the ground for the whole arc (volley-marks.tsx). The spots are a pure function of where it stands and its aim, both
//       already on the wire, so a guest draws the host's volley exactly and the host alone says what a splash reached.
//   (2) LUNGE (?champ2=1): it hurts whatever its body passes through on the WHOLE way, a swept capsule step to step, not only
//       where it is when a frame lands.
//   (3) KNOCKBACK: its melee (slam, tear, the arm's reach, the lunge) shoves the keeper back a little (?champ2=1), and so does every
//       Hollow's melee blow (?hollows2=1). A short hop handed to the walker (shared/locomotion launchKeeper), so walls and ledges stay
//       the walker's own collision; capped per blow and per frame.
// Numbers are build (Jin), written up in docs/combat/m357-champion-rework.md section s3.
import type { Combat } from './combat'
import type { Champion } from './champion'

export const VOLLEY2 = {
  n: 9,              // globs (Alex: 8-9)
  first: 4,          // m out along the aim, the first landing spot
  gap: 2.1,          // m between landing spots (a 9-glob line runs 4 .. 20.8 m)
  flight: 3.0,       // s from the fling to the splash (Alex: ~3 s arc)
  g: 8,              // m/s2 on a glob (a spit's own is 2.5): with 3 s in the air it climbs ~7 m, "UP"
  splashR: 1.5,      // m: the splash's reach on the ground (a floater's is FLOATER.splashR)
  damage: 10,        // a splash (two overlap on the line, so standing on it costs 10-20; one step off costs 0). Sim s3: newborn solo died 7/40
}

/** the landing spots of one volley: a line along the unit aim (ax, az) from the champion at (x, z) */
export function volleyMarks(x: number, z: number, ax: number, az: number): { x: number; z: number }[] {
  const l = Math.hypot(ax, az) || 1, ux = ax / l, uz = az / l, out: { x: number; z: number }[] = []
  for (let k = 0; k < VOLLEY2.n; k++) { const d = VOLLEY2.first + k * VOLLEY2.gap; out.push({ x: x + ux * d, z: z + uz * d }) }
  return out
}

/** launch velocity so a glob leaving (ox, oy, oz) under gravity `g` lands at (tx, ty, tz) exactly `T` seconds later */
export function lobVel(ox: number, oy: number, oz: number, tx: number, ty: number, tz: number, T = VOLLEY2.flight, g = VOLLEY2.g) {
  return { vx: (tx - ox) / T, vz: (tz - oz) / T, vy: (ty - oy) / T + 0.5 * g * T }
}

/** where glob k leaves the body (metres: x its right, y up, z its facing): off the arms and the crown of drips in turn.
 *  `pts` = the model's fling points when the sprites lane hands them (champ2.ts CHAMP2.fling), else these */
const FLING_DEFAULT: [number, number, number][] = [[1.7, 2.6, 1.1], [-1.7, 2.6, 1.1], [0.5, 3.7, 0.4], [-0.5, 3.7, 0.4], [0, 3.9, 0.6]]
export function flingFrom(k: number, pts: readonly (readonly [number, number, number])[] = FLING_DEFAULT) { return pts[k % pts.length] }

/** the volley's act: VOLLEY2.n globs leave the fling points and arc onto volleyMarks(...) in VOLLEY2.flight s. `ghost` = a guest's copy
 *  of the host's (drawn, never hurts: the host says what a splash reached). `pts` = the model's fling points (champ2.ts) if any. */
export function lobVolley(c: Combat, ch: Champion, ghost?: boolean, pts?: readonly (readonly [number, number, number])[]) {
  const l = Math.hypot(ch.ax, ch.az) || 1, ax = ch.ax / l, az = ch.az / l, rx = az, rz = -ax   // its right, in the world
  const marks = volleyMarks(ch.x, ch.z, ax, az)
  marks.forEach((m, k) => {
    const o = flingFrom(k, pts?.length ? pts : FLING_DEFAULT), ox = ch.x + rx * o[0] + ax * o[2], oy = ch.y + o[1], oz = ch.z + rz * o[0] + az * o[2]
    const v = lobVel(ox, oy, oz, m.x, ch.y, m.z)
    c.spits.push({ x: ox, y: oy, z: oz, ...v, life: VOLLEY2.flight + 1.5, dmg: 0, splash: VOLLEY2.damage,
      lob: { tx: m.x, tz: m.z, g: VOLLEY2.g, splashR: VOLLEY2.splashR, t0: VOLLEY2.flight }, ...(ghost ? { ghost } : {}) })
  })
}

// ── (2) the swept lunge ── LUNGE_FRONT: m its body leads its feet along the aim while it lunges (the mantle's stoop, loose ~ chest +
//    its reach); the swept capsule runs from where it was to that front
export const LUNGE_FRONT = 1.5
// ── (2) the swept lunge ────────────────────────────────────────────────────────────────────────────────────────────────────
/** distance on the ground from (px, pz) to the segment (x0, z0)-(x1, z1) */
export function segDist(x0: number, z0: number, x1: number, z1: number, px: number, pz: number) {
  const sx = x1 - x0, sz = z1 - z0, L = sx * sx + sz * sz
  const t = L > 0 ? Math.max(0, Math.min(1, ((px - x0) * sx + (pz - z0) * sz) / L)) : 0
  return Math.hypot(px - (x0 + sx * t), pz - (z0 + sz * t))
}
/** the lunge's body this step: the capsule swept from where it was (x0, z0) to where it is (x1, z1), its front `front` m ahead
 *  along the aim (the mantle stoops forward of its feet), radius `r` */
export function sweptTouch(x0: number, z0: number, x1: number, z1: number, ax: number, az: number, front: number, r: number, px: number, pz: number) {
  return segDist(x0, z0, x1 + ax * front, z1 + az * front, px, pz) <= r
}

// ── (3) knockback ──────────────────────────────────────────────────────────────────────────────────────────────────────────
export const KNOCK = {
  champ: 1.4,        // m a champion's melee blow shoves the keeper (slam, tear, reach, lunge)
  mob: 0.7,          // m a Hollow's melee blow
  heavy: 0.9,        // m a gathered pooler's blow (mass >= 2: its stalker / warden forms)
  max: 1.8,          // m: no blow, nor several in one frame, shoves further than this
  up: 1.6,           // m/s up: a small hop so the walker carries it over grass lips (its ledge rules still apply)
}
const GRAV = 22, FRICTION = 13   // shared/locomotion GRAVITY / GROUND_FRICTION (champ-moves.test holds these to the source)
/** horizontal launch speed for a shove of `m` metres: the hop (2 up / g in the air), then ground friction bleeds the rest */
export const kickSpeed = (m: number) => Math.min(KNOCK.max, Math.max(0, m)) / (2 * KNOCK.up / GRAV + 1 / FRICTION)
/** metres a launch at `v` carries (the inverse of kickSpeed) */
export const kickMetres = (v: number) => v * (2 * KNOCK.up / GRAV + 1 / FRICTION)

export interface Kick { x: number; z: number; m: number
  /** BETA M131 s1: a PULL (a Rootwalker's snatch): `m` m toward it, past the shove cap (its own speed, pullSpeed); it wins over any shove that frame */
  pull?: boolean }
/** BETA M131 s1: launch speed for a pull of `m` m (kickSpeed's curve, capped at 3.5 m, not KNOCK.max) */
export const pullSpeed = (m: number) => Math.min(3.5, Math.max(0, m)) / (2 * KNOCK.up / GRAV + 1 / FRICTION)
/** a shove of `m` metres on the keeper at (px, pz), AWAY from (fx, fz); standing right on it, along (dx, dz) (its aim) */
export function kickFrom(fx: number, fz: number, px: number, pz: number, m: number, dx = 0, dz = 1): Kick {
  let x = px - fx, z = pz - fz, l = Math.hypot(x, z)
  if (l < 1e-3) { x = dx; z = dz; l = Math.hypot(x, z) || 1 }
  return { x: x / l, z: z / l, m: Math.min(KNOCK.max, Math.max(0, m)) }
}
/** several blows in one frame: the strongest one, never past the cap (a shove never stacks into a launch) */
export function addKick(prev: Kick | undefined, k: Kick): Kick {
  if (k.pull) return k; if (prev?.pull) return prev   // BETA M131 s1: a snatch's pull is never capped or out-shoved
  const m = Math.min(KNOCK.max, k.m)
  return prev && prev.m >= m ? prev : { x: k.x, z: k.z, m }
}
/** a Hollow's melee shove by its kind and gathered mass */
export const mobKnock = (kind: string, mass = 1) => (kind === 'pooler' && mass >= 2 ? KNOCK.heavy : KNOCK.mob)

/** the wire: a kick rides a hurt row as k: [x, z, m] (rounded); junk = null */
export const encodeKick = (k?: Kick) => (k ? { k: [Math.round(k.x * 100) / 100, Math.round(k.z * 100) / 100, Math.round(k.m * 100) / 100] } : {})
export function decodeKick(data: unknown): Kick | null {
  const k = (data as { k?: unknown })?.k
  if (!Array.isArray(k) || k.length !== 3 || !k.every(v => typeof v === 'number' && Number.isFinite(v))) return null
  const l = Math.hypot(k[0], k[1]); if (l < 0.5 || l > 1.5 || !(k[2] > 0)) return null
  return { x: k[0] / l, z: k[1] / l, m: Math.min(KNOCK.max, k[2]) }
}

// the hand-off to the walker (a frame's combat step -> the walker's next tick), as shared/boop.ts does for a punch
const S: { kick: Kick | null } = { kick: null }
export function sendKick(k: Kick) { S.kick = addKick(S.kick ?? undefined, k) }
export function takeKick(): Kick | null { const k = S.kick; S.kick = null; return k }
