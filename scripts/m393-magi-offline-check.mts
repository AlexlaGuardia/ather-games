// ── M393 s1 MAGI OFFLINE: done-check (2026-12-07, magi lane) ─────────────────────────────────────────────────────
// The store app opens the live /magi; with no network it must still open and deal a solo table.
//   1. online: /magi registers ITS OWN worker (/magi/sw.js, scope /magi) and it controls the page; the site worker
//      does not; /magi/manifest.webmanifest starts + scopes at /magi
//   2. OFFLINE (page AND every service-worker target cut off; asserted: a fetch from each fails):
//      reload /magi -> the lobby shows (Sit Down) · Sit Down deals the board · my turn: draw a card · play one
//      · every card image on the table drawn (the small table art is precached at install)
//   3. an Ather page offline is NOT served by the Magi worker (it stays a browser offline error)
// Legs: --leg desktop (1280x800) | --leg phone (390x844 iPhone UA, touch). Solo table: no Marks spent, nothing saved.
//   npx tsx scripts/m393-magi-offline-check.mts [--leg desktop|phone] [--url https://ather.games] [--out docs/looks/m393-s1-2026-12-07]
import puppeteer, { type Page, type CDPSession, type Target } from 'puppeteer-core'
import { mkdirSync, existsSync } from 'fs'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m393-s1-2026-12-07')
const leg = flag('--leg', 'desktop'), phone = leg === 'phone'
mkdirSync(out, { recursive: true })
const UA_PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const exe = process.env.CHROME ?? ['/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync)
const br = await puppeteer.launch({ executablePath: exe, args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] })
let fail = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} [${leg}] ${m}`); if (!c) fail++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))   // UI settle only; every gate below is a waitFor
const shot = async (p: Page, n: string) => { const f = `${out}/${leg}-${n}.png`; await p.screenshot({ path: f }); console.log(`shot ${f}`) }
const press = async (p: Page, sel: string) => { const el = (await p.$$(sel)).at(-1); if (!el) return false; if (phone) await el.tap(); else await el.click(); return true }

// cut a target off the network (CDP), and prove it: a fetch from it must throw
const swSessions: CDPSession[] = []
async function offline(t: Target) {
  const s = await t.createCDPSession()
  await s.send('Network.enable').catch(() => {})
  await s.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 })
  swSessions.push(s)
}
try {
  const p = await br.newPage()
  await skipMagiTutorial(p)
  const errs: string[] = []
  p.on('pageerror', e => errs.push(String(e)))
  if (phone) { await p.setUserAgent(UA_PHONE); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }) }
  else await p.setViewport({ width: 1280, height: 800 })

  // 1. online
  const res = await p.goto(`${url}/magi`, { waitUntil: 'networkidle2', timeout: 90000 })
  ok((res?.status() ?? 0) === 200, `online /magi ${res?.status()}`)
  const reg = await p.waitForFunction(async () => {
    const r = await navigator.serviceWorker.getRegistration('/magi')
    return r?.active?.state === 'activated' ? r.active.scriptURL : ''
  }, { timeout: 60000, polling: 1000 }).then(h => h.jsonValue() as Promise<string>, () => '')
  ok(reg.endsWith('/magi/sw.js'), `the Magi worker is active for /magi (${reg || 'none'})`)
  await sleep(4000)   // the worker's warm-up fill of what the first load fetched
  await p.reload({ waitUntil: 'networkidle2', timeout: 90000 })
  const ctl = await p.evaluate(() => navigator.serviceWorker.controller?.scriptURL ?? '')
  ok(ctl.endsWith('/magi/sw.js'), `after a reload the Magi worker controls /magi (${ctl || 'none'})`)
  const man = await p.evaluate(async () => {
    const href = document.querySelector('link[rel="manifest"]')?.getAttribute('href') ?? ''
    const j = href ? await fetch(href).then(r => r.json()).catch(() => null) : null
    return { href, start: j?.start_url, scope: j?.scope, name: j?.name }
  })
  ok(man.href === '/magi/manifest.webmanifest' && man.start === '/magi' && man.scope === '/magi', `install manifest ${man.href} start ${man.start} scope ${man.scope} name ${man.name}`)
  await p.waitForFunction(() => /Sit Down/.test(document.body.innerText), { timeout: 30000 }).catch(() => {})
  await sleep(3000)
  const cached = await p.evaluate(async () => {
    const keys = (await caches.keys()).filter(k => k.startsWith('magi-'))
    let n = 0, page = false
    for (const k of keys) { const c = await caches.open(k); const ks = await c.keys(); n += ks.length; page ||= ks.some(r => new URL(r.url).pathname === '/magi') }
    return { keys, n, page }
  })
  ok(cached.page && cached.n > 10, `Magi cache holds the page + ${cached.n} entries (${cached.keys.join(',')})`)

  // 2. offline: the page and every service worker
  await p.setOfflineMode(true)
  for (const t of br.targets()) if (t.type() === 'service_worker') await offline(t)
  ok(swSessions.length >= 1, `service-worker targets cut off: ${swSessions.length}`)
  const pageNet = await p.evaluate(() => fetch('/api/build-id', { cache: 'no-store' }).then(() => 'reached', () => 'failed'))
  ok(pageNet === 'failed', `page network is cut (fetch /api/build-id ${pageNet})`)
  for (const t of br.targets()) if (t.type() === 'service_worker') {
    const w = await t.worker(); if (!w) continue
    const r = await w.evaluate(() => fetch('/api/build-id', { cache: 'no-store' }).then(() => 'reached', () => 'failed')).catch(e => 'eval-error ' + String(e).slice(0, 60))
    ok(r === 'failed', `worker network is cut (${t.url().replace(url, '')}: ${r})`)
  }
  const off = await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 }).then(r => r?.status() ?? 0, e => String(e).slice(0, 80))
  ok(off === 200, `OFFLINE reload of /magi answers from the Magi cache (${off})`)
  const lobby = await p.waitForFunction(() => /Sit Down/.test(document.body.innerText), { timeout: 45000 }).then(() => true, () => false)
  ok(lobby, 'OFFLINE: the lobby shows (Sit Down)')
  await sleep(1500)
  await shot(p, 'a-offline-lobby')
  for (const el of await p.$$('button')) { if (/Sit Down/.test(await el.evaluate(e => e.textContent ?? ''))) { await el.evaluate(e => e.scrollIntoView({ block: 'center' })); phone ? await el.tap() : await el.click(); break } }
  const board = await p.waitForFunction(() => /Your Hand/i.test(document.body.innerText) || !!document.querySelector('[data-testid="m376-phone-table"]') || !!document.querySelector('[data-testid="magii-draw"]'), { timeout: 45000 }).then(() => true, () => false)
  ok(board, 'OFFLINE: Sit Down deals a solo table')
  const myTurn = await p.waitForFunction(() => { const b = document.querySelector('[data-testid="magii-draw"]') as HTMLButtonElement | null; return !!b && !b.disabled }, { timeout: 120000 }).then(() => true, () => false)
  ok(myTurn, 'OFFLINE: my turn comes round (deck live)')
  const HELD = '[data-testid="magii-hand-card"],[data-testid="magii-pending-card"]'
  const before = (await p.$$(HELD)).length
  if (myTurn) await press(p, '[data-testid="magii-draw"]')
  const drew = await p.waitForFunction((n: number) => document.querySelectorAll('[data-testid="magii-hand-card"],[data-testid="magii-pending-card"]').length === n + 1, { timeout: 15000 }, before).then(() => true, () => false)
  ok(drew, `OFFLINE: draw a card (held ${before} -> ${(await p.$$(HELD)).length})`)
  await sleep(1200)
  await shot(p, 'b-offline-drawn')
  await press(p, '[data-testid="magii-hand-card"]'); await sleep(400); await press(p, '[data-testid="magii-hand-card"]')
  const played = await p.waitForFunction(() => Number(document.querySelector('[data-testid="magii-my-discard"]')?.getAttribute('data-count') ?? 0) >= 1, { timeout: 15000 }).then(() => true, () => false)
  ok(played, 'OFFLINE: play a card to my discard')
  await sleep(1000)
  await shot(p, 'c-offline-played')
  const imgs = await p.evaluate(() => { const a = [...document.images].filter(i => i.src.includes('/magii/')); return { all: a.length, broken: a.filter(i => i.complete && i.naturalWidth === 0).map(i => new URL(i.src).pathname) } })
  ok(imgs.all > 0 && imgs.broken.length === 0, `OFFLINE: every card image on the table drawn (${imgs.all - imgs.broken.length}/${imgs.all})${imgs.broken.length ? ' · missing ' + imgs.broken.slice(0, 6).join(' ') : ''}`)
  const pageErrs = errs.filter(e => !/Failed to fetch|NetworkError|net::ERR_INTERNET_DISCONNECTED|Load failed/i.test(e))
  ok(pageErrs.length === 0, `0 page errors other than the expected offline fetch failures${pageErrs.length ? ': ' + pageErrs.slice(0, 3).join(' | ') : ''}`)

  // 3. an Ather page offline is not the Magi worker's business
  const a = await br.newPage(); await a.setOfflineMode(true)
  const ather = await a.goto(`${url}/arcade`, { waitUntil: 'domcontentloaded', timeout: 30000 }).then(r => `status ${r?.status()}`, e => String(e).slice(0, 60))
  ok(!/status 200/.test(ather), `offline /arcade is NOT answered by the Magi worker (${ather})`)
} finally { await br.close() }
console.log(fail ? `FAIL ${fail}` : 'ALL PASS')
process.exit(fail ? 1 : 0)
