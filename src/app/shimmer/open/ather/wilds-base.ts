// ── WHICH WILDS (BETA M396 s1, Alex 12-03; docs/plans/m395-ather-map-v2.md §A4) ─────────────────────────────────────────────
// The new Ather map (v2, Alex 12-04 15:5x: ather-map-v2.png IS the map) is baked into public/open/ather2 by
// tools/worldmap/m396/bake_ather2.py (land.py's landmass, seed 396: 36 km2, 6 zone regions, gentle generated relief; Alex sculpts
// on top in the World Builder's 'Ather v2' map). Behind `?ather2=1` every reader of the Wilds tiles goes there instead of the v1 tiles
// (public/open/wilds, cut from the Nyx continent). Flag off = v1, byte for byte: every default below is the v1 value.
//   · the tiles + index:       wildsBase()                       '/open/wilds' | '/open/ather2'
//   · the owner's edit layer:  wildsEditsName()                  'wilds' | 'ather2' (world/<name>-edits.json, builder map <name>)
//   · the M16 relief at parse: wildsRelief(base)                 v1 only (v2 carries its own generated relief)
// PURE apart from reading window.location (absent in node: v2, the default since M396 s2).
// M396 s2 (12-04): SWAPPED. v2 = the Wilds (no flag); v1 = `?wilds1=1` only, kept one cycle as a fallback.

export const WILDS_BASE = '/open/wilds'
export const ATHER2_BASE = '/open/ather2'
export type WildsEditsName = 'wilds' | 'ather2'

/** M396 s2 (Alex 12-04: v2 REPLACES the Wilds): v2 is the default Wilds; the old map answers only `?wilds1=1` (a one-cycle
 *  fallback, listed nowhere). Name kept: true = the v2 map. (`?ather2=1` is now simply the default.) */
export const wilds1FromUrl = (search: string): boolean => { try { return new URLSearchParams(search).get('wilds1') === '1' } catch { return false } }
export const ather2FromUrl = (search: string): boolean => !wilds1FromUrl(search)
const here = (): string => (typeof window !== 'undefined' && window.location ? window.location.search : '')
/** the Wilds tile root for this page (or for a given query string) */
export const wildsBase = (search: string = here()): string => ather2FromUrl(search) ? ATHER2_BASE : WILDS_BASE
/** the owner edit layer that goes with a tile root: v1 = world/wilds-edits.json, v2 = world/ather2-edits.json (starts empty) */
export const wildsEditsName = (base: string = wildsBase()): WildsEditsName => base === ATHER2_BASE ? 'ather2' : 'wilds'
/** the parse-time M16 relief (relief.ts) applies to the v1 tiles only: the v2 land carries its own baked relief */
export const wildsRelief = (base: string): boolean => base !== ATHER2_BASE
/** the public read of an edit layer: v1 keeps its exact URL */
export const wildsEditsUrl = (name: WildsEditsName = wildsEditsName()): string => name === 'ather2' ? '/shimmer/open/wilds-edits?map=ather2' : '/shimmer/open/wilds-edits'

/** §A4 respawn rule: on the v2 map, a spot saved on the v1 land (its tile not in the v2 index, the sea, a block) sets the keeper down
 *  at Greg's stone instead. Flag off (v2 = false) = the spot, always. */
export function v2Spot<T>(v2: boolean, spot: T, onLand: boolean, greg: T): T { return v2 && !onLand ? greg : spot }
