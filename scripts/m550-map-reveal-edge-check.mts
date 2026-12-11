// ── M550: THE WILDS MAP'S REVEAL EDGE IS SOFT, NOT A BOX (Alex 12-11 playtest) ──
// PROD 1280x800, a fresh-ish keeper (tutorial done, NO walked-fog seed) at Greg's waymark in the Wilds. The spread tick uncovers the
// zone you stand in, and tile-picture.ts cut that zone's fold-mist away WHOLE with a hard-edged polygon fill: on the map it read as a
// hard square block. The fix feathers that cut (same softness as the walked edge, map-kit BLUR_EDGE).
// E1: the fold map's Wilds canvas has (almost) no HARD cloud edge: a deep-cloud pixel right beside a run of 3+ bright plate pixels
//     (a 1 px jump from the void to the land; a feathered edge spreads it over ~9 px, a star is 1 px so it never makes a run).
// E2 0 page errors. Shots: <out>/a-fold-map.jpg (+ the raw canvas b-wilds-canvas.png). Run on the EliteDesk (it renders the Wilds).
//   npx tsx scripts/m550-map-reveal-edge-check.mts [--url https://ather.games] [--out docs/looks/m550-2026-12-11/after]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
import { installGameClock, waitGameSeconds } from './lib/game-time.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m550-2026-12-11/after')
const MAX_HARD = Number(flag('--max-hard', '60'))
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true }

async function keeper(): Promise<Page> {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: string) => {
    if (location.protocol !== 'https:') return
    { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
    if (sessionStorage.getItem('m550')) return; sessionStorage.setItem('m550', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', s)
    localStorage.setItem('open.rinquest.v1', JSON.stringify({ v: 1, state: 'done', step: 0 }))
  }, JSON.stringify(TUT))
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds', { timeout: 240000, polling: 1000 })
  await sleep(4000); await dismissStartCard(p).catch(() => false)
  for (let i = 0; i < 4 && await p.evaluate(() => /Resume[\s\S]{0,40}Tooltips/.test(document.body.innerText)); i++) { await p.keyboard.press('Escape'); await sleep(600) }
  return p
}

try {
  const p = await keeper()
  const clk = await installGameClock(p)
  await waitGameSeconds(clk, 12, { capRealS: 240 })   // the spread tick (4 s) uncovers the zone you stand in; the walked disc opens
  const BOX = '[data-panel="fold-map"] [data-panzoom]'
  let opened = false
  await p.mouse.click(640, 480); await sleep(800)
  for (let i = 0; i < 6 && !opened; i++) { await p.keyboard.press('KeyM'); await sleep(2500); opened = !!(await p.$(BOX)) }
  ok(opened, 'E0. M opens the fold map')
  await sleep(4000)
  await p.screenshot({ path: `${out}/a-fold-map.jpg`, type: 'jpeg', quality: 88 })
  console.log('   tiles:', JSON.stringify(await p.evaluate(() => (globalThis as any).__mapCut ?? null), null, 1))
  const r = await p.evaluate(() => {
    const c = document.querySelector('[data-panel="fold-map"] [data-wilds-map] canvas') as HTMLCanvasElement | null; if (!c) return null
    const w = c.width, h = c.height, d = c.getContext('2d')!.getImageData(0, 0, w, h).data
    const L = (i: number) => 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]
    const deep = (x: number, y: number) => { const i = (y * w + x) * 4; return d[i] < 40 && d[i + 1] < 40 && d[i + 2] < 70 }
    // open LAND, not a map pin (a settlement / waymark pin is a hard-edged dot by design: #d9c39a, #e7c766, #6fd3c4)
    const pinC = [[217, 195, 154], [231, 199, 102], [111, 211, 196]]
    const bright = (x: number, y: number) => { if (x < 0 || y < 0 || x >= w || y >= h) return false; const i = (y * w + x) * 4; return L(i) > 110 && !pinC.some(c => Math.abs(d[i] - c[0]) + Math.abs(d[i + 1] - c[1]) + Math.abs(d[i + 2] - c[2]) < 40) }
    let hard = 0, deepN = 0, openN = 0
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!deep(x, y)) { if (bright(x, y)) openN++; continue }
      deepN++
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (bright(x + dx, y + dy) && bright(x + 2 * dx, y + 2 * dy) && bright(x + 3 * dx, y + 3 * dy)) { hard++; break }
    }
    const svg = document.querySelectorAll('[data-panel="fold-map"] [data-area-state]').length
    return { w, h, hard, deepN, openN, png: c.toDataURL('image/png'), svg }
  })
  if (!r) ok(false, 'E1. the fold map has its Wilds canvas')
  else {
    writeFileSync(`${out}/b-wilds-canvas.png`, Buffer.from(r.png.split(',')[1], 'base64'))
    console.log(`   canvas ${r.w}x${r.h} · cloud px ${r.deepN} · open px ${r.openN} · area polys ${r.svg}`)
    ok(r.deepN > 1000 && r.openN > 1000, `E1a. the map shows both cloud and open ground (cloud ${r.deepN}, open ${r.openN})`)
    ok(r.hard <= MAX_HARD, `E1. no hard cloud edge: ${r.hard} void px sit right beside open land (<= ${MAX_HARD}; a feathered edge spreads over ~9 px)`)
  }
  ok(errs.length === 0, `E2. 0 page errors${errs.length ? `: ${errs.slice(0, 3).join(' | ')}` : ''}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS')
process.exit(fails ? 1 : 0)
