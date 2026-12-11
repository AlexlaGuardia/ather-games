// BETA M493 s4: BOTS on the ruled climb (Alex 12-08: first test = 4 squads of 4, bots fill the seats).
//
// The roster is play3d's (crucible-bots.ts fillRoster, deterministic, syllable names: no canon name is ever worn by a bot), here
// in the 4 x 4 format. Each squad is set down on its own chamber's middle team pad (the pinwheel: chamber k owns side k's doors),
// the human's squad on the chamber of the keeper's own pad. The brain is deliberately small and PURE (no three, no Math.random):
//
//   climb  walk the squad's climbRoute (crucible-map.ts: pad -> centre -> a City stair -> Dawn -> Throne -> the Vault's door),
//          members in a column (a short stagger each), so a squad moves as one;
//   roam   on arriving on a floor, a few seeded legs out from the arrival point and back the same way (a leg is a walkGrid path,
//          so a bot never leaves the free cells), then on up;
//   hunt   a roam leg aims at the nearest body of ANOTHER squad on the same floor when one is in range (stopping short of it).
//          The damage is s5's (crucible-pvp.ts). On the Vault (the end of the route) they roam.
//
// Everything is stepped by game dt (the caller caps it like the walker does), so a slow box sees the same climb, only slower.
import { walkPath, pullPath, type Crucible, type CruciblePoint, type ClimbRoute, type WalkGrid } from './crucible-map'
import { fillRoster, type HumanEntry, type Roster } from '../../play3d/crucible-bots'

export const SQUADS = 4
export const SQUAD = 4
export const BOT_SPEED = 4.2      // m/s on the floor (a keeper's jog, graybox)
export const STAIR_SPEED = 2.6    // m/s along a flight (horizontal + rise together)
export const STAGGER_S = 0.7      // member m starts m * this after the squad
export const ROAM_LEGS = [1, 2] as const   // legs per floor (seeded within)
export const ROAM_R = 26          // a roam leg's reach from where it starts (m)
export const HUNT_R = 40          // a body of another squad on the floor within this = the leg aims at it
export const HUNT_STOP = 6        // ... and stops this short of it
export const MID_DOOR = 2         // the middle of a side's 5 doors

export type BotMode = 'wait' | 'climb' | 'roam'
export interface CrucibleBot {
  id: string; name: string; bot: boolean; squad: number; chamber: number; member: number
  x: number; y: number; z: number; yaw: number
  /** where it was set down (its pad corner) */
  sx: number; sz: number
  /** metres walked (the odometer the prod check reads) */
  walked: number
  level: number
  mode: BotMode
  /** the climb route index reached (route.pts) */
  ri: number
  /** the current roam leg (out then back), and where on it */
  leg: CruciblePoint[]; li: number
  legsLeft: number
  /** stair flights finished (a body that has climbed at least one stair has climbed >= 1) */
  climbed: number
  wait: number
  rng: () => number
  hunted: number
  /** M493 s5: out of the match (its hp reached 0 in crucible-pvp.ts): never stepped, never hunted, not drawn */
  down?: boolean
}
export interface SquadMatch { roster: Roster; bots: CrucibleBot[]; routes: ClimbRoute[]; grids: WalkGrid[]; seed: number; t: number }

/** &squads=N (1..4) asked with ?crucible=1; 0 = no bots (the s3 page) */
export const crucibleSquads = (search: string) => {
  const q = new URLSearchParams(search).get('squads')
  if (q === null) return 0
  const n = Number(q); return Number.isInteger(n) && n >= 1 && n <= SQUADS ? n : 0
}

/** xorshift32, seeded per body (never Math.random: every client builds the same match from the seed) */
function rng(seed: number): () => number {
  let s = (seed | 0) || 0x9e3779b9
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 0x100000000 }
}

/** the four corners of a team pad a squad of 4 stands on (1.2 m in from its centre, the pad is 5 m) */
export const SLOT = [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]] as const

/**
 * Seat the match: `squads` squads of 4 (humans first, bots fill), each on its chamber's middle pad. The human's squad (squad 0 when
 * there is one) goes to `humanChamber`; the rest follow round the pinwheel. Humans get a body record too (bot=false, never stepped):
 * the page's keeper IS that body. `routes[squad]` = the squad's climb from its pad.
 */
export function seatMatch(c: Crucible, grids: WalkGrid[], climb: (pad: number) => ClimbRoute | null, squads: number,
  humans: HumanEntry[], humanChamber = 0, seed = 493): SquadMatch {
  const roster = fillRoster(humans, seed, { entrances: squads, squadSize: SQUAD })
  const routes: ClimbRoute[] = [], bots: CrucibleBot[] = []
  roster.squads.forEach((sq, k) => {
    const chamber = (humanChamber + k) % 4
    const pad = c.pads[chamber * 5 + MID_DOOR]
    const r = climb(pad.id)
    if (!r) throw new Error(`crucible-squads: pad ${pad.id} has no climb`)
    routes.push(r)
    sq.members.forEach((m, j) => {
      const [ox, oz] = SLOT[j % SLOT.length]
      bots.push({ id: m.id, name: m.name, bot: m.bot, squad: k, chamber, member: j,
        x: pad.x + ox, y: pad.y, z: pad.z + oz, sx: pad.x + ox, sz: pad.z + oz, walked: 0, yaw: pad.yaw, level: 0, mode: 'wait', ri: 0, leg: [], li: 0,
        legsLeft: 0, climbed: 0, wait: j * STAGGER_S, rng: rng(seed * 7919 + k * 131 + j * 17 + 1), hunted: 0 })
    })
  })
  return { roster, bots, routes, grids, seed, t: 0 }
}

/** a body of another squad on the same floor within HUNT_R (nearest; ties break on order, so it is deterministic) */
export function huntTarget(b: CrucibleBot, all: CrucibleBot[]): CrucibleBot | null {
  let best: CrucibleBot | null = null, bd = HUNT_R * HUNT_R
  for (const o of all) {
    if (o === b || o.down || o.squad === b.squad || o.level !== b.level) continue
    const d = (o.x - b.x) ** 2 + (o.z - b.z) ** 2
    if (d < bd) { bd = d; best = o }
  }
  return best
}

/** a roam leg from where the bot stands: out (to a hunted body or a seeded point) and back the same way. [] = no leg found. */
export function roamLeg(b: CrucibleBot, g: WalkGrid, all: CrucibleBot[]): CruciblePoint[] {
  const from = { x: b.x, z: b.z }
  const prey = huntTarget(b, all)
  let cells: number[] | null = null
  if (prey) { cells = walkPath(g, from, prey, HUNT_STOP); if (cells) b.hunted++ }
  for (let tries = 0; !cells && tries < 4; tries++) {
    const a = b.rng() * Math.PI * 2, d = ROAM_R * (0.4 + 0.6 * b.rng())
    cells = walkPath(g, from, { x: b.x + Math.cos(a) * d, z: b.z + Math.sin(a) * d }, 3)
  }
  if (!cells || cells.length < 2) return []
  const out = pullPath(g, cells).map(p => ({ x: p.x, y: g.y, z: p.z }))
  out[0] = { x: b.x, y: g.y, z: b.z }
  return [...out, ...out.slice(0, -1).reverse()]
}

/** move toward p at speed; true = reached it this step (rest of the step is dropped: one waypoint per call is plenty at 0.1 s) */
function moveTo(b: CrucibleBot, p: CruciblePoint, v: number, dt: number): boolean {
  const dx = p.x - b.x, dy = p.y - b.y, dz = p.z - b.z, h = Math.hypot(dx, dz), L = Math.hypot(h, dy), s = v * dt
  if (h > 1e-3) b.yaw = Math.atan2(dx, dz)
  if (L <= s) { b.walked += L; b.x = p.x; b.y = p.y; b.z = p.z; return true }
  b.walked += s
  b.x += (dx / L) * s; b.y += (dy / L) * s; b.z += (dz / L) * s
  return false
}

function startRoam(b: CrucibleBot) {
  b.mode = 'roam'; b.leg = []; b.li = 0
  b.legsLeft = ROAM_LEGS[0] + Math.floor(b.rng() * (ROAM_LEGS[1] - ROAM_LEGS[0] + 1))
}

/** One game step for every bot (humans are skipped: they have a player). dt in game seconds (the caller caps it). */
/** `runs` (BETA M493 s6, a match room): only the bots this client runs are stepped; the rest move by their runner's snapshots */
/** `canClimb` (BETA M493 s12, the airlock clock): false for a floor whose airlocks are shut = a bot at the foot of that floor's stair
 *  does not start up it (it roams the sealed floor instead; the pressure is crucible-pvp.ts pressureStep's) */
export function stepSquads(m: SquadMatch, dt: number, runs?: (b: CrucibleBot) => boolean, canClimb?: (level: number) => boolean): void {
  m.t += dt
  for (const b of m.bots) {
    if (!b.bot || b.down || (runs && !runs(b))) continue
    const r = m.routes[b.squad]
    // off the pad: roam the City first, like every other floor
    if (b.mode === 'wait') { b.wait -= dt; if (b.wait <= 0) startRoam(b); continue }
    if (b.mode === 'roam') {
      if (b.li >= b.leg.length) {
        if (b.legsLeft > 0) { b.legsLeft--; b.leg = roamLeg(b, m.grids[b.level], m.bots); b.li = 0; if (b.leg.length) continue }
        // legs done: back on the climb (the route's next point is where the roaming started), unless the route is over
        b.mode = b.ri >= r.pts.length - 1 ? 'roam' : 'climb'
        if (b.mode === 'roam') b.legsLeft = 1
        continue
      }
      if (moveTo(b, b.leg[b.li], BOT_SPEED, dt)) b.li++
      continue
    }
    // climb: the next route point; a point off this floor's y = a stair flight
    const p = r.pts[Math.min(b.ri + 1, r.pts.length - 1)]
    const onStair = Math.abs(p.y - b.y) > 0.05 || Math.abs(r.pts[b.ri].y - p.y) > 0.05
    // s12: at the foot of a flight (still on the floor's y) of a sealed floor: no way up, roam instead
    if (onStair && canClimb && Math.abs(b.y - m.grids[b.level].y) < 0.05 && !canClimb(b.level)) { startRoam(b); b.legsLeft = 1; continue }
    if (!moveTo(b, p, onStair ? STAIR_SPEED : BOT_SPEED, dt)) continue
    b.ri++
    const land = r.landings.find(l => l.idx === b.ri)
    if (land) {
      b.level = land.level
      if (land.stair >= 0) b.climbed++
      startRoam(b)
    }
  }
}

/** a read for the probe and the test */
export function squadSummary(m: SquadMatch) {
  return {
    t: m.t, bodies: m.bots.length, bots: m.bots.filter(b => b.bot).length, humans: m.bots.filter(b => !b.bot).length,
    climbed: m.bots.filter(b => b.climbed > 0).length, maxLevel: Math.max(...m.bots.map(b => b.level)),
    hunted: m.bots.reduce((a, b) => a + b.hunted, 0),
    bodiesAt: m.bots.map(b => ({ id: b.id, bot: b.bot, squad: b.squad, chamber: b.chamber, sx: b.sx, sz: b.sz, walked: b.walked, x: b.x, y: b.y, z: b.z, level: b.level, mode: b.mode, climbed: b.climbed })),
  }
}
