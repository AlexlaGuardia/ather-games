// BETA M390 s1: the Magi DECK BUILDER, played on prod with a SIGNED-IN test keeper (dummy_decks: a `dummy-m390-*` google
// sub, never a real Google id, never Alex's account). Each run resets that keeper's purse, cards and decks.
//   1. EMPTY collection: the deck tile says starter, and ★ a table deals the starter (96, the house deck)
//   2. grant 3 copies of a non-house card (2 plain + 1 gleam), reload, Build: −3 of a house card, +3 of it, ★ Save at 96
//   3. a FORGED save (4 copies when you own 3; a 95-card deck; an unknown card) is ★ refused 400, the saved deck unchanged
//   4. reload: ★ the built deck is kept (server)
//   5. Sit Down: ★ the table deals FROM THE SAVED DECK (3 of the card, 1 of the trimmed one, 96)    0 page errors.
//   npx tsx scripts/m390-magi-deck-check.mts [--phone] [--url https://ather.games] [--out dir]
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
const D = await import('../src/lib/accounts/magi-decks')
const { STARTER, HOUSE_IDS } = await import('../src/app/magii/lib/deck')
const { POOL } = await import('../src/app/magii/lib/packets')

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const phone = process.argv.includes('--phone')
const url = flag('--url', 'https://ather.games'), out = flag('--out', `/tmp/m390-deck-${phone ? '390' : 'desk'}`)
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const errs: string[] = [], fails: string[] = []
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails.push(m) }
const poll = async (fn: () => Promise<boolean>, ms = 20000, step = 300) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(step) } return false }
const UA_PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'

const a = upsertGoogleAccount('dummy-m390-decks', null, null)
if (!a.username) { const c = claimUsername(a.user_id, 'dummy_decks'); if (!c.ok) throw new Error(`claim: ${JSON.stringify(c)}`) }
const uid = a.user_id
D.getMyDeck(uid)   // tables exist
for (const t of ['purses', 'purse_migrations', 'purse_tables', 'magi_cards', 'magi_packets', 'magi_decks', 'magi_deck_current']) accountsDb().prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(uid)
P.migrate(uid, 'magi:local', 10)
ok(C.getCollection(uid).total === 0 && D.getMyDeck(uid).starter, 'reset: no cards, starter deck')

const WILD = POOL.find(c => !HOUSE_IDS.has(c.id))!.id
const TRIM = STARTER[0].id

const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', protocolTimeout: 300000, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const host = new URL(url).hostname
const ctx = await br.createBrowserContext()
const p: Page = await ctx.newPage()
await skipMagiTutorial(p)
if (phone) { await p.setUserAgent(UA_PHONE); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }) }
else await p.setViewport({ width: 1280, height: 800 })
p.on('pageerror', e => errs.push(String(e)))
await p.setCookie({ name: 'ather_session', value: mintSession(uid, 'dummy_decks'), domain: host, path: '/', httpOnly: true })

const click = async (sel: string) => { const el = await p.waitForSelector(sel, { visible: true, timeout: 15000 }); await el!.evaluate(e => e.scrollIntoView({ block: 'center' })); await sleep(150); if (phone) await el!.tap(); else await el!.click() }
const attr = (sel: string, n: string) => p.$eval(sel, (e, n) => e.getAttribute(n as string), n).catch(() => null)
const api = (body: unknown) => p.evaluate(async (b: unknown) => { const r = await fetch('/api/magi/deck', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }); return { status: r.status, j: await r.json() } }, body)
type Deal = { from: string; size: number; counts: Record<string, number> }
const deal = () => p.evaluate(() => (window as unknown as { __magiDeal?: unknown }).__magiDeal ?? null) as Promise<Deal | null>
const sitDown = async () => {
  await p.evaluate(() => { (window as unknown as { __magiDeal?: unknown }).__magiDeal = null })
  if (await p.$('[data-stake="0"]')) await click('[data-stake="0"]')
  const btn = await p.evaluateHandle(() => [...document.querySelectorAll('button')].find(b => /^Sit Down/.test(b.textContent?.trim() ?? '')) ?? null)
  const el = btn.asElement() as import('puppeteer-core').ElementHandle<Element> | null
  if (!el) return null
  await el.evaluate(e => e.scrollIntoView({ block: 'center' })); await sleep(150)
  if (phone) await el.tap(); else await el.click()
  await poll(async () => !!(await deal()), 15000)
  return deal()
}

// 1. empty collection -> the starter
await p.goto(`${url}/magi`, { waitUntil: 'networkidle2', timeout: 90000 })
ok(await poll(async () => (await attr('[data-magi-deck]', 'data-deck-status')) === 'starter'), `the deck tile says starter (${await attr('[data-magi-deck]', 'data-deck-status')})`)
await (await p.$('[data-magi-deck]'))!.evaluate(e => e.scrollIntoView({ block: 'center' }))
await sleep(300)
await p.screenshot({ path: `${out}/a-starter-tile.png` })
const d0 = await sitDown()
ok(d0 && d0.size === 96 && d0.from === 'tavern' && Object.keys(d0.counts).every(id => HOUSE_IDS.has(id)) && Object.values(d0.counts).every(n => n === 4), `★ empty collection: the table deals the starter (${d0?.from}, ${d0?.size} cards)`)
await sleep(800)
await p.screenshot({ path: `${out}/b-starter-table.png` })

// 2. own 3 of a non-house card, build, save
const ins = accountsDb().prepare('INSERT INTO magi_cards (user_id, card_id, finish, n) VALUES (?, ?, ?, ?)')
ins.run(uid, WILD, 'plain', 2); ins.run(uid, WILD, 'gleam', 1)
await p.goto(`${url}/magi`, { waitUntil: 'networkidle2', timeout: 90000 })
await click('[data-deck-build]')
ok(await poll(async () => !!(await p.$(`[data-deck-row="${WILD}"]`))), `the builder lists the owned card ${WILD}`)
ok((await attr(`[data-deck-row="${WILD}"]`, 'data-max')) === '3', `★ owned count respected: max ${await attr(`[data-deck-row="${WILD}"]`, 'data-max')} (2 plain + 1 gleam)`)
for (let i = 0; i < 3; i++) await click(`[data-deck-row="${TRIM}"] [data-deck-minus]`)
ok((await attr('[data-deck-editor]', 'data-deck-total')) === '93' && (await p.$eval('[data-deck-save]', e => (e as HTMLButtonElement).disabled)), '93 cards: Save is off')
for (let i = 0; i < 4; i++) await click(`[data-deck-row="${WILD}"] [data-deck-plus]`).catch(() => {})
ok((await attr(`[data-deck-row="${WILD}"]`, 'data-n')) === '3', `+ stops at what you own (${await attr(`[data-deck-row="${WILD}"]`, 'data-n')})`)
ok((await attr('[data-deck-editor]', 'data-deck-total')) === '96', 'the count reaches 96')
await (await p.$(`[data-deck-row="${WILD}"]`))!.evaluate(e => e.scrollIntoView({ block: 'center' }))
await sleep(300)
await p.screenshot({ path: `${out}/c-builder.png` })
await click('[data-deck-save]')
ok(await poll(async () => (await attr('[data-magi-deck]', 'data-deck-status')) === 'built'), 'saved: the tile says built')
const saved = D.getMyDeck(uid)
ok(!saved.starter && saved.cards.find(c => c.id === WILD)?.n === 3 && saved.cards.find(c => c.id === TRIM)?.n === 1, `★ the server holds the built deck (${saved.ref})`)

// 3. forged saves refused
const legal = saved.cards
const f1 = await api({ cards: legal.map(c => c.id === WILD ? { ...c, n: 4 } : c.id === STARTER[1].id ? { ...c, n: 3 } : c) })
ok(f1.status === 400 && D.getMyDeck(uid).ref === saved.ref, `★ forged count (4 owned 3) refused ${f1.status}: ${JSON.stringify(f1.j.errors ?? f1.j)}`)
const f2 = await api({ cards: legal.map(c => c.id === STARTER[1].id ? { ...c, n: 3 } : c) })
ok(f2.status === 400 && D.getMyDeck(uid).ref === saved.ref, `★ a 95-card deck refused ${f2.status}`)
const f3 = await api({ cards: [...legal, { id: 'void-nothing-cat', n: 1 }] })
ok(f3.status === 400 && D.getMyDeck(uid).ref === saved.ref, `★ an unknown card refused ${f3.status}`)
const f4 = await api({ cards: legal, ref: 'deck_aaaaaaaaaaaa' })
ok(f4.status === 400, `an extra field refused ${f4.status}`)

// 4. reload keeps it
await p.reload({ waitUntil: 'networkidle2' })
ok(await poll(async () => (await attr('[data-magi-deck]', 'data-deck-status')) === 'built' && (await attr('[data-magi-deck]', 'data-deck-ref')) === saved.ref), `★ reload keeps the deck (${await attr('[data-magi-deck]', 'data-deck-ref')})`)
await (await p.$('[data-magi-deck]'))!.evaluate(e => e.scrollIntoView({ block: 'center' }))
await sleep(300)
await p.screenshot({ path: `${out}/d-built-tile.png` })

// 5. the table deals the saved deck
const d1 = await sitDown()
ok(d1 && d1.from === saved.ref && d1.size === 96 && d1.counts[WILD] === 3 && d1.counts[TRIM] === 1, `★ the table deals the saved deck (${d1?.from}: ${WILD} x${d1?.counts[WILD]}, ${TRIM} x${d1?.counts[TRIM]}, ${d1?.size})`)
await sleep(800)
await p.screenshot({ path: `${out}/e-built-table.png` })
const sideways = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
ok(sideways <= 1, `no sideways scroll (${sideways}px)`)

ok(errs.length === 0, `0 page errors ${errs.slice(0, 3).join(' | ')}`)
await br.close()
// leave the keeper on the starter so neighbour checks are unaffected
D.resetDeck(uid)
console.log(fails.length ? `\nFAIL ${fails.length}` : '\nALL PASS', `(${phone ? '390 phone' : '1280 desktop'}; shots ${out})`)
process.exit(fails.length ? 1 : 0)
