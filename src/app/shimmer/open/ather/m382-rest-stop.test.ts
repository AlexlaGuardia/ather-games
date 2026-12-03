// BETA M382 THE REST STOP (RULED athernyx ca55677): every Burrfolk stall keeps a STANDING basic-potion shelf, the same
// everywhere, plus a few BONUS wares by the settlement's TRADE; dewls only; a stall NEVER buys back.
// npx tsx src/app/shimmer/open/ather/m382-rest-stop.test.ts
// Pins: the shelf is the D/C Health Salve + Mana Elixir at gradePrice; every settlement stall (11 of season 1 + 40 seasons
// re-drawn), every camp stall and Gleaner carry the whole shelf; a settlement stall = its trade's bonus table + the shelf
// (+ at most one folk row); every trade's table is 2-3 real bag items of that trade; all nine trades turn up; prices ordered;
// no sell / buy-back path exists anywhere on a stall; the camp's graded 4th row still turns over.
import { readFileSync } from 'node:fs'
import * as B from './burrfolk'
import { folkOf } from './settlement-folk'
import { folkTalk, ASK, type FolkTalkActs } from './folk-talk'
import { freshTrust } from './settlement-folk'
import { GLEANER_POST } from './gleaner'
import { newInv, give, countOf, itemDef, SLOTS, type Inv } from '../shared/inventory'
import { DEWL } from './dewl'
import type { Settlement } from './network'
let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log(`✗ ${m}`) } }
const X = B as unknown as Record<string, unknown>
const SHELF = (X.SHELF ?? []) as readonly B.WareKey[]
const BONUS = (X.TRADE_BONUS ?? {}) as Record<string, readonly B.WareKey[]>
const TRADES = (X.TRADES ?? []) as readonly string[]
const tradeOf = (X.settlementTrade ?? (() => undefined)) as (s: Settlement) => string | undefined
const W = B.WARES as Record<string, { trade: string; product: { id: string; n: number }; price: number }>

// ── canon: the ruling is there ──
const spec = readFileSync('/root/athernyx/CANON/game/shimmer-folds-settlements.md', 'utf8')
ok(/THE REST STOP \(RULED 2026-12-03/.test(spec) && /never buys back/.test(spec), 'canon: the rest stop is ruled, buy-only')
const canonTrades = [...spec.matchAll(/^\| \*\*([A-Za-z-]+)\*\* \|/gm)].map(m => m[1])
ok(canonTrades.length === 9, `canon: nine trades (${canonTrades.join(', ')})`)

// ── the standing shelf ──
ok(SHELF.length >= 3 && SHELF.length <= 6, `the shelf is a few wares (${SHELF.join()})`)
const shelfIds = SHELF.map(k => W[k]?.product.id)
ok(['potion:health:D', 'potion:health:C', 'potion:mana:D', 'potion:mana:C'].every(id => shelfIds.includes(id)), 'shelf = Health Salve D/C + Mana Elixir D/C')
ok(SHELF.every(k => /^potion:(health|mana):[DC]$/.test(W[k]?.product.id ?? '')), 'the shelf holds basic potions only, D and C (B is a trade bonus, A/S stay crafted)')
ok(SHELF.every(k => W[k].price === B.gradePrice(50, W[k].product.id.endsWith(':D') ? 'D' : 'C')), 'shelf prices = gradePrice (D 50, C 65)')

// ── the bonus tables ──
ok(TRADES.length === 9 && canonTrades.every(t => TRADES.some(k => W[BONUS[k]?.[0]]?.trade === t)), 'a bonus table for each of canon\'s nine trades')
for (const t of TRADES) {
  const rows = BONUS[t] ?? []
  ok(rows.length >= 2 && rows.length <= 3, `${t}: 2-3 bonus wares (${rows.join()})`)
  ok(rows.every(k => k in W && itemDef(W[k].product.id).name !== W[k].product.id && !!itemDef(W[k].product.id).icon), `${t}: every bonus ware is a real bag item (${rows.map(k => itemDef(W[k].product.id).name).join(', ')})`)
  ok(rows.every(k => W[k].trade === W[rows[0]].trade), `${t}: every bonus ware is that trade's (${W[rows[0]]?.trade})`)
  ok(rows.every(k => !SHELF.includes(k)), `${t}: no bonus ware repeats the shelf`)
}
ok(!Object.values(W).some(r => r.product.id === 'ather_crystal'), 'M281 s2: still no Ather Crystal')

// ── prices ordered ──
ok(Object.values(W).every(r => r.price >= 15 && r.price <= 100 && r.price % 5 === 0), 'every price inside 15..100 dewls, whole fives')
for (const p of ['health', 'mana']) {
  const pr = (['D', 'C', 'B'] as const).map(g => Object.values(W).find(r => r.product.id === `potion:${p}:${g}`)?.price ?? NaN)
  ok(pr[0] < pr[1] && pr[1] < pr[2], `${p}: D < C < B (${pr.join(' < ')})`)
}
ok(Object.values(W).filter(r => r.product.id === 'potion:health:B')[0]?.price === 80, 'Health Salve B 80')

// ── every settlement stall: the whole shelf + its trade's bonus (and at most one folk row) ──
const net = JSON.parse(readFileSync('public/open/wilds/network-s1.json', 'utf8')) as { season: number; settlements: Settlement[] }
const seen = new Set<string>()
let stalls = 0
for (let season = 1; season <= 40; season++) {
  for (const s0 of net.settlements) {
    const s = { ...s0, id: s0.id.replace(/^s\d+-/, `s${season}-`) }, b = B.burrfolkOf(s, season)!
    const t = tradeOf(s); if (t) seen.add(t)
    stalls++
    const bonus = t ? BONUS[t] ?? [] : []
    const extra = b.stock.filter(k => !SHELF.includes(k) && !bonus.includes(k))
    if (season <= 2 || !SHELF.every(k => b.stock.includes(k)) || !bonus.length || !bonus.every(k => b.stock.includes(k)) || extra.length > 1 || new Set(b.stock).size !== b.stock.length) {
      ok(SHELF.length > 0 && SHELF.every(k => b.stock.includes(k)), `${s.id} (${s.name}): the whole shelf`)
      ok(bonus.length > 0 && b.stock.slice(0, bonus.length).join() === bonus.join(), `${s.id} (${s.biome}, ${t}): its trade's bonus wares lead the stall (${b.stock.join()})`)
      ok(extra.length <= 1 && extra.every(k => Object.values(B.PROFESSION_STALL).includes(k)), `${s.id}: at most one more row, from its folk's trades (${extra.join()})`)
      ok(new Set(b.stock).size === b.stock.length, `${s.id}: no ware listed twice`)
    }
    ok(tradeOf(s) === tradeOf({ ...s }), `${s.id}: same trade every read`)
  }
}
ok(stalls === 40 * net.settlements.length, `stalls checked (${stalls})`)
ok(TRADES.length === 9 && TRADES.every(t => seen.has(t)), `all nine trades keep a settlement somewhere (${[...seen].join(', ')})`)
const s1Trades = new Set(net.settlements.map(s => tradeOf(s))); ok(s1Trades.size >= 3, `season 1 has several trades (${[...s1Trades].join(', ')})`)

// ── the camp and Gleaner are stalls too ──
for (const [k, p] of B.CAMP_POSTS.entries()) {
  const a = B.burrfolkOf(p, 1, [], 0)!, b2 = B.burrfolkOf(p, 1, [], B.STOCK_TICK_MS)!
  ok(SHELF.length > 0 && SHELF.every(w => a.stock.includes(w)), `camp stall ${k}: the whole shelf`)
  ok(a.stock.slice(0, 3).join() === B.CAMP_STOCK[k].join() && B.GRADED_PICKS.includes(a.stock[3]) && a.stock[3] !== b2.stock[3], `camp stall ${k}: standing rows + the graded 4th row still turn over (${a.stock[3]} -> ${b2.stock[3]})`)
}
const g = B.burrfolkOf(GLEANER_POST as Settlement, 1)!
ok(SHELF.length > 0 && SHELF.every(w => g.stock.includes(w)), 'Gleaner\'s stall: the whole shelf')

// ── buy-only: no path pays dewls out ──
ok(!Object.keys(B).some(k => /sell|buyback|buyBack|payout|refund/i.test(k)), `burrfolk exports no sell / buy-back (${Object.keys(B).filter(k => /sell/i.test(k)).join()})`)
const s0 = net.settlements[0], folk = folkOf(s0, net.season), b0 = B.burrfolkOf(s0, net.season, folk)!
const calls: string[] = []
const act: FolkTalkActs = { go: () => {}, give: () => calls.push('give'), recruit: () => calls.push('recruit'), bye: () => calls.push('bye'), buy: k => calls.push(`buy:${k}`) }
const stall = folkTalk({ folk, home: folk, trust: freshTrust(), have: () => 9, room: 9, burr: b0 }, { fid: b0.id, screen: 'stall' }, act)
ok(stall.options.length === b0.stock.length + 2 && !stall.options.some(o => /sell/i.test(o.label)), `stall screen = one buy per ware + Back + Leave, no Sell (${stall.options.length})`)
for (const o of stall.options) if (o.label !== ASK.back) o.pick()
ok(calls.every(c => c.startsWith('buy:') || c === 'bye') && calls.filter(c => c.startsWith('buy:')).length === b0.stock.length, 'every ware answer is a buy')
const bag = (d: number): Inv => give({ ...newInv(0), slots: Array(SLOTS).fill(null) } as Inv, DEWL, d).inv
let inv = bag(999), rnd = 7
const all = [...new Set([...SHELF, ...Object.values(BONUS).flat()])]
for (let i = 0; i < 300; i++) {
  rnd = (rnd * 1103515245 + 12345) % 2147483648
  const k = all[rnd % Math.max(1, all.length)], was = countOf(inv, DEWL)
  if (!k) break
  const r = B.buyWare(inv, k)
  if (r.ok) { ok(countOf(r.inv, DEWL) === was - W[k].price && countOf(r.inv, W[k].product.id) >= 1, `buy ${k}: exactly ${W[k].price} dewls out, the ware in`); inv = r.inv }
  else ok(countOf(inv, DEWL) === was, `refused ${k}: nothing moved`)
}
ok(all.length > 0 && countOf(inv, DEWL) < 999, 'the walk spent dewls and never gained any')

console.log(`${n - fails}/${n} m382 rest stop${fails ? ` · ${fails} FAILED` : ''}`)
process.exit(fails ? 1 : 0)
