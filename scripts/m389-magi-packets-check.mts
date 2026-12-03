// BETA M389 s1: Magi PACKETS, played on prod with a SIGNED-IN test keeper (dummy_packets: a `dummy-m389-*` google sub, never a
// real Google id, never Alex's account). Each run resets that keeper's purse + collection rows, then seeds 60 Marks.
//   1. /magi lobby: the packet tile shows its price and ★ the ODDS line before buying
//   2. a FORGED roll (body names the cards) is ★ refused 400: purse and collection unchanged
//   3. Open a packet: ★ purse drops by the price (server + page), ★ N cards land in the server collection, ★ the reveal turns
//      over exactly those cards (matched against the server's packet log)
//   4. the collection view lists them (owned counts + finish)
//   5. a second packet, then with too few Marks: ★ the buy is refused (409 + the button is off), nothing changes
//   6. reload: ★ the collection is kept (server)    0 page errors.
//   npx tsx scripts/m389-magi-packets-check.mts [--phone] [--url https://ather.games] [--out dir]
// ⚠ Writes the LIVE accounts db (data/accounts.db) for the test keeper only: run from the repo root, on the box.
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, mkdirSync } from 'node:fs'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'
if (!process.env.ATHER_SESSION_SECRET) {
  const m = readFileSync('.env', 'utf8').match(/^ATHER_SESSION_SECRET=(.*)$/m)
  if (m) process.env.ATHER_SESSION_SECRET = m[1].trim()
}
const { mintSession } = await import('../src/lib/accounts/session')
const { upsertGoogleAccount, claimUsername, accountsDb } = await import('../src/lib/accounts/db')
const P = await import('../src/lib/accounts/purse')
const C = await import('../src/lib/accounts/magi-collection')
const { PACKET } = await import('../src/app/magii/lib/packets')

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const phone = process.argv.includes('--phone')
const url = flag('--url', 'https://ather.games'), out = flag('--out', `/tmp/m389-packets-${phone ? '390' : 'desk'}`)
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const errs: string[] = [], fails: string[] = []
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails.push(m) }
const poll = async (fn: () => Promise<boolean>, ms = 20000, step = 300) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(step) } return false }
const UA_PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'

const a = upsertGoogleAccount('dummy-m389-packets', null, null)
if (!a.username) { const c = claimUsername(a.user_id, 'dummy_packets'); if (!c.ok) throw new Error(`claim: ${JSON.stringify(c)}`) }
const uid = a.user_id
C.getCollection(uid)   // tables exist
for (const t of ['purses', 'purse_migrations', 'purse_tables', 'magi_cards', 'magi_packets']) accountsDb().prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(uid)
const SEED = PACKET.price * 2 + 10
P.migrate(uid, 'magi:local', SEED)   // the page then has nothing local to pour
ok(P.getPurse(uid).marks === SEED && C.getCollection(uid).total === 0, `reset: test keeper has ${SEED} Marks, no cards`)

const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', protocolTimeout: 300000, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const host = new URL(url).hostname
const ctx = await br.createBrowserContext()
const p: Page = await ctx.newPage()
await skipMagiTutorial(p)  // M401: past the first-visit lesson offer
if (phone) { await p.setUserAgent(UA_PHONE); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }) }
else await p.setViewport({ width: 1280, height: 800 })
p.on('pageerror', e => errs.push(String(e)))
await p.setCookie({ name: 'ather_session', value: mintSession(uid, 'dummy_packets'), domain: host, path: '/', httpOnly: true })

const purseText = () => p.evaluate(() => [...document.querySelectorAll('p')].map(e => e.textContent ?? '').find(t => /in your purse|play coins/.test(t)) ?? '')
const shows = (n: number) => poll(async () => (await purseText()).includes(`⬡ ${n} Marks in your purse`))
const api = (body: Record<string, unknown>) => p.evaluate(async (b: Record<string, unknown>) => { const r = await fetch('/api/magi/packet', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }); return { status: r.status, j: await r.json() } }, body)
const click = async (sel: string) => { const el = await p.waitForSelector(sel, { visible: true, timeout: 15000 }); await el!.evaluate(e => e.scrollIntoView({ block: 'center' })); await sleep(150); if (phone) await el!.tap(); else await el!.click() }
const lastLog = () => JSON.parse((accountsDb().prepare('SELECT cards FROM magi_packets WHERE user_id = ? ORDER BY id DESC LIMIT 1').get(uid) as { cards: string }).cards) as { id: string; finish: string }[]

// 1. lobby + odds
await p.goto(`${url}/magi`, { waitUntil: 'networkidle2', timeout: 90000 })
ok(await shows(SEED), `the lobby shows ${SEED} Marks: "${await purseText()}"`)
const odds = await p.$eval('[data-magi-odds]', e => e.textContent ?? '').catch(() => '')
ok(/shimmer card \d/.test(odds) && /gleam card \d/.test(odds) && /plain \d/.test(odds) && !odds.startsWith('Odds: Odds'), `★ odds line on the packet before buying: "${odds}"`)
const price = await p.$eval('[data-packet-price]', e => e.getAttribute('data-packet-price')).catch(() => null)
ok(price === String(PACKET.price), `price shown = ${price}`)
const tile = await p.$('[data-magi-packets]')
await tile!.evaluate(e => e.scrollIntoView({ block: 'center' }))
await sleep(300)
await p.screenshot({ path: `${out}/a-packet-tile.png` })
const sideways = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
ok(sideways <= 1, `no sideways scroll (${sideways}px)`)

// 2. forged roll refused
const forged = await api({ op: 'open', cards: [{ id: 'storm-lightning-fox', finish: 'shimmer' }, { id: 'storm-lightning-fox', finish: 'shimmer' }] })
ok(forged.status === 400 && P.getPurse(uid).marks === SEED && C.getCollection(uid).total === 0, `★ a forged client roll is refused (${forged.status} ${JSON.stringify(forged.j)}): purse ${P.getPurse(uid).marks}, cards ${C.getCollection(uid).total}`)
const forged2 = await api({ op: 'open', seed: 'x' })
ok(forged2.status === 400 && P.getPurse(uid).marks === SEED, `★ a client seed is refused too (${forged2.status})`)

// 3. open a packet
await click('[data-magi-packet-open]')
ok(await poll(async () => !!(await p.$('[data-magi-reveal]'))), 'the reveal opens')
await sleep(500)
await p.screenshot({ path: `${out}/b-reveal-turning.png` })
ok(await poll(async () => (await p.$eval('[data-magi-reveal]', e => e.getAttribute('data-shown'))) === String(PACKET.cards), 10000), `the reveal turns over all ${PACKET.cards}`)
await sleep(700)
await p.screenshot({ path: `${out}/c-revealed.png` })
const shownCards = await p.$$eval('[data-reveal-card]', els => els.map(e => ({ id: e.getAttribute('data-reveal-card'), finish: e.getAttribute('data-reveal-finish'), on: e.getAttribute('data-revealed') })))
const log = lastLog()
ok(JSON.stringify(shownCards.map(c => ({ id: c.id, finish: c.finish }))) === JSON.stringify(log) && shownCards.every(c => c.on === '1'), `★ the reveal shows the server's roll: ${shownCards.map(c => `${c.id}${c.finish !== 'plain' ? `(${c.finish})` : ''}`).join(', ')}`)
ok(P.getPurse(uid).marks === SEED - PACKET.price, `★ purse dropped by ${PACKET.price} on the server: ${P.getPurse(uid).marks}`)
ok(C.getCollection(uid).total === PACKET.cards, `★ ${PACKET.cards} cards in the server collection (${C.getCollection(uid).total})`)

// 4. Done -> collection
await click('[data-magi-reveal-done]')
ok(await shows(SEED - PACKET.price), `★ the page purse drops to ${SEED - PACKET.price}`)
ok(await poll(async () => (await p.$eval('[data-magi-collection]', e => e.getAttribute('data-total'))) === String(PACKET.cards)), 'the collection view lists the cards')
const owned = await p.$$eval('[data-owned-card]', els => els.map(e => Number(e.getAttribute('data-owned-n'))).reduce((s, n) => s + n, 0))
ok(owned === PACKET.cards, `owned counts sum to ${owned}`)
await (await p.$('[data-magi-collection]'))!.evaluate(e => e.scrollIntoView({ block: 'center' }))
await sleep(400)
await p.screenshot({ path: `${out}/d-collection.png` })

// 5. a second packet, then too few
await click('[data-magi-packet-open]')
ok(await poll(async () => (await p.$eval('[data-magi-reveal]', e => e.getAttribute('data-shown')).catch(() => '')) === String(PACKET.cards), 15000), 'second packet revealed')
await click('[data-magi-reveal-done]')
const left = SEED - PACKET.price * 2
ok(await shows(left) && P.getPurse(uid).marks === left && C.getCollection(uid).total === PACKET.cards * 2, `second packet: purse ${left}, ${PACKET.cards * 2} cards`)
const off = await p.$eval('[data-magi-packet-open]', e => (e as HTMLButtonElement).disabled)
ok(off, `★ with ${left} Marks the Open button is off`)
const short = await api({ op: 'open' })
ok(short.status === 409 && P.getPurse(uid).marks === left && C.getCollection(uid).total === PACKET.cards * 2 && C.getCollection(uid).packets === 2, `★ too few Marks: the server refuses (${short.status}), nothing changes`)
await p.screenshot({ path: `${out}/e-too-few.png` })

// 6. reload keeps it
await p.reload({ waitUntil: 'networkidle2' })
ok(await shows(left), `reload: purse ${left}`)
await click('[data-magi-collection-toggle]')
ok(await poll(async () => (await p.$eval('[data-magi-collection]', e => e.getAttribute('data-total'))) === String(PACKET.cards * 2)), `★ reload keeps the collection (${PACKET.cards * 2})`)

ok(errs.length === 0, `0 page errors ${errs.slice(0, 3).join(' | ')}`)
await br.close()
console.log(fails.length ? `\nFAIL ${fails.length}` : '\nALL PASS', `(${phone ? '390 phone' : '1280 desktop'}; shots ${out})`)
process.exit(fails.length ? 1 : 0)
