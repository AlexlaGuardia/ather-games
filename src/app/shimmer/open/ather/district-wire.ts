// ── DISTRICTS WIRED INTO THE WILDS (BETA M445 s2; rules = districts.ts, Alex 12-05 ZONES RULING + 14:10 calls) ─────────────────
// The bridge between the zone rules (districts.ts ZoneState: cleared districts/camps, the creep's grey wilds) and the page, which
// still speaks the old spread LEDGER (spread.ts `clean`: every node not in it has a champion + Hollows, drives the map, the guest
// view and the cluster ledger). The ZoneState is the truth; `clean` is DERIVED from it every time (cleanOf), so every older reader
// keeps working unchanged:
//   · WILDS zones (zones.ts, outside every ring, not a camp's) are clean unless the creep holds them.
//   · RINGED zones (a zone whose middle is inside a city ring) are city ground: always clean, no champion (districts replace them).
//   · DISTRICT nodes (d:<city>:<key>) stand at their champion spot; clean once cleared, for good.
//   · A CAMP (a season settlement outside every ring) is ONE node: the zone its middle stands in; clean once cleared, for good,
//     and the creep never takes it (isolated).
// ★ PURE but for the guarded load/save at the bottom (per garden, v2 Wilds suffix: GARDEN_KEY_SPECS 'ather.zones.v1').
import { gardenKey } from '@/lib/keeper-local'
import type { WildsNode } from './nodes'
import { wildsStateKey } from './wilds-base'
import { campId, clearNode, districtId, districtIdAt, greyNode, inRing, isClear, kindOf, settlementNode, type City, type ZoneState } from './districts'

type Place = { id: string; x: number; z: number }
const SEASON = /^s\d+-\d+$/
export interface ZoneModel {
  /** the district nodes (champion spots), shaped as Wilds nodes so the fight, the plumes and the Hollows treat them as any node */
  districts: WildsNode[]
  /** zone ids inside a city ring: city ground, no champion of their own */
  ringed: ReadonlySet<string>
  /** zone id -> camp id (c:<settlement>), and back */
  campOfZone: ReadonlyMap<string, string>; zoneOfCamp: ReadonlyMap<string, string>
  /** the wilds zones the creep can take (outside every ring, not a camp's) */
  wilds: WildsNode[]
  /** the camps' zones (each one node, one and done) */
  camps: WildsNode[]
}

/** Build the model. `zones` = the fused zones (zones.ts), `zoneAt` = the zone owning a point (the page's per-tile owner). */
export function zoneModel(zones: readonly WildsNode[], cities: readonly City[], settlements: readonly Place[], zoneAt: (x: number, z: number) => string | null | undefined): ZoneModel {
  const near = (x: number, z: number) => { let b: WildsNode | null = null, bd = Infinity; for (const n of zones) { const d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd) { bd = d; b = n } } return b }
  const districts: WildsNode[] = []
  for (const c of cities) for (const d of c.districts) {
    const t = near(d.champ.x, d.champ.z); if (!t) continue
    const { quiet: _q, ...rest } = t; void _q
    districts.push({ ...rest, id: districtId(c.id, d.key), x: d.champ.x, z: d.champ.z })
  }
  const campOfZone = new Map<string, string>(), zoneOfCamp = new Map<string, string>()
  for (const p of settlements) if (SEASON.test(p.id)) {
    const node = settlementNode(cities, p); if (kindOf(node) !== 'camp') continue
    const z = zoneAt(p.x, p.z) ?? near(p.x, p.z)?.id; if (!z || campOfZone.has(z)) continue
    campOfZone.set(z, node); zoneOfCamp.set(node, z)
  }
  const ringed = new Set(zones.filter(n => !campOfZone.has(n.id) && cities.some(c => inRing(c, n.x, n.z))).map(n => n.id))
  const wilds = zones.filter(n => !ringed.has(n.id) && !campOfZone.has(n.id))
  const camps = zones.filter(n => campOfZone.has(n.id))
  return { districts, ringed, campOfZone, zoneOfCamp, wilds, camps }
}

/** the ZoneState node a ledger id stands for: a camp's zone -> its camp; a district / wilds id -> itself; a ringed zone -> null */
export function nodeOf(m: ZoneModel, id: string): string | null {
  if (m.ringed.has(id)) return null
  return m.campOfZone.get(id) ?? id
}
/** the ledger id (page node id) of a ZoneState node: a camp -> its zone */
export const ledgerId = (m: ZoneModel, node: string) => m.zoneOfCamp.get(node) ?? node

/** THE DERIVED LEDGER: every page node id that is clear now (sorted) */
export function cleanOf(s: ZoneState, m: ZoneModel): string[] {
  const out = new Set<string>(m.ringed)
  for (const n of m.wilds) if (isClear(s, n.id)) out.add(n.id)
  for (const [z, c] of m.campOfZone) if (isClear(s, c)) out.add(z)
  for (const d of m.districts) if (isClear(s, d.id)) out.add(d.id)
  return [...out].sort()
}

/** a champion went down on page node `id` at t (a district, a camp's zone, a grey wilds zone; a ringed zone does nothing) */
export function downAt(s: ZoneState, m: ZoneModel, id: string, t: number): ZoneState {
  const n = nodeOf(m, id); if (!n) return s
  if (kindOf(n) === 'wilds' && !m.wilds.some(w => w.id === n)) return s   // not a node of this world
  return clearNode(s, n, t)
}
/** fold an outside ledger (the cluster's union, a check's write) into the state: every id it holds clean is cleared here too */
export function absorb(s: ZoneState, m: ZoneModel, clean: readonly string[], t: number): ZoneState {
  let st = s; for (const id of clean) st = downAt(st, m, id, t); return st
}
/** grey a wilds zone by hand (tuning / checks); districts and camps refuse (isolation) */
export const greyAt = (s: ZoneState, m: ZoneModel, id: string, t: number, city = 'tune'): ZoneState =>
  (m.wilds.some(w => w.id === id) ? greyNode(s, id, t, city) : s)

/** M445 s4: who owns the GROUND at (x, z): inside a city ring the district (d:<city>:<key>) owns it, never the old ringed zone (those
 *  are always clean, so an uncleared district read "cleared ground"); outside every ring, `rest` (the page's zone owner). `cities` is
 *  read per call (the published District edits move the lines live). */
export const districtFirst = <T>(cities: () => readonly City[], rest: (x: number, z: number) => T) =>
  (x: number, z: number): string | T => districtIdAt(cities(), x, z) ?? rest(x, z)

/** a settlement's node as a page node: its district node (inside a ring) or its camp's zone */
export function settlementLedgerNode(m: ZoneModel, cities: readonly City[], p: Place): WildsNode | null {
  const node = settlementNode(cities, p)
  if (kindOf(node) === 'district') return m.districts.find(d => d.id === node) ?? null
  const z = m.zoneOfCamp.get(node); return m.camps.find(n => n.id === z) ?? null
}

// ── save (per garden; the v2 Wilds keep their own copy, like every node-state key) ─────────────────────────────────────────────
export const ZONES_KEY = 'ather.zones.v1'
export function parseZones(v: unknown): ZoneState | null {
  const o = v as Partial<ZoneState> | null
  if (!o || typeof o !== 'object' || o.v !== 1) return null
  const r = o.rule; if (!r || ![r.seed, r.day, r.since].every(Number.isFinite)) return null
  const cleared = Array.isArray(o.cleared) ? [...new Set(o.cleared.filter((x): x is string => typeof x === 'string' && kindOf(x) !== 'wilds'))].sort() : []
  const grey: ZoneState['grey'] = {}
  if (o.grey && typeof o.grey === 'object') for (const [k, g] of Object.entries(o.grey)) if (g && Number.isFinite(g.at) && typeof g.city === 'string' && kindOf(k) === 'wilds') grey[k] = { at: g.at, city: g.city }
  const calm: Record<string, number> = {}
  if (o.calm && typeof o.calm === 'object') for (const [k, t] of Object.entries(o.calm)) if (Number.isFinite(t)) calm[k] = t as number
  return { v: 1, cleared, grey, calm, rule: { seed: r.seed >>> 0, day: r.day, since: r.since } }
}
export function loadZones(): ZoneState | null { try { return parseZones(JSON.parse(localStorage.getItem(gardenKey(wildsStateKey(ZONES_KEY))) ?? 'null')) } catch { return null } }
export function saveZones(s: ZoneState): void { try { localStorage.setItem(gardenKey(wildsStateKey(ZONES_KEY)), JSON.stringify(s)) } catch { /* private window */ } }
export { campId }
