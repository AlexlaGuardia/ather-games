// ── DISTRICTS ARE THE ZONES (BETA M445 s1, Alex 12-05 "ZONES RULING") ──────────────────────────────────────────────────────────
// Alex, his words: "the wilds nodes inbetween the cities will stay clear; the hollows are concentrated on the cities but id like
// district nodes to still infect nodes so that if a player doesnt clear a city the grey creeps back.. but a city nodes are isolated so
// once all are clear they stay clear same goes with smaller settlements they have only the one so they are a one and done thing".
// District lines: "lane proposes, I adjust".
//   · region (6 biomes, ather2 regions.json) -> major CITY -> DISTRICTS. Each district = ONE node: its Hollow pockets + a champion.
//   · WILDS nodes (the fused zones of zones.ts, outside every city ring) start CLEAR: no infestation at start.
//   · A city with an UNCLEARED district feeds THE CREEP: grey spreads outward from its ring into nearby wilds nodes, a slight seeded
//     chance per game day (spread-map.ts ZONE_RULE's chance, grace and per-catch-up cap), the front walking out from what it took.
//   · City nodes are ISOLATED: nothing ever greys a district; a cleared district stays clear; all of a city's districts clear = the
//     city is clear for good and stops feeding the creep. Grey it already spread stays, can be cleared, and then stays clean
//     (nothing feeds it any more).
//   · A small season settlement (network s1-N outside a city ring) = ONE node (a CAMP), one and done: cleared once, clear for good.
//     A settlement inside a city ring is one of the city's districts (Plantainbank s1-9, Bryonydell s1-10 in Brightstead).
// District geometry: each district is the union of the Voronoi cells of its SEEDS, clipped to the city ring (so the lines are moved by
// moving seeds: the s2 editor's handle). Ids and working labels (A, B, C...) are build, not canon: names come from Magii / lark.
// Numbers (CREEP) are Jin's; Alex tunes on feel.
// ★ PURE. No three, no react, no storage (s2 adds the save key).
import { GAME_DAY_MS } from './nodes'
import { ZONE_RULE, sectionRoll, dayOf } from './spread-map'

export type Pt = { x: number; z: number }
export interface District {
  /** working label (A, B, C... or the settlement's own name): never player-facing until Magii / lark name it */
  key: string
  /** the season settlement this district IS (its gate opens when the district is cleared) */
  settlement?: string
  /** Voronoi seeds: the district = every point of the ring nearer one of these than any other district's seed */
  seeds: readonly (readonly [number, number])[]
  /** the node site: where its champion stands (a painted square of the city) */
  champ: Pt
}
export interface City { id: string; ring: { x: number; z: number; r: number }; districts: readonly District[] }

/** node id of a district / a camp. Wilds nodes keep their zones.ts ids (`z{gi},{gj}`), so no id can collide. */
export const districtId = (city: string, key: string) => `d:${city}:${key}`
export const campId = (settlement: string) => `c:${settlement}`
export type NodeKind = 'district' | 'camp' | 'wilds'
export const kindOf = (id: string): NodeKind => (id.startsWith('d:') ? 'district' : id.startsWith('c:') ? 'camp' : 'wilds')

export const inRing = (c: City, x: number, z: number) => Math.hypot(x - c.ring.x, z - c.ring.z) <= c.ring.r
export const cityAt = (cities: readonly City[], x: number, z: number): City | null => cities.find(c => inRing(c, x, z)) ?? null

/** which district of `c` owns (x, z): the district of the nearest seed; null outside the ring */
export function districtAt(c: City, x: number, z: number): District | null {
  if (!inRing(c, x, z)) return null
  let best: District | null = null, bd = Infinity
  for (const d of c.districts) for (const [sx, sz] of d.seeds) { const e = (sx - x) ** 2 + (sz - z) ** 2; if (e < bd) { bd = e; best = d } }
  return best
}
/** the node id that owns (x, z) across all cities, or null (wilds / a camp: the caller's zones.ts ownership) */
export function districtIdAt(cities: readonly City[], x: number, z: number): string | null {
  const c = cityAt(cities, x, z); if (!c) return null
  const d = districtAt(c, x, z); return d ? districtId(c.id, d.key) : null
}

// ── state ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** `cleared` = district + camp ids the keeper cleared (only ever grows: isolation). `grey` = wilds nodes the creep holds now (when,
 *  and which city sent it). `calm` = when a wilds node was last cleared (its grace). `rule` = the seeded roll's clock. */
export interface ZoneState {
  v: 1; cleared: string[]; grey: Record<string, { at: number; city: string }>; calm: Record<string, number>
  rule: { seed: number; day: number; since: number }
}
export const freshZones = (now: number, seed: number): ZoneState =>
  ({ v: 1, cleared: [], grey: {}, calm: {}, rule: { seed: seed >>> 0, day: dayOf(now), since: now } })

/** clear = a district / camp cleared once (for good), or a wilds node the creep does not hold */
export const isClear = (s: ZoneState, id: string): boolean => (kindOf(id) === 'wilds' ? !(id in s.grey) : s.cleared.includes(id))

/** a champion went down at t */
export function clearNode(s: ZoneState, id: string, t: number): ZoneState {
  if (kindOf(id) !== 'wilds') return s.cleared.includes(id) ? s : { ...s, cleared: [...s.cleared, id].sort() }
  if (!(id in s.grey)) return s
  const grey = { ...s.grey }; delete grey[id]
  return { ...s, grey, calm: { ...s.calm, [id]: t } }
}
/** grey takes a node: only ever a wilds node (city and camp nodes are ISOLATED: nothing infects them) */
export function greyNode(s: ZoneState, id: string, t: number, city: string): ZoneState {
  if (kindOf(id) !== 'wilds' || id in s.grey) return s
  return { ...s, grey: { ...s.grey, [id]: { at: t, city } } }
}

export const cityCleared = (s: ZoneState, c: City) => c.districts.every(d => s.cleared.includes(districtId(c.id, d.key)))
/** the cities feeding the creep: any district still uncleared */
export const creepSources = (s: ZoneState, cities: readonly City[]) => cities.filter(c => !cityCleared(s, c))

/** THE CREEP (Jin's numbers): the first front is the wilds within `reach` m of an uncleared city's ring; after that the front walks
 *  `step` m out from each node that city's grey holds, never past `maxOut` m beyond the ring. Chance, grace and cap = ZONE_RULE. */
export const CREEP = { reach: 450, step: 600, maxOut: 1600 }

/** wilds nodes the creep could take from city `c` now (clean, not exempt, out of grace) */
export function exposed(s: ZoneState, c: City, wilds: readonly ({ id: string } & Pt)[], t: number, exempt: ReadonlySet<string>): string[] {
  const out = (p: Pt) => Math.hypot(p.x - c.ring.x, p.z - c.ring.z) - c.ring.r
  const held = wilds.filter(n => s.grey[n.id]?.city === c.id)
  return wilds.filter(n => {
    if (n.id in s.grey || exempt.has(n.id) || kindOf(n.id) !== 'wilds') return false
    const o = out(n); if (o <= 0 || o > CREEP.maxOut) return false
    if (t - (s.calm[n.id] ?? s.rule.since) < ZONE_RULE.graceDays * GAME_DAY_MS) return false
    return o <= CREEP.reach || held.some(h => Math.hypot(h.x - n.x, h.z - n.z) <= CREEP.step)
  }).map(n => n.id).sort()
}

/** Roll every game day since the last one up to `now`. Only cities with an uncleared district creep. `wilds` = the wilds nodes
 *  (zones outside every ring). Returns the new state and the nodes that turned (oldest first; at most ZONE_RULE.capPerCatchUp). */
export function rollCreep(s: ZoneState, cities: readonly City[], wilds: readonly ({ id: string } & Pt)[], now: number, exempt: ReadonlySet<string> = new Set()): { s: ZoneState; turned: string[] } {
  const to = dayOf(now)
  if (to <= s.rule.day) return { s, turned: [] }
  let st = s; const turned: string[] = []
  for (let d = s.rule.day + 1; d <= to && turned.length < ZONE_RULE.capPerCatchUp; d++) {
    const t = d * GAME_DAY_MS
    const hits: { id: string; city: string; v: number }[] = []
    for (const c of creepSources(st, cities)) for (const id of exposed(st, c, wilds, t, exempt)) {
      const v = sectionRoll(st.rule.seed, d, id); if (v < ZONE_RULE.chancePerDay && !hits.some(h => h.id === id)) hits.push({ id, city: c.id, v })
    }
    hits.sort((a, b) => a.v - b.v)   // over the cap, the lowest rolls turn
    for (const h of hits) if (turned.length < ZONE_RULE.capPerCatchUp) { st = greyNode(st, h.id, t, h.city); turned.push(h.id) }
  }
  return { s: { ...st, rule: { ...st.rule, day: to } }, turned }
}

// ── settlements ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
type Place = { id: string; x: number; z: number }
const SEASON = /^s\d+-\d+$/
/** a season settlement's node: its city's district when it stands in a ring (by the district's `settlement`, else where it stands),
 *  else its own camp */
export function settlementNode(cities: readonly City[], s: Place): string {
  for (const c of cities) { const d = c.districts.find(q => q.settlement === s.id); if (d) return districtId(c.id, d.key) }
  return districtIdAt(cities, s.x, s.z) ?? campId(s.id)
}
/** the camps: season settlements outside every city ring (one node each) */
export const camps = (cities: readonly City[], settlements: readonly Place[]) =>
  settlements.filter(s => SEASON.test(s.id) && settlementNode(cities, s).startsWith('c:'))
/** settlement ids whose node is cleared (feeds settlement-gates' cleared list: a gate opens with its node) */
export const clearedSettlements = (s: ZoneState, cities: readonly City[], settlements: readonly Place[]) =>
  settlements.filter(p => SEASON.test(p.id) && s.cleared.includes(settlementNode(cities, p))).map(p => p.id).sort()

/** An existing save onto the zone rules, once (keeps every gate a keeper opened): a settlement in the keeper's gates list (or whose
 *  zone `zoneAt` its middle is in the v2 `clean` ledger) counts its node cleared. The wilds start clear: the old ledger's infected
 *  zones are not carried. */
export function migrateZones(o: { clean: readonly string[]; gates: readonly string[]; now: number; seed: number }, cities: readonly City[],
  settlements: readonly Place[], zoneAt: (x: number, z: number) => string | null | undefined): ZoneState {
  const clean = new Set(o.clean), cleared = new Set<string>()
  for (const p of settlements) if (SEASON.test(p.id)) {
    const z = zoneAt(p.x, p.z)
    if (o.gates.includes(p.id) || (z && clean.has(z))) cleared.add(settlementNode(cities, p))
  }
  return { ...freshZones(o.now, o.seed), cleared: [...cleared].sort() }
}

// ── Brightstead's PROPOSED districts (M445 s1; Alex adjusts in creative, s2) ───────────────────────────────────────────────────
// Split along his painted avenues (ather2 v0002 gpaint, Paths layer): the north arm, the western grid (Plantainbank), the tower's
// quarter north of the plaza, the plaza's diamond, the east lots past the north-east avenue, the south-east lots, the south between
// the diagonals, and the south-west (Bryonydell). Each champion stands on a painted square, >= 60 m from the tower, the plaza's
// middle, Greg's stone and every gate (districts.test measures it).
export const BRIGHTSTEAD_CITY: City = {
  id: 'brightstead', ring: { x: -655, z: -150, r: 1100 },
  districts: [
    { key: 'A', seeds: [[-880, -1050], [-860, -820], [-880, -620]], champ: { x: -867, z: -929 } },
    { key: 'Plantainbank', settlement: 's1-9', seeds: [[-1080, -380], [-1180, -130], [-1180, 130]], champ: { x: -1236, z: -404 } },
    { key: 'B', seeds: [[-500, -470], [-380, -330]], champ: { x: -347, z: -367 } },
    { key: 'C', seeds: [[-440, -30], [-650, -180], [-780, 40]], champ: { x: -585, z: -120 } },
    { key: 'D', seeds: [[-180, -480], [-120, -220], [80, -380]], champ: { x: -195, z: -227 } },
    { key: 'E', seeds: [[-60, 300], [180, 420], [80, 600]], champ: { x: -41, z: 261 } },
    { key: 'F', seeds: [[-560, 420], [-420, 620], [-240, 760]], champ: { x: -229, z: 715 } },
    { key: 'Bryonydell', settlement: 's1-10', seeds: [[-920, 760], [-780, 560], [-1000, 450]], champ: { x: -919, z: 825 } },
  ],
}
export const CITIES: readonly City[] = [BRIGHTSTEAD_CITY]
