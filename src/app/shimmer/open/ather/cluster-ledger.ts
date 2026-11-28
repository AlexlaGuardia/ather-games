// ── A CLUSTER SHARES THE WILDS AND THE INFECTION STORY (BETA M161; canon 4bdec6b "one clear = one step for all") ──────────────
// Alex's cut (11-28): JOIN = UNION — every Wilds zone either keeper has cleared counts cleared for the cluster, and the clue count
// is the higher of the two. LEAVE = EVERYTHING — she keeps her own progress plus every clear and clue the cluster earned while she
// was in it.
// Built as ONE grow-only record per cluster on the server (lib/accounts/clusters.ts `clusterLedger`), merged by `unionLedger`:
//   · each member's client sends what its own save holds (`contribution`) and gets the cluster's record back;
//   · the reply is written into the member's OWN save at once (`intoSpread`, `intoInfection`), every sync, so there is nothing
//     to do on leave and a crash loses nothing: what she saw while in is already hers.
// A clear carries WHEN it happened (the spread map's `seen` stamp, which `tend` writes on a clear). A zone the grey took back on
// this keeper's ground AFTER that clear stays grey here (spread-map.ts's own rule, unchanged); a later clear by anyone wins again.
// Lost zones (neglect.ts) stay lost. No new infection rules: only `told` (and `assigned` under it) rises to the higher count.
// ★ PURE, and server-safe: type imports only (the API route parses with this file).
import type { SpreadState } from './spread'
import type { SpreadMap } from './spread-map'
import type { Infection } from './infection'

export interface ClusterLedger { v: 1; /** zone id -> when it was cleared (ms) */ clean: Record<string, number>; /** clues told, the cluster's count */ told: number }
/** infection.ts CLUES (asserted equal in the test: this file may not import it, the route reads it) */
export const LEDGER_CLUES = 7
export const LEDGER_MAX_IDS = 4096
export const LEDGER_MAX_BYTES = 256 * 1024
const ID = /^[A-Za-z0-9_:,.-]{1,48}$/

export const emptyLedger = (): ClusterLedger => ({ v: 1, clean: {}, told: 0 })

/** someone else's bytes (the wire, the db): field by field, bad entries dropped, never throws */
export function parseLedger(v: unknown): ClusterLedger | null {
  const o = v as Partial<ClusterLedger> | null
  if (!o || typeof o !== 'object' || o.v !== 1 || !o.clean || typeof o.clean !== 'object' || Array.isArray(o.clean)) return null
  const clean: Record<string, number> = {}
  let n = 0
  for (const [id, t] of Object.entries(o.clean)) {
    if (!ID.test(id) || typeof t !== 'number' || !Number.isFinite(t) || t < 0) continue
    if (++n > LEDGER_MAX_IDS) break
    clean[id] = Math.floor(t)
  }
  const told = Number.isFinite(o.told) ? Math.max(0, Math.min(LEDGER_CLUES, Math.floor(o.told as number))) : 0
  return { v: 1, clean, told }
}

/** JOIN = UNION: every zone either side cleared (the later clear time), and the higher clue count */
export function unionLedger(a: ClusterLedger, b: ClusterLedger): ClusterLedger {
  const clean: Record<string, number> = { ...a.clean }
  for (const [id, t] of Object.entries(b.clean)) if (!(id in clean) || t > clean[id]) clean[id] = t
  const ids = Object.keys(clean).sort()
  return { v: 1, clean: Object.fromEntries(ids.slice(0, LEDGER_MAX_IDS).map(id => [id, clean[id]])), told: Math.max(a.told, b.told) }
}

/** what this keeper's own save holds: its clear zones (each stamped when it was cleared) and its clue count */
export function contribution(s: SpreadState, m: SpreadMap, told: number): ClusterLedger {
  const lost = m.lost ?? {}
  const clean: Record<string, number> = {}
  for (const id of s.clean) if (!lost[id]) clean[id] = Math.floor(m.seen[id] ?? s.at)
  return parseLedger({ v: 1, clean, told }) ?? emptyLedger()
}

/** the cluster's clears written into this keeper's OWN save (LEAVE = EVERYTHING: it is already hers). Same objects back = nothing new. */
export function intoSpread(s: SpreadState, m: SpreadMap, l: ClusterLedger): { s: SpreadState; m: SpreadMap; added: string[] } {
  const have = new Set(s.clean), lost = m.lost ?? {}
  const added = Object.keys(l.clean).filter(id => !have.has(id) && !lost[id] && !(m.grey[id] !== undefined && m.grey[id] >= l.clean[id])).sort()
  if (!added.length) return { s, m, added }
  const grey = { ...m.grey }, seen = { ...m.seen }
  for (const id of added) { delete grey[id]; seen[id] = l.clean[id] }   // spread-map tend(), at the clear's own time
  const at = Math.max(s.at, ...added.map(id => l.clean[id]))
  return { s: { ...s, at, clean: [...new Set([...s.clean, ...added])].sort() }, m: { ...m, grey, seen }, added }
}

/** the higher clue count (and `assigned` never under `told`, as parseInfection keeps it). Same object back = nothing new. */
export function intoInfection(inf: Infection, l: ClusterLedger): Infection {
  if (l.told <= inf.told) return inf
  return { ...inf, told: l.told, assigned: Math.max(inf.assigned, l.told) }
}
