// BETA M493 s6: THE MATCH ROOM. `?crucible=1&squads=4&match=<code>` puts every keeper with that code in ONE relay room and in ONE
// match: real keepers take seats in the s4 roster, bots fill the rest, s5's PvP reaches other keepers in other squads.
//
//   room     the relay's party instance (shimmer-server main.py party_instance_id): party code `CRU<code>`, so strangers and chords
//            never land in it; the server caps an instance at 15 sockets (INSTANCE_CAP), which is this slice's ceiling (MATCH_CAP).
//   seats    every keeper says `cru.me` {since, wish, hp, down}; every client seats the SAME list the same way (seatKeepers): by
//            rank (since, then id), each takes its wished squad if a seat is free, else the next squad round with one. A keeper's
//            wish = &sq=N, else the chamber of its own &pad (so a lone keeper sits where s4 / s5 put it). A seat is a slot in the
//            all-bot roster: the bot there steps aside for the keeper (takeSeats). Earlier keepers never move when a later one joins.
//   host     rank 1 among the keepers still heard (matchHost) keeps the ONE ledger (alive per squad, who fell to whom, the winner),
//            like party-host.ts's world state, and runs every bot in a section with no keeper. It leaves = the next rank is host.
//   sections L1.NW ... L2.SE (each of the two big floors in quarters round the centre), L3 (the Throne), V (the Vault). The best
//            rank standing in a section OWNS it (zone-owner.ts stepOwners with a section geo: first in keeps it, ZONE_MARGIN hold,
//            handover to the best rank still in it): the owner's client runs the bots standing there and broadcasts them (`cru.bots`).
//            A bot that changes hands is ADOPTED by its new runner from the last snapshot (adoptBot).
//   blows    a blow on a body this client does not hold goes out (`cru.hits`, batched) to everyone; the holder takes it through its
//            OWN damage path (takeNetHit: a keeper's via hurtKeeper, skin + 40% rule; a bot's via hurtBot), gated by canHurt (no
//            friendly fire, the attacker must be a body in this match).
// PURE (no react, no three, no socket, no clock). Test: crucible-match.test.ts.
import { stepOwners, type Member, type Owners, type ZoneGeo } from '../shared/zone-owner'
import { levelAt, canHurt, hurtBot, freshVitals, type Arena, type NetHit } from './crucible-pvp'
import type { CrucibleBot, SquadMatch } from './crucible-squads'
import type { CrucibleFloor } from './crucible-map'
import type { BlowSrc } from '../shared/mana-skin-rule'

export const ME_KIND = 'cru.me', BOTS_KIND = 'cru.bots', HITS_KIND = 'cru.hits', KILL_KIND = 'cru.kill'
/** sends per second (the relay allows 20/s a socket, burst 30; the Wilds' own words ride the same socket) */
export const ME_HZ = 2, BOTS_HZ = 4, HITS_HZ = 5
/** a keeper not heard (cru.me) this long has left the match */
export const KEEPER_STALE_MS = 6000
/** the relay's instance cap (shimmer-server instances.py INSTANCE_CAP): the most keepers one match room holds this slice */
export const MATCH_CAP = 15
export const HITS_MAX = 24
/** a blow bigger than this off the relay is not a blow (the biggest gun round at the keeper scale is far under it) */
export const NET_HIT_MAX = 80

// ── the URL ──
/** &match=<code>: 4..9 letters / digits (upper-cased; anything else dropped); null = no match room */
export function matchCode(search: string): string | null {
  const v = new URLSearchParams(search).get('match'); if (!v) return null
  const c = v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 9)
  return c.length >= 4 ? c : null
}
/** the relay party code of a match (the server keeps 12 alnum chars: CRU + 9) */
export const matchParty = (code: string) => 'CRU' + code
/** &sq=N: the squad a keeper asks for (friends share a squad by the same N); null = none asked */
export function squadWish(search: string, squads: number): number | null {
  const q = new URLSearchParams(search).get('sq'); if (q === null) return null
  const n = Number(q); return Number.isInteger(n) && n >= 0 && n < squads ? n : null
}
/** the page drops query params as it goes: the first read is kept for the page's life */
let firstSearch: string | null = null
export const matchSearch = () => (firstSearch ??= typeof location === 'undefined' ? '' : location.search)

// ── seats ──
export interface MatchKeeper { id: string; name?: string; since: number; wish: number }
/** rank: who joined first (their own `since`), then the lowest id. The same answer on every client from the same list. */
export const matchOrder = (ks: readonly MatchKeeper[]): string[] =>
  [...ks].sort((a, b) => a.since - b.since || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).map(k => k.id)
export interface Seat { squad: number; member: number }
/** seat every keeper: by rank, the wished squad if it has a free seat, else the next squad round that has one; full = no seat */
export function seatKeepers(ks: readonly MatchKeeper[], squads: number, size = 4): Map<string, Seat> {
  const byId = new Map(ks.map(k => [k.id, k])), taken = Array(squads).fill(0), out = new Map<string, Seat>()
  for (const id of matchOrder(ks)) {
    const w = byId.get(id)!.wish, start = Number.isInteger(w) && w >= 0 && w < squads ? w : 0
    for (let i = 0; i < squads; i++) {
      const s = (start + i) % squads
      if (taken[s] < size) { out.set(id, { squad: s, member: taken[s]++ }); break }
    }
  }
  return out
}
/** the match host: the best rank still heard (null = nobody, which only an empty room has) */
export const matchHost = (order: readonly string[], live: ReadonlySet<string>): string | null => order.find(id => live.has(id)) ?? null

/** the roster slot a seat takes (seatMatch lays squads out squad by squad, SQUAD members each) */
export const slotOf = (s: Seat, size = 4) => s.squad * size + s.member
/**
 * Put the keepers in their seats. `base` = each slot's bot as seated (kept, so a seat a keeper leaves goes back to its bot).
 * A slot with a keeper becomes that keeper's body (bot=false, never stepped here); a slot that lost its keeper is its bot again,
 * fresh vitals, standing where the keeper last stood. Returns the slots that changed.
 */
export function takeSeats(a: Arena, base: readonly CrucibleBot[], seats: ReadonlyMap<string, Seat>, names: ReadonlyMap<string, string>, meId: string): number[] {
  const want = new Map<number, string>()
  for (const [id, s] of seats) want.set(slotOf(s), id)
  const changed: number[] = []
  a.m.bots.forEach((b, i) => {
    const k = want.get(i)
    if (k !== undefined) {
      if (!b.bot && b.id === k) return
      a.vit.delete(b.id)
      a.m.bots[i] = { ...base[i], id: k, name: names.get(k) ?? k, bot: false, down: false, x: b.x, y: b.y, z: b.z, level: b.level }
    } else {
      if (b.bot) return
      const o = base[i]
      a.m.bots[i] = { ...o, x: b.x, y: b.y, z: b.z, level: b.level, mode: 'roam', leg: [], li: 0, legsLeft: 1, down: false }
      a.vit.set(o.id, freshVitals(o))
    }
    changed.push(i)
  })
  a.me = a.m.bots.find(b => !b.bot && b.id === meId) ?? null
  return changed
}

// ── sections ──
export interface SectionFrame { cx: number; cz: number; floors: readonly CrucibleFloor[] }
/** the section a spot stands in: L1.NW ... L2.SE (quarters round the centre: N = -z, W = -x), L3 = the Throne, V = the Vault */
export function sectionOf(f: SectionFrame, x: number, y: number, z: number): string {
  const lv = levelAt(f.floors as CrucibleFloor[], y)
  if (lv >= 3) return 'V'
  if (lv === 2) return 'L3'
  return `L${lv + 1}.${z < f.cz ? 'N' : 'S'}${x < f.cx ? 'W' : 'E'}`
}
/** how far a spot stands outside a section (0 = in it; another floor = far) */
export function sectionOutside(f: SectionFrame, x: number, y: number, z: number, id: string): number {
  const here = sectionOf(f, x, y, z)
  if (here === id) return 0
  if (here.slice(0, 2) !== id.slice(0, 2) || id.length < 5) return 1e9
  const dx = id[4] === 'W' ? Math.max(0, x - f.cx) : Math.max(0, f.cx - x), dz = id[3] === 'N' ? Math.max(0, z - f.cz) : Math.max(0, f.cz - z)
  return Math.hypot(dx, dz)
}
export const sectionGeo = (f: SectionFrame): ZoneGeo => ({
  zoneOf: m => sectionOf(f, m.x, m.y ?? f.floors[0].y, m.z),
  outside: (m, zone) => sectionOutside(f, m.x, m.y ?? f.floors[0].y, m.z, zone),
})
/** one look at who owns each section (zone-owner.ts rules); members = the live keepers' bodies, order = matchOrder */
export const stepSections = (prev: Owners, members: readonly Member[], order: readonly string[], f: SectionFrame) => stepOwners(prev, members, order, sectionGeo(f))
/** who runs a bot: its section's owner, else the match host */
export const botRunner = (f: SectionFrame, owners: Owners, host: string | null, b: { x: number; y: number; z: number }): string | null =>
  owners[sectionOf(f, b.x, b.y, b.z)] ?? host
/** a bot I start running from another runner's snapshot: its leg is not in the snapshot, so it starts a fresh roam leg where it is
 *  (a climb keeps its route index: the next point is ahead of it) */
export function adoptBot(b: CrucibleBot) {
  if (b.down || b.mode === 'wait' || b.mode === 'climb') return
  b.mode = 'roam'; b.leg = []; b.li = 0; b.legsLeft = Math.max(1, b.legsLeft)
}

// ── the wire ──
const r2 = (n: number) => Math.round(n * 100) / 100
const MODE = ['wait', 'climb', 'roam'] as const
/** the bots I run, as rows: [slot, x, y, z, yaw, hp, skin, down, level, mode, ri, climbed] */
export function encodeBots(a: Arena, mine: (b: CrucibleBot) => boolean): number[][] {
  const rows: number[][] = []
  a.m.bots.forEach((b, i) => {
    if (!b.bot || !mine(b)) return
    const v = a.vit.get(b.id); if (!v) return
    rows.push([i, r2(b.x), r2(b.y), r2(b.z), r2(b.yaw), r2(v.hp), r2(v.skin), b.down ? 1 : 0, b.level, MODE.indexOf(b.mode), b.ri, b.climbed])
  })
  return rows
}
/** a runner's rows: applied to every bot I do NOT run (a bot I run is mine to say). Returns how many were applied. */
export function applyBots(a: Arena, rows: unknown, mine: (b: CrucibleBot) => boolean, target?: Map<string, { x: number; y: number; z: number }>): number {
  if (!Array.isArray(rows)) return 0
  let n = 0
  for (const r of rows) {
    if (!Array.isArray(r) || r.length < 12 || !r.every(v => typeof v === 'number' && Number.isFinite(v))) continue
    const b = a.m.bots[r[0]]; if (!b || !b.bot || mine(b)) continue
    const v = a.vit.get(b.id); if (!v) continue
    if (target) target.set(b.id, { x: r[1], y: r[2], z: r[3] }); else { b.x = r[1]; b.y = r[2]; b.z = r[3] }
    b.yaw = r[4]; v.hp = Math.max(0, r[5]); v.skin = r[6]; b.down = r[7] === 1
    b.level = r[8]; b.mode = MODE[r[9]] ?? 'roam'; b.ri = r[10]; b.climbed = r[11]
    n++
  }
  return n
}
const SRC = (k: string, id: string): BlowSrc | null => k === 'g' ? { kind: 'gun', id } : k === 'c' ? { kind: 'cast', id } : null
export const encodeHits = (hs: readonly NetHit[]) => ({ h: hs.slice(0, HITS_MAX).map(h => [h.on, h.by, r2(h.raw), h.src.kind === 'cast' ? 'c' : 'g', 'id' in h.src ? h.src.id : '']) })
export function decodeHits(data: unknown): NetHit[] {
  const h = (data as { h?: unknown } | null)?.h
  if (!Array.isArray(h)) return []
  const out: NetHit[] = []
  for (const r of h.slice(0, HITS_MAX)) {
    if (!Array.isArray(r) || r.length < 5) continue
    const [on, by, raw, k, id] = r
    const src = typeof k === 'string' && typeof id === 'string' ? SRC(k, id) : null
    if (typeof on !== 'string' || typeof by !== 'string' || typeof raw !== 'number' || !(raw > 0) || raw > NET_HIT_MAX || !src) continue
    out.push({ on, by, raw, src })
  }
  return out
}
/**
 * A blow heard on the relay, from client `from`. Taken only by the client that holds the body: MY keeper (queued for hurtKeeper,
 * like a bot's shot) or a bot I run (hurtBot). The attacker must be a body in this match that may hurt the target (canHurt: another
 * squad, target standing) and, for a keeper's blow, the sender must BE that keeper (a client speaks for its own keeper and the
 * bots it runs, nobody else). Returns what happened.
 */
export function takeNetHit(a: Arena, h: NetHit, from: string, mine: (b: CrucibleBot) => boolean): 'me' | 'bot' | 'killed' | null {
  const by = a.m.bots.find(b => b.id === h.by), on = a.m.bots.find(b => b.id === h.on)
  if (!by || !on || !canHurt(by, on)) return null
  if (!by.bot && by.id !== from) return null
  if (on === a.me) {
    a.keeperBlows.push({ raw: h.raw, src: h.src, by: by.id }); a.lastBy = by.id; a.hits++
    a.log.push({ by: by.id, on: on.id, raw: h.raw, cost: h.raw, src: h.src, killed: false }); if (a.log.length > 40) a.log.shift()   // cost = raw: hurtKeeper cuts it
    return 'me'
  }
  if (!on.bot || !mine(on)) return null
  const hit = hurtBot(a, by, on, h.raw, h.src)
  return hit ? (hit.killed ? 'killed' : 'bot') : null
}

// ── the ledger (the host's) ──
export interface Ledger { host: string | null; alive: number[]; fell: Record<string, string>; kills: Record<string, number>; winner: number }
export const newLedger = (squads: number): Ledger => ({ host: null, alive: Array(squads).fill(0), fell: {}, kills: {}, winner: -1 })
/** a body fell to `by` (once: the first word stands) */
export function noteFall(l: Ledger, on: string, by: string) {
  if (on in l.fell) return
  l.fell[on] = by; l.kills[by] = (l.kills[by] ?? 0) + 1
}
/** recount from the bodies: alive per squad; the winner = the one squad left standing once there were two or more */
export function tallyLedger(l: Ledger, m: SquadMatch, squads: number): Ledger {
  l.alive = Array(squads).fill(0)
  for (const b of m.bots) if (!b.down && b.squad < squads) l.alive[b.squad]++
  const standing = l.alive.map((n, s) => (n > 0 ? s : -1)).filter(s => s >= 0)
  l.winner = squads > 1 && standing.length === 1 ? standing[0] : -1
  return l
}
export function decodeLedger(d: unknown): Ledger | null {
  const o = d as Partial<Ledger> | null
  if (!o || !Array.isArray(o.alive) || typeof o.winner !== 'number' || typeof o.fell !== 'object' || typeof o.kills !== 'object') return null
  return { host: typeof o.host === 'string' ? o.host : null, alive: o.alive.map(Number), fell: { ...o.fell }, kills: { ...o.kills }, winner: o.winner }
}
/** a keeper's word: {s: since, w: wish, hp, d: down, by: who felled it} */
export function decodeMe(d: unknown): { since: number; wish: number; hp: number; down: boolean; by: string | null } | null {
  const o = d as { s?: unknown; w?: unknown; hp?: unknown; d?: unknown; by?: unknown } | null
  if (!o || typeof o.s !== 'number' || !Number.isFinite(o.s) || typeof o.w !== 'number') return null
  return { since: o.s, wish: o.w, hp: typeof o.hp === 'number' ? o.hp : 100, down: o.d === 1, by: typeof o.by === 'string' ? o.by : null }
}
