// ── BETA M316: THE ONE SHOP PANEL'S RULES (pure; shop-grid.tsx draws them) ──
// Alex 11-30: every shop is an icon grid with the price under each item; a tile the purse cannot reach greys and reads
// "need N more" (no toast); Buy ×1 / Buy ×5; a Sell tab only where the shop already buys back. No new economy: every
// purchase still runs through the shop's own buy rule, once per unit, so ×5 is five ordinary buys that stop at the first refusal.

/** a tile's state for this purse: what it lacks (0 = affordable) */
import { buyN, sellN, shortLabel, SHOP_PICK, SHOP_EMPTY_SELL } from '../ather/lines-30c'   // SIGNED lines 11-30c
export const shortBy = (price: number, purse: number) => Math.max(0, Math.ceil(price - Math.floor(purse)))

/** the "need N more" label (plain UI placeholder, @lark). The unit is the shop's own currency word, from its own formatter. */
export const needLabel = (short: number, money: (n: number) => string) => shortLabel(money(short))

/** how many of `n` the purse covers at `price`, capped by `max` (1 = a one-of-a-kind, e.g. a gun) */
export function affordable(price: number, purse: number, n: number, max = Infinity): number {
  if (price <= 0) return Math.min(n, max)
  return Math.max(0, Math.min(n, max, Math.floor(Math.floor(purse) / price)))
}

export type Step<S> = (s: S) => { ok: true; s: S } | { ok: false; why: string }
/** Apply one shop's own buy (or sell) rule up to `n` times, threading the state; stops at the first refusal. Pure. */
export function repeatStep<S>(s: S, n: number, step: Step<S>): { s: S; done: number; why: string | null } {
  let cur = s, done = 0
  for (; done < n; done++) {
    const r = step(cur)
    if (!r.ok) return { s: cur, done, why: r.why }
    cur = r.s
  }
  return { s: cur, done, why: null }
}

// ── BETA M381 (Alex 12-03): "a simple counter with arrows so the player can just choose, maybe a max option, adding it to a cart
// like a real store." The counter replaces Buy 1 / Buy 5 / Sell all; the cart checks out ALL OR NOTHING: every line runs through the
// shop's own step on one threaded state, and if any unit is refused the state is thrown away (nothing bought, a line says why).

/** the most a counter can ever read: one full dewl stack (M381) */
export const QTY_CAP = 999

/** a counter's value, clamped to 1..max (max < 1 = nothing can be had: 0). Typed junk reads as 1. */
export function clampQty(n: number, max: number): number {
  const m = Math.min(QTY_CAP, Math.floor(max))
  if (!(m >= 1)) return 0
  const v = Number.isFinite(n) ? Math.floor(n) : 1
  return Math.max(1, Math.min(m, v))
}

/** MAX = what the purse covers, what the bag holds and what the shop has: the least of the three (each Infinity when it does not bind) */
export const maxQty = (afford: number, room: number, stock = Infinity) => Math.max(0, Math.min(QTY_CAP, afford, room, stock))

export interface CartLine { id: string; n: number }
/** add n of id: one line per item (a second add tops the line up) */
export function addToCart(cart: readonly CartLine[], id: string, n: number): CartLine[] {
  if (n < 1) return [...cart]
  return cart.some(l => l.id === id) ? cart.map(l => (l.id === id ? { ...l, n: l.n + n } : l)) : [...cart, { id, n }]
}
/** set a line's quantity (0 or less removes it) */
export const setLineQty = (cart: readonly CartLine[], id: string, n: number): CartLine[] => (n < 1 ? cart.filter(l => l.id !== id) : cart.map(l => (l.id === id ? { ...l, n } : l)))
export const removeLine = (cart: readonly CartLine[], id: string): CartLine[] => cart.filter(l => l.id !== id)
export const cartTotal = (cart: readonly CartLine[], priceOf: (id: string) => number) => cart.reduce((a, l) => a + priceOf(l.id) * l.n, 0)

/** Checkout: every unit of every line through the shop's own step, on ONE threaded state. All or nothing: a refusal anywhere returns
 *  the untouched start state, the line it stopped on and the shop's own reason. Pure. */
export function checkoutCart<S>(s: S, cart: readonly CartLine[], step: (id: string) => Step<S>):
  { ok: true; s: S } | { ok: false; s: S; at: string; why: string } {
  let cur = s
  for (const l of cart) {
    const r = repeatStep(cur, l.n, step(l.id))
    if (r.done < l.n) return { ok: false, s, at: l.id, why: r.why ?? '' }
    cur = r.s
  }
  return { ok: true, s: cur }
}

/** how many more of id the shop's own step allows on top of the cart (purse + bag room + one-of-a-kind, all as the shop rules them) */
export function roomFor<S>(s: S, cart: readonly CartLine[], id: string, step: (id: string) => Step<S>, cap = QTY_CAP): number {
  const after = checkoutCart(s, cart, step)
  if (!after.ok) return 0
  return repeatStep(after.s, cap, step(id)).done
}

/** the shop's checkout engine: its state now, its own one-unit step, and what to do with the state once a whole cart went through */
export interface CartEngine<S> {
  start: () => S
  step: (id: string) => Step<S>
  commit: (s: S, cart: readonly CartLine[]) => void
}

/** what a checked-out cart says: "Name × n, Name · in your bag." (× n always when `times`, e.g. a bundle's units) */
export const boughtLine = (cart: readonly CartLine[], nameOf: (id: string) => string, times = false, tail = ' · in your bag.') =>
  `${cart.map(l => `${nameOf(l.id)}${times || l.n > 1 ? ` × ${l.n}` : ''}`).join(', ')}${tail}`

/** M381 store labels: SIGNED lark batch 12-03b (athernyx 7cc3b68, MAIN: S1-S7; Max/Total/Nothing bought unchanged) */
export const CART_LABEL = {
  add: 'Add to basket',
  checkout: 'Pay',
  max: 'Max',
  cart: 'Basket',
  total: 'Total',
  remove: 'Put back',
  nothing: (why: string) => `Nothing bought. ${why}`.trim(),
} as const

/** M381 S7 why-variants W1-W4: SIGNED lark batch 12-03b MAIN. {coin} = the shop's currency word, {name} = the first item that refused. */
export const WHY_LABEL = {
  short: (coin: string, name: string) => `Not enough ${coin} for the ${name}.`,
  full: 'Your bag is full.',
  notSold: 'Not sold here.',
  empty: 'The basket is empty.',
} as const

/** the shop's currency word from its own formatter ("2 Marks" -> "Marks", "2 dewls" -> "dewls") */
export const coinWord = (money: (n: number) => string): string => money(2).replace(/[\d.,\s]+/g, ' ').trim()

/** ONE place that maps any shop's own refusal onto W1-W3 (W4 = empty cart, no refusal). `over` = the cart's cost up to and including the
 *  refused line is past the purse. A reason that is none of them (Already yours., a contract clash) keeps the shop's own words. */
export function whyToast(why: string, o: { coin: string; name: string; over: boolean }): string {
  if (/\broom\b|\bfull\b/i.test(why)) return WHY_LABEL.full
  if (why.trim() === WHY_LABEL.notSold) return WHY_LABEL.notSold
  if (o.over && o.name) return WHY_LABEL.short(o.coin, o.name)
  return why
}

/** the shop labels: SIGNED lark batch 11-30c (S3-S5, S7, S8, S10); the rest kept */
export const SHOP_LABEL = {
  buy: 'Buy',
  sell: 'Sell',
  buyN,
  sellN,
  sellAll: 'Sell all',
  pick: SHOP_PICK,
  inBag: (n: number) => `${n} in your bag`,
  empty: SHOP_EMPTY_SELL,
} as const
