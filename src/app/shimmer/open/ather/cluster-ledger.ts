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
// ── s2 (Alex 11-28 20:3x "share both") ──
// GREY RETAKES: a zone the grey takes back (spread-map rollSections' slow return; neglect.ts's loss) is taken back for the whole
// cluster. The record carries each retake WHEN it happened (`grey`) and this season's lost zones (`lost`); per zone the LATEST of
// its clear / retake wins, on every member's save, and a lost zone stays lost for its season.
// SETTLEMENT INFECTION: the held / saved / lost places and their clocks (`infect`) are ONE cluster state while clustered.
//   · JOIN (a member's first send since she joined; the server knows): the better state per place, SAVED > HELD > LOST (the analogue
//     of s1's union), clocks from the keeper whose state won. Only one place can be held: two different held places keep the one
//     whose loss clock has the more time left; the other goes back to what the other save had for it (lost there, else untouched).
//   · IN THE CLUSTER (every later send): a change by one shows for all. A place only moves forward (held -> saved | lost), so a
//     settled place beats a held one; two held places keep the one held first. The same place held on both: the clock that has run
//     furthest (no clock ever runs back, one rule for join and stay).
//   · `next` (the week between infections): the later of the two. LEAVE keeps the cluster's state as of the leave (it is already
//     written into her save every sync). Pings (`sent`) and given/opened stay each keeper's own. No new infection rules or numbers.
// ★ PURE, and server-safe: type imports only (the API route parses with this file).
import type { SpreadState } from './spread'
import type { SpreadMap, Lost } from './spread-map'
import type { Infection } from './infection'

/** the settlement infection as the cluster shares it (infection.ts Infection without the per-keeper pings, told / given / opened) */
export interface LedgerActive { id: string; at: number; online: number; clue: number }
export interface LedgerInfect { season: number; next: number | null; active: LedgerActive | null; saved: string[]; lost: string[] }
export interface ClusterLedger { v: 1; /** zone id -> when it was cleared (ms) */ clean: Record<string, number>; /** clues told, the cluster's count */ told: number
  /** s2: zone id -> when the grey took it back (ms) */ grey?: Record<string, number>; /** s2: zones lost (neglect.ts), newest season only */ lost?: Record<string, Lost>
  /** s2: the one settlement infection state */ infect?: LedgerInfect }
/** infection.ts CLUES (asserted equal in the test: this file may not import it, the route reads it) */
export const LEDGER_CLUES = 7
export const LEDGER_MAX_IDS = 4096
export const LEDGER_MAX_BYTES = 256 * 1024
const ID = /^[A-Za-z0-9_:,.-]{1,48}$/
const num = (t: unknown): t is number => typeof t === 'number' && Number.isFinite(t) && t >= 0

export const emptyLedger = (): ClusterLedger => ({ v: 1, clean: {}, told: 0 })

function times(o: unknown): Record<string, number> {
  const out: Record<string, number> = {}
  if (!o || typeof o !== 'object' || Array.isArray(o)) return out
  let n = 0
  for (const [id, t] of Object.entries(o)) { if (!ID.test(id) || !num(t)) continue; if (++n > LEDGER_MAX_IDS) break; out[id] = Math.floor(t) }
  return out
}
const ids = (v: unknown): string[] => Array.isArray(v) ? [...new Set(v.filter((k): k is string => typeof k === 'string' && ID.test(k)))].slice(0, LEDGER_MAX_IDS).sort() : []
function parseInfect(v: unknown): LedgerInfect | undefined {
  const o = v as Partial<LedgerInfect> | null
  if (!o || typeof o !== 'object' || !num(o.season)) return undefined
  const saved = ids(o.saved), a = o.active as Partial<LedgerActive> | null | undefined
  const active = a && typeof a === 'object' && typeof a.id === 'string' && ID.test(a.id) && !saved.includes(a.id) && num(a.at) && num(a.online)
    ? { id: a.id, at: Math.floor(a.at), online: Math.floor(a.online), clue: num(a.clue) ? Math.min(LEDGER_CLUES, Math.floor(a.clue)) : 0 } : null
  return { season: Math.floor(o.season), next: num(o.next) ? Math.floor(o.next) : null, active, saved, lost: ids(o.lost).filter(k => !saved.includes(k) && k !== active?.id) }
}

/** someone else's bytes (the wire, the db): field by field, bad entries dropped, never throws */
export function parseLedger(v: unknown): ClusterLedger | null {
  const o = v as Partial<ClusterLedger> | null
  if (!o || typeof o !== 'object' || o.v !== 1 || !o.clean || typeof o.clean !== 'object' || Array.isArray(o.clean)) return null
  const told = Number.isFinite(o.told) ? Math.max(0, Math.min(LEDGER_CLUES, Math.floor(o.told as number))) : 0
  const out: ClusterLedger = { v: 1, clean: times(o.clean), told }
  const grey = times(o.grey); if (Object.keys(grey).length) out.grey = grey
  if (o.lost && typeof o.lost === 'object' && !Array.isArray(o.lost)) {
    const lost: Record<string, Lost> = {}
    for (const [id, l] of Object.entries(o.lost as Record<string, Partial<Lost>>).slice(0, LEDGER_MAX_IDS)) if (ID.test(id) && l && num(l.at) && num(l.season)) lost[id] = { at: Math.floor(l.at), season: Math.floor(l.season) }
    if (Object.keys(lost).length) out.lost = lost
  }
  const inf = parseInfect(o.infect); if (inf) out.infect = inf
  return out
}

const sortRec = <T>(r: Record<string, T>): Record<string, T> => Object.fromEntries(Object.keys(r).sort().slice(0, LEDGER_MAX_IDS).map(k => [k, r[k]]))
const later = (a: Record<string, number> = {}, b: Record<string, number> = {}) => { const o = { ...a }; for (const [id, t] of Object.entries(b)) if (!(id in o) || t > o[id]) o[id] = t; return o }

/** s2: the two infection states as one. `join` = her first send since she joined (better state per place), else in the cluster. */
export function mergeInfect(a: LedgerInfect | undefined, b: LedgerInfect | undefined, join: boolean): LedgerInfect | undefined {
  if (!a || !b) return a ?? b
  if (a.season !== b.season) return a.season > b.season ? a : b   // a new season purged the old one
  const saved = [...new Set([...a.saved, ...b.saved])].sort()
  const lostIn = new Set([...a.lost, ...b.lost])
  // candidates for the one held place (never a saved one; in the cluster never a settled one: a place only moves forward)
  const cand = [a.active, b.active].filter((x): x is LedgerActive => !!x && !saved.includes(x.id) && (join || !lostIn.has(x.id)))
  let active: LedgerActive | null = null
  if (cand.length === 2 && cand[0].id === cand[1].id) active = { ...cand[0], at: Math.min(cand[0].at, cand[1].at), online: Math.max(cand[0].online, cand[1].online), clue: cand[cand[0].online >= cand[1].online ? 0 : 1].clue }
  else if (cand.length) active = [...cand].sort(join ? (x, y) => x.online - y.online || y.at - x.at || (x.id < y.id ? -1 : 1) : (x, y) => x.at - y.at || (x.id < y.id ? -1 : 1))[0]
  // JOIN: a held place beats lost. A dropped held place goes back to what the other save had for it (lost there, else nothing).
  const lost = [...lostIn].filter(k => !saved.includes(k) && k !== active?.id).sort()
  const nx = [a.next, b.next].filter((t): t is number => t !== null)
  return { season: a.season, next: nx.length ? Math.max(...nx) : null, active, saved, lost }
}

/** JOIN = UNION: every zone either side cleared (the later clear time), the higher clue count; s2: the later retake per zone, this
 *  season's lost zones, the infection merged (`join` = this is her first send since she joined; see the header) */
export function unionLedger(a: ClusterLedger, b: ClusterLedger, join = true): ClusterLedger {
  const out: ClusterLedger = { v: 1, clean: sortRec(later(a.clean, b.clean)), told: Math.max(a.told, b.told) }
  const grey = later(a.grey, b.grey); if (Object.keys(grey).length) out.grey = sortRec(grey)
  const all = { ...(a.lost ?? {}) }
  for (const [id, l] of Object.entries(b.lost ?? {})) { const h = all[id]; if (!h || l.season > h.season || (l.season === h.season && l.at < h.at)) all[id] = l }
  const top = Math.max(-1, ...Object.values(all).map(l => l.season))
  const lost = Object.fromEntries(Object.entries(all).filter(([, l]) => l.season === top))
  if (Object.keys(lost).length) out.lost = sortRec(lost)
  const inf = mergeInfect(a.infect, b.infect, join); if (inf) out.infect = inf
  return out
}

/** BETA M306 (Alex 11-30: "we reset the wilds but the ruined zones are still void"): the owner's Reset Wilds (M180) also resets the
 *  cluster's record, and from then on a send keeps only what happened AFTER the reset. Without the cut, the next union put every
 *  lost zone straight back into the reset keeper's fresh save (a mate's save, or her own still-open page, holds them). Clears,
 *  retakes and lost zones carry their own time, so each is cut by it; a held place that began before the reset is cut too. The
 *  clue count and the saved / lost settlement lists carry no time and pass (a mate's settlement story is still the cluster's). */
export function ledgerSince(l: ClusterLedger, t: number): ClusterLedger {
  const keep = (r: Record<string, number> = {}) => Object.fromEntries(Object.entries(r).filter(([, at]) => at >= t))
  const out: ClusterLedger = { v: 1, clean: keep(l.clean), told: l.told }
  const grey = keep(l.grey); if (Object.keys(grey).length) out.grey = grey
  const lost = Object.fromEntries(Object.entries(l.lost ?? {}).filter(([, x]) => x.at >= t)); if (Object.keys(lost).length) out.lost = lost
  if (l.infect) out.infect = l.infect.active && l.infect.active.at < t ? { ...l.infect, active: null } : l.infect
  return out
}

/** the shared half of her infection save */
export const infectOf = (i: Infection): LedgerInfect => ({ season: i.season, next: i.next, active: i.active ? { id: i.active.id, at: i.active.at, online: i.active.online, clue: i.active.clue } : null, saved: [...i.saved].sort(), lost: [...i.lost].sort() })

/** what this keeper's own save holds: its clear zones (each stamped when it was cleared), its retakes and lost zones, its clue count
 *  and (s2) its settlement infection */
export function contribution(s: SpreadState, m: SpreadMap, told: number, inf?: Infection | null): ClusterLedger {
  const lost = m.lost ?? {}
  const clean: Record<string, number> = {}
  for (const id of s.clean) if (!lost[id]) clean[id] = Math.floor(m.seen[id] ?? s.at)
  return parseLedger({ v: 1, clean, told, grey: m.grey, lost, ...(inf ? { infect: infectOf(inf) } : {}) }) ?? emptyLedger()
}

/** the cluster's clears, retakes and lost zones written into this keeper's OWN save (LEAVE = EVERYTHING: it is already hers). Per zone
 *  the latest of clear / retake wins; a lost zone of `season` is lost here too. Same objects back = nothing new. */
export function intoSpread(s: SpreadState, m: SpreadMap, l: ClusterLedger, season: number | null = null): { s: SpreadState; m: SpreadMap; added: string[]; retaken: string[]; fell: string[] } {
  const have = new Set(s.clean), lost0 = m.lost ?? {}, lg = l.grey ?? {}
  const ll = season === null ? {} : Object.fromEntries(Object.entries(l.lost ?? {}).filter(([id, x]) => x.season === season && !lost0[id]))
  const fell = Object.keys(ll).sort()
  const gone = (id: string) => !!lost0[id] || id in ll
  const added = Object.keys(l.clean).filter(id => !have.has(id) && !gone(id) && !(m.grey[id] !== undefined && m.grey[id] >= l.clean[id]) && !(lg[id] !== undefined && lg[id] >= l.clean[id])).sort()
  const retaken = s.clean.filter(id => !gone(id) && lg[id] !== undefined && lg[id] > Math.max(m.seen[id] ?? -Infinity, l.clean[id] ?? -Infinity)).sort()
  if (!added.length && !retaken.length && !fell.length) return { s, m, added, retaken, fell }
  const grey = { ...m.grey }, seen = { ...m.seen }
  for (const id of added) { delete grey[id]; seen[id] = l.clean[id] }   // spread-map tend(), at the clear's own time
  for (const id of retaken) grey[id] = lg[id]                            // spread-map rollSections(), at the retake's own time
  const drop = new Set([...retaken, ...fell])
  const at = Math.max(s.at, ...added.map(id => l.clean[id]))
  const m1: SpreadMap = { ...m, grey, seen, ...(fell.length ? { lost: { ...lost0, ...ll } } : {}) }
  return { s: { ...s, at, clean: [...new Set([...s.clean, ...added])].filter(id => !drop.has(id)).sort() }, m: m1, added, retaken, fell }
}

/** a place's state (which is held, saved, lost); the clocks (`next`, `online`) move on their own every tick and are merged by max */
const shape = (x: LedgerInfect) => JSON.stringify({ season: x.season, active: x.active ? { ...x.active, online: 0 } : null, saved: x.saved, lost: x.lost })

/** the higher clue count (and `assigned` never under `told`, as parseInfection keeps it); s2: the cluster's infection state. `sent` =
 *  what this save sent with the request (her save moved since = her newer step is kept, merged as in the cluster). Same object
 *  back = nothing new. */
export function intoInfection(inf: Infection, l: ClusterLedger, sent?: LedgerInfect | null): Infection {
  let out = l.told > inf.told ? { ...inf, told: l.told, assigned: Math.max(inf.assigned, l.told) } : inf
  const rec = l.infect
  if (!rec || rec.season !== inf.season) return out
  const own = infectOf(inf)
  const t: LedgerInfect = sent && shape(sent) === shape(own)
    ? { ...rec, next: own.next === null ? rec.next : rec.next === null ? own.next : Math.max(rec.next, own.next), active: rec.active ? { ...rec.active, online: Math.max(rec.active.online, own.active?.id === rec.active.id ? own.active.online : 0) } : null }
    : mergeInfect(rec, own, false)!
  // the record already holds what she sent: adopting it wholesale is the JOIN rule landing; only `online` she ran since is kept
  if (shape(t) === shape(own) && t.next === own.next && (t.active?.online ?? 0) === (own.active?.online ?? 0)) return out
  const was = inf.active
  const active = t.active ? { ...t.active, sent: was && was.id === t.active.id ? was.sent : [] } : null
  const assigned = was?.id === active?.id ? out.assigned : Math.max(out.told, active?.clue ?? 0)
  out = { ...out, next: t.next, active, saved: t.saved, lost: t.lost, assigned }
  return out
}
