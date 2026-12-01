// BETA M363 (Alex 12-01: "if we take a compass as our player we want them to spawn in an upside down V formation but sporadic not
// linear so it doesnt show, mobs always appear in the players path as they move; consider how fast they travel through the map;
// radius like 40 m but not 100%"). A SPAWN-FEEL test flag, ?spawnfeel=1, whose knobs are URL params Alex changes while he plays:
//   inner  no-spawn radius round the keeper, m            [20]
//   outer  spawn radius, m (measured from the led centre) [40]
//   rate   new Hollows a minute while she moves           [30]  (standing still: STILL_SHARE of it)
//   wedge  full angle of the forward V, degrees           [90]
//   lead   seconds of travel the band is pushed ahead     [2]   (centre = feet + velocity x lead: a sprint still meets them)
//   jitter 0..1, how far a spawn may bleed past the V's edges and the band  [0.25]
//   cap    the most alive at once                         [200] (M361's ceiling, Alex 18:1x)
//   drop   a Hollow this far away AND behind her is let go, m  [100]
//   god=1  the keeper does not go down (off = normal hp)
// Shape: the V points along her TRAVEL (velocity; standing still: where she faces, spawning at STILL_SHARE of the rate). Spawn
// times are a Poisson process (exponential gaps round the rate, never a metronome); angle and distance are uniform inside the V
// and the band, so they never form a line or a ring. The count climbs toward `cap` while she stays about (only far-behind ones go).
// Today's bodies and AI; no champion wakes and nothing pays (the layer reuses M361's noPay + unpaid). ★ PURE: combat-layer.tsx wires it.
import { spawnHollow, groupPack, FLOATER, type Combat, type Terrain, type HollowKind } from './combat'

export interface SpawnFeel { inner: number; outer: number; rate: number; wedge: number; lead: number; jitter: number; cap: number; drop: number; god: boolean }
export const SPAWNFEEL_DEFAULTS: SpawnFeel = { inner: 20, outer: 40, rate: 30, wedge: 90, lead: 2, jitter: 0.25, cap: 200, drop: 100, god: false }
/** the cap's ceiling (M361 HOLLOWTEST_MAX: a typo of 5000 must not hang a page) */
export const SPAWNFEEL_MAX_CAP = 500
/** standing still (slower than STILL_SPEED m/s): the V faces where she looks and the rate drops to this share */
export const STILL_SPEED = 0.5, STILL_SHARE = 0.25
/** the shortest gap between two spawns (s): a huge rate still spawns sporadically, not all on one frame */
export const MIN_GAP = 0.05

const num = (q: URLSearchParams, k: string, lo: number, hi: number, d: number) => {
  const v = q.get(k); if (v === null || v.trim() === '') return d
  const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d
}
/** ?spawnfeel=1 (+ knobs) -> the params, anything else -> null = off */
export function spawnFeelOf(search: string): SpawnFeel | null {
  const q = new URLSearchParams(search), on = q.get('spawnfeel')
  if (on === null || on === '0' || on === 'false') return null
  const D = SPAWNFEEL_DEFAULTS
  const inner = num(q, 'inner', 0, 300, D.inner)
  const outer = Math.max(inner + 1, num(q, 'outer', 1, 400, D.outer))
  return { inner, outer, rate: num(q, 'rate', 0, 6000, D.rate), wedge: num(q, 'wedge', 1, 360, D.wedge), lead: num(q, 'lead', 0, 10, D.lead),
    jitter: num(q, 'jitter', 0, 1, D.jitter), cap: Math.round(num(q, 'cap', 1, SPAWNFEEL_MAX_CAP, D.cap)), drop: Math.max(outer + 10, num(q, 'drop', 10, 2000, D.drop)),
    god: q.get('god') === '1' }
}

/** what the layer keeps between frames (and checks read: __ather.spawnFeel) */
export interface SpawnLog { d: number; ang: number; inWedge: boolean; speed: number; still: boolean }
export interface SpawnFeelState { p: SpawnFeel; vx: number; vz: number; lx?: number; lz?: number; next: number; spawned: number; dropped: number; log: SpawnLog[] }
export const newSpawnFeel = (p: SpawnFeel, rand: () => number = Math.random): SpawnFeelState =>
  ({ p, vx: 0, vz: 0, next: gap(p.rate, rand), spawned: 0, dropped: 0, log: [] })

/** an exponential gap (s) round `perMin`: a Poisson process, so the times are sporadic. 0 rate = never. */
export function gap(perMin: number, rand: () => number): number {
  if (perMin <= 0) return Infinity
  return Math.max(MIN_GAP, -Math.log(1 - rand() * 0.999999) * 60 / perMin)
}

/** the keeper's travel velocity from her feet, frame to frame (smoothed ~0.25 s; a jump past 30 m = a teleport, reset) */
export function noteFeet(S: SpawnFeelState, x: number, z: number, dt: number) {
  if (S.lx === undefined || S.lz === undefined || dt <= 0) { S.lx = x; S.lz = z; return }
  const dx = x - S.lx, dz = z - S.lz; S.lx = x; S.lz = z
  if (Math.hypot(dx, dz) > 30) { S.vx = 0; S.vz = 0; return }
  const k = 1 - Math.exp(-dt / 0.25)
  S.vx += (dx / dt - S.vx) * k; S.vz += (dz / dt - S.vz) * k
}

/** the V's heading (radians, atan2(x, z)) and whether she counts as standing still: travel, else facing (`faceYaw`, same convention) */
export function headingOf(S: SpawnFeelState, faceYaw: number): { a: number; still: boolean; speed: number } {
  const speed = Math.hypot(S.vx, S.vz)
  return speed < STILL_SPEED ? { a: faceYaw, still: true, speed } : { a: Math.atan2(S.vx, S.vz), still: false, speed }
}

const wrap = (a: number) => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI }
/** the angle (deg) of (x, z) seen from the keeper, off heading `a` (atan2(x, z) convention) */
export const offHeading = (kx: number, kz: number, x: number, z: number, a: number) => wrap(Math.atan2(x - kx, z - kz) - a) * 180 / Math.PI

/** one spawn point: uniform inside the V (angle) and the band (distance) round the LED centre, then the jitter bleed. Never inside
 *  `inner` of her feet and never on unwalkable ground (tries a few, else null). */
export function pickSpot(p: SpawnFeel, T: Terrain, kx: number, kz: number, a: number, vx: number, vz: number, rand: () => number): { x: number; z: number } | null {
  const cx = kx + vx * p.lead, cz = kz + vz * p.lead, half = p.wedge * Math.PI / 360
  for (let t = 0; t < 10; t++) {
    const ja = (rand() * 2 - 1) * p.jitter * half * 0.5, jr = (rand() * 2 - 1) * p.jitter * (p.outer - p.inner) * 0.5
    const an = a + (rand() * 2 - 1) * half + ja, r = p.inner + rand() * (p.outer - p.inner) + jr
    const x = cx + Math.sin(an) * r, z = cz + Math.cos(an) * r
    if (Math.hypot(x - kx, z - kz) < p.inner) continue
    if (!T.walkable(x, z) || !Number.isFinite(T.heightAt(x, z))) continue
    return { x, z }
  }
  return null
}

/** One frame: count down the Poisson clock, spawn what came due (up to `cap` alive), let far-behind ones go. Returns how many rose. */
export function stepSpawnFeel(S: SpawnFeelState, c: Combat, T: Terrain, kx: number, kz: number, faceYaw: number, dt: number, rand: () => number = Math.random): number {
  const p = S.p, h = headingOf(S, faceYaw)
  // far behind her: let go (the count climbs while she stays about, not while she runs off and leaves a trail)
  const before = c.hollows.length
  c.hollows = c.hollows.filter(o => Math.hypot(o.x - kx, o.z - kz) <= p.drop || Math.abs(offHeading(kx, kz, o.x, o.z, h.a)) <= 90)
  S.dropped += before - c.hollows.length
  S.next -= dt
  let made = 0
  while (S.next <= 0) {
    S.next += gap(h.still ? p.rate * STILL_SHARE : p.rate, rand)
    if (c.hollows.length >= p.cap) continue
    const at = pickSpot(p, T, kx, kz, h.a, h.still ? 0 : S.vx, h.still ? 0 : S.vz, rand)
    if (!at) continue
    const kind: HollowKind = rand() < FLOATER.share ? 'floater' : 'shambler'
    groupPack(c, [spawnHollow(c, T, at.x, at.z, kind).id])
    const ang = offHeading(kx, kz, at.x, at.z, h.a)
    S.log.push({ d: +Math.hypot(at.x - kx, at.z - kz).toFixed(1), ang: +ang.toFixed(1), inWedge: Math.abs(ang) <= p.wedge / 2, speed: +h.speed.toFixed(2), still: h.still })
    if (S.log.length > 400) S.log.shift()
    made++; S.spawned++
  }
  return made
}

/** the dev readout under the flag (not player copy): the knobs, the live count, the last spawn */
export function readout(S: SpawnFeelState, alive: number): string {
  const p = S.p, l = S.log[S.log.length - 1]
  return `spawnfeel  inner ${p.inner}  outer ${p.outer}  rate ${p.rate}/min  wedge ${p.wedge}°  lead ${p.lead}s  jitter ${p.jitter}  cap ${p.cap}  drop ${p.drop}${p.god ? '  god' : ''}\n` +
    `alive ${alive}/${p.cap}  spawned ${S.spawned}  let go ${S.dropped}  speed ${Math.hypot(S.vx, S.vz).toFixed(1)} m/s` +
    (l ? `\nlast spawn ${l.d} m at ${l.ang}°${l.inWedge ? '' : ' (outside V)'}${l.still ? ' (still)' : ''}` : '')
}
