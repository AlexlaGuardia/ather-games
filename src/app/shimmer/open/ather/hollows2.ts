// ── BETA M358 s1: THE HOLLOWS PASS (default ON since 12-02; ?hollows2=0 = off) ─────────────────────────────────────────────────────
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
  // A BROOD (poolers chasing within `groupR` of each other) fans round the keeper like a pack, and its members spring further
  // (a pooler's reach was scaled to its half-size body: 0.5 m, so nothing ever landed).
  stray: { aloneR: 20, riseFar: 9, riseR: [1.8, 2.6] as [number, number], ahead: 0.8, rises: 2, zips: 1, surge: 2.6, flinch: 0.15, creep: 1.6, riseT: 0.6, spring: 0.25, springR: 6, lunge: 1.5 },
  brood: { groupR: 18, reach: 2.2, surgeR: 30, surge: 1.7, flinch: 0.1, heavy: 1 },
  // BETA M358 s4 (Alex 12-01, CANON athernyx f4c3c2f design-briefs/hollow-champion.md › CORRECTED 16:1x + glossary 'Crawler'): THE
  // CRAWLERS FUSE (the champion's sheds, ?champ2=1; s3 had this on the POOLER, which is retired: poolers never fuse, they pool on
  // drained ground as M120 locked them). A crawler bit is very near-sighted (`sight`) but, once it sees you, commits hard (`commit`);
  // unaware, it wanders aimlessly round the crawlers it can see (`roam`); two that bump FUSE (hp summed, a `lurch`), up to `warden`
  // gathered. `stalker` fused = it evolves (the stalker density: the walker body, 'feet come as it gathers'); `warden` fused = the
  // FINAL FORM (the warden density: the same body, more of it), which fuses no further and DROPS a new crawler every `dropEvery` s
  // while it moves (`dropMove` m/s or faster). THE CAP (ours): it drops only while its champion's crawlers (every live shed body of
  // that node, counted by mass) are under `dropCap`. 10 = one final form + four loose crawlers: its drops alone can never gather a
  // second final form (that takes 12), so a long fight tops out at one warden and a stalker's worth, never a growing field.
  fuse: { sight: 4, commit: 40, wakeR: 6, roam: 2.5, lurch: 0.5, stalker: 3, warden: 6,
    dropEvery: 5, dropMove: 0.3, dropCap: 10, dropBack: 1.4,
    stalkerDial: { damage: 1.25, speed: 1.15, scale: 1 }, wardenDial: { damage: 1.5, speed: 0.85, scale: 1.3, reach: 1.35, stagger: 0.3 } },
} as const

/** BETA M358 s3/s4: the density a fused crawler has reached (`h.form`; unset = still a crawler bit) */
export type H2Form = 'stalker' | 'warden'
export const formOf = (mass: number): H2Form | undefined => mass >= H2.fuse.warden ? 'warden' : mass >= H2.fuse.stalker ? 'stalker' : undefined
/** the drawn (and hit) size of a formed body, against a walker's */
export const formScale = (h: Hollow) => h.form === 'warden' ? H2.fuse.wardenDial.scale : 1
/** BETA M358 s3: a formed body's walker dials (`W` = the walker's): a stalker is taut and thrown forward, a warden sags and hits hard */
export function formWalker<W extends { damage: number; chaseSpeed: number; lungeRange: number; hitReach: number; radius: number; stagger: number }>(W: W, form: H2Form): W {
  if (form === 'stalker') { const K = H2.fuse.stalkerDial; return { ...W, damage: W.damage * K.damage, chaseSpeed: W.chaseSpeed * K.speed } }
  const K = H2.fuse.wardenDial
  return { ...W, damage: W.damage * K.damage, chaseSpeed: W.chaseSpeed * K.speed, lungeRange: W.lungeRange * K.reach, hitReach: W.hitReach * K.reach, radius: W.radius * K.scale, stagger: W.stagger * K.stagger }
}
/** BETA M358 s3/s4: a body's mass is now `m` (a fuse on the host, or the host's word on a guest). A fused CRAWLER (a walker-kind
 *  body: only crawlers fuse) takes its form under the pass and, if it grew, lurches (`lurch` s: the body swells and stops, an
 *  existing stagger). A pooler (M120 pooling) and anything flag off: only the mass changes. */
export function h2Mass(c: Combat, h: Hollow, m: number) {
  const was = h.mass ?? (h.kind === 'shambler' ? 1 : m); h.mass = m   // a pooler first heard of has nothing to lurch from (s4: a crawler was one)
  if (!c.hollows2 || h.kind !== 'shambler') return   // s4: a pooler never forms (the s3 pooler brood is retired)
  h.form = formOf(m)
  if (m > was) { h.lurch = H2.fuse.lurch; if (!c.remote && h.state !== 'lunge') { h.t = h.state === 'stagger' ? Math.max(h.t, H2.fuse.lurch) : H2.fuse.lurch; h.state = 'stagger' } }   // s4: a wander's roam clock is no stagger (it held a lurch up to 5 s)
}
/** the lurch's swell (1 = none): up and back over `fuse.lurch` */
export const lurchSwell = (h: Hollow) => h.lurch && h.lurch > 0 ? 1 + 0.28 * Math.sin(Math.PI * (1 - h.lurch / H2.fuse.lurch)) : 1
/** BETA M358 s4: a champion's crawler (its shed, ?champ2=1), any form */
export const isCrawler = (h: Hollow) => !!h.shed
/** a crawler BIT under the pass (not yet formed): near-sighted, roams, fuses */
export const h2Bit = (c: Combat, h: Hollow) => !!c.hollows2 && isCrawler(h) && !h.form
/** s4: does it roam with its kind when unaware (a crawler under the pass until it is the final form: a stalker still gathers) */
export const h2Roams = (c: Combat, h: Hollow) => !!c.hollows2 && isCrawler(h) && h.form !== 'warden'
/** s4: may these two crawlers fuse (one champion's, both alive, and together no more than the final form; a final form fuses no further) */
export const mayFuse = (a: Hollow, b: Hollow) => !!a.shed && a.shed === b.shed && Math.max(1, a.mass ?? 1) + Math.max(1, b.mass ?? 1) <= H2.fuse.warden
/** s4: the crawlers of node `shed` up now, counted by mass (the final form's drop cap reads it) */
export const crawlerMass = (c: Combat, shed: string) => c.hollows.reduce((a, q) => a + (q.shed === shed && q.hp > 0 ? Math.max(1, q.mass ?? 1) : 0), 0)
/** s4: the final form's drop clock. `moved` = metres it went this step. Returns true when a crawler drops now (the caller spawns it).
 *  The clock runs only while it moves; at the cap it waits full, and drops the moment there is room. */
export function h2DropTick(c: Combat, h: Hollow, moved: number, dt: number): boolean {
  if (!c.hollows2 || h.form !== 'warden' || !h.shed || h.hp <= 0) return false
  if (dt > 0 && moved / dt >= H2.fuse.dropMove) h.dropT = Math.min(H2.fuse.dropEvery, (h.dropT ?? 0) + dt)
  if ((h.dropT ?? 0) < H2.fuse.dropEvery || crawlerMass(c, h.shed) >= H2.fuse.dropCap) return false
  h.dropT = 0
  return true
}
/** BETA M358 s3: does it walk as a walker (a walker, or a pooled body that has formed: its feet came as it gathered) */
export const walks = (h: Hollow) => h.kind === 'shambler' || !!h.form
/** BETA M358 s3: an unaware bit's aimless roam round where it popped off (`roam` m): its next wander spot */
export function h2Roam(c: Combat, h: Hollow, rnd: () => number) {
  // round the middle of the unaware bits it can see (grey drifts with grey: no seeking, the brood just mills about one spot)
  const near = c.hollows.filter(q => isCrawler(q) && q.form !== 'warden' && q.hp > 0 && q.state === 'wander' && Math.hypot(q.x - h.x, q.z - h.z) < H2.fuse.wakeR)
  const mx = near.reduce((a, q) => a + q.x, 0) / near.length, mz = near.reduce((a, q) => a + q.z, 0) / near.length
  h.roamAt = { x: mx, z: mz }
  const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * H2.fuse.roam
  h.wx = mx + Math.sin(a) * r; h.wz = mz + Math.cos(a) * r; h.t = 2 + rnd() * 3
}

/** BETA M358 s4: the mass a Hollow's wire row carries (0 = none): a pooler's always (M120), a fused crawler's once it is over 1 (only
 *  crawlers fuse, only under the pass, so a flag-off row is byte for byte what it was) */
export const massOf = (h: Hollow) => h.kind === 'pooler' ? h.mass ?? 1 : (h.mass ?? 1) > 1 ? h.mass ?? 1 : 0

/** ★ M358: THE ONE SWITCH. true = the Hollows pass for every keeper (bare url); `?hollows2=0` = the old Hollows for one page
 *  (m156-champ-check runs with it). FLIPPED ON 12-02 (Alex: on for every player). */
export const HOLLOWS2_DEFAULT = true
/** `?hollows2=1` / `?hollows2=0` force it either way; no param (or anything else) = HOLLOWS2_DEFAULT */
export const hollows2On = (search: string, def: boolean = HOLLOWS2_DEFAULT): boolean => {
  const v = new URLSearchParams(search).get('hollows2')
  return v === '1' ? true : v === '0' ? false : def
}

/** the walker dials under the pass (pooler dials scale the same way, so a pooled body keeps its size ratio). s2: a pooler
 *  (`pooler` set) springs `brood.reach` further and its blow reaches as far (its size ratio between masses is kept) */
export function h2Walker<W extends { notice: number; forget: number; lungeRange: number; lungeSpeed: number; lungeTime: number; windup: number; recover: number; hitReach: number; chaseSpeed: number }>(W: W, pooler = 0, stray = false, bit = false): W {
  // s2: `pooler` = a pooler's mass (0 = not one): it springs `brood.reach` further, and a pooled body keeps `brood.heavy` of the
  // pace its mass took off it (M120: speed fell as mass^-0.3, so a pooled body never caught anyone); a stray's lunge lasts longer
  const b = pooler ? H2.brood.reach : 1, l = stray ? H2.stray.lunge : 1, pace = pooler > 1 ? Math.pow(pooler, 0.3 * H2.brood.heavy) : 1
  const eye = bit ? { notice: H2.fuse.sight, forget: H2.fuse.commit } : {}   // s3/s4: a crawler bit sees 4 m, and holds on to 40
  return { ...W, ...eye, chaseSpeed: W.chaseSpeed * pace, lungeRange: W.lungeRange * H2.lungeReach * b, lungeSpeed: W.lungeSpeed * H2.lungeSpeed * b, lungeTime: W.lungeTime * l, hitReach: W.hitReach * b, windup: W.windup * H2.windup, recover: W.recover * H2.recover }
}

/** BETA M358 s2: is this Hollow on its own (no live pack mate that walks; a flit counts its pack's flits too) */
export function h2Stray(c: Combat, h: Hollow): boolean {
  // alone in fact: no pack mate left, and no other Hollow of its walk on the keeper near it (two loose walkers are not two strays)
  return !c.hollows.some(q => q !== h && q.hp > 0 && (h.kind === 'floater' ? q.kind === 'floater' : q.kind !== 'floater')
    && ((!!h.pack && q.pack === h.pack) || (q.state !== 'wander' && Math.hypot(q.x - h.x, q.z - h.z) < H2.stray.aloneR)))
}
/** BETA M358 s2: a pooler's brood: the poolers on the keeper within `brood.groupR` of it (itself included) */
const brood = (c: Combat, h: Hollow) => c.hollows.filter(q => q.kind === 'pooler' && !q.form && q.hp > 0 && q.state !== 'wander' && Math.hypot(q.x - h.x, q.z - h.z) < H2.brood.groupR)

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
  if (!h.pack && h.kind !== 'pooler') return null
  // s2: a brood fans like a pack (poolers on the keeper near each other); a pack member never counts a pooler in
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
  if (h.kind === 'pooler' && !h.form) return { mx, mz, speed: chase * (d < H2.brood.surgeR ? H2.brood.surge : 1) }   // s2: a pooler skitters in from far off
  return { mx, mz, speed: chase * (d < H2.surgeR ? (walks(h) && h2Stray(c, h) ? H2.stray.surge : H2.surge) : 1) }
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
export const h2Flinch = (c: Combat, h: Hollow) => h.form === 'stalker' ? 1 : h.kind === 'pooler' && !h.form ? H2.brood.flinch : walks(h) && h2Stray(c, h) ? H2.stray.flinch * (h.form === 'warden' ? H2.fuse.wardenDial.stagger / H2.stray.flinch : 1) : 1   // s2: a pooler is plated (it flinches less)

/** BETA M358 s2: a stray walker does not stand still through its windup: it leans in at `stray.creep` x its chase (0 = it stands) */
export const h2Creep = (c: Combat, h: Hollow, chase: number) => walks(h) && h2Stray(c, h) ? chase * H2.stray.creep : 0

/** BETA M358 s2: a pooler keeps on the keeper out to its `forget` once it is on them (a stagger no longer drops it back to wandering),
 *  and (`wake`) one wandering within `brood.groupR` of a brood mate that is on the keeper wakes with it. s4: a crawler BIT does the
 *  same with its own kind, but near-sighted: it wakes only with a crawler mate it can see (`fuse.wakeR`) */
export function h2Brood(c: Combat, h: Hollow, d: number, forget: number, wake: boolean): boolean {
  const bit = h2Bit(c, h)
  if ((h.kind !== 'pooler' && !bit) || d >= forget) return false
  const R = bit ? H2.fuse.wakeR : H2.brood.groupR
  const mate = (q: Hollow) => bit ? isCrawler(q) && !q.form : q.kind === 'pooler'
  return !wake || c.hollows.some(q => q !== h && mate(q) && q.hp > 0 && q.state !== 'wander' && Math.hypot(q.x - h.x, q.z - h.z) < R)
}

/** BETA M358 s2: how many zips a flit makes before it holds (a lone flit: `stray.zips`); null = the build's own count */
export const h2Zips = (c: Combat, h: Hollow): number | null => h2Stray(c, h) ? H2.stray.zips : null

/** THE RISE. Starts it for a roused pack member left behind; returns true while the Hollow is sinking or rising (the caller
 *  skips its move, its lunge and its spit). `free` = may a body stand there. */
export function h2Rise(c: Combat, h: Hollow, tx: number, tz: number, d: number, ground: (x: number, z: number) => number, free: (x: number, z: number) => boolean, dt: number, rnd: () => number): boolean {
  if (h.rise === undefined) {
    if (!walks(h) || h.form === 'warden' || h.state !== 'chase') return false   // s3: a stalker walks, so it rises as a walker does (a warden is too heavy to)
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
