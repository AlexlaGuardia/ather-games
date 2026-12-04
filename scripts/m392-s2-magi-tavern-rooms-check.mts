// BETA M392 s2: SHARED TAVERN ROOMS on prod. Per viewport (390 phone + 1280 desktop), signed-out guests:
//   1. ★ two browser contexts sit at the Fallen Cap, SAME buy-in → the same table code, 2 real players, the tavern header
//   2. ★ two contexts at the Fallen Cap, DIFFERENT buy-ins (Free / 10) → two different tables, 1 real player each
// Then once, with a SIGNED-IN dummy_ account (session minted from ATHER_SESSION_SECRET, read from the env, never printed):
//   3. ★ the server refuses a hidden tavern's room (403, the signed hidden line) and a buy-in the tavern does not take (400);
//      a found tavern + tier is let into its room (then left at once). Nothing is bought, nothing settles.
//   OWNER-free. ATHER_SESSION_SECRET=... npx tsx scripts/m392-s2-magi-tavern-rooms-check.mts [--leg phone|desk|both|none] [--user dummy_fern]
import puppeteer, { type Page, type Browser } from 'puppeteer-core'
import { mkdirSync, existsSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'
import { signJwt, SESSION_COOKIE, SESSION_TTL_SEC } from '../src/lib/accounts/session'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const leg = flag('--leg', 'both'), USER = flag('--user', 'dummy_fern')
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m392-s2-2026-12-04')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const errs: string[] = [], fails: string[] = []
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails.push(m) }
const poll = async (fn: () => Promise<boolean>, ms = 30000, step = 300) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(step) } return false }
const UA_PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
type Probe = { code: string; seat: number | null; players: number; dealer: number | null; tavern: string | null; stake: number | null } | null

// ── 3. signed-in server refusals (fetch only) ──
async function signedIn() {
  console.log('── signed-in server gate')
  const SECRET = process.env.ATHER_SESSION_SECRET
  if (!SECRET) { ok(false, 'need ATHER_SESSION_SECRET for the signed-in leg'); return }
  if (!/^dummy_/.test(USER)) { ok(false, 'signed-in leg only ever runs on a dummy_ account'); return }
  const DB = '/root/ather-games/data/accounts.db'
  const ro = existsSync(DB) ? new DatabaseSync(DB, { readOnly: true }) : null
  const acct = ro?.prepare('SELECT user_id, username FROM accounts WHERE username = ?').get(USER) as { user_id: string; username: string } | undefined
  if (!acct) { ok(false, `no account ${USER}`); return }
  const games = Number((ro!.prepare('SELECT COUNT(*) AS n FROM purse_tables WHERE user_id = ? AND settled = 1').get(acct.user_id) as { n: number }).n)
  const now = Math.floor(Date.now() / 1000)
  const jwt = signJwt({ user_id: acct.user_id, username: acct.username, iat: now, exp: now + SESSION_TTL_SEC }, SECRET)
  const post = (body: unknown) => fetch(url + '/api/magi/quick', { method: 'POST', headers: { 'content-type': 'application/json', origin: url, cookie: `${SESSION_COOKIE}=${jwt}` }, body: JSON.stringify(body), cache: 'no-store' })
  console.log(`   ${USER}: ${games} games finished (server)`)
  const tav = await fetch(url + '/api/magi/tavern', { headers: { cookie: `${SESSION_COOKIE}=${jwt}` }, cache: 'no-store' }).then(r => r.json()) as { games: number; taverns: { id: string; open: boolean }[] }
  ok(tav.games === games && tav.taverns.find(t => t.id === 'michivile')?.open === (games >= 15), `/api/magi/tavern answers the session (${tav.games} games)`)
  if (games >= 15) { ok(false, `${USER} has found the Mooring Post already: pick a newer dummy_ account`); return }
  // a guest-claimed games count must NOT open it for a signed-in player: the server counts
  const r1 = await post({ op: 'join', guest: 'ignoredguest1', name: 'check', tavern: 'michivile', stake: 50, games: 999 })
  const j1 = await r1.json() as { error?: string }
  const left = 15 - games
  ok(r1.status === 403 && j1.error === `The Mooring Post is still hidden. Play ${left} more ${left === 1 ? 'game' : 'games'} of Magi to find it.`, `★ signed in: hidden tavern refused 403 even with games:999 claimed ("${j1.error}")`)
  const r2 = await post({ op: 'join', guest: 'ignoredguest1', name: 'check', tavern: 'fallen-cap', stake: 100 })
  const j2 = await r2.json() as { error?: string }
  ok(r2.status === 400 && j2.error === 'The Fallen Cap does not take that buy-in.', `★ signed in: wrong buy-in refused 400 ("${j2.error}")`)
  const r3 = await post({ op: 'join', guest: 'ignoredguest1', name: 'check', tavern: 'fallen-cap', stake: 0 })
  const j3 = await r3.json() as { state?: string; room?: string }
  ok(r3.status === 200 && j3.state === 'waiting' && j3.room === 'tav:fallen-cap:0', `signed in: the Fallen Cap Free room lets the account wait (${JSON.stringify(j3)})`)
  const r4 = await post({ op: 'leave', guest: 'ignoredguest1' })
  ok(r4.status === 200, 'left the line at once')
}

const br: Browser | null = leg === 'none' ? null : await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', protocolTimeout: 300000, args: ['--no-sandbox', '--disable-dev-shm-usage'] })

async function open(phone: boolean, tag: string) {
  const ctx = await br!.createBrowserContext()
  const p: Page = await ctx.newPage()
  await skipMagiTutorial(p)
  if (phone) { await p.setUserAgent(UA_PHONE); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }) }
  else await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${tag}: ${e}`))
  await p.goto(`${url}/magii`, { waitUntil: 'networkidle2', timeout: 60000 })
  return { ctx, p }
}
const tap = async (p: Page, phone: boolean, sel: string) => {
  const el = await p.waitForSelector(sel, { visible: true, timeout: 45000 })
  await el!.evaluate(e => e.scrollIntoView({ block: 'center' })); await sleep(150)
  if (phone) await el!.tap(); else await el!.click()
}
async function sit(p: Page, phone: boolean, stake: number) {
  await tap(p, phone, '[data-tavern="fallen-cap"]')
  await tap(p, phone, `[data-tavern-stake="${stake}"]`)
  await tap(p, phone, '[data-tavern-sit="fallen-cap"]')
}
const probe = (p: Page) => p.evaluate(() => (window as unknown as { __magiTable?: unknown }).__magiTable ?? null) as Promise<Probe>
const seated = (p: Page) => poll(async () => { const t = await probe(p); return !!t && t.seat !== null }, 40000)
const header = (p: Page) => p.$eval('[data-magi-tavern-at]', e => `${e.getAttribute('data-magi-tavern-at')}|${e.textContent}`).catch(() => '')

async function run(phone: boolean) {
  const L = phone ? '390' : '1280'
  console.log(`── leg ${L}`)
  // 1. same tavern, same tier → one table
  const A = await open(phone, `A${L}`), B = await open(phone, `B${L}`)
  const sitText = await (async () => { await tap(A.p, phone, '[data-tavern="fallen-cap"]'); return A.p.$eval('[data-tavern-sit="fallen-cap"]', e => e.textContent?.trim() ?? '').catch(() => '') })()
  ok(sitText === 'Sit down at the Fallen Cap', `${L} signed sit label ("${sitText}")`)
  await A.p.screenshot({ path: `${out}/${L}-a-lobby-room.png` })
  await tap(A.p, phone, '[data-tavern-stake="0"]'); await tap(A.p, phone, '[data-tavern-sit="fallen-cap"]')
  await sit(B.p, phone, 0)
  ok(await poll(async () => !!(await A.p.$('[data-magi-wait-tavern="fallen-cap"]'))), `${L} A: the waiting card names the tavern`)
  ok(await poll(async () => (await A.p.$eval('[data-quick-inline]', e => e.getAttribute('data-quick-inline')).catch(() => '0')) === '2', 10000), `${L} A: the Fallen Cap Free room counts 2`)
  await A.p.screenshot({ path: `${out}/${L}-b-waiting-two.png` })
  ok(await seated(A.p) && await seated(B.p), `${L} both seated`)
  await poll(async () => (await probe(A.p))?.players === 2 && (await probe(B.p))?.players === 2, 15000)
  const pa = await probe(A.p), pb = await probe(B.p)
  console.log(`   A=${JSON.stringify(pa)} B=${JSON.stringify(pb)}`)
  ok(pa && pb && pa.code === pb.code, `${L} ★ same tavern + same tier = the SAME table (${pa?.code})`)
  ok(pa?.players === 2 && pb?.players === 2 && pa.seat !== pb.seat, `${L} 2 real players, different chairs`)
  ok(pa?.tavern === 'fallen-cap' && pa.stake === 0, `${L} the table knows its tavern + tier`)
  if (phone) ok(await poll(async () => (await A.p.$eval('[data-magi-phone-tavern="fallen-cap"]', e => e.textContent ?? '').catch(() => '')) === 'The Fallen Cap', 15000), `${L} ★ the phone table shows the tavern name`)
  ok(await poll(async () => (await header(A.p)).startsWith('fallen-cap|') && (await header(A.p)).includes('The Fallen Cap'), 15000), `${L} ★ header names the tavern ("${await header(A.p)}")`)
  await sleep(2500)
  await A.p.screenshot({ path: `${out}/${L}-c-table-A.png` })
  await B.p.screenshot({ path: `${out}/${L}-c-table-B.png` })
  await A.ctx.close(); await B.ctx.close()

  // 2. same tavern, different tiers → two tables
  const C = await open(phone, `C${L}`), D = await open(phone, `D${L}`)
  await Promise.all([sit(C.p, phone, 0), sit(D.p, phone, 10)])
  ok(await poll(async () => (await C.p.$eval('[data-quick-inline]', e => e.getAttribute('data-quick-inline')).catch(() => '0')) === '1', 10000)
    && await poll(async () => (await D.p.$eval('[data-quick-inline]', e => e.getAttribute('data-quick-inline')).catch(() => '0')) === '1', 10000), `${L} Free and 10 wait in separate lines (1 each)`)
  await D.p.screenshot({ path: `${out}/${L}-d-waiting-tier10.png` })
  ok(await seated(C.p) && await seated(D.p), `${L} both seated after the wait`)
  await sleep(1500)
  const pc = await probe(C.p), pd = await probe(D.p)
  console.log(`   C=${JSON.stringify(pc)} D=${JSON.stringify(pd)}`)
  ok(pc && pd && pc.code !== pd.code, `${L} ★ different tiers = DIFFERENT tables (${pc?.code} / ${pd?.code})`)
  ok(pc?.players === 1 && pd?.players === 1 && pc.stake === 0 && pd.stake === 10, `${L} each alone with the regulars, at its own tier`)
  await sleep(2500)
  await D.p.screenshot({ path: `${out}/${L}-e-table-tier10.png` })
  await C.ctx.close(); await D.ctx.close()
}

await signedIn()
if (leg === 'phone' || leg === 'both') await run(true)
if (leg === 'desk' || leg === 'both') await run(false)
await br?.close()
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
console.log(fails.length ? `FAIL (${fails.length}): ${fails.join(' · ')}` : 'ALL PASS')
process.exit(fails.length ? 1 : 0)
