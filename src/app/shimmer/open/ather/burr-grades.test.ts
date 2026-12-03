// BETA M112 s3 (graded stock): the camp's graded rows + the stock tick. npx tsx src/app/shimmer/open/ather/burr-grades.test.ts
// Pins: grades priced in grade order (D < C < B, A/S never sold), every graded row a real graded bag item; each camp stall opens
// with a graded row and that row turns over on the stock tick (= one game day), same on every device; a buy moves exactly the
// price in dewls and the ware into the bag, and NO stall action ever adds dewls (no buy-back path exists: canon, dewls are mined).
import { WARES, CAMP_POSTS, CAMP_STOCK, GRADED_PICKS, STOCK_TICK_MS, stockTick, campStock, gradePrice, SOLD_GRADES, burrfolkOf, buyWare, isNewStock, sawStock, type WareKey } from './burrfolk'
import { GAME_DAY_MS } from './nodes'
import { gradeOf } from './alchemy-set'
import { parseDishGrade } from './cooking'
import { newInv, give, countOf, itemDef, type Inv } from '../shared/inventory'
import { DEWL } from './dewl'
let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log(`✗ ${m}`) } }
const gradeOfWare = (k: WareKey) => { const id = WARES[k].product.id; return gradeOf(id) ?? parseDishGrade(id)?.grade ?? (id.startsWith('dish:') ? null : 'D') }

// ── grades priced in order ──
ok(SOLD_GRADES.join() === 'D,C,B', 'the stalls sell D, C and B only (A and S stay crafted)')
for (const base of ['apothecary', 'brewer', 'cook'] as const) {
  const rows = (Object.keys(WARES) as WareKey[]).filter(k => WARES[k].trade === WARES[base].trade)
  const byG = SOLD_GRADES.map(g => rows.find(k => gradeOfWare(k) === g))
  ok(byG.every(Boolean), `${base}: one row per sold grade (${rows.join()})`)
  const prices = byG.map(k => k ? WARES[k].price : NaN)
  ok(prices[0] < prices[1] && prices[1] < prices[2], `${base}: priced in grade order ${prices.join(' < ')}`)
  ok(prices.every((p, i) => p === gradePrice(WARES[base].price, SOLD_GRADES[i])), `${base}: each price = gradePrice(base)`)
  ok(prices.every(p => p >= 15 && p <= 100 && p % 5 === 0), `${base}: inside Alex's 15 to 100, whole fives`)
  for (const k of byG) if (k) ok(itemDef(WARES[k].product.id).icon !== '' && itemDef(WARES[k].product.id).name.startsWith(itemDef(WARES[base].product.id).name.split(' · ')[0]), `${k}: a real graded bag item (${itemDef(WARES[k].product.id).name})`)
}
ok(gradePrice(50, 'D') === 50 && gradePrice(50, 'C') === 65 && gradePrice(50, 'B') === 80 && gradePrice(30, 'C') === 40 && gradePrice(30, 'B') === 50, 'gradePrice: +30% a grade, to the nearest 5')

// ── the stock tick ──
ok(STOCK_TICK_MS === GAME_DAY_MS, 'the stock turns over once a game day')
ok(stockTick(0) === 0 && stockTick(STOCK_TICK_MS - 1) === 0 && stockTick(STOCK_TICK_MS) === 1, 'stockTick floors on the game day')
ok(GRADED_PICKS.every(k => k in WARES && gradeOfWare(k) !== 'D'), 'every graded pick is a C/B ware')
const T0 = 1_800_000_000_000
for (const [k, p] of CAMP_POSTS.entries()) {
  const a = burrfolkOf(p, 1, [], T0)!, a2 = burrfolkOf(p, 2, [], T0 + 1000)!, b = burrfolkOf(p, 1, [], T0 + STOCK_TICK_MS)!
  ok(a.stock.slice(0, 3).join() === CAMP_STOCK[k].join(), `camp stall ${k}: its three standing rows stay`)
  ok(a.stock.length === 4 && GRADED_PICKS.includes(a.stock[3]), `camp stall ${k}: opens with a graded row (${a.stock[3]})`)
  ok(a.stock.join() === a2.stock.join(), `camp stall ${k}: same stock inside one tick, any season (every device sees one stall)`)
  ok(a.stock.join() !== b.stock.join(), `camp stall ${k}: the next tick brings new stock`)
  ok(isNewStock(sawStock({}, a), b) && !isNewStock(sawStock({}, a), a2), `camp stall ${k}: the newstock bark fires after a tick, not before`)
}
for (let t = 0; t < 12; t++) {
  const picks = CAMP_POSTS.map((_, k) => campStock(k, t)[3])
  ok(new Set(picks).size === picks.length, `tick ${t}: the three stalls show three different graded rows`)
}
const seenAll = new Set(Array.from({ length: GRADED_PICKS.length }, (_, t) => campStock(0, t)[3]))
ok(seenAll.size === GRADED_PICKS.length, 'over a full turn every graded pick comes round')

// ── buys move dewls + bag exactly; nothing a stall does can mint dewls ──
const rich = (): Inv => give(newInv(0), DEWL, 500).inv
for (const k of Object.keys(WARES) as WareKey[]) {
  const r = buyWare(rich(), k)
  ok(r.ok && countOf(r.inv, DEWL) === 500 - WARES[k].price && countOf(r.inv, WARES[k].product.id) === WARES[k].product.n, `${k}: buy = -${WARES[k].price} dewls, +1 ${WARES[k].product.id}`)
  const short = buyWare(give(newInv(0), DEWL, WARES[k].price - 1).inv, k)
  ok(!short.ok && short.why === 'short', `${k}: one dewl short is refused`)
}
{ // a long random walk of buys over every stall and tick: dewls only ever fall, by exactly the sum of the prices paid
  let inv = rich(), paid = 0, seed = 7
  for (let i = 0; i < 400; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff
    const k = campStock(seed % 3, seed % 17)[seed % 4], before = countOf(inv, DEWL), r = buyWare(inv, k)
    if (r.ok) { inv = r.inv; paid += WARES[k].price }
    ok(countOf(inv, DEWL) <= before, `walk ${i}: dewls never rise`)
  }
  ok(countOf(inv, DEWL) === 500 - paid, `walk: dewls fell by exactly what was paid (${paid})`)
}
console.log(fails ? `FAIL ${fails}/${n}` : `PASS ${n}/${n}`); process.exit(fails ? 1 : 0)
