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
// PURE (no react, no three). Test: crucible-guards.test.ts.
import { GUARDS, type GuardId } from '../../play3d/puppet-guards'
import { hurtBody, BOT_GUN, type Arena } from './crucible-pvp'
import type { Crucible, CruciblePart } from './crucible-map'
import type { CrucibleBot } from './crucible-squads'
import type { AirlockState } from './crucible-airlock'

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

export type GuardMode = 'hold' | 'turned' | 'stood'
export interface Guard { id: GuardId; name: string; x: number; y: number; z: number; post: { x: number; z: number }; floorY: number; yaw: number; cd: number; body: CrucibleBot }
/** s13c: one of a guard's rounds, for the view (from the guard's gun to the body it fired on; hit = it landed on a body this client holds) */
export interface GuardShot { gi: number; x0: number; y0: number; z0: number; x1: number; y1: number; z1: number; at: number; hit: boolean }
export interface Throne { guards: Guard[]; mode: GuardMode; winner: number; doorOpen: boolean; most: number; shots: number; hits: number; turnedAt: number | null; now: number; fx: GuardShot[] }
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

export function newThrone(c: Pick<Crucible, 'parts' | 'floors'>): Throne {
  const floorY = c.floors[THRONE]?.y ?? 0
  const guards = guardPosts(c).map(p => {
    const g = GUARDS.find(s => s.id === p.id)!
    return { id: p.id, name: g.name, x: p.x, y: p.y, z: p.z, post: { x: p.x, z: p.z }, floorY, yaw: Math.PI, cd: GUARD_COOLDOWN * 0.5, body: guardBody(p.id, g.name, p.x, p.y, p.z) }
  })
  return { guards, mode: 'hold', winner: -1, doorOpen: false, most: 0, shots: 0, hits: 0, turnedAt: null, now: 0, fx: [] }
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
    if (t.mode === 'turned' && q) {
      const dx = q.x - g.x, dz = q.z - g.z, d = Math.hypot(dx, dz)
      g.yaw = Math.atan2(dx, dz)
      g.y = g.floorY   // off the plinth, onto the Throne's floor
      if (d > GUARD_STOP) { const s = Math.min(GUARD_SPEED * dt, d - GUARD_STOP); g.x += (dx / d) * s; g.z += (dz / d) * s }
    }
    g.body.x = g.x; g.body.y = g.y; g.body.z = g.z
    if (!q || g.cd > 0) { if (g.cd < 0) g.cd = 0; continue }
    const d = Math.hypot(q.x - g.x, q.z - g.z)
    if (t.mode === 'turned' && d > GUARD_RANGE) continue
    g.cd = GUARD_COOLDOWN; t.shots++
    g.yaw = Math.atan2(q.x - g.x, q.z - g.z)
    const shot: GuardShot = { gi, x0: g.x + Math.sin(g.yaw) * MUZZLE.out, y0: g.y + MUZZLE.up, z0: g.z + Math.cos(g.yaw) * MUZZLE.out, x1: q.x, y1: q.y + 1.2, z1: q.z, at: a.m.t, hit: false }
    t.fx.push(shot); if (t.fx.length > SHOT_FX_KEEP) t.fx.splice(0, t.fx.length - SHOT_FX_KEEP)
    if (!mine(q)) continue   // a match room: the client that holds that body runs its own guards' rounds on it (the round is still drawn)
    if (a.rng() < GUARD_HIT && hurtBody(a, g.body, q, GUARD_DMG, { kind: 'gun', id: BOT_GUN })) { t.hits++; shot.hit = true }
  }
}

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
