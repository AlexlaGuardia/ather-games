// ── M323 NYX CLEAR (audit N1; Alex's keep list ruled 11-30, docs/looks/nyx-clear-keeplist/KEEPLIST.md) ──
// Nyx's towns are code-built (open/towns/plan.ts). Alex rebuilds them himself in the World Builder, so this switch takes the
// code-built buildings away. PURE DATA + one flag: no three, no react, no imports from the open world.
//
// s1 = an OWNER PREVIEW only: the switch is ON only with ?nyxclear=1 in the page's URL (then for the rest of the tab;
// ?nyxclear=0 turns it off). View-only: nothing is saved or changed on the server. Without it every town plans, draws, collides and binds its doors exactly as before.
//
// How a cleared town keeps its canon doors still: doors bind in a fixed order to "the next free building"
// (business/doors.ts › doorsOf), so the doors are bound on the FULL plan first and only then filtered (doorsCached). A kept
// door therefore stands on the very building it stood on before (its stand-in), and that building alone stays in the
// cleared plan (foot-solids.ts › cachedPlan). Nothing shifts.
//
// What is NOT a town building and stays: every shipyard plot (Kael's yard incl.: business/shipyard-plots.ts), the Veradyn
// ferry, Gale Haven's port, the Passage cavern, the Citadel's heritage wall, lanes, walks, paving, the town-name boards,
// and every builder zone (m317-venue).

export const NYX_CLEAR = {
  /** cleared WHOLE: every building, the authored ones too, and Rune Hold's Travelers Station field. Its doors (the
   *  storefronts, the Station, Kael's town door, the Corkhouse, the manatech shop) go dark until they move onto Alex's builds. */
  whole: ['rune-hold'] as readonly string[],
  /** everywhere else the generated houses go; these AUTHORED canon buildings stay (by their plan `front` id) */
  keepFronts: ['enchant-temple', 'citadel-hall', 'fallen-cap'] as readonly string[],
  /** the canon doors that stay lit, on their stand-in buildings: the Enchant Temple, the Co.'s office, every runesmith */
  keepDoorKeys: ['front:enchant-temple', 'front:trade-co'] as readonly string[],
  keepDoorPrefixes: ['smith:'] as readonly string[],
} as const

const SESSION_KEY = 'ather:nyxclear'
let forced: boolean | null = null
let fromUrl: boolean | null = null

/** tests (and only tests) force the switch; null = read the URL again */
export function setNyxClear(on: boolean | null) { forced = on; if (on === null) fromUrl = null }

/** is the clear on for this page? (read once from ?nyxclear=1 / the tab's session; never on the server) */
export function nyxClearOn(): boolean {
  if (forced !== null) return forced
  if (fromUrl === null) {
    fromUrl = false
    try {
      if (typeof window !== 'undefined') {
        // sticky for the TAB (sessionStorage: a per-viewer convenience, gone with the tab): the preview survives the page's own
        // navigations (Rune Hold's door from the Ather side); ?nyxclear=0 turns it off
        const q = new URLSearchParams(window.location.search).get('nyxclear')
        if (q === '1' || q === '0') { try { sessionStorage.setItem(SESSION_KEY, q) } catch { /* blocked storage */ } }
        let s: string | null = null
        try { s = sessionStorage.getItem(SESSION_KEY) } catch { /* blocked storage */ }
        fromUrl = (q ?? s) === '1'
      }
    } catch { fromUrl = false }
  }
  return fromUrl
}

/** is this whole place cleared (no building, no door)? */
export const clearsWhole = (placeId: string) => NYX_CLEAR.whole.includes(placeId)

/** does this door stay lit when the clear is on? */
export function keepsDoor(placeId: string, key: string): boolean {
  if (clearsWhole(placeId)) return false
  return NYX_CLEAR.keepDoorKeys.includes(key) || NYX_CLEAR.keepDoorPrefixes.some(p => key.startsWith(p))
}

/** does this authored building (its plan `front` id) stay? */
export const keepsFront = (placeId: string, front: string | undefined) => !!front && !clearsWhole(placeId) && NYX_CLEAR.keepFronts.includes(front)
