// WAYMARKS — the keeper's reach into the Wilds.
//
// Canon (shimmer-geography.md › THE HOME PLOT'S TRAVEL LAYER, RULED 2026-08-15): a waymark is mana BOUND TO A
// PLACE (Enchant's Waymark), "a destination already walked to and bound". A passage from the plot to the Wilds runs
// off a waymark. It holds itself; its maker need not be there. "Scarcity was never the claim; REACH is — a keeper's
// passages go where a keeper has been." The number, pricing, how it renders, and whether a keeper may CRAFT one
// before developing Enchant are Jin's build.
//
// THE BUILD (Alex 11-14, Jin): waymarks are crafted and planted by hand, as many as the rules allow.
//   · Planted only where you STAND, on ground (never in water, never mid-air): reach = where you have been.
//   · Capped PER BIOME, not in total, so the cap pushes the keeper outward to new country rather than stacking.
//   · A minimum spacing, so two waymarks are two places.
//   · A total cap "within reason" (Alex 11-14). Each waymark is a stop on the gate's fold map; there are no sockets.
// Each planted waymark adds its biome to the fold network; later, garden Moglins gather from that biome
// (world/gates.md, RULED 11-14: help, never labour, pacing is Jin's).
//
// ★ PURE. The page persists the list (localStorage trial ledger); these functions decide.

import { BIOME, BIOME_NAME, type BiomeId } from './wilds'
import { gardenKey } from '@/lib/keeper-local'
import { infectId } from './infect-id'

/** `settlement`: the free-Moglin settlement it is bound in (Alex 11-18: waymarks only bind where folk live). Older waymarks
 *  planted before that rule have none and keep working until lifted. */
export interface Waymark { id: string; tile: string; x: number; y: number; z: number; biome: BiomeId; made: number; settlement?: string
  /** M75: the cleared Wilds node it is bound on (a waymark planted on kept ground outside a settlement). Older saves have none. */
  node?: string }

export const PER_BIOME = 4
export const MIN_SPACING = 60          // metres between two waymarks on one tile
/** GREGORY'S waymark: a place he walked to and bound, given so a new keeper has somewhere to step through to.
 *  It does not count against the keeper's caps. */
export const GREG_WAYMARK: Waymark = { id: 'greg', tile: 'first-wilds', x: -300, y: 0, z: 300, biome: BIOME.meadow, made: 0 }
export const MAX_WAYMARKS = 12

/** ★ SIGNED by Alex 2026-11-24 (athernyx c1d5903): shimmer-lines-batch-2026-11-24b.md › B1 + B2, MAIN word for word
 *  (lines-batch-24b.test.ts): the three refusals when planting, and the fold map's hint. */
export const PLANT_WHY = {
  grey: 'The grey still holds this ground. Clear it, then plant here.',
  notKept: "Plant a waymark on ground you cleared, or in a settlement that's kept.",
  unfolded: 'A waymark leads home, and you have no garden yet. Greg can fold you one.',
  // ★ SIGNED by Alex 2026-11-24 (athernyx 98e7f1c): shimmer-lines-batch-2026-11-24f.md › A, MAIN (lines-batch-24f.test.ts)
  ground: 'Stand on solid ground to plant a waymark.',
  water: 'Water will not hold a waymark.',
  settlement: 'Your waymark already stands in this settlement. One is enough.',
  cap: (max: number) => `You hold ${max} waymarks, the most the fold will carry. Lift one to plant here.`,
  biome: (n: number, biome: string) => `You already hold ${n} waymarks in the ${biome}. Plant the next in other country.`,
  near: (m: number) => `Too close to your other waymark (${m} m). Walk a little further.`,
} as const
/** SIGNED 11-24f › A: what the keeper reads planting or lifting one */
export const WAY_TEXT = {
  planted: (place: string) => `Waymark planted in ${place}. It is a stop on the fold map now.`,
  lifted: 'Waymark lifted. It is back in your bag.',
  liftedFull: 'Waymark lifted. Your bag is full, so it went back to the fold.',
  none: 'No Waymark Stone in your bag. Lift one you planted, or buy more reach from Greg.',
} as const
export const PLANT_HINT = 'Plant one on ground you cleared, or inside a settlement.'
export type PlantVerdict = { ok: true } | { ok: false; why: string }

/** M75: what the ground under the keeper is to the spread (combat's nearest-node ownership): a node's ground whose grey was
 *  answered = 'cleared', still grey = 'infected', no node owns it (or the spread is not loaded yet) = null. */
export type WildsGround = 'cleared' | 'infected' | null

/** M75 (Alex 11-22, "keepers place waymarks anywhere in the Wilds"), reconciled with canon, not overriding it:
 *  a waymark exists only once the place is KEPT (shimmer-folds-settlements.md:32; gates.md: "a door onto a place that is not
 *  bound (not walked to, not kept, not owned)" is refused). In the Wilds that is ground the keeper has kept: a settlement
 *  (folk keep it) or ground whose grey they answered (a CLEARED node). Anywhere on that ground, not only inside a settlement.
 *  Each waymark links back to the garden (the fold map's home stop), so a keeper Greg has not folded a garden for yet holds
 *  no waymark to plant (M71 s1: pre-fold "home" is the Glade). `folded` / `ground` are optional so an older caller reads as
 *  folded with no cleared ground (the 11-18 settlement-only rule). */
export function canPlant(list: readonly Waymark[], at: { tile: string; x: number; z: number; biome: BiomeId; grounded: boolean; swimming: boolean; settlement: string | null; ground?: WildsGround; folded?: boolean }): PlantVerdict {
  if (at.folded === false) return { ok: false, why: PLANT_WHY.unfolded }
  if (!at.grounded || at.swimming) return { ok: false, why: PLANT_WHY.ground }
  if (at.biome === BIOME.water) return { ok: false, why: PLANT_WHY.water }
  // ★ ONLY ON KEPT GROUND: a settlement, or ground you cleared (M75). Infected ground still refuses (the place is not kept).
  if (!at.settlement && at.ground !== 'cleared') return { ok: false, why: at.ground === 'infected'
    ? PLANT_WHY.grey
    : PLANT_WHY.notKept }
  if (at.settlement && list.some(w => w.settlement === at.settlement)) return { ok: false, why: PLANT_WHY.settlement }
  if (list.length >= MAX_WAYMARKS) return { ok: false, why: PLANT_WHY.cap(MAX_WAYMARKS) }
  const same = list.filter(w => w.biome === at.biome)
  if (same.length >= PER_BIOME) return { ok: false, why: PLANT_WHY.biome(PER_BIOME, BIOME_NAME[at.biome]) }
  const near = [GREG_WAYMARK, ...list].find(w => w.tile === at.tile && Math.hypot(w.x - at.x, w.z - at.z) < MIN_SPACING)
  if (near) return { ok: false, why: PLANT_WHY.near(Math.round(Math.hypot(near.x - at.x, near.z - at.z))) }
  return { ok: true }
}

/** M75: the spread's word for the ground at a point, from the node that owns it and the set still infected. */
export function groundOf(owner: string | null | undefined, infected: ReadonlySet<string>): WildsGround {
  return owner ? (infected.has(owner) ? 'infected' : 'cleared') : null
}

/** M75 s2 DARK / RELIGHT (Magii RULED-AFK athernyx d3bf5e9; basis shimmer-folds-settlements.md:32, "a waymark exists only on
 *  kept ground"): a waymark bound on a cleared node is LIT while that node stays clean and DARK while the grey holds it again.
 *  Read at call time from the spread's own infected set (the same one canPlant's `ground` comes from), never a stored flag:
 *  a dark waymark stays planted (no refund, no re-buy) and relights the moment its node is cleared again. A settlement is kept
 *  ground, so its waymark is lit unless a weekly infection holds it (M128, infection.ts); always lit: Greg's and older
 *  waymarks bound to no node. */
export function isLit(w: Waymark, infected: ReadonlySet<string>): boolean {
  if (w.settlement) return !infected.has(infectId(w.settlement))   // M128: dark while its settlement is infected, or lost
  if (!w.node) return true
  return !infected.has(w.node)
}
/** ★ SIGNED by Alex 2026-11-24 (athernyx c1d5903): shimmer-lines-batch-2026-11-24b.md › B2: the refusal when a keeper steps toward a dark waymark, and the fold map's word for one. */
export const DARK_WHY = 'The grey took that ground back. Its waymark is dark until you clear it again.'
/** ★ SIGNED (Alex 11-24, batch 11-24h A): the waymark of a settlement an infection took (M128): it never relights */
export const LOST_WHY = 'That place is gone for the season, and its waymark stays dark. Lift the stone to plant it somewhere new.'
export const UNLIT_LABEL = 'unlit'
/** Whether the fold may carry the keeper to this waymark now. */
export function canTravel(w: Waymark, infected: ReadonlySet<string>, /** M128: settlements lost this season */ lost: readonly string[] = []): PlantVerdict {
  return isLit(w, infected) ? { ok: true } : { ok: false, why: w.settlement && lost.includes(w.settlement) ? LOST_WHY : DARK_WHY }
}
/** The waymark a fall sets the keeper down at: the last LIT one (Greg's stone when none is lit). */
export function lastLit(list: readonly Waymark[], infected: ReadonlySet<string>): Waymark | undefined {
  for (let k = list.length - 1; k >= 0; k--) if (isLit(list[k], infected)) return list[k]
  return undefined
}

// ── M147: WHERE IT STANDS, AND WHERE IT SETS YOU DOWN ─────────────────────────────────────────────────────────────────────
/** A held stone goes this far in front of the keeper (never at their own feet). */
export const PLANT_AHEAD = 3
/** yaw is the WALKER's: forward = (-sin yaw, -cos yaw). */
export const plantSpot = (p: { x: number; z: number; yaw: number }) => ({ x: p.x - Math.sin(p.yaw) * PLANT_AHEAD, z: p.z - Math.cos(p.yaw) * PLANT_AHEAD })
/** How far beside a stone an arrival stands (2.2 m each way, as it always was); the stone's ring is 1.5 m. */
export const BESIDE = Math.hypot(2.2, 2.2)
/** The steepest an arrival may stand above or below its stone. */
const BESIDE_STEP = 1.5
/** Travel sets the keeper down BESIDE the stone at (x, z), on ground that is `free`, facing it: the first free of 16 ways round
 *  (+x +z first), then a wider ring. Nothing free at all = the first way (never the stone itself). */
export function besideStone(s: { x: number; z: number }, free: (x: number, z: number) => boolean, height: (x: number, z: number) => number): { x: number; z: number; yaw: number } {
  const h0 = height(s.x, s.z)
  for (const r of [BESIDE, 2.4, 4.2, 5.4, 7]) for (let k = 0; k < 16; k++) {
    const turn = (k % 2 ? -1 : 1) * Math.ceil(k / 2) * (Math.PI / 8), a = Math.PI / 4 + turn
    const x = s.x + Math.sin(a) * r, z = s.z + Math.cos(a) * r
    if (free(x, z) && !(Math.abs(height(x, z) - h0) > BESIDE_STEP)) return { x, z, yaw: a }
  }
  return { x: s.x + 2.2, z: s.z + 2.2, yaw: Math.PI / 4 }
}

export function plant(list: readonly Waymark[], w: Omit<Waymark, 'id' | 'made'>, now = Date.now()): Waymark[] {
  return [...list, { ...w, id: `wm-${now.toString(36)}-${list.length}`, made: now }]
}

export function lift(list: readonly Waymark[], id: string): Waymark[] {
  return list.filter(w => w.id !== id)
}

/** The biomes the keeper's fold network now reaches: what Moglins will one day gather from. */
export function reachedBiomes(list: readonly Waymark[]): BiomeId[] {
  return [...new Set(list.map(w => w.biome))].sort()
}


// ── the trial ledger (per browser; NOT the account save) ──────────────────────────────────────────────────────
const KEY = 'ather.waymarks.v1'
/** Pure read of the ledger: anything that is not a list of well-formed waymarks reads as none, and a malformed row is
 *  dropped alone. Rows from before M75 (no `node`) and before 11-18 (no `settlement`) load as they were. */
export function parseWaymarks(raw: string | null): Waymark[] {
  try {
    const v = raw ? JSON.parse(raw) : []
    return Array.isArray(v) ? v.filter(w => w && typeof w.id === 'string' && typeof w.tile === 'string' && typeof w.x === 'number' && typeof w.z === 'number') : []
  } catch { return [] }
}
/** Every stone in the ledger, stranded ones included (M396 s2b). */
export function loadAllWaymarks(): Waymark[] {
  try { return parseWaymarks(localStorage.getItem(gardenKey(KEY))) } catch { return [] }
}
/** The keeper's stones on this map: the ledger less any stone stranded off it (M396 s2b). */
export function loadWaymarks(): Waymark[] { return activeWaymarks(loadAllWaymarks()) }
/** Writes the keeper's stones; a stranded stone the page never saw is written back where it stood, untouched (M396 s2b). */
export function saveWaymarks(list: readonly Waymark[]): void {
  try { localStorage.setItem(gardenKey(KEY), JSON.stringify(strandedIds.size ? keepStranded(loadAllWaymarks(), list, strandedIds) : list)) } catch { /* private window: the session keeps them */ }
}

// ── M396 s2b (Alex 12-04: "FREE + RESET, nothing erased from saves"): STRANDED STONES ON THE v2 WILDS ────────────────────────────
// A stone planted on the old map whose tile v2 does not have, or that stands in v2 water, is STRANDED on v2: it takes no slot
// (canPlant's cap counts the page's list, which leaves it out), it is not drawn and no fold goes to it. Read time only: the record
// stays in the ledger as it was, in its place, and `?wilds1=1` (where nothing is stranded) shows it again. A stone planted on v2
// is a normal stone.
let strandedIds: ReadonlySet<string> = new Set()
/** The page names the stranded stones once it knows the v2 map (empty on ?wilds1=1, so nothing changes there). */
export function setStranded(ids: Iterable<string>): void { strandedIds = new Set(ids) }
export const activeWaymarks = (list: readonly Waymark[], stranded: ReadonlySet<string> = strandedIds): Waymark[] => list.filter(w => !stranded.has(w.id))
/** The ledger to write: the stored order kept, each stranded stone as stored, each live stone as the page has it (a lifted
 *  one gone), then the page's new stones. A page that changed nothing writes back the stored list exactly. */
export function keepStranded(stored: readonly Waymark[], active: readonly Waymark[], stranded: ReadonlySet<string>): Waymark[] {
  const live = new Map(active.map(w => [w.id, w])), out: Waymark[] = []
  for (const w of stored) {
    if (stranded.has(w.id)) { out.push(w); continue }
    const a = live.get(w.id); if (a) { out.push(a); live.delete(w.id) }
  }
  return [...out, ...live.values()]
}
/** Which stones are stranded on a map: a tile the map does not have, or a point its biome grid calls water. `biomeOf(tile)`
 *  answers a tile's biome sampler (null = unknown: the stone is kept, never stranded on a failed read). */
export async function strandedOn(list: readonly Waymark[], hasTile: (tile: string) => boolean,
  biomeOf: (tile: string) => Promise<((x: number, z: number) => number) | null>): Promise<Set<string>> {
  const out = new Set<string>(), samplers = new Map<string, Promise<((x: number, z: number) => number) | null>>()
  for (const w of list) {
    if (w.id === GREG_WAYMARK.id) continue
    if (!hasTile(w.tile)) { out.add(w.id); continue }
    if (!samplers.has(w.tile)) samplers.set(w.tile, biomeOf(w.tile).catch(() => null))
    const at = await samplers.get(w.tile)!
    if (at && at(w.x, w.z) === BIOME.water) out.add(w.id)
  }
  return out
}
/** A tile's raw biome grid (wilds.ts layout: (nx-1) x (nz-1) cells of `cell` m, tile-local coords centred) as a sampler. */
export function biomeSampler(meta: { cell: number; nx: number; nz: number; sizeX: number; sizeZ: number }, biomes: Uint8Array): (x: number, z: number) => number {
  const hx = meta.sizeX / 2, hz = meta.sizeZ / 2
  return (x, z) => {
    const i = Math.min(meta.nx - 2, Math.max(0, Math.floor((x + hx) / meta.cell))), j = Math.min(meta.nz - 2, Math.max(0, Math.floor((z + hz) / meta.cell)))
    return biomes[j * (meta.nx - 1) + i]
  }
}

// ── world coordinates (for the continent map's Ather tab; hub reads these read-only) ──────────────────────────
/** Each streamed Wilds tile's centre in continent world coords (= wilds.ts tileCentreWorld(meta); the test keeps
 *  them equal). A static table so a reader need not fetch tile metadata to place a waymark. */
export const TILE_CENTRE: Record<string, { x: number; z: number }> = { 'first-wilds': { x: 2365, z: 785 } }

export interface WorldWaymark { id: string; x: number; z: number; biome: BiomeId; greg: boolean }
/** Gregory's waymark plus the keeper's (from the trial ledger by default), in continent world coords. Waymarks on a
 *  tile with no known centre are left out rather than drawn in the wrong place. */
export function waymarksInWorld(list: readonly Waymark[] = loadWaymarks()): WorldWaymark[] {
  const out: WorldWaymark[] = []
  for (const w of [GREG_WAYMARK, ...list]) {
    const c = TILE_CENTRE[w.tile]; if (!c) continue
    out.push({ id: w.id, x: w.x + c.x, z: w.z + c.z, biome: w.biome, greg: w.id === GREG_WAYMARK.id })
  }
  return out
}
