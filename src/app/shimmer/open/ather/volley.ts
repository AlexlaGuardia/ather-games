// BETA M453 FLAME BARRAGE VOLLEY. Canon (moves.md, keeper-moves.ts): "A volley of fire that independently tracks and curves mid-flight,
// a burning flock." cast.ts gives it `volley: 6` and `chainRange: 22` (each bird hunts its own foe within 22 m); until M453 the
// volley was read nowhere and the cast flew ONE bolt.
//
// A volley cast (spec.volley > 1) looses N real M442 bolts (combat-casts launchBolt) in a FAN across the aim (`spread` degrees, edge
// to edge). Each bolt picks its OWN target at the cast: the live Hollow nearest its line of flight inside its cone (`cone` degrees
// either side of its own fan direction) and within the hunt range (chainRange, else the bolt's reach); a Hollow another bolt of the
// volley already took is chosen only when no free one is in the cone, so a flock on three Hollows splits across all three. In
// flight (combat-casts stepBolts -> steerBolt) each bolt turns toward its target's body at most `turn` degrees a second: it CURVES,
// it does not snap. A bolt whose target is gone (dead, crumbling, removed) flies straight on from where it was turned and misses.
// It strikes like any M442 bolt (the first body its step passes, the move's own damage / statuses on arrival).
//
// Tune = the Workbench (MoveFxEntry volleyN / volleySpread / volleyTurn, benchCastSpec), else VOLLEY_CODE. Spec numbers stay cast.ts's.
// ★ PURE: reads and writes the Combat; no React, no three.

import { HEAD_Y, BODY_Y, type Combat, type Hollow } from './combat'
import type { CastBolt } from './combat-casts'
import { VOLLEY_CODE } from '../shared/move-fx'

type V3 = { x: number; y: number; z: number }
export interface VolleyTune { count: number; spread: number; turn: number; cone: number }
/** the code's volley when nothing is saved (one home: shared/move-fx.ts, which the Workbench reads too); count = the spec's own volley */
export { VOLLEY_CODE }
/** a bolt's homing: who it hunts (a Hollow id, null = nobody: it flies straight) and how fast it may turn (rad/s) */
export interface Homing { target: number | null; turn: number }
export type HomingBolt = CastBolt & { home?: Homing }

const RAD = Math.PI / 180
const norm = (v: V3): V3 => { const l = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l } }
const dot = (a: V3, b: V3) => a.x * b.x + a.y * b.y + a.z * b.z
/** where a bolt aims on a Hollow: its cast hit sphere's centre (combat-casts sphereAlong) */
export const bodyOf = (h: Hollow): V3 => ({ x: h.x, y: h.kind === 'floater' ? h.y : h.y + (HEAD_Y + BODY_Y) / 2, z: h.z })
const live = (h: Hollow) => h.hp > 0 && h.crumble === undefined

/** The volley's tune: the spec's count (or the saved one), the saved spread / turn, else the code's. Clamped to sane ranges. */
export function volleyTune(spec: { volley: number; volleyN?: number; volleySpread?: number; volleyTurn?: number }): VolleyTune {
  const n = spec.volleyN ?? spec.volley
  return { count: Math.max(1, Math.min(12, Math.round(n || 1))), spread: Math.max(0, Math.min(160, spec.volleySpread ?? VOLLEY_CODE.spread)),
    turn: Math.max(0, Math.min(720, spec.volleyTurn ?? VOLLEY_CODE.turn)), cone: VOLLEY_CODE.cone }
}

/** N directions fanned across `dir` in yaw, `spread` degrees edge to edge (one = the aim itself), each keeping the aim's pitch. */
export function fanDirs(dir: V3, count: number, spread: number): V3[] {
  const d = norm(dir), h = Math.hypot(d.x, d.z)
  if (count <= 1) return [d]
  const yaw0 = Math.atan2(d.x, d.z), out: V3[] = []
  for (let i = 0; i < count; i++) {
    const yaw = yaw0 + (-spread / 2 + (spread * i) / (count - 1)) * RAD
    out.push({ x: Math.sin(yaw) * h, y: d.y, z: Math.cos(yaw) * h })
  }
  return out
}

/** Each bolt's target (a Hollow id or null), in fan order: the live Hollow nearest its line inside `cone` degrees of it and within
 *  `range` m of `from`; a free one first, a taken one only when no free one is in its cone. */
export function pickTargets(hollows: readonly Hollow[], from: V3, dirs: readonly V3[], range: number, cone: number): (number | null)[] {
  const taken = new Set<number>(), cosCone = Math.cos(cone * RAD)
  return dirs.map(raw => {
    const d = norm(raw)
    let free: { id: number; c: number } | null = null, any: { id: number; c: number } | null = null
    for (const h of hollows) {
      if (!live(h)) continue
      const b = bodyOf(h), v = { x: b.x - from.x, y: b.y - from.y, z: b.z - from.z }, l = Math.hypot(v.x, v.y, v.z)
      if (l < 1e-6 || l > range) continue
      const c = dot(d, v) / l
      if (c < cosCone) continue
      if (!any || c > any.c) any = { id: h.id, c }
      if (!taken.has(h.id) && (!free || c > free.c)) free = { id: h.id, c }
    }
    const pick = free ?? any
    if (pick) taken.add(pick.id)
    return pick ? pick.id : null
  })
}

/** Turn unit vector `dir` toward unit vector `want` by at most `maxRad` (in the plane they share). Returns a unit vector. */
export function turnToward(dir: V3, want: V3, maxRad: number): V3 {
  const a = norm(dir), b = norm(want), c = Math.max(-1, Math.min(1, dot(a, b))), ang = Math.acos(c)
  if (ang <= maxRad) return b
  // the part of b perpendicular to a; when b is straight behind, any perpendicular will do (turn over the top)
  let p = { x: b.x - a.x * c, y: b.y - a.y * c, z: b.z - a.z * c }
  if (Math.hypot(p.x, p.y, p.z) < 1e-9) p = Math.abs(a.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 }
  p = norm({ x: p.x - a.x * dot(p, a), y: p.y - a.y * dot(p, a), z: p.z - a.z * dot(p, a) })
  const s = Math.sin(maxRad), k = Math.cos(maxRad)
  return norm({ x: a.x * k + p.x * s, y: a.y * k + p.y * s, z: a.z * k + p.z * s })
}

/** One step of a homing bolt's steering (call before it moves). A gone target is dropped for good: the bolt flies straight on. */
export function steerBolt(c: Combat, b: HomingBolt, dt: number): void {
  const H = b.home
  if (!H || H.target === null) return
  const h = c.hollows.find(o => o.id === H.target)
  if (!h || !live(h)) { H.target = null; return }
  const p = bodyOf(h)
  b.dir = turnToward(b.dir, { x: p.x - b.x, y: p.y - b.y, z: p.z - b.z }, H.turn * dt)
}

/** Loose a volley (M453): `count` bolts fanned across `dir`, each homing on its own pick. `launch` = combat-casts launchBolt
 *  (passed in, so this file never imports combat-casts at run time). Returns the bolts, in fan order. */
export function launchVolley(c: Combat, eye: V3, dir: V3, tune: VolleyTune, range: number, launch: (dir: V3) => CastBolt): HomingBolt[] {
  const dirs = fanDirs(dir, tune.count, tune.spread), picks = pickTargets(c.hollows, eye, dirs, range, tune.cone)
  return dirs.map((d, i) => { const b = launch(d) as HomingBolt; b.home = { target: picks[i], turn: tune.turn * RAD }; return b })
}
