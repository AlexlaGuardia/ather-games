// ── THE CLOSED GLADE: the tutorial cluster (BETA M67 s1a; plan docs/tutorial-cluster.md; Magii 43fef80 #1/#4) ──────────────
// A NEWBORN keeper opens their eyes in a CLOSED cluster of four gardens, not in the open Wilds: Greg's (the spawn), Otto's,
// Tess's and Bonn's. It is the existing cluster shape (cluster.ts: four islands round the Green, paths meeting at its centre)
// with nobody's own plot in it: Greg's garden stands where "mine" stands in every frame (ne, at the origin) and the three
// friends' gardens are read-only islands turned to face the Green. The one way out is the main gate at the Green's centre
// (plot.ts GATE), open from the start (the skip path, M72), and it leads to the Wilds. Off the edge = the fall, which sets
// you back down at the spawn.
//   · the Moglins (canon moonwell-folk, placement ours): Fennel on Greg's plot, Sax at Otto's, Yarrow + Mallow at Tess's,
//     Hazel at Bonn's. NOT invitable (they belong to the Glade).
//   · Otto, Tess, Bonn stand in their locked looks (M154, shared/friend-figure.ts). Greg has his locked look.
//   · s1b-2 (hub 11-22): Greg's garden carries the Glade backdrop: the Moonwell layout (pond, green, the five's lots, his home
//     + jetty; moonwell.ts GLADE_ANCHOR) stands in a 6 x 4 block of his ground, and the Glade is gone from the Wilds. Greg
//     is the real one on his bench (moonwell-glade gregSpot, glade-greg.tsx), Fennel stands at her lot (gladeSpots); the
//     other four Moglins keep their friends' gardens (hub 11-22 'A': their lots are Greg's backdrop, they live next door).
//   · talk: the five and Greg talk here exactly as they did in the Wilds (page.tsx picks them in the glade zone).
// Pure; glade-cluster.test.ts.
import { clusterFrame, clusterGround, mateAt, inMiddle, onPath, onMeadow, type Frame, type Quarter } from './cluster'
import { gladeGround, pondDepthIn, GLADE as POND } from './relief'
import { STARTING_SQUARES, GATE, plotHeightAt, sqId, PLOT_CELL, GRID, ringOf } from './plot'
import { onTriangles } from '../../world/glade-builder'
import { toWorld } from './meadow'
import { GLADE_ID, GLADE_LAYOUT, gladeAt, gladeSpots, gregSpot, newbornSpot } from './moonwell-glade'
import { gladePerson } from './glade-people'   // M153 s1c-1: the published spot, else the code's
import { whoId, WHO, type Who } from '../../world/builder-props'

/** The spot-save's tile name for "standing in the closed Glade" (location.ts spots carry a tile; this one is no Wilds tile). */
export const GLADE_TILE = 'glade'
export const GLADE_ZONE_NAME = 'Moonwell Glade'

export interface GladeGarden { id: 'greg' | 'otto' | 'tess' | 'bonn'; keeper: string; quarter: Quarter; folk: readonly string[] }
/** Greg's is the spawn and stands where "mine" stands (ne); the friends take the other three quarters. */
export const GLADE_GARDENS: readonly GladeGarden[] = [
  { id: 'greg', keeper: 'Gregory', quarter: 'ne', folk: ['fennel'] },
  { id: 'otto', keeper: 'Otto', quarter: 'nw', folk: ['sax'] },
  { id: 'tess', keeper: 'Tess', quarter: 'sw', folk: ['yarrow', 'mallow'] },
  { id: 'bonn', keeper: 'Bonn', quarter: 'se', folk: ['hazel'] },
]
/** Greg's ground in the Glade: the start corner plus the block the Moonwell layout stands on (squares i 0..5, j 11..14 =
 *  x -150..-30, z 70..150; the layout spans x -146..-47, z 80..140 with its fade). The friends' gardens hold the corner only. */
export const GLADE_GREG_BLOCK = { i0: 0, i1: 5, j0: 11, j1: 14 }
/** ★ M282 s1 (Alex 11-29 playtest; Magii b5e6ad4 RULED, the sizes ours): the four gardens show a garden's GROWTH, in the
 *  grid's own rings (plot.ts ringOf: 0 = the start 3x3, 1 = 7x7, 2 = 11x11, 3 = the whole 15x15). Bonn = the starter (what a
 *  keeper's fold opens), Tess = the next stage, Otto = the third, Greg = fully open. 9 < 49 < 121 < 225 squares. */
export const GLADE_GROWTH: Readonly<Record<GladeGarden['id'], 0 | 1 | 2 | 3>> = { greg: 3, otto: 2, tess: 1, bonn: 0 }
/** every square out to ring `r` (r 0 = STARTING_SQUARES) */
export function ringSquares(r: number): string[] {
  const out: string[] = []
  for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) if (ringOf(i, j) <= r) out.push(sqId(i, j))
  return out
}
export const GLADE_OWNED: ReadonlySet<string> = new Set([...ringSquares(GLADE_GROWTH.greg), ...STARTING_SQUARES, ...(() => {
  const out: string[] = []; const b = GLADE_GREG_BLOCK
  for (let j = b.j0; j <= b.j1; j++) for (let i = b.i0; i <= b.i1; i++) out.push(sqId(i, j))
  return out
})()])
/** M198 (Alex 11-26 'open those squares'): ground a friend holds from the start beyond the corner, in their garden's OWN
 *  (unturned) square ids. Otto's 1,11 holds the Stonery pad (world ~-346,125.5; its edge was the wall at x -334) and 0,11
 *  the pad's far corner + Sax's house, which straddle world z 130. Tess's 2,11 holds Yarrow's house + door (world ~-318,345;
 *  the wall at z 334) and 1,11 the house's east posts past world x -314. Each touches the corner ground, so the mist moves
 *  out with it (mateWalls reads `owned`). The least that covers every solid of Alex's placements, whole squares. */
export const GLADE_FRIEND_GROUND: Readonly<Record<'otto' | 'tess' | 'bonn', readonly string[]>> = { otto: ['0,11', '1,11'], tess: ['1,11', '2,11'], bonn: [] }
/** The Glade as a cluster frame: Greg's island at the origin, the three friends' islands round the Green. */
export const GLADE_FRAME: Frame = clusterFrame('ne', GLADE_GARDENS.filter(g => g.id !== 'greg').map(g => ({ quarter: g.quarter, name: g.keeper, owned: [...new Set([...ringSquares(GLADE_GROWTH[g.id]), ...GLADE_FRIEND_GROUND[g.id as 'otto' | 'tess' | 'bonn']])] })))

/** M282 s1: each garden's open square count, as drawn (Greg = GLADE_OWNED, a friend = their mate's owned): the growth readout */
export function gladeOpenSquares(): Record<GladeGarden['id'], number> {
  const of = (id: GladeGarden['id']) => GLADE_FRAME.mates.find(m => m.quarter === GLADE_GARDENS.find(g => g.id === id)!.quarter)!.owned.length
  return { greg: GLADE_OWNED.size, otto: of('otto'), tess: of('tess'), bonn: of('bonn') }
}
/** a garden's island in world coords (centre + rotation.y); Greg's is the origin, unturned */
export function gardenAt(id: GladeGarden['id']): { x: number; z: number; rot: number } {
  if (id === 'greg') return { x: 0, z: 0, rot: 0 }
  const g = GLADE_GARDENS.find(q => q.id === id)!, m = GLADE_FRAME.mates.find(q => q.quarter === g.quarter)!
  return { x: m.x, z: m.z, rot: m.rot }
}

// Where things stand in a garden's OWN frame (the unturned island: start corner south-west, the path leaving that corner).
// The keeper stands in the start ground, turned to face the corner (where the path to the Green leaves); the garden's
// Moglins stand either side of them, a step back.
const KEEPER_LOCAL = { x: -112, z: 108 }
const CORNER = { x: -150, z: 150 }
const KEEPER_YAW_LOCAL = Math.atan2(CORNER.x - KEEPER_LOCAL.x, CORNER.z - KEEPER_LOCAL.z)   // figure yaw (model faces +z)
const FOLK_SIDE = 2.6, FOLK_BACK = 1.2

export interface Placed { id: string; name: string; x: number; z: number; yaw: number }
const place = (garden: GladeGarden['id'], lx: number, lz: number, yawLocal: number) => {
  const g = gardenAt(garden), p = toWorld(g.x, g.z, g.rot, lx, lz)
  return { x: p.x, z: p.z, yaw: yawLocal + g.rot }
}
/** M153 s1c-1: who was moved in Place mode stands there instead */
const moved = <T extends Placed>(p: T): T => { const w = gladePerson(p.id); return w ? { ...p, x: w.x, z: w.z, yaw: w.yaw } : p }
/** a point `ahead` m in front of a garden's keeper (toward the corner) and `side` m to their right, in that garden's frame */
function keeperRel(ahead: number, side: number) {
  const fx = Math.sin(KEEPER_YAW_LOCAL), fz = Math.cos(KEEPER_YAW_LOCAL)   // forward (figure convention)
  return { x: KEEPER_LOCAL.x + fx * ahead - fz * side, z: KEEPER_LOCAL.z + fz * ahead + fx * side }
}

/** The three friends (Otto, Tess, Bonn), each in their own start ground facing their corner. Greg is drawn by glade-greg.tsx
 *  on his bench (s1b-2), so he is not in this list. */
export function gladeKeepers(): Placed[] {
  return GLADE_GARDENS.filter(g => g.id !== 'greg').map(g => moved({ id: g.id, name: g.keeper, ...place(g.id, KEEPER_LOCAL.x, KEEPER_LOCAL.z, KEEPER_YAW_LOCAL) }))
}
/** The Moglins who live in the FRIENDS' gardens, by their settlement ids (`moonwell:<name>`, so fur and names match the Glade's
 *  own folk). Fennel (Greg's) stands at her lot in his garden instead (folk-spots.ts asks gladeSpots for her). */
export function gladeClusterFolk(): Placed[] {
  return GLADE_GARDENS.filter(g => g.id !== 'greg').flatMap(g => g.folk.map((f, k) => {
    const side = g.folk.length === 1 ? FOLK_SIDE : (k === 0 ? FOLK_SIDE : -FOLK_SIDE)
    const p = keeperRel(-FOLK_BACK, side)
    return moved({ id: `${GLADE_ID}:${f}`, name: f[0].toUpperCase() + f.slice(1), ...place(g.id, p.x, p.z, KEEPER_YAW_LOCAL) })
  }))
}
/** a Glade Moglin's spot when they live in a friend's garden, or null (Fennel: her lot, gladeSpots) */
export function gladeClusterSpot(id: string): Placed | null { return gladeClusterFolk().find(f => f.id === id) ?? null }
/** Greg, the real one on his bench in his garden (s1b-2; was the s1a stand-in in the start ground) */
export const gregInGlade = (): Placed => ({ id: 'greg', name: 'Gregory', ...gregSpot() })

/** How far in front of Greg a newborn opens their eyes (moonwell-glade NEWBORN_GAP's value). */
export const GLADE_NEWBORN_GAP = 5
/** BETA M551 (walk 6 N1): how far E reaches Greg (his capsule's near side from the keeper, aim-pick `reach`). The newborn spot and the
 *  gate-hop landing both stand GLADE_NEWBORN_GAP m off him, past the 3 m PICK_REACH, so after a goodbye ('Talk to Greg. · here') a
 *  keeper standing where his talk ended, aimed at him, pressed E and nothing answered. Reach covers the landing with a metre spare. */
export const GREG_E_REACH = GLADE_NEWBORN_GAP + 1
/** Where a newborn opens their eyes: in Greg's garden, GLADE_NEWBORN_GAP m in front of his bench (green side), turned to FACE
 *  him (moonwell-glade newbornSpot, now in the Glade's coords). yaw is the WALKER's: forward = (-sin yaw, -cos yaw). */
export const gladeNewbornSpot = (): { x: number; z: number; yaw: number } => newbornSpot()

/** Everyone Place mode can move, where they stand now (yaw = a figure's; the newborn spot's = the way the keeper looks). */
export function gladePeople(): { who: Who; id: string; name: string; x: number; z: number; yaw: number; moved: boolean }[] {
  const named = [...gladeKeepers(), gregInGlade(), ...gladeClusterFolk(), ...gladeSpots([`${GLADE_ID}:fennel`]).map(s => ({ ...s, name: 'Fennel' }))]
  return WHO.map(w => {
    const nb = w === 'newborn' ? gladeNewbornSpot() : null
    const p = nb ? { name: 'Newborn spot', ...nb, yaw: nb.yaw + Math.PI } : named.find(n => (n.id.split(':').pop()) === w)!
    return { who: w, id: whoId(w), name: p.name, x: p.x, z: p.z, yaw: p.yaw, moved: !!gladePerson(w) }
  })
}
/** The Glade's ground: Greg's island (plot.ts) or what the cluster adds (the friends' islands, the meadow, the Green). */
export const gladeGarden = (x: number, z: number): GladeGarden | null => {
  if (Number.isFinite(plotHeightAt(x, z))) return GLADE_GARDENS[0]
  const m = mateAt(GLADE_FRAME, x, z)
  return m ? GLADE_GARDENS.find(g => g.quarter === m.quarter) ?? null : null
}
/** The message line's "where" in the Glade. */
export function gladeWhere(x: number, z: number): string {
  const g = gladeGarden(x, z)
  if (g) return g.id === 'greg' ? "Greg's garden" : `${g.keeper}'s garden`
  return inMiddle(GLADE_FRAME, x, z) ? 'the Green' : onPath(GLADE_FRAME, x, z) ? 'the path' : onMeadow(GLADE_FRAME, x, z) ? 'the valley' : 'the edge'
}
/** The gate out (the Green's centre, the same spot every cluster's gate stands). */
export const GLADE_GATE = GATE

/** BETA M545 (walk 5 N1): how far beside Greg the arch stands in the keeper's view at the spine's gate-hop landing (well inside
 *  the 1280x800 frame's ~51 deg half-width, clear of Greg's own figure). */
export const GATE_HOP_SIDE = (15 * Math.PI) / 180
/** BETA M545: where a keeper stepping through the Rune Hold gate (the spine's act 4) lands: GLADE_NEWBORN_GAP m from Greg, turned
 *  to FACE him, on the side AWAY from the Glade's gate and swung GATE_HOP_SIDE off that line, so the arch Greg's T12 calls
 *  "right there" ("Past him, an arch of stone and leaf.") is in frame past his shoulder for the whole talk. The newborn's spot
 *  put it 92 deg to the left (off screen). Of the two swings, a dry one (not in the pond) whose sight line passes furthest
 *  from Greg's home wins. Pure on its inputs; yaw is the WALKER's: forward = (-sin yaw, -cos yaw). */
export function gateHopSpotOf(greg: { x: number; z: number }, gate: { x: number; z: number }, wet: (x: number, z: number) => boolean,
  home: { x: number; z: number } | null, gap = GLADE_NEWBORN_GAP, side = GATE_HOP_SIDE): { x: number; z: number; yaw: number } {
  const d = Math.hypot(greg.x - gate.x, greg.z - gate.z) || 1, ux = (greg.x - gate.x) / d, uz = (greg.z - gate.z) / d
  const cands = [side, -side].map(a => {
    const c = Math.cos(a), s = Math.sin(a), rx = ux * c - uz * s, rz = ux * s + uz * c
    const x = greg.x + rx * gap, z = greg.z + rz * gap
    // the house's distance from the keeper -> gate sight line (segment), Infinity without a house
    let clear = Infinity
    if (home) {
      const vx = gate.x - x, vz = gate.z - z, L = vx * vx + vz * vz, t = Math.max(0, Math.min(1, ((home.x - x) * vx + (home.z - z) * vz) / L))
      clear = Math.hypot(home.x - (x + vx * t), home.z - (z + vz * t))
    }
    return { x, z, yaw: Math.atan2(-(greg.x - x), -(greg.z - z)), dry: !wet(x, z), clear }
  })
  const best = cands.filter(c => c.dry).sort((a, b) => b.clear - a.clear)[0] ?? cands[0]
  return { x: best.x, z: best.z, yaw: best.yaw }
}
/** BETA M545: the live landing (Greg's published spot, the Glade's gate, the Moonwell, his home) */
export const gladeGateHopSpot = (): { x: number; z: number; yaw: number } =>
  gateHopSpotOf(gregSpot(), GLADE_GATE, (x, z) => pondDepthIn(x, z) > 0, gladeAt(GLADE_LAYOUT.home))

/** The Moonwell's bowl at a VERTEX of Greg's island (the 4 m grid the island, the builder's tile and the sculpting share): metres
 *  the ground is sunk, <= 0, 0 outside the pond. The island's mesh is lowered by this (glade-layer.ts gladeLift). */
export const bowlAtVertex = (x: number, z: number): number => (pondDepthIn(x, z) > 0 ? gladeGround(x, z, POND.y) - POND.y : 0)
/** The bowl anywhere: its vertices on the island's own triangles, so the keeper stands on exactly what is drawn (M157). */
export const bowlAt = (x: number, z: number): number => (pondDepthIn(x, z) > -2 * PLOT_CELL ? onTriangles(bowlAtVertex, x, z) : 0)
/** The Glade zone's ground: Greg's island + the cluster's (as s1a), with the Moonwell's bowl. Until M157 the bowl was the walker's
 *  alone over a flat drawn island (the water hid it), so an owner's sculpting there was a hill you walked into. */
export function gladeZoneGround(x: number, z: number): number {
  const g = Math.max(plotHeightAt(x, z), clusterGround(GLADE_FRAME, x, z))
  return Number.isFinite(g) ? g + bowlAt(x, z) : g
}
