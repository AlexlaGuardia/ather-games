// BETA M390 s1 + s2 (SLOT GRID): the Magi DECK BUILDER, played on prod with a SIGNED-IN test keeper (dummy_decks: a
// `dummy-m390-*` google sub, never a real Google id, never Alex's account). Each run resets that keeper's purse, cards, decks.
//   1. EMPTY collection: the deck tile says starter, and ★ a table deals the starter (96, the house deck)
//   2. grant the Wildwood Life row; Build: ★ 4 element panels x 6 slots with card art; clear a slot, ★ a wrong-rune card is
//      refused in the locked row; clear the row, ★ it unlocks; ★ placing a Life card locks it to Life; fill, ★ Save at 24
//   3. ★ an illegal grid (each rule: empty slot, wrong rune, duplicate, two rows one rune, wrong element, unowned finish,
//      unowned card, extra field, s1 shape, 25 slots) is refused 400, the saved deck unchanged
//   4. reload: ★ the built grid is kept (server)
//   5. Sit Down: ★ the table deals FROM THE SAVED DECK: 24 cards x4 = 96    0 page errors.
//   M503 s6: hub b became the default /magi; this check drives the OLD lobby's deck tile, now at /magi?home=0.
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
const { HOUSE_IDS } = await import('../src/app/magii/lib/deck')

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
for (const t of ['purses', 'purse_migrations', 'purse_tables', 'magi_cards', 'magi_packets', 'magi_decks', 'magi_deck_current', 'magi_deck_list']) accountsDb().prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(uid)
P.migrate(uid, 'magi:local', 10)
ok(C.getCollection(uid).total === 0 && D.getMyDeck(uid).starter, 'reset: no cards, starter deck')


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
await p.goto(`${url}/magi?home=0`, { waitUntil: 'networkidle2', timeout: 90000 })
ok(await poll(async () => (await attr('[data-magi-deck]', 'data-deck-status')) === 'starter'), `the deck tile says starter (${await attr('[data-magi-deck]', 'data-deck-status')})`)
await (await p.$('[data-magi-deck]'))!.evaluate(e => e.scrollIntoView({ block: 'center' }))
await sleep(300)
await p.screenshot({ path: `${out}/a-starter-tile.png` })
const d0 = await sitDown()
ok(d0 && d0.size === 96 && d0.from === 'tavern' && Object.keys(d0.counts).every(id => HOUSE_IDS.has(id)) && Object.values(d0.counts).every(n => n === 4), `★ empty collection: the table deals the starter (${d0?.from}, ${d0?.size} cards)`)
await sleep(800)
await p.screenshot({ path: `${out}/b-starter-table.png` })

// 2. own the Wildwood Life row (fox plain + gleam, firefly plain, owl gleam), build it into the grid, save
const LIFE = ['mana-life-firefly', 'mana-life-fox', 'mana-life-owl']
const ins = accountsDb().prepare('INSERT INTO magi_cards (user_id, card_id, finish, n) VALUES (?, ?, ?, ?)')
ins.run(uid, LIFE[0], 'plain', 1); ins.run(uid, LIFE[1], 'plain', 1); ins.run(uid, LIFE[1], 'gleam', 1); ins.run(uid, LIFE[2], 'gleam', 1)
await p.goto(`${url}/magi?home=0`, { waitUntil: 'networkidle2', timeout: 90000 })
await click('[data-deck-build]')
ok(await poll(async () => !!(await p.$('[data-deck-grid]'))), 'the builder opens as a grid')
const shape = await p.evaluate(() => ({
  panels: [...document.querySelectorAll('[data-deck-panel]')].map(e => e.getAttribute('data-deck-panel')).join(','),
  slots: document.querySelectorAll('[data-deck-slot]').length,
  art: [...document.querySelectorAll('[data-deck-slot] img')].filter(i => (i as HTMLImageElement).src.includes('/magii/c/')).length,
}))
await poll(async () => p.evaluate(() => [...document.querySelectorAll('[data-deck-slot] img')].every(i => (i as HTMLImageElement).complete)), 8000)
const artLoaded = await p.evaluate(() => [...document.querySelectorAll('[data-deck-slot] img')].filter(i => (i as HTMLImageElement).src.includes('/magii/c/') && (i as HTMLImageElement).naturalWidth > 0).length)
ok(shape.panels === 'Mana,Storm,Earth,Water' && shape.slots === 24, `★ grid: 4 element panels x 6 slots (${shape.panels}; ${shape.slots} slots)`)
ok(shape.art === 24 && artLoaded === 24, `★ every slot shows card art (${shape.art} art, ${artLoaded} loaded)`)
ok((await attr('[data-deck-grid]', 'data-deck-filled')) === '24' && (await attr('[data-deck-gridrow="0"]', 'data-row-rune')) === 'Barrier', 'starter fills 24; Mana row 1 = Barrier')
await (await p.$('[data-deck-panel="Mana"]'))!.evaluate(e => e.scrollIntoView({ block: 'start' }))
await sleep(400)
await p.screenshot({ path: `${out}/b-grid-starter.png` })
// clear slot 0: the row stays locked to Barrier; a Life card is refused there
await click('[data-deck-slot="0"] [data-deck-slot-tap]')
ok((await attr('[data-deck-slot="0"]', 'data-slot-filled')) === '0' && (await attr('[data-deck-gridrow="0"]', 'data-row-rune')) === 'Barrier', 'tap a filled slot clears it; the row keeps its rune')
await click('[data-deck-slot="0"] [data-deck-slot-tap]')
ok(await poll(async () => (await attr('[data-deck-picker]', 'data-picker-slot')) === '0'), 'tap the empty slot: the picker opens')
const why = await attr(`[data-deck-cand="${LIFE[1]}"][data-cand-finish="plain"]`, 'data-cand-why')
ok((await attr(`[data-deck-cand="${LIFE[1]}"][data-cand-finish="plain"]`, 'data-cand-ok')) === '0' && why === 'This row takes only Barrier.', `a wrong-rune card is marked refused with the SIGNED line (${why})`)
ok((await p.$eval('[data-deck-picker] p', e => e.textContent ?? '')).startsWith('Pick a card'), 'picker heading = signed Pick a card')
await click(`[data-deck-cand="${LIFE[1]}"][data-cand-finish="plain"] [data-deck-cand-tap]`)
ok(await poll(async () => !!(await p.$('[data-deck-refused]'))) && (await attr('[data-deck-slot="0"]', 'data-slot-filled')) === '0', '★ a wrong-rune card is REFUSED in a locked row (slot stays empty)')
await p.screenshot({ path: `${out}/c-refused.png` })
await click('[data-deck-picker-close]')
// clear the rest of the row: it unlocks
await click('[data-deck-slot="1"] [data-deck-slot-tap]'); await click('[data-deck-slot="2"] [data-deck-slot-tap]')
ok((await attr('[data-deck-gridrow="0"]', 'data-row-rune')) === '' && (await attr('[data-deck-grid]', 'data-deck-filled')) === '21', '★ clearing the row unlocks it (21 / 24)')
ok(await p.$eval('[data-deck-save]', e => (e as HTMLButtonElement).disabled), 'at 21 Save is off')
// place Life fox (gleam): the row locks to Life; a Barrier card is now refused
await click('[data-deck-slot="0"] [data-deck-slot-tap]')
await click(`[data-deck-cand="${LIFE[1]}"][data-cand-finish="gleam"] [data-deck-cand-tap]`)
ok((await attr('[data-deck-slot="0"]', 'data-slot-id')) === LIFE[1] && (await attr('[data-deck-slot="0"]', 'data-slot-finish')) === 'gleam' && (await attr('[data-deck-gridrow="0"]', 'data-row-rune')) === 'Life', '★ placing a card locks its row to its rune (Life, gleam fills the slot)')
await click('[data-deck-slot="1"] [data-deck-slot-tap]')
ok((await attr('[data-deck-cand="mana-barrier-owl"]', 'data-cand-ok')) === '0', 'now a Barrier card is refused in the Life row')
ok((await attr('[data-deck-cand="mana-life-fox"]', 'data-cand-ok')) === '0', 'the same card twice is refused')
await click(`[data-deck-cand="${LIFE[0]}"][data-cand-finish="plain"] [data-deck-cand-tap]`)
await click('[data-deck-slot="2"] [data-deck-slot-tap]')
await click(`[data-deck-cand="${LIFE[2]}"][data-cand-finish="gleam"] [data-deck-cand-tap]`)
ok((await attr('[data-deck-grid]', 'data-deck-filled')) === '24' && (await attr('[data-deck-grid]', 'data-deck-legal')) === '1', '24 / 24, legal')
ok((await p.$eval('[data-deck-copies]', e => e.textContent)) === '4 of each in play = 96', `★ counter = SIGNED "4 of each in play = 96" (${await p.$eval('[data-deck-copies]', e => e.textContent)})`)
await (await p.$('[data-deck-panel="Mana"]'))!.evaluate(e => e.scrollIntoView({ block: 'start' }))
await sleep(600)
await p.screenshot({ path: `${out}/d-grid-built.png` })
await click('[data-deck-save]')
ok(await poll(async () => (await attr('[data-magi-deck]', 'data-deck-status')) === 'built'), 'saved: the tile says built')
const saved = D.getMyDeck(uid)
ok(!saved.starter && saved.cards.length === 24 && saved.cards.every(c => c.n === 4) && LIFE.every(id => saved.cards.some(c => c.id === id)) && saved.grid?.[0]?.finish === 'gleam',
  `★ saved at 24: the server holds 24 cards x4 with the Life row + its finishes (${saved.ref})`)

// 3. forged / illegal grids refused (each grid rule)
const G = saved.grid!
const mut = (f: (g: unknown[]) => void) => { const g = JSON.parse(JSON.stringify(G)) as unknown[]; f(g); return g }
const bad: [string, unknown][] = [
  ['empty slot (23)', { grid: mut(g => { g[5] = null }) }],
  ['wrong rune in a locked row', { grid: mut(g => { g[4] = { id: 'mana-barrier-owl', finish: 'plain' } }) }],
  ['duplicate card', { grid: mut(g => { g[1] = g[0] }) }],
  ['two rows of one element on one rune', { grid: mut(g => { g[9] = g[6]; g[10] = g[7]; g[11] = g[8] }) }],
  ['wrong element', { grid: mut(g => { g[6] = { id: 'mana-enchant-fox', finish: 'plain' } }) }],
  ['unowned finish (shimmer)', { grid: mut(g => { g[0] = { id: LIFE[1], finish: 'shimmer' } }) }],
  ['unowned card', { grid: mut(g => { g[18] = { id: 'water-hydro-axolotl', finish: 'plain' }; g[19] = { id: 'water-hydro-frog', finish: 'plain' }; g[20] = { id: 'water-hydro-waterbear', finish: 'plain' } }) }],
  ['extra field', { grid: G, ref: 'deck_aaaaaaaaaaaa' }],
  ['old card-list shape', { cards: saved.cards }],
  ['25 slots', { grid: [...G, G[0]] }],
]
// the SIGNED server lines (batch 12-03h MAIN), as the server really sends them: words, never raw ids
const signed: Record<string, string> = {
  'wrong rune in a locked row': 'Slot 5. This row takes only Enchant.',
  'duplicate card': 'Slot 2. That card is already in the deck.',
  'unowned finish (shimmer)': 'Slot 1. You do not have the shimmer Life · Fox.',
  'empty slot (23)': 'A deck is 24 cards. This one has 23.',
}
for (const [name, body] of bad) {
  const r = await api(body)
  ok(r.status === 400 && D.getMyDeck(uid).ref === saved.ref, `★ ${name} refused ${r.status}: ${JSON.stringify(r.j.errors?.[0] ?? r.j.error)}`)
  if (signed[name]) ok(r.j.errors?.[0] === signed[name], `  signed line: ${signed[name]}`)
}

// 4. reload keeps it
await p.reload({ waitUntil: 'networkidle2' })
ok(await poll(async () => (await attr('[data-magi-deck]', 'data-deck-status')) === 'built' && (await attr('[data-magi-deck]', 'data-deck-ref')) === saved.ref), `★ reload keeps the deck (${await attr('[data-magi-deck]', 'data-deck-ref')})`)
await click('[data-deck-build]')
ok(await poll(async () => (await attr('[data-deck-slot="0"]', 'data-slot-id')) === LIFE[1] && (await attr('[data-deck-slot="0"]', 'data-slot-finish')) === 'gleam'), '★ reload: the grid comes back as built (Life fox gleam in slot 1)')
await click('[data-deck-build]').catch(() => {})
await (await p.$('[data-magi-deck]'))!.evaluate(e => e.scrollIntoView({ block: 'center' }))

// 5. the table deals the saved deck: 96 = each of the 24 x4
const d1 = await sitDown()
const cnt = d1 ? Object.entries(d1.counts) : []
ok(d1 && d1.from === saved.ref && d1.size === 96 && cnt.length === 24 && cnt.every(([, n]) => n === 4) && LIFE.every(id => d1.counts[id] === 4) && !d1.counts['mana-barrier-turtle'],
  `★ the table deals the saved deck x4 (${d1?.from}: ${cnt.length} cards, ${d1?.size}, ${LIFE[1]} x${d1?.counts[LIFE[1]]})`)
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
