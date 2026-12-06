// ── M398 (magi-gpcap 12-06): the ground-paint texture's size cap no longer cuts Alex's paint EAST of x ~572 ── (keeper() from m398-paint-shot)
// A fresh keeper with the comic ground on (?ground2=comic: the paint draws in 3D only there) stood on a painted street at (939, -464),
// ~370 m east of the old cut. P1 the 3D ground's paint rectangle (window.__groundPaint.rect) reaches past x 1500 (before: it ended
// at x 572, so the ground there wore no paint); shot a = the 3D ground on that street. P2 M opens the fold map; P3 the fold map draws
// athercret street pixels EAST of x 600 (the box frames 3 km round the keeper's tile centre (1000, 0), so x 600 = 36.7% across;
// before: 0); shot b. P4 0 page errors.
//   npx tsx scripts/m398-gpcap-shot.mts [--url https://ather.games] [--out docs/looks/m398-gpcap-2026-12-06] [--tag after]
// PROD 1280x800, a fresh keeper (walked-fog seeded ALL walked so the whole map shows) set down by Brightstead's plaza. Shots: the
// minimap, the fold map zoomed out (the 3 km round the keeper's tile), the fold map zoomed in on the plaza. Asserts: P1 M opens the
// fold map; P2 the fold map draws the painted city's streets (athercret pixels, map-paint.ts STREET_RGB, on its canvas: 0 before
// M398 s1); P3 0 page errors.
//   npx tsx scripts/m398-paint-shot.mts [--url https://ather.games] [--out docs/looks/m398-s1-2026-12-06] [--tag after]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m398-gpcap-2026-12-06'), tag = flag('--tag', 'after')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const GREG = { x: -300, z: 300 }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true }

async function keeper(q: string): Promise<Page> {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${q}: ${String(e).slice(0, 200)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: string) => {
    if (location.protocol !== 'https:') return
    { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
    if (sessionStorage.getItem('m398gc')) return; sessionStorage.setItem('m398gc', '1')
    { const n = Math.ceil(Math.ceil(11670 / 16) * Math.ceil(7830 / 16) / 8); localStorage.setItem('ather.fog.v2', btoa(String.fromCharCode(...new Uint8Array(8192).fill(255)).repeat(Math.ceil(n / 8192)).slice(0, n))) }
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', s)
    localStorage.setItem('open.rinquest.v1', JSON.stringify({ v: 1, state: 'done', step: 0 }))
  }, JSON.stringify(TUT))
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&waymark=greg${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds', { timeout: 240000, polling: 1000 })
  await p.waitForFunction(() => typeof (window as any).__ather?.tp === 'function' && typeof (window as any).__ather?.ground === 'function', { timeout: 60000, polling: 500 })
  await p.waitForFunction(() => typeof (window as any).__atherNet === 'function', { timeout: 120000, polling: 1000 }).catch(() => {})
  await sleep(4000); await dismissStartCard(p).catch(() => false)
  for (let i = 0; i < 4 && await p.evaluate(() => /Resume[\s\S]{0,40}Tooltips/.test(document.body.innerText)); i++) { await p.keyboard.press('Escape'); await sleep(600) }
  return p
}

try {
  const p = await keeper('&ground2=comic')
  const ST = { x: 929, z: -489 }
  await p.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z, Math.PI), ST.x + 10, ST.z + 25); await sleep(12000)
  const gp = await p.evaluate(() => (window as any).__groundPaint ?? null) as { cells: number; on: number; rect: number[] } | null
  console.log(`   __groundPaint ${JSON.stringify(gp)}`)
  ok(gp && gp.on === 1 && gp.rect[0] + gp.rect[2] >= 1500, `P1. the 3D ground's paint reaches x ${gp ? gp.rect[0] + gp.rect[2] : '?'} (>= 1500; the old cap ended it at 572)`)
  await p.screenshot({ path: `${out}/${tag}-a-ground-east-street.jpg`, type: 'jpeg', quality: 88 })
  const BOX = '[data-panel="fold-map"] [data-panzoom]'
  let opened = false
  await p.mouse.click(640, 480); await sleep(800)
  for (let i = 0; i < 6 && !opened; i++) { await p.keyboard.press('KeyM'); await sleep(2500); opened = !!(await p.$(BOX)) }
  ok(opened, 'P2. M opens the fold map')
  await sleep(5000)
  await p.screenshot({ path: `${out}/${tag}-b-fold-map-east.jpg`, type: 'jpeg', quality: 88 })
  const px = await p.evaluate(() => {
    const c = document.querySelector('[data-panel="fold-map"] [data-wilds-map] canvas') as HTMLCanvasElement | null; if (!c) return [-1, -1, 0, 0]
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data, cut = Math.round(c.width * ((600 - 1000 + 1500) / 3000)); let w = 0, e = 0
    for (let i = 0; i < d.length; i += 4) {
      if (Math.abs(d[i] - 232) < 7 && Math.abs(d[i + 1] - 228) < 7 && Math.abs(d[i + 2] - 214) < 7) { if ((i / 4) % c.width >= cut) e++; else w++ }
    }
    return [w, e, c.width, c.height]
  })
  console.log(`   fold map canvas ${px[2]}x${px[3]}: ${px[0]} athercret px west of x 600, ${px[1]} east`)
  ok(px[1] > 1000, `P3. the fold map draws the painted streets EAST of x 600 (${px[1]} athercret px)`)
  ok(errs.length === 0, `P4. 0 page errors${errs.length ? `: ${errs.slice(0, 3).join(' | ')}` : ''}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS')
process.exit(fails ? 1 : 0)
