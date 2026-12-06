// ── M398 s1: THE PAINTED TERRAIN on the fold map + minimap (map-paint.ts via plate.ts / tile-picture.ts) ── (keeper() from m396s3b)
// PROD 1280x800, a fresh keeper (walked-fog seeded ALL walked so the whole map shows) set down by Brightstead's plaza. Shots: the
// minimap, the fold map zoomed out (the 3 km round the keeper's tile), the fold map zoomed in on the plaza. Asserts: P1 M opens the
// fold map; P2 the fold map draws the painted city's streets (athercret pixels, map-paint.ts STREET_RGB, on its canvas: 0 before
// M398 s1); P3 0 page errors; P4 (12-06) the land east of the channel carries no sea-hued band wash.
//   npx tsx scripts/m398-paint-shot.mts [--url https://ather.games] [--out docs/looks/m398-s1-2026-12-06] [--tag after]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m398-s1-2026-12-06'), tag = flag('--tag', 'after')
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
    if (sessionStorage.getItem('m398s1')) return; sessionStorage.setItem('m398s1', '1')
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
  const PLAZA = { x: -425, z: -7 }
  await p.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z, Math.PI), PLAZA.x + 30, PLAZA.z + 60); await sleep(9000)
  await p.screenshot({ path: `${out}/${tag}-a-minimap.jpg`, type: 'jpeg', quality: 85 })
  const BOX = '[data-panel="fold-map"] [data-panzoom]'
  let opened = false
  await p.mouse.click(640, 480); await sleep(800)
  for (let i = 0; i < 6 && !opened; i++) { await p.keyboard.press('KeyM'); await sleep(2500); opened = !!(await p.$(BOX)) }
  ok(opened, 'P1. M opens the fold map')
  await sleep(4000)
  const t0 = Date.now()
  await p.screenshot({ path: `${out}/${tag}-b-fold-map.jpg`, type: 'jpeg', quality: 88 })
  const px = await p.evaluate(() => {
    const c = document.querySelector('[data-panel="fold-map"] [data-wilds-map] canvas') as HTMLCanvasElement | null; if (!c) return [-1, -1]
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let st = 0, road = 0
    for (let i = 0; i < d.length; i += 4) {
      if (Math.abs(d[i] - 232) < 7 && Math.abs(d[i + 1] - 228) < 7 && Math.abs(d[i + 2] - 214) < 7) st++
      if (Math.abs(d[i] - 230) < 8 && Math.abs(d[i + 1] - 214) < 8 && Math.abs(d[i + 2] - 173) < 8) road++
    }
    return [st, road]
  })
  console.log(`   fold map canvas: ${px[0]} athercret px, ${px[1]} path px (${Date.now() - t0} ms incl. the shot)`)
  ok(px[0] > 5000, `P2. the fold map draws the painted city's streets (${px[0]} athercret px)`)
  // P4 (Alex 12-06): the land east of the channel (Twilight Thicket, world x 1200..1450, z -700..-300) is plain land colour: no
  //   sea-hued band wash (map-paint.ts seaHued). Mean RGB + the share of pixels whose blue beats green (teal/blue wash = high).
  const east = await p.evaluate(() => {
    const c = document.querySelector('[data-panel="fold-map"] [data-wilds-map] canvas') as HTMLCanvasElement | null; if (!c) return null
    const W = c.width, H = c.height, d = c.getContext('2d')!.getImageData(0, 0, W, H).data, m = [0, 0, 0]; let n = 0, blue = 0
    for (let j = Math.floor(H * 800 / 3000); j < H * 1200 / 3000; j++) for (let i = Math.floor(W * 2700 / 3000); i < W * 2950 / 3000; i++) {
      const o = (j * W + i) * 4; m[0] += d[o]; m[1] += d[o + 1]; m[2] += d[o + 2]; n++; if (d[o + 2] > d[o + 1]) blue++
    }
    return { W, H, rgb: m.map(v => Math.round(v / Math.max(1, n))), blue: blue / Math.max(1, n) }
  })
  console.log(`   east land sample (canvas ${east?.W}x${east?.H}): mean rgb ${east?.rgb}, blue>green share ${east?.blue.toFixed(3)}`)
  ok(!!east && east.blue < 0.15 && east.rgb[1] > east.rgb[2] + 10, `P4. the land east of the channel reads as plain land (mean ${east?.rgb}, blue>green ${east?.blue.toFixed(3)})`)
  // zoom IN on the plaza: the box frames 3 km round the keeper's tile centre (0, 0)
  const bx = await p.$(BOX); const bb = await bx?.boundingBox()
  if (bb) { await p.mouse.move(bb.x + bb.width * ((PLAZA.x + 1500) / 3000), bb.y + bb.height * ((PLAZA.z + 1500) / 3000)); for (let i = 0; i < 5; i++) { await p.mouse.wheel({ deltaY: -300 }); await sleep(500) } }
  await sleep(2000); await p.screenshot({ path: `${out}/${tag}-c-fold-map-brightstead.jpg`, type: 'jpeg', quality: 88 })
  ok(errs.length === 0, `P3. 0 page errors${errs.length ? `: ${errs.slice(0, 3).join(' | ')}` : ''}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS')
process.exit(fails ? 1 : 0)
