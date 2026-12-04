// BETA M399 s1: PLAYER WAYPOINTS (Alex 12-03: "player-only, NAMEABLE, their OWN dropdown"). A keeper drops a waypoint on the
// Ather Wilds fold map (Add, then a click on the map), names it, picks it in the waypoints dropdown (never the Stops list: no
// NPC / settlement / place rows ever live here) and the compass points at the picked one. Rename and Delete in the same row.
// Saved per keeper (WAYPOINTS_KEY in KEEPER_KEY_SPECS), so it rides keeper swaps and the cloud save like the map filter.
// Positions are WORLD coords of the streamed Wilds (the fold map's area view + the compass both read world coords).
// Pure rules (tested in waypoints.test.ts) + a tiny store; shared/waypoint-map.tsx is the view.
import { useSyncExternalStore } from 'react'
import { keeperKey } from '@/lib/keeper-local'

export const WAYPOINTS_KEY = 'open.waypoints.v1'
export const MAX_WAYPOINTS = 20
export const WAYPOINT_NAME_MAX = 24
export const WAYPOINT_COLOUR = '#f2a5d8'   // a colour of its own: not the waymarks' teal, Greg's gold or a settlement's sand

export interface Waypoint { id: string; name: string; x: number; z: number }
export interface Waypoints { v: 1; list: Waypoint[]; picked: string | null }
export const NO_WAYPOINTS: Waypoints = { v: 1, list: [], picked: null }

/** The plain default name: 'Waypoint N', the lowest N no waypoint is called yet. */
export function defaultWaypointName(list: readonly Waypoint[]): string {
  const used = new Set(list.map(w => w.name))
  for (let n = 1; ; n++) if (!used.has(`Waypoint ${n}`)) return `Waypoint ${n}`
}

/** A typed name -> the stored one (spaces collapsed, trimmed, capped); '' = refuse (the old name stays). */
export function cleanWaypointName(raw: string): string {
  return raw.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, WAYPOINT_NAME_MAX).trim()
}

const fin = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)

/** A stored value -> waypoints (junk rows dropped, ids unique, capped; a picked id that is gone = none). */
export function parseWaypoints(raw: unknown): Waypoints {
  const r = raw as Partial<Waypoints> | null
  if (!r || typeof r !== 'object' || r.v !== 1 || !Array.isArray(r.list)) return NO_WAYPOINTS
  const list: Waypoint[] = [], ids = new Set<string>()
  for (const w of r.list as Partial<Waypoint>[]) {
    if (!w || typeof w.id !== 'string' || !w.id || ids.has(w.id) || !fin(w.x) || !fin(w.z)) continue
    const name = cleanWaypointName(typeof w.name === 'string' ? w.name : '') || defaultWaypointName(list)
    ids.add(w.id); list.push({ id: w.id, name, x: w.x, z: w.z })
    if (list.length >= MAX_WAYPOINTS) break
  }
  const picked = typeof r.picked === 'string' && ids.has(r.picked) ? r.picked : null
  return { v: 1, list, picked }
}

/** Drop a waypoint at (x, z): it takes the default name and becomes the picked one. Full = unchanged. */
export function addWaypoint(s: Waypoints, x: number, z: number, id: string): Waypoints {
  if (s.list.length >= MAX_WAYPOINTS || !fin(x) || !fin(z) || s.list.some(w => w.id === id)) return s
  return { v: 1, list: [...s.list, { id, name: defaultWaypointName(s.list), x, z }], picked: id }
}
export function renameWaypoint(s: Waypoints, id: string, raw: string): Waypoints {
  const name = cleanWaypointName(raw)
  if (!name || !s.list.some(w => w.id === id && w.name !== name)) return s
  return { ...s, list: s.list.map(w => (w.id === id ? { ...w, name } : w)) }
}
export function removeWaypoint(s: Waypoints, id: string): Waypoints {
  if (!s.list.some(w => w.id === id)) return s
  return { v: 1, list: s.list.filter(w => w.id !== id), picked: s.picked === id ? null : s.picked }
}
export function pickWaypoint(s: Waypoints, id: string | null): Waypoints {
  const to = id && s.list.some(w => w.id === id) ? id : null
  return to === s.picked ? s : { ...s, picked: to }
}
export const pickedWaypoint = (s: Waypoints): Waypoint | null => s.list.find(w => w.id === s.picked) ?? null

/** The compass mark for the picked waypoint (none picked = none). */
export function waypointMarks(s: Waypoints): { x: number; z: number; color: string; title: string }[] {
  const w = pickedWaypoint(s)
  return w ? [{ x: w.x, z: w.z, color: WAYPOINT_COLOUR, title: w.name }] : []
}

// ── the store (per keeper) ───────────────────────────────────────────────────────────────────────────────────────
const subs = new Set<() => void>()
let cache: { key: string; raw: string | null; v: Waypoints } | null = null
function read(): Waypoints {
  if (typeof window === 'undefined') return NO_WAYPOINTS
  let key = WAYPOINTS_KEY, raw: string | null = null
  try { key = keeperKey(WAYPOINTS_KEY); raw = localStorage.getItem(key) } catch { /* private window */ }
  if (cache && cache.key === key && cache.raw === raw) return cache.v
  let v = NO_WAYPOINTS; try { v = raw ? parseWaypoints(JSON.parse(raw)) : NO_WAYPOINTS } catch { v = NO_WAYPOINTS }
  cache = { key, raw, v }; return v
}
export const getWaypoints = read
export function putWaypoints(fn: (s: Waypoints) => Waypoints) {
  const was = read(), next = fn(was)
  if (next === was) return
  try { localStorage.setItem(keeperKey(WAYPOINTS_KEY), JSON.stringify(next)) } catch { /* this page only */ }
  for (const f of subs) f()
}
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const useWaypoints = (): Waypoints => useSyncExternalStore(sub, read, () => NO_WAYPOINTS)
export const newWaypointId = () => `wp${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`

// ── placing: the Add button arms the map; the next click on it drops the waypoint (never persisted) ─────────────
let armed = false
const armSubs = new Set<() => void>()
export function setPlacing(on: boolean) { if (armed !== on) { armed = on; for (const f of armSubs) f() } }
export const usePlacing = () => useSyncExternalStore(f => { armSubs.add(f); return () => { armSubs.delete(f) } }, () => armed, () => false)
