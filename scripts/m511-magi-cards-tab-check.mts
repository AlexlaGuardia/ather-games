// BETA M511 s1: the CARDS TAB on hub b (?home=b), played with a SIGNED-IN test keeper (`dummy-m511-*` google sub, never a
// real Google id, never Alex's account). Each size resets that keeper's cards, decks, sleeves first.
//   1. Cards is a FULL tab (no sheet; the Play screen is gone while it shows; the tab bar stays)
//   2. ★ create deck 2, name it; grouped collection (the Life rune shows 3 / 3, a card stacked x3)
//   3. ★ tap a grouped collection card -> the legal slots light up -> tap one -> the row is replaced and the SERVER saved it
//   4. ★ an illegal pick warns with the reason (lacks the set of three; a card already in the deck = the signed dupe line);
//      ★ a forged illegal grid POSTed for deck 2 is refused 400, deck 2 unchanged
//   5. ★ set deck 2 active; reload keeps it (name + active); the Play tab shows its name; Play deals FROM it (__magiDeal)
//   6. ★ the sleeve dropdown lists exactly the owned sleeves; picking one equips it (server)
// M511 s2:
//   0. ★ a STARTER-active player: the Play tab names the deck it deals (Deck 1 -> the house deck, data-home-deals=tavern)
//   7. ★ create deck 3, delete it (in-UI confirm), reload: gone (UI + server)
//   8. ★ delete the ACTIVE deck -> another is active (server + UI), the Play tab label follows it
//   9. ★ deleting the last deck is refused (UI warns, no confirm; server 400 'last deck')
//  10. ★ Play deals exactly what the label names (__magiDeal.from = data-home-deals, the house 96)
// M511 s3 (polish):
//  11. ★ with 3 decks every deck chip + "New deck" is whole on screen (no clip behind the sleeve button, no sideways scroll)
//  12. ★ tap targets >= 40 px: deck chips, New deck, sleeve, the deck bar buttons, the delete confirm, the sleeve items
//  13. ★ the floating warning shows for a COLLECTION tap and fades; a deck-bar warning (last deck) never floats
//  14. ★ the collection packs rune groups: the 1 / 3 group shares a line with another group of its element
//   0 page errors.
//   npx tsx scripts/m511-magi-cards-tab-check.mts [--url https://ather.games] [--out docs/looks/m511-2026-12-08] [--sizes 390x844,360x800,1280x800]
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
const D = await import('../src/lib/accounts/magi-decks')
const S = await import('../src/lib/accounts/magi-store')
const { HOUSE_IDS } = await import('../src/app/magii/lib/deck')
const { POOL } = await import('../src/app/magii/lib/packets')
const { HOME_COPY, fill } = await import('../src/app/magii/lib/home')
const { GRID_LINES, STARTER_GRID } = await import('../src/app/magii/lib/deck-grid')

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m511-2026-12-08')
const SIZES = flag('--sizes', '390x844,360x800,1280x800').split(',').map(x => { const [w, h] = x.split('x').map(Number); return { w, h } })
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const fails: string[] = []
const ok = (c: unknown, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails.push(m) }
const poll = async (fn: () => Promise<boolean>, ms = 20000, step = 300) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(step) } return false }
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'

const LIFE = ['mana-life-firefly', 'mana-life-fox', 'mana-life-owl']   // the Wildwood Life row (not in the house deck)
// a second non-house rune, held ONE card of (lacks the set of three)
const other = POOL.find(c => !HOUSE_IDS.has(c.id) && c.rune !== 'Life' && c.element === 'Mana' && POOL.filter(x => x.rune === c.rune && x.element === c.element).every(x => !HOUSE_IDS.has(x.id)))!
const a = upsertGoogleAccount('dummy-m511-cards', null, null)
if (!a.username) { const c = claimUsername(a.user_id, 'dummy_cards511'); if (!c.ok) throw new Error(`claim: ${JSON.stringify(c)}`) }
const uid = a.user_id
D.getMyDeck(uid); S.getStore(uid)   // tables exist
function reset() {
  for (const t of ['purses', 'purse_migrations', 'purse_tables', 'magi_cards', 'magi_packets', 'magi_decks', 'magi_deck_current', 'magi_deck_list', 'magi_sleeves', 'magi_profile'])
    accountsDb().prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(uid)
  P.migrate(uid, 'magi:local', 10)
  const ins = accountsDb().prepare('INSERT INTO magi_cards (user_id, card_id, finish, n) VALUES (?, ?, ?, ?)')
  ins.run(uid, LIFE[0], 'plain', 1); ins.run(uid, LIFE[1], 'gleam', 3); ins.run(uid, LIFE[2], 'plain', 1); ins.run(uid, other.id, 'plain', 1)
  accountsDb().prepare('INSERT INTO magi_sleeves (user_id, sleeve, price, at) VALUES (?, ?, 0, ?)').run(uid, 'tide', Date.now())
}

const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', protocolTimeout: 300000, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const host = new URL(url).hostname
try {
  for (const { w, h } of SIZES) {
    reset()
    const tag = `${w}`
    const phone = w < 800
    const ctx = await br.createBrowserContext()
    const p: Page = await ctx.newPage()
    const errs: string[] = []
    p.on('pageerror', e => errs.push(String((e as Error).message ?? e).slice(0, 160)))
    await skipMagiTutorial(p)
    if (phone) await p.setUserAgent(UA)
    await p.setViewport({ width: w, height: h, isMobile: phone, hasTouch: phone, deviceScaleFactor: 1 })
    await p.setCookie({ name: 'ather_session', value: mintSession(uid, 'dummy_cards511'), domain: host, path: '/', httpOnly: true })
    const click = async (sel: string) => { const el = await p.waitForSelector(sel, { visible: true, timeout: 15000 }); await el!.evaluate(e => e.scrollIntoView({ block: 'center' })); await sleep(150); if (phone) await el!.tap(); else await el!.click() }
    const attr = (sel: string, n: string) => p.$eval(sel, (e, n) => e.getAttribute(n as string), n).catch(() => null)
    const getDecks = () => p.evaluate(async () => (await (await fetch('/api/magi/deck', { cache: 'no-store' })).json()) as { decks: { n: number; name: string; ref: string | null; active: boolean; grid: ({ id: string; finish: string } | null)[] }[]; deck: { ref: string | null } })
    const api = (body: unknown) => p.evaluate(async (b: unknown) => { const r = await fetch('/api/magi/deck', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }); return { status: r.status, j: await r.json() } }, body)

    // 1. a full tab
    await p.goto(`${url}/magi?home=b`, { waitUntil: 'networkidle2', timeout: 90000 })
    ok(await poll(async () => !!(await p.$('[data-home-tab="cards"]'))), `${tag} hub b loaded`)
    // 0. (s2) starter-active: the label names what Play deals
    ok(await poll(async () => (await attr('[data-home-active-deck]', 'data-home-deals')) === 'tavern' && (await attr('[data-home-active-deck]', 'data-home-active-deck')) === 'Deck 1'),
      `${tag} ★ s2 starter-active: Play tab "${await attr('[data-home-active-deck]', 'data-home-active-deck')}" deals ${await attr('[data-home-active-deck]', 'data-home-deals')} (the house deck)`)
    await click('[data-home-tab="cards"]')
    ok(await poll(async () => (await attr('[data-cards-tab]', 'data-cards-tab')) === 'ready'), `${tag} Cards tab ready (signed in)`)
    const full = await p.evaluate(() => {
      const t = document.querySelector('[data-home-cards-tab]')!.getBoundingClientRect()
      return { sheet: !!document.querySelector('[data-home-sheet]'), play: !!document.querySelector('[data-home-play]'), tabs: !!document.querySelector('[data-home-tabs]'),
        top: t.top, h: t.height, on: document.querySelector('[data-home-tab-on]')?.getAttribute('data-home-tab-on'), over: document.documentElement.scrollWidth > window.innerWidth }
    })
    ok(!full.sheet && !full.play && full.tabs && full.top === 0 && full.h > h - 90 && full.on === 'cards' && !full.over, `${tag} ★ Cards is a FULL tab (no sheet, Play screen gone, tab bar stays, no sideways overflow) ${JSON.stringify(full)}`)
    ok((await p.$$('[data-cards-slot]')).length === 24 && (await attr('[data-cards-grid]', 'data-cards-filled')) === '24', `${tag} the M390 grid: 24 slots, the starter filled`)
    await p.screenshot({ path: `${out}/${tag}-a-cards-tab.png` })

    // 2. deck 2, named; grouped collection
    await click('[data-cards-new]')
    ok(await poll(async () => (await attr('[data-cards-tab]', 'data-cards-view')) === '2'), `${tag} ★ New deck makes deck 2 and shows it`)
    const name = `M511 ${tag}`
    await click('[data-cards-rename]')
    const inp = await p.waitForSelector('[data-cards-name-input]', { visible: true })
    await inp!.focus(); await p.keyboard.press('End'); for (let i = 0; i < 24; i++) await p.keyboard.press('Backspace')
    await inp!.type(name)
    await click('[data-cards-name-save]')
    ok(await poll(async () => (await attr('[data-cards-deck="2"]', 'data-cards-deck-name')) === name), `${tag} ★ deck 2 named "${name}"`)
    const lifeHave = await attr('[data-coll-element="Mana"] [data-coll-rune="Life"]', 'data-coll-have')
    const fox3 = await attr(`[data-coll-card="${LIFE[1]}"][data-coll-finish="gleam"]`, 'data-coll-n')
    ok(lifeHave === '3' && fox3 === '3' && !!(await p.$(`[data-coll-card="${LIFE[1]}"] [data-coll-count="3"]`)), `${tag} ★ grouped collection: Life ${lifeHave}/3, the gleam fox stacked x${fox3}`)
    ok((await attr(`[data-coll-rune="${other.rune}"]`, 'data-coll-have')) === '1', `${tag} ${other.rune}: 1 / 3 held`)

    // 3. tap a grouped card -> slot pick -> replace -> the server saved it
    await click(`[data-coll-card="${LIFE[1]}"][data-coll-finish="gleam"]`)
    const lit = await p.$$eval('[data-slot-target]:not([data-slot-target=""])', es => es.map(e => [e.getAttribute('data-cards-slot'), e.getAttribute('data-slot-target')]))
    ok(lit.length === 6 && lit.every(([s, k]) => Number(s) < 6 && k === 'row'), `${tag} ★ the legal slots light up: the 6 Mana slots, as row swaps (${JSON.stringify(lit)})`)
    await p.screenshot({ path: `${out}/${tag}-b-slot-pick.png` })
    const ref0 = (await getDecks()).decks.find(d => d.n === 2)?.ref ?? null
    await click('[data-cards-slot="4"]')
    ok(await poll(async () => { const d = (await getDecks()).decks.find(x => x.n === 2); return !!d?.ref && d.ref !== ref0 }), `${tag} ★ the replaced deck SAVED on the server (new ref)`)
    const d2 = (await getDecks()).decks.find(x => x.n === 2)!
    ok(d2.grid[4]?.id === LIFE[1] && d2.grid[4]?.finish === 'gleam' && [3, 4, 5].every(i => LIFE.includes(d2.grid[i]!.id)), `${tag} ★ slot 5 = the gleam fox, its row = the Life set (server grid)`)
    ok((await attr('[data-cards-row="1"]', 'data-row-rune')) === 'Life', `${tag} the grid row shows Life`)

    // 4. illegal picks warn; a forged grid is refused
    await click(`[data-coll-card="${other.id}"][data-coll-finish="plain"]`)
    const warn1 = await p.$eval('[data-cards-warn]', e => e.textContent).catch(() => null)
    ok(warn1 === fill(HOME_COPY.needSet, { rune: other.rune }), `${tag} ★ lacks the set of three: warned "${warn1}"`)
    ok(!!(await p.$('[data-cards-warn-toast]')), `${tag} ★ s3 a collection-tap warning floats over the tab bar`)
    const pack = await p.evaluate((rune: string) => {
      const g = document.querySelector(`[data-coll-rune="${rune}"]`)!
      const t = g.getBoundingClientRect().top
      return [...g.parentElement!.children].filter(x => x !== g && Math.abs(x.getBoundingClientRect().top - t) < 2).map(x => x.getAttribute('data-coll-rune'))
    }, other.rune)
    ok(pack.length >= 1, `${tag} ★ s3 the ${other.rune} 1 / 3 group shares a line with ${JSON.stringify(pack)}`)
    await p.screenshot({ path: `${out}/${tag}-c-warn.png` })
    await sleep(4500)   // UI settle: the toast's own fade timer (3.5 s, a setTimeout, not game time)
    ok(!(await p.$('[data-cards-warn-toast]')) && !!(await p.$('[data-cards-warn]')), `${tag} ★ s3 the floating warning fades; the grid's line keeps it`)
    const inDeck = STARTER_GRID[6]!   // a house card that is in the deck
    await click(`[data-coll-card="${inDeck.id}"][data-coll-finish="plain"]`)
    const warn2 = await p.$eval('[data-cards-warn]', e => e.textContent).catch(() => null)
    ok(warn2 === GRID_LINES.dupe, `${tag} ★ a card already in the deck: the signed line "${warn2}"`)
    const forged = d2.grid.slice(); forged[0] = forged[1]
    const rf = await api({ grid: forged, n: 2 })
    const rf2 = await api({ grid: d2.grid.map((s, i) => (i === 7 ? { id: other.id, finish: 'plain' } : s)), n: 2 })
    ok(rf.status === 400 && rf2.status === 400 && (await getDecks()).decks.find(x => x.n === 2)!.ref === d2.ref, `${tag} ★ forged illegal grids refused (${rf.status}, ${rf2.status}: ${rf2.j.errors?.[0]}), deck 2 unchanged`)

    // 5. active, reload, Play tab name, Play deals from it
    await click('[data-cards-set-active]')
    ok(await poll(async () => (await attr('[data-cards-tab]', 'data-cards-active')) === '2'), `${tag} ★ deck 2 set active`)
    ok((await getDecks()).deck.ref === d2.ref, `${tag} the server's dealt deck = deck 2's ref`)
    await p.reload({ waitUntil: 'networkidle2', timeout: 90000 })
    await poll(async () => !!(await p.$('[data-home-active-deck]')), 15000)
    ok(await poll(async () => (await attr('[data-home-active-deck]', 'data-home-active-deck')) === name), `${tag} ★ after reload the Play tab shows the active deck's name (${await attr('[data-home-active-deck]', 'data-home-active-deck')})`)
    await p.screenshot({ path: `${out}/${tag}-d-play-tab.png` })
    await click('[data-home-tab="cards"]')
    ok(await poll(async () => (await attr('[data-cards-tab]', 'data-cards-active')) === '2' && (await attr('[data-cards-deck="2"]', 'data-cards-deck-name')) === name), `${tag} ★ reload keeps deck 2 (name + active)`)

    // 6. sleeves
    await click('[data-cards-sleeve-btn]')
    ok(await poll(async () => (await p.$$('[data-cards-sleeve-item]')).length > 0), `${tag} the sleeve dropdown opens`)
    // the menu shows the default ['classic'] until /api/magi/store answers: wait for the loaded list (s2: was read too early)
    const readItems = () => p.$$eval('[data-cards-sleeve-item]', es => es.map(e => e.getAttribute('data-cards-sleeve-item')).join(','))
    await poll(async () => (await readItems()) === 'classic,tide', 10000)
    const items = await readItems()
    ok(items === 'classic,tide', `${tag} ★ the dropdown lists exactly the owned sleeves (${items})`)
    const sh = await p.$$eval('[data-cards-sleeve-item]', es => es.map(e => Math.round(e.getBoundingClientRect().height)))
    ok(sh.every(x => x >= 40), `${tag} ★ s3 sleeve items >= 40 px tall (${sh})`)
    await p.screenshot({ path: `${out}/${tag}-e-sleeves.png` })
    await click('[data-cards-sleeve-item="tide"]')
    ok(await poll(async () => (await attr('[data-cards-sleeve]', 'data-cards-sleeve')) === 'tide' && S.equippedSleeve(uid) === 'tide'), `${tag} ★ picking one equips it (server: ${S.equippedSleeve(uid)})`)

    // Play deals from the active deck
    await click('[data-home-tab="play"]')
    await p.evaluate(() => { (window as unknown as { __magiDeal?: unknown }).__magiDeal = null })
    if (await p.$('[data-stake="0"]')) await click('[data-stake="0"]')
    await click('[data-home-play]')
    const ok5 = await poll(async () => !!(await p.evaluate(() => (window as unknown as { __magiDeal?: unknown }).__magiDeal)), 15000)
    const deal = await p.evaluate(() => (window as unknown as { __magiDeal?: { from: string; size: number; counts: Record<string, number> } }).__magiDeal ?? null)
    ok(ok5 && deal?.from === d2.ref && deal.size === 96 && deal.counts[LIFE[1]] === 4, `${tag} ★ Play deals FROM the active deck (${deal?.from}, ${deal?.size}, fox x${deal?.counts[LIFE[1]]})`)

    // ── s2: delete (a fresh page in the same session: the first one is now at a table)
    {
      const p = await ctx.newPage()
      p.on('pageerror', e => errs.push(String((e as Error).message ?? e).slice(0, 160)))
      await skipMagiTutorial(p)
      if (phone) await p.setUserAgent(UA)
      await p.setViewport({ width: w, height: h, isMobile: phone, hasTouch: phone, deviceScaleFactor: 1 })
      const click = async (sel: string) => { const el = await p.waitForSelector(sel, { visible: true, timeout: 15000 }); await el!.evaluate(e => e.scrollIntoView({ block: 'center' })); await sleep(150); if (phone) await el!.tap(); else await el!.click() }
      const attr = (sel: string, n: string) => p.$eval(sel, (e, n) => e.getAttribute(n as string), n).catch(() => null)
      const getDecks = () => p.evaluate(async () => (await (await fetch('/api/magi/deck', { cache: 'no-store' })).json()) as { decks: { n: number; name: string; ref: string | null; active: boolean }[]; deck: { ref: string | null; starter: boolean } })
      const api = (body: unknown) => p.evaluate(async (b: unknown) => { const r = await fetch('/api/magi/deck', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }); return { status: r.status, j: await r.json() } }, body)
      const ns = async () => (await getDecks()).decks.map(d => d.n).join(',')
      await p.goto(`${url}/magi?home=b`, { waitUntil: 'networkidle2', timeout: 90000 })
      await click('[data-home-tab="cards"]')
      ok(await poll(async () => (await attr('[data-cards-tab]', 'data-cards-tab')) === 'ready'), `${tag} s2 Cards tab ready`)
      // 7. create deck 3, delete it, reload: gone
      await click('[data-cards-new]')
      ok(await poll(async () => (await attr('[data-cards-tab]', 'data-cards-view')) === '3' && (await ns()) === '1,2,3'), `${tag} ★ s2 deck 3 created`)
      const row = await p.evaluate(() => {
        const sl = document.querySelector('[data-cards-sleeve-btn]')!.getBoundingClientRect()
        const box = document.querySelector('[data-cards-decks]')!
        const els = [...document.querySelectorAll('[data-cards-deck],[data-cards-new]')].map(e => e.getBoundingClientRect())
        const whole = els.every(r => r.left >= 0 && r.right <= Math.min(window.innerWidth, sl.top < r.bottom && sl.bottom > r.top ? sl.left : 1e9) + 0.5)
        return { whole, scroll: box.scrollWidth - box.clientWidth, n: els.length, hs: [...els.map(r => Math.round(r.height)), Math.round(sl.height)] }
      })
      ok(row.n === 4 && row.whole && row.scroll <= 0, `${tag} ★ s3 3 decks + New deck all whole on screen, none behind the sleeve (${JSON.stringify(row)})`)
      ok(row.hs.every(x => x >= 40), `${tag} ★ s3 deck chips / New deck / sleeve >= 40 px tall (${row.hs})`)
      await click('[data-cards-delete="3"]')
      ok(await poll(async () => !!(await p.$('[data-cards-delete-ask="3"]'))), `${tag} ★ s2 delete asks first (in-UI confirm)`)
      const bh = await p.$$eval('[data-cards-deckbar] button, [data-cards-delete-ask] button', es => es.map(e => [e.getAttribute('data-cards-set-active') !== null ? 'active' : e.hasAttribute('data-cards-rename') ? 'rename' : (e.getAttribute('aria-label') ?? e.textContent ?? '').slice(0, 10), Math.round(e.getBoundingClientRect().height)] as [string, number]))
      ok(bh.length >= 4 && bh.every(([, x]) => x >= 40), `${tag} ★ s3 deck bar + delete confirm buttons >= 40 px tall (${JSON.stringify(bh)})`)
      await p.screenshot({ path: `${out}/${tag}-f-delete-ask.png` })
      ok((await ns()) === '1,2,3', `${tag} s2 nothing deleted before the confirm`)
      await click('[data-cards-delete-yes]')
      ok(await poll(async () => !(await p.$('[data-cards-deck="3"]')) && (await ns()) === '1,2'), `${tag} ★ s2 deck 3 deleted (UI + server)`)
      await p.reload({ waitUntil: 'networkidle2', timeout: 90000 })
      await click('[data-home-tab="cards"]')
      ok(await poll(async () => (await attr('[data-cards-tab]', 'data-cards-tab')) === 'ready') && !(await p.$('[data-cards-deck="3"]')) && (await p.$$('[data-cards-deck]')).length === 2,
        `${tag} ★ s2 after reload deck 3 is gone`)
      // 8. delete the ACTIVE deck (deck 2) -> deck 1 active, the label follows
      ok((await attr('[data-cards-tab]', 'data-cards-active')) === '2' && (await attr('[data-cards-tab]', 'data-cards-view')) === '2', `${tag} s2 viewing the active deck 2`)
      await click('[data-cards-delete="2"]')
      await click('[data-cards-delete-yes]')
      ok(await poll(async () => (await attr('[data-cards-tab]', 'data-cards-active')) === '1' && (await ns()) === '1'), `${tag} ★ s2 deleting the active deck makes deck 1 active`)
      const sv = await getDecks()
      ok(sv.decks[0].active && sv.deck.starter && sv.deck.ref === null, `${tag} ★ s2 server: deck 1 active, the dealt deck follows it (starter)`)
      // 9. the last deck: refused in the UI (a warning, no confirm) and by the server
      await click('[data-cards-delete="1"]')
      const lw = await p.$eval('[data-cards-warn]', e => e.textContent).catch(() => null)
      ok(lw === HOME_COPY.lastDeck && !(await p.$('[data-cards-delete-ask]')), `${tag} ★ s2 the last deck: UI refuses ("${lw}", no confirm)`)
      ok(!(await p.$('[data-cards-warn-toast]')), `${tag} ★ s3 the last-deck warning does not float (it sits by the grid's own line)`)
      await p.screenshot({ path: `${out}/${tag}-g-last-deck.png` })
      const rl = await api({ op: 'delete', n: 1 })
      ok(rl.status === 400 && rl.j.error === 'last deck' && (await ns()) === '1', `${tag} ★ s2 server refuses the last deck (${rl.status} ${rl.j.error})`)
      // 10. the Play tab names Deck 1 and Play deals exactly that
      await click('[data-home-tab="play"]')
      ok(await poll(async () => (await attr('[data-home-active-deck]', 'data-home-active-deck')) === 'Deck 1' && (await attr('[data-home-active-deck]', 'data-home-deals')) === 'tavern'),
        `${tag} ★ s2 the Play label follows (${await attr('[data-home-active-deck]', 'data-home-active-deck')} / ${await attr('[data-home-active-deck]', 'data-home-deals')})`)
      await p.screenshot({ path: `${out}/${tag}-h-play-deck1.png` })
      const deals = await attr('[data-home-active-deck]', 'data-home-deals')
      await p.evaluate(() => { (window as unknown as { __magiDeal?: unknown }).__magiDeal = null })
      if (await p.$('[data-stake="0"]')) await click('[data-stake="0"]')
      await click('[data-home-play]')
      const okd = await poll(async () => !!(await p.evaluate(() => (window as unknown as { __magiDeal?: unknown }).__magiDeal)), 15000)
      const dl = await p.evaluate(() => (window as unknown as { __magiDeal?: { from: string; size: number; counts: Record<string, number> } }).__magiDeal ?? null)
      ok(okd && dl?.from === deals && dl.size === 96 && [...HOUSE_IDS].every(id => dl.counts[id] === 4) && !dl.counts[LIFE[1]],
        `${tag} ★ s2 Play deals what the label names (${dl?.from} = ${deals}, ${dl?.size}, house x4)`)
      await p.close()
    }
    ok(errs.length === 0, `${tag} 0 page errors ${errs.join(' | ')}`)
    await ctx.close()
  }
} finally {
  await br.close()
}
console.log(fails.length ? `\nFAIL ${fails.length}` : '\nALL PASS')
process.exit(fails.length ? 1 : 0)
