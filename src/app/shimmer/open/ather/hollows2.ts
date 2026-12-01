// ── BETA M358 s1: THE HOLLOWS PASS (?hollows2=1, default OFF) ───────────────────────────────────────────────────────────────
// Alex 12-01 after the Discord tester wave ('the fights are too easy'): a newborn with the default Repeater cleared a pack of
// 3 walkers + a flit for 0.2 hp in the offline sim (docs/combat/m358-hollows-pass.md). Why: a walker closes at 2.1 m/s and a
// keeper backing off goes 3.7, the whole pack arrives in single file down one line, and a flit spits at where the keeper IS
// (one strafe and the burst misses). Hp and damage stay as M245 set them (power = choice, guns = damage): this pass changes how
// they COME at you. Behaviour, from the canon brief (design-briefs/hollows.md: it RISES toward you, it does not stalk; it comes
// up out of a spot; phototropism, you are the brightest thing in a drained place):
//  1. THE SURGE: inside `surgeR` a walker's chase speeds by `surge` (it grows toward the light faster the nearer it is).
//  2. THE FLANK: a roused pack does not queue on one line; each member closes on its own bearing round the keeper, the pack
//     fanned over +-`fanDeg` from its own side, so backing away from one walks you toward another.
//  3. THE RISE: a walker on the keeper but left far behind (> `riseFar`) sinks into the ground (`sinkT`, the tell) and rises again
//     on its flank bearing `riseR` m out (`riseT`, readable, shootable, harmless while it comes up). Once per Hollow.
//  4. THE REACH: the lunge reaches further and recovers sooner, but its windup is LONGER (the tell reads better): a sidestep
//     beats it, walking straight back does not. At most `maxWinding` wind up at once, so a hit is always readable.
//  5. THE LEAD: a flit aims its spit at where the keeper is GOING (`lead` of its motion over the flight); a change of
//     direction still beats it.
//  6. THE PACK: 4-6 to a pack, up to two flits.
// Everything here is read only when `c.hollows2` is set (combat-layer sets it from ?hollows2=1); flag off = the build as it was.
import type { Combat, Hollow } from './combat'

export const H2 = {
  surgeR: 14, surge: 1.55,
  fanDeg: 105, ringR: 3.4,
  riseFar: 15, riseR: [6.5, 9] as [number, number], sinkT: 0.7, riseT: 0.9, sinkDepth: 1.9,
  lungeReach: 1.25, lungeSpeed: 1.3, windup: 1.3, recover: 0.75, maxWinding: 2,
  lead: 0.85,
  pack: { min: 4, max: 6, floaters: 2 },
  // BETA M358 s2: the same pressure, scaled to the body count. A STRAY (a walker with no pack mate left) sinks from nearer and comes up
  // CLOSE, on the side the keeper is walking to (a back-off walks into it), and may do it twice; a lone flit holds after one zip.
  // A BROOD (crawlers chasing within `groupR` of each other) fans round the keeper like a pack, and its members spring further
  // (a crawler's reach was scaled to its half-size body: 0.5 m, so nothing ever landed).
  stray: { aloneR: 20, riseFar: 9, riseR: [1.8, 2.6] as [number, number], ahead: 0.8, rises: 2, zips: 1, surge: 2.6, flinch: 0.15, creep: 1.6, riseT: 0.6, spring: 0.25, springR: 6, lunge: 1.5 },
  brood: { groupR: 18, reach: 2.2, surgeR: 30, surge: 1.7, flinch: 0.1, heavy: 1 },
} as const

/** `?hollows2=1` turns the pass on (no param / anything else = off) */
export const hollows2On = (search: string) => new URLSearchParams(search).get('hollows2') === '1'

/** the walker dials under the pass (crawler dials scale the same way, so a pooled body keeps its size ratio). s2: a crawler
 *  (`crawler` set) springs `brood.reach` further and its blow reaches as far (its size ratio between masses is kept) */
export function h2Walker<W extends { lungeRange: number; lungeSpeed: number; lungeTime: number; windup: number; recover: number; hitReach: number; chaseSpeed: number }>(W: W, crawler = 0, stray = false): W {
  // s2: `crawler` = a crawler's mass (0 = not one): it springs `brood.reach` further, and a pooled body keeps `brood.heavy` of the
  // pace its mass took off it (M120: speed fell as mass^-0.3, so a pooled body never caught anyone); a stray's lunge lasts longer
  const b = crawler ? H2.brood.reach : 1, l = stray ? H2.stray.lunge : 1, pace = crawler > 1 ? Math.pow(crawler, 0.3 * H2.brood.heavy) : 1
  return { ...W, chaseSpeed: W.chaseSpeed * pace, lungeRange: W.lungeRange * H2.lungeReach * b, lungeSpeed: W.lungeSpeed * H2.lungeSpeed * b, lungeTime: W.lungeTime * l, hitReach: W.hitReach * b, windup: W.windup * H2.windup, recover: W.recover * H2.recover }
}

/** BETA M358 s2: is this Hollow on its own (no live pack mate that walks; a flit counts its pack's flits too) */
export function h2Stray(c: Combat, h: Hollow): boolean {
  // alone in fact: no pack mate left, and no other Hollow of its walk on the keeper near it (two loose walkers are not two strays)
  return !c.hollows.some(q => q !== h && q.hp > 0 && (h.kind === 'floater' ? q.kind === 'floater' : q.kind !== 'floater')
    && ((!!h.pack && q.pack === h.pack) || (q.state !== 'wander' && Math.hypot(q.x - h.x, q.z - h.z) < H2.stray.aloneR)))
}
/** BETA M358 s2: a crawler's brood: the crawlers on the keeper within `brood.groupR` of it (itself included) */
const brood = (c: Combat, h: Hollow) => c.hollows.filter(q => q.kind === 'crawler' && q.hp > 0 && q.state !== 'wander' && Math.hypot(q.x - h.x, q.z - h.z) < H2.brood.groupR)

/** the keeper's ground velocity, measured from the feet each step (the flit's lead reads it) */
export function h2Track(c: Combat, feet: { x: number; z: number }, dt: number) {
  const s = (c.h2 ??= { fx: feet.x, fz: feet.z, vx: 0, vz: 0 })
  if (dt > 0) { const vx = (feet.x - s.fx) / dt, vz = (feet.z - s.fz) / dt; if (Math.hypot(vx, vz) < 20) { s.vx = vx; s.vz = vz } }   // a set-down is not a velocity
  s.fx = feet.x; s.fz = feet.z
}
/** where a flit aims: the keeper's spot plus `lead` of their motion over the spit's flight */
export function leadAim(c: Combat, x: number, z: number, flight: number): { x: number; z: number } {
  const v = c.h2; if (!v) return { x, z }
  return { x: x + v.vx * flight * H2.lead, z: z + v.vz * flight * H2.lead }
}

/** a pack member's bearing round the keeper (radians, atan2(x, z) from the keeper): the pack's own side, fanned by its rank */
export function flankBearing(c: Combat, h: Hollow, tx: number, tz: number): number | null {
  if (!h.pack && h.kind !== 'crawler') return null
  // s2: a brood fans like a pack (crawlers on the keeper near each other); a pack member never counts a crawler in
  const ms = h.pack ? c.hollows.filter(q => q.pack === h.pack && q.hp > 0 && q.kind !== 'floater' && q.state !== 'wander') : brood(c, h)
  const n = ms.length
  if (n < 2 || !ms.includes(h)) return null
  const cx = ms.reduce((a, q) => a + q.x, 0) / n, cz = ms.reduce((a, q) => a + q.z, 0) / n
  const base = Math.atan2(cx - tx, cz - tz), fan = (H2.fanDeg * Math.PI) / 180
  // ranked by id, NOT by the side it stands on: members cross over, so they come at the keeper from both hands at once
  // (sim: side-ranked packs arrived as a tidy arc and cost the newborn 9 hp a fight; id-ranked, ~30)
  const i = ms.slice().sort((a, b) => a.id - b.id).indexOf(h)
  return base + (i / (n - 1) - 0.5) * 2 * fan
}

/** the chase move under the pass: toward the flank bearing until close, then straight in; the surge inside surgeR */
export function h2Chase(c: Combat, h: Hollow, tx: number, tz: number, d: number, chase: number): { mx: number; mz: number; speed: number } {
  let mx = tx - h.x, mz = tz - h.z
  const b = flankBearing(c, h, tx, tz)
  if (b !== null && d > H2.ringR + 0.6) {
    // it leans toward its bearing as it comes in (it never orbits: a Hollow that circles is one the keeper shoots for free)
    const r = Math.max(H2.ringR, d * 0.55), px = tx + Math.sin(b) * r, pz = tz + Math.cos(b) * r
    mx = px - h.x; mz = pz - h.z
  }
  if (h.kind === 'crawler') return { mx, mz, speed: chase * (d < H2.brood.surgeR ? H2.brood.surge : 1) }   // s2: a crawler skitters in from far off
  return { mx, mz, speed: chase * (d < H2.surgeR ? (h.kind === 'shambler' && h2Stray(c, h) ? H2.stray.surge : H2.surge) : 1) }
}

/** may this walker start a windup now (at most maxWinding at once on the keeper) */
export const h2MayWind = (c: Combat, h: Hollow) =>
  c.hollows.filter(q => q !== h && (q.state === 'windup' || q.state === 'lunge') && q.kind !== 'floater').length < H2.maxWinding

/** s2: how long its rise takes (a stray bursts up: `stray.riseT`) */
const riseTOf = (h: Hollow) => h.lone ? H2.stray.riseT : H2.riseT

/** s2: where a stray comes up: ahead of the keeper's walk (+-`stray.ahead`), or off to a side of its own line when they stand */
function strayBearing(c: Combat, h: Hollow, tx: number, tz: number, rnd: () => number): number {
  const v = c.h2, sp = v ? Math.hypot(v.vx, v.vz) : 0
  if (v && sp > 1) return Math.atan2(v.vx, v.vz) + (rnd() - 0.5) * 2 * H2.stray.ahead
  return Math.atan2(h.x - tx, h.z - tz) + (rnd() < 0.5 ? -1 : 1) * (Math.PI / 2)
}

/** BETA M358 s2: what a hit's stagger is scaled by (a stray flinches less: four taps a second held a lone walker in a stagger) */
export const h2Flinch = (c: Combat, h: Hollow) => h.kind === 'crawler' ? H2.brood.flinch : h.kind === 'shambler' && h2Stray(c, h) ? H2.stray.flinch : 1   // s2: a crawler is plated (it flinches less)

/** BETA M358 s2: a stray walker does not stand still through its windup: it leans in at `stray.creep` x its chase (0 = it stands) */
export const h2Creep = (c: Combat, h: Hollow, chase: number) => h.kind === 'shambler' && h2Stray(c, h) ? chase * H2.stray.creep : 0

/** BETA M358 s2: a crawler keeps on the keeper out to its `forget` once it is on them (a stagger no longer drops it back to wandering),
 *  and (`wake`) one wandering within `brood.groupR` of a brood mate that is on the keeper wakes with it */
export function h2Brood(c: Combat, h: Hollow, d: number, forget: number, wake: boolean): boolean {
  if (h.kind !== 'crawler' || d >= forget) return false
  return !wake || c.hollows.some(q => q !== h && q.kind === 'crawler' && q.hp > 0 && q.state !== 'wander' && Math.hypot(q.x - h.x, q.z - h.z) < H2.brood.groupR)
}

/** BETA M358 s2: how many zips a flit makes before it holds (a lone flit: `stray.zips`); null = the build's own count */
export const h2Zips = (c: Combat, h: Hollow): number | null => h2Stray(c, h) ? H2.stray.zips : null

/** THE RISE. Starts it for a roused pack member left behind; returns true while the Hollow is sinking or rising (the caller
 *  skips its move, its lunge and its spit). `free` = may a body stand there. */
export function h2Rise(c: Combat, h: Hollow, tx: number, tz: number, d: number, ground: (x: number, z: number) => number, free: (x: number, z: number) => boolean, dt: number, rnd: () => number): boolean {
  if (h.rise === undefined) {
    if (h.kind !== 'shambler' || h.state !== 'chase') return false
    const lone = h2Stray(c, h)   // s2: a stray rises from nearer, up to `stray.rises` times
    if ((h.rises ?? 0) >= (lone && !h.pack ? H2.stray.rises : 1) ||   // a pack's last one keeps its one rise
       d < (lone ? H2.stray.riseFar : H2.riseFar)) return false
    h.rose = true; h.rises = (h.rises ?? 0) + 1; h.lone = lone; h.rise = H2.sinkT + riseTOf(h); h.state = 'chase'
  }
  const was = h.rise
  h.rise -= dt
  const RT = riseTOf(h)
  if (was > RT && h.rise <= RT) {   // under the ground: it comes up on its flank, riseR out
    const R = h.lone ? H2.stray.riseR : H2.riseR
    const b = h.lone ? strayBearing(c, h, tx, tz, rnd) : flankBearing(c, h, tx, tz) ?? Math.atan2(h.x - tx, h.z - tz)
    for (let k = 0; k < 6; k++) {
      const r = R[0] + rnd() * (R[1] - R[0]), a = b + (k ? (rnd() - 0.5) * 1.2 : 0)
      const x = tx + Math.sin(a) * r, z = tz + Math.cos(a) * r
      if (free(x, z)) { h.x = x; h.z = z; break }
    }
    h.yaw = Math.atan2(tx - h.x, tz - h.z)
  }
  const g = ground(h.x, h.z)
  if (h.rise <= 0) {
    h.rise = undefined; h.sink = undefined; h.y = g
    // s2: a stray comes up INTO its spring (its rise was the tell): a short windup, then the lunge, if it surfaced in reach
    if (h.lone && Math.hypot(tx - h.x, tz - h.z) < H2.stray.springR) { h.state = 'windup'; h.t = H2.stray.spring; h.lx = (tx - h.x) / (Math.hypot(tx - h.x, tz - h.z) || 1); h.lz = (tz - h.z) / (Math.hypot(tx - h.x, tz - h.z) || 1) }
    return false
  }
  // sinking: 0 -> sinkDepth over sinkT; rising: sinkDepth -> 0 over riseT
  h.y = h.rise > RT ? g - H2.sinkDepth * (1 - (h.rise - RT) / H2.sinkT) : g - H2.sinkDepth * (h.rise / RT)
  h.sink = g - h.y   // s2: what a guest is told (fight-share / zone-fight carry it)
  return true
}

// ── BETA M358 s2: THE RISE ON THE WIRE ──
/** the host's word on how far under its ground a Hollow is (0 = standing; one decimal, as the wire rounds) */
export const sinkOf = (h: Hollow) => (h.sink && h.sink > 0.05 ? Math.round(h.sink * 10) / 10 : 0)
/** under this many metres a guest's Hollow is out of sight, so it is moved at once (no slide across the ground to its rise spot) */
export const SINK_SNAP = 1.2
/** a guest eases its copy's depth toward the host's word (`nsink`) at the remote rate; returns the depth to take off its y.
 *  While it is deep under, a new spot is taken at once (the host moved it underground). Flag-free: a host without the pass
 *  sends no depth, so this is 0 and the guest's Hollow is drawn as it always was. */
export function h2EaseSink(h: Hollow & { nx?: number; nz?: number }, dt: number): number {
  const want = h.nsink ?? 0
  if (!want && !h.sink) return 0
  const k = 1 - Math.exp(-10 * dt)
  h.sink = (h.sink ?? 0) + (want - (h.sink ?? 0)) * k
  if (want >= SINK_SNAP && h.sink >= SINK_SNAP && h.nx !== undefined && h.nz !== undefined) { h.x = h.nx; h.z = h.nz }
  if (!want && h.sink < 0.02) h.sink = undefined
  return h.sink ?? 0
}
