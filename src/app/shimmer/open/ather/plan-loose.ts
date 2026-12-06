// BETA M460 (Alex 12-05: "the floors and walls are blocking each other from being placed.. id like the placement to be very loose
// so players can be creative"): LOOSE placement. A FLOOR (a slab piece: floor slabs, foundations, the deck and porch pieces, or the
// Floor tool's open floor) and a WALL (a drawn wall, or a wall piece: panels, doors, windows, openings + trim, columns, railings)
// never block each other: a wall may run along, onto or through a floor, a floor may go under or against a wall, or inside a room
// the walls close. What still blocks is what protects something real: ground you do not hold, the gate / Gregory / table ring, a
// Keepstone, a lift shaft, a prefab room, and two of the SAME kind in one place (floor on floor, wall on wall: they would sit in
// each other). PURE: no three, no react.
import { FURNITURE, type PieceDef } from './furniture'
import { ROOMS, footprint, benchBox, allChests, chestBox, keepClear, pieceRect, type Works } from './rooms'
import { isLiftPiece, SHAFT_WHY, shaftBlockers } from './lift'
import { levelOf } from './plot-floors'
import { stairCellSet } from './plot-stairs'
import { supported } from './plot-decks'

const WALL_SUBS: ReadonlySet<string> = new Set(['Walls', 'Doors', 'Windows', 'Openings + trim', 'Columns', 'Railings + fences'])
/** a FLOOR piece: anything laid flat to stand on (every slab) */
export const isFloorPiece = (f: PieceDef | undefined): boolean => !!f?.slab
/** a WALL piece: a building piece that stands up like a wall (never a slab) */
export const isWallPiece = (f: PieceDef | undefined): boolean => !!f && !f.slab && !!f.build && WALL_SUBS.has(f.build)
export type BuildKind = 'wall' | 'floor'
/** does a standing / planned piece get in the way of a new piece of `kind`? A floor never stops a wall, a wall never stops a floor */
export const pieceBlocks = (item: string, kind: BuildKind): boolean => !(kind === 'wall' ? isFloorPiece(FURNITURE[item]) : isWallPiece(FURNITURE[item]))

type Rect = { x0: number; x1: number; z0: number; z1: number }
/** what a new drawn wall (`kind` 'wall') or open floor (`kind` 'floor') must keep clear of on the ground: prefab rooms (whole
 *  footprint + a hand; a shell only its bench), Keepstones, the pieces of the OTHER-blocking kind, the keep-clear circles */
export function groundBlockers(w: Works, kind: BuildKind) {
  const rects: { r: Rect; why: string }[] = []
  for (const r of w.rooms) {
    if (r.shell) { rects.push({ r: benchBox(r), why: `In your ${ROOMS[r.kind].name}'s bench.` }); continue }   // M97: a shell is built AROUND: walls keep off only its bench
    const f = footprint(r.kind, r.x, r.z, r.q); rects.push({ r: { x0: f.x0 - 0.3, x1: f.x1 + 0.3, z0: f.z0 - 0.3, z1: f.z1 + 0.3 }, why: `In your ${ROOMS[r.kind].name}.` })
  }
  for (const c of allChests(w)) rects.push({ r: chestBox(c), why: 'A Keepstone is in the way.' })
  for (const p of w.planned ?? []) if (pieceBlocks(p.item, kind)) rects.push({ r: pieceRect(p.item, p.x, p.z, p.q), why: 'A planned piece is there.' })   // M143
  for (const p of w.pieces) if (isLiftPiece(p) || pieceBlocks(p.item, kind)) rects.push({ r: pieceRect(p.item, p.x, p.z, p.q), why: isLiftPiece(p) ? SHAFT_WHY : 'Something already stands there.' })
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
    for (const b of block.rects) if (i < b.r.x1 && i + 1 > b.r.x0 && j < b.r.z1 && j + 1 > b.r.z0) return b.why
    if (sup && !sup(i, j)) return 'Nothing holds that up: a balcony needs a wall, a column or a room under it (it may reach 1 m past one).'
    return null
  }
}
