// GRAVITAR — slingshot a spark of Ather through the Orrery's gravity. You pilot a mote of
// light: rotate + thrust, but the planets pull you the whole time. Round their wells to fling
// yourself toward the dim cores; gather one and it relights you (score + fuel). Crash into a
// world and the run ends (the void edge only turns you back). M465: a one-hit spark shield
// (recharges every SHIELD_RECHARGE cores) and START_GRACE seconds of grace soften the opening. Thrust is scarce — gravity is
// the real engine. Pure sim — deterministic from a seed. The page drives it with tick(input).

import { mulberry32, type Rng } from '@/lib/arcade/rng'

// ── tuning ──────────────────────────────────────────────────────────────────────
export const G = 1700 // gravitational constant (felt strength of the wells)
export const SOFT = 14 // softening — keeps gravity finite at a body's centre
export const MAXV = 215 // hard speed cap — tames a runaway slingshot WITHOUT decaying stable orbits (damping did, and that forced constant thrust → fuel death)
export const SHIP_R = 6
export const TURN_RATE = 3.3 // rad/s
export const THRUST = 200 // accel units/s² while burning
export const FUEL_MAX = 100
export const FUEL_DRAIN = 17 // fuel/s while thrusting
export const CORE_FUEL = 46 // fuel a core gives back
export const CORE_R = 18 // pickup radius
export const ARENA_R = 620 // beyond this from centre = lost to the void
export const TARGET_CORES = 6 // the system tries to keep this many cores lit
// M465 forgiveness: a world-touch while shielded (or inside the start grace) bounces you off instead of ending the run
export const START_GRACE = 2 // s from the first tick: a world-touch bounces, costs nothing
export const SHIELD_RECHARGE = 8 // cores gathered (while the shield is down) to relight it the first time; each relight after asks SHIELD_RECHARGE more
//   (8, then 16, then 24...). Sim (scripts/m465-gravitar-sim.mts): a constant 4 lifted the greedy bot's median 11 -> 19 cores
//   (best 95); 8-and-rising keeps it at 17 (no recharge at all: 15). The newcomer gain comes from the first shield + the grace.
export const HIT_IFRAMES = 0.6 // s after a bounce in which a second touch is ignored (no double spend on one graze)
export const BOUNCE_OUT = 70 // minimum outward speed after a bounce, so gravity cannot pin you back on the surface

export interface Body { x: number; y: number; r: number; mass: number }
export interface Core { x: number; y: number } // a dim core adrift in open space between the wells
export interface Ship {
  x: number; y: number; vx: number; vy: number
  angle: number; fuel: number; alive: boolean; thrusting: boolean
}

export interface World {
  bodies: Body[]
  cores: Core[]
  ship: Ship
  score: number
  best: number
  t: number
  arenaR: number
  over: boolean
  rng: Rng
  shield: boolean // one hit's worth of spark shield
  shieldUse: boolean // false = the pre-M465 one-touch rule (sim baseline)
  recharge: number // cores gathered since the shield went down
  relights: number // times the shield has relit this run (each one costs SHIELD_RECHARGE more cores)
  iframes: number // s left of post-bounce immunity
}

export interface Input { rotate: number; thrust: boolean } // rotate: -1 | 0 | 1
export interface TickEvents { collected: number; crashed: boolean; lost: boolean; shielded: boolean; recharged: boolean }
export interface WorldOpts { shield?: boolean } // shield:false = the old one-touch game (grace off too)

const hyp = (x: number, y: number) => Math.sqrt(x * x + y * y)

// place a fresh core in open space — well clear of every world, inside the arena
function spawnCore(w: World): Core {
  for (let tries = 0; tries < 60; tries++) {
    const a = w.rng() * Math.PI * 2
    const r = 140 + w.rng() * (w.arenaR - 200)
    const x = Math.cos(a) * r, y = Math.sin(a) * r
    let ok = true
    for (const b of w.bodies) if (hyp(b.x - x, b.y - y) < b.r + 72) { ok = false; break }
    if (ok) return { x, y }
  }
  return { x: 0, y: -w.arenaR * 0.6 } // fallback: a safe high core
}

export function makeWorld(seed: number, best = 0, opts: WorldOpts = {}): World {
  const rng = mulberry32((seed >>> 0) || 1)
  // a central heavy world + two lighter companions, deterministically placed
  const bodies: Body[] = [
    { x: 0, y: 0, r: 56, mass: 320 },
    { x: -250, y: -130, r: 32, mass: 110 },
    { x: 270, y: 140, r: 38, mass: 140 },
  ]
  // insert the spark on a BOUND orbit: tangential speed below escape (circular ≈ 46 here),
  // so it loops the central well toward the cores rather than flinging straight to the void.
  const w: World = {
    bodies, cores: [], score: 0, best, t: 0, arenaR: ARENA_R, over: false, rng,
    shieldUse: opts.shield !== false, shield: opts.shield !== false, recharge: 0, relights: 0, iframes: 0,
    ship: { x: 0, y: -400, vx: 28, vy: 0, angle: 0, fuel: FUEL_MAX, alive: true, thrusting: false },
  }
  for (let i = 0; i < TARGET_CORES; i++) w.cores.push(spawnCore(w))
  return w
}

// acceleration on a point from all bodies (exposed for the renderer's ghost-trail predictor)
export function gravityAt(w: World, x: number, y: number): { ax: number; ay: number } {
  let ax = 0, ay = 0
  for (const b of w.bodies) {
    const dx = b.x - x, dy = b.y - y
    const d2 = dx * dx + dy * dy + SOFT * SOFT
    const a = (G * b.mass) / d2
    const inv = 1 / Math.sqrt(d2)
    ax += a * dx * inv
    ay += a * dy * inv
  }
  return { ax, ay }
}

export function tick(w: World, dt: number, input: Input): TickEvents {
  const ev: TickEvents = { collected: 0, crashed: false, lost: false, shielded: false, recharged: false }
  if (w.over) return ev
  w.t += dt
  const s = w.ship

  // steer
  s.angle += TURN_RATE * input.rotate * dt
  s.thrusting = input.thrust && s.fuel > 0
  if (s.thrusting) {
    s.vx += Math.cos(s.angle) * THRUST * dt
    s.vy += Math.sin(s.angle) * THRUST * dt
    s.fuel = Math.max(0, s.fuel - FUEL_DRAIN * dt)
  }

  // gravity + integrate (semi-implicit Euler)
  const g = gravityAt(w, s.x, s.y)
  s.vx += g.ax * dt
  s.vy += g.ay * dt
  const sp = hyp(s.vx, s.vy) // cap only the extremes; stable orbits sit well under MAXV and are untouched
  if (sp > MAXV) { const k = MAXV / sp; s.vx *= k; s.vy *= k }
  s.x += s.vx * dt
  s.y += s.vy * dt

  // cores — gathered on contact, then a fresh one lights elsewhere
  for (let i = w.cores.length - 1; i >= 0; i--) {
    const c = w.cores[i]
    if (hyp(c.x - s.x, c.y - s.y) < CORE_R + SHIP_R) {
      w.cores.splice(i, 1)
      w.score++
      s.fuel = Math.min(FUEL_MAX, s.fuel + CORE_FUEL)
      ev.collected++
      if (w.shieldUse && !w.shield && ++w.recharge >= shieldCost(w)) { w.shield = true; w.recharge = 0; w.relights++; ev.recharged = true }
    }
  }
  while (w.cores.length < TARGET_CORES) w.cores.push(spawnCore(w))

  // the void-wall turns you back (a soft reflective bound) — you don't die out here, you're penned in
  const dC = hyp(s.x, s.y)
  if (dC > w.arenaR) {
    const nx = s.x / dC, ny = s.y / dC
    const vdot = s.vx * nx + s.vy * ny
    if (vdot > 0) { s.vx -= 2 * vdot * nx; s.vy -= 2 * vdot * ny; s.vx *= 0.6; s.vy *= 0.6 }
    s.x = nx * (w.arenaR - 1); s.y = ny * (w.arenaR - 1)
    ev.lost = true // (kept as a "bounced" signal for sfx)
  }

  // death — only a world's surface (unless the grace or the shield takes the hit: then you bounce off it)
  if (w.iframes > 0) w.iframes = Math.max(0, w.iframes - dt)
  for (const b of w.bodies) {
    const d = hyp(b.x - s.x, b.y - s.y)
    if (d >= b.r + SHIP_R) continue
    const graced = w.shieldUse && w.t <= START_GRACE
    if (w.iframes > 0 || graced || w.shield) {
      if (w.iframes <= 0 && !graced) { w.shield = false; w.recharge = 0 }
      if (w.iframes <= 0) w.iframes = HIT_IFRAMES // a free bounce inside the window does not extend it (no chained immunity)
      bounceOff(s, b, d)
      ev.shielded = true
      continue
    }
    s.alive = false; w.over = true; ev.crashed = true; break
  }

  if (w.over && w.score > w.best) w.best = w.score
  return ev
}

// cores the next relight asks for (the HUD shows recharge / this)
export const shieldCost = (w: World) => SHIELD_RECHARGE * (1 + w.relights)

// push the spark back onto a world's surface and send it outward: the radial part of the velocity
// is reflected (half kept) with a floor of BOUNCE_OUT, so the well cannot drag it straight back in
function bounceOff(s: Ship, b: Body, d: number) {
  const nx = d > 1e-6 ? (s.x - b.x) / d : 0, ny = d > 1e-6 ? (s.y - b.y) / d : -1
  s.x = b.x + nx * (b.r + SHIP_R + 1); s.y = b.y + ny * (b.r + SHIP_R + 1)
  const vr = s.vx * nx + s.vy * ny
  const out = Math.max(BOUNCE_OUT, -vr * 0.5)
  s.vx += (out - vr) * nx; s.vy += (out - vr) * ny
}

export interface PathPoint { x: number; y: number }
// M465 predictor: where the spark coasts with no input for `secs` (gravity + the speed cap, the same
// integrator tick() uses). Stops at a world's surface (hit = that world's index) or the void edge.
export function predict(w: World, secs = 2, step = 1 / 30): { pts: PathPoint[]; hit: number } {
  const s = w.ship
  let x = s.x, y = s.y, vx = s.vx, vy = s.vy
  const pts: PathPoint[] = []
  const n = Math.max(1, Math.round(secs / step))
  for (let i = 0; i < n; i++) {
    const g = gravityAt(w, x, y)
    vx += g.ax * step; vy += g.ay * step
    const sp = hyp(vx, vy)
    if (sp > MAXV) { const k = MAXV / sp; vx *= k; vy *= k }
    x += vx * step; y += vy * step
    pts.push({ x, y })
    for (let j = 0; j < w.bodies.length; j++) {
      const b = w.bodies[j]
      if (hyp(b.x - x, b.y - y) < b.r + SHIP_R) return { pts, hit: j }
    }
    if (hyp(x, y) > w.arenaR) break
  }
  return { pts, hit: -1 }
}

const HS_KEY = 'gravitar.best'
export function loadBest(): number {
  try { return Number(localStorage.getItem(HS_KEY)) || 0 } catch { return 0 }
}
export function saveBest(best: number) {
  try { localStorage.setItem(HS_KEY, String(best)) } catch { /* unavailable */ }
}
