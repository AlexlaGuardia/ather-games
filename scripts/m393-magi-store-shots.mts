// ── M393 s2 MAGI STORE SCREENSHOTS (2026-12-07, magi lane) ──────────────────────────────────────────────────────────
// Google Play phone screenshots of REAL play on prod /magi, as PROPOSALS for Alex (nothing uploaded).
// Play: 2-8 phone shots, 9:16, each side 320-3840 px. We shoot 1080 x 1920 exactly: a 360 x 640 Android phone at DPR 3.
// A SIGNED-IN test keeper (google sub `dummy-m393-shots`, never a real Google id, never Alex's account), so the
// store, the deck builder and a packet are real; NOT the owner (no OWNER_KEY cookie), so no owner-only UI.
// Each run resets that keeper (purse 500 Marks, no cards, classic sleeve). Writes the LIVE accounts db for it only.
//   1 lobby · 2 store open · 3 packet reveal · 4 deck builder · 5 table dealt · 6 my hand after a draw · 7 a card played
// Asserts: every shot is 1080 x 1920; no 'dummy' / 'owner' / 'debug' text on screen; 0 page errors.
//   npx tsx scripts/m393-magi-store-shots.mts [--url https://ather.games] [--out docs/looks/m393-s2-2026-12-07/screens]
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'
if (!process.env.ATHER_SESSION_SECRET) {
  const m = readFileSync('.env', 'utf8').match(/^ATHER_SESSION_SECRET=(.*)$/m)
  if (m) process.env.ATHER_SESSION_SECRET = m[1].trim()
}
const { mintSession } = await import('../src/lib/accounts/session')
const { upsertGoogleAccount, claimUsername, accountsDb } = await import('../src/lib/accounts/db')
const P = await import('../src/lib/accounts/purse')
const S = await import('../src/lib/accounts/magi-store')

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m393-s2-2026-12-07/screens')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))   // UI settle only; gates are polls on the DOM
const fails: string[] = [], errs: string[] = []
const ok = (c: unknown, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails.push(m) }
const poll = async (fn: () => Promise<boolean>, ms = 30000, step = 300) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(step) } return false }
const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'

const a = upsertGoogleAccount('dummy-m393-shots', null, null)
if (!a.username) { const c = claimUsername(a.user_id, 'magi_player'); if (!c.ok) throw new Error(`claim: ${JSON.stringify(c)}`) }
const uid = a.user_id
S.getStore(uid)
for (const t of ['purses', 'purse_migrations', 'purse_tables', 'magi_cards', 'magi_packets', 'magi_store_buys', 'magi_sleeves', 'magi_profile']) accountsDb().prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(uid)
P.migrate(uid, 'magi:local', 500)
ok(P.getPurse(uid).marks === 500, 'reset: test keeper has 500 Marks')

const exe = process.env.CHROME ?? ['/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync)
const br = await puppeteer.launch({ executablePath: exe, protocolTimeout: 300000, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
try {
  const ctx = await br.createBrowserContext()
  const p: Page = await ctx.newPage()
  await skipMagiTutorial(p)
  await p.setUserAgent(UA)
  await p.setViewport({ width: 360, height: 640, isMobile: true, hasTouch: true, deviceScaleFactor: 3 })
  p.on('pageerror', e => errs.push(String(e)))
  await p.setCookie({ name: 'ather_session', value: mintSession(uid, 'magi_player'), domain: new URL(url).hostname, path: '/', httpOnly: true })
  const tap = async (sel: string) => { const el = await p.waitForSelector(sel, { visible: true, timeout: 20000 }); await el!.evaluate(e => e.scrollIntoView({ block: 'center' })); await sleep(200); await el!.tap() }
  const shot = async (n: string) => {
    const bad = await p.evaluate(() => (document.body.innerText.match(/dummy|owner|debug/i) ?? [''])[0])
    ok(!bad, `${n}: no dummy/owner/debug text on screen${bad ? ` (found "${bad}")` : ''}`)
    const f = `${out}/${n}.png`
    await p.screenshot({ path: f })
    const b = readFileSync(f), w = b.readUInt32BE(16), h = b.readUInt32BE(20)
    ok(w === 1080 && h === 1920, `${n}: ${w} x ${h} (Play phone 9:16)`)
  }
  const top = () => p.evaluate(() => window.scrollTo(0, 0))

  // 1 lobby
  await p.goto(`${url}/magi`, { waitUntil: 'networkidle2', timeout: 90000 })
  ok(await poll(async () => /Sit Down/.test(await p.evaluate(() => document.body.innerText))), 'the lobby shows')
  ok(await poll(async () => /500 Marks/.test(await p.evaluate(() => document.body.innerText))), 'the lobby shows the 500 Marks purse')
  await top(); await sleep(1500)
  await shot('01-lobby')

  // 2 store
  await tap('[data-magi-store-open]')
  ok(await poll(async () => (await p.$$('[data-store-single]')).length === 10), 'the store opens with 10 singles')
  await poll(async () => p.evaluate(() => [...document.images].every(i => i.complete)), 10000)
  await sleep(800)
  await shot('02-store')
  await tap('[data-magi-store-close]')

  // 3 a packet
  await tap('[data-magi-packet-open]')
  ok(await poll(async () => !!(await p.$('[data-magi-reveal]'))), 'the packet reveal opens')
  await poll(async () => { const s = await p.$eval('[data-magi-reveal]', e => e.getAttribute('data-shown')); const n = (await p.$$('[data-reveal-card]')).length; return !!s && Number(s) === n && n > 0 }, 15000)
  await sleep(1200)
  await shot('03-packet')
  await tap('[data-magi-reveal-done]')

  // 4 deck builder
  await p.goto(`${url}/magi`, { waitUntil: 'networkidle2', timeout: 90000 })
  await tap('[data-deck-build]')
  ok(await poll(async () => !!(await p.$('[data-deck-grid]'))), 'the deck builder opens')
  await poll(async () => p.evaluate(() => [...document.querySelectorAll('[data-deck-slot] img')].every(i => (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0)), 10000)
  await (await p.$('[data-deck-grid]'))!.evaluate(e => e.scrollIntoView({ block: 'start' }))
  await sleep(800)
  await shot('04-deck-builder')

  // 5 the table: a free solo seat
  await p.goto(`${url}/magi`, { waitUntil: 'networkidle2', timeout: 90000 })
  if (await p.$('[data-stake="0"]')) await tap('[data-stake="0"]')
  const btn = await p.evaluateHandle(() => [...document.querySelectorAll('button')].find(b => /^Sit Down/.test(b.textContent?.trim() ?? '')) ?? null)
  const el = btn.asElement() as import('puppeteer-core').ElementHandle<Element> | null
  ok(!!el, 'a Sit Down button')
  if (el) { await el.evaluate(e => e.scrollIntoView({ block: 'center' })); await sleep(200); await el.tap() }
  ok(await poll(async () => !!(await p.$('[data-testid="magii-draw"]')) || !!(await p.$('[data-testid="m376-phone-table"]')), 45000), 'Sit Down deals the table')
  await poll(async () => p.evaluate(() => [...document.images].every(i => i.complete)), 10000)
  await sleep(2500)
  await top()
  await shot('05-table')

  // 6 my turn: draw
  const myTurn = await poll(async () => p.evaluate(() => { const b = document.querySelector('[data-testid="magii-draw"]') as HTMLButtonElement | null; return !!b && !b.disabled }), 120000)
  ok(myTurn, 'my turn comes round')
  const HELD = '[data-testid="magii-hand-card"],[data-testid="magii-pending-card"]'
  const before = (await p.$$(HELD)).length
  if (myTurn) await tap('[data-testid="magii-draw"]')
  ok(await poll(async () => (await p.$$(HELD)).length === before + 1, 15000), `drew a card (${before} -> ${(await p.$$(HELD)).length})`)
  await sleep(1500)
  await shot('06-hand')

  // 7 play a card
  const hand = (await p.$$('[data-testid="magii-hand-card"]')).at(-1)
  if (hand) { await hand.tap(); await sleep(500); const h2 = (await p.$$('[data-testid="magii-hand-card"]')).at(-1); if (h2) await h2.tap() }
  ok(await poll(async () => Number(await p.$eval('[data-testid="magii-my-discard"]', e => e.getAttribute('data-count')).catch(() => '0')) >= 1, 15000), 'played a card to my discard')
  await sleep(1200)
  await shot('07-played')
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
} finally { await br.close() }
console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL PASS')
process.exit(fails.length ? 1 : 0)
