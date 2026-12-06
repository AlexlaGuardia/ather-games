// Options > Dev tab is REACHABLE for the owner at 1280x800 (Alex 11-30: "the dev options were removed"). The tab row scrolls
// sideways with its scrollbar hidden, so a 6th tab past the 360px sheet existed in the DOM but was off-screen: a JS .click()
// check (m140) stayed green while the owner saw no Dev. This check uses only what a person can do: the tab must sit inside the
// visible strip, a REAL mouse click at its centre must open it, and the Reset Wilds row must then be on screen (never pressed).
// Fresh anonymous profiles, every non-GET stubbed, never a real save. The Ather PLOT only (aborts if the page lands in the Wilds).
//   OWNER_KEY=... npx tsx scripts/m-devtab-check.mts [--url https://ather.games]
import puppeteer, { type Page } from 'puppeteer-core'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), KEY = process.env.OWNER_KEY; if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
// where a named tab sits vs the visible strip of the tab row
const tabBox = (p: Page, label: string) => p.evaluate((l: string) => {
  const panel = document.querySelector('[data-panel="options"]'); if (!panel) return null
  const b = [...panel.querySelectorAll<HTMLElement>('button')].find(e => (e.textContent ?? '').trim() === l); if (!b) return { found: false }
  const strip = b.parentElement!.getBoundingClientRect(), r = b.getBoundingClientRect()
  return { found: true, inside: r.left >= strip.left - 0.5 && r.right <= strip.right + 0.5 && r.width > 0, x: r.x + r.width / 2, y: r.y + r.height / 2, r: [Math.round(r.left), Math.round(r.right)], strip: [Math.round(strip.left), Math.round(strip.right)], scrollW: b.parentElement!.scrollWidth, clientW: b.parentElement!.clientWidth }
}, label)
async function run(owner: boolean) {
  const ctx = await br.createBrowserContext(), p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
  if (owner) await p.goto(`${url}/owner?key=${encodeURIComponent(KEY!)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await p.evaluateOnNewDocument(() => { (window as any).__name = (f: unknown) => f
    const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i); navigator.sendBeacon = () => true
    if (sessionStorage.getItem('devtab')) return; sessionStorage.setItem('devtab', '1'); localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null })) })
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone?.(), { timeout: 240000 })
  const zone = await p.evaluate(() => (window as any).__ather.zone()); if (zone === 'wilds') { console.log('ABORT landed in the Wilds (never render it on this box)'); process.exit(3) }
  ok(await p.evaluate(() => fetch('/api/owner', { cache: 'no-store' }).then(r => r.json()).then(d => !!d.owner)) === owner, `${owner ? 'owner' : 'player'}: /api/owner says ${owner} (zone ${zone})`)
  await sleep(3000); await p.keyboard.press('Escape'); await sleep(800)
  if (!(await p.$('[data-panel="options"]'))) { await p.keyboard.press('KeyO'); await sleep(1200) }
  ok(!!(await p.$('[data-panel="options"]')), `${owner ? 'owner' : 'player'}: Options opens`); await sleep(1500)
  const dev = await tabBox(p, 'Dev')
  if (!owner) { ok(!dev?.found, `player: no Dev tab (${JSON.stringify(dev)})`); await ctx.close(); return }
  ok(!!dev?.found && dev.inside, `owner: the Dev tab is inside the visible tab strip ${JSON.stringify(dev)}`)
  for (const l of ['Game', 'Video', 'Sound', 'Controls']) { const t = await tabBox(p, l); ok(!!t?.found && t.inside, `owner: ${l} tab visible too`) }
  if (dev?.found) await p.mouse.click(dev.x, dev.y); await sleep(800)
  const rw = await p.evaluate(() => { const e = [...document.querySelectorAll<HTMLElement>('[data-panel="options"] *')].find(x => x.children.length === 0 && /Reset Wilds/.test(x.textContent ?? '')); if (!e) return null; const r = e.getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth })
  ok(rw === true, `owner: a real click on Dev shows the Reset Wilds row on screen (${rw})`)
  await p.screenshot({ path: process.env.SHOT ?? '/tmp/devtab-owner.png' }); await ctx.close()
}
try { await run(false); await run(true) } finally { await br.close() }
console.log(fails ? `FAIL ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
