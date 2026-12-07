// SQUALL — a mote of Ather caught in the void's squall. No offense, no shots, no shield:
// pure evasion. The void rains telegraphed projectile PATTERNS that escalate the longer you
// last; you read them, weave the gaps, and graze close for extra score. Score = survival time
// (+ graze risk-reward). A brand-new mood for the lineup: defenseless survival. Deterministic
// from a seed (mulberry32) for the Daily.
//
// Pure sim (no canvas, no React). The page sets a heading each frame and calls tick(); it reads
// the events for sound/FX and the world fields (bullets, warnings) to render the vector-glow storm.

import { mulberry32, type Rng } from '@/lib/arcade/rng'
import { announceBest } from '@/lib/arcade/best-event'

// ── arena (portrait; the renderer scales the virtual field) ──────────────────────
export const VW = 420
export const VH = 620
export const WALL = 14 // bullets despawn this far beyond the arena edge

// ── the mote (you) ───────────────────────────────────────────────────────────────
export const PLAYER_R = 5 // a TINY hitbox — bullet-hell convention; you thread gaps
export const GRAZE_R = 24 // pass a bullet this close (without dying) → graze score
export const PLAYER_SPEED = 250 // responsive; this is precise dodging, not languid drift
export const PLAYER_EASE = 20 // velocity lerp toward target/sec (snappy, slight smoothing)

// ── start grace (M466 s2) ────────────────────────────────────────────────────────
// A new player gets a breath before the void moves: the first pattern comes at START_GRACE s
// (it was 1.1 s, and an idle start died at that first comb about half the time), and the
// opening wave is a rain whose gap is centred on the mote, so a player who has not moved yet
// stands in the gap and watches the comb pass. Every later wave is the normal director.
export const START_GRACE = 2.6
export const OPENING_GAP = 120 // px, the opening comb's gap (wider than any later rain's)

// ── difficulty ramp over the run ─────────────────────────────────────────────────
export const RAMP_T = 115 // seconds to reach full intensity (gentle on-ramp for casual play)
export function diffAt(t: number): number {
  const d = Math.min(1, t / RAMP_T)
  return d * d * 0.55 + d * 0.45 // eased: gentle open, steepens
}

// ── the late tier (M466 s3, audit #5; Alex 12-06 "keep ramping past ~115 s") ─────
// diffAt tops out at RAMP_T and used to leave a strong run in sameness. Past RAMP_T a second
// dial, lateAt, keeps climbing: bullets speed up (pace), waves come closer, and the director
// starts pairing an aimed fan with its pattern (combo). Every EYE_EVERY s past the ramp there is
// a short calm (the eye of the storm) so the crescendo reads as waves, not a wall. Nothing here
// moves before RAMP_T: the early curve and the start grace are byte-for-byte what s2 shipped.
export const LATE_T = 120 // seconds past RAMP_T for lateAt to reach 1
export const LATE_CAP = 1.5 // it keeps climbing to here (RAMP_T + 180 s), then holds
export const LATE_PACE = 0.2 // bullet speed x(1 + LATE_PACE * late): +20% at late 1, +30% at the cap
export const LATE_GAP = 0.1 // seconds off the 0.75 s wave gap per unit of late
export const LATE_COMBO = 0.35 // chance per wave of an extra aimed fan, per unit of late
export const EYE_EVERY = 60 // a calm every 60 s past the ramp (RAMP_T + 60, + 120, ...)
export const EYE_LEN = 2.4 // seconds of no new pattern
export function lateAt(t: number): number {
  return Math.min(LATE_CAP, Math.max(0, t - RAMP_T) / LATE_T)
}
export function paceAt(t: number): number {
  return 1 + LATE_PACE * lateAt(t)
}

// ── projectiles + telegraphs ─────────────────────────────────────────────────────
export interface Bullet {
  x: number
  y: number
  vx: number
  vy: number
  r: number
  grazed: boolean // already counted a graze (so one bullet grazes once)
}

// a fair warning that resolves into bullets/an emitter when its timer elapses
export type WarnKind = 'aim' | 'burst' | 'spiral'
export interface Warning {
  x: number
  y: number
  kind: WarnKind
  t: number // elapsed
  warn: number // total telegraph time before it fires
  ang: number // facing (aim/spiral)
  power: number // count/intensity, scaled by difficulty at spawn
}

// a short-lived rotating spawner (the spiral pattern's source)
export interface Emitter {
  x: number
  y: number
  t: number
  life: number
  ang: number
  spin: number // rad/sec
  speed: number // bullet speed
  every: number // seconds between emits
  acc: number // emit accumulator
}

export type SquallState = 'ready' | 'playing' | 'dead'

export interface World {
  x: number
  y: number
  vx: number
  vy: number
  hx: number // heading (unit-ish; 0,0 = hold)
  hy: number
  bullets: Bullet[]
  warnings: Warning[]
  emitters: Emitter[]
  time: number // survival seconds — the score spine
  graze: number // close passes banked
  score: number
  nextPattern: number // time of the next director fire
  eyes: number // late-tier calms already taken (M466 s3)
  waves: number // patterns fired so far this run (0 = the opening wave is next)
  state: SquallState
  spawnPaused: boolean // tests freeze the director
  rng: Rng
}

export interface TickEvents {
  spawned: boolean // a pattern just telegraphed
  fired: boolean // a telegraph just resolved into bullets
  grazed: boolean // a graze banked this tick
  dead: boolean // a bullet hit you
}
const noEvents = (): TickEvents => ({ spawned: false, fired: false, grazed: false, dead: false })

export function makeWorld(seed: number): World {
  const rng = mulberry32(seed >>> 0)
  return {
    x: VW / 2,
    y: VH * 0.62, // start low-centre (room to read the storm coming from above)
    vx: 0,
    vy: 0,
    hx: 0,
    hy: 0,
    bullets: [],
    warnings: [],
    emitters: [],
    time: 0,
    graze: 0,
    score: 0,
    nextPattern: START_GRACE, // a breath before the first wave (M466 s2)
    eyes: 0,
    waves: 0,
    state: 'ready',
    spawnPaused: false,
    rng,
  }
}

// heading points where the mote should move (joystick offset / cursor / WASD). magnitude
// clamped to 1; (0,0) = hold position. First real heading launches the run.
export function setHeading(w: World, dx: number, dy: number) {
  const m = Math.hypot(dx, dy)
  if (m > 1e-4) {
    const c = Math.min(1, m) / m
    w.hx = dx * c
    w.hy = dy * c
    if (w.state === 'ready') w.state = 'playing'
  } else {
    w.hx = 0
    w.hy = 0
  }
}

// ── helpers tests + patterns share ───────────────────────────────────────────────
export function addBullet(w: World, x: number, y: number, vx: number, vy: number, r = 6) {
  w.bullets.push({ x, y, vx, vy, r, grazed: false })
}
// pattern speed; the late tier's pace multiplies it (1 before RAMP_T, so the early curve holds)
function spd(diff: number, base: number, top: number, pace = 1) {
  return (base + (top - base) * diff) * pace
}

// ── the patterns (each clears the gap-or-die test; all telegraphed/edge-entered) ──
// 1) RAIN — a comb of bullets falls from the top with ONE walkable gap.
function rain(w: World, diff: number, gapAt?: number, gapWide?: number) {
  const speed = spd(diff, 104, 244, paceAt(w.time))
  const gapW = gapWide ?? 104 - diff * 40 // 104 → ~64px gap (roomy opening)
  const rx = w.rng() // always drawn, so the daily's random stream is the same shape either way
  const gapX = gapAt ?? 40 + rx * (VW - 80)
  for (let x = 18; x < VW - 10; x += 30) {
    if (Math.abs(x - gapX) < gapW / 2) continue
    addBullet(w, x, -8, 0, speed, 6)
  }
}
// 2) SWEEP — a column from one side crosses with a moving gap.
function sweep(w: World, diff: number) {
  const speed = spd(diff, 112, 244, paceAt(w.time))
  const fromLeft = w.rng() < 0.5
  const gapH = 132 - diff * 46
  const gapY = 60 + w.rng() * (VH - 120)
  for (let y = 24; y < VH - 16; y += 32) {
    if (Math.abs(y - gapY) < gapH / 2) continue
    addBullet(w, fromLeft ? -8 : VW + 8, y, fromLeft ? speed : -speed, 0, 6)
  }
}
// 3) AIM — telegraph from an edge, then a tight fan snapped at the mote's position.
function aimWarn(w: World, diff: number) {
  const edge = Math.floor(w.rng() * 4)
  const x = edge === 1 ? VW + 8 : edge === 3 ? -8 : w.rng() * VW
  const y = edge === 0 ? -8 : edge === 2 ? VH + 8 : w.rng() * VH
  w.warnings.push({ x, y, kind: 'aim', t: 0, warn: 0.9 - diff * 0.35, ang: 0, power: 3 + Math.round(diff * 4) })
}
// 4) BURST — telegraph a point, then a full ring blooms outward.
function burstWarn(w: World, diff: number) {
  w.warnings.push({
    x: 40 + w.rng() * (VW - 80),
    y: 40 + w.rng() * (VH * 0.6),
    kind: 'burst', t: 0, warn: 0.8 - diff * 0.3, ang: 0, power: 10 + Math.round(diff * 12),
  })
}
// 5) SPIRAL — telegraph a point, then a rotating spawner runs for a couple seconds.
function spiralWarn(w: World, diff: number) {
  w.warnings.push({
    x: 50 + w.rng() * (VW - 100),
    y: 40 + w.rng() * (VH * 0.5),
    kind: 'spiral', t: 0, warn: 0.85 - diff * 0.3, ang: w.rng() * Math.PI * 2, power: 0,
  })
}

// resolve a telegraph into its bullets / emitter
function fireWarning(w: World, wn: Warning, diff: number) {
  if (wn.kind === 'aim') {
    const ax = Math.atan2(w.y - wn.y, w.x - wn.x) // toward the mote at fire time
    const speed = spd(diff, 170, 300, paceAt(w.time))
    const n = wn.power
    for (let i = 0; i < n; i++) {
      const a = ax + (i - (n - 1) / 2) * 0.12 // a tight fan
      addBullet(w, wn.x, wn.y, Math.cos(a) * speed, Math.sin(a) * speed, 6)
    }
  } else if (wn.kind === 'burst') {
    const speed = spd(diff, 110, 200, paceAt(w.time))
    const n = wn.power
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      addBullet(w, wn.x, wn.y, Math.cos(a) * speed, Math.sin(a) * speed, 6)
    }
  } else {
    w.emitters.push({
      x: wn.x, y: wn.y, t: 0, life: 1.8 + diff * 1.2, ang: wn.ang,
      spin: 2.4 + diff * 1.6, speed: spd(diff, 95, 165, paceAt(w.time)), every: 0.085, acc: 0,
    })
  }
}

// the director: pick a pattern by difficulty, then schedule the next (tighter as you survive).
function fireDirector(w: World, diff: number) {
  const r = w.rng()
  if (w.waves++ === 0) {
    // the opening wave: a comb with its gap on the mote (M466 s2), so standing still survives it
    rain(w, diff, Math.max(40, Math.min(VW - 40, w.x)), OPENING_GAP)
  } else if (diff < 0.2) {
    r < 0.6 ? rain(w, diff) : sweep(w, diff)
  } else if (diff < 0.5) {
    if (r < 0.4) rain(w, diff)
    else if (r < 0.7) sweep(w, diff)
    else aimWarn(w, diff)
  } else {
    if (r < 0.25) rain(w, diff)
    else if (r < 0.45) sweep(w, diff)
    else if (r < 0.68) aimWarn(w, diff)
    else if (r < 0.86) burstWarn(w, diff)
    else spiralWarn(w, diff)
  }
  const late = lateAt(w.time)
  // the late combo: an aimed fan rides along with a rain / sweep (rng drawn only past RAMP_T, so
  // the Daily's early stream is unchanged)
  if (late > 0 && w.rng() < LATE_COMBO * late && w.warnings.length === 0) aimWarn(w, diff)
  const gap = (1.95 - diff * 1.2) - LATE_GAP * late // 1.95s → ~0.75s by RAMP_T → 0.6s at the cap
  w.nextPattern = w.time + gap
  // the eye of the storm: the first wave due past the next eye mark waits out EYE_LEN
  const eyeAt = RAMP_T + EYE_EVERY * (w.eyes + 1)
  if (w.nextPattern >= eyeAt) {
    w.eyes++
    w.nextPattern = Math.max(w.nextPattern, eyeAt + EYE_LEN)
  }
}

// Advance dt seconds. Returns events for sound/FX. No-op unless playing.
export function tick(w: World, dt: number): TickEvents {
  const ev = noEvents()
  if (w.state !== 'playing') return ev
  w.time += dt
  const diff = diffAt(w.time)

  // ── mote movement: snappy ease toward the heading, clamp to the arena ─────────
  const tvx = w.hx * PLAYER_SPEED
  const tvy = w.hy * PLAYER_SPEED
  const k = Math.min(1, dt * PLAYER_EASE)
  w.vx += (tvx - w.vx) * k
  w.vy += (tvy - w.vy) * k
  w.x = Math.max(PLAYER_R, Math.min(VW - PLAYER_R, w.x + w.vx * dt))
  w.y = Math.max(PLAYER_R, Math.min(VH - PLAYER_R, w.y + w.vy * dt))

  // ── director + telegraphs ─────────────────────────────────────────────────────
  if (!w.spawnPaused && w.time >= w.nextPattern) {
    fireDirector(w, diff)
    ev.spawned = true
  }
  for (let i = w.warnings.length - 1; i >= 0; i--) {
    const wn = w.warnings[i]
    wn.t += dt
    if (wn.t >= wn.warn) {
      fireWarning(w, wn, diff)
      w.warnings.splice(i, 1)
      ev.fired = true
    }
  }

  // ── rotating emitters (spiral) ────────────────────────────────────────────────
  for (let i = w.emitters.length - 1; i >= 0; i--) {
    const em = w.emitters[i]
    em.t += dt
    em.ang += em.spin * dt
    em.acc += dt
    while (em.acc >= em.every) {
      em.acc -= em.every
      addBullet(w, em.x, em.y, Math.cos(em.ang) * em.speed, Math.sin(em.ang) * em.speed, 6)
    }
    if (em.t >= em.life) w.emitters.splice(i, 1)
  }

  // ── bullets: move, despawn off-arena, graze + collision ───────────────────────
  for (let i = w.bullets.length - 1; i >= 0; i--) {
    const b = w.bullets[i]
    b.x += b.vx * dt
    b.y += b.vy * dt
    if (b.x < -WALL || b.x > VW + WALL || b.y < -WALL || b.y > VH + WALL) {
      w.bullets.splice(i, 1)
      continue
    }
    const d = Math.hypot(b.x - w.x, b.y - w.y)
    if (d <= b.r + PLAYER_R) {
      w.state = 'dead'
      ev.dead = true
      w.score = Math.floor(w.time * 10) + w.graze * 5
      return ev
    }
    if (!b.grazed && d <= b.r + GRAZE_R) {
      b.grazed = true
      w.graze++
      ev.grazed = true
    }
  }

  w.score = Math.floor(w.time * 10) + w.graze * 5
  return ev
}

// ── best-score persistence (localStorage) — the chase ────────────────────────────
const BEST_KEY = 'squall.best'
export function loadBest(): number {
  try {
    const raw = localStorage.getItem(BEST_KEY)
    return raw ? Math.max(0, parseInt(raw, 10) || 0) : 0
  } catch {
    return 0 // storage unavailable
  }
}
export function saveBest(score: number): number {
  const best = Math.max(loadBest(), Math.max(0, Math.floor(score)))
  try {
    localStorage.setItem(BEST_KEY, String(best))
    announceBest('squall')
  } catch {
    /* storage unavailable */
  }
  return best
}
