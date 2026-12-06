// ── BETA M367 s3: the soft paint brush, read by the GAME's comic ground in the Wilds (?ground2=comic; M396 12-04: was the removed ?wilds2 map) ───
// PROD, 1280x800 DESKTOP, a fresh keeper (no account, saves stubbed). RUN ON THE ELITEDESK (it renders the Wilds).
// PASS = the steepest walkable spot near Greg's stone; the editor's own paintStroke lays a CURVED Sand stroke and a Path straight
//   ACROSS the slope (cells built here, handed to the ground with __groundComic.paint: nothing is saved or published); overhead +
//   oblique shots before / after (the ground changes; no squares, no holes: the look); 0 page / shader errors.
//   npx tsx scripts/m367s3-game-brush-check.mts [--url https://ather.games] [--out docs/looks/m367-s3-2026-12-04]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
import { paintStroke, type GroundPaint } from '../src/app/shimmer/open/ather/ground-paint'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m367-s3-2026-12-04')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true }
try {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  p.on('console', m => { if (m.type() === 'error' && /shader|WebGLProgram|program not valid|THREE\.WebGL/i.test(m.text())) errs.push('shader: ' + m.text().slice(0, 300)) })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: string) => {
    if (location.protocol !== 'https:') return
    { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
    if (sessionStorage.getItem('m367s3')) return; sessionStorage.setItem('m367s3', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', s)
    localStorage.setItem('open.rinquest.v1', JSON.stringify({ v: 1, state: 'done', step: 0 }))
  }, JSON.stringify(TUT))
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&waymark=greg&ground2=comic`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds', { timeout: 240000, polling: 1000 })
  await p.waitForFunction(() => typeof (window as any).__ather?.tp === 'function' && typeof (window as any).__ather?.ground === 'function', { timeout: 60000, polling: 500 })
  await sleep(4000); await dismissStartCard(p).catch(() => false)
  for (let i = 0; i < 4 && await p.evaluate(() => /Resume[\s\S]{0,40}Tooltips/.test(document.body.innerText)); i++) { await p.keyboard.press('Escape'); await sleep(600) }
  ok(await p.evaluate(() => typeof (window as any).__groundComic?.paint === 'function'), 'the comic ground is on (?ground2=comic) with its paint hook')
  const s0 = await p.evaluate(() => { const a = (window as any).__ather.state(); return { x: a.px as number, z: a.pz as number } })
  const spot = await p.evaluate((x0: number, z0: number) => { const A = (window as any).__ather; let best = { x: x0, z: z0, g: -1, ax: 1, az: 0 }
    for (let z = z0 - 150; z <= z0 + 150; z += 6) for (let x = x0 - 150; x <= x0 + 150; x += 6) { if (A.loaded && !A.loaded(x, z)) continue
      const hx = A.ground(x + 2, z) - A.ground(x - 2, z), hz = A.ground(x, z + 2) - A.ground(x, z - 2), g = Math.hypot(hx, hz) / 4
      if (Number.isFinite(g) && g <= 0.9 && g > best.g) best = { x, z, g, ax: Math.hypot(hx, hz) > 1e-6 ? hx / Math.hypot(hx, hz) : 1, az: Math.hypot(hx, hz) > 1e-6 ? hz / Math.hypot(hx, hz) : 0 } } return best }, s0.x, s0.z)
  ok(spot.g >= 0, `the steepest walkable spot within 150 m of Greg: (${spot.x}, ${spot.z}), slope ${(spot.g * 100).toFixed(0)}%`)
  let G: GroundPaint = {}
  const arc: [number, number][] = []; for (let k = 0; k <= 14; k++) { const a = -0.3 + k / 14 * 2.6; arc.push([spot.x + 12 * Math.cos(a), spot.z + 12 * Math.sin(a)]) }
  for (let k = 0; k < arc.length; k++) { const a = arc[Math.max(0, k - 1)], b = arc[k]; Object.assign(G, paintStroke(G, a[0], a[1], b[0], b[1], 3, 'terrain', 6, 0.6)) }
  Object.assign(G, paintStroke(G, spot.x - spot.ax * 20, spot.z - spot.az * 20, spot.x + spot.ax * 20, spot.z + spot.az * 20, 1.6, 'path', 1, 1))
  const shots = async (tag: string) => {
    const sh: Buffer[] = []
    for (const [n, h, back, pitch] of [['top', 60, 0.01, -1.45], ['oblique', 0, 20, -0.45]] as const) {
      await p.evaluate((x: number, z: number, h: number, pt: number) => { const X = (window as any).__ather; if (h) X.tp(x, z, 0, X.ground(x, z) + h); else X.tp(x, z, 0); X.pin?.(true); X.look?.(0, pt) }, spot.x, spot.z + back, h, pitch)
      await sleep(5000); const f = `${out}/game-${tag}-${n}.jpg`; await p.screenshot({ path: f as `${string}.jpg`, type: 'jpeg', quality: 85 }); sh.push(readFileSync(f))
    }
    return sh
  }
  const a = await shots('a-before')
  const n = await p.evaluate((m: Record<string, number>) => (window as any).__groundComic.paint(m), G)
  ok(n === Object.keys(G).length && n > 30, `the ground takes the strokes: ${n} cells (a sand arc + a path across the slope)`)
  const b = await shots('b-painted')
  ok(!a[0].equals(b[0]) && !a[1].equals(b[1]), 'the ground changes in both views (look: no squares, no holes)')
  await p.evaluate(() => (window as any).__groundComic.paint(null))
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page / shader errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
await br.close()
console.log(fails ? `FAIL ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
