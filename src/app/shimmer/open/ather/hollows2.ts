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
} as const

/** `?hollows2=1` turns the pass on (no param / anything else = off) */
export const hollows2On = (search: string) => new URLSearchParams(search).get('hollows2') === '1'

/** the walker dials under the pass (crawler dials scale the same way, so a pooled body keeps its size ratio) */
export function h2Walker<W extends { lungeRange: number; lungeSpeed: number; lungeTime: number; windup: number; recover: number }>(W: W): W {
  return { ...W, lungeRange: W.lungeRange * H2.lungeReach, lungeSpeed: W.lungeSpeed * H2.lungeSpeed, windup: W.windup * H2.windup, recover: W.recover * H2.recover }
}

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
  if (!h.pack) return null
  const ms = c.hollows.filter(q => q.pack === h.pack && q.hp > 0 && q.kind !== 'floater' && q.state !== 'wander')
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
  return { mx, mz, speed: chase * (d < H2.surgeR ? H2.surge : 1) }
}

/** may this walker start a windup now (at most maxWinding at once on the keeper) */
export const h2MayWind = (c: Combat, h: Hollow) =>
  c.hollows.filter(q => q !== h && (q.state === 'windup' || q.state === 'lunge') && q.kind !== 'floater').length < H2.maxWinding

/** THE RISE. Starts it for a roused pack member left behind; returns true while the Hollow is sinking or rising (the caller
 *  skips its move, its lunge and its spit). `free` = may a body stand there. */
export function h2Rise(c: Combat, h: Hollow, tx: number, tz: number, d: number, ground: (x: number, z: number) => number, free: (x: number, z: number) => boolean, dt: number, rnd: () => number): boolean {
  if (h.rise === undefined) {
    if (h.rose || h.kind !== 'shambler' || h.state !== 'chase' || d < H2.riseFar) return false
    h.rose = true; h.rise = H2.sinkT + H2.riseT; h.state = 'chase'
  }
  const was = h.rise
  h.rise -= dt
  if (was > H2.riseT && h.rise <= H2.riseT) {   // under the ground: it comes up on its flank, riseR out
    const b = flankBearing(c, h, tx, tz) ?? Math.atan2(h.x - tx, h.z - tz)
    for (let k = 0; k < 6; k++) {
      const r = H2.riseR[0] + rnd() * (H2.riseR[1] - H2.riseR[0]), a = b + (k ? (rnd() - 0.5) * 1.2 : 0)
      const x = tx + Math.sin(a) * r, z = tz + Math.cos(a) * r
      if (free(x, z)) { h.x = x; h.z = z; break }
    }
    h.yaw = Math.atan2(tx - h.x, tz - h.z)
  }
  const g = ground(h.x, h.z)
  if (h.rise <= 0) { h.rise = undefined; h.y = g; return false }
  // sinking: 0 -> sinkDepth over sinkT; rising: sinkDepth -> 0 over riseT
  h.y = h.rise > H2.riseT ? g - H2.sinkDepth * (1 - (h.rise - H2.riseT) / H2.sinkT) : g - H2.sinkDepth * (h.rise / H2.riseT)
  return true
}
