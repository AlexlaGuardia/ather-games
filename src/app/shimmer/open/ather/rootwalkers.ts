// ── BETA M131 s1: ROOTWALKERS, THE RING MOB (GRAYBOX, ?rootwalkers=1, default OFF for everyone) ─────────────────────────────────
// ★ CANON (athernyx a357565, CANON_GAPS › The unknowns; glossary › Rootwalker): the gardens nobody kept, come walking. Bodies of
// earth, roots and broken garden stone; never people, folk or spirits. Made by the greying (the ring), not the Hollow King. They
// travel in HORDES along the season ring's edge, some RAIDING inward, every season from the first ring. Beaten, one settles back
// into plain ground and leaves GREY MATTER (the same one item). Player text says "Rootwalker(s)" only (no design words on screen).
// The 12-01 design brief (Alex live via Magii #21324/#21325), as built here:
//   MOVE   a slow heavy shamble; the horde drifts along the ring edge as ONE body; a few peel off and raid inward; barely knocked back.
//   SLAM   a root slam along a vertical line ~5 m ahead (the line is locked at the wind-up: a sidestep beats it, the wind-up reads).
//   SNATCH a keeper just out of slam reach is pulled 3 m in by a root arm; then a readable gap before any slam; after a snatch the
//          keeper cannot be grabbed again for 3 s (the anti chain-lock).
// s2b VARIANTS (the 12-01 brief + Magii #21325), mixed a few into each horde (BLOOM is a later slice):
//   VINE   links every keeper within `link` m and drains them slowly; the drain heals the vine a little; the link BREAKS past `link` m
//          (walk away, or kill it). It does not slam or snatch: it closes to `hold` m and stands, linked.
//   ROLLER curls into a bramble ball (a creak), rolls at the keeper along a LOCKED line (a sidestep beats it), bursts on a hit (seed
//          scatter) and rallies the Rootwalkers near it: +`mult` speed for `secs` s, once per `every` s each. No name on screen
//          (its name is lark's): 'roller' is a code word only. On cooldown it fights like the rest (slam / snatch). The rolling ball
//          turns toward the keeper at most `turn` rad/s: a steady strafe is run down, a late sharp sidestep (close in) still beats it.
// Bodies are graybox (rootwalker-view.tsx; the variants' in rootwalker-variants.tsx); the assets lane makes the models.
// ★ WHERE ring 1's edge is (s2a, Magii RULED-AFK athernyx e85e3c1): rings are concentric on the Wilds middle, RING 1 = the
// OUTERMOST band at the map's own edge, and the Rootwalkers walk it at the RIM. So the edge is the land's own rim, MEASURED from the
// tiles (tools/worldmap/wilds_rim.py -> wilds-rim.ts: the main landmass's outer shore, 16 m inland, a closed polygon), not a circle:
// s1's r 3500 m circle stood in the sea on most of its length (the rim runs 0.8-6.2 km from the middle). A horde's place on it is
// an ARC LENGTH `s` (metres along the rim), so it drifts at its real ground speed round bays and capes alike.
// ★ BUILD CALLS (ours, not canon): every number below.
//
// A Rootwalker is a Hollow body (combat.ts) marked `root`: rounds, kills, grey matter drops, the crowd push and the view list are
// the existing ones. This file is its mind (stepRootwalker) and the hordes' (stepHordes). ★ PURE: no react, no three.
import { spawnHollow, hurtKeeper, structFree, sees, solidTop, BODY_Y, type Combat, type Hollow, type Terrain } from './combat'
import { KNOCK, type Kick } from './champ-moves'
import { WILDS_RIM } from './wilds-rim'

export const ROOTWALKERS_DEFAULT = false
/** the flag: ?rootwalkers=1 turns them on for this page (default off for everyone in s1) */
export const rootwalkersOn = (search: string, dflt = ROOTWALKERS_DEFAULT) => { const m = /[?&]rootwalkers=(\d)/.exec(search); return m ? m[1] === '1' : dflt }

export const ROOT = {
  hp: 260,            // shambler 150: a heavier body, ~9 Repeater body shots
  scale: 1.25,        // drawn and hit at 1.25x a walker
  radius: 0.55,
  weight: 5,          // shoves (a breacher's pellet, a push) divide by this: barely knocked back
  drift: 0.9,         // m/s, the horde's shamble along the edge
  chase: 1.35,        // m/s, closing on a keeper (a keeper walks 4.2: you can always walk away from one)
  catchUp: 1.6,       // a straggler's pace off its slot (x drift)
  notice: 15, forget: 28,
  maxWinding: 2,      // at most this many wind up at once (each tell readable)
  // s2a: `start` 4.8 -> 5.8: a newborn bot backs off to 5 m and held every slam unstarted (60 fights, 0 slams); the lunge carries it
  // s2a: in the wind-up it CREEPS along its locked line (chase pace), then LUNGES the last `lunge` s at `lungeV` m/s, never closer
  // than `stop` m behind the keeper on the line: a newborn who only backs straight off (after a human's reaction) is still caught;
  // a sidestep still beats it (the line never turns)
  slam: { reach: 5, start: 5.8, halfW: 0.85, windup: 1.1, recover: 1.5, damage: 16, creep: 1.35, lunge: 0.35, lungeV: 7, stop: 2.2 },
  snatch: { max: 8.5, windup: 0.8, pull: 3, damage: 3, after: 0.6, gap: 0.4, immune: 3 },   // gap: no slam wind-up starts for this long after a pull (then the 1.1 s wind-up itself)
  drop: 2,            // grey matter: 2 + 0..2 (a walker leaves 1 + 0..2)
  horde: { min: 6, max: 9, spread: 5, wakeR: 110, ahead: 55, cooldown: 25, raidEvery: [20, 35] as [number, number], raidN: [1, 2] as [number, number], raidDist: 70,
    // s2c: a void stretch of rim (`half` m either side, `inland` m in, read every `step` m) is skipped on waking (up to `skip` m on along
    // the rim), turned back from on the drift; a raid whose line crosses the void is not sent
    void: { half: 10, inland: 40, step: 5, skip: 400 } },
  ring: { cx: -1970, cz: -880 },   // the Wilds middle (the land's centroid, measured -1964, -882): the rings are concentric on it
  // s2b: the variants. VINE: a softer body that stands off and drains (1 hp every `tick` s per linked keeper, `heal` of it back to the
  // vine); `relink` s before a broken link may form again. ROLLER: `curl` s wind-up, rolls `speed` m/s up to `dist` m, hits inside `hitR`
  // m of the keeper; a miss uncurls and may roll again in `again` s; a hit bursts and rallies every Rootwalker within `r` m (itself too)
  // s2c: while its roll is ready it keeps to min..max (backs out from inside min); even from on top of the keeper:
  // any slam-range exemption strands it (a burst leaves it 1.3 m off, a slam 2.2 m: it came back ready there and slammed for ever)
  vine: { hp: 200, link: 10, hold: 7, tick: 0.5, heal: 0.75, relink: 1.5 },
  roller: { hp: 200, curl: 0.8, min: 5, max: 16, speed: 8, dist: 20, hitR: 1.3, turn: 0.8, damage: 10, again: 8, rally: { r: 12, mult: 1.15, secs: 10, every: 30 } },
  mix: { vine: [1, 2] as [number, number], roller: [1, 2] as [number, number] },   // per horde (the rest are plain)
} as const

export type RootRole = 'horde' | 'raid'
/** s2b: a variant (unset = a plain Rootwalker). Code words only, never on screen */
export type RootKind = 'vine' | 'roller'
export interface RootMem { horde: number; role: RootRole; sx: number; sz: number; act?: 'slam' | 'snatch' | 'roll'; ax?: number; az?: number; rx?: number; rz?: number
  v?: RootKind
  /** VINE: linked to my keeper now (+ where they stand, for the view); a new link may form from `relinkAt`; drain clock */
  link?: boolean; lx?: number; ly?: number; lz?: number; relinkAt?: number; tick?: number
  /** ROLLER: may roll from `rollAt`, may rally from `rallyAt` (c.clock). Any Rootwalker: rallied (faster) until `rally` */
  rollAt?: number; rallyAt?: number; rally?: number }
export interface Horde { id: number; /** metres along the rim (rimAt) */ s: number; dir: 1 | -1; raidT: number }
export interface RootState { hordes: Horde[]; immuneUntil: number; slamHoldUntil: number; cooldownUntil: number; slams: number; snatches: number; settled: number; raids: number; spawned: number
  /** s2b counts: links formed / broken by distance, hp drained (all keepers), rolls, bursts (a roll that hit), rallies (bursts that rallied), bodies rallied */
  links: number; breaks: number; drained: number; rolls: number; bursts: number; rallies: number; rallied: number }
export const newRoots = (): RootState => ({ hordes: [], immuneUntil: -1e9, slamHoldUntil: -1e9, cooldownUntil: -1e9, slams: 0, snatches: 0, settled: 0, raids: 0, spawned: 0, links: 0, breaks: 0, drained: 0, rolls: 0, bursts: 0, rallies: 0, rallied: 0 })

// ── the rim (ring 1's edge) ──
/** a closed polygon walked by arc length: vertex k at (x[k], z[k]), s[k] metres along from vertex 0, `len` the whole way round;
 *  `side` = +1 when the land lies left of the walking direction (the polygon's turn), so the inward normal is side * (-tz, tx) */
export interface Rim { x: Float64Array; z: Float64Array; s: Float64Array; len: number; side: 1 | -1 }
export function makeRim(flat: readonly number[]): Rim {
  const n = flat.length >> 1, x = new Float64Array(n), z = new Float64Array(n), s = new Float64Array(n + 1)
  let area = 0
  for (let k = 0; k < n; k++) { x[k] = flat[2 * k]; z[k] = flat[2 * k + 1] }
  for (let k = 0; k < n; k++) { const j = (k + 1) % n; s[k + 1] = s[k] + Math.hypot(x[j] - x[k], z[j] - z[k]); area += x[k] * z[j] - x[j] * z[k] }
  return { x, z, s, len: s[n], side: area > 0 ? 1 : -1 }
}
export const RIM = makeRim(WILDS_RIM)
const wrap = (s: number, L: number) => ((s % L) + L) % L
/** the rim point `s` metres along it (wraps both ways) */
export function rimAt(s: number, R: Rim = RIM) {
  const n = R.x.length, t = wrap(s, R.len)
  let lo = 0, hi = n   // the last vertex with R.s[k] <= t
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (R.s[m] <= t) lo = m; else hi = m }
  const j = (lo + 1) % n, seg = R.s[lo + 1] - R.s[lo] || 1, f = (t - R.s[lo]) / seg
  return { x: R.x[lo] + (R.x[j] - R.x[lo]) * f, z: R.z[lo] + (R.z[j] - R.z[lo]) * f }
}
/** the nearest rim point to (x, z): its arc length `s`, the distance `d`, and the point */
export function rimNear(x: number, z: number, R: Rim = RIM) {
  const n = R.x.length
  let best = Infinity, bs = 0, bx = 0, bz = 0
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n, ax = R.x[k], az = R.z[k], ex = R.x[j] - ax, ez = R.z[j] - az, l2 = ex * ex + ez * ez || 1
    const f = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2)), px = ax + ex * f, pz = az + ez * f, d2 = (x - px) ** 2 + (z - pz) ** 2
    if (d2 < best) { best = d2; bs = R.s[k] + (R.s[k + 1] - R.s[k]) * f; bx = px; bz = pz }
  }
  return { s: bs, d: Math.sqrt(best), x: bx, z: bz }
}
/** metres from (x, z) to ring 1's edge (either side) */
export const offEdge = (x: number, z: number) => rimNear(x, z).d
/** the unit vector pointing INWARD (onto the land, away from the rim) at (x, z): the rim's own normal there, its tangent taken over
 *  a 60 m chord so a crinkle in the shore does not swing it */
export function inward(x: number, z: number, R: Rim = RIM) {
  const s = rimNear(x, z, R).s, a = rimAt(s - 30, R), b = rimAt(s + 30, R), tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz) || 1
  return { x: R.side * -tz / l, z: R.side * tx / l }
}
/** the inward normal at rim arc length `s` (the same 60 m chord as inward(), without the nearest-point search) */
export function inwardAt(s: number, R: Rim = RIM) {
  const a = rimAt(s - 30, R), b = rimAt(s + 30, R), tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz) || 1
  return { x: R.side * -tz / l, z: R.side * tx / l }
}
/** s2c: may a Rootwalker stand here? Not over the void (T.voidAt: cloud voids + lost zones; keepers can still fall there) */
export const overVoid = (T: Terrain, x: number, z: number) => !!T.voidAt?.(x, z)
/** s2c: is the rim stretch at `s` void (within `half` m along it, up to `inland` m in)? A horde never wakes on one nor drifts into it */
export function rimVoid(T: Terrain, s: number, R: Rim = RIM): boolean {
  if (!T.voidAt) return false
  const V = ROOT.horde.void
  for (let ds = -V.half; ds <= V.half; ds += V.step) {
    const P = rimAt(s + ds, R), I = inwardAt(s + ds, R)
    for (let k = 0; k <= V.inland; k += V.step) if (T.voidAt(P.x + I.x * k, P.z + I.z * k)) return true
  }
  return false
}
/** s2c: a raid's line (inward `raidDist` m from x, z) crosses the void? */
export function raidVoid(T: Terrain, x: number, z: number, ix: number, iz: number): boolean {
  if (!T.voidAt) return false
  for (let k = 0; k <= ROOT.horde.raidDist; k += ROOT.horde.void.step) if (T.voidAt(x + ix * k, z + iz * k)) return true
  return false
}

// ── the choice ──
/** what a Rootwalker does at `d` m from its keeper: SLAM inside `start` (the line then lands), SNATCH just out of slam reach (and not
 *  past `max`) unless the keeper is grab-immune, else nothing (it keeps closing). Between start and reach it closes (a step more). */
export function rootChoice(d: number, immune: boolean): 'slam' | 'snatch' | null {
  if (d <= ROOT.slam.start) return 'slam'
  if (d > ROOT.slam.reach && d <= ROOT.snatch.max && !immune) return 'snatch'
  return null
}
/** is (px, pz) on the slam's line: from (x, z) along unit (ax, az), 0..reach ahead, within halfW (+ the keeper's own `pad`) across */
export function onSlamLine(x: number, z: number, ax: number, az: number, px: number, pz: number, pad = 0): boolean {
  const rx = px - x, rz = pz - z, along = rx * ax + rz * az, across = Math.abs(rx * az - rz * ax)
  return along >= -0.3 && along <= ROOT.slam.reach + pad && across <= ROOT.slam.halfW + pad
}
export const grabImmune = (c: Combat) => (c.clock ?? 0) < (c.roots?.immuneUntil ?? -1e9)

// ── spawning ──
export function spawnRootwalker(c: Combat, T: Terrain, x: number, z: number, horde: number, sx = 0, sz = 0, role: RootRole = 'horde', v?: RootKind): Hollow {
  const h = spawnHollow(c, T, x, z, 'shambler')
  h.hp = h.maxHp = v ? ROOT[v].hp : ROOT.hp; h.root = { horde, role, sx, sz, ...(v ? { v } : {}) }; h.state = 'wander'; h.t = 0
  return h
}
/** s2b: is this Rootwalker rallied now (a roller's burst near it), and its pace multiplier */
export const rallied = (c: Combat, h: Hollow) => (h.root?.rally ?? -1e9) > (c.clock ?? 0)
const paceOf = (c: Combat, h: Hollow) => rallied(c, h) ? ROOT.roller.rally.mult : 1
/** s2b: a roller's burst: every Rootwalker within `r` m is rallied for `secs` s, if this roller's rally is off cooldown. Returns how many */
export function burstRally(c: Combat, h: Hollow): number {
  const R = (c.roots ??= newRoots()), now = c.clock ?? 0, Y = ROOT.roller.rally, m = h.root!
  if (now < (m.rallyAt ?? -1e9)) return 0
  m.rallyAt = now + Y.every
  let n = 0
  for (const o of c.hollows) if (o.root && o.hp > 0 && Math.hypot(o.x - h.x, o.z - h.z) <= Y.r) { o.root.rally = now + Y.secs; n++ }
  R.rallies++; R.rallied += n
  return n
}
/** s2b: a vine's links, once a step: my keeper (and each party mate) within `link` m is drained 1 hp a `tick`; past `link` m my
 *  keeper's link breaks (and may not re-form for `relink` s). The drain heals the vine `heal` hp a point. */
function stepVine(c: Combat, T: Terrain, h: Hollow, feet: { x: number; y: number; z: number }, dt: number) {
  const m = h.root!, R = c.roots!, now = c.clock ?? 0, V = ROOT.vine, k = c.keeper
  const dMe = Math.hypot(feet.x - h.x, feet.z - h.z), canMe = k.hp > 0 && dMe <= V.link && Math.abs(feet.y - h.y) < 4
  if (m.link && !canMe) {
    m.link = false; m.relinkAt = now + V.relink
    if (dMe > V.link) R.breaks++
    c.events.push({ kind: 'root-vine', id: h.id, on: false, broke: dMe > V.link })
  } else if (!m.link && canMe && now >= (m.relinkAt ?? -1e9) && sees(T, h.x, h.y + BODY_Y, h.z, feet.x, feet.y + 0.9, feet.z)) {
    m.link = true; R.links++
    c.events.push({ kind: 'root-vine', id: h.id, on: true, broke: false })
  }
  if (m.link) { m.lx = feet.x; m.ly = feet.y; m.lz = feet.z }
  const mates = c.others?.filter(o => Math.hypot(o.x - h.x, o.z - h.z) <= V.link) ?? []
  if (!m.link && !mates.length) { m.tick = 0; return }
  m.tick = (m.tick ?? 0) + dt
  if (m.tick < V.tick) return
  m.tick -= V.tick
  let n = 0
  if (m.link) { hurtKeeper(c, 1); n++ }
  for (const o of mates) { c.events.push({ kind: 'hurt-other', id: o.id, dmg: 1 }); n++ }
  R.drained += n
  h.hp = Math.min(h.maxHp ?? ROOT.vine.hp, h.hp + n * V.heal)
}
const rr = (c: Combat) => { c.seed = (c.seed * 1664525 + 1013904223) >>> 0; return c.seed / 4294967296 }
/** a horde on ring 1's edge near the keeper (`ahead` m along the edge, the walkable side), members in a loose clump round it */
export function spawnHorde(c: Combat, T: Terrain, kx: number, kz: number): Horde | null {
  const R = (c.roots ??= newRoots()), H = ROOT.horde, s0 = rimNear(kx, kz).s
  const may = (x: number, z: number) => T.walkable(x, z) && Number.isFinite(T.heightAt(x, z)) && !overVoid(T, x, z)
  for (const sg of rr(c) < 0.5 ? [1, -1] : [-1, 1]) {
    let s = s0 + sg * H.ahead
    // s2c: a void stretch there: wake further on along the rim, past it (never on it)
    for (let k = 0; k <= H.void.skip && rimVoid(T, s); k += H.void.step) s += sg * H.void.step
    if (rimVoid(T, s)) continue
    const P = rimAt(s)
    if (!may(P.x, P.z)) continue
    const hd: Horde = { id: c.nextId++, s, dir: (rr(c) < 0.5 ? 1 : -1), raidT: H.raidEvery[0] + rr(c) * (H.raidEvery[1] - H.raidEvery[0]) }
    const want = H.min + Math.floor(rr(c) * (H.max - H.min + 1)), X = ROOT.mix
    // s2b: a few variants mixed in (never the anchor's own slot 0, so the horde's middle is a plain one)
    const nv = X.vine[0] + Math.floor(rr(c) * (X.vine[1] - X.vine[0] + 1)), nr = X.roller[0] + Math.floor(rr(c) * (X.roller[1] - X.roller[0] + 1))
    const kindAt = (i: number): RootKind | undefined => i >= 1 && i <= nv ? 'vine' : i > nv && i <= nv + nr ? 'roller' : undefined
    let n = 0
    for (let t = 0; n < want && t < want * 5; t++) {
      const ma = rr(c) * Math.PI * 2, mr = n ? 1.5 + rr(c) * H.spread : 0, sx = Math.cos(ma) * mr, sz = Math.sin(ma) * mr
      if (!may(P.x + sx, P.z + sz)) continue
      spawnRootwalker(c, T, P.x + sx, P.z + sz, hd.id, sx, sz, 'horde', kindAt(n)); n++
    }
    if (!n) continue
    R.hordes.push(hd); R.spawned += n
    return hd
  }
  return null
}

/** the hordes, once a step (before the bodies): spawn one by the keeper on the edge, move each along the edge, send raiders */
export function stepHordes(c: Combat, T: Terrain, feet: { x: number; z: number }, dt: number) {
  const R = c.roots; if (!R) return
  const now = c.clock ?? 0, H = ROOT.horde
  R.hordes = R.hordes.filter(hd => c.hollows.some(h => h.root?.horde === hd.id && h.hp > 0))
  if (!R.hordes.length && now >= R.cooldownUntil && c.keeper.hp > 0 && offEdge(feet.x, feet.z) < H.wakeR) {
    if (spawnHorde(c, T, feet.x, feet.z)) R.cooldownUntil = now + H.cooldown
    else R.cooldownUntil = now + 3   // nowhere to stand here (water, a tile still loading): try again shortly
  }
  for (const hd of R.hordes) {
    const ms = c.hollows.filter(h => h.root?.horde === hd.id && h.hp > 0)
    // the anchor drifts along the edge only as fast as its members keep up; it turns back at water / unloaded ground
    const behind = ms.filter(h => h.root!.role === 'horde' && h.state === 'wander')
    const P = rimAt(hd.s), lag = behind.length ? behind.reduce((a, h) => a + Math.hypot(P.x + h.root!.sx - h.x, P.z + h.root!.sz - h.z), 0) / behind.length : 0
    if (lag < 4) {
      const ns = hd.s + hd.dir * ROOT.drift * dt, N = rimAt(ns + hd.dir * 6)
      // s2c: it turns back at a void stretch too (as at water)
      if (T.walkable(N.x, N.z) && Number.isFinite(T.heightAt(N.x, N.z)) && !rimVoid(T, ns + hd.dir * 6)) hd.s = wrap(ns, RIM.len); else hd.dir = (hd.dir === 1 ? -1 : 1)
    }
    // raids: every raidEvery s, 1-2 wandering members leave the horde and walk inward
    hd.raidT -= dt
    if (hd.raidT <= 0) {
      hd.raidT = H.raidEvery[0] + rr(c) * (H.raidEvery[1] - H.raidEvery[0])
      const free = ms.filter(h => h.root!.role === 'horde' && h.state === 'wander')
      // s2c: only a member whose raid line stays off the void goes (none: no raid this time)
      const clear = free.filter(h => { const I = inward(h.x, h.z); return !raidVoid(T, h.x, h.z, I.x, I.z) })
      if (free.length >= 3 && clear.length) {
        const n = Math.min(free.length - 2, clear.length, H.raidN[0] + Math.floor(rr(c) * (H.raidN[1] - H.raidN[0] + 1)))
        for (const h of clear.slice(0, n)) { const I = inward(h.x, h.z); h.root!.role = 'raid'; h.root!.rx = h.x + I.x * H.raidDist; h.root!.rz = h.z + I.z * H.raidDist; R.raids++ }
        c.events.push({ kind: 'root-raid', horde: hd.id, n })
      }
    }
  }
}

/** one Rootwalker's step. `tgt` = the keeper it is on (nearest; `mine` = my own keeper, else a party mate), `alive` = a keeper to
 *  hunt. Moves the body itself (the shamble, its steering) and lands its blows. */
export function stepRootwalker(c: Combat, T: Terrain, h: Hollow, feet: { x: number; y: number; z: number }, tgt: { x: number; y: number; z: number; id?: string }, alive: boolean, dt: number) {
  const m = h.root!, R = (c.roots ??= newRoots()), now = c.clock ?? 0, k = c.keeper, mine = tgt.id === undefined
  const dx = tgt.x - h.x, dz = tgt.z - h.z, d = Math.hypot(dx, dz), p = paceOf(c, h)
  let mx = 0, mz = 0, speed = 0
  if (m.v === 'vine') stepVine(c, T, h, feet, dt)
  switch (h.state) {
    case 'wander': {
      if (alive && d < ROOT.notice) { h.state = 'chase'; break }
      if (m.role === 'raid' && m.rx !== undefined && m.rz !== undefined) {
        mx = m.rx - h.x; mz = m.rz - h.z; speed = ROOT.drift * p
        if (Math.hypot(mx, mz) < 2) { m.role = 'horde'; m.rx = m.rz = undefined }   // the raid walked its length: it rejoins its horde
        break
      }
      const hd = R.hordes.find(o => o.id === m.horde)
      if (!hd) break
      const P = rimAt(hd.s), sx = P.x + m.sx, sz = P.z + m.sz, far = Math.hypot(sx - h.x, sz - h.z)
      if (far < 0.6) break
      mx = sx - h.x; mz = sz - h.z; speed = ROOT.drift * (far > 3 ? ROOT.catchUp : 1) * p
      break
    }
    case 'chase': {
      if (!alive || d > ROOT.forget) { h.state = 'wander'; break }
      // s2b VINE: no blows; it closes to `hold` m and stands there, linked (stepVine drains)
      if (m.v === 'vine') { if (d > ROOT.vine.hold) { mx = dx; mz = dz; speed = ROOT.chase * p } else h.yaw = Math.atan2(dx, dz); break }
      // s2c: a roller's curl is its OWN clock: it never counts against (or waits on) the slam / snatch slots, only one roller curls at a
      // time (prod 121003: 5 plains slamming a keeper held both slots, the ready roller walked under its band and slammed for 240 s)
      const winding = c.hollows.filter(o => o.root && o.state === 'windup' && o.root.act !== 'roll').length
      // s2b ROLLER: in roll range and off cooldown, it curls (the creak) along a line locked now
      const Ro = ROOT.roller
      if (m.v === 'roller' && now >= (m.rollAt ?? -1e9)) {
        if (d >= Ro.min && d <= Ro.max) {
          if (!c.hollows.some(o => o !== h && o.root?.act === 'roll' && (o.state === 'windup' || o.state === 'charge'))) {
            h.state = 'windup'; h.t = Ro.curl; m.act = 'roll'; m.ax = dx / (d || 1); m.az = dz / (d || 1); h.yaw = Math.atan2(dx, dz)
            c.events.push({ kind: 'root-curl', id: h.id })
          } else h.yaw = Math.atan2(dx, dz)   // another roller is rolling: it waits in its band
          break
        }
        // s2c: ready, it keeps to its band: closes from past it, steps BACK out from inside it (no slam while its roll is ready)
        if (d < Ro.min) { mx = -dx; mz = -dz; speed = ROOT.chase * p; break }
      }
      const act = winding < ROOT.maxWinding ? rootChoice(d, !mine || grabImmune(c)) : null
      if (act === 'slam' && now >= R.slamHoldUntil) { h.state = 'windup'; h.t = ROOT.slam.windup; m.act = 'slam'; m.ax = dx / (d || 1); m.az = dz / (d || 1); h.yaw = Math.atan2(dx, dz); break }
      if (act === 'snatch') { h.state = 'windup'; h.t = ROOT.snatch.windup; m.act = 'snatch'; m.ax = dx / (d || 1); m.az = dz / (d || 1); h.yaw = Math.atan2(dx, dz); break }
      if (d > ROOT.slam.start * 0.8) { mx = dx; mz = dz; speed = ROOT.chase * p }   // close in (held during the gap after a snatch: it stands and waits)
      else h.yaw = Math.atan2(dx, dz)
      break
    }
    case 'windup':
      if (h.t > 0) {
        // s2a: a slam's wind-up creeps, then lunges, ALONG its locked line (never nearer than `stop` behind the keeper on it)
        if (m.act === 'slam') {
          const S = ROOT.slam, ax = m.ax ?? 0, az = m.az ?? 1, along = dx * ax + dz * az
          if (along > S.stop) { mx = ax; mz = az; speed = Math.min(h.t <= S.lunge ? S.lungeV : S.creep * p, (along - S.stop) / dt) }
        }
        break
      }
      if (m.act === 'roll') {   // s2b: the curl is done: it rolls along its locked line
        R.rolls++; c.events.push({ kind: 'root-roll', id: h.id, x: h.x, z: h.z, ax: m.ax ?? 0, az: m.az ?? 1 })
        h.state = 'charge'; h.t = ROOT.roller.dist / ROOT.roller.speed
        break
      }
      if (m.act === 'slam') {
        const ax = m.ax ?? 0, az = m.az ?? 1
        let hit = false
        if (mine && k.hp > 0 && onSlamLine(h.x, h.z, ax, az, feet.x, feet.z, 0.3 * (k.hit ?? 1)) && Math.abs(feet.y - h.y) < 1.8 && sees(T, h.x, h.y + BODY_Y, h.z, feet.x, feet.y + 0.9, feet.z)) {
          hit = true; hurtKeeper(c, ROOT.slam.damage); c.kick = { x: ax, z: az, m: KNOCK.mob }
        }
        if (c.others) for (const o of c.others) if (onSlamLine(h.x, h.z, ax, az, o.x, o.z, 0.3) && Math.abs(o.y - h.y) < 1.8) c.events.push({ kind: 'hurt-other', id: o.id, dmg: ROOT.slam.damage })
        R.slams++
        c.events.push({ kind: 'root-slam', id: h.id, x: h.x, z: h.z, ax, az, hit })
        h.state = 'recover'; h.t = ROOT.slam.recover
      } else {
        // the root arm reaches: the keeper is pulled `pull` m in if still in reach (and not grab-immune: another snatch may have landed)
        let hit = false
        if (mine && k.hp > 0 && !grabImmune(c) && d <= ROOT.snatch.max + 1 && d > 1.2 && sees(T, h.x, h.y + BODY_Y, h.z, feet.x, feet.y + 0.9, feet.z)) {
          hit = true
          const pull = Math.min(ROOT.snatch.pull, d - 1.2), kk: Kick = { x: -dx / d, z: -dz / d, m: pull, pull: true }
          c.kick = kk; hurtKeeper(c, ROOT.snatch.damage)
          R.immuneUntil = now + ROOT.snatch.immune; R.slamHoldUntil = now + ROOT.snatch.gap
        }
        R.snatches++
        c.events.push({ kind: 'root-snatch', id: h.id, x: h.x, z: h.z, hit })
        h.state = 'recover'; h.t = ROOT.snatch.after
      }
      m.act = undefined
      break
    case 'charge':
      if (m.act === 'roll') {   // s2b ROLLER rolling: bursts on the first keeper inside hitR; a miss (its length run out, or blocked) uncurls
        const Ro = ROOT.roller, ax = m.ax ?? 0, az = m.az ?? 1
        const meIn = mine && k.hp > 0 && Math.hypot(feet.x - h.x, feet.z - h.z) <= Ro.hitR * (k.hit ?? 1) && Math.abs(feet.y - h.y) < 1.8
        const mate = c.others?.find(o => Math.hypot(o.x - h.x, o.z - h.z) <= Ro.hitR && Math.abs(o.y - h.y) < 1.8)
        if (meIn || mate) {
          if (meIn) { hurtKeeper(c, Ro.damage); c.kick = { x: ax, z: az, m: KNOCK.mob } }
          if (mate) c.events.push({ kind: 'hurt-other', id: mate.id, dmg: Ro.damage })
          const n = burstRally(c, h)
          R.bursts++; c.events.push({ kind: 'root-burst', id: h.id, x: h.x, z: h.z, hit: true, rallied: n })
          m.act = undefined; m.rollAt = now + Ro.rally.every; h.state = 'recover'; h.t = 1.2
          break
        }
        if (h.t <= 0) { m.act = undefined; m.rollAt = now + Ro.again; h.state = 'recover'; h.t = 0.8; break }
        // it turns toward the keeper ahead of it, at most `turn` rad/s (a keeper already behind it is passed: no turning back)
        if (alive && dx * ax + dz * az > 0) {
          const want = Math.atan2(dx, dz), cur = Math.atan2(ax, az), da = Math.atan2(Math.sin(want - cur), Math.cos(want - cur)), na = cur + Math.max(-Ro.turn * dt, Math.min(Ro.turn * dt, da))
          m.ax = Math.sin(na); m.az = Math.cos(na); h.yaw = na
        }
        mx = m.ax ?? ax; mz = m.az ?? az; speed = Ro.speed   // (moved below, as every body)
        const nx = h.x + mx * speed * dt, nz = h.z + mz * speed * dt
        if (!(T.walkable(nx, nz) && Number.isFinite(T.heightAt(nx, nz))) || overVoid(T, nx, nz)) h.t = 0   // blocked (water, a cliff): the roll ends next step
        break
      }
      if (h.t <= 0) h.state = alive && d < ROOT.forget ? 'chase' : 'wander'
      break
    case 'recover': case 'stagger': case 'lunge':
      if (h.t <= 0) h.state = alive && d < ROOT.forget ? 'chase' : 'wander'
      break
  }
  if (speed > 0 && Math.hypot(mx, mz) > 1e-6) {
    const l = Math.hypot(mx, mz), nx = h.x + (mx / l) * speed * dt, nz = h.z + (mz / l) * speed * dt
    const sfree = structFree(T, h, ROOT.radius)
    const out = solidTop(c, h.x, h.z) !== null, free = (x: number, z: number) => T.walkable(x, z) && Number.isFinite(T.heightAt(x, z)) && !overVoid(T, x, z) && (out || solidTop(c, x, z) === null) && (!sfree || sfree(x, z))
    if (free(nx, nz)) { h.x = nx; h.z = nz } else if (free(nx, h.z)) h.x = nx; else if (free(h.x, nz)) h.z = nz
    if (h.state !== 'windup' && h.state !== 'charge') h.yaw = Math.atan2(mx, mz)   // a wind-up (and a roll) keeps facing its locked line
  }
  h.y = T.heightAt(h.x, h.z)
}
