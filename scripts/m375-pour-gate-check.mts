// BETA M375 the exchange's server-side Marks (a buy order's debit, a Marks claim's credit) wait for the keeper's LEDGER POUR (purse
// source keeper:ledger), on prod. Box only (needs ATHER_SESSION_SECRET from .env); writes one test keeper's rows and removes them all.
// Run: npx tsx scripts/m375-pour-gate-check.mts [--url https://ather.games]
//   1. dummy_xpour's purse holds 10,000 from another source (keeper:m375check), its ledger has NOT poured; 5,000 Marks wait in its claim box
//   2. ★ a buy order is refused (400), nothing changed (purse, book)
//   3. ★ the Marks claim is refused (400), the claim stays in the box, the purse is unchanged
//   4. the ledger pours (POST /api/purse op:migrate source keeper:ledger 1,000): +1,000
//   5. ★ now the buy is taken (purse debited) and the Marks claim lands (purse credited)
//   6. ★ the pour stays once: a second pour adds nothing
//   7. 0 page errors (signed-in /magi)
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
const B = keeper('dummy-m375-pour-gate', 'dummy_xpour')
const ITEM = 'pearlshell', PRICE = 100, START = 10_000, OWED = 5_000, POUR = 1_000
P.getPurse(B.uid)
const db = accountsDb()
const reset = () => {
  for (const t of ['purses', 'purse_moves', 'purse_anomalies', 'purse_migrations', 'exchange_orders', 'exchange_claims']) db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(B.uid)
  db.prepare('DELETE FROM exchange_fills WHERE buyer = ? OR seller = ?').run(B.uid, B.uid)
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
const pp = (p: Page, body: Record<string, unknown>) => p.evaluate(async (b: Record<string, unknown>) => { const r = await fetch('/api/purse', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }); return { status: r.status, j: await r.json() } }, body)
const purse = (p: Page) => p.evaluate(async () => (await (await fetch('/api/purse', { cache: 'no-store' })).json()) as { marks: number; migrated: string[] })
const mine = () => Number((db.prepare('SELECT COUNT(*) AS c FROM exchange_orders WHERE user_id = ?').get(B.uid) as { c: number }).c)
const owed = () => Number((db.prepare("SELECT n FROM exchange_claims WHERE user_id = ? AND item = '$marks'").get(B.uid) as { n: number } | undefined)?.n ?? 0)

try {
  const b = await open(B)
  // 1 · Marks in the purse from elsewhere, a Marks claim waiting, no ledger pour
  P.migrate(B.uid, 'keeper:m375check', START)
  db.prepare("INSERT INTO exchange_claims (user_id, item, n) VALUES (?, '$marks', ?)").run(B.uid, OWED)
  const v1 = await purse(b.p)
  ok(v1.marks === START && !v1.migrated.includes('keeper:ledger') && owed() === OWED, `1. purse ${v1.marks}, poured ${JSON.stringify(v1.migrated)}, claim box ${owed()}`)
  // 2 · buy refused
  const nb = await x(b.p, { action: 'place', side: 'buy', item: ITEM, n: 1, price: PRICE })
  ok(nb.status === 400 && (await purse(b.p)).marks === START && mine() === 0, `2. ★ an unpoured keeper's buy is refused (${nb.status} ${JSON.stringify(nb.j.error ?? '')}), purse + book unchanged`)
  if (nb.status === 200 && nb.j.order?.order_id) await x(b.p, { action: 'cancel', order_id: nb.j.order.order_id })
  // 3 · Marks claim refused
  const nc = await x(b.p, { action: 'claim', item: '$marks', n: OWED })
  ok(nc.status === 400 && owed() === OWED && (await purse(b.p)).marks === START, `3. ★ an unpoured keeper's Marks claim is refused (${nc.status} ${JSON.stringify(nc.j.error ?? '')}), claim box ${owed()}`)
  if (nc.status === 200) db.prepare("INSERT OR REPLACE INTO exchange_claims (user_id, item, n) VALUES (?, '$marks', ?)").run(B.uid, OWED)
  const base = (await purse(b.p)).marks
  // 4 · the pour
  const p1 = await pp(b.p, { op: 'migrate', source: 'keeper:ledger', amount: POUR })
  ok(p1.status === 200 && p1.j.added === POUR && p1.j.marks === base + POUR, `4. the ledger pours +${POUR}: ${JSON.stringify(p1.j)}`)
  // 5 · both open
  const yb = await x(b.p, { action: 'place', side: 'buy', item: ITEM, n: 1, price: PRICE })
  ok(yb.status === 200 && yb.j.order?.marks === base + POUR - PRICE, `5. ★ poured: the buy is taken, purse ${yb.j.order?.marks} (${yb.status} ${JSON.stringify(yb.j.error ?? '')})`)
  const yc = await x(b.p, { action: 'claim', item: '$marks', n: OWED })
  ok(yc.status === 200 && yc.j.claimed?.marks === base + POUR - PRICE + OWED && owed() === 0, `5. ★ poured: the Marks claim lands, purse ${yc.j.claimed?.marks}`)
  // 6 · once
  const p2 = await pp(b.p, { op: 'migrate', source: 'keeper:ledger', amount: POUR })
  ok(p2.status === 200 && p2.j.already === true && p2.j.added === 0 && (await purse(b.p)).marks === base + POUR - PRICE + OWED, `6. ★ a second pour adds nothing: ${JSON.stringify(p2.j)}`)
  // 7 · a real page
  const mp = await b.ctx.newPage(); mp.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await skipMagiTutorial(mp)  // M401 s5: past the first-visit lesson offer (desktop too)
  await mp.setViewport({ width: 1280, height: 800 })
  await mp.goto(`${url}/magi`, { waitUntil: 'networkidle2', timeout: 90000 })
  await new Promise(r => setTimeout(r, 3000))
  ok(errs.length === 0, `7. 0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
} finally {
  reset()
  console.log(`cleanup: ${mine()} orders, ${owed()} claim, purse rows ${Number((db.prepare('SELECT COUNT(*) AS c FROM purses WHERE user_id = ?').get(B.uid) as { c: number }).c)}, migrations ${Number((db.prepare('SELECT COUNT(*) AS c FROM purse_migrations WHERE user_id = ?').get(B.uid) as { c: number }).c)}`)
  await br.close()
}
console.log(fails.length ? `FAIL ${fails.length}` : 'ALL PASS')
process.exit(fails.length ? 1 : 0)
