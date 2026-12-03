// BETA M373 exchange claims credited on the SERVER, on prod (box: needs ATHER_SESSION_SECRET from .env; writes only two test
// keepers' rows, and removes every exchange / purse row it made at the end).
// Run: npx tsx scripts/m373-exchange-claim-check.mts [--url https://ather.games]
//   1. seller dummy_purse_w lists 1 moonkoi at 918,368; buyer dummy_xbuy buys it (one fill)
//   2. ★ the seller claims the sale's Marks (900,001 after the 2% fee, past M372's 750k move cap): the purse is credited IN FULL by
//      the server, the reply carries the new balance, no purse_anomalies row, no client move spent
//   3. ★ a second claim is refused (400) and credits nothing; a claim with no sale behind it is refused
//   4. the buyer's goods claim does not touch the purse; 0 page errors (signed-in /magi)
import puppeteer, { type Page, type BrowserContext } from 'puppeteer-core'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'  // M401 s5: the lesson offer now shows on desktop too
import { readFileSync } from 'node:fs'

if (!process.env.ATHER_SESSION_SECRET) {
  const m = readFileSync('.env', 'utf8').match(/^ATHER_SESSION_SECRET=(.*)$/m)
  if (m) process.env.ATHER_SESSION_SECRET = m[1].trim()
}
const { mintSession } = await import('../src/lib/accounts/session')
const { upsertGoogleAccount, claimUsername, accountsDb } = await import('../src/lib/accounts/db')
const P = await import('../src/lib/accounts/purse')
const { feeOf } = await import('../src/app/shimmer/open/ather/exchange-rules')

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games')
const errs: string[] = [], fails: string[] = []
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails.push(m) }

const keeper = (gid: string, name: string) => {
  const a = upsertGoogleAccount(gid, null, null)
  if (!a.username) { const c = claimUsername(a.user_id, name); if (!c.ok) throw new Error(`claim ${name}: ${JSON.stringify(c)}`) }
  return { uid: a.user_id, name }
}
const S = keeper('dummy-m368-purse-world', 'dummy_purse_w'), B = keeper('dummy-m373-exchange-buyer', 'dummy_xbuy')
const ITEM = 'moonkoi', PRICE = 918_368, NET = PRICE - feeOf(1, PRICE)
P.getPurse(S.uid)
const db = accountsDb()
const reset = () => {
  for (const u of [S.uid, B.uid]) {
    for (const t of ['purses', 'purse_moves', 'purse_anomalies', 'purse_migrations', 'exchange_orders', 'exchange_claims']) db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(u)
    db.prepare('DELETE FROM exchange_fills WHERE buyer = ? OR seller = ?').run(u, u)   // a test fill must never feed the guide price
  }
}
reset()
const others = db.prepare("SELECT COUNT(*) AS c FROM exchange_orders WHERE item = ? AND user_id NOT LIKE 'co:%'").get(ITEM) as { c: number }
if (Number(others.c) > 0) throw new Error(`a real keeper has a ${ITEM} order on the book: pick another item`)

const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', protocolTimeout: 120000, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const host = new URL(url).hostname
const open = async (k: { uid: string; name: string }): Promise<{ ctx: BrowserContext; p: Page }> => {
  const ctx = await br.createBrowserContext()
  const p = await ctx.newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.setCookie({ name: 'ather_session', value: mintSession(k.uid, k.name), domain: host, path: '/', httpOnly: true })
  await p.goto(`${url}/api/exchange`, { waitUntil: 'load', timeout: 60000 })
  return { ctx, p }
}
const x = (p: Page, body: Record<string, unknown>) => p.evaluate(async (b: Record<string, unknown>) => { const r = await fetch('/api/exchange', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }); return { status: r.status, j: await r.json() } }, body)
const anomalies = (u: string) => Number((db.prepare('SELECT COUNT(*) AS c FROM purse_anomalies WHERE user_id = ?').get(u) as { c: number }).c)
const moves = (u: string) => Number((db.prepare('SELECT COUNT(*) AS c FROM purse_moves WHERE user_id = ?').get(u) as { c: number }).c)

try {
  const s = await open(S), b = await open(B)
  ok(P.getPurse(S.uid).marks === 0 && P.getPurse(B.uid).marks === 0, 'reset: both test keepers\' purses are 0')
  // M374/M375 setup: a buy debits the server purse and Marks wait for the keeper ledger's pour, so pour both test keepers' ledgers (0)
  // and fund the buyer with exactly the price (the buy takes it all back to 0, so every purse assert below holds unchanged)
  P.migrate(S.uid, 'keeper:ledger', 0)
  P.migrate(B.uid, 'keeper:ledger', 0)
  ok(P.migrate(B.uid, 'keeper:m373check', PRICE).ok && P.getPurse(B.uid).marks === PRICE, `setup: the buyer's purse is poured ${PRICE}`)
  // 1 · list + buy
  const ls = await x(s.p, { action: 'place', side: 'sell', item: ITEM, n: 1, price: PRICE })
  ok(ls.status === 200 && ls.j.order?.n === 1 && (ls.j.order?.fills ?? []).length === 0, `1. seller lists 1 ${ITEM} at ${PRICE}: ${ls.status}`)
  const by = await x(b.p, { action: 'place', side: 'buy', item: ITEM, n: 1, price: PRICE })
  ok(by.status === 200 && by.j.order?.fills?.length === 1 && by.j.order.fills[0].price === PRICE, `1. buyer buys it (one fill): ${JSON.stringify(by.j.order?.fills)}`)
  const before = await s.p.evaluate(async () => (await (await fetch('/api/exchange', { cache: 'no-store' })).json()).claims)
  ok(before.$marks === NET && NET > P.MOVE_CREDIT_CAP, `1. the seller's claim box holds ${before.$marks} (expected ${NET}, past the ${P.MOVE_CREDIT_CAP} move cap)`)
  // 2 · the claim
  const c1 = await x(s.p, { action: 'claim', item: '$marks', n: NET })
  const purse = await s.p.evaluate(async () => (await (await fetch('/api/purse', { cache: 'no-store' })).json()).marks)
  ok(c1.status === 200 && c1.j.claimed?.n === NET && c1.j.claimed?.marks === NET, `2. ★ claim answered: ${JSON.stringify(c1.j.claimed)}`)
  ok(purse === NET && P.getPurse(S.uid).marks === NET, `2. ★ seller's /api/purse +${NET} UNCLAMPED (reads ${purse})`)
  ok(anomalies(S.uid) === 0 && moves(S.uid) === 0, `2. no purse_anomalies row (${anomalies(S.uid)}), no client move spent (${moves(S.uid)})`)
  // 3 · no second credit
  const c2 = await x(s.p, { action: 'claim', item: '$marks', n: NET })
  ok(c2.status === 400 && P.getPurse(S.uid).marks === NET, `3. ★ a second claim is refused (${c2.status} ${JSON.stringify(c2.j.error)}), purse still ${P.getPurse(S.uid).marks}`)
  const c3 = await x(b.p, { action: 'claim', item: '$marks' })
  ok(c3.status === 400 && P.getPurse(B.uid).marks === 0, `3. a Marks claim with no sale behind it is refused (${c3.status})`)
  // 4 · goods + a real page
  const g = await x(b.p, { action: 'claim', item: ITEM })
  ok(g.status === 200 && g.j.claimed?.n === 1 && g.j.claimed?.marks === undefined && P.getPurse(B.uid).marks === 0, `4. buyer's goods claim: ${JSON.stringify(g.j.claimed)}, purse untouched`)
  const mp = await s.ctx.newPage(); mp.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await skipMagiTutorial(mp)  // M401 s5: past the first-visit lesson offer (desktop too)
  await mp.setViewport({ width: 1280, height: 800 })
  await mp.goto(`${url}/magi`, { waitUntil: 'networkidle2', timeout: 90000 })
  await new Promise(r => setTimeout(r, 3000))
  ok(errs.length === 0, `4. 0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
} finally {
  reset()
  await br.close()
}
console.log(fails.length ? `FAIL ${fails.length}` : 'ALL PASS')
process.exit(fails.length ? 1 : 0)
