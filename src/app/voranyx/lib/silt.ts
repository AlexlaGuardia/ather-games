// VORANYX life game (M544 s5): the solo Silt. Turn-by-size + coil, the four rival archetypes, and the two hazards.
// Plan: docs/plans/m544-voranyx-mobile-plan.md v2 §2d (turn rule), §4 (AI + hazards).
// Canon (world/voranyx.md, Silt hazards, ruled 12-11 d96c304):
//   GREY PATCH: the outer grey seeping into the Silt. It does not kill; a Voranyx inside thins and shrinks as if
//   starving (it sublimates while it stays).
//   SLEEPING GIANT: the still coil of an Ancient Voranyx asleep. Touching one is a fall (a headlong hit with anything
//   larger). The arena's edge is one too (the sim's `edge` fall maps to the same card cause).
// Archetype names are code-only (never shown). Handed to the sim through LifeDive.sim; the arcade never sees any of it.
import {
  BASE_MASS, FALL_TIME, aiForage, aiSafety, bodyRadius, metabRate,
  type LifeHooks, type SleepingGiant, type Silt, type World, type Wyrm,
} from './voranyx'
import { turnRate } from './wheel'

export type Arch = NonNullable<Wyrm['arch']>
export const ARCHES: readonly Arch[] = ['grazer', 'cutter', 'coiler', 'scavenger']
export const ARCH_SHARE: Record<Arch, number> = { grazer: 0.4, cutter: 0.2, coiler: 0.15, scavenger: 0.25 }
export const RIVAL_MASS = [0.5, 3] as const // rivals spawn at x0.5..x3 of your start mass (§4)

// ---- §4 archetype tuning ----
export const CUT_RANGE = 400 // a cutter goes for a SMALLER head within this
export const CUT_LEAD = 120 // ...crossing this far ahead of it
export const COIL_RANGE = 360 // a coiler circles a serpent within this...
export const COIL_RATIO = 2 // ...when it is more than 2x that serpent's mass
export const COIL_TIME = 6 // s it circles, at most
export const COIL_REST = 8 // s before it coils again
export const SCAV_RANGE = 900 // a scavenger answers every fall within this
export const SCAV_TIME = 9 // s it chases the spill, at most

// ---- hazards (layout is code; the words are signed lark 12-11d E) ----
export const GREY_COUNT = 5
export const GREY_R = [170, 280] as const
export const GREY_STARVE = 2.5 // inside: an extra 2.5x the full (unfed) burn, stasis or not
export const GIANT_COUNT = 3
export const GIANT_R = 30 // body radius of an Ancient's coil (a radiant in-run serpent is ~24)
export const GIANT_TURNS = 2.1 // a loose spiral, gaps between the turns wider than the body
export const GIANT_GAP = 92
export const GIANT_INNER = 110
export const HAZARD_CLEAR = 900 // nothing lies this close to where you hatch into the run
export const AVOID_LOOK = 110 // a rival's look-ahead for the hazards

const emptyActs = (): Silt['acts'] => ({ grazer: 0, cutter: 0, coiler: 0, scavenger: 0 })

// a still coil around (cx, cy), spine points SEG apart
export function giantCoil(cx: number, cy: number, a0: number, dir: 1 | -1): SleepingGiant {
  const trail: number[] = []
  const SEG = 10
  let th = 0
  let ext = 0
  while (th < GIANT_TURNS * Math.PI * 2) {
    const rad = GIANT_INNER + (th / (Math.PI * 2)) * GIANT_GAP
    const a = a0 + dir * th
    trail.push(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad)
    ext = Math.max(ext, rad)
    th += SEG / rad
  }
  // built inner -> outer; a trail runs head-first, and the head is the outer end (trail[0..1])
  const head: number[] = []
  for (let i = trail.length - 2; i >= 0; i -= 2) head.push(trail[i], trail[i + 1])
  return { trail: head, r: GIANT_R, cx, cy, ext: ext + GIANT_R }
}

function onGiant(g: SleepingGiant, x: number, y: number, pad: number): boolean {
  const dx = x - g.cx, dy = y - g.cy
  const lim = g.ext + pad
  if (dx * dx + dy * dy > lim * lim) return false
  const rr = (g.r + pad) * (g.r + pad)
  for (let i = 0; i < g.trail.length; i += 2) {
    const ex = g.trail[i] - x, ey = g.trail[i + 1] - y
    if (ex * ex + ey * ey <= rr) return true
  }
  return false
}
const inGrey = (w: World, x: number, y: number) => {
  for (const g of w.silt!.grey) { const dx = x - g.x, dy = y - g.y; if (dx * dx + dy * dy < g.r * g.r) return g }
  return null
}

// lay the hazards: giants first (bigger), then the grey patches, clear of you and of each other
export function layHazards(w: World) {
  const silt: Silt = { grey: [], giants: [], acts: emptyActs() }
  w.silt = silt
  const you = w.wyrms.find((q) => q.isPlayer)
  const clearOfYou = (x: number, y: number, r: number) => !you || Math.hypot(x - you.x, y - you.y) > HAZARD_CLEAR + r
  const spot = (minR: number, maxR: number) => {
    const r = Math.sqrt(minR * minR + w.rng() * (maxR * maxR - minR * minR))
    const a = w.rng() * Math.PI * 2
    return { x: Math.cos(a) * r, y: Math.sin(a) * r }
  }
  const outer = GIANT_INNER + GIANT_TURNS * GIANT_GAP + GIANT_R
  for (let tries = 0; silt.giants.length < GIANT_COUNT && tries < 200; tries++) {
    const c = spot(600, w.radius - outer - 260)
    if (!clearOfYou(c.x, c.y, outer)) continue
    if (silt.giants.some((g) => Math.hypot(g.cx - c.x, g.cy - c.y) < g.ext + outer + 300)) continue
    silt.giants.push(giantCoil(c.x, c.y, w.rng() * Math.PI * 2, w.rng() < 0.5 ? 1 : -1))
  }
  for (let tries = 0; silt.grey.length < GREY_COUNT && tries < 200; tries++) {
    const r = GREY_R[0] + w.rng() * (GREY_R[1] - GREY_R[0])
    const c = spot(400, w.radius - r - 200)
    if (!clearOfYou(c.x, c.y, r)) continue
    if (silt.giants.some((g) => Math.hypot(g.cx - c.x, g.cy - c.y) < g.ext + r + 120)) continue
    if (silt.grey.some((g) => Math.hypot(g.x - c.x, g.y - c.y) < g.r + r + 200)) continue
    silt.grey.push({ x: c.x, y: c.y, r })
  }
}

export function pickArch(roll: number): Arch {
  let acc = 0
  for (const a of ARCHES) { acc += ARCH_SHARE[a]; if (roll < acc) return a }
  return 'grazer'
}

// ---- the rivals ----
const nearestWyrm = (w: World, s: Wyrm, range: number, ok: (o: Wyrm) => boolean) => {
  let best: Wyrm | null = null, bd = range * range
  for (const o of w.wyrms) {
    if (o === s || !o.alive || !ok(o)) continue
    const d = (o.x - s.x) ** 2 + (o.y - s.y) ** 2
    if (d < bd) { bd = d; best = o }
  }
  return best
}

// a giant or a grey patch just ahead: veer (a rival never sleeps on a giant, and leaves the grey)
function avoidSilt(w: World, s: Wyrm): boolean {
  const silt = w.silt
  if (!silt) return false
  const g0 = inGrey(w, s.x, s.y)
  if (g0) { s.target = Math.atan2(s.y - g0.y, s.x - g0.x); s.boosting = false; return true } // straight out
  const lx = s.x + Math.cos(s.angle) * AVOID_LOOK, ly = s.y + Math.sin(s.angle) * AVOID_LOOK
  const pad = bodyRadius(s.grown) + 18
  if (silt.giants.some((g) => onGiant(g, lx, ly, pad)) || inGrey(w, lx, ly)) {
    s.target = s.angle + (s.id % 2 ? 1.1 : -1.1)
    s.boosting = false
    return true
  }
  return false
}

function cutter(w: World, s: Wyrm): boolean {
  const o = nearestWyrm(w, s, CUT_RANGE, (q) => q.mass < s.mass)
  if (!o) return false
  const tx = o.x + Math.cos(o.angle) * CUT_LEAD, ty = o.y + Math.sin(o.angle) * CUT_LEAD
  s.target = Math.atan2(ty - s.y, tx - s.x)
  s.boosting = s.boost > 20
  s._tid = o.id
  return true
}

function coiler(w: World, s: Wyrm, dt: number): boolean {
  if ((s._cool ?? 0) > 0) s._cool! -= dt
  if ((s._act ?? 0) > 0) {
    const o = w.wyrms.find((q) => q.id === s._tid && q.alive)
    s._act! -= dt
    if (!o || s._act! <= 0) { s._act = 0; s._cool = COIL_REST; return false }
    // circle it: the tangent heading, pulled in or out toward the ring
    const ring = bodyRadius(o.grown) + bodyRadius(s.grown) + 70
    const dx = s.x - o.x, dy = s.y - o.y
    const d = Math.hypot(dx, dy) || 1
    const pull = Math.max(-0.7, Math.min(0.7, (d - ring) / ring))
    s.target = Math.atan2(dy, dx) + (s.id % 2 ? 1 : -1) * (Math.PI / 2 + pull)
    s.boosting = false
    return true
  }
  if ((s._cool ?? 0) > 0) return false
  const o = nearestWyrm(w, s, COIL_RANGE, (q) => s.mass > COIL_RATIO * q.mass)
  if (!o) return false
  s._act = COIL_TIME; s._tid = o.id
  return coiler(w, s, 0)
}

function scavenger(w: World, s: Wyrm, dt: number): boolean {
  if ((s._act ?? 0) > 0) {
    s._act! -= dt
    const dx = s._tx! - s.x, dy = s._ty! - s.y
    const d = Math.hypot(dx, dy)
    if (d < 40 || s._act! <= 0) { s._act = 0; return false }
    s.target = Math.atan2(dy, dx)
    s.boosting = d > 160 && s.boost > 15
    return true
  }
  for (const f of w.fallen) {
    if (f.t0 <= (s._seen ?? -1) || w.t - f.t0 > FALL_TIME) continue
    const hx = f.trail[0], hy = f.trail[1]
    if (hx === undefined || (hx - s.x) ** 2 + (hy - s.y) ** 2 > SCAV_RANGE * SCAV_RANGE) continue
    s._seen = f.t0
    // the spill lies along the body: go for its middle
    const mi = Math.min(f.trail.length - 2, (Math.floor(f.trail.length / 4) * 2))
    s._tx = f.trail[mi]; s._ty = f.trail[mi + 1]
    s._act = SCAV_TIME
    return scavenger(w, s, 0)
  }
  return false
}

export function think(w: World, s: Wyrm, dt: number) {
  s._wander -= dt
  if (aiSafety(w, s) || avoidSilt(w, s)) return
  const silt = w.silt!
  const arch = s.arch ?? 'grazer'
  const acted =
    arch === 'cutter' ? cutter(w, s) :
    arch === 'coiler' ? coiler(w, s, dt) :
    arch === 'scavenger' ? scavenger(w, s, dt) : false
  if (acted) { silt.acts[arch]++; return }
  if (aiForage(w, s) && arch === 'grazer') silt.acts.grazer++
}

export const SILT_SIM: LifeHooks = {
  setup: layHazards,
  spawn(w, s) {
    s.arch = pickArch(w.rng())
    const m0 = w.startMass ?? s.mass
    s.mass = s.grown = s.peak = Math.max(BASE_MASS + 4, m0 * (RIVAL_MASS[0] + w.rng() * (RIVAL_MASS[1] - RIVAL_MASS[0])))
  },
  turnCap: (w, s) => turnRate(s.mass, s.isPlayer ? (w.coil ?? 0) : 0), // rivals have no coil (§4)
  think,
  drain(w, s, dt) {
    if (!w.silt || !inGrey(w, s.x, s.y)) return
    s.mass = Math.max(BASE_MASS, s.mass - GREY_STARVE * metabRate(s.mass, Infinity, false) * dt)
    if (s.grown > s.mass) s.grown = s.mass
  },
  strikes(w, s) {
    const hit = !!w.silt && w.silt.giants.some((g) => onGiant(g, s.x, s.y, bodyRadius(s.grown) * 0.8))
    if (hit && s.isPlayer) w.silt!.youStruck = true // the probe reads it: the fall was a giant in the open, not the edge
    return hit
  },
  restock(w, from) {
    const silt = w.silt
    if (!silt) return
    for (let i = w.food.length - 1; i >= from; i--) {
      const f = w.food[i]
      if (silt.giants.some((g) => onGiant(g, f.x, f.y, 10)) || inGrey(w, f.x, f.y)) { w.food[i] = w.food[w.food.length - 1]; w.food.pop() }
    }
  },
}

// ---- probes (the prod check stages each archetype + a fall on a giant; tests use the same) ----
const freeSpot = (w: World, s: Wyrm) => {
  // a clear patch of Silt for a staged act: away from you, the hazards and the edge
  const you = w.wyrms.find((q) => q.isPlayer)
  for (let k = 0; k < 60; k++) {
    const a = w.rng() * Math.PI * 2, r = w.radius * (0.15 + 0.4 * w.rng())
    const x = Math.cos(a) * r, y = Math.sin(a) * r
    if (you && Math.hypot(x - you.x, y - you.y) < 700) continue
    if (w.silt && (inGrey(w, x, y) || w.silt.giants.some((g) => Math.hypot(g.cx - x, g.cy - y) < g.ext + 500))) continue
    if (w.wyrms.some((o) => o !== s && o.alive && !o.isPlayer && Math.hypot(o.x - x, o.y - y) < 500)) continue
    return { x, y }
  }
  return { x: s.x, y: s.y }
}
const place = (s: Wyrm, x: number, y: number, angle: number) => {
  s.x = x; s.y = y; s.angle = s.target = angle; s.angVel = 0; s.trail = [x, y]; s._acc = 0; s.swallows = []
}
const rivalOf = (w: World, arch: Arch, not?: Wyrm) => {
  let s = w.wyrms.find((q) => !q.isPlayer && q.alive && q.arch === arch && q !== not)
  // none of that kind alive: turn a grazer (never another staged archetype) into one
  if (!s) { s = w.wyrms.find((q) => !q.isPlayer && q.alive && q !== not && q.arch === 'grazer') ?? w.wyrms.find((q) => !q.isPlayer && q.alive && q !== not); if (s) s.arch = arch }
  return s ?? null
}
// set up one archetype's trigger in the open; returns the actor's id (or null)
export function stage(w: World, arch: Arch | 'fall'): number | null {
  if (!w.silt) return null
  if (arch === 'fall') {
    // a rival's head laid on a sleeping giant (its next tick is a fall); a scavenger waits 450u off
    const g = w.silt.giants[0], v = w.wyrms.find((q) => !q.isPlayer && q.alive)
    if (!g || !v) return null
    const a = Math.atan2(g.trail[1] - g.cy, g.trail[0] - g.cx)
    place(v, g.trail[0], g.trail[1], a + Math.PI)
    return v.id
  }
  const s = rivalOf(w, arch)
  if (!s) return null
  s._act = 0; s._cool = 0; s.boost = 100
  if (arch === 'scavenger') {
    const g = w.silt.giants[0], v = rivalOf(w, 'grazer', s)
    if (!g || !v) return null
    const a = Math.atan2(g.trail[1] - g.cy, g.trail[0] - g.cx)
    place(s, g.cx + Math.cos(a) * (g.ext + 420), g.cy + Math.sin(a) * (g.ext + 420), a + Math.PI / 2)
    place(v, g.trail[0], g.trail[1], a + Math.PI)
    return s.id
  }
  const p = freeSpot(w, s)
  place(s, p.x, p.y, 0)
  if (arch === 'grazer') { w.food.push({ x: p.x + 70, y: p.y, kind: 'dross' }); return s.id }
  const o = rivalOf(w, 'grazer', s)
  if (!o) return null
  if (arch === 'cutter') {
    o.mass = o.grown = Math.max(BASE_MASS + 2, s.mass * 0.5)
    place(o, p.x + 260, p.y + 60, Math.PI / 2)
  } else {
    s.mass = s.grown = Math.max(s.mass, o.mass * 2.6)
    place(o, p.x + 220, p.y, Math.PI / 2)
  }
  return s.id
}
