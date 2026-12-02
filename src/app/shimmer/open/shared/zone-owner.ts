// ── HOST BUBBLES: WHO RUNS EACH WILDS ZONE (BETA M348 s1; Alex 12-01 picked Valheim-style zone ownership) ─────────────────────
// A party in the Wilds no longer has ONE host whose radius everything hangs off. The Wilds is cut into ZONES, the node grid's own
// cells (nodes.ts placeNodes: a tile of TILE_M is SUB x SUB subsections, one node each, continent coords gi/gj), and the member
// standing in a zone OWNS it: their client runs that zone's Hollows, champion and strays, and broadcasts them on the party relay.
//   - first in wins: an owned zone stays its owner's while they are in it (or within ZONE_MARGIN past its edge: no flapping on a seam)
//   - one owner per zone: an unowned zone with several of us in it goes to the best RANK (the lobby's order, longest-standing first;
//     then the lowest id), the same answer on every client from the same roster
//   - handover: the owner walks out (past the margin) or drops off the roster -> the zone goes to the best-ranked member still
//     IN it (the layer carries the fight over from the last snapshot), or to nobody (the zone empties, its fight goes home)
//   - two clients that both claimed a zone in the same instant (positions lag ~100 ms) settle it by rank: settleClaims
// The world STATE (which node is clean / grey, the infection) stays ONE ledger, the world host's (party-host.ts); a zone owner
// reports an outcome there, it never keeps a second ledger. See docs/multiplayer/m348-host-bubbles.md.
// ★ PURE (no React, no three, no socket, no clock). Node test: zone-owner.test.ts.
// TILE_M (wilds-world.ts) and SUB (nodes.ts) mirrored, not imported: those modules pull the whole Wilds loader graph. The test
// imports both and fails if either moves.
const TILE_M = 1000, SUB = 5
export const ZONE_TILE_M = TILE_M, ZONE_SUB = SUB
/** a zone's side in metres (one node subsection: 1000 / 5 = 200) */
export const ZONE_M = TILE_M / SUB
/** an owner keeps a zone until this far past its edge (a seam walk does not hand it back and forth) */
export const ZONE_MARGIN = 30

export interface Zone { gi: number; gj: number; id: string }
/** the zone under a spot: the same cell as a node's continent coords (gi = tx * SUB + i), so a node's id maps to exactly one zone */
export function zoneAt(x: number, z: number): Zone {
  const gi = Math.floor((x + TILE_M / 2) / ZONE_M), gj = Math.floor((z + TILE_M / 2) / ZONE_M)
  return { gi, gj, id: `${gi},${gj}` }
}
/** the zone of a node with continent coords */
export const zoneOfNode = (n: { gi?: number; gj?: number; x: number; z: number }): string =>
  n.gi !== undefined && n.gj !== undefined ? `${n.gi},${n.gj}` : zoneAt(n.x, n.z).id
const parse = (id: string) => { const [gi, gj] = id.split(',').map(Number); return { gi, gj } }
/** how far a spot is outside a zone's square (0 = inside) */
export function outside(x: number, z: number, id: string): number {
  const { gi, gj } = parse(id), x0 = gi * ZONE_M - TILE_M / 2, z0 = gj * ZONE_M - TILE_M / 2
  const dx = Math.max(x0 - x, 0, x - (x0 + ZONE_M)), dz = Math.max(z0 - z, 0, z - (z0 + ZONE_M))
  return Math.hypot(dx, dz)
}

export interface Member { id: string; x: number; z: number; y?: number }
/** BETA M360 s2: where a member stands, as zones go (ground = zoneAt / outside; zone-roof.ts adds the tower roofs, their own zone kind) */
export interface ZoneGeo { zoneOf: (m: Member) => string; outside: (m: Member, zone: string) => number }
export const GROUND_GEO: ZoneGeo = { zoneOf: m => zoneAt(m.x, m.z).id, outside: (m, zone) => outside(m.x, m.z, zone) }
/** zone id -> owner id */
export type Owners = Readonly<Record<string, string>>
export interface Handover { zone: string; from: string; to: string | null; why: 'left' | 'gone' | 'yield' }

/** rank: lobby order first (longest-standing), then anyone the lobby has no seat for, by id. Lower = better. */
export function rankOf(order: readonly string[]) {
  return (a: string, b: string) => {
    const ia = order.indexOf(a), ib = order.indexOf(b)
    const ra = ia < 0 ? Infinity : ia, rb = ib < 0 ? Infinity : ib
    return ra !== rb ? ra - rb : a < b ? -1 : a > b ? 1 : 0
  }
}

/** One look at the roster: who owns what now, and every zone that changed hands (for the layer to carry its fight over).
 *  `members` = everyone in the party's Wilds here (me included), settled; `order` = the lobby's order. */
export function stepOwners(prev: Owners, members: readonly Member[], order: readonly string[], geo: ZoneGeo = GROUND_GEO): { owners: Record<string, string>; handovers: Handover[] } {
  const cmp = rankOf(order), byId = new Map(members.map(m => [m.id, m]))
  const inZone = new Map<string, string[]>()   // zone -> members standing in it (strictly)
  for (const m of members) { const z = geo.zoneOf(m); (inZone.get(z) ?? inZone.set(z, []).get(z)!).push(m.id) }
  const owners: Record<string, string> = {}, handovers: Handover[] = []
  // the owned zones: kept while the owner is here and within the margin; else handed to the best-ranked member in it
  for (const [zone, owner] of Object.entries(prev)) {
    const m = byId.get(owner)
    if (m && geo.outside(m, zone) <= ZONE_MARGIN) { owners[zone] = owner; continue }
    const next = [...(inZone.get(zone) ?? [])].filter(id => id !== owner).sort(cmp)[0] ?? null
    handovers.push({ zone, from: owner, to: next, why: m ? 'left' : 'gone' })
    if (next) owners[zone] = next
  }
  // the zones someone stands in that nobody owns: claimed by the best rank there
  for (const [zone, ids] of inZone) if (!(zone in owners)) owners[zone] = [...ids].sort(cmp)[0]
  return { owners, handovers }
}

/** the zones one member runs */
export const zonesOf = (owners: Owners, id: string): string[] => Object.keys(owners).filter(z => owners[z] === id).sort()
/** who runs the zone under a spot (null = nobody: nothing spawns there) */
export const ownerAt = (owners: Owners, x: number, z: number): string | null => owners[zoneAt(x, z).id] ?? null

/** Claims heard on the relay (each owner says which zones it runs). Where one disagrees with my book, both of us claimed it in the
 *  same instant: the better rank keeps it, the other YIELDS (a handover, so the loser's fight goes to the winner). A claim from
 *  someone not here, or past the margin of the zone it names, is stale and ignored. */
export function settleClaims(mine: Owners, heard: readonly { from: string; zones: readonly string[] }[], members: readonly Member[], order: readonly string[], geo: ZoneGeo = GROUND_GEO): { owners: Record<string, string>; handovers: Handover[] } {
  const cmp = rankOf(order), byId = new Map(members.map(m => [m.id, m]))
  const owners: Record<string, string> = { ...mine }, handovers: Handover[] = []
  for (const { from, zones } of heard) {
    const m = byId.get(from)
    if (!m) continue
    for (const zone of zones) {
      if (geo.outside(m, zone) > ZONE_MARGIN) continue
      const cur = owners[zone]
      if (cur === from) continue
      if (cur === undefined || cmp(from, cur) < 0) {
        if (cur !== undefined) handovers.push({ zone, from: cur, to: from, why: 'yield' })
        owners[zone] = from
      }
    }
  }
  return { owners, handovers }
}

// ── s2: THE LIVE BOOK (BETA M348 s2; behind ?bubbles=1, off by default; NO effect on the fight yet) ─────────────────────────────
// Each client keeps one book: every frame it steps the owners from the party's settled roster (stepOwners), then settles them
// against the claims it has heard (settleClaims). It tells the party which zones it runs (ZONE_KIND, on a change and every
// CLAIM_EVERY_MS); a claim not renewed within CLAIM_STALE_MS (a closed tab says nothing) is dropped. Still pure: the layer hands
// in the clock, the roster and what it heard, and does the relaying.
export const ZONE_KIND = 'zone.claim'
export const CLAIM_EVERY_MS = 1000, CLAIM_STALE_MS = 3500, BOOK_LOG = 40
/** the book starts once I have stood in the Wilds this long (wall clock) and this many frames: an arrival's first frames hold the last spot */
export const BOOK_SETTLE_MS = 1500, BOOK_SETTLE_FRAMES = 5
/** ★ M348 s5: THE ONE SWITCH. false = host bubbles only with `?bubbles=1` (the old one-host radius paths run); true = bubbles for every
 *  party in the Wilds, `?bubbles=0` turns them off for one page (the old radius paths: m156-champ-check runs with it).
 *  FLIPPED ON 12-02 (Alex GO after the 12-01 2-profile playtest). */
export const BUBBLES_DEFAULT = true
/** `?bubbles=1` / `?bubbles=0` force it either way; no param = BUBBLES_DEFAULT */
export const bubblesOn = (search: string, def: boolean = BUBBLES_DEFAULT): boolean => {
  const v = new URLSearchParams(search).get('bubbles')
  return v === '1' ? true : v === '0' ? false : def
}
export interface Book {
  owners: Record<string, string>
  heard: Map<string, { zones: string[]; at: number }>
  log: (Handover & { at: number })[]
  /** what I last told the party, and when */
  said: string; saidAt: number
}
export const newBook = (): Book => ({ owners: {}, heard: new Map(), log: [], said: '', saidAt: -Infinity })
/** a claim heard on the relay (kept only if it is well formed) */
export function hearClaim(b: Book, from: string, data: unknown, now: number) {
  const z = (data as { z?: unknown } | null)?.z
  if (!Array.isArray(z) || z.length > 16 || !z.every(s => typeof s === 'string' && /^-?\d+,-?\d+$/.test(s))) return
  b.heard.set(from, { zones: z as string[], at: now })
}
/** One frame of the book. `members` = the settled party here, me included. Returns the claim to send now, or null. */
export function tickBook(b: Book, me: string, members: readonly Member[], order: readonly string[], now: number, geo: ZoneGeo = GROUND_GEO): { z: string[] } | null {
  const here = new Set(members.map(m => m.id))
  for (const [id, c] of b.heard) if (id === me || !here.has(id) || now - c.at > CLAIM_STALE_MS) b.heard.delete(id)
  const step = stepOwners(b.owners, members, order, geo)
  const heard = [...b.heard].map(([from, c]) => ({ from, zones: c.zones }))
  const settled = settleClaims(step.owners, heard, members, order, geo)
  b.owners = settled.owners
  for (const h of [...step.handovers, ...settled.handovers]) b.log.push({ ...h, at: now })
  if (b.log.length > BOOK_LOG) b.log.splice(0, b.log.length - BOOK_LOG)
  const mine = zonesOf(b.owners, me), key = mine.join(';')
  if (key === b.said && now - b.saidAt < CLAIM_EVERY_MS) return null
  b.said = key; b.saidAt = now
  return { z: mine }
}
