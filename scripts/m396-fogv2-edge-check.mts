// ── M396 (world, 12-05): THE WALKED FOG CLEARS AT THE V2 MAP'S EDGES ── (keeper() from m396s3b-fog-maps-shot)
// The fog grid (open/ather/explored.ts) was the continent's 730x490 cells at 16 m, origin at the continent's centre. The v2 Wilds
// (tiles w4_* / w5_*) reach ~2 km past its EAST edge, so walking there never cleared. PROD 1280x800, a fresh keeper whose
// 'ather.fog.v2' is seeded in the OLD 730-wide layout with one walked disc 400 m west of Greg; then tp to the far EAST, far WEST and
// far NORTH v2 land (points from public/open/ather2/*.biome):
//   G1  the seeded disc near Greg is still walked after the page has loaded + saved (old saves migrate, nothing shifts)
//   E/W/N-a  the page's saved fog has the spot walked   E/W/N-b  the minimap is clear round the keeper   E/W/N-c  the fold map too
//   (12-05 fail-before on prod: E-a not walked, E-c 11.1% fog-dark; the minimap read 0% before too: past the grid it drew no cloud)
//   C1  control: the minimap's corner is still fog (the cloud is drawn at all)   C2  0 page errors
// Run on the EliteDesk (it renders the Wilds): tools/edesk-check.sh scripts/m396-fogv2-edge-check.mts
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m396-fogv2-2026-12-05')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
// Wilds frame (Greg = (-300, 300)); world = Wilds + the anchor tile's centre (2365, 785) (wilds.ts tileCentreWorld)
const OFF = { x: 2365, z: 785 }, X0 = -11670 / 2, Z0 = -7830 / 2, CELL = 16, ROWS = Math.ceil(7830 / 16), OLD_COLS = Math.ceil(11670 / 16)
const SEED = { x: -700, z: 300 }
const SPOTS = [{ tag: 'E', name: 'far east (w4_0)', x: 4438, z: -486 }, { tag: 'W', name: 'far west (w-6_0)', x: -5666, z: -354 }, { tag: 'N', name: 'far north (w0_-4)', x: 438, z: -4038 }]
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true }

// the OLD layout: 730 cols x 490 rows, one disc (r 64 m) walked round the seed point
function oldSeed(): string {
  const bits = new Uint8Array(Math.ceil(OLD_COLS * ROWS / 8)), wx = SEED.x + OFF.x, wz = SEED.z + OFF.z
  for (let cy = 0; cy < ROWS; cy++) for (let cx = 0; cx < OLD_COLS; cx++) {
    if (Math.hypot(X0 + (cx + 0.5) * CELL - wx, Z0 + (cy + 0.5) * CELL - wz) > 64) continue
    const i = cy * OLD_COLS + cx; bits[i >> 3] |= 1 << (i & 7)
  }
  return Buffer.from(bits).toString('base64')
}
// read a stored fog in either layout (its width follows from its length; rows never changed)
function walkedAt(b64: string, x: number, z: number): { on: boolean; cols: number } {
  const b = Buffer.from(b64, 'base64'), cols = Math.floor(b.length * 8 / ROWS)
  const cx = Math.floor((x + OFF.x - X0) / CELL), cy = Math.floor((z + OFF.z - Z0) / CELL)
  if (cx < 0 || cy < 0 || cx >= cols || cy >= ROWS) return { on: false, cols }
  const i = cy * cols + cx
  return { on: (b[i >> 3] & (1 << (i & 7))) !== 0, cols }
}
const fogStore = (p: Page) => p.evaluate(() => { for (let k = 0; k < localStorage.length; k++) { const n = localStorage.key(k)!; if (/ather\.fog\.v2$/.test(n)) return localStorage.getItem(n) ?? '' } return '' })
// share of DEEP-dark fog pixels (#080614 + stars) in a canvas box, fractions of the canvas size
const darkShare = (p: Page, sel: string, u: number, v: number, half: number) => p.evaluate((s: string, u: number, v: number, h: number) => {
  const c = document.querySelector(s) as HTMLCanvasElement | null; if (!c || !c.width) return -1
  const x0 = Math.max(0, Math.round((u - h) * c.width)), y0 = Math.max(0, Math.round((v - h) * c.height)), w = Math.max(1, Math.round(2 * h * c.width)), hh = Math.max(1, Math.round(2 * h * c.height))
  const d = c.getContext('2d')!.getImageData(x0, y0, Math.min(w, c.width - x0), Math.min(hh, c.height - y0)).data
  let n = 0, all = 0
  for (let i = 0; i < d.length; i += 4) { all++; if (d[i] < 40 && d[i + 1] < 40 && d[i + 2] < 60) n++ }
  return all ? n / all : -1
}, sel, u, v, half)

async function keeper(): Promise<Page> {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: string, fog: string) => {
    if (location.protocol !== 'https:') return
    { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
    if (sessionStorage.getItem('m396fog')) return; sessionStorage.setItem('m396fog', '1')
    localStorage.setItem('ather.fog.v2', fog)
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', s)
    localStorage.setItem('open.rinquest.v1', JSON.stringify({ v: 1, state: 'done', step: 0 }))
  }, JSON.stringify(TUT), oldSeed())
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds', { timeout: 240000, polling: 1000 })
  await p.waitForFunction(() => typeof (window as any).__ather?.tp === 'function' && typeof (window as any).__ather?.ground === 'function', { timeout: 60000, polling: 500 })
  await sleep(4000); await dismissStartCard(p).catch(() => false)
  for (let i = 0; i < 4 && await p.evaluate(() => /Resume[\s\S]{0,40}Tooltips/.test(document.body.innerText)); i++) { await p.keyboard.press('Escape'); await sleep(600) }
  return p
}

try {
  const p = await keeper()
  await sleep(5000)   // the page saves the walked fog every 3 s (a reveal at Greg's spawn marks it dirty)
  { const s = await fogStore(p), g = walkedAt(s, SEED.x, SEED.z)
    ok(g.on, `G1. the seeded disc near Greg (${SEED.x}, ${SEED.z}) is still walked after load (store ${g.cols} cols wide)`) }
  const MINI = 'canvas[data-map="mini"]', FOLD = '[data-panel="fold-map"] [data-wilds-map] canvas'
  let ctrl = -1
  for (const s of SPOTS) {
    await p.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z, Math.PI), s.x, s.z)
    await p.waitForFunction((x: number, z: number) => Number.isFinite((window as any).__ather.ground(x, z)), { timeout: 90000, polling: 1000 }, s.x, s.z).catch(() => {})
    await sleep(8000)
    const st = await fogStore(p), w = walkedAt(st, s.x, s.z)
    ok(w.on, `${s.tag}-a. ${s.name} (${s.x}, ${s.z}; world ${s.x + OFF.x}, ${s.z + OFF.z}) is walked in the saved fog (store ${w.cols} cols)`)
    const mini = await darkShare(p, MINI, 0.5, 0.5, 0.03)
    if (ctrl < 0) ctrl = Math.max(await darkShare(p, MINI, 0.12, 0.12, 0.05), await darkShare(p, MINI, 0.88, 0.88, 0.05))
    ok(mini >= 0 && mini < 0.1, `${s.tag}-b. the minimap is clear round the keeper (${(mini * 100).toFixed(1)}% fog-dark px at its centre)`)
    await p.screenshot({ path: `${out}/${s.tag.toLowerCase()}-minimap.jpg`, type: 'jpeg', quality: 85 })
    let opened = false
    await p.mouse.click(640, 480); await sleep(600)
    for (let i = 0; i < 6 && !opened; i++) { await p.keyboard.press('KeyM'); await sleep(2500); opened = !!(await p.$(FOLD)) }
    if (opened) {
      await sleep(2500)
      // the fold map's canvas spans 3 tiles round the keeper's tile: (tx0 - 1.5) km .. (tx0 + 1.5) km
      const tx0 = Math.round(s.x / 1000), ty0 = Math.round(s.z / 1000), u = (s.x - (tx0 - 1.5) * 1000) / 3000, v = (s.z - (ty0 - 1.5) * 1000) / 3000
      const fold = await darkShare(p, FOLD, u, v, 0.006)
      ok(fold >= 0 && fold < 0.02, `${s.tag}-c. the fold map is clear at the keeper (${(fold * 100).toFixed(1)}% fog-dark px round it)`)
      await p.screenshot({ path: `${out}/${s.tag.toLowerCase()}-fold-map.jpg`, type: 'jpeg', quality: 85 })
      for (let i = 0; i < 4 && await p.$(FOLD); i++) { await p.keyboard.press('Escape'); await sleep(800) }
    } else ok(false, `${s.tag}-c. M opened the fold map`)
  }
  ok(ctrl > 0.3, `C1. control: the minimap's corner is fog (${(ctrl * 100).toFixed(1)}% fog-dark px), so the cloud is drawn`)
  { const s = await fogStore(p), g = walkedAt(s, SEED.x, SEED.z)
    ok(g.on, `G1b. the seeded disc near Greg is still walked at the end (store ${g.cols} cols wide)`) }
  ok(errs.length === 0, `C2. 0 page errors${errs.length ? `: ${errs.slice(0, 3).join(' | ')}` : ''}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS')
process.exit(fails ? 1 : 0)
