// BETA M512 s3 (magi, 2026-12-09): the shine is the DEFAULT finish (Alex picked variant A + border Pitch 1 Filigree).
// (s1/s2 checked the ?shine=a|b|a1|a2 mocks; those params are gone, so the asserts moved here, onto the no-param default.)
//   1. ★ the real FinishCard on /magi/store-mock, NO param: every Shimmer / Gleam card = .mshine with the Filigree border
//      (.mframe-lit) and its own glint timer; every plain card = the old plain card (.magi-finish-plain, no .mshine, no
//      layers); the old sheen is gone; a stale ?shine=b link changes nothing (same cards, no data-shine anywhere)
//   2. ★ the reference sheet /magi/shine-mock (the live FinishCard): plain / Shimmer / Gleam rows x 3 elements; 6 shinies on
//      6 distinct timers; the sweep is ms-glint on the card's period; sparkle only on Gleam; shimmer tint = its element;
//      the border overhangs the card, Gleam's differs per element (medallions), Shimmer's is the simpler mark; the border's
//      sweep runs on the card's own timer; each moment (draw / pick / play / win) flares all 6 shinies, none on plain
//   3. ★ SIGNED IN (test keeper dummy-m512-shine, never a real Google id): the hub's Cards tab shows the seeded Shimmer +
//      Gleam cards with the border + own timers, the plain card unchanged; a packet reveal: every revealed shiny wears the
//      shine (+ the draw flare), plain reveal cards stay plain. Shots: cards tab + reveal per size.
//   0 page errors.
//   npx tsx scripts/m512-shine-check.mts [--url https://ather.games] [--out docs/looks/m512-s3-2026-12-09] [--sizes 390x844,1280x800]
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
const { PACKET, POOL } = await import('../src/app/magii/lib/packets')

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m512-s3-2026-12-09')
const SIGNED_ONLY = process.argv.includes('--signed-only')
const SIZES = flag('--sizes', '390x844,1280x800').split(',').map(x => { const [w, h] = x.split('x').map(Number); return { w, h } })
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const poll = async (fn: () => Promise<boolean>, ms = 20000, step = 300) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(step) } return false }
const fails: string[] = []
const ok = (c: unknown, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails.push(m) }
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', protocolTimeout: 300000, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const host = new URL(url).hostname
const errs: string[] = []

async function page(w: number, h: number, signedIn = false): Promise<Page> {
  const ctx = await br.createBrowserContext()
  const p = await ctx.newPage()
  const phone = w < 800
  p.on('pageerror', e => errs.push(String((e as Error).message ?? e).slice(0, 160)))
  await skipMagiTutorial(p)
  if (phone) await p.setUserAgent(UA)
  await p.setViewport({ width: w, height: h, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone })
  if (signedIn) await p.setCookie({ name: 'ather_session', value: mintSession(uid, 'dummy_shine512'), domain: host, path: '/', httpOnly: true })
  return p
}
async function go(p: Page, path: string, sel: string) {
  await p.goto(`${url}${path}`, { waitUntil: 'networkidle2', timeout: 120000 })
  await p.waitForSelector(sel, { timeout: 60000 })
  await p.evaluate(() => document.fonts.ready); await sleep(800)
}
/** every finish card under root: shiny ones must wear the shine + border on their own timer, plain ones stay plain */
const audit = (p: Page, root: string) => p.evaluate((root) => {
  const R = document.querySelector(root) ?? document.body
  const shiny = [...R.querySelectorAll<HTMLElement>('[data-finish="shimmer"],[data-finish="gleam"]')]
  const plain = [...R.querySelectorAll<HTMLElement>('[data-finish="plain"]')]
  const timers = shiny.map(e => `${e.style.getPropertyValue('--per')}|${e.style.getPropertyValue('--del')}`)
  return {
    shiny: shiny.length, shine: shiny.filter(e => e.classList.contains('mshine')).length,
    border: shiny.filter(e => !!e.querySelector(':scope > .mframe-lit') && !!e.querySelector(':scope > .ms-sweep.ms-ring')).length,
    timers: new Set(timers).size,
    sweepAnim: shiny.every(e => { const s = e.querySelector(':scope > .ms-sweep'); return !!s && getComputedStyle(s, '::before').animationName === 'ms-glint' && getComputedStyle(s, '::before').animationDuration === e.style.getPropertyValue('--per') }),
    plain: plain.length, plainOld: plain.filter(e => e.classList.contains('magi-finish-plain') && !e.classList.contains('mshine') && !e.querySelector('.ms-layer,.mframe,[data-finish-badge]')).length,
    oldSheen: R.querySelectorAll('.magi-finish-sheen').length, dataShine: document.querySelectorAll('[data-shine],[data-pitch]').length,
  }
}, root)
type Audit = Awaited<ReturnType<typeof audit>>
const auditOk = (tag: string, a: Audit, minShiny = 1) => {
  ok(a.shiny >= minShiny && a.shine === a.shiny && a.border === a.shiny, `${tag}: every Shimmer / Gleam card wears the shine + Filigree border (${a.border}/${a.shiny})`)
  ok(a.timers === a.shiny && a.sweepAnim, `${tag}: each shiny on its own glint timer (${a.timers} distinct of ${a.shiny}), sweep = ms-glint on that period`)
  ok(a.plainOld === a.plain, `${tag}: plain cards unchanged (${a.plainOld}/${a.plain} bare)`)
  ok(a.oldSheen === 0 && a.dataShine === 0, `${tag}: no old sheen, no variant/pitch attrs (${a.oldSheen}, ${a.dataShine})`)
}

// the test keeper: one Shimmer, one Gleam, one plain card, and Marks for 8 packets
const a = upsertGoogleAccount('dummy-m512-shine', null, null)
if (!a.username) { const c = claimUsername(a.user_id, 'dummy_shine512'); if (!c.ok) throw new Error(`claim: ${JSON.stringify(c)}`) }
const uid = a.user_id
C.getCollection(uid)
const els = [...new Set(POOL.map(c => c.element))]
const seedCards = [POOL.find(c => c.element === els[0])!, POOL.find(c => c.element === els[1])!, POOL.find(c => c.element === els[2 % els.length])!]
function reset() {
  for (const t of ['purses', 'purse_migrations', 'purse_tables', 'magi_cards', 'magi_packets'])
    accountsDb().prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(uid)
  P.migrate(uid, 'magi:local', PACKET.price * 8 + 5)
  const ins = accountsDb().prepare('INSERT INTO magi_cards (user_id, card_id, finish, n) VALUES (?, ?, ?, ?)')
  ins.run(uid, seedCards[0].id, 'shimmer', 1); ins.run(uid, seedCards[1].id, 'gleam', 1); ins.run(uid, seedCards[2].id, 'plain', 1)
}

try {
  for (const { w, h } of SIZES) {
    const phone = w < 800
    if (!SIGNED_ONLY) {   // (--signed-only: debug leg 3 alone)
    // 1. the store mock, no param, and a stale ?shine=b link
    const p1 = await page(w, h)
    await go(p1, '/magi/store-mock', '[data-store-mock]')
    const s0 = await audit(p1, 'body'); console.log(`  store-mock ${w}: ${JSON.stringify(s0)}`)
    auditOk(`store-mock ${w}`, s0)
    await go(p1, '/magi/store-mock?shine=b', '[data-store-mock]')
    const sb = await audit(p1, 'body')
    ok(sb.shiny === s0.shiny && sb.border === s0.shiny && sb.plain === s0.plain && sb.dataShine === 0, `store-mock ${w}: ?shine=b is ignored (${sb.border}/${sb.shiny} shine, ${sb.plain} plain)`)
    await p1.close()

    // 2. the reference sheet
    const p = await page(w, h)
    await go(p, '/magi/shine-mock', '[data-m512-sheet]')
    const sa = await audit(p, '[data-m512-default]'); console.log(`  sheet ${w}: ${JSON.stringify(sa)}`)
    auditOk(`sheet ${w}`, sa, 6)
    const info = await p.evaluate(() => {
      const R = document.querySelector('[data-m512-default]')!
      const gleamMasks = [...R.querySelectorAll('.mshine-gleam > .mframe-lit')].map(e => getComputedStyle(e).getPropertyValue('mask-image') || getComputedStyle(e).getPropertyValue('-webkit-mask-image'))
      const l0 = R.querySelector<HTMLElement>('.mshine > .mframe-lit')!
      const box = (() => { const x = l0.getBoundingClientRect(), y = l0.parentElement!.getBoundingClientRect(); return [Math.round(x.width - y.width), Math.round(x.height - y.height)] })()
      return {
        rows: [...R.querySelectorAll('[data-m512-row]')].map(e => `${e.getAttribute('data-m512-row')}:${e.querySelectorAll('[data-finish]').length}`).join(','),
        sparkG: R.querySelectorAll('.mshine-gleam > .ms-spark').length, gleams: R.querySelectorAll('.mshine-gleam').length, sparkS: R.querySelectorAll('.mshine-shimmer > .ms-spark').length,
        el: R.querySelector<HTMLElement>('.mshine-shimmer')?.style.getPropertyValue('--el') ?? '',
        gleamUniq: new Set(gleamMasks).size, masked: gleamMasks.every(k => k.startsWith('url(')),
        shimMax: Math.max(...[...R.querySelectorAll<HTMLElement>('.mshine-shimmer')].map(e => e.style.getPropertyValue('--mf-lit').length)),
        gleamMin: Math.min(...[...R.querySelectorAll<HTMLElement>('.mshine-gleam')].map(e => e.style.getPropertyValue('--mf-lit').length)),
        bAnim: getComputedStyle(l0, '::before').animationName, bDur: getComputedStyle(l0, '::before').animationDuration, per: l0.parentElement!.style.getPropertyValue('--per'), box,
        badges: [...R.querySelectorAll('[data-finish-badge]')].map(e => e.textContent).join(','),
      }
    })
    console.log(`  sheet ${w} border: ${JSON.stringify(info)}`)
    ok(info.rows === 'plain:3,shimmer:3,gleam:3', `sheet ${w}: plain / Shimmer / Gleam rows x 3 elements (${info.rows})`)
    ok(info.sparkG === info.gleams && info.gleams === 3 && info.sparkS === 0, `sheet ${w}: sparkle on every Gleam, none on Shimmer`)
    ok(/^#[0-9a-f]{6}$/i.test(info.el.trim()), `sheet ${w}: Shimmer tint = its element colour (${info.el})`)
    ok(info.masked && info.gleamUniq === 3, `sheet ${w}: each element's Gleam border differs (medallions) (${info.gleamUniq}/3)`)
    ok(info.gleamMin > info.shimMax * 1.3, `sheet ${w}: Gleam = the fuller border, Shimmer the simpler (${info.gleamMin} vs ${info.shimMax} chars)`)
    ok(info.bAnim === 'ms-glint' && info.bDur === info.per, `sheet ${w}: the sweep catches the border on the card's own timer (${info.bAnim} ${info.bDur} = ${info.per})`)
    ok(info.box[0] > 0 && info.box[1] > 0, `sheet ${w}: the border overhangs the card (${info.box})`)
    ok(info.badges === 'Shimmer,Shimmer,Shimmer,Gleam,Gleam,Gleam', `sheet ${w}: canon plates only on shinies (${info.badges})`)
    for (const k of ['draw', 'pick', 'play', 'win'] as const) {
      await p.evaluate((kk) => (window as unknown as { __m512: (k: string) => void }).__m512(kk), k)
      await sleep(120)
      const f = await p.evaluate(() => ({ shiny: document.querySelectorAll('[data-m512-default] .mshine > .ms-flare[data-flare]').length, plain: document.querySelectorAll('[data-m512-default] .magi-finish-plain .ms-flare').length }))
      ok(f.shiny === 6 && f.plain === 0, `sheet ${w}: moment ${k} flares all 6 shinies, no plain (${f.shiny}, ${f.plain})`)
    }
    await sleep(2000)
    await p.screenshot({ path: `${out}/sheet-${w}.jpg`, quality: 90, fullPage: true })
    await p.close()

    }

    // 3. signed in: the Cards tab + a packet reveal
    reset()
    const q = await page(w, h, true)
    const click = async (sel: string) => { const el = await q.waitForSelector(sel, { visible: true, timeout: 20000 }); await el!.evaluate(e => e.scrollIntoView({ block: 'center' })); await sleep(150); if (phone) await el!.tap(); else await el!.click() }
    await q.goto(`${url}/magi`, { waitUntil: 'networkidle2', timeout: 120000 })
    ok(await poll(async () => !!(await q.$('[data-home-tab="cards"]'))), `${w} hub loaded (signed in)`)
    await click('[data-home-tab="cards"]')
    ok(await poll(async () => (await q.$$('[data-finish="gleam"]')).length > 0 && (await q.$$('[data-finish="shimmer"]')).length > 0), `${w} cards tab shows the seeded Shimmer + Gleam`)
    await sleep(1200)
    const ct = await audit(q, 'body'); console.log(`  cards tab ${w}: ${JSON.stringify(ct)}`)
    auditOk(`cards tab ${w}`, ct, 2)
    ok(ct.plain >= 1, `cards tab ${w}: the plain card is there (${ct.plain})`)
    await q.screenshot({ path: `${out}/cards-tab-${w}.jpg`, quality: 90 })

    // the packet: open until a shiny turns over (the server rolls; 8 packets of Marks seeded)
    await click('[data-home-tab="shop"]')
    let got: { shiny: number; total: number } | null = null
    for (let i = 0; i < 8; i++) {
      await click('[data-magi-packet-open]')
      ok(await poll(async () => (await q.$eval('[data-magi-reveal]', e => e.getAttribute('data-shown')).catch(() => '')) === String(PACKET.cards), 20000), `${w} packet ${i + 1} revealed`)
      await sleep(1000)
      const r = await audit(q, '[data-magi-reveal]')
      const flares = await q.evaluate(() => document.querySelectorAll('[data-magi-reveal] .mshine > .ms-flare[data-flare="draw"]').length)
      console.log(`  reveal ${w} #${i + 1}: ${JSON.stringify(r)} draw flares ${flares}`)
      auditOk(`reveal ${w} #${i + 1}`, r, 0)
      ok(flares === r.shiny, `reveal ${w} #${i + 1}: every revealed shiny got the draw flare (${flares}/${r.shiny})`)
      if (r.shiny > 0) { got = { shiny: r.shiny, total: r.shiny + r.plain }; break }
      await click('[data-magi-reveal-done]'); await sleep(500)
      if (i < 7 && !(await q.$('[data-magi-packet-open]').then(e => e?.isVisible()).catch(() => false))) await click('[data-home-tab="shop"]')
    }
    ok(!!got, `${w}: a packet reveal turned over a shiny (${got ? `${got.shiny}/${got.total}` : 'none in 8 packets'})`)
    await q.screenshot({ path: `${out}/packet-reveal-${w}.jpg`, quality: 90 })
    await q.close()
  }
} finally {
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
  await br.close()
}
console.log(fails.length ? `M512 SHINE: ${fails.length} FAIL` : 'M512 SHINE: ALL PASS')
process.exit(fails.length ? 1 : 0)
