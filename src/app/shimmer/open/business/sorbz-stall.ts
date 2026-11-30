// THE SORBZ STALL (BETA M333): buying a Sorbz for Marks at the Nyx concert venue. Pure: Marks out, the Sorbz in the bag, or nothing
// changes. The Cradle is sold beside it through the decor path (furniture.ts sold.at = SORBZ_STALL, decor-shop.ts buyDecor).
import { give, type Inv } from '../shared/inventory'
import { albumById, sorbzItem, SORBZ_PRICE } from '../shared/sorbz'
export type SorbzBuy = { ok: true; marks: number; inv: Inv } | { ok: false; why: string }
export function buySorbz(marks: number, inv: Inv, album: string): SorbzBuy {
  const a = albumById(album); if (!a) return { ok: false, why: 'Not sold here.' }
  if (marks < SORBZ_PRICE) return { ok: false, why: `It costs ${SORBZ_PRICE.toLocaleString()} Marks. You have ${Math.floor(marks).toLocaleString()}.` }
  const g = give(inv, sorbzItem(a.id), 1)
  if (g.left > 0) return { ok: false, why: 'No room in the bag.' }
  return { ok: true, marks: marks - SORBZ_PRICE, inv: g.inv }
}
