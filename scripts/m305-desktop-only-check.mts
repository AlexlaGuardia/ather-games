// BETA M305 (world, 2026-11-30): DESKTOP ONLY. Box browser, PUBLIC (no owner key), garden route only (never the Wilds).
//   1. desktop 1280x800 /arcade (baseline JS) + /shimmer/open/ather: no card, the game canvas mounts. gameOnly = ather JS - arcade JS.
//   2. phone (390x844, touch, coarse pointer, iPhone UA) /shimmer/open/ather: the card shows, NONE of the gameOnly chunks are requested,
//      no canvas. Card links to /arcade.
//   3. same phone, /shimmer/open/ather?phone=1: the game loads (gameOnly chunks requested, canvas mounts).
//   4. same phone (fresh context) /arcade + /manana: no card, the game loads, a tap reaches the page.
//   0 page errors throughout.
//   npx tsx scripts/m305-desktop-only-check.mts [--url https://ather.games] [--out docs/looks/m305-2026-11-30]
import puppeteer, { type Page, type Browser } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, '')
const out = flag('--out', 'docs/looks/m305-2026-11-30'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'

type Leg = { p: Page; js: Set<string> }
async function open(br: Browser, phone: boolean): Promise<Leg> {
  const p = await (await br.createBrowserContext()).newPage()
  const js = new Set<string>()
  p.on('request', r => { const u = r.url(); if (/\/_next\/static\/.*\.js(\?|$)/.test(u)) js.add(u.replace(/\?.*$/, '')) })
  p.on('pageerror', e => errs.push(`${phone ? 'phone' : 'desk'} ${String(e).slice(0, 300)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  if (phone) {
    await p.setUserAgent(IPHONE)
    await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
    const cdp = await p.createCDPSession()
    await cdp.send('Emulation.setEmitTouchEventsForMouse', { enabled: true, configuration: 'mobile' })
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: 'coarse' }, { name: 'any-pointer', value: 'coarse' }, { name: 'hover', value: 'none' }, { name: 'any-hover', value: 'none' }] })
  } else {
    await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 })
  }
  return { p, js }
}
const go = async (l: Leg, path: string) => { l.js.clear(); await l.p.goto(`${url}${path}`, { waitUntil: 'networkidle2', timeout: 45000 }).catch(e => console.log('goto (busy network, continuing)', path, String(e).slice(0, 80))); await sleep(2500) }
const card = (p: Page) => p.evaluate(() => !!document.querySelector('[data-testid="desktop-only-card"]'))
const canvases = (p: Page) => p.evaluate(() => document.querySelectorAll('canvas').length)
const fine = (p: Page) => p.evaluate(() => matchMedia('(pointer: fine)').matches || matchMedia('(any-pointer: fine)').matches)

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  // 1. desktop
  const d = await open(br, false)
  await go(d, '/arcade'); const arcadeJs = new Set(d.js)
  await go(d, '/shimmer/open/ather')
  const gameOnly = [...d.js].filter(u => !arcadeJs.has(u))
  ok(!(await card(d.p)), 'desktop 1280 /shimmer/open/ather: no card')
  await d.p.waitForFunction(() => document.querySelectorAll('canvas').length > 0, { timeout: 60000, polling: 500 }).catch(() => {})
  ok((await canvases(d.p)) > 0, `desktop: the game canvas mounts (${await canvases(d.p)})`)
  ok(gameOnly.length >= 3, `desktop: ${gameOnly.length} game-only JS chunks (ather minus arcade)`)
  await d.p.screenshot({ path: `${out}/a-desktop-1280-ather.png` })
  await d.p.close()

  // 2. phone on the main game
  const ph = await open(br, true)
  ok(!(await fine(ph.p)), 'phone emulation: no fine pointer')
  await go(ph, '/shimmer/open/ather')
  ok(await card(ph.p), 'phone /shimmer/open/ather: the desktop-only card shows')
  ok(ph.p.url().endsWith('/shimmer/open/ather'), `phone: URL kept (${ph.p.url()})`)
  const leaked = gameOnly.filter(u => ph.js.has(u))
  ok(leaked.length === 0, `phone: 0 of ${gameOnly.length} game chunks requested (${leaked.length} leaked; ${ph.js.size} JS total)${leaked.length ? ' ' + leaked.slice(0, 3).join(' ') : ''}`)
  ok((await canvases(ph.p)) === 0, 'phone: no canvas')
  const text = await ph.p.evaluate(() => document.body.innerText)
  ok(/not compatible with phones/i.test(text), 'phone: card headline present')
  const href = await ph.p.evaluate(() => document.querySelector('[data-testid="desktop-only-card"] a')?.getAttribute('href'))
  ok(href === '/arcade', `phone: card button -> ${href}`)
  await ph.p.screenshot({ path: `${out}/b-phone-390-card.png` })

  // 3. ?phone=1 bypass
  await go(ph, '/shimmer/open/ather?phone=1')
  ok(!(await card(ph.p)), 'phone ?phone=1: no card')
  await ph.p.waitForFunction(() => document.querySelectorAll('canvas').length > 0, { timeout: 60000, polling: 500 }).catch(() => {})
  const got = gameOnly.filter(u => ph.js.has(u)).length
  ok((await canvases(ph.p)) > 0 && got >= Math.ceil(gameOnly.length / 2), `phone ?phone=1: the game loads (canvas ${await canvases(ph.p)}, ${got}/${gameOnly.length} game chunks)`)
  await ph.p.screenshot({ path: `${out}/c-phone-390-bypass.png` })
  await ph.p.close()

  // 4. phone on the arcade (fresh context: no bypass cookie)
  const pa = await open(br, true)
  await pa.p.evaluateOnNewDocument(() => { (window as unknown as { __taps: number }).__taps = 0; addEventListener('touchstart', () => { (window as unknown as { __taps: number }).__taps++ }, { capture: true, passive: true }) })
  for (const path of ['/arcade', '/manana']) {
    await go(pa, path)
    ok(!(await card(pa.p)), `phone ${path}: no card`)
    if (path === '/manana') {
      // Mana'nana opens on its Home (Story / Endless / Daily). A real tap on Endless must start the DOM board (MOVES counter).
      await pa.p.waitForFunction(() => /endless/i.test(document.body.innerText), { timeout: 60000, polling: 500 }).catch(() => {})
      const btn = await pa.p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /^endless/i.test((x.textContent ?? '').trim())); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })
      ok(!!btn, 'phone /manana: the game home renders (Endless button)')
      if (btn) { await pa.p.touchscreen.tap(btn.x, btn.y); await sleep(300) }
      await pa.p.waitForFunction(() => /moves/i.test(document.body.innerText), { timeout: 20000, polling: 300 }).catch(() => {})
      ok(await pa.p.evaluate(() => /moves/i.test(document.body.innerText)), 'phone /manana: tapping Endless starts the board (MOVES counter up)')
    } else {
      ok((await pa.p.evaluate(() => document.querySelectorAll('a[href]').length)) > 3, 'phone /arcade: the arcade renders')
    }
    const before = await pa.p.evaluate(() => (window as unknown as { __taps: number }).__taps)
    // tap a spot that is not a link (the arcade's links would navigate away and reset the counter)
    const pt = await pa.p.evaluate(() => { const h = document.querySelector('h1') ?? document.body; const r = h.getBoundingClientRect(); return h.closest('a') ? { x: 195, y: 820 } : { x: r.left + Math.min(r.width / 2, 150), y: r.top + r.height / 2 } })
    await pa.p.touchscreen.tap(path === '/manana' ? 195 : pt.x, path === '/manana' ? 500 : pt.y); await sleep(600)
    const after = await pa.p.evaluate(() => (window as unknown as { __taps: number }).__taps)
    ok(after > before, `phone ${path}: a tap registers (${before} -> ${after})`)
    await pa.p.screenshot({ path: `${out}/d-phone-390${path.replace('/', '-')}.png` })
  }
  await pa.p.close()
} finally { await br.close() }
ok(errs.length === 0, `0 page errors (${errs.length})${errs.length ? '\n  ' + errs.slice(0, 5).join('\n  ') : ''}`)
console.log(fails ? `FAIL ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
