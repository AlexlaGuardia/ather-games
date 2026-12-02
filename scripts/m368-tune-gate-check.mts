// BETA M368 follow-up: the continent's ?tune=1 ] (+100,000 Marks, which since M368 s3 land in the REAL server purse) is OWNER-only.
// PLAYED on prod with a signed-in TEST keeper (dummy_purse_w, a `dummy-m368-*` google sub; never Alex's account):
//   1. non-owner, /shimmer/open/continent?tune=1, ] three times -> ★ /api/purse moves by +0 (and no "tune ·" toast)
//   2. the same keeper WITH the owner cookie, ?tune=1, ] once     -> ★ /api/purse +100,000 (the owner's tool still works)
//   3. 0 page errors.
//   OWNER_KEY=... npx tsx scripts/m368-tune-gate-check.mts [--url https://ather.games] [--out dir]   (box only: writes data/accounts.db)
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, mkdirSync } from 'node:fs'
if (!process.env.ATHER_SESSION_SECRET) {
  const m = readFileSync('.env', 'utf8').match(/^ATHER_SESSION_SECRET=(.*)$/m)
  if (m) process.env.ATHER_SESSION_SECRET = m[1].trim()
}
const OWNER = process.env.OWNER_KEY
if (!OWNER) { console.log('FAIL need OWNER_KEY'); process.exit(1) }
const { mintSession } = await import('../src/lib/accounts/session')
const { upsertGoogleAccount, claimUsername } = await import('../src/lib/accounts/db')
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m368-tune-gate')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const errs: string[] = [], fails: string[] = []
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails.push(m) }
const poll = async (fn: () => Promise<boolean>, ms = 30000, step = 500) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(step) } return false }

const a = upsertGoogleAccount('dummy-m368-purse-world', null, null)
if (!a.username) { const c = claimUsername(a.user_id, 'dummy_purse_w'); if (!c.ok) throw new Error(`claim: ${JSON.stringify(c)}`) }
const host = new URL(url).hostname
const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', protocolTimeout: 300000, args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const open = async (owner: boolean): Promise<Page> => {
  const ctx = await br.createBrowserContext(), p = await ctx.newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.setCookie({ name: 'ather_session', value: mintSession(a.user_id, 'dummy_purse_w'), domain: host, path: '/', httpOnly: true })
  if (owner) await p.setCookie({ name: 'ather_owner', value: OWNER, domain: host, path: '/', httpOnly: true })
  await p.goto(`${url}/shimmer/open/continent?hour=12&tune=1`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__tycoon?.t, { timeout: 240000 })
  await sleep(6000)   // the purse mirror has answered (useLedger's first GET) before the key is pressed
  return p
}
const purse = (p: Page) => p.evaluate(async () => { const r = await fetch('/api/purse', { cache: 'no-store' }); return r.ok ? ((await r.json()) as { marks: number }).marks : null })
const toast = (p: Page) => p.evaluate(() => document.body.innerText.includes('tune · +100,000 Marks'))

// 1. non-owner
const n = await open(false)
const isOwnerN = await n.evaluate(async () => (await (await fetch('/api/owner', { cache: 'no-store' })).json()).owner)
ok(isOwnerN === false, `the test keeper is not the owner (/api/owner ${isOwnerN})`)
const before = await purse(n)
ok(typeof before === 'number', `signed in: /api/purse reads ${before}`)
await n.keyboard.press('KeyW'); await sleep(400)
for (let i = 0; i < 3; i++) { await n.keyboard.press('BracketRight'); await sleep(400) }
await sleep(12000)
const after = await purse(n)
ok(after === before, `1. ★ non-owner ?tune=1 + ] x3: /api/purse ${before} -> ${after} (+${(after ?? 0) - (before ?? 0)})`)
ok(!(await toast(n)), '1. no "tune · +100,000 Marks" toast for a non-owner')
await n.screenshot({ path: `${out}/a-nonowner.png` }); await n.close()

// 2. owner (same test keeper, owner cookie)
const o = await open(true)
const isOwnerO = await o.evaluate(async () => (await (await fetch('/api/owner', { cache: 'no-store' })).json()).owner)
ok(isOwnerO === true, `owner cookie: /api/owner ${isOwnerO}`)
const b2 = await purse(o)
await o.keyboard.press('KeyW'); await sleep(400); await o.keyboard.press('BracketRight')
ok(await poll(async () => (await purse(o)) === (b2 ?? 0) + 100000, 60000), `2. ★ owner ?tune=1 + ]: /api/purse ${b2} -> ${await purse(o)} (+100,000)`)
await o.screenshot({ path: `${out}/b-owner.png` })
// leave the test keeper where it started: take the 100,000 back
await o.evaluate(async () => { await fetch('/api/purse', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op: 'move', delta: -100000 }) }) })
await o.close()

ok(errs.length === 0, `3. 0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
await br.close()
console.log(fails.length ? `FAIL ${fails.length}` : 'ALL PASS')
process.exit(fails.length ? 1 : 0)
