// ATHERDASH — a spark of Ather dashes forward down four elemental lanes, the Dying
// chasing behind (same protagonist kind as Updraft's mote — keep the family).
//
// PHASE 1 (the core game): the four lanes ARE the canon elements (Water / Storm /
// Earth / Mana). Gates rush in from the horizon, each tuned to one element — its
// lane is the open door, the rest are wall. Be in the matching lane when the gate
// reaches you, or you hit the wall. The skill is READ-AHEAD under swap pressure:
// spot the gate's element, slide to that lane in time. (Updraft is timing; this is
// positional anticipation.) Pick-up-die-retry, score = gates threaded.
// Shipped since: speed ramp, pitfalls + hop, sfx/juice, a second ramp past minute 2 (M463 s3).
// NOT yet: the Dying-chase.
//
// Pure sim + projection (no canvas, no React). The page steps tick()/swap()/start()
// and uses the exported projection so render and sim agree. Deterministic (mulberry32).

import { mulberry32, type Rng } from '@/lib/arcade/rng'
import { announceBest } from '@/lib/arcade/best-event'

// ── virtual field (portrait; the renderer scales it) ────────────────────────────
export const VW = 400
export const VH = 600

// fake-3D ground plane: a vanishing point up in the upper third, lanes converge to it.
export const HORIZON_Y = 196 // where z=1 (far) projects
export const NEAR_Y = 624 // where z=0 (at camera) projects — just past the bottom edge
export const VANISH_X = VW / 2 // lanes converge here at the horizon
export const PERSP_K = 2.6 // perspective curve; higher = near-camera rushes harder

export const LANES = 4 // the four canon elements
export const NEAR_LANE_DX = 96 // lane spacing at the near plane (p=1) — 4 lanes fit VW
export const SPARK_Y = 516 // the spark holds a fixed screen Y; only its x swaps lanes

// forward motion ramps: opens slow + forgiving, earns its speed over distance.
export const SPEED = 0.6 // BASE z units/sec at the start (was a flat 0.74 — Alex: "a bit slower")
export const SPEED_MAX = 0.86 // top speed the run climbs toward
export const SPEED_RAMP_DIST = 70 // distance over which speed eases base→max (gentle, ~2 min)

// ── second ramp (M463 s3): the first ramp tops out ~100 s in and used to hold flat forever, so
// a careful run lasted until boredom. From RAMP2_DIST (≈ the 2:00 mark; dist 90 at the s2 speeds)
// the run climbs again for RAMP2_LEN (≈ 2 more minutes): faster, gates closer, far doors more
// often, pits on a jittered gate rhythm. Everything before RAMP2_DIST is untouched (same course,
// same speeds), so a Daily's first two minutes are what they were.
export const RAMP2_DIST = 90
export const RAMP2_LEN = 120
export const SPEED_MAX2 = 1.02 // top speed of the second ramp
export const GATE_GAP_MIN = 0.8 // gate gap the second ramp closes to (from GATE_GAP_Z)
export const FAR_WEIGHT_MAX = [1.1, 4.6, 2.8, 1.8] // lane weights at the end of the second ramp
export const PIT_EVERY = [3, 5] // second ramp: a pit after every 3rd..5th gate (was every 4th)
export function ramp2(dist: number): number {
  return Math.min(1, Math.max(0, (dist - RAMP2_DIST) / RAMP2_LEN))
}

export function speedAt(dist: number): number {
  const k = Math.min(1, Math.max(0, dist / SPEED_RAMP_DIST))
  return SPEED + (SPEED_MAX - SPEED) * k + (SPEED_MAX2 - SPEED_MAX) * ramp2(dist)
}
export function gateGapAt(dist: number): number {
  return GATE_GAP_Z + (GATE_GAP_MIN - GATE_GAP_Z) * ramp2(dist)
}

export const SWAP_T = 0.12 // seconds for a full one-lane swap (crisp lerp)
export const DASH_COUNT = 14 // ground dashes per lane, scrolling z→0 to read as speed

export const GATE_GAP_Z = 1.0 // track distance between gates (was 0.6 — Alex: needs more runway
//   to line up multi-lane moves; one swipe = one lane, so packed gates were near-impossible)
export const LEAD_DIST = 1.0 // distance before the first gate spawns (a breath to start)
export const GATE_HIT_Z = 0.085 // depth at which a gate reaches the spark and resolves
//   (SPARK_Y projects to z≈0.085 — gate logic + the visual line up)

// ── the second axis: tap to JUMP, over pitfalls (gaps the floor drops out of) ────
export const JUMP_DUR = 0.6 // seconds airborne per hop (this IS the timing window to clear a pit)
export const JUMP_H = 64 // apex lift in near-pixels (render only — sim cares only about `air > 0`)
export const PIT_GAP_Z = 4.0 // multiple of GATE_GAP_Z → pits land CENTRED between gates (clean rhythm, no overlap)
export const PIT_LEAD = 3.5 // first pitfall — a few gates teach the slide before the hop arrives (lands mid-gap)
export const PIT_DEPTH_Z = 0.13 // visual z-thickness of the gap (render)

// ── canon elements (one per lane; colours match the Mana'nana orbs) ─────────────
export interface Element {
  id: string
  name: string
  base: string // lane / portal colour
  light: string // bright accent
  edge: string // dim edge
}
export const ELEMENTS: Element[] = [
  { id: 'water', name: 'Water', base: '#37a3e6', light: '#a6d8f7', edge: '#1d5f8e' },
  { id: 'storm', name: 'Storm', base: '#f0a526', light: '#ffd884', edge: '#9c6510' },
  { id: 'earth', name: 'Earth', base: '#48b56f', light: '#a4e7bb', edge: '#236e3f' },
  { id: 'mana', name: 'Mana', base: '#9b5ad2', light: '#d8b3f2', edge: '#5e3088' },
]

// ── hazard look (M463 s2 #2): the Dying's walls + pit lips must never share the Mana
// door's hue. Walls are neutral void (no hue at all), pit lips take the crash red, so
// the only purple on the road is an open Mana door. Shared with the test.
export const WALL_FILL = 'rgba(10,10,14,0.9)'
export const WALL_EDGE = '#4a4d58' // neutral void edge (was #7a4aa0, read as a Mana door)
export const PIT_LIP = '#ff5d6c' // crash red (was #b06bff, Mana's hue)
export function hexRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
/** hue in degrees [0,360) + HSL saturation [0,1] of a #hex colour */
export function hueSat(hex: string): { hue: number; sat: number } {
  const [r, g, b] = hexRgb(hex).map((v) => v / 255)
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn
  const l = (mx + mn) / 2
  const sat = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1))
  let hue = 0
  if (d) {
    if (mx === r) hue = 60 * (((g - b) / d) % 6)
    else if (mx === g) hue = 60 * ((b - r) / d + 2)
    else hue = 60 * ((r - g) / d + 4)
  }
  return { hue: (hue + 360) % 360, sat }
}
export function hueGap(a: string, b: string): number {
  const d = Math.abs(hueSat(a).hue - hueSat(b).hue) % 360
  return Math.min(d, 360 - d)
}

// ── projection (THE crux — exported so test + render share one truth) ───────────
// z ∈ [1 (far, at horizon) … 0 (near, at camera)]. p ∈ [0 … 1] eased for perspective.
export function persp(z: number): number {
  const zc = Math.max(0, Math.min(1, z))
  return (1 - zc) / (1 + zc * PERSP_K)
}
export function screenY(z: number): number {
  return HORIZON_Y + (NEAR_Y - HORIZON_Y) * persp(z)
}
export function laneNearX(laneF: number): number {
  return VANISH_X + (laneF - (LANES - 1) / 2) * NEAR_LANE_DX
}
export function screenX(laneF: number, z: number): number {
  return VANISH_X + (laneNearX(laneF) - VANISH_X) * persp(z)
}

export type GameState = 'ready' | 'playing' | 'over'

export interface Gate {
  z: number // depth, 1=horizon → 0=camera
  lane: number // the OPEN lane (its element) — be here to pass
  resolved: boolean // already judged at the hit plane
  passed: boolean // …and you made it
}

// pitfall: a gap spanning ALL lanes — you can't slide around it, you must JUMP it.
// (the clean axis split: gates = slide skill, pits = jump skill.)
export interface Pit {
  z: number
  resolved: boolean
  cleared: boolean // airborne when it passed underfoot
}

export interface World {
  state: GameState
  lane: number // target lane (integer, what input sets)
  x: number // current lane position (lerps toward lane — fractional mid-swap)
  air: number // seconds left in the current hop (>0 = airborne, clears pits)
  gates: Gate[]
  pits: Pit[]
  dashes: number[] // ground-dash z values, recycled 0→1
  dist: number // total forward distance travelled (drives cadence + speed ramp)
  nextGateAt: number // dist at which to spawn the next gate
  nextPitAt: number // dist at which to spawn the next pitfall
  pitIn: number // second ramp: gates left before the next mid-gap pit
  score: number // obstacles cleared this run
  best: number
  rng: Rng
}

const START_LANE = (LANES - 1) >> 1 // lane 1 (Storm) — left-of-centre of the four

export function makeWorld(seed: number): World {
  return {
    state: 'ready',
    lane: START_LANE,
    x: START_LANE,
    air: 0,
    gates: [],
    pits: [],
    dashes: Array.from({ length: DASH_COUNT }, (_, i) => i / DASH_COUNT),
    dist: 0,
    nextGateAt: LEAD_DIST,
    nextPitAt: PIT_LEAD,
    pitIn: 2, // the first second-ramp pit keeps the every-4th beat (gates 90, 91 → pit at 91.5)
    score: 0,
    best: 0,
    rng: mulberry32(seed >>> 0),
  }
}

// First input launches the run.
export function start(w: World) {
  if (w.state === 'ready') w.state = 'playing'
}

// Move the target lane by ±1, clamped. Only while playing.
export function swap(w: World, dir: number) {
  if (w.state !== 'playing') return
  w.lane = Math.max(0, Math.min(LANES - 1, w.lane + Math.sign(dir)))
}

// Phone swipe on the play area (DESIGN.md: swipe L/R, NOT tap): a mostly-horizontal drag of
// SWIPE_MIN px = a lane, a mostly-upward one = hop. Down / short / diagonal-ish = nothing.
export const SWIPE_MIN = 24
export function swipeDir(dx: number, dy: number, min = SWIPE_MIN): 'left' | 'right' | 'up' | null {
  const ax = Math.abs(dx), ay = Math.abs(dy)
  if (Math.max(ax, ay) < min) return null
  if (ax >= ay * 1.2) return dx < 0 ? 'left' : 'right'
  if (ay >= ax * 1.2 && dy < 0) return 'up'
  return null
}

// Hop. Only while grounded — no double-hop, so you can't sit in the air forever.
export function jump(w: World) {
  if (w.state !== 'playing') return
  if (w.air > 0) return
  w.air = JUMP_DUR
}

// Lane choice is weighted toward the previous gate's lane so the run reads as a
// flowing path, not a teleport gauntlet. With one input = one lane, a long string
// of 3-lane jumps is what made it feel impossible — so far hops are rare, adjacent
// moves common, and an occasional repeat gives a beat of rest.
export const LANE_WEIGHT = [1.4, 5, 2, 0.8] // index = |lane − prevLane|: rest / adjacent / two / three
export function laneWeights(dist: number): number[] {
  const k = ramp2(dist)
  return LANE_WEIGHT.map((v, i) => v + (FAR_WEIGHT_MAX[i] - v) * k)
}
function spawnGate(w: World, at: number) {
  const prev = w.gates.length ? w.gates[w.gates.length - 1].lane : Math.floor(LANES / 2)
  const wt = laneWeights(at)
  let total = 0
  for (let c = 0; c < LANES; c++) total += wt[Math.abs(c - prev)]
  let r = w.rng() * total
  let lane = 0
  for (let c = 0; c < LANES; c++) {
    r -= wt[Math.abs(c - prev)]
    if (r <= 0) { lane = c; break }
  }
  w.gates.push({ z: 1, lane, resolved: false, passed: false })
}

export interface TickEvents {
  pass: number // gates threaded this frame
  crash: boolean // hit a wall this frame
  jumpClear: number // pitfalls cleared (hopped) this frame
  fell: boolean // fell into a pitfall this frame
  crashLane: number // the OPEN lane of the gate you hit (-1 = no wall crash this frame)
}

// One frame. Lerps x toward target, ages the hop, rushes the world (speed ramps
// with distance), spawns + resolves gates and pitfalls.
export function tick(w: World, dt: number): TickEvents {
  const ev: TickEvents = { pass: 0, crash: false, jumpClear: 0, fell: false, crashLane: -1 }
  const sp = speedAt(w.dist) // current forward speed (climbs base→max over distance)

  // ground dashes always rush (the road reads alive on the ready screen too)
  for (let i = 0; i < w.dashes.length; i++) {
    let z = w.dashes[i] - sp * dt
    while (z < 0) z += 1
    w.dashes[i] = z
  }

  if (w.state !== 'playing') return ev

  // age the hop — airborne while air > 0
  if (w.air > 0) w.air = Math.max(0, w.air - dt)

  // crisp lane-swap: linear toward target, full lane in SWAP_T seconds
  const step = dt / SWAP_T
  if (w.x < w.lane) w.x = Math.min(w.lane, w.x + step)
  else if (w.x > w.lane) w.x = Math.max(w.lane, w.x - step)

  // advance the world + spawn gates and pitfalls on their cadences
  w.dist += sp * dt
  while (w.dist >= w.nextGateAt) {
    const at = w.nextGateAt
    spawnGate(w, at)
    const gap = gateGapAt(at)
    w.nextGateAt = at + gap
    if (at >= RAMP2_DIST && --w.pitIn <= 0) {
      // second ramp: pits ride the gate rhythm (still centred in a gap), every 3rd..5th gate
      w.nextPitAt = at + gap / 2
      w.pitIn = PIT_EVERY[0] + Math.floor(w.rng() * (PIT_EVERY[1] - PIT_EVERY[0] + 1))
    }
  }
  while (w.dist >= w.nextPitAt) {
    w.pits.push({ z: 1, resolved: false, cleared: false })
    const next = w.nextPitAt + PIT_GAP_Z
    w.nextPitAt = next < RAMP2_DIST ? next : Infinity // past RAMP2_DIST the gates schedule pits
  }

  // ride gates forward; resolve each once it reaches the spark's plane (lane skill)
  for (const g of w.gates) {
    g.z -= sp * dt
    if (!g.resolved && g.z <= GATE_HIT_Z) {
      g.resolved = true
      if (Math.round(w.x) === g.lane) {
        g.passed = true
        w.score += 1
        ev.pass += 1
      } else {
        ev.crash = true
        ev.crashLane = g.lane
      }
    }
  }
  w.gates = w.gates.filter((g) => g.z > -0.06)

  // ride pitfalls forward; clear by being airborne when the gap is underfoot (jump skill)
  for (const p of w.pits) {
    p.z -= sp * dt
    if (!p.resolved && p.z <= GATE_HIT_Z) {
      p.resolved = true
      if (w.air > 0) {
        p.cleared = true
        w.score += 1
        ev.jumpClear += 1
      } else {
        ev.fell = true
      }
    }
  }
  w.pits = w.pits.filter((p) => p.z > -0.06)

  if (ev.crash || ev.fell) {
    w.state = 'over'
    if (w.score > w.best) w.best = w.score
  }
  return ev
}

// ── hi-score persistence (localStorage; safe on the server) ─────────────────────
const HS_KEY = 'atherdash_best'
export function loadHiScore(): number {
  try {
    return Math.max(0, parseInt(localStorage.getItem(HS_KEY) || '0', 10) || 0)
  } catch {
    return 0
  }
}
export function saveHiScore(score: number): number {
  try {
    const best = Math.max(score, loadHiScore())
    localStorage.setItem(HS_KEY, String(best))
    announceBest('atherdash')
    return best
  } catch {
    return score
  }
}
