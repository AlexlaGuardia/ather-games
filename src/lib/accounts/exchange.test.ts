// Grand Exchange book oracle (BETA M228 s1) — run: npx tsx src/lib/accounts/exchange.test.ts
import { unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { _openAt, upsertGoogleAccount, claimUsername, deleteAccount } from './db'
import * as X from './exchange'
import * as P from './purse'
import { PURSE_SOURCE } from '../purse-mirror'
import { accountsDb } from './db'
import { CLAIM_MARKS, CLERK_ID, CLERK_NAME, CLERK_ITEMS, CLERK_DEFAULT, SEED_PRICE, WEEK_MS, clerkQuote, medianPrice, readDial } from '@/app/shimmer/open/ather/exchange-market'
import { checkOrder, feeOf, sortBook, searchBook, MAX_OPEN, EXCHANGE_FEE, type BookRow } from '@/app/shimmer/open/ather/exchange-rules'
import { LINGSTON, attendantAt, attendantSpots, toWorld, toLocal, ATTENDANT_X, COUNTER, onLingston } from '@/app/shimmer/open/ather/lingston'

let failures = 0, passes = 0
const ok = (c: boolean, label: string) => { if (c) passes++; else { failures++; console.log(`  FAIL  ${label}`) } }

// ── rules ──
ok(EXCHANGE_FEE === 0.02 && feeOf(10, 50) === 10 && feeOf(1, 3) === 1 && feeOf(0, 9) === 0, 'fee: 2% of a sale, at least 1 Mark')
ok(checkOrder({ side: 'sell', item: 'goldwood_plank', n: 5, price: 12 }).ok, 'a plain goods order is fine')
ok(!checkOrder({ side: 'gift', item: 'goldwood_plank', n: 5, price: 12 }).ok, 'side must be buy or sell')
ok(!checkOrder({ side: 'buy', item: 'repeater', n: 1, price: 12 }).ok && !checkOrder({ side: 'buy', item: 'spirit_x', n: 1, price: 1 }).ok, 'guns / spirits are not goods')
ok(!checkOrder({ side: 'buy', item: 'Bad Id!', n: 1, price: 1 }).ok, 'an id that is not a bag id is refused')
ok(!checkOrder({ side: 'buy', item: 'moonkoi', n: 0, price: 1 }).ok && !checkOrder({ side: 'buy', item: 'moonkoi', n: 1.5, price: 1 }).ok && !checkOrder({ side: 'buy', item: 'moonkoi', n: 1, price: 0 }).ok, 'whole counts and prices only')
ok(!checkOrder({ side: 'buy', item: 'moonkoi', n: 1, price: 1 }, MAX_OPEN).ok, `at most ${MAX_OPEN} open orders`)
const R = (o: Partial<BookRow>): BookRow => ({ order_id: 'a', side: 'sell', item: 'moonkoi', n: 1, price: 1, who: 'x', mine: false, at: 0, ...o })
const s = sortBook([R({ order_id: 'b1', side: 'buy', price: 5 }), R({ order_id: 's2', price: 9 }), R({ order_id: 'b2', side: 'buy', price: 8 }), R({ order_id: 's1', price: 3 })])
ok(s.map(r => r.order_id).join() === 's1,s2,b2,b1', `book order: sells cheapest first, buys dearest first (${s.map(r => r.order_id)})`)
const nm = (id: string) => ({ moonkoi: 'Moonkoi', goldwood_plank: 'Goldwood Plank' } as Record<string, string>)[id] ?? id
ok(searchBook([R({ item: 'goldwood_plank' }), R({ item: 'moonkoi' })], 'gold plank', nm).length === 1 && searchBook([R({}), R({})], '', nm).length === 2, 'search: every word of the query, by id or name')

// ── the hall's counter ──
const back = toLocal(toWorld(3, -7).x, toWorld(3, -7).z)
ok(Math.abs(back.x - 3) < 1e-9 && Math.abs(back.z + 7) < 1e-9, 'the square frame round-trips')
const front = toWorld(ATTENDANT_X[1], COUNTER.z + 1.2), behind = toWorld(ATTENDANT_X[1], COUNTER.z - 2), far = toWorld(0, 12)
ok(attendantAt(front.x, front.z) === 1, 'a keeper in front of the middle attendant speaks to them')
ok(attendantAt(behind.x, behind.z) === -1 && attendantAt(far.x, far.z) === -1, 'not from behind the counter, not from across the square')
// M383 s1 (282eb759, 12-03): Lingston is the ATC's 300 m square and BENJI keeps the counter (spot 3); M385 s5 (7e09257d): WEND is spot 4.
// Still three Moglin attendants; the counter has 5 spots; 80 m off is now inside the square, 250 m off is not
ok(ATTENDANT_X.length === 3 && attendantSpots().length === 5 && attendantSpots().map(a => a.i).join() === '0,1,2,3,4' && onLingston(LINGSTON.x, LINGSTON.z) && onLingston(LINGSTON.x + 80, LINGSTON.z) && !onLingston(LINGSTON.x + 250, LINGSTON.z) && !onLingston(LINGSTON.x, LINGSTON.z - 250), 'three attendants + Benji + Wend at the counter; the square names itself')

// ── the book ──
const path = join(tmpdir(), `exchange-${process.pid}.db`)
_openAt(path)
// M374: a buy order's Marks come out of the server purse, so every test keeper starts with a funded purse (POUR_CAP)
const mk = (name: string, fund = P.POUR_CAP) => { const a = upsertGoogleAccount(`g-${name}`, null, null); claimUsername(a.user_id, name); P.migrate(a.user_id, P.LEDGER_POUR_SOURCE, fund); return a.user_id }   // M375: a test keeper's ledger has poured (its fund)
const [a, b] = ['seller_a', 'buyer_b'].map(n0 => mk(n0))
const p1 = X.placeOrder(a, { side: 'sell', item: 'moonkoi', n: 3, price: 40 }, 1000)
const p2 = X.placeOrder(b, { side: 'buy', item: 'goldwood_plank', n: 20, price: 6 }, 2000)
ok(p1.ok && p2.ok, 'two keepers post a sell and a buy')
const seenByB = X.listBook(b)
ok(seenByB.length === 2 && seenByB.some(r => r.item === 'moonkoi' && r.who === 'seller_a' && !r.mine) && seenByB.some(r => r.item === 'goldwood_plank' && r.mine), "B sees A's sell (not B's) and B's own buy in the ONE book")
ok(X.listBook(null).length === 2 && X.listBook(null).every(r => !r.mine), 'signed out reads the same book, nothing is theirs')
ok(!X.placeOrder(a, { side: 'sell', item: 'repeater', n: 1, price: 1 }).ok, 'the server refuses non-goods too')
const id1 = p1.ok ? p1.value.order_id : ''
ok(!X.cancelOrder(b, id1).ok, "B cannot cancel A's order")
const c1 = X.cancelOrder(a, id1)
ok(c1.ok && c1.value.n === 3 && c1.value.item === 'moonkoi' && !X.cancelOrder(a, id1).ok, 'A cancels once (answers the order for the refund), never twice')
for (let i = 0; i < MAX_OPEN; i++) X.placeOrder(a, { side: 'buy', item: 'moonkoi', n: 1, price: 1 })
ok(!X.placeOrder(a, { side: 'buy', item: 'moonkoi', n: 1, price: 1 }).ok && X.openCount(a) === MAX_OPEN, 'the open-order cap holds on the server')
deleteAccount(a)
ok(X.listBook(null).length === 1, "a deleted account's orders leave the book")

// ── M228b: orders FILL, the claim box, the guide price + stats, the Co. clerks ──
const T = Date.UTC(2026, 10, 27, 12)
const [c, e, f] = ['fill_c', 'fill_e', 'fill_f'].map(n0 => mk(n0))
const cs = X.placeOrder(c, { side: 'sell', item: 'moonkoi', n: 10, price: 30 }, T)
const db1 = X.placeOrder(e, { side: 'buy', item: 'moonkoi', n: 4, price: 35 }, T + 1)
ok(cs.ok && cs.value.fills.length === 0 && cs.value.n === 10, 'a sell with nothing across rests whole')
ok(db1.ok && db1.value.fills.length === 1 && db1.value.fills[0].n === 4 && db1.value.fills[0].price === 30 && db1.value.n === 0, `a crossing buy fills at the RESTING price (${db1.ok ? JSON.stringify(db1.value.fills) : ''})`)
const fillRows = () => Number((accountsDb().prepare("SELECT COUNT(*) AS c FROM exchange_fills WHERE item = 'moonkoi'").get() as { c: number }).c)
ok(fillRows() === 1, 'two crossing orders fill ONCE (one fill row)')
ok(X.listBook(null).filter(r => r.item === 'moonkoi').map(r => `${r.side}${r.n}`).join() === 'sell6', 'the sell rests with what is left; the filled buy is gone')
ok(X.listClaims(e).moonkoi === 4 && X.listClaims(e)[CLAIM_MARKS] === 4 * 5, "the buyer's claim: the goods + the Marks held above the fill price")
ok(X.listClaims(c)[CLAIM_MARKS] === 4 * 30 - feeOf(4, 30) && !X.listClaims(c).moonkoi, "the seller's claim: the Marks less the 2% fee")
const tk = X.takeClaim(e, 'moonkoi', 3)
ok(tk.ok && tk.value.n === 3 && X.listClaims(e).moonkoi === 1, 'claim part of a claim')
const tk2 = X.takeClaim(e, 'moonkoi'), tk3 = X.takeClaim(e, 'moonkoi')
ok(tk2.ok && tk2.value.n === 1 && !tk3.ok && !X.listClaims(e).moonkoi, 'claim the rest once, never twice')
ok(!X.takeClaim(f, CLAIM_MARKS).ok, "nothing to claim for a keeper with no fills (and nobody claims another's)")
const db2 = X.placeOrder(e, { side: 'buy', item: 'moonkoi', n: 10, price: 30 }, T + 2)
ok(db2.ok && db2.value.fills.length === 1 && db2.value.fills[0].n === 6 && db2.value.n === 4 && fillRows() === 2, 'partial fill: the buy takes the 6 left and rests with 4')
// oldest first at one price, best price first across prices
X.placeOrder(f, { side: 'sell', item: 'glowfin', n: 2, price: 50 }, T + 10)
X.placeOrder(c, { side: 'sell', item: 'glowfin', n: 2, price: 40 }, T + 11)
X.placeOrder(e, { side: 'sell', item: 'glowfin', n: 2, price: 40 }, T + 12)
const pick = X.placeOrder(f, { side: 'buy', item: 'glowfin', n: 3, price: 60 }, T + 13)
ok(pick.ok && pick.value.fills.map(x => `${x.seller === c ? 'c' : x.seller === e ? 'e' : 'f'}${x.n}@${x.price}`).join() === 'c2@40,e1@40', `best price first, then oldest; never against your own order (${pick.ok ? pick.value.fills.map(x => x.n + '@' + x.price) : ''})`)
const self = X.placeOrder(c, { side: 'buy', item: 'moonkoi', n: 1, price: 99 }, T + 14)
ok(self.ok && self.value.fills.length === 0, 'a keeper never fills against their own order')
// guide + stats
const m = X.marketOf('moonkoi', T + 100)
ok(m.stats !== null && m.stats.high === 30 && m.stats.low === 30 && m.stats.last === 30 && m.stats.volume === 10 && m.guide === 30, `7-day stats + guide from fills (${JSON.stringify(m)})`)
ok(X.marketOf('moonkoi', T + WEEK_MS + 100).stats === null, 'a fill older than 7 days leaves the stats')
ok(X.marketOf('goldwood_plank', T).guide === SEED_PRICE.goldwood_plank && X.marketOf('goldwood_plank', T).stats === null, 'no fills: the seed price, empty stats')
ok(X.marketOf('pearlshell', T).guide === null, 'no fills, no seed: no guide')
ok(medianPrice([{ n: 1, price: 10, at: T }, { n: 1, price: 50, at: T }, { n: 1, price: 20, at: T }], T) === 20 && medianPrice([{ n: 1, price: 10, at: T }, { n: 1, price: 20, at: T }], T) === 10, 'median (lower middle on an even count)')
const qq = clerkQuote('goldwood_plank', 1_000_000, 0.1)
ok(qq !== null && qq.sell <= Math.ceil(SEED_PRICE.goldwood_plank * 2 * 1.1) && qq.buy <= SEED_PRICE.goldwood_plank * 2, 'a silly guide cannot drag the clerks past twice the seed')
ok(readDial({ clerks: 'off' }).on === false && readDial({}).on === true && readDial({ clerk_lot: '9999' }).lot === 50, 'the dial: the switch + clamped numbers')

// the clerks
X.setConfig('clerks', 'on'); X.setConfig('clerk_day_marks_keeper', '300'); X._resetTick()
const t1 = X.tickClerks(T, true)
const clerkRows = () => X.listBook(null).filter(r => r.who === CLERK_NAME)
ok(t1.placed === CLERK_ITEMS.length * 2 && clerkRows().length === CLERK_ITEMS.length * 2 && CLERK_ITEMS.length >= 8, `a clerk buy + sell on every basic good (${clerkRows().length})`)
ok(clerkRows().every(r => r.n === CLERK_DEFAULT.lot && !r.mine), 'clerk orders are small lots, shown as Co. clerk')
const qb = clerkQuote('blankstone', SEED_PRICE.blankstone, CLERK_DEFAULT.spread)!
ok(clerkRows().some(r => r.item === 'blankstone' && r.side === 'buy' && r.price === qb.buy) && clerkRows().some(r => r.item === 'blankstone' && r.side === 'sell' && r.price === qb.sell) && qb.buy < SEED_PRICE.blankstone && qb.sell > SEED_PRICE.blankstone, 'they buy below and sell above the guide')
ok(X.tickClerks(T + 1000, true).placed === 0, 'a tick with nothing moved changes nothing')
const sc = X.placeOrder(f, { side: 'sell', item: 'blankstone', n: 3, price: 1 }, T + 2000)
ok(sc.ok && sc.value.fills.length === 1 && sc.value.fills[0].price === qb.buy && sc.value.fills[0].buyer === CLERK_ID, "a keeper's sell fills a clerk buy at the clerk's price")
const fClaim = X.listClaims(f)[CLAIM_MARKS] ?? 0
ok(fClaim >= 3 * qb.buy - feeOf(3, qb.buy), 'and the Marks land in the claim box')
const bm = X.marketOf('blankstone', T + 2500)
ok(bm.stats?.last === qb.buy && bm.guide === SEED_PRICE.blankstone, `a clerk fill shows in the stats but never moves the guide (${JSON.stringify(bm)})`)
ok(X.tickClerks(T + 2600, true).placed === 1, 'so the clerks refresh only the lot that filled, at the same quote')
// FARM CAP: one keeper sells to the clerks all day; they pay at most clerk_day_marks_keeper
const g = mk('farm_g')
let farmed = 0
for (let i = 0; i < 40; i++) {
  X.tickClerks(T + 3000 + i * 100, true)
  const r = X.placeOrder(g, { side: 'sell', item: 'raw_mana_shard', n: 5, price: 1 }, T + 3000 + i * 100 + 1)
  if (r.ok) { farmed += r.value.fills.filter(x => x.buyer === CLERK_ID).reduce((s2, x) => s2 + x.n * x.price, 0); if (r.value.n > 0) X.cancelOrder(g, r.value.order_id) }
}
ok(farmed > 0 && farmed <= 300, `the farm cap: one keeper takes at most 300 Marks a day from the clerks (${farmed})`)
const h = mk('farm_h')
const rh = X.placeOrder(h, { side: 'sell', item: 'raw_mana_shard', n: 5, price: 1 }, T + 9000)
ok(rh.ok && rh.value.fills.some(x => x.buyer === CLERK_ID), 'another keeper can still sell to them')
X.setConfig('clerk_day_units', '0'); X.tickClerks(T + 9500, true)
ok(!clerkRows().some(r => r.side === 'buy'), 'with the day cap spent, the clerks post no buys')
X.setConfig('clerk_day_units', '60'); X.tickClerks(T + 86_400_000, true)
ok(clerkRows().some(r => r.side === 'buy'), 'a new day, the clerks buy again')
X.setConfig('clerks', 'off')
const off = X.tickClerks(T + 86_400_000 + 10, true)
ok(off.removed > 0 && clerkRows().length === 0, 'the switch off: no clerk orders at all')
ok(!X.placeOrder(CLERK_ID, { side: 'sell', item: 'blankstone', n: 1, price: 1 }).ok, 'nobody posts as a clerk through placeOrder')
// ── M373: a Marks claim is credited to the PURSE on the server, in the claim's own transaction (never the client's capped move) ──
{
  const [sg, bh] = ['m373_seller', 'm373_buyer'].map(n0 => mk(n0))
  const price = 918_368, net = price - feeOf(1, price)          // a sale whose Marks pass MOVE_CREDIT_CAP (750k)
  ok(net > P.MOVE_CREDIT_CAP && net === 900_001, `the test sale pays the seller past the move cap (${net})`)
  P.move(bh, 0)
  const anomaliesBefore = P.anomalies(sg).length
  ok(X.placeOrder(sg, { side: 'sell', item: 'moonkoi', n: 1, price }, T + 50).ok && X.placeOrder(bh, { side: 'buy', item: 'moonkoi', n: 1, price }, T + 51).ok, 'list an item, buy it')
  ok(X.listClaims(sg)[CLAIM_MARKS] === net, 'the sale waits in the seller\'s claim box')
  const before = P.getPurse(sg).marks
  const c1 = X.takeClaim(sg, CLAIM_MARKS)
  ok(c1.ok && c1.value.n === net && c1.value.marks === before + net, `the claim lands in the purse IN FULL, unclamped (${c1.ok ? JSON.stringify(c1.value) : ''})`)
  ok(P.getPurse(sg).marks === before + net, 'the purse reads the credit')
  ok(P.anomalies(sg).length === anomaliesBefore, 'no purse_anomalies row for a claim (it is not a client move)')
  const hourRows = Number((accountsDb().prepare('SELECT COUNT(*) AS c FROM purse_moves WHERE user_id = ?').get(sg) as { c: number }).c)
  ok(hourRows === 0, 'a claim does not spend the hour budget of the client move')
  const c2 = X.takeClaim(sg, CLAIM_MARKS)
  ok(!c2.ok && P.getPurse(sg).marks === before + net, 'a second claim is refused and credits nothing')
  ok(!X.takeClaim(bh, CLAIM_MARKS).ok && !X.takeClaim(sg, 'no_such_sale').ok, 'a claim with no sale behind it is refused')
  const pb = P.getPurse(bh).marks
  ok(X.takeClaim(bh, 'moonkoi').ok && P.getPurse(bh).marks === pb, 'a GOODS claim does not touch the purse')
  // a partial Marks claim credits exactly what it took
  X.placeOrder(sg, { side: 'sell', item: 'moonkoi', n: 1, price: 1000 }, T + 60); X.placeOrder(bh, { side: 'buy', item: 'moonkoi', n: 1, price: 1000 }, T + 61)
  const m0 = P.getPurse(sg).marks, have = X.listClaims(sg)[CLAIM_MARKS]
  const part = X.takeClaim(sg, CLAIM_MARKS, 300), rest = X.takeClaim(sg, CLAIM_MARKS)
  ok(part.ok && rest.ok && part.value.n === 300 && rest.value.n === have - 300 && P.getPurse(sg).marks === m0 + have, 'a part claim then the rest: the purse gets the sale exactly once')
  // a failure inside the transaction rolls the claim back too (all or nothing)
  X.placeOrder(sg, { side: 'sell', item: 'moonkoi', n: 1, price: 500 }, T + 70); X.placeOrder(bh, { side: 'buy', item: 'moonkoi', n: 1, price: 500 }, T + 71)
  const held = X.listClaims(sg)[CLAIM_MARKS], m1 = P.getPurse(sg).marks
  accountsDb().exec('DROP TABLE purses')
  let threw = false
  try { X.takeClaim(sg, CLAIM_MARKS) } catch { threw = true }
  ok(threw && X.listClaims(sg)[CLAIM_MARKS] === held, 'a purse that cannot be credited keeps the claim in the box (one transaction)')
  accountsDb().exec('CREATE TABLE purses (user_id TEXT PRIMARY KEY, marks INTEGER NOT NULL DEFAULT 0 CHECK (marks >= 0), updated_at INTEGER NOT NULL)')
  void m1
}
// ── M374: a BUY order's Marks are held by the SERVER: debited from the purse with the order, credited back with the cancel ──
{
  const [bx, sx] = [mk('m374_buyer', 0), mk('m374_seller')]
  P.migrate(bx, 'keeper:m374', 1_000_000)
  const movesOf = (u: string) => Number((accountsDb().prepare('SELECT COUNT(*) AS c FROM purse_moves WHERE user_id = ?').get(u) as { c: number }).c)
  const mine = () => X.listBook(bx).filter(r => r.mine)
  const big = X.placeOrder(bx, { side: 'buy', item: 'pearlshell', n: 900, price: 1000 }, T + 200)
  ok(big.ok && big.value.n === 900 && big.value.marks === 100_000 && P.getPurse(bx).marks === 100_000, `a 900k buy takes 900k from the purse, ONCE, with the order (${big.ok ? big.value.marks : (big as { error: string }).error})`)
  const short = X.placeOrder(bx, { side: 'buy', item: 'pearlshell', n: 200, price: 1000 }, T + 201)
  ok(!short.ok && P.getPurse(bx).marks === 100_000 && mine().length === 1, 'a buy the purse cannot cover is refused and changes nothing')
  ok(!short.ok && /200,000 Marks/.test(short.error) && /100,000/.test(short.error), `the refusal names what it holds and what you have (${!short.ok ? short.error : ''})`)
  const sl = X.placeOrder(sx, { side: 'sell', item: 'glowfin', n: 1, price: 5 }, T + 202)
  ok(sl.ok && sl.value.marks === undefined && P.getPurse(sx).marks === P.POUR_CAP, 'a SELL order does not touch the purse')
  const an0 = P.anomalies(bx).length
  const cx = X.cancelOrder(bx, big.ok ? big.value.order_id : '')
  ok(cx.ok && cx.value.n === 900 && cx.value.marks === 1_000_000 && P.getPurse(bx).marks === 1_000_000, `cancelling the 900k buy hands back ALL 900k, unclamped (${cx.ok ? cx.value.marks : ''})`)
  ok(P.anomalies(bx).length === an0 && movesOf(bx) === 0, 'not an anomaly, no purse_moves row (no hour budget spent)')
  ok(!X.cancelOrder(bx, big.ok ? big.value.order_id : '').ok && P.getPurse(bx).marks === 1_000_000, 'a second cancel is refused and refunds nothing')
  ok(!X.cancelOrder(sx, (X.placeOrder(bx, { side: 'buy', item: 'pearlshell', n: 1, price: 7 }, T + 203) as { value: { order_id: string } }).value.order_id).ok && P.getPurse(bx).marks === 1_000_000 - 7 && P.getPurse(sx).marks === P.POUR_CAP, "nobody cancels (or is refunded for) another keeper's buy")
  const sc2 = X.cancelOrder(sx, sl.ok ? sl.value.order_id : '')
  ok(sc2.ok && sc2.value.marks === undefined && P.getPurse(sx).marks === P.POUR_CAP, 'cancelling a SELL refunds no Marks')
  for (const r of mine()) X.cancelOrder(bx, r.order_id)
  ok(P.getPurse(bx).marks === 1_000_000, 'every cancel squares the purse')
  // partial fill: the filled part pays the seller, the part above the fill price waits in the claim box, the REMAINDER comes back on cancel
  X.placeOrder(sx, { side: 'sell', item: 'pearlshell', n: 300, price: 800 }, T + 210)
  const pb2 = X.placeOrder(bx, { side: 'buy', item: 'pearlshell', n: 500, price: 1000 }, T + 211)
  ok(pb2.ok && pb2.value.n === 200 && pb2.value.marks === 500_000, `a 500 buy fills 300 and rests 200; the purse paid 500k once (${pb2.ok ? JSON.stringify({ n: pb2.value.n, m: pb2.value.marks }) : ''})`)
  ok(X.listClaims(bx)[CLAIM_MARKS] === 300 * 200 && X.listClaims(bx).pearlshell === 300, 'the filled part: goods + the 200/each held above the fill price wait in the claim box')
  const rest = X.cancelOrder(bx, pb2.ok ? pb2.value.order_id : '')
  ok(rest.ok && rest.value.n === 200 && rest.value.marks === 700_000, `cancelling the rest hands back only the 200 x 1000 still held (${rest.ok ? rest.value.marks : ''})`)
  ok(P.getPurse(bx).marks + X.listClaims(bx)[CLAIM_MARKS] + 300 * 800 === 1_000_000, 'nothing made, nothing lost: purse + claim + what was paid = the 1M it started with')
  // all or nothing: a failure inside either transaction leaves the purse (and the book) as they were
  accountsDb().exec("CREATE TEMP TRIGGER m374_no_order BEFORE INSERT ON exchange_orders BEGIN SELECT RAISE(ABORT, 'm374'); END")
  const pre = P.getPurse(bx).marks
  let threw = false
  try { X.placeOrder(bx, { side: 'buy', item: 'pearlshell', n: 10, price: 1000 }, T + 220) } catch { threw = true }
  accountsDb().exec('DROP TRIGGER m374_no_order')
  ok(threw && P.getPurse(bx).marks === pre && mine().length === 0, 'an order that cannot be posted rolls its debit back (purse untouched)')
  const keep = X.placeOrder(bx, { side: 'buy', item: 'pearlshell', n: 10, price: 1000 }, T + 221)
  const pre2 = P.getPurse(bx).marks
  accountsDb().exec("CREATE TEMP TRIGGER m374_no_credit BEFORE UPDATE ON purses BEGIN SELECT RAISE(ABORT, 'm374'); END")
  threw = false
  try { X.cancelOrder(bx, keep.ok ? keep.value.order_id : '') } catch { threw = true }
  accountsDb().exec('DROP TRIGGER m374_no_credit')
  ok(threw && P.getPurse(bx).marks === pre2 && mine().length === 1, 'a cancel whose refund cannot land keeps the order on the book (one transaction)')
  const fin = X.cancelOrder(bx, keep.ok ? keep.value.order_id : '')
  ok(fin.ok && fin.value.marks === pre2 + 10_000, 'and cancels cleanly once it can')
}
// ── M375: the exchange's server-side Marks wait for the keeper's ledger pour (keeper:ledger), so a ledger poured AFTER a buy/claim
// cannot count the same Marks twice ──
{
  ok(P.LEDGER_POUR_SOURCE === PURSE_SOURCE, 'the gate reads the very source the client mirror pours under')
  const ua = upsertGoogleAccount('g-m375_unpoured', null, null); claimUsername(ua.user_id, 'm375_unpoured')
  const u = ua.user_id, sv = mk('m375_seller')
  P.migrate(u, 'magi:local', 500)                                   // Marks in the purse from ELSEWHERE (the old Magi purse), no ledger pour
  const pre = P.getPurse(u).marks
  const nb = X.placeOrder(u, { side: 'buy', item: 'pearlshell', n: 1, price: 100 }, T + 300)
  ok(!nb.ok && nb.error === X.NOT_POURED, `an unpoured keeper's buy is refused (${!nb.ok ? nb.error : 'placed'})`)
  ok(P.getPurse(u).marks === pre && !X.listBook(u).some(r => r.mine), 'and nothing changed: no debit, no order on the book')
  // a sell is not gated (its proceeds wait in the claim box), and its Marks claim is
  X.placeOrder(sv, { side: 'buy', item: 'm375_reed', n: 2, price: 50 }, T + 301)
  const us = X.placeOrder(u, { side: 'sell', item: 'm375_reed', n: 2, price: 50 }, T + 302)
  ok(us.ok && us.value.fills.length === 1, 'an unpoured keeper can still sell (no purse Marks move)')
  const owed = X.listClaims(u)[CLAIM_MARKS] ?? 0
  const nc = X.takeClaim(u, CLAIM_MARKS)
  ok(!nc.ok && nc.error === X.NOT_POURED && X.listClaims(u)[CLAIM_MARKS] === owed && owed > 0 && P.getPurse(u).marks === pre, `an unpoured keeper's Marks claim is refused and stays in the box (${owed})`)
  // the pour lands (once), then both open
  const p1 = P.migrate(u, P.LEDGER_POUR_SOURCE, 1000)
  ok(p1.ok && p1.value.added === 1000 && P.getPurse(u).marks === pre + 1000, 'the ledger pours')
  const yc = X.takeClaim(u, CLAIM_MARKS)
  ok(yc.ok && yc.value.marks === pre + 1000 + owed && !X.listClaims(u)[CLAIM_MARKS], 'once poured, the Marks claim credits the purse')
  const yb = X.placeOrder(u, { side: 'buy', item: 'pearlshell', n: 1, price: 100 }, T + 303)
  ok(yb.ok && yb.value.marks === pre + 1000 + owed - 100, 'once poured, a buy debits the purse')
  const p2 = P.migrate(u, P.LEDGER_POUR_SOURCE, 1000)
  ok(p2.ok && p2.value.already && p2.value.added === 0 && P.getPurse(u).marks === pre + 1000 + owed - 100, 'and the pour stays once: a second pour adds nothing')
  ok(X.takeClaim(sv, 'm375_reed').ok, 'goods claims are not gated (only Marks)')
  for (const r of X.listBook(u).filter(r0 => r0.mine)) X.cancelOrder(u, r.order_id)
}
deleteAccount(e)
ok(!Object.keys(X.listClaims(e)).length, "a deleted account's claims go with it")

try { unlinkSync(path) } catch { /* fine */ }

console.log(`${passes}/${passes + failures} exchange asserts${failures ? ` · ${failures} FAILED` : ''}`)
if (failures) process.exit(1)
