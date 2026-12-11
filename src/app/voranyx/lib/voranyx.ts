// VORANYX — the Silt arena. You are a Voranyx: a worm of living Ather-light, born a
// blank elementless thread, that grows only by eating and holds its size only by
// eating still. Take your colour from your first Mana Seed, graze the dross and the
// bubbles of the fallen, boost on motes, and don't run your head into anyone's body.
// The void ring closes; the Silt gets crowded. (Canon: world/voranyx.md in /athernyx.)
//
// Pure sim — no canvas, no React. Deterministic from a seed (mulberry32). The page
// drives it with steer()/setBoost()/tick() and renders from the returned state.

import { mulberry32, randInt, type Rng } from '@/lib/arcade/rng'
import { announceBest } from '@/lib/arcade/best-event'

export type Element = 'mana' | 'storm' | 'earth' | 'water'
export const ELEMENTS: Element[] = ['mana', 'storm', 'earth', 'water']

// ── tuning ──────────────────────────────────────────────────────────────────────
export const ARENA_R0 = 3200 // starting void-ring radius — a wide-open Silt to roam (was 1500)
export const ARENA_RMIN = 2200 // the ring never closes tighter than this (was 560 — a length-150 worm is ~1500u
// long and couldn't fit an 1120-wide ring → the "cage". 2200 = a 4400-wide floor, ~3× a big worm. Alex 2026-07-11)
export const ARENA_SHRINK = 5.0 // units/sec the void creeps in — a gentle late-game pressure, never a cage

export const BASE_MASS = 8 // the blank thread — you can't shrink below this
export const START_MASS = 16
export const SPEED = 96 // units/sec cruising
export const BOOST_SPEED = 172
export const TURN_RATE = 3.4 // rad/sec the heading chases your target (the top turn rate)
// M427 s2: the turn EASES (was bang-bang: full TURN_RATE until the heading hit the target, then a dead stop).
// The turn rate itself is a state: it ramps toward the rate the remaining angle asks for (TURN_EASE x the
// error, capped at TURN_RATE) at no more than TURN_ACCEL. So a turn eases in, and eases out as the heading
// closes on the target; a WASD diagonal (45 deg step) blends instead of jerking. EASE x TURN_RATE <= ACCEL
// keeps the ease-out from overshooting (braking from full rate needs ACCEL >= EASE x RATE).
export const TURN_ACCEL = 26 // rad/sec^2 (top rate in ~0.13 s)
export const TURN_EASE = 7 // 1/sec: rate asked per radian of remaining turn

export const BOOST_MAX = 100
// the boost economy, retuned 2026-09-16 for the big Silt (ring 6400 across): a full tank used to be
// 2.2s / ~380 units — a panic button. Now ~4.5s / ~780 units, a mote is a real refill, and cruising
// trickles charge back (empty → full in ~33s) so a dash across the silt can be PLANNED, not hoarded.
export const BOOST_DRAIN = 24 // charge/sec while boosting
export const BOOST_REGEN = 3 // charge/sec while not boosting
export const BOOST_MIN_START = 8 // charge needed to START a surge (a running one goes to empty) — without this the
// trickle refills 0.05/frame and a held boost on an empty tank flickers on and off every frame
export const MOTE_CHARGE = 28 // charge per mote eaten

// the swallow: what you eat lands in `mass` at once (score, metabolism, what you drop), but the
// BODY grows only when the bulge reaches the tail — `grown` is the mass the length and radius show.
// Growth is seen at the tail, where a snake's growth reads as growth, not as the head fattening.
export const SWALLOW_SPEED = 260 // units/sec the bulge travels down the body
export const SWALLOW_BULGE = 0.22 // of radius, per unit of mass in the bulge (capped in the render)

// metabolism: bigger worms burn faster, so growth has a ceiling you must feed —
// gentle enough that steady eating WINS, harsh enough that idling shrinks you.
// M427 s4 (Alex 12-05: "feels too much like swimming against the current"): the burn is gated by HUNGER.
// A worm that ate within METAB_GRACE s burns at METAB_FED of the full rate; one that has gone hungry
// longer (idling, or a dry stretch) burns at the full rate, and a SURGE burns METAB_SURGE x on top.
// So a careful grazer holds its size; idling and boosting are what bleed length.
export const METAB_FLAT = 0.15
export const METAB_PROP = 0.004
export const METAB_GRACE = 8 // s after a meal the worm counts as fed
export const METAB_FED = 0.2 // share of the full burn while fed
export const METAB_SURGE = 2 // x the burn while surging (boost costs length)
export function metabRate(mass: number, hunger: number, surging: boolean): number {
  const full = METAB_FLAT + mass * METAB_PROP
  return full * (surging ? METAB_SURGE : hunger <= METAB_GRACE ? METAB_FED : 1)
}

// ── power-up motes (rare finds) ──────────────────────────────────────────────────
export const MAGNET_TIME = 15 // s — pulls nearby motes to you
export const STASIS_TIME = 30 // s — the "infinity": your points stop draining
export const MAGNET_R = 260 // reach of the magnet pull
export const MAGNET_SPEED = 640 // units/sec loose food streams toward your head while magnetised
// M559: the player's mote pull (mana perk, plan §2b) widens its magnet reach; rivals keep MAGNET_R
export const magnetReach = (w: World, s: Wyrm) => MAGNET_R * (s.isPlayer && w.forage ? w.forage.perk.mana : 1)

// ── AI (anti-death-spiral) ───────────────────────────────────────────────────────
export const AI_FOOD_RANGE = 720 // how far a rival looks for food (wide, for the big Silt — less aimless wander)
export const AI_LOOK = 96 // look-ahead distance for body avoidance
export const AI_AVOID_R = 62 // veer if a body is within this of the look-ahead point

export const DROSS_MASS = 1.0
export const SEED_MASS = 3.0
export const BUBBLE_MASS = 1.1

export const SEG_SPACING = 6 // trail point spacing (world units)
const FOOD_TARGET = 1500 // ambient food at the FULL ring — dense enough the big Silt never feels empty
export const SPAWN_CLEAR = 780 // min distance a rival may spawn from the player's head (no ambushes)
// hold food DENSITY constant as the ring is bigger now and shrinks — target scales with area
function foodTarget(radius: number): number { return Math.max(140, Math.round(FOOD_TARGET * (radius / ARENA_R0) ** 2)) }

export interface FoodItem {
  x: number
  y: number
  kind: 'dross' | 'seed' | 'mote' | 'magnet' | 'stasis'
  element?: Element // seeds carry an element (colour)
  fallen?: boolean // M559: a mana bubble spilled by a fallen wyrm (dross-shaped; the storm perk feeds more from it)
}

export interface Wyrm {
  id: number
  isPlayer: boolean
  x: number
  y: number
  angle: number // current heading
  angVel: number // current turn rate, rad/sec (eased; see TURN_ACCEL)
  target: number // desired heading (player sets via steer)
  mass: number
  element: Element | null // null = blank/elementless (white)
  boost: number // boost charge
  boosting: boolean // the INPUT: boost is held
  surging: boolean // the RESULT this tick: actually moving at BOOST_SPEED (the render reads this)
  grown: number // the mass the body's length + radius reflect (lags `mass` by the swallow; never above it)
  peak: number // the most mass this run (M427 s4: the SCORE is the peak, not the length at death)
  hunger: number // s since the last meal (dross/seed); gates the metabolism (metabRate)
  swallows: number[] // flat [distFromHead, massInBulge, ...], head-first — render draws the bulges
  alive: boolean
  trail: number[] // flat [x0,y0,x1,y1,...], head-first
  magnetT: number // seconds of magnet left (pulls nearby motes)
  stasisT: number // seconds of stasis left ("infinity": points don't drain)
  _acc: number // distance accumulator for trail sampling
  dist: number // total distance travelled (render-only: phases the slither wave; no gameplay reads it)
  _wander: number // ai wander timer
  // M544 s5 life game only (the arcade never sets these): the rival's archetype + its behaviour state (lib/silt.ts)
  arch?: 'grazer' | 'cutter' | 'coiler' | 'scavenger'
  _act?: number // s left in the current act (coil / scavenge)
  _cool?: number // s before a coiler may coil again
  _tid?: number // the act's subject (a wyrm id)
  _tx?: number; _ty?: number // a scavenger's destination (the fall)
  _seen?: number // a scavenger's last fall answered (its world time)
  // M557/M558 life game only: the spare skin (player-only: rivals have no wheel) and the skin bump's throw
  skin?: boolean // a spare skin is up: the next headlong hit tears it instead of the serpent
  kx?: number; ky?: number // the bump's throw (u/s), decaying
  ghost?: number; ghostUntil?: number // after a bump: no collision with this wyrm id (-1 the edge, -2 a giant) until then
  ghostCap?: number // M557 s2: the pass-through holds past ghostUntil while either head still touches the other body, until this
}

// M557/M558 (canon world/voranyx.md › The spare skin, RULED 12-11 46d7b77 + 73f31dd)
export const SKIN_REGROW = 30 // s after a tear before the skin grows back
export const SKIN_KICK = 260 // u/s the torn serpent is thrown out along the contact normal
export const SKIN_PUSH = 110 // u/s the other body is pushed the other way (light)
export const SKIN_KICK_DECAY = 6 // 1/s
export const SKIN_GHOST = 0.5 // s the two bodies pass through each other after a bump
export const SKIN_GHOST_MAX = 2 // s2: ...and on past that while a head still touches the other body (canon: thrown apart, not broken)
export const SKIN_HEADON = 20 // a hit this many trail floats from the other's head (10 points, ~60 u) reads head-on
export interface Flare { x: number; y: number; element: Element | null; t0: number; _ts?: number }
export const FLARE_TIME = 0.6

export type GameState = 'playing' | 'over'

// a fallen wyrm's last shape, kept FALL_TIME so the render can dissolve it into its spill
export interface Fallen {
  trail: number[]
  element: Element | null
  grown: number
  t0: number // world time it fell
  _ts?: number // render-owned: wall-clock ms of its first frame (the sim never reads it)
}
export const FALL_TIME = 0.9 // s a fallen body lingers

export interface World {
  wyrms: Wyrm[]
  fallen: Fallen[]
  food: FoodItem[]
  radius: number // current void-ring radius
  t: number
  nextId: number
  state: GameState
  rng: Rng
  cap?: number // M544 s3 life game: the player's size cap (mass never grows past it); undefined = the arcade (no cap)
  niche?: Element // M544 s3 life game: the player's colour for life (fading to the thread never blanks it)
  // M544 s5 life game: the Silt's hazards + the rivals' archetypes + turn-by-size (lib/silt.ts). The arcade has none.
  life?: LifeHooks
  silt?: Silt
  coil?: number // the player's coil levels (wheel §2d)
  forage?: Forage // M559: the player's forage + perk multipliers from the wheel (§2b); undefined = all 1 (arcade, rivals)
  startMass?: number // the player's dive mass (rivals spawn around it)
  skinOwned?: boolean // M557: the player bought the spare skin to L3
  skinRegrowAt?: number | null // M557: world time the torn skin grows back (null = not torn)
  flares?: Flare[] // M558: skin flares, kept FLARE_TIME for the render
}

// M544 s5 (canon world/voranyx.md, Silt hazards, ruled 12-11): a GREY PATCH = the outer grey seeping in (no kill, a
// serpent inside sublimates while it stays); a SLEEPING GIANT = the still coil of an Ancient Voranyx asleep (a head on it
// is a fall). Data here; the rules live in lib/silt.ts, handed in through LifeDive.sim (no import cycle with wheel.ts).
export interface GreyPatch { x: number; y: number; r: number }
export interface SleepingGiant { trail: number[]; r: number; cx: number; cy: number; ext: number } // still body, flat [x,y,..]
export interface Silt {
  grey: GreyPatch[]
  giants: SleepingGiant[]
  acts: Record<'grazer' | 'cutter' | 'coiler' | 'scavenger', number> // frames each archetype spent acting (probe + tests)
  youStruck?: boolean // the player fell on a giant in the open
}
export interface LifeHooks {
  setup(w: World): void // after the player hatches, before the rivals spawn: lay the hazards
  spawn(w: World, s: Wyrm): void // a rival: its archetype + size around your start mass
  turnCap(w: World, s: Wyrm): number // the top turn rate at CURRENT mass (wheel §2d)
  think(w: World, s: Wyrm, dt: number): void // a rival's brain
  drain(w: World, s: Wyrm, dt: number): void // a grey patch sublimates whoever is in it
  strikes(w: World, s: Wyrm): boolean // a head on a sleeping giant
  restock(w: World, from: number): void // food scattered from index `from` on: none left on a giant's body
}

export interface TickEvents {
  ate: number // food the player ate this frame
  seed: boolean // player ate a seed (colour) this frame
  killed: number // rival wyrms the player felled this frame
  died: boolean // player died this frame
  // M544 s3 (life game reads these; the arcade ignores them)
  gain: number // gross mass the player ate this frame (before the size cap)
  seedEls: Element[] // the element of each seed the player ate this frame
  cause: 'rival' | 'edge' | 'giant' | null // what the player fell to this frame (a body / past the ring / a sleeping giant)
  skin?: 'grown' | 'torn' | null // M557: the player's spare skin grew / tore this frame
}

// segments a wyrm's mass buys (its visible length)
export function segCount(mass: number): number {
  return Math.max(6, Math.round(mass * 1.6))
}
export function bodyRadius(mass: number): number {
  return 4 + Math.sqrt(mass) * 1.15
}

function spawnWyrm(w: World, isPlayer: boolean): Wyrm {
  // area-uniform placement (sqrt), and a rival never materialises on top of the player's head
  const you = isPlayer ? null : w.wyrms.find((q) => q.isPlayer && q.alive)
  let x = 0, y = 0
  for (let tries = 0; tries < 14; tries++) {
    const r = Math.sqrt(w.rng()) * (w.radius * 0.9)
    const a = w.rng() * Math.PI * 2
    x = Math.cos(a) * r
    y = Math.sin(a) * r
    if (!you) break
    const dx = x - you.x, dy = y - you.y
    if (dx * dx + dy * dy >= SPAWN_CLEAR * SPAWN_CLEAR) break // far enough from you → no ambush
  }
  const ang = w.rng() * Math.PI * 2
  const s: Wyrm = {
    id: w.nextId++,
    isPlayer,
    x,
    y,
    angle: ang,
    angVel: 0,
    target: ang,
    mass: isPlayer ? START_MASS : START_MASS + randInt(w.rng, -4, 22),
    element: null,
    boost: BOOST_MAX,
    boosting: false,
    surging: false,
    grown: 0, // set below — equals mass at birth
    peak: 0, // set below
    hunger: 0,
    swallows: [],
    alive: true,
    trail: [x, y],
    magnetT: 0,
    stasisT: 0,
    _acc: 0,
    dist: 0,
    _wander: 0,
  }
  s.grown = s.mass
  s.peak = s.mass
  if (!isPlayer && w.life) w.life.spawn(w, s) // M544 s5: archetype + size (life game only)
  return s
}

function scatterFood(w: World, n: number) {
  for (let i = 0; i < n; i++) {
    const r = Math.sqrt(w.rng()) * (w.radius * 0.95)
    const a = w.rng() * Math.PI * 2
    const roll = w.rng()
    // rare power-ups first, then colour seeds + energy motes, then the basic dross that fills the Silt
    const kind: FoodItem['kind'] =
      roll < 0.012 ? 'magnet' :
      roll < 0.024 ? 'stasis' :
      roll < 0.13 ? 'seed' :
      roll < 0.25 ? 'mote' : 'dross'
    const item: FoodItem = { x: Math.cos(a) * r, y: Math.sin(a) * r, kind }
    if (kind === 'seed') item.element = ELEMENTS[randInt(w.rng, 0, 3)]
    w.food.push(item)
  }
}

// M544 s3 life game: a hatched serpent dives with its own start mass, size cap and niche colour (the arcade passes none)
// M559 (plan §2b): the wheel's forage multipliers, built by wheel.ts forageOf (kept here: no import cycle). Player-only.
// feed[el] = mass from that element's seeds · perk.mana = magnet reach · perk.storm = mass from the fallen's bubbles ·
// perk.earth = mass from dross · perk.water = eat radius
export interface Forage { feed: Record<Element, number>; perk: Record<Element, number> }
export interface LifeDive { startMass: number; cap: number; niche: Element; coil?: number; sim?: LifeHooks; skin?: boolean; forage?: Forage }
export function makeWorld(seed: number, aiCount = 6, life?: LifeDive): World {
  const w: World = {
    wyrms: [],
    food: [],
    fallen: [],
    radius: ARENA_R0,
    t: 0,
    nextId: 0,
    state: 'playing',
    rng: mulberry32(seed >>> 0),
  }
  w.wyrms.push(spawnWyrm(w, true))
  if (life) {
    const p = w.wyrms[0]
    p.mass = p.grown = p.peak = life.startMass
    p.element = life.niche // the niche is its colour for life (canon: the first colour is its own)
    w.cap = life.cap
    w.niche = life.niche
    if (life.forage) w.forage = life.forage
    if (life.skin) { w.skinOwned = true; w.skinRegrowAt = null; w.flares = [] }
    if (life.sim) { w.life = life.sim; w.coil = life.coil ?? 0; w.startMass = life.startMass; life.sim.setup(w) }
  }
  for (let i = 0; i < aiCount; i++) w.wyrms.push(spawnWyrm(w, false))
  scatterFood(w, foodTarget(w.radius))
  if (w.life) w.life.restock(w, 0)
  return w
}

export function player(w: World): Wyrm | undefined {
  return w.wyrms.find((x) => x.isPlayer)
}

// point the player's worm toward a world heading (radians)
export function steer(w: World, angle: number) {
  const p = player(w)
  if (p && p.alive) p.target = angle
}
export function setBoost(w: World, on: boolean) {
  const p = player(w)
  if (p && p.alive) p.boosting = on
}

// ── desktop input, pure ──────────────────────────────────────────────────────
// the camera's zoom for a worm of this mass — one formula, shared by the renderer and the cursor
// steer (which has to project the head to the screen the same way the renderer does)
export function zoomFor(mass: number | undefined): number {
  return mass === undefined ? 0.9 : Math.max(0.5, Math.min(0.95, 1.0 - mass * 0.0052))
}
export const CURSOR_DEAD = 14 // px: a cursor sitting on the head has no direction to give

// heading from the worm's head toward the cursor, both in screen px; null inside the deadzone
// (an ease-following camera puts the head near, not at, centre — so steer off the HEAD, never centre)
export function cursorHeading(head: { x: number; y: number }, cursor: { x: number; y: number }): number | null {
  const dx = cursor.x - head.x, dy = cursor.y - head.y
  if (Math.hypot(dx, dy) < CURSOR_DEAD) return null
  return Math.atan2(dy, dx)
}

// heading from a held-key set (WASD / arrows, y+ = down); null when nothing directional is held.
// opposite keys cancel to nothing, so the worm keeps its heading instead of snapping to 0 rad.
export function keysHeading(k: ReadonlySet<string>): number | null {
  let kx = 0, ky = 0
  if (k.has('a') || k.has('arrowleft')) kx -= 1
  if (k.has('d') || k.has('arrowright')) kx += 1
  if (k.has('w') || k.has('arrowup')) ky -= 1
  if (k.has('s') || k.has('arrowdown')) ky += 1
  if (kx === 0 && ky === 0) return null
  return Math.atan2(ky, kx)
}

// one eased turn step: the turn rate ramps (<= TURN_ACCEL) toward TURN_EASE x the remaining angle, capped at
// TURN_RATE. Returns the new heading and turn rate. A near-reversal keeps turning the way it already turns
// (no flip-flop at +-pi).
export function easeTurn(a: number, vel: number, target: number, dt: number, top = TURN_RATE): { angle: number; vel: number } {
  let d = target - a
  while (d > Math.PI) d -= Math.PI * 2
  while (d < -Math.PI) d += Math.PI * 2
  if (Math.abs(d) > 2.6 && Math.abs(vel) > 0.3 && Math.sign(d) !== Math.sign(vel)) d += Math.sign(vel) * Math.PI * 2
  const want = Math.max(-top, Math.min(top, d * TURN_EASE))
  const dv = TURN_ACCEL * dt
  let v = vel + Math.max(-dv, Math.min(dv, want - vel))
  // never step past the target in one tick (a tiny residual would otherwise ring)
  if (Math.abs(v * dt) > Math.abs(d) && Math.sign(v) === Math.sign(d)) v = d / Math.max(dt, 1e-6)
  return { angle: a + v * dt, vel: v }
}

// a fallen wyrm drops ALL of its points as food, spilled along its body where it fell (Alex 2026-07-11) —
// so felling a fat rival is a real jackpot: eat the whole ribbon and take everything it carried.
function burst(w: World, victim: Wyrm) {
  w.fallen.push({ trail: victim.trail.slice(), element: victim.element, grown: victim.grown, t0: w.t })
  const points = Math.max(0, victim.mass - BASE_MASS) // what it had grown = what it drops
  const n = Math.min(240, Math.round(points / DROSS_MASS)) // one dross per point (capped for perf)
  const tl = victim.trail.length
  for (let i = 0; i < n; i++) {
    // scatter along the trail (the body's shape), jittered — a long worm leaves a long spill
    const ti = tl >= 2 ? Math.min(tl - 2, Math.floor(w.rng() * (tl / 2)) * 2) : -1
    const bx = ti >= 0 ? victim.trail[ti] : victim.x
    const by = ti >= 0 ? victim.trail[ti + 1] : victim.y
    w.food.push({ x: bx + (w.rng() - 0.5) * 16, y: by + (w.rng() - 0.5) * 16, kind: 'dross', fallen: true })
  }
  // an energy mote + its colour seed at the head, as before
  w.food.push({ x: victim.x, y: victim.y, kind: 'mote' })
  if (victim.element) w.food.push({ x: victim.x + 6, y: victim.y, kind: 'seed', element: victim.element })
}

// nearest food to a point (for AI); returns index or -1
function nearestFood(w: World, x: number, y: number, maxD: number): number {
  let best = -1
  let bd = maxD * maxD
  for (let i = 0; i < w.food.length; i++) {
    const dx = w.food[i].x - x
    const dy = w.food[i].y - y
    const d = dx * dx + dy * dy
    if (d < bd) { bd = d; best = i }
  }
  return best
}

export function aiThink(w: World, s: Wyrm, dt: number) {
  s._wander -= dt
  if (aiSafety(w, s)) return
  aiForage(w, s)
}
// AI layers 1-2: the edge, then a body just ahead. True = it acted (steer set). Uses no rng.
export function aiSafety(w: World, s: Wyrm): boolean {
  const distC = Math.hypot(s.x, s.y)
  // 1) the void edge — turn back toward centre before it's lethal (early, so it never gets cornered)
  if (distC > w.radius - 130) {
    s.target = Math.atan2(-s.y, -s.x)
    s.boosting = distC > w.radius - 70 && s.boost > 20
    return true
  }
  // 2) a body just ahead? veer off it — the fix for spiralling into anyone (incl your own coil)
  const lx = s.x + Math.cos(s.angle) * AI_LOOK
  const ly = s.y + Math.sin(s.angle) * AI_LOOK
  const avoid2 = AI_AVOID_R * AI_AVOID_R
  let blocked = false
  for (const o of w.wyrms) {
    if (!o.alive) continue
    const start = o === s ? 16 : 0 // skip your own neck (it's always "ahead")
    for (let i = start; i < o.trail.length; i += 8) {
      const dx = o.trail[i] - lx, dy = o.trail[i + 1] - ly
      if (dx * dx + dy * dy < avoid2) { blocked = true; break }
    }
    if (blocked) break
  }
  if (blocked) {
    s.target = s.angle + (s.id % 2 ? 0.9 : -0.9) // veer a consistent way (no left-right jitter-spin)
    s.boosting = false
    return true
  }
  return false
}
// AI layers 3-4: food, else cruise. True = it went for food.
export function aiForage(w: World, s: Wyrm): boolean {
  // 3) seek the nearest food across the wide Silt (wide range → far less aimless wandering)
  const fi = nearestFood(w, s.x, s.y, AI_FOOD_RANGE)
  if (fi >= 0) {
    s.target = Math.atan2(w.food[fi].y - s.y, w.food[fi].x - s.x)
    s.boosting = w.food[fi].kind === 'seed' && s.boost > 40 && w.rng() < 0.02
    return true
  }
  // 4) nothing to chase, nothing in the way → cruise mostly STRAIGHT: tiny nudges held for seconds,
  // so a rival crosses open Silt in long lines instead of grinding itself into the classic death circle
  s.boosting = false
  if (s._wander <= 0) {
    s.target = s.angle + (w.rng() - 0.5) * 0.45
    s._wander = 1.6 + w.rng() * 2.2
  }
  return false
}

function eatFoodNear(w: World, s: Wyrm, seedEls?: Element[]): { ate: number; seed: boolean; motes: number; gain: number } {
  const m0 = s.mass
  const fo = s.isPlayer ? w.forage : undefined // M559: the wheel's forage nodes feed the player only (rivals have no wheel)
  const r = (bodyRadius(s.grown) + 9) * (fo?.perk.water ?? 1)
  const r2 = r * r
  let ate = 0
  let seed = false
  let motes = 0
  for (let i = w.food.length - 1; i >= 0; i--) {
    const f = w.food[i]
    const dx = f.x - s.x
    const dy = f.y - s.y
    if (dx * dx + dy * dy > r2) continue
    if (f.kind === 'mote') {
      s.boost = Math.min(BOOST_MAX, s.boost + MOTE_CHARGE)
      motes++
    } else if (f.kind === 'magnet') {
      s.magnetT = MAGNET_TIME // pull nearby motes for a while
      motes++
    } else if (f.kind === 'stasis') {
      s.stasisT = STASIS_TIME // the "infinity" — your points stop draining
      motes++
    } else if (f.kind === 'seed') {
      const sm = SEED_MASS * (fo && f.element ? fo.feed[f.element] : 1)
      s.mass += sm
      s.swallows.push(0, sm)
      if (!s.element && f.element) s.element = f.element // first seed paints you
      if (seedEls && f.element) seedEls.push(f.element)
      seed = true
      ate++
    } else {
      const dm = DROSS_MASS * (fo ? (f.fallen ? fo.perk.storm : fo.perk.earth) : 1)
      s.mass += dm
      s.swallows.push(0, dm)
      ate++
    }
    w.food[i] = w.food[w.food.length - 1]
    w.food.pop()
  }
  const gain = s.mass - m0
  // M544 s3: the life game's size cap (the arcade has none). Gross intake still counts toward the growth bar.
  // (a bulge still in flight lands in `grown`, which is clamped to `mass`, so the body never draws past the cap)
  if (s.isPlayer && w.cap !== undefined && s.mass > w.cap) s.mass = w.cap
  return { ate, seed, motes, gain }
}

// does point (px,py) hit wyrm s's body (excluding the very neck)? returns true/false
function hitsBody(s: Wyrm, px: number, py: number, headR: number): boolean {
  const br = bodyRadius(s.grown)
  const rr = (br + headR) * (br + headR)
  // skip the first few trail points (the neck) so you don't clip yourself / adjacents
  for (let i = 10; i < s.trail.length; i += 2) {
    const dx = s.trail[i] - px
    const dy = s.trail[i + 1] - py
    if (dx * dx + dy * dy <= rr) return true
  }
  return false
}
// M558: the trail float NEAREST the head among those it struck (-1 = none), so the bump knows the contact point
function hitIndex(s: Wyrm, px: number, py: number, headR: number): number {
  const br = bodyRadius(s.grown)
  let rr = (br + headR) * (br + headR), best = -1
  for (let i = 10; i < s.trail.length; i += 2) {
    const dx = s.trail[i] - px
    const dy = s.trail[i + 1] - py
    const d = dx * dx + dy * dy
    if (d <= rr) { rr = d; best = i }
  }
  return best
}

// M558 the skin bump: the skin tears with a flare and the blow throws the serpent back along the contact normal (nx, ny:
// unit, pointing from the thing struck toward the head). Its heading reflects off that normal.
export function tearSkin(w: World, s: Wyrm, nx: number, ny: number, ev: TickEvents, other: number) {
  s.skin = false
  const dx = Math.cos(s.angle), dy = Math.sin(s.angle), d = dx * nx + dy * ny
  if (d < 0) s.angle = Math.atan2(dy - 2 * d * ny, dx - 2 * d * nx)
  s.target = s.angle; s.angVel = 0
  s.kx = nx * SKIN_KICK; s.ky = ny * SKIN_KICK
  s.ghost = other; s.ghostUntil = w.t + SKIN_GHOST; s.ghostCap = w.t + SKIN_GHOST_MAX
  ;(w.flares ??= []).push({ x: s.x, y: s.y, element: s.element, t0: w.t })
  if (s.isPlayer) { w.skinRegrowAt = w.t + SKIN_REGROW; ev.skin = 'torn' }
}
const ghosted = (w: World, s: Wyrm, id: number) => s.ghost === id && (s.ghostUntil ?? 0) > w.t
// s2: a bump's pass-through outlasts SKIN_GHOST while either head is still on the other's body (the hit point slides down your
// own neck as you leave), so neither falls on a body it was just thrown off; capped at SKIN_GHOST_MAX
function holdGhost(w: World, s: Wyrm, o: Wyrm, hr: (x: Wyrm) => number) {
  if (s.ghost !== o.id || (s.ghostUntil ?? 0) > w.t || w.t >= (s.ghostCap ?? 0)) return
  if (hitsBody(o, s.x, s.y, hr(s)) || hitsBody(s, o.x, o.y, hr(o))) s.ghostUntil = w.t + 0.05
  else s.ghostCap = 0 // parted: closed for good (a later touch is a new hit)
}
const unit = (x: number, y: number): [number, number] => { const d = Math.hypot(x, y) || 1; return [x / d, y / d] }
// the nearest point of any sleeping giant to (x, y) (the contact for a bump on a giant)
function giantContact(w: World, x: number, y: number): [number, number] | null {
  let best: [number, number] | null = null, bd = Infinity
  for (const g of w.silt?.giants ?? []) for (let i = 0; i < g.trail.length; i += 2) {
    const d = (g.trail[i] - x) ** 2 + (g.trail[i + 1] - y) ** 2
    if (d < bd) { bd = d; best = [g.trail[i], g.trail[i + 1]] }
  }
  return best
}

export function tick(w: World, dt: number): TickEvents {
  const ev: TickEvents = { ate: 0, seed: false, killed: 0, died: false, gain: 0, seedEls: [], cause: null }
  if (w.state === 'over') return ev

  // void ring creeps in
  w.t += dt
  w.radius = Math.max(ARENA_RMIN, w.radius - ARENA_SHRINK * dt)

  for (const s of w.wyrms) {
    if (!s.alive) continue
    if (!s.isPlayer) { if (w.life) w.life.think(w, s, dt); else aiThink(w, s, dt) }

    // turn + move (M544 s5 life game: the top rate shrinks with size, coil buys it back)
    const tn = easeTurn(s.angle, s.angVel, s.target, dt, w.life ? w.life.turnCap(w, s) : TURN_RATE)
    s.angle = tn.angle; s.angVel = tn.vel
    const canBoost = s.boosting && s.mass > BASE_MASS + 2 && (s.surging ? s.boost > 0 : s.boost >= BOOST_MIN_START)
    s.surging = canBoost
    const spd = canBoost ? BOOST_SPEED : SPEED
    if (canBoost) s.boost = Math.max(0, s.boost - BOOST_DRAIN * dt)
    else s.boost = Math.min(BOOST_MAX, s.boost + BOOST_REGEN * dt)
    s.x += Math.cos(s.angle) * spd * dt
    s.y += Math.sin(s.angle) * spd * dt
    if (s.kx || s.ky) { // M558: the bump's throw, decaying
      s.x += s.kx! * dt; s.y += s.ky! * dt
      // s2: the throw carries the WHOLE body, not just the head (canon: the blow throws the two bodies apart); a head-only
      // kick left the body trailing back through the contact point for ~2 s, the two still overlapping on screen
      const ddx = s.kx! * dt, ddy = s.ky! * dt
      for (let i = 2; i < s.trail.length; i += 2) { s.trail[i] += ddx; s.trail[i + 1] += ddy }
      const k = Math.exp(-SKIN_KICK_DECAY * dt)
      s.kx = s.kx! * k; s.ky = s.ky! * k
      if (Math.hypot(s.kx, s.ky) < 2) s.kx = s.ky = 0
    }

    // power-up timers
    if (s.magnetT > 0) s.magnetT = Math.max(0, s.magnetT - dt)
    if (s.stasisT > 0) s.stasisT = Math.max(0, s.stasisT - dt)

    // magnet — vacuum loose food within reach toward the head
    if (s.magnetT > 0) {
      const pr = magnetReach(w, s)
      const pr2 = pr * pr
      const step = MAGNET_SPEED * dt
      for (const f of w.food) {
        const dx = s.x - f.x, dy = s.y - f.y
        const d2 = dx * dx + dy * dy
        if (d2 > pr2 || d2 < 1) continue
        const d = Math.sqrt(d2)
        const m = Math.min(step, d) / d
        f.x += dx * m; f.y += dy * m
      }
    }

    // metabolism — sublimate toward the blank thread unless fed. STASIS ("infinity") freezes the drain.
    s.hunger += dt
    if (s.stasisT <= 0) {
      s.mass = Math.max(BASE_MASS, s.mass - metabRate(s.mass, s.hunger, canBoost) * dt)
      if (s.mass <= BASE_MASS + 0.01) s.element = (s.isPlayer && w.niche) || null // reverted to blank (a life keeps its niche)
    }
    if (w.life) w.life.drain(w, s, dt) // M544 s5: a grey patch sublimates you while you stay (stasis does not hold it off)

    // the swallow: bulges ride down the body; one that reaches the tail lands its mass in `grown`.
    // Shrinking (metabolism) shows at once — `grown` never sits above `mass`.
    if (s.swallows.length) {
      const bodyLen = segCount(s.grown) * SEG_SPACING
      let wr = 0
      for (let i = 0; i < s.swallows.length; i += 2) {
        const d = s.swallows[i] + SWALLOW_SPEED * dt
        if (d >= bodyLen) s.grown = Math.min(s.mass, s.grown + s.swallows[i + 1])
        else { s.swallows[wr++] = d; s.swallows[wr++] = s.swallows[i + 1] }
      }
      s.swallows.length = wr
    }
    if (s.grown > s.mass) s.grown = s.mass

    // trail sampling — trail[0..1] is always the LIVE head; samples behind it sit exactly SEG_SPACING
    // apart. A sample lands where the head crossed the mark, not where the head is now (the overshoot
    // is carried, not dropped) — otherwise spacing wobbles by up to a frame's travel, worst at boost,
    // and every renderer that assumes even spacing lumps.
    const moved = spd * dt
    s._acc += moved
    s.dist += moved
    while (s._acc >= SEG_SPACING) {
      const over = s._acc - SEG_SPACING // how far past the mark the head is now
      s.trail.splice(2, 0, s.x - Math.cos(s.angle) * over, s.y - Math.sin(s.angle) * over)
      s._acc = over
    }
    s.trail[0] = s.x
    s.trail[1] = s.y
    const maxLen = segCount(s.grown) * 2
    if (s.trail.length > maxLen) s.trail.length = maxLen

    // eat
    const e = eatFoodNear(w, s, s.isPlayer ? ev.seedEls : undefined)
    if (e.ate) s.hunger = 0
    if (s.mass > s.peak) s.peak = s.mass
    if (s.isPlayer) { ev.ate += e.ate; ev.gain += e.gain; if (e.seed) ev.seed = true }
    // M557: the spare skin. Eating a seed of your own colour grows it; after a tear it grows back on its own in SKIN_REGROW s
    if (s.isPlayer && w.skinOwned && !s.skin) {
      if (w.skinRegrowAt != null) { if (w.t >= w.skinRegrowAt) { w.skinRegrowAt = null; s.skin = true; ev.skin = 'grown' } }
      else if (w.niche && ev.seedEls.includes(w.niche)) { s.skin = true; ev.skin = 'grown' }
    }
  }

  // collisions — a head into any other living body kills the head's owner
  const headR = (s: Wyrm) => bodyRadius(s.grown) * 0.8
  for (const s of w.wyrms) {
    if (!s.alive) continue
    // void edge is lethal (M558: a spare skin tears instead, and the edge throws you back in)
    if (Math.hypot(s.x, s.y) > w.radius && ghosted(w, s, -1)) { const [ux, uy] = unit(s.x, s.y); s.x = ux * (w.radius - 1); s.y = uy * (w.radius - 1) }
    else if (Math.hypot(s.x, s.y) > w.radius && s.skin) {
      const [ux, uy] = unit(s.x, s.y)
      s.x = ux * (w.radius - 1); s.y = uy * (w.radius - 1)
      tearSkin(w, s, -ux, -uy, ev, -1)
      continue
    }
    if (Math.hypot(s.x, s.y) > w.radius) {
      s.alive = false
      burst(w, s)
      if (s.isPlayer) { ev.died = true; ev.cause = 'edge' }
      continue
    }
    // M544 s5: a head on a sleeping giant is a fall (canon: a headlong hit with anything larger)
    if (w.life && !ghosted(w, s, -2) && w.life.strikes(w, s)) {
      const c = s.skin ? giantContact(w, s.x, s.y) : null
      if (c) { const [ux, uy] = unit(s.x - c[0], s.y - c[1]); tearSkin(w, s, ux, uy, ev, -2); continue }
      s.alive = false
      burst(w, s)
      if (s.isPlayer) { ev.died = true; ev.cause = 'giant' }
      continue
    }
    for (const o of w.wyrms) {
      if (o === s || !o.alive) continue
      holdGhost(w, s, o, headR); holdGhost(w, o, s, headR) // s2: still touching: keep passing
      if (ghosted(w, s, o.id) || ghosted(w, o, s.id)) continue // M558: thrown apart, passing for SKIN_GHOST s
      const hi = s.skin ? hitIndex(o, s.x, s.y, headR(s)) : -1
      if (hi >= 0) {
        // M558 the skin bump: tear + throw this head off the contact; the other body is pushed lightly the other way,
        // or, head-on with its own skin up, tears and bounces too
        const [nx, ny] = unit(s.x - o.trail[hi], s.y - o.trail[hi + 1])
        const headOn = hi <= SKIN_HEADON && Math.cos(o.angle - s.angle) < -0.5 // near its head, the two heading at each other
        tearSkin(w, s, nx, ny, ev, o.id)
        if (o.skin && headOn) tearSkin(w, o, -nx, -ny, ev, s.id)
        else { o.kx = (o.kx ?? 0) - nx * SKIN_PUSH; o.ky = (o.ky ?? 0) - ny * SKIN_PUSH; o.ghost = s.id; o.ghostUntil = w.t + SKIN_GHOST; o.ghostCap = w.t + SKIN_GHOST_MAX }
        break
      }
      if (hitsBody(o, s.x, s.y, headR(s))) {
        s.alive = false
        burst(w, s)
        if (s.isPlayer) { ev.died = true; ev.cause = 'rival' }
        else if (o.isPlayer) ev.killed++
        break
      }
    }
  }

  // cull dead, respawn AI to keep the Silt crowded, restock food
  w.wyrms = w.wyrms.filter((s) => s.alive || s.isPlayer)
  if (w.fallen.length) w.fallen = w.fallen.filter((f) => w.t - f.t0 < FALL_TIME)
  if (w.flares?.length) w.flares = w.flares.filter((f) => w.t - f.t0 < FLARE_TIME)
  const aiAlive = w.wyrms.filter((s) => !s.isPlayer && s.alive).length
  if (aiAlive < 6 && w.rng() < 0.04) w.wyrms.push(spawnWyrm(w, false))
  const foodGoal = foodTarget(w.radius)
  if (w.food.length < foodGoal) { const f0 = w.food.length; scatterFood(w, Math.min(24, foodGoal - w.food.length)); if (w.life) w.life.restock(w, f0) }

  const p = player(w)
  if (!p || !p.alive) w.state = 'over'
  return ev
}

// M427 s4 (Alex 12-05): the SCORE is the PEAK length this run (best + daily records use it), not the
// length at death; length() is the live length the HUD shows beside it
export function score(w: World): number {
  const p = player(w)
  return p ? Math.round(p.peak) : 0
}
export function length(w: World): number {
  const p = player(w)
  return p ? Math.round(p.mass) : 0
}

// ── AFK autopilot (M427 s4, Alex: live) ─────────────────────────────────────────────
// One key starts a serpentine loop for AFK_TIME s: a wiggle (AFK_WAVE rad, AFK_PERIOD s) around a heading
// that turns AFK_LOOP rad/s, so the worm draws a slow wavy circle (~300 u across) and stays where it was.
// The worm stays fully live: it eats what it passes, burns, and can be killed. Near the void it heads home.
export const AFK_TIME = 300
export const AFK_WAVE = 1.1
export const AFK_PERIOD = 2.4
export const AFK_LOOP = 0.22
export const AFK_EDGE = 420 // u from the void ring at which the loop turns for the centre
export function afkHeading(t: number, base: number, x: number, y: number, radius: number): number {
  if (Math.hypot(x, y) > radius - AFK_EDGE) return Math.atan2(-y, -x)
  return base + AFK_LOOP * t + AFK_WAVE * Math.sin((t * Math.PI * 2) / AFK_PERIOD)
}

// ── camera zoom (M427 s4): the player's own zoom, client-only (never touches the sim, so it is safe for
// multiplayer). It multiplies the growth zoom (zoomFor), eases toward its target, and is clamped.
export const ZOOM_MIN = 0.5 // user factor: see ~2x more of the Silt
export const ZOOM_MAX = 1.6 // user factor: close in on the head
export const ZOOM_NOTCH = 1.15 // factor per wheel notch (deltaY 100) / per +/- key
export const ZOOM_EASE = 9 // 1/s: the eased zoom closes ~1-e^-9dt of the gap each frame
export function zoomTarget(cur: number, deltaY: number): number {
  return Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, cur * ZOOM_NOTCH ** (-deltaY / 100)))
}
export function easeZoom(cur: number, target: number, dt: number): number {
  const k = 1 - Math.exp(-ZOOM_EASE * dt)
  const z = cur + (target - cur) * k
  return Math.abs(target - z) < 1e-4 ? target : z
}
export function viewZoom(mass: number | undefined, user: number): number {
  return zoomFor(mass) * user
}

// the slither wave's phase (render helper, pure): advanced by the distance moved, in the CURRENT wavelength.
// The render used to take the phase as k*dist, with k from the body radius; dist runs to thousands of units,
// so every swallow that landed at the tail (a tiny change in k) jumped the whole body's wave: the snap.
export function advanceWave(phase: number, moved: number, lambda: number): number {
  return (phase + (moved * Math.PI * 2) / lambda) % (Math.PI * 2)
}

// localStorage best
const HS_KEY = 'voranyx.best'
export function loadBest(): number {
  try { return +(localStorage.getItem(HS_KEY) || 0) || 0 } catch { return 0 }
}
export function saveBest(s: number): number {
  const best = Math.max(s, loadBest())
  try { localStorage.setItem(HS_KEY, String(best)) } catch { /* unavailable */ }
  announceBest('voranyx')
  return best
}
