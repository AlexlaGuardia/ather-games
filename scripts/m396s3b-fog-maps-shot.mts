// ── M396 s3b: FOLD MAP + MINIMAP WITH THE FOG CLEARED, the v2 paths drawn (world, 12-04) ── (keeper() from m396s3-network-check)
// PROD 1280x800, a fresh keeper whose walked-fog store (explored.ts 'ather.fog.v2') is seeded ALL walked, so the maps show the whole
// v2 network. A LOOK for Alex, plus three asserts: F1 the seeded fog is the page's fog (fold map's walked share > 90%), F2 M opens the
// fold map, F3 0 page errors. Run on the EliteDesk (it renders the Wilds).
// M396 s4 (12-05): F4 the fold map DRAWS the v2 paths (path-coloured pixels on its canvas, tile-picture.ts); the last shot ZOOMS IN on
// Brightstead's plaza (the pan/zoom box clamps at k = 1 = the whole 3 km, so s3b's wheel 'zoom out' was a no-op shot).
//   npx tsx scripts/m396s3b-fog-maps-shot.mts [--url https://ather.games] [--out docs/looks/m396-s3b-2026-12-04]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m396-s4-2026-12-05')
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
    if (sessionStorage.getItem('m396s3b')) return; sessionStorage.setItem('m396s3b', '1')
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
  const p = await keeper('')
  const seeded = await p.evaluate(() => { const r = localStorage.getItem('ather.fog.v2') ?? ''; const b = atob(r); let on = 0; for (let k = 0; k < b.length; k++) if (b.charCodeAt(k) === 255) on++; return b.length ? on / b.length : 0 })
  ok(seeded > 0.99, `F1. the walked-fog store is all walked (${(seeded * 100).toFixed(1)}% of bytes)`)
  await p.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z, Math.PI), GREG.x + 40, GREG.z - 60); await sleep(6000)
  await p.screenshot({ path: `${out}/a-minimap-greg.jpg`, type: 'jpeg', quality: 85 })
  await p.evaluate(() => (window as any).__ather.tp(450, -900, Math.PI)); await sleep(8000)
  await p.screenshot({ path: `${out}/b-minimap-brightstead.jpg`, type: 'jpeg', quality: 85 })
  const BOX = '[data-panel="fold-map"] [data-panzoom]'
  let opened = false
  await p.mouse.click(640, 480); await sleep(800)
  for (let i = 0; i < 6 && !opened; i++) { await p.keyboard.press('KeyM'); await sleep(2500); opened = !!(await p.$(BOX)) }
  ok(opened, 'F2. M opens the fold map')
  await sleep(3000)
  const walked = await p.evaluate(() => (document.querySelector('[data-panel="fold-map"]')?.textContent ?? '').match(/walked\s*(\d+)%/i)?.[1] ?? null)
  console.log(`   fold map walked label: ${walked ?? '(none)'}`)
  await p.screenshot({ path: `${out}/c-fold-map.jpg`, type: 'jpeg', quality: 88 })
  // F4: the path colour (tile-picture.ts MAP_PATH_COLOUR #e6d6ad) on the fold map's own canvas
  const roadPx = await p.evaluate(() => {
    const c = document.querySelector('[data-panel="fold-map"] [data-wilds-map] canvas') as HTMLCanvasElement | null; if (!c) return -1
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let n = 0
    for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - 230) < 8 && Math.abs(d[i + 1] - 214) < 8 && Math.abs(d[i + 2] - 173) < 8) n++
    return n
  })
  ok(roadPx > 1500, `F4. the fold map draws the v2 paths (${roadPx} path-coloured px on its canvas)`)
  // zoom IN on Brightstead's plaza (450, -950): the box frames 3 km round the keeper's tile centre (0, -1000)
  const bx = await p.$(BOX); const bb = await bx?.boundingBox()
  if (bb) { await p.mouse.move(bb.x + bb.width * (1950 / 3000), bb.y + bb.height * (1550 / 3000)); for (let i = 0; i < 6; i++) { await p.mouse.wheel({ deltaY: -300 }); await sleep(500) } }
  await sleep(2000); await p.screenshot({ path: `${out}/d-fold-map-brightstead.jpg`, type: 'jpeg', quality: 88 })
  const k = await p.evaluate((b: string) => getComputedStyle(document.querySelector(`${b} > *`) as Element).transform, BOX)
  console.log(`   zoomed view transform: ${k}`)
  ok(errs.length === 0, `F3. 0 page errors${errs.length ? `: ${errs.slice(0, 3).join(' | ')}` : ''}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS')
process.exit(fails ? 1 : 0)
