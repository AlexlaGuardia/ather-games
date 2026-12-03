// M381: the shop grid sells through a cart now (Add to cart + Checkout; no Buy 1 / Buy 5 / Sell all). One helper for every older check
// that bought "Buy x1": open the ware's card first, then call cartBuy -> Add to cart (counter at its default 1) + Checkout.
// Returns false when Add to cart is absent or disabled (the old "Buy x1 is off" case: MAX < 1), so the "refused" asserts keep their meaning.
// `grid` scopes the lookup (e.g. '[data-camp-stall-grid]'); '' = the whole document.
import type { Page } from 'puppeteer-core'

const clickIn = (p: Page, sel: string) => p.evaluate((s: string) => {
  const b = document.querySelector<HTMLButtonElement>(s); if (!b || b.disabled) return false; b.click(); return true }, sel)

export async function cartAdd(p: Page, grid = '', n = 1): Promise<boolean> {
  if (n > 1) await p.evaluate((g: string, v: number) => { const i = document.querySelector<HTMLInputElement>(`${g} [data-shop-card] [data-qty-counter="buy"] [data-qty-input]`); if (!i) return
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(i, String(v)); i.dispatchEvent(new Event('input', { bubbles: true })) }, grid, n)
  return clickIn(p, `${grid} [data-shop-card] [data-cart-add] button`)
}
export async function cartCheckout(p: Page, grid = ''): Promise<boolean> {
  await new Promise(r => setTimeout(r, 300))
  return clickIn(p, `${grid} [data-checkout] button`)
}
/** Add the open card's ware x n, then Checkout. False = Add to cart was off (nothing added, nothing checked out). */
export async function cartBuy(p: Page, grid = '', n = 1): Promise<boolean> {
  if (!(await cartAdd(p, grid, n))) return false
  return cartCheckout(p, grid)
}
