// THE EXCHANGE'S 'SALE CLOSED' EVENT + WEND'S FIRST-SALE LINE (BETA M402 s7b): a placed SELL that fills fires the event once with
// what sold; a buy / a resting sell fires nothing; under the spine (act 7, finished or not) the FIRST sale plays wend.t7.sale
// once and the spine keeps it heard (round-trips parseSpine); no spine (the flag off: getSpine() = null) = silent.
//   npx tsx src/app/shimmer/open/ather/exchange-sale.test.ts
import { readFileSync } from 'node:fs'
import { saleOf, emitSale, onSale, EXCHANGE_SALE_EVENT, type Sale } from './exchange-sale'
import { wendSale, finishAtc } from './spine-atc'
import { spineAt, parseSpine, freshSpine, type Spine } from '../shared/spine'
import { WEND_LINES } from '../shared/spine-atc-lines'

let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log(`✗ ${m}`) } }

// ── saleOf: only a filled sell is a sale ───────────────────────────────────────────────────────────────────────────────
ok(saleOf('sell', 'blankstone', [{ n: 1, price: 4 }])?.n === 1, 'X a sell with one fill = a sale of 1')
const two = saleOf('sell', 'blankstone', [{ n: 2, price: 4 }, { n: 1, price: 5 }])
ok(!!two && two.item === 'blankstone' && two.n === 3 && two.marks === 13, 'X fills add up: 3 sold for 13 Marks (before the fee)')
ok(saleOf('buy', 'blankstone', [{ n: 1, price: 4 }]) === null, 'X a buy that fills is not a sale')
ok(saleOf('sell', 'blankstone', []) === null && saleOf('sell', 'blankstone', undefined) === null, 'X a sell that only rests is not a sale')
ok(saleOf('sell', 'blankstone', [{ n: 0, price: 4 }]) === null, 'X a zero fill is not a sale')

// ── the event: once per emit, carries what sold, unsubscribes ─────────────────────────────────────────────────────────
;(globalThis as any).window = new EventTarget()
const got: Sale[] = []
const off = onSale(s => got.push(s))
emitSale({ item: 'blankstone', n: 1, marks: 4 })
ok(got.length === 1 && got[0].item === 'blankstone' && got[0].n === 1, 'X one sale = one event, with the item and count')
emitSale({ item: 'reedfiber', n: 2, marks: 6 })
ok(got.length === 2 && got[1].item === 'reedfiber', 'X a second sale = a second event')
off(); emitSale({ item: 'blankstone', n: 1, marks: 4 })
ok(got.length === 2, 'X unsubscribed: no more events')
ok(EXCHANGE_SALE_EVENT === 'ather:exchange-sale', 'X event name')

// ── the panel fires it only after a placed order came back with fills (source read: one call, after the fills) ─────────
const panel = readFileSync(new URL('./exchange-hall-panel.tsx', import.meta.url), 'utf8')
ok((panel.match(/emitSale\(/g) ?? []).length === 1, 'X the panel emits in exactly one place')
ok(/const sale = saleOf\(o\.side, o\.item, r\.order\.fills\); if \(sale\) emitSale\(sale\)/.test(panel), 'X the panel emits from the placed order\'s fills')

// ── Wend's first-sale line: once, persisted, act 7 only, silent without the spine ──────────────────────────────────────
const act7 = spineAt(7), finished = finishAtc(act7)
const r1 = wendSale(finished)
ok(!!r1 && r1.line === WEND_LINES['wend.t7.sale'] && r1.line === 'Fair goods, fair Marks. Come again.', 'W first sale (spine finished at Wend): wend.t7.sale verbatim')
ok(!!r1 && r1.spine.sold && r1.spine.done && r1.spine.act === 7, 'W heard: sold set, the rest unchanged')
ok(wendSale(r1!.spine) === null, 'W second sale: silent')
const saved = parseSpine(JSON.parse(JSON.stringify(r1!.spine)))
ok(!!saved && saved.sold && wendSale(saved) === null, 'W heard survives a save + reload (parseSpine keeps sold)')
ok(parseSpine(JSON.parse(JSON.stringify(finished)))!.sold === false && freshSpine().sold === false, 'W an old save / a newborn: not heard yet')
ok(!!wendSale(act7), 'W act 7 not yet finished (sold at another counter): the first sale still plays')
ok(wendSale(spineAt(6)) === null && wendSale(freshSpine()) === null, 'W before act 7: silent')
ok(wendSale(null) === null, 'W no spine (flag off: getSpine() is null): silent')

// ── the page path end to end: a fake store, two sales -> one line ──────────────────────────────────────────────────────
let store: Spine | null = finished
const said: string[] = []
const off2 = onSale(() => { const r = wendSale(store); if (!r) return; store = r.spine; said.push(r.line) })
emitSale({ item: 'blankstone', n: 1, marks: 4 }); emitSale({ item: 'blankstone', n: 1, marks: 4 })
ok(said.length === 1 && said[0] === WEND_LINES['wend.t7.sale'], 'P two sales under the spine: the line once')
store = null; said.length = 0
emitSale({ item: 'blankstone', n: 1, marks: 4 })
ok(said.length === 0, 'P no flag: a sale says nothing')
off2()
const page = readFileSync(new URL('./page.tsx', import.meta.url), 'utf8')
ok(/onSale\(\(\) => \{ const r = wendSale\(getSpine\(\)\); if \(!r\) return; putSpine\(r\.spine\)/.test(page), 'P the page plays it from getSpine() and saves the spine')
ok(/say=\{wendSaid \? \{ name: counterName\(WEND\), line: wendSaid \} : null\}/.test(page), 'P the line shows inside the Exchange panel (the 3D bubble sits under its backdrop)')

console.log(`exchange-sale: ${n - fails}/${n}${fails ? ` (${fails} FAILED)` : ' ok'}`)
process.exit(fails ? 1 : 0)
