// BETA M397: which icon kinds the keeper switched off on the map (the legend's click-to-filter), remembered per keeper
// (MAP_FILTER_KEY in KEEPER_KEY_SPECS). Pure parse/toggle + a tiny store; ui/map-icons.tsx is the view.
import { useSyncExternalStore } from 'react'
import { keeperKey } from '@/lib/keeper-local'

export const MAP_FILTER_KEY = 'open.mapfilter.v1'

/** Every kind of mark the map draws, in the legend's order. ONE family: gates/settlements, waypoints, shops, nodes,
 *  mates, the player (M399 gates + player waypoints wear `gate` / `waymark`). */
export const MAP_ICON_KINDS = ['player', 'mate', 'waymark', 'gate', 'settlement', 'shop', 'node', 'quest', 'lost'] as const
export type MapIconKind = typeof MAP_ICON_KINDS[number]
/** The player is never filtered off: you always see where you stand. */
export const FILTERABLE = (k: MapIconKind) => k !== 'player'

/** A stored value -> the hidden kinds (unknown kinds and junk dropped; the player can never be hidden). */
export function parseHidden(raw: unknown): MapIconKind[] {
  if (!Array.isArray(raw)) return []
  const out: MapIconKind[] = []
  for (const k of raw) if ((MAP_ICON_KINDS as readonly string[]).includes(k) && FILTERABLE(k as MapIconKind) && !out.includes(k as MapIconKind)) out.push(k as MapIconKind)
  return out
}
export const toggleHidden = (hidden: readonly MapIconKind[], k: MapIconKind): MapIconKind[] =>
  !FILTERABLE(k) ? [...hidden] : hidden.includes(k) ? hidden.filter(h => h !== k) : [...hidden, k]

const subs = new Set<() => void>()
let cache: { key: string; raw: string | null; v: MapIconKind[] } | null = null
const NONE: MapIconKind[] = []
function read(): MapIconKind[] {
  if (typeof window === 'undefined') return NONE
  let key = MAP_FILTER_KEY, raw: string | null = null
  try { key = keeperKey(MAP_FILTER_KEY); raw = localStorage.getItem(key) } catch { /* private window */ }
  if (cache && cache.key === key && cache.raw === raw) return cache.v
  let v = NONE; try { v = raw ? parseHidden(JSON.parse(raw)) : NONE } catch { v = NONE }
  cache = { key, raw, v }; return v
}
export function setHidden(v: readonly MapIconKind[]) {
  try { localStorage.setItem(keeperKey(MAP_FILTER_KEY), JSON.stringify(parseHidden(v))) } catch { /* this page only */ }
  for (const f of subs) f()
}
export function useHiddenKinds(): MapIconKind[] {
  return useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, read, () => NONE)
}
