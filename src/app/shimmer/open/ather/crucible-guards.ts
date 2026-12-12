// BETA M493 s13: THE THRONE: the Three Puppet Guards, their turn, and the end of the match (plan s7: "Throne: the Three Puppet
// Guards graybox + wooden door + win/lose"; the prize orbs are the next slice).
// Canon (game/pyramid-zero.md › Level 3 + the Match Shape ruling 2026-08-03): the Guards are "the pressure that runs the clock"
// while the surviving squads eliminate each other beneath them; "not a boss you queue up to fight alone, the hazard the last teams
// must out-survive". Alex 12-08 Q5: when the Throne's time is up the Guards TURN on the survivors until one squad is left. The
// wooden Vault door opens only when one squad is left (the last team standing is decided in the Throne).
// Names + formation are play3d's puppet-guards.ts (canon transcribed there): SEREN holds the centre, CADE and WREN the flanks; they
// stand on the s3 plinths before the throne.
// Mine (Jin's: count, placement, stats, AI): before the turn each guard HOLDS its plinth and fires on any body that comes within
// HOLD_R of it (wears players down, guards the throne); after the turn it leaves the plinth and hunts the nearest standing body on
// the Throne. Constructs: no health this slice (the hazard, not a boss). Their blows go through the arena's own path (hurtBody),
// so a keeper's 40% skin rule and a bot's skin apply like any other round. A match room: every client runs the guards against the
// bodies it holds (no relay words); their walk is the same pure step on every client, the targets are not (graybox, said in the report).
// ★ s14 (Alex 12-12 + Magii's brief CANON/design-briefs/puppet-guards.md 1e5e68d): THE TURN, RULED: the Throne hall is lined with
// suits of grey manalic armour standing EMPTY on stands; as the final round begins (the Throne's time spent) suits WAKE AT RANDOM and
// step off to fight. No red anywhere (colour = soul frequency, never a mood light). WEAPONS (Alex verbatim: "the guards are all using
// a range of the same weapons the player uses but without sigils"): the Three and the suits carry RANGE_GUNS guns, sigil-free; a
// suit's round trails no colour. HIT TELL: a hit flakes a Guard's colour to grey (the same grey stuff as the suits, under the surface).
// Mine (build): 14 suits (one inside each colonnade pillar + one in each gap), 10 of them wake, one by one at seeded random times over
// WAKE_WINDOW game s after the turn (the other 4 stay empty: you never know which one will move); a suit wakes in WAKE_S (it lifts
// off its stand, turns, steps down), then hunts like a turned Guard; a woken suit can be put down (SUIT_HP, keeper rounds only); the
// Three stay unkillable (canon: out-survive). Guns + reach: Seren the Backbone (planted, mid range), Cade the Roar (close, greedy),
// Wren the Lance (watching from far); the suits cycle Repeater / Spitter / Backbone / Roar / Lance. A construct fires at
// CONSTRUCT_PACE x the gun's own cycle (an AI, not a held trigger), its damage the gun's at the keeper scale (as arenaRound).
// PURE (no react, no three). Test: crucible-guards.test.ts.
import { GUARDS, type GuardId } from '../../play3d/puppet-guards'
import { hurtBody, BOT_GUN, type Arena } from './crucible-pvp'
import type { Crucible, CruciblePart } from './crucible-map'
import type { CrucibleBot } from './crucible-squads'
import type { AirlockState } from './crucible-airlock'
import { RANGE_GUNS, M245_HOLLOW_SCALE } from '../shared/gunplay'

export const THRONE = 2, VAULT = 3
export const HOLD_R = 22          // m from its plinth: a body this close to a holding guard is fired on
export const GUARD_RANGE = 28     // m: a turned guard fires at its quarry within this
export const GUARD_STOP = 9       // m: ... and walks no closer than this
export const GUARD_SPEED = 3.4    // m/s (a turned guard's walk; slower than a keeper's jog: out-survivable)
export const GUARD_DMG = 8        // a guard's round, raw (a bot's is 6)
export const GUARD_COOLDOWN = 1.3 // s between a guard's rounds
export const GUARD_HIT = 0.6      // chance a round lands (flat: they are good shots)
export const SHOT_FX_S = 0.45     // game s a guard's round stays drawn (s13c: muzzle flash + tracer + a flash where it lands)
export const SHOT_FX_KEEP = 12    // the most rounds kept for drawing (3 guards x 1.3 s cooldown: never more than ~3 live at once)
export const TURN_CUE_S = 5       // game s the turn's cue stands on the screen after the guards turn (s13c)
// ── s14: the guns (player guns, no sigils), the suits, the flake ──
export const CONSTRUCT_PACE = 4   // a construct fires at this x its gun's own cycle (the gun's fireCd + its burst)
export const CONSTRUCT_CD_MIN = 1.0
export const HIT_NEAR = 0.8, HIT_FAR = 0.35   // chance a construct's round lands, at 0 m and at its gun's reach (straight line between)
/** m: how far each gun's construct engages (build; the gun's real round flies further) */
export const GUN_REACH: Record<string, number> = { repeater: 28, spitter: 22, backbone: 34, roar: 12, lance: 45 }
export const THREE_GUNS: Record<GuardId, string> = { seren: 'backbone', cade: 'roar', wren: 'lance' }
export const SUIT_GUNS = ['repeater', 'spitter', 'backbone', 'roar', 'lance'] as const
export const SUIT_WAKES = 10      // of the suits, how many wake (the rest stay empty on their stands)
export const WAKE_MIN = 1.5, WAKE_WINDOW = 45   // game s after the turn: the first suit wakes no sooner than WAKE_MIN, the last by WAKE_WINDOW
export const WAKE_S = 1.5         // game s a suit takes to wake (lift, turn, step down); it does not fire until awake
export const SUIT_HP = 40         // a woken suit's health (keeper scale): a keeper can put one down; the Three are never put down
export const SUIT_SPEED = 3.0
export const FLAKE_STEP = 0.12, FLAKE_MAX = 0.9   // each hit flakes this much of a Guard's colour to grey (cumulative, capped)
export const WOUND_KEEP = 64                       // s14b: the most hit points a Guard keeps (each one a wound on the figure)
export const CHIP_S = 0.8, CHIP_KEEP = 16         // game s a hit's grey chips fly; the most kept for drawing
/** the round colours (s14; Magii 7d5f1de puppet-guards.md): a suit's round trails NO colour (dead grey); the Three's soul-frequency is
 *  unpinned, so their rounds use the AMBER of their walls as the placeholder. (Barriers stay the Guards' magic; guns are ADDED.) */
//  s14c (review s14b: the grey #a7a7a7 vanished against the grey hall): no colour = no HUE, not dark: a pale neutral grey-white, drawn
//  with a dark ink edge (crucible-view) so it reads on the pale stone.
export const ROUND_COL = { suit: '#e6e6e6', three: '#f2a93b' } as const
export interface ConstructGun { id: string; sigils: null; dmg: number; burst: number; cd: number; reach: number; stop: number }
/** a player gun as a construct carries it: its own damage (keeper scale, every pellet), its burst, NO sigils */
export function constructGun(id: string): ConstructGun {
  const g = RANGE_GUNS.find(r => r.id === id)
  if (!g) throw new Error(`crucible-guards: no player gun '${id}'`)
  const reach = GUN_REACH[id] ?? 24
  return { id, sigils: null, dmg: (g.damage * Math.max(1, g.pellets)) / M245_HOLLOW_SCALE, burst: Math.max(1, g.burst),
    cd: Math.max(CONSTRUCT_CD_MIN, (g.fireCd + (Math.max(1, g.burst) - 1) * g.burstGap) * CONSTRUCT_PACE), reach, stop: Math.min(GUARD_STOP, reach * 0.6) }
}
export type SuitPhase = 'asleep' | 'waking' | 'awake' | 'down'
export interface Suit { i: number; stand: { x: number; y: number; z: number }; standYaw: number; x: number; y: number; z: number; yaw: number; phase: SuitPhase
  wakeIn: number | null; wokeAt: number | null; cd: number; gun: ConstructGun; hp: number; body: CrucibleBot
  /** s14c: the point it aims at (its quarry's chest; null = none) and the game time of its last round (the view's aim pose + recoil) */
  aim: Aim | null; firedAt: number }
/** s14c: a construct's aim point (world) */
export interface Aim { x: number; y: number; z: number }
/** s14c: a holding Guard keeps its gun up this long after its last round (game s), then drops back to its canon stance */
export const AIM_HOLD = 2.5
/** s14c: the aim point on a body: its chest */
export const AIM_UP = 1.2
export interface Chip { x: number; y: number; z: number; at: number; three: boolean }

export type GuardMode = 'hold' | 'turned' | 'stood'
export interface Guard { id: GuardId; name: string; x: number; y: number; z: number; post: { x: number; z: number }; floorY: number; yaw: number; cd: number; body: CrucibleBot; gun: ConstructGun; flake: number; hitsTaken: number
  /** s14b: where each hit landed (world, newest last, the last WOUND_KEEP): the view grows a grey wound there (puppet-guards addHit) */
  wounds: { x: number; y: number; z: number }[]; aim: Aim | null; firedAt: number }
/** s13c: one of a guard's rounds, for the view (from the guard's gun to the body it fired on; hit = it landed on a body this client holds) */
export interface GuardShot { gi: number; si: number; gun: string; x0: number; y0: number; z0: number; x1: number; y1: number; z1: number; at: number; hit: boolean }
export interface Throne { guards: Guard[]; suits: Suit[]; mode: GuardMode; winner: number; doorOpen: boolean; most: number; shots: number; hits: number; turnedAt: number | null; now: number; fx: GuardShot[]; chips: Chip[]; struck: number }
/** the rounds still drawn at match time `now` (newest last) */
export const liveShots = (t: Throne, now = t.now) => t.fx.filter(f => now - f.at >= 0 && now - f.at < SHOT_FX_S)
/** s13c: is the turn's cue up (the guards turned within TURN_CUE_S game s, and the match is not decided)? */
export const turnCueOn = (t: Throne) => t.mode === 'turned' && t.turnedAt !== null && t.now - t.turnedAt < TURN_CUE_S
/** the guard's gun: its chest height, 0.7 m out in front (the capsule's centre is 1.55 m up) */
export const MUZZLE = { up: 1.9, out: 0.7 }

/** the three plinths before the throne (crucible-map.ts s3), west to east: CADE (flank), SEREN (centre), WREN (flank) */
export function guardPosts(c: Pick<Crucible, 'parts'>): { id: GuardId; x: number; y: number; z: number }[] {
  const pl = c.parts.filter(p => p.kind === 'plinth').sort((a, b) => a.x0 - b.x0)
  const order: GuardId[] = ['cade', 'seren', 'wren']
  return pl.slice(0, 3).map((p, i) => ({ id: order[i], x: (p.x0 + p.x1) / 2, y: p.y1, z: (p.z0 + p.z1) / 2 }))
}

/** a guard as a body the arena understands (squad -1: every squad's foe; never in the match's roster, never hunted, never drawn as a bot) */
const guardBody = (id: GuardId, name: string, x: number, y: number, z: number): CrucibleBot => ({
  id: `guard-${id}`, name, bot: true, squad: -1, chamber: -1, member: 0, x, y, z, yaw: 0, sx: x, sz: z, walked: 0, level: THRONE,
  mode: 'wait', ri: 0, leg: [], li: 0, legsLeft: 0, climbed: 0, wait: 0, rng: () => 0, hunted: 0 })

export function newThrone(c: Pick<Crucible, 'parts' | 'floors'> & { seed?: string }): Throne {
  const floorY = c.floors[THRONE]?.y ?? 0
  const guards = guardPosts(c).map(p => {
    const g = GUARDS.find(s => s.id === p.id)!
    return { id: p.id, name: g.name, x: p.x, y: p.y, z: p.z, post: { x: p.x, z: p.z }, floorY, yaw: Math.PI, cd: GUARD_COOLDOWN * 0.5, body: guardBody(p.id, g.name, p.x, p.y, p.z),
      gun: constructGun(THREE_GUNS[p.id]), flake: 0, hitsTaken: 0, wounds: [], aim: null, firedAt: -1e9 }
  })
  return { guards, suits: newSuits(c), mode: 'hold', winner: -1, doorOpen: false, most: 0, shots: 0, hits: 0, turnedAt: null, now: 0, fx: [], chips: [], struck: 0 }
}

/** s14: where the suits stand: one just inside each colonnade pillar (toward the hall's centre line) + one in each gap between two
 *  pillars on a side; each faces across the hall. West side first, south to north. */
export function suitStands(c: Pick<Crucible, 'parts' | 'floors'>): { x: number; y: number; z: number; yaw: number }[] {
  const f = c.floors[THRONE]; if (!f) return []
  const cx = (f.x0 + f.x1) / 2, y = f.y
  const pil = c.parts.filter(p => p.kind === 'pillar' && p.level === THRONE).map(p => ({ x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2 }))
  const out: { x: number; y: number; z: number; yaw: number }[] = []
  for (const side of [-1, 1]) {
    const col = pil.filter(p => Math.sign(p.x - cx) === side).sort((a, b) => b.z - a.z)
    const yaw = side < 0 ? Math.PI / 2 : -Math.PI / 2   // facing the centre line
    col.forEach((p, k) => {
      out.push({ x: p.x - side * 2.6, y, z: p.z, yaw })
      const n = col[k + 1]; if (n) out.push({ x: p.x - side * 1.2, y, z: (p.z + n.z) / 2, yaw })
    })
  }
  return out
}

/** a small seeded rng (mulberry32): every client of a match room picks the same suits and the same wake times */
export function seeded(seed: number) {
  let a = seed >>> 0
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

/** s14: the suits, asleep on their stands; SUIT_WAKES of them get a wake time (game s after the turn), seeded random, the rest none */
export function newSuits(c: Pick<Crucible, 'parts' | 'floors'> & { seed?: string }): Suit[] {
  const st = suitStands(c), rng = seeded([...`${c.seed ?? ''}:suits`].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619), 2166136261))
  const order = st.map((_, i) => i)
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [order[i], order[j]] = [order[j], order[i]] }
  const wakers = new Set(order.slice(0, Math.min(SUIT_WAKES, st.length)))
  return st.map((p, i) => ({ i, stand: { x: p.x, y: p.y, z: p.z }, standYaw: p.yaw, x: p.x, y: p.y, z: p.z, yaw: p.yaw, phase: 'asleep' as SuitPhase,
    wakeIn: wakers.has(i) ? WAKE_MIN + rng() * (WAKE_WINDOW - WAKE_MIN) : null, wokeAt: null, cd: 0, gun: constructGun(SUIT_GUNS[i % SUIT_GUNS.length]), hp: SUIT_HP, aim: null, firedAt: -1e9,
    body: guardBody('seren', 'suit', p.x, p.y, p.z) })).map(s => { s.body.id = `suit-${s.i}`; return s })
}

/** the squads with a standing body (keepers + bots), ascending */
export function squadsStanding(bots: CrucibleBot[]): number[] {
  const s = new Set<number>()
  for (const b of bots) if (!b.down && b.squad >= 0) s.add(b.squad)
  return [...s].sort((x, y) => x - y)
}

/** has the Throne's time run out? (its window spent: crucible-phases' 'sealed', which never seals the Throne: SEALS[2] = false) */
export const throneSpent = (st: AirlockState | null) => !!st && st.floors[THRONE]?.phase === 'sealed'

/** My result: 'won' = my squad is the last standing (even if I fell); 'out' = I am down and it is not decided my way; 'on' = playing. */
export type MyResult = 'on' | 'won' | 'out'
export function myResult(t: Throne, me: CrucibleBot | null): MyResult {
  if (!me) return 'on'
  if (t.winner >= 0) return t.winner === me.squad ? 'won' : 'out'
  return me.down ? 'out' : 'on'
}

/**
 * One game step of the Throne. `st` = the airlock clock (null = no clock: the Guards hold forever, the match still ends on the last
 * squad). `mine(b)` = does this client hold that body (solo: every body). Order: the match's end first (one squad left = the winner,
 * the Guards stand down, the door opens), then the turn (time spent + 2 or more squads), then each guard moves and fires.
 */
export function stepThrone(t: Throne, a: Arena, dt: number, st: AirlockState | null, mine: (b: CrucibleBot) => boolean = () => true) {
  t.now = a.m.t
  const left = squadsStanding(a.m.bots)
  t.most = Math.max(t.most, left.length)
  // a match of one squad (a test page) is never 'won': the end needs a field that was there to thin
  if (t.winner < 0 && left.length === 1 && t.most >= 2) { t.winner = left[0]; t.mode = 'stood'; t.doorOpen = true }
  if (t.mode === 'stood') return
  if (t.mode === 'hold' && throneSpent(st) && left.length >= 2) { t.mode = 'turned'; t.turnedAt = a.m.t }
  for (const [gi, g] of t.guards.entries()) {
    g.cd -= dt
    const q = quarry(t, g, a.m.bots)
    // s14c: a turned Guard aims at its quarry the whole hunt; a holding one only while it fires (AIM_HOLD after its last round)
    g.aim = t.mode === 'turned' ? (q ? aimAt(q) : null) : (t.now - g.firedAt < AIM_HOLD ? g.aim : null)
    if (t.mode === 'turned' && q) {
      g.y = g.floorY   // off the plinth, onto the Throne's floor
      walkAt(g, q, GUARD_SPEED, g.gun.stop, dt)
    }
    g.body.x = g.x; g.body.y = g.y; g.body.z = g.z
    if (!q || g.cd > 0) { if (g.cd < 0) g.cd = 0; continue }
    const d = Math.hypot(q.x - g.x, q.z - g.z)
    if (t.mode === 'turned' && d > g.gun.reach) continue
    fire(t, a, g, g.gun, q, gi, -1, mine, t.mode === 'hold' ? HOLD_R : g.gun.reach)
  }
  // s14: THE SUITS. Asleep until the turn; then each with a wake time wakes at turnedAt + wakeIn (WAKE_S: lift, turn, step down), then hunts.
  if (t.mode !== 'turned' || t.turnedAt === null) return
  for (const u of t.suits) {
    if (u.phase === 'down') continue
    if (u.phase === 'asleep') { if (u.wakeIn !== null && t.now - t.turnedAt >= u.wakeIn) { u.phase = 'waking'; u.wokeAt = t.now; u.cd = u.gun.cd * 0.5 } else continue }
    const q = quarryOf(u, a.m.bots, Infinity)
    u.aim = q ? aimAt(q) : null   // s14c: a suit lifts its gun at its quarry as it wakes, and keeps it up while it hunts
    if (u.phase === 'waking') {
      if (q) u.yaw = Math.atan2(q.x - u.x, q.z - u.z)
      if (t.now - u.wokeAt! >= WAKE_S) { u.phase = 'awake'; u.x = u.stand.x + Math.sin(u.standYaw) * 1.4; u.z = u.stand.z + Math.cos(u.standYaw) * 1.4 }
      u.body.x = u.x; u.body.y = u.y; u.body.z = u.z
      continue
    }
    u.cd -= dt
    if (q) walkAt(u, q, SUIT_SPEED, u.gun.stop, dt)
    u.body.x = u.x; u.body.y = u.y; u.body.z = u.z
    if (!q || u.cd > 0) { if (u.cd < 0) u.cd = 0; continue }
    if (Math.hypot(q.x - u.x, q.z - u.z) > u.gun.reach) continue
    fire(t, a, u, u.gun, q, -1, u.i, mine, u.gun.reach)
  }
}

/** s14c: where a construct aims on a body (its chest) */
export const aimAt = (q: { x: number; y: number; z: number }): Aim => ({ x: q.x, y: q.y + AIM_UP, z: q.z })

/** walk a construct toward its quarry, stopping `stop` m short; it faces the quarry */
function walkAt(g: { x: number; z: number; yaw: number }, q: CrucibleBot, speed: number, stop: number, dt: number) {
  const dx = q.x - g.x, dz = q.z - g.z, d = Math.hypot(dx, dz)
  g.yaw = Math.atan2(dx, dz)
  if (d > stop) { const s = Math.min(speed * dt, d - stop); g.x += (dx / d) * s; g.z += (dz / d) * s }
}

/** one trigger pull of a construct's gun at q: the gun's burst, each round drawn (GuardShot), each landing at HIT_NEAR..HIT_FAR by range */
function fire(t: Throne, a: Arena, g: { x: number; y: number; z: number; yaw: number; cd: number; body: CrucibleBot; aim: Aim | null; firedAt: number }, gun: ConstructGun, q: CrucibleBot,
  gi: number, si: number, mine: (b: CrucibleBot) => boolean, reach: number) {
  g.cd = gun.cd; g.aim = aimAt(q); g.firedAt = a.m.t
  g.yaw = Math.atan2(q.x - g.x, q.z - g.z)
  const d = Math.hypot(q.x - g.x, q.z - g.z), p = HIT_NEAR + (HIT_FAR - HIT_NEAR) * Math.min(1, d / Math.max(1, reach))
  for (let k = 0; k < gun.burst; k++) {
    t.shots++
    const shot: GuardShot = { gi, si, gun: gun.id, x0: g.x + Math.sin(g.yaw) * MUZZLE.out, y0: g.y + MUZZLE.up, z0: g.z + Math.cos(g.yaw) * MUZZLE.out, x1: q.x, y1: q.y + AIM_UP, z1: q.z, at: a.m.t, hit: false }
    t.fx.push(shot); if (t.fx.length > SHOT_FX_KEEP) t.fx.splice(0, t.fx.length - SHOT_FX_KEEP)
    if (!mine(q)) continue   // a match room: the client that holds that body runs its own guards' rounds on it (the round is still drawn)
    if (a.rng() < p && hurtBody(a, g.body, q, gun.dmg, { kind: 'gun', id: gun.id })) { t.hits++; shot.hit = true }
  }
}

/** the nearest standing body on the Throne to a construct within `r` m (ties on roster order) */
function quarryOf(g: { x: number; z: number }, bots: CrucibleBot[], r: number): CrucibleBot | null {
  let best: CrucibleBot | null = null, bd = r * r
  for (const b of bots) {
    if (b.down || b.squad < 0 || b.level !== THRONE) continue
    const d = (b.x - g.x) ** 2 + (b.z - g.z) ** 2
    if (d < bd) { bd = d; best = b }
  }
  return best
}

/** construct body spheres (feet-relative y, radius): a round crossing one stops on the construct (a capsule-ish human shape) */
const C_SPHERES = [{ y: 0.55, r: 0.45 }, { y: 1.15, r: 0.5 }, { y: 1.65, r: 0.42 }]
/**
 * s14: MY keeper's round a -> b against the constructs (the Three + the suits that stand): t along the step of the first one it meets,
 * or null. A hit on one of the Three FLAKES its colour toward grey (FLAKE_STEP, cumulative, capped) and throws grey chips; a hit on
 * a woken suit takes `dmg` off its SUIT_HP (0 = down: it falls, it is out); an asleep suit is empty armour: the round stops, nothing more.
 */
export function constructHit(t: Throne, ax: number, ay: number, az: number, bx: number, by: number, bz: number, dmg: number): number | null {
  if (t.mode === 'stood') return null
  let best: { t: number; g?: Guard; u?: Suit } | null = null
  const dx = bx - ax, dy = by - ay, dz = bz - az, L = dx * dx + dy * dy + dz * dz
  if (!(L > 0)) return null
  const test = (x: number, y: number, z: number) => {
    let bt: number | null = null
    for (const s of C_SPHERES) {
      const px = x, py = y + s.y, pz = z
      const tt = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / L))
      const qx = ax + dx * tt - px, qy = ay + dy * tt - py, qz = az + dz * tt - pz
      if (qx * qx + qy * qy + qz * qz < s.r * s.r && (bt === null || tt < bt)) bt = tt
    }
    return bt
  }
  for (const g of t.guards) { const tt = test(g.x, g.y, g.z); if (tt !== null && (!best || tt < best.t)) best = { t: tt, g } }
  for (const u of t.suits) { if (u.phase === 'down') continue; const tt = test(u.x, u.y + (u.phase === 'asleep' ? SUIT_STAND_H : 0), u.z); if (tt !== null && (!best || tt < best.t)) best = { t: tt, u } }
  if (!best) return null
  const hx = ax + dx * best.t, hy = ay + dy * best.t, hz = az + dz * best.t
  t.struck++
  if (best.g) { best.g.hitsTaken++; best.g.flake = Math.min(FLAKE_MAX, best.g.flake + FLAKE_STEP); best.g.wounds.push({ x: hx, y: hy, z: hz }); if (best.g.wounds.length > WOUND_KEEP) best.g.wounds.shift(); t.chips.push({ x: hx, y: hy, z: hz, at: t.now, three: true }) }
  else if (best.u) {
    t.chips.push({ x: hx, y: hy, z: hz, at: t.now, three: false })
    if (best.u.phase !== 'asleep') { best.u.hp -= dmg; if (best.u.hp <= 0) { best.u.hp = 0; best.u.phase = 'down' } }
  }
  if (t.chips.length > CHIP_KEEP) t.chips.splice(0, t.chips.length - CHIP_KEEP)
  return best.t
}
/** m: a suit's stand (it sits on it while asleep) */
export const SUIT_STAND_H = 0.22   // s14b: the suit glb's stand (public/open/guards/suit.glb, the suit node at 0.22)
/** the chips still flying at match time `now` */
export const liveChips = (t: Throne, now = t.now) => t.chips.filter(ch => now - ch.at >= 0 && now - ch.at < CHIP_S)

/** a guard's quarry: holding = the nearest standing body on the Throne within HOLD_R of its PLINTH; turned = the nearest standing
 *  body on the Throne (any distance). Ties on roster order (deterministic). */
export function quarry(t: Throne, g: Guard, bots: CrucibleBot[]): CrucibleBot | null {
  let best: CrucibleBot | null = null, bd = Infinity
  for (const b of bots) {
    if (b.down || b.squad < 0 || b.level !== THRONE) continue
    if (t.mode === 'hold' && Math.hypot(b.x - g.post.x, b.z - g.post.z) > HOLD_R) continue
    const d = (b.x - g.x) ** 2 + (b.z - g.z) ** 2
    if (d < bd) { bd = d; best = b }
  }
  return best
}

/** the wooden Vault door part (crucible-map.ts s3 'vaultdoor') */
export const vaultDoor = (c: Pick<Crucible, 'parts'>): CruciblePart | undefined => c.parts.find(p => p.kind === 'vaultdoor')

/** open the wooden door in the map (crucible-map's solids() skips an opened part); true = it changed */
export function openDoor(c: Pick<Crucible, 'parts' | 'opened'>): boolean {
  const d = vaultDoor(c); if (!d || c.opened.has(d)) return false
  c.opened.add(d); return true
}

// ── the live Throne (the status line reads it; crucible-view.tsx sets it while the squads are mounted) ──
let live: { t: Throne; me: () => CrucibleBot | null } | null = null
export const throneLive = () => live
export function setThroneLive(v: typeof live) { live = v }
/** CRU_RESULT_UI: lark 12-12b SIGNED (Magii 2fb708c, CANON/game/shimmer-lines-batch-2026-12-12b.md rows 1 + 2); '' while the match is on */
export const RESULT_WORDS: Record<MyResult, string> = { on: '', won: 'last team standing', out: 'out' }
export const liveResultLine = () => (live ? RESULT_WORDS[myResult(live.t, live.me())] : '')
