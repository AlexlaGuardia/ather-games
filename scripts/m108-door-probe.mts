// M108 triage probe (12-06): which Rune Hold doors are LIT on prod for the owner with ?ship=gate, clear on vs ?nyxclear=0.
// Read-only: a fresh browser context, owner cookie only, no save written. npx tsx scripts/m108-door-probe.mts [--url ...]
import puppeteer from 'puppeteer-core'
import { readFileSync, existsSync } from 'node:fs'
const i = process.argv.indexOf('--url'); const url = (i > 0 ? process.argv[i + 1] : 'https://ather.games').replace(/\/$/, '')
let KEY = process.env.OWNER_KEY
if (!KEY && existsSync('.env')) KEY = readFileSync('.env', 'utf8').match(/^OWNER_KEY=(.*)$/m)?.[1]?.trim().replace(/^['"]|['"]$/g, '')
if (!KEY) { console.error('OWNER_KEY not set'); process.exit(2) }
const RH = (JSON.parse(readFileSync('public/open/continent.json', 'utf8')).places as { id: string; x: number; z: number }[]).find(q => q.id === 'rune-hold')!
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
try {
  for (const q of ['', '&nyxclear=0']) {
    const ctx = await br.createBrowserContext(); const p = await ctx.newPage()
    await p.setViewport({ width: 1280, height: 800 })
    await p.evaluateOnNewDocument('window.__name = (f) => f')
    await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'networkidle2', timeout: 60000 })
    await p.goto(`${url}/shimmer/open/continent?hour=12&spine=0&ship=gate${q}`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__market, { timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__drive?.state, { timeout: 240000 })
    await p.evaluate((x, z) => (window as any).__drive.tp(x + 30, z + 30, 0, 0), RH.x, RH.z)
    await new Promise(r => setTimeout(r, 8000))
    const keys = await p.evaluate(() => (window as any).__market.doors().map((d: any) => d.key)) as string[]
    console.log(`q='${q || '(default)'}' doors=${keys.length} manatech=${keys.includes('front:manatech')} corkhouse=${keys.includes('front:corkhouse')} :: ${keys.slice(0, 20).join(',')}`)
    await ctx.close()
  }
} finally { await br.close() }
