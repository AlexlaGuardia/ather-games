// ── BETA M153 s1a: THE SCENERY PALETTE, AND WHERE A PLACED PIECE STANDS (pure: no three, no react; scenery.test.ts) ──
// The palette is built from the game's own lists, never a copy: the tree model's looks (world/flora-placements.ts FLORA_LOOKS), the
// three bush models, the crystal bodies (prospecting.ts CRYSTAL_KINDS), the prop models (world/prop-models.tsx PROP_MODELS) and
// every furniture piece (furniture.ts FURNITURE_ORDER), plus the filler built in code (FILLER; shapes in scenery-filler.ts). A new entry in one of those lists shows up here by itself.
// Scenery is only scenery: nothing here is a node, a station or a keeper's piece. No E, no drops, no pickup (nodes are s1b).
// A placed piece stands on the ground under it; off the land it is not drawn. Trunks and big props block, bushes do not, and the
// owner's per-piece toggle (prop.solid) wins over that.
import { FLORA_LOOKS } from '../../world/flora-placements'
import { PROP_MODELS } from '../../world/prop-models'
import { CRYSTAL_KINDS, CRYSTAL_NAME, isSeep, isStone, isMetal } from './prospecting'
import { FURNITURE, FURNITURE_ORDER, type BuildSub } from './furniture'
import { buildSolids, CREATIVE_OPEN } from './build-catalog'
import { panelChain, ROOMS } from './rooms'
import { BENCH_IN, ROOM_SIZE, padLevel, plinthBoxes, roomPad } from './glade-pads'
import { isWholeQ, quadBounds } from './build-prefs'
import { GLADE_ROOMS, NODE_PREFIX, ROOM_PREFIX, cleanProps, isRoom, type GladeRoom, type Prop } from '../../world/builder-props'
import { NODE_CRYSTALS, NODE_CRYSTAL_S, NODE_TREES, nodeName, nodeTree, nodeTrunk } from './glade-nodes'
import { crownOf } from './forestry'
import type { Box } from '../terrain-world'
import { STUDIOS } from '../radio/radio-lines'
/** M332: the role of a radio studio's sign */
export const STUDIO_ROLE = 'studio'

// M169: 'Build' = the building catalog (furniture.ts `build`, build-catalog.ts), shown by its sub-categories (`sub`), apart from Furniture
export type SceneryGroup = 'Nodes' | 'Rooms' | 'Trees' | 'Bushes' | 'Plants' | 'Rocks and logs' | 'Fences and signs' | 'Crystals' | 'Props' | 'Build' | 'Furniture'
export const SCENERY_GROUPS: readonly SceneryGroup[] = ['Nodes', 'Rooms', 'Trees', 'Bushes', 'Plants', 'Rocks and logs', 'Fences and signs', 'Crystals', 'Props', 'Build', 'Furniture']
/** w, d, h = its size at scale 1 (m); `box` = the part that blocks (a tree's trunk), absent = the whole size; `fit` = model height.
 *  `panel` = long and thin: off the axes it blocks as a chain. `arms` = it blocks as these (local centres, each a panel) instead.
 *  `floats` = it lies on water, only there, and never blocks (floatSpot).
 *  `ends` = local points where a piece of the same family joins on (endSnap) */
export interface SceneryKind {
  k: string; group: SceneryGroup; label: string; sub?: BuildSub
  w: number; d: number; h: number; solid: boolean; floats?: true
  box?: { w: number; d: number; h: number }; panel?: boolean
  arms?: readonly { x: number; z: number; w: number; d: number; h: number; y?: number; ladder?: true }[]; ends?: readonly (readonly [number, number])[]
  model: { glb: string; fit: number; look?: string; yaw?: number; glow?: number } | { crystal: string } | { piece: string } | { filler: string } | { node: string } | { room: GladeRoom } | { decor: string }
  /** M272 s2: the one garden map this kind is placed on (a decor tree); absent = the usual rules. M335 s1: 'nyx' (the cash register) */
  only?: GardenMap | 'nyx'
  /** M410: the catalog card's one-line description (SIGNED lark 11-30f 3b for the station) */
  desc?: string
  /** M332: what a piece of this kind MEANS (builder-props Prop.role, M330) when the piece has no role of its own: 'studio' */
  role?: string
  /** M446 (Alex 12-07): a tree. Its trunk box blocks but is never climbed (terrain-world Box.noClimb: no catch, climb, hang or mantle) */
  noClimb?: true
}
const words = (id: string) => { const s = id.replace(/[_-]+/g, ' '); return s[0].toUpperCase() + s.slice(1) }

/** the tree model (public/models/flora/tree.glb): this tall at look scale 1 (its trunk ~0.75 m thick, like the Wilds' big trees) */
export const TREE_H = 5.4
/** the three bush models (Alex 09-22: bushes are models), drawn at their own size: w, d, h in metres off the model (tested against the file) */
export const BUSHES: Readonly<Record<string, { w: number; d: number; h: number }>> = {
  'sunfruit-bush': { w: 1, d: 0.92, h: 0.95 }, 'moonberry-bush': { w: 1, d: 0.98, h: 0.62 }, 'bloom-bush': { w: 0.79, d: 0.85, h: 0.6 },
}
/** how tall each prop model stands here (m); its width and depth follow the model (w, d per metre of height, tested against the files) */
export const PROP_SIZE: Readonly<Record<string, { h: number; w: number; d: number }>> = {
  alchemy_station: { h: 1.5, w: 1.32, d: 0.43 }, crafting_table: { h: 1.2, w: 2.05, d: 1.23 }, chest: { h: 0.8, w: 1.42, d: 0.83 },
  exchange_booth: { h: 2.4, w: 0.99, d: 0.64 }, farm_planter: { h: 0.8, w: 1.76, d: 1.53 }, gun_bench: { h: 1.5, w: 0.83, d: 0.35 },
}
const PROP_DEFAULT = { h: 1.2, w: 1, d: 1 }
/** a prop at least this tall blocks unless its toggle says otherwise */
export const BIG_PROP_H = 0.6

/** M153 s1a+: the filler (sizes tested against the built shapes). Big rocks, logs, fences and the sign block; plants never do. */
export const FILLER: Readonly<Record<string, Omit<SceneryKind, 'k' | 'model'>>> = {
  'grass-tall': { group: 'Plants', label: 'Tall grass', w: 1.05, d: 1.05, h: 0.67, solid: false },
  'flowers-white': { group: 'Plants', label: 'White flowers', w: 0.75, d: 0.75, h: 0.46, solid: false },
  'flowers-yellow': { group: 'Plants', label: 'Yellow flowers', w: 0.75, d: 0.75, h: 0.46, solid: false },
  'flowers-violet': { group: 'Plants', label: 'Violet flowers', w: 0.75, d: 0.75, h: 0.46, solid: false },
  'lily-pads': { group: 'Plants', label: 'Lily pads', w: 1.9, d: 1.6, h: 0.04, solid: false, floats: true },
  'water-lily': { group: 'Plants', label: 'Water lily', w: 0.9, d: 0.9, h: 0.26, solid: false, floats: true },
  reeds: { group: 'Plants', label: 'Reeds', w: 1.3, d: 1.35, h: 1.72, solid: false },
  'rock-small': { group: 'Rocks and logs', label: 'Small rock', w: 0.5, d: 0.42, h: 0.3, solid: false },
  'rock-medium': { group: 'Rocks and logs', label: 'Rock', w: 1.4, d: 1.1, h: 0.8, solid: true, box: { w: 1, d: 0.85, h: 0.75 } },
  'rock-large': { group: 'Rocks and logs', label: 'Large rock', w: 2.75, d: 2.15, h: 1.75, solid: true, box: { w: 1.75, d: 1.55, h: 1.65 } },
  'log-fallen': { group: 'Rocks and logs', label: 'Fallen log', w: 2.4, d: 0.65, h: 0.65, solid: true, arms: [{ x: 0, z: 0, w: 2.4, d: 0.46, h: 0.5 }] },
  stump: { group: 'Rocks and logs', label: 'Tree stump', w: 1.1, d: 1.1, h: 0.46, solid: true, box: { w: 0.6, d: 0.6, h: 0.46 } },
  fence: { group: 'Fences and signs', label: 'Fence', w: 2.15, d: 0.15, h: 1.13, solid: true, arms: [{ x: 0, z: 0, w: 2, d: 0.15, h: 1.1 }], ends: [[-1, 0], [1, 0]] },
  // its turn point is the corner post, so the whole thing sits on the grid like a straight piece
  'fence-corner': { group: 'Fences and signs', label: 'Fence corner', w: 2.15, d: 2.15, h: 1.13, solid: true, arms: [{ x: 0.5, z: 0, w: 1, d: 0.15, h: 1.1 }, { x: 0, z: 0.5, w: 0.15, d: 1, h: 1.1 }], ends: [[1, 0], [0, 1]] },
  sign: { group: 'Fences and signs', label: 'Blank sign', w: 1.13, d: 0.23, h: 1.55, solid: true, box: { w: 0.3, d: 0.3, h: 1.5 } },
  // BETA M335 s1: the CASH REGISTER (props as POI, world/prop-roles.ts): a counter with a till; on Nyx only, where a placed one opens its shop
  register: { group: 'Props', label: 'Cash register', w: 1.4, d: 0.68, h: 1.41, solid: true, only: 'nyx', role: 'shop' },
  // BETA M336: the TRAVELERS STATION (props as POI s2, world/prop-roles.ts 'station'): a flagstone pad under a two-post sign frame; on Nyx
  // only. The first published one is the new keeper's landing, Veyra stands at it and the first pitstop points at it. Blocks at its posts.
  station: { group: 'Props', label: 'Travelers Station', desc: 'Rune Hold\'s way out. Ships leave from here.', w: 2.6, d: 1.6, h: 2.6, solid: true, only: 'nyx', role: 'station', arms: [{ x: -1.05, z: -0.4, w: 0.2, d: 0.2, h: 2.4 }, { x: 1.05, z: -0.4, w: 0.2, d: 0.2, h: 2.4 }] },
  // BETA M345: the CARD TABLE (props as POI s2, world/prop-roles.ts 'cards'): a baize table and four stools; on Nyx only, where E at a
  // placed one sits you down at Magii (the tavern card game, /magii). Blocks at the table, not the stools.
  'card-table': { group: 'Props', label: 'Card table', w: 2.2, d: 2.2, h: 0.85, solid: true, only: 'nyx', role: 'cards', box: { w: 1.1, d: 1.1, h: 0.8 } },
  // BETA M431 s1 (Alex 12-07): the STATION COURSE's pieces, Nyx only, never blocking. Placed ones ARE the course (continent/station-course.ts
  // coursePieces): the start gate (also the finish), the spots run to in order (nearest first), standing targets and moving ones.
  // Labels + desc: lark 12-07c SIGNED all MAIN (athernyx aa2652f), course-labels-12-07c.test.ts.
  'course-start': { group: 'Props', label: 'Start and finish', desc: 'Where the clock starts and the run ends.', w: 2.6, d: 2.4, h: 2.85, solid: false, only: 'nyx' },
  'course-spot': { group: 'Props', label: 'Course stop', desc: 'Where the keeper stands to shoot. Runs go stop to stop, nearest first.', w: 2, d: 2, h: 2.2, solid: false, only: 'nyx' },
  'course-target': { group: 'Props', label: 'Standing target', desc: 'A target that stays put. Faces its nearest stop.', w: 0.62, d: 0.1, h: 1.7, solid: false, only: 'nyx' },
  'course-mover': { group: 'Props', label: 'Moving target', desc: 'A target that moves back and forth. Faces its nearest stop.', w: 2, d: 0.3, h: 1.7, solid: false, only: 'nyx' },
  // BETA M332: the radio studios' signs (lark 11-30e C, MAIN): Alex places a studio in a heartland Nyx town with one; role 'studio' (M330)
  ...Object.fromEntries(STUDIOS.map(st => [`studio-${st.id}`, { group: 'Fences and signs' as const, label: st.sign, w: 1.13, d: 0.23, h: 1.55, solid: true, box: { w: 0.3, d: 0.3, h: 1.5 }, role: STUDIO_ROLE }])),
}

// ── BETA M272 s2: THE GARDEN DECOR TREES (decor-trees.ts builds them; Alex-locked art, canon glossary names). Each is EXCLUSIVE to one
//    garden map and offered only in that map's Scenery kit; Alex places them by hand (nothing auto-places a decor tree). Trunks block.
//    'green' = the home Green: its own Creative map since M272 s1b (world/green-builder.ts), so Pearlwood is offered there.
//    'sadlands' / 'sunshore' = garden maps that do not exist yet (canon glossary: Prismspine, the Sunshore, Tidepalm): their trees are
//    modelled now and offered in no kit (no SceneryMap is either) until the map is built and added to SCENERY_MAPS.
export type GardenMap = 'green' | 'glade' | 'sadlands' | 'sunshore'
export const DECOR_TREES: Readonly<Record<string, { label: string; map: GardenMap; w: number; d: number; h: number; box: { w: number; d: number; h: number } }>> = {
  pearlwood: { label: 'Pearlwood', map: 'green', w: 3.87, d: 1.85, h: 4.45, box: { w: 0.55, d: 0.55, h: 1.6 } },
  mirebough: { label: 'Mirebough', map: 'glade', w: 7.88, d: 7.83, h: 7.49, box: { w: 1.5, d: 1.5, h: 3.2 } },
  prismspine: { label: 'Prismspine', map: 'sadlands', w: 2.62, d: 1.44, h: 4.55, box: { w: 0.7, d: 0.7, h: 3.2 } },
  tidepalm: { label: 'Tidepalm', map: 'sunshore', w: 5.52, d: 3.81, h: 4.82, box: { w: 0.7, d: 0.7, h: 2.2 } },
}

/** s1c-3: what blocks in a room (the plot's floor and furniture, workshop.tsx RoomMesh): its bench, or Cooking's hearth under its spit */
const ROOM_BENCH = { w: 2.4, d: 0.8, h: 1 }, ROOM_HEARTH = { w: 2, d: 1.1, h: 1.3 }
export const ROOM_H = 1.5

export const SCENERY: readonly SceneryKind[] = [
  // s1b: gatherable nodes (glade-nodes.ts). Fly draws the body off these rows; the game draws and works them as the Wilds' own.
  ...NODE_TREES.map((kind): SceneryKind => { const t = { ...nodeTree(kind), y: 0, kind }, c = crownOf(t), h = c.cy + c.hh
    return { k: `${NODE_PREFIX}${kind}`, group: 'Nodes', label: `${nodeName(kind)} node`, w: c.r * 2, d: c.r * 2, h, solid: true, box: nodeTrunk(kind), noClimb: true, model: { node: kind } } }),
  ...NODE_CRYSTALS.map((kind): SceneryKind => ({ k: `${NODE_PREFIX}${kind}`, group: 'Nodes', label: `${nodeName(kind)} node`, w: 1.2 * NODE_CRYSTAL_S, d: 1.2 * NODE_CRYSTAL_S, h: 1.35 * NODE_CRYSTAL_S, solid: false, model: { node: kind } })),
  ...GLADE_ROOMS.map((r): SceneryKind => ({ k: `${ROOM_PREFIX}${r}`, group: 'Rooms', label: ROOMS[r].name, ...ROOM_SIZE[r], h: ROOM_H, solid: true, arms: [{ x: 0, z: ROOM_SIZE[r].d / 2 - BENCH_IN, ...(r === 'cooking' ? ROOM_HEARTH : ROOM_BENCH) }], model: { room: r } })),
  ...Object.entries(FLORA_LOOKS).map(([id, l]): SceneryKind => { const h = TREE_H * l.scale
    return { k: `tree:${id}`, group: 'Trees', label: `${words(id)} tree`, w: h * 0.5, d: h * 0.5, h, solid: true, box: { w: h * 0.12, d: h * 0.12, h: h * 0.45 }, noClimb: true, model: { glb: '/models/flora/tree.glb', fit: h, look: id } } }),
  ...Object.entries(DECOR_TREES).map(([id, t]): SceneryKind => ({ k: `decor:${id}`, group: 'Trees', label: t.label, w: t.w, d: t.d, h: t.h, solid: true, box: t.box, only: t.map, noClimb: true, model: { decor: id } })),
  ...Object.entries(BUSHES).map(([id, b]): SceneryKind => ({ k: `bush:${id}`, group: 'Bushes', label: words(id), ...b, solid: false, model: { glb: `/models/flora/${id}.glb`, fit: b.h } })),
  ...Object.entries(FILLER).map(([id, f]): SceneryKind => ({ k: `filler:${id}`, ...f, model: { filler: id } })),
  // the egg hunt's hidden crystal is not a body of its own (it wears the others' light so it never gives itself away): not scenery
  ...CRYSTAL_KINDS.filter(c => c !== 'egg' && !isSeep(c) && !isStone(c) && !isMetal(c)).map((c): SceneryKind => ({ k: `crystal:${c}`, group: 'Crystals', label: CRYSTAL_NAME[c], w: 1.2, d: 1.2, h: 1.35, solid: true, box: { w: 0.8, d: 0.8, h: 1.1 }, model: { crystal: c } })),
  ...Object.entries(PROP_MODELS).map(([id, m]): SceneryKind => { const z = PROP_SIZE[id] ?? PROP_DEFAULT
    return { k: `prop:${id}`, group: 'Props', label: words(id), w: z.h * z.w, d: z.h * z.d, h: z.h, solid: z.h >= BIG_PROP_H, model: { glb: m.url, fit: z.h, yaw: m.yaw, glow: m.glow } } }),
  ...FURNITURE_ORDER.map((id): SceneryKind => { const f = FURNITURE[id]
    const parts = buildSolids(f, CREATIVE_OPEN)   // M169 s2: a cut piece blocks by its parts (an open door, a doorway, an arch: none)
    return { k: `piece:${id}`, group: f.build ? 'Build' : 'Furniture', ...(f.build ? { sub: f.build } : {}), label: f.name, w: f.w, d: f.d, h: f.h, solid: f.solid, panel: f.panel, ...(parts ? { arms: parts } : {}), model: { piece: id } } }),
]
export const SCENERY_BY: ReadonlyMap<string, SceneryKind> = new Map(SCENERY.map(s => [s.k, s]))
/** M332: a placed piece's role: its own (M330, the builder keeps it), else its kind's (a studio sign = 'studio') */
export const roleOf = (p: Pick<Prop, 'k' | 'role'>) => p.role ?? SCENERY_BY.get(p.k)?.role ?? null
/** M332: the radio studio a placed piece stands for (a studio sign), or null */
export const studioOf = (p: Pick<Prop, 'k' | 'role'>) => roleOf(p) === STUDIO_ROLE ? STUDIOS.find(st => p.k === `filler:studio-${st.id}`) ?? null : null
// ── BETA M85 s1: SCENERY MODE ON THE WILDS. The Wilds take the plain scenery only: no tutorial nodes, no garden rooms (both are the
//    Glade's own, read by the Glade's tutorial), and nothing that floats (lilies read the Glade's water). Every other kind, the same
//    palette, the same sizes, the same blocking. The Glade keeps every kind.
// M272 s1b: the home GREEN takes the Wilds' plain scenery (no nodes, no rooms, nothing that floats: it has no water) plus its own decor.
// M330: the NYX continent takes the Wilds' plain scenery too, and no node at all (nothing on the continent gathers a placed node).
export type SceneryMap = 'glade' | 'wilds' | 'green' | 'nyx'
export const SCENERY_MAPS: readonly SceneryMap[] = ['glade', 'wilds', 'green', 'nyx']
/** M135 s1: the node kinds the Wilds DO take, so Alex can place them himself (Tensacia's coves, the Sadlands' oases, M137). Each is a
 *  real gatherable node there (page.tsx: gladeNodes over the Wilds' published pieces), with the piece's own wait. */
export const WILDS_NODES: readonly string[] = [`${NODE_PREFIX}tensacia`]
export function placeableOn(map: SceneryMap, k: string): boolean {
  const K = SCENERY_BY.get(k); if (!K) return false
  if (K.only) return K.only === map   // M272 s2: a decor tree, on its own garden map only
  return map === 'glade' || (map === 'wilds' && WILDS_NODES.includes(k)) || (K.group !== 'Nodes' && K.group !== 'Rooms' && !K.floats)
}
/** M330: the PUBLISHED Nyx layer's raw `props` (nyx-edits.json, served untouched): cleaned the builder's way, only what Nyx takes */
export function nyxPublishedProps(raw: unknown): Prop[] { return cleanProps({ props: raw }).filter(p => placeableOn('nyx', p.k)) }
export const paletteOf = (map: SceneryMap): readonly SceneryKind[] => SCENERY.filter(s => placeableOn(map, s.k))
/** the PUBLISHED Wilds layer's raw `props` (the live wilds-edits.json, passed through untouched by its route): cleaned the builder's
 *  way, and only what the Wilds take (a Glade-only kind in a hand-edited file is simply not drawn) */
export function wildsPublishedProps(raw: unknown): Prop[] { return cleanProps({ props: raw }).filter(p => placeableOn('wilds', p.k)) }
export const isSolid = (p: Pick<Prop, 'k' | 'solid'>) => { const K = SCENERY_BY.get(p.k); return K?.floats ? false : p.solid ?? K?.solid ?? false }

/** M168 s2: the water over a spot (its surface's y), null = none (glade-layer gladeWaterAt) */
export type Water = (x: number, z: number) => number | null
export const floats = (p: Pick<Prop, 'k'>) => !!SCENERY_BY.get(p.k)?.floats
/** how far out from its middle a floating piece asks for water, as a share of its size, and how level that water must be (m) */
const FLOAT_RIM = 0.4, FLOAT_LEVEL = 0.03
/** may a floating piece be put here: water under its middle and round its rim, all one level (null = no, else that level) */
export function floatSpot(p: Pick<Prop, 'k' | 'x' | 'z' | 's'>, water: Water): number | null {
  const K = SCENERY_BY.get(p.k), y = water(p.x, p.z); if (!K || y === null) return null
  const r = Math.max(K.w, K.d) * p.s * FLOAT_RIM
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, v = water(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r); if (v === null || Math.abs(v - y) > FLOAT_LEVEL) return null }
  return y
}

/** a local offset turned by q quarter turns (the drawn piece's own turn: rotation-y = -q * 90 degrees) */
export function turned(x: number, z: number, q: number): [number, number] { const a = q * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); return [x * c - z * s, x * s + z * c] }
/** how near (m) the hand must be for a piece with ends to jump onto its neighbour's */
export const END_REACH = 0.8
/** fences run on end to end: where a piece in hand, aimed at (x, z), would sit with one of its ends on an end of a placed one. Nearest
 *  wins; never on top of a piece already there. null = nothing near, the grid decides. */
export function endSnap(props: readonly Prop[], hand: Pick<Prop, 'k' | 'q' | 's'>, x: number, z: number): { x: number; z: number } | null {
  const mine = SCENERY_BY.get(hand.k)?.ends; if (!mine) return null
  let best: { x: number; z: number } | null = null, bd = END_REACH
  const near = props.filter(p => SCENERY_BY.get(p.k)?.ends && Math.hypot(p.x - x, p.z - z) < 6)
  for (const p of near) for (const e of SCENERY_BY.get(p.k)!.ends!) for (const m of mine) {
    const [ex, ez] = turned(e[0] * p.s, e[1] * p.s, p.q), [mx, mz] = turned(m[0] * hand.s, m[1] * hand.s, hand.q)
    const cx = p.x + ex - mx, cz = p.z + ez - mz, d = Math.hypot(cx - x, cz - z)
    if (d >= bd || near.some(o => Math.hypot(o.x - cx, o.z - cz) < 0.05)) continue
    bd = d; best = { x: cx, z: cz }
  }
  return best
}

/** M168: the steepest a fence leans (m per m); on a cliff its end hangs rather than standing on its post */
export const TILT_MAX = 1
const LEVEL = 1e-4   // m: the land's own rounding is not a slope
/** M168: a piece with ends (a fence, a fence corner) follows the ground: its height, and how much it climbs per metre along its own x and
 *  z. A SHEAR, not a turn: posts stay upright and each end sits on the ground under it, where the neighbour's end post sits too. null = all
 *  its ends are level with its middle, or an end is off the land: it stands as any piece does. A straight fence stands on its two ends. */
export function fenceTilt(p: Pick<Prop, 'k' | 'x' | 'z' | 'q' | 's'>, ground: (x: number, z: number) => number): { y: number; tilt: readonly [number, number] } | null {
  const ends = SCENERY_BY.get(p.k)?.ends, y0 = ground(p.x, p.z); if (!ends || !Number.isFinite(y0)) return null
  const ys = ends.map(([x, z]) => { const [a, b] = turned(x * p.s, z * p.s, p.q); return ground(p.x + a, p.z + b) })
  if (!ys.every(Number.isFinite) || ys.every(y => Math.abs(y - y0) < LEVEL)) return null
  const clamp = (v: number) => Math.max(-TILT_MAX, Math.min(TILT_MAX, v)), [a, b] = ends
  if (a[0] === -b[0] && a[1] === -b[1]) return { y: (ys[0] + ys[1]) / 2, tilt: [clamp((ys[1] - ys[0]) / (2 * p.s)), 0] }
  return { y: y0, tilt: [clamp((ys[0] - y0) / p.s), clamp((ys[1] - y0) / p.s)] }
}
/** the climb of a tilted piece along world x and z (m per m) */
export const tiltGrad = (p: Pick<PlacedProp, 'q' | 'tilt'>): [number, number] => (p.tilt ? turned(p.tilt[0], p.tilt[1], p.q) : [0, 0])

/** a piece standing on the ground; `low` = a room's: how deep its plinth goes; `tilt` = a fence on a slope (fenceTilt), absent on the level */
export interface PlacedProp extends Prop { y: number; low?: number; tilt?: readonly [number, number] }
/** `ground` = what pieces stand on (glade-pads padGround), `land` = the bare land: a room stands level on the highest of it. A floating
 *  piece lies on `water` at its level; where the water is gone it is not drawn, and stays in the list until the water is back */
export function sceneryPlaced(props: readonly Prop[], ground: (x: number, z: number) => number, land = ground, water: Water = () => null): PlacedProp[] {
  const out: PlacedProp[] = []
  for (const p of props) { if (!SCENERY_BY.has(p.k)) continue
    if (floats(p)) { const y = water(p.x, p.z); if (y !== null) out.push({ ...p, y }); continue }
    const r = isRoom(p) ? roomPad(p) : null; if (r) { const v = padLevel(r, land); if (Number.isFinite(v.top)) out.push({ ...p, y: v.top, low: v.low }); continue }
    const t = fenceTilt(p, ground); if (t) { out.push({ ...p, ...t }); continue }
    const y = ground(p.x, p.z); if (Number.isFinite(y)) out.push({ ...p, y }) }
  return out
}
/** M168: how long a slice of a sloping fence's wall is (m): stairs of boxes, so the low end is no higher than it looks */
const SLICE = 0.5
/** the walker's boxes. A wall panel off the axes is a chain of thin boxes (rooms.ts), the rest the turned footprint's bounds. */
export function sceneryBoxes(items: readonly PlacedProp[]): Box[] {
  return items.flatMap(p => {
    const K = SCENERY_BY.get(p.k)
    if (!K || !isSolid(p)) return []
    const pad = isRoom(p) && p.low !== undefined ? roomPad(p) : null, plinth = pad ? plinthBoxes(pad, p.y, p.low!) : []
    if (K.arms) return plinth.concat(K.arms.flatMap(a => {
      const [ox, oz] = turned(a.x * p.s, a.z * p.s, p.q), x = p.x + ox, z = p.z + oz, w = a.w * p.s, d = a.d * p.s
      if (p.tilt) {   // cut along the arm, each slice as high as the fence is there
        const [gx, gz] = tiltGrad(p), along = w >= d, L = along ? w : d, n = Math.ceil(L / SLICE - 1e-9), whole = isWholeQ(p.q)
        const rs = !whole ? (along ? panelChain(x, z, w, d, p.q) : panelChain(x, z, d, w, p.q + 1)) : Array.from({ length: n }, (_, i) => {
          const o = ((i + 0.5) / n - 0.5) * L, [sx, sz] = turned(along ? o : 0, along ? 0 : o, p.q)
          return quadBounds(x + sx, z + sz, along ? L / n : w, along ? d : L / n, p.q) })
        return rs.map(r => { const mid = p.y + gx * ((r.x0 + r.x1) / 2 - p.x) + gz * ((r.z0 + r.z1) / 2 - p.z), e = (Math.abs(gx) * (r.x1 - r.x0) + Math.abs(gz) * (r.z1 - r.z0)) / 2
          return { x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, y0: a.y !== undefined ? mid - e + a.y * p.s : mid - e - 0.5, y1: mid + e + a.h * p.s } })
      }
      const rs = isWholeQ(p.q) ? [quadBounds(x, z, w, d, p.q)] : w >= d ? panelChain(x, z, w, d, p.q) : panelChain(x, z, d, w, p.q + 1)
      return rs.map(r => ({ x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, y0: a.y !== undefined ? p.y + a.y * p.s : p.y - 0.5, y1: p.y + a.h * p.s, ...(a.ladder ? { ladder: true as const } : {}) }))   // M169 s3b: Creative's ladder climbs too
    }))
    const b = K.box ?? K, w = b.w * p.s, d = b.d * p.s
    const ks = K.box ? [quadBounds(p.x, p.z, w, d, 0)] : K.panel && !isWholeQ(p.q) ? panelChain(p.x, p.z, w, d, p.q) : [quadBounds(p.x, p.z, w, d, p.q)]
    return ks.map(r => ({ x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, y0: p.y - 0.5, y1: p.y + b.h * p.s, ...(K.noClimb ? { noClimb: true as const } : {}) }))   // M446: a trunk is never climbed
  })
}
