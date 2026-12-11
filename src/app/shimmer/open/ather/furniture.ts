// FURNITURE + DECOR, and the carpentry room's refining (2026-11-17, play / Jin 2 95f19652).
//
// Alex 11-17 (via hub): furniture and decor are ITEMS: crafted in the CARPENTRY room from Ather woods, kept in the bag or
// the bank, set on the plot and picked back up; unique pieces sell for Marks at the carpenter and Nyx-side shops (later).
// Canon: the carpentry room is one of the ruled workshop rooms (ather-rework WORKSHOP ROOMS); every wood and what a log
// refines into is canon's (game/shimmer-skilling.md › Forestry resources: "Refine it into planks or bark", etc.).
// Jin's: which pieces, recipes, rates, sizes. The pieces are plain things (stool, bench, table): no proper names, so no
// canon ask; their one-line blurbs are placeholders for @lark.
//
// ★ PURE DATA, NO IMPORTS: inventory.ts reads FURNITURE to make the bag rows, so this file must not import inventory.

export type Cost = { id: string; n: number }
/** A carpentry job: what goes in, what comes out. */
export interface Job { id: string; label: string; in: readonly Cost[]; out: Cost }

/** Refining: each log two ways, as its own bag row says (forestry's blurbs). Planks and branches are the furniture wood. */
export const REFINE: readonly Job[] = [
  { id: 'goldwood-plank', label: 'Saw into planks', in: [{ id: 'goldwood_log', n: 1 }], out: { id: 'goldwood_plank', n: 2 } },
  { id: 'goldwood-bark', label: 'Strip the bark', in: [{ id: 'goldwood_log', n: 1 }], out: { id: 'goldwood_bark', n: 2 } },
  { id: 'shimmeroak-plank', label: 'Saw into planks', in: [{ id: 'shimmeroak_log', n: 1 }], out: { id: 'shimmeroak_plank', n: 2 } },
  { id: 'shimmeroak-sap', label: 'Tap the amber', in: [{ id: 'shimmeroak_log', n: 1 }], out: { id: 'amber_sap', n: 1 } },
  { id: 'starwillow-branch', label: 'Split into branches', in: [{ id: 'starwillow_log', n: 1 }], out: { id: 'starwillow_branch', n: 2 } },
  { id: 'starwillow-sap', label: 'Tap the sap', in: [{ id: 'starwillow_log', n: 1 }], out: { id: 'starwillow_sap', n: 1 } },
  { id: 'dawnwood-plank', label: 'Saw into planks', in: [{ id: 'dawnwood_log', n: 1 }], out: { id: 'dawnwood_plank', n: 2 } },
  { id: 'dawnwood-sap', label: 'Take the old sap', in: [{ id: 'dawnwood_log', n: 1 }], out: { id: 'crystallized_sap', n: 1 } },
  { id: 'tensacia-plank', label: 'Saw into planks', in: [{ id: 'tensacia_log', n: 1 }], out: { id: 'tensacia_plank', n: 2 } },   // M135 s1
]

/** The Stonery's refining (M37 slice 4): the building parts a house plan spends. Blankstone is the plain stone prospecting
 *  leaves; a raw mana shard is the common crystal. Same shape as REFINE, so the bench lists them the same way. */
export const STONE_REFINE: readonly Job[] = [
  { id: 'stone-brick', label: 'Cut into bricks', in: [{ id: 'blankstone', n: 1 }], out: { id: 'stone_brick', n: 3 } },
  { id: 'stucco', label: 'Mix stucco', in: [{ id: 'blankstone', n: 1 }], out: { id: 'stucco', n: 3 } },
  { id: 'crystal-pane', label: 'Cut a pane', in: [{ id: 'raw_mana_shard', n: 1 }], out: { id: 'crystal_pane', n: 2 } },
]

/** BETA M169 (Alex 11-25): the building catalog's sub-categories, in his words and order. One that holds no piece yet is not shown. */
export const BUILD_SUBS = ['Floors', 'Walls', 'Doors', 'Windows', 'Openings + trim', 'Columns', 'Stairs', 'Railings + fences', 'Ramps + ladders', 'Roofs + ceilings', 'Foundations + decks', 'Chimney'] as const
export type BuildSub = typeof BUILD_SUBS[number]
/** the colour of each wood a piece is made of (workshop.tsx PieceBody draws with it; build-catalog.ts icons too) */
export const WOOD_COLOR: Readonly<Record<string, string>> = { goldwood: '#d9a957', shimmeroak: '#a77a52', starwillow: '#c8d2e8', dawnwood: '#c9774a', iron: '#4e4a47', stone: '#bdb6a6' }
/** A piece of furniture or decor: its bag row, its recipe, and how it stands on the plot. */
import type { AlcStation } from './alchemy-set'
export interface PieceDef {
  name: string
  blurb: string
  /** what the carpentry bench takes; EMPTY = not craftable (a shop piece) */
  recipe: readonly Cost[]
  /** a UNIQUE piece: bought for Marks at a Nyx-side storefront (business/doors.ts › FRONT_SHOPS id), never made */
  sold?: { at: string; price: number }
  /** footprint before turning (m): w across, d front to back; h for the walker's box */
  w: number; d: number; h: number
  /** false = you can walk through it (a stool, an arch) */
  solid: boolean
  /** the wood it is made of, for the look */
  wood: 'goldwood' | 'shimmeroak' | 'starwillow' | 'dawnwood' | 'iron' | 'stone'
  /** it gives off light (drawn lit) */
  glow?: string
  /** M48: a SHAFT piece claims its cell on every level of the house (the lift, lift.ts) */
  shaft?: boolean
  /** M57: an ALCHEMY station (alchemy-set.ts): E opens its steps instead of the plain piece card */
  alc?: AlcStation
  /** M76: a SPIRIT piece: E opens the planter (plant a Mana Seed) or the grimoire on its pedestal */
  spirit?: 'planter' | 'pedestal'
  /** BETA M98b: a free-build FLOOR SLAB (h = its thickness): walkable, set like furniture (snap / turn / anchor), and other
   *  furniture may stand ON it (rooms.ts slabLift raises it by the slab's top). Slabs never overlap each other. */
  slab?: true
  /** BETA M98b b2: a free-build WALL PANEL (w long, d = the wall's thickness, h = its height): set like furniture (snap / turn /
   *  anchor, so a run of panels lines up at any angle). Solid to the walker as a chain of small boxes when turned off the axes
   *  (rooms.ts pieceBoxes), never one fat axis box. `tint` = its colour when it is not a wood's (brick). */
  panel?: true
  tint?: string
  /** BETA M169: a BUILDING piece: its sub-category of the one building catalog (BUILD_SUBS). A piece with this is PLANNED in the
   *  garden (the plan-mode catalog, paid at Build) AND sits under Build in Creative's Place palette: one field, both places. */
  build?: BuildSub
  /** BETA M169 s2: a building piece cut as a DOOR, WINDOW or OPENING (build-catalog.ts buildBoxes draws it, buildSolids says what
   *  blocks). 'door' and 'shutters' OPEN and SHUT on E on a plot (rooms.ts toggleOpen; Piece.open). Sizes: athernyx concept-1672
   *  building + textures NOTES (Magii 246c2cc / 9c9e688): doorway 2 x 2.2 m, leaves 0.94 x 2.14, window band 1.0 to 2.2 m, round
   *  pane 0.9 m at 1.6 m, shutter leaves 0.5 x 1.2 m, half wall = the railing's 1.0 m. Each stands on the 4.8 m wall panel grid. */
  shape?: 'door' | 'window' | 'round' | 'shutters' | 'arch' | 'doorway' | 'half' | 'end' | 'corner' | 'stair' | 'railing' | 'fence' | 'gate' | 'ramp' | 'ladder'
    | 'upper' | 'ceiling' | 'beam' | 'flat' | 'gable' | 'slope' | 'gable_end' | 'chimney'
    | 'found' | 'steps' | 'deck' | 'porch' | 'balcony' | 'column'
  /** BETA M169 s4: a roof's skin, the keeper's choice (Magii 246c2cc / 9c9e688): fired clay tile or living turf */
  skin?: 'tile' | 'turf'
  /** BETA M169 s3: a stair's railings: on its left ('l'), its right ('r') or both ('lr'), as seen climbing it. Absent = none. */
  rails?: 'l' | 'r' | 'lr'
  /** M110 s1: a TRAINING piece: party spirits may play at it as they please (spirit-trot.ts PLAY), each play nudging this ONE
   *  stat toward the form cap (spirit-stats.ts). Owner + ?spirits=3d only for now: the bench hides it otherwise. */
  train?: 'pwr' | 'grd' | 'agi' | 'vig'
  /** M110 s2: HOW she plays at a training piece (spirit-trot.ts Toy kind): leap across it / shove into it / guard the gap
   *  between its posts / run laps round it. Absent = leap (the s1 hurdle). */
  play?: 'leap' | 'shove' | 'guard' | 'laps'
  /** M68 s2: GIVEN, never made or sold (the Grimoire Pedestal: Greg hands it in the tutorial, glade-greg-talk.ts) */
  gift?: true
  /** BETA M333: the SORBZ CRADLE: E sets / changes the Sorbz in it (Piece.sorbz) and the whole plot plays its album (shared/sorbz.ts) */
  cradle?: true
}
// Goldwood pieces first: goldwood is what a new keeper can prune (Forestry 1), so a first piece is never a locked door.
export const FURNITURE: Readonly<Record<string, PieceDef>> = {
  goldwood_stool: { name: 'Goldwood Stool', blurb: 'Three legs and a round seat. Sits level on any ground.', recipe: [{ id: 'goldwood_plank', n: 2 }], w: 0.5, d: 0.5, h: 0.5, solid: false, wood: 'goldwood' },
  goldwood_bench: { name: 'Goldwood Bench', blurb: 'A long seat for two, or one and a nap.', recipe: [{ id: 'goldwood_plank', n: 4 }], w: 1.6, d: 0.5, h: 0.5, solid: true, wood: 'goldwood' },
  goldwood_table: { name: 'Goldwood Table', blurb: 'Warm wood, four sturdy legs. Room for a meal and a map.', recipe: [{ id: 'goldwood_plank', n: 6 }], w: 1.4, d: 0.9, h: 0.8, solid: true, wood: 'goldwood' },
  planter_box: { name: 'Planter Box', blurb: 'Goldwood boards lined with bark. Something will want to grow in it.', recipe: [{ id: 'goldwood_plank', n: 3 }, { id: 'goldwood_bark', n: 2 }], w: 1.2, d: 0.6, h: 0.5, solid: true, wood: 'goldwood' },
  // M242 s1 (Alex 11-27): Planter Box STYLES (planter-box.ts PLANTER_STYLES), one bench job each = the style pick. Same box, same
  //    rules; materials from the garden's own woods. Names + blurbs = PLACEHOLDERS for @lark.
  planter_box_banded: { name: 'Banded Planter Box', blurb: 'Shimmeroak boards held by dark bands. Something will want to grow in it.', recipe: [{ id: 'shimmeroak_plank', n: 3 }, { id: 'goldwood_bark', n: 2 }], w: 1.2, d: 0.6, h: 0.5, solid: true, wood: 'shimmeroak' },
  planter_box_carved: { name: 'Carved Planter Box', blurb: 'Dawnwood panels between capped corner posts. Something will want to grow in it.', recipe: [{ id: 'dawnwood_plank', n: 3 }, { id: 'goldwood_bark', n: 2 }], w: 1.2, d: 0.6, h: 0.5, solid: true, wood: 'dawnwood' },
  planter_tub_round: { name: 'Round Planter Tub', blurb: 'A round tub of cut stone. Something will want to grow in it.', recipe: [{ id: 'stone_brick', n: 3 }, { id: 'goldwood_bark', n: 1 }], w: 0.9, d: 0.9, h: 0.5, solid: true, wood: 'stone' },
  shimmeroak_shelf: { name: 'Shimmeroak Shelf', blurb: 'Rippled grain that catches the light on every board.', recipe: [{ id: 'shimmeroak_plank', n: 4 }], w: 1.2, d: 0.4, h: 1.6, solid: true, wood: 'shimmeroak' },
  starwillow_arch: { name: 'Starwillow Arch', blurb: 'Bent branches, tips faintly lit. Walk under it on the way home.', recipe: [{ id: 'starwillow_branch', n: 6 }], w: 2.2, d: 0.5, h: 2.6, solid: false, wood: 'starwillow' },
  dawnwood_chair: { name: 'Dawnwood Chair', blurb: 'Ancient wood that holds warmth. Sit in it once and you will keep it.', recipe: [{ id: 'dawnwood_plank', n: 4 }], w: 0.6, d: 0.6, h: 1.0, solid: false, wood: 'dawnwood' },
  // M76 (Alex 11-22; Magii 68808f3): the SPIRIT PLANTER (Starwillow, canon Ather tree) takes one Mana Seed and the spirit that
  //    seed already is blooms in it (spirit-seeds.ts). The GRIMOIRE PEDESTAL is where Greg's tablet rests in the garden. Plain
  //    nouns. Blurbs = placeholders for @lark.
  spirit_planter: { name: 'Spirit Bed', blurb: 'Starwillow branches woven round a bed of soft soil. A Mana Seed planted here blooms into the spirit it already is.', recipe: [{ id: 'starwillow_branch', n: 4 }, { id: 'starwillow_sap', n: 1 }], w: 0.9, d: 0.9, h: 0.6, solid: true, wood: 'starwillow', glow: '#ffe7a0', spirit: 'planter' },
  grimoire_pedestal: { name: 'Grimoire Pedestal', blurb: 'A short stone stand with a slanted top. The grimoire rests here, and its pages are read here.', recipe: [], gift: true, w: 0.7, d: 0.7, h: 1.1, solid: true, wood: 'stone', glow: '#ffd27a', spirit: 'pedestal' },   // M68 s2 (hub call): GREG hands it (Spirits?.3), one per keeper; the carpentry recipe is gone
  // M110 s1 (Magii RULED 3a77c87: training furniture, Jin's pieces/recipes): the AGI piece. Non-solid (she bounds across it,
  //    so does the keeper). Plain functional name, no canon name exists; name + blurb = placeholders for Magii / @lark.
  // M110 s2: the other three, one stat each, from bag goods a keeper already makes (stone bricks from the Stonery, goldwood
  //    planks + bark from the carpentry refine). Plain functional names, no canon name exists: placeholders for Magii / @lark.
  //    PWR: a squared stone she shoves at (solid). GRD: two short posts, she holds the gap between them. VIG: a low ring of
  //    stakes she runs laps round (flat, walk-over).
  push_stone: { name: 'Push Stone', blurb: 'A squared block of cut stone, heavy enough to lean into.', recipe: [{ id: 'stone_brick', n: 4 }], w: 0.6, d: 0.6, h: 0.45, solid: true, wood: 'stone', train: 'pwr', play: 'shove' },
  guard_posts: { name: 'Guard Posts', blurb: 'Two short goldwood posts on brick feet, a gap between them to hold.', recipe: [{ id: 'goldwood_plank', n: 2 }, { id: 'stone_brick', n: 2 }], w: 1.75, d: 0.25, h: 0.55, solid: false, wood: 'goldwood', train: 'grd', play: 'guard' },   // M249 s4: w 1.4 -> 1.75, the posts' gap fits a 0.6 m body (LONG_BODY_R: the 0.81 m Vulnyx, the 1.38 m Manalotl)
  running_ring: { name: 'Running Ring', blurb: 'A wide ring of low goldwood stakes, bark-wrapped. Round and round it goes.', recipe: [{ id: 'goldwood_plank', n: 2 }, { id: 'goldwood_bark', n: 2 }], w: 2.6, d: 2.6, h: 0.14, solid: false, wood: 'goldwood', train: 'vig', play: 'laps' },
  goldwood_hurdle: { name: 'Goldwood Hurdle', blurb: 'A low goldwood rail on two posts, just high enough to jump.', recipe: [{ id: 'goldwood_plank', n: 3 }], w: 1.45, d: 0.2, h: 0.35, solid: false, wood: 'goldwood', train: 'agi' },   // M249 s4: w 1.2 -> 1.45, a 0.6 m body bounds between its posts
  // BETA M96 (Alex 11-23): the PLANNING TABLE as a bag item. Three melee hits lift it off its spot; set it anywhere like any piece.
  //    Never made or sold (recipe empty, gift): one per keeper, rooms.ts tableAt. Size = the fixture workshop.tsx draws. Blurb = @lark placeholder.
  planning_table: { name: 'Planning Table', blurb: 'Where every room on the plot is planned. Set it where you like to think.', recipe: [], gift: true, w: 2.2, d: 1.3, h: 1.05, solid: true, wood: 'goldwood' },
  // M48 (11-20): the lift. Canon RULED-AFK (athernyx 29b26fa): cord + counterweight, wood and stone, no metal, no runes. Planks and
  //    Stone Brick (no cord item exists in the bag). Blurb = placeholder for @lark.
  // M98b (Alex 11-23: "freehand place one slab and then snap on the rest to that one"): free-build floor slabs. A room
  // floor's cost (1 plank or brick per m², plot-bom.ts). Blurbs are placeholders for @lark.
  goldwood_slab: { name: 'Goldwood Floor Slab', blurb: 'A square metre of goldwood floor. Set it anywhere, at any angle.', recipe: [{ id: 'goldwood_plank', n: 1 }], w: 1, d: 1, h: 0.12, solid: true, wood: 'goldwood', slab: true, build: 'Floors' },
  goldwood_slab_wide: { name: 'Wide Goldwood Floor Slab', blurb: 'Four square metres of goldwood floor in one piece.', recipe: [{ id: 'goldwood_plank', n: 4 }], w: 2, d: 2, h: 0.12, solid: true, wood: 'goldwood', slab: true, build: 'Floors' },
  stone_slab: { name: 'Stone Floor Slab', blurb: 'A square metre of cut stone floor.', recipe: [{ id: 'stone_brick', n: 1 }], w: 1, d: 1, h: 0.12, solid: true, wood: 'stone', slab: true, build: 'Floors' },
  stone_slab_wide: { name: 'Wide Stone Floor Slab', blurb: 'Four square metres of cut stone floor in one piece.', recipe: [{ id: 'stone_brick', n: 4 }], w: 2, d: 2, h: 0.12, solid: true, wood: 'stone', slab: true, build: 'Floors' },
  // BETA M169 s4: upper floors, laid ON the 4.8 m wall tops (build-catalog.ts UP): here beside the slabs so the plan catalog keeps its order
  upper_floor: { name: 'Upper floor', blurb: 'Four square metres of goldwood floor, laid on the tops of the walls.', recipe: [{ id: 'goldwood_plank', n: 4 }], w: 2, d: 2, h: 5.0, solid: true, wood: 'goldwood', shape: 'upper', build: 'Floors' },
  upper_floor_wide: { name: 'Wide upper floor', blurb: 'Sixteen square metres of goldwood floor, laid on the tops of the walls.', recipe: [{ id: 'goldwood_plank', n: 14 }], w: 4, d: 4, h: 5.0, solid: true, wood: 'goldwood', shape: 'upper', build: 'Floors' },
  // M98b b2: free-build wall panels. Size = a drawn wall's (plot-walls WALL_T 0.3 x WALL_H 4.8; build-prefs.test asserts it, this
  // file may not import). Cost = a drawn wall's 1.5 per metre, rounded up per panel. Blurbs are placeholders for @lark.
  goldwood_panel: { name: 'Goldwood Wall Panel', blurb: 'A metre of goldwood wall that stands on its own, at any angle.', recipe: [{ id: 'goldwood_plank', n: 2 }], w: 1, d: 0.3, h: 4.8, solid: true, wood: 'goldwood', panel: true, build: 'Walls' },
  goldwood_panel_wide: { name: 'Wide Goldwood Wall Panel', blurb: 'Two metres of goldwood wall in one piece.', recipe: [{ id: 'goldwood_plank', n: 3 }], w: 2, d: 0.3, h: 4.8, solid: true, wood: 'goldwood', panel: true, build: 'Walls' },
  brick_panel: { name: 'Brick Wall Panel', blurb: 'A metre of brick wall that stands on its own, at any angle.', recipe: [{ id: 'stone_brick', n: 2 }], w: 1, d: 0.3, h: 4.8, solid: true, wood: 'stone', panel: true, tint: '#a4573f', build: 'Walls' },
  brick_panel_wide: { name: 'Wide Brick Wall Panel', blurb: 'Two metres of brick wall in one piece.', recipe: [{ id: 'stone_brick', n: 3 }], w: 2, d: 0.3, h: 4.8, solid: true, wood: 'stone', panel: true, tint: '#a4573f', build: 'Walls' },
  // BETA M169 s2 (Alex 11-25: doors, windows, openings): wall-height pieces that stand IN a run of panels (same 0.3 m thick, 4.8 m
  //    tall, 1 m or 2 m long), so a window or a door is a panel of its own with its opening cut. The door is a 2 m piece (the build's
  //    doorway is 2 m x 2.2 m) whose two leaves shut on E; only a shut leaf blocks. Costs (Jin's), on the panels' scale (2 planks a
  //    metre of wall): a cut piece costs the wall it replaces, plus 1 crystal pane a window (plot-bom), plus a plank per pair of
  //    leaves. Names = plain nouns; blurbs = placeholders for @lark.
  door: { name: 'Door', blurb: 'A goldwood doorway with two leaves that open and shut.', recipe: [{ id: 'goldwood_plank', n: 5 }], w: 2, d: 0.3, h: 4.8, solid: true, wood: 'goldwood', shape: 'door', build: 'Doors' },
  window: { name: 'Window', blurb: 'A metre of goldwood wall with a crystal pane in it.', recipe: [{ id: 'goldwood_plank', n: 2 }, { id: 'crystal_pane', n: 1 }], w: 1, d: 0.3, h: 4.8, solid: true, wood: 'goldwood', shape: 'window', build: 'Windows' },
  round_window: { name: 'Round window', blurb: 'A metre of goldwood wall with a round crystal pane in it.', recipe: [{ id: 'goldwood_plank', n: 2 }, { id: 'crystal_pane', n: 1 }], w: 1, d: 0.3, h: 4.8, solid: true, wood: 'goldwood', shape: 'round', build: 'Windows' },
  shutters: { name: 'Shutters', blurb: 'A window with a pair of goldwood shutters that open and shut.', recipe: [{ id: 'goldwood_plank', n: 3 }, { id: 'crystal_pane', n: 1 }], w: 1, d: 0.3, h: 4.8, solid: true, wood: 'goldwood', shape: 'shutters', build: 'Windows' },
  arch: { name: 'Arch', blurb: 'Two metres of brick wall with a round-topped way through.', recipe: [{ id: 'stone_brick', n: 3 }], w: 2, d: 0.3, h: 4.8, solid: false, wood: 'stone', tint: '#a4573f', shape: 'arch', build: 'Openings + trim' },
  doorway: { name: 'Doorway', blurb: 'Two metres of goldwood wall with an open way through.', recipe: [{ id: 'goldwood_plank', n: 3 }], w: 2, d: 0.3, h: 4.8, solid: false, wood: 'goldwood', shape: 'doorway', build: 'Openings + trim' },
  half_wall: { name: 'Half wall', blurb: 'A metre of goldwood wall, waist high.', recipe: [{ id: 'goldwood_plank', n: 1 }], w: 1, d: 0.3, h: 1.0, solid: true, wood: 'goldwood', shape: 'half', build: 'Openings + trim' },
  wall_end: { name: 'Wall end', blurb: 'A square goldwood post that finishes the end of a wall.', recipe: [{ id: 'goldwood_plank', n: 1 }], w: 0.4, d: 0.4, h: 4.88, solid: true, wood: 'goldwood', shape: 'end', build: 'Openings + trim' },
  wall_corner: { name: 'Wall corner', blurb: 'Two goldwood wall pieces joined at a right angle.', recipe: [{ id: 'goldwood_plank', n: 4 }], w: 1, d: 1, h: 4.8, solid: true, wood: 'goldwood', shape: 'corner', build: 'Openings + trim' },
  // BETA M169 s5: columns (plot-cols' 0.6 x 0.6 x 4.88 m: the cap 0.08 m proud of the wall top), here so the plan catalog keeps its order
  column: { name: 'Column', blurb: 'A square goldwood column, as tall as a wall, to hold up what rests on it.', recipe: [{ id: 'goldwood_plank', n: 3 }], w: 0.6, d: 0.6, h: 4.88, solid: true, wood: 'goldwood', shape: 'column', build: 'Columns' },
  stone_column: { name: 'Stone column', blurb: 'A square column of cut stone, as tall as a wall.', recipe: [{ id: 'stone_brick', n: 4 }], w: 0.6, d: 0.6, h: 4.88, solid: true, wood: 'stone', shape: 'column', build: 'Columns' },
  // BETA M169 s3 (Alex 11-25: "stairs with optional railings, fences and railings that match the stairs", ramps): a straight stair
  //    climbs the 4.8 m wall top in 12 steps of 0.4 m rise and 0.5 m tread (under the walker's 0.5 m step; NOTES: 0.5 m deep, 2 m
  //    wide, 6 m long), climbing toward its back (local -z). An upper floor (s4) laid on the wall tops is one slab's step above it.
  //    Railings are separate pieces (no saved toggle, so Creative and the plan catalog place them as they are). One rail style for
  //    the stair's sides, the railing and the fence: 0.1 m posts, a 0.1 m handrail 1.0 m up. Costs (Jin's): a tread a plank (the
  //    plot stair's rule), a side's railing 3 more; railing 1 plank a metre (a third of a wall: the half wall's); fence 2 m 2 planks;
  //    gate 2; ramp 10 (2 x 4 m, rising 1.2 m in 12 strips of 0.1 m). Names = plain nouns; blurbs = placeholders for @lark.
  stair: { name: 'Stair', blurb: 'Twelve goldwood steps up to the top of a wall.', recipe: [{ id: 'goldwood_plank', n: 12 }], w: 2, d: 6, h: 4.8, solid: true, wood: 'goldwood', shape: 'stair', build: 'Stairs' },
  stair_rail_left: { name: 'Stair, railing left', blurb: 'Twelve goldwood steps with a railing up the left side.', recipe: [{ id: 'goldwood_plank', n: 15 }], w: 2, d: 6, h: 4.8, solid: true, wood: 'goldwood', shape: 'stair', rails: 'l', build: 'Stairs' },
  stair_rail_right: { name: 'Stair, railing right', blurb: 'Twelve goldwood steps with a railing up the right side.', recipe: [{ id: 'goldwood_plank', n: 15 }], w: 2, d: 6, h: 4.8, solid: true, wood: 'goldwood', shape: 'stair', rails: 'r', build: 'Stairs' },
  stair_railed: { name: 'Stair, railings', blurb: 'Twelve goldwood steps with a railing up both sides.', recipe: [{ id: 'goldwood_plank', n: 18 }], w: 2, d: 6, h: 4.8, solid: true, wood: 'goldwood', shape: 'stair', rails: 'lr', build: 'Stairs' },
  railing: { name: 'Railing', blurb: 'A metre of goldwood railing for the edge of a deck or a landing.', recipe: [{ id: 'goldwood_plank', n: 1 }], w: 1, d: 0.12, h: 1.04, solid: true, wood: 'goldwood', shape: 'railing', build: 'Railings + fences' },
  railing_wide: { name: 'Wide railing', blurb: 'Two metres of goldwood railing.', recipe: [{ id: 'goldwood_plank', n: 2 }], w: 2, d: 0.12, h: 1.04, solid: true, wood: 'goldwood', shape: 'railing', build: 'Railings + fences' },
  fence: { name: 'Fence', blurb: 'Two metres of goldwood fence, posts and rails.', recipe: [{ id: 'goldwood_plank', n: 2 }], w: 2, d: 0.12, h: 1.04, solid: true, wood: 'goldwood', shape: 'fence', build: 'Railings + fences' },
  fence_gate: { name: 'Fence gate', blurb: 'A goldwood gate between two fence posts. It opens and shuts.', recipe: [{ id: 'goldwood_plank', n: 2 }], w: 1, d: 0.12, h: 1.04, solid: true, wood: 'goldwood', shape: 'gate', build: 'Railings + fences' },
  ramp: { name: 'Ramp', blurb: 'A goldwood slope, two metres wide, up to a deck or a doorstep.', recipe: [{ id: 'goldwood_plank', n: 10 }], w: 2, d: 4, h: 1.2, solid: true, wood: 'goldwood', shape: 'ramp', build: 'Ramps + ladders' },
  // BETA M169 s3b (Alex 11-25 'yes'): a ladder up to the 4.8 m wall top; walk into it and you climb it (shared/locomotion.ts ladder
  //    rule), on and off at the top and the bottom. Cost (Jin's): 4 planks (two stiles, sixteen rungs; a stair's 12 is a staircase).
  ladder: { name: 'Ladder', blurb: 'A goldwood ladder up to the top of a wall.', recipe: [{ id: 'goldwood_plank', n: 4 }], w: 0.6, d: 0.1, h: 4.8, solid: true, wood: 'goldwood', shape: 'ladder', build: 'Ramps + ladders' },
  // BETA M169 s4 (Alex 11-25: roofs + ceilings, upper floors, chimney; sizes Magii 246c2cc, skins 9c9e688: clay tile OR living turf,
  //    the keeper chooses): everything but the chimney stands ON the 4.8 m wall tops (build-catalog.ts UP / RAISED): an upper floor
  //    is laid on them (top 5.0 m, an easy step off a stair's or a ladder's top), a ceiling hangs flush between them, a beam under
  //    them, a roof rests on them. Roofs come in 2 m sections across a 4.6 m span (a 4 m room and its 0.3 m eaves), chained end to
  //    end; a gable end closes the triangle. Costs (Jin's, placeholders until s6's kiln and clay tiles): tile = Stone Brick (what the
  //    plot's roofs bill today, plot-bom.ts), turf = goldwood bark, both on goldwood plank battens. Names = plain nouns; blurbs = @lark.
  ceiling: { name: 'Ceiling', blurb: 'Goldwood boards on two joists, level with the tops of the walls.', recipe: [{ id: 'goldwood_plank', n: 3 }], w: 2, d: 2, h: 4.8, solid: true, wood: 'goldwood', shape: 'ceiling', build: 'Roofs + ceilings' },
  beam: { name: 'Beam', blurb: 'A four metre goldwood beam to span the tops of two walls.', recipe: [{ id: 'goldwood_plank', n: 2 }], w: 4, d: 0.3, h: 4.8, solid: true, wood: 'goldwood', shape: 'beam', build: 'Roofs + ceilings' },
  roof_gable_tile: { name: 'Gable roof, clay tile', blurb: 'Two metres of pitched roof in fired clay tiles.', recipe: [{ id: 'goldwood_plank', n: 2 }, { id: 'stone_brick', n: 6 }], w: 2, d: 4.6, h: 6.38, solid: true, wood: 'goldwood', shape: 'gable', skin: 'tile', build: 'Roofs + ceilings' },
  roof_gable_turf: { name: 'Gable roof, turf', blurb: 'Two metres of pitched roof under living turf.', recipe: [{ id: 'goldwood_plank', n: 2 }, { id: 'goldwood_bark', n: 6 }], w: 2, d: 4.6, h: 6.38, solid: true, wood: 'goldwood', shape: 'gable', skin: 'turf', build: 'Roofs + ceilings' },
  roof_slope_tile: { name: 'Sloped roof, clay tile', blurb: 'Two metres of roof sloping one way, in fired clay tiles.', recipe: [{ id: 'goldwood_plank', n: 2 }, { id: 'stone_brick', n: 6 }], w: 2, d: 4.6, h: 6.44, solid: true, wood: 'goldwood', shape: 'slope', skin: 'tile', build: 'Roofs + ceilings' },
  roof_slope_turf: { name: 'Sloped roof, turf', blurb: 'Two metres of roof sloping one way, under living turf.', recipe: [{ id: 'goldwood_plank', n: 2 }, { id: 'goldwood_bark', n: 6 }], w: 2, d: 4.6, h: 6.44, solid: true, wood: 'goldwood', shape: 'slope', skin: 'turf', build: 'Roofs + ceilings' },
  roof_flat_tile: { name: 'Flat roof, clay tile', blurb: 'Four square metres of flat roof in fired clay tiles.', recipe: [{ id: 'goldwood_plank', n: 1 }, { id: 'stone_brick', n: 3 }], w: 2, d: 2, h: 5.02, solid: true, wood: 'goldwood', shape: 'flat', skin: 'tile', build: 'Roofs + ceilings' },
  roof_flat_turf: { name: 'Flat roof, turf', blurb: 'Four square metres of flat roof under living turf.', recipe: [{ id: 'goldwood_plank', n: 1 }, { id: 'goldwood_bark', n: 3 }], w: 2, d: 2, h: 5.02, solid: true, wood: 'goldwood', shape: 'flat', skin: 'turf', build: 'Roofs + ceilings' },
  gable_end: { name: 'Gable end', blurb: 'The goldwood triangle that closes the end of a pitched roof.', recipe: [{ id: 'goldwood_plank', n: 3 }], w: 4, d: 0.3, h: 6.24, solid: true, wood: 'goldwood', shape: 'gable_end', build: 'Roofs + ceilings' },
  // BETA M169 s5 (Alex 11-25: foundations, decks, porch, balcony, columns; sizes = Magii 246c2cc's sheets, the build's plot-found /
  //    plot-decks / plot-cols): a foundation is the build's stone plinth as a 2 x 2 m piece (Low 0.6 m, High 1.2 m) and its door
  //    steps (each under the walker's 0.5 m step, 0.45 m deep: plot-found doorSteps); a deck = the build's patio (0.12 m, goldwood
  //    boards); a porch = a patio riding a Low foundation (sheet-house: flush with its floor, 0.6 m); a balcony = an upper floor's
  //    slab reaching 1 m out, railed on three sides, on the wall tops (UP / RAISED); a column 0.6 x 0.6 x 4.88 m (plot-cols). The
  //    floor-like ones are SLABS: walls, doors and furniture set on them ride up (rooms.ts slabLift). Costs + colours = Jin's
  //    placeholders until s6's finishes. 'Trim' is not on Magii's sheets: CANON_GAPS, not built. Names = plain nouns; blurbs = @lark.
  foundation_low: { name: 'Low foundation', blurb: 'Four square metres of stone plinth, knee high, to lift a floor off the ground.', recipe: [{ id: 'stone_brick', n: 4 }], w: 2, d: 2, h: 0.6, solid: true, wood: 'stone', slab: true, shape: 'found', build: 'Foundations + decks' },
  foundation_high: { name: 'High foundation', blurb: 'Four square metres of stone plinth, twice as high as a low one.', recipe: [{ id: 'stone_brick', n: 8 }], w: 2, d: 2, h: 1.2, solid: true, wood: 'stone', slab: true, shape: 'found', build: 'Foundations + decks' },
  found_step: { name: 'Stone step', blurb: 'One stone step, two metres wide, up onto a low foundation.', recipe: [{ id: 'stone_brick', n: 1 }], w: 2, d: 0.45, h: 0.3, solid: true, wood: 'stone', shape: 'steps', build: 'Foundations + decks' },
  found_steps: { name: 'Stone steps', blurb: 'Two stone steps, two metres wide, up onto a high foundation.', recipe: [{ id: 'stone_brick', n: 2 }], w: 2, d: 0.9, h: 0.8, solid: true, wood: 'stone', shape: 'steps', build: 'Foundations + decks' },
  deck: { name: 'Deck', blurb: 'Eight square metres of goldwood boards, a step up off the ground.', recipe: [{ id: 'goldwood_plank', n: 6 }], w: 4, d: 2, h: 0.12, solid: true, wood: 'goldwood', slab: true, shape: 'deck', build: 'Foundations + decks' },
  porch: { name: 'Porch', blurb: 'Goldwood boards on a low stone foundation, level with a raised floor.', recipe: [{ id: 'goldwood_plank', n: 6 }, { id: 'stone_brick', n: 8 }], w: 4, d: 2, h: 0.6, solid: true, wood: 'goldwood', slab: true, shape: 'porch', build: 'Foundations + decks' },
  balcony: { name: 'Balcony', blurb: 'Two metres of goldwood floor reaching out from the top of a wall, railed round.', recipe: [{ id: 'goldwood_plank', n: 5 }], w: 2, d: 1, h: 6.0, solid: true, wood: 'goldwood', shape: 'balcony', build: 'Foundations + decks' },
  chimney: { name: 'Chimney', blurb: 'A brick stack from the ground up past the roof.', recipe: [{ id: 'stone_brick', n: 8 }], w: 0.9, d: 0.9, h: 7.2, solid: true, wood: 'stone', tint: '#a4573f', shape: 'chimney', build: 'Chimney' },
  lift: { name: 'Lift', blurb: 'A goldwood car on cords, a stone weight hung beside it. Pull the cord for a floor and up or down you go.', recipe: [{ id: 'goldwood_plank', n: 8 }, { id: 'stone_brick', n: 4 }], w: 1.0, d: 1.0, h: 2.0, solid: false, wood: 'goldwood', shaft: true },
  // ── UNIQUE pieces, Nyx-side (Alex 11-17: "unique pieces are SOLD FOR MARKS by the carpenter + other Nyx-side shops";
  //    Magii c52ba1c: which shops stock decor is ours, no new names). Made of the continent's canon goods (game/economy.md:
  //    Spine ore + stone, ruin salvage, station mana cells), so each says where it came from. Rune Hold's Smithy is the
  //    first shop a keeper reaches; the Co.'s stock at the Grand Exchange in Lingston (moved from the Citadel, M228) is the dearer stock. Prices on the ladder's
  //    scale (economy/prices.ts: a contract run pays ~2-8k): a lantern is a run, a mana-cell lamp is a week.
  iron_lantern: { name: 'Iron Lantern', blurb: 'Smith-wrought iron on its own post. It throws a warm light across the plot.', recipe: [], sold: { at: 'smithy', price: 1_200 }, w: 0.4, d: 0.4, h: 1.9, solid: false, wood: 'iron', glow: '#ffcf7a' },
  iron_brazier: { name: 'Brazier', blurb: 'A bowl of hammered iron on three legs, warm to stand by.', recipe: [], sold: { at: 'smithy', price: 2_500 }, w: 0.8, d: 0.8, h: 1.0, solid: true, wood: 'iron', glow: '#ff9a4a' },
  weathervane: { name: 'Weathervane', blurb: 'An iron arrow on a tall pole. It points at the wind, wherever that is.', recipe: [], sold: { at: 'smithy', price: 4_000 }, w: 0.4, d: 0.4, h: 3.2, solid: false, wood: 'iron' },
  spinestone_birdbath: { name: 'Spinestone Bowl', blurb: 'Pale Spine stone, cut into a shallow bowl and set on a short pillar.', recipe: [], sold: { at: 'lingston', price: 6_000 }, w: 0.8, d: 0.8, h: 0.9, solid: true, wood: 'stone' },
  ruin_column: { name: 'Salvaged Column', blurb: 'A carved column out of an old ruin. Nobody remembers what it held up.', recipe: [], sold: { at: 'lingston', price: 9_000 }, w: 0.7, d: 0.7, h: 2.6, solid: true, wood: 'stone' },
  mana_cell_lamp: { name: 'Mana-cell Lamp', blurb: 'A charged mana cell in a brass cage. It hums, very quietly.', recipe: [], sold: { at: 'lingston', price: 15_000 }, w: 0.5, d: 0.5, h: 1.6, solid: false, wood: 'iron', glow: '#8fe3ff' },
  // ── THE WATER TAP + its tanks (canon RULED 11-15, world/mana-tech.md › The water tap; ather/water.ts holds the rules).
  //    Mortal mana-tech bought Nyx-side, set in the fold: the only water a garden has. Plain nouns (Magii 11-18, athernyx
  //    2bfa6b2). Sold at Rune Hold's Smithy, the first shop a keeper reaches. Blurbs = @lark's 11-18 drafts, awaiting Alex sign-off.
  water_tap: { name: 'Water Tap', blurb: 'Sigils in an iron housing. It sips a little of the garden\'s mana and turns it into water. Holds one tank\'s worth.', recipe: [], sold: { at: 'smithy', price: 3_000 }, w: 0.7, d: 0.7, h: 1.5, solid: true, wood: 'iron', glow: '#8fe3ff' },
  water_tank: { name: 'Water Tank', blurb: 'A riveted iron tank. With a water tap on your plot, it holds six more water.', recipe: [], sold: { at: 'smithy', price: 1_200 }, w: 1.0, d: 1.0, h: 1.4, solid: true, wood: 'iron' },
  // BETA M333 (Magii 3b012cd + 105786e; lark 11-30d SIGNED: name B1, blurb B2): the SORBZ CRADLE, plot furniture sold beside the Sorbz at the
  //    Nyx concert venue's stall (shared/sorbz.ts SORBZ_STALL; price CRADLE_PRICE, Jin's). sorbz.test.ts pins name + blurb + price.
  sorbz_cradle: { name: 'Sorbz Cradle', blurb: 'Holds one Sorbz. Set an album in it and the whole plot can hear it.', recipe: [], sold: { at: 'sorbz', price: 1_500 }, w: 0.7, d: 0.7, h: 1.0, solid: true, wood: 'dawnwood', cradle: true },
  // ── M57 THE ALCHEMY SET (Alex 11-20: "the alchemy room was a mistake ... the only skill that is a furniture set"; "more
  //    advanced manatech"). Four pieces made at the carpentry bench (planks for the frame, mana shards/cores for the manatech),
  //    so a keeper alone can set up a lab without the continent. Station names RULED 11-21 (athernyx 2cbbaca; the Crusher Table
  //    is a WORKING name). The item ids alc_mortar / alc_mixer are the pre-ruling ids, kept on purpose: ids are never shown,
  //    and no save holds them yet. Blurbs = placeholders for @lark. alchemy-set.ts owns the steps.
  alc_mortar: { name: 'Crusher Table', blurb: 'A stone bowl on a goldwood table, a mana-driven crusher over it. Things go in whole and come out as powder or gel.', recipe: [{ id: 'goldwood_plank', n: 4 }, { id: 'stone_brick', n: 2 }, { id: 'raw_mana_shard', n: 3 }], w: 1.0, d: 0.7, h: 0.9, solid: true, wood: 'goldwood', alc: 'crusher', glow: '#8fe3ff' },
  alc_still: { name: 'Still', blurb: 'Glass coils over a mana-cell burner. A mixture goes in, a clear extract drips out.', recipe: [{ id: 'goldwood_plank', n: 3 }, { id: 'raw_mana_shard', n: 4 }, { id: 'pure_mana_core', n: 1 }], w: 0.9, d: 0.7, h: 1.6, solid: true, wood: 'iron', alc: 'still', glow: '#8fe3ff' },
  alc_mixer: { name: 'Cauldron Nook', blurb: 'A cauldron set into a long table. Herbs and powders fold together over the heat into a mixture.', recipe: [{ id: 'goldwood_plank', n: 6 }, { id: 'stone_brick', n: 2 }, { id: 'raw_mana_shard', n: 2 }], w: 1.6, d: 0.8, h: 0.9, solid: true, wood: 'goldwood', alc: 'nook', glow: '#ff9a4a' },
  alc_desk: { name: 'Alchemy Desk', blurb: 'Racks of vials and a reading lens. Every recipe starts here, and the prepared parts come back here to be combined.', recipe: [{ id: 'shimmeroak_plank', n: 4 }, { id: 'goldwood_plank', n: 2 }, { id: 'pure_mana_core', n: 1 }], w: 1.4, d: 0.7, h: 1.2, solid: true, wood: 'shimmeroak', alc: 'desk', glow: '#c9a8ff' },
}
export const FURNITURE_ORDER = Object.keys(FURNITURE)
export const isPiece = (id: string) => id in FURNITURE
/** What a storefront stocks (its FRONT_SHOPS id). */
export const stockOf = (front: string) => FURNITURE_ORDER.filter(id => FURNITURE[id].sold?.at === front)
/** Each piece as a carpentry job: its recipe in, one piece out. */
/** M57: the alchemy set stays off the carpentry bench until E at a piece opens its station (workshop.tsx); flip when wired. */
export const ALC_LIVE = true   // FLIPPED 2026-11-21 (Alex via Magii: "turn alchemy on"; hub call). One-line revert.
export const PIECE_JOBS: readonly Job[] = FURNITURE_ORDER.filter(id => FURNITURE[id].recipe.length > 0 && (ALC_LIVE || !FURNITURE[id].alc)).map(id => ({ id, label: FURNITURE[id].name, in: FURNITURE[id].recipe, out: { id, n: 1 } }))
/** BETA M143 (Alex 11-24): the free-build slabs and wall panels (M169: every `build` piece) are PLANNED (the plan-mode catalog, paid at Build), not crafted. Their
 *  jobs stay known (PIECE_JOBS) so one already running at a bench finishes; the bench just no longer offers them. */
export const isPlanned = (id: string) => !!FURNITURE[id]?.build   // M169: every building piece (slabs + panels today)
// BETA M460: the two building KINDS loose placement reads (plan-loose.ts). A FLOOR = anything laid flat to stand on (every slab);
// a WALL = a building piece that stands up like a wall (never a slab). Kept here so rooms.ts can ask without an import cycle.
const WALL_SUBS: ReadonlySet<string> = new Set(['Walls', 'Doors', 'Windows', 'Openings + trim', 'Columns', 'Railings + fences'])
export const isFloorPiece = (f: PieceDef | undefined): boolean => !!f?.slab
export const isWallPiece = (f: PieceDef | undefined): boolean => !!f && !f.slab && !!f.build && WALL_SUBS.has(f.build)
/** M460 s2: two pieces of the same building kind (floor + floor, wall + wall) may share up to 40% of the ground */
export const sameBuildKind = (a: PieceDef | undefined, b: PieceDef | undefined): boolean => (isFloorPiece(a) && isFloorPiece(b)) || (isWallPiece(a) && isWallPiece(b))
export const PLAN_PIECES = FURNITURE_ORDER.filter(isPlanned)
export const BENCH_JOBS: readonly Job[] = PIECE_JOBS.filter(j => !isPlanned(j.id))
/** How many pieces a plot holds (a keeper furnishes, not fills). */
export const MAX_PIECES = 60
/** M124: at most this many spirit beds (the spirit_planter item) stand in one garden. ★ CANON, NOT A DIAL (Alex 11-24,
 *  CANON_GAPS 'Spirit beds' point 5): 8 beds x 28 blooms = room for one of every form. Changing it needs Alex. */
export const BEDS_MAX = 8

// ── THE KEEPSTONE FAMILY (canon 5a20b8f, ather-rework WORKSHOP ROOMS (6)): the basic one sets a raw mana shard and comes with
//    the plot (★ M547, Alex 12-11: a Keepstone is a TROPHY, never crafted; CANON_GAPS › M547); UNIQUE Keepstones are FOUND in the world with a higher crystal set in them: LOOK ONLY, never
//    more space (grade is worth and look, never power). Where they are found is Jin's: dug out of a crystal node while
//    prospecting (ather/prospecting.ts › mine), the rarer the crystal the rarer the find. Blurbs await @lark.
export interface KeepstoneDef { name: string; blurb: string; crystal: string }
const found = (crystal: string, name: string, what: string): KeepstoneDef => ({ name, crystal, blurb: `Dug out of the rock with ${what} still set inside. Its light is its own. The bank is the same.` })
export const KEEPSTONES: Readonly<Record<string, KeepstoneDef>> = {
  keepstone: { name: 'Keepstone', crystal: 'raw_mana_shard', blurb: 'A Blankstone pedestal with a mana shard inside. Lift the top and the garden bank is there.' },
  keepstone_violet: found('violet_crystal', 'Fuli Keepstone', 'a Fuli'),
  keepstone_storm: found('storm_crystal', 'Rhyloid Keepstone', 'a Rhyloid'),
  keepstone_earth: found('earth_crystal', 'Dinloid Keepstone', 'a Dinloid'),
  keepstone_water: found('water_crystal', 'Aqual Keepstone', 'an Aqual'),
  keepstone_pure: found('pure_mana_core', 'Pure Keepstone', 'a pure mana core'),
  keepstone_ather: found('ather_crystal', 'Ather Keepstone', 'an Ather crystal'),
}
export const isKeepstone = (id: string) => id in KEEPSTONES
/** The Keepstone item that carries this crystal (a placed one picked up comes back as itself). */
export const keepstoneFor = (crystal: string | undefined) => Object.keys(KEEPSTONES).find(k => KEEPSTONES[k].crystal === crystal) ?? 'keepstone'
/** The chance a broken node gives up the Keepstone of its crystal: a find, not a farm. ★ M547 (12-11): a mana seep (raw shard) now
 *  finds a basic one (with crafting gone it is the only way to a second); a large seep's rare Pure Mana Core / Ather Crystal rolls
 *  its own Keepstone on top (prospecting.ts › minePlan), the only road to those two since their nodes left the Wilds (M281). */
export const KEEPSTONE_FIND: Readonly<Record<string, number>> = {
  raw_mana_shard: 0.01,
  violet_crystal: 0.02, storm_crystal: 0.02, earth_crystal: 0.02, water_crystal: 0.02, pure_mana_core: 0.04, ather_crystal: 0.08,
}
