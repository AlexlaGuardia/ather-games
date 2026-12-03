// ── M368 s2 MAGI ON A PHONE: done-check (2026-12-02, Jin assets) ────────────────────────────────────────────────
// The card game (Magi, one i; Alex 12-02) at /magi, played by TAP on a 390x844 iPhone, and the 1280 desktop leg unchanged.
//   phone   (box, iPhone UA, touch): /magii 308s to /magi · no M305 desktop card · lobby tiles one per row (no squeeze)
//            · no sideways scroll · Sit Down opens the board · tap the deck, tap a card twice = it is discarded
//            · the hand sits inside the screen · 0 page errors
//   desktop (edesk, 1280x800): /magi loads, the three tiles sit side by side, same draw + discard by click, 0 page errors
// Solo table (no party): nothing is saved but the local purse; no Marks are spent.
//   npx tsx scripts/m368-magi-phone-check.mts [--leg phone|desktop] [--url https://ather.games] [--out docs/looks/m368-s2-2026-12-02] [--tag after]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, existsSync } from 'fs'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m368-s2-2026-12-02')
const leg = flag('--leg', 'phone'), tag = flag('--tag', 'after'), phone = leg === 'phone'
mkdirSync(out, { recursive: true })
const UA_PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const exe = process.env.CHROME ?? ['/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync)
const br = await puppeteer.launch({ executablePath: exe, args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] })
let fail = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} [${leg}] ${m}`); if (!c) fail++ }
const W = phone ? 390 : 1280
const shot = async (p: Page, n: string) => { const f = `${out}/${leg}-${tag}-${n}.png`; await p.screenshot({ path: f }); console.log(`shot ${f}`) }
const press = async (p: Page, sel: string, i = -1) => {
  const els = await p.$$(sel); const el = els.at(i); if (!el) return false
  if (phone) await el.tap(); else await el.click()
  return true
}
const count = (p: Page, sel: string) => p.$$eval(sel, e => e.length)
try {
  const p = await br.newPage()
  await skipMagiTutorial(p)  // M401: past the first-visit lesson offer
  const errs: string[] = []
  p.on('pageerror', e => errs.push(String(e)))
  if (phone) { await p.setUserAgent(UA_PHONE); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }) }
  else await p.setViewport({ width: 1280, height: 800 })

  // 1. the old URL lands on the new one
  const res = await p.goto(`${url}/magii`, { waitUntil: 'networkidle2', timeout: 90000 })
  const chain = res?.request().redirectChain() ?? []
  const path = await p.evaluate(() => location.pathname)
  ok(path === '/magi' && chain.length >= 1 && [301, 308].includes(chain[0].response()?.status() ?? 0),
    `/magii -> /magi permanent redirect (status ${chain[0]?.response()?.status() ?? 'none'}, landed ${path})`)
  ok((res?.status() ?? 0) < 400, `page status ${res?.status()}`)
  await p.waitForFunction(() => /Sit Down/.test(document.body.innerText), { timeout: 30000 }).catch(() => {})
  await new Promise(r => setTimeout(r, 1500))
  const lob = await p.evaluate(() => {
    const t = document.body.innerText
    const tiles = [...document.querySelectorAll('button')].filter(b => /Tavern Standard|Wildwood|Lantern Court/.test(b.textContent ?? '') && !/Sit Down/.test(b.textContent ?? ''))
      .map(b => { const r = b.getBoundingClientRect(); return { w: Math.round(r.width), top: Math.round(r.top), right: Math.round(r.right) } })
    return { desk: /not compatible|desktop only/i.test(t), h1: document.querySelector('h1')?.textContent ?? '', title: document.title, tiles, sw: document.documentElement.scrollWidth }
  })
  ok(!lob.desk, 'no M305 desktop-only card on /magi')
  ok(lob.h1.trim() === 'Magi' && /^Magi /.test(lob.title), `game named Magi (h1 "${lob.h1}", title "${lob.title}")`)
  ok(lob.tiles.length === 3, `three collection tiles (${lob.tiles.length})`)
  if (phone) ok(lob.tiles.every(t => t.w >= 280 && t.right <= W), `phone tiles one per row, full width (widths ${lob.tiles.map(t => t.w).join('/')})`)
  else ok(new Set(lob.tiles.map(t => t.top)).size === 1, `desktop tiles side by side (tops ${lob.tiles.map(t => t.top).join('/')})`)
  ok(lob.sw <= W + 1, `lobby no sideways scroll (scrollWidth ${lob.sw})`)
  await shot(p, 'a-lobby')

  // 2. sit down
  const sat = await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /Sit Down/.test(x.textContent ?? '')); b?.scrollIntoView({ block: 'center' }); return !!b })
  if (sat) { const b = (await p.$$('button')); for (const el of b) { if (/Sit Down/.test(await el.evaluate(e => e.textContent ?? ''))) { phone ? await el.tap() : await el.click(); break } } }
  // M376: the phone table has no 'Your Hand' caption; its own testid stands in
  const board = await p.waitForFunction(() => /Your Hand/i.test(document.body.innerText) || !!document.querySelector('[data-testid="m376-phone-table"]'), { timeout: 30000 }).then(() => true, () => false)
  ok(sat && board, 'Sit Down opens the board')
  await new Promise(r => setTimeout(r, 1500))
  await shot(p, 'b-board')

  // 3. my turn: tap the deck, then tap a card twice (lift, discard)
  const myTurn = await p.waitForFunction(() => { const b = document.querySelector('[data-testid="magii-draw"]') as HTMLButtonElement | null; return !!b && !b.disabled }, { timeout: 90000 }).then(() => true, () => false)
  ok(myTurn, 'my turn comes round (deck tappable)')
  // M376: on a phone the drawn card waits in the PENDING slot, so count hand + pending
  const HELD = '[data-testid="magii-hand-card"],[data-testid="magii-pending-card"]'
  const before = await count(p, HELD)
  if (myTurn) await press(p, '[data-testid="magii-draw"]')
  const drew = await p.waitForFunction((n: number) => document.querySelectorAll('[data-testid="magii-hand-card"],[data-testid="magii-pending-card"]').length === n + 1, { timeout: 10000 }, before).then(() => true, () => false)
  ok(drew, `tap the deck draws a card (hand ${before} -> ${await count(p, HELD)})`)
  const geo = await p.evaluate(() => {
    const r = [...document.querySelectorAll('[data-testid="magii-hand-card"]')].map(e => e.getBoundingClientRect())
    const call = [...document.querySelectorAll('button')].find(b => /^Call /.test(b.textContent ?? ''))?.getBoundingClientRect()
    return { left: Math.min(...r.map(x => x.left)), right: Math.max(...r.map(x => x.right)), call: call ? { l: call.left, r: call.right, w: call.width, h: call.height } : null, sw: document.documentElement.scrollWidth }
  })
  ok(geo.left >= 0 && geo.right <= W, `hand inside the screen (x ${Math.round(geo.left)}..${Math.round(geo.right)})`)
  ok(!!geo.call && geo.call.l >= 0 && geo.call.r <= W && geo.call.h >= (phone ? 40 : 20), `call button on screen${phone ? ', thumb-size' : ''} (${geo.call ? `${Math.round(geo.call.w)}x${Math.round(geo.call.h)}` : 'none'})`)
  ok(geo.sw <= W + 1, `in-match no sideways scroll (scrollWidth ${geo.sw})`)
  await shot(p, 'c-drawn')
  await press(p, '[data-testid="magii-hand-card"]')
  await new Promise(r => setTimeout(r, 400))
  await shot(p, 'd-lifted')
  await press(p, '[data-testid="magii-hand-card"]')
  const played = await p.waitForFunction(() => Number(document.querySelector('[data-testid="magii-my-discard"]')?.getAttribute('data-count') ?? 0) >= 1, { timeout: 8000 }).then(() => true, () => false)
  ok(played, `tap a card twice plays it to my discard (hand ${await count(p, '[data-testid="magii-hand-card"]')})`)
  await new Promise(r => setTimeout(r, 800))
  await shot(p, 'e-played')
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
} finally { await br.close() }
console.log(fail ? `FAIL ${fail}` : 'ALL PASS')
process.exit(fail ? 1 : 0)
