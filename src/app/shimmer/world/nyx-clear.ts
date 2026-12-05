// ── M323 NYX CLEAR (audit N1; Alex's keep list ruled 11-30, docs/looks/nyx-clear-keeplist/KEEPLIST.md) ──
// Nyx's towns are code-built (open/towns/plan.ts). Alex rebuilds them himself in the World Builder, so this switch takes the
// code-built buildings away. PURE DATA + one flag: no three, no react, no imports from the open world.
//
// s1 (M323) = an OWNER PREVIEW behind ?nyxclear=1. M448 (12-05): ON for everyone in the browser; ?nyxclear=0 = the old towns
// for that tab. View-only: nothing is saved or changed on the server.
//
// How a cleared town keeps its canon doors still: doors bind in a fixed order to "the next free building"
// (business/doors.ts › doorsOf), so the doors are bound on the FULL plan first and only then filtered (doorsCached). A kept
// door therefore stands on the very building it stood on before (its stand-in), and that building alone stays in the
// cleared plan (foot-solids.ts › cachedPlan). Nothing shifts.
//
// What is NOT a town building and stays: every shipyard plot (Kael's yard incl.: business/shipyard-plots.ts), the Veradyn
// ferry, Gale Haven's port, the Passage cavern, the Citadel's heritage wall, lanes, walks, paving, the town-name boards,
// and every builder zone (m317-venue).

// ── M448 (Alex 12-05: "remove the buildings for now and just focus on the terrain" · "Remove all but the Station" · "start
// from scratch, i can mark the foundations as i sculpt"). THE ONE LIST: what still stands on Nyx's surface. The clear is now
// ON FOR EVERY PLAYER in the browser (no flag needed); ?nyxclear=0 in the URL brings the old code-built towns back for that tab
// (a view-only preview, nothing saved). Nothing is deleted: plan.ts still plans every town, doors.ts still binds every door
// on the full plan, the zones are still published; this list only decides what is drawn, solid and lit.
export const NYX_CLEAR = {
  /** cleared WHOLE (every building incl. the Station's, and the Station field). M448: none: Rune Hold keeps its Station. */
  whole: [] as readonly string[],
  /** the AUTHORED buildings that stay (by their plan `front` id). M448: only the Travelers Station (Rune Hold). */
  keepFronts: ['station'] as readonly string[],
  /** the doors that stay lit, on their own buildings. M448: only the Station's (Veyra's counter, the spine's act 1-4 desk). */
  keepDoorKeys: ['front:station'] as readonly string[],
  keepDoorPrefixes: [] as readonly string[],
  /** M448: the published World Builder zones (Fernhollow's m317-venue concert stage) still stand? */
  zones: false,
  /** M448: the plan's other structures still stand? (Veradyn's Barrier Temple, the Citadel's heritage wall, Gale Haven's
   *  Sky Port towers, cranes and Wet Market stalls; the piers stay either way: they are the ferries' and boats' docks) */
  structures: false,
} as const
/** The M323 keep list (11-30, Alex ruled; docs/looks/nyx-clear-keeplist/KEEPLIST.md), kept for the record: Rune Hold cleared
 *  whole, the Enchant Temple, the Citadel hall, the Fallen Cap, the Co. office and every runesmith stood. Not read by the game. */
export const NYX_CLEAR_M323 = {
  whole: ['rune-hold'], keepFronts: ['enchant-temple', 'citadel-hall', 'fallen-cap'], keepDoorKeys: ['front:enchant-temple', 'front:trade-co'], keepDoorPrefixes: ['smith:'],
} as const

const SESSION_KEY = 'ather:nyxclear'
let forced: boolean | null = null
let fromUrl: boolean | null = null

/** tests (and only tests) force the switch; null = read the URL again */
export function setNyxClear(on: boolean | null) { forced = on; if (on === null) fromUrl = null }

/** is the clear on for this page? M448: ON in the browser unless ?nyxclear=0 (read once, then sticky for the tab); off with no
 *  window (node: tests and checks read the full plan unless they force it); never on the server */
export function nyxClearOn(): boolean {
  if (forced !== null) return forced
  if (fromUrl === null) {
    fromUrl = false
    try {
      if (typeof window !== 'undefined') {
        // sticky for the TAB (sessionStorage: a per-viewer convenience, gone with the tab): the choice survives the page's own
        // navigations (Rune Hold's door from the Ather side); ?nyxclear=1 turns it back on
        const q = new URLSearchParams(window.location.search).get('nyxclear')
        if (q === '1' || q === '0') { try { sessionStorage.setItem(SESSION_KEY, q) } catch { /* blocked storage */ } }
        let s: string | null = null
        try { s = sessionStorage.getItem(SESSION_KEY) } catch { /* blocked storage */ }
        fromUrl = (q ?? s) !== '0'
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

/** M448: the published builder zones the continent stands (none while the clear is on and NYX_CLEAR.zones is false) */
export const zonesShown = <T>(zones: readonly T[]): T[] => (nyxClearOn() && !NYX_CLEAR.zones ? [] : [...zones])
