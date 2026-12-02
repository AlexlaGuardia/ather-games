// BETA M241 (Magii 4204f49 / 933293c, Alex 11-27): WILD FORAGE, the real sources of MOONBERRY and FIREWORT.
//   · MOONBERRY (world/cuisine.md: "Common. Picked from its wild bushes in the open Ather"; CANON_GAPS 09-15 RULED: Moonberry
//     grows on woodland + shore). Every moonberry bush the owner placed (Glade / Wilds published `bush:moonberry-bush`) is
//     pickable, and the Wilds' WOODLAND squares (the zones Twilight Thicket + Wooded Trails) grow a few of their own.
//   · FIREWORT (game/alchemy.md: "wild at the Sadlands' edges"). The Sadlands is a pocket inside the Scald and its oases are
//     placed by Alex (M137); none stand in the world data yet. So Firewort grows on the Scald's EDGE squares, where the badlands
//     meet greener ground: Jin's placement (zone borders = Jin's, shimmer-geography.md boundary), to move onto the Sadlands'
//     oases when Alex places them. This RETIRES the M234 s2 stand-in (a find when pruning a Goldwood, infusions.ts).
//   · E on a spot picks it: its gift goes in the bag, the spot shows picked, and it grows back after FORAGE_REGROW_MS.
//     Saved per keeper (ather.forage.v1: spot id -> when picked), so a reload keeps it picked.
// PURE but for the guarded localStorage load/save. Numbers are dials (Jin's; feel: Alex).
import { keeperKey } from '@/lib/keeper-local'
import { GAME_DAY_MS } from './nodes'
import { MOONBERRY, SUNFRUIT, STONEMELON, DEWDROP } from './cooking'
import type { Zone } from './forestry'
import { cropId, seedId } from './farming'
import { ARRIVAL } from './relief'

// ★ BETA M261 (Alex 11-28, world/cuisine.md › THE WILDS FRUIT ROSTER, locked): the four Wilds fruits by their ruled ground.
//   Ground -> this season's zones (zone borders + which zone reads as which ground = Jin's, shimmer-geography.md):
//   · SUNFRUIT  meadow + basin   -> Spirit Meadows + Mana Springs (the low ground where mana pools: the basin of the herb
//     table, where Violetbloom's "air standing" ground is). Wild sunfruit bushes (the sunfruit-bush model).
//   · MOONBERRY woodland + shore -> Twilight Thicket + Wooded Trails (M241) + the SHORE: any land within a few metres of open
//     water, found per square by `shoreSpots` (the zone layer has no shore zone; the water is the shore).
//   · STONEMELON highland         -> Wooded Trails (the Spine's foothills: the build's highland, as infusions.ts reads it for
//     Stormgrass "unbroken sky"). A code-drawn melon patch (forage-view.tsx).
//   · GREENSCALE: the Tensacia's fruit (forestry.ts, M135), with its logs where Alex places a Tensacia; not a forage spot.
export type ForageKind = 'moonberry' | 'firewort' | 'sunfruit' | 'stonemelon' | 'nightbead' | 'starbloom'
export interface ForageSpot { id: string; kind: ForageKind; x: number; z: number }
export type Picks = Readonly<Record<string, number>>

/** What one pick puts in the bag. Firewort comes with its seed (it stays plantable in the Farm, farming.ts). */
export const FORAGE_GIVES: Readonly<Record<ForageKind, readonly { id: string; n: number }[]>> = {
  moonberry: [{ id: MOONBERRY, n: 2 }],
  firewort: [{ id: cropId('firewort'), n: 1 }, { id: seedId('firewort'), n: 1 }],
  sunfruit: [{ id: SUNFRUIT, n: 2 }],
  stonemelon: [{ id: STONEMELON, n: 1 }],
  nightbead: [{ id: DEWDROP, n: 2 }],   // M112: the save id stays `dewdrop`
  starbloom: [{ id: seedId('starbloom'), n: 1 }],   // M366 s2: the wild flower gives its SEED (the Farm grows the bloom)
}
/** How long a picked spot takes to grow back (one game day). */
export const FORAGE_REGROW_MS = GAME_DAY_MS
/** How near (m) the keeper must stand to pick. */
export const FORAGE_REACH = 3

export const isPicked = (picks: Picks, id: string, now: number) => picks[id] !== undefined && now < picks[id] + FORAGE_REGROW_MS
/** Pick spot `s`. Null = it is still growing back. */
export function pickSpot(picks: Picks, s: ForageSpot, now: number): { picks: Picks; give: readonly { id: string; n: number }[] } | null {
  if (isPicked(picks, s.id, now)) return null
  return { picks: { ...picks, [s.id]: now }, give: FORAGE_GIVES[s.kind] }
}
/** Drop picks that have grown back (keeps the save small). */
export function prunePicks(picks: Picks, now: number): Picks {
  const out: Record<string, number> = {}
  for (const [k, t] of Object.entries(picks)) if (now < t + FORAGE_REGROW_MS) out[k] = t
  return out
}

// ── where the wild spots are ───────────────────────────────────────────────────────────────────────────────────────────
/** the bush the owner places (scenery.ts BUSHES / scatter-brush.ts) */
export const MOONBERRY_BUSH_K = 'bush:moonberry-bush'
/** Woodland zones (the 09-15 ruling's "woodland"). */
export const WOODLAND: readonly Zone[] = ['thicket', 'trails']
/** Spots per square (each zone square is NODE_M on a side). */
export const MOONBERRY_PER_SQUARE = 3
/** M261: meadow + basin (Sunfruit), highland (Stonemelon) */
export const SUNFRUIT_ZONES: readonly Zone[] = ['meadows', 'springs']
export const HIGHLAND: readonly Zone[] = ['trails']
export const SUNFRUIT_PER_SQUARE = 1, STONEMELON_PER_SQUARE = 2, SHORE_PER_SQUARE = 1
/** the bush the sunfruit grows on (scenery.ts BUSHES) */
export const SUNFRUIT_BUSH_K = 'bush:sunfruit-bush'
export const FIREWORT_PER_EDGE = 3
const NODE_M = 200, TILE_M = 1000, HALF = TILE_M / 2
/** how far into the Scald from the shared edge Firewort grows (m) */
export const FIREWORT_BAND = 40
const GREEN: readonly Zone[] = ['meadows', 'thicket', 'springs', 'trails']
// ★ M366 s2 WILD STARBLOOM (Magii RULED-AFK athernyx 4d14800, CANON_GAPS 'Starbloom's seed source': "a wild Starbloom met in
//   the DEEP Wilds" gives its seed; tier 3 = Rare = deep wilderness, alchemy.md:210; ground, rarity + chance = Jin's).
//   DEEP = a square whose centre is STARBLOOM_DEEP_M or more from Greg's arrival waymark (relief.ts ARRIVAL): two tiles out,
//   the far bands of the map. Ground = the green squares (meadows, thicket, springs, trails), never the Scald or caverns.
//   Each deep green square grows ONE Starbloom with STARBLOOM_CHANCE (seeded, so the same squares every visit): ~60 across
//   the whole season map. Regrows like every wild spot (FORAGE_REGROW_MS). A pick gives seed:starbloom:D only.
export const STARBLOOM_DEEP_M = 2000, STARBLOOM_CHANCE = 0.12
export const STARBLOOM_ZONES: readonly Zone[] = GREEN
/** is a square centred at (x, z) deep Wilds (far enough from the arrival waymark)? */
export const isDeepWilds = (x: number, z: number) => Math.hypot(x - ARRIVAL.x, z - ARRIVAL.z) >= STARBLOOM_DEEP_M

/** a small seeded hash -> [0, 1) */
function h01(s: string, k: number): number {
  let a = 2166136261 ^ k
  for (let i = 0; i < s.length; i++) { a ^= s.charCodeAt(i); a = Math.imul(a, 16777619) }
  a ^= a >>> 13; a = Math.imul(a, 0x5bd1e995); a ^= a >>> 15
  return (a >>> 0) / 4294967296
}

export interface IndexTile { name: string; tx: number; ty: number; nodes: readonly { i: number; j: number; zone?: Zone }[] }
/** Every wild spot of these tiles, in WORLD coords (tile centre = tx * 1000, ty * 1000). `all` = the whole index, so a Scald
 *  square on a tile's rim sees its neighbour across the seam. Deterministic: the same index gives the same spots and ids. */
export function wildSpots(tiles: readonly IndexTile[], all: readonly IndexTile[] = tiles): ForageSpot[] {
  const zoneAt = new Map<string, Zone>()
  for (const t of all) for (const n of t.nodes) zoneAt.set(`${t.tx * 5 + n.i},${t.ty * 5 + n.j}`, n.zone ?? 'meadows')
  const out: ForageSpot[] = []
  for (const t of tiles) for (const n of t.nodes) {
    const zone = n.zone ?? 'meadows', x0 = t.tx * TILE_M - HALF + n.i * NODE_M, z0 = t.ty * TILE_M - HALF + n.j * NODE_M, base = `${t.name}:${n.i},${n.j}`
    if (WOODLAND.includes(zone)) for (let k = 0; k < MOONBERRY_PER_SQUARE; k++)
      out.push({ id: `fm:${base}:${k}`, kind: 'moonberry', x: x0 + 20 + h01(base, 2 * k) * (NODE_M - 40), z: z0 + 20 + h01(base, 2 * k + 1) * (NODE_M - 40) })
    if (SUNFRUIT_ZONES.includes(zone)) for (let k = 0; k < SUNFRUIT_PER_SQUARE; k++)   // M261
      out.push({ id: `fu:${base}:${k}`, kind: 'sunfruit', x: x0 + 20 + h01(base, 40 + 2 * k) * (NODE_M - 40), z: z0 + 20 + h01(base, 41 + 2 * k) * (NODE_M - 40) })
    if (HIGHLAND.includes(zone)) for (let k = 0; k < STONEMELON_PER_SQUARE; k++)   // M261
      out.push({ id: `fx:${base}:${k}`, kind: 'stonemelon', x: x0 + 20 + h01(base, 60 + 2 * k) * (NODE_M - 40), z: z0 + 20 + h01(base, 61 + 2 * k) * (NODE_M - 40) })
    if (STARBLOOM_ZONES.includes(zone) && isDeepWilds(x0 + NODE_M / 2, z0 + NODE_M / 2) && h01(base, 80) < STARBLOOM_CHANCE)   // M366 s2
      out.push({ id: `fs:${base}:0`, kind: 'starbloom', x: x0 + 20 + h01(base, 81) * (NODE_M - 40), z: z0 + 20 + h01(base, 82) * (NODE_M - 40) })
    if (zone !== 'arid') continue
    // the Scald's edge: each side that meets a green square grows a band of Firewort just inside the Scald
    const gi = t.tx * 5 + n.i, gj = t.ty * 5 + n.j
    const sides: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]]
    for (const [dx, dz] of sides) {
      const nb = zoneAt.get(`${gi + dx},${gj + dz}`)
      if (!nb || !GREEN.includes(nb)) continue
      const side = `${dx},${dz}`
      for (let k = 0; k < FIREWORT_PER_EDGE; k++) {
        const along = 20 + h01(base + side, 2 * k) * (NODE_M - 40), into = 6 + h01(base + side, 2 * k + 1) * (FIREWORT_BAND - 6)
        const x = dx === 0 ? x0 + along : dx > 0 ? x0 + NODE_M - into : x0 + into
        const z = dz === 0 ? z0 + along : dz > 0 ? z0 + NODE_M - into : z0 + into
        out.push({ id: `ff:${base}:${side}:${k}`, kind: 'firewort', x, z })
      }
    }
  }
  return out
}
/** ★ M261: SHORE Moonberry. Per square (every zone but the Scald + caverns), a grid of points on dry land with open water
 *  within SHORE_M; up to SHORE_PER_SQUARE of them (picked by the seeded hash) grow a moonberry bush. `water(x, z)` = is that
 *  point open water (the page passes the Wilds' biome). Deterministic for the same world. */
export const SHORE_M = 6, SHORE_STEP = 25
export function shoreSpots(tiles: readonly IndexTile[], water: (x: number, z: number) => boolean): ForageSpot[] {
  const out: ForageSpot[] = []
  for (const t of tiles) for (const n of t.nodes) {
    const zone = n.zone ?? 'meadows'
    if (zone === 'arid' || zone === 'caverns') continue
    const x0 = t.tx * TILE_M - HALF + n.i * NODE_M, z0 = t.ty * TILE_M - HALF + n.j * NODE_M, base = `${t.name}:${n.i},${n.j}`
    const cands: { x: number; z: number; r: number }[] = []
    for (let a = SHORE_STEP / 2; a < NODE_M; a += SHORE_STEP) for (let b = SHORE_STEP / 2; b < NODE_M; b += SHORE_STEP) {
      const x = x0 + a, z = z0 + b
      if (water(x, z)) continue
      if (water(x + SHORE_M, z) || water(x - SHORE_M, z) || water(x, z + SHORE_M) || water(x, z - SHORE_M)) cands.push({ x, z, r: h01(base, Math.round(a * 1000 + b)) })
    }
    cands.sort((p, q) => p.r - q.r)
    cands.slice(0, SHORE_PER_SQUARE).forEach((c, k) => out.push({ id: `fm:${base}:s${k}`, kind: 'moonberry', x: c.x, z: c.z }))
  }
  return out
}
/** ★ M112 WILD NIGHTBEAD (Magii #20554 RULED-AFK, athernyx 074b3c2: "low creeping vines in the Wilds' shaded woods under
 *  canopy", cuisine.md:41; the Well-minder still sells it; spots + density = Jin's). Per square (every zone but the Scald +
 *  caverns), a grid of points; a point is a candidate when `shaded(x, z)` says it stands in the woods under canopy (the page
 *  passes the Wilds' woods biome + canopyAt >= NIGHTBEAD_CANOPY, the same woods share the sky rig's gloom reads, + walkable).
 *  Up to NIGHTBEAD_PER_SQUARE of them (picked by the seeded hash) grow a vine patch. Deterministic for the same world. */
export const NIGHTBEAD_PER_SQUARE = 2, NIGHTBEAD_STEP = 20, NIGHTBEAD_CANOPY = 0.6
export function nightbeadSpots(tiles: readonly IndexTile[], shaded: (x: number, z: number) => boolean): ForageSpot[] {
  const out: ForageSpot[] = []
  for (const t of tiles) for (const n of t.nodes) {
    const zone = n.zone ?? 'meadows'
    if (zone === 'arid' || zone === 'caverns') continue
    const x0 = t.tx * TILE_M - HALF + n.i * NODE_M, z0 = t.ty * TILE_M - HALF + n.j * NODE_M, base = `${t.name}:${n.i},${n.j}`
    const cands: { x: number; z: number; r: number }[] = []
    for (let a = NIGHTBEAD_STEP / 2; a < NODE_M; a += NIGHTBEAD_STEP) for (let b = NIGHTBEAD_STEP / 2; b < NODE_M; b += NIGHTBEAD_STEP) {
      // a little seeded jitter so the patches do not sit on a visible grid
      const x = x0 + a + (h01(base, Math.round(a * 977 + b)) - 0.5) * NIGHTBEAD_STEP * 0.6, z = z0 + b + (h01(base, Math.round(b * 977 + a) + 7) - 0.5) * NIGHTBEAD_STEP * 0.6
      if (shaded(x, z)) cands.push({ x, z, r: h01(base, 90 + Math.round(a * 1000 + b)) })
    }
    cands.sort((p, q) => p.r - q.r)
    cands.slice(0, NIGHTBEAD_PER_SQUARE).forEach((c, k) => out.push({ id: `fn:${base}:${k}`, kind: 'nightbead', x: c.x, z: c.z }))
  }
  return out
}
/** The owner's placed moonberry bushes of a published layer (Glade or Wilds props), as spots. `tag` keeps the two maps apart. */
export function placedSpots(props: readonly { id: string; k: string; x: number; z: number }[], tag: 'g' | 'w'): ForageSpot[] {
  return props.filter(p => p.k === MOONBERRY_BUSH_K).map(p => ({ id: `p${tag}:${p.id}`, kind: 'moonberry' as const, x: p.x, z: p.z }))
}
/** The nearest spot within reach of (x, z), or null. */
export function nearestSpot(spots: readonly ForageSpot[], x: number, z: number, reach = FORAGE_REACH): ForageSpot | null {
  let best: ForageSpot | null = null, bd = reach
  for (const s of spots) { const d = Math.hypot(s.x - x, s.z - z); if (d <= bd) { bd = d; best = s } }
  return best
}

// ── save: per keeper ───────────────────────────────────────────────────────────────────────────────────────────────────
export const FORAGE_KEY = 'ather.forage.v1'
export function parsePicks(v: unknown): Picks {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {}
  const out: Record<string, number> = {}
  for (const [k, t] of Object.entries(v as Record<string, unknown>)) if (typeof t === 'number' && Number.isFinite(t) && k.length <= 120) out[k] = t
  return out
}
export function loadPicks(): Picks {
  try { return parsePicks(JSON.parse(localStorage.getItem(keeperKey(FORAGE_KEY)) ?? 'null')) } catch { return {} }
}
export function savePicks(p: Picks): void {
  try { localStorage.setItem(keeperKey(FORAGE_KEY), JSON.stringify(p)) } catch { /* private window */ }
}
