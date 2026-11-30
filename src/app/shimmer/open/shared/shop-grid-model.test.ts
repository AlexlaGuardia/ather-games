// BETA M316: the shared shop panel's rules. Run: npx tsx src/app/shimmer/open/shared/shop-grid-model.test.ts
import { shortBy, needLabel, affordable, repeatStep, SHOP_LABEL } from './shop-grid-model'

let fails = 0, passes = 0
const ok = (c: boolean, m: string) => { if (c) passes++; else { fails++; console.error('FAIL', m) } }

ok(shortBy(30, 50) === 0, 'affordable = short 0')
ok(shortBy(30, 30) === 0, 'exactly enough = short 0')
ok(shortBy(50, 20) === 30, 'short by the difference')
ok(shortBy(50, 20.9) === 30, 'a fractional purse counts whole coins only')
ok(needLabel(12, n => `${n} dewls`) === '12 dewls short', 'need label uses the shop currency')
ok(affordable(10, 45, 5) === 4, '45 at 10 buys 4 of 5')
ok(affordable(10, 100, 5) === 5, 'rich buys all 5')
ok(affordable(10, 100, 5, 1) === 1, 'a one-of-a-kind caps at 1')
ok(affordable(10, 5, 5) === 0, 'poor buys none')
ok(affordable(0, 0, 3) === 3, 'free items are not divided by zero')

// repeatStep threads the state and stops at the first refusal
const step = (s: { coins: number; got: number }) => s.coins >= 10 ? { ok: true as const, s: { coins: s.coins - 10, got: s.got + 1 } } : { ok: false as const, why: 'short' }
{ const r = repeatStep({ coins: 35, got: 0 }, 5, step)
  ok(r.done === 3 && r.s.coins === 5 && r.s.got === 3 && r.why === 'short', `×5 with 35 = 3 buys then refused (${JSON.stringify(r)})`) }
{ const r = repeatStep({ coins: 100, got: 0 }, 5, step)
  ok(r.done === 5 && r.s.coins === 50 && r.why === null, '×5 with 100 = 5 buys') }
{ const r = repeatStep({ coins: 5, got: 0 }, 1, step)
  ok(r.done === 0 && r.s.coins === 5 && r.why === 'short', 'refused first = nothing changes') }
ok(SHOP_LABEL.buyN(5) === 'Buy 5' && SHOP_LABEL.buyN(1) === 'Buy 1' && SHOP_LABEL.sellN(1) === 'Sell 1', 'buy labels')

console.log(`shop-grid-model: ${passes} pass, ${fails} fail`)
if (fails) process.exit(1)
