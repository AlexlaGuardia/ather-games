// ── M550: THE WILDS MAP'S REVEAL EDGE IS SOFT, NOT A BOX (Alex 12-11 playtest) ──
// PROD 1280x800, a fresh-ish keeper (tutorial done, NO walked-fog seed) at Greg's waymark in the Wilds. The spread tick uncovers the
// zone you stand in, and tile-picture.ts cut that zone's fold-mist away WHOLE with a hard-edged polygon fill: on the map it read as a
// hard square block. The fix feathers that cut (same softness as the walked edge, map-kit BLUR_EDGE).
// E1: the fold map's Wilds canvas has (almost) no HARD cloud edge: a deep-cloud pixel right beside a run of 3+ bright plate pixels
//     (a 1 px jump from the void to the land; a feathered edge spreads it over ~9 px, a star is 1 px so it never makes a run).
// E3 (s1b, hub 12-11 "still a fuzzy SQUARE"): the uncovered patch is not box-like. On a 6 px block grid, the largest open component
//     must not fill its bounding box like a square (fill < MAX_FILL; a square = 1, a disc 0.785) and >= 3 of its 4 bbox corners
//     (14% windows) stay fogged (< 30% open).
// E2 0 page errors. Shots: <out>/a-fold-map.jpg (+ the raw canvas b-wilds-canvas.png) + c-minimap.png (2x). Run on the EliteDesk (it renders the Wilds).
//   npx tsx scripts/m550-map-reveal-edge-check.mts [--url https://ather.games] [--out docs/looks/m550-2026-12-11/after]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
import { installGameClock, waitGameSeconds } from './lib/game-time.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m550-s1b-2026-12-11/after')
const MAX_HARD = Number(flag('--max-hard', '60')), MAX_FILL = Number(flag('--max-fill', '0.85'))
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
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&waymark=greg&mapdebug=1`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds', { timeout: 240000, polling: 1000 })
  await sleep(4000); await dismissStartCard(p).catch(() => false)
  for (let i = 0; i < 4 && await p.evaluate(() => /Resume[\s\S]{0,40}Tooltips/.test(document.body.innerText)); i++) { await p.keyboard.press('Escape'); await sleep(600) }
  return p
}

try {
  const p = await keeper()
  const clk = await installGameClock(p)
  await waitGameSeconds(clk, 12, { capRealS: 240 })   // the spread tick (4 s) uncovers the zone you stand in; the walked disc opens
  await sleep(3000)
  await p.screenshot({ path: `${out}/c-minimap.png`, type: 'png', clip: { x: 1110, y: 4, width: 166, height: 166, scale: 2 } })   // the HUD minimap, top right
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
    // E3: box-likeness of the uncovered patch on a 6 px block grid (a block is open when < 40% of it is deep cloud; stars are 1 px)
    const B = 6, gw = Math.floor(w / B), gh = Math.floor(h / B), open = new Uint8Array(gw * gh)
    for (let by = 0; by < gh; by++) for (let bx = 0; bx < gw; bx++) { let dn = 0; for (let y = by * B; y < by * B + B; y++) for (let x = bx * B; x < bx * B + B; x++) if (deep(x, y)) dn++; open[by * gw + bx] = dn < B * B * 0.4 ? 1 : 0 }
    const lab = new Int32Array(gw * gh); let best: number[] = [], id = 0
    for (let s0 = 0; s0 < gw * gh; s0++) if (open[s0] && !lab[s0]) {
      id++; const comp: number[] = [], st = [s0]; lab[s0] = id
      while (st.length) { const q = st.pop()!; comp.push(q); const qx = q % gw, qy = (q / gw) | 0
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = qx + dx, ny = qy + dy, n = ny * gw + nx; if (nx >= 0 && ny >= 0 && nx < gw && ny < gh && open[n] && !lab[n]) { lab[n] = id; st.push(n) } } }
      if (comp.length > best.length) best = comp
    }
    let x1 = gw, x2 = -1, y1 = gh, y2 = -1
    for (const q of best) { const qx = q % gw, qy = (q / gw) | 0; x1 = Math.min(x1, qx); x2 = Math.max(x2, qx); y1 = Math.min(y1, qy); y2 = Math.max(y2, qy) }
    const bw = x2 - x1 + 1, bh = y2 - y1 + 1, cw = Math.max(2, Math.round(bw * 0.14)), ch = Math.max(2, Math.round(bh * 0.14))
    const corner = (ax: number, ay: number) => { let o = 0; for (let y = ay; y < ay + ch; y++) for (let x = ax; x < ax + cw; x++) if (lab[y * gw + x] === lab[best[0]]) o++; return o / (cw * ch) }
    const corners = best.length ? [corner(x1, y1), corner(x2 - cw + 1, y1), corner(x1, y2 - ch + 1), corner(x2 - cw + 1, y2 - ch + 1)] : []
    const patch = { blocks: best.length, bbox: [x1 * B, y1 * B, bw * B, bh * B], fill: best.length / Math.max(1, bw * bh), corners: corners.map(c => +c.toFixed(2)), fogged: corners.filter(c => c < 0.3).length }
    return { w, h, hard, deepN, openN, png: c.toDataURL('image/png'), svg, patch }
  })
  if (!r) ok(false, 'E1. the fold map has its Wilds canvas')
  else {
    writeFileSync(`${out}/b-wilds-canvas.png`, Buffer.from(r.png.split(',')[1], 'base64'))
    console.log(`   canvas ${r.w}x${r.h} · cloud px ${r.deepN} · open px ${r.openN} · area polys ${r.svg}`)
    ok(r.deepN > 1000 && r.openN > 1000, `E1a. the map shows both cloud and open ground (cloud ${r.deepN}, open ${r.openN})`)
    console.log('   patch:', JSON.stringify(r.patch))
    ok(r.patch.blocks > 60, `E3a. there is an uncovered patch (${r.patch.blocks} blocks of 6 px)`)
    ok(r.patch.fill < MAX_FILL, `E3b. the patch does not fill its bounding box like a square (fill ${r.patch.fill.toFixed(2)} < ${MAX_FILL})`)
    ok(r.patch.fogged >= 3, `E3c. >= 3 of the patch's 4 bbox corners stay fogged (${r.patch.fogged}: ${r.patch.corners.join(', ')})`)
    ok(r.hard <= MAX_HARD, `E1. no hard cloud edge: ${r.hard} void px sit right beside open land (<= ${MAX_HARD}; a feathered edge spreads over ~9 px)`)
  }
  ok(errs.length === 0, `E2. 0 page errors${errs.length ? `: ${errs.slice(0, 3).join(' | ')}` : ''}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS')
process.exit(fails ? 1 : 0)
