// THE WORKSHOP ROOMS + THE PLANNING TABLE — what a keeper builds on the home plot (2026-11-17, play / Jin 2 95f19652).
//
// Canon (game/ather-rework-2026-11.md › WORKSHOP ROOMS, RULED 11-16 + 11-17): no lone crafting stations; the keeper
// builds ROOMS through a planning table: alchemy, smith, cooking, carpentry, stonemason, and the RINNSHOP (rinsticks,
// bait, catches readied for the hearth). Jin's: the table, rooms, sizes, costs, timings, which Moglin trade pairs.
// Alex's design (11-16 night): a table you plan at, ghost-blue pieces, the mats listed at the table, scaffolding timed
// by the size of the job, deconstruct.
//
// ★ SLICE 1 builds WHOLE ROOMS (a room is one placed footprint), not wall-by-wall pieces. A room is the unit every
// canon line talks about, and a room you can stand in and use beats a wall kit you have to assemble before anything
// works. Pieces can come later inside the same footprint.
//
// ★ PURE: no React, no three, no DOM except the guarded load/save. Plot-local metres (plot.ts frame).
import type { Pickable } from '../shared/aim-pick'
import type { Box } from '../terrain-world'
import { squareAt, sqId, GATE, GREG_PLOT_ANCHOR as GREG, THRESHOLD, PATH_START, GROUND_Y } from './plot'
import { gardenKey } from '@/lib/keeper-local'
import { countOf, take, give, ITEM_GROUP, HOTBAR, SLOTS, baitYield, type Inv, type Stack } from '../shared/inventory'
import { MAX_CHESTS, putIn, withdraw, adoptBank, bankCount, bankTake, type Bank } from './garden-bank'
import { BED_UI, PLANTER_UI } from './planter-lines'
import { isPlanterBox, planterCap } from './planter-box-ids'   // M241 s2
import { FILET } from './cooking'   // M206: the Rinnshop's Filet tab
import { FURNITURE, isPlanned, BEDS_MAX, PIECE_JOBS, MAX_PIECES, KEEPSTONES, keepstoneFor, ALC_LIVE, isWallPiece, sameBuildKind, type Job } from './furniture'
import { adoptWork, adoptOut, stockJobs, type Work, type Station } from './station-queue'
import { adoptUpper, levelBase, type Level } from './plot-floors'
import { adoptCols, type Cols } from './plot-cols'
import { adoptStairs, type Stairs } from './plot-stairs'
import { adoptDecks, type Decks } from './plot-decks'
import { adoptFound, adoptFoundCells, floorAt } from './plot-found'
import { cellMid, shaftBlocked, shaftTop } from './lift'
import { normQ, quad, quadBounds, quadsHit, rectQuad, isWholeQ, looseOk, type Rect, type Quad } from './build-prefs'
import { BODY_R } from '../shared/locomotion'
import { buildSolids, opens, raised as onWallTops, type SolidPart } from './build-catalog'   // M169 s2: what of a cut piece blocks
import { adoptStore, type Stored } from './plot-store'   // M144
import { adoptWalls, adoptCarry, adoptRoof, adoptFloors, adoptPaid, wallRects, type Walls, type RoofStyle, type Floors } from './plot-walls'

export type RoomKind = 'rinnshop' | 'farm' | 'cooking' | 'alchemy' | 'smith' | 'carpentry' | 'stonemason'
export interface RoomDef {
  name: string
  /** one short line for the table's card */
  blurb: string
  /** footprint in metres before turning: w across the front, d front to back */
  w: number; d: number
  cost: readonly { id: string; n: number }[]
  /** how long the scaffolding stands (the job's size) */
  raiseMs: number
  /** false = drawn on the table but not buildable yet (a coming-soon card, never a dead end) */
  open: boolean
}
// Costs are goldwood logs only on purpose: it is the one material a new keeper can gather (Forestry 1), and a room
// that asks for something you cannot reach yet is a locked door, not a choice. Tune with play.
// M378 (Alex, Magii athernyx 97c814e): EVERY ROOM IS A PAD on screen: Herb / Hearth / Woodwork / Rinn / Smith / Stone Pad.
// Display names only: kinds, ids, save keys stay (save compatibility). The Alchemy room is not one of the six (no ruling yet).
export const ROOMS: Readonly<Record<RoomKind, RoomDef>> = {
  rinnshop:   { name: 'Rinn Pad',   blurb: 'Rinsticks are built here, bait is cut and catches readied for the hearth.', w: 8, d: 6, cost: [{ id: 'goldwood_log', n: 16 }], raiseMs: 90_000, open: true },
  farm:       { name: 'Herb Pad', blurb: 'Soil beds for crops, and a composter that eats what you give it and what the pad cannot hold.', w: 8, d: 6, cost: [{ id: 'goldwood_log', n: 18 }], raiseMs: 100_000, open: true },
  cooking:    { name: 'Hearth Pad', blurb: 'A hearth that roasts your catch and the meat you bring home from the Smokehouse.', w: 8, d: 6, cost: [{ id: 'goldwood_log', n: 20 }], raiseMs: 120_000, open: true },
  // M57 (Alex 11-20): alchemy is a FURNITURE SET (alchemy-set.ts), not a room. Closes when the set goes live; a room already
  // raised is taken down and paid back by retireRooms (workshop.tsx runs it once on load while ALC_LIVE).
  alchemy:    { name: 'Alchemy room', blurb: 'A cauldron that boils crystals, shards and saps into potions.', w: 8, d: 6, cost: [{ id: 'goldwood_log', n: 24 }], raiseMs: 120_000, open: !ALC_LIVE },
  // OPEN M134 s1 (Alex 11-24): its bench fits metal edges / tips (edges.ts). Blurb = PLACEHOLDER for @lark.
  smith:      { name: 'Smith Pad',     blurb: 'Fits metal edges to your Starwillow Pruner and Spike. The metal comes from the continent.', w: 8, d: 7, cost: [{ id: 'goldwood_log', n: 24 }], raiseMs: 150_000, open: true },
  carpentry:  { name: 'Woodwork Pad', blurb: 'Saw logs, strip bark, tap sap, and make furniture for your plot.', w: 8, d: 6, cost: [{ id: 'goldwood_log', n: 20 }], raiseMs: 120_000, open: true },
  // OPEN 11-18 (BETA M17): its bench binds Spikes (ather/focuses.ts, Magii 5626aaf); its own stonework comes later. The blurb is a
  // PLACEHOLDER for @lark (promises only what the bench does).
  stonemason: { name: 'Stone Pad',    blurb: 'Spikes are made here. Stone is cut into bricks and crystal into panes.', w: 8, d: 7, cost: [{ id: 'goldwood_log', n: 24 }], raiseMs: 150_000, open: true },
}
export const ROOM_ORDER: readonly RoomKind[] = ['rinnshop', 'farm', 'cooking', 'alchemy', 'smith', 'carpentry', 'stonemason']

/** The planning table: a fixture beside Greg on the start ground. */
export const TABLE = { x: GREG.x + 6, z: GREG.z - 10 }
export const TABLE_REACH = 2.6
/** BETA M96 (Alex 11-23: "the planning table id like to be able to mele it to break it and place it somewhere else like other
 *  items"): three hits pop the table into the bag as this item; set from the bag it is a placed PIECE like any furniture, and
 *  everything the table does (E, the plan, its keep-clear, the idle Moglins' arc) follows it. One per keeper: never made or
 *  sold, and a second cannot be set while one stands. A keeper who never moved it keeps the fixture at TABLE (no save change). */
export const TABLE_ITEM = 'planning_table'
/** Where the keeper's planning table stands now: the fixture (never moved), the placed piece, or null (it is in the bag). */
export function tableAt(w: Pick<Works, 'tableMoved' | 'pieces'>): { x: number; z: number; q: number } | null {
  if (!w.tableMoved) return { x: TABLE.x, z: TABLE.z, q: 0 }
  const p = w.pieces.find(x => x.item === TABLE_ITEM)
  return p ? { x: p.x, z: p.z, q: p.q } : null
}
export const BENCH_REACH = 2.4
/** The cluster path's own ground on the plot: circles along its line from PATH_START out over the corner, which is the way it
 *  leaves (meadow.ts gardenPath: straight off the corner toward the Green, the island's south-west diagonal), PATH_W wide + 1 m. */
export const PATH_KEEP_R = 4
const PATH_KEEP = [0, 4, 8, 12, 16].map(t => ({ x: PATH_START.x - t * Math.SQRT1_2, z: PATH_START.z + t * Math.SQRT1_2, r: PATH_KEEP_R }))
/** Ground kept clear of rooms, walls and pieces: the gate (where it stands NOW: the Green's centre since M52), the threshold you
 *  arrive on, Greg's anchor, the table, and the path's line. ★ 11-22 Alex bug: the corner where the gate USED to stand read as
 *  taken, because the path start still kept a 10 m disc that was sized for the old corner gate beside it (-146, 128); it now
 *  keeps only the path's own line, so the old gate's ground builds. */
const KEEP_FIXED: readonly { x: number; z: number; r: number }[] = [
  { x: GATE.x, z: GATE.z, r: 9 }, { x: THRESHOLD.x, z: THRESHOLD.z, r: 6 }, { x: GREG.x, z: GREG.z, r: 4 }, ...PATH_KEEP,
]
export const TABLE_KEEP_R = 4
/** The table's never-moved keep-clear (an older caller's view); placement reads keepClear(works), which follows the table. */
export const KEEP_CLEAR: readonly { x: number; z: number; r: number }[] = [...KEEP_FIXED, { x: TABLE.x, z: TABLE.z, r: TABLE_KEEP_R }]
/** M96: the keep-clear as it stands: the fixed ground, plus the table's circle wherever the table is (none while it is in the bag). */
export function keepClear(w: Pick<Works, 'tableMoved' | 'pieces'>): readonly { x: number; z: number; r: number }[] {
  const t = tableAt(w)
  return t ? [...KEEP_FIXED, { x: t.x, z: t.z, r: TABLE_KEEP_R }] : KEEP_FIXED
}
export const WALL_H = 4.8, WALL_T = 0.3, DOOR_W = 2.2   // M50: 3.2 -> 4.8 (plot-walls.ts WALL_H is the same family)

/** A placed room. `q` = quarter turns (0..3); the door is on the front (local −z at q 0, turning with it). */
/** M531: a Pad only planned: where it will stand. Build turns it into a Room (paid, raise started then). */
export interface PlannedRoom { id: string; kind: RoomKind; x: number; z: number; q: number }
export interface Room {
  id: string; kind: RoomKind; x: number; z: number; q: number; placedAt: number; doneAt: number
  /** M55 leftover: this prefab room's own foundation (plot-found), 0 / 0.6 / 1.2; absent = the old plot-wide Works.found */
  found?: number
  /** the room's own store (ROOM_STORE_SLOTS, that room's materials only; Alex 11-17). Absent = empty. */
  store?: Stack[]
  /** M43: finished goods wait here (up to OUT_CAP of an item) until taken; `work` is the stockpile/focus state (station-queue.ts). Absent = none. */
  out?: Stack[]
  work?: Work
  /** BETA M97 s1 (Alex 11-23: "make them just the base with the important bits and let the player build around it"): a SHELL
   *  room is its floor and the furniture inside (Alex 11-23 look call: "just the floor and the furniture inside, the walls and
   *  building around the rooms can go"): no walls, roof, door frame or scaffolding; the keeper builds round it with the
   *  plot pieces. Every room placed since M97 is one. M276 (Alex 11-29: "the rooms that i built early still have walls"): a room
   *  saved before M97 loads as a shell too (adoptRoom), so no save keeps the old walled room. */
  shell?: true
}
/** A KEEPSTONE standing on the plot (canon 5a20b8f, ather-rework WORKSHOP ROOMS (6): a Blankstone pedestal whose top opens
 *  on a set crystal's light; never "chest" to a player). A door into the garden bank; each adds CHEST_SLOTS. The code and
 *  the save keep the word `chest` (the save field shipped as `chests` an hour before the ruling). `crystal` = the item
 *  set inside: the basic one is a raw mana shard; found uniques set higher crystals, look only, never more space. */
export interface Chest { id: string; x: number; z: number; q: number; placedAt: number; crystal?: string }
/** A piece of furniture or decor standing on the plot (furniture.ts). Picked up, it is the bag item `item` again. */
export interface Piece { id: string; item: string; x: number; z: number; q: number; placedAt: number; /** M48: a lift's car level (lift.ts); absent = the ground */ lv?: number; /** M169 s2: a door's leaves / a window's shutters stand open (E); absent = shut */ open?: true; /** BETA M333: the Sorbz set in a Sorbz Cradle (its bag item, shared/sorbz.ts); absent = empty */ sorbz?: string }
export interface Works { v: 1; rooms: Room[]; chests: Chest[]; pieces: Piece[]; /** M143: pieces only PLANNED (slabs, panels): not solid, not near, nothing paid. Apart from `pieces`, so no reader can take one for real; Build moves them over */ planned?: Piece[]; /** M531 (Alex 12-10, plan first / pay on build): Pads PLANNED from the builder: nothing paid, no scaffolding; Build pays them and starts the raise */ plannedRooms?: PlannedRoom[]; /** M37: the keeper's own walls (plot-walls.ts); an older save has none */ walls?: Walls; /** M37 slice 2: the house's roof style */ roof?: RoofStyle; /** M37 slice 3: painted floor cells */ floors?: Floors; /** M37 slice 4: rooms whose floor and roof are built (room key to its m²); see plot-bom.ts */ paid?: Record<string, number>; /** M47: the floors above the ground one (plot-floors.ts); an older save has none = one storey */ upper?: Level[]; /** M54: ground-floor columns (plot-cols.ts) */ cols?: Cols; /** M56: ground-floor stairs (plot-stairs.ts) */ stairs?: Stairs; /** M56 (a): ground-floor open floor, patios (plot-decks.ts) */ decks?: Decks; /** M55: the house's foundation height (plot-found.ts), 0 / 0.6 / 1.2 */ found?: number; /** M96: the planning table has left its first spot (it is a placed piece now, or in the bag); see tableAt */ tableMoved?: true; /** M220: the starter Keepstone was moved here (absent = its first spot by the planning table) */ starter?: { x: number; z: number; q: number }; /** M231: the starter Keepstone is in the bag (punched up); placing a plain Keepstone stands it again */ starterOut?: true; /** M55 slice 2: per house, per room cell */ foundCells?: Record<string, number>; /** 11-22: a take-down's leftover fraction of a plank per item (plot-walls raze), carried to the next */ wallCarry?: Record<string, number>; /** M144: built pieces taken down, kept for the next plan (plot-store.ts); a save from before it has none */ stored?: Record<string, Stored> }
/** M37: is this rectangle in a drawn wall (plot-walls.ts)? */
const inDrawnWall = (w: Works, r: { x0: number; x1: number; z0: number; z1: number }, pad = 0) => wallRects(w.walls ?? {}).some(b => r.x0 - pad < b.x1 && r.x1 + pad > b.x0 && r.z0 - pad < b.z1 && r.z1 + pad > b.z0)
export const freshWorks = (): Works => ({ v: 1, rooms: [], chests: [], pieces: [] })

const turned = (def: RoomDef, q: number) => (q % 2 === 0 ? { hw: def.w / 2, hd: def.d / 2 } : { hw: def.d / 2, hd: def.w / 2 })
/** The room's ground rectangle (axis-aligned: quarter turns only). */
export function footprint(kind: RoomKind, x: number, z: number, q: number) {
  const { hw, hd } = turned(ROOMS[kind], q)
  return { x0: x - hw, x1: x + hw, z0: z - hd, z1: z + hd }
}
/** Local (across, depth) → plot metres. Front is local −z. */
export function toWorld(r: Pick<Room, 'x' | 'z' | 'q'>, lx: number, lz: number) {
  const q = ((r.q % 4) + 4) % 4
  const [wx, wz] = q === 0 ? [lx, lz] : q === 1 ? [-lz, lx] : q === 2 ? [-lx, -lz] : [lz, -lx]
  return { x: r.x + wx, z: r.z + wz }
}
/** Where you stand to work the room: just inside, before the back wall. */
export const benchOf = (r: Room) => toWorld(r, 0, ROOMS[r.kind].d / 2 - 1.4)
/** M183: where a keeper stands to work the bench: 1.2 m in front of it (the Glade's roomSpot, glade-people-check). */
export const useSpotOf = (r: Pick<Room, 'kind' | 'x' | 'z' | 'q'>) => toWorld(r, 0, ROOMS[r.kind].d / 2 - 1.4 - 1.2)
/** M183 (Alex 11-25: "if the rooms floor could let us place over it the player could design it as they want"): a room is a
 *  pad. A piece may stand anywhere on its floor; it crowds the bench only when it is IN the bench (a floor slab may lie under
 *  it) or stands where a keeper's body works it (the use spot, BODY_R round). Touching either is fine (5 mm of float slack). */
export function crowdsBench(r: Room, item: string, mine: Quad): boolean {
  if (FURNITURE[item]?.slab) return false
  const b = benchOf(r), u = useSpotOf(r), spot = { x0: u.x - BODY_R, x1: u.x + BODY_R, z0: u.z - BODY_R, z1: u.z + BODY_R }
  return quadsHit(mine, rectQuad(quadBounds(b.x, b.z, 2.4, 0.8, r.q)), -0.005) || quadsHit(mine, rectQuad(spot), -0.005)
}
/** The door's middle, on the front wall. */
export const doorOf = (r: Room) => toWorld(r, 0, -ROOMS[r.kind].d / 2)

// ── BUILD COSTS PAY FROM THE KEEPSTONE FIRST (Alex 11-18: "it should automatically use items from the keepstone
// first"). The bank and the bag count together; the bank pays, the bag tops up the rest. The table stands beside the
// starter Keepstone, so a keeper who banked their logs never has to carry them back out to build. ─────────────────────
export type Cost = readonly { id: string; n: number }[]
/** How many of an item a build can draw on: the garden bank plus the bag. */
export const haveFor = (inv: Inv, bank: Bank | null | undefined, id: string) => countOf(inv, id) + (bank ? bankCount(bank, id) : 0)
/** The first line of a cost the bank and bag together cannot meet, or undefined when it is met. */
export const shortOf = (cost: Cost, inv: Inv, bank?: Bank | null) => cost.find(c => haveFor(inv, bank, c.id) < c.n)
/** Pay a cost bank-first. Null when bank + bag fall short; inputs are never mutated. */
export function payCost(cost: Cost, inv: Inv, bank?: Bank | null): { inv: Inv; bank: Bank | null } | null {
  let b: Bank | null = bank ?? null, out: Inv | null = inv
  for (const c of cost) {
    const fromBank = b ? Math.min(c.n, bankCount(b, c.id)) : 0
    if (fromBank && b) { b = bankTake(b, c.id, fromBank); if (!b) return null }
    const rest = c.n - fromBank
    if (rest) { out = out && take(out, c.id, rest); if (!out) return null }
  }
  return { inv: out!, bank: b }
}

/** M276 (Alex 11-29: "lets raise the total rooms of a single type you can place in one plot to at least 5 for now.. we can test and
 *  adjust"): how many rooms OF EACH KIND one plot holds. Was 1 (canPlace refused a second). THE dial; canPlace and the table read it. */
export const ROOMS_PER_KIND = 5
/** M276: rooms of `kind` standing on the plot (raised or going up) */
export const roomsOfKind = (works: Works, kind: RoomKind) => works.rooms.reduce((n, r) => n + (r.kind === kind ? 1 : 0), 0)
/** M531: rooms of `kind` standing or planned: what the per-kind cap counts */
export const roomsAndPlanned = (works: Works, kind: RoomKind) => roomsOfKind(works, kind) + (works.plannedRooms ?? []).reduce((n, r) => n + (r.kind === kind ? 1 : 0), 0)
export type PlaceVerdict = { ok: true } | { ok: false; why: string }
export function canPlace(works: Works, owned: ReadonlySet<string>, kind: RoomKind, x: number, z: number, q: number, inv?: Inv, bank?: Bank | null): PlaceVerdict {
  const def = ROOMS[kind]
  if (!def.open) return { ok: false, why: `The ${def.name} is not ready to build yet.` }
  if (roomsOfKind(works, kind) >= ROOMS_PER_KIND) return { ok: false, why: `A plot holds ${ROOMS_PER_KIND} of each room, and ${ROOMS_PER_KIND} of this one stand already.` }
  if (roomsAndPlanned(works, kind) >= ROOMS_PER_KIND) return { ok: false, why: `A plot holds ${ROOMS_PER_KIND} of each room. Your plan already has the rest.` }   // M531 (placeholder words, @lark)
  const f = footprint(kind, x, z, q)
  for (let sx = f.x0; sx <= f.x1 + 1e-6; sx += Math.min(2, f.x1 - f.x0)) for (let sz = f.z0; sz <= f.z1 + 1e-6; sz += Math.min(2, f.z1 - f.z0)) {
    const s = squareAt(Math.min(sx, f.x1 - 1e-3), Math.min(sz, f.z1 - 1e-3))
    if (!s || !owned.has(sqId(s.i, s.j))) return { ok: false, why: 'Build on ground you hold.' }
  }
  for (const k of keepClear(works)) {
    const cx = Math.max(f.x0, Math.min(k.x, f.x1)), cz = Math.max(f.z0, Math.min(k.z, f.z1))
    if (Math.hypot(cx - k.x, cz - k.z) < k.r) return { ok: false, why: 'Leave room around the gate, Gregory and the table.' }
  }
  for (const o of works.rooms) {
    const g = footprint(o.kind, o.x, o.z, o.q)
    // M97 s2 (Alex 11-23: "the player could place multiple next to each other"): rooms may stand FLUSH, edge to edge; only a
    // real overlap refuses (5 mm of float slack, the same rule as furniture). Was a 1 m gap.
    if (f.x0 < g.x1 - 0.005 && f.x1 > g.x0 + 0.005 && f.z0 < g.z1 - 0.005 && f.z1 > g.z0 + 0.005) return { ok: false, why: `That overlaps your ${ROOMS[o.kind].name}.` }
  }
  for (const o of works.plannedRooms ?? []) {   // M531: a planned Pad holds its ground like a standing one
    const g = footprint(o.kind, o.x, o.z, o.q)
    if (f.x0 < g.x1 - 0.005 && f.x1 > g.x0 + 0.005 && f.z0 < g.z1 - 0.005 && f.z1 > g.z0 + 0.005) return { ok: false, why: `That overlaps your planned ${ROOMS[o.kind].name}.` }
  }
  if (inDrawnWall(works, f)) return { ok: false, why: 'Your own walls are in the way.' }
  if (inv) { const short = shortOf(def.cost, inv, bank); if (short) return { ok: false, why: `Needs ${short.n} ${short.id.replace(/_/g, ' ')} (you have ${haveFor(inv, bank, short.id)}).` } }
  return { ok: true }
}
/** Place a room: the mats leave the bag and the scaffolding goes up. Null when it cannot. */
export function place(works: Works, owned: ReadonlySet<string>, inv: Inv, kind: RoomKind, x: number, z: number, q: number, now = Date.now(), bank?: Bank | null): { works: Works; inv: Inv; bank: Bank | null; room: Room } | null {
  if (!canPlace(works, owned, kind, x, z, q, inv, bank).ok) return null
  const paid = payCost(ROOMS[kind].cost, inv, bank); if (!paid) return null
  const room: Room = { id: `${kind}-${now.toString(36)}`, kind, x: Math.round(x), z: Math.round(z), q: ((q % 4) + 4) % 4, placedAt: now, doneAt: now + ROOMS[kind].raiseMs, shell: true }   // M97: every new room is a shell
  return { works: { ...works, rooms: [...works.rooms, room] }, inv: paid.inv, bank: paid.bank, room }
}
/** M531: PLAN a Pad: the same ground rules as placing it, from no bag, nothing spent, no raise yet. `from` = the planned Pad being moved. */
export function planRoom(works: Works, owned: ReadonlySet<string>, kind: RoomKind, x: number, z: number, q: number, now = Date.now(), from?: string): { works: Works; planned: PlannedRoom } | { why: string } {
  const w = from ? unplanRoom(works, from) : works, v = canPlace(w, owned, kind, x, z, q)
  if (!v.ok) return { why: v.why }
  const taken = new Set([...w.rooms.map(r => r.id), ...(w.plannedRooms ?? []).map(r => r.id)]); let n = 0, id = ''
  do id = `${kind}-${now.toString(36)}${n ? `-${n}` : ''}`, n++; while (taken.has(id))
  const planned: PlannedRoom = { id, kind, x: Math.round(x), z: Math.round(z), q: ((q % 4) + 4) % 4 }
  return { works: { ...w, plannedRooms: [...(w.plannedRooms ?? []), planned] }, planned }
}
export const unplanRoom = (w: Works, id: string): Works => { const rest = (w.plannedRooms ?? []).filter(r => r.id !== id), { plannedRooms: _p, ...o } = w; void _p; return rest.length ? { ...o, plannedRooms: rest } : o }
/** M531: the planned Pad under a point */
export const plannedRoomAt = (w: Pick<Works, 'plannedRooms'>, x: number, z: number): PlannedRoom | null =>
  (w.plannedRooms ?? []).find(r => { const f = footprint(r.kind, r.x, r.z, r.q); return x >= f.x0 && x <= f.x1 && z >= f.z0 && z <= f.z1 }) ?? null
/** M531: a planned Pad, built: its scaffolding goes up NOW (the raise starts at Build, not at planning) */
export const raisePlanned = (p: PlannedRoom, now: number): Room => ({ id: p.id, kind: p.kind, x: p.x, z: p.z, q: p.q, placedAt: now, doneAt: now + ROOMS[p.kind].raiseMs, shell: true })
export const adoptPlannedRooms = (v: unknown): PlannedRoom[] => Array.isArray(v) ? v.filter((r: PlannedRoom) => r && typeof r.id === 'string' && r.kind in ROOMS && Number.isFinite(r.x) && Number.isFinite(r.z)).map((r: PlannedRoom) => ({ id: r.id, kind: r.kind, x: r.x, z: r.z, q: Number.isFinite(r.q) ? ((r.q % 4) + 4) % 4 : 0 })) : []
export const raised = (r: Room, now = Date.now()) => now >= r.doneAt
export const progress = (r: Room, now = Date.now()) => Math.max(0, Math.min(1, (now - r.placedAt) / Math.max(1, r.doneAt - r.placedAt)))

/** The walls a walker collides with: back + two sides + the front either side of the door. Scaffolding is solid too. */
/** M97: a shell room's working bench, as a ground box (the keeper's own walls keep off it). */
export function benchBox(r: Room): Rect { const b = benchOf(r); return quadBounds(b.x, b.z, 2.4, 0.8, r.q) }
export function wallsOf(r: Room, lift = 0): Box[] {   // lift: the room's foundation (plot-found roomLift; M55)
  if (r.shell) return []   // M97 (Alex 11-23: "just the floor and the furniture inside"): no walls, no door frame
  const f = footprint(r.kind, r.x, r.z, r.q), y0 = GROUND_Y - 0.5, y1 = GROUND_Y + lift + WALL_H, t = WALL_T
  const q = r.q % 4, out: Box[] = []
  const xs = (x0: number, x1: number, z0: number, z1: number) => out.push({ x0, x1, y0, y1, z0, z1 })
  // the four sides in world terms; the door side is the one the front faces
  const front = q === 0 ? 'z0' : q === 1 ? 'x1' : q === 2 ? 'z1' : 'x0'
  const side = (s: 'x0' | 'x1' | 'z0' | 'z1') => {
    const along = s[0] === 'z' ? [f.x0, f.x1] : [f.z0, f.z1], at = f[s], a0 = at - t / 2, a1 = at + t / 2
    const seg = (b0: number, b1: number) => (s[0] === 'z' ? xs(b0, b1, a0, a1) : xs(a0, a1, b0, b1))
    if (s !== front) { seg(along[0], along[1]); return }
    const mid = (along[0] + along[1]) / 2
    seg(along[0], mid - DOOR_W / 2); seg(mid + DOOR_W / 2, along[1])
  }
  for (const s of ['x0', 'x1', 'z0', 'z1'] as const) side(s)
  return out
}

/** The nearest thing the keeper can use with E, or null: the table, or a raised room's bench. */
export type WorkNear = { kind: 'table' } | { kind: 'bench'; room: Room } | { kind: 'raising'; room: Room } | { kind: 'chest'; id: string } | { kind: 'piece'; id: string }
/** BETA M60: the same things nearWork reaches, as crosshair capsules (shared/aim-pick.ts): the planning table, every Keepstone,
 *  placed piece and bench, a raising room's door. `ground` = the plot ground's height. Heights generous: the aim decides. */
export function workPickables(works: Works, ground: (x: number, z: number) => number, now = Date.now()): Pickable<WorkNear>[] {
  const out: Pickable<WorkNear>[] = []
  const add = (x: number, z: number, r: number, h: number, item: WorkNear, lift = 0) => { const g = ground(x, z); out.push({ x, z, y0: g - 0.2, y1: floorAt(works, g, x, z) + lift + h + 0.2, r, item }) }   // M55: the floor it stands on (a house or prefab room's foundation)
  const tb = tableAt(works); if (tb) add(tb.x, tb.z, 1.1, 1.1, { kind: 'table' }, works.tableMoved ? slabLift(works, tb.x, tb.z) : 0)   // M96: wherever it stands
  for (const c of allChests(works)) add(c.x, c.z, 0.55, CHEST_H, { kind: 'chest', id: c.id })
  for (const p of works.pieces) { const f = FURNITURE[p.item]; if (f && p.item !== TABLE_ITEM) add(p.x, p.z, Math.max(f.w, f.d) / 2, f.shaft ? levelBase(shaftTop(works, p)) + f.h : f.h, { kind: 'piece', id: p.id }, f.slab ? 0 : slabLift(works, p.x, p.z)) }   // M47 close-out: a lift answers E from EVERY floor its shaft serves (it was the car's level only, x a stale 3 m storey: E on floor 2 could not call the car up)
  for (const r of works.rooms) {
    if (!raised(r, now)) { const d = doorOf(r); add(d.x, d.z, 1, 2.4, { kind: 'raising', room: r }); continue }
    const b = benchOf(r); add(b.x, b.z, 0.9, 1.1, { kind: 'bench', room: r })
  }
  return out
}
export function nearWork(works: Works, x: number, z: number, now = Date.now()): WorkNear | null {
  const tb = tableAt(works); if (tb && Math.hypot(tb.x - x, tb.z - z) < TABLE_REACH) return { kind: 'table' }   // M96: wherever it stands
  // a Keepstone and a bench can share a room: the nearer one answers E
  let best: WorkNear | null = null, bestD = Infinity
  for (const c of allChests(works)) { const d = Math.hypot(c.x - x, c.z - z); if (d < CHEST_REACH && d < bestD) { best = { kind: 'chest', id: c.id }; bestD = d } }
  for (const p of works.pieces) {
    const f = FURNITURE[p.item], d = Math.hypot(p.x - x, p.z - z)
    if (f && p.item !== TABLE_ITEM && d < Math.max(f.w, f.d) / 2 + 1 && d < bestD) { best = { kind: 'piece', id: p.id }; bestD = d }
  }
  for (const r of works.rooms) {
    if (!raised(r, now)) { const d = doorOf(r); if (Math.hypot(d.x - x, d.z - z) < 3 && !best) return { kind: 'raising', room: r }; continue }
    const b = benchOf(r), d = Math.hypot(b.x - x, b.z - z); if (d < BENCH_REACH && d < bestD) { best = { kind: 'bench', room: r }; bestD = d }
  }
  return best
}

// ── Keepstones: doors into the garden bank ────────────────────────────────────────────────────────────────────────
/** The plot's own Keepstone, standing by the planning table from the first minute (garden-bank.ts says why). M231 (Alex
 *  11-27): a punch pops it into the bag like any piece (Works.starterOut); while no Keepstone stands the bank has no door
 *  (noBankDoor) but keeps every stack, and the bag says where it opens. M220 (Alex 11-26): it can be MOVED: Pick up goes straight to
 *  placing it (moveStarter); a cancel leaves it where it stood. This constant is its FIRST spot; starterChest(w) is where it is. */
export const STARTER_ID = 'starter'
export const STARTER_CHEST: Chest = { id: STARTER_ID, x: TABLE.x + 3.2, z: TABLE.z, q: 0, placedAt: 0 }
export const starterChest = (w: Pick<Works, 'starter'>): Chest => w.starter ? { ...STARTER_CHEST, x: w.starter.x, z: w.starter.z, q: w.starter.q } : STARTER_CHEST
export const CHEST_W = 0.9, CHEST_D = 0.9, CHEST_H = 1.1, CHEST_REACH = 1.9
/** A Keepstone is an ITEM (canon): made at the planning table (the Stonery's job once it opens), set from the bag, picked
 *  back up. Blankstone is the build's plain stone (RULED 11-16) and the shard is the light. */
export const KEEPSTONE = 'keepstone'
export const KEEPSTONE_RECIPE: readonly { id: string; n: number }[] = [{ id: 'blankstone', n: 3 }, { id: 'raw_mana_shard', n: 1 }]
export function makeKeepstone(inv: Inv): Inv | null { return makeKeepstoneFrom(inv, null)?.inv ?? null }
/** Make a Keepstone bank-first (the stone and the shard may sit in the bank); the Keepstone itself lands in the bag. */
export function makeKeepstoneFrom(inv: Inv, bank: Bank | null | undefined): { inv: Inv; bank: Bank | null } | null {
  const paid = payCost(KEEPSTONE_RECIPE, inv, bank); if (!paid) return null
  const r = give(paid.inv, KEEPSTONE, 1)
  return r.left > 0 ? null : { inv: r.inv, bank: paid.bank }
}
export const allChests = (w: Works): Chest[] => w.starterOut ? [...w.chests] : [starterChest(w), ...w.chests]
/** Chests standing, the starter included (unless it is in the bag, M231): what the bank's cap is counted from. */
/** The plot STAGE = how many rooms stand (raised): stage s needs STAGE_ROOMS[s] (moglins.ts re-exports both; the Planter Box cap reads the stage too). */
export const STAGE_ROOMS = [0, 2, 4] as const
export function plotStageOf(w: Pick<Works, 'rooms'>, now = Date.now()): 0 | 1 | 2 {
  const n = w.rooms.filter(r => now >= r.doneAt).length
  return n >= STAGE_ROOMS[2] ? 2 : n >= STAGE_ROOMS[1] ? 1 : 0
}
/** M241 s2: regular Planter Boxes standing (every style; the spirit bed is its own piece and never counts). */
export const planterBoxesStanding = (w: Pick<Works, 'pieces'>) => w.pieces.filter(p => isPlanterBox(p.item)).length
/** Boxes this garden may hold now: PLANTER_CAP[stage]. */
export const planterBoxCap = (w: Pick<Works, 'rooms'>, now = Date.now()) => planterCap(plotStageOf(w, now))
export const chestsStanding = (w: Works) => (w.starterOut ? 0 : 1) + w.chests.length
/** M231: no Keepstone stands on the plot, so the bank has no door until one is set down (its stacks stay, untouched) */
export const noBankDoor = (w: Works) => chestsStanding(w) === 0
export function chestBox(c: Pick<Chest, 'x' | 'z' | 'q'>, base: number = GROUND_Y): Box {   // base (M55): the floor it stands on
  return { ...quadBounds(c.x, c.z, CHEST_W, CHEST_D, c.q), y0: base - 0.5, y1: base + CHEST_H }   // M98: a fine-turned stone's axis box
}
export function canPlaceChest(works: Works, owned: ReadonlySet<string>, x: number, z: number, q: number, inv?: Inv, item = KEEPSTONE): PlaceVerdict {
  if (chestsStanding(works) >= MAX_CHESTS) return { ok: false, why: `${MAX_CHESTS} Keepstones already stand. That is all a plot holds.` }
  const spot = chestSpot(works, owned, x, z, q); if (!spot.ok) return spot
  if (!(item in KEEPSTONES)) return { ok: false, why: 'That is not a Keepstone.' }
  if (inv && countOf(inv, item) < 1) return { ok: false, why: `No ${KEEPSTONES[item].name} in the bag.${item === KEEPSTONE ? ' Make one at the planning table.' : ''}` }
  return { ok: true }
}
/** may a Keepstone stand at x,z (turn q)? `skip` = the one being moved (it does not crowd itself) */
function chestSpot(works: Works, owned: ReadonlySet<string>, x: number, z: number, q: number, skip?: string): PlaceVerdict {
  const k = chestBox({ x, z, q })
  for (const [cx, cz] of [[k.x0, k.z0], [k.x1, k.z0], [k.x0, k.z1], [k.x1, k.z1]]) {
    const s = squareAt(cx, cz); if (!s || !owned.has(sqId(s.i, s.j))) return { ok: false, why: 'Build on ground you hold.' }
  }
  for (const c of keepClear(works)) {
    const px = Math.max(k.x0, Math.min(c.x, k.x1)), pz = Math.max(k.z0, Math.min(c.z, k.z1))
    if (Math.hypot(px - c.x, pz - c.z) < c.r) return { ok: false, why: 'Leave room around the gate, Gregory and the table.' }
  }
  // inside a room is fine (a storeroom), but never in a wall, the doorway or at the bench
  const pad = 0.3
  for (const r of works.rooms) {
    if (wallsOf(r).some(b => k.x0 - pad < b.x1 && k.x1 + pad > b.x0 && k.z0 - pad < b.z1 && k.z1 + pad > b.z0)) return { ok: false, why: `In the wall of your ${ROOMS[r.kind].name}.` }
    const d = doorOf(r), b = benchOf(r)
    if (!r.shell && Math.hypot(d.x - x, d.z - z) < 1.8) return { ok: false, why: 'That blocks the doorway.' }   // M97: a shell has no door
    if (Math.hypot(b.x - x, b.z - z) < 1.8) return { ok: false, why: 'That crowds the bench.' }
  }
  if (allChests(works).some(c => c.id !== skip && Math.hypot(c.x - x, c.z - z) < 1.4)) return { ok: false, why: 'Too close to another Keepstone.' }
  if (inDrawnWall(works, k, pad)) return { ok: false, why: 'In one of your walls.' }
  return { ok: true }
}
/** M220: may the starter Keepstone be set down at x,z? The same ground rules as any Keepstone; no count, nothing from the bag. */
export const canMoveStarter = (works: Works, owned: ReadonlySet<string>, x: number, z: number, q: number): PlaceVerdict => chestSpot(works, owned, x, z, q, STARTER_ID)
/** M220: set the starter Keepstone down at x,z. Only its spot changes: the bank, its cap and the bag are untouched. null = not there. */
export function moveStarter(works: Works, owned: ReadonlySet<string>, x: number, z: number, q: number): Works | null {
  if (!canMoveStarter(works, owned, x, z, q).ok) return null
  return { ...works, starter: { x, z, q: normQ(q) } }
}
export function placeChest(works: Works, owned: ReadonlySet<string>, inv: Inv, x: number, z: number, q: number, now = Date.now(), item = KEEPSTONE): { works: Works; inv: Inv; chest: Chest } | null {
  if (!canPlaceChest(works, owned, x, z, q, inv, item).ok) return null
  const out = take(inv, item, 1); if (!out) return null
  if (works.starterOut && item === KEEPSTONE) {   // M231: the first Keepstone, punched up, stands again where it is set
    const { starterOut: _o, ...rest } = works; void _o
    const back: Works = { ...rest, starter: { x, z, q: normQ(q) } }
    return { works: back, inv: out, chest: starterChest(back) }
  }
  const chest: Chest = { id: `chest-${now.toString(36)}`, x, z, q: normQ(q), placedAt: now, crystal: KEEPSTONES[item].crystal }
  return { works: { ...works, chests: [...works.chests, chest] }, inv: out, chest }
}
/** Lift a placed Keepstone back into the bag; a full bag refuses. The bank keeps every stack (garden-bank.ts: over the cap
 *  is tolerated, deposits just stop until it drains). M231 (Alex 11-27): the starter comes up too (a punch pops it like any
 *  piece); the save marks it out, and setting a plain Keepstone down stands it again (placeChest). */
export function pickUpChest(works: Works, id: string, inv: Inv): { works: Works; inv: Inv } | null {
  if (id === STARTER_ID) {
    if (works.starterOut) return null
    const r = give(inv, KEEPSTONE, 1); if (r.left > 0) return null
    const { starter: _s, ...rest } = works; void _s
    return { works: { ...rest, starterOut: true }, inv: r.inv }
  }
  const c = works.chests.find(x => x.id === id)
  if (!c) return null
  const r = give(inv, keepstoneFor(c.crystal), 1)   // a found one comes back as itself
  if (r.left > 0) return null
  return { works: { ...works, chests: works.chests.filter(c => c.id !== id) }, inv: r.inv }
}

// ── ROOM STORES (Alex 11-17, via hub): each workshop room keeps its OWN inventory, apart from the garden bank, and it
//    takes only that room's materials. ★ WHY SMALL: the voxel station rack's argument (voxel3d/chest.ts › RACK_SLOTS): a
//    room is stocked for the job it does, not a second bank; if it held a bagful nobody would need a Keepstone. 16 = two
//    rows of the 8-wide grid. ★ What it is FOR: the bench works from it first (bait from the Rinnshop's own mast and
//    catches), and it is what a room's Moglin trades will read and fill (deadfall into carpentry, charcoal to the smithy,
//    RULED c52ba1c) when those land. ★ Over the cap is tolerated like the bank: nothing here ever trims a stack.
export const ROOM_STORE_SLOTS = 16
const grp = (id: string) => ITEM_GROUP[id]
/** What each room keeps. Derived from where an item comes from (ITEM_GROUP), so a new catch or crystal lands in the right
 *  room with no list to keep. Rooms not open yet have their rule now so the table can say what each will hold. */
export const ROOM_ACCEPTS: Readonly<Record<RoomKind, (id: string) => boolean>> = {
  rinnshop: id => grp(id) === 'rinning' || id === 'mast',
  farm: id => grp(id) === 'farming',
  cooking: id => (grp(id) === 'rinning' && id !== 'bait') || grp(id) === 'cooking',
  alchemy: id => (grp(id) === 'prospecting' && id !== 'blankstone') || /_sap$/.test(id) || grp(id) === 'alchemy',
  smith: id => id === 'deadfall' || id === 'charcoal',
  carpentry: id => grp(id) === 'forestry' && id !== 'mast' && id !== 'charcoal',
  stonemason: id => grp(id) === 'prospecting',
}
/** Said when the room refuses something: what it does keep. */
export const ROOM_KEEPS: Readonly<Record<RoomKind, string>> = {
  rinnshop: 'catches, bait and mast', farm: 'crops and seeds', cooking: 'catches, meat and roasts', alchemy: 'crystals, shards, saps and potions',
  smith: 'deadfall and charcoal', carpentry: 'wood, bark and sap', stonemason: 'stone and crystal',
}
/** A room always keeps every INPUT of the jobs it works (M43: a focus job draws from the store only; 11-20 the alchemy store
 *  refused goldwood bark + glowfin, so no keeper could brew a Shard Tonic or a Starlight Tonic). */
export const roomAccepts = (kind: RoomKind, id: string) => ROOM_ACCEPTS[kind](id) || [...stockJobs(kind), ...(kind === 'carpentry' ? PIECE_JOBS : [])].some(j => j.in.some(c => c.id === id))   // M48: a piece may need a Stonery part (the Lift's Stone Brick)
export const roomStore = (r: Room): Bank => ({ v: 1, stacks: r.store ?? [] })
const setStore = (w: Works, id: string, b: Bank): Works => ({ ...w, rooms: w.rooms.map(r => (r.id === id ? { ...r, store: b.stacks } : r)) })
/** M43: the station as the queue engine sees it, and writing one back to its room. */
export const stationOf = (r: Room): Station => ({ store: r.store, out: r.out, work: r.work })
export const setStation = (w: Works, id: string, st: Station): Works => ({ ...w, rooms: w.rooms.map(r => (r.id === id ? { ...r, store: st.store, out: st.out, work: st.work } : r)) })
/** M43: move up to n of an item from the BAG (any slot) into the room's store. Refuses what the room does not keep. */
export function stockItemFromBag(w: Works, roomId: string, inv: Inv, id: string, n: number): StoreMove {
  const r = w.rooms.find(x => x.id === roomId)
  if (!r || n < 1) return { works: w, inv, moved: 0, why: '' }
  if (!roomAccepts(r.kind, id)) return { works: w, inv, moved: 0, why: `The ${ROOMS[r.kind].name} only keeps ${ROOM_KEEPS[r.kind]}.` }
  const want = Math.min(n, countOf(inv, id)), p = putIn(roomStore(r), ROOM_STORE_SLOTS, id, want), moved = want - p.left
  if (!moved) return { works: w, inv, moved: 0, why: want ? `The ${ROOMS[r.kind].name}'s store is full. Take something out first.` : '' }
  const out = take(inv, id, moved); if (!out) return { works: w, inv, moved: 0, why: '' }
  return { works: setStore(w, roomId, p.bank), inv: out, moved }
}
/** M43: the same from the KEEPSTONE bank. */
export function stockItemFromBank(w: Works, roomId: string, bank: Bank, id: string, n: number): { works: Works; bank: Bank; moved: number; why?: string } {
  const r = w.rooms.find(x => x.id === roomId)
  if (!r || n < 1) return { works: w, bank, moved: 0 }
  if (!roomAccepts(r.kind, id)) return { works: w, bank, moved: 0, why: `The ${ROOMS[r.kind].name} only keeps ${ROOM_KEEPS[r.kind]}.` }
  const want = Math.min(n, bankCount(bank, id)), p = putIn(roomStore(r), ROOM_STORE_SLOTS, id, want), moved = want - p.left
  if (!moved) return { works: w, bank, moved: 0, why: want ? `The ${ROOMS[r.kind].name}'s store is full. Take something out first.` : undefined }
  const nb = bankTake(bank, id, moved); if (!nb) return { works: w, bank, moved: 0 }
  return { works: setStore(w, roomId, p.bank), bank: nb, moved }
}
export type StoreMove = { works: Works; inv: Inv; moved: number } | { works: Works; inv: Inv; moved: 0; why: string }

/** Bag slot → the room's store. Refuses what the room does not keep; what does not fit stays in the bag. */
export function stockRoom(w: Works, roomId: string, inv: Inv, at: number): StoreMove {
  const r = w.rooms.find(x => x.id === roomId), s = inv.slots[at]
  if (!r || !s) return { works: w, inv, moved: 0, why: '' }
  if (!roomAccepts(r.kind, s.id)) return { works: w, inv, moved: 0, why: `The ${ROOMS[r.kind].name} only keeps ${ROOM_KEEPS[r.kind]}.` }
  const p = putIn(roomStore(r), ROOM_STORE_SLOTS, s.id, s.n), moved = s.n - p.left
  if (!moved) return { works: w, inv, moved: 0, why: `The ${ROOMS[r.kind].name}'s store is full. Take something out first.` }
  const slots = inv.slots.map((x, i) => (i !== at ? x : p.left > 0 ? { id: s.id, n: p.left } : null))
  return { works: setStore(w, roomId, p.bank), inv: { ...inv, slots }, moved }
}
/** Everything in the BAG that this room keeps, into its store. By default the hotbar stays (what you hold stays in your
 *  hands: the Rinnshop's bait). `hotbar: true` reaches it too, AFTER the bag: give() fills the hotbar first, so the farm's
 *  seeds and crops usually sit there (11-22: the farm's button skipped them and did nothing, silently). Nothing moved =
 *  a `why`, never silence. */
export function stockRoomFromBag(w: Works, roomId: string, inv: Inv, opt: { hotbar?: boolean } = {}): StoreMove {
  let out: StoreMove = { works: w, inv, moved: 0 }
  let why = ''
  const order = [...Array(SLOTS - HOTBAR).keys()].map(k => k + HOTBAR).concat(opt.hotbar ? [...Array(HOTBAR).keys()] : [])
  for (const at of order) {
    const r = stockRoom(out.works, roomId, out.inv, at)
    if (r.moved) out = { works: r.works, inv: r.inv, moved: out.moved + r.moved }
    else if ('why' in r && /full/.test(r.why)) why = r.why
  }
  if (out.moved) return out
  const rm = w.rooms.find(x => x.id === roomId)
  return { works: w, inv, moved: 0, why: why || (rm ? `Nothing in your pack the ${ROOMS[rm.kind].name} keeps (${ROOM_KEEPS[rm.kind]}).` : '') }
}
/** Store stack k → the bag; what the bag cannot take stays. */
export function takeFromRoom(w: Works, roomId: string, k: number, inv: Inv): StoreMove {
  const r = w.rooms.find(x => x.id === roomId)
  if (!r) return { works: w, inv, moved: 0, why: '' }
  const t = withdraw(roomStore(r), k, inv)
  if (!t.moved) return { works: w, inv, moved: 0, why: 'No room in the bag.' }
  return { works: setStore(w, roomId, t.bank), inv: t.inv, moved: t.moved }
}
/** How many of `id` the bench can reach: the room's store and the bag together. */
export const benchCount = (r: Room, inv: Inv, id: string) => roomStore(r).stacks.reduce((a, s) => a + (s.id === id ? s.n : 0), 0) + countOf(inv, id)
/** Cut ONE food into bait at the Rinnshop bench: from the room's store first, else the bag. The bait goes to the bag (you
 *  cast from your hands); if the bag is full it waits in the store. Null when there is nothing to cut or nowhere for it. */
export function makeBaitAt(w: Works, roomId: string, inv: Inv, id: string): { works: Works; inv: Inv; made: number } | null {
  const r = w.rooms.find(x => x.id === roomId), made = baitYield(inv, id)   // +1 once the Bait Page is read
  if (!r || r.kind !== 'rinnshop' || !made) return null
  let store = roomStore(r), bag: Inv | null = inv
  const k = store.stacks.findIndex(s => s.id === id)
  if (k >= 0) store = { v: 1, stacks: store.stacks.flatMap((s, i) => (i !== k ? [s] : s.n > 1 ? [{ ...s, n: s.n - 1 }] : [])) }
  else { bag = take(inv, id, 1); if (!bag) return null }
  const g = give(bag, 'bait', made)
  let left = g.left
  if (left > 0) { const p = putIn(store, ROOM_STORE_SLOTS, 'bait', left); store = p.bank; left = p.left }
  return left > 0 ? null : { works: setStore(w, roomId, store), inv: g.inv, made }
}

/** M206 THE FILET TAB: prepare ONE caught rinn at the Rinnshop bench (cooking.ts FILET), from the room's store first, else the
 *  bag. Everything it makes goes to the bag (a fillet is carried to the hearth, the scales to the Crusher): no room in the bag
 *  = null and nothing is spent. Null too when the rinn has no Filet row or none is in reach. */
export function filetAt(w: Works, roomId: string, inv: Inv, id: string): { works: Works; inv: Inv; made: readonly { id: string; n: number }[] } | null {
  const r = w.rooms.find(x => x.id === roomId), made = FILET[id]
  if (!r || r.kind !== 'rinnshop' || !made) return null
  let store = roomStore(r), bag: Inv | null = inv
  const k = store.stacks.findIndex(s => s.id === id)
  if (k >= 0) store = { v: 1, stacks: store.stacks.flatMap((s, i) => (i !== k ? [s] : s.n > 1 ? [{ ...s, n: s.n - 1 }] : [])) }
  else { bag = take(inv, id, 1); if (!bag) return null }
  for (const o of made) { const g = give(bag, o.id, o.n); if (g.left > 0) return null; bag = g.inv }
  return { works: setStore(w, roomId, store), inv: bag, made }
}

/** Work a carpentry job (or any bench job): the inputs come from the room's store first, then the bag; what is made goes
 *  to the bag, or, if the bag is full and the room keeps it, to the store. Null when short or with nowhere to put it. */
export function craftAt(w: Works, roomId: string, inv: Inv, job: Job): { works: Works; inv: Inv } | null {
  const r = w.rooms.find(x => x.id === roomId)
  if (!r) return null
  let store = roomStore(r), bag: Inv | null = inv
  for (const c of job.in) {
    const inStore = store.stacks.reduce((a, s) => a + (s.id === c.id ? s.n : 0), 0)
    if (inStore + countOf(inv, c.id) < c.n) return null
    let need = c.n
    const stacks = store.stacks.map(s => ({ ...s }))
    for (const s of stacks) if (need > 0 && s.id === c.id) { const t = Math.min(need, s.n); s.n -= t; need -= t }
    store = { v: 1, stacks: stacks.filter(s => s.n > 0) }
    if (need > 0) { bag = bag && take(bag, c.id, need); if (!bag) return null }
  }
  const g = give(bag!, job.out.id, job.out.n)
  let left = g.left
  if (left > 0 && roomAccepts(r.kind, job.out.id)) { const p = putIn(store, ROOM_STORE_SLOTS, job.out.id, left); store = p.bank; left = p.left }
  return left > 0 ? null : { works: setStore(w, roomId, store), inv: g.inv }
}
/** How many times a job could run now from the room's store and the bag together. */
export const jobRuns = (r: Room, inv: Inv, job: Job) => Math.min(...job.in.map(c => Math.floor(benchCount(r, inv, c.id) / c.n)))

// ── FURNITURE ON THE PLOT: set from the bag, picked back up (furniture.ts holds what each piece is) ────────────────
/** The piece's axis box (M98: round a fine-turned piece; exact for quarter turns). The walker, the melee ray and cover use it. */
export function pieceRect(item: string, x: number, z: number, q: number) {
  const f = FURNITURE[item]
  return quadBounds(x, z, f.w, f.d, q)
}
/** M98: the piece's true turned footprint, for overlap */
export const pieceQuad = (item: string, x: number, z: number, q: number) => quad(x, z, FURNITURE[item].w, FURNITURE[item].d, q)
const chestQuad = (c: Pick<Chest, 'x' | 'z' | 'q'>) => quad(c.x, c.z, CHEST_W, CHEST_D, c.q)
/** The walker's boxes: solid pieces only (you walk through a stool or under an arch). */
/** M98b: how high a floor SLAB lifts what stands at (x, z): the top of the slab under that point, else 0. Exact on the turned
 *  footprint (point in quad), so a 45 deg slab lifts only what is really on it. */
export function slabLift(w: Works, x: number, z: number): number {
  let top = 0
  for (const p of w.pieces) {
    const f = FURNITURE[p.item]; if (!f?.slab || f.h <= top) continue
    const q = pieceQuad(p.item, p.x, p.z, p.q)
    let inside = true
    for (let i = 0; i < 4 && inside; i++) { const [ax, az] = q[i], [bx, bz] = q[(i + 1) % 4]; if ((bx - ax) * (z - az) - (bz - az) * (x - ax) < -1e-9) inside = false }
    if (inside) top = f.h
  }
  return top
}
/** M98b: the floor a PIECE stands on: the house foundation (M55), plus a slab under it unless it IS a slab */
export const pieceFloor = (w: Works, p: { item: string; x: number; z: number }) => floorAt(w, GROUND_Y, p.x, p.z) + (FURNITURE[p.item]?.slab ? 0 : slabLift(w, p.x, p.z))
/** M98b b2: a wall panel turned off the axes, as a chain of small boxes along its length (each the axis box of a d x d square
 *  on the panel's centre line), so a 45 deg panel blocks a 0.3 m-thick line, not the 1.4 m square its one axis box would. */
export function panelChain(x: number, z: number, w: number, d: number, q: number): Rect[] {
  const n = Math.max(1, Math.ceil(w / d)), a = (normQ(q) * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a), step = (w - d) / Math.max(1, n - 1)
  return Array.from({ length: n }, (_, i) => { const l = n === 1 ? 0 : -w / 2 + d / 2 + i * step; return quadBounds(x + l * c, z + l * s, d, d, q) })
}
/** M169 s2: a cut piece's blocking parts as the walker's boxes on a floor at `base`: each part turned with the piece, a long one
 *  off the axes as a chain (the panel rule) */
export function partBoxes(parts: readonly SolidPart[], x: number, z: number, q: number, base: number): Box[] {
  const a = (q * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a)
  return parts.flatMap(t => { const px = x + t.x * c - t.z * s, pz = z + t.x * s + t.z * c
    const rs = isWholeQ(q) ? [quadBounds(px, pz, t.w, t.d, q)] : t.w >= t.d ? panelChain(px, pz, t.w, t.d, q) : panelChain(px, pz, t.d, t.w, q + 1)
    return rs.map(k => ({ x0: k.x0, x1: k.x1, z0: k.z0, z1: k.z1, y0: t.y !== undefined ? base + t.y : base - 0.5, y1: base + t.h, ...(t.ladder ? { ladder: true as const } : {}) })) })   // M169 s3b: a ladder stays a ladder to the walker
}
/** one placed piece's walker boxes on a floor at `base` (rooms + Creative zones share it: zone-parts.ts) */
export function onePieceBoxes(p: Pick<Piece, 'item' | 'x' | 'z' | 'q' | 'open'>, base: number): Box[] {
  const f = FURNITURE[p.item]; if (!f?.solid) return []
  const parts = buildSolids(f, !!p.open); if (parts) return partBoxes(parts, p.x, p.z, p.q, base)
  const ks = f.panel && !isWholeQ(p.q) ? panelChain(p.x, p.z, f.w, f.d, p.q) : [pieceRect(p.item, p.x, p.z, p.q)]
  return ks.map(k => ({ x0: k.x0, x1: k.x1, z0: k.z0, z1: k.z1, y0: base - 0.5, y1: base + f.h }))
}
export const pieceBoxes = (w: Works): Box[] => w.pieces.flatMap(p => onePieceBoxes(p, pieceFloor(w, p)))   // M55: inside the house it stands on the foundation; M98b: on a slab, on the slab
/** M169 s2: open or shut a door / shutters (E). Shutting refuses while the keeper at (x, z) stands in the doorway it closes. */
export function toggleOpen(w: Works, id: string, at?: { x: number; z: number }): { works: Works } | { why: string } | null {
  const p = w.pieces.find(x => x.id === id), f = p && FURNITURE[p.item]; if (!p || !opens(f)) return null
  if (p.open && at && (f!.shape === 'door' || f!.shape === 'gate') && onePieceBoxes({ ...p, open: undefined }, 0).some(b => at.x > b.x0 - 0.3 && at.x < b.x1 + 0.3 && at.z > b.z0 - 0.3 && at.z < b.z1 + 0.3)) return { why: 'Step out of the doorway first.' }
  return { works: { ...w, pieces: w.pieces.map(x => { if (x.id !== id) return x; if (x.open) { const { open: _o, ...rest } = x; void _o; return rest } return { ...x, open: true as const } }) } }
}
/** M84 s2: a SITE other than the home plot (a Creative-mode building zone): `inside` replaces the held-ground check, and the
 *  plot's own fixtures (gate, Gregory, the table's keep-clear ring, the starter Keepstone) are not there. Every other rule holds. */
export interface PieceSite { inside: (x: number, z: number) => boolean }
export function canPlacePiece(works: Works, owned: ReadonlySet<string>, item: string, x: number, z: number, q: number, inv?: Inv, site?: PieceSite, /** the piece already stands (a move or a turn): a garden over the bed cap may still rearrange its beds */ standing = false): PlaceVerdict {
  const f = FURNITURE[item]
  if (!f) return { ok: false, why: 'That is not furniture.' }
  if (!site && item === TABLE_ITEM && tableAt(works)) return { ok: false, why: 'Your planning table already stands.' }   // M96: one per keeper
  if (f.shaft) { x = cellMid(x); z = cellMid(z); q = Math.round(q); if (shaftBlocked(works, x, z)) return { ok: false, why: 'A wall stands in that cell on one of the floors.' } }   // M48: a shaft takes the whole cell, every level
  // M124 (RULED ce34508): at most BEDS_MAX spirit beds stand in a garden, set by hand or on a SITE (s2); a 9th NEW one is
  // refused (signed line). Only placing asks: an old save over the cap loads whole.
  if (!standing && f.spirit === 'planter' && works.pieces.filter(p => FURNITURE[p.item]?.spirit === 'planter').length >= BEDS_MAX) return { ok: false, why: BED_UI.capped }
  // M241 s2 (Alex 11-29): about 10 Planter Boxes a garden stage, 30 by the third. A NEW box over the cap is refused; the spirit bed is not a Planter Box. Only placing asks (a standing box may move).
  if (!standing && isPlanterBox(item) && planterBoxesStanding(works) >= planterBoxCap(works)) return { ok: false, why: PLANTER_UI.capped(planterBoxCap(works)) }
  const planned = works.planned ?? []
  if (works.pieces.length + planned.length >= MAX_PIECES) return { ok: false, why: `${MAX_PIECES} pieces already stand. Pick one up to make room.` }
  const k = pieceRect(item, x, z, q)
  for (const [cx, cz] of [[k.x0, k.z0], [k.x1, k.z0], [k.x0, k.z1], [k.x1, k.z1]]) {
    if (site) { if (!site.inside(cx, cz)) return { ok: false, why: 'Keep it inside the zone.' }; continue }
    const s = squareAt(cx, cz); if (!s || !owned.has(sqId(s.i, s.j))) return { ok: false, why: 'Set it on ground you hold.' }
  }
  if (!site) for (const c of keepClear(works)) {
    const px = Math.max(k.x0, Math.min(c.x, k.x1)), pz = Math.max(k.z0, Math.min(c.z, k.z1))
    if (Math.hypot(px - c.x, pz - c.z) < c.r) return { ok: false, why: 'Leave room around the gate, Gregory and the table.' }
  }
  const pad = 0.15, mine = pieceQuad(item, x, z, q), hit = (b: { x0: number; x1: number; z0: number; z1: number }) => quadsHit(mine, rectQuad(b), pad)   // M98: the turned footprint, not its axis box
  // M169 s4: a piece up on the wall tops (an upper floor, a roof) rests ON the walls and over heads: no wall, doorway, bench or
  // Keepstone below refuses it, and it clashes only with another such piece
  const up = onWallTops(f), layer = (g: typeof f) => g.slab ? 0 : onWallTops(g) ? 2 : 1
  if (!up) for (const r of works.rooms) {
    if (wallsOf(r).some(hit)) return { ok: false, why: `In the wall of your ${ROOMS[r.kind].name}.` }
    const d = doorOf(r)
    if (!r.shell && Math.hypot(d.x - x, d.z - z) < 1.6) return { ok: false, why: 'That blocks the doorway.' }   // M97: a shell has no door
    if (crowdsBench(r, item, mine)) return { ok: false, why: 'That crowds the bench.' }   // M183: was any piece within 1.6 m of the bench
  }
  if (!site && !up && allChests(works).some(c => quadsHit(mine, chestQuad(c), pad))) return { ok: false, why: 'Too close to a Keepstone.' }
  // M98 s2: furniture may stand TOUCHING furniture (the anchor lands a row flush: bench to bench, a table pushed to a bench);
  // only a real overlap refuses, with 5 mm of float slack. Walls and Keepstones keep their 0.15 m clearance.
  // M98b: a slab and a piece never clash (the piece stands ON it); slab against slab does.
  // M460 s2 (Alex 12-05 21:1x): a floor on a floor, a wall piece on a wall piece, may share up to 40% of the smaller one
  const clash = (p: Piece) => { const g = FURNITURE[p.item]; if (!g || layer(g) !== layer(f)) return false; const o = pieceQuad(p.item, p.x, p.z, p.q); return quadsHit(mine, o, -0.005) && !(sameBuildKind(f, g) && looseOk(mine, o)) }
  if (works.pieces.some(clash)) return { ok: false, why: 'Something already stands there.' }
  if (planned.some(clash)) return { ok: false, why: 'A planned piece is there.' }
  if (!up && !f.slab && wallRects(works.walls ?? {}).some(r => hit(r) && !(isWallPiece(f) && looseOk(mine, rectQuad(r))))) return { ok: false, why: 'In one of your walls.' }   // M460: a floor slab may lie under / across a drawn wall (loose placement); s2: a wall piece may share up to 40% of one
  if (inv && countOf(inv, item) < 1) return { ok: false, why: `No ${f.name} in the bag.` }
  return { ok: true }
}
export function placePiece(works: Works, owned: ReadonlySet<string>, inv: Inv, item: string, x: number, z: number, q: number, now = Date.now()): { works: Works; inv: Inv; piece: Piece } | null {
  if (!canPlacePiece(works, owned, item, x, z, q, inv).ok) return null
  if (FURNITURE[item].shaft) { x = cellMid(x); z = cellMid(z); q = Math.round(q) }
  const out = take(inv, item, 1); if (!out) return null
  const piece: Piece = { id: `piece-${now.toString(36)}-${works.pieces.length}`, item, x, z, q: normQ(q), placedAt: now }
  return { works: { ...works, pieces: [...works.pieces, piece] }, inv: out, piece }
}
/** M143: the works as if every planned piece stood (what a planned one is drawn and set against) */
export const withPlanned = (w: Works): Works => (w.planned?.length ? { ...w, pieces: [...w.pieces, ...w.planned] } : w)
export const unplan = (w: Works, id: string): Works => { const rest = (w.planned ?? []).filter(p => p.id !== id), { planned: _p, ...o } = w; void _p; return rest.length ? { ...o, planned: rest } : o }
/** M143: PLAN one: the same rules as setting it, from no bag, nothing spent. `from` = the planned piece being moved. */
export function planPiece(works: Works, owned: ReadonlySet<string>, item: string, x: number, z: number, q: number, from?: string, now = Date.now()): { works: Works } | { why: string } {
  if (!isPlanned(item)) return { why: 'That is not planned here.' }
  const w = from ? unplan(works, from) : works, v = canPlacePiece(w, owned, item, x, z, q)
  if (!v.ok) return { why: v.why }
  const taken = new Set([...w.pieces, ...(w.planned ?? [])].map(p => p.id)); let n = taken.size, id = ''
  do id = `piece-${now.toString(36)}-${n++}`; while (taken.has(id))
  return { works: { ...w, planned: [...(w.planned ?? []), { id, item, x, z, q: normQ(q), placedAt: now }] } }
}
/** M143: the planned piece under a point (a panel before the slab it stands on) */
export function plannedAt(w: Pick<Works, 'planned'>, x: number, z: number, pad = 0.15): Piece | null {
  const over = (w.planned ?? []).filter(p => { const f = FURNITURE[p.item], a = -(p.q * Math.PI) / 2, dx = x - p.x, dz = z - p.z, lx = dx * Math.cos(a) - dz * Math.sin(a), lz = dx * Math.sin(a) + dz * Math.cos(a); return Math.abs(lx) <= f.w / 2 + pad && Math.abs(lz) <= f.d / 2 + pad })
  return over.find(p => !FURNITURE[p.item].slab) ?? over[0] ?? null
}
export function pickUpPiece(works: Works, id: string, inv: Inv): { works: Works; inv: Inv } | null {
  const p = works.pieces.find(x => x.id === id)
  if (!p) return null
  const r = give(inv, p.item, 1)
  return r.left > 0 ? null : { works: { ...works, pieces: works.pieces.filter(x => x.id !== id) }, inv: r.inv }
}
/** M57: take down every room of `kind` and pay it back into the garden bank: the logs it cost, its store and its finished
 *  goods. ALL OR NOTHING: if the bank cannot take every stack, nothing moves and the rooms stand (null) until it can, so a
 *  full bank never eats a keeper's things. No such room = the works unchanged and nothing refunded. */
export function retireRooms(w: Works, b: Bank, cap: number, kind: RoomKind): { works: Works; bank: Bank; refunded: { id: string; n: number }[] } | null {
  const gone = w.rooms.filter(r => r.kind === kind)
  if (!gone.length) return { works: w, bank: b, refunded: [] }
  const back: { id: string; n: number }[] = []
  for (const r of gone) back.push(...ROOMS[kind].cost, ...(r.store ?? []), ...(r.out ?? []))
  let bank = b
  for (const x of back) { const p = putIn(bank, cap, x.id, x.n); if (p.left > 0) return null; bank = p.bank }
  return { works: { ...w, rooms: w.rooms.filter(r => r.kind !== kind) }, bank, refunded: back }
}
/** BETA M315: the builder's Erase takes ONE room down: its cost, its store and its finished goods come back. The bag first (the
 *  Pick up rule), what the bag cannot hold into the garden bank (retireRooms' rule); ALL OR NOTHING: if bag and bank together
 *  cannot take every stack, nothing moves and the room stands (null), so a full bag never eats a keeper's things. */
export function takeDownRoom(w: Works, id: string, inv: Inv, b: Bank | null, cap: number, extra: readonly { id: string; n: number }[] = []): { works: Works; inv: Inv; bank: Bank | null; back: { id: string; n: number }[]; banked: number } | null {
  const r = w.rooms.find(x => x.id === id)
  if (!r || !ROOMS[r.kind]) return null
  // `extra` (M379): what else the room holds outside works, paid back the same way (a Herb Pad's composter hopper, farmroom.ts hopperOf)
  const back = [...ROOMS[r.kind].cost, ...(r.store ?? []), ...(r.out ?? []), ...extra].filter(x => x.n > 0).map(x => ({ id: x.id, n: x.n }))
  let bag = inv, bank = b, banked = 0
  for (const x of back) {
    const g = give(bag, x.id, x.n); bag = g.inv
    if (g.left > 0) { if (!bank) return null; const p = putIn(bank, cap, x.id, g.left); if (p.left > 0) return null; bank = p.bank; banked += g.left }
  }
  return { works: { ...w, rooms: w.rooms.filter(x => x.id !== id) }, inv: bag, bank, back, banked }
}
/** Turn a standing piece a quarter, if it still fits where it stands. */
export function turnPiece(works: Works, owned: ReadonlySet<string>, id: string): Works | null {
  const p = works.pieces.find(x => x.id === id)
  if (!p) return null
  const rest = { ...works, pieces: works.pieces.filter(x => x.id !== id) }, q = normQ(p.q + 1)
  if (!canPlacePiece(rest, owned, p.item, p.x, p.z, q, undefined, undefined, true).ok) return null
  return { ...works, pieces: works.pieces.map(x => (x.id === id ? { ...x, q } : x)) }
}

// ── save: garden-tied (the garden is shared across a roster; Alex 11-17), registered in GARDEN_KEY_SPECS ─────────────
export const adoptPlanned = (v: unknown): Piece[] => Array.isArray(v) ? v.filter((p: Piece) => p && typeof p.id === 'string' && isPlanned(p.item) && Number.isFinite(p.x) && Number.isFinite(p.z)).map((p: Piece) => ({ id: p.id, item: p.item, x: p.x, z: p.z, q: Number.isFinite(p.q) ? p.q : 0, placedAt: 0 })) : []
/** M220: a moved starter Keepstone's spot from a save, or undefined (an older save, or junk: it stays by the planning table) */
export function adoptStarter(v: unknown): { x: number; z: number; q: number } | undefined {
  const o = v as { x?: unknown; z?: unknown; q?: unknown } | null
  if (!o || typeof o !== 'object' || typeof o.x !== 'number' || typeof o.z !== 'number' || !Number.isFinite(o.x) || !Number.isFinite(o.z)) return undefined
  return { x: o.x, z: o.z, q: typeof o.q === 'number' && Number.isFinite(o.q) ? o.q : 0 }
}
/** A saved room, cleaned: an older save has no queue or output (M43); M276: every room loads as a SHELL (M97), the pre-M97 walled
 *  rooms included (Alex 11-29), so none keeps walls, roof or door frame. Pure. */
export const adoptRoom = (r: Room): Room => { const { out: _o, work: _q, found: _f, ...rest } = r; void _o; void _q; void _f; return { ...rest, shell: true as const, ...(r.found === 0 || adoptFound(r.found) ? { found: adoptFound(r.found) } : {}), ...(r.store ? { store: adoptBank({ v: 1, stacks: r.store }).stacks } : {}), ...(adoptOut(r.out) ? { out: adoptOut(r.out) } : {}), ...(adoptWork(r.work) ? { work: adoptWork(r.work) } : {}) } as Room }
export const WORKS_KEY = 'open.works.v1'
export function loadWorks(): Works {
  try {
    const v = JSON.parse(localStorage.getItem(gardenKey(WORKS_KEY)) ?? 'null')
    if (v?.v === 1 && Array.isArray(v.rooms)) return {
      v: 1, rooms: v.rooms.filter((r: Room) => r && r.kind in ROOMS && Number.isFinite(r.x) && Number.isFinite(r.z))
        .map((r: Room) => adoptRoom(r)),
      // chests arrived after rooms (11-17): an older save has none
      chests: Array.isArray(v.chests) ? v.chests.filter((c: Chest) => c && typeof c.id === 'string' && Number.isFinite(c.x) && Number.isFinite(c.z)) : [],
      // furniture arrived after Keepstones (11-17): an older save has none; a piece whose item is gone is dropped
      pieces: Array.isArray(v.pieces) ? v.pieces.filter((p: Piece) => p && typeof p.id === 'string' && p.item in FURNITURE && Number.isFinite(p.x) && Number.isFinite(p.z)) : [],
      ...(adoptPlanned(v.planned).length ? { planned: adoptPlanned(v.planned) } : {}),   // M143
      ...(adoptPlannedRooms(v.plannedRooms).length ? { plannedRooms: adoptPlannedRooms(v.plannedRooms) } : {}),   // M531
      walls: adoptWalls(v.walls),   // M37 (11-19): the keeper's own walls
      ...(Object.keys(adoptCols(v.cols)).length ? { cols: adoptCols(v.cols) } : {}),   // M54: columns
      ...(Object.keys(adoptStairs(v.stairs)).length ? { stairs: adoptStairs(v.stairs) } : {}),   // M56: stairs
      ...(Object.keys(adoptDecks(v.decks)).length ? { decks: adoptDecks(v.decks) } : {}),   // M56 (a): patios
      ...(adoptFound(v.found) ? { found: adoptFound(v.found) } : {}),   // M55: foundation
      ...(Object.keys(adoptFoundCells(v.foundCells)).length ? { foundCells: adoptFoundCells(v.foundCells) } : {}),   // M55 slice 2: per house
      roof: adoptRoof(v.roof),
      floors: adoptFloors(v.floors),
      ...(adoptUpper(v.upper).length ? { upper: adoptUpper(v.upper) } : {}),   // M47: floors above the ground one
      paid: adoptPaid(v.paid, adoptWalls(v.walls)),
      ...(v.tableMoved === true ? { tableMoved: true as const } : {}),   // M96: the planning table left its first spot
      ...(adoptStarter(v.starter) ? { starter: adoptStarter(v.starter) } : {}),   // M220: the starter Keepstone was moved; absent = its first spot
      ...(v.starterOut === true ? { starterOut: true as const } : {}),   // M231: the starter Keepstone is in the bag; absent (every older save) = it stands
      ...(Object.keys(adoptStore(v.stored)).length ? { stored: adoptStore(v.stored) } : {}),   // M144: the catalog's store of taken-down pieces
      ...(Object.keys(adoptCarry(v.wallCarry)).length ? { wallCarry: adoptCarry(v.wallCarry) } : {}),   // 11-22: exact wall refunds carry their fraction   // M37 slice 4: a save from before it has none, so every room standing counts as built
    }
  } catch { /* private window */ }
  return freshWorks()
}
export function saveWorks(w: Works) { try { localStorage.setItem(gardenKey(WORKS_KEY), JSON.stringify(w)) } catch { /* private window */ } }
