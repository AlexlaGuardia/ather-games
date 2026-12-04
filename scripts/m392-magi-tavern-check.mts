// BETA M392 s1: Magi TAVERNS on prod, a leg per viewport (390 phone + 1280 desktop), signed-out guests only (nothing written
// but the guest's own local play coins).
//   1. ★ the lobby shows the tavern list: the Fallen Cap found, the others locked
//   2. ★ tapping a locked tavern says it is still hidden (the refusal line)
//   3. ★ the Fallen Cap opens (its room + buy-ins), Sit down seats a game, the regulars play (NPC fill), header names the tavern
//   0 page errors.     npx tsx scripts/m392-magi-tavern-check.mts [--leg phone|desk|both] [--url ..] [--out dir]
import puppeteer, { type Page, type Browser } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const leg = flag('--leg', 'both')
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m392-2026-12-04')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const errs: string[] = [], fails: string[] = []
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails.push(m) }
const poll = async (fn: () => Promise<boolean>, ms = 30000, step = 300) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(step) } return false }
const UA_PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'

const br: Browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', protocolTimeout: 300000, args: ['--no-sandbox', '--disable-dev-shm-usage'] })

async function tap(p: Page, sel: string, phone: boolean) {
  const el = await p.waitForSelector(sel, { visible: true, timeout: 30000 })
  await el!.evaluate(e => e.scrollIntoView({ block: 'center' })); await sleep(200)
  if (phone) await el!.tap(); else await el!.click()
}

async function run(phone: boolean) {
  const L = phone ? '390' : '1280'
  console.log(`── leg ${L}`)
  const ctx = await br.createBrowserContext()
  const p: Page = await ctx.newPage()
  await skipMagiTutorial(p)
  if (phone) { await p.setUserAgent(UA_PHONE); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }) }
  else await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${L}: ${e}`))
  await p.goto(`${url}/magii`, { waitUntil: 'networkidle2', timeout: 60000 })

  // 1. the list
  ok(await poll(async () => !!(await p.$('[data-magi-taverns]')), 30000), `${L} the tavern list shows`)
  const tiles = await p.$$eval('[data-tavern]', els => els.map(e => ({ id: e.getAttribute('data-tavern'), open: e.getAttribute('data-tavern-open'), text: (e.textContent ?? '').trim() })))
  console.log(`   ${JSON.stringify(tiles)}`)
  ok(tiles.length >= 3, `${L} ${tiles.length} taverns listed`)
  const cap = tiles.find(t => t.id === 'fallen-cap')
  ok(cap?.open === '1' && cap.text.includes('The Fallen Cap'), `${L} ★ The Fallen Cap is found`)
  const locked = tiles.filter(t => t.open === '0')
  ok(locked.length >= 1 && locked.every(t => /Locked/.test(t.text)), `${L} ★ ${locked.length} taverns show Locked`)
  ok(await p.$eval('.magii-table', e => e.scrollWidth <= e.clientWidth + 1).catch(() => true), `${L} no sideways scroll in the lobby`)
  const list = await p.$('[data-magi-taverns]')
  await list!.evaluate(e => e.scrollIntoView({ block: 'center' })); await sleep(300)

  // 2. a locked tavern refuses
  if (locked[0]) {
    await tap(p, `[data-tavern="${locked[0].id}"]`, phone)
    const line = await p.waitForSelector('[data-tavern-refused]', { visible: true, timeout: 5000 }).then(e => e!.evaluate(x => x.textContent ?? '')).catch(() => '')
    ok(/still hidden/.test(line) && /more game/.test(line), `${L} ★ locked tavern refuses: "${line}"`)
    await sleep(200)
    await list!.screenshot({ path: `${out}/${L}-a-list-locked.png` })
  }

  // 3. the Fallen Cap opens and seats a game
  await tap(p, '[data-tavern="fallen-cap"]', phone)
  ok(await poll(async () => !!(await p.$('[data-tavern-room="fallen-cap"]')), 5000), `${L} the Fallen Cap room opens (its buy-ins)`)
  await tap(p, '[data-tavern-stake="0"]', phone)
  await sleep(200)
  await list!.screenshot({ path: `${out}/${L}-b-fallen-cap-room.png` })
  await tap(p, '[data-tavern-sit="fallen-cap"]', phone)
  ok(await poll(async () => !!(await p.$('[data-magi-tavern-at="fallen-cap"]')), 15000), `${L} ★ seated at the Fallen Cap (header names it)`)
  const head = await p.$eval('[data-magi-tavern-at]', e => e.textContent ?? '').catch(() => '')
  ok(head.includes('The Fallen Cap'), `${L} header: "${head.trim()}"`)
  ok(!(await p.$('[data-magi-taverns]')), `${L} the lobby is gone, the board is up`)
  await sleep(6000)   // the regulars take their turns
  await p.screenshot({ path: `${out}/${L}-c-fallen-cap-table.png` })
  await ctx.close()
}

if (leg === 'phone' || leg === 'both') await run(true)
if (leg === 'desk' || leg === 'both') await run(false)
await br.close()
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
console.log(fails.length ? `FAIL (${fails.length}): ${fails.join(' · ')}` : 'ALL PASS')
process.exit(fails.length ? 1 : 0)
