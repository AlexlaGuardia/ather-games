// BETA M460 (Alex 12-05: "the floors and walls are blocking each other from being placed.. id like the placement to be very loose
// so players can be creative"): LOOSE placement. A FLOOR (a slab piece: floor slabs, foundations, the deck and porch pieces, or the
// Floor tool's open floor) and a WALL (a drawn wall, or a wall piece: panels, doors, windows, openings + trim, columns, railings)
// never block each other: a wall may run along, onto or through a floor, a floor may go under or against a wall, or inside a room
// the walls close. What still blocks is what protects something real: ground you do not hold, the gate / Gregory / table ring, a
// Keepstone, a lift shaft, a prefab room, and two of the SAME kind stacked in one place (floor on floor, wall on wall).
// s2 (Alex 12-05 21:1x): the same kind may OVERLAP up to ~40% of the smaller one (build-prefs LOOSE_OVERLAP); more still blocks.
// And a slab set inside a room the walls close SNAPS flush to the room's metre cells (roomSnap). PURE: no three, no react.
import { FURNITURE, isFloorPiece, isWallPiece } from './furniture'
import { ROOMS, footprint, benchBox, allChests, chestBox, keepClear, pieceRect, type Works } from './rooms'
import { isLiftPiece, SHAFT_WHY, shaftBlockers } from './lift'
import { levelOf } from './plot-floors'
import { looseOk, rectQuad, isWholeQ, normQ } from './build-prefs'
import { findRooms, type Walls } from './plot-walls'
import { stairCellSet } from './plot-stairs'
import { supported } from './plot-decks'

export { isFloorPiece, isWallPiece }   // M460 s2: they live in furniture.ts now (rooms.ts asks too)
export type BuildKind = 'wall' | 'floor'
/** does a standing / planned piece get in the way of a new piece of `kind`? A floor never stops a wall, a wall never stops a floor */
export const pieceBlocks = (item: string, kind: BuildKind): boolean => !(kind === 'wall' ? isFloorPiece(FURNITURE[item]) : isWallPiece(FURNITURE[item]))

type Rect = { x0: number; x1: number; z0: number; z1: number }
/** what a new drawn wall (`kind` 'wall') or open floor (`kind` 'floor') must keep clear of on the ground: prefab rooms (whole
 *  footprint + a hand; a shell only its bench), Keepstones, the pieces of the OTHER-blocking kind, the keep-clear circles */
export function groundBlockers(w: Works, kind: BuildKind) {
  const rects: { r: Rect; why: string; loose?: boolean }[] = []
  const same = (item: string) => (kind === 'wall' ? isWallPiece(FURNITURE[item]) : isFloorPiece(FURNITURE[item]))   // M460 s2: the same kind may share up to 40%
  for (const r of w.rooms) {
    if (r.shell) { rects.push({ r: benchBox(r), why: `In your ${ROOMS[r.kind].name}'s bench.` }); continue }   // M97: a shell is built AROUND: walls keep off only its bench
    const f = footprint(r.kind, r.x, r.z, r.q); rects.push({ r: { x0: f.x0 - 0.3, x1: f.x1 + 0.3, z0: f.z0 - 0.3, z1: f.z1 + 0.3 }, why: `In your ${ROOMS[r.kind].name}.` })
  }
  for (const c of allChests(w)) rects.push({ r: chestBox(c), why: 'A Keepstone is in the way.' })
  for (const p of w.planned ?? []) if (pieceBlocks(p.item, kind)) rects.push({ r: pieceRect(p.item, p.x, p.z, p.q), why: 'A planned piece is there.', ...(same(p.item) ? { loose: true } : {}) })   // M143
  for (const p of w.pieces) if (isLiftPiece(p) || pieceBlocks(p.item, kind)) rects.push({ r: pieceRect(p.item, p.x, p.z, p.q), why: isLiftPiece(p) ? SHAFT_WHY : 'Something already stands there.', ...(!isLiftPiece(p) && same(p.item) ? { loose: true } : {}) })
  return { rects, circles: keepClear(w) }   // M96: the table's circle follows the table
}
/** the Floor tool's per-cell verdict on level `lv` (null = the cell may take open floor). `held(x, z)` = ground the keeper holds.
 *  M460: a cell inside a room the walls close is fine now (walls drawn round a patio could already make that very save). */
export function deckCellWhy(w: Works, lv: number, held: (x: number, z: number) => boolean): (i: number, j: number) => string | null {
  const L = levelOf(w, lv)
  const holes = lv > 0 ? stairCellSet(levelOf(w, lv - 1).stairs) : stairCellSet(L.stairs)
  const block = lv > 0 ? { rects: shaftBlockers(w), circles: [] as readonly { x: number; z: number; r: number }[] } : groundBlockers(w, 'floor')
  const sup = lv > 0 ? supported(levelOf(w, lv - 1)) : null
  return (i, j) => {
    if (holes.has(`${i},${j}`)) return lv > 0 ? 'The stairs come up there.' : 'The stairs stand there.'
    if (lv === 0 && !held(i + 0.5, j + 0.5)) return 'Build on ground you hold.'
    for (const c of block.circles) if (Math.hypot(Math.max(i, Math.min(c.x, i + 1)) - c.x, Math.max(j, Math.min(c.z, j + 1)) - c.z) < c.r) return 'Leave room around the gate, Gregory and the table.'
    for (const b of block.rects) if (i < b.r.x1 && i + 1 > b.r.x0 && j < b.r.z1 && j + 1 > b.r.z0 && !('loose' in b && b.loose && looseOk(rectQuad({ x0: i, x1: i + 1, z0: j, z1: j + 1 }), rectQuad(b.r)))) return b.why   // M460 s2: open floor may share up to 40% of a cell with a slab
    if (sup && !sup(i, j)) return 'Nothing holds that up: a balcony needs a wall, a column or a room under it (it may reach 1 m past one).'
    return null
  }
}

// ── M460 s2 (Alex 12-05 21:1x: "a player floor inside a walled room with room boards on top: KEEP, but size the room pads so
// slabs SNAP right in"). A slab whose centre falls inside a room the walls close lands on the room's metre cells, flush with the
// wall lines, and stays inside the room when it fits (a 2 x 2 slab in a 3 x 3 room slides in from the wall it is nearest).
// Whole quarter turns only (a slab set at 15 deg is set by hand); null = not in a closed room, the grid / anchor snap stands.
const roomsOf = new WeakMap<Walls, { cells: Set<string> }[]>()
const closedRooms = (walls: Walls) => { let r = roomsOf.get(walls); if (!r) { r = findRooms(walls).map(x => ({ cells: new Set(x.cells.map(([i, j]) => `${i},${j}`)) })); roomsOf.set(walls, r) } return r }
export function roomSnap(walls: Walls | undefined, item: string, x: number, z: number, q: number): [number, number] | null {
  const f = FURNITURE[item]
  if (!walls || !isFloorPiece(f) || !isWholeQ(q)) return null
  const room = closedRooms(walls).find(r => r.cells.has(`${Math.floor(x)},${Math.floor(z)}`)); if (!room) return null
  const [pw, pd] = normQ(q) % 2 ? [f.d, f.w] : [f.w, f.d]
  const fits = (x0: number, z0: number) => { for (let i = x0; i < x0 + pw - 1e-6; i++) for (let j = z0; j < z0 + pd - 1e-6; j++) if (!room.cells.has(`${Math.floor(i)},${Math.floor(j)}`)) return false; return true }
  const bx = Math.round(x - pw / 2), bz = Math.round(z - pd / 2)
  let best: [number, number] | null = null, bd = Infinity
  for (let dx = -Math.ceil(pw); dx <= Math.ceil(pw); dx++) for (let dz = -Math.ceil(pd); dz <= Math.ceil(pd); dz++) {
    const x0 = bx + dx, z0 = bz + dz; if (!fits(x0, z0)) continue
    const d = Math.hypot(x0 + pw / 2 - x, z0 + pd / 2 - z); if (d < bd) { bd = d; best = [x0 + pw / 2, z0 + pd / 2] }
  }
  return best ?? [bx + pw / 2, bz + pd / 2]   // bigger than the room: still on its metre lines
}
