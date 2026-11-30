// M281 s2 (Magii RULED-AFK d87eb37): no pure/ather Wilds node placed, the Stonery stall sells no Ather Crystal.
// Reads the SHIPPED bundle of the page (the node placer and the wares table both run client-side from it). Fresh anonymous context, phone 390.
//   npx tsx scripts/m281s2-check.mts [--url https://ather.games]
import puppeteer from 'puppeteer-core'
import { dismissStartCard } from './lib/start-card.mts'
const i = process.argv.indexOf('--url'), origin = i > 0 ? process.argv[i + 1] : 'https://ather.games'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = [], bodies: string[] = []
const p = await (await br.createBrowserContext()).newPage()
await p.setViewport({ width: 1280, height: 800 })
p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
p.on('response', async r => { try { if (r.url().includes('/_next/static/') && r.url().endsWith('.js')) bodies.push(await r.text()) } catch { /* */ } })
await p.goto(`${origin}/shimmer/open/ather?hour=14`, { waitUntil: 'load', timeout: 240000 })
await p.waitForFunction(() => !!(window as any).__ather?.travel, { timeout: 240000 }).catch(() => {})
await dismissStartCard(p).catch(() => {})
await new Promise(r => setTimeout(r, 4000))
const wares = bodies.find(b => b.includes('trade:"Carpenter"')), placer = bodies.find(b => /meadows:\.22,springs:\.42/.test(b))
ok(!!wares, 'the Burrfolk wares table is in the shipped bundle')
ok(!!wares && wares.includes('trade:"Rinner"') && wares.includes('trade:"Digger"') && !wares.includes('trade:"Stonery"'), 'the Stonery row (100-dewl Ather Crystal) is gone, the other rows stand')
ok(!!placer, 'the Wilds node placer is in the shipped bundle')
ok(!!placer && !/\?"pure":/.test(placer) && !/\?"ather":/.test(placer), 'no pure / ather branch left in the node placer')
ok(!!placer && placer.includes('"egg"') && placer.includes('"earth"') && placer.includes('"storm"'), 'the water / storm / earth / egg nodes still place')
ok(errs.length === 0, `0 page errors ${errs.slice(0, 2).join(' | ')}`)
await br.close()
console.log(fails ? `FAIL ${fails}` : 'PASS'); process.exit(fails ? 1 : 0)
