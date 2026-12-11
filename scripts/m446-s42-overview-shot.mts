// ── BETA M446 s42: the v2 builder overview with the settlement marks (M) AND the POI overlay (O) both on: one shot + its label
// tally (the look pair for the gate-pin specks). READ ONLY (no stroke, no Save). Owner key from .env / env; 2D builder only.
//   npx tsx scripts/m446-s42-overview-shot.mts [--url https://ather.games] [--out docs/looks/m446-s42-2026-12-11/after-overview.jpg]
import puppeteer from 'puppeteer-core'
import { readFileSync, existsSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m446-s42-2026-12-11/after-overview.jpg')
mkdirSync(dirname(out), { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY'); process.exit(2) }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const ctx = await br.createBrowserContext(), p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 3 })   // the overview is ~245 px wide: 3x so its labels read
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  await p.goto(`${url}/shimmer/dev?view=2d&mode=builder&map=ather2`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction('window.__terrain?.ready === true && window.__terrain?.map === "ather2" && !!window.__overview', { timeout: 240000, polling: 500 })
  await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  if (!(await p.evaluate('window.__terrain.marks.on'))) await p.keyboard.press('KeyM')
  await p.keyboard.press('KeyO')
  await p.waitForFunction('window.__terrain.marks.on === true && window.__terrain.overlay.on === true', { timeout: 30000, polling: 200 })
  await new Promise(r => setTimeout(r, 2500))
  const labs = await p.evaluate(() => [...document.querySelectorAll('[data-testid="ov-overview"] text')].map(t => t.textContent)) as string[]
  const gates = await p.evaluate(() => document.querySelectorAll('[data-testid="ov-overview"] [data-poi="gate"]').length)
  const el = await p.$('[data-testid="overview-wrap"]')
  await (el ?? p).screenshot({ path: out as `${string}.jpg`, type: 'jpeg', quality: 88 })
  console.log(`${url}: marks + O overview: ${labs.length} labels ('gate' x${labs.filter(t => t === 'gate').length}), ${gates} gate pins -> ${out}`)
} finally { await br.close() }
