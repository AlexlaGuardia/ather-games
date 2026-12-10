// BETA M315 (Alex 11-30: "the button for erase only works for walls not rooms"): ONE Erase tool that takes away whatever it is
// aimed at. This is the pure half: what is under a point of the plan, in the order a keeper means it (the smallest thing on top
// wins): a door or window cut in a wall, a wall piece, a column, stairs, a patch of open floor, a planned piece, a placed piece,
// and last a ROOM (its whole footprint, so a tap on the room's floor that misses its furniture takes the room). The builder
// (workshop.tsx) runs each kind through the rule that already takes it down (the door tool fills a door in, the column tool takes
// a column, stowWalls, liftPiece, takeDownRoom), so nothing new decides where things go. Upper floors hold walls, columns,
// stairs and floor only; pieces and rooms stand on the ground floor.
import { footprint, plannedAt, plannedRoomAt, pieceRect, TABLE_ITEM, ROOMS, type Works } from './rooms'
import { FURNITURE } from './furniture'
import { levelOf } from './plot-floors'
import { pieceAt } from './plot-walls'
import { colAt } from './plot-cols'
import { parseStair, stairCells } from './plot-stairs'

export type EraseTarget =
  | { kind: 'door' | 'window' | 'wall'; key: string }
  | { kind: 'column' | 'stairs' | 'floor'; key: string }
  | { kind: 'planned' | 'piece'; id: string; item: string }
  | { kind: 'room'; id: string }
  | { kind: 'plannedRoom'; id: string }   // M531: a Pad only planned

/** how near a wall's centre line a point must be to take that wall (tighter than the door tool's 0.6, so a tap just inside a room
 *  that a wall runs past takes the thing in the room, not the wall) */
export const WALL_REACH = 0.45

const inRect = (r: { x0: number; x1: number; z0: number; z1: number }, x: number, z: number, pad = 0) => x >= r.x0 - pad && x <= r.x1 + pad && z >= r.z0 - pad && z <= r.z1 + pad

export function eraseTargetAt(w: Works, lv: number, x: number, z: number): EraseTarget | null {
  const L = levelOf(w, lv)
  const ck = colAt(L.cols, x, z); if (ck) return { kind: 'column', key: ck }
  const wk = pieceAt(L.walls, x, z, WALL_REACH)
  if (wk) { const k = L.walls[wk].kind; return { kind: k === 'door' ? 'door' : k === 'window' ? 'window' : 'wall', key: wk } }
  const i = Math.floor(x), j = Math.floor(z)
  for (const [k, s] of Object.entries(L.stairs ?? {})) { const p = parseStair(k); if (p && stairCells(p.i, p.j, s.dir, s.turn).some(([a, b]) => a === i && b === j)) return { kind: 'stairs', key: k } }
  if (L.decks?.[`${i},${j}`]) return { kind: 'floor', key: `${i},${j}` }
  if (lv !== 0) return null
  const pl = plannedAt(w, x, z); if (pl) return { kind: 'planned', id: pl.id, item: pl.item }
  const pr = plannedRoomAt(w, x, z); if (pr) return { kind: 'plannedRoom', id: pr.id }   // M531: a planned Pad (nothing stands under it)
  // a placed piece: the smallest one under the point (a lamp on a slab before the slab); never the planning table (it is the
  // builder's own door: pick it up in the garden)
  const over = w.pieces.filter(p => FURNITURE[p.item] && p.item !== TABLE_ITEM && inRect(pieceRect(p.item, p.x, p.z, p.q), x, z, 0.1))
  if (over.length) { const area = (it: string) => FURNITURE[it].w * FURNITURE[it].d, p = over.reduce((a, b) => (area(b.item) < area(a.item) ? b : a)); return { kind: 'piece', id: p.id, item: p.item } }
  const room = w.rooms.find(r => ROOMS[r.kind] && inRect(footprint(r.kind, r.x, r.z, r.q), x, z))
  return room ? { kind: 'room', id: room.id } : null
}
/** the ground rectangle to light up red under the pointer (plot metres), and a short name for the hint line */
export function eraseBox(w: Works, lv: number, t: EraseTarget): { x0: number; x1: number; z0: number; z1: number } | null {
  const L = levelOf(w, lv)
  if (t.kind === 'door' || t.kind === 'window' || t.kind === 'wall') {
    const m = /^([hv]),(-?\d+),(-?\d+)$/.exec(t.key); if (!m) return null
    const a = +m[2], b = +m[3], h = 0.2
    return m[1] === 'h' ? { x0: a, x1: a + 1, z0: b - h, z1: b + h } : { x0: a - h, x1: a + h, z0: b, z1: b + 1 }
  }
  if (t.kind === 'column') { const p = /^(-?\d+),(-?\d+)$/.exec(t.key); return p ? { x0: +p[1] - 0.35, x1: +p[1] + 0.35, z0: +p[2] - 0.35, z1: +p[2] + 0.35 } : null }
  if (t.kind === 'floor') { const p = /^(-?\d+),(-?\d+)$/.exec(t.key); return p ? { x0: +p[1], x1: +p[1] + 1, z0: +p[2], z1: +p[2] + 1 } : null }
  if (t.kind === 'stairs') {
    const s = L.stairs?.[t.key], p = parseStair(t.key); if (!s || !p) return null
    const cs = stairCells(p.i, p.j, s.dir, s.turn)
    return { x0: Math.min(...cs.map(c => c[0])), x1: Math.max(...cs.map(c => c[0])) + 1, z0: Math.min(...cs.map(c => c[1])), z1: Math.max(...cs.map(c => c[1])) + 1 }
  }
  if (t.kind === 'room') { const r = w.rooms.find(x => x.id === t.id); return r ? footprint(r.kind, r.x, r.z, r.q) : null }
  if (t.kind === 'plannedRoom') { const r = (w.plannedRooms ?? []).find(x => x.id === t.id); return r ? footprint(r.kind, r.x, r.z, r.q) : null }
  if (t.kind !== 'planned' && t.kind !== 'piece') return null
  const id = t.id, p = (t.kind === 'planned' ? w.planned ?? [] : w.pieces).find(x => x.id === id)
  return p ? pieceRect(p.item, p.x, p.z, p.q) : null
}
/** the plain name of what Erase is aimed at (functional label, placeholder words for @lark) */
export function eraseName(w: Works, t: EraseTarget): string {
  switch (t.kind) {
    case 'door': return 'Door'
    case 'window': return 'Window'
    case 'wall': return 'Wall'
    case 'column': return 'Column'
    case 'stairs': return 'Stairs'
    case 'floor': return 'Open floor'
    case 'planned': return `${FURNITURE[t.item]?.name ?? 'Piece'} (planned)`
    case 'piece': return FURNITURE[t.item]?.name ?? 'Piece'
    case 'room': { const r = w.rooms.find(x => x.id === t.id); return r ? ROOMS[r.kind].name : 'Room' }
    case 'plannedRoom': { const r = (w.plannedRooms ?? []).find(x => x.id === t.id); return `${r ? ROOMS[r.kind].name : 'Pad'} (planned)` }
  }
}
