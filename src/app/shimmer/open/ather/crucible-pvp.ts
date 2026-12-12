// BETA M493 s5: PvP DAMAGE INSIDE THE CRUCIBLE ONLY (unblocks M454 there). Alex's rulings this file keeps:
//   - 12-05 (M454): keeper-vs-keeper damage lives in the Crucible, nowhere else; no friendly fire (your own squad is safe).
//   - 12-05 (M452): the mana skin takes 40% off a manalic blow while it holds (shared/mana-skin-rule.ts skinCut, the one rule).
//   - 12-08 (M493 Q4): NO passive heal in the Crucible. Squad-mates mend each other; loot potions (loot is a later slice: lootHeal
//     below is the hook it will call).
// The ARENA is the one link between the keeper's fight (combat.ts / combat-layer.tsx) and the bots (crucible-squads.ts). It exists
// only while the Crucible's squads are mounted (crucible-view.tsx sets it, and clears it on unmount); outside it `activeArena()` is
// null, combat.ts has no `pvp` hook, and nothing a keeper fires can reach a keeper or a bot. That is the whole gate.
//   rounds  combat.ts calls arena.round(...) on every keeper round step: the first body of ANOTHER squad the step crosses takes it
//   bolts   combat-casts.ts calls arena.bolt(...) the same way (direct cast bolts; surges / areas / Meltbore sticks on a body are next)
//   bots    stepArena: each living bot with a body of another squad on its floor in range fires a simple hunter shot (a gun: manalic)
//   keeper  a bot's shot at the keeper is QUEUED (takeKeeperBlows) and combat-layer passes it through combat.ts hurtKeeper, so the
//           keeper's bubble / skin / 40% rule apply exactly as for every other blow
// PURE (no react, no three, no Math.random): seeded, stepped by game dt. Test: crucible-pvp.test.ts.
import { skinCut, type BlowSrc } from '../shared/mana-skin-rule'
import { M245_HOLLOW_SCALE } from '../shared/gunplay'
import type { CrucibleBot, SquadMatch } from './crucible-squads'
import type { CrucibleFloor } from './crucible-map'

export const BODY_HP = 100        // a bot's health (the keeper's KEEPER_HP)
export const BODY_SKIN = 40       // a bot's mana skin at the start (graybox: no hold-F for bots; it never refills, nothing passive here)
export const BOT_GUN = 'repeater' // what a bot fires (a manalic weapon by canon: every gun is)
export const BOT_DMG = 6          // a bot's shot, as felt by a keeper (hp 100)
export const BOT_RANGE = 30       // m: a body of another squad on the floor within this = it shoots
export const BOT_COOLDOWN = 0.9   // s between a bot's shots
export const BOT_HIT_NEAR = 0.8, BOT_HIT_FAR = 0.3   // chance a shot lands, at 0 m and at BOT_RANGE (straight line between)
export const MEND_R = 4           // m: a living squad-mate this close mends ...
export const MEND_DELAY = 3       // ... once the hurt body has gone this long unhurt ...
export const MEND_RATE = 5        // ... at this many hp a second
// the body a round / bolt meets: three spheres up a standing keeper (feet, chest, head), head = the gun's crit
const SPHERES = [{ y: 0.4, r: 0.45 }, { y: 0.95, r: 0.5 }, { y: 1.55, r: 0.3, head: true }] as const

export interface Vitals { hp: number; skin: number; sinceHurt: number; cd: number }
export interface PvpHit { by: string; on: string; raw: number; cost: number; src: BlowSrc; killed: boolean }
export interface Arena {
  m: SquadMatch
  floors: CrucibleFloor[]
  vit: Map<string, Vitals>
  /** the keeper's body in the match (bot=false); null = a match without a keeper */
  me: CrucibleBot | null
  /** a bot's shot at the keeper, waiting for combat-layer to pass it through hurtKeeper */
  keeperBlows: { raw: number; src: BlowSrc; by: string }[]
  /** a squad-mate's mend of the keeper, waiting likewise */
  keeperMend: number
  /** the keeper's vitals as combat last saw them (keeperAt): what a squad-mate's mend reads */
  meHp: { hp: number; maxHp: number; sinceHurt: number } | null
  /** every hit that landed (the probe and the test read it; capped) */
  log: PvpHit[]
  shots: number; hits: number; kills: number
  rng: () => number
  /** BETA M493 s6 (a match room, crucible-match.ts): does THIS client run that bot? undefined = solo, every bot is mine */
  runs?: (b: CrucibleBot) => boolean
  /** s6: blows for bodies this client does not hold (another keeper, a bot another client runs): the match layer relays them */
  out: NetHit[]
  /** s6: the body that last hurt my keeper (a kill is credited to it) */
  lastBy: string | null
  /** s12: the sealed floor's pressure on my keeper, waiting for combat-layer; bodies the pressure took down */
  keeperPressure: number; pressureDowns: number
  /** BETA M493 s14: the Throne's constructs (the Three + the armour suits, crucible-guards constructHit): t along the step a -> b of the
   *  first one my round meets (it stops there, flakes / hurts it), or null. undefined = none mounted */
  construct?: (ax: number, ay: number, az: number, bx: number, by: number, bz: number, dmg: number) => number | null
}
/** BETA M493 s6: a blow on a body another client holds, as it travels on the relay (crucible-match.ts encodes it) */
export interface NetHit { on: string; by: string; raw: number; src: BlowSrc }

function rng(seed: number): () => number {
  let s = (seed | 0) || 0x2545f491
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 0x100000000 }
}

/** `meId` (s6, a match room): which keeper body is MINE (every other keeper body is a peer's); absent = the first keeper body */
export function newArena(m: SquadMatch, floors: CrucibleFloor[], meId?: string): Arena {
  const vit = new Map<string, Vitals>()
  for (const b of m.bots) if (b.bot) vit.set(b.id, freshVitals(b))
  return { m, floors, vit, me: m.bots.find(b => !b.bot && (meId === undefined || b.id === meId)) ?? null, keeperBlows: [], keeperMend: 0, meHp: null, log: [], shots: 0, hits: 0, kills: 0, rng: rng(m.seed * 31 + 5), out: [], lastBy: null, keeperPressure: 0, pressureDowns: 0 }
}
export const freshVitals = (b: CrucibleBot): Vitals => ({ hp: BODY_HP, skin: BODY_SKIN, sinceHurt: 99, cd: BOT_COOLDOWN * (0.5 + (b.member % 4) * 0.15) })

/** may `from` hurt `to`? Both in this match, `to` still standing, and NOT the same squad (no friendly fire, Alex 12-05). */
export const canHurt = (from: CrucibleBot, to: CrucibleBot) => from !== to && from.squad !== to.squad && !to.down

/** which floor a y stands on (the nearest floor's level below + 2 m) */
export function levelAt(floors: CrucibleFloor[], y: number): number {
  let lv = 0
  for (const f of floors) if (y >= f.y - 2) lv = f.level
  return lv
}

/**
 * A blow on a BOT body: the mana skin rule first (skinCut: 40% off a manalic blow while the skin holds), then the skin takes what it
 * can, the rest is health. 0 hp = down (out of the match). The keeper's body is not handled here: see hurtBody.
 */
export function hurtBot(a: Arena, by: CrucibleBot, b: CrucibleBot, raw: number, src: BlowSrc): PvpHit | null {
  const v = a.vit.get(b.id)
  if (!v || b.down || !canHurt(by, b) || !(raw > 0)) return null
  const cut = skinCut(raw, src, v.skin > 0)
  let cost = cut
  const soak = Math.min(v.skin, cost); v.skin -= soak; cost -= soak
  v.hp = Math.max(0, v.hp - cost); v.sinceHurt = 0
  const killed = v.hp <= 0
  if (killed) { b.down = true; a.kills++ }
  const hit = { by: by.id, on: b.id, raw, cost: cut, src, killed }   // cost = what the blow came to after the skin rule (skin + health)
  a.hits++; a.log.push(hit); if (a.log.length > 40) a.log.shift()
  return hit
}

/** any blow on any body: a bot takes it here; the keeper's is queued for combat.ts hurtKeeper (its own skin + bubble + 40% rule) */
/** s6: a body this client does not hold (a peer keeper, a bot another client runs) is not hurt here: the blow goes out on the relay
 *  (a.out) to the client that holds it, which runs it through its own damage path. */
export function hurtBody(a: Arena, by: CrucibleBot, b: CrucibleBot, raw: number, src: BlowSrc): boolean {
  if (b.bot && !(a.runs && !a.runs(b))) return !!hurtBot(a, by, b, raw, src)
  if (b.down || !canHurt(by, b) || !(raw > 0)) return false
  if (b === a.me) { a.keeperBlows.push({ raw, src, by: by.id }); a.lastBy = by.id }
  else a.out.push({ on: b.id, by: by.id, raw, src })
  a.hits++
  return true
}

function segDist2(ax: number, ay: number, az: number, bx: number, by: number, bz: number, px: number, py: number, pz: number) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, L = dx * dx + dy * dy + dz * dz
  const t = L > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / L)) : 0
  const qx = ax + dx * t - px, qy = ay + dy * t - py, qz = az + dz * t - pz
  return { d2: qx * qx + qy * qy + qz * qz, t }
}

/** the first body of another squad than `from` the step a -> b crosses (t along the step), with whether it took it in the head */
export function bodyAlong(a: Arena, from: CrucibleBot, ax: number, ay: number, az: number, bx: number, by: number, bz: number): { b: CrucibleBot; t: number; head: boolean } | null {
  const mx = (ax + bx) / 2, mz = (az + bz) / 2, half = Math.hypot(bx - ax, bz - az) / 2
  let best: { b: CrucibleBot; t: number; head: boolean } | null = null
  for (const o of a.m.bots) {
    if (!canHurt(from, o) || Math.hypot(o.x - mx, o.z - mz) > 2 + half) continue
    for (const s of SPHERES) {
      const q = segDist2(ax, ay, az, bx, by, bz, o.x, o.y + s.y, o.z)
      if (q.d2 < s.r * s.r && (!best || q.t < best.t)) best = { b: o, t: q.t, head: 'head' in s }
    }
  }
  return best
}

/**
 * MY keeper's round stepping a -> b (combat.ts, after its wall / ground clip): true = a body took it (the round stops there).
 * The gun's numbers are the open world's, scaled x10/3 for the Hollows' hp (M245); a keeper is not a Hollow, so a body takes them
 * back at the keeper scale (/ M245_HOLLOW_SCALE: the Repeater lands 5.4 a round on prod 12-08, ~19 rounds through skin 40 + hp 100).
 */
export function arenaRound(a: Arena, ax: number, ay: number, az: number, bx: number, by: number, bz: number, dmg: number, crit: number, gun: string): boolean {
  if (!a.me || a.me.down) return false
  const hit = bodyAlong(a, a.me, ax, ay, az, bx, by, bz)
  // s14: a construct nearer along the step than any body takes the round (the Three flake, a woken suit is hurt)
  if (a.construct && a.construct(ax, ay, az, hit ? ax + (bx - ax) * hit.t : bx, hit ? ay + (by - ay) * hit.t : by, hit ? az + (bz - az) * hit.t : bz, dmg / M245_HOLLOW_SCALE) !== null) return true
  if (!hit) return false
  hurtBody(a, a.me, hit.b, (hit.head ? crit : dmg) / M245_HOLLOW_SCALE, { kind: 'gun', id: gun })
  return true
}

/** MY keeper's cast bolt stepping a -> b: t along the step of the body it struck (that body took spec damage), or null.
 *  Cast numbers are already at the keeper scale (castDamage scales them up for Hollows only). */
export function arenaBolt(a: Arena, ax: number, ay: number, az: number, bx: number, by: number, bz: number, damage: number, moveId: string): number | null {
  if (!a.me || a.me.down) return null
  const hit = bodyAlong(a, a.me, ax, ay, az, bx, by, bz)
  if (a.construct) { const ct = a.construct(ax, ay, az, hit ? ax + (bx - ax) * hit.t : bx, hit ? ay + (by - ay) * hit.t : by, hit ? az + (bz - az) * hit.t : bz, damage); if (ct !== null) return hit ? ct * hit.t : ct }
  if (!hit) return null
  hurtBody(a, a.me, hit.b, damage, { kind: 'cast', id: moveId })
  return hit.t
}

/** the keeper's body follows the keeper (feet + hp), its floor read from its y */
export function keeperAt(a: Arena, feet: { x: number; y: number; z: number }, k: { hp: number; maxHp: number; sinceHurt: number }) {
  const me = a.me; if (!me) return
  me.x = feet.x; me.y = feet.y; me.z = feet.z; me.level = levelAt(a.floors, feet.y); me.down = k.hp <= 0
  a.meHp = { hp: k.hp, maxHp: k.maxHp, sinceHurt: k.sinceHurt }
}

/** a hunter's target: the nearest standing body of another squad on its floor within BOT_RANGE (ties on order: deterministic) */
export function shotTarget(a: Arena, b: CrucibleBot): CrucibleBot | null {
  let best: CrucibleBot | null = null, bd = BOT_RANGE * BOT_RANGE
  for (const o of a.m.bots) {
    if (!canHurt(b, o) || o.level !== b.level) continue
    const d = (o.x - b.x) ** 2 + (o.z - b.z) ** 2
    if (d < bd) { bd = d; best = o }
  }
  return best
}

/** One game step: bots shoot, squad-mates mend. NOTHING heals passively (Alex 12-08): no regen on climbing, a lone hurt body stays hurt. */
export function stepArena(a: Arena, dt: number) {
  const keeperHp = a.meHp
  for (const b of a.m.bots) {
    if (!b.bot || b.down || (a.runs && !a.runs(b))) continue   // s6: a bot another client runs shoots there
    const v = a.vit.get(b.id)!
    v.sinceHurt += dt; v.cd -= dt
    if (v.cd > 0) continue
    const t = shotTarget(a, b)
    if (!t) { v.cd = 0; continue }
    v.cd = BOT_COOLDOWN; a.shots++
    const d = Math.hypot(t.x - b.x, t.z - b.z), p = BOT_HIT_NEAR + (BOT_HIT_FAR - BOT_HIT_NEAR) * Math.min(1, d / BOT_RANGE)
    b.yaw = Math.atan2(t.x - b.x, t.z - b.z)
    if (a.rng() < p) hurtBody(a, b, t, BOT_DMG, { kind: 'gun', id: BOT_GUN })
  }
  // squad-mates mend each other: a hurt body, unhurt for MEND_DELAY, with a standing mate (a bot) within MEND_R
  for (const b of a.m.bots) {
    if (b.down) continue
    const mate = a.m.bots.some(o => o !== b && o.bot && !o.down && o.squad === b.squad && o.level === b.level && Math.hypot(o.x - b.x, o.z - b.z) <= MEND_R)
    if (!mate) continue
    if (b.bot) {
      if (a.runs && !a.runs(b)) continue
      const v = a.vit.get(b.id)!
      if (v.hp < BODY_HP && v.sinceHurt >= MEND_DELAY) v.hp = Math.min(BODY_HP, v.hp + MEND_RATE * dt)
    } else if (b === a.me && keeperHp && keeperHp.hp > 0 && keeperHp.hp < keeperHp.maxHp && keeperHp.sinceHurt >= MEND_DELAY) a.keeperMend += MEND_RATE * dt
  }
}

/** BETA M493 s12: THE PRESSURE on a sealed floor (crucible-airlock.ts: canon "slowly killing"). `dpsAt(level)` = the floor's
 *  pressure now. Every standing body this client runs on a draining floor loses that straight from health (air is not a blow: no
 *  skin, no 40% rule, nobody credited). My keeper's share is queued (keeperPressure) for combat-layer, like the bots' shots. */
export function pressureStep(a: Arena, dt: number, dpsAt: (level: number) => number) {
  for (const b of a.m.bots) {
    if (b.down) continue
    const dps = dpsAt(b.level); if (!(dps > 0)) continue
    if (b === a.me) { a.keeperPressure += dps * dt; continue }
    if (!b.bot || (a.runs && !a.runs(b))) continue
    const v = a.vit.get(b.id)!
    v.hp = Math.max(0, v.hp - dps * dt); v.sinceHurt = 0
    if (v.hp <= 0) { b.down = true; a.pressureDowns++ }
  }
}
/** combat-layer drains the keeper's pressure once it comes to a whole point (one 'hurt' a point, not one a frame) */
export function takeKeeperPressure(a: Arena) { if (a.keeperPressure < 1) return 0; const n = Math.floor(a.keeperPressure); a.keeperPressure -= n; return n }

/** combat-layer drains these each frame into hurtKeeper / the keeper's hp */
export function takeKeeperBlows(a: Arena) { const out = a.keeperBlows; a.keeperBlows = []; return out }
export function takeKeeperMend(a: Arena) { const n = a.keeperMend; a.keeperMend = 0; return n }

/** LOOT (a later slice, Alex 12-08: "players can loot for potions"): the one heal a body gets besides a mate's mend. Unwired. */
export function lootHeal(a: Arena, b: CrucibleBot, amount: number) {
  const v = a.vit.get(b.id); if (!v || b.down || !(amount > 0)) return
  v.hp = Math.min(BODY_HP, v.hp + amount)
}

// ── the gate: ONE arena at a time, alive exactly while the Crucible's squads are mounted ───────────────────────────────────────────
let live: Arena | null = null
export const activeArena = () => live
export function setArena(a: Arena | null) { live = a }
