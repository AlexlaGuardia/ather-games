// BETA M493 s6: the match room's wiring (crucible-match.ts is the pure half; this is the relay, the clock and the peers). One per
// mounted match (crucible-view.tsx CrucibleSquads, only with &match=<code>). Reads the page's socket through openNet() / openPeers()
// (the room itself is joined by the page: useOpenMultiplayer with the match's party code).
import { openNet, openPeers } from '../shared/open-mp'
import { selfPlayerId } from '../../play3d/multiplayer'
import { levelAt, type Arena } from './crucible-pvp'
import type { CrucibleBot } from './crucible-squads'
import type { Owners } from '../shared/zone-owner'
import { ME_KIND, BOTS_KIND, HITS_KIND, KILL_KIND, ME_HZ, BOTS_HZ, HITS_HZ, KEEPER_STALE_MS, matchOrder, seatKeepers, matchHost, takeSeats,
  stepSections, botRunner, adoptBot, encodeBots, applyBots, encodeHits, decodeHits, takeNetHit, newLedger, noteFall, tallyLedger,
  decodeLedger, decodeMe, sectionOf, type SectionFrame, type Ledger, type MatchKeeper, type Seat } from './crucible-match'

interface Heard { since: number; wish: number; hp: number; down: boolean; by: string | null; at: number }
export interface MatchNet {
  code: string; squads: number; me: string; since: number; wish: number
  base: CrucibleBot[]; a: Arena; f: SectionFrame
  keepers: Map<string, Heard>
  order: string[]; seats: Map<string, Seat>; host: string | null; owners: Owners; ledger: Ledger
  runs: Set<string>
  targets: Map<string, { x: number; y: number; z: number }>
  t: { me: number; bots: number; hits: number; at: number }
  seen: WeakSet<object>; downSaid: boolean
  sent: Record<string, number>; heard: Record<string, number>; t0: number
  handovers: { zone: string; from: string; to: string | null; why: string; at: number }[]
  sub: unknown; off: (() => void) | null
}

/** BETA M493 s12: when the match began = the room's first keeper's `since` (wall ms): the airlock clock every client reads alike */
export const matchStartMs = (N: MatchNet) => Math.min(N.since, ...[...N.keepers.values()].map(k => k.since))

export function newMatchNet(code: string, squads: number, wish: number, a: Arena, f: SectionFrame): MatchNet {
  return { code, squads, me: openNet()?.self || selfPlayerId(), since: Date.now(), wish, base: a.m.bots.map(b => ({ ...b })), a, f,
    keepers: new Map(), order: [], seats: new Map(), host: null, owners: {}, ledger: newLedger(squads), runs: new Set(), targets: new Map(),
    t: { me: 0, bots: 0, hits: 0, at: performance.now() }, seen: new WeakSet(), downSaid: false, sent: {}, heard: {}, t0: performance.now(), handovers: [], sub: null, off: null }
}

const mineOf = (N: MatchNet) => (b: CrucibleBot) => b.bot && N.runs.has(b.id)

function hear(N: MatchNet, m: { from: string; kind: string; data: unknown }) {
  if (!m.kind.startsWith('cru.')) return
  N.heard[m.kind] = (N.heard[m.kind] ?? 0) + 1
  const mine = mineOf(N)
  if (m.kind === ME_KIND) { const d = decodeMe(m.data); if (d) N.keepers.set(m.from, { ...d, at: performance.now() }); return }
  if (m.kind === BOTS_KIND) {
    const d = m.data as { b?: unknown; l?: unknown } | null
    applyBots(N.a, d?.b, mine, N.targets)
    if (d?.l && m.from === N.host) { const l = decodeLedger(d.l); if (l) N.ledger = l }
    return
  }
  if (m.kind === HITS_KIND) {
    for (const h of decodeHits(m.data)) takeNetHit(N.a, h, m.from, mine)   // a kill lands in the arena's log: the tick credits it
    return
  }
  if (m.kind === KILL_KIND) { const d = m.data as { on?: unknown; by?: unknown } | null; if (N.host === N.me && typeof d?.on === 'string' && typeof d?.by === 'string') noteFall(N.ledger, d.on, d.by) }
}

function say(N: MatchNet, kind: string, data: unknown) {
  const n = openNet(); if (!n) return
  if (n.relay(kind, data)) N.sent[kind] = (N.sent[kind] ?? 0) + 1
}
function fell(N: MatchNet, on: string, by: string) {
  if (N.host === N.me) noteFall(N.ledger, on, by)
  else say(N, KILL_KIND, { on, by })
}

/** One frame of the match (dt = game seconds, capped by the caller). Steps the bots this client runs; the arena steps after. */
export function tickMatchNet(N: MatchNet, dt: number) {
  const n = openNet()
  if (n && n.onRelay !== N.sub) { N.off?.(); N.sub = n.onRelay; N.off = n.onRelay(m => hear(N, m)) }
  if (n?.self) N.me = n.self
  const now = performance.now(), a = N.a
  // who is in the match: me + every keeper heard lately
  for (const [id, k] of N.keepers) if (now - k.at > KEEPER_STALE_MS) N.keepers.delete(id)
  const list: MatchKeeper[] = [{ id: N.me, since: N.since, wish: N.wish }, ...[...N.keepers].map(([id, k]) => ({ id, since: k.since, wish: k.wish }))]
  N.order = matchOrder(list)
  N.seats = seatKeepers(list, N.squads)
  const peers = openPeers().current, names = new Map<string, string>()
  for (const id of N.keepers.keys()) { const p = peers?.get(id); if (p) names.set(id, p.name) }
  takeSeats(a, N.base, N.seats, names, N.me)
  // the peers' keeper bodies stand where their sockets say
  for (const b of a.m.bots) {
    if (b.bot || b.id === N.me) continue
    const p = peers?.get(b.id), k = N.keepers.get(b.id)
    if (p) { b.x = p.tx; b.y = p.ty; b.z = p.tz; b.yaw = p.tyaw; b.level = levelAt(a.floors, p.ty) }
    b.down = !!k?.down
  }
  N.host = matchHost(N.order, new Set(list.map(k => k.id)))
  // sections: the keepers standing (positions as this client sees them), owners by rank
  const members = a.m.bots.filter(b => !b.bot && !b.down && N.seats.has(b.id)).map(b => ({ id: b.id, x: b.x, y: b.y, z: b.z }))
  const st = stepSections(N.owners, members, N.order, N.f)
  N.owners = st.owners
  for (const h of st.handovers) { N.handovers.push({ ...h, at: now }); if (N.handovers.length > 30) N.handovers.shift() }
  // which bots I run now; a bot new to me is adopted from its last snapshot
  const runs = new Set<string>()
  for (const b of a.m.bots) {
    if (!b.bot || botRunner(N.f, N.owners, N.host, b) !== N.me) continue
    runs.add(b.id)
    if (!N.runs.has(b.id)) { const t = N.targets.get(b.id); if (t) { b.x = t.x; b.y = t.y; b.z = t.z } adoptBot(b) }
  }
  N.runs = runs
  a.runs = mineOf(N)
  // a bot someone else runs eases to its runner's word
  const k = 1 - Math.exp(-8 * dt)
  for (const b of a.m.bots) {
    if (!b.bot || runs.has(b.id)) continue
    const t = N.targets.get(b.id); if (!t) continue
    b.x += (t.x - b.x) * k; b.y += (t.y - b.y) * k; b.z += (t.z - b.z) * k
  }
  // kills this client saw land (its bots' and its keeper's fall)
  for (const h of a.log) if (h.killed && !N.seen.has(h)) { N.seen.add(h); fell(N, h.on, h.by) }   // the log is capped (it shifts): remember entries, not an index
  const meDown = !!a.me?.down
  if (meDown && !N.downSaid && a.lastBy) fell(N, N.me, a.lastBy)
  N.downSaid = meDown
  // the words out, on the WALL clock (a slow box steps less game time a second; a peer still needs its word every half second)
  const wdt = Math.min(1, (now - N.t.at) / 1000); N.t.at = now
  N.t.me -= wdt; N.t.bots -= wdt; N.t.hits -= wdt
  if (N.t.me <= 0) { N.t.me = 1 / ME_HZ; say(N, ME_KIND, { s: N.since, w: N.wish, hp: Math.round(a.meHp?.hp ?? 100), d: meDown ? 1 : 0, ...(a.lastBy ? { by: a.lastBy } : {}) }) }
  if (N.t.bots <= 0) {
    N.t.bots = 1 / BOTS_HZ
    const host = N.host === N.me
    if (host) { tallyLedger(N.ledger, a.m, N.squads); N.ledger.host = N.me }
    if (runs.size || host) say(N, BOTS_KIND, { b: encodeBots(a, mineOf(N)), ...(host ? { l: N.ledger } : {}) })
  }
  if (N.t.hits <= 0 && a.out.length) { N.t.hits = 1 / HITS_HZ; say(N, HITS_KIND, encodeHits(a.out)); a.out = [] }
}

export function closeMatchNet(N: MatchNet) { N.off?.(); N.off = null; N.sub = null }

/** the probe's read (scripts/m493-match-check.mts) */
export function matchRead(N: MatchNet) {
  const a = N.a, secs = (performance.now() - N.t0) / 1000
  return { code: N.code, me: N.me, since: N.since, wish: N.wish, host: N.host, order: N.order,
    seats: Object.fromEntries(N.seats), owners: { ...N.owners }, handovers: N.handovers.slice(-10),
    runners: Object.fromEntries(a.m.bots.filter(b => b.bot).map(b => [b.id, botRunner(N.f, N.owners, N.host, b)])),
    runs: [...N.runs], ledger: N.ledger, mySquad: a.me?.squad ?? null, myHp: a.meHp?.hp ?? null, myDown: !!a.me?.down,
    keepers: a.m.bots.filter(b => !b.bot).map(b => ({ id: b.id, squad: b.squad, x: b.x, y: b.y, z: b.z, level: b.level, down: !!b.down, section: sectionOf(N.f, b.x, b.y, b.z) })),
    taken: a.log.filter(h => h.on === N.me).slice(-10),
    sent: { ...N.sent }, heard: { ...N.heard }, secs, rate: Object.values(N.sent).reduce((x, y) => x + y, 0) / Math.max(1, secs) }
}
