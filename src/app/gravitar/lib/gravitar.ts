// GRAVITAR — slingshot a spark of Ather through the Orrery's gravity. You pilot a mote of
// light: rotate + thrust, but the planets pull you the whole time. Round their wells to fling
// yourself toward the dim cores; gather one and it relights you (score + fuel). Crash into a
// world and the run ends (the void edge only turns you back). M465: a one-hit spark shield
// (recharges every SHIELD_RECHARGE cores) and START_GRACE seconds of grace soften the opening. Thrust is scarce — gravity is
// the real engine. Pure sim — deterministic from a seed. The page drives it with tick(input).

import { mulberry32, type Rng } from '@/lib/arcade/rng'
import { announceBest } from '@/lib/arcade/best-event'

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

export interface Body { x: number; y: number; r: number; mass: number; grow?: number } // grow 0..1: a ramp well drifting in (absent = full)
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
  layout: number // M465 s3: which LAYOUTS generator built the wells (-1 = the fixed pre-s3 trio)
  ramp: boolean // false = no challenge steps (the pre-s3 flat game, sim baseline)
  step: number // challenge steps taken (one every RAMP_EVERY cores, capped at RAMP_MAX)
  coreMinR: number // cores light at least this far from the centre (a far-cores step raises it)
}

export interface Input { rotate: number; thrust: boolean } // rotate: -1 | 0 | 1
export interface TickEvents { collected: number; crashed: boolean; lost: boolean; shielded: boolean; recharged: boolean; stepped: boolean }
// shield:false = the old one-touch game (grace off too); seeded:false = the fixed pre-s3 trio; ramp:false = no challenge steps
export interface WorldOpts { shield?: boolean; seeded?: boolean; ramp?: boolean }

// ── M465 s3: seeded well layouts + a challenge step every RAMP_EVERY cores ──────────────────
export const CORE_MIN_R = 140 // base inner radius cores light at (the pre-s3 value)
export const RAMP_EVERY = 5 // cores per challenge step
export const RAMP_MAX = 4 // steps cap (RAMP_PLAN's length), then the field stays put
export const FAR_STEP = 75 // each far-cores step pushes the core ring this much farther out
export const WELL_FADE = 2.5 // s for a ramp well to drift in (mass + size grow 0 -> 1)
export const START_IDLE_SAFE = 10 // s an idle (no-input) spark must coast clear of every world for a layout to be used
export const START_CLEAR = 110 // the start point sits at least this far outside every world's surface

// each generator returns wells around the origin for one rng; makeWorld rotates/mirrors them, places the
// spark, and keeps a layout only if the idle start coasts START_IDLE_SAFE s clear (else the next try, then the trio)
type Gen = (rng: Rng) => Body[]
const jit = (rng: Rng, n: number) => (rng() * 2 - 1) * n
export const LAYOUTS: { name: string; gen: Gen }[] = [
  { name: 'trio', gen: (r) => [ // the original system, companions nudged
    { x: 0, y: 0, r: 56, mass: 320 },
    { x: -250 + jit(r, 30), y: -130 + jit(r, 30), r: 32, mass: 110 },
    { x: 270 + jit(r, 30), y: 140 + jit(r, 30), r: 38, mass: 140 },
  ] },
  { name: 'binary', gen: (r) => { const d = 150 + jit(r, 20); return [ // two twin worlds + a far pebble
    { x: -d, y: 0, r: 42, mass: 210 },
    { x: d, y: 0, r: 42, mass: 210 },
    { x: jit(r, 60), y: 330 + jit(r, 30), r: 26, mass: 80 },
  ] } },
  { name: 'moons', gen: (r) => { const ph = r() * Math.PI * 2, R = 285 + jit(r, 20); return [ // a heart world ringed by three moons
    { x: 0, y: 0, r: 50, mass: 280 },
    ...[0, 1, 2].map((k) => ({ x: Math.cos(ph + k * 2.094) * R, y: Math.sin(ph + k * 2.094) * R, r: 25, mass: 75 })),
  ] } },
  { name: 'giant', gen: (r) => [ // one heavy off-centre giant + two small companions
    { x: -110 + jit(r, 25), y: 50 + jit(r, 25), r: 64, mass: 380 },
    { x: 260 + jit(r, 30), y: -210 + jit(r, 30), r: 30, mass: 100 },
    { x: 200 + jit(r, 30), y: 250 + jit(r, 30), r: 26, mass: 80 },
  ] },
  { name: 'chain', gen: (r) => [ // three worlds strung on a bent line
    { x: -260, y: 60 + jit(r, 30), r: 34, mass: 130 },
    { x: 0, y: -40 + jit(r, 20), r: 46, mass: 230 },
    { x: 260, y: 60 + jit(r, 30), r: 34, mass: 130 },
  ] },
]

// does a no-input spark from this state coast `secs` without touching a world? (the same integrator as tick)
export function coastClear(bodies: Body[], ship: { x: number; y: number; vx: number; vy: number }, secs: number, arenaR = ARENA_R, dt = 1 / 60): boolean {
  let { x, y, vx, vy } = ship
  for (let i = 0, n = Math.round(secs / dt); i < n; i++) {
    let ax = 0, ay = 0
    for (const b of bodies) {
      const dx = b.x - x, dy = b.y - y, d2 = dx * dx + dy * dy + SOFT * SOFT, a = (G * b.mass) / d2, inv = 1 / Math.sqrt(d2)
      ax += a * dx * inv; ay += a * dy * inv
    }
    vx += ax * dt; vy += ay * dt
    const sp = hyp(vx, vy)
    if (sp > MAXV) { const k = MAXV / sp; vx *= k; vy *= k }
    x += vx * dt; y += vy * dt
    for (const b of bodies) if (hyp(b.x - x, b.y - y) < b.r + SHIP_R) return false
    const dC = hyp(x, y)
    if (dC > arenaR) { // the void wall (same reflection as tick)
      const nx = x / dC, ny = y / dC, vd = vx * nx + vy * ny
      if (vd > 0) { vx -= 2 * vd * nx; vy -= 2 * vd * ny; vx *= 0.6; vy *= 0.6 }
      x = nx * (arenaR - 1); y = ny * (arenaR - 1)
    }
  }
  return true
}

// the pre-s3 trio and its known-good spark (idle coast: 59 s), the fallback when no seeded try passes
const TRIO = (): Body[] => [{ x: 0, y: 0, r: 56, mass: 320 }, { x: -250, y: -130, r: 32, mass: 110 }, { x: 270, y: 140, r: 38, mass: 140 }]
const TRIO_SHIP = { x: 0, y: -400, vx: 28, vy: 0 }

function seededLayout(rng: Rng): { layout: number; bodies: Body[]; ship: { x: number; y: number; vx: number; vy: number } } {
  for (let tries = 0; tries < 12; tries++) {
    const li = Math.floor(rng() * LAYOUTS.length)
    const raw = LAYOUTS[li].gen(rng)
    const th = rng() * Math.PI * 2, c = Math.cos(th), s = Math.sin(th), m = rng() < 0.5 ? -1 : 1
    const bodies = raw.map((b) => ({ ...b, x: (b.x * m) * c - b.y * s, y: (b.x * m) * s + b.y * c }))
    // the spark: ~400 out at a random bearing, a sub-circular tangential push (bound, loops toward the wells)
    const a = rng() * Math.PI * 2, R = 380 + rng() * 60
    const mass = bodies.reduce((t, b) => t + b.mass, 0)
    const v = Math.sqrt((G * mass) / R) * (0.5 + rng() * 0.2) * (rng() < 0.5 ? -1 : 1)
    const ship = { x: Math.cos(a) * R, y: Math.sin(a) * R, vx: -Math.sin(a) * v, vy: Math.cos(a) * v }
    if (bodies.some((b) => hyp(b.x - ship.x, b.y - ship.y) < b.r + START_CLEAR)) continue
    if (bodies.some((b) => hyp(b.x, b.y) > ARENA_R - b.r - 90)) continue
    if (!coastClear(bodies, ship, START_IDLE_SAFE)) continue
    return { layout: li, bodies, ship }
  }
  return { layout: 0, bodies: TRIO(), ship: { ...TRIO_SHIP } }
}

// a ramp well: somewhere open, well clear of the spark and the other worlds, drifting in from nothing
function addWell(w: World): Body | null {
  const s = w.ship
  for (let tries = 0; tries < 80; tries++) {
    const a = w.rng() * Math.PI * 2, R = 170 + w.rng() * 300
    const b: Body = { x: Math.cos(a) * R, y: Math.sin(a) * R, r: 24 + w.rng() * 8, mass: 70 + w.rng() * 30, grow: 0 }
    if (hyp(b.x, b.y) > ARENA_R - b.r - 90) continue
    if (hyp(b.x - s.x, b.y - s.y) < b.r + 230) continue
    if (w.bodies.some((o) => hyp(o.x - b.x, o.y - b.y) < o.r + b.r + 120)) continue
    w.bodies.push(b)
    w.cores = w.cores.filter((c) => hyp(c.x - b.x, c.y - b.y) >= b.r + 72) // a core it would swallow moves elsewhere
    return b
  }
  return null // no open space (rare): this step falls back to a far-cores step
}

// the challenge plan, one entry per step: a new well drifts in, or the core ring moves farther out
// sim (scripts/m465-gravitar-sim.mts): far cores alone do not bite this physics (the greedy bot is SAFER out by the
// void wall), so wells lead; one far step keeps the long trips honest. All 'far' = best run 108 (s2: 81); this plan: 68.
export const RAMP_PLAN: readonly ('well' | 'far')[] = ['well', 'well', 'far', 'well']
function takeStep(w: World) {
  const kind = RAMP_PLAN[w.step++]
  if (kind === 'well' && addWell(w)) return
  w.coreMinR = Math.min(w.arenaR - 120, w.coreMinR + FAR_STEP)
}

const hyp = (x: number, y: number) => Math.sqrt(x * x + y * y)

// place a fresh core in open space — well clear of every world, inside the arena
function spawnCore(w: World): Core {
  for (let tries = 0; tries < 60; tries++) {
    const a = w.rng() * Math.PI * 2
    const r = w.coreMinR + w.rng() * (w.arenaR - 60 - w.coreMinR)
    const x = Math.cos(a) * r, y = Math.sin(a) * r
    let ok = true
    for (const b of w.bodies) if (hyp(b.x - x, b.y - y) < b.r + 72) { ok = false; break }
    if (ok) return { x, y }
  }
  return { x: 0, y: -w.arenaR * 0.6 } // fallback: a safe high core
}

export function makeWorld(seed: number, best = 0, opts: WorldOpts = {}): World {
  const rng = mulberry32((seed >>> 0) || 1)
  // M465 s3: a seeded layout (one of LAYOUTS, rotated + mirrored, its idle start proven clear for
  // START_IDLE_SAFE s) — or, with seeded:false, the fixed pre-s3 trio with the spark on its bound orbit
  const L = opts.seeded === false ? { layout: -1, bodies: TRIO(), ship: { ...TRIO_SHIP } } : seededLayout(rng)
  const w: World = {
    bodies: L.bodies, cores: [], score: 0, best, t: 0, arenaR: ARENA_R, over: false, rng,
    shieldUse: opts.shield !== false, shield: opts.shield !== false, recharge: 0, relights: 0, iframes: 0,
    layout: L.layout, ramp: opts.ramp !== false, step: 0, coreMinR: CORE_MIN_R,
    ship: { ...L.ship, angle: Math.atan2(L.ship.vy, L.ship.vx), fuel: FUEL_MAX, alive: true, thrusting: false },
  }
  for (let i = 0; i < TARGET_CORES; i++) w.cores.push(spawnCore(w))
  return w
}

// M465 s4 Daily: the same system for everyone on one UTC day. The page seeds makeWorld with dailySeed() in daily
// mode; mapPrint is the field's fingerprint (wells, opening cores, spark start), read by the tests and the prod check.
export function mapPrint(w: World): string {
  const r = (n: number) => Math.round(n)
  return [
    `L${w.layout}`,
    w.bodies.map((b) => `${r(b.x)},${r(b.y)},${r(b.r)}`).join(';'),
    w.cores.map((c) => `${r(c.x)},${r(c.y)}`).join(';'),
    `${r(w.ship.x)},${r(w.ship.y)}`,
  ].join('|')
}

// acceleration on a point from all bodies (exposed for the renderer's ghost-trail predictor)
export function gravityAt(w: World, x: number, y: number): { ax: number; ay: number } {
  let ax = 0, ay = 0
  for (const b of w.bodies) {
    const dx = b.x - x, dy = b.y - y
    const d2 = dx * dx + dy * dy + SOFT * SOFT
    const a = (G * b.mass * (b.grow ?? 1)) / d2
    const inv = 1 / Math.sqrt(d2)
    ax += a * dx * inv
    ay += a * dy * inv
  }
  return { ax, ay }
}

export function tick(w: World, dt: number, input: Input): TickEvents {
  const ev: TickEvents = { collected: 0, crashed: false, lost: false, shielded: false, recharged: false, stepped: false }
  if (w.over) return ev
  w.t += dt
  for (const b of w.bodies) if (b.grow !== undefined && b.grow < 1) b.grow = Math.min(1, b.grow + dt / WELL_FADE)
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
  // M465 s3 challenge step: every RAMP_EVERY cores (capped), before the refill so new cores obey it
  while (w.ramp && w.step < RAMP_MAX && w.score >= (w.step + 1) * RAMP_EVERY) { takeStep(w); ev.stepped = true }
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
    if (d >= b.r * (b.grow ?? 1) + SHIP_R) continue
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
  const rr = b.r * (b.grow ?? 1) + SHIP_R + 1
  s.x = b.x + nx * rr; s.y = b.y + ny * rr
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
      if (hyp(b.x - x, b.y - y) < b.r * (b.grow ?? 1) + SHIP_R) return { pts, hit: j }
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
  announceBest('gravitar')
}
