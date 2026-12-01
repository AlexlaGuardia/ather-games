// ── NPCS AT THEIR POST ARE NOT STATUES (BETA M229 s2, Alex 11-27: "our npcs are pretty much statues") ────────────────────────
// s1 (npc-face.ts) turns a figure to the keeper in a talk. s2 is the life in between: a figure the placing code stands at a POST
// (Fennel by her door, the Glade friends, Greg on his bench, the Exchange attendants, Moglins round a table, the continent's door
// folk) now and then takes a short step within `r` of the post, glances round, turns a little, shifts its weight, and always comes
// back. Opt-in per placer (the `idle` prop on the rigs), so a bench preview or a figure the code already walks never wanders.
// No new animation: a step plays the rig's own walk ('walk' / 'waddle'); the rest is offsets under the placer's own transform.
//   * the keeper comes near (NEAR): the figure walks home to its post and stands, so the E prompt and the talk find it there
//   * a talk is the figure's (s1 claims it): it stands STILL where it is, every idle turn eases out fast, s1's face-turn wins
//   * seeded per figure: no two start or step in sync
// Pure: one step function over a small state; npc-idle.test.ts.

export interface IdleSpec {
  /** how far from the post a step may go (m); 0 = never steps (seated: glance + weight only) */
  r: number
  /** steps only sideways along the post's own left/right (behind a counter, round a table): never forward or back */
  lateral?: boolean
}
/** 'free' = idle life; 'home' = the keeper is near: walk back to the post and stand; 'talk' = the talk is ours: stand still */
export type IdleMode = 'free' | 'home' | 'talk'

export interface IdleState {
  /** offset from the post, in the post's own frame (m; +z = the way the post faces) */
  x: number; z: number
  /** body turn from the post's facing, head glance on top of the head's pose, weight shift (a small roll) (rad) */
  yaw: number; glance: number; lean: number
  /** what the current beat wants */
  tx: number; tz: number; tyaw: number; tglance: number; tlean: number
  /** seconds left in the beat (counts while not stepping) */
  left: number
  moving: boolean
  rng: number
}

/** the keeper within this (m) of the figure or its post: it goes home and waits */
export const IDLE_NEAR = 3.5
/** stepping pace (m/s): an unhurried shuffle */
export const IDLE_WALK = 0.55
/** a glance's reach (rad) and a weight shift's lean (rad) */
export const GLANCE_MAX = 0.85, LEAN_MAX = 0.035
/** turn rates: an idle turn is slow; in a talk it clears fast so s1's face-turn owns the figure */
export const IDLE_TURN = 1.6, IDLE_TURN_TALK = 5
const ARRIVE = 0.03

/** mulberry32 over an integer state: the next state and a 0..1 draw */
export function rand(s: number): [number, number] {
  let t = (s + 0x6d2b79f5) | 0
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return [(s + 0x6d2b79f5) | 0, ((t ^ (t >>> 14)) >>> 0) / 4294967296]
}

/** a figure's start: at its post, its first beat a little way off (seeded so a row of figures does not move as one) */
export function idleInit(seed: number): IdleState {
  let rng = (Math.floor(Math.abs(seed) * 7919) + 104729) | 0, u: number
  ;[rng, u] = rand(rng)
  return { x: 0, z: 0, yaw: 0, glance: 0, lean: 0, tx: 0, tz: 0, tyaw: 0, tglance: 0, tlean: 0, left: 0.3 + u * 1.8, moving: false, rng }
}

const toward = (from: number, to: number, rate: number, cap: number, dt: number) => {
  const d = to - from, step = d * Math.min(1, rate * dt * 2.2)
  if (Math.abs(d) < 1e-3) return to
  return from + Math.max(-cap * dt, Math.min(cap * dt, step))
}
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

/** pick the next beat: a step (a spot within r, or home), a glance, a weight shift, or a small turn; then a hold */
export function nextBeat(s: IdleState, spec: IdleSpec): IdleState {
  let rng = s.rng, u: number, v: number, w: number
  ;[rng, u] = rand(rng); [rng, v] = rand(rng); [rng, w] = rand(rng)
  const n: IdleState = { ...s, rng, tglance: 0, tlean: 0 }
  const away = Math.hypot(s.x, s.z) > 0.15
  if (spec.r > 0 && u < 0.38) {
    if (away && v < 0.45) { n.tx = 0; n.tz = 0 }   // back to the post
    else if (spec.lateral) { n.tx = (v * 2 - 1) * spec.r; n.tz = 0 }
    else {   // ahead of the post or beside it, never back into what it stands against
      const a = (v * 2 - 1) * 1.75, d = spec.r * (0.45 + 0.55 * w)
      n.tx = Math.sin(a) * d; n.tz = Math.max(-0.2 * spec.r, Math.cos(a) * d)
    }
    n.tyaw = 0
    n.left = 0.8 + w * 1.6
  } else if (u < 0.7) {   // look round: the head, then back
    n.tglance = (v < 0.5 ? -1 : 1) * GLANCE_MAX * (0.5 + 0.5 * w)
    n.left = 1.2 + w * 1.5
  } else if (u < 0.86) {   // shift the weight onto one foot
    n.tlean = (v < 0.5 ? -1 : 1) * LEAN_MAX
    n.tyaw = s.tyaw
    n.left = 2 + w * 2
  } else {   // turn a little and stand
    n.tyaw = spec.r > 0 || v < 0.5 ? (v * 2 - 1) * 0.6 : 0
    n.left = 1.5 + w * 2.5
  }
  return n
}

/** One frame. dt is capped like s1's (a long frame never snaps). */
export function idleStep(s: IdleState, dt: number, spec: IdleSpec, mode: IdleMode): IdleState {
  dt = Math.max(0, Math.min(0.1, dt))
  let n: IdleState = { ...s }
  if (mode !== 'free') {
    n.tyaw = 0; n.tglance = 0; n.tlean = 0
    if (mode === 'home') { n.tx = 0; n.tz = 0 } else { n.tx = n.x; n.tz = n.z }   // a talk: stand where it is
    n.left = Math.max(n.left, 0.8)   // when it is let go, a breath before the next beat
  } else if (!n.moving && (n.left -= dt) <= 0) n = nextBeat(n, spec)
  const dx = n.tx - n.x, dz = n.tz - n.z, d = Math.hypot(dx, dz)
  const turn = mode === 'talk' ? IDLE_TURN_TALK : IDLE_TURN
  const k = Math.min(d, IDLE_WALK * dt)
  if (d > ARRIVE || (n.moving && d > 0)) {
    // face the way it steps (a sideways step turns most of the way; a step back is a back-step, not a full turn round)
    const head = Math.atan2(dx, dz), want = Math.abs(head) > 2.2 ? 0 : head * 0.8
    n.yaw = toward(n.yaw, want, 3, 2.2, dt)
    if (k >= d) { n.x = n.tx; n.z = n.tz } else { n.x += dx / d * k; n.z += dz / d * k }
    n.moving = k < d
  } else {
    n.moving = false
    n.yaw = toward(n.yaw, wrap(n.tyaw), turn, turn, dt)
  }
  n.glance = toward(n.glance, n.tglance, mode === 'talk' ? 6 : 3, mode === 'talk' ? IDLE_TURN_TALK : 2.5, dt)
  n.lean = toward(n.lean, n.moving ? 0 : n.tlean, 2, 0.1, dt)
  // never past the radius (a clamp, not a hope)
  const o = Math.hypot(n.x, n.z), lim = spec.r + 1e-6
  if (o > lim) { n.x *= lim / o; n.z *= lim / o }
  return n
}

/** the figure's idle mode: the talk is ours > the keeper is near (the figure or its post) > free */
export function idleMode(talkMine: boolean, keeperToFigure: number, keeperToPost: number): IdleMode {
  return talkMine ? 'talk' : Math.min(keeperToFigure, keeperToPost) < IDLE_NEAR ? 'home' : 'free'
}

/** the posts the game stands figures at (one place, so a tuning pass is one edit) */
export const IDLE_OPEN: IdleSpec = { r: 0.9 }             // open ground in front: the Glade friends + folk, Fennel at her door
export const IDLE_DOOR: IdleSpec = { r: 0.6 }             // a continent shop door
export const IDLE_COUNTER: IdleSpec = { r: 0.5, lateral: true }   // behind a counter / round a table: side steps only
export const IDLE_SEATED: IdleSpec = { r: 0 }             // on a seat: glance, turn a little, shift; never steps
