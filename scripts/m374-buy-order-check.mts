// BETA M374 buy-order Marks held by the SERVER, on prod (box: needs ATHER_SESSION_SECRET from .env; writes only one test keeper's
// rows, and removes every exchange / purse row it made at the end).
// Run: npx tsx scripts/m374-buy-order-check.mts [--url https://ather.games]
//   1. the test keeper dummy_xbuy4's purse is poured 1,000,000 (once, source keeper:m374check)
//   2. ★ a buy order of 900 pearlshell at 1,000 (900,000 held) takes 900,000 from the purse ON THE SERVER with the order: the reply
//      carries the new balance 100,000 and /api/purse reads it
//   3. ★ a second buy the purse cannot cover (200,000) is refused (400) and changes nothing
//   4. ★ cancelling the 900k buy hands ALL 900,000 back to the purse, unclamped (past M372's 750k move cap): reply + /api/purse
//      read 1,000,000, no purse_anomalies row, no client move spent; a second cancel is refused and refunds nothing
//   5. 0 page errors (signed-in /magi)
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

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games')
const errs: string[] = [], fails: string[] = []
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails.push(m) }

const keeper = (gid: string, name: string) => {
  const a = upsertGoogleAccount(gid, null, null)
  if (!a.username) { const c = claimUsername(a.user_id, name); if (!c.ok) throw new Error(`claim ${name}: ${JSON.stringify(c)}`) }
  return { uid: a.user_id, name }
}
const B = keeper('dummy-m374-exchange-buyer', 'dummy_xbuy4')
const ITEM = 'pearlshell', N = 900, PRICE = 1000, HELD = N * PRICE, START = 1_000_000
P.getPurse(B.uid)
const db = accountsDb()
const reset = () => {
  for (const t of ['purses', 'purse_moves', 'purse_anomalies', 'purse_migrations', 'exchange_orders', 'exchange_claims']) db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(B.uid)
  db.prepare('DELETE FROM exchange_fills WHERE buyer = ? OR seller = ?').run(B.uid, B.uid)   // a test fill must never feed the guide price
}
reset()
const sells = db.prepare("SELECT COUNT(*) AS c FROM exchange_orders WHERE item = ? AND side = 'sell'").get(ITEM) as { c: number }
if (Number(sells.c) > 0) throw new Error(`a ${ITEM} sell is on the book (the test buy would fill it): pick another item`)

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
const purse = (p: Page) => p.evaluate(async () => (await (await fetch('/api/purse', { cache: 'no-store' })).json()).marks as number)
const anomalies = () => Number((db.prepare('SELECT COUNT(*) AS c FROM purse_anomalies WHERE user_id = ?').get(B.uid) as { c: number }).c)
const moves = () => Number((db.prepare('SELECT COUNT(*) AS c FROM purse_moves WHERE user_id = ?').get(B.uid) as { c: number }).c)
const mine = () => Number((db.prepare('SELECT COUNT(*) AS c FROM exchange_orders WHERE user_id = ?').get(B.uid) as { c: number }).c)

try {
  const b = await open(B)
  // 1 · fund
  const pour = P.migrate(B.uid, 'keeper:m374check', START)
  P.migrate(B.uid, 'keeper:ledger', 0)   // M375: the exchange's Marks wait for the keeper ledger's pour; this keeper's ledger poured 0
  const a0 = anomalies()   // the test pour itself (over POUR_LOG_AT) is logged; only rows after it count
  ok(pour.ok && await purse(b.p) === START, `1. the test keeper's purse reads ${START.toLocaleString('en-US')}`)
  // 2 · the buy takes its Marks on the server
  const by = await x(b.p, { action: 'place', side: 'buy', item: ITEM, n: N, price: PRICE })
  const p2 = await purse(b.p)
  ok(by.status === 200 && by.j.order?.n === N && (by.j.order?.fills ?? []).length === 0, `2. buy ${N} ${ITEM} at ${PRICE} rests on the book: ${by.status} ${JSON.stringify(by.j.error ?? '')}`)
  ok(by.j.order?.marks === START - HELD && p2 === START - HELD, `2. ★ the server took ${HELD.toLocaleString('en-US')} with the order (reply marks ${by.j.order?.marks}, /api/purse ${p2})`)
  // 3 · short = refused
  const sh = await x(b.p, { action: 'place', side: 'buy', item: ITEM, n: 200, price: PRICE })
  ok(sh.status === 400 && await purse(b.p) === START - HELD && mine() === 1, `3. ★ a 200,000 buy on a ${(START - HELD).toLocaleString('en-US')} purse is refused (${sh.status} ${JSON.stringify(sh.j.error ?? '')}), nothing changed`)
  if (sh.status === 200 && sh.j.order?.order_id) await x(b.p, { action: 'cancel', order_id: sh.j.order.order_id })
  // 4 · cancel = all of it back, unclamped
  const cx = await x(b.p, { action: 'cancel', order_id: by.j.order?.order_id })
  const p4 = await purse(b.p)
  ok(cx.status === 200 && cx.j.order?.n === N, `4. the 900k buy is cancelled: ${cx.status}`)
  ok(cx.j.order?.marks === START && p4 === START && HELD > P.MOVE_CREDIT_CAP, `4. ★ ALL ${HELD.toLocaleString('en-US')} back, unclamped past the ${P.MOVE_CREDIT_CAP.toLocaleString('en-US')} move cap (reply ${cx.j.order?.marks}, /api/purse ${p4})`)
  ok(anomalies() === a0 && moves() === 0, `4. no new purse_anomalies row (${anomalies() - a0}), no client move spent (${moves()})`)
  const c2 = await x(b.p, { action: 'cancel', order_id: by.j.order?.order_id })
  ok(c2.status === 400 && await purse(b.p) === START, `4. ★ a second cancel is refused (${c2.status}) and refunds nothing`)
  // 5 · a real page
  const mp = await b.ctx.newPage(); mp.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await skipMagiTutorial(mp)  // M401 s5: past the first-visit lesson offer (desktop too)
  await mp.setViewport({ width: 1280, height: 800 })
  await mp.goto(`${url}/magi`, { waitUntil: 'networkidle2', timeout: 90000 })
  await new Promise(r => setTimeout(r, 3000))
  ok(errs.length === 0, `5. 0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
} finally {
  for (const r of db.prepare('SELECT order_id FROM exchange_orders WHERE user_id = ?').all(B.uid) as { order_id: string }[]) db.prepare('DELETE FROM exchange_orders WHERE order_id = ?').run(r.order_id)
  reset()
  console.log(`cleanup: ${mine()} orders, purse rows ${Number((db.prepare('SELECT COUNT(*) AS c FROM purses WHERE user_id = ?').get(B.uid) as { c: number }).c)}`)
  await br.close()
}
console.log(fails.length ? `FAIL ${fails.length}` : 'ALL PASS')
process.exit(fails.length ? 1 : 0)
