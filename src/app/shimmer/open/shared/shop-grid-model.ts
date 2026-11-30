// ── BETA M316: THE ONE SHOP PANEL'S RULES (pure; shop-grid.tsx draws them) ──
// Alex 11-30: every shop is an icon grid with the price under each item; a tile the purse cannot reach greys and reads
// "need N more" (no toast); Buy ×1 / Buy ×5; a Sell tab only where the shop already buys back. No new economy: every
// purchase still runs through the shop's own buy rule, once per unit, so ×5 is five ordinary buys that stop at the first refusal.

/** a tile's state for this purse: what it lacks (0 = affordable) */
export const shortBy = (price: number, purse: number) => Math.max(0, Math.ceil(price - Math.floor(purse)))

/** the "need N more" label (plain UI placeholder, @lark). The unit is the shop's own currency word, from its own formatter. */
export const needLabel = (short: number, money: (n: number) => string) => `need ${money(short)} more`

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

/** plain UI labels owed to @lark (placeholders, M316) */
export const SHOP_LABEL = {
  buy: 'Buy',
  sell: 'Sell',
  buyN: (n: number) => n === 1 ? 'Buy ×1' : `Buy ×${n}`,
  sellN: (n: number) => n === 1 ? 'Sell ×1' : `Sell ×${n}`,
  sellAll: 'Sell all',
  pick: 'Pick something to see it here.',
  inBag: (n: number) => `${n} in your bag`,
  empty: 'Nothing to sell here.',
} as const
