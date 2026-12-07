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

// ── M448 s2 STAND-INS (Alex 12-05 17:52, hub chat: "keep live for now" the functions that lost their only home with the towns,
// until he re-hangs them on buildings he places). ONE of each, on the very building its door was bound to on the full plan
// (doors bind there first, business/doors.ts › doorsOf), so each stands where the plan puts it on his sculpted ground (the
// plan reads the live layer's heights: floors at the ground, nothing floats). `plan` = the rule in doors.ts / market.ts that
// chose the building, so Alex's own building can take the door over later (drop the row here, tag his piece).
export interface StandIn {
  /** what the player does there */ fn: string
  /** the door key kept (a `smith:` key is a prefix: every school's runesmith) */ door: string
  /** a market lot: the town + the trade its deed offers (lot ids move with the sculpt; the trade does not). town '*' = every town (s3) */ lot?: { town: string; trade: string }
  /** where the building came from (the plan rule that bound the door) */ plan: string
}
export const NYX_STAND_INS: readonly StandIn[] = [
  { fn: 'runesmith: cut your school\'s letters (the first errand)', door: 'smith:', plan: "doors.ts doorsOf: at each school's seat, the town's plain building nearest its heart (Veradyn: nearest the Barrier Temple's isle). Every seat's smith stays: each school cuts only its own letters" },
  { fn: 'imbue: Idony seats the letters into a vessel', door: 'front:enchant-temple', plan: "the Citadel's authored Enchant Temple front (towns/plan.ts, citadel), Idony at its door (door-folk.ts)" },
  { fn: 'the Co. trade board (haul contracts)', door: 'front:trade-co', plan: "doors.ts doorsOf: the Citadel's plain building nearest the citadel-hall (the old GE building)" },
  { fn: 'the deed market: buy a business lot', door: 'lot', lot: { town: 'rune-hold', trade: 'smithy' }, plan: "market.ts marketFull: Rune Hold's smithy lot (a turner: the lot nearest the middle band of the town); its deed card" },
  // ── s3 (Alex 12-06 morning: "ALL working shops back as Nyx stand-ins until his buildings replace them"): every town's courser
  // lot / courser yard / smokehouse / gun shop (a `:`-ending door = a prefix), every market lot of every trade (lot town '*'),
  // and Rune Hold's six storefronts. With the Station that is EVERY door the full plan binds (doors.ts doorsFull).
  { fn: 'the courser lots (whole coursers: one per make, Ashcombe / Veradyn / Ashfeld / Citadel)', door: 'front:courserlot:', plan: "doors.ts doorsOf: each make's town, its next free plain building farthest from the heart, after the yard (s2 kept Rune Hold's only)" },
  { fn: 'the courser yards (Core / Trim / Rune parts)', door: 'front:courseryard:', plan: "doors.ts doorsOf: every gun-shop town's free plain building farthest from the heart (s2 kept Fernhollow's only)" },
  { fn: 'the smokehouses: cooking + farmed meat', door: 'front:smokehouse:', plan: "doors.ts doorsOf: each town's plain building nearest the heart that nothing else holds (s2 kept Rune Hold's only)" },
  { fn: 'the gun shops: the five base guns, sights, the sigil', door: 'front:gunshop:', plan: "doors.ts doorsOf: each gun-shop town's plain building (FRONT_SHOPS.gunshop; RULED 11-15 world/rune-hold.md, more in other towns)" },
  ...(['smithy', 'cafe', 'farm', 'kitchen', 'manalic_shop', 'mine'] as const).map(trade => ({ fn: `the deed market: every ${trade} lot`, door: 'lot', lot: { town: '*', trade }, plan: "market.ts marketFull: every town's lots of this trade; their deed cards" })),
  { fn: 'the Kindled Mug (tavern)', door: 'front:kindled-mug', plan: "towns/plan.ts: Rune Hold's authored Kindled Mug front (FRONT_SHOPS['kindled-mug'])" },
  { fn: 'the Forgelight Inn', door: 'front:forgelight-inn', plan: "towns/plan.ts: Rune Hold's authored Forgelight Inn front" },
  { fn: 'the Smithy (decor counter)', door: 'front:smithy', plan: "towns/plan.ts: Rune Hold's authored Smithy front" },
  { fn: 'the Spirit Corner (cafe)', door: 'front:spirit-corner', plan: "towns/plan.ts: Rune Hold's authored Spirit Corner front" },
  { fn: "Eyuun's Bookstore (the audiobook tales)", door: 'front:bookstore', plan: "towns/plan.ts: Rune Hold's authored bookstore front" },
  { fn: "the Shipyard door (Kael's yard: the first weapons handover; the plots stand either way)", door: 'front:shipyard', plan: "doors.ts doorsOf: Rune Hold's building bound to the shipyard (FRONT_SHOPS.shipyard)" },
  // M108 (12-06): two doors M448 left dark that had no other home: Hollis's shop (Kael's ship repair; its owner + ?ship=gate
  // gate in page.tsx opened to every keeper by M498 s3, 12-07) and the Corkhouse (the only place to sell bottles)
  { fn: 'the Corkhouse: sell your bottles (the only buyer)', door: 'front:corkhouse', plan: "doors.ts doorsOf: Rune Hold's free plain building nearest Kael's yard (bound on the full plan after every other door)" },
  { fn: "the manatech shop: Hollis makes the ship's cell housing (M108 repair; every keeper since M498 s3)", door: 'front:manatech', plan: "doors.ts doorsOf: Rune Hold's free plain building nearest the heart, after every other door" },
]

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
  /** the doors that stay lit, on their own buildings. M448: the Station's (Veyra's counter, the spine's act 1-4 desk); s2: the
   *  stand-ins' (NYX_STAND_INS) */
  keepDoorKeys: ['front:station', ...NYX_STAND_INS.filter(s => !s.lot && !s.door.endsWith(':')).map(s => s.door)] as readonly string[],
  keepDoorPrefixes: NYX_STAND_INS.filter(s => s.door.endsWith(':')).map(s => s.door) as readonly string[],
  /** s2: the market lots that stay for sale (by town + trade) */
  keepLots: NYX_STAND_INS.flatMap(s => (s.lot ? [s.lot] : [])) as readonly { town: string; trade: string }[],
  /** M448: the published World Builder zones (Fernhollow's m317-venue concert stage) still stand? */
  zones: false,
  /** M448: the plan's other structures still stand? (Veradyn's Barrier Temple, the Citadel's heritage wall, Gale Haven's
   *  Sky Port towers, cranes and Wet Market stalls; the piers stay either way: they are the ferries' and boats' docks) */
  structures: false,
  /** M461 (Alex 12-05 eve, walking the tutorial: "looks terrible"): the code-built town's STREET NET still drawn round the
   *  Station (Towns.tsx lanes + the Station walk + Rune Hold's authored 1 m paving cells: a flat grey sheet with stair-stepped
   *  edges lying over his sculpted grass and his painted road). The towns whose lanes, walks and paving are no longer drawn;
   *  his World Builder road paint is the street now. Drawing only: the plan keeps them (doors, solids, the old flag). */
  streetsOff: ['rune-hold'] as readonly string[],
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

/** does this market lot (its town + the trade it offers) stay for sale when the clear is on? (M448 s2) */
export const keepsLot = (placeId: string, trade: string | undefined) => !!trade && !clearsWhole(placeId) && NYX_CLEAR.keepLots.some(l => (l.town === placeId || l.town === '*') && l.trade === trade)

/** does this door stay lit when the clear is on? (a market lot's door passes its trade: M448 s2) */
export function keepsDoor(placeId: string, key: string, trade?: string): boolean {
  if (clearsWhole(placeId)) return false
  return NYX_CLEAR.keepDoorKeys.includes(key) || NYX_CLEAR.keepDoorPrefixes.some(p => key.startsWith(p)) || keepsLot(placeId, trade)
}

/** does this authored building (its plan `front` id) stay? */
export const keepsFront = (placeId: string, front: string | undefined) => !!front && !clearsWhole(placeId) && NYX_CLEAR.keepFronts.includes(front)

/** M461: does this town still draw its code-built lanes, walks and paving? (off while the clear is on, for NYX_CLEAR.streetsOff) */
export const streetsShown = (placeId: string) => !(nyxClearOn() && NYX_CLEAR.streetsOff.includes(placeId))

/** M448: the published builder zones the continent stands (none while the clear is on and NYX_CLEAR.zones is false) */
export const zonesShown = <T>(zones: readonly T[]): T[] => (nyxClearOn() && !NYX_CLEAR.zones ? [] : [...zones])
