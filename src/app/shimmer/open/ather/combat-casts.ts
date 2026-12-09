// What a worn cast DOES to the Wilds' fight (Alex 11-16: "the tactical and signature keys" — Q and X). The cast's
// numbers are play3d's (cast.ts › castForMove, one source for every host); this is the open world's hand for them.
//
//   projectile — M442 (Alex 12-05 "the move itself doesnt match the hit"): a REAL travelling bolt, like a gun round. runCast launches
//                it (c.bolts) from the eye along the aim at its SPEED (boltSpeedOf: the Workbench-saved Speed, else cast.ts projSpeed);
//                stepBolts flies it, and it strikes on ARRIVAL: the first live Hollow its path meets (one that stepped out of the path
//                is missed), else the ground / a wall / its REACH (boltReach, cast.ts projSpeed x projLife, never the tuned speed: a
//                slower bolt goes as far, later). On a strike: damage, the cast's statuses, a shove, a stagger, and the chain HOPS
//                then (to the nearest others). A bolt that strikes nothing comes back hit 0 when it stops (Tidal Arms then latches).
//   status     — the cast's statuses on every Hollow round the aim point (castRange out, areaSize across)
//   restore    — the keeper heals
//   infusion   — the gun hits harder for surgeSecs
//   field      — a persistent ground area at the aim point (castRange out; 0 = under the keeper), for areaSecs. Each second
//                (FIELD_TICK_MS, engine/field-effects.ts) it does what the spec carries, and ONLY that:
//                  fieldDps   damage to Hollows inside        fieldHps   heals the keeper standing inside
//                  cage       Hollows inside are held (rooted)  fieldStopsShots  eats Hollow spit crossing it
//                  fieldHp    M59 MANA SKIN: the keeper standing inside wears it; blows drain it before health (combat.ts
//                             hurtKeeper), it pops at 0 and the field goes. Overpressure's wardMend / flaw / backlash: not here.
//                No open-world meaning, so not done: fieldShps (the keeper has no shield), surgeMult (Exhale's surge is the page's).
//   hides      — M406 s3: a status OR field cast whose spec hides (Monsoon Veil, Hush) also lays a hiding cloud (c.hides) at its disc,
//                openAreaRadius across, for min(areaSecs, HIDE_SECS = 5 s, M406 s4): a keeper inside is lost to Hollows outside it (combat.ts hiddenFrom / stepCombat).
//   terrain    — the spec's shape (wall / ring / block / ledge, engine/conjured-terrain.ts shapeCells) rises at the aim point, shapeHeight
//                tiers (1 tier = 1 m here) tall, for areaSecs. Hollows cannot step into its cells and Hollow spit stops on it.
//                Pillar Tomb also lays its statuses on the Hollow nearest the aim and rises around it. NOT done (no hook here):
//                the keeper does not collide with it (the walker's LocoWorld is built by the page; a dynamic box needs a
//                refactor); the second-press topple (Monolith); a ledge's stair is drawn but only blocks (nobody climbs it).
//   veil       — Heat Mirage: a plain decoy stands decoyOffset m out along the aim for decoySecs; Hollows close on it, face it and spit at it
//                instead of the keeper (combat.ts › stepCombat reads c.decoy). Champions still track the keeper (champion.ts is not touched).
//   channel    — Meltbore: HELD. shared/use-casts.ts keeps the key's state and bills sustainDrain mana/s through play3d/sustain.ts (channelTick
//                below); release or an empty pool stops it, the cooldown starts on release. Its effect in canon is boring ONE block until it stops
//                existing; the Wilds hold no borable blocks (raised pieces are conjured matter, which a bore cannot chew: breach.ts), so here the
//                held beam is drawn along the aim and the seconds are paid and counted, and it opens nothing. Said out loud on release.
// surge and impulse move the KEEPER and live on the page (shared/casting.ts says which). gate is keeper-side too (shared/gate-open.ts, stepped by the host walker via use-casts gateStep).
//
// ★ PURE. No React, no three: it reads and writes the Combat, and returns where to draw the flash.

import { castForMove, openAreaRadius, type CastSpec } from '../../play3d/cast'   // M409 s3: every disc's radius = openAreaRadius, the same rule move-fx moveArea draws the keeper shape at
import { beginSustain, sustainStep, type Sustain, type SustainEnd } from '../../play3d/sustain'
import { shapeCells } from '../../engine/conjured-terrain'
import { FIELD_TICK_MS } from '../../engine/field-effects'
import { M245_HOLLOW_SCALE } from '../shared/gunplay'
import { inWallLine, lineAngleAcross } from '../shared/wall-line'   // M428 s2: a line wall's footprint
import { segmentHit } from './obstacles'
import { slabOfField, inSlab, SLAB_SINK } from '../shared/solid-wall'   // M449: Meltbore bores a SOLID wall (Stonewall), nothing else
import type { BlowSrc } from '../shared/mana-skin-rule'
import { launchVolley, steerBolt, volleyTune, type HomingBolt } from './volley'   // M453: Flame Barrage's flock
import { HEAD_Y, BODY_Y, fxOn, dropGrey, groundEntry, hurtKeeper, type Combat, type CombatField, type CombatPiece, type Hollow, type HollowFx, type Terrain } from './combat'

type V3 = { x: number; y: number; z: number }
const HOLLOW_FX: ReadonlySet<string> = new Set<HollowFx>(['rooted', 'disarmed', 'blinded', 'slowed', 'staggered', 'vulnerable', 'burning'])
/** the open world draws every bolt this far at least (some canon bolts are a short throw: Tidal Arms reaches 14 m) */
const MIN_BOLT_M = 8
/** a status cast's ring is never smaller than this across, so a pin-point cast can still be landed on a body */

/** `launched` (M442): a projectile cast that has only LEFT (the bolt's id in c.bolts): nothing struck yet, stepBolts says on arrival.
 *  `eye` / `dir` (M442, a landed bolt): where it was loosed from and along what, so a grapple latches on the aim it was cast on. */
/** `stuck` (M449): a sticking bolt (Meltbore) stuck where it landed: the stick's id in c.sticks (a body or a solid wall). */
export interface CastHit { kind: 'bolt' | 'area' | 'self'; x: number; y: number; z: number; r: number; hit: number; to?: V3[]; launched?: number; eye?: V3; dir?: V3; stuck?: number }

// ── M442 CAST BOLTS TRAVEL ──────────────────────────────────────────────────────────────────────────────────────────────────
/** a projectile cast in flight. `went` = metres flown; it stops at `reach`. `dir` is a unit vector. */
export interface CastBolt { id: number; moveId: string; spec: CastSpec & { stick?: StickTune }; x: number; y: number; z: number; dir: V3; eye: V3; speed: number; reach: number; went: number; born: number }
/** how far a cast bolt flies: cast.ts's own reach (projSpeed x projLife), at least MIN_BOLT_M. The Speed knob never changes it. */
export const boltReach = (spec: Pick<CastSpec, 'projSpeed' | 'projLife'>): number => Math.max(MIN_BOLT_M, spec.projSpeed * spec.projLife)
/** a bolt's speed (m/s): the Workbench-saved Speed (benchCastSpec `boltSpeed`), else cast.ts projSpeed. Never below 1. */
export const boltSpeedOf = (spec: Pick<CastSpec, 'projSpeed'> & { boltSpeed?: number }): number => Math.max(1, spec.boltSpeed && spec.boltSpeed > 0 ? spec.boltSpeed : spec.projSpeed)
/** where along a->b (0..1) the segment passes within the cast hit sphere of a Hollow (firstOnRay's sphere), or null */
function sphereAlong(h: Hollow, ax: number, ay: number, az: number, bx: number, by: number, bz: number): number | null {
  const cy = h.kind === 'floater' ? h.y : h.y + (HEAD_Y + BODY_Y) / 2, rr = h.kind === 'floater' ? 0.6 : 0.75
  const dx = bx - ax, dy = by - ay, dz = bz - az, L2 = dx * dx + dy * dy + dz * dz
  const t = L2 > 1e-9 ? Math.max(0, Math.min(1, ((h.x - ax) * dx + (cy - ay) * dy + (h.z - az) * dz) / L2)) : 0
  const px = ax + dx * t - h.x, py = ay + dy * t - cy, pz = az + dz * t - h.z
  return px * px + py * py + pz * pz <= rr * rr ? t : null
}
/** what a bolt does where it strikes `first`: the old instant hit's body, now on arrival. Returns the struck (first, then the hops). */
function strike(c: Combat, T: Terrain, first: Hollow, dir: V3, spec: CastSpec): Hollow[] {
  const statuses = [...spec.statuses, ...spec.splashStatuses, ...spec.landStatuses]
  const secs = Math.max(spec.areaSecs, spec.splashSecs, spec.landSecs, 1)
  const struck: Hollow[] = [first]
  for (let i = 0; i < spec.chain; i++) {   // the chain hops NOW, from where it landed, to the nearest others
    const from = struck[struck.length - 1]
    let next: Hollow | null = null, nd = spec.chainRange
    for (const h of c.hollows) { if (h.hp <= 0 || struck.includes(h)) continue; const d = Math.hypot(h.x - from.x, h.z - from.z); if (d < nd) { nd = d; next = h } }
    if (!next) break
    struck.push(next)
  }
  for (const h of struck) {
    damage(c, T, h, spec.damage)
    layStatuses(h, statuses, secs)
    if (spec.shove > 0) {   // away along the bolt, or toward the keeper (Tidal Arms' grasp)
      const sgn = spec.shoveDir === 'toward' ? -1 : 1, l = Math.hypot(dir.x, dir.z) || 1
      const nx = h.x + (dir.x / l) * spec.shove * sgn, nz = h.z + (dir.z / l) * spec.shove * sgn
      if (T.walkable(nx, nz)) { h.x = nx; h.z = nz; h.y = T.heightAt(nx, nz) }
    }
    if (h.state === 'windup' || h.state === 'lunge') { h.state = 'stagger'; h.t = 0.4 }
  }
  return struck
}
/** Loose a cast bolt from `eye` along `dir` (M442). Returns it (also in c.bolts). */
export function launchBolt(c: Combat, eye: V3, dir: V3, spec: CastSpec & { boltSpeed?: number; stick?: StickTune }): CastBolt {
  const l = Math.hypot(dir.x, dir.y, dir.z) || 1, d = { x: dir.x / l, y: dir.y / l, z: dir.z / l }
  const b: CastBolt = { id: c.nextId++, moveId: spec.moveId, spec, x: eye.x, y: eye.y, z: eye.z, dir: d, eye: { x: eye.x, y: eye.y, z: eye.z }, speed: boltSpeedOf(spec), reach: boltReach(spec), went: 0, born: c.clock ?? 0 }
  c.bolts = [...(c.bolts ?? []), b]
  return b
}
/** Fly every cast bolt `dt` s (M442). A bolt strikes the first live Hollow its step passes (the ground or a wall in front of it
 *  stops it first), else stops on the ground / a wall / at its reach. Returns what ARRIVED this step, each with its spec and its
 *  CastHit (hit = bodies struck, `to` = the hops, eye/dir = where it was loosed). */
export function stepBolts(c: Combat, T: Terrain, dt: number): { spec: CastSpec; hit: CastHit; bolt: CastBolt; struck: number[] }[] {
  const bs = c.bolts
  if (!bs?.length) return []
  const out: { spec: CastSpec; hit: CastHit; bolt: CastBolt; struck: number[] }[] = []
  for (const b of bs) {
    if ((b as HomingBolt).home) steerBolt(c, b as HomingBolt, dt)   // M453: a volley bolt curves toward its own target first
    const step = Math.min(b.speed * dt, b.reach - b.went)
    const ax = b.x, ay = b.y, az = b.z
    let bx = ax + b.dir.x * step, by = ay + b.dir.y * step, bz = az + b.dir.z * step
    let stop = step >= b.reach - b.went - 1e-9   // at its reach
    const dug = groundEntry(T, ax, ay, az, bx, by, bz)   // the ground (and a tower's slabs) clips the step: a body in front is still struck
    let k = dug ?? 1
    const wall = T.structures ? segmentHit(T.structures, ax, ay, az, bx, by, bz) : null
    if (wall && wall.t < k) k = wall.t
    // M449: a STICKING bolt (Meltbore) also meets the SOLID walls standing in the fight (Stonewall, M435): it sticks there and bores
    const slab = b.spec.stick ? slabAlong(c, ax, ay, az, ax + (bx - ax) * k, ay + (by - ay) * k, az + (bz - az) * k) : null
    if (slab) k = k * slab.t
    if (k < 1) { bx = ax + (bx - ax) * k; by = ay + (by - ay) * k; bz = az + (bz - az) * k; stop = true }
    let first: Hollow | null = null, ft = Infinity
    for (const h of c.hollows) { if (h.hp <= 0 || h.crumble !== undefined) continue; const t = sphereAlong(h, ax, ay, az, bx, by, bz); if (t !== null && t < ft) { ft = t; first = h } }
    // BETA M493 s5: in the Crucible a body (a bot, another keeper) in front of the first Hollow takes the bolt (crucible-pvp.ts)
    const pt = c.pvp && !b.spec.stick ? c.pvp.bolt(ax, ay, az, ax + (bx - ax) * Math.min(1, ft), ay + (by - ay) * Math.min(1, ft), az + (bz - az) * Math.min(1, ft), b.spec.damage, b.moveId) : null
    if (pt !== null) {
      const f = Math.min(1, ft) * pt, x = ax + (bx - ax) * f, y = ay + (by - ay) * f, z = az + (bz - az) * f
      b.went = b.reach + 1
      out.push({ spec: b.spec, bolt: b, struck: [], hit: { kind: 'bolt', x, y, z, r: 0.6, hit: 1, to: [], eye: b.eye, dir: b.dir } })
      continue
    }
    if (first) {
      const x = ax + (bx - ax) * ft, y = ay + (by - ay) * ft, z = az + (bz - az) * ft
      if (b.spec.stick) {   // M449: it rides the body it struck and burns there (stepSticks), no chain, no shove
        const st = stickOn(c, { kind: 'hollow', id: first.id }, { x, y, z }, b.spec.stick, b.moveId)
        b.went = b.reach + 1
        out.push({ spec: b.spec, bolt: b, struck: [first.id], hit: { kind: 'bolt', x, y, z, r: 0.6, hit: 1, to: [], eye: b.eye, dir: b.dir, stuck: st.id } })
        continue
      }
      const struck = strike(c, T, first, b.dir, b.spec)
      b.went = b.reach + 1
      out.push({ spec: b.spec, bolt: b, struck: struck.map(h => h.id), hit: { kind: 'bolt', x, y, z, r: 0.6, hit: struck.length, to: struck.slice(1).map(h => ({ x: h.x, y: h.y + 1, z: h.z })), eye: b.eye, dir: b.dir } })
      continue
    }
    b.x = bx; b.y = by; b.z = bz; b.went += step * k
    if (stop) {
      b.went = b.reach + 1
      // M449: a sticking bolt that met a SOLID wall sticks and bores it; on the ground / a building / at its reach it fizzles (hit 0)
      const st = b.spec.stick && slab ? stickOn(c, { kind: 'wall', field: slab.field }, { x: bx, y: by, z: bz }, b.spec.stick, b.moveId) : null
      out.push({ spec: b.spec, bolt: b, struck: [], hit: { kind: 'bolt', x: bx, y: by, z: bz, r: 0.6, hit: 0, to: [], eye: b.eye, dir: b.dir, ...(st ? { stuck: st.id } : {}) } })
    }
  }
  c.bolts = bs.filter(b => b.went <= b.reach)
  return out
}


// ── M449 MELTBORE = DEFENCE BREAKER (Alex 12-05: "a projectile that sticks to the target and does continuous damage"; "if the enemy
// uses a stone wall the meltbore is the answer") ───────────────────────────────────────────────────────────────────────────────────
// A sticking bolt (spec.stick, set by move-fx benchCastSpec for Meltbore) flies like any M442 bolt, then STICKS where it lands:
//   - on a Hollow: it rides the body and burns `dps` a second for `secs` (castDamage, the cast path: Hollows have no skin, full)
//   - on MY keeper (stickOn 'keeper', for a foe's Meltbore that reached me): the burn goes through combat.ts hurtKeeper with a cast
//     source, so the M452 mana skin rule cuts it 40% while a skin holds (Alex 12-05 15:27: "its burn reaches health through the skin")
//   - on a SOLID wall (a CombatField with `solid`: Stonewall / any M435 solid line): it bores, and after `breakSecs` the wall is GONE
//     (its until = now; combat-layer relays the break so it goes for every keeper in the chord). Firewall / Threshold are not solid
//     (Alex 12-05 14:57): the bolt passes a Firewall and fizzles on the ground beyond it.
//   - on the ground, a building, or at its reach: it fizzles.
// Burn total is exact: dps x secs, paid in BURN_TICK s steps (the last one partial), so a frame-rate never changes what it does.
export interface StickTune { secs: number; dps: number; breakSecs: number }
export type StickOn = { kind: 'hollow'; id: number } | { kind: 'keeper' } | { kind: 'wall'; field: number }
/** a stuck bolt. (x, y, z) = where it glows now; (ox, oy, oz) = its offset from what it rides. `paid` = burn dealt so far. */
export interface CastStick { id: number; moveId: string; on: StickOn; x: number; y: number; z: number; ox: number; oy: number; oz: number; born: number; until: number; dps: number; paid: number }
/** the burn lands in steps this long (s): a body is struck twice a second, not every frame */
export const BURN_TICK = 0.5
/** how a stick ended: its time ran out, it broke its wall (`field` = the wall it broke), or what it rode is gone */
export interface StickEnd { stick: CastStick; why: 'spent' | 'broke' | 'lost'; field?: CombatField }

/** where along a->b (0..1) the segment first enters a standing SOLID wall, and which (sampled every 0.1 m), or null */
function slabAlong(c: Combat, ax: number, ay: number, az: number, bx: number, by: number, bz: number): { t: number; field: number } | null {
  const now = c.clock ?? 0, L = Math.hypot(bx - ax, by - ay, bz - az), n = Math.max(1, Math.ceil(L / 0.1))
  let best: { t: number; field: number } | null = null
  for (const f of c.fields ?? []) {
    if (!f.solid || f.until <= now) continue
    const s = slabOfField(f); if (!s) continue
    for (let i = 0; i <= n; i++) {
      const t = i / n; if (best && t >= best.t) break
      const x = ax + (bx - ax) * t, y = ay + (by - ay) * t, z = az + (bz - az) * t
      if (y >= s.base - SLAB_SINK && y <= s.base + s.h && inSlab(s, x, z, 0.05)) { best = { t, field: f.id }; break }
    }
  }
  return best
}
/** what a stick rides, as a point (feet for a body), or null when it is gone */
function rideAt(c: Combat, on: StickOn): V3 | null {
  if (on.kind === 'hollow') { const h = c.hollows.find(o => o.id === on.id); return h && h.hp > 0 ? { x: h.x, y: h.y, z: h.z } : null }
  if (on.kind === 'keeper') { const k = c.keeper; return k.hp > 0 ? { x: k.at?.x ?? 0, y: 0, z: k.at?.z ?? 0 } : null }
  const f = (c.fields ?? []).find(o => o.id === on.field); return f && f.until > (c.clock ?? 0) ? { x: f.x, y: f.y, z: f.z } : null
}
/** Stick a bolt to `on` at `at` (M449). A body burns for tune.secs; a wall is bored for tune.breakSecs, then breaks. */
export function stickOn(c: Combat, on: StickOn, at: V3, tune: StickTune, moveId: string): CastStick {
  const now = c.clock ?? 0, r = rideAt(c, on) ?? at, wall = on.kind === 'wall'
  const st: CastStick = { id: c.nextId++, moveId, on, x: at.x, y: at.y, z: at.z, ox: at.x - r.x, oy: at.y - r.y, oz: at.z - r.z, born: now,
    until: now + Math.max(0, wall ? tune.breakSecs : tune.secs), dps: wall ? 0 : Math.max(0, tune.dps), paid: 0 }
  c.sticks = [...(c.sticks ?? []), st]
  return st
}
/** the burn source a stuck Meltbore carries into hurtKeeper (a mana ability: shared/mana-skin-rule.ts) */
const burnSrc = (moveId: string): BlowSrc => ({ kind: 'cast', id: moveId })
/** One frame of the stuck bolts (M449), on the combat clock: each follows what it rides and pays its burn; a wall bore breaks its wall
 *  when its time is up. Returns what ended this frame. Call after stepBolts. */
export function stepSticks(c: Combat, T: Terrain): StickEnd[] {
  const ss = c.sticks
  if (!ss?.length) return []
  const now = c.clock ?? 0, out: StickEnd[] = []
  for (const st of ss) {
    const r = rideAt(c, st.on)
    if (!r) { out.push({ stick: st, why: 'lost' }); continue }
    st.x = r.x + st.ox; st.y = r.y + st.oy; st.z = r.z + st.oz
    if (st.on.kind === 'wall') {
      if (now < st.until) continue
      const on = st.on, f = (c.fields ?? []).find(o => o.id === on.field)!
      f.until = now   // the wall is gone (stepFields drops it; the Structures registry follows next frame)
      out.push({ stick: st, why: 'broke', field: f }); continue
    }
    const t = Math.min(now, st.until), owed = st.dps * (t - st.born) - st.paid, last = now >= st.until
    if (owed > 1e-9 && (owed >= st.dps * BURN_TICK - 1e-9 || last)) {
      st.paid += owed
      if (st.on.kind === 'keeper') hurtKeeper(c, owed, burnSrc(st.moveId))
      else { const on = st.on, h = c.hollows.find(o => o.id === on.id); if (h) castDamage(c, T, h, owed) }
    }
    if (last) out.push({ stick: st, why: 'spent' })
  }
  if (out.length) { const gone = new Set(out.map(e => e.stick)); c.sticks = ss.filter(s => !gone.has(s)) }
  return out
}


export function layStatuses(h: Hollow, kinds: readonly string[], secs: number): boolean {
  let any = false
  for (const k of kinds) if (HOLLOW_FX.has(k)) { h.fx = h.fx ?? {}; h.fx[k as HollowFx] = Math.max(h.fx[k as HollowFx] ?? 0, secs); any = true }
  if (any) h.hitFlash = 0.18
  return any
}

function damage(c: Combat, T: Terrain, h: Hollow, n: number) { castDamage(c, T, h, n) }
/** a cast's damage on a Hollow (M449: exported for the stuck burn): scaled with the Hollows' hp, the net path under bubbles */
export function castDamage(c: Combat, T: Terrain, h: Hollow, n: number) {
  if (n <= 0) return
  // BETA M348 s4 gate 21 (?bubbles=1 only): a Hollow another zone owner runs takes the cast's damage on ITS runner's sim (sent like a round,
  // combat-layer hitsByRunner); here it is feedback only. Its statuses stay a local look; the runner's applyNetHit
  // lays 'vulnerable' and refuses past NET_HIT_MAX (500, so the min). Flag off (no bubbles) = the old path exactly.
  if (c.bubbles && (h as { by?: string }).by !== undefined) { (c.netHits ??= []).push({ id: h.id, dmg: Math.min(500, n * M245_HOLLOW_SCALE), head: false }); h.hitFlash = 0.15; c.events.push({ kind: 'hit', id: h.id, head: false, killed: false }); return }
  // M245: a cast's damage (play3d's spec numbers, bolt and field alike) is scaled with the Hollows' 10/3x hp, so it keeps its hits-to-kill
  h.hp -= n * M245_HOLLOW_SCALE * (fxOn(h, 'vulnerable') ? 1.3 : 1); h.hitFlash = 0.15
  const killed = h.hp <= 0
  c.events.push({ kind: 'hit', id: h.id, head: false, killed })
  if (killed) dropGrey(c, T, h, h.kind === 'floater' ? 2 : 1)   // BETA M361: none under ?hollowtest
}

/** The first Hollow the ray meets before the ground, within `range`. */
export function firstOnRay(c: Combat, T: Terrain, eye: V3, dir: V3, range: number): { h: Hollow; t: number } | null {
  let best: { h: Hollow; t: number } | null = null
  for (const h of c.hollows) {
    if (h.hp <= 0) continue
    const cy = h.kind === 'floater' ? h.y : h.y + (HEAD_Y + BODY_Y) / 2, rr = h.kind === 'floater' ? 0.6 : 0.75
    const ox = h.x - eye.x, oy = cy - eye.y, oz = h.z - eye.z, t = ox * dir.x + oy * dir.y + oz * dir.z
    if (t < 0 || t > range) continue
    const px = eye.x + dir.x * t - h.x, py = eye.y + dir.y * t - cy, pz = eye.z + dir.z * t - h.z
    if (px * px + py * py + pz * pz > rr * rr) continue
    if (!best || t < best.t) best = { h, t }
  }
  if (best) {   // the ground in between hides it
    const H = T.rayGround ?? T.heightAt   // M360 s3: inside a tower the ray's ground is the land, its floors and walls are raySolid's
    for (let s = 0.5; s < best.t; s += 0.5) if (eye.y + dir.y * s < H(eye.x + dir.x * s, eye.z + dir.z * s)) return null
    if (T.raySolid && T.raySolid(eye.x, eye.y, eye.z, eye.x + dir.x * best.t, eye.y + dir.y * best.t, eye.z + dir.z * best.t) !== null) return null
  }
  return best
}

/** Where the aim meets the ground, no further than `range` (or the point at `range` above it). */
export function aimPoint(T: Terrain, eye: V3, dir: V3, range: number): V3 {
  // M360 s3: inside a tower the aim meets the floor / wall you're by (raySolid), not the roof plane over the footprint
  const solid = T.raySolid ? T.raySolid(eye.x, eye.y, eye.z, eye.x + dir.x * range, eye.y + dir.y * range, eye.z + dir.z * range) : null
  const H = T.rayGround ?? T.heightAt
  for (let s = 0.5; s <= range; s += 0.5) {
    if (solid !== null && solid * range <= s) { const q = solid * range; return { x: eye.x + dir.x * q, y: eye.y + dir.y * q, z: eye.z + dir.z * q } }
    const x = eye.x + dir.x * s, z = eye.z + dir.z * s, y = eye.y + dir.y * s, g = H(x, z)
    if (y <= g) return { x, y: g, z }
  }
  if (solid !== null) { const q = solid * range; return { x: eye.x + dir.x * q, y: eye.y + dir.y * q, z: eye.z + dir.z * q } }
  const x = eye.x + dir.x * range, z = eye.z + dir.z * range
  return { x, y: T.heightAt(x, z), z }
}

/** `side` (M407 s3): whose cast this is, carried on a placed cloud so it never touches the caster's own side ('me' = the local keeper). */
/** M428: the ground disc under a lasting wall */
export const WALL_COLOUR = '#ff9a50'
/** `lasting` (M428, set by move-fx benchCastSpec): a status cast saved as a LOCATION move in the Workbench stands as a wall for its areaSecs. */
/** `wallLine` (M428 s2, benchCastSpec): that wall is a LINE { len, w } laid across the aim at the aim point, not a disc. */
/** `wallSolid` (M435, benchCastSpec): the move was saved a SOLID line: it stands as cover { len, w, h } across the aim for its areaSecs,
 *  in place of the cast's own effect (Stonewall: instant cover). No statuses, no hp: it blocks, then it is gone. */
export function runCast(c: Combat, T: Terrain, eye: V3, dir: V3, spec: CastSpec & { boltSpeed?: number; lasting?: boolean; wallLine?: { len: number; w: number }; wallSolid?: { len: number; w: number; h: number } }, side?: string): CastHit | null {
  const statuses = [...spec.statuses, ...spec.splashStatuses, ...spec.landStatuses]
  const secs = Math.max(spec.areaSecs, spec.splashSecs, spec.landSecs, 1)
  if (spec.wallSolid) {
    const p = aimPoint(T, eye, dir, Math.max(spec.castRange, 2)), now = c.clock ?? 0, S = spec.wallSolid
    const f: CombatField = { id: c.nextId++, moveId: spec.moveId, x: p.x, y: p.y, z: p.z, r: S.len / 2, until: now + spec.areaSecs, nextTick: now,
      line: { ang: lineAngleAcross(dir.x, dir.z), len: S.len, w: S.w }, solid: S.h, dps: 0, hps: 0, cage: false, stopsShots: true, colour: WALL_COLOUR,
      fx: [], side: side ?? 'me', drainsRegen: false, wall: true }
    c.fields = [...(c.fields ?? []), f]
    return { kind: 'area', ...p, r: f.r, hit: 0 }
  }
  switch (spec.archetype) {
    case 'restore': {
      const k = c.keeper; k.hp = Math.min(k.maxHp, k.hp + spec.heal)
      return { kind: 'self', x: eye.x, y: eye.y - 1.5, z: eye.z, r: 1.5, hit: 0 }
    }
    case 'infusion': {
      c.keeper.ampUntil = (c.clock ?? 0) + Math.max(4, spec.surgeSecs)
      return { kind: 'self', x: eye.x, y: eye.y - 1.5, z: eye.z, r: 1, hit: 0 }
    }
    case 'projectile': {   // M442: it LEAVES now and strikes on arrival (stepBolts)
      // M453: a VOLLEY (Flame Barrage, spec.volley 6) looses a fan of homing bolts (volley.ts), each hunting its own Hollow within chainRange
      const vt = volleyTune(spec as CastSpec & { volleyN?: number; volleySpread?: number; volleyTurn?: number })
      if (vt.count > 1) {
        const fl = launchVolley(c, eye, dir, vt, spec.chainRange > 0 ? spec.chainRange : boltReach(spec), d => launchBolt(c, eye, d, spec))
        return { kind: 'bolt', x: eye.x, y: eye.y, z: eye.z, r: 0.6, hit: 0, launched: fl[0].id }
      }
      const b = launchBolt(c, eye, dir, spec)
      return { kind: 'bolt', x: eye.x, y: eye.y, z: eye.z, r: 0.6, hit: 0, launched: b.id }
    }
    case 'status': {
      const p = aimPoint(T, eye, dir, Math.max(spec.castRange, 2))
      const r = openAreaRadius(spec)
      let hit = 0
      if (spec.hides) layHide(c, spec, p, r)   // M406 s3
      if (spec.holds || spec.lasting) {   // M407 s3 GREY ARENA: the cloud stays placed and HOLDS its statuses on whoever is inside (stepFields), never after
        // M428 LASTING WALL: a bench-saved LOCATION status cast (Firewall) stands the same way for its Duration (areaSecs): whoever enters
        // or stays inside wears its statuses, and keeps them its own splashSecs after leaving (Firewall: "Slowed and Revealed for 3s"). It
        // keeps eating shots (fieldStopsShots) and draws as the move's own bench look (move-fx-view.ts), not the grey dome.
        const now = c.clock ?? 0, wall = !spec.holds
        // M428 s2: a LINE wall lies across the aim (perpendicular to the caster's facing), its bounding radius half its length
        const line = wall && spec.wallLine ? { ang: lineAngleAcross(dir.x, dir.z), len: spec.wallLine.len, w: spec.wallLine.w } : undefined
        const f: CombatField = { id: c.nextId++, moveId: spec.moveId, x: p.x, y: p.y, z: p.z, r: line ? line.len / 2 : r, until: now + spec.areaSecs, nextTick: now, ...(line ? { line } : {}),
          dps: 0, hps: 0, cage: false, stopsShots: wall && spec.fieldStopsShots, colour: wall ? WALL_COLOUR : '#a9a9b2', fx: statuses.filter(k => HOLLOW_FX.has(k)) as HollowFx[],
          dome: !wall, side: side ?? 'me', drainsRegen: spec.drainsRegen, ...(wall ? { wall: true, fxSecs: Math.max(HOLD_S, spec.splashSecs) } : {}) }
        c.fields = [...(c.fields ?? []), f]
        holdFx(c, f)
        return { kind: 'area', ...p, r: f.r, hit: c.hollows.filter(h => h.hp > 0 && inField(f, h)).length }
      }
      // M406 s3: the land statuses (Monsoon Veil's stagger, Stormbank's jam) last the spec's landSecs, not the cloud's areaSecs (a 12 s
      // stagger held every Hollow in the storm frozen and harmless); the cloud's own statuses keep the longest secs as before
      const lingering = [...spec.statuses, ...spec.splashStatuses], landing = spec.landSecs > 0 ? spec.landStatuses : []
      const longSecs = landing.length ? Math.max(spec.areaSecs, spec.splashSecs, 1) : secs
      for (const h of c.hollows) if (h.hp > 0 && Math.hypot(h.x - p.x, h.z - p.z) <= r + 0.5) {
        const a = layStatuses(h, landing.length ? lingering : statuses, longSecs), b = landing.length ? layStatuses(h, landing, spec.landSecs) : false
        if (a || b) hit++
      }
      return { kind: 'area', ...p, r, hit }
    }
    case 'field': {
      // M451: Threshold is a BUBBLE on a keeper (shared/bubble.ts, bubble-view.tsx takes the cast in use-casts); it never sets a field down
      if (spec.bubble) return { kind: 'self', x: eye.x, y: eye.y - 1.5, z: eye.z, r: 1, hit: 0 }
      const p = spec.castRange > 0 ? aimPoint(T, eye, dir, spec.castRange) : { x: eye.x, y: T.heightAt(eye.x, eye.z), z: eye.z }
      const r = openAreaRadius(spec), now = c.clock ?? 0
      const f: CombatField = { id: c.nextId++, moveId: spec.moveId, x: p.x, y: p.y, z: p.z, r, until: now + spec.areaSecs, nextTick: now,
        dps: spec.fieldDps, hps: spec.fieldHps, cage: spec.cage, stopsShots: spec.fieldStopsShots, colour: spec.cage ? '#d8e0ff' : spec.fieldHps > 0 ? '#9be59b' : '#ffd9a0',
        ...(spec.fieldHp > 0 ? { shell: spec.fieldHp, shellMax: spec.fieldHp } : {}) }   // M59: the Mana Skin a keeper inside wears
      c.fields = [...(c.fields ?? []), f]
      if (spec.hides) layHide(c, spec, p, r)   // M406 s3
      return { kind: 'area', ...p, r, hit: c.hollows.filter(h => h.hp > 0 && Math.hypot(h.x - p.x, h.z - p.z) <= r + 0.5).length }
    }
    case 'terrain': {
      const p = aimPoint(T, eye, dir, Math.max(spec.castRange, 2))
      let foe: Hollow | null = null
      if (spec.entomb) { let nd = 3; for (const h of c.hollows) { const d = Math.hypot(h.x - p.x, h.z - p.z); if (h.hp > 0 && d < nd) { nd = d; foe = h } } }
      const at = foe ?? p, now = c.clock ?? 0
      const raw = shapeCells(spec.shape, at.x, at.z, dir.x, dir.z, spec.areaSize, spec.shapeHeight) as { x: number; z: number; rise?: number }[]
      const piece: CombatPiece = { id: c.nextId++, moveId: spec.moveId, until: now + spec.areaSecs,
        cells: raw.map(q => ({ x: q.x, z: q.z, base: T.heightAt(q.x, q.z), rise: q.rise ?? spec.shapeHeight })) }
      c.pieces = [...(c.pieces ?? []), piece].slice(-MAX_PIECES)   // oldest drops at the cap so a paid cast always appears
      let hit = 0
      if (foe) { if (layStatuses(foe, statuses, Math.max(spec.areaSecs, 1))) hit = 1 }
      else if (statuses.length) for (const h of c.hollows) if (h.hp > 0 && shapeInside(spec.shape, at, spec.areaSize, h) && layStatuses(h, statuses, Math.max(spec.areaSecs, 1))) hit++   // Cordon: foes sealed inside
      return { kind: 'area', ...p, r: openAreaRadius(spec), hit }
    }
    case 'veil': {
      const l = Math.hypot(dir.x, dir.z) || 1, now = c.clock ?? 0
      const x = eye.x + (dir.x / l) * spec.decoyOffset, z = eye.z + (dir.z / l) * spec.decoyOffset
      c.decoy = { x, z, y: T.heightAt(x, z), until: now + spec.decoySecs, moveId: spec.moveId }
      return { kind: 'area', x, y: c.decoy.y, z, r: 0.8, hit: 0 }
    }
    default:
      return null
  }
}

/** A channel in flight: play3d/sustain.ts's Sustain plus the spec it bills by. */
export interface ChannelRun { spec: CastSpec; sustain: Sustain }
export const beginChannel = (spec: CastSpec, slot = 0): ChannelRun => ({ spec, sustain: beginSustain(slot, spec.moveId) })
/** One frame of a held channel: pays sustainDrain per second from `mana` while `holding`, credits only what was paid, stops on release or an empty pool. */
export function channelTick(run: ChannelRun, dt: number, mana: number, holding: boolean): { run: ChannelRun; mana: number; ended: SustainEnd | null } {
  if (!holding) return { run, mana, ended: 'released' }
  const st = sustainStep(run.sustain, dt, mana, run.spec.sustainDrain)
  return { run: { ...run, sustain: st.sustain }, mana: mana - st.manaSpent, ended: st.ended }
}
/** Where a held channel points: the ground the aim meets, or the point `range` out. */
export const channelAim = (T: Terrain, eye: V3, dir: V3, range = 12) => aimPoint(T, eye, dir, range)

export const MAX_PIECES = 6

/** M406 s4 (Alex 12-08: 5 s): how long a hiding cloud keeps a keeper lost to Hollows outside it, seconds on the combat clock. Was the
 *  spec's areaSecs (Monsoon Veil 12 s: too long). The cloud's own statuses (MV's vulnerable) still last areaSecs; only the hide ends. */
export const HIDE_SECS = 5
/** M406 s3: lay a hiding cloud (combat.ts HideZone) at the cast's disc for min(areaSecs, HIDE_SECS). Spirits never cast here: keepers only. */
function layHide(c: Combat, spec: CastSpec, p: { x: number; z: number }, r: number) {
  c.hides = [...(c.hides ?? []), { x: p.x, z: p.z, r, until: (c.clock ?? 0) + Math.max(1, Math.min(spec.areaSecs, HIDE_SECS)), moveId: spec.moveId }]
}

// ── M407 s3 GREY ARENA (RULED athernyx b4c76b7) ─────────────────────────────────────────────────────────────────────────
/** a held status lasts this long past the last frame it was laid: one frame's worth plus slack, so leaving the dome is leaving it */
export const HOLD_S = 0.15
/** M428 s2: is (x, z) inside a field's footprint (its disc, or its LINE: wall-line.ts), widened by `pad` m on every side */
export const inFieldAt = (f: CombatField, x: number, z: number, pad = 0): boolean =>
  f.line ? inWallLine(f.x, f.z, f.line, x, z, pad) : Math.hypot(x - f.x, z - f.z) <= f.r + pad
const inField = (f: CombatField, h: { x: number; z: number }) => inFieldAt(f, h.x, h.z, 0.5)
/** Lay a holding cloud's statuses on every Hollow inside it, for HOLD_S (never shortening a longer status from another cast).
 *  No hit flash: a body standing in the grey is not struck each frame. */
function holdFx(c: Combat, f: CombatField) {
  for (const h of c.hollows) {
    if (h.hp <= 0 || !inField(f, h)) continue
    h.fx = h.fx ?? {}
    for (const k of f.fx ?? []) h.fx[k] = Math.max(h.fx[k] ?? 0, f.fxSecs ?? HOLD_S)
  }
}
/** The mana-refill multiplier for a keeper of `side` standing at `at`: 0 inside a live drainsRegen cloud cast by ANOTHER side (PvP),
 *  1 otherwise. The caster's own side (caster + party, one side id) is never drained. Pure; a host multiplies its manaTick flow by it. */
export function regenMultAt(fields: readonly CombatField[] | undefined, at: { x: number; z: number }, side: string, now: number): number {
  for (const f of fields ?? []) if (f.drainsRegen && f.until > now && (f.side ?? 'me') !== side && inFieldAt(f, at.x, at.z)) return 0
  return 1
}
/** Only a ring or block has an inside (a ring's radius / a block's side). */
const shapeInside = (shape: string, at: { x: number; z: number }, size: number, h: { x: number; z: number }) =>
  (shape === 'ring' || shape === 'block') && Math.hypot(h.x - at.x, h.z - at.z) <= (shape === 'ring' ? size : size / 2 + 0.5)
/** Expire raised terrain. (Blocking itself lives in combat.ts stepCombat via solidTop.) Call before stepCombat. */
export function stepPieces(c: Combat) {
  if (!c.pieces?.length) return
  const now = c.clock ?? 0
  if (c.pieces.some(p => p.until <= now)) c.pieces = c.pieces.filter(p => p.until > now)
}

/** Advance the placed fields by one frame: eat spit every frame, do the tick's work once per FIELD_TICK_MS, expire. Call before stepCombat. */
export function stepFields(c: Combat, T: Terrain, feet: { x: number; z: number }) {
  const fs = c.fields
  if (!fs?.length) return
  const now = c.clock ?? 0
  for (const f of fs) {
    if (f.stopsShots) c.spits = c.spits.filter(s => !inFieldAt(f, s.x, s.z) || (f.solid !== undefined && s.y > f.y + f.solid))   // M428 s2: a line wall eats what crosses ITS footprint (M435: a solid one, below its top)
    if (f.fx?.length && f.until > now) holdFx(c, f)   // M407 s3: held every frame, so walking out ends it at once
    if (now < f.nextTick) continue
    f.nextTick += FIELD_TICK_MS / 1000
    if (f.nextTick < now) f.nextTick = now + FIELD_TICK_MS / 1000   // a stalled tab does not burst-apply
    if (f.hps > 0 && inFieldAt(f, feet.x, feet.z)) c.keeper.hp = Math.min(c.keeper.maxHp, c.keeper.hp + f.hps)
    for (const h of c.hollows) {
      if (h.hp <= 0 || !inFieldAt(f, h.x, h.z, 0.5)) continue
      if (f.cage) layStatuses(h, ['rooted'], FIELD_TICK_MS / 1000 + 0.3)
      if (f.dps > 0) damage(c, T, h, f.dps)
    }
  }
  c.fields = fs.filter(f => f.until > now)
}

/** The move a cast slot holds, as play3d's spec (NO_CAST when empty or unknown). */
export const specOf = (moveId: string | null) => castForMove(moveId)
