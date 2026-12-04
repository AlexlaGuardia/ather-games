// ── THE EXCHANGE'S 'SALE CLOSED' EVENT (BETA M402 s7b). The Exchange panel (M228) fires it ONCE per completed sale: a SELL order
// the server filled (some or all of it) the moment it was placed, with what sold (item, count, Marks before the fee). Nothing
// about the Exchange changes: no price, no book, no claim; the event is only a notice others may listen for (the spine's act 7
// plays Wend's first-sale line on it, behind ?spine=1). A sell that rests on the book and fills later is not seen here (the
// keeper only meets it as Marks in the Claim tab, without the item): a later slice may fire it there.
// ★ PURE apart from emitSale / onSale (window events).
import type { Side } from './exchange-rules'

export const EXCHANGE_SALE_EVENT = 'ather:exchange-sale'
export interface Sale { item: string; n: number; marks: number }

/** the sale a placed order closed: a SELL with at least one fill (null for a buy, or a sell that only rests on the book) */
export function saleOf(side: Side, item: string, fills: readonly { n: number; price: number }[] | undefined | null): Sale | null {
  if (side !== 'sell' || !fills?.length) return null
  const n = fills.reduce((s, f) => s + Math.max(0, f.n), 0)
  if (n < 1) return null
  return { item, n, marks: fills.reduce((s, f) => s + Math.max(0, f.n) * f.price, 0) }
}

export function emitSale(s: Sale) {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent<Sale>(EXCHANGE_SALE_EVENT, { detail: s }))
}
/** listen for closed sales; returns the unsubscribe */
export function onSale(f: (s: Sale) => void): () => void {
  if (typeof window === 'undefined') return () => {}
  const h = (e: Event) => f((e as CustomEvent<Sale>).detail)
  window.addEventListener(EXCHANGE_SALE_EVENT, h)
  return () => window.removeEventListener(EXCHANGE_SALE_EVENT, h)
}
