// ── WHICH WILDS (BETA M396 s1, Alex 12-03; docs/plans/m395-ather-map-v2.md §A4) ─────────────────────────────────────────────
// The new Ather map (v2) is baked into public/open/wilds2 (tools/worldmap/wilds2/texas.py: the Spirit Meadows as a flat plane in
// the shape of Texas, for Alex to sculpt). Behind `?wilds2=1` every reader of the Wilds tiles goes there instead of the v1 tiles
// (public/open/wilds, cut from the Nyx continent). Flag off = v1, byte for byte: every default below is the v1 value.
//   · the tiles + index:       wildsBase()                       '/open/wilds' | '/open/wilds2'
//   · the owner's edit layer:  wildsEditsName()                  'wilds' | 'wilds2' (world/<name>-edits.json, builder map <name>)
//   · the M16 relief at parse: wildsRelief(base)                 v1 only (v2's relief is Alex's own sculpt)
// PURE apart from reading window.location (absent in node: v1).

export const WILDS_BASE = '/open/wilds'
export const WILDS2_BASE = '/open/wilds2'
export type WildsEditsName = 'wilds' | 'wilds2'

/** is the v2 map asked for in this query string (`?wilds2=1`) */
export const wilds2FromUrl = (search: string): boolean => { try { return new URLSearchParams(search).get('wilds2') === '1' } catch { return false } }
const here = (): string => (typeof window !== 'undefined' && window.location ? window.location.search : '')
/** the Wilds tile root for this page (or for a given query string) */
export const wildsBase = (search: string = here()): string => wilds2FromUrl(search) ? WILDS2_BASE : WILDS_BASE
/** the owner edit layer that goes with a tile root: v1 = world/wilds-edits.json, v2 = world/wilds2-edits.json (starts empty) */
export const wildsEditsName = (base: string = wildsBase()): WildsEditsName => base === WILDS2_BASE ? 'wilds2' : 'wilds'
/** the parse-time M16 relief (relief.ts) applies to the v1 tiles only: the v2 plane stays as Alex sculpts it */
export const wildsRelief = (base: string): boolean => base !== WILDS2_BASE
/** the public read of an edit layer: v1 keeps its exact URL */
export const wildsEditsUrl = (name: WildsEditsName = wildsEditsName()): string => name === 'wilds2' ? '/shimmer/open/wilds-edits?map=wilds2' : '/shimmer/open/wilds-edits'

/** §A4 respawn rule: on the v2 map, a spot saved on the v1 land (its tile not in the v2 index, the sea, a block) sets the keeper down
 *  at Greg's stone instead. Flag off (v2 = false) = the spot, always. */
export function v2Spot<T>(v2: boolean, spot: T, onLand: boolean, greg: T): T { return v2 && !onLand ? greg : spot }
