// BETA M491 s1 + s3: the Magi STORE, played on prod with a SIGNED-IN test keeper (dummy_store: a `dummy-m491-*`
// google sub, never a real Google id, never Alex's account). Each run resets that keeper's purse, cards, store rows.
// s3 (Alex 12-09 picked layout A SHELF): the hub's Store tab IS the shelf (hero = the day's singles in one panel, then the
// packet rows, then the sleeves); the old lobby tile + "Open store" step is gone from hub b (?home=0 keeps it).
//   1. /magi hub b: the Store tab opens the SHELF: ★ 10 singles = the server's day set, ★ layout (hero above packets above
//      sleeves, 3 across at 390 / 5 across at 1280, one packet row with its icon + price under it), no sideways scroll
//   2. ★ the same 10 across 2 reloads (date-seeded)
//   3. buy one: ★ purse drops by its price (server + store chip), ★ the card lands in the server collection + deck owned
//   4. buy a sleeve + equip it: ★ server equipped
//   5. ★ open a packet from its row: purse -PACKET.price, PACKET.cards cards revealed, collection +PACKET.cards
//   6. reload: purse matches; the sleeve is still on; sit at a table: ★ every card back wears it.   0 page errors.
//   npx tsx scripts/m491-magi-store-check.mts [--phone] [--url https://ather.games] [--out dir]
// ⚠ Writes the LIVE accounts db (data/accounts.db) for the test keeper only: run from the repo root, on the box.
//   Against a dev server set ACCOUNTS_DB_PATH=data/accounts-dev.db.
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
const S = await import('../src/lib/accounts/magi-store')
const { dailySingles, dayKey, STORE_PRICES, storeCardLabel, SHELF_COPY } = await import('../src/app/magii/lib/store')
const { poolCard, oddsLine } = await import('../src/app/magii/lib/packets')

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const phone = process.argv.includes('--phone')
const url = flag('--url', 'https://ather.games'), out = flag('--out', `/tmp/m491-store-${phone ? '390' : 'desk'}`)
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const errs: string[] = [], fails: string[] = []
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails.push(m) }
const poll = async (fn: () => Promise<boolean>, ms = 20000, step = 300) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(step) } return false }
const UA_PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'

const a = upsertGoogleAccount(`dummy-m491-store${phone ? '-390' : ''}`, null, null)
if (!a.username) { const c = claimUsername(a.user_id, phone ? 'dummy_store390' : 'dummy_store'); if (!c.ok) throw new Error(`claim: ${JSON.stringify(c)}`) }
const uid = a.user_id
S.getStore(uid)   // tables exist
for (const t of ['purses', 'purse_migrations', 'purse_tables', 'magi_cards', 'magi_packets', 'magi_store_buys', 'magi_sleeves', 'magi_profile']) accountsDb().prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(uid)
const SEED = 300
P.migrate(uid, 'magi:local', SEED)
ok(P.getPurse(uid).marks === SEED && C.getCollection(uid).total === 0 && S.equippedSleeve(uid) === 'classic', `reset: test keeper has ${SEED} Marks, no cards, classic sleeve`)

const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', protocolTimeout: 300000, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const host = new URL(url).hostname
const ctx = await br.createBrowserContext()
const p: Page = await ctx.newPage()
await skipMagiTutorial(p)
if (phone) { await p.setUserAgent(UA_PHONE); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }) }
else await p.setViewport({ width: 1280, height: 800 })
p.on('pageerror', e => errs.push(String(e)))
await p.setCookie({ name: 'ather_session', value: mintSession(uid, phone ? 'dummy_store390' : 'dummy_store'), domain: host, path: '/', httpOnly: true })

const { PACKET } = await import('../src/app/magii/lib/packets')
const lobby = () => attr('[data-home-purse]', 'data-home-purse')
const shows = (n: number) => poll(async () => (await lobby()) === String(n))
const attr = (sel: string, n: string) => p.$eval(sel, (e, n) => e.getAttribute(n as string), n).catch(() => null)
const click = async (sel: string) => { const el = await p.waitForSelector(sel, { visible: true, timeout: 15000 }); await el!.evaluate(e => e.scrollIntoView({ block: 'center' })); await sleep(150); if (phone) await el!.tap(); else await el!.click() }
const shown = () => p.$$eval('[data-store-single]', els => els.map(e => `${e.getAttribute('data-store-single')}|${e.getAttribute('data-store-finish')}|${e.getAttribute('data-store-price')}`))
// the tab is a DOM click: on a dev server the Next badge sits over the Store tab at 390 and eats a tap
const openStore = async () => { await p.waitForSelector('[data-home-tab="shop"]', { timeout: 15000 }); await p.$eval('[data-home-tab="shop"]', e => (e as HTMLElement).click()); const r = await poll(async () => (await p.$$('[data-store-single]')).length === 10, 45000); if (!r) await p.screenshot({ path: `${out}/x-store-not-open.png` }); return r }
const closeStore = () => click('[data-home-tab="play"]')   // M570: the Store is a tab now (leave it = the Play tab)
const day = dayKey()
const expect = dailySingles(day).map(s => `${s.id}|${s.finish}|${s.price}`)
const scrollTo = async (sel: string) => { await p.$eval(sel, e => e.scrollIntoView({ block: 'start' })).catch(() => {}); await sleep(500) }

// 1. hub b -> the Store tab = the shelf
await p.goto(`${url}/magi`, { waitUntil: 'networkidle2', timeout: 90000 })
ok(await shows(SEED), `hub b shows ${SEED} Marks (${await lobby()})`)
ok(await openStore(), 'the Store tab opens with 10 singles')
ok((await attr('[data-magi-store]', 'data-store-layout')) === 'shelf', 'the store is the SHELF layout')
const s1 = await shown()
ok(s1.length === 10 && JSON.stringify(s1) === JSON.stringify(expect), `★ 10 singles = the server's ${day} set: ${s1.map(x => x.split('|')[0]).join(', ')}`)
ok((await attr('[data-magi-store]', 'data-day')) === day, `store day = ${day}`)
const lay = await p.evaluate(() => {
  // (no named arrows in here: tsx injects __name, which the page does not have)
  const [hero, pk, sl, icon, price, open] = ['[data-store-hero]', '[data-packet-row]', '[data-store-sleeves]', '[data-packet-icon]', '[data-packet-price]', '[data-magi-packet-open]']
    .map(s => document.querySelector(s)?.getBoundingClientRect() ?? null)
  const singles = [...document.querySelectorAll('[data-store-single]')].map(e => e.getBoundingClientRect())
  const firstRowTop = singles[0]?.top ?? 0
  const perRow = singles.filter(b => Math.abs(b.top - firstRowTop) < 4).length
  const inHero = !!hero && singles.every(b => b.top >= hero.top && b.bottom <= hero.bottom + 1)
  return { order: !!(hero && pk && sl && hero.bottom <= pk.top && pk.bottom <= sl.top), perRow, inHero,
    rows: document.querySelectorAll('[data-packet-row]').length,
    priceUnderIcon: !!(icon && price && price.top >= icon.bottom - 1), openBeside: !!(icon && open && open.left >= icon.right) }
})
ok(lay.order, '★ layout: the singles hero is above the packet rows, the packets above the sleeves')
ok(lay.inHero, '★ every single sits in the hero panel')
ok(lay.perRow === (phone ? 3 : 5), `★ the shelf is ${phone ? 3 : 5} across (${lay.perRow})`)
ok(lay.rows === 1 && lay.priceUnderIcon && lay.openBeside, `★ one packet row: price under the icon, Open beside it ${JSON.stringify(lay)}`)
// s4 (review FAIL + Magii 66a7ae1): labels = canon RUNE names, ONE Marks symbol, the shiny + Gleam/Shimmer lines,
// the packet row says what is inside before the odds
const labs = await p.$$eval('[data-store-single]', els => els.map(e => [e.getAttribute('data-store-single') ?? '', (e.querySelector('[data-store-label]') as HTMLElement | null)?.innerText ?? '']))
const labOk = labs.length === 10 && labs.every(([id, t]) => { const L = storeCardLabel(id); const sp = poolCard(id)?.spirit ?? '?'; return !!L && t.split('\n')[0].trim() === L.title && !t.toLowerCase().includes(sp.toLowerCase()) })
ok(labOk, `★ every card is labelled by its rune name, never the species: ${labs.map(([, t]) => t.replace(/\n/g, ' / ')).join(', ')}`)
const marks = await p.evaluate(() => {
  const root = document.querySelector('[data-magi-store]'); if (!root) return { coins: 0, bare: -1 }
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let coins = 0, bare = 0; const where: string[] = []
  for (let t = w.nextNode(); t; t = w.nextNode()) {
    const n = (t.textContent ?? '').split('⬡').length - 1; if (!n) continue
    const el = t.parentElement as HTMLElement
    if (el.getAttribute('aria-hidden') !== null && /gradient/.test(el.style.background)) coins += n; else { bare += n; where.push((el.textContent ?? '').slice(0, 30)) }
  }
  return { coins, bare, where }
})
ok(marks.bare === 0 && marks.coins >= 12, `★ one Marks symbol: every mark in the store is the hub's gold coin (${marks.coins} coins, ${marks.bare} bare ${JSON.stringify((marks as { where?: string[] }).where ?? [])})`)
ok((await p.$eval('[data-store-shiny-line]', e => (e as HTMLElement).innerText).catch(() => '')) === SHELF_COPY.shinyLine, `the shiny line shows: ${SHELF_COPY.shinyLine}`)
ok((await p.$eval('[data-store-finish-explain]', e => (e as HTMLElement).innerText).catch(() => '')) === SHELF_COPY.finishExplain, `the Gleam/Shimmer line shows: ${SHELF_COPY.finishExplain}`)
ok(await p.evaluate(() => { const a = document.querySelector('[data-packet-inside]')?.getBoundingClientRect(), b = document.querySelector('[data-magi-odds]')?.getBoundingClientRect(); return !!(a && b && a.bottom <= b.top + 1) }), '★ the packet row says what is inside first, the odds under it')
// s5 (Alex 12-09: shinies halved): the packet row's shown odds read the new numbers, = the server's roll config
const oddsShown = await p.$eval('[data-magi-odds]', e => (e as HTMLElement).innerText).catch(() => '')
ok(oddsShown.includes('plain 96.5%, a gleam card 3%, a shimmer card 0.5%.') && oddsShown === oddsLine(), `★ packet odds read the halved numbers: "${oddsShown}"`)
await sleep(500)
await p.screenshot({ path: `${out}/a-store-top.png` })
const sideways = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
ok(sideways <= 1, `no sideways scroll (${sideways}px)`)

// 2. same across two reloads
for (const n of [1, 2]) {
  await p.reload({ waitUntil: 'networkidle2' })
  ok(await openStore(), `reload ${n}: store opens`)
  const sN = await shown()
  ok(JSON.stringify(sN) === JSON.stringify(s1), `★ reload ${n}: the same 10 singles`)
}

// 3. buy the cheapest single
const pick = dailySingles(day).slice().sort((x, y) => x.price - y.price)[0]
await click(`[data-store-buy="${pick.slot}"]`)
ok(await poll(async () => (await attr(`[data-store-slot="${pick.slot}"]`, 'data-store-bought')) === '1'), `the slot says bought (${pick.id} ${pick.finish})`)
const left1 = SEED - pick.price
ok(P.getPurse(uid).marks === left1, `★ server purse dropped by ${pick.price}: ${P.getPurse(uid).marks}`)
ok(await poll(async () => (await attr('[data-store-marks]', 'data-store-marks')) === String(left1)), `★ the store chip shows ${left1}`)
ok(C.getCollection(uid).cards.some(c => c.id === pick.id && c.finish === pick.finish && c.n === 1), `★ ${pick.id} (${pick.finish}) is in the server collection`)
await sleep(300)
await p.screenshot({ path: `${out}/c-bought-single.png` })
const deckOwned = await p.evaluate(async () => { const r = await fetch('/api/magi/deck', { cache: 'no-store' }); return (await r.json()).owned as { id: string; finish: string }[] })
ok(deckOwned.some(o => o.id === pick.id && o.finish === pick.finish), `★ the deck builder's owned list has ${pick.id}`)
const again = await p.evaluate(async (b: unknown) => { const r = await fetch('/api/magi/store', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }); return r.status }, { op: 'single', day, slot: pick.slot })
ok(again === 409 && P.getPurse(uid).marks === left1, `a second buy of the slot is refused (${again}), no debit`)

// 4. sleeve buy + equip
await click('[data-store-sleeve-buy="crimson"]')
const left2 = left1 - STORE_PRICES.sleeve
ok(await poll(async () => (await attr('[data-store-sleeve="crimson"]', 'data-store-owned')) === '1'), 'the crimson sleeve is owned')
ok(P.getPurse(uid).marks === left2, `★ sleeve debited ${STORE_PRICES.sleeve}: server ${P.getPurse(uid).marks}`)
await click('[data-store-equip="crimson"]')
ok(await poll(async () => (await attr('[data-store-sleeve="crimson"]', 'data-store-equipped')) === '1') && S.equippedSleeve(uid) === 'crimson', `★ crimson equipped (server ${S.equippedSleeve(uid)})`)
await sleep(300)
await p.screenshot({ path: `${out}/d-sleeve-equipped.png` })

// 5. a packet from its row
const tot0 = C.getCollection(uid).total
await scrollTo('[data-store-packets]')
await p.screenshot({ path: `${out}/b-store-packets.png` })
await click('[data-magi-packet-open]')
ok(await poll(async () => (await attr('[data-magi-reveal]', 'data-shown')) === String(PACKET.cards), 20000), `★ the packet reveal turns over ${PACKET.cards} cards`)
const cover = await p.evaluate(() => {
  const r = document.querySelector('[data-magi-reveal]') as HTMLElement | null; if (!r) return { ok: false, box: null, hits: 0 }
  const b = r.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight
  const pts = [[4, 4], [W - 4, 4], [W / 2, H / 2], [4, H - 4], [W - 4, H - 4]]
  const hits = pts.filter(([x, y]) => r.contains(document.elementFromPoint(x, y))).length
  return { ok: b.left <= 0 && b.top <= 0 && b.right >= W && b.bottom >= H && hits === pts.length, box: [b.left, b.top, b.right, b.bottom, W, H].map(Math.round), hits }
})
ok(cover.ok, `★ the reveal covers the whole viewport and is on top at all 4 corners + centre ${JSON.stringify(cover)}`)
const left3 = left2 - PACKET.price
ok(P.getPurse(uid).marks === left3 && C.getCollection(uid).total === tot0 + PACKET.cards, `★ packet: server purse ${P.getPurse(uid).marks} (= ${left3}), collection ${C.getCollection(uid).total} (= ${tot0 + PACKET.cards})`)
await sleep(900)   // UI settle: the last card's 520 ms flip finishes before the shot
await p.screenshot({ path: `${out}/e-packet-reveal.png` })
await click('[data-magi-reveal-done]')
ok(await poll(async () => (await attr('[data-store-marks]', 'data-store-marks')) === String(left3)), `★ the store chip shows ${left3} after the packet`)
await closeStore()
ok(await shows(left3), `★ the hub purse shows ${left3} (= server ${P.getPurse(uid).marks})`)

// 6. reload: purse + sleeve persist; then sit at the free table: the backs wear crimson
await p.reload({ waitUntil: 'networkidle2' })
ok(await shows(left3), `reload: hub purse ${left3}`)
ok(await openStore(), 'reload: store opens')
ok(await poll(async () => (await attr('[data-store-marks]', 'data-store-marks')) === String(left3)), `★ purse matches in both places after reload (${left3})`)
ok((await attr('[data-store-sleeve="crimson"]', 'data-store-equipped')) === '1', 'reload: crimson still equipped')
await closeStore()
if (await p.$('[data-stake="0"]')) await click('[data-stake="0"]')
await click('[data-home-play]')
const MINB = phone ? 1 : 3   // the phone table draws only the draw pile's back (opponents' hands are a count)
ok(await poll(async () => (await p.$$('[data-m359="back"]')).length >= MINB, 30000), 'the table deals (card backs on the table)')
await sleep(2500)
const backs = await p.$$eval('[data-m359="back"]', els => els.map(e => e.getAttribute('data-sleeve')))
ok(backs.length >= MINB && backs.every(b => b === 'crimson'), `★ every back on the table wears crimson (${backs.length}: ${[...new Set(backs)].join(',')})`)
const bg = await p.$eval('[data-m359="back"]', e => getComputedStyle(e).backgroundImage).catch(() => '')
ok(/58, 18, 24/.test(bg), `the back is drawn in the crimson colours (${bg.slice(0, 60)})`)
await p.screenshot({ path: `${out}/f-table-crimson.png` })

ok(errs.length === 0, `0 page errors${errs.length ? `: ${errs.slice(0, 3).join(' | ')}` : ''}`)
await br.close()
console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL PASS')
process.exit(fails.length ? 1 : 0)
