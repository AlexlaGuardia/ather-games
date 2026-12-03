// BETA M381 (Alex 12-03): the store counter + cart, and dewls stacking to 999. Run: npx tsx src/app/shimmer/open/shared/shop-cart.test.ts
// Pins: the counter clamps 1..max; MAX = min(afford, room, stock); checkout is ALL OR NOTHING (a refusal mid-cart returns the
// untouched start state, on the real camp-stall rule too); dewls stack to 999 and nothing else moved with them.
import { clampQty, maxQty, addToCart, setLineQty, removeLine, cartTotal, checkoutCart, roomFor, WHY_LABEL, whyToast, coinWord, boughtLine, QTY_CAP, CART_LABEL, type Step } from './shop-grid-model'
import { existsSync } from 'node:fs'
import { newInv, give, countOf, itemDef, OPEN_ITEMS, type Inv } from './inventory'
import { DEWL } from '../ather/dewl'
import { readFileSync } from 'node:fs'
import { WARES, buyWare, type WareKey } from '../ather/burrfolk'

let fails = 0, passes = 0
const ok = (c: boolean, m: string) => { if (c) passes++; else { fails++; console.error('FAIL', m) } }

// ── the counter ──
ok(clampQty(0, 10) === 1, 'below 1 reads 1')
ok(clampQty(-4, 10) === 1, 'negative reads 1')
ok(clampQty(7, 10) === 7, 'inside stays')
ok(clampQty(25, 10) === 10, 'above max reads max')
ok(clampQty(NaN, 10) === 1, 'typed junk reads 1')
ok(clampQty(3.7, 10) === 3, 'whole units only')
ok(clampQty(5, 0) === 0, 'nothing to be had = 0')
ok(clampQty(5000, Infinity) === QTY_CAP && QTY_CAP === 999, 'never past one dewl stack (999)')

// ── MAX ──
ok(maxQty(4, 9, 20) === 4, 'MAX = the purse when it binds')
ok(maxQty(40, 9, 20) === 9, 'MAX = the bag room when it binds')
ok(maxQty(40, 90, 1) === 1, 'MAX = the stock when it binds (a one-of-a-kind)')
ok(maxQty(0, 9, 20) === 0, 'broke = 0')
ok(maxQty(Infinity, Infinity) === QTY_CAP, 'free and roomy caps at 999')

// ── the cart ──
{ let c = addToCart([], 'a', 2); c = addToCart(c, 'b', 1); c = addToCart(c, 'a', 3)
  ok(c.length === 2 && c[0].n === 5 && c[1].n === 1, `a second add tops up the line (${JSON.stringify(c)})`)
  ok(setLineQty(c, 'a', 2)[0].n === 2, 'a line qty is editable')
  ok(setLineQty(c, 'a', 0).length === 1 && removeLine(c, 'b').length === 1, 'a line can be removed')
  ok(cartTotal(c, id => (id === 'a' ? 10 : 7)) === 57, 'the total = Σ price × n')
  ok(boughtLine(c, id => id.toUpperCase()) === 'A × 5, B · in your bag.', 'bought line') }

// ── checkout, all or nothing (a toy shop: coins + 3 slots) ──
type T = { coins: number; got: Record<string, number> }
const price: Record<string, number> = { a: 10, b: 5 }
const step = (id: string): Step<T> => s => {
  if (s.coins < price[id]) return { ok: false, why: 'short' }
  if (!s.got[id] && Object.keys(s.got).length >= 3) return { ok: false, why: 'full' }
  return { ok: true, s: { coins: s.coins - price[id], got: { ...s.got, [id]: (s.got[id] ?? 0) + 1 } } }
}
{ const s0: T = { coins: 50, got: {} }
  const r = checkoutCart(s0, [{ id: 'a', n: 2 }, { id: 'b', n: 4 }], step)
  ok(r.ok && r.s.coins === 10 && r.s.got.a === 2 && r.s.got.b === 4, `a cart that fits goes through whole (${JSON.stringify(r)})`)
  const bad = checkoutCart(s0, [{ id: 'a', n: 3 }, { id: 'b', n: 5 }], step)   // 30 + 25 = 55 > 50: refused on b's 5th unit
  ok(!bad.ok && bad.s === s0 && s0.coins === 50 && !Object.keys(s0.got).length, 'refused mid-cart = the start state, untouched')
  ok(!bad.ok && bad.at === 'b' && bad.why === 'short', 'it names the line and the shop reason')
  ok(roomFor(s0, [{ id: 'a', n: 3 }], 'b', step) === 4, 'room for b on top of the cart = 20 left / 5')
  ok(roomFor(s0, [{ id: 'a', n: 9 }], 'b', step) === 0, 'an over-budget cart leaves room for nothing') }

// ── the real camp-stall rule (buyWare), through the cart ──
{ const keys = Object.keys(WARES) as WareKey[], k1 = keys[0], k2 = keys.find(k => WARES[k].product.id !== WARES[k1].product.id)!
  const p1 = WARES[k1].price, p2 = WARES[k2].price
  const purse = p1 * 2 + p2 * 3
  const bag0: Inv = give(newInv(), DEWL, purse).inv
  const st = (k: string): Step<Inv> => b => { const r = buyWare(b, k as WareKey); return r.ok ? { ok: true, s: r.inv } : { ok: false, why: r.why } }
  const good = checkoutCart(bag0, [{ id: k1, n: 2 }, { id: k2, n: 3 }], st)
  ok(good.ok && countOf(good.s, DEWL) === 0, `2 × ${k1} + 3 × ${k2} spends exactly ${purse} dewls`)
  ok(good.ok && countOf(good.s, WARES[k1].product.id) === 2 * WARES[k1].product.n && countOf(good.s, WARES[k2].product.id) === 3 * WARES[k2].product.n, 'and both wares land in the bag')
  const over = checkoutCart(bag0, [{ id: k1, n: 2 }, { id: k2, n: 4 }], st)
  ok(!over.ok && over.s === bag0 && countOf(bag0, DEWL) === purse && countOf(bag0, WARES[k1].product.id) === 0, 'over budget: nothing moved, not even the first line')
  ok(!over.ok && over.why === 'short' && over.at === k2, 'the refusal is the stall\'s own (short)') }

// ── dewls stack to 999 (M381); nothing else moved ──
ok(itemDef(DEWL).stack === 999, `a dewl stack is 999 (${itemDef(DEWL).stack})`)
{ const r = give(newInv(), DEWL, 999)
  ok(r.left === 0 && r.inv.slots.filter(s => s?.id === DEWL).length === 1, '999 dewls fill ONE slot')
  ok(give(r.inv, DEWL, 1).inv.slots.filter(s => s?.id === DEWL).length === 2, 'the 1000th starts a second') }
{ // an old save (dewls in 99s) loads as it was and tops up to 999
  const base = newInv(), free = base.slots.map((s, i) => (s ? -1 : i)).filter(i => i >= 0)
  const two = { ...base, slots: base.slots.map((s, i) => (i === free[0] ? { id: DEWL, n: 99 } : i === free[1] ? { id: DEWL, n: 51 } : s)) } as Inv
  ok(countOf(two, DEWL) === 150, 'a pre-M381 bag (99 + 51) still counts 150')
  ok(give(two, DEWL, 900).left === 0 && countOf(give(two, DEWL, 900).inv, DEWL) === 1050, 'and takes more into the old stacks') }
ok(Object.entries(OPEN_ITEMS).filter(([id, d]) => id !== DEWL && d.stack === 999).length === 0, 'only the dewl stacks to 999')

// ── no shop keeps the old 1 / 5 / All choice: every ShopGrid caller checks out a cart; the grid has no Buy 5 / Sell all left ──
{
  const grid = readFileSync('src/app/shimmer/open/shared/shop-grid.tsx', 'utf8')
  ok(!/buyN\(|data-shop-buy|sellAll|onBuy/.test(grid), 'the grid draws no Buy n / Sell all buttons and takes no onBuy')
  ok(/<QtyCounter/.test(grid) && /data-cart-add/.test(grid) && /data-checkout/.test(grid), 'the grid draws the counter, Add to basket and Pay (data hooks)')
  for (const f of ['business/shop-panel.tsx', 'business/supplier-panel.tsx', 'ather/use-folk-talk.tsx']) {
    const src = readFileSync(`src/app/shimmer/open/${f}`, 'utf8'), uses = src.split('<ShopGrid ').length - 1
    const buyers = (src.match(/<ShopGrid [^\n]*?(?:\n[^\n]*?){0,2}buy=\{/g) ?? []).length
    ok(!/<ShopGrid[^>]*onBuy=/.test(src) && !/repeatStep/.test(src), `${f}: no onBuy / no ×n repeat left`)
    ok(uses > 0 && (src.match(/ cart=\{cart\}/g) ?? []).length >= buyers, `${f}: every buying grid gets the cart (${uses} grids, ${buyers} buy)`)
  } }


// ── SIGNED labels (lark 12-03b MAIN, athernyx 7cc3b68): read the canon file, the build must carry its words ──
{
  const f = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-03b.md'
  if (existsSync(f)) {
    const rows = new Map<string, string>()
    for (const l of readFileSync(f, 'utf8').split('\n')) { const m = l.match(/^\| (S[1-7]) \|[^|]*\| `([^`]+)` \|/); if (m) rows.set(m[1], m[2]) }
    ok(rows.get('S1') === CART_LABEL.add && rows.get('S2') === CART_LABEL.checkout && rows.get('S3') === CART_LABEL.max && rows.get('S4') === CART_LABEL.cart
      && rows.get('S5') === CART_LABEL.total && rows.get('S6') === CART_LABEL.remove && rows.get('S7') === CART_LABEL.nothing('{why}'), `CART_LABEL = the signed S1-S7 MAIN strings (${[...rows.values()].join(' | ')})`)
  } else console.log('(canon file absent here: label pin skipped)')
}

// ── S7 why-variants W1-W4 (M381): each trigger maps onto its signed row, at the one place ──
const dw = (n: number) => `${n} ${n === 1 ? 'dewl' : 'dewls'}`, mk = (n: number) => `${n.toLocaleString()} Marks`
ok(coinWord(dw) === 'dewls' && coinWord(mk) === 'Marks', `coin word from the shop's own formatter (${coinWord(dw)}, ${coinWord(mk)})`)
ok(whyToast('Not enough on hand.', { coin: 'dewls', name: 'Salve', over: true }) === 'Not enough dewls for the Salve.', 'W1: purse short (dewls)')
ok(whyToast('It costs 90 Marks. You have 3.', { coin: 'Marks', name: 'Spike', over: true }) === 'Not enough Marks for the Spike.', 'W1: purse short (Marks, the shop rule words dropped)')
ok(whyToast('Your bag is full. Make room for the Salve.', { coin: 'dewls', name: 'Salve', over: false }) === 'Your bag is full.', 'W2: burrfolk full')
ok(whyToast('No room in the bag for the bundle.', { coin: 'Marks', name: 'B', over: false }) === 'Your bag is full.', 'W2: no room in the bag')
ok(whyToast('No room in the bag.', { coin: 'Marks', name: 'B', over: true }) === 'Your bag is full.', 'W2 wins over a short purse')
ok(whyToast('Not sold here.', { coin: 'Marks', name: 'B', over: false }) === 'Not sold here.', 'W3: not sold here')
ok(whyToast('Already yours.', { coin: 'Marks', name: 'B', over: false }) === 'Already yours.', 'an unmapped reason keeps the shop words')
ok(WHY_LABEL.empty === 'The basket is empty.', 'W4 string')
{
  const f = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-03b.md'
  if (existsSync(f)) {
    const w = new Map<string, string>()
    for (const l of readFileSync(f, 'utf8').split('\n')) { const m = l.match(/^\| (W[1-4]) \|[^|]*\| `([^`]+)`[^|]*\|/); if (m) w.set(m[1], m[2]) }
    ok(w.size === 4 && w.get('W1') === 'Not enough {coin} for the {name}.' && WHY_LABEL.short('{coin}', '{name}') === w.get('W1'), 'W1 = canon MAIN')
    ok(w.get('W2') === WHY_LABEL.full && w.get('W3') === WHY_LABEL.notSold && w.get('W4') === WHY_LABEL.empty, 'W2-W4 = canon MAIN')
  }
}

console.log(`shop-cart: ${passes} pass, ${fails} fail`)
if (fails) process.exit(1)
