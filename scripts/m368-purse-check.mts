// BETA M368 s3 (Alex 12-02: ONE Marks purse for the Magi table and the keeper). PLAYED on prod with a SIGNED-IN test keeper
// (dummy_purse: a `dummy-m368-*` google sub, never a real Google id; never Alex's account). Each run first clears that keeper's
// purse rows, so it starts from "never had a server purse".
//   1. the old browser Magi purse (240 in ather:save:wallet:<uid>) -> /magi shows ★ 240 Marks (migrated), local purse retired to 0
//   2. reload -> still 240; a second 'magi:local' pour answers already, adds 0  (★ migration adds once)
//   3. the keeper's ledger pours in (keeper:ledger 1500) and earns 500 in Ather (op move, what useLedger sends)
//      -> reload /magi shows ★ 2240 Marks (Marks earned in Ather at the Magi table)
//   4. spent down to 30: a 50 buy-in is ★ REFUSED (note shown, purse 30); a 10 buy-in ★ DEBITS (purse 20, the table row on the server)
//   5. that table won (score 50) -> ★ credited 10+15+40 = 65 -> 85; a second settle pays 0  (★ winner credited once)
//   6. signed out: the purse reads PLAY COINS, never Marks.   0 page errors.
//   7. IN WORLD (M368 s3b; a second test keeper dummy_purse_w, purse reset): /ather pours the keeper's own ledger ONCE (seeded 5000 on a first run; the cloud save keeps it after);
//      reload pours nothing; the continent's ?tune=1 ] earns 100,000 in world; buying the Rune Hold mine (the tycoon, through
//      the page's own setLedger) spends; ★ the tycoon's away-catch-up (lastMin set back 60 min) earns on load BEFORE the purse
//      answers and still reaches the server (s3 dropped it); /magi shows the same Marks; a last reload changes nothing; 0 errors.
//   npx tsx scripts/m368-purse-check.mts [--url https://ather.games] [--out dir]
// ⚠ Writes the LIVE accounts db (data/accounts.db) for the test keeper only: run from the repo root, on the box.
import puppeteer, { type Page } from 'puppeteer-core'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'  // M401 s5: the lesson offer now shows on desktop too
import { readFileSync, mkdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { makeRegion, type RegionMeta } from '../src/app/shimmer/open/region'
import { marketFor } from '../src/app/shimmer/open/business/market'
import { priceOf } from '../src/app/shimmer/open/economy/tycoon'
if (!process.env.ATHER_SESSION_SECRET) {
  const m = readFileSync('.env', 'utf8').match(/^ATHER_SESSION_SECRET=(.*)$/m)
  if (m) process.env.ATHER_SESSION_SECRET = m[1].trim()
}
const { mintSession } = await import('../src/lib/accounts/session')
const { upsertGoogleAccount, claimUsername, accountsDb } = await import('../src/lib/accounts/db')
const P = await import('../src/lib/accounts/purse')

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m368-purse')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const errs: string[] = [], fails: string[] = []
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails.push(m) }
const poll = async (fn: () => Promise<boolean>, ms = 30000, step = 500) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(step) } return false }

const a = upsertGoogleAccount('dummy-m368-purse', null, null)
if (!a.username) { const c = claimUsername(a.user_id, 'dummy_purse'); if (!c.ok) throw new Error(`claim: ${JSON.stringify(c)}`) }
const uid = a.user_id
P.getPurse(uid)   // makes sure the tables exist on this db
for (const t of ['purses', 'purse_migrations', 'purse_tables']) accountsDb().prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(uid)
ok(P.getPurse(uid).marks === 0 && P.getPurse(uid).migrated.length === 0, 'reset: the test keeper has no server purse')

const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', protocolTimeout: 300000, args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const host = new URL(url).hostname
const open = async (signedIn: boolean, seedLocal: number | null, who = { uid: '', name: 'dummy_purse' }): Promise<Page> => {
  const ctx = await br.createBrowserContext()
  const p = await ctx.newPage()
  await skipMagiTutorial(p)  // M401 s5: past the first-visit lesson offer (desktop too)
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e)))
  if (signedIn) await p.setCookie({ name: 'ather_session', value: mintSession(who.uid || uid, who.name), domain: host, path: '/', httpOnly: true })
  if (seedLocal !== null) await p.evaluateOnNewDocument((k: string, v: string) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1') } }, `ather:save:wallet:${uid}`, JSON.stringify({ marks: seedLocal, totalEarned: seedLocal, totalSpent: 0 }))
  return p
}
const purseText = (p: Page) => p.evaluate(() => [...document.querySelectorAll('p')].map(e => e.textContent ?? '').find(t => /in your purse|play coins/.test(t)) ?? '')
const api = (p: Page, body: Record<string, unknown>) => p.evaluate(async (b: Record<string, unknown>) => { const r = await fetch('/api/purse', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }); return { status: r.status, j: await r.json() } }, body)
const shows = async (p: Page, n: number) => poll(async () => (await purseText(p)).includes(`⬡ ${n} Marks in your purse`), 20000)

// 1. migration
const p = await open(true, 240)
await p.goto(`${url}/magi`, { waitUntil: 'networkidle2', timeout: 90000 })
ok(await shows(p, 240), `★ the old browser purse (240) shows at the Magi table as Marks: "${await purseText(p)}"`)
ok(P.getPurse(uid).marks === 240 && P.getPurse(uid).migrated.includes('magi:local'), `server purse 240, magi:local migrated (${JSON.stringify(P.getPurse(uid))})`)
const local = await p.evaluate((k: string) => JSON.parse(localStorage.getItem(k) ?? '{}').marks, `ather:save:wallet:${uid}`)
ok(local === 0, `the local purse is retired to 0 (got ${local})`)
await p.screenshot({ path: `${out}/a-migrated.png` })

// 2. reload: once only
await p.reload({ waitUntil: 'networkidle2' })
ok(await shows(p, 240), '★ reload: still 240 (no second pour)')
const again = await api(p, { op: 'migrate', source: 'magi:local', amount: 240 })
ok(again.status === 200 && again.j.already === true && again.j.added === 0 && P.getPurse(uid).marks === 240, `★ a second magi:local pour adds 0 (${JSON.stringify(again.j)})`)

// 3. the keeper's ledger joins + earns in Ather
const k1 = await api(p, { op: 'migrate', source: 'keeper:ledger', amount: 1500 })
const k2 = await api(p, { op: 'move', delta: 500 })
ok(k1.j.marks === 1740 && k2.j.marks === 2240, `keeper ledger poured (1500) + earned 500 in Ather -> 2240 (${k1.j.marks}, ${k2.j.marks})`)
await p.reload({ waitUntil: 'networkidle2' })
ok(await shows(p, 2240), `★ Marks earned in Ather show at the Magi table: "${await purseText(p)}"`)

// 4. buy-in
const down = await api(p, { op: 'move', delta: -2210 })
ok(down.j.marks === 30, 'spent down to 30 in Ather')
await p.reload({ waitUntil: 'networkidle2' })
ok(await shows(p, 30), 'the table reads 30')
await p.click('[data-stake="50"]'); await sleep(200)
await p.evaluate(() => [...document.querySelectorAll('button')].find(b => /Sit Down/.test(b.textContent ?? ''))?.click())
ok(await poll(async () => !!(await p.$('[data-buyin-refused]')), 8000), '★ a 50 buy-in with 30 is refused (note shown)')
ok(P.getPurse(uid).marks === 30 && (accountsDb().prepare('SELECT COUNT(*) AS n FROM purse_tables WHERE user_id = ?').get(uid) as { n: number }).n === 0, '★ refused = nothing debited, no table row')
await p.screenshot({ path: `${out}/b-refused.png` })
await p.click('[data-stake="10"]'); await sleep(200)
await p.evaluate(() => [...document.querySelectorAll('button')].find(b => /Sit Down/.test(b.textContent ?? ''))?.click())
ok(await poll(async () => !!(await p.$('[data-magi-purse="marks"]')), 15000), 'seated: the table header shows the Marks purse')
const row = accountsDb().prepare('SELECT table_id, stake, settled FROM purse_tables WHERE user_id = ?').get(uid) as { table_id: string; stake: number; settled: number } | undefined
ok(P.getPurse(uid).marks === 20 && row?.stake === 10 && row.settled === 0, `★ a 10 buy-in debits the purse 30 -> ${P.getPurse(uid).marks}, table row ${JSON.stringify(row)}`)
ok(await poll(async () => /⬡ 20/.test(await p.$eval('[data-magi-purse]', e => e.textContent ?? '')), 8000), 'the table header reads 20')
await p.screenshot({ path: `${out}/c-seated.png` })

// 5. the win, paid once
const w1 = await api(p, { op: 'settle', table: row?.table_id, won: true, score: 50 })
const w2 = await api(p, { op: 'settle', table: row?.table_id, won: true, score: 50 })
ok(w1.j.paid === 65 && w1.j.marks === 85, `★ the winner is credited 65 -> 85 (${JSON.stringify(w1.j)})`)
ok(w2.j.paid === 0 && w2.j.already === true && P.getPurse(uid).marks === 85, `★ a second settle pays nothing (${JSON.stringify(w2.j)})`)

// 6. signed out
const g = await open(false, null)
await g.goto(`${url}/magi`, { waitUntil: 'networkidle2', timeout: 90000 })
ok(await poll(async () => /play coins/.test(await purseText(g)) && !/Marks in your purse/.test(await purseText(g)), 20000), `signed out: play coins, not Marks: "${await purseText(g)}"`)
await g.screenshot({ path: `${out}/d-guest.png` })

// 7. IN WORLD: the keeper ledger hook (trade-ui.tsx useLedger + lib/purse-mirror.ts) on the real pages
const a2 = upsertGoogleAccount('dummy-m368-purse-world', null, null)
if (!a2.username) { const c = claimUsername(a2.user_id, 'dummy_purse_w'); if (!c.ok) throw new Error(`claim w: ${JSON.stringify(c)}`) }
const uid2 = a2.user_id, W = { uid: uid2, name: 'dummy_purse_w' }
const reset2 = () => { for (const t of ['purses', 'purse_migrations', 'purse_tables', 'purse_moves', 'purse_anomalies']) accountsDb().prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(uid2) }
const pours = () => (accountsDb().prepare("SELECT COUNT(*) AS n FROM purse_migrations WHERE user_id = ? AND source = 'keeper:ledger'").get(uid2) as { n: number }).n
const srv = () => P.getPurse(uid2).marks
reset2()
const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
const mine = marketFor(R, 'rune-hold').find(x => x.kind === 'mine')!, COST = priceOf('mine', 0)
const wp = await open(true, null, W)
const errs7: string[] = []; wp.on('pageerror', e => errs7.push(String(e).slice(0, 200)))
const ledgerKey = () => wp.evaluate((kk: string) => localStorage.getItem(kk) !== null ? kk : null, `u:${uid2}:ather:trade:trial-ledger`)
const localMarks = async (): Promise<number | null> => { try { const k = await ledgerKey(); return k ? await wp.evaluate((kk: string) => JSON.parse(localStorage.getItem(kk) ?? 'null')?.marks ?? null, k) as number | null : null } catch { return null } }
const ather = async () => { await wp.goto(`${url}/shimmer/open/ather?spine=0`, { waitUntil: 'load', timeout: 240000 }); await poll(async () => (await ledgerKey()) !== null && pours() === 1, 120000) }
const continent = async (q = '') => { await wp.goto(`${url}/shimmer/open/continent?hour=12${q}`, { waitUntil: 'load', timeout: 240000 }); await wp.waitForFunction(() => !!(window as any).__tycoon?.t, { timeout: 240000 }); await sleep(2000) }
const settled = async (want?: (n: number) => boolean) => poll(async () => { const l = await localMarks(); return l !== null && l === srv() && (!want || want(l)) }, 60000)
// a · seed this keeper's own ledger (5000, at u:<uid>:ather:trade:trial-ledger) + a birth rune, on a quiet same-origin page; purse reset
const key = `u:${uid2}:ather:trade:trial-ledger`
await wp.goto(`${url}/api/purse`, { waitUntil: 'load', timeout: 60000 })
await wp.evaluate((kk: string, u: string) => {
  localStorage.setItem(kk, JSON.stringify({ marks: 5000, scale: 2, deeds: 0, active: null, owned: { core: 0, trim: 0, rune: 0 } }))
  localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem(`u:${u}:ather:shimmer:birthRune`, 'star')
}, key, uid2)
reset2()
await ather()
const pourAmt = () => (accountsDb().prepare("SELECT amount FROM purse_migrations WHERE user_id = ? AND source = 'keeper:ledger'").get(uid2) as { amount: number } | undefined)?.amount ?? null
// (the keeper's save is cloud-kept: a later run's ledger comes back from the server save, so the pour is "the keeper's own ledger", not 5000)
ok(await settled() && pours() === 1 && pourAmt() === srv(), `7a. ★ /ather pours the keeper's OWN ledger ONCE: poured ${pourAmt()}, server ${srv()}, local ${await localMarks()}, pours ${pours()}`)
await wp.screenshot({ path: `${out}/e-ather-poured.png` })
const afterPour = srv()
console.log(`   at ${wp.url()}`)
await wp.reload({ waitUntil: 'load', timeout: 240000 }); await sleep(8000)
ok(await settled(n => n === afterPour) && pours() === 1 && srv() === afterPour, `7b. ★ reload: no second pour, no double count (server ${srv()}, local ${await localMarks()}, pours ${pours()})`)
// c · earn in world: the continent's ?tune=1 ] (+100,000), through the page's setLedger. Since the tune gate (shared/tune-gate.ts)
//     ] is the OWNER's: this leg carries the owner cookie (OWNER_KEY from the env; scripts/m368-tune-gate-check.mts proves a non-owner gets +0)
if (!process.env.OWNER_KEY) throw new Error('7c needs OWNER_KEY (the ?tune=1 grant is owner-only)')
await wp.setCookie({ name: 'ather_owner', value: process.env.OWNER_KEY, domain: host, path: '/', httpOnly: true })
await continent('&tune=1')
await wp.keyboard.press('KeyW'); await sleep(500); await wp.keyboard.press('BracketRight')
ok(await settled(n => n >= afterPour + 100000), `7c. ★ earned 100,000 in world -> server ${srv()} = local ${await localMarks()}`)
const beforeBuy = srv()
// d · spend in world: buy the Rune Hold mine (the tycoon's buy, the page's ledger)
if (await wp.evaluate((id: string) => !!(window as any).__tycoon.t?.owned?.some((o: { lotId: string }) => o.lotId === id), mine.lot.id)) {   // a later run: sell it back first (an earn)
  await wp.evaluate((id: string) => (window as any).__tycoon.sell(id), mine.lot.id); ok(await settled(), `7d. sold the mine back first -> server ${srv()} = local ${await localMarks()}`)
}
const preBuy = srv()
const bought = await wp.evaluate((id: string) => (window as any).__tycoon.buy(id, 'mine', 0), mine.lot.id) as { ok: boolean; why?: string }
ok(bought.ok && await settled(n => n === preBuy - COST), `7d. ★ spent ${COST} on the mine in world -> server ${srv()} = local ${await localMarks()} (${bought.why ?? 'bought'})`)
await wp.screenshot({ path: `${out}/f-continent-spent.png` })
// e · the away-catch-up: set the tycoon back 60 min, reload; it pays on the first commit, before the purse answers
const tkey = await wp.evaluate(() => Object.keys(localStorage).filter(k => k.endsWith('open.tycoon.v1')).sort((x, y) => y.length - x.length)[0] ?? null)
await sleep(2500)
await wp.evaluate((kk: string) => { const t = JSON.parse(localStorage.getItem(kk)!); t.lastMin -= 60; localStorage.setItem(kk, JSON.stringify(t)) }, tkey!)
const beforeAway = srv()
await continent()
ok(await settled(n => n !== beforeAway), `7e. ★ the tycoon's away pay (60 min) reaches the server: ${beforeAway} -> server ${srv()} = local ${await localMarks()}`)
// f · /magi shows the same purse; g · a last reload changes nothing
const atMagi = srv()
const mp = await open(true, null, W)
await mp.goto(`${url}/magi`, { waitUntil: 'networkidle2', timeout: 90000 })
ok(await poll(async () => { const t = await purseText(mp); const m = t.match(/⬡ (\d+) Marks in your purse/); return !!m && Math.abs(Number(m[1]) - srv()) <= 200 && Number(m[1]) >= atMagi }, 20000), `7f. ★ the Magi table shows the world's Marks: "${await purseText(mp)}" (server ${srv()})`)
await mp.screenshot({ path: `${out}/g-magi-world.png` }); await mp.close()
await continent()
ok(pours() === 1 && await settled(), `7g. last reload: server ${srv()} = local ${await localMarks()}, still ONE pour`)
ok(errs7.length === 0, `7. 0 page errors in world${errs7.length ? ': ' + errs7.slice(0, 3).join(' | ') : ''}`)

ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
await br.close()
console.log(fails.length ? `FAIL ${fails.length}` : 'ALL PASS')
process.exit(fails.length ? 1 : 0)
