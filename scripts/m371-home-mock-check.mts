// BETA M371 s1 (sprites, 2026-12-02): the Magi phone home-screen LAYOUT MOCK at /magi/home-mock. Box browser, PUBLIC.
//   Phone leg 390x844 (iPhone UA, touch). Asserts:
//   1. /magi/home-mock and /magi/home-mock?view=road answer 200.
//   2. home: top bar, Play, deck strip (5 cards), packet slots (4), tab bar with 5 tabs all visible in the first screen.
//   3. road: 8 grade nodes, exactly one 'here', and the page starts scrolled down (you scroll UP the Road).
//   4. no horizontal scroll; every <img> loaded; 0 page errors.
//   Shots: <out>/home.png, <out>/road.png, <out>/road-top.png
//   npx tsx scripts/m371-home-mock-check.mts [--url https://ather.games] [--out docs/looks/m371-2026-12-02]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, '')
const out = flag('--out', 'docs/looks/m371-2026-12-02'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
async function open(path: string): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.setUserAgent(IPHONE)
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  const r = await p.goto(`${url}${path}`, { waitUntil: 'networkidle2', timeout: 120000 })
  ok(r?.status() === 200, `${path} answers ${r?.status()}`)
  await sleep(1200)
  return p
}
const common = async (p: Page, tag: string) => {
  const m = await p.evaluate(() => ({
    sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
    imgs: [...document.images].map(i => ({ src: i.src, ok: i.complete && i.naturalWidth > 0 })),
  }))
  ok(m.sw <= m.cw, `${tag}: no horizontal scroll (scrollWidth ${m.sw} <= ${m.cw})`)
  const bad = m.imgs.filter(i => !i.ok)
  ok(m.imgs.length > 0 && bad.length === 0, `${tag}: all ${m.imgs.length} images loaded${bad.length ? ' BAD ' + bad.map(b => b.src).join(',') : ''}`)
}
try {
  const h = await open('/magi/home-mock')
  const v = await h.evaluate(() => {
    const inView = (s: string) => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight + 1 }
    return {
      top: inView('[data-testid=top-bar]'), play: inView('[data-testid=play]'), deck: inView('[data-testid=deck-strip]'),
      packets: inView('[data-testid=packet-slots]'), tabs: inView('[data-testid=tab-bar]'),
      cards: document.querySelectorAll('[data-testid=deck-strip] [data-cards2]').length,
      slots: document.querySelectorAll('[data-testid=packet-slots] [data-testid^=packet-]').length,
      tabNames: [...document.querySelectorAll('[data-tab]')].map(e => e.getAttribute('data-tab')),
    }
  })
  ok(v.top && v.play && v.deck && v.packets && v.tabs, `home: every region in the first screen ${JSON.stringify({ top: v.top, play: v.play, deck: v.deck, packets: v.packets, tabs: v.tabs })}`)
  ok(v.cards === 5, `home: deck strip holds ${v.cards} cards`)
  ok(v.slots === 4, `home: ${v.slots} packet slots`)
  ok(v.tabNames.length === 5, `home: tabs ${v.tabNames.join(',')}`)
  await common(h, 'home')
  await h.screenshot({ path: `${out}/home.png` })

  const r = await open('/magi/home-mock?view=road')
  const rv = await r.evaluate(() => ({
    n: document.querySelectorAll('[data-grade]').length, here: document.querySelectorAll('[data-here]').length,
    y: scrollY, max: document.documentElement.scrollHeight - innerHeight,
  }))
  ok(rv.n === 8 && rv.here === 1, `road: ${rv.n} grade nodes, ${rv.here} marked here`)
  ok(rv.max > 0 && rv.y >= rv.max - 4, `road: starts at the bottom (scrollY ${rv.y} of ${rv.max})`)
  await common(r, 'road')
  await r.screenshot({ path: `${out}/road.png` })
  await r.evaluate(() => scrollTo(0, 0)); await sleep(400)
  await r.screenshot({ path: `${out}/road-top.png` })
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
} finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
