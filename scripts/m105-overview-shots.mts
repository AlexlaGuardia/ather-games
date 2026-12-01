// ── M105 s2 looks: the builder's whole-map overview with the POI overlay on (O), Wilds + Nyx, 1280x800, owner, READ-ONLY.
// Shoots the overview as shipped (after), then re-applies the s1 drawing rules IN THE PAGE (every marker the same 2.6 px stroked
// dot, every OVERVIEW_LABEL kind labelled on the right, the arrival's full name) and shoots that (before). No stroke, no save.
//   npx tsx scripts/m105-overview-shots.mts [--url https://ather.games] [--out docs/looks/m105-2026-12-01]
import puppeteer from 'puppeteer-core'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m105-2026-12-01')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY'); process.exit(2) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let fails = 0
try {
  const ctx = await br.createBrowserContext(), op = await ctx.newPage()
  await op.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  for (const m of ['wilds', 'nyx']) {
    const p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
    await p.evaluateOnNewDocument('window.__name = (f) => f')
    await p.goto(`${url}/shimmer/dev?view=2d&mode=builder&map=${m}`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(`window.__terrain?.ready === true && window.__terrain?.map === "${m}" && !!window.__overview`, { timeout: 240000, polling: 500 })
    await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    if (m !== 'nyx') await p.keyboard.press('KeyO')
    await p.waitForFunction('!!document.querySelector(\'[data-testid="ov-overview"] [data-poi]\')', { timeout: 60000, polling: 300 })
    await sleep(1500)
    const el = await p.$('[data-testid="overview-wrap"]')
    if (!el) { console.log(`✗ ${m}: no overview`); fails++; continue }
    const n = await p.evaluate(() => document.querySelectorAll('[data-testid="ov-overview"] text').length)
    await el.screenshot({ path: `${out}/after-${m}-overview.png` })
    const nb = await p.evaluate(() => {
      const LAB = ['settlement', 'fair', 'arrival', 'moonwell', 'gate', 'garden', 'stop', 'place', 'zone'], NS = 'http://www.w3.org/2000/svg'
      const gs = [...document.querySelectorAll('[data-testid="ov-overview"] [data-poi]')]
      const big = Math.max(...gs.map(g => +(g.querySelector('circle')?.getAttribute('r') ?? 0))), mm = big / 3.2
      for (const g of gs) {
        const c = g.querySelector('circle')!; c.setAttribute('r', String(2.6 * mm)); c.setAttribute('fill-opacity', '1'); c.setAttribute('stroke', 'black'); c.setAttribute('stroke-width', '0.8'); c.setAttribute('vector-effect', 'non-scaling-stroke')
        g.querySelector('text')?.remove()
        if (!LAB.includes(g.getAttribute('data-poi')!)) continue
        const x = +g.getAttribute('data-x')!, z = +g.getAttribute('data-z')!, t = document.createElementNS(NS, 'text')
        for (const [k, v] of Object.entries({ x: x + 4 * mm, y: z + 3 * mm, 'font-size': 9 * mm, fill: 'white', stroke: 'black', 'stroke-width': 2.5 * mm, 'paint-order': 'stroke', 'font-family': 'ui-monospace, monospace' })) t.setAttribute(k, String(v))
        t.textContent = g.getAttribute('data-name'); g.appendChild(t)
      }
      return document.querySelectorAll('[data-testid="ov-overview"] text').length
    })
    await sleep(300)
    await el.screenshot({ path: `${out}/before-${m}-overview.png` })
    console.log(`✓ ${m}: overview shots: after ${n} labels, before (s1 rules) ${nb} labels`)
    await p.close()
  }
} finally { await br.close(); console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0) }
