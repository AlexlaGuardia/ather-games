// BETA M403 s1 (Alex 12-03, tutorial spine › The map ties it together): the fold map's Ather / Athernyx TOGGLE appears only
// once the keeper has visited Greg, and the Ather side's places list unlocks in STORY ORDER:
//   Moonwell Glade -> Brightstead -> the keeper's garden -> friends -> Lingston.
// Each step is a flag in the tutorial save (glade-tutorial.ts › Tut); a place shows only when it AND every step before it are open.
//   toggle       = t.greg.welcome (existing: Greg's welcome heard = the keeper has visited Greg)
//   glade        = always
//   brightstead  = t.mapOpen.brightstead (NEW, set by the act-5 slice: Greg sends the keeper to Brightstead's champion);
//                  a save WITHOUT `mapOpen` (every keeper of the old tutorial) reads t.greg.wilds, the old flow's "Greg sends
//                  you into the Wilds", so the live tutorial's way out (Gregory's waymark) is never taken away
//   garden       = t.folded (existing: Greg folded the keeper's garden, garden-fold.ts › gardenOpen)
//   friends      = t.mapOpen.friends (NEW, the act-7 slice)
//   lingston     = t.mapOpen.lingston (NEW, the act-7 slice: "visit the ATC garden")
// ★ NO REGRESSION: a save WITHOUT `mapOpen` that has a garden (every keeper past the tutorial, every legacy keeper) sees it all,
//   and so does the OWNER. `mapOpen` present (even {}) = a keeper on the new spine (the spine's act-1 slice gives newborns `{}`),
//   where the strict order holds. PURE: no storage here but the read-only peek at the bottom.
import { gardenKey } from '@/lib/keeper-local'
import { parseTut, TUT_KEY, type Tut } from './glade-tutorial'

export type MapPlace = 'glade' | 'brightstead' | 'garden' | 'friends' | 'lingston'
/** Alex's story order (12-03) */
export const MAP_PLACES: readonly MapPlace[] = ['glade', 'brightstead', 'garden', 'friends', 'lingston']
/** the steps with no flag of their own before M403: what the later act slices set (openMapPlace) */
export type MapFlag = 'brightstead' | 'friends' | 'lingston'
export const MAP_FLAGS: readonly MapFlag[] = ['brightstead', 'friends', 'lingston']

export interface MapUnlock { toggle: boolean; places: ReadonlySet<MapPlace> }
export const ALL_OPEN: MapUnlock = { toggle: true, places: new Set(MAP_PLACES) }

/** the toggle: visited Greg (his welcome heard), or a garden already (an older save), or the owner */
export const mapToggleOpen = (t: Tut, owner = false) => owner || !t.live || t.greg.welcome || t.folded

function stepOpen(t: Tut, p: MapPlace): boolean {
  switch (p) {
    case 'glade': return true
    case 'brightstead': return t.mapOpen ? t.mapOpen.brightstead === 'open' : t.greg.wilds
    case 'garden': return t.folded
    case 'friends': return t.mapOpen?.friends === 'open'
    case 'lingston': return t.mapOpen?.lingston === 'open'
  }
}

/** the places listed, in story order: the leading run of open steps (a later flag never skips an earlier place) */
export function placesOpen(t: Tut, owner = false): ReadonlySet<MapPlace> {
  if (owner || !t.live || (!t.mapOpen && t.folded)) return new Set(MAP_PLACES)
  const s = new Set<MapPlace>()
  for (const p of MAP_PLACES) { if (!stepOpen(t, p)) break; s.add(p) }
  return s
}

export const mapUnlock = (t: Tut, owner = false): MapUnlock => ({ toggle: mapToggleOpen(t, owner), places: placesOpen(t, owner) })

/** what the act slices call: open one step (idempotent; puts the keeper on the strict spine order if not already) */
export const openMapPlace = (t: Tut, p: MapFlag): Tut => (t.mapOpen?.[p] === 'open' ? t : { ...t, mapOpen: { ...t.mapOpen, [p]: 'open' } })

/** READ only (never writes a first save): for pages that do not own the tutorial save (the continent map's Ather tab).
 *  No record: a keeper who has played before is legacy (all open); a brand-new one has not visited Greg. */
export function peekMapUnlock(owner = false): MapUnlock {
  try {
    const t = parseTut(JSON.parse(localStorage.getItem(gardenKey(TUT_KEY)) ?? 'null'))
    if (t) return mapUnlock(t, owner)
    const played = localStorage.getItem(gardenKey('ather.garden.v1')) !== null || localStorage.getItem(gardenKey('open.works.v1')) !== null
    return played || owner ? ALL_OPEN : { toggle: false, places: new Set<MapPlace>(['glade']) }
  } catch { return ALL_OPEN }
}
