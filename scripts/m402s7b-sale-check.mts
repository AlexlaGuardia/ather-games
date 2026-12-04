// BETA M402 s7b on prod, desktop 1280x800 (EDESK, non-owner: renders the Wilds; tools/edesk-check.sh): WEND'S FIRST-SALE LINE.
// The Exchange fires a 'sale closed' event once per sale (ather/exchange-sale.ts); under ?spine=1 (act 7) the keeper's FIRST sale
// plays wend.t7.sale ('Wend: ...' at the top of the Exchange panel), once (the spine keeps `sold`). NOTHING IS SAVED to the server: every non-GET is answered
// locally, and /api/exchange is answered by a stand-in shaped like the server's (a signed-in book; a sell placed = filled at once,
// as a sell under the clerks' standing buy is on prod, m228b-market-check B7). Two seeded throwaway keepers (anonymous keys):
//   A ?spine=1, spine act 7 FINISHED (Wend's greeting done), not sold: the Wilds at Wend -> E -> 'Current offers' -> Exchange ->
//     sell 1 Blankstone -> Wend's bubble = wend.t7.sale word for word, spine.sold; the bubble goes; sell again -> no line.
//   B the same seed, ?spine=0: sell 1 -> no line, no spine read.
//   tools/edesk-check.sh scripts/m402s7b-sale-check.mts --out <dir>   [--url https://ather.games]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
import { HALL_TALK } from '../src/app/shimmer/open/ather/exchange-hall-lines'
import { COUNTER, WEND_X, toWorld } from '../src/app/shimmer/open/ather/lingston'
import { seedTutAt } from '../src/app/shimmer/open/ather/tutorial-script'
import { WEND_LINES } from '../src/app/shimmer/open/shared/spine-atc-lines'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m402-s7b-2026-12-04')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 400) { if (await f().catch(() => false)) return true; await sleep(400) } return false }
const SALE = WEND_LINES['wend.t7.sale']
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })
const errs: string[] = []
const T7 = { ...(seedTutAt('garden') as object), folded: true, garden: 'done', mapOpen: { brightstead: 'open', friends: 'open', lingston: 'open' } }
const SP = { v: 1, act: 7, done: true, intro: true, runs: 1, best: 30, last: 30, verdict: null, arrived: true, noteRead: true, inspected: true, drove: true, galeHaven: true, gifted: true, told: true, piece: 3, glade: true, split: 'tour', asked: true, found: true, climbed: true, felled: true, back: true, sold: false }
const BAG = { v: 1, slots: [{ id: 'blankstone', n: 20 }, ...Array(31).fill(null)], gifts: ['bait1'] }

async function keeper(spineQ: '1' | '0', tag: string) {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => { errs.push(String(e).slice(0, 200)); console.log('PAGEERROR', String((e as Error).stack ?? e).slice(0, 300)) })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((a: any) => {
    const f = window.fetch.bind(window), J = (o: object) => Promise.resolve(new Response(JSON.stringify(o), { status: 200, headers: { 'content-type': 'application/json' } }))
    ;(window as any).__sales = 0
    window.fetch = (u: any, i?: RequestInit) => {
      const path = String(typeof u === 'string' ? u : u?.url ?? '')
      const post = (i?.method ?? 'GET').toUpperCase() !== 'GET'
      if (path.includes('/api/exchange')) {
        if (!post) return J({ book: [], signedIn: true, claims: {}, market: /item=/.test(path) ? { item: 'blankstone', guide: 4, stats: null } : null, now: Date.now() })
        const b = JSON.parse(String(i?.body ?? '{}'))
        if (b.action === 'place' && b.side === 'sell') { (window as any).__sales++; return J({ order: { order_id: `t${Date.now()}`, side: 'sell', item: b.item, n: 0, price: b.price, mine: true, fills: [{ n: b.n, price: b.price }] }, book: [], claims: { marks: b.n * b.price }, signedIn: true }) }
        return J({ error: 'stand-in' })
      }
      return post ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i)
    }
    navigator.sendBeacon = () => true
    if (sessionStorage.getItem('m402s7b-seeded')) return
    sessionStorage.setItem('m402s7b-seeded', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', JSON.stringify(a.T7))
    localStorage.setItem('open.spine.v1', JSON.stringify(a.SP))
    localStorage.setItem('open.keeper.name.v1', 'Ash')
    localStorage.setItem('open.rinquest.v1', JSON.stringify({ v: 1, state: 'done', step: 0 }))
    localStorage.setItem('open.inv.v1', JSON.stringify(a.BAG))
  }, { T7, SP, BAG } as any)
  await p.goto(`${url}/shimmer/open/ather?hour=14&spine=${spineQ}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.travel, { timeout: 180000, polling: 1000 })
  await sleep(3000); await dismissStartCard(p).catch(() => false)
  for (let i = 0; i < 4 && await p.evaluate(() => /Resume[\s\S]{0,40}Tooltips/.test(document.body.innerText)); i++) { await p.keyboard.press('Escape'); await sleep(600) }
  const A = (fn: string, ...args: unknown[]) => p.evaluate((f: string, x: unknown[]) => (window as any).__ather?.[f]?.(...x), fn, args)
  const S = (fn: string, ...args: unknown[]) => p.evaluate((f: string, x: unknown[]) => (window as any).__spine?.[f]?.(...x), fn, args) as Promise<any>
  const bubble = () => p.evaluate(() => { const b = document.querySelector('[data-talk-bubble]'); if (!b) return null; const sc = b.querySelector('[data-talk-scene]')?.textContent ?? ''; return (b.firstElementChild?.textContent ?? '').slice(sc.length) }) as Promise<string | null>
  const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${tag}-${n}` }) } catch { /* slow frame */ } }
  const at = toWorld(WEND_X, COUNTER.z + 1.4), look = toWorld(WEND_X, COUNTER.z - 2)
  const yaw = Math.atan2(-(look.x - at.x), -(look.z - at.z))
  for (let i = 0; i < 6 && (await A('zone')) !== 'wilds'; i++) { await A('travel', { kind: 'waymark', w: { id: 'm402s7b', tile: 'first-wilds', x: at.x, y: 0, z: at.z, biome: 2, made: 0 } }); for (let k = 0; k < 30 && (await A('zone')) !== 'wilds'; k++) await sleep(1000) }
  ok((await A('zone')) === 'wilds', `${tag}: in the Wilds`)
  await sleep(6000)
  await p.evaluate((a: any) => { const X = (window as any).__ather; X.tp(a.x, a.z, a.yaw); X.look?.(a.yaw, -0.06) }, { ...at, yaw }); await sleep(3000)
  ok(await poll(async () => (await p.evaluate(() => document.body.innerText)).includes('E · Wend'), 10000), `${tag}: standing at Wend: "E · Wend"`)
  await p.keyboard.press('KeyE'); await sleep(1200)
  const hello = await bubble()
  const picked = await p.evaluate((l: string) => { const b = [...document.querySelectorAll<HTMLButtonElement>('[data-talk-option]')].find(e => (e.textContent ?? '').replace(/^›/, '').trim() === l); b?.click(); return !!b }, HALL_TALK.offers)
  ok(picked && await poll(async () => !!(await p.$('[data-panel="exchange"]')), 8000), `${tag}: Wend (${(hello ?? '').slice(0, 40)}) -> "${HALL_TALK.offers}" -> the Exchange`)
  // DOM-driven (a click by coordinates can land on the 3D bubble over the panel): tab, search, pick, side, place
  const click = (sel: string) => p.evaluate((q: string) => { const e = document.querySelector<HTMLElement>(q); e?.click(); return !!e }, sel)
  const sell = async () => {
    await click('[data-x-tab="offers"]'); await sleep(300)   // clears the picked item (a second sale starts fresh)
    await click('[data-x-tab="search"]'); await sleep(400)
    await p.evaluate(() => { const i = document.querySelector<HTMLInputElement>('[data-x-search]')!; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(i, 'blankst'); i.dispatchEvent(new Event('input', { bubbles: true })) }); await sleep(500)
    if (!await poll(() => click('[data-x-pick="blankstone"]'), 5000)) return 'no Blankstone pick'
    await sleep(1200)
    await click('[data-x-side="sell"]'); await sleep(200)
    await click('[data-x-place]'); await sleep(1500)
    return p.evaluate(() => document.querySelector('[data-x-msg]')?.textContent ?? '')
  }
  const said = () => p.evaluate(() => document.querySelector('[data-x-say]')?.textContent ?? null) as Promise<string | null>
  return { p, S, bubble, said, shot, sell }
}

try {
  // ── A: the spine keeper, first sale -> the line once; second sale silent ──
  const a = await keeper('1', 'a')
  ok((await a.S('state'))?.done === true && (await a.S('state'))?.sold === false, `A seeded: spine finished, not sold (${JSON.stringify(await a.S('state'))?.slice(0, 50)})`)
  const m1 = await a.sell()
  ok(/traded at once/.test(m1), `A first sale traded (${m1})`)
  const heard = await poll(async () => (await a.said()) === `Wend: ${SALE}`, 6000)
  ok(heard, `A first sale: Wend says wend.t7.sale word for word, over the Exchange (${await a.said()})`)
  await a.shot('a-first-sale.png')
  ok((await a.S('state'))?.sold === true, 'A the spine keeps it heard (sold)')
  ok(await poll(async () => (await a.said()) === null, 12000), 'A the line goes after a few seconds')
  const m2 = await a.sell()
  ok(/traded at once/.test(m2), `A second sale traded (${m2})`)
  let again = false; for (let t = 0; t < 4000; t += 400) { if ((await a.said()) !== null) again = true; await sleep(400) }
  ok(!again && (await a.p.evaluate(() => (window as any).__sales)) === 2, 'A second sale: no line (2 sales placed)')
  await a.shot('b-second-sale.png')
  await a.p.browserContext().close()
  // ── B: the same seed, flag off ──
  const b = await keeper('0', 'b')
  ok(!(await b.S('state')), 'B flag off: no spine read')
  const m3 = await b.sell()
  ok(/traded at once/.test(m3), `B a sale traded (${m3})`)
  let said = false; for (let t = 0; t < 5000; t += 400) { if ((await b.said()) !== null) said = true; await sleep(400) }
  ok(!said, 'B flag off: no line')
  await b.shot('c-noflag-sale.png')
  ok(errs.length === 0, `0 page errors (${errs.slice(0, 3).join(' | ')})`)
} catch (e) { console.log('ERROR', e); fails++ } finally { await br.close() }
console.log(fails ? `FAIL ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
