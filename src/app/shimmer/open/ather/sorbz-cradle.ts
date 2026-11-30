// THE SORBZ CRADLE ON THE PLOT (BETA M333). Pure: no React, no storage. Setting a Sorbz takes it out of the bag and into the Cradle
// (Piece.sorbz); a Sorbz already in it comes back to the bag first; taking it out puts it back. All or nothing. Lifting a Cradle
// (piece-lift.ts) gives its Sorbz back with it. The plot plays the album of THE Cradle that holds one (the first set, by piece order).
import type { Works } from './rooms'
import { FURNITURE } from './furniture'
import { give, take, type Inv } from '../shared/inventory'
import { isSorbz } from '../shared/sorbz'

export type CradleSet = { ok: true; works: Works; inv: Inv } | { ok: false; why: string }
/** set Sorbz `item` from the bag in Cradle `id` (null = take it out) */
export function setCradle(works: Works, id: string, item: string | null, inv: Inv): CradleSet {
  const p = works.pieces.find(x => x.id === id)
  if (!p || !FURNITURE[p.item]?.cradle) return { ok: false, why: 'No cradle there.' }
  if (item !== null && !isSorbz(item)) return { ok: false, why: 'That is not a Sorbz.' }
  if ((p.sorbz ?? null) === item) return { ok: false, why: 'It is already in.' }
  let bag = inv
  if (p.sorbz) { const g = give(bag, p.sorbz, 1); if (g.left > 0) return { ok: false, why: 'No room in the bag.' }; bag = g.inv }
  if (item !== null) { const t = take(bag, item, 1); if (!t) return { ok: false, why: 'Not in your bag.' }; bag = t }
  const pieces = works.pieces.map(x => { if (x.id !== id) return x; const { sorbz: _s, ...rest } = x; void _s; return item ? { ...rest, sorbz: item } : rest })
  return { ok: true, works: { ...works, pieces }, inv: bag }
}
/** the Sorbz the plot plays: the first Cradle (piece order) holding one, or null */
export const plotSorbz = (works: Pick<Works, 'pieces'>): string | null => works.pieces.find(p => FURNITURE[p.item]?.cradle && isSorbz(p.sorbz))?.sorbz ?? null
